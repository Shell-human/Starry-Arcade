/**
 * Deterministic manual-control checks. No server or third-party test library
 * needed. Run from the repository root with node qa/racing_invariants.mjs.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { engine, snapshot } from '../static/packs/sports/sim.js';
import { TRACK_KEYS } from '../static/packs/sports/webracing/src/game/tracks.js';
import { pointAt } from '../static/packs/sports/webracing/src/game/path.js';
import { roadDemand } from '../static/packs/sports/webracing/src/assist.js';
import { buttons, pack } from './racing_driver.mjs';

const rules = await engine('webracing');
const tests = { gas: 0, idle: 0, wheel: 0, reset: 0, cpu: 0 };
const speed = car => Math.hypot(car.vx, car.vy);
const near = (a,b) => assert(Math.abs(a-b) < 1e-6, 'expected '+a+' near '+b);

function grid(track, direction, humans, seed=53009) {
  return rules.create({ track, direction, humans, seed, laps: 1, difficulty:'easy', manual:2 });
}
function tick(s, seat, key, n=1) {
  for(let i=0;i<n;i++) rules.advance(s, pack(seat,key));
}

for (const track of TRACK_KEYS) for (const direction of ['forward','reverse']) {
  for (let seat=0;seat<4;seat++) {
    const humans=Array.from({length:4},(_,i)=>i===seat);
    for (const key of [0,16,17,18]) {
      const s=grid(track,direction,humans),car=s.cars[seat];
      const tag=[track,direction,seat,key].join(' ');
      let falls=0,reset=0;
      let last=0;
      // The high seat flags may be lost or stale. The scene's human
      // assignment is still authoritative on both server and replay.
      for(let frame=0;frame<2100&&s.phase!=='over';frame++){
        const cmd=key===0 ? 0 : pack(seat,key);
        rules.advance(s,cmd,2,e=>{
          if(e.seat===seat&&e.type==='fall')falls++;
          if(e.seat===seat&&e.type==='reset')reset++;
        });
        assert.equal(car.human,true,tag);
        assert.equal(car.steer,0,tag);
        assert.equal(car.prevMask&12,0,tag);
        if(key===0)assert.equal(speed(car),0,tag);
        if(frame%151===0){
          const copy=Object.assign(grid(track,direction,humans),JSON.parse(JSON.stringify(snapshot(s))));
          assert.equal(rules.hash(copy),rules.hash(s));
          last=rules.hash(s);
          roadDemand(s,seat);
          assert.equal(rules.hash(s),last,'a HUD hint changed the engine');
        }
      }
      assert.equal(car.crossing,0,tag);
      assert.equal(car.laps.length,0,tag);
      assert.equal(reset,0,tag);
      assert(falls<=1,'a held pedal chained recoveries: '+tag);
      assert.equal(s.phase,'over','CPU drivers stalled: '+tag);
      assert(s.cars.some(c=>!c.human&&c.crossing),tag);
      tests.cpu++;
      if(key===0)tests.idle++;else tests.gas++;
    }

    // Place this driver on a free section. All other human seats stay put.
    const initial=grid(track,direction,[true,true,true,true]);
    initial.phase='race';initial.tick=200;
    const at=pointAt(initial.track.path,initial.track.path.total*.15);
    Object.assign(initial.cars[seat],{x:at.x,y:at.y,angle:Math.atan2(at.ty,at.tx),
      along:at.along,node:at.node,lap:1,progress:initial.track.path.total+at.along,
      vx:at.tx*120,vy:at.ty*120,parked:false});
    const clone=()=>Object.assign(grid(track,direction,[true,true,true,true]),structuredClone(snapshot(initial)));
    const base=initial.cars[seat].angle;
    for(const [button,sign] of [[4,-1],[8,1]]){
      const full=clone(),half=clone();
      tick(full,seat,button|16,4);tick(half,seat,button|16|64,4);
      const c=full.cars[seat],light=half.cars[seat];
      const hardDelta=(c.angle-base)*sign,softDelta=(light.angle-base)*sign;
      assert(softDelta>0 && softDelta<hardDelta && hardDelta>0.10,'wrong steering direction');
      tick(full,seat,16,3);
      assert.equal(c.steer,0);
      const released=c.angle;
      tick(full,seat,16,3);
      near(released,c.angle);
      tests.wheel++;
    }
    const stopped=clone(),c=stopped.cars[seat];
    tick(stopped,seat,0);
    const distance=c.progress;
    tick(stopped,seat,3);tick(stopped,seat,16,38);
    assert.equal(c.progress,distance,'reset gave away progress');
    assert.equal(c.awaitRelease,true);assert.equal(speed(c),0);
    assert.equal(c.clean,false);assert.equal(c.laps.length,0);
    tick(stopped,seat,0);tick(stopped,seat,32,10);
    assert(c.vx*Math.cos(c.angle)+c.vy*Math.sin(c.angle)<-30);
    tick(stopped,seat,48,20);
    assert.equal(speed(c),0,'brake and gas together should hold the car still');
    tick(stopped,seat,16,14);assert(speed(c)>100);
    tick(stopped,seat,0,180);assert.equal(speed(c),0,'neutral car still moving');
    tests.reset++;
  }
}
console.log('manual controls, six tracks, both directions, four seats', tests);
for(const laps of [1,3,5]){
  const s=grid('neon','forward',[true,true,true,true]);
  s.phase='race';s.tick=200;s.config.laps=laps;
  const path=s.track.path;
  const at=pointAt(path,path.total-.25);
  const car=s.cars[0];
  Object.assign(car,{x:at.x,y:at.y,angle:Math.atan2(at.ty,at.tx),
    along:at.along,node:at.node,lap:laps,entered:true,turnTicks:6,progress:path.total*laps+at.along,
    vx:at.tx*120,vy:at.ty*120,parked:false});
  rules.advance(s,pack(0,16),1);
  const ticks=({1:4,3:8,5:12})[laps]*60;
  assert.equal(car.crossing,s.tick);
  assert.equal(s.phase,'finish');
  assert.equal(s.phaseTimer,ticks);
  rules.advance(s,0,ticks-1);
  assert.equal(s.phase,'finish');
  rules.advance(s,0,1);
  assert.equal(s.phase,'over');
  assert.equal(s.tick-car.crossing,ticks);
  assert(s.cars.slice(1).every(c=>!c.crossing));
}
console.log('grace periods after the winning tick: 4 / 8 / 12 s');
function fourSeats(mode,track='neon',direction='forward',cpu=false) {
  return {mode,track,direction,laps:1,difficulty:'easy',manual:2,seed:5234781,
    humans:cpu?[true,true,true]:[true,true,true,true]};
}
function packed(opts,key){
  return opts.humans.reduce((cmd,_,seat)=>cmd|pack(seat,key),0)>>>0;
}

// Entering a race takes a real moving turn, not steering on the grid.
// An abandoned car stops blocking the pack after two seconds.
{
  const s=rules.create(fourSeats('survival')),car=s.cars[0];
  rules.advance(s,pack(0,4),180+119);
  assert(!car.entered&&!car.ghost);
  rules.advance(s,pack(0,4),1);
  assert(!car.entered&&car.ghost);
  rules.advance(s,pack(0,16),10);
  assert(!car.entered&&!car.ghost);
  rules.advance(s,pack(0,24),5);
  assert(!car.entered);
  rules.advance(s,pack(0,24),1);
  assert(car.entered);
}

// One lapped line counts only once, including a fall just beyond it.
{
  const s=rules.create(fourSeats('classic')),car=s.cars[0],path=s.track.path;
  s.config.laps=5;s.phase='race';s.tick=400;
  Object.assign(car,{lap:2,highLap:2,lapStart:300,laps:[{ticks:99,clean:true}],
    turnTicks:6,entered:true});
  function setPosition(along,velocity){
    const at=pointAt(path,along);
    Object.assign(car,{mode:'run',x:at.x,y:at.y,vx:velocity*at.tx,vy:velocity*at.ty,
      node:at.node,along:at.along,progress:car.lap*path.total+at.along,
      angle:Math.atan2(at.ty,at.tx),parked:false});
  }
  setPosition(.25,-118);rules.advance(s,0,1);
  assert.equal(car.lap,1);
  setPosition(path.total-.25,118);rules.advance(s,0,1);
  assert.equal(car.lap,2);assert.equal(car.laps.length,1);assert.equal(car.lapStart,300);
  Object.assign(car,{mode:'falling',timer:1});
  rules.advance(s,0,1);
  assert.equal(car.mode,'waiting');assert.equal(car.lapStart,300);
  assert.equal(car.lap,1);
  setPosition(path.total-.25,118);rules.advance(s,0,1);
  assert.equal(car.laps.length,1);assert.equal(car.lapStart,300);
  setPosition(path.total-.25,118);rules.advance(s,0,1);
  assert.equal(car.lap,3);assert.equal(car.laps.length,2);
  assert.deepEqual(car.laps.at(-1),{ticks:s.tick-300,clean:false});
}

const durations={classic:10800,survival:1830,collect:1890};
let inactive=0,mixed=0;
for(const track of TRACK_KEYS)for(const direction of ['forward','reverse']){
  for(const [mode,frames] of Object.entries(durations))for(const key of [0,16]){
    for(const cpu of [false,true]){
      const opts=fourSeats(mode,track,direction,cpu),s=rules.create(opts);
      const cmd=packed(opts,key);
      rules.advance(s,cmd,2*frames);
      const tag=[track,direction,mode,key,cpu].join(' ');
      assert(s.cars.every(c=>!c.human||(!c.entered&&!c.crossing&&!c.laps.length)),tag);
      if(cpu){
        assert.equal(s.phase,'over',tag);
        assert.equal(s.cars[3].place,1,tag);
        mixed++;
      }else{
        assert.equal(s.tick,2*frames,tag);
        assert.equal(s.phase,mode==='classic'?'race':'over',tag);
        inactive++;
      }
    }
  }
}
console.log('six tracks both directions, three modes, no pedal or only gas', {inactive,mixed});

// Cross-check the real referee, including six minutes without a finish.
// The first three grid slots never used the wheel. Only the last seat in
// "active" actually steers, using normal pedal and wheel masks.
const referee=fileURLToPath(new URL('../vendors/sports/referee.mjs',import.meta.url));
function refereeTrial(mode,key,active=false){
  const opts=fourSeats(mode);
  const frames=durations[mode];
  const sequence=[];
  const s=rules.create(opts);
  for(let i=0;i<frames&&s.phase!=='over';i++){
    const cmd=active ? (packed({...opts,humans:[true,true,true]},key)|
      pack(3,buttons(s,3,true)))>>>0 : packed(opts,key);
    sequence.push(['race',cmd]);
    rules.advance(s,cmd);
  }
  sequence[0].push('webracing',opts);
  const run=spawnSync(process.execPath,[referee],{
    input:JSON.stringify(sequence)+'\n',encoding:'utf8',maxBuffer:10*1024*1024,
  });
  assert.equal(run.status,0,run.stderr||run.error?.message);
  const replies=JSON.parse(run.stdout);
  assert.equal(replies.length,sequence.length);
  assert(replies.slice(0,-1).every(row=>row[4]===null));
  const result=replies.at(-1)[4];
  assert.equal(result.timeout,!active&&mode==='classic');
  assert.equal(result.noContest,!active);
  assert.equal(result.winner,active?3:-1);
  assert(result.last.cars.slice(0,active?3:4).every(c=>!c.crossing&&!c.entered&&!c.laps.length));
  if(!key&&!active)assert(result.stats.every(stats=>!stats.peak&&!stats.boosts));
}
for(const mode of Object.keys(durations)){
  refereeTrial(mode,0);
  refereeTrial(mode,16);
  refereeTrial(mode,16,true);
}
console.log('referee: no idle/gas-only winners, sole active fourth driver wins all three modes');
