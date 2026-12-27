// Local coordinates are in lane widths, +z forward and +y upward.
// Build curved surfaces only once. Shared vertices are projected together,
// then the panels are sorted back to front in camera space.
const {sin,cos,PI,abs,max,min,round,hypot}=Math
const TAU=2*PI
const palettes=[
  ['#cee5fc','#2065d7','#72f7ff'],
  ['#9e7af5','#492386','#ff90fc'],
  ['#ff8b27','#c13222','#fff090'],
  ['#52d3bb','#196070','#63ffbe'],
  ['#547699','#274175','#59ffed'],
  ['#594789','#c98629','#ffce67']
]
const meshes=new Map()
function chassis(id,variant){
  const vertices=[],faces=[]
  const vertex=(x,y,z)=>vertices.push([x,y,z])-1
  function panel(mat,ids,facing=0){
    const [a,b,c]=ids.map(i=>vertices[i])
    const [u,v,w]=b.map((x,i)=>x-a[i])
    const [l,m,n]=c.map((x,i)=>x-a[i])
    const nx=v*n-w*m,ny=w*l-u*n,nz=u*m-v*l
    const len=hypot(nx,ny,nz)||1
    faces.push({ids,mat,facing,normal:[nx/len,ny/len,nz/len]})
  }
  // Loft a series of elliptical cross sections. A horizontal lathe
  // produces domes and lens-shaped hulls from the same profile format.
  function loft(center,rows,mat,segments=10,lathe=false){
    let prev
    const [x,y,z]=center
    for(const [d,rx,ry,offset=0,paint=mat] of rows){
      const ring=[]
      for(let j=0;j<segments;j++){
        const angle=TAU*j/segments
        const u=rx*cos(angle),v=ry*sin(angle)
        ring.push(lathe?vertex(x+u,y+d,z+v):vertex(x+u,y+offset+v,z+d))
      }
      if(prev)for(let j=0;j<segments;j++){
        const next=(j+1)%segments
        panel(paint,[prev[j],prev[next],ring[next],ring[j]],lathe?-1:1)
      }
      prev=ring
    }
  }
  const wing=(side,outline,thickness=.047,paint='paint')=>{
    const row=h=>outline.map(([x,y,z])=>vertex(x*side,y+h,z))
    const lower=row(-thickness),upper=row(0)
    panel('carbon',lower)
    panel(paint,upper)
    for(let i=0;i<upper.length;i++){
      const k=(i+1)%upper.length
      panel(i===1?'neon':'trim',[lower[i],upper[i],upper[k],lower[k]])
    }
  }
  function engine(x,y,z,r,len){
    loft([x,y,z],[
      [-.015,.001,.001],[0,r*.55,r*.55,0,'core'],[.01,r*.69,r*.69,0,'neon'],
      [.025,r*.85,r*.85,0,'carbon'],[.045,r,r,0,'metal'],[.09,r,r,0,'trim'],
      [.12,r,r,0,'neon'],[len*.66,r*.91,r*.91],[len,r*.03,r*.03,0,'metal']
    ],'paint',8)
  }
  function canopy(width,height,length,y){
    loft([0,y,0],[
      [-length,.05,.01],[-length*.52,width*.86,height*.79],
      [-length*.36,width,height,0,'metal'],[length*.22,width*.96,height*.95],
      [length*.87,width*.64,height*.25],[length,.01,.01,0,'trim']
    ],'glass',10)
  }
  if(id===0||id===2){
    // Orbit's low roofline contrasts with Bloom's broad turbine racer.
    const muscle=id===2
    const width=muscle?.39:.49
    loft([0,0,0],[
      [-.64,.01,.01],[-.62,width*.79,.105,0,'carbon'],[-.59,width*.93,.124,0,'tail'],
      [-.51,width,.153],[-.14,width*.91,.15],[.28,width*.97,.13],
      [.56,width*.84,.097,-.038],[.68,.22,.038,-.052,'metal'],[.71,.01,.01,-.05,'white']
    ],'paint',12)
    canopy(muscle?.209:.316,muscle?.21:.178,.48,.105)
    for(const s of [-1,1]){
      wing(s,[[.27,.079,-.44],[.49,.066,-.57],[.52,.05,.25],[.38,.093,.51]],.087,'trim')
      if(muscle){
        engine(s*.435,.046,-.66,.171,1.15)
        wing(s,[[.43,.134,-.46],[.51,.378,-.61],[.495,.165,.04]],.032)
      }else{
        engine(s*.31,-.085,-.68,.087,.55)
        wing(s,[[.15,.048,.61],[.403,.073,.42],[.37,.07,.533]],.019,'white')
        wing(s,[[.46,.049,-.46],[.568,.024,-.49],[.474,.062,.27]],.025,'metal')
      }
      if(variant||muscle){
        wing(s,[[.305,.084,-.51],[.336,.24,-.56],[.338,.208,-.37]],.045,'carbon')
        wing(s,[[0,.236,-.573],[.535,.251,-.618],[.478,.254,-.45],[0,.24,-.468]],.033,'trim')
      }
    }
    if(muscle)engine(0,-.045,-.72,.121,.49)
  }else if(id===1){
    // Split catamaran with swept fins and an enclosed cockpit.
    loft([0,0,.07],[[-.55,.006,.02],[-.33,.21,.15],[.3,.19,.12],[.75,.008,.01]],'metal')
    canopy(.178,.152,.43,.105)
    for(const s of [-1,1]){
      wing(s,[[.04,.04,.5],[.57,.14,-.24],[.411,.033,-.555],[.058,.061,-.19]],.076)
      const x=.4*s
      loft([x,.065,0],[[-.69,.005,.01],[-.43,.121,.105],[.33,.087,.065],[.76,.006,.005]],'trim',8)
      engine(x,.048,-.66,.111,.71)
      wing(s,[[.36,.137,-.22],[.57,variant?.42:.31,-.72],[.447,.146,.26]],.027,'paint')
      wing(s,[[.21,.084,.21],[.478,.151,-.364],[.442,.14,-.088]],.012,'neon')
    }
  }else if(id===3||id===4){
    const wide=id===4
    const edge=wide?.646:.49
    loft([0,0,0],[
      [-.183,.03,.03],[-.124,.31,.31,0,'neon'],[-.084,edge*.87,edge*.87,0,'carbon'],
      [-.041,edge,edge,0,'metal'],[-.012,edge,edge,0,'neon'],[.022,edge*.97,edge*.97,0,'trim'],
      [.098,.395,.395],[.125,.295,.295,0,'metal'],[.137,.263,.263,0,'neon'],
      [.205,.22,.22,0,'glass'],[.276,.14,.14,0,'glass'],[.307,.009,.009,0,'glass']
    ],'paint',wide?24:16,true)
    const n=wide?12:6
    for(let i=0;i<n;i++){
      const a=i*TAU/n
      const pt=(r,y,t)=>vertex(r*cos(t),y,r*sin(t))
      panel('trim',[pt(edge*.67,.11,a-.09),pt(edge*.67,.11,a+.09),
        pt(edge*.95,.052,a+.18),pt(edge*.95,.052,a-.18)])
      panel('neon',[pt(edge*.72,.113,a),pt(edge*.93,.068,a-.068),pt(edge*.93,.068,a+.068)])
      panel('white',[pt(edge*1.01,.018,a-.067),pt(edge*1.01,.018,a+.067),
        pt(edge*1.01,-.015,a+.067),pt(edge*1.01,-.015,a-.067)])
    }
    if(!wide)for(const s of [-1,1]){
      wing(s,[[.255,.051,.365],[.624,.14,.14],[.605,.102,-.461],[.405,.012,-.24]],.065,'trim')
      engine(s*.51,.054,-.469,.081,.56)
    }
  }else{
    // A three-lobed interceptor with a suspended luminous central sphere.
    loft([0,0,0],[[-.205,.01,.01],[-.112,.196,.196],[0,.24,.24,0,'neon'],
      [.135,.17,.17,0,'glass'],[.199,.045,.045,0,'core']],'metal',12,true)
    for(let i=0;i<3;i++){
      const a=i*TAU/3
      const pt=(x,y,z)=>vertex(x*cos(a)+z*sin(a),y,z*cos(a)-x*sin(a))
      for(const s of [-1,1]){
        const root=pt(0,.134,.218),tip=pt(0,.05,.795),lip=pt(s*.202,.049,.345)
        const base=pt(s*.142,-.142,.268),keel=pt(0,-.06,.689)
        panel('paint',[root,tip,lip]);panel('trim',[lip,tip,keel,base])
        panel('carbon',[pt(s*.045,.162,.249),pt(s*.16,.096,.344),pt(s*.022,.091,.636)])
        panel('metal',[pt(s*.022,.166,.229),pt(s*.009,.091,.72),pt(0,.154,.222)])
        panel('metal',[root,lip,base]);panel('carbon',[base,keel,tip])
        panel('neon',[pt(s*.036,.142,.27),pt(s*.026,.077,.68),pt(s*.111,.101,.371)])
        panel('neon',[pt(s*.085,.054,.21),pt(s*.14,-.025,.235),pt(0,.03,.167)])
      }
    }
  }
  return {vertices,faces}
}

const colors=new Map()
function material(id,variant,mat,intensity){
  const [base,trim,neon]=palettes[id]
  if(mat==='white')return '#ffffff'
  if(mat==='tail')return '#ff395f'
  if(mat==='neon')return neon
  if(mat==='core')return '#eaffff'
  const color=mat==='paint'?(variant?'#ecf2ff':base):mat==='trim'?(variant?base:trim):
    mat==='carbon'?'#192039':mat==='glass'?'#285290':'#96aec7'
  const step=round(intensity*18)
  const key=color+step
  if(!colors.has(key)){
    const value=parseInt(color.slice(1),16)
    const channel=v=>min(255,round((v&255)*step/18+max(0,step-16)*9))
    colors.set(key,'rgb('+channel(value>>16)+','+channel(value>>8)+','+channel(value)+')')
  }
  return colors.get(key)
}

export function vehicle(c,id,x,y,size,yaw,pitch,bank,variant=0){
  const key=id*2+variant
  if(!meshes.has(key))meshes.set(key,chassis(id,variant))
  const {vertices,faces}=meshes.get(key)
  const a=cos(yaw),b=sin(yaw),p=cos(pitch),q=sin(pitch),r=cos(bank),s=sin(bank)
  const rotate=([u,v,w])=>{
    const X=u*r-v*s,Y=v*r+u*s,Z=w*a-X*b
    return [X*a+w*b,Y*p+Z*q,Z*p-Y*q]
  }
  const projected=vertices.map(v=>{
    const [u,vv,w]=rotate(v),k=size*4/(4+w)
    return [x+u*k,y-vv*k,w]
  })
  const paint=[]
  for(const f of faces){
    const normal=rotate(f.normal)
    if(f.facing&&normal[2]*f.facing>.21)continue
    const pts=f.ids.map(i=>projected[i])
    let z=0
    for(const pt of pts)z+=pt[2]
    paint.push({f,pts,normal,z:z/pts.length})
  }
  paint.sort((a,b)=>b.z-a.z)
  c.save()
  c.lineJoin='round'
  c.lineWidth=min(.8,max(.35,size*.004))
  for(const {f,pts,normal} of paint){
    const [nx,ny,nz]=normal
    const sign=nz>0?-1:1
    const light=max(0,sign*(-.45*nx+.78*ny-.43*nz))
    const shine=Math.pow(max(0,sign*(-.27*nx+.47*ny-.84*nz)),16)
    const brightness=.31+.76*light+.66*shine+.25*(1-abs(nz))
    c.fillStyle=c.strokeStyle=material(id,variant,f.mat,brightness)
    c.beginPath()
    for(const pt of pts)c.lineTo(pt[0],pt[1])
    c.closePath();c.fill();c.stroke()
  }
  c.restore()
}

// Distant traffic reuses perspective projections grouped by viewing angle.
// Nearby racers and player models always use the precise camera orientation.
const views=new Map()
export function trafficModel(c,id,x,y,size,yaw,pitch,bank,variant){
  if(size>101)return vehicle(c,id,x,y,size,yaw,pitch,bank,variant)
  const angle=round(yaw*6),elevation=round(pitch*4)
  const key=[id,variant,angle,elevation].join(',')
  let sprite=views.get(key)
  if(!sprite){
    sprite=document.createElement('canvas')
    sprite.width=sprite.height=180
    vehicle(sprite.getContext('2d'),id,90,90,98,angle/6,elevation/4,0,variant)
    if(views.size>=120)views.delete(views.keys().next().value)
    views.set(key,sprite)
  }
  c.save()
  c.translate(x,y);c.rotate(-bank)
  const radius=size*90/98
  c.drawImage(sprite,-radius,-radius,2*radius,2*radius)
  c.restore()
}
