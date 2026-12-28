// Offline room shot evaluator. Tailuge billiards GPLv3 collision & cue model,
// Three.js (MIT). Board units are 1/10 of a ball radius. Deterministic input.
import { Vector3 as V } from 'three'
import { R } from './pool/src/model/physics/constants'
import { cueStrike, surfaceVelocity, sliding, forceRoll } from './pool/src/model/physics/physics'
import { Collision } from './pool/src/model/physics/collision'
import { readFileSync } from 'node:fs'

const unit=R/10
const step=1/480, interval=16
const scale=(v:number)=>Math.round(v/unit*100)/100
const finite=(x:number)=>Number.isFinite(x)
const axes=[['x','y',840],['y','x',420]] as const
type Item = [number,number,number]
type Input={balls:Item[],angle:number,power:number,offset:[number,number]}
export function evaluate({balls,angle,power,offset}:Input){
  if(balls.length>16||!balls.length||!finite(angle)||!finite(power)||power<=0||power>1||
    !finite(Math.hypot(...offset))||Math.hypot(...offset)>.45001)throw Error('invalid shot')
  const bs=balls.map(([n,x,y])=>({n,pos:new V(x*unit,y*unit),vel:new V(),rvel:new V(),dead:false}))
  const white=bs.find(b=>!b.n)
  if(!white)throw Error('cue ball missing')
  // cueToSpin returns the shared upCross scratch vector. Keep ownership
  // here or the next surfaceVelocity call silently erases the player's spin.
  const impulse=cueStrike(angle,.3+4.45*power,new V(...offset))
  white.vel.copy(impulse.vel)
  white.rvel.copy(impulse.rvel)
  const hits:number[][]=[],drops:number[][]=[],rails:number[][]=[],frames:Item[][]=[]
  let first=-1,rail=false,steps=0
  const record=()=>frames.push(bs.filter(b=>!b.dead).map(({n,pos})=>[n,scale(pos.x),scale(pos.y)]))
  record()
  const delta=new V(),diff=new V()
  for(let j=0;j<480*10;j++){
    let active=false
    // Sweep the white ball up to its first contact. A grazing chord can be
    // shorter than one physics step even at 480 Hz. All object balls are
    // stationary until this instant, so this resolves simultaneous contacts
    // by distance rather than by ball number.
    let struck=null,remaining=step
    if(first<0&&!white.dead){
      const p=white.pos,v=white.vel,speed=v.length()
      if(speed>.0001){
        const dx=v.x/speed,dy=v.y/speed
        let limit=speed*step
        for(const [axis,,max] of axes){
          const component=v[axis]/speed
          if(component)limit=Math.min(limit,((component>0?max-10:10)*unit-p[axis])/component)
        }
        let target=null
        for(const b of bs){
          if(!b.n||b.dead)continue
          const x=b.pos.x-p.x,y=b.pos.y-p.y,span=x*dx+y*dy
          if(span<=0||span>limit+2*R)continue
          const q=4*R*R-(x*dy-y*dx)**2
          if(q<=0)continue
          const dist=Math.max(0,span-Math.sqrt(q))
          if(dist<=limit){
            limit=dist;target=b
          }
        }
        if(target){
          p.addScaledVector(v,limit/speed)
          struck=target;remaining=Math.max(0,step-limit/speed)
          first=target.n
          const hit=Collision.model.updateVelocities(white,target)
          hits.push([j,0,first,scale((p.x+target.pos.x)/2),scale((p.y+target.pos.y)/2),Math.round(hit*100)])
        }
      }
    }
    for(const b of bs){
      if(b.dead)continue
      const {pos:p,vel:v,rvel:w}=b
      let speed=v.length()
      const slip=surfaceVelocity(v,w).length()
      // Backspin can pull a momentarily stationary ball away from impact.
      if(speed<.011 && slip<.019){v.setScalar(0);w.x=w.y=0;continue}
      active=true
      p.addScaledVector(v,b===white||b===struck?remaining:step)
      const x=p.x/unit,y=p.y/unit
      const px=Math.round(x/420)*420,py=Math.round(y/420)*420
      if(Math.hypot(x-px,y-py)<(px===420?18.5:22.5)){
        b.dead=true;drops.push([b.n,j,px,py]);continue
      }
      for(const [axis,other,max] of axes){
        const s=p[axis]/unit
        if(s<10||s>max-10){
          const sign=s<10?1:-1
          let correction=0
          if(sign*v[axis]<0){
            const strength=Math.abs(v[axis])
            correction=((s<10?10:max-10)-s)*.78
            v[axis]*=-.78
            const shift=Math.max(-.18,Math.min(.18,w.z*.0012))
            v[other]+=shift*sign*(axis==='x'?1:-1)*Math.min(1,strength/.32)
            w.z*=.57;forceRoll(v,w)
            if(first>=0)rail=true
            if(strength>.065)rails.push([b.n,j,scale(p.x),scale(p.y),Math.round(strength*100)])
          }
          p[axis]=((s<10?10:max-10)+correction)*unit
        }
      }
      speed=v.length()
      if(surfaceVelocity(v,w).length()>.019){
        const dv=sliding(v,w)
        v.addScaledVector(dv.v,step);w.addScaledVector(dv.w,step)
      }else{
        v.multiplyScalar(Math.max(0,1-(.32+speed*.25)*step/Math.max(.01,speed)))
        forceRoll(v,w)
        w.z*=.9993
      }
    }
    for(let i=0;i<bs.length;i++){
      const a=bs[i];if(a.dead)continue
      for(let k=i+1;k<bs.length;k++){
        const b=bs[k];if(b.dead)continue
        const d=a.pos.distanceToSquared(b.pos)
        if(d>=4*R*R)continue
        delta.subVectors(a.pos,b.pos)
        diff.subVectors(a.vel,b.vel)
        if(delta.dot(diff)<0){
          if(first<0&&(!a.n||!b.n))first=a.n+b.n
          // Resolve at contact, then advance just the remaining fraction of
          // the step. On a tight rack there can be old resting penetrations.
          const speed=diff.lengthSq(),along=delta.dot(diff)
          const dt=speed?Math.min(step,(along+Math.sqrt(along*along+speed*(4*R*R-d)))/speed):0
          a.pos.addScaledVector(a.vel,-dt);b.pos.addScaledVector(b.vel,-dt)
          const hit=Collision.model.updateVelocities(a,b)
          if(hit>.06)hits.push([j,a.n,b.n,scale((a.pos.x+b.pos.x)/2),scale((a.pos.y+b.pos.y)/2),Math.round(hit*100)])
          a.pos.addScaledVector(a.vel,dt);b.pos.addScaledVector(b.vel,dt)
        }
        delta.subVectors(a.pos,b.pos)
        const pad=(2*R-delta.length()+1e-10)/2
        if(pad>0){
          delta.normalize()
          a.pos.addScaledVector(delta,pad);b.pos.addScaledVector(delta,-pad)
        }
      }
    }
    steps=j+1
    if(steps%interval===0||!active)record()
    if(!active)break
  }
  // Relax only residual resting contacts against cushions before the next
  // stroke. Store the same coordinates used by the browser for aiming.
  const alive=bs.filter(b=>!b.dead)
  for(let i=0;i<24;i++){
    let settled=true
    for(let j=0;j<alive.length;j++){
      const a=alive[j]
      a.pos.x=Math.min(830*unit,Math.max(10*unit,a.pos.x))
      a.pos.y=Math.min(410*unit,Math.max(10*unit,a.pos.y))
      for(let k=0;k<j;k++){
        const b=alive[k]
        delta.subVectors(a.pos,b.pos)
        const pad=(2*R-delta.length())/2
        if(pad>1e-8){
          settled=false
          delta.normalize()
          a.pos.addScaledVector(delta,pad);b.pos.addScaledVector(delta,-pad)
        }
      }
    }
    if(settled)break
  }
  frames.pop();record()
  return {frames,first,rail,drops,hits,rails,interval,steps}
}

if(require.main===module){
  const input=JSON.parse(readFileSync(0,'utf8'))
  console.log(JSON.stringify(evaluate(input)))
}
