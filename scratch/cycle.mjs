import {Flight} from '../src/race.js'
import assert from 'node:assert/strict'

// Use the same inputs as a player. Check upcoming hazards near the collision
// plane, steer into a safe lane, and jump just before low barriers.
function pilot(f){
  const active=f.events.slice(f.next).filter(o=>o.z<f.d+f.speed*.60)
  if(active.some(o=>o.kind==='bar'))f.command('jump')
  const safe=[0,-1,1].filter(x=>!active.some(o=>{
    if(o.kind==='pulse')return x!==o.x
    return ['wall','slide','fork'].includes(o.kind)&&o.x===x
  }))
  if(!safe.includes(f.target))f.command(safe[0]>f.target?'right':'left')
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
