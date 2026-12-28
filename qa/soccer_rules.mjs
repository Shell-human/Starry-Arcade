/** Focused frame-by-frame referee checks, including both goals and both controls. */
import {strict as assert} from 'node:assert';
import {createMatch,setupKickoff} from '../static/packs/sports/websoccer/src/game/state.js';
import {step,clearProtection} from '../static/packs/sports/websoccer/src/game/sim.js';
import {PRESETS} from '../static/packs/sports/websoccer/src/game/formations.js';
import {kickBall} from '../static/packs/sports/websoccer/src/game/kick.js';
import {plan} from '../static/packs/sports/websoccer/src/game/plan.js';
import {FIELD as F,BTN,KEEPER_HOLD_MAX,BALL_R,CROSSBAR_H,GOAL_W} from '../static/packs/sports/websoccer/src/constants.js';
const noop=[0,0];
const input=(seat,value)=>seat?[0,value]:[value,0];
const has=(s,type)=>s.events.find(e=>e.type===type);
const game=opts=>createMatch({...opts,humans:[true,true]});
const toLive=s=>{
  const t=s.halfTick;
  for(let i=0;i<300&&s.phase!=='play';i++)step(s,noop);
  assert.equal(s.phase,'play');assert.equal(s.halfTick,t+1);
};
function space(opts){
  const s=game(opts);toLive(s);clearProtection(s);
  for(const team of s.teams)for(const p of team.players){
    Object.assign(p,{x:100+p.idx*45,y:F.cy+(team.index?31:-31),vx:0,vy:0,dirX:0,dirY:team.attackDir});
  }
  Object.assign(s.ball,{owner:null,vx:0,vy:0,vz:0});
  return s;
}
let checks=0;
for(const seat of [0,1]){
  const dir=seat?1:-1,other=1-seat,top=dir===-1,Y=top?F.top:F.bottom;
  for(const {key} of PRESETS)for(const button of [BTN.FIRE,BTN.SWITCH]){
    const s=game({blue:key,red:key});setupKickoff(s,seat);
    const start=structuredClone([s.ball,s.teams]);step(s,noop);
    assert.deepEqual([s.ball,s.teams],start);
    toLive(s);assert.equal(s.ball.owner.team,seat);
    const p=s.teams[seat].controlled;
    assert.equal(p,s.ball.owner.idx);
    const preview=plan(s,seat,p,{x:0,y:0},button===BTN.FIRE?2:18,button===BTN.SWITCH);
    step(s,input(seat,button));
    if(button===BTN.FIRE){assert(s.teams[seat].players[p].charging);step(s,noop)}
    assert(has(s,'kick'));assert(!has(s,'slide'));
    assert.equal(s.lastKick.receiver,preview.receiver??null);
    assert.equal(s.ball.protectedFor,null);
    checks++;
  }

  // A save takes priority over a simultaneous slide. Possession is
  // temporary and the keeper must release even after losing focus.
  {
    const s=space(),keeper=s.teams[other].players[0],rival=s.teams[seat].players[6];
    Object.assign(keeper,{x:F.cx,y:Y-dir*35});
    Object.assign(rival,{x:keeper.x+18,y:keeper.y,slide:20,vx:-195});
    Object.assign(s.ball,{x:F.cx,y:keeper.y,lastTouch:{team:seat,idx:8},vy:dir*633});
    step(s,noop);assert(has(s,'save'));assert(!has(s,'tackle'));assert.equal(keeper.down,0);
    assert.equal(s.ball.owner.team,other);assert.equal(s.ball.protectedFor,other);
    let released=false;
    for(let i=0;i<KEEPER_HOLD_MAX;i++){
      step(s,noop);
      if(has(s,'kick')){assert.equal(i,KEEPER_HOLD_MAX-1);released=true;break}
    }
    assert(released);assert.equal(s.ball.protectedFor,null);
    checks++;
  }
  {
    const s=space(),runner=s.teams[seat].players[5],slider=s.teams[other].players[7];
    Object.assign(runner,{x:F.cx,y:F.cy-200,charging:true,charge:14});
    Object.assign(slider,{x:F.cx+24,y:runner.y,slide:24,vx:-180});
    Object.assign(s.ball,{x:runner.x+10,y:runner.y,owner:{team:seat,idx:runner.idx}});
    step(s,input(seat,BTN.FIRE));assert(has(s,'tackle'));assert(slider.poked);assert(!runner.charging);
    for(let i=0;i<5;i++){
      Object.assign(s.ball,{x:slider.x,y:slider.y,owner:{team:seat,idx:runner.idx}});
      step(s,noop);assert(!has(s,'tackle'));
    }
    checks++;
  }

  for(const value of [true,false])for(const way of ['catch','slide','corner']){
    const s=space({offside:value}),players=s.teams[seat].players;
    const pass=players[7],rush=players[9];
    Object.assign(pass,{x:353,y:Y-dir*285});Object.assign(rush,{x:353,y:Y-dir*65});
    const men=s.teams[other].players;men[0].y=Y-dir*28;men[3].y=Y-dir*155;
    s.restartExempt=way==='corner';
    kickBall(s,seat,pass.idx,0,dir,422,0);
    const penalize=value&&way!=='corner';
    assert.equal(rush.offside,penalize);assert(!s.restartExempt);
    if(way==='slide')rush.slide=14;
    Object.assign(s.ball,{x:rush.x,y:rush.y,vy:0});step(s,noop);
    assert.equal(s.phase,penalize?'restart':'play');
    if(penalize){
      assert.equal(s.message,'越位');assert.equal(s.ball.owner.team,other);
      assert.equal(s.restartExempt,false);assert(!rush.offside);
    }
    checks++;
  }
  for(const [type,last] of [['界外球',seat],['角球',other],['球门球',seat]]){
    const s=space(),b=s.ball;
    Object.assign(b,{x:type==='界外球'?F.right+BALL_R+1:535,y:Y-dir*220,lastTouch:{team:last,idx:6}});
    if(type!=='界外球')Object.assign(b,{y:Y-dir*2,vy:dir*789});
    s.teams[seat].players[1].slide=15;step(s,noop);
    assert.equal(s.message,type);assert.equal(s.phase,'restart');assert.equal(b.owner.team,1-last);
    assert(!s.teams[seat].players[1].slide);assert(s.restartExempt);
    toLive(s);
    if(type==='球门球')assert.equal(b.owner.idx,0);
    step(s,input(1-last,BTN.SWITCH));
    assert(has(s,'kick'));assert(!s.restartExempt);
    checks++;
  }
  for(const [x,z,kind] of [[0,0,'goal'],[30,CROSSBAR_H-6,'goal'],[GOAL_W/2,0,'post'],
                            [-GOAL_W/2,11,'post'],[0,CROSSBAR_H,'post'],[0,CROSSBAR_H+12,'restart']]){
    const s=space({mode:'golden'});
    Object.assign(s.ball,{x:F.cx+x,y:Y-dir*2,z,vy:dir*700,lastTouch:{team:other,idx:1}});
    step(s,noop);assert(has(s,kind),kind+' at '+x+','+z);
    if(kind==='goal'){
      assert.equal(s.score[seat],1);assert(has(s,'goal').own);
      for(let i=0;i<175;i++)step(s,noop);
      assert.equal(s.phase,'fulltime');assert(!s.events.length);
    }else if(kind==='post'){
      assert.equal(s.phase,'play');assert(s.ball.vy*dir<0);
      assert.equal(has(s,'post').bar,z===CROSSBAR_H);
    }
    checks++;
  }
  const near=space();
  Object.assign(near.ball,{x:F.cx,y:Y-dir*1,z:0,vy:dir*200});
  step(near,noop);assert(!has(near,'goal'));
  assert((near.ball.y-Y)*dir>0);
  step(near,noop);assert(has(near,'goal'));checks++;
}
for(const tie of ['draw','shoot']){
  const s=game({halfSeconds:2,tie});toLive(s);
  const aim=s.teams.map(t=>t.attackDir);
  while(s.phase==='play')step(s,noop);
  assert.equal(s.phase,'halftime');assert.equal(s.halfTick,120);
  while(s.phase==='halftime')step(s,noop);
  assert.equal(s.half,2);assert.equal(s.halfTick,0);
  assert.deepEqual(s.teams.map(t=>t.attackDir),aim.map(x=>-x));
  assert.equal(s.ball.owner.team,1);
  toLive(s);while(s.phase==='play')step(s,noop);
  assert.equal(s.phase,tie==='shoot'?'pk_ready':'fulltime');
  checks++;
}
console.log('PASS soccer rules',checks,'fixtures (both directions)');
