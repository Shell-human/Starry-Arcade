import {CHARGE_MAX,FIELD as F,FIELD_H,KEEPER_HOLD_MAX,WORLD_W as W,WORLD_H as H} from '../constants.js';
import {clamp} from '../util.js';
import {buildPitch,stadiums} from './pitch.js';
import {sprite,drawBall,facing} from './sprites.js';
import {showKick,line,text,oval,panel} from './spot.js';
import {maskToDir} from '../input.js';
import {offsideLine} from '../game/offside.js';
import {plan} from '../game/plan.js';
export {stadiums};
export {spotTarget} from './spot.js';

const colors=['#7dccff','#ff8979'],bold=['#1750bc','#cb3449'];
export const shapes={'433':'4-3-3','442':'4-4-2','442diamond':'菱形中场','352':'3-5-2','532':'5-3-2'};
export function preview(cv,s){
  const c=cv.getContext('2d');
  c.save();c.translate(cv.width,0);c.rotate(Math.PI/2);c.scale(cv.height/W,cv.width/H);
  c.drawImage(buildPitch(s.config.stadium),0,0);
  for(const t of s.teams){
    for(const p of t.players){
      const u=t.formation[p.idx];
      const x=F.cx+u.x*301,y=(t.attackDir<0?F.bottom:F.top)+t.attackDir*(38+u.y*504);
      oval(c,x,y,18,18,p.idx?bold[t.index]:'#ffdc70');
      c.lineWidth=4;c.strokeStyle='#fff';c.stroke();
    }
  }
  c.restore();
}

export class Renderer {
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.seat=0;
    this.cam=null;this.angle=1;this.wide=false;this.hint=null;
  }
  reset(){this.cam=null}
  dispose(){this.pitch=this.net=null;this.cam=null}
  controls(mask){
    if(this.pk)return mask&60;
    const x=+!!(mask&8)-!!(mask&4),y=+!!(mask&2)-!!(mask&1);
    const dx=(this.wide?y:x)*this.angle,dy=(this.wide?-x:y)*this.angle;
    return (mask&~15)|(dx<0?4:dx>0?8:0)|(dy<0?1:dy>0?2:0);
  }
  toScreen(x,y){
    const [a,b,d,e,dx,dy]=this.m;
    return {x:x*a+y*d+dx,y:x*b+y*e+dy};
  }
  camera(s,info){
    const w=this.canvas.width,h=this.canvas.height,d=this.px;
    const team=s.teams[this.seat],ball=s.ball;
    this.wide=w>h*1.075;
    const width=this.wide?h:w,height=this.wide?w:h;
    const fit=Math.min(width/W,height/H);
    const tight=Math.max(width/W,height/H,Math.min(width/445,height/535));
    const wanted=info.full?fit:tight;
    const angle=-team.attackDir;
    const dt=s.tick-(this.lastTick??s.tick);
    const cut=!this.cam||this.angle!==angle||dt>18||dt<0||info.cut||info.full!==this.full||this.W!==w||this.H!==h;
    this.angle=angle;this.W=w;this.H=h;this.full=info.full;
    this.lastTick=s.tick;
    const zoom=wanted;
    const focus=team.players[team.controlled];
    const priority=ball.owner?.team===this.seat?0:.14;
    const look=info.reduced?.075:.135;
    const x=ball.x+clamp((focus.x-ball.x)*priority,-28,28)+ball.vx*look;
    const y=ball.y+clamp((focus.y-ball.y)*priority,-42,42)+ball.vy*look+(ball.owner?.team===this.seat?team.attackDir*49:0);
    const within=(v,size,max)=>size>max?max*.5:clamp(v,size/2,max-size/2);
    const rx=within(x,width/zoom,W),ry=within(y,height/zoom,H);
    const k=cut||info.reduced||Math.hypot(this.cam.x-rx,this.cam.y-ry)>285?1:1-.823**Math.max(1,dt);
    this.cam={x:(this.cam?.x??0)*(1-k)+rx*k,y:(this.cam?.y??0)*(1-k)+ry*k};
    const z=zoom*angle;
    const [a,b,t,e]=this.wide?[0,z,-z,0]:[z,0,0,z];
    const x0=w/2-this.cam.x*a-this.cam.y*t,y0=h/2-this.cam.x*b-this.cam.y*e;
    this.m=[a,b,t,e,x0,y0];this.z=zoom;
    this.unit=clamp(zoom*1.03,info.full?.58*d:.76*d,d*1.56);
  }
  draw(s,info={}){
    const c=this.ctx,w=this.canvas.width,h=this.canvas.height;
    this.px=w/(this.canvas.clientWidth||w);
    this.seat=info.seat===1?1:0;this.calm=!!info.reduced;this.pk=!!s.shoot;this.hint=null;
    this.receiverCue=null;this.keeperTime=null;
    if(s.shoot){showKick(this,s,info);return}
    this.camera(s,info);
    const team=s.teams[this.seat];
    if(!this.pitch||this.key!==s.config.stadium){
      this.key=s.config.stadium;
      this.pitch=buildPitch(this.key);
    }
    c.setTransform(1,0,0,1,0,0);c.fillStyle=stadiums[this.key].deck;c.fillRect(0,0,w,h);
    c.imageSmoothingEnabled=true;c.setTransform(...this.m);c.drawImage(this.pitch,0,0);
    c.setTransform(1,0,0,1,0,0);
    if(s.ball.owner?.team===this.seat&&['play','kickoff','restart'].includes(s.phase)){
      const i=s.ball.owner.idx,p=team.players[i];
      if(p.role==='gk'&&s.phase==='play')this.keeperTime=Math.max(0,KEEPER_HOLD_MAX-p.holdTicks)/60;
      this.hint=plan(s,this.seat,i,maskToDir(team.prevMask),p.charge||0);
      this.guide(s,p);
    }
    const players=s.teams.flatMap(t=>t.players.map(p=>({...this.toScreen(p.x,p.y),t:t.index,p})));
    const followed=entry=>Number(entry.t===this.seat&&entry.p.idx===team.controlled);
    players.sort((a,b)=>followed(a)-followed(b)||a.y-b.y);
    c.imageSmoothingEnabled=false;
    for(const entry of players)this.player(s,entry);
    this.ball(s);
    if(!info.full)this.radar(s);
    if(this.receiverCue){
      const {x,y,n,a}=this.receiverCue,d=this.px;
      c.save();c.translate(x,y);c.rotate(a);
      c.beginPath();c.moveTo(15*d,0);c.lineTo(8*d,5*d);c.lineTo(8*d,-5*d);c.closePath();
      c.fillStyle='#abfff3';c.fill();c.restore();
      panel(c,x-10*d,y-8*d,20*d,16*d,7*d);
      text(c,x,y,String(n),11*d,'#a5fff6');
    }
    this.status(s,info);
  }
  guide(s,p){
    const c=this.ctx,d=this.px,q=this.hint;
    if(s.config.offside&&s.phase==='play'&&!s.restartExempt){
      const t=s.teams[this.seat];
      const y=t.attackDir<0?Math.min(F.cy,F.bottom-offsideLine(s,this.seat)*FIELD_H):
        Math.max(F.cy,F.top+offsideLine(s,this.seat)*FIELD_H);
      if((y-s.ball.y)*t.attackDir>20){
        const left=this.toScreen(F.left,y),right=this.toScreen(F.right,y);
        c.save();c.setLineDash([d*5,d*5]);
        line(c,left.x,left.y,right.x,right.y,d*1.1,'#ffdb80a8');
        c.restore();
      }
    }
    if(!q||!q.target)return;
    const a=this.toScreen(s.ball.x,s.ball.y),b=this.toScreen(q.target.x,q.target.y);
    const tint=q.shot?'#ffdf85':q.receiver!=null?'#a6fef8':'#fff';
    c.save();c.setLineDash([d*5,d*5]);c.lineDashOffset=this.calm?0:-s.tick*d*.44;
    line(c,a.x,a.y,b.x,b.y,d*(p.charging?2.4:1.58),tint+'b8');c.restore();
    const v=14*this.unit;
    oval(c,b.x,b.y,v,v*.68,tint+'3c');
    c.strokeStyle=tint;c.lineWidth=1.8*d;c.stroke();
    if(q.receiver!=null){
      const mate=s.teams[this.seat].players[q.receiver];
      const at=this.toScreen(mate.x,mate.y);
      oval(c,at.x,at.y,13*this.unit,7*this.unit,'#9fffff33');
      c.strokeStyle='#c2ffff';c.lineWidth=1.5*d;c.stroke();
      const cy=at.y-30*this.unit-7*d;
      if(cy>9*d&&cy<this.H-10*d&&at.x>11*d&&at.x<this.W-11*d){
        panel(c,at.x-10*d,cy-8*d,20*d,16*d,6*d);
        text(c,at.x,cy,String(mate.idx+1),11*d,'#a5fff6');
      }else{
        const x=clamp(at.x,17*d,this.W-17*d);
        const y=clamp(cy,17*d,this.H-17*d);
        if(Math.hypot(x-a.x,y-a.y)>40*d)this.receiverCue={x,y,n:mate.idx+1,a:Math.atan2(cy-y,at.x-x)};
      }
    }
  }
  player(s,{p,t,x,y}){
    const c=this.ctx,u=this.unit,d=this.px;
    const control=t===this.seat&&p.idx===s.teams[t].controlled;
    const owner=s.ball.owner?.team===t&&s.ball.owner.idx===p.idx;
    const outside=x<5*d||y<6*d||x>this.W-7*d||y>this.H-6*d;
    if(outside&&control){
      const px=clamp(x,10*d,this.W-10*d),py=clamp(y,10*d,this.H-10*d);
      c.save();c.translate(px,py);c.rotate(Math.atan2(y-py,x-px));
      c.fillStyle='#ffeb7a';c.beginPath();c.moveTo(9*d,0);c.lineTo(-6*d,6*d);c.lineTo(-6*d,-6*d);c.closePath();c.fill();c.restore();
    }
    if(x< -u*22||x>this.W+22*u||y< -u*20||y>this.H+32*u)return;
    const speed=Math.hypot(p.vx,p.vy);
    const dirX=this.angle*(this.wide?-p.dirY:p.dirX),dirY=this.angle*(this.wide?p.dirX:p.dirY);
    const dir=facing(dirX,dirY);
    const moving=!this.calm&&speed>24;
    const stride=moving?Math.floor((s.tick+p.idx*2)/5)%4:0;
    const picture=sprite(t,p.idx,dir,stride);
    oval(c,x+2*u,y+2*u,11*u,4.7*u,'#06192967');
    if(control||owner){
      const radius=control?14:12;
      oval(c,x,y,radius*u,radius*u*.47,'#14263658');
      c.lineWidth=d*1.8;c.strokeStyle=control?'#fff475':colors[t];c.stroke();
    }
    if(owner&&t===this.seat&&this.keeperTime!=null){
      c.beginPath();c.ellipse(x,y,20*u,10*u,0,-Math.PI/2,(this.keeperTime*60/KEEPER_HOLD_MAX-.25)*Math.PI*2);
      c.strokeStyle=this.keeperTime<1.5?'#ffb18c':'#7fffe7';c.lineWidth=2.2*d;c.stroke();
    }
    const charging=p.charging&&p.charge;
    const dive=p.idx===0&&s.recentSave?.team===t&&s.tick-s.recentSave.tick<22;
    const justKicked=s.lastKick?.team===t&&s.lastKick.i===p.idx&&s.tick-s.lastKick.tick<11;
    c.save();c.translate(Math.round(x),Math.round(y-10*u));
    if(p.down||p.slide||dive){
      const tilt=(dirX>0?1:-1)*(dive?1.21:1.44);
      c.translate(0,6*u);c.rotate(tilt);if(p.down)c.globalAlpha=.63;
      if(p.slide&&!this.calm){
        c.fillStyle='#e9f7b683';for(let j=0;j<4;j++)c.fillRect(u*(-9+j*5),u*(14+(s.tick+j*3)%11),u*3,u*4);
      }
    }else if(justKicked)c.rotate(dirX*.32);
    c.drawImage(picture,-12*u,-16*u,24*u,29*u);c.restore();
    if(control){
      const cy=charging?y-41*u:y-32*u;
      c.beginPath();c.moveTo(x,cy+4*u);c.lineTo(x-u*6,cy-u*3);c.lineTo(x+u*6,cy-u*3);c.closePath();
      c.fillStyle='#fff577';c.strokeStyle='#1c3159';c.lineWidth=1.4*d;c.fill();c.stroke();
    }
    if(charging){
      const w=u*44;
      panel(c,x-w/2,y-u*35,w,u*7,2*u);
      panel(c,x-w/2+2*u,y-u*33,(w-u*4)*p.charge/CHARGE_MAX,u*3,u,p.charge>21?'#ffe581':'#88fff0');
    }
  }
  ball(s){
    const c=this.ctx,b=s.ball,d=this.px,u=this.unit,r=Math.max(4.9*d,u*6.1);
    const a=this.toScreen(b.x,b.y),x=a.x,y=a.y-b.z*this.z*.64;
    if(!this.calm&&s.phase==='play'&&!b.owner&&Math.hypot(b.vx,b.vy)>216){
      const back=this.toScreen(b.x-b.vx*.067,b.y-b.vy*.067);
      const lift=Math.max(0,b.z-b.vz*.066)*this.z*.64;
      const g=c.createLinearGradient(x,y,back.x,back.y-lift);
      g.addColorStop(0,s.lastKick?.shot?'#ffeb8bd5':'#efffffd3');g.addColorStop(1,'#fff0');
      line(c,x,y,back.x,back.y-lift,r*1.44,g);
    }
    oval(c,x+u,a.y+2*u,r*1.25,r*.58,'#0c283389');
    if(b.z>11)line(c,x,a.y,x,y,d,'#ffffff88');
    drawBall(c,x,y,r,this.calm?0:(b.x+b.y)*.061);
  }


  radar(s){
    const d=this.px,c=this.ctx;
    const scale=clamp(Math.min(this.W,this.H)/d*.15,43,67)*d/640;
    const w=scale*(this.wide?1000:640),h=scale*(this.wide?640:1000);
    const x=this.W-w-10*d,y=10*d;
    const overlaps=(at,pad)=>at&&at.x>x-17*d&&at.x<x+w+17*d&&at.y>y-17*d&&at.y<y+h+pad;
    const playerNear=p=>p&&overlaps(this.toScreen(p.x,p.y),30*this.unit+17*d);
    const team=s.teams[this.seat],receiver=this.hint?.receiver;
    const b=this.toScreen(s.ball.x,s.ball.y);
    c.save();
    // A receiver inside the field has an overhead number, while receiverCue
    // is only drawn off-screen. Leave both visible, including on short phones.
    if(overlaps(b,25*d+s.ball.z*this.z*.64)||overlaps(this.receiverCue,16*d)||
        playerNear(team.players[team.controlled])||(receiver!=null&&playerNear(team.players[receiver]))||
        (this.hint?.target&&overlaps(this.toScreen(this.hint.target.x,this.hint.target.y),15*d)))c.globalAlpha=.15;
    panel(c,x-5*d,y-5*d,w+10*d,h+10*d,6*d,'#0b2038ba');
    c.strokeStyle='#ddfaff81';c.lineWidth=d;c.strokeRect(x,y,w,h);
    if(this.wide)line(c,x+w/2,y,x+w/2,y+h,d,'#ffffff44');
    else line(c,x,y+h/2,x+w,y+h/2,d,'#ffffff44');
    const dot=(p,r,tint)=>{
      const u=(p.x-F.cx)*scale*this.angle,v=(p.y-F.cy)*scale*this.angle;
      oval(c,x+w/2+(this.wide?-v:u),y+h/2+(this.wide?u:v),r*d,r*d,tint);
    };
    for(const t of s.teams)for(const p of t.players){
      const mine=t.index===this.seat&&p.idx===t.controlled;
      if(t.index===this.seat&&p.idx===this.hint?.receiver){
        dot(p,4.1,'#9cffee');dot(p,3,'#102e48');
      }
      dot(p,mine?2.6:1.48,mine?'#ffea71':colors[t.index]);
    }
    dot(s.ball,2.25,'#fff');c.restore();
  }
  status(s,info){
    const c=this.ctx,d=this.px,who=s.phase==='restart'?s.restartTeam:s.kickoffTeam;
    const title=s.phase==='kickoff'?(who===this.seat?'我方开球':'对方开球'):
      s.phase==='restart'?s.message+' · '+(who===this.seat?'我方':'对方'):
      s.phase==='goal'?((s.lastGoal?.own?'乌龙球':s.lastGoalTeam===this.seat?'我方进球':'对方进球')+'  '+s.score.join(' : ')):
      s.phase==='halftime'?'中场交换场地':s.phase==='fulltime'?'终场  '+s.score.join(' : '):'';
    const z=clamp(Math.min(this.W/350,this.H/290),d*.81,d*1.35);
    if(title){
      if(s.phase==='goal'&&!this.calm){
        const t=s.tick-s.lastGoal.tick;
        for(let j=0;j<48;j++){
          const x=((j*119+15)%503)/503*this.W;
          const y=(t*2.5-j*3)*z;
          c.fillStyle=['#fff282','#97fff0','#ff9d8f','#8fbbfe'][j%4];
          c.fillRect(x+Math.sin((t-j)*.1)*13*z,y,6*z,9*z);
        }
      }
      const mid=this.W/2,cy=this.H*.267;
      panel(c,mid-99*z,cy-20*z,198*z,40*z,10*z);
      text(c,mid,cy,title,18*z,'#fff1a6',180*z);
    }
    if(info.replay){
      panel(c,7*d,6*d,90*d,26*d,7*d);
      text(c,52*d,19*d,s.score.join('  :  '),14*d,'#fff8d7');
    }
  }
}
