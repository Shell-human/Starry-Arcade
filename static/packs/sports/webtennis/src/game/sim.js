/** Vendored WebTennis · Hall rules. No rendering, timers or wall clock. */
import {BTN,COURT,CHARGE_MAX,DT,GRAVITY,PLAYER_ACC,PLAYER_DAMP,PLAYER_R,PLAYER_SPEED,
  POINT_TICKS,REACH,RUNOFF,SWING_COOLDOWN,SWING_WINDOW,TOSS_HEIGHT,TOSS_APEX,WORLD_H,
  WORLD_W,AFTERTOUCH_TICKS,AT_SIDE,AT_LIFT,SURFACES} from '../constants.js';
import {clamp,norm,randRange} from '../util.js';
import {maskToDir} from '../input.js';
import {aiIntent} from './ai.js';
import {awardPoint,setupServe} from './state.js';
import {advanceBall,aimPoint,contact,launch,legal} from './flight.js';
export {inSinglesCourt,inServiceBox} from './flight.js';

export function step(s,inputs=[]){
  s.events.length=0;
  if(s.phase==='over')return s;
  s.tick++;
  if(s.phaseTimer>0)s.phaseTimer--;
  if(s.phase==='point'){
    // A held button across the change of point is not another serve.
    for(const p of s.players)if(p.human)p.prevMask=inputs[p.index]|0;
    if(!s.phaseTimer)setupServe(s);
  }else if(s.phase==='serve'&&!s.phaseTimer&&--s.serveLeft<=0){
    fault(s,'发球超时');
  }else{
    const a=s.players.map((p,i)=>{
      if(p.cooldown>0)p.cooldown--;
      if(p.swing>0)p.swing--;
      if(!p.human){
        p.charging=p.queued=p.strike=p.guide=false;p.prevMask=0;
        return aiIntent(s,i);
      }
      return control(s,p,inputs[i]|0);
    });
    for(const p of s.players){
      const cmd=a[p.index];
      if(cmd.toss)startToss(s,p);
      if(cmd.swing||p.swing>0||p.charging)tryHit(s,p,cmd);
    }
    for(const p of s.players)movePlayer(s,p,a[p.index]);
    steerBall(s,inputs);
    moveBall(s);
  }
  if(s.config.mode==='rally'&&++s.rally.elapsed>=s.config.duration){
    s.phase='over';s.ball.live=false;
    s.message=s.rally.best>=s.config.goal?'挑战成功':'挑战结束';
    s.events.push({type:'duet',best:s.rally.best});
  }
  return s;
}

function control(s,p,mask){
  const dir=maskToDir(mask);
  const fire=!!(mask&(BTN.FIRE|BTN.SWITCH)),tap=fire&&!(p.prevMask&(BTN.FIRE|BTN.SWITCH));
  const lob=!!(mask&BTN.SWITCH);
  p.prevMask=mask;p.guide=!!(mask&BTN.GUIDE);
  const a={...dir,aim:dir,swing:false,toss:false,power:0,lob};
  if(s.phase==='serve'&&s.server===p.index){
    if(!p.tossing){
      if(tap)p.queued=true;
      if(!s.phaseTimer&&p.queued)a.toss=true;
      return a;
    }
    const elapsed=s.tick-p.tossAt;
    if(tap)p.strike=true;
    if((p.strike&&elapsed>=11)||(fire&&elapsed>=TOSS_APEX)){
      a.swing=true;
      a.power=CHARGE_MAX*(.37+.63*clamp(1-Math.abs(elapsed-TOSS_APEX)/31,0,1));
      if(!p.strike)a.power*=.84;
    }
    return a;
  }

  if(tap&&s.phase==='rally'&&s.lastHitter!==p.index){
    p.charging=true;p.charge=0;p.swing=0;
    p.aimX=p.aimY=p.aimTicks=0;
    p.lob=lob;
  }
  if(p.charging){
    if(!fire){
      p.charging=false;p.swing=SWING_WINDOW;
    }else{
      p.charge=Math.min(CHARGE_MAX,p.charge+1);p.lob=lob;
      // Recent directions outweigh the run-up. A tap also keeps its lob
      // bit after release for the full buffered swing.
      p.aimX=.72*p.aimX+.28*dir.x;
      p.aimY=.72*p.aimY+.28*dir.y;
      p.aimTicks++;
    }
  }
  if(p.charging||p.swing>0){
    const avg=1-.72**Math.max(1,p.aimTicks);
    a.aim={x:p.aimX/avg,y:p.aimY/avg};a.lob=p.lob;a.power=p.charge;
  }
  // C only displays a suggested contact position. Get into range by hand,
  // then plant the feet and use the same stick to aim while winding up.
  if(p.charging)a.x=a.y=0;
  return a;
}
function startToss(s,p){
  if(s.phase!=='serve'||s.server!==p.index||p.tossing)return;
  p.tossing=true;p.queued=p.strike=false;p.tossAt=s.tick;
  Object.assign(s.ball,{x:p.x+8*p.dir,y:p.y,z:30,vx:0,vy:0,vz:Math.sqrt(2*GRAVITY*TOSS_HEIGHT),live:true});
  s.events.push({type:'toss',player:p.index});
}
function tryHit(s,p,intent){
  const i=p.index,b=s.ball;
  if(p.cooldown||!b.live)return;
  const serving=s.phase==='serve'&&s.server===i;
  if(serving){
    if(!p.tossing||!intent.swing)return;
  }else{
    if(!contact(s,p))return;
    if(Math.hypot(b.x-p.x,b.y-p.y)>REACH)return;
    if(!s.bounces&&!s.valid)confirm(s); // A legal volley validates the last stroke.
  }
  const charge=clamp(intent.power/CHARGE_MAX,0,1);
  const speed=serving?0:Math.hypot(b.vx,b.vy);
  const quality=serving?charge:clamp(.25+charge*.75-clamp((speed-480)/1650,0,.22)*(1-charge),.12,1);
  const aim=intent.aim;
  const lob=!serving&&intent.lob;
  const target=aimPoint(s,i,aim,quality,serving,lob);
  const scatter=(1-quality)*(serving?41:38);
  target.x+=randRange(s,-scatter,scatter);target.y+=randRange(s,-scatter,scatter);
  // A ball touched at eye level or above is redirected from that height.
  if(!serving)b.z=Math.max(31,b.z);
  const pace=launch(b,target,quality,serving,lob,aim.x);
  s.lastHitter=i;s.lastHitTick=s.tick;
  s.steering=p.human&&!serving?{player:i,ticks:AFTERTOUCH_TICKS}:null;
  s.bounces=0;s.rallyLength++;s.wasServe=serving;s.valid=false;
  p.cooldown=SWING_COOLDOWN;p.swing=0;p.charging=p.tossing=p.queued=p.strike=false;
  p.charge=0;p.faceY=-p.dir;p.hitAt=s.tick;
  p.swingSide=b.x>p.x?1:-1;p.serveAction=serving;
  s.shot={x:b.x,y:b.y,z:b.z,tick:s.tick,i,power:quality,lob,serve:serving};
  if(serving){s.phase='rally';s.message=''}
  s.events.push({type:'hit',player:i,serve:serving,power:pace,lob,perfect:quality>.96});
}
function movePlayer(s,p,a){
  if(s.phase==='serve'&&s.server===p.index){p.vx=p.vy=0;return}
  const surface=SURFACES[s.config.court];
  const speed=PLAYER_SPEED*(p.human||s.config.mode==='rally'?1:p.ai.speed);
  const inc=PLAYER_ACC*DT*surface.grip;
  if(Math.abs(a.x)+Math.abs(a.y)>.03){
    p.faceX=a.x;p.faceY=a.y;
    p.vx+=clamp(a.x*speed-p.vx,-inc,inc);
    p.vy+=clamp(a.y*speed-p.vy,-inc,inc);
  }else{
    const drag=PLAYER_DAMP+.32*(1-surface.grip);
    p.vx*=drag;p.vy*=drag;
  }
  const min=p.dir>0?COURT.cy+PLAYER_R:RUNOFF*.23;
  const max=p.dir>0?WORLD_H-RUNOFF*.23:COURT.cy-PLAYER_R;
  p.x=clamp(p.x+p.vx*DT,PLAYER_R,WORLD_W-PLAYER_R);
  p.y=clamp(p.y+p.vy*DT,min,max);
}

function steerBall(s,inputs){
  const st=s.steering,b=s.ball;
  if(!st)return;
  const p=s.players[st.player];
  if(!b.live||!p.human||!st.ticks--||s.bounces||b.z<1){s.steering=null;return}
  const d=maskToDir(inputs[st.player]|0);
  const a=norm(b.vx,b.vy);
  if(!d.x&&!d.y||a.l<20)return;
  const cross=a.x*d.y-a.y*d.x;
  b.vx-=a.y*cross*AT_SIDE*DT;b.vy+=a.x*cross*AT_SIDE*DT;
  b.vz+=(a.x*d.x+a.y*d.y)*AT_LIFT*DT;
}


function moveBall(s){
  const b=s.ball,p=s.players[s.server];
  if(!b.live){b.x=p.x+8*p.dir;b.y=p.y;b.z=24;return}
  if(p.tossing&&s.phase==='serve'){
    b.vz-=GRAVITY*DT;b.z+=b.vz*DT;
    if(b.z<=22){
      p.tossing=false;b.live=false;b.vz=0;b.z=22;
    }
    return;
  }
  const result=advanceBall(b,SURFACES[s.config.court]);
  if(result==='bounce'){
    s.bounces++;s.mark={x:b.x,y:b.y,tick:s.tick,ok:s.bounces>1||legal(s)};
    s.events.push({type:'bounce',bounces:s.bounces,x:b.x,y:b.y});
    if(s.bounces===1){
      if(s.mark.ok)confirm(s);
      else fault(s,'出界');
      return;
    }
  }else if(result==='net'){
    s.events.push({type:'net'});fault(s,'下网');return;
  }else if(result==='gone'){
    if(!s.bounces){fault(s,'出界');return}
  }else return;
  endPoint(s,s.lastHitter,s.wasServe?'发球直接得分':'制胜分');
}

function confirm(s){
  if(s.valid||s.lastHitter===null)return;
  s.valid=true;
  const a=s.rally;
  a.current++;a.valid[s.lastHitter]++;
  a.best=Math.max(a.best,a.current);
  if(s.config.mode==='rally'){
    s.events.push({type:'valid',player:s.lastHitter,count:a.current,best:a.best,goal:a.current===s.config.goal});
  }
}

function fault(s,why){
  s.ball.live=false;
  if(s.wasServe||s.phase==='serve'){
    s.players[s.server].tossing=false;
    s.events.push({type:'fault',number:s.serveNumber,player:s.server});
    if(s.serveNumber===1&&s.config.mode!=='rally'){
      s.serveNumber=2;s.phase='point';s.phaseTimer=54;
      s.pointWinner=-1;s.message=why+' · 准备二发';return;
    }
    endPoint(s,1-s.server,s.config.mode==='rally'?why:'双误');return;
  }
  endPoint(s,1-s.lastHitter,why);
}
function endPoint(s,winner,why){
  s.ball.live=false;s.phase='point';s.serveNumber=1;
  s.phaseTimer=POINT_TICKS;
  s.message=why;s.pointWinner=winner;
  if(s.config.mode==='rally'){
    s.events.push({type:'chain',rally:s.rally.current,why});
    s.phaseTimer=43;
    s.server=s.players.find(p=>!p.human)?.index??1-s.server;
    s.points[0]++;s.pointWinner=-1;
    return;
  }
  s.events.push({type:'point',winner,why,rally:s.rallyLength});
  if(awardPoint(s,winner)!=='match'){
    s.events.push({type:'score',server:s.server,points:[...s.points],games:[...s.games]});
  }
}
