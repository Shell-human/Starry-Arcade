// Local transport for Battle Drones (Apache-2.0). Each room has an isolated
// simulation. Only one faction's legal view leaves the server per player.
import {createInterface} from 'node:readline'
import {createMapWorld} from './drones/src/sim/maps'
import {randomMapId,BIOMES} from './drones/src/sim/mapgen'
import {step} from './drones/src/sim/sim'
import {applyOpener} from './drones/src/sim/openers'
import {createAiState,tickAi} from './drones/src/sim/ai/commander'
import {canPlaceBuilding,producersOf,producerCap,buildingBlocker,unitBlocker} from './drones/src/sim/economy'
import {unitSeenBy} from './drones/src/sim/infantry'
import {isVisible,tickFog} from './drones/src/sim/fog'
import {POWER_KINDS,powerStatus,powerRadius,isStunned,calldownBlocker} from './drones/src/sim/powers'
import {uplinkBar} from './drones/src/sim/objectives'
import {makeRules,rulesOf} from './drones/src/sim/rules'
import {sidesOf} from './drones/src/sim/sides'
import {BUILDINGS as B,UNITS as U,ECONOMY,TICK_RATE} from './drones/src/sim/balance'
import type {Command,Faction,UnitKind,BuildingKind,PowerKind,World} from './drones/src/sim/types'

const q=(n:number)=>Math.round(n*100)/100
const buildings=(w:World,s:Faction)=>[...w.buildings.values()].filter(b=>b.faction===s)
const roster=(w:World,s:Faction)=>[...w.units.values()].filter(u=>u.faction===s)
const allowedUnits=Object.keys(U).filter(k=>!['goliath','condor'].includes(k))
const allowedBuildings=Object.keys(B).filter(k=>!['hq','gantry'].includes(k))
const visible=(w:World,s:Faction,x:number,y:number)=>isVisible(w,s,Math.floor(x),Math.floor(y))
const around:Array<[number,number]>=[]
for(let r=0;r<=10;r++)for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++)
  if(Math.max(Math.abs(x),Math.abs(y))===r)around.push([x,y])

type Order=[number,string,string|number,number,number,string,number[]?]
export function create(info){
  const id=info.mapId==='wild'?randomMapId(BIOMES[info.seed%BIOMES.length],info.seed):info.mapId
  const relay=info.mode==='relay',fog=info.sight==='fog'
  const mutators=[]
  if(!fog)mutators.push('clearskies')
  if(info.tempo==='rapid')mutators.push('rapidfab')
  const w=createMapWorld(id,{seed:info.seed,objectives:relay,mutators})
  w.rules ||= makeRules([])
  // The browser offers the same roster and powers as the computer.
  // This mode ends with the HQ, without the upstream mobile-base expansion.
  w.rules.bannedUnits.push('goliath','condor')
  w.rules.bannedBuildings.push('gantry')
  const teams=sidesOf(w),limit=info.limit,goal=info.goal || 75,points=teams.map(()=>0)
  const ai=teams.map((s,i)=>{
    applyOpener(w,s,info.opener)
    w.factions[s].scrap+=400
    w.powers.meter[s]=50
    const style=['balanced','rush','airswarm','balanced'][(info.seed+i)%4]
    return info.bots[i]?createAiState(style,info.level,info.seed+i):null
  })
  const entered=ai.map(bot=>!!bot)
  tickFog(w)
  const rate=rulesOf(w).buildSpeed
  const plan=teams.map(()=>null)
  const rally=teams.map(()=>null)
  const tileMap=Array.from(w.terrain).map(x=>x.toString(16)).join('')
  const resource=Array.from(w.terrain).flatMap((t,i)=>t===2||t===7?[i]:[])
  let winner:number|null=null,reason='',tips=teams.map(()=>''),fx=[]
  const header={w:w.width,h:w.height,map:tileMap,biome:w.biome,buildRadius:ECONOMY.buildRadius,
    units:Object.fromEntries(allowedUnits.map(k=>[k,[U[k].cost,U[k].builtAt,U[k].requires||'',Math.ceil(U[k].buildTime/rate)]])),
    bases:Object.fromEntries(allowedBuildings.map(k=>[k,[B[k].cost,B[k].size,Math.ceil(B[k].buildTime/rate)]])),
    powers:POWER_KINDS.map(k=>[k,powerStatus(w,teams[0],k).cost,powerRadius(k)]),
    spawns:teams.map(s=>{const h=buildings(w,s).find(b=>b.kind==='hq');return [h.tx+1.5,h.ty+1.5]})}
  const tip=(i,n)=>tips[i]=n
  function site(i:number,kind:BuildingKind,point:number[]|null){
    const s=teams[i],home=header.spawns[i]
    const width=B[kind].size
    const [x,y]=point||home
    const tx=Math.round(x-width/2),ty=Math.round(y-width/2)
    const candidates=point?around.slice(0,25):around
    const dx=x<w.width/2?1:-1,dy=y<w.height/2?1:-1
    for(const [u,v] of candidates){
      const a=tx-u*dx,b=ty-v*dy
      if(fog&&!visible(w,s,a+width/2,b+width/2))continue
      if(canPlaceBuilding(w,s,kind,a,b))return [a,b]
    }
    return null
  }
  function humanCommands(input:Order[]){
    const out:Command[]=[]
    const funds=teams.map(s=>w.factions[s].scrap),building=new Set(),power=new Set()
    const count=new Map()
    for(const [i,act,key,x,y,group,ids] of input){
      const faction=teams[i]
      if(!faction||ai[i])continue
      const f=w.factions[faction],bs=buildings(w,faction)
      if(!bs.some(b=>b.kind==='hq'))continue
      if(act==='giveup'){out.push({type:'resign',faction});continue}
      if(act==='cmd'||act==='stop'){
        const units=roster(w,faction).filter(u=>{
          if(u.kind==='harvester')return false
          if(group==='pick')return ids?.includes(u.id)
          return group==='all'||(group==='air')===(U[u.kind].domain==='air')
        })
        if(!units.length){tip(i,'当前编队没有作战单位');continue}
        const unitIds=units.map(u=>u.id)
        if(act==='stop'){out.push({type:'stop',unitIds,faction});continue}
        const targetId=+key,b=w.buildings.get(targetId),u=w.units.get(targetId)
        const legal=b&&b.faction!==faction&&(b.kind==='hq'||visible(w,faction,b.tx+B[b.kind].size/2,b.ty+B[b.kind].size/2))
          ||u&&u.faction!==faction&&unitSeenBy(w,faction,u)
        if(legal)out.push({type:'attack',targetId,unitIds,faction})
        else out.push({type:'attackMove',unitIds,x,y,faction})
        continue
      }
      if(act==='rally'){
        rally[i]=[x,y]
        for(const b of bs)if(['fab-plant','airpad','assembly-bay'].includes(b.kind))
          out.push({type:'rally',buildingId:b.id,x,y,faction})
        tip(i,'新造部队将在旗帜处集结')
        continue
      }
      if(act==='support'){
        const k=key as PowerKind
        if(!POWER_KINDS.includes(k)||power.has(i))continue
        const status=powerStatus(w,faction,k)
        if(!status.ready){tip(i,'支援冷却中或能量不足');continue}
        if(calldownBlocker(w,faction,k,x,y)){tip(i,k==='droppod'?'空投需要可见的开阔陆地':'请先侦察该区域');continue}
        out.push({type:'calldown',power:k,x,y,faction});power.add(i)
        continue
      }
      if(typeof key!=='string')continue
      if(act==='cancel'){
        if(f.pending?.kind===key){out.push({type:'cancelBuilding',faction});plan[i]=null}
        else{
          const b=bs.find(b=>b.queue.some(a=>a.kind===key))
          if(b)out.push({type:'cancelProduce',buildingId:b.id,unit:key as UnitKind,faction})
        }
        continue
      }
      if(act!=='order')continue
      if(allowedUnits.includes(key)){
        const unit=key as UnitKind,cost=U[unit].cost
        const size=b=>b.queue.length+(count.get(b.id)||0)
        const fac=producersOf(w,faction,unit).sort((a,b)=>size(a)-size(b))[0]
        if(!fac)tip(i,'缺少生产设施')
        else if(unitBlocker(w,faction,unit))tip(i,'科技尚未解锁')
        else if(funds[i]<cost)tip(i,'矿石不足')
        else if(size(fac)>=producerCap(unit))tip(i,'该工厂队列已满')
        else{
          out.push({type:'produce',unit,buildingId:fac.id,faction})
          count.set(fac.id,(count.get(fac.id)||0)+1);funds[i]-=cost
        }
      }else if(allowedBuildings.includes(key)){
        const k=key as BuildingKind,cost=B[k].cost
        if(f.pending||building.has(i))tip(i,'已有建筑施工中')
        else if(buildingBlocker(w,faction,k))tip(i,'请先建造工厂、机场或兵营')
        else if(funds[i]<cost)tip(i,'矿石不足')
        else{
          const planned=Number.isFinite(x)&&Number.isFinite(y)?site(i,k,[x,y]):null
          if(Number.isFinite(x)&&!planned){tip(i,'请在己方建筑附近选择空地');continue}
          plan[i]=planned
          out.push({type:'startBuilding',building:k,faction})
          building.add(i);funds[i]-=cost
        }
      }
    }
    return out
  }


  function finish(seat:number,why:string){
    // A garrison can repel a raid without a single order. Preserve the actual
    // battle statistics but never turn an idle HQ into a winning commander.
    const idle=seat<0?!entered.some(Boolean):!entered[seat]
    winner=idle?-1:seat
    reason=idle?'idle':why
  }

  // Resolve flags before production on the next tick. A newly placed factory
  // inherits the flag without needing a second interaction from its owner.
  function simulate(input:Order[]=[]){
    if(winner!==null)return
    tips.fill('')
    const commands=humanCommands(input)
    // Count accepted orders before adding AI commands or automatic placement.
    // Camera movement, empty selections, stale orders and flags don't count.
    for(const c of commands){
      if(['attack','attackMove','produce','startBuilding','calldown'].includes(c.type))
        entered[teams.indexOf(c.faction)]=true
    }
    for(let i=0;i<teams.length;i++){
      const s=teams[i],pending=w.factions[s].pending
      if(ai[i]){
        commands.push(...tickAi(w,s,ai[i]))
        continue
      }
      if(rally[i])for(const b of buildings(w,s))if(!b.rally&&['fab-plant','airpad','assembly-bay'].includes(b.kind))
        b.rally={x:rally[i][0],y:rally[i][1]}
      if(!pending?.ready||commands.some(c=>c.faction===s&&c.type==='cancelBuilding'))continue
      let pos=plan[i]
      if(!pos||!canPlaceBuilding(w,s,pending.kind,pos[0],pos[1])){
        if(pos)tip(i,'原定位置被占，已重新选址')
        pos=site(i,pending.kind,null)
      }
      if(pos)commands.push({type:'placeBuilding',faction:s,tx:pos[0],ty:pos[1]})
      else{
        tip(i,'基地周围没有空地，已退还矿石')
        commands.push({type:'cancelBuilding',faction:s})
      }
      plan[i]=null
    }
    step(w,commands)
    fx=w.fx.filter(e=>['shot','heal','explosion','calldownImpact'].includes(e.type))
    for(const s of teams)w.powers.meter[s]=Math.min(100,Math.round((w.powers.meter[s]+.05)*1000)/1000)
    if(relay&&w.tick%TICK_RATE===0){
      for(const l of w.objectives.uplinks)if(l.owner&&!l.contested)points[teams.indexOf(l.owner)]++
    }
    if(w.winner){
      finish(w.winner==='draw'?-1:teams.indexOf(w.winner),
        w.fx.some(e=>e.type==='resign')?'resign':'hq')
      return
    }
    const seq=ranking()
    if(seq[0].points>=goal||w.tick>=limit){
      finish(compare(seq[0],seq[1])===0?-1:seq[0].i,seq[0].points>=goal?'relay':'time')
    }
  }
  // An eliminated commander cannot win on points. Ties are resolved by
  // remaining HQ health, then enemy units and structures destroyed.
  const compare=(a,b)=>b.alive-a.alive||b.points-a.points||b.health-a.health||b.frags-a.frags
  function ranking(){
    return teams.map((s,i)=>{
      const h=buildings(w,s).find(b=>b.kind==='hq')
      const f=w.factions[s].stats
      return {i,alive:h?1:0,health:h?.hp||0,points:points[i],frags:f.unitsKilled+f.buildingsKilled}
    }).sort(compare)
  }

  function visibility(s:Faction){
    const v=w.fog[s].vis,b=Buffer.alloc((v.length+3)>>2)
    for(let j=0;j<v.length;j++)b[j>>2]|=v[j]<<((j&3)*2)
    return b.toString('base64')
  }
  function snapshot(first=false){
    const percent=(hp,total)=>Math.max(1,Math.min(100,Math.round(100*hp/total)))
    const ents=[],queues=teams.map(()=>[])
    const side=teams.map((s,i)=>{
      const f=w.factions[s],a=f.stats,m=w.objectives.stats[s]
      const h=buildings(w,s).find(b=>b.kind==='hq')
      return [h?percent(h.hp,B.hq.hp):0,points[i],a.unitsKilled+a.buildingsKilled,Math.floor(f.scrap),m.captures,m.crates,
        a.unitsBuilt,a.unitsLost,Math.round(a.scrapHarvested),h?Math.ceil(h.hp):0]
    })
    for(const b of w.buildings.values()){
      const j=teams.indexOf(b.faction),size=B[b.kind].size
      ents.push([b.id,j,b.kind,b.tx+size/2,b.ty+size/2,percent(b.hp,B[b.kind].hp),size,q(b.facing),0,isStunned(w,b.id)?1:0])
      for(const a of b.queue)queues[j].push([a.kind,Math.ceil(a.remaining/rate),b.id])
    }
    for(const u of w.units.values()){
      const z=U[u.kind]
      ents.push([u.id,teams.indexOf(u.faction),u.kind,q(u.x),q(u.y),percent(u.hp,z.hp),0,q(z.turret?u.aim:u.facing),
        z.domain==='air'?1:0,isStunned(w,u.id)?1:0,u.rank])
    }
    const common={tick:w.tick,winner,reason,
      goals:w.objectives.uplinks.map(l=>{
        const b=uplinkBar(l)
        return [l.x,l.y,teams.indexOf(l.owner),Math.round(b.fill),teams.indexOf(b.side),l.contested?1:0]
      }),
      crates:w.objectives.crates.map(c=>[c.x,c.y,c.landTick,c.expireTick]),
      zones:w.powers.active.map(c=>[teams.indexOf(c.faction),c.power,q(c.x),q(c.y),c.radius,c.startTick,c.landTick])}
    const sparks=fx.map(e=>[e.type,q(e.x),q(e.y),q(e.tx||0),q(e.ty||0),e.fx||e.power||'',e.size||0])
    const views=teams.map((s,i)=>{
      if(ai[i])return null
      const p=w.factions[s].pending
      const sees=(x,y)=>!fog||visible(w,s,x,y)
      const visibleFx=e=>sees(e[1],e[2])&&(!['shot','heal'].includes(e[0])||sees(e[3],e[4]))
      const ended=winner!==null
      return {...common,side:side.map((a,j)=>!fog||i===j||ended?a:[a[0],a[1],null,null,null,null,null,null,null,a[9]]),
        ents:ents.filter(a=>a[1]===i||a[2]==='hq'||(sees(a[3],a[4])&&(a[6]||unitSeenBy(w,s,w.units.get(a[0]))))),
        fx:sparks.filter(visibleFx).slice(-60),
        empty:resource.filter(j=>!w.scrap[j]&&sees(j%w.width,Math.floor(j/w.width))),
        vis:fog?visibility(s):undefined,tip:tips[i]||undefined,
        meter:Math.floor(w.powers.meter[s]),
        cds:POWER_KINDS.map(k=>{const v=powerStatus(w,s,k);return [v.cooldown||v.locked,v.ready?1:0]}),
        rally:rally[i],plan:plan[i],queue:queues[i],pending:p?[p.kind,Math.max(0,Math.ceil(p.remaining/rate))]:null}
    })
    return {tick:w.tick,winner,reason,views,side,init:first?header:undefined}
  }
  return {world:w,teams,header,snapshot,simulate,points,ranking,advance(input=[]){simulate(input);return snapshot()}}
}
if(require.main===module){
  let game=null
  const rl=createInterface({input:process.stdin})
  rl.on('line',line=>{
    try {
      const a=JSON.parse(line)
      if(a.mapId)game=create(a)
      const b=a.mapId?game.snapshot(true):game.advance(a)
      process.stdout.write(JSON.stringify(b)+'\n')
    }catch(e){console.error(e);process.exit(1)}
  })
}
