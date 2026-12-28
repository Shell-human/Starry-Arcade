// Coach, teammate or opponent. All run to reachable positions using the
// same speed limits. No teleport, hidden boosts or reading a future input.
import {COURT,CHARGE_MAX,REACH,TOSS_APEX} from '../constants.js';
import {clamp,randRange,nextRandom} from '../util.js';
import {ownBaseline} from './state.js';
import {trajectory,contact} from './flight.js';

export function chase(s,p,speed=1,error=null){
  const coming=s.lastHitter!==p.index;
  const aim=coming?trajectory(s,p,speed).target:null;
  const dx=(aim?.x??COURT.cx)-p.x+(aim&&error?error.x:0);
  const dy=(aim?.y??ownBaseline(p)-p.dir*45)-p.y+(aim&&error?error.y:0);
  const d=Math.hypot(dx,dy);
  if(d<10)return {x:0,y:0};
  return {x:dx/Math.max(29,d),y:dy/Math.max(29,d)};
}

export function aiIntent(s,i){
  const p=s.players[i],skill=p.ai;
  const coop=s.config.mode==='rally',b=s.ball,them=s.players[1-i];
  const a={x:0,y:0,swing:false,toss:false,aim:{x:0,y:0},power:0,lob:false};
  if(s.phase==='serve'){
    if(s.server!==i)return a;
    if(!p.tossing){if(!s.phaseTimer)a.toss=true;return a}
    if(s.tick-p.tossAt>=TOSS_APEX+2){
      a.swing=true;
      a.power=(coop?.68:skill.power)*CHARGE_MAX;
      const dx=them.x-COURT.cx;
      a.aim={x:coop?.06:(dx>0?-1:1)*skill.direction*randRange(s,-1,.82),y:0};
    }
    return a;
  }
  const age=s.tick-s.lastHitTick,coming=s.lastHitter!==i;
  if(coming&&p.readAt!==s.lastHitTick){
    // Each opponent reads the incoming shot once; there is no reroll on
    // every swing. Long exchanges demand earlier decisions near the lines.
    p.readAt=s.lastHitTick;
    const bias=coop?0:skill.read+Math.min(38,s.rallyLength*2.4);
    p.read={x:randRange(s,-bias,bias),y:randRange(s,-bias*.67,bias*.67)};
  }
  if(age>=(coop?6:skill.react)){
    Object.assign(a,chase(s,p,coop?1:skill.speed,p.read));
  }
  if(!coming||!contact(s,p))return a;
  const d=Math.hypot(p.x-b.x,p.y-b.y);
  if(d>REACH*(coop?1:skill.reach)||p.cooldown)return a;
  const towardsNet=Math.abs(them.y-COURT.cy)<160;
  const power=coop?.612:clamp(skill.power+randRange(s,-.09,.076),.15,1);
  a.power=CHARGE_MAX*power;
  a.swing=true;
  if(coop){
    // Feed both halves of the court. A stationary auto-tapper cannot
    // build a streak, and each change of side is reachable at running pace.
    const stroke=Math.floor((s.rallyLength-1)/2);
    const side=(stroke%2===0?1:-1)*(p.dir>0?1:-1);
    a.aim={x:side*randRange(s,.47,.61),y:-p.dir*.05};
  }else{
    const wide=them.x>COURT.cx?-1:1;
    const side=nextRandom(s)<.82?wide:-wide;
    a.lob=towardsNet&&nextRandom(s)<.66;
    const stretched=d/REACH;
    const error=skill.error*(.65+stretched*.55)+Math.min(.19,s.rallyLength*.012);
    const edge=skill.direction+Math.min(.172,s.rallyLength*.019);
    a.aim={x:side*edge+randRange(s,-error,error),
           y:-p.dir*(a.lob?.25:randRange(s,-.92,.975))};
  }
  return a;
}
