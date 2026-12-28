import {engine, snapshot} from '../static/packs/sports/sim.js';
import {TRACK_KEYS} from '../static/packs/sports/webracing/src/game/tracks.js';
import assert from 'node:assert/strict';
import {buttons, pack} from './racing_driver.mjs';
const r=await engine('webracing');
const stats={},distances={};
let games=0,n=0,maxBytes=0;
const reps=Number(process.argv[2]||4);
for(const track of TRACK_KEYS)for(const direction of ['forward','reverse'])
for(const mode of ['classic','survival','collect'])for(const difficulty of ['easy','normal','hard']){
  const label=mode+'-'+difficulty;
  const a=stats[label]||={n:0,wins:0,places:0,drops:0,cpuDrops:0,stars:0,cpuStars:0,times:0,timeout:0,crosses:0};
  for(let j=0;j<reps;j++){
    const seed=(14901+j*593+games*137)%300000000;
    const seat=j%4;
    const laps=mode==='classic'?[1,1,3,5][j%4]:1;
    const humans=Array.from({length:4},(_,i)=>i===seat&&j%6!==5);
    const config={track,direction,mode,difficulty,seed,laps,manual:2,humans};
    const s=r.create(config),counted={token:0,eliminate:0};
    let f=0;
    while(s.tick<6*60*60&&s.phase!=='over'){
      const mask=humans[seat]?pack(seat,buttons(s,seat,!!(j%2))):0;
      const test=f%607===0?{...JSON.parse(JSON.stringify(snapshot(s))),track:s.track}:null;
      r.advance(s,mask,2,e=>{
        if(e.type in counted)counted[e.type]++;
        assert.notEqual(e.type,'drop');
        if(e.type==='fall'){
          if(e.seat===seat)a.drops++;
          else a.cpuDrops++;
        }
      });
      if(test){
        r.advance(test,mask);assert.equal(r.hash(s),r.hash(test));
      }
      f++;n++;
    }
    for(const c of s.cars)assert([c.x,c.y,c.lap,c.place,c.progress,c.along,c.vx,c.vy].every(Number.isFinite));
    const p=s.cars[seat];
    if(s.phase!=='over'){a.timeout++;console.error('timeout',track,mode,direction,seed)}
    assert.deepEqual(s.cars.map(c=>c.place).sort(),[1,2,3,4]);
    if(mode==='survival'){
      assert.equal(s.tick,60*61);assert.equal(counted.eliminate,3);
      assert.equal(s.cars.filter(c=>c.mode==='out').length,3);
    }else if(mode==='collect'){
      assert.equal(s.tick,60*63);
      assert.equal(s.cars[s.order[0]].stars,Math.max(...s.cars.map(c=>c.stars)));
      assert.equal(s.cars.reduce((sum,c)=>sum+c.stars,0),counted.token);
    }else{
      const distance=distances[laps]||={races:0,finishes:0};
      distance.races++;
      if(p.crossing){
        a.crosses++;distance.finishes++;
        assert.equal(p.laps.length,laps);
      }
      if(s.phase==='over'){
        const winner=s.cars[s.order[0]];
        assert(winner.entered&&winner.crossing);
        assert(s.tick-winner.crossing<=(2+2*laps)*60);
      }
    }
    if(s.phase==='over'){
      assert.deepEqual(s.order.slice().sort(),[0,1,2,3]);
      for(let k=0;k<4;k++)assert.equal(s.cars[s.order[k]].place,k+1);
    }
    maxBytes=Math.max(maxBytes,JSON.stringify(snapshot(s)).length);
    a.times+=s.tick/60/laps;
    a.stars+=p.stars;a.cpuStars+=s.cars.reduce((v,c)=>v+c.stars,0)-p.stars;
    a.n++;a.wins+=+(p.place===1);a.places+=p.place;games++;
  }
}
for(const [key,a] of Object.entries(stats)){
  const fmt=v=>(v/a.n).toFixed(2);
  console.log(key,a.n,a.wins,'mean place',fmt(a.places),'drops',fmt(a.drops),fmt(a.cpuDrops/3),'stars',fmt(a.stars),fmt(a.cpuStars/3),'time',fmt(a.times),'timeouts',a.timeout,'finished',a.crosses);
}
console.log('distances',distances);
console.log({games,n,maxBytes});
assert(!Object.values(stats).some(a=>a.timeout));
