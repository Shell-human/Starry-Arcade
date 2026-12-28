/* Deterministic isolated workers. Run with node qa/drone_trials.cjs. */
'use strict';
const {create}=require('../vendors/drones.cjs');
const assert=require('node:assert/strict');
const maps=['riverlands','dune-sea','ashlands','frostbite','proving-grounds','compass-rose','wild'];
// An undefended tie or a passive base surviving a resignation must not
// award the idle side. A real, valid order is enough to qualify.
for(const [orders,winner,reason] of [
  [[], -1,'idle'],
  [[[0,'rally',0,21,23],[0,'cmd',0,21,23,'pick',[999999]],[1,'giveup']],-1,'idle'],
  [[[0,'cmd',0,21,23,'all'],[1,'giveup']],0,'resign']
]){
  const g=create({mapId:'riverlands',opener:'blitz',sight:'open',level:'easy',mode:'classic',
    tempo:'rapid',limit:3,seed:811,bots:[false,false],goal:75});
  let frame=g.advance(orders);
  while(frame.winner===null)frame=g.advance([]);
  for(const f of [frame,...frame.views]){
    assert.equal(f.winner,winner);assert.equal(f.reason,reason);
  }
}
let games=0,count={},t=0,filtered=0,seen=0,largest=0,events=0,goals=0,crates=0,zones=0;
const timings={};
const biomes=new Set(),centerlines=new Set();
for(const mapId of maps)for(const opener of ['industry','airwing','blitz'])for(const sight of ['fog','open'])
for(const level of ['easy','normal','hard'])for(const mode of ['classic','relay'])for(const tempo of ['rapid','standard']){
  const limit=[1200,3000,6000][(games+Math.floor(games/4))%3];
  const info={mapId,opener,sight,level,mode,tempo,limit,seed:149015+games*53,bots:[true,true,true,true],goal:75};
  if(process.env.ONLY_WILD&&mapId!=='wild'){games++;continue}
  const profile=timings[mapId]||={ticks:0,total:0,max:0,over30:0,over100:0};
  const g=create(info);
  const {world:w,teams,header:h}=g;
  assert.equal(teams.length,mapId==='compass-rose'?4:2);
  assert.equal(w.objectives.uplinks.length>0,mode==='relay');
  assert.equal(h.map.length,h.w*h.h);
  if(mapId==='wild'){biomes.add(h.biome);centerlines.add(h.map.slice(h.map.length/2-200,h.map.length/2+200))}
  let a=g.snapshot(),last=0;
  while(a.winner===null&&a.tick<limit){
    for(let j=0;j<10;j++){
      const t=performance.now();g.simulate();const elapsed=performance.now()-t;
      profile.max=Math.max(profile.max,elapsed);profile.ticks++;profile.total+=elapsed;
      if(elapsed>30)profile.over30++;
      if(elapsed>100)profile.over100++;
    }
    a=g.snapshot();

    assert(a.tick>last);
    last=a.tick;
    for(const stats of a.side){
      assert(stats.every(Number.isFinite));
      assert(stats[3]>=0);
      if(mode==='classic')assert.equal(stats[1],0);
    }
    if(w.powers.active.length)zones++;
    if(w.objectives.crates.length)crates++;
  }
  assert(a.winner>=-1&&a.winner<teams.length&&a.winner!==null);
  if(a.reason==='time')assert.equal(a.tick,limit);
  if(a.reason==='relay'){assert.equal(mode,'relay');assert(Math.max(...g.points)>=75);goals++}
  const key=mode+'-'+(a.winner===-1?'tie':a.reason);
  count[key]=(count[key]||0)+1;
  t+=a.tick;
  games++;
  if(games%72===0)console.log({games,t,count});
}
console.log(timings);
assert.equal(centerlines.size,72);
assert.equal(biomes.size,5);
for(const mapId of maps)for(const opener of ['blitz','industry','airwing']){
  const g=create({mapId,opener,sight:'fog',level:'normal',mode:'relay',tempo:'rapid',limit:1200,
    seed:149015+games,bots:[false,false,false,false],goal:75});
  const {world:w,teams,header:h}=g;
  let a=g.snapshot(),n=0;
  assert.equal(a.views[0].ents.filter(e=>e[1]!==0&&e[2]!=='hq').length,0);
  while(a.winner===null&&n<1200){
    const orders=teams.flatMap((s,i)=>{
      const t=h.spawns[(i+1)%teams.length],near=h.spawns[i].map((v,k)=>v+(t[k]-v)*.35);
      const c=[];
      if(n%180===0)c.push([i,'order','airpad'],[i,'order','wasp']);
      if(n%120===0)c.push([i,'cmd',0,...(n<241?near:t),'all']);
      if(n%200===0)c.push([i,'support','emp',...near]);
      if(n%247===0)c.push([i,'order','stinger']);
      return c;
    });
    a=g.advance(orders);n++;events+=w.fx.length;
    assert.equal(n,a.tick);
    largest=Math.max(largest,JSON.stringify(a).length);
    a.views.forEach((v,i)=>{
      const fv=Buffer.from(v.vis,'base64');
      const viz=(x,y)=>{const k=(Math.floor(y)*w.width+Math.floor(x));return (fv[k>>2]>>((k&3)*2)&3)===2};
      for(const e of v.ents){
        if(e[1]!==i&&e[2]!=='hq')assert(viz(e[3],e[4]));
        if(e[1]===i&&e[2]!=='hq')seen++;
      }
      for(const fx of v.fx){
        assert(viz(fx[1],fx[2]));
        if(['shot','heal'].includes(fx[0]))assert(viz(fx[3],fx[4]));
      }
      filtered+=w.units.size+w.buildings.size-v.ents.length;
      v.side.forEach((s,j)=>{
        if(i!==j&&a.winner===null)assert.deepEqual(s.slice(2,9),Array(7).fill(null));
      });
      for(const [k,r,id] of v.queue){assert.equal(w.buildings.get(id)?.faction,teams[i]);assert(k in h.units&&r>=0)}
    });
  }
  assert(a.winner!==null);
  games++;
}
console.log({games,t,count,goals,crates,zones,biomes:[...biomes],events,filtered,seen,largest});
assert(seen&&events&&goals&&crates&&zones&&filtered&&largest<1048576);
