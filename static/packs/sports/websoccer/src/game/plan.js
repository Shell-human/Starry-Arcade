/** The preview and the kick use the same choice of receiver, interception
 * test and lead. The ball physics and the decision remain with the referee. */
import {FIELD as F,FIELD_H,GOAL_W,CHARGE_MAX,SHOT_FLAT_RANGE,speedForDistance} from '../constants.js';
import {clamp,dist,norm} from '../util.js';
import {advanceOf,targetGoalY} from './state.js';
import {offsideLine} from './offside.js';
import {assistedAim,aimedAtGoal} from './aim.js';
import {chargeToShot} from './kick.js';
export const SHORT=10;
export function plan(s,t,i,d,charge=0,lead=false){
  const team=s.teams[t],p=team.players[i],opp=s.teams[1-t];
  const gy=targetGoalY(team);
  const aim=norm(d.x||d.y?d.x:p.dirX,d.x||d.y?d.y:p.dirY);
  if(!aim.l){aim.x=0;aim.y=team.attackDir}
  const range=dist(p.x,p.y,F.cx,gy);
  const goal=norm(F.cx-p.x,gy-p.y);
  const alignment=goal.x*aim.x+goal.y*aim.y;
  const far=range>SHOT_FLAT_RANGE+45;
  const shot=!lead&&!far&&(alignment>.515||(!d.x&&!d.y&&alignment>-.3))&&
    (charge>SHORT||range<124);
  if(shot){
    // Directional input selects a post. A neutral shot goes down the
    // middle, leaving the keeper an opportunity to anticipate it.
    const dx=clamp((d.x||0)*1.4,-1,1);
    const tx=F.cx+dx*(GOAL_W/2-15);
    const v=norm(tx-p.x,gy-p.y);
    const k=clamp(charge/CHARGE_MAX,0,1);
    return {dx:v.x,dy:v.y,power:speedForDistance(535+k*381),
      lift:range<162?86*k:82+k*83,target:{x:tx,y:gy},shot:true};
  }

  const line=s.config.offside&&!s.restartExempt?Math.max(.5,offsideLine(s,t),advanceOf(team,s.ball.y)):1;
  let rank=-Infinity,best=null;
  for(const mate of team.players){
    if(mate===p||mate.down||mate.slide||mate.cooldown>7||mate.role==='gk'&&alignment>0)continue;
    if(advanceOf(team,mate.y)>line+2/FIELD_H)continue;
    const d0=dist(mate.x,mate.y,p.x,p.y);
    if(d0<31||d0>(lead||charge>SHORT?505:336))continue;
    const u=norm(mate.x-p.x,mate.y-p.y);
    const forward=u.y*team.attackDir;
    const match=u.x*aim.x+u.y*aim.y;
    const threshold=(d.x||d.y) ? .33 : -.65;
    if(match<threshold)continue;
    let free=130,near=160;
    for(const o of opp.players){
      if(o.down)continue;
      const relX=o.x-p.x,relY=o.y-p.y;
      const line=clamp((relX*u.x+relY*u.y)/d0,.12,1);
      free=Math.min(free,Math.hypot(relX-u.x*d0*line,relY-u.y*d0*line));
      near=Math.min(near,dist(o.x,o.y,mate.x,mate.y));
    }
    const score=match*(d.x||d.y?178:74)+forward*48+Math.min(free,55)*1.27+
      Math.min(near,92)*.54-Math.abs(d0-(lead?236:153))*.285-(free<20?82:0);
    if(score>rank){rank=score;best={mate,free,d0}}
  }
  if(best&&(charge<=SHORT||lead)){
    const {mate,d0,free}=best;
    const dt=Math.min(.36,d0/694);
    const tx=clamp(mate.x+mate.vx*dt,F.left+9,F.right-9);
    const ty=clamp(mate.y+mate.vy*dt+team.attackDir*(lead?56:0),F.top+9,F.bottom-9);
    const travel=dist(tx,ty,p.x,p.y);
    const power=clamp(288+travel*1.28,322,746)+(lead?47:0);
    const v=norm(tx-p.x-p.vx*.22*travel/power,ty-p.y-p.vy*.22*travel/power);
    const chip=(lead&&travel>134)||(free<29&&travel>159);
    return {dx:v.x,dy:v.y,power,lift:chip?clamp(travel*.586,132,198):0,
      receiver:mate.idx,target:{x:tx,y:ty},lead,shot:false};
  }
  const kick=chargeToShot(lead?19:Math.max(4,charge));
  const v=assistedAim(s,t,i,aim.x,aim.y);
  const isShot=aimedAtGoal(s,t,p,v)&&range<440;
  return {dx:v.x,dy:v.y,power:kick.power,lift:isShot?Math.min(kick.lift,146):kick.lift,
    target:{x:p.x+v.x*137,y:p.y+v.y*137},shot:isShot};
}
