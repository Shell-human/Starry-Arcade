// Rehearse a human run, plant and swing through the same six input bits as
// the keyboard/touch controls. This module runs only in the test harness.
import {COURT} from '../static/packs/sports/webtennis/src/constants.js';
import {trajectory} from '../static/packs/sports/webtennis/src/game/flight.js';
import {ownBaseline} from '../static/packs/sports/webtennis/src/game/state.js';

function run(p,x,y){
  const dx=x-p.x-p.vx*.08,dy=y-p.y-p.vy*.08;
  const near=Math.max(9,.34*Math.max(Math.abs(dx),Math.abs(dy)));
  return (Math.abs(dx)>near?(dx>0?8:4):0)|(Math.abs(dy)>near?(dy>0?2:1):0);
}

export function buttons(s,i,style='smart'){
  const p=s.players[i];
  if(s.phase==='serve'&&s.server===i)return 16;
  if(s.phase!=='rally')return 0;
  const age=s.tick-s.lastHitTick;
  if(style==='taps')return s.lastHitter!==i&&age>=10&&age%16<3?16:0;
  if(s.lastHitter===i){
    // Allow the aftertouch window to pass before recovering to the baseline.
    return age<19?0:run(p,COURT.cx,ownBaseline(p)-p.dir*25);
  }
  if(age<(style==='slow'?32:style==='beginner'?21:10))return 0;
  const target=trajectory(s,p).target;
  if(!p.charging&&target&&Math.hypot(target.x-p.x,target.y-p.y)>45){
    return run(p,target.x,target.y);
  }
  const aim=s.config.mode==='rally'||style==='beginner'?0:(s.players[1-i].x>COURT.cx?4:8);
  return aim|(style==='lob'?32:16);
}
