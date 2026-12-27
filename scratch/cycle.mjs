import {Flight} from '../src/race.js'
import assert from 'node:assert/strict'

// Use the same inputs as a player. Check upcoming hazards near the collision
// plane, steer into a safe lane, and jump just before low barriers.
function pilot(f){
  if(f.mode===0&&f.ready)f.command('boost')
  const active=f.events.slice(f.next).filter(o=>o.z<f.d+Math.min(13,f.speed*.52))
  if(active.some(o=>(o.kind==='bar'||o.kind==='rift')))f.command('jump')
  const safe=[0,-1,1].filter(x=>!active.some(o=>{
    if((o.kind==='pulse'||o.kind==='convoy'))return x!==o.x
    return ['wall','slide','fork'].includes(o.kind)&&o.x===x
  }))
  const pad=active.find(o=>o.kind==='pad'&&safe.includes(o.x))
  if(pad&&pad.x!==f.target)f.command(pad.x>f.target?'right':'left')
  else if(!safe.includes(f.target))f.command(safe[0]>f.target?'right':'left')
}
for(let level=0;level<4;level++){
  const race=new Flight(level,0,level%3)
  race.tick(0)
  for(let n=0;n<7200&&!race.done;n++){
    if(n%6===0)pilot(race)
    race.tick(1/60)
    assert(Number.isFinite(race.bank))
  }
  assert(race.win&&race.done)
  assert.equal(race.hits,0)
  console.log(level+1,race.score,'pts',race.time.toFixed(1),'s')
  const idle=new Flight(level,0,0)
  for(let i=0;i<7200&&!idle.done;i++)idle.tick(1/60)
  assert(idle.done&&!idle.win)
}
for(const mode of [1,2]){
  const f=new Flight(0,mode,1,()=>{},127)
  for(let i=0;i<12000&&f.lap<5;i++){
    pilot(f)
    f.tick(1/60)
  }
  assert.equal(f.lap,5)
  console.log('Mode',mode,'completed five sectors')
}
const boost=new Flight(0,0,2)
boost.charge=1
boost.command('boost')
boost.impact({kind:'wall'})
assert.equal(boost.lives,3)
assert.equal(boost.charge,0)

// Simulate button mashing in a continuous stream of pickups. No collection
// method can refill the capacitor while it is firing or cooling down.
for(const ship of [0,1,2]){
  let starts=0
  const f=new Flight(0,2,ship,kind=>{if(kind==='boost')starts++})
  assert(!f.ready)
  f.command('boost')
  assert.equal(starts,0)
  f.recharge(1)
  f.command('boost')
  const duration=f.boostDuration
  for(let i=0;i<Math.floor((duration+2.49)*120);i++){
    f.command('boost')
    f.resolve({kind:'gem',x:0})
    f.resolve({kind:'flux',x:0})
    assert.equal(f.charge,0)
    f.tick(1/120)
  }
  assert.equal(starts,1)
  for(let i=0;i<6;i++)f.tick(1/120)
  assert.equal(f.cooldown,0)
  assert(f.charge<.01)
  f.resolve({kind:'flux',x:0})
  assert(f.charge>=.28&&f.charge<.29)
  f.command('boost')
  assert.equal(starts,1)
  f.recharge(.73)
  f.command('boost')
  assert.equal(starts,2)
  assert.equal(f.rival,null)
}
console.log('Charge, lockout and recharge verified for every ship')

for(const hz of [30,60,120,144]){
  const f=new Flight(0,0,0)
  f.command('jump')
  f.command('right')
  for(let n=0;n<hz;n++){
    if(n===Math.floor(hz*.47))f.resolve({kind:'bar',x:0})
    f.tick(1/hz)
  }
  assert.equal(f.tricks,1)
  assert.equal(f.roll,0)
  assert.equal(f.hits,0)
  assert.equal(f.points,320)
  assert(f.x>.999)
  f.command('jump')
  f.command('left')
  for(let i=0;i<hz;i++)f.tick(1/hz)
  assert.equal(f.tricks,1,'empty jumps cannot farm points')
}
const duel=new Flight(0,1,0)
duel.rival.x=duel.rival.target=0
duel.tick(1/60)
assert(duel.drafting)
assert(duel.charge>.301)
duel.rival.d=duel.d-1
duel.tick(1/60)
assert.equal(duel.points,300)
duel.tick(1/60)
assert.equal(duel.points,300)
duel.finish(true)
assert.equal(duel.place,1)
assert.equal(duel.points,2200)
const next=duel.upcoming.events
duel.tick(1/120)
duel.command('right')
duel.command('jump')
assert.equal(duel.jump,0)
while(duel.finished)duel.tick(1/120)
assert.equal(duel.events,next)
assert.equal(duel.level,1)
assert.equal(duel.lap,1)
assert.equal(duel.place,0)
assert(duel.x>.99,'steering in transit sets the exit lane')
console.log('Air rolls, drafting, overtake, finish and portal preview verified')

for(let level=0;level<4;level++){
  for(let ship=0;ship<5;ship++){
    const f=new Flight(level,0,ship)
    for(let i=0;i<7200&&!f.done;i++){
      if(i%6===0)pilot(f)
      f.tick(1/120)
    }
    assert(f.win&&f.place===1&&f.done)
    assert.equal(f.stars,3)
    assert.equal(f.bonus,140+level*20)
  }
  const slow=new Flight(level,0,0)
  slow.rival.d=slow.length+2
  slow.finish(true)
  assert(slow.outpaced&&!slow.win)
  assert.equal(slow.bonus,0)
}
const danger=new Flight(0,0,0)
danger.resolve({kind:'convoy',x:1})
assert.equal(danger.lives,2)
danger.immune=0
danger.boost=1
danger.resolve({kind:'rift',x:0})
assert.equal(danger.lives,1)
danger.immune=0
danger.height=.55
danger.resolve({kind:'rift',x:0})
assert.equal(danger.lives,1)
for(const ship of [3,4]){
  const ufo=new Flight(0,0,ship)
  ufo.impact({kind:'wall'})
  assert(!ufo.shield&&ufo.lives===3)
  ufo.immune=0
  ufo.impact({kind:'wall'})
  assert.equal(ufo.lives,2)
  ufo.recharge(.5)
  assert.equal(ufo.charge,ship===3?.5:.675)
}
console.log('All 20 ship/course combinations, podium rules, hazards and UFO shields verified')
