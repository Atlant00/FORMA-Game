import {createGame} from '../src/game.js'
import assert from 'node:assert/strict'
const gradient={addColorStop(){}}
const noop=()=>{}
let frame,point
globalThis.window={addEventListener:noop}
globalThis.document={querySelector:()=>({getBoundingClientRect:()=>({left:250,top:150,width:500,height:500})})}
globalThis.requestAnimationFrame=f=>{frame=f;return 1}
globalThis.cancelAnimationFrame=noop
const ctx=new Proxy({createLinearGradient:()=>gradient},{get:(ob,k)=>ob[k]??noop})
const canvas={style:{},addEventListener:(k,f)=>{if(k==='pointermove')point=f},getContext:()=>ctx,getBoundingClientRect:()=>({width:1000,height:800,left:0,top:0})}
let outcome,life
Math.random=()=>.5
const game=createGame(canvas,{hud(s,l){life=l},end(win,score){outcome={win,score}}})
for(let level=0;level<4;level++){
 outcome=null
 game.start(level)
 let now=performance.now(),next=.32,count=0,queue=[]
 for(let i=1;i<2000&&!outcome;i++){
  const t=i*.025
  if(t>=next){
    queue.push({due:t+2.38-.23*level,angle:count===0?-.95:count%4===2?0:Math.PI})
    count++
    next=t+1.36-level*.16
  }
  if(queue[0]&&queue[0].due+.08<t)queue.shift()
  if(queue[0])point({clientX:500+200*Math.cos(queue[0].angle),clientY:400+200*Math.sin(queue[0].angle)})
  frame(now+i*25)
 }
 console.log(level,outcome,life)
 assert(outcome.win)
 assert.equal(outcome.score,8+level*2)
}
