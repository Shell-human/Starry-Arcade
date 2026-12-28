/** Open, simultaneous penalty kicks. The keeper can see the run-up but never
 * the shooter's reticle, and can still react while the ball is in flight.
 * Every coordinate is measured from the middle of the goal in half-widths. */
import {BTN} from '../constants.js';
import {clamp,nextRandom,randRange} from '../util.js';

export const GRACE=48,SHOT_CLOCK=360,MAX_CHARGE=44;
export const FIRST_TO=3,MAX_ROUNDS=8;
export const AIM_STEP=.033,HAND_STEP=.014;
export function decided(pk){
  const [a,b]=pk.attempts,[x,y]=pk.made;
  if(a<=FIRST_TO&&b<=FIRST_TO){
    if(x>y+FIRST_TO-b||y>x+FIRST_TO-a)return true;
  }
  return a===b&&a>=FIRST_TO&&(x!==y||a>=MAX_ROUNDS);
}
export function setupShootout(s){
  s.shoot={turn:0,team:0,made:[0,0],attempts:[0,0],history:[[],[]]};
  nextKick(s);
}
function nextKick(s){
  const pk=s.shoot;
  const team=pk.turn%2;
  s.phase='pk_ready';s.phaseTimer=GRACE;s.message='';
  Object.assign(pk,{team,aim:0,elapsed:0,charge:0,high:false,kickerMask:0,keeperMask:0,
    hand:0,dive:null,lock:0,shot:null,outcome:'',aimError:randRange(s,-1,1),
    cpuPlan:plan(s,team),savePlan:null,pose:null});
}
function plan(s,t){
  const level=s.teams[t].ai.key;
  const side=nextRandom(s)<.5?-1:1;
  const target=side*(nextRandom(s)<.17?randRange(s,.015,.33):
    randRange(s,level==='hard'?.62:.365,level==='easy'?.9:.965));
  const power=level==='easy'?randRange(s,11,40):level==='normal'?randRange(s,18,36):randRange(s,21,33);
  return {start:Math.round(randRange(s,40,93)),high:nextRandom(s)<.43,target,power:Math.round(power)};
}
const axis=m=>+!!(m&BTN.RIGHT)-!!(m&BTN.LEFT);
const direct=d=>d<0?BTN.LEFT:d>0?BTN.RIGHT:0;

function chooseKick(s){
  const pk=s.shoot,p=pk.cpuPlan;
  const aim=Math.abs(pk.aim-p.target)<.018?0:direct(p.target-pk.aim);
  const hold=pk.elapsed>=p.start&&pk.charge<p.power;
  return aim|(hold?(p.high?BTN.SWITCH:BTN.FIRE):0);
}
function chooseSave(s){
  const pk=s.shoot,b=pk.shot,k=1-pk.team;
  if(!b)return 0;
  const level=s.teams[k].ai.key;
  if(!pk.savePlan){
    const [delay,read,height]=level==='easy'?[21,.59,.63]:level==='normal'?[16,.424,.75]:[12,.343,.81];
    const desired=b.x+randRange(s,-read,read);
    pk.savePlan={desired,high:nextRandom(s)<height?b.z>.54:b.z<=.54,
      wait:Math.round(delay+randRange(s,-4,9)),late:Math.round(randRange(s,0,8))};
  }
  const p=pk.savePlan;
  if(b.age<p.wait)return 0;
  const diff=p.desired-pk.hand;
  if(b.age<b.flight-16+p.late){
    return Math.abs(diff)<.16?0:direct(diff);
  }
  const dir=Math.abs(diff)<.265?0:direct(diff);
  return dir|(p.high?BTN.SWITCH:BTN.FIRE);
}
// The player's preview knows the horizontal spread, never the random
// direction of the miss. The referee alone applies the kick's aimError.
export const SWEET_MIN=18,SWEET_MAX=32;
export function strikeWindow(power,high){
  const fast=clamp(power/31,.14,1);
  const error=power<SWEET_MIN?.018+(SWEET_MIN-power)*.009:power<=SWEET_MAX?.018:.018+(power-SWEET_MAX)*.027;
  const z=high?.54+.29*fast+Math.max(0,power-SWEET_MAX)*.03:.13+fast*.14;
  return {z,error,flight:Math.round(43-18*fast)};
}
function shoot(s){
  const pk=s.shoot,t=pk.team,power=pk.charge;
  s.teams[t].entered=true;
  const {z,error,flight}=strikeWindow(power,pk.high);
  const x=pk.aim+error*pk.aimError;
  pk.shot={x,z,age:0,flight,high:pk.high};
  s.phase='pk_flight';s.phaseTimer=pk.shot.flight;
  s.events.push({type:'kick',team:t,shot:true,penalty:true,power});
}
function goalie(s,mask){
  const pk=s.shoot,d=axis(mask);
  if(pk.lock>0)pk.lock--;
  if(pk.dive){
    const elapsed=s.tick-pk.dive.at;
    if(elapsed>31){
      pk.hand=keeperPose(s).x;pk.dive=null;pk.lock=11;
    }
  }else if(!pk.lock){
    pk.hand=clamp(pk.hand+d*HAND_STEP,-.79,.79);
    if((mask&48)&&!(pk.keeperMask&48)){
      s.teams[1-pk.team].entered=true;
      pk.dive={at:s.tick,start:pk.hand,dir:d,high:!!(mask&BTN.SWITCH)};
      s.events.push({type:'pk_dive',team:1-pk.team});
    }
  }
  pk.keeperMask=mask;
}

export function keeperPose(s){
  const pk=s.shoot,a=pk.dive;
  if(!a)return {x:pk.hand,z:.31,reach:.194,vertical:.32,dir:0,factor:0};
  const age=s.tick-a.at;
  const time=clamp(age/14,0,1);
  const f=(1-(1-time)**2)*clamp((35-age)/8,0,1);
  const x=clamp(a.start+a.dir*.52*f,-1.03,1.03),z=.31+(a.high?.4:-.08)*f;
  return {x,z,reach:.18+.117*f,vertical:.32+.026*f,dir:a.dir,factor:f};
}
function settle(s,why){
  const p=s.shoot,i=p.team;
  p.outcome=why;p.attempts[i]++;p.history[i].push(why);
  if(why==='goal')p.made[i]++;
  p.stopTick=s.tick;p.pose=keeperPose(s);
  s.phase='pk_result';s.phaseTimer=76;
  s.events.push({type:why==='goal'?'pkGoal':why==='save'?'pkSave':'pkMiss',team:why==='save'?1-i:i,
    shooter:i,why,round:p.attempts[i]});
}
function finishShot(s){
  const b=s.shoot.shot,k=keeperPose(s);
  const wide=Math.abs(b.x)>1||b.z>1;
  const saved=Math.abs(k.x-b.x)<=k.reach&&Math.abs(k.z-b.z)<=k.vertical;
  settle(s,wide?'out':saved?'save':'goal');
}
export function penaltyStep(s,inputs){
  const p=s.shoot,t=p.team,k=1-t;
  if(s.phase==='pk_result'){
    if(--s.phaseTimer<=0){
      if(decided(p)){
        s.phase='fulltime';s.message='点球结束';
        s.events.push({type:'whistle',kind:'end'},{type:'fulltime',score:[...p.made]});
      }else{p.turn++;nextKick(s)}
    }
    return;
  }
  if(s.phase==='pk_ready'){
    // A held dive is not a shot after swapping roles and vice versa.
    p.kickerMask=s.teams[t].human?inputs[t]|0:0;
    p.keeperMask=s.teams[k].human?inputs[k]|0:0;
    if(--s.phaseTimer<=0){
      s.phase='pk_aim';s.phaseTimer=SHOT_CLOCK;
      s.events.push({type:'whistle',kind:'penalty'});
    }
    return;
  }
  p.elapsed++;
  const shooter=s.teams[t].human?inputs[t]|0:chooseKick(s);
  const keeper=s.teams[k].human?inputs[k]|0:chooseSave(s);
  goalie(s,keeper);
  if(s.phase==='pk_flight'){
    p.shot.age++;s.phaseTimer--;
    if(p.shot.age>=p.shot.flight)finishShot(s);
    return;
  }
  p.aim=clamp(p.aim+axis(shooter)*AIM_STEP,-1.04,1.04);
  const fire=!!(shooter&48)&&(p.charge>0||!(p.kickerMask&48));
  if(fire){
    if(!p.charge)p.high=!!(shooter&BTN.SWITCH);
    p.charge++;
  }
  p.kickerMask=shooter;
  s.phaseTimer--;
  if(p.charge&&(!fire||p.charge>=MAX_CHARGE||!s.phaseTimer))shoot(s);
  else if(!s.phaseTimer)settle(s,'time');
}
