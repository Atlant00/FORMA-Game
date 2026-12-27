import { vehicle } from './vehicles.js'
// The craft are small convex subassemblies in a local space: z forward, y up.
// Paint the far panels first; crisp strips along the panel edges catch starlight.
const {sin,cos}=Math
export const fleet=[
  {name:'Vector',perk:'Разгон на старте',desc:'На старте форсаж уже заряжен на 30%.',price:0,light:'#61eeff',paint:'#e3f2ff',trim:'#2269ea'},
  {name:'Manta',perk:'Магнит',desc:'Притягивает кристаллы даже с соседних полос.',price:500,light:'#ffcf69',paint:'#ffad40',trim:'#fc4b20'},
  {name:'Spectre',perk:'Фазовый привод',desc:'Заряд форсажа расходуется на треть медленнее.',price:1000,light:'#eb80ff',paint:'#b8a5ff',trim:'#7536ed'},
  {name:'Halo',perk:'НЛО · Энергокупол',desc:'Раз за гонку купол поглощает удар. В каждом новом секторе купол восстанавливается.',price:5000,light:'#59ffed'},
  {name:'Nova',perk:'НЛО · Звёздное ядро',desc:'На 35% быстрее копит форсаж. Раз за сектор поглощает удар.',price:10000,light:'#ffce67'}
]

function fuselage(id){
  const faces=[]
  function add(col,...points){faces.push({col,points})}
  const scale=id===1?1.12:id===2?.91:1
  for(const s of [-1,1]){
    const p=(x,y,z)=>[x*s*scale,y,z]
    const pane=(col,...vs)=>add(col,...vs.map(v=>p(...v)))
    const tip=id===2?.49:.58, sweep=id===1?-.22:-.55
    // Carbon lower wing and upper porcelain panels.
    const a=[.055,.052,.77],b=[tip,.032,sweep],d=[.31,.029,-.43],e=[.13,.052,-.26]
    pane('deep',a,b,[tip,-.039,sweep+.012],[.275,-.068,-.42],e)
    pane('metal',b,[tip,-.039,sweep+.012],[.3,-.03,-.43],d)
    pane('paint',a,[tip-.018,.041,sweep+.009],d,e)
    pane('light',[.105,.07,.63],[tip-.025,.048,sweep+.015],[tip-.064,.046,sweep+.045])
    pane('trim',[.16,.077,.31],[tip-.055,.053,sweep+.027],[tip-.13,.047,sweep+.06])
    for(let i=0;i<3;i++){
      const tx=tip-.085-i*.034, tz=sweep+.082+i*.065
      pane('metal',[tx,.056,tz],[tx-.02,.055,tz],[tx-.04,.055,tz+.042],[tx-.02,.055,tz+.042])
    }
    pane('deep',[.172,.09,.38],[.37,.066,-.405],[.154,.071,-.26])
    pane('glow',[.3,.018,-.431],[tip-.021,.026,sweep-.004],[tip-.026,.006,sweep-.012],[.31,-.004,-.439])
    // Swept stabilizers and their inlaid markings.
    const finX=id===1?.49:.4, top=id===2?.39:.254
    pane('metal',[.278,.062,-.045],[finX,top,-.49],[finX-.022,top-.014,-.61],[.289,.025,-.404])
    pane('light',[.278,.062,-.045],[finX,top,-.49],[.31,.052,-.38])
    pane('trim',[.327,.12,-.257],[finX,top,-.49],[finX-.012,top-.065,-.49])
    pane('glow',[finX,top,-.49],[finX+.003,top-.01,-.492],[finX-.02,top-.016,-.613])
    // The intake shoulders wrap into two exhaust nacelles.
    const A=[.084,.055,.636],B=[.176,.126,.22],C=[.267,.114,-.328],D=[.175,.124,-.425]
    pane('paint',A,B,C,D,[.07,.15,.13])
    pane('metal',B,[.22,.079,.173],[.302,.02,-.31],C)
    pane('trim',B,[.181,.119,.205],[.264,.114,-.323],[.241,.122,-.34])
    pane('deep',C,[.301,.02,-.31],[.267,-.048,-.35],[.127,-.066,-.411],[.108,.06,-.431],D)
    pane('dark',[.145,.091,-.43],[.253,.082,-.37],[.263,.005,-.385],[.145,-.005,-.45])
    pane('glow',[.152,.073,-.451],[.245,.071,-.397],[.246,.023,-.4],[.151,.019,-.452])
    for(let i=0;i<3;i++){
      const X=.166+i*.018
      pane('deep',[X,.138,-.154],[X+.006,.14,-.153],[X+.014,.14,-.23],[X+.009,.135,-.231])
    }
  }
  const rings=[
    [1.01,.008,.035,.021],[.63,.085,.10,.018],[.19,.138,.201,-.03],
    [-.124,.151,.183,-.085],[-.395,.118,.098,-.084],[-.51,.075,.05,-.036]]
  function point(i,j){
    const [z,w,h,b]=rings[i],x=[-1,-.63,0,.63,1][j]
    return [w*x,b+(h-b)*[.34,.83,1,.83,.34][j],z]
  }
  for(let i=0;i<rings.length-1;i++){
    for(let j=0;j<4;j++)add(j===0||j===3?'metal':'paint',point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j))
  }
  add('deep',...[0,1,2,3,4].map(j=>point(5,j)),[.06,-.052,-.5],[-.06,-.052,-.5])
  for(const s of [-1,1]){
    const A=[0,.131,.553],B=[.084*s,.162,.13],C=[.067*s,.171,-.154],D=[0,.158,-.26]
    add('glass',A,B,C,D)
    add('window',A,[0,.255,.094],[0,.209,-.123],D,C,B)
    add('glint',A,[.004*s,.253,.092],[.047*s,.216,.054])
    add('light',[.074*s,.146,-.147],[.085*s,.15,.13],[.091*s,.156,.13],[.08*s,.15,-.13])
    add('trim',[.071*s,.123,-.32],[.008*s,.133,-.33],[.014*s,.086,-.452])
  }
  add('glow',[-.049,.022,-.518],[.049,.022,-.518],[.049,-.021,-.518],[-.049,-.021,-.518])
  return faces
}
const hulls=fleet.slice(0,3).map((_,i)=>fuselage(i))
const colors={
  deep:['#13203d','#020615'],dark:['#030713','#304668'],
  glass:['#4279c7','#020919'],window:['#89ceff','#153d70','#020d23','#3b6090'],
  metal:['#a8c4de','#304466','#14203b'],light:['#faffff','#aecbe7'],glint:['#fff','#c8ffff']
}
export function haze(ctx,x,y,r,color,strength=1,squash=1){
  if(r<.1)return
  ctx.save()
  ctx.globalAlpha*=strength
  ctx.translate(x,y)
  ctx.scale(1,squash)
  const g=ctx.createRadialGradient(0,0,0,0,0,r)
  g.addColorStop(0,color)
  g.addColorStop(.33,color+'73')
  g.addColorStop(1,color+'00')
  ctx.fillStyle=g
  ctx.fillRect(-r,-r,r*2,r*2)
  ctx.restore()
}

export function drawShip(ctx,{id=0,x,y,size,bank=0,yaw=0,elevation=.42,time=0,boost=0,jet=1,invincible=0,formation=false}){
  const style=fleet[id], body=hulls[id]
  if(id>=3){
    const c=ctx
    c.save()
    if(invincible>0)c.globalAlpha*=.72+.24*sin(time*31)
    const glow=style.light
    haze(c,x,y,size*.96,glow,.43,.48)
    if(jet){
      const length=(.49+boost*.68)*size*jet
      for(const side of [-1,1]){
        const u=x+side*.26*size*cos(bank),v=y-side*.26*size*sin(bank)
        haze(c,u,v+.42*length,size*.11,glow,.9,length/(size*.11))
        haze(c,u,v+.24*length,size*.037,'#ffffff',.87,length/(size*.065))
      }
    }
    vehicle(c,id+1,x,y,size,yaw+(id===3?time*.6:sin(time*.88)*.17),elevation,bank)
    c.restore()
    return
  }
  const sb=sin(bank),cb=cos(bank),sy=sin(yaw),cy=cos(yaw),sp=sin(elevation),cp=cos(elevation)
  const project=([u,v,w])=>{
    const a=u*cb-v*sb,b=v*cb+u*sb,c=w*cy-a*sy
    const z=c*cp-b*sp, k=size*4/(4+z)
    return [(a*cy+w*sy)*k,-(b*cp+c*sp)*k,z]
  }
  ctx.save()
  ctx.translate(x,y)
  if(invincible>0)ctx.globalAlpha*=.72+.24*sin(time*31)
  const engine=style.light
  const ends=[[-.2,.045,-.43],[.2,.045,-.43],[0,0,-.52]]
  if(jet){
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    for(const v of ends){
      const [a,b]=project(v),width=size*(v[0]?.077:.052)*(1+.42*boost)
      const length=(.58+boost*.66+.041*sin(time*54+v[0]*9))*size*jet
      ctx.save()
      ctx.translate(a,b)
      ctx.rotate(yaw*.72+bank*.29)
      const beam=ctx.createLinearGradient(0,0,0,length)
      beam.addColorStop(0,'#ffffff')
      beam.addColorStop(.115,engine)
      beam.addColorStop(.44,engine+'6f')
      beam.addColorStop(1,engine+'00')
      ctx.fillStyle=beam
      ctx.beginPath();ctx.moveTo(-width,0);ctx.lineTo(width,0)
      ctx.lineTo(width*.16,length);ctx.lineTo(-width*.16,length)
      ctx.fill()
      haze(ctx,0,length*.17,width*2.7,engine,.74,2.1)
      ctx.restore()
    }
    ctx.restore()
  }
  const panels=body.map(({col,points})=>{
    const vertices=points.map(project)
    return {col,vertices}
  })
  const palette={...colors,paint:['#fff',style.paint,'#6680a5'],trim:[style.trim,'#0b2149'],glow:[engine,'white']}
  ctx.lineWidth=Math.max(.44,size*.0022)
  ctx.lineJoin='round'
  for(const {vertices,col} of panels){
    let hi=Infinity,lo=-Infinity
    ctx.beginPath()
    for(const v of vertices){ctx.lineTo(v[0],v[1]);hi=Math.min(hi,v[1]);lo=Math.max(lo,v[1])}
    ctx.closePath()
    const grad=ctx.createLinearGradient(0,hi,0,lo+.005)
    const shades=palette[col]
    shades.forEach((v,i)=>grad.addColorStop(i/(shades.length-1),v))
    ctx.fillStyle=grad
    ctx.fill()
    ctx.strokeStyle=col==='glow'?engine:'#07142891'
    ctx.stroke()
  }
  ctx.globalCompositeOperation='lighter'
  for(const v of ends){
    const [a,b]=project(v)
    haze(ctx,a,b,size*.167,engine,.82)
    haze(ctx,a,b,size*.116,'#ffffff',.98,.25)
  }
  if(formation||boost>.01){
    haze(ctx,0,size*.14,size*.61,engine,.27+.25*boost,.27)
  }
  ctx.restore()
}
