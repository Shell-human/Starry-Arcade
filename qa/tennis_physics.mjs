import assert from 'node:assert/strict';
import {engine} from '../static/packs/sports/sim.js';
import {COURT as q,NET_H,SURFACES} from '../static/packs/sports/webtennis/src/constants.js';
import {advanceBall,aimPoint,contact,launch,legal,trajectory} from '../static/packs/sports/webtennis/src/game/flight.js';
import {awardPoint,serviceBox,setupServe} from '../static/packs/sports/webtennis/src/game/state.js';
import {Renderer} from '../static/packs/sports/webtennis/src/render/renderer.js';

const r=await engine('webtennis');
const both=3<<24;
for(const seat of [0,1])for(const wide of [false,true]){
  const view=new Renderer({width:wide?800:450,height:wide?450:800,clientWidth:418,getContext(){}});
  view.seat=seat;view.fit();
  const home=view.toScreen(q.cx,seat?q.top:q.bottom),away=view.toScreen(q.cx,q.cy);
  assert(wide?home.x<away.x:home.y>away.y);
  for(const mask of [1,2,4,8,5,6,9,10]){
    const world=view.controls(mask|48);
    assert.equal(world&48,48);
    const step=view.toScreen(q.cx+(world&8?1:world&4?-1:0),q.cy+(world&2?1:world&1?-1:0));
    const next=(step.x>away.x?8:step.x<away.x?4:0)|(step.y>away.y?2:step.y<away.y?1:0);
    assert.equal(next,mask);
  }
}
{
  const s=r.create({gamesToWin:2});
  for(let j=0;j<6;j++)awardPoint(s,j%2);
  assert.deepEqual(s.points,[3,3]);
  for(let j=0;j<12;j++)awardPoint(s,j%2);
  assert.deepEqual(s.points,[3,3]);awardPoint(s,1);assert.deepEqual(s.points,[3,4]);
  assert.equal(awardPoint(s,1),'game');assert.deepEqual(s.games,[0,1]);
  assert.equal(s.server,1);
  for(let i=0;i<4;i++)awardPoint(s,1);
  assert.equal(s.phase,'over');
}
{
  const s=r.create({});
  const y=s.players[0].y;let faults=0;
  // Every serve must stay behind the baseline up to actual contact.
  while(!s.points[1]){
    r.advance(s,both|1,2,e=>{if(e.type==='fault')faults++});
    assert.equal(s.players[0].y,y);
    assert(s.tick<1600);
  }
  assert.equal(faults,2);
}
for(const server of [0,1])for(const side of [0,1]){
  const s=r.create({humans:[true,true]});s.points[0]=side;s.server=server;setupServe(s);
  const b=s.ball,p=s.players[1-server],box=serviceBox(s);
  s.lastHitter=server;s.wasServe=true;s.phase='rally';
  Object.assign(b,{x:box.x0-2,y:(box.y0+box.y1)*.5,z:31,vx:0,vy:0,vz:1,live:true});
  p.x=b.x;p.y=b.y;
  assert(legal(s));
  assert(!contact(s,p));
  r.advance(s,both|(16<<((1-server)*6)));
  assert.equal(s.lastHitter,server);
  s.bounces=1;assert(contact(s,p));
  r.advance(s,both|(16<<((1-server)*6)));
  assert.equal(s.lastHitter,1-server);
}
const netBall={x:q.cx,y:q.cy-4,z:NET_H-8,vx:0,vy:246,vz:0,spin:0};
assert.equal(advanceBall(netBall,SURFACES.hard),'net');
const speeds={},jumps={};let first=0,second=0,down=0;
for(const [key,surface] of Object.entries(SURFACES)){
  const initial={x:q.cx,y:q.top,z:1,vx:0,vy:213,vz:-205,spin:.12};
  assert.equal(advanceBall(initial,surface),'bounce');
  speeds[key]=initial.vy;jumps[key]=initial.vz;
  for(let j=0;j<1400;j++){
    const s=r.create({court:key}),b=s.ball,i=j%2,receiver=s.players[1-i],server=s.players[i];
    s.phase='rally';s.lastHitter=i;
    b.y=server.dir*((j%270)+42)+q.cy;b.x=q.cx+(j%243)-121;
    b.z=27+j%82;
    const aim={x:(j%57-28)/28,y:((j*7)%43-21)/21},power=(j%17)/16,lob=j%7===2;
    const goal=aimPoint(s,i,aim,power,false,lob);
    launch(b,goal,power,false,lob,aim.x);
    const a=trajectory(s,receiver).landing;
    let hit='';
    while(!hit)hit=advanceBall(b,surface);
    if(hit!=='bounce'){down++;continue}
    assert(a);
    assert.equal(b.x,a.x);assert.equal(b.y,a.y);
    assert(Math.hypot(b.x-goal.x,b.y-goal.y)<.0001,'arrival');
    first++;
    if(!legal(s))continue;
    s.bounces=1;
    const next=trajectory(s,receiver).landing;hit='';
    while(!hit)hit=advanceBall(b,surface);
    if(hit!=='bounce')continue;
    assert.equal(next.x,b.x);assert.equal(next.y,b.y);second++;
  }
}
assert(speeds.grass>speeds.hard&&speeds.hard>speeds.clay);
assert(jumps.grass<jumps.hard&&jumps.hard<jumps.clay);
console.log('4 orientations, deuce, service clock, first-bounce eligibility and lines verified');
console.log({first,second,down,speeds,jumps});
