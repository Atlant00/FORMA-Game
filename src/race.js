// Each symbol is a section of the flight plan. The simulation runs in track
// coordinates so frame rate, camera effects and aspect ratio never affect hits.
export const transitDuration=1.85
const cruise=[10.4,11.9,13,14.4]
export const plans=[
  'o R L M > ^ < F L R ^ M < > F R ^ L M >',
  'o > [ < ] ^ M F [ R ] L ^ > [ F < M ] ^ [ > L',
  'o L ^ > ^ M [ F ] ^ < ^ > R F ^ L ] ^ [ M ^ R >',
  'o M > ! < ? ^ F | ] ! ^ [ ? | F ^ ! > ? < ^ | M ! >'
].map(p=>p.split(' '))
const positions=[-1,0,1]
export const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
export const laneAt=(o,d)=>o.kind!=='slide'?o.x:o.x*(1-2*clamp((o.z-d-11)/13,0,1))
export function course(index,mode=0,seed=12){
  const events=[]
  const step=[21,20,19,19][index]
  let z=12
  const add=(kind,x,offset=0,extra={})=>events.push({kind,x,z:z+offset,...extra})
  const gems=(x,from=0,n=4)=>{for(let j=0;j<n;j++)add('gem',x,from+j*2.35)}
  const sample=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296)
  const pattern=mode===0?plans[index]:Array.from({length:17},(_,j)=>{
    if(!j)return 'o'
    if(j===6||j===13)return 'F'
    const options=['LRM><^','LRM><^[]','<>^^[]LR','!|?M^<>[]'][index]
    return options[Math.floor(sample()*options.length)]
  })
  for(const [j,key] of pattern.entries()){
    if(mode===2){
      gems([0,-1,0,1,1,0,-1][j%7],0,6)
      if(j%4===0)add('pad',0,14)
    }else if(key==='o'){
      gems(0,0,6)
      z+=6
    }else if('LRM'.includes(key)){
      const open={L:-1,R:1,M:0}[key]
      for(const x of positions)if(x!==open&&(j!==1||x===0))add('wall',x)
      gems(open,-6,5)
    }else if('<>'.includes(key)){
      const x=key==='<'?-1:1
      add('wall',-x)
      add('pad',x,-.4)
      gems(x,-6,3)
      gems(0,4,3)
    }else if(key==='^'){
      add('bar',0)
      for(let k=-1;k<=1;k++){
        add('gem',k,-.8,{high:true})
        add('gem',k,1.9,{high:true})
      }
    }else if(key==='F'){
      add('fork',0)
      add('repair',-1)
      add('flux',1)
      gems(-1,4,2)
      gems(1,4,5)
      z+=5
    }else if('[]'.includes(key)){
      const x=key==='['?1:-1
      add('slide',x)
      add('wall',0)
      gems(-x,-5,5)
    }else{
      const safe={'!':1,'?':-1,'|':0}[key]
      add('pulse',safe)
      gems(safe,-6,5)
    }
    z+=step
  }
  add('finish',0,4)
  events.sort((a,b)=>a.z-b.z)
  return {events,length:z+4}
}

const smooth=(a,b,k,dt)=>a+(b-a)*(1-Math.exp(-k*dt))
export class Flight{
  constructor(level,mode,ship,emit=()=>{},seed=Date.now()){
    Object.assign(this,{level,mode,ship,emit,seed,lap:0,time:0,d:0,total:0,speed:0,
      x:0,target:0,velocity:0,bank:0,jump:0,height:0,lives:3,charge:ship===0?.30:0,cooldown:0,landing:0,cameraX:0,roll:0,tricks:0,
      points:0,gems:0,combo:0,maxCombo:0,boost:0,pad:0,warp:0,immune:0,flash:0,shake:0,
      hits:0,slow:0,finished:false,done:false,win:false,portal:0,sectorTime:0})
    this.setCourse()
  }
  get baseSpeed(){
    return this.mode===2?9.6:cruise[this.level]+2.5*this.progress+Math.min(5,this.lap*.9)
  }
  setCourse(){
    const path=this.upcoming||course(this.level,this.mode,this.seed+this.lap*137)
    this.upcoming=null
    this.events=path.events
    this.length=path.length
    this.sectorTime=0
    this.d=0
    this.next=0
    this.place=0
    // A non-contact opponent follows the same gates and jumps as the player.
    this.rival=this.mode===2?null:{d:6,x:-1,target:-1,next:0,speed:0,height:0,bank:0}
    this.drafting=false
  }
  get boostDuration(){return this.ship===2?3.3:2.2}
  get ready(){return !this.finished&&this.boost<=0&&this.cooldown<=0&&this.charge>=1}
  recharge(amount){
    if(!this.boost&&!this.cooldown)this.charge=Math.min(1,this.charge+amount)
  }
  chase(dt,base){
    const r=this.rival
    if(!r)return
    while(r.next<this.events.length&&this.events[r.next].z<r.d)r.next++
    r.jump=Math.max(0,(r.jump||0)-dt)
    const safe=[true,true,true]
    for(let i=r.next;i<this.events.length;i++){
      const o=this.events[i],distance=o.z-r.d
      if(distance>r.speed*.78)break
      if(o.kind==='bar'&&distance<r.speed*.46&&r.lastBar!==o.z){
        r.jump=.92
        r.lastBar=o.z
      }
      if(o.kind==='pulse')r.target=o.x
      if(['wall','slide','fork'].includes(o.kind))safe[o.x+1]=false
      if(o.kind==='pad')r.target=o.x
    }
    if(!safe[r.target+1])r.target=safe[1]?0:safe[0]?-1:1
    r.bank=smooth(r.bank,clamp((r.x-r.target)*.65,-.56,.56),12,dt)
    r.x=smooth(r.x,r.target,10,dt)
    r.height=4*r.jump*(.92-r.jump)
    const gap=r.d-this.d
    this.drafting=gap>1&&gap<9&&Math.abs(r.x-this.x)<.45&&!this.boost&&!this.cooldown
    if(this.drafting)this.recharge(.075*dt)
    const sprint=Math.sin(this.sectorTime*1.1+this.level)>.75
    r.speed=smooth(r.speed,base*(sprint?1.23:.99)-clamp(gap*.09,-2,2),3,dt)
    r.d+=r.speed*dt
    if(!r.passed&&r.d<this.d&&r.d<this.length){
      r.passed=true
      this.points+=300
      this.emit('pass')
    }
  }
  get score(){return Math.round(this.total*2)+this.points}
  get multiplier(){return Math.min(5,1+Math.floor(this.combo/6))}
  get progress(){return Math.min(1,this.d/this.length)}
  command(action){
    if(this.done||(this.finished&&(!this.win||this.mode===0)))return
    if(this.finished&&action!=='left'&&action!=='right')return
    if(action==='left'||action==='right'){
      const direction=action==='left'?-1:1
      const next=clamp(this.target+direction,-1,1)
      if(this.jump>.48&&!this.roll&&this.target!==next){
        this.roll=direction
        this.rollStart=this.jump
      }
      this.target=next
    }else if(action==='jump'&&this.jump===0){
      this.jump=.93
      this.takeoff=this.target
      this.vaulted=false
      this.clean=true
      this.emit('jump')
    }else if(action==='boost'&&this.ready){
      this.charge=0
      this.boost=this.boostDuration
      this.emit('boost')
    }
  }
  impact(o){
    if(this.immune>0)return
    if(this.boost>0){
      this.points+=75
      this.emit('break',o)
      return
    }
    if(this.mode===2)return
    this.clean=false
    this.combo=0
    this.lives--
    this.hits++
    this.immune=1.48
    this.slow=.75
    this.pad=0
    this.shake=.34
    this.flash=.47
    this.emit('hit',o)
    if(this.lives<=0)this.finish(false)
  }
  resolve(o){
    const dx=Math.abs(this.x-o.x)
    if(o.kind==='gem'){
      if(this.boost>0||this.pad>0||(dx<(this.ship===1?1.27:.54)&&(!o.high||this.height>.21))){
        this.gems++
        this.combo++
        this.maxCombo=Math.max(this.combo,this.maxCombo)
        this.points+=25*this.multiplier
        this.recharge(.041)
        this.emit('gem',o)
      }
    }else if(o.kind==='bar'){
      if(this.height<.16)this.impact(o)
      else{this.vaulted=true;this.recharge(.12);this.points+=120*this.multiplier;this.emit('vault',o)}
    }else if(o.kind==='pulse'){
      if(dx>.54)this.impact(o)
      else{this.recharge(.12);this.points+=130;this.emit('evade',o)}
    }else if(o.kind==='wall'||o.kind==='slide'||o.kind==='fork'){
      if(dx<.52)this.impact(o)
    }else if(dx<=.53){
      if(o.kind==='repair'){
        if(this.lives===3)this.points+=300
        this.lives=Math.min(3,this.lives+1)
        this.emit('repair',o)
      }else if(o.kind==='flux'){
        this.points+=350
        this.recharge(.28)
        this.emit('flux',o)
      }else if(o.kind==='pad'&&this.height<.43){
        this.pad=1.6
        this.points+=150
        this.emit('pad',o)
      }
    }
  }
  finish(win){
    this.finished=true
    this.win=win
    if(win){
      this.drafting=false
      this.target=0
      this.place=this.rival?(this.rival.d<this.length?1:2):0
      this.points+=this.lives*300+(this.place===1?1000:0)
      const next=(this.level+1)%4
      this.upcoming=course(next,this.mode,this.seed+(this.lap+1)*137)
      this.exitSpeed=this.mode===2?9.6:cruise[next]+Math.min(5,(this.lap+1)*.9)
      if(this.boost>0)this.cooldown=2.5
    }
    this.emit(win?'win':'crash')
  }
  steer(dt){
    // Closed-form critically damped steering keeps velocity continuous
    // even when a second input reverses an unfinished lane change.
    const delta=this.x-this.target
    const response=29,decay=Math.exp(-response*dt)
    const impulse=this.velocity+response*delta
    this.x=this.target+(delta+impulse*dt)*decay
    this.velocity=(this.velocity-response*impulse*dt)*decay
    this.bank=smooth(this.bank,clamp(-this.velocity*.077,-.62,.62),12,dt)
    this.cameraX=smooth(this.cameraX,this.x,6,dt)
  }
  tick(dt){
    if(this.done||dt<=0)return
    this.time+=dt
    this.sectorTime+=dt
    this.flash=Math.max(0,this.flash-dt)
    this.shake=Math.max(0,this.shake-dt)
    if(this.finished){
      this.portal+=dt
      this.speed=smooth(this.speed,this.win?(this.portal<.91?33:this.exitSpeed):0,7,dt)
      if(this.win){
        this.steer(dt)
        this.height=smooth(this.height,0,7,dt)
        this.jump=this.pad=this.boost=this.landing=this.roll=this.slow=this.immune=0
        this.warp=smooth(this.warp,0,4,dt)
        this.cooldown=Math.max(0,this.cooldown-dt)
      }
      if(this.portal>(this.win?transitDuration:.78)){
        if(this.mode!==0&&this.win){
          this.level=(this.level+1)%4
          this.lap++
          this.portal=0
          this.finished=false
          this.win=false
          this.setCourse()
          this.speed=this.exitSpeed
          this.emit('world')
        }else this.done=true
      }
      return
    }
    this.steer(dt)
    this.landing=Math.max(0,this.landing-dt)
    if(this.jump>0&&this.jump<=dt){
      this.landing=.32
      if(this.roll&&this.clean&&this.vaulted&&Math.abs(this.x-this.takeoff)>.7){
        this.tricks++
        this.points+=200*this.multiplier
        this.recharge(.09)
        this.emit('trick')
      }
      this.roll=0
    }
    this.cooldown=Math.max(0,this.cooldown-dt)
    if(this.boost>0&&this.boost<=dt)this.cooldown=2.5
    for(const prop of ['jump','pad','boost','immune','slow'])this[prop]=Math.max(0,this[prop]-dt)
    const p=this.jump/.93
    this.height=4*p*(1-p)*.92
    this.warp=smooth(this.warp,this.boost>0?1:this.pad>0?.48:0,6,dt)
    const base=this.baseSpeed
    const targetSpeed=base*(1+this.warp*.65)*(this.slow>0?.56:1)
    this.speed=smooth(this.speed,targetSpeed,3.8,dt)
    const dist=this.speed*dt
    this.d+=dist
    this.total+=dist
    this.recharge(dt*.012)
    this.chase(dt,base)
    while(this.next<this.events.length&&this.events[this.next].z<=this.d&&!this.finished){
      const o=this.events[this.next++]
      if(o.kind==='finish'){this.finish(true);break}
      this.resolve(o)
    }
  }
}
