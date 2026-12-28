// A single discrete kernel for the match, the coach and both players' hints.
// Never assume a receiver is allowed to volley a serve before its first bounce.
import {BALL_R,COURT,GRAVITY,SPIN_DRIFT,AIR_DRAG,DT,NET_H,SURFACES,REACH,PLAYER_SPEED,
  HIT_HEIGHT,WORLD_H,WORLD_W,SHOT_MIN,SHOT_MAX,SERVE_MIN,SERVE_MAX} from '../constants.js';
import {farBaseline,ownBaseline,serviceBox} from './state.js';
import {clamp} from '../util.js';

export function legal(s,b=s.ball){
  if(s.wasServe)return inServiceBox(s,b);
  return inSinglesCourt(b,-s.players[s.lastHitter].dir);
}
export function inSinglesCourt(b,side){
  return b.x>=COURT.left-BALL_R&&b.x<=COURT.right+BALL_R&&
    (side>0? b.y>COURT.cy&&b.y<=COURT.bottom+BALL_R : b.y>=COURT.top-BALL_R&&b.y<COURT.cy);
}
export function inServiceBox(s,b){
  const q=serviceBox(s);
  return b.x>=q.x0-BALL_R&&b.x<=q.x1+BALL_R&&b.y>=q.y0-BALL_R&&b.y<=q.y1+BALL_R&&
    s.players[s.server].dir*(b.y-COURT.cy)<0;
}
export function contact(s,p,b=s.ball,n=s.bounces){
  return s.phase==='rally'&&p.index!==s.lastHitter&&n<2&&(!s.wasServe||n>0)&&
    p.dir*(b.y-COURT.cy)>0&&b.z<=HIT_HEIGHT;
}
export function aimPoint(s,i,aim,power,serve=false,lob=false){
  const p=s.players[i],deep=clamp(-p.dir*aim.y,-1,1);
  if(serve){
    const q=serviceBox(s);
    return {x:(q.x0+q.x1)/2+aim.x*74,
      y:(q.y0+q.y1)/2-p.dir*(deep*39+14+power*14)};
  }
  const atNet=1-clamp(Math.abs(p.y-COURT.cy)/350,0,1);
  const pen=lob?.86:1;
  const ratio=.65+power*.084+deep*.187-atNet*.08+(lob?.08:0);
  const span=COURT.right-COURT.cx;
  return {x:COURT.cx+aim.x*span*(.762+.126*atNet+.07*power)*pen,
    y:COURT.cy+(farBaseline(p)-COURT.cy)*clamp(ratio,.29,1.055)};
}

// Sum the exponentially decaying horizontal velocity at whole simulation
// ticks. On a clean strike the first bounce will actually be at the reticle.
export function launch(b,target,power,serving,lob,side){
  const dx=target.x-b.x,dy=target.y-b.y;
  const speed=serving?SERVE_MIN+(SERVE_MAX-SERVE_MIN)*power:SHOT_MIN+(SHOT_MAX-SHOT_MIN)*power;
  const ticks=clamp(Math.round(Math.hypot(dx,dy)/speed/DT*(lob?1.48:1)),lob?82:31,lob?122:98);
  const d=1-AIR_DRAG*DT;
  const series=d*(1-d**ticks)/(1-d);
  b.spin=side*.74;
  const drift=b.spin*SPIN_DRIFT*DT*d/(1-d)*(ticks-series);
  b.vx=(dx/DT-drift)/series;
  b.vy=dy/(DT*series);
  b.vz=(.5*GRAVITY*DT*(ticks+1)-(.01+b.z)/(DT*ticks));
  b.live=true;
  return speed;
}
export function advanceBall(b,surface){
  const y=b.y,z=b.z;
  b.vx=(b.vx+b.spin*SPIN_DRIFT*DT)*(1-AIR_DRAG*DT);
  b.vy*=1-AIR_DRAG*DT;
  b.vz-=GRAVITY*DT;
  b.x+=b.vx*DT;b.y+=b.vy*DT;b.z+=b.vz*DT;
  if((y<COURT.cy&&b.y>=COURT.cy)||(y>COURT.cy&&b.y<=COURT.cy)){
    const f=(COURT.cy-y)/(b.y-y);
    if(z+(b.z-z)*f<NET_H+BALL_R){
      b.x-=b.vx*DT*(1-f);b.y=COURT.cy;b.z=Math.max(0,z+(b.z-z)*f);
      return 'net';
    }
  }
  if(b.z<=0&&b.vz<0){
    b.z=0;
    b.vz=-b.vz*surface.bounce;b.vx*=surface.pace;b.vy*=surface.pace;b.spin*=.4;
    return 'bounce';
  }
  if(b.x< -BALL_R||b.x>WORLD_W+BALL_R||b.y< -BALL_R||b.y>WORLD_H+BALL_R)return 'gone';
  return '';
}

// Return both the projected next bounce and a reachable contact window.
// A slow shot need not be chased all the way to its *second* bounce.
export function trajectory(s,p,pace=1){
  const b={...s.ball},surface=SURFACES[s.config.court];
  let n=s.bounces, landing=null, target=null, cost=Infinity;
  for(let i=1;i<=206;i++){
    const which=advanceBall(b,surface);
    if(which==='net'||which==='gone')break;
    if(which==='bounce'){
      n++;
      const inside=n>1||legal(s,b);
      landing??={x:b.x,y:b.y,ticks:i,inside,n};
      if(!inside||n===2)break;
    }
    if(!contact(s,p,b,n))continue;
    const d=Math.hypot(p.x-b.x,p.y-b.y);
    const shortfall=Math.max(0,d-i*DT*pace*PLAYER_SPEED-REACH*.57);
    const score=shortfall*6+d*.5+Math.abs(b.y-ownBaseline(p))*.34+
      Math.abs(b.z-36)*.41 + (n?0:15);
    if(score<cost){cost=score;target={x:b.x,y:b.y,ticks:i}}
    if(i>30&&target&&landing&&cost<18)break;
  }
  return {landing,target};
}
