import { createGame } from './game.js'
import { works } from './data.js'
import { mount, satellites } from './scene.js'
const $=s=>document.querySelector(s)
const state={index:0,rx:0,ry:0,x:0,y:0,zoom:1,inspect:false,dragging:false,direction:1}
const panel=$('#panel')
const canvas=$('#scene')
const num=i=>String(i+1).padStart(2,'0')
works.forEach(({name,colors},i)=>{
  const div=document.createElement('div')
  div.className='sky'
  colors.forEach((v,j)=>div.style.setProperty(['--glow','--sky','--mid','--dark'][j],v))
  $('#sky').append(div)
  for(const holder of [$('.thumbs'),$('.tiles')]){
    const button=document.createElement('button')
    button.innerHTML='<img alt="" draggable="false" src="./thumb'+i+'.webp">'+(holder.classList.contains('tiles')?'<span>'+name+'</span>':'')
    button.setAttribute('aria-label',name)
    button.onclick=()=>{closePanel();setWork(i)}
    holder.append(button)
  }
})
function dust(){
  const c=$('#dust'), d=Math.min(devicePixelRatio,2)
  c.width=innerWidth*d;c.height=innerHeight*d
  const ctx=c.getContext('2d')
  ctx.scale(d,d)
  let seed=8
  const rng=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=0;i<innerWidth*innerHeight/2550;i++){
    const x=rng()*innerWidth,y=rng()*innerHeight
    const r=.23+rng()**4*1.12
    ctx.beginPath()
    ctx.fillStyle='rgba(228,243,255,'+(.18+rng()*.57)+')'
    ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
    if(r>1.31){
      let g=ctx.createRadialGradient(x,y,0,x,y,6)
      g.addColorStop(0,'#def4ff32');g.addColorStop(1,'#a8cdff00')
      ctx.fillStyle=g;ctx.fillRect(x-9,y-9,18,18)
    }
  }
}
dust();addEventListener('resize',dust)
function reset(){
  state.rx=state.ry=0
}
function setWork(i,dir=Math.sign(i-state.index)||1){
  i=(i+works.length)%works.length
  state.index=i;state.direction=dir
  reset()
  const work=works[i]
  $('h1').textContent=work.name
  const target=8+i*2
  $('#subtitle').textContent='Поймайте '+target+' голубых искр на орбите.\nИзбегайте красных осколков.'
  $('#level').textContent='Уровень '+num(i)+'  /  '+['Старт','Импульс','Разгон','Предел'][i]
  $('#num').textContent=num(i)
  $('.progress div').style.width=(25*(i+1))+'%'
  document.querySelectorAll('.sky').forEach((el,j)=>el.classList.toggle('current',i===j))
  document.querySelectorAll('.thumbs button, .tiles button').forEach((el,j)=>el.setAttribute('aria-pressed',j%4===i))
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
    $('.copy').animate([{opacity:0,transform:'translateY('+dir*24+'px)'},{opacity:1,transform:'none'}],{duration:570,easing:'cubic-bezier(.15,.7,.3,1)'})
  }
  const img=$('.still')
  img.src='./object'+i+'.webp'
  if(!matchMedia('(prefers-reduced-motion:reduce)').matches){
    img.animate([{opacity:0,translate:(dir*28)+'% 0',scale:.45,rotate:(dir*40)+'deg'},{opacity:1,translate:'0 0',scale:1,rotate:'0deg'}],{duration:860,easing:'cubic-bezier(.15,.7,.3,1)'})
  }
  $('.satellites').style.filter='hue-rotate('+[0,48,175,-35][i]+'deg)' 
}
function select(dir){setWork(state.index+dir,dir)}
setWork(0)
const poster=$('#poster')
for(const [x,y,r,z] of satellites){
  const ball=new Image()
  ball.src='./thumb4.webp'
  const f=6/(6-z)
  ball.style.cssText='left:'+(50+x*f*50)+'%;top:'+(50-y*f*50)+'%;width:'+(100*r*f)+'%;animation-delay:'+(-r*36)+'s'
  $('.satellites').append(ball)
}
try{mount(canvas,state)}catch(e){
  console.warn('3D preview unavailable',e)
  document.body.classList.add('no-gl')
}
function movePoster(){
  if(!poster.hidden){
    const twist=document.body.classList.contains('no-gl')?(state.ry-state.rx):0
    poster.style.transform='translate3d('+state.x*14+'px,'+(-state.y*12)+'px,0) perspective(1200px) rotateY('+state.x*6+'deg) rotateX('+state.y*6+'deg)'
    $('.still').style.transform='scale('+(state.zoom*(state.inspect?1.12:1))+') rotate('+twist+'rad)'
    $('.satellites').style.transform='translate3d('+state.x*14+'px,'+(-state.y*14)+'px,0)'
  }
  requestAnimationFrame(movePoster)
}
movePoster()
$('#prev').onclick=()=>select(-1)
$('#forward').onclick=()=>select(1)
function openPanel(id){
  document.querySelectorAll('article').forEach(el=>el.hidden=el.id!==id)
  panel.showModal()
  $('#dismiss').focus()
}
function closePanel(){panel.close()}
$('#collection').onclick=()=>openPanel('catalog')
$('#about').onclick=()=>openPanel('info')
$('#menu').onclick=()=>openPanel('mobileNav')
$('#dismiss').onclick=closePanel
$('#exploreAll').onclick=()=>{closePanel();start()}
$('#gallery').onclick=()=>{closePanel();start()}
$('.logo').onclick=()=>setWork(0)
document.querySelectorAll('[data-page]').forEach(el=>el.onclick=()=>{
  closePanel();$('#'+el.dataset.page).click()
})
panel.onclick=e=>{
  if(e.target!==panel)return
  const b=panel.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closePanel()
}
let mode='menu', won=false, previous=0, livesLeft=3
function effect(success){
  if(audio?.state!=='running')return
  const tone=audio.createOscillator(),gain=audio.createGain(),t=audio.currentTime
  tone.type=success?'sine':'triangle'
  tone.frequency.setValueAtTime(success?480:170,t)
  tone.frequency.exponentialRampToValueAtTime(success?1040:46,t+.13)
  gain.gain.setValueAtTime(.08,t)
  gain.gain.exponentialRampToValueAtTime(.0001,t+.23)
  tone.connect(gain).connect(audio.destination)
  tone.start();tone.stop(t+.24)
}
const game=createGame($('#game'),{
  hud(score,lives,goal){
    if(score>previous||lives<livesLeft){
      const ok=score>previous
      effect(ok)
      const glow=ok?'#69f8ff':'#ff3e59'
      $('#game').animate([{boxShadow:'inset 0 0 65px '+glow+'55'},{boxShadow:'inset 0 0 0 transparent'}],{duration:420})
      $(ok?'#score':'#lives').animate([{scale:1.2,color:glow},{scale:1}],{duration:320})
    }
    previous=score;livesLeft=lives
    $('#score strong').textContent=score
    $('#score small').textContent=' / '+goal
    $('#lives').textContent='♥'.repeat(Math.max(lives,0))+'♡'.repeat(Math.max(0,3-lives))
  },
  end(win,score){
    mode='result';won=win
    let best=score
    try{
      const key='forma-level-'+state.index
      best=Math.max(score,Number(localStorage.getItem(key))||0)
      localStorage.setItem(key,best)
    }catch{}
    showResult(win?(state.index===3?'Победа!':'Пройдено'):'Щит разбит', 'Искры  '+score+'   ·   Рекорд  '+best,win?(state.index===3?'С начала':'Следующий уровень'):'Ещё раз')
  }
})
function showResult(title,text,action){
  $('#summary').textContent=$('#stage').textContent
  $('#outcome').textContent=title
  $('#stat').textContent=text
  $('#again').textContent=action
  $('#result').hidden=false
  $('#pause').disabled=true
  $('#again').focus({preventScroll:true})
}
function arena(active){
  state.play=active
  state.x=state.y=0
  reset()
  document.body.classList.toggle('playing',active)
  $('#arena').hidden=!active
  $('#result').hidden=true
  $('#pause').disabled=false
  dispatchEvent(new Event('resize'))
}
function start(){
  mode='playing';previous=0;livesLeft=3
  arena(true)
  $('#stage').textContent=num(state.index)+' / '+works[state.index].name
  $('#instruction').textContent=[matchMedia('(pointer:coarse)').matches?'Ведите пальцем вокруг ядра':'Вращайте щит мышью или стрелками ← →','Искры меняют направление в полёте','Ловите искры на изгибах лепестков','Следите за поворотом спирали'][state.index]
  game.start(state.index)
}
function pause(){
  if(mode==='playing'){
    game.pause();mode='paused'
    showResult('Пауза','Ловите голубые искры, пропускайте красные осколки.','Продолжить')
  }else if(mode==='paused'){
    mode='playing';$('#result').hidden=true;$('#pause').disabled=false;game.resume()
  }
}
$('#inspect').onclick=start
$('#pause').onclick=pause
$('#again').onclick=()=>{
  if(mode==='paused')return pause()
  if(won)select(1)
  start()
}
$('#home').onclick=()=>{game.stop();mode='menu';arena(false)}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='playing')pause()})
let drag,lastScroll=-900
window.addEventListener('pointermove',e=>{
  if(panel.open||state.play)return
  if(e.pointerType==='mouse'){
    state.x=e.clientX/innerWidth*2-1;state.y=1-e.clientY/innerHeight*2
  }
  if(!drag||drag.id!==e.pointerId)return
  const k=4/Math.min(innerHeight,innerWidth)
  state.rx=drag.rx+(e.clientY-drag.y)*k
  state.ry=drag.ry+(e.clientX-drag.x)*k
})
canvas.onpointerdown=e=>{
  if(drag)return
  canvas.setPointerCapture(e.pointerId)
  state.dragging=true
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,rx:state.rx,ry:state.ry,t:performance.now()}
}
canvas.onpointercancel=()=>{state.dragging=false;drag=null}
canvas.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(e.pointerType==='touch'&&!state.inspect&&performance.now()-drag.t<380&&Math.abs(dx)>Math.max(Math.abs(dy)*1.5,65))select(-Math.sign(dx))
  state.dragging=false;drag=null
}
window.addEventListener('wheel',e=>{
  if(panel.open||e.ctrlKey||state.play)return
  if(Math.abs(e.deltaY)>9&&performance.now()-lastScroll>900){
    select(Math.sign(e.deltaY));lastScroll=performance.now()
  }
},{passive:true})
window.addEventListener('keydown',e=>{
  if(panel.open||e.ctrlKey||e.altKey||e.metaKey)return
  if(state.play){
    if(e.code==='Space'||e.key==='Escape'){
      e.preventDefault()
      if(!e.repeat)pause()
    }
    return
  }
  if(e.code==='Space'&&document.activeElement===document.body){e.preventDefault();start()}
  if(['ArrowRight','ArrowDown','ArrowUp','ArrowLeft'].includes(e.key))select(['ArrowRight','ArrowDown'].includes(e.key)?1:-1)
})
const full=$('#full')
if(!document.fullscreenEnabled)full.hidden=true
full.onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
document.onfullscreenchange=()=>{
  const on=!!document.fullscreenElement
  full.title=on?'Выйти из полноэкранного режима':'Полный экран'
  full.setAttribute('aria-label',full.title)
  full.querySelector('use').setAttribute('href',on?'#collapse':'#expand')
}
let audio
$('#sound').onclick=async()=>{
  if(!audio){
    audio=new AudioContext()
    const length=audio.sampleRate*5,buffer=audio.createBuffer(2,length,audio.sampleRate)
    for(let i=0;i<2;i++){
      const data=buffer.getChannelData(i)
      for(let j=0;j<length;j++) data[j]=Math.random()*2-1
    }
    const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),volume=audio.createGain()
    source.buffer=buffer;source.loop=true;filter.type='lowpass';filter.frequency.value=280
    volume.gain.value=.18
    const wind=audio.createOscillator(),breath=audio.createGain()
    wind.frequency.value=.088;breath.gain.value=145
    wind.connect(breath).connect(filter.frequency)
    source.connect(filter).connect(volume).connect(audio.destination)
    source.start();wind.start()
    await audio.resume()
  } else if(audio.state==='running')await audio.suspend()
  else await audio.resume()
  const on=audio.state==='running'
  $('#sound').setAttribute('aria-pressed',on)
  $('#sound').title=on?'Выключить звук':'Включить звук'
  $('#sound').setAttribute('aria-label',$('#sound').title)
}
