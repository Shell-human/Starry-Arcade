// This process has no network listeners. The Python room supplies validated
// commands on stdin and owns the game clock, room lifetime and final standings.
import {createInterface} from 'node:readline'
import {Race} from './virgilvox/pit-party/sim/race'
import {respawnAtCheckpoint} from './virgilvox/pit-party/sim/physics'
import {emptyInput} from './virgilvox/pit-party/sim/types'
import {resolveKart} from './virgilvox/pit-party/roster'
import {bakeMap} from './virgilvox/pit-party/maps'
import {keys} from './wire'
type Run = {splits:number[], peak:number, interrupted:boolean, distance:number, checkpoint:number, lap:number, x?:number, z?:number}
const runs=new Map<string,Run>()
let r:Race, inputs:any
const lastReset=new Map<string,number>()
const events=[]
const q=n=>typeof n==='number'?Math.round(n*1000)/1000:n
function tick(){
  for(const k of r.karts){
    if(!k.human || k.finished)continue
    const u=inputs[k.id]
    if(!u || u.release){
      // A silent or suspended driver stays human. Let the kart roll to a
      // stop without a drift payout or a change of steering direction.
      if(!u && r.state==='race')runs.get(k.id)!.interrupted=true
      k.input=emptyInput()
      k.drifting=false
      k.driftTier=k.driftCharge=0
      k.speed=Math.abs(k.speed)<.08?0:k.speed*.96
      continue
    }
    if(u.reset && r.state==='race' && r.raceTime-(lastReset.get(k.id)??-3000)>2800){
      respawnAtCheckpoint(r.track,k,events)
      lastReset.set(k.id,r.raceTime)
    }
    u.reset=false
    // Screen-right is (-cos(yaw), 0, sin(yaw)). A positive world yaw turns
    // the nose to the left. Convert from the wire's -1 = left exactly once.
    k.input={steer:-u.s,gas:u.b?0:u.g,brake:u.b,drift:u.d,itemQueued:u.item}
    u.item=false
  }
  r.step(1/60)
  for(const k of r.karts){
    const run=runs.get(k.id)!
    if(run.lap>r.laps)continue
    run.peak=Math.max(run.peak,k.speed)
    // Measure displacement, not the throttle on a kart pinned to a rail.
    // Ignore checkpoint resets and the fall through a void.
    const step=Math.hypot(k.x-(run.x??k.x),k.z-(run.z??k.z))
    if(!k.falling&&step<2)run.distance+=step
    run.x=k.x
    run.z=k.z
    if(run.checkpoint!==k.lastCp || run.lap!==k.lap){
      run.checkpoint=k.lastCp
      run.lap=k.lap
      if(k.lastCp%4===0)run.splits.push(Math.round(k.finishTime||r.raceTime))
    }
  }
}
const ids=new WeakMap<object,number>();let seq=0
function projectile(o){
  if(!ids.has(o))ids.set(o,++seq)
  return [ids.get(o),q(o.x),q(o.y),q(o.z),q(o.heading),q(o.spin),q(o.life)]
}
createInterface({input:process.stdin}).on('line',line=>{
  const m=JSON.parse(line)
  if(m.roster) {
    runs.clear()
    lastReset.clear()
    r=new Race(bakeMap(m.map,m.seed,m.trial===true),{laps:m.laps,totalRacers:m.roster.length,seed:m.seed,pro:m.pace==='pro'})
    m.roster.forEach((p,i)=>{
      const {stats,paint}=resolveKart(p.charId,p.cartId)
      r.addKart({...p,stats,paint},i)
      runs.set(p.id,{splits:[],peak:0,interrupted:false,distance:0,checkpoint:0,lap:1})
    })
  } else {
    if(r.state==='grid' && m.run)r.startCountdown()
    inputs=m.inputs
    if(r.state!=='grid')for(let i=0;i<3&&r.state!=='finish';i++)tick()
    if(r.raceTime>105000*r.laps)r.endRace()
  }
  const state={type:'pit_frame',seq:m.seq,seed:m.seed,phase:r.state,count:q(r.countT),time:Math.round(r.raceTime),
    first:Math.round(r.firstFinishAt),cars:r.karts.map(k=>keys.map(key=>key==='braking'?!!k.input.brake:q(k[key]))),
    boxes:r.boxes.map(b=>b.active?Math.min(1,q(b.t)):-1),shots:r.projectiles.map(projectile),oil:r.slicks.map(projectile),
    events:events.splice(0).concat(r.drainEvents()),
    sectors:r.karts.map(k=>runs.get(k.id)!.splits.length)}
  if(r.state==='finish')state.results=r.results().map(k=>{
    const run=runs.get(k.id)!
    return {id:k.id,time:Math.round(k.finishTime),rank:k.place,lap:k.lap,progress:Math.round(k.progress),
      peak:Math.round(run.peak*3.6),splits:run.splits,interrupted:run.interrupted,
      distance:Math.round(run.distance),boosts:k.evBoost,picks:k.evPick}
  })
  process.stdout.write(JSON.stringify(state)+'\n')
})
