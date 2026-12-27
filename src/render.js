import { trafficModel } from './vehicles.js'
import { worlds } from './data.js'
import { drawShip, fleet, haze } from './craft.js'
import { clamp, laneAt, transitDuration } from './race.js'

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
function rise(s,level){return .45*sin(s*.066+level*3)+.21*sin(s*.105)}
function projection(view){
  const {w,h,d,x,menu,level,warp,time,portrait}=view
  const side=menu&&!portrait
  const motion=menu||reduced.matches?0:1
  const launch=motion*view.launch
  const pull=motion*(warp*.14+view.pace*.055+view.lift*.038)
  const unit=menu?min(w*.292,h*.31):min(w*.26,h*.245)*(1-pull+launch*.31)
  const f=min(w*1.23,h*(menu?.76:.895))*(1-pull*1.3)
  const near=f/unit
  const middle=side?w*.671:w*(.5+launch*.126)
  const horizon=h*(menu?(portrait?.34:.426):.374)+motion*h*(view.land*.018+view.lift*.03-warp*.021)
  const sy=h*(menu?(portrait?.527:.652):portrait?.717:.737)
  const eye=(sy-horizon)/unit+.24
  const offset=center(d,level)
  const yaw=(center(d+21,level)-offset)/21
  const base=rise(d,level)
  const pitch=(rise(d+23,level)-base)/32
  const travel=menu?.47:1
  const lean=launch*.12+(sin(d*.046+level*3.4)*.078+sin(d*.095)*.039)*travel
  function slice(z){
    const scale=f/max(.14,near+z)
    const lateral=(center(d+z,level)-offset-yaw*z)*travel
    const vertical=(rise(d+z,level)-base-pitch*z)*travel
    const angle=lean*.76+.094*(sin((d+z)*.083)-sin(d*.083))*travel
    const dx=cos(angle)*scale,dy=sin(angle)*scale
    const cx=middle+(lateral-view.cameraX*(portrait?.32:.245))*scale
    const cy=horizon+(eye-vertical)*scale+(cx-middle)*view.roll
    return {cx,cy,scale,angle,at:(a,b=0)=>[cx+a*dx+b*dy,cy+a*dy-b*dx]}
  }
  return {slice,unit,near,middle,horizon,yaw,lean,eye}
}

// Composite the distant districts, atmosphere and planet once at canvas
// resolution. A pan then costs a single blit, even on a software renderer.
let panorama
function drawSky(c,view){
  const {w,h,level,middle,horizon,yaw,menu,x,time,portrait,pixel}=view
  const image=sky[level],p=worlds[level]
  if(!image.naturalWidth){
    c.fillStyle=p.deep;c.fillRect(0,0,w,h)
    return
  }
  const iw=max(w*1.17,h*1.52),ih=iw*1440/2048
  const shift=menu&&!portrait?-.06*iw:-.04*iw
  const px=clamp(middle-iw*.5+shift-yaw*iw*.103-x*iw*.009,w-iw,0)
  const py=clamp(horizon-ih*.473+sin(time*.16)*5,h-ih,0)
  const key=[w,h,level,pixel,menu].join('/')
  if(panorama?.key!==key){
    const map=document.createElement('canvas')
    // Keep only the vertical range that can enter the viewport.
    const center=h*(menu?(portrait?.34:.426):.374)
    const top=clamp(center-ih*.473,h-ih,0)
    const margin=h*.09+8
    map.width=Math.ceil(iw*pixel)
    map.height=Math.ceil((h+margin*2)*pixel)
    const g=map.getContext('2d',{alpha:false})
    g.scale(pixel,pixel)
    g.translate(0,margin)
    g.drawImage(image,0,top,iw,ih)
    g.fillStyle=gradient(g,0,center*.7,0,h,p.deep+'00',p.deep+'22','#0106168c')
    g.fillRect(0,0,iw,h+margin)
    skyline(g,{...view,w:iw,horizon:center})
    g.fillStyle=gradient(g,0,center-h*.11,0,center+h*.22,p.fog+'00',p.mid+'24',p.deep+'0a','#01051500')
    g.fillRect(0,center-h*.11,iw,h*.33)
    panorama={map,key,top,margin}
  }
  const {map,top,margin}=panorama
  c.save()
  c.setTransform(1,0,0,1,0,0)
  c.drawImage(map,Math.round(px*pixel),Math.round((py-top-margin)*pixel))
  c.restore()
}

function beams(c,v){
  const {w,h,time,warp,menu,middle,horizon,d,palette}=v
  const t=d*.008+time*.018
  for(let j=0;j<(menu?55:155);j++){
    const a=TAU*n01(j*73)
    const b=(n01(j*52+12)+t*(.94+n01(j+7)))%1
    const r=(.055+b*b*.92)*max(w,h)
    const x=middle+r*cos(a),y=horizon+sin(a)*r
    if(x<-15||y<-15||x>w+15||y>h+15)continue
    const q=(menu||reduced.matches?.002:.009+v.pace*.019+warp*.133)*r
    line(c,j%4?palette.light+'96':'#ffffffae',.48+b*1.2,[x,y],[x+cos(a)*q,y+sin(a)*q])
  }
}

// Polygonal superstructure with segmented metal plating and emissive insets.
function ring(c,sl,P,clock,finish=false,menu=false,destination=null){
  const [x,y]=sl.at(0,1.37),r=sl.scale*(finish?1.95:menu?2.16:2.31)
  if(r<6||r>2600)return
  if(r<28&&!finish){
    arc(c,x,y,r,0,TAU,r*.17,P.deep)
    arc(c,x,y,r,0,TAU,1,P.light)
    return
  }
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
    if(destination?.naturalWidth){
      c.save()
      c.beginPath();c.arc(0,0,r*.943,0,TAU);c.clip()
      c.drawImage(destination,-1.47*r,-r,2.85*r,2*r)
      c.restore()
    }
    const g=c.createRadialGradient(0,0,r*.05,0,0,r*.97)
    g.addColorStop(0,'#ffffff00');g.addColorStop(.58,'#bcedff24')
    g.addColorStop(.91,ink+'8a');g.addColorStop(1,'#ffffff')
    circle(c,0,0,r*.95,g)
    for(let i=0;i<5;i++){
      const radius=.91*r*((i*.2+clock*.59)%1)
      arc(c,0,0,radius,0,TAU,max(.6,r*.006),'#ffffff6a')
    }
    ray(c,0,-r*.51,r*1.12,ink)
  }
  c.restore()
}

// Cache the distant city as a panoramic strip, with a different shoreline
// in each world. Only the near districts need per-frame perspective work.
const skylines=[]
function skyline(c,v){
  const {w,h,horizon,level,palette:P}=v
  if(!skylines[level]){
    const map=document.createElement('canvas')
    map.width=2400;map.height=620
    const g=map.getContext('2d')
    for(let row=0;row<3;row++){
      for(let x=-70;x<2400;){
        const seed=(row+1)*178+level*237+x
        const width=floor(35+n01(seed)*118)
        const y=floor(180+row*47-100*n01(seed+83)+37*sin(x*.016+level))
        const accent=n01(seed+37)>.81?'#ffbf74':P.light
        const ink=row===0?P.mid:row===1?P.deep:'#07132c'
        g.fillStyle=gradient(g,x,y,x,y+220,ink,P.deep,'#030920')
        g.fillRect(x,y,width,620-y)
        g.fillRect(x+width*.2,y-9,width*.55,13)
        g.fillStyle=accent
        g.fillRect(x+width*.2,y-9,width*.55,1)
        if(n01(seed+52)>.6){
          line(g,ink,2,[x+13,y],[x+13,y-25])
          circle(g,x+13,y-25,1.4,'#ffb0ac')
        }
        for(let j=0;j<20;j++){
          g.fillStyle=j%4?P.mid+'65':accent+'83'
          g.fillRect(x,y+5+j*8,width,1)
          g.fillStyle=j%5?P.light+'b8':'#fff0c8'
          for(let k=4;k<width-6;k+=7){
            if(n01(seed+77*j+k)>.54)g.fillRect(x+k,y+j*8+2,4,2)
          }
        }
        x+=width+3
      }
      for(let j=0;j<3;j++){
        const pts=Array.from({length:61},(_,i)=>[i*40,225+row*57+j*21+sin(i*.18+row*2)*54])
        line(g,'#040f28',10,...pts)
        line(g,j===1?'#ffb668':P.light,1.4,...pts)
      }
    }
    skylines[level]=map
  }
  const span=max(w*1.6,h*2.7),scale=span/2400
  const x=(w-span)/2
  c.save()
  c.globalAlpha=.72
  c.drawImage(skylines[level],x,horizon-117*scale,span,620*scale)
  c.restore()
}

function rooftop(c,A,B,point,top,inner,outer,seed,tint,P){
  const step=outer-inner
  const a=point(A,inner,top),b=point(B,inner,top)
  // Recessed solar arrays, service lanes and illuminated landing docks.
  for(let k=0;k<4;k++){
    const u=inner+step*(.36+k*.147)
    solid(c,'#060f29ab',[point(A,u,top),point(A,u+step*.126,top),point(B,u+step*.126,top),point(B,u,top)],P.light+'49',.7)
  }
  for(const t of [.18,.28]){
    const u=inner+t*step
    line(c,P.fog+'a6',max(1,A.scale*.016),point(A,u,top),point(B,u,top))
  }
  const height=.6+n01(seed+352)*2.1
  const lip=inner+.42*step,back=outer-.55
  const front=(x,y)=>point(A,x,top+y)
  const rear=(x,y)=>point(B,x,top+y)
  solid(c,P.deep,[front(lip,0),rear(lip,0),rear(lip,height),front(lip,height)])
  solid(c,'#08132a',[front(lip,0),front(back,0),front(back,height),front(lip,height)])
  solid(c,gradient(c,...a,...b,'#192e50',P.mid),[front(lip,height),rear(lip,height),rear(back,height),front(back,height)],tint+'a0')
  for(let j=.24;j<height;j+=.31){
    line(c,j<.3?tint:P.mid+'a3',max(.75,A.scale*.048),rear(lip,j),front(lip,j),front(back,j))
  }
  for(let k=0;k<5;k++){
    const u=lip+(back-lip)*(k+.5)/5
    line(c,'#050a1e',max(1,A.scale*.12),front(u,0),front(u,height))
  }
  const beacon=rear(lip,height+.53)
  line(c,white,1,rear(lip,height),beacon)
  circle(c,...beacon,1.55,'#ff996a')
  haze(c,...beacon,B.scale*.47,'#ff5055',.7)
}

// Terraced orbital districts below the expressway. Each block keeps its
// dimensions and light pattern as the camera passes its world coordinate.
function district(c,v){
  const {d,slice,palette:P,w,h,level}=v
  for(let i=floor(d/10)+15;i>=floor(d/10)-1;i--){
    const z=i*10-d
    if(z<-8)continue
    for(const side of [-1,1]){
      const seed=i*17+side*7+level*52
      const inner=4.2+n01(seed)*5,outer=inner+6+n01(seed+1)*11
      const top=-1.52-5.3*n01(seed+2),depth=5+n01(seed+3)*4
      const A=slice(max(-1,z)),B=slice(z+depth)
      const point=(s,x,y)=>[s.cx+side*x*s.scale,s.cy-y*s.scale]
      const a=point(A,inner,top),b=point(B,inner,top)
      if((side>0&&min(a[0],b[0])>w)||(side<0&&max(a[0],b[0])<0)||b[1]>h)continue
      c.globalAlpha=clamp((155-z)/96,0,.94)
      const e=point(A,outer,top),f=point(B,outer,top)
      const bottom=p=>[p[0],min(h+10,p[1]+A.scale*6.2)]
      solid(c,'#060c21',[b,f,bottom(f),bottom(b)])
      solid(c,'#09162e',[a,b,bottom(b),bottom(a)])
      solid(c,'#040c1f',[a,e,bottom(e),bottom(a)])
      solid(c,gradient(c,...a,...b,P.deep,'#253961',P.mid),[a,b,f,e],'#91d5ff78')
      const tint=n01(seed+50)>.25?P.light:'#ffb26b'
      line(c,tint,max(1,A.scale*.042),e,a,b)
      if(z>54)continue
      const floors=min(14,Math.ceil(h/B.scale))
      for(let j=1;j<=floors;j++){
        const y=top-j*.39
        const l=point(A,inner,y),r=point(B,inner,y)
        if(r[1]>h&&l[1]>h)break
        line(c,j%4?P.mid+'79':tint,max(1,B.scale*.075),r,l,point(A,outer,y))
        if(z<25){
          for(let k=0;k<12;k++){
            const start=inner+.12+k*.54
            if(start+.39>outer||n01(seed+j*113+k)<.52)continue
            line(c,j%4?P.fog+'a8':'#fff2c3',max(1,A.scale*.073),point(A,start,y+.08),point(A,start+.34,y+.08))
          }
          for(let k=0;k<8;k++){
            if(n01(seed+j*41+k)<.42)continue
            const t=k/8
            line(c,j%3?'#cef6ff':'#ffce94',max(1,B.scale*.062),
              [blend(l[0],r[0],t),blend(l[1],r[1],t)],
              [blend(l[0],r[0],t+.063),blend(l[1],r[1],t+.063)])
          }
        }
      }
      if(z<49)rooftop(c,A,B,point,top,inner,outer,seed,tint,P)
      if(n01(seed+15)<.42){
        const [x,y]=point(B,inner+1,top)
        c.save();c.translate(x,y);c.scale(1,.26)
        arc(c,0,0,B.scale*1.65,0,TAU,max(1,B.scale*.09),tint)
        arc(c,0,0,B.scale*1.32,0,TAU,1,white)
        c.restore()
        haze(c,x,y,B.scale*2,tint,.48,.21)
      }
    }
  }
  c.globalAlpha=1
}

function traffic(c,v){
  const {d,time,slice,w,h,palette:P}=v
  const cars=[]
  for(let lane=0;lane<6;lane++){
    const side=lane%2?1:-1
    const front=lane===1||lane===4
    const speed=front?-8-lane:4+lane*.8
    const spacing=16+lane
    const origin=d-time*speed
    for(let i=floor(origin/spacing)-1;i<=floor(origin/spacing)+6;i++){
      const id=i*19+lane*37
      const z=i*spacing-origin+5*n01(id)
      if(z< -1.5||z>98)continue
      const s=slice(z)
      const x=s.cx+side*(2.45+lane*.57+.45*n01(id+1))*s.scale
      const altitude=[.55,1.05,3.8,4.6,-1.1,-.8][lane]+.25*sin(time+i)
      const y=s.cy-altitude*s.scale
      cars.push({x,y,z,size:s.scale*.91,front,variant:abs(id)%2,
        yaw:(front?PI:0)+side*min(.92,3.8/(z+4.4)),pitch:clamp((y-h*.4)/h,-.4,.46),
        bank:s.angle*.6+.09*sin(time+id)})
    }
  }
  // High cross traffic passes over the track, never through the racing lanes.
  for(let i=floor(d/24);i<floor(d/24)+4;i++){
    const z=i*24+12-d
    if(z<0)continue
    const s=slice(z),dir=i%2?1:-1
    for(let j=0;j<4;j++){
      const x=s.cx+dir*((time*6.5+j*11+n01(i+j)*5)%44-22)*s.scale
      const y=s.cy-(4.8+n01(i)*4+j*.27)*s.scale
      cars.push({x,y,z,size:s.scale*1.14,yaw:dir*PI*.48,pitch:-.29,bank:.11*sin(i+time),variant:j%2,dir})
    }
  }
  for(const car of cars.sort((a,b)=>b.z-a.z)){
    const {x,y,z,size,yaw,pitch,bank,variant,dir,front}=car
    if(x< -size*2||x>w+size*2||y< -size||y>h+size)continue
    c.globalAlpha=clamp((98-z)/50,0,1)
    if(size<9){
      line(c,front?'#cfecff':'#ffb18e',max(1,size*.19),[x-size*.55,y],[x+size*.55,y])
      continue
    }
    const glow=front?'#e4faff':variant?P.light:'#ff5973'
    const dx=dir?-dir*size*2:(x-w*.5)*.24*(front?-1:1)
    const dy=dir?0:(y-h*.38)*.25*(front?-1:1)
    const trail=gradient(c,x,y,x+dx,y+dy,glow+'af',glow+'00')
    line(c,trail,size*.058,[x,y],[x+dx,y+dy])
    haze(c,x,y,size*.9,glow,.34,.34)
    trafficModel(c,v.level,x,y,size,yaw,pitch,bank,variant)
  }
  c.globalAlpha=1
}

function terrain(c,v){
  district(c,v)
  traffic(c,v)
  const {slice,d,palette:P,time,menu,near}=v
  const gap=menu?39:83
  for(let i=floor(d/gap)+2;i>=floor(d/gap)-1;i--){
    const z=i*gap+(menu?6:38)-d
    if(z<-near*.84||z>128||(!menu&&v.length-d-z<18))continue
    c.globalAlpha=clamp((128-z)/84,0,1)
    ring(c,slice(z),P,time+i*4,false,menu)
  }
  c.globalAlpha=1
}

function road(c,v){
  const {slice,d,palette:P,near,horizon,h,w,middle,menu}=v
  const gap=1.6,first=floor((d-near+.08)/gap),last=floor((d+205)/gap)
  const far=last*gap-d
  let B=slice(far)
  // Opaque base prevents anti-aliasing seams between track panels.
  const sides=[[],[]]
  const segments=[]
  for(let i=last-1;i>=first;i--){
    const z=max(.12-near,i*gap-d)
    // Keep fine joints close to the camera. Distant spans are only a
    // few pixels wide, so join several panels along the same curve.
    if(z>60&&i%4!==0)continue
    const A=slice(z)
    sides[0].push(A.at(-1.6));sides[1].push(A.at(1.6))
    segments.push([i,z,A,B])
    B=A
  }
  solid(c,gradient(c,0,horizon,0,h,P.deep,'#03081b','#0a132b'),sides[0].concat(sides[1].reverse()))
  for(const [i,z,A,B1] of segments){
    B=B1
    const panel=(from,to,color,level=0)=>solid(c,color,[A.at(from,level),B.at(from,level),B.at(to,level),A.at(to,level)])
    const width=B.scale
    const fog=clamp((205-z)/158,0,1)
    c.globalAlpha=fog
    if(z>56){
      for(const side of [-1,1])panel(side*1.46,side*1.62,P.light)
      continue
    }
    if(z<=40){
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
        const light=clamp(.5+.5*sin(i*.68-v.time*4),0,1)
        const edge=gradient(c,...A.at(s*1.49),...A.at(s*.72),P.mid+'60',P.mid+'15',P.mid+'00')
        panel(s*.72,s*1.49,edge)
        if(light>.5)panel(s*1.44,s*1.47,white+'a3')
        if(i%6===0){
          line(c,P.light+'8f',max(.7,width*.009),A.at(s*1.41),A.at(s*1.2,.001),B.at(s*1.17))
        }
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
  const van=slice(138)
  haze(c,van.cx,van.cy,min(w,h)*.12,P.fog,.42,.56)
  ray(c,van.cx,van.cy,min(w,h)*.23,P.light)
}

function gem(c,sl,o,time){
  const x=o.x,[cx,cy]=sl.at(x,(o.high?1.07:.33)+.037*sin(o.z+time*5))
  const r=sl.scale*.137
  if(r<3.2){
    solid(c,'#ffce44',[[cx,cy-r],[cx+r,cy],[cx,cy+r],[cx-r,cy]])
    return
  }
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
  if(r<13){
    solid(c,'#a2143e',[pt(-w,0),pt(-w,h),pt(w,h),pt(w,0)],'#ff355c')
    return
  }
  const side=cx>innerWidth*.5?-1:1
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

// Approaching traffic moves faster than road furniture. Its collision
// plane and the warning projected on the road meet at the same instant.
function convoy(c,v,o,z){
  const sl=v.slice(z*1.31)
  const r=sl.scale
  const warn=clamp((37-z)/19,0,1)
  for(const lane of [-1,0,1]){
    const clear=o.x===lane
    if(z>0&&warn>0){
      const near=v.slice(max(0,z*1.31-9)),far=v.slice(z*1.31+.8)
      const tint=clear?'#51fff0':'#ff2447'
      c.save()
      c.globalAlpha*=warn
      const light=gradient(c,...near.at(lane),...far.at(lane),tint+'00',tint+'42',tint+'ad')
      solid(c,light,[near.at(lane-.42),far.at(lane-.42),far.at(lane+.42),near.at(lane+.42)])
      for(const side of [-.42,.42])line(c,tint+'c4',max(1,r*.015),near.at(lane+side),far.at(lane+side))
      if(clear){
        const q=v.slice(max(0,z*1.31-2))
        line(c,'#90fff6',r*.042,q.at(lane-.26),q.at(lane,.17),q.at(lane+.26))
      }
      c.restore()
    }
    if(clear)continue
    const [x,y]=sl.at(lane,.38+.045*sin(v.time*4+lane))
    if(x<-r||x>v.w+r||y>v.h+r)continue
    haze(c,x,y,r*.84,'#ff1541',.84,.5)
    trafficModel(c,v.level,x,y,r*.79,PI+lane*.13,.26,sl.angle+.07*sin(v.time*2),0)
    for(const k of [-1,1]){
      const [u,b]=sl.at(lane+k*.28,.36)
      haze(c,u,b,r*.26,'#ff1038',.93,.44)
      line(c,'#ff9e9b',r*.032,[u-r*.067,b],[u+r*.067,b])
    }
    line(c,'#ff375b',max(1.5,r*.045),sl.at(lane-.19,.94),sl.at(lane,.77),sl.at(lane+.19,.94))
  }
}

function rift(c,v,z){
  const A=v.slice(z-1.42),B=v.slice(z+1.42)
  const r=A.scale,sl=v.slice(z)
  const edge='#ff7923'
  solid(c,'#010313',[A.at(-1.61),A.at(1.61),B.at(1.61),B.at(-1.61)])
  for(const s of [A,B]){
    line(c,edge,max(1.4,r*.062),s.at(-1.58),s.at(1.58))
    line(c,'#fff5b4',max(1,r*.018),s.at(-1.58),s.at(1.58))
    for(let i=-6;i<6;i++)line(c,'#ff924d',r*.055,s.at(i*.25),s.at(i*.25+.12,.075))
  }
  for(const lane of [-1,0,1]){
    const alt=.48+.08*sin(v.time*7)
    haze(c,...sl.at(lane,.22),r*.72,edge,.57,.45)
    for(const u of [alt,alt+.18]){
      line(c,'#fff7c0',r*.066,sl.at(lane-.21,u),sl.at(lane,u+.17),sl.at(lane+.21,u))
    }
    for(let k=0;k<4;k++){
      const a=lane+.68*(n01(k+lane*16)-.5)
      const y=(n01(k*9+lane)+v.time*.74)%1
      line(c,'#ffb560',r*.019,sl.at(a,y*.37),sl.at(a,y*.37+.067))
    }
  }
}

function drawItems(c,flight,v){
  const {slice,d,time,palette}=v
  let rival=flight.rival
  const drawRival=()=>opponent(c,rival,v,flight.ship,flight.drafting)
  let last=flight.next
  while(last<flight.events.length&&flight.events[last].z-d<125)last++
  for(let i=last-1;i>=flight.next;i--){
    const o=flight.events[i]
    if(rival&&rival.d>=o.z){c.globalAlpha=1;drawRival();rival=null}
    const z=o.z-d,sl=slice(z)
    c.globalAlpha=clamp((125-z)/87,0,1)
    if(o.kind==='gem')gem(c,sl,o,time)
    else if(o.kind==='wall'||o.kind==='fork'||o.kind==='slide')wall(c,sl,laneAt(o,d),o.kind==='slide',time)
    else if(o.kind==='convoy')convoy(c,v,o,z)
    else if(o.kind==='rift')rift(c,v,z)
    else if(o.kind==='bar')bar(c,sl,time)
    else if(o.kind==='pad')pad(c,slice,z,o.x)
    else if(o.kind==='pulse')pulse(c,sl,o,z,slice,time)
    else if(o.kind==='finish')ring(c,sl,palette,time,true,false,sky[(v.level+1)%4])
    else power(c,sl,o,time)
  }
  c.globalAlpha=1
  if(rival)drawRival()
  for(let i=flight.next-1;i>=0&&flight.events[i].z>d-1.88;i--){
    const o=flight.events[i]
    if(o.kind==='convoy'){
      c.globalAlpha=clamp(1+(o.z-d)/1.88,0,1)
      convoy(c,v,o,o.z-d)
      c.globalAlpha=1
    }
  }
}

function opponent(c,r,v,ship,drafting){
  const z=r.d-v.d
  if(z< -2.2||z>104)return
  const sl=v.slice(z),[x,y]=sl.at(r.x,.31+r.height)
  c.save()
  c.globalAlpha=clamp(min((104-z)/40,(z+2.2)/2.2),0,1)
  if(abs(r.x-v.x)<.65)c.globalAlpha*=clamp(.24+abs(z)*.19,.24,1)
  if(drafting){
    for(const k of [-1,1]){
      const pts=[]
      for(let j=0;j<=10;j++){
        const t=j/10
        pts.push(v.slice(z*(1-t)).at(r.x+(v.x-r.x)*t+k*(.25+t*.22),.17+.045*sin(t*9-v.time*8)))
      }
      line(c,'#ffcc6d99',1.8,...pts)
    }
  }
  haze(c,x,y,sl.scale*.84,'#ffb23a',.51,.3)
  trafficModel(c,v.level,x,y,sl.scale*.86,-r.bank*.29+v.yaw*.19,.39,r.bank-sl.angle,0)
  const dy=y-sl.scale*.52
  solid(c,'#ffd267',[[x-6,dy-4],[x+6,dy-4],[x,dy+1]])
  c.restore()
}

function ease(t){
  t=clamp(t,0,1)
  return t*t*(3-2*t)
}

// The aperture opens onto the incoming track. Both ends are drawn in
// perspective, with a continuous camera and the ship in front of the tunnel.
function transit(c,v,t,from,to){
  const {w,h}=v
  const strength=ease(t/.37)*(1-ease((t-1.43)/(transitDuration-1.43)))
  if(strength<=0)return
  const reduce=reduced.matches
  const radius=hypot(w,h)*.79
  const x=w*(.5+(reduce?0:(.065*sin(t*4)-v.cameraX*.046)*strength)),y=h*(.42+.035*strength)
  c.save()
  c.globalAlpha=strength
  const opening=ease((t-.88)/.91)
  if(opening>0){
    // Widen a real window onto the new scene, leaving the rim in motion.
    c.beginPath()
    c.rect(0,0,w,h)
    c.moveTo(x+radius*opening,y)
    c.arc(x,y,radius*opening,0,TAU)
    c.clip('evenodd')
  }
  const g=c.createRadialGradient(x,y,0,x,y,radius)
  g.addColorStop(0,to.light);g.addColorStop(.08,to.mid);g.addColorStop(.36,to.deep)
  g.addColorStop(.82,from.deep);g.addColorStop(1,'#02081a')
  c.fillStyle=g;c.fillRect(0,0,w,h)
  c.translate(x,y)
  const travel=t*(reduce?.42:2.9)
  // Twisting longitudinal ribs provide depth between the moving hoops.
  for(let j=0;j<20;j++){
    const edge=[],inner=[]
    for(let k=0;k<=18;k++){
      const u=k/18,r=(.018+u*u*u)*radius
      const angle=j*TAU/20+(reduce?0:u*.72+t*.36)
      edge.push([r*cos(angle),r*sin(angle)])
      inner.push([r*cos(angle+.12),r*sin(angle+.12)])
    }
    solid(c,j%2?'#09142b3d':to.mid+'2f',edge.concat(inner.reverse()))
    line(c,j%3?to.light+'82':'#ffffff88',1.2,...edge)
  }
  for(let i=0;i<13;i++){
    const u=(i+travel%1)/13,r=(.018+u*u*u)*radius
    const a=reduce?0:u*.72+t*.36
    const col=u<t*.59?to.light:from.light
    arc(c,0,0,r,0,TAU,max(1,r*.029),col+'34')
    for(let j=0;j<10;j++){
      const b=a+j*TAU/10
      arc(c,0,0,r,b,b+.44,max(.7,r*.006),j%3?col:white)
      arc(c,0,0,r*1.04,b+.21,b+.39,max(.6,r*.009),col+'99')
    }
  }
  for(let j=0;j<85;j++){
    const a=n01(j)*TAU,u=(n01(j*37)+travel*.7)%1,r=radius*u*u
    line(c,j%3?to.light+'9a':'#ffffffae',.5+u*1.8,[r*cos(a),r*sin(a)],[r*1.26*cos(a),r*1.26*sin(a)])
  }
  if(opening>0){
    arc(c,0,0,radius*opening,0,TAU,8,to.light)
    arc(c,0,0,radius*opening,0,TAU,3,white)
  }
  haze(c,0,0,radius*.14,to.light,.85)
  c.restore()
}

export function createScene(canvas){
  const c=canvas.getContext('2d',{alpha:false})
  let w,h,pixel,previous,painted,lastDraw=0,particles=[]
  let quality=1,frames=0,elapsed=0
  function adaptResolution(dt){
    // Isolated stalls (e.g. returning to the tab) should not resize the canvas.
    if(dt<=0||dt>=.09||quality<=.72)return
    frames++
    elapsed+=dt
    if(elapsed<1.6)return
    if(frames/elapsed<(quality===1?52:45)){
      quality=max(.72,quality*.84)
      resize()
    }
    frames=elapsed=0
  }
  function resize(){
    w=innerWidth;h=innerHeight
    pixel=min(devicePixelRatio,2,Math.sqrt(1760000/(w*h)))*quality
    canvas.width=Math.round(w*pixel)
    canvas.height=Math.round(h*pixel)
    c.setTransform(pixel,0,0,pixel,0,0)
    previous=null
  }
  function burst(type){
    if(!painted||!['gem','hit','boost','break','repair','flux','crash','vault','pad','pass','trick','shield'].includes(type))return
    const {x,y,size}=painted
    const hue=({trick:yellow,break:'#ff5669',gem:yellow,hit:red,crash:red,repair:'#42ff95'})[type]||'#7ffaff'
    const count=type==='gem'?9:type==='crash'?80:30
    for(let i=0;i<count;i++){
      const a=Math.random()*TAU,r=(.52+Math.random()*1.7)*size
      particles.push({x,y,vx:r*cos(a),vy:r*sin(a),hue,time:.26+Math.random()*.32})
    }
  }
  function draw(viewport,flight,now,dt){
    const menu=!flight
    if(!menu&&!flight.finished)adaptResolution(dt)
    c.setTransform(pixel,0,0,pixel,0,0)
    if(menu&&now-lastDraw<1/65&&previous===viewport.level)return
    previous=viewport.level;lastDraw=now
    const portrait=w/h<.91
    const {level:source,ship}=menu?viewport:flight
    const transitTime=flight?.win?flight.portal:0
    const incoming=transitTime>.79
    const level=incoming?(source+1)%4:source
    const clock=menu?now:flight.time
    const d=menu?(-.63+.9*sin(now*.32)):incoming?(transitTime-transitDuration)*flight.exitSpeed:flight.d+transitTime*18
    const x=menu?0:flight.x,warp=menu?0:flight.warp
    const land=menu?0:sin(flight.landing/.32*PI)
    const launch=menu||reduced.matches?0:1-ease(clock/1.25)
    const v={w,h,pixel,level,launch,palette:worlds[level],time:clock,d,x,menu,warp,portrait,
      length:incoming?Infinity:flight?.length,cameraX:flight?.cameraX||0,
      pace:menu?0:min(1,flight.speed/17),lift:flight?.height||0,land,
      roll:menu||reduced.matches?0:flight.bank*.058}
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
      if(!flight.win)drawItems(c,flight,v)
      if(incoming){
        drawItems(c,{events:flight.upcoming.events,next:0},v)
      }else if(flight.win&&transitTime<.2){
        ring(c,slice(-transitTime*18),v.palette,clock,true,false,sky[(source+1)%4])
      }
    }
    if(transitTime)transit(c,v,transitTime,worlds[source],worlds[(source+1)%4])
    const near=slice(0)
    const base=near.at(x)
    const flying=near.at(x,.24+(menu?0:flight.height))
    const bob=sin(clock*3.1)*unit*.018
    const size=unit*(menu?(portrait?1.41:1.42):.94)*(1-.18*sin(PI*transitTime/transitDuration))
    const yaw=menu?-.18+sin(now*.6)*.115+viewport.mx*.12:flight.velocity*.009+v.yaw*.21-launch*.63
    const trick=flight?.roll&&!reduced.matches?flight.roll*TAU*ease(1-flight.jump/flight.rollStart):0
    const bank=menu?-.09+sin(now*.9)*.088+viewport.my*.14:trick+flight.bank-v.lean+.075*sin(transitTime*TAU)
    const X=flying[0],Y=flying[1]+bob-sin(PI*transitTime/transitDuration)*h*.105+land*h*.012
    painted={x:X,y:Y,size}
    haze(c,base[0],base[1],size*.72,'#000317',.95,.27)
    haze(c,base[0],base[1]+size*.08,size*.54,fleet[ship].light,.48,.26)
    if(!flight?.finished||flight.win||flight.outpaced){
      drawShip(c,{id:ship,x:X,y:Y,size,bank,yaw,time:clock,boost:warp,jet:menu?.67:1,elevation:menu?.5:.418+flight.height*.11-launch*.24-warp*.068,invincible:flight?.immune})
    }
    if(flight?.shield){
      const radius=size*.77
      arc(c,X,Y,radius,clock,clock+1.29,1.4,'#a8fffebd')
      arc(c,X,Y,radius,clock+PI,clock+PI+1.29,1.4,'#a8fffebd')
    }
    if(warp>.01){
      haze(c,X,Y+size*.22,size*1.05,'#33dfff',.25*warp,.47)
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
    }
    c.restore()
  }
  resize()
  window.addEventListener('resize',()=>{
    quality=1
    frames=elapsed=0
    resize()
  })
  return {draw,burst,clear(){particles=[]}}
}
