import { worlds } from './data.js'
import { drawShip, fleet, haze } from './craft.js'
import { clamp, laneAt } from './race.js'

const {sin,cos,min,max,abs,PI,floor,hypot}=Math
const TAU=2*PI
const sky=worlds.map(w=>{const img=new Image();img.src=w.sky;return img})
const n01=n=>{const r=sin(n*32.143)*43758.5453;return r-floor(r)}
const white='#edfbff',red='#ff294e',yellow='#ffdb59'
const blend=(a,b,t)=>a+(b-a)*t
const reduced=matchMedia('(prefers-reduced-motion:reduce)')

function path(c,pts,close=true){
  c.beginPath()
  for(let i=0;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1])
  if(close)c.closePath()
}
function solid(c,fill,pts,outline,width=1){
  path(c,pts)
  c.fillStyle=fill;c.fill()
  if(outline){c.strokeStyle=outline;c.lineWidth=width;c.stroke()}
}
function line(c,color,w,...pts){
  path(c,pts,false);c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function circle(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill()
}
function gradient(c,x,y,a,b,...colors){
  const g=c.createLinearGradient(x,y,a,b)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}
function arc(c,x,y,r,u,v,width,col){
  c.beginPath();c.arc(x,y,r,u,v);c.strokeStyle=col;c.lineWidth=width;c.stroke()
}
function ray(c,x,y,w,color){
  const strip=gradient(c,x-w,y,x+w,y,color+'00',color+'60','#ffffff',color+'60',color+'00')
  c.fillStyle=strip
  c.fillRect(x-w,y-1,w*2,2)
  haze(c,x,y,w*.55,color,.5,.085)
}

// World-space sweep of a banked road. The camera looks ahead to the next bend.
function center(s,level){
  const p=s+level*74
  return (3.3+level*.38)*sin(p*.046)+1.2*sin(p*.094)
}
function rise(s,level){return .67*sin(s*.079+level*3)+.33*sin(s*.131)}
function projection(view){
  const {w,h,d,x,menu,level,warp,time,portrait}=view
  const side=menu&&!portrait
  const unit=menu?min(w*.292,h*.31):min(w*.26,h*.245)
  const f=min(w*1.23,h*(menu?.76:.895))*(1-warp*.13)
  const near=f/unit
  const middle=side?w*.671:w*.5
  const horizon=h*(menu?(portrait?.34:.426):.414)
  const sy=h*(menu?(portrait?.527:.652):portrait?.717:.737)
  const eye=(sy-horizon)/unit+.24
  const offset=center(d,level)
  const yaw=(center(d+21,level)-offset)/21
  const base=rise(d,level)
  const pitch=(rise(d+18,level)-base)/18
  const travel=menu?.47:1
  const lean=(sin(d*.046+level*3.4)*.078+sin(d*.095)*.039)*travel
  function slice(z){
    const scale=f/max(.14,near+z)
    const lateral=(center(d+z,level)-offset-yaw*z)*travel
    const vertical=(rise(d+z,level)-base-pitch*z)*travel
    const angle=lean*.76+.094*(sin((d+z)*.083)-sin(d*.083))*travel
    const dx=cos(angle)*scale,dy=sin(angle)*scale
    const cx=middle+(lateral-x*(portrait?.275:.2))*scale
    const cy=horizon+(eye-vertical)*scale
    return {cx,cy,scale,angle,at:(a,b=0)=>[cx+a*dx+b*dy,cy+a*dy-b*dx]}
  }
  return {slice,unit,near,middle,horizon,yaw,lean,eye}
}

function drawSky(c,view){
  const {w,h,level,middle,horizon,yaw,menu,x,time,portrait}=view
  const image=sky[level],p=worlds[level]
  c.fillStyle=p.deep;c.fillRect(0,0,w,h)
  const iw=max(w*1.17,h*1.52),ih=iw*1440/2048
  const shift=menu&&!portrait?-.06*iw:-.04*iw
  const px=clamp(middle-iw*.5+shift-yaw*iw*.103-x*iw*.009,w-iw,0)
  const py=clamp(horizon-ih*.473+sin(time*.16)*5,h-ih,0)
  if(image.naturalWidth)c.drawImage(image,px,py,iw,ih)
  const g=gradient(c,0,horizon*.7,0,h,p.deep+'00',p.deep+'22','#0106168c')
  c.fillStyle=g;c.fillRect(0,0,w,h)
}

function beams(c,v){
  const {w,h,time,warp,menu,middle,horizon,d,palette}=v
  const t=d*.0025+time*.018
  for(let j=0;j<(menu?66:117);j++){
    const a=TAU*n01(j*73)
    const b=(n01(j*52+12)+t*(.94+n01(j+7)))%1
    const r=(.055+b*b*.92)*max(w,h)
    const x=middle+r*cos(a),y=horizon+sin(a)*r
    if(x<-15||y<-15||x>w+15||y>h+15)continue
    const q=(menu?.002:.014+warp*.095)*r
    line(c,j%4?palette.light+'96':'#ffffffae',.48+b*1.2,[x,y],[x+cos(a)*q,y+sin(a)*q])
  }
}

// Polygonal superstructure with segmented metal plating and emissive insets.
function ring(c,sl,P,clock,finish=false,menu=false){
  const [x,y]=sl.at(0,1.37),r=sl.scale*(finish?1.95:menu?2.16:2.31)
  if(r<6||r>2600)return
  const ink=finish?'#ffeb9c':P.light
  const span=finish?22:14,turn=TAU/span,spin=clock*(finish?.61:.116)
  c.save()
  c.translate(x,y)
  c.scale(1,.991)
  const sheen=gradient(c,-r,-r,r*.81,r*.94,'#08101c',P.mid,'#c7e9ff','#132345','#0a0c1a',P.light,'#1b2e4b')
  const core=gradient(c,-r,r,r,-r,'#13223c','#050821',P.mid,'#152347','#090b1e')
  arc(c,0,0,r,0,TAU,r*.134,core)
  arc(c,0,0,r*1.012,0,TAU,max(1,r*.029),ink)
  arc(c,0,0,r*.975,0,TAU,r*.074,P.mid+'77')
  if(r>60){
    arc(c,0,0,r*1.142,0,TAU,1,ink+'a0')
    arc(c,0,0,r*.919,0,TAU,max(.65,r*.005),ink)
  }
  for(let j=0;j<span;j++){
    const a=j*turn+spin,b=a+turn*.95
    arc(c,0,0,r*1.054,a,b,r*.104,sheen)
    arc(c,0,0,r*1.043,a+.009,b-.009,r*.064,core)
    arc(c,0,0,r*.976,a,b,max(.7,r*.028),sheen)
    arc(c,0,0,r*.951,a,b,max(.8,r*.012),white)
    if(r>55){
      arc(c,0,0,r*1.041,a+.035,b-.04,r*.012,j%3?ink:'#f7ffff')
      const X=cos(a)*r*.985,Y=sin(a)*r*.985
      circle(c,X,Y,max(1,r*.011),'#ffffff')
      if(j%2===0)haze(c,X,Y,r*.147,ink,.88)
    }
  }
  if(finish){
    const g=c.createRadialGradient(0,0,r*.05,0,0,r*.97)
    g.addColorStop(0,'#ffffff');g.addColorStop(.38,'#fffed756');g.addColorStop(.74,ink+'99');g.addColorStop(1,'#ffffff')
    circle(c,0,0,r*.95,g)
    for(let i=0;i<5;i++){
      const radius=.91*r*((i*.2+clock*.59)%1)
      arc(c,0,0,radius,0,TAU,2,'#ffffffa8')
    }
    ray(c,0,0,r*1.54,ink)
  }
  c.restore()
}

function pillar(c,sl,P,i,s){
  const wide=n01(i*5+s)*.76+.18
  const px=(2.84+4.4*n01(i+25*s))*s, py=-1.6+n01(i*7+s)*5.7
  if(sl.scale*abs(px)>c.canvas.width*1.4)return
  const drop=8
  const a=(x,y)=>sl.at(px+x*s,py+y)
  const tip=a(wide,.35)
  const fill=gradient(c,...a(0,.35),...a(0,-5),P.mid,'#0b142c',P.deep,'#050813')
  solid(c,fill,[a(0,0),tip,a(wide,-drop),a(0,-drop)])
  solid(c,'#060c1f',[a(0,0),a(-wide*.32,-.21),a(-wide*.32,-drop),a(0,-drop)])
  line(c,P.light+'cf',max(.5,sl.scale*.009),a(-wide*.32,-.21),a(0,0),tip)
  line(c,P.light+'77',max(.6,sl.scale*.016),a(0,0),a(0,-2.5))
  if(sl.scale>17){
    for(let k=0;k<6;k++){
      const h1=-.24-k*.37
      line(c,P.light+'6b',.85,a(.12*wide,h1),a(.74*wide,h1+.18))
    }
    line(c,P.light,max(1,sl.scale*.025),a(wide*.78,-.32),a(wide*.78,-2))
    if(i%2===0){
      const [x,y]=a(0,0)
      line(c,'#c9eeff',.85,[x,y],[x,y-sl.scale*.52])
      circle(c,x,y-sl.scale*.52,1.5,white)
      haze(c,x,y-sl.scale*.52,sl.scale*.22,P.light,.9)
    }
  }
}
function terrain(c,v){
  const {slice,d,palette:P,w,h,horizon,time,menu,near}=v
  const first=floor(d/4)
  for(let i=first+18;i>=first-1;i--){
    const z=i*4-d
    if(z<1-near)continue
    c.globalAlpha=clamp(1.15-z/72,.04,.94)
    const sl=slice(z)
    pillar(c,sl,P,i,1);pillar(c,sl,P,i,-1)
  }
  c.globalAlpha=1
  const gap=menu?39:45
  for(let i=floor(d/gap)+2;i>=floor(d/gap)-1;i--){
    const z=i*gap+(menu?6:15)-d
    if(z<-near*.84||z>78||(!menu&&v.length-d-z<12))continue
    c.globalAlpha=clamp(1.23-z/70,.05,1)
    ring(c,slice(z),P,time+i*4,false,menu)
  }
  c.globalAlpha=1
  const fog=gradient(c,0,horizon-h*.11,0,horizon+h*.22,P.fog+'00',P.mid+'24',P.deep+'0a','#01051500')
  c.fillStyle=fog;c.fillRect(0,0,w,h)
}

function road(c,v){
  const {slice,d,palette:P,near,horizon,h,w,middle,menu}=v
  const gap=1.6,first=floor((d-near+.08)/gap),last=floor((d+75)/gap)
  const far=last*gap-d
  let B=slice(far)
  // Opaque base prevents anti-aliasing seams between track panels.
  const sides=[[],[]]
  const segments=[]
  for(let i=last-1;i>=first;i--){
    const z=max(.12-near,i*gap-d),A=slice(z)
    sides[0].push(A.at(-1.6));sides[1].push(A.at(1.6))
    segments.push([i,z,A,B])
    B=A
  }
  solid(c,gradient(c,0,horizon,0,h,P.deep,'#03081b','#0a132b'),sides[0].concat(sides[1].reverse()))
  for(const [i,z,A,B1] of segments){
    B=B1
    const panel=(from,to,color,level=0)=>solid(c,color,[A.at(from,level),B.at(from,level),B.at(to,level),A.at(to,level)])
    const width=B.scale
    const fog=clamp(1.21-z/69,.23,1)
    c.globalAlpha=fog
    if(z<=32){
      panel(-1.52,1.52,i%2?P.mid+'25':P.mid+'14')
      for(const mid of [-1,0,1]){
        panel(mid-.446,mid+.446,i%2?'#02071755':'#09142b88')
        if(z<15){
          panel(mid-.397,mid-.384,P.light+'18')
          panel(mid+.384,mid+.397,P.light+'18')
        }
      }
      line(c,P.mid+'7a',max(.59,width*.006),A.at(-1.52),A.at(1.52))
    }
    for(const s of [-1,1]){
      panel(s*.485,s*.515,P.mid+'5a')
      panel(s*.496,s*.504,P.light+'95')
      if(i%3===0)panel(s*.488,s*.512,'#e1fbff')
      panel(s*1.419,s*1.457,P.mid+'6d')
      panel(s*1.48,s*1.6,'#070d1d')
      panel(s*1.49,s*1.52,P.light)
      solid(c,'#101937',[A.at(s*1.56),A.at(s*1.56,.087),B.at(s*1.56,.087),B.at(s*1.56)])
      panel(s*1.55,s*1.66,i%4===0?'#e1ffff':P.mid,.084)
      panel(s*1.56,s*1.601,white,.088)
      if(z<=27){
        panel(s*1.33,s*1.35,P.light+'7d')
        if(i%4===1)panel(s*1.36,s*1.42,white)
        if(i%3===0){
          line(c,P.light,width*.023,A.at(s*1.63,.08),A.at(s*1.63,.24))
          const [x,y]=A.at(s*1.63,.25)
          haze(c,x,y,width*.28,P.light,.69)
          circle(c,x,y,max(1.3,width*.029),white)
        }
      }
    }
  }
  c.globalAlpha=1
  // Light reflected from the vanishing point.
  const van=slice(49)
  haze(c,van.cx,van.cy,min(w,h)*.15,P.fog,.62,.56)
  ray(c,van.cx,van.cy,min(w,h)*.23,P.light)
}

function gem(c,sl,o,time){
  const x=o.x,[cx,cy]=sl.at(x,(o.high?1.07:.33)+.037*sin(o.z+time*5))
  const r=sl.scale*.137
  haze(c,cx,cy,r*2.7,'#ffb020',.61)
  haze(c,...sl.at(x,.01),r*1.25,'#ffc450',.57,.29)
  const off=sin(o.z*.05+time*3)*r*.48
  const top=[cx,cy-r*1.24],bottom=[cx,cy+r*1.23],left=[cx-r*.83,cy],right=[cx+r*.83,cy],mid=[cx+off,cy-r*.1]
  solid(c,'#fffadc',[left,top,right,bottom],'#ffdc62',1)
  solid(c,'#ffda45',[left,top,mid])
  solid(c,'#ff8704',[left,mid,bottom])
  solid(c,'#ffbd23',[bottom,mid,right])
  line(c,'#fffbd9',.9,left,top,right)
}

function wall(c,sl,x,sliding,time){
  const [cx,cy]=sl.at(x)
  const r=sl.scale
  const pt=(u,v)=>sl.at(u+x,v)
  const w=.477,h=1.16
  const side=cx>c.canvas.clientWidth*.5?-1:1
  const depth=side*.128
  solid(c,'#591431',[pt(side*w,0),pt(side*w,h-.125),pt(side*w+depth,h*.932),pt(side*w+depth,.135)],'#ff6886',.8)
  solid(c,'#aa2047',[pt(-w+.12,h),pt(-w+.13+depth,h+.085),pt(w-.13+depth,h+.085),pt(w-.12,h)],'#ff5670',.8)
  const body=gradient(c,cx,cy-h*r,cx,cy,'#fc3a64','#8e0c3f','#370924','#100720')
  haze(c,cx,cy,r*.84,red,.51,.22)
  solid(c,body,[pt(-w,0),pt(-w,h-.12),pt(-w+.12,h),pt(w-.12,h),pt(w,h-.12),pt(w,0)],'#ff4268',max(.8,.02*r))
  solid(c,'#230d25',[pt(-.37,.11),pt(-.37,.97),pt(.37,.97),pt(.37,.11)])
  for(let i=-1;i<=1;i++){
    const y=.44+.21*i
    line(c,i===0?'#ffc9cf':'#f8154f',r*.065,pt(-.25,y+.11),pt(0,y),pt(.25,y+.11))
  }
  line(c,'#ffe9e8',r*.023,pt(-w,.055),pt(-w,h-.12),pt(-w+.12,h),pt(w-.12,h),pt(w,h-.12),pt(w,.055))
  for(const s of [-1,1]){
    line(c,'#ff1749',r*.043,pt(.381*s,.13),pt(.381*s,.96))
    haze(c,...pt(.38*s,.91),r*.32,red,.77)
  }
  if(sliding){
    const y=1.28+sin(time*6)*.04
    line(c,'#ffffff',r*.04,pt(-.3,y),pt(.3,y))
    for(const s of [-1,1])line(c,'#ffffff',r*.04,pt(s*.21,y+.085),pt(s*.31,y),pt(s*.21,y-.085))
  }
}

function bar(c,sl,t){
  const r=sl.scale,pt=sl.at
  solid(c,'#ff133c83',[pt(-1.55,0),pt(1.55,0),pt(1.55,.238),pt(-1.55,.238)])
  line(c,'#ff1249',r*.093,pt(-1.58,.22),pt(1.58,.22))
  line(c,'#ffdbdd',r*.029,pt(-1.58,.22),pt(1.58,.22))
  for(const a of [-1,0,1]){
    const b=.46+.05*sin(t*9)
    haze(c,...pt(a,.19),r*.63,red,.7,.36)
    line(c,white,r*.038,pt(a-.13,b),pt(a,b+.13),pt(a+.13,b))
    line(c,white,r*.038,pt(a,b+.12),pt(a,b-.12))
  }
}
function power(c,sl,o,t){
  const repair=o.kind==='repair',clr=repair?'#55ffb1':'#61ddff',r=sl.scale
  const [x,y]=sl.at(o.x,.52+.045*sin(t*3))
  haze(c,x,y,r*.58,clr,.87)
  circle(c,x,y,r*.287,'#09162d')
  arc(c,x,y,r*.28,0,TAU,r*.023,clr)
  arc(c,x,y,r*.338,t*2,t*2+3.9,r*.016,clr)
  if(repair){
    line(c,clr,r*.091,[x-.15*r,y],[x+.15*r,y])
    line(c,clr,r*.091,[x,y-.15*r],[x,y+.15*r])
  }else{
    solid(c,clr,[[x+r*.055,y-r*.21],[x-r*.127,y+r*.031],[x,y+r*.031],[x-r*.048,y+r*.21],[x+.144*r,y-r*.057],[x,y-r*.04]])
  }
}

function pad(c,slice,z,x){
  const p=(a,b)=>slice(z+b).at(x+a,.019)
  solid(c,'#2bf6e757',[p(-.424,-1.4),p(.424,-1.4),p(.424,1.42),p(-.424,1.42)],'#63fffb',1)
  for(const d of [-.88,0,.88])solid(c,'#9bfffa',[p(-.37,d-.27),p(0,d+.1),p(.37,d-.27),p(.37,d+.05),p(0,d+.41),p(-.37,d+.05)])
}

function pulse(c,sl,o,z,slice,t){
  for(const x of [-1,0,1])if(x!==o.x){
    const b=slice(z-1.6),a=slice(z+1.6)
    const alpha=clamp(1-z/20,.1,1)
    solid(c,'#ff0f4e94',[b.at(x-.45),b.at(x+.45),a.at(x+.45),a.at(x-.45)],'#ff4559',2)
    const [u,v]=sl.at(x),w=sl.scale
    const h=w*(2.5+.11*sin(t*10))
    haze(c,u,v,.53*w,red,.75,.44)
    const rayWidth=(z<2?.2:.023)*w
    line(c,'#ff0f48',rayWidth*1.7,[u,v],[u,v-h])
    line(c,white,rayWidth*.38,[u,v],[u,v-h])
    const r=w*.21
    solid(c,'#2b1029',[[u-r,v-h],[u-r*.46,v-h-r*.6],[u+r*.46,v-h-r*.6],[u+r,v-h],[u,v-h+r*.5]],red,2)
    haze(c,u,v-h,r*2,red,.8)
    circle(c,u,v-h,r*.33,white)
    for(let j=0;j<3;j++){
      const k=(t*2+j*.333)%1
      arc(c,u,v-h*(1-k),w*.156*alpha,0,TAU,max(1,w*.018),'#ffb8d8')
    }
  }
}

function drawItems(c,flight,v){
  const {slice,d,time,palette}=v
  let last=flight.next
  while(last<flight.events.length&&flight.events[last].z-d<50)last++
  for(let i=last-1;i>=flight.next;i--){
    const o=flight.events[i]
    const z=o.z-d,sl=slice(z)
    c.globalAlpha=clamp(1.43-z/36,.08,1)
    if(o.kind==='gem')gem(c,sl,o,time)
    else if(o.kind==='wall'||o.kind==='fork'||o.kind==='slide')wall(c,sl,laneAt(o,d),o.kind==='slide',time)
    else if(o.kind==='bar')bar(c,sl,time)
    else if(o.kind==='pad')pad(c,slice,z,o.x)
    else if(o.kind==='pulse')pulse(c,sl,o,z,slice,time)
    else if(o.kind==='finish')ring(c,sl,palette,time,true)
    else power(c,sl,o,time)
  }
  c.globalAlpha=1
}

export function createScene(canvas){
  const c=canvas.getContext('2d',{alpha:false})
  let w,h,pixel,previous,painted,lastDraw=0,particles=[]
  function resize(){
    w=innerWidth;h=innerHeight
    pixel=min(devicePixelRatio,2,Math.sqrt(1760000/(w*h)))
    canvas.width=Math.round(w*pixel)
    canvas.height=Math.round(h*pixel)
    c.setTransform(pixel,0,0,pixel,0,0)
    previous=null
  }
  function burst(type){
    if(!painted||!['gem','hit','boost','break','repair','flux','crash','vault','pad'].includes(type))return
    const {x,y,size}=painted
    const hue=({gem:yellow,hit:red,crash:red,repair:'#42ff95'})[type]||'#7ffaff'
    const count=type==='gem'?9:type==='crash'?80:30
    for(let i=0;i<count;i++){
      const a=Math.random()*TAU,r=(.52+Math.random()*1.7)*size
      particles.push({x,y,vx:r*cos(a),vy:r*sin(a),hue,time:.26+Math.random()*.32})
    }
  }
  function draw(viewport,flight,now,dt){
    const menu=!flight
    c.setTransform(pixel,0,0,pixel,0,0)
    if(menu&&now-lastDraw<1/35&&previous===viewport.level)return
    previous=viewport.level;lastDraw=now
    const portrait=w/h<.91
    const {level,ship}=menu?viewport:flight
    const clock=menu?now:flight.time
    const d=menu?(-.63+.9*sin(now*.32)):flight.d+(flight.win?flight.portal*15:0)
    const x=menu?0:flight.x,warp=menu?0:flight.warp
    const v={w,h,level,palette:worlds[level],time:clock,d,x,menu,warp,portrait,length:flight?.length}
    Object.assign(v,projection(v))
    const {slice,unit}=v
    c.save()
    if(flight?.shake>0&&!reduced.matches){
      c.translate((Math.random()-.5)*flight.shake*24,(Math.random()-.5)*flight.shake*24)
    }
    drawSky(c,v)
    beams(c,v)
    terrain(c,v)
    road(c,v)
    if(!menu){
      drawItems(c,flight,v)
      if(flight.win&&flight.portal<.18)ring(c,slice(-flight.portal*10),v.palette,clock,true)
    }
    const near=slice(0)
    const base=near.at(x)
    const flying=near.at(x,.24+(menu?0:flight.height))
    const bob=sin(clock*3.1)*unit*.018
    const size=unit*(menu?(portrait?1.41:1.42):.94)*(flight?.win?1-flight.portal:1)
    const yaw=menu?-.18+sin(now*.6)*.115+viewport.mx*.12:flight.velocity*.011
    const bank=menu?-.09+sin(now*.9)*.088+viewport.my*.14:flight.bank-v.lean
    const X=flying[0],Y=flying[1]+bob-(flight?.win?flight.portal*.36*h:0)
    painted={x:X,y:Y,size}
    haze(c,base[0],base[1],size*.72,'#000317',.95,.27)
    haze(c,base[0],base[1]+size*.08,size*.54,fleet[ship].light,.48,.26)
    if(!flight?.finished||flight.win){
      drawShip(c,{id:ship,x:X,y:Y,size,bank,yaw,time:clock,boost:warp,jet:menu?.67:1,elevation:menu?.5:.418+(flight.height*.11),invincible:flight?.immune})
    }
    if(flight?.boost>0){
      const r=size*.75
      arc(c,X,Y,r,0,TAU,1,'#93f1ffa1')
      arc(c,X,Y,r,clock*5,clock*5+2,3,'#cfffff')
      arc(c,X,Y,r,clock*5+PI,clock*5+PI+2,3,'#cfffff')
      haze(c,X,Y,r*1.35,'#33dfff',.25)
    }
    if(menu){
      const shade=portrait?gradient(c,0,h*.53,0,h,'#02091a00','#040c20db','#020717'):gradient(c,0,0,w*.7,0,'#020919e8','#030a1cca','#05091b00')
      c.fillStyle=shade;c.fillRect(0,0,w,h)
    }else{
      for(const p of particles){
        p.x+=dt*p.vx;p.y+=dt*p.vy;p.time-=dt
        c.globalAlpha=clamp(p.time*3,0,1)
        line(c,p.hue,.01*size,[p.x,p.y],[p.x-p.vx*.028,p.y-p.vy*.028])
      }
      particles=particles.filter(p=>p.time>0)
      c.globalAlpha=1
      if(flight.flash>0){
        const g=c.createRadialGradient(w/2,h/2,0,w/2,h/2,hypot(w,h)*.54)
        g.addColorStop(0,'#ff154300');g.addColorStop(1,'#ff1543')
        c.globalAlpha=flight.flash;c.fillStyle=g;c.fillRect(0,0,w,h);c.globalAlpha=1
      }
      if(flight.portal>0&&flight.win){
        haze(c,X,Y,flight.portal*max(w,h)*3,'#ffffff',min(1,flight.portal*2.7))
      }
    }
    c.restore()
  }
  resize()
  window.addEventListener('resize',resize)
  return {draw,burst,clear(){particles=[]}}
}
