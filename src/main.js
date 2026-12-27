import { worlds, modes, num } from './data.js'
import { createScene } from './render.js'
import { fleet, drawShip } from './craft.js'
import { Flight, gemGoals } from './race.js'
import { sound } from './audio.js'

const $=s=>document.querySelector(s)
const all=s=>document.querySelectorAll(s)
const text=(selector,value)=>{
  const el=$(selector)
  if(el.textContent!==String(value))el.textContent=value
}
let prefs={level:0,mode:0,ship:0,owned:[0],bank:0,best:{},completed:[],stars:{}}
const storageKey='forma-dimensions-v1'
try{Object.assign(prefs,JSON.parse(localStorage.getItem(storageKey)))}catch{}
const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify(prefs))}catch{}}
const view={mx:0,my:0,level:prefs.level,ship:prefs.ship}
const scene=createScene($('#flight'))
const panel=$('#panel')
let race=null,state='menu',chosen=prefs.ship,gesture,previous=0
let lastHUD=0,lastCash=0
const bestKey=()=>prefs.mode===0?'level'+prefs.level:'mode'+prefs.mode
function awards(level){
  const n=prefs.stars[level]||0
  return '★'.repeat(n)+'☆'.repeat(3-n)
}
function setWorld(index){
  view.level=prefs.level=(index+4)%4
  const w=worlds[view.level]
  document.documentElement.style.setProperty('--tint',w.light)
  text('#name',w.name)
  text('#objective',prefs.mode===0?'Финишируй первым':prefs.mode===1?'Продержись дольше':'Свободный полёт')
  const stars=Object.values(prefs.stars).reduce((a,b)=>a+b,0)
  text('#goals',prefs.mode===0?stars+' / 12 ★   ·   Победа, без урона, сбор '+gemGoals[view.level]+' ◆':'')

  text('#level',(prefs.mode===0?'Мир ':'Старт ')+num(view.level+1)+' / 04'+(prefs.mode===0?'   '+awards(view.level):''))
  text('#records',fleet[view.ship].name+'   /   '+(prefs.mode===2?'Свободный полёт':'Рекорд  '+(prefs.best[bestKey()]||0)))
  text('#bank span',prefs.bank)
  text('#modeDesc',modes[prefs.mode].desc)
  text('#worldDesc',w.story)
  all('[data-mode]').forEach((el,i)=>el.setAttribute('aria-pressed',i===prefs.mode))
  all('.tiles button').forEach((el,i)=>{
    el.setAttribute('aria-pressed',i===view.level)
    el.querySelector('small').textContent=num(i+1)+(prefs.mode===0?'   '+awards(i):'')+(prefs.completed.includes(i)?'  ✓':'')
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
  text('#cost',owned?(i===prefs.ship?'Выбран':'В ангаре'):ship.price.toLocaleString('ru-RU')+' ◆')
  text('#perkDesc',ship.desc)
  text('#wallet','  /  '+prefs.bank+' ◆')
  all('#ships button').forEach((el,j)=>el.setAttribute('aria-pressed',i===j))
  text('#equip',owned?(i===prefs.ship?'В полёт':'Выбрать'):prefs.bank>=ship.price?'Открыть за '+ship.price+' ◆':'Нужно ещё '+(ship.price-prefs.bank)+' ◆')
  $('#equip').disabled=!owned&&prefs.bank<ship.price
}
fleet.forEach((ship,i)=>{
  const b=document.createElement('button')
  b.textContent=ship.name
  b.style.setProperty('--ship',ship.light)
  b.onclick=()=>pick(i)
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
  drawShip(c,{id:chosen,x:w/2,y:h*.50,size:Math.min(w*.55,h*(chosen>=3?.78:.90)),yaw:Math.sin(t)*.5,bank:.22*Math.cos(t),elevation:.59,time:t,jet:.4,formation:true})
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
function event(kind){
  scene.burst(kind)
  sound.event(kind)
  if(kind==='world')document.documentElement.style.setProperty('--tint',worlds[race.level].light)
  if(kind==='hit'&&navigator.vibrate)navigator.vibrate(38)
  if(kind==='gem'&&race.gems%10===0)bank()
}
function hud(){
  const r=race
  text('#stage',num(r.level+1)+' / '+worlds[r.level].name)
  text('#score',r.score)
  text('#gemCount',r.mode===0&&r.gems<gemGoals[r.level]?r.gems+'/'+gemGoals[r.level]:r.gems)
  text('#combo',r.multiplier>1?'×'+r.multiplier:'')
  text('#meters',Math.round(r.total*6)+' м')
  text('#speed b',Math.round(r.speed*21.6))
  $('.track i').style.transform='scaleX('+r.progress+')'
  $('#opponent').hidden=!r.rival
  if(r.rival)$('#opponent').style.left=Math.min(100,r.rival.d/r.length*100)+'%'
  all('#lives i').forEach((i,j)=>i.classList.toggle('on',r.lives>j))
  const boost=r.boost>0
  const charge=boost?r.boost/r.boostDuration:r.charge
  $('#burn').style.setProperty('--charge',Math.round(charge*100)+'%')
  $('#burn').classList.toggle('ready',r.ready)
  $('#hop').classList.toggle('jumping',r.jump>0)
  $('#burn').classList.toggle('active',boost)
  $('#burn').classList.toggle('draft',r.drafting&&!r.ready)
  if($('#burn').getAttribute('aria-disabled')!==String(!r.ready))
    $('#burn').setAttribute('aria-disabled',String(!r.ready))
  $('#hop').classList.toggle('roll',!!r.roll)
  text('#burn b',boost?r.boost.toFixed(1)+' с':r.cooldown>0?'↻ '+r.cooldown.toFixed(1)+' с':r.ready?'Форсаж':'⚡ '+Math.floor(charge*100)+'%')
  const place=r.place||(r.rival?.d>r.d?2:1)
  text('#rank',r.rival?place+' / 2':'')
  $('#lives').classList.toggle('protected',r.shield)
  $('#rank').classList.toggle('first',place===1)
  sound.drive(r.speed,r.warp)
}
function bank(){
  if(!race)return
  prefs.bank+=race.gems+race.bonus-lastCash
  lastCash=race.gems+race.bonus
  if(state!=='flight'||race.done)prefs.best[bestKey()]=Math.max(race.score,prefs.best[bestKey()]||0)
  if(race.win&&race.mode===0){
    if(!prefs.completed.includes(race.level))prefs.completed.push(race.level)
    prefs.stars[race.level]=Math.max(race.stars,prefs.stars[race.level]||0)
  }
  save()
}
function start(){
  bank()
  hide()
  race=new Flight(prefs.level,prefs.mode,prefs.ship,event)
  lastCash=0;gesture=null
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
  const previousStars=Object.entries(prefs.stars).reduce((total,[key,n])=>total+(Number(key)===race.level?0:n),0)
  const complete=previousStars+race.stars===12
  const title=race.outpaced?'Второе место':race.win?(complete?'12 из 12 звёзд':'Победа'):'Крушение'
  text('#outcome',paused?'Пауза':title)
  const record=race.score>best?'Новый рекорд':'Рекорд '+best
  const result=race.outpaced?'Соперник впереди на '+Math.ceil((race.rival.d-race.length)*6)+' м. Используйте разгон и форсаж.':
    Math.round(race.total*6)+' м   ·   '+record
  text('#stat',paused?modes[race.mode].desc:result)
  $('#medals').hidden=race.mode!==0
  if(race.mode===0){
    const target=gemGoals[race.level]
    const marks=[race.win,race.hits===0,race.gems>=target]
    const goals=['Победа','Без урона',Math.min(target,race.gems)+' / '+target+' ◆']
    const details=goals.map((goal,i)=>'<span class="'+(marks[i]&&race.win?'gold':'')+'">'+
      (marks[i]&&race.win?'★':'☆')+' '+goal+'</span>').join('')
    $('#medals').innerHTML=details
    if(race.bonus)$('#medals').insertAdjacentHTML('beforeend','<small>Награда за гонку +'+race.bonus+' ◆</small>')
  }
  text('#finalScore',race.score)
  text('#earned','+'+(race.gems+race.bonus))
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
    else if(dy>30)command('boost')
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
    if(now-lastHUD>1/65){lastHUD=now;hud()}
    scene.draw(view,race,now,dt)
    if(race.done)summary(false)
  }else if(state==='menu'){
    if(panel.open&&!$('#hangar').hidden)preview(now)
    if(!panel.open)scene.draw(view,null,now,dt)
  }
}
setWorld(prefs.level)
requestAnimationFrame(frame)
