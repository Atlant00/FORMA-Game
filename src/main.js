import { worlds, modes, num } from './data.js'
import { createScene } from './render.js'
import { fleet, drawShip } from './craft.js'
import { Flight } from './race.js'
import { sound } from './audio.js'

const $=s=>document.querySelector(s)
const all=s=>document.querySelectorAll(s)
const text=(selector,value)=>{
  const el=$(selector)
  if(el.textContent!==String(value))el.textContent=value
}
let prefs={level:0,mode:0,ship:0,owned:[0],bank:0,best:{},completed:[]}
const storageKey='forma-dimensions-v1'
try{Object.assign(prefs,JSON.parse(localStorage.getItem(storageKey)))}catch{}
const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(prefs))}catch{}}
const view={mx:0,my:0,level:prefs.level,ship:prefs.ship}
const scene=createScene($('#flight'))
const panel=$('#panel')
let race=null,state='menu',chosen=prefs.ship,gesture,noticeUntil=0,previous=0
let lastHUD=0,lastCash=0
const bestKey=()=>prefs.mode===0?'level'+prefs.level:'mode'+prefs.mode
function setWorld(index){
  view.level=prefs.level=(index+4)%4
  const w=worlds[view.level]
  document.documentElement.style.setProperty('--tint',w.light)
  text('#name',w.name)
  text('#level',(prefs.mode===0?'Мир ':'Старт ')+num(view.level+1)+' / 04')
  text('#records',fleet[view.ship].name+'   /   '+(prefs.mode===2?'Свободный полёт':'Рекорд  '+(prefs.best[bestKey()]||0)))
  text('#bank span',prefs.bank)
  text('#modeDesc',modes[prefs.mode].desc)
  text('#worldDesc',w.story)
  all('[data-mode]').forEach((el,i)=>el.setAttribute('aria-pressed',i===prefs.mode))
  all('.tiles button').forEach((el,i)=>{
    el.setAttribute('aria-pressed',i===view.level)
    el.querySelector('small').textContent=num(i+1)+(prefs.completed.includes(i)?'  ✓':'')
  })
  save()
}
function show(id){
  all('article').forEach(el=>el.hidden=el.id!==id)
  $('#dismiss').hidden=id==='result'
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
  $(id==='result'?'#again':'#dismiss').focus({preventScroll:true})
}
const hide=()=>{if(panel.open)panel.close()}
panel.oncancel=e=>{e.preventDefault();if(state==='paused')resume();else if(state==='end')home();else hide()}
panel.onclick=e=>{
  if(e.target!==panel||state!=='menu')return
  const b=panel.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)hide()
}
$('#dismiss').onclick=hide
$('#about').onclick=()=>show('info')
$('#world').onclick=()=>show('catalog')
$('#prev').onclick=()=>setWorld(view.level-1)
$('#forward').onclick=()=>setWorld(view.level+1)
worlds.forEach((world,i)=>{
  const b=document.createElement('button')
  b.style.backgroundImage='linear-gradient(transparent,#03091dd9),url("'+world.sky+'")'
  b.innerHTML='<small></small>'+world.name
  b.onclick=()=>{setWorld(i);hide()}
  $('.tiles').append(b)
})
all('[data-mode]').forEach((el,i)=>el.onclick=()=>{
  prefs.mode=i
  setWorld(view.level)
})
function pick(i){
  chosen=i
  const ship=fleet[i],owned=prefs.owned.includes(i)
  text('#shipname',ship.name)
  text('#perk',ship.perk)
  text('#perkDesc',ship.desc)
  text('#wallet','  /  '+prefs.bank+' ◆')
  all('#ships button').forEach((el,j)=>el.setAttribute('aria-pressed',i===j))
  text('#equip',owned?(i===prefs.ship?'В полёт':'Выбрать'):prefs.bank>=ship.price?'Открыть за '+ship.price+' ◆':'Нужно ещё '+(ship.price-prefs.bank)+' ◆')
  $('#equip').disabled=!owned&&prefs.bank<ship.price
}
fleet.forEach((ship,i)=>{
  const b=document.createElement('button')
  b.textContent=ship.name;b.onclick=()=>pick(i)
  $('#ships').append(b)
})
$('#garage').onclick=$('#bank').onclick=()=>{pick(prefs.ship);show('hangar')}
$('#equip').onclick=()=>{
  if(chosen===prefs.ship){start();return}
  if(!prefs.owned.includes(chosen)){
    if(prefs.bank<fleet[chosen].price)return
    prefs.bank-=fleet[chosen].price
    prefs.owned.push(chosen)
  }
  prefs.ship=view.ship=chosen
  setWorld(view.level)
  hide()
}
function preview(t){
  const canvas=$('#showcase'),c=canvas.getContext('2d')
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  if(canvas.width!==w*2||canvas.height!==h*2){
    canvas.width=w*2;canvas.height=h*2;c.scale(2,2)
  }
  c.clearRect(0,0,w,h)
  drawShip(c,{id:chosen,x:w/2,y:h*.56,size:Math.min(w*.55,h*.94),yaw:Math.sin(t)*.5,bank:.22*Math.cos(t),elevation:.59,time:t,jet:.4,formation:true})
}
const full=$('#full')
full.hidden=!document.fullscreenEnabled
full.onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{full.hidden=true}
}
document.onfullscreenchange=()=>{
  full.querySelector('use').setAttribute('href',document.fullscreenElement?'#collapse':'#expand')
  full.setAttribute('aria-label',document.fullscreenElement?'Свернуть':'Полный экран')
}
all('.sound').forEach(el=>el.onclick=()=>{
  try{sound.toggle()}catch{return}
  all('.sound').forEach(b=>{
    b.setAttribute('aria-label',sound.on?'Выключить звук':'Включить звук')
    b.querySelector('use').setAttribute('href',sound.on?'#sound-on':'#sound-off')
  })
})
document.addEventListener('click',e=>{if(e.target.closest('button'))sound.event('tap')})
function notice(msg,delay=.76){
  noticeUntil=race.time+delay
  text('#notice',msg)
  $('#notice').animate([{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'translateY(0)'}],{duration:165})
}
function event(kind){
  scene.burst(kind)
  sound.event(kind)
  if(kind==='gem'&&race.combo%6===0)notice('Серия '+race.combo+'  ×'+race.multiplier)
  if(kind==='world'){
    document.documentElement.style.setProperty('--tint',worlds[race.level].light)
    notice(worlds[race.level].name,1.3)
  }
  if(kind==='hit'&&navigator.vibrate)navigator.vibrate(38)
  if(kind==='gem'&&race.gems%10===0)bank()
  const msg={hit:'−1  Корпус',boost:'Форсаж',pad:'Разгон',repair:'Ремонт',flux:'Заряд  +350',vault:'Прыжок  +'+120*race.multiplier,break:'Прорыв  +75',evade:'Манёвр  +130'}[kind]
  if(msg)notice(msg)
}
function hint(){
  const f=race
  if(f.finished)return ''
  if(f.time<2.1)return matchMedia('(pointer:coarse)').matches?'Коснитесь слева или справа':'Смена полосы  ←  →'
  const warning=f.events.find(o=>o.z>f.d&&o.z<f.d+Math.max(14,f.speed*1.35)&&['bar','fork','pulse','slide'].includes(o.kind))
  if(warning){
    if(warning.kind==='bar')return warning.z-f.d<f.speed*.82?'Прыжок  ↑':'Впереди барьер'
    return {fork:'←  Ремонт    /    Форсаж  →',pulse:'Уходите с красной полосы',slide:'Стена смещается'}[warning.kind]
  }
  if(f.time<4.2&&f.mode!==2)return 'Обходите красные стены'
  if(f.time>5.5&&f.time<7.6&&f.charge>=.999&&f.mode!==2)return 'Форсаж пробивает стены'
  return ''
}
function hud(){
  const r=race
  text('#stage',num(r.level+1)+' / '+worlds[r.level].name)
  text('#score',r.score)
  text('#gemCount',r.gems)
  text('#combo',r.multiplier>1?'×'+r.multiplier:'')
  text('#meters',Math.round(r.total*6)+' м')
  text('#speed b',Math.round(r.speed*21.6))
  $('.track i').style.transform='scaleX('+r.progress+')'
  all('#lives i').forEach((i,j)=>i.classList.toggle('on',r.lives>j))
  const boost=r.boost>0
  const charge=boost?r.boost/(r.ship===2?3.9:2.6):r.charge
  $('#burn').style.setProperty('--charge',Math.round(charge*100)+'%')
  $('#burn').classList.toggle('ready',r.charge>=.999||boost)
  $('#hop').classList.toggle('jumping',r.jump>0)
  const msg=hint()
  if($('#message').textContent!==msg)$('#message').innerHTML=msg?'<span>'+msg+'</span>':''
  if(noticeUntil<r.time)text('#notice','')
  sound.drive(r.speed,r.warp)
}
function bank(){
  if(!race)return
  prefs.bank+=race.gems-lastCash
  lastCash=race.gems
  if(state!=='flight'||race.done)prefs.best[bestKey()]=Math.max(race.score,prefs.best[bestKey()]||0)
  if(race.win&&race.mode===0&&!prefs.completed.includes(race.level))prefs.completed.push(race.level)
  save()
}
function start(){
  bank()
  hide()
  race=new Flight(prefs.level,prefs.mode,prefs.ship,event)
  lastCash=0;noticeUntil=0;gesture=null
  text('#notice','')
  state='flight'
  $('#menu').hidden=true
  $('#arena').hidden=false
  scene.clear();hud()
  previous=performance.now()/1000
}
function home(){
  bank()
  hide()
  race=null;gesture=null
  state='menu'
  $('#menu').hidden=false;$('#arena').hidden=true
  setWorld(prefs.level)
  sound.drive(0,0)
}
function summary(paused){
  state=paused?'paused':'end'
  gesture=null
  const w=worlds[race.level]
  const last=race.level===3
  const best=prefs.best[bestKey()]||0
  text('#summary',w.name+'  /  '+modes[prefs.mode].name)
  text('#outcome',paused?'Пауза':race.win?(last?'За горизонтом':'Портал пройден'):'Крушение')
  text('#stat',paused?'Меняйте полосу, прыгайте и включайте форсаж.':Math.round(race.total*6)+' м   ·   '+(race.score>best?'Новый рекорд':'Рекорд '+best))
  text('#finalScore',race.score)
  text('#earned','+'+race.gems)
  text('#streak',race.maxCombo)
  text('#again',paused?'Продолжить':race.win?(last?'Пройти заново':'Дальше · '+worlds[race.level+1].name):'Ещё раз')
  bank()
  sound.drive(0,0)
  show('result')
}
function pause(){if(state==='flight'&&!race.finished)summary(true)}
function resume(){if(state==='paused'){state='flight';hide();previous=performance.now()/1000}}
$('#pause').onclick=pause
$('#home').onclick=home
$('#restart').onclick=$('#inspect').onclick=$('#learnPlay').onclick=start
$('#again').onclick=()=>{
  if(state==='paused'){resume();return}
  if(race.win){race=null;setWorld(prefs.level+1)}
  start()
}
function command(a){
  if(state!=='flight')return
  if(a==='boost'&&race.charge<.999&&race.boost<=0)notice('Заряд  '+Math.floor(race.charge*100)+'%')
  race.command(a)
}
$('#burn').onclick=()=>command('boost')
$('#hop').onclick=()=>command('jump')
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pause();bank()}
})
window.addEventListener('pagehide',bank)
window.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
  if(panel.open){
    if(state==='paused'&&e.code==='Space'){e.preventDefault();resume()}
    return
  }
  if(state==='menu'){
    if(e.code==='ArrowRight')setWorld(view.level+1)
    if(e.code==='ArrowLeft')setWorld(view.level-1)
    if(e.code==='Space'){e.preventDefault();start()}
    return
  }
  const action={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',KeyW:'jump',ArrowUp:'jump',Space:'boost',ShiftLeft:'boost'}[e.code]
  if(action){e.preventDefault();command(action)}
  if(e.code==='KeyP'||e.code==='Escape'){e.preventDefault();pause()}
})
window.addEventListener('pointerdown',e=>{
  if(panel.open||e.target.closest('button')||gesture||e.button!==0)return
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
})
window.addEventListener('pointermove',e=>{
  if(e.pointerType==='mouse'){
    view.mx=e.clientX/innerWidth*2-1
    view.my=e.clientY/innerHeight*2-1
  }
  if(gesture?.id!==e.pointerId||state!=='flight')return
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
  if(Math.max(Math.abs(dx),Math.abs(dy))<(gesture.moved?68:24))return
  if(Math.abs(dy)>Math.abs(dx))command(dy<0?'jump':'boost')
  else command(dx>0?'right':'left')
  gesture.x=e.clientX;gesture.y=e.clientY;gesture.moved=true
})
window.addEventListener('pointerup',e=>{
  if(gesture?.id!==e.pointerId)return
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
  if(state==='menu'&&Math.abs(dx)>50)setWorld(view.level-Math.sign(dx))
  if(state==='flight'&&!gesture.moved){
    if(dy<-30)command('jump')
    else command((Math.abs(dx)>30?dx:e.clientX-innerWidth*.5)<0?'left':'right')
  }
  gesture=null
})
window.addEventListener('pointercancel',()=>gesture=null)
function frame(ms){
  requestAnimationFrame(frame)
  const now=ms/1000,dt=Math.max(0,Math.min(.1,now-previous))
  previous=now
  if(document.hidden)return
  if(state==='flight'){
    const steps=Math.max(1,Math.ceil(dt*120))
    for(let i=0;i<steps;i++)race.tick(dt/steps)
    if(now-lastHUD>1/24){lastHUD=now;hud()}
    scene.draw(view,race,now,dt)
    if(race.done)summary(false)
  }else if(state==='menu'){
    if(panel.open&&!$('#hangar').hidden)preview(now)
    if(!panel.open)scene.draw(view,null,now,dt)
  }
}
setWorld(prefs.level)
requestAnimationFrame(frame)
