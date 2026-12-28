// Verify both the live deterministic simulation and the authoritative result.
// No server, browser or player data required.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {engine} from '../static/packs/sports/sim.js';
import {buttons} from './tennis_driver.mjs';

const tennis=await engine('webtennis'),soccer=await engine('websoccer');
const live=1<<24,both=3<<24,guide=1<<28;
const referee=fileURLToPath(new URL('../vendors/sports/referee.mjs',import.meta.url));
let cases=0;
function check(id,opts,input){
  const r=id==='webtennis'?tennis:soccer;
  const s=r.create(opts),frames=[];
  while(s.phase!=='over'&&s.phase!=='fulltime'){
    assert(s.tick<60*360,'natural finish');
    const command=input(s);
    frames.push(frames.length?['match',command]:['match',command,id,opts]);
    r.advance(s,command);
    const sides=s.players||s.teams;
    assert.deepEqual(sides.map(p=>p.human),opts.humans,'fixed seat ownership');
  }
  const child=spawnSync(process.execPath,[referee],{
    input:JSON.stringify(frames)+'\n',maxBuffer:16*1024*1024,encoding:'utf8'
  });
  assert.equal(child.status,0,child.stderr);
  const result=JSON.parse(child.stdout).at(-1)[4];
  assert(result&&!result.timeout);
  assert.equal(r.hash(result.last),r.hash(s));
  cases++;
  return result;
}

const pair={seed:81,humans:[true,true]},solo={seed:81,humans:[true,false]};
for(const mode of ['match','rally']){
  const idle=check('webtennis',{...pair,mode},()=>both|guide);
  assert.equal(idle.winner,-1);
  assert(idle.noContest);
  assert.equal(idle.stats[0].hits+idle.stats[1].hits,0);
  const held=check('webtennis',{...solo,mode},()=>live|guide|16);
  assert(held.stats[0].hits<=1&&!held.cleared&&held.winner!==0);
  const silent=check('webtennis',{...solo,mode},s=>s.tick<46?live|guide|16:0);
  assert(!silent.entered[0]&&!silent.cleared&&silent.winner!==0);
  const repeat=check('webtennis',{...solo,mode},s=>live|guide|(s.tick%50<30?16:0));
  assert(!repeat.cleared&&repeat.winner!==0);
}
const coached=check('webtennis',{...solo,mode:'rally',goal:24},s=>live|guide|buttons(s,0));
assert(coached.cleared&&!coached.noContest&&coached.bestRun>=24);

// The projected intercept can be hidden without changing a single position.
const show=tennis.create({...solo,mode:'rally'}),hide=tennis.create({...solo,mode:'rally'});
for(let f=0;f<600;f++){
  const m=live|(f%26<15?16:0);
  tennis.advance(show,m|guide);
  tennis.advance(hide,m);
  const positions=s=>s.players.map(p=>[p.x,p.y,p.vx,p.vy]);
  assert.deepEqual(positions(show),positions(hide));
}
for(const mode of ['penalties','classic','golden']){
  const idle=check('websoccer',{...pair,mode,halfSeconds:30,limit:45},()=>both|16|(16<<6));
  assert(idle.noContest);
  assert.equal(idle.winner,-1);
  const missing=check('websoccer',{...solo,mode,halfSeconds:30,limit:45},s=>s.tick<90?live:0);
  assert(!missing.entered[0]&&missing.winner!==0);
}
const goal=check('websoccer',{...pair,mode:'penalties'},s=>{
  const p=s.shoot;
  return both|(s.phase==='pk_aim'&&p.team===0&&p.elapsed<24?16|8:0);
});
assert(goal.entered[0]&&!goal.entered[1]&&goal.winner===0&&!goal.noContest);

// Disconnect while aiming: clearing a stale command must not itself shoot.
const pk=soccer.create({...pair,mode:'penalties'});
while(pk.phase==='pk_ready')soccer.advance(pk,both);
const side=pk.shoot.team;
soccer.advance(pk,both|(16<<(side*6)),8);
assert(pk.shoot.charge>0);
soccer.advance(pk,both^(live<<side),4);
assert.equal(pk.shoot.charge,0);
assert.equal(pk.phase,'pk_aim');
assert(!pk.teams[side].entered);
soccer.advance(pk,both|(16<<(side*6)),18);
soccer.advance(pk,both);
assert(pk.teams[side].entered);
assert.equal(pk.phase,'pk_flight');
console.log('PASS manual sports', {cases,coach:coached.bestRun,penalties:goal.scores});
