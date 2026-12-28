import {engine,snapshot} from '../static/packs/sports/sim.js';
import {decided,keeperPose,MAX_ROUNDS,penaltyStep,strikeWindow,MAX_CHARGE} from '../static/packs/sports/websoccer/src/game/penalty.js';
import assert from 'node:assert/strict';

const r=await engine('websoccer');
const reps=+process.argv[2]||120;
const skills=['easy','normal','hard'];
let total=0,stops=0,rounds=0,profiles=0;
for(const high of [false,true])for(let power=1;power<=MAX_CHARGE;power++)for(const edge of [-1,1]){
  const s=r.create({mode:'penalties',seed:194801});
  s.teams.forEach(t=>t.human=true);
  s.phase='pk_aim';s.phaseTimer=122;
  Object.assign(s.shoot,{high,aim:.44,charge:power,aimError:edge});
  penaltyStep(s,[0,0]);
  const {error,z,flight}=strikeWindow(power,high);
  const speed=Math.max(.14,Math.min(1,power/31));
  assert.deepEqual(s.shoot.shot,{x:.44+error*edge,z,flight,high,age:0});
  assert.equal(z,high?.54+.29*speed+Math.max(0,power-32)*.03:.13+.14*speed);
  assert.equal(flight,Math.round(43-18*speed));
  assert.equal(error,.018+Math.max(0,18-power)*.009+Math.max(0,power-32)*.027);
  assert.equal(error===.018,power>=18&&power<=32);
  profiles++;
}
console.log('Kicker previews at both error limits',profiles);
for(let t=0;t<=MAX_ROUNDS*2;t++){
  const a=Math.ceil(t/2),b=t-a;
  for(let x=0;x<=a;x++)for(let y=0;y<=b;y++){
    const p={made:[x,y],attempts:[a,b]};
    const expected=t>=6?(t%2===0&&x!==y)||t===MAX_ROUNDS*2:(x+(3-a)<y||y+(3-b)<x);
    assert.equal(decided(p),expected);
    stops++;
  }
}
function bot(s,i,mode){
  if(!mode)return 0;
  const pk=s.shoot;let m=0;
  if(mode==='timeout')return 1<<(24+i);
  if(pk.team===i&&s.phase==='pk_aim'){
    const spot=pk.turn%4<2?-.756:.756;
    const d=spot-pk.aim;
    if(Math.abs(d)>.018)m|=d<0?4:8;
    if(!pk.shot&&pk.elapsed>=36&&pk.charge<28)m|=pk.turn%6<2?32:16;
  }else if(pk.team!==i&&pk.shot){
    const age=pk.shot.age;
    if(age>=11){
      const d=pk.shot.x-pk.hand;
      if(Math.abs(d)>.23)m|=d<0?4:8;
      if(age>=15)m|=pk.shot.high?32:16;
    }
  }
  return (1<<(24+i))|(m<<(6*i));
}
for(const plan of ['timeout','cpu','trained']){
 for(const difficulty of skills){
  if(plan==='timeout'&&difficulty!=='easy')continue;
  const n=plan==='timeout'?1:reps;
  let saves=0,out=0,goals=0,early=0,tie=0,extra=0,wins=0,off=0,turns=0,ticks=0;
  for(let j=0;j<n;j++){
    const seed=j*37071+12983,opts={mode:'penalties',difficulty,seed};
    const k=j%2;
    const s=r.create({...opts,humans:[0,1].map(i=>plan==='timeout'||(plan!=='cpu'&&i===k))});
    let previous=0,finishes=0;
    while(s.phase!=='fulltime'&&s.tick<60*180){
      const cmd=plan==='timeout'?3<<24:plan==='cpu'?0:bot(s,k,plan);
      const tmp=s.tick%410===0?JSON.parse(JSON.stringify(snapshot(s))):null;
      const p=s.shoot;
      const prev=p.turn;
      if(p.attempts[0]+p.attempts[1]>p.turn)assert.equal(s.phase,'pk_result');
      if(s.phase==='pk_result')previous=decided(p);
      r.advance(s,cmd,2,e=>{
        if(e.type==='pkGoal')goals++;
        if(e.type==='pkSave')saves++;
        if(e.type==='pkMiss'){if(e.why==='time')off++;else out++}
        if(e.type==='fulltime')finishes++;
      });
      const pose=keeperPose(s);
      assert(Number.isFinite(pose.x+pose.z+p.aim+p.hand));
      if(tmp){r.advance(tmp,cmd);assert.equal(r.hash(tmp),r.hash(s))}
      if(p.turn!==prev)assert(!previous);
    }
    ticks+=s.tick;const p=s.shoot;
    assert.equal(s.phase,'fulltime');assert.equal(finishes,1);assert(decided(p));
    assert(p.turn<MAX_ROUNDS*2);assert.equal(p.turn+1,p.attempts[0]+p.attempts[1]);
    p.history.forEach((v,i)=>{
      assert.equal(p.attempts[i],v.length);assert.equal(p.made[i],v.filter(o=>o==='goal').length);
    });
    turns+=p.turn+1;total++;
    if(p.turn<5)early++;if(p.turn>5)extra++;
    wins+=+(p.made[k]>p.made[1-k]);tie+=+(p.made[0]===p.made[1]);
  }
  rounds+=turns;
  assert.equal(goals+saves+out+off,turns);
  assert.equal(off,plan==='timeout'?MAX_ROUNDS*2:0);
  console.log(plan,difficulty,n,'wins',wins,'goals',goals,'saved',saves,'wide',out,'time',off,'success',Math.round(100*goals/turns)+'%','early',early,'sudden',extra,'draws',tie,'mean sec',Math.round(ticks/n/60));
 }
}
console.log({total,rounds,stops});
