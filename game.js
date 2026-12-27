export function createGame(canvas, callbacks) {
  const c = canvas.getContext('2d')
  const track = document.querySelector('#tracks')
  const tau = Math.PI * 2, {sin, cos, random} = Math
  const delta = a => Math.atan2(sin(a), cos(a))
  const ice = '#73faff', red = '#ff465f'
  const held = new Set()
  let running = false, active = false, frame, last, angle, target, time, level, goal, score, lives, next, count, previous
  let streak=0
  let drops = [], sparks = [], x, y, radius
  canvas.style.touchAction = 'none'
  function aim(e) {
    if (!running || !radius) return
    const box = canvas.getBoundingClientRect()
    const dx = e.clientX-box.left-x, dy = e.clientY-box.top-y
    if (Math.hypot(dx,dy)>10) target = Math.atan2(dy,dx)
  }
  canvas.addEventListener('pointermove',aim)
  canvas.addEventListener('pointerdown',aim)
  const directions = {ArrowLeft:-1, ArrowRight:1, KeyA:-1, KeyD:1}
  window.addEventListener('keydown',e=>{
    if (running && directions[e.code]) {
      e.preventDefault()
      if (!held.has(e.code)) target = angle + directions[e.code]*0.13
      held.add(e.code)
    }
  })
  window.addEventListener('keyup', e=>held.delete(e.code))
  window.addEventListener('blur',()=>held.clear())
  function circle(px,py,r,color) {
    c.fillStyle=color
    c.beginPath()
    c.arc(px,py,r,0,tau)
    c.fill()
  }
  function line(a,b,width,color) {
    c.strokeStyle=color
    c.lineWidth=width
    c.beginPath()
    c.arc(x,y,radius,a,b)
    c.stroke()
  }
  function burst(px,py,ok) {
    for(let i=0;i<24;i++){
      const a=random()*tau, v=35+random()*135
      sparks.push({px,py,dx:v*cos(a),dy:v*sin(a),life:.55,color:ok?ice:red})
    }
    sparks.push({px,py,dx:0,dy:-60,life:.65,color:ok?ice:red,text:ok?'+1':'−1'})
  }
  function draw(now) {
    const dt=Math.min(.05,(now-last)/1000)
    last=now
    const rect=track.getBoundingClientRect(), box=canvas.getBoundingClientRect()
    const dpr=Math.min(2,window.devicePixelRatio || 1)
    if(canvas.width!==Math.round(box.width*dpr)||canvas.height!==Math.round(box.height*dpr)){
      canvas.width=Math.round(box.width*dpr)
      canvas.height=Math.round(box.height*dpr)
    }
    c.setTransform(dpr,0,0,dpr,0,0)
    c.clearRect(0,0,box.width,box.height)
    x=rect.left+rect.width/2-box.left
    y=rect.top+rect.height/2-box.top
    radius=rect.width*.52
    time+=dt
    let dir = 0
    for (const key of held) dir+=directions[key]
    if(dir) target+=dir*4.65*dt
    angle+=delta(target-angle)*(1-Math.exp(-19*dt))
    const half=.44-level*.022
    c.lineCap='round'
    c.shadowBlur=0
    line(0,tau,4,'#10263466')
    line(0,tau,1.5,'#c7fcff99')
    c.shadowColor=ice
    c.shadowBlur=18
    line(angle-half,angle+half,14,'#5edaff66')
    line(angle-half,angle+half,7,'white')
    const px=x+cos(angle)*radius, py=y+sin(angle)*radius
    circle(px,py,14,'#7bf3ff99')
    circle(px,py,10,'white')
    if(time>=next){
      const bad=count%4===2 || (level>1 && count%4===3 && random()<.45)
      const a=bad?previous+(random()-.5)*.24:count===0?-.95:random()*tau
      drops.push({a,bad,t:0,turn:count%2?1:-1})
      previous=a
      count++
      next=time+1.36-level*.16
    }
    for (const d of drops) {
      d.t+=dt/(2.38-.23*level)
      // A knot weaves side to side, petals unfurl, and a helix spirals.
      const bend=[0,.31*sin(d.t*tau)*d.turn,.8*d.turn*(1-d.t)**2,1.3*(d.t-1)][level]
      const path=d.a+bend
      const dx=cos(path),dy=sin(path)
      const r=radius*d.t, u=x+dx*r,v=y+dy*r, color=d.bad?red:ice
      c.save()
      c.translate(u,v)
      c.rotate(path)
      c.shadowColor=color
      c.shadowBlur=12
      const length=Math.min(70,r)
      const glow=c.createLinearGradient(-length,0,0,0)
      glow.addColorStop(0,color+'00')
      glow.addColorStop(1,color)
      c.fillStyle=glow
      c.beginPath()
      c.moveTo(-length,0); c.lineTo(0,-5); c.lineTo(0,5); c.fill()
      if(!d.bad) c.rotate(time*2)
      c.beginPath()
      for(let j=0;j<8;j++){
        const s=j%2?6:(d.bad && j%4?8:17)
        c.lineTo(cos(j*tau/8)*s,sin(j*tau/8)*s)
      }
      c.closePath()
      c.fillStyle=color
      c.fill()
      c.lineWidth=1.5
      c.strokeStyle='white'
      c.stroke()
      circle(0,0,4,'white')
      c.restore()
      if(d.t>=1){
        const hit=Math.abs(delta(d.a-angle))<=half+.05
        if(!d.bad || hit){
          const ok=hit && !d.bad
          if(ok){
            score++
            streak++
            if(streak%4===0 && lives<3){
              lives++
              sparks.push({px:x,py:y,dx:0,dy:-27,life:1.1,color:ice,text:'+1 ♥'})
            }
          } else {lives--;streak=0}
          burst(u,v,ok)
          callbacks.hud(score,lives,goal)
        }
      }
    }
    drops=drops.filter(d=>d.t<1)
    c.shadowBlur=7
    for(const s of sparks){
      s.px+=s.dx*dt
      s.py+=s.dy*dt
      s.life-=dt
      c.globalAlpha=Math.min(1,Math.max(0,s.life*3))
      c.shadowColor=s.color
      if(s.text){
        c.font='bold 23px sans-serif'
        c.fillStyle='white'
        c.textAlign='center'
        c.fillText(s.text,s.px,s.py-10)
      } else circle(s.px,s.py,2,s.color)
    }
    c.globalAlpha=1
    sparks=sparks.filter(s=>s.life>0)
    if(lives<=0 || score>=goal){
      active=running=false
      held.clear()
      callbacks.end(score>=goal,score)
    } else if(running) frame=requestAnimationFrame(draw)
  }
  function pause(){
    running=false
    held.clear()
    cancelAnimationFrame(frame)
  }
  function stop(){
    pause()
    active=false
    c.clearRect(0,0,canvas.width,canvas.height)
  }
  function resume(){
    if(!active || running) return
    running=true
    last=performance.now()
    frame=requestAnimationFrame(draw)
  }
  function start(i=0){
    stop()
    active=true
    level=i
    goal=8+2*i
    streak=0
    lives=3
    score=time=count=0
    next=.32
    drops=[]
    sparks=[]
    angle=target=-Math.PI/2
    callbacks.hud(score,lives,goal)
    resume()
  }
  return {start,pause,resume,stop,move(dir){if(running)target+=dir*.32}}
}
