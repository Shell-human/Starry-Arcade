/** Personal court camera. In a tall frame I am at the bottom, in a wide
 * frame I am on the left. Input and overlays use this very same transform. */
import {COURT as q,CHARGE_MAX,REACH,WORLD_W as W,WORLD_H as H,TOSS_APEX} from '../constants.js';
import {clamp} from '../util.js';
import {serviceBox} from '../game/state.js';
import {trajectory,aimPoint,contact} from '../game/flight.js';
import {paintedCourt} from './court.js';
import {athlete} from './sprites.js';
export {SURFACES,preview} from './court.js';
const tau=2*Math.PI;
const medal=['#5cbaff','#ff8772'];
const face='system-ui,"PingFang SC","Microsoft Yahei",sans-serif';
function oval(c,x,y,w,h,fill,stroke=null,width=1,tilt=0){
  c.beginPath();c.ellipse(x,y,w,h,tilt,0,tau);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
function band(c,x,y,w,h,r,color){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
export function pointLabel(s,i){
  const a=s.points[i],b=s.points[1-i];
  if(a>=3&&b>=3)return a===b?'40':a>b?'占先':'–';
  return String([0,15,30,40][Math.min(a,3)]);
}
function words(c,x,y,v,size,tint,max=Infinity){
  c.font=`800 ${size}px ${face}`;c.fillStyle=tint;c.textAlign='center';c.textBaseline='middle';
  if(Number.isFinite(max))c.fillText(v,x,y,max);else c.fillText(v,x,y);
}

export class Renderer {
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');this.seat=0;
    this.fit();
  }
  fit(){
    const {width:w,height:h,clientWidth}=this.canvas;
    this.px=clientWidth?w/clientWidth:1;
    this.wide=w>h*1.1;
    const x=(this.wide?h:w)/W,y=(this.wide?w:h)/H;
    const dir=this.seat===1?-1:1;
    const sx=dir*Math.min(x,1.29*y),sy=dir*Math.min(y,x*1.17);
    this.zoom=Math.min(Math.abs(sx),Math.abs(sy));
    this.actor=clamp(this.zoom,this.px*.42,this.px*1.17);
    const [a,b,k,d]=this.wide?[0,sx,-sy,0]:[sx,0,0,sy];
    this.m=[a,b,k,d,w/2-a*q.cx-k*q.cy,h/2-b*q.cx-d*q.cy];
    this.sign=dir;
  }
  toScreen(x,y){
    const [a,b,k,d,u,v]=this.m;return {x:a*x+k*y+u,y:b*x+d*y+v};
  }
  controls(mask){
    const x=+!!(mask&8)-!!(mask&4), y=+!!(mask&2)-!!(mask&1);
    const dx=(this.wide?y:x)*this.sign,dy=(this.wide?-x:y)*this.sign;
    return (mask&~15)|(dx<0?4:dx>0?8:0)|(dy<0?1:dy>0?2:0);
  }
  dispose(){this.image=null;this.key=null}
  draw(s,view={}){
    this.seat=view.seat===1?1:0;this.calm=!!view.reduced;
    this.fit();
    const c=this.ctx,w=this.canvas.width,h=this.canvas.height;
    c.setTransform(1,0,0,1,0,0);c.fillStyle='#0b2435';c.fillRect(0,0,w,h);
    if(!this.image||this.key!==s.config.court){
      this.key=s.config.court;this.image=paintedCourt(this.key);
    }
    c.save();c.setTransform(...this.m);
    c.imageSmoothingEnabled=true;
    c.drawImage(this.image,0,0,W,H);
    if(s.phase==='serve'){
      const box=serviceBox(s);
      c.fillStyle='#fff68932';c.fillRect(box.x0,box.y0,box.x1-box.x0,box.y1-box.y0);
      c.strokeStyle='#fffda3';c.lineWidth=3;c.setLineDash([9,7]);c.lineDashOffset=this.calm?0:-s.tick*.6;
      c.strokeRect(box.x0+5,box.y0+4,box.x1-box.x0-10,box.y1-box.y0-8);
    }
    c.restore();
    this.hints(s);
    const order=this.seat===0?[1,0]:[0,1];
    for(const i of order)this.player(s,s.players[i]);
    this.ball(s);
    if(view.replay||this.wide)this.badge(s);
    if(s.phase==='point'||s.phase==='over')this.call(s);
  }

  target(x,y,tone,scale=1,full=false){
    const c=this.ctx,z=this.actor*scale,w=z*17;
    c.save();c.lineCap='round';c.strokeStyle='#0a223d';c.lineWidth=6*z;
    oval(c,x,y,w,w*.75,'#0a23354d','#102d4590',6*z);
    if(!full)c.setLineDash([6*z,5*z]);
    oval(c,x,y,w,w*.75,null,tone,3*z);
    c.setLineDash([]);oval(c,x,y,3*z,3*z,tone);
    c.restore();
  }
  hints(s){
    const c=this.ctx,p=s.players[this.seat],z=this.actor;
    if(s.mark&&s.tick-s.mark.tick<33){
      const u=(s.tick-s.mark.tick)/33;
      const a=this.toScreen(s.mark.x,s.mark.y),r=z*(10+(this.calm?0:25*u));
      c.save();c.globalAlpha=1-u;
      oval(c,a.x,a.y,r,r*.71,null,s.mark.ok?'#ffffff':'#ff613c',z*4);
      oval(c,a.x,a.y,z*5,z*4,s.mark.ok?'#fffec5':'#ff785a');
      c.restore();
    }
    if(s.phase==='rally'&&s.ball.live&&s.lastHitter!==p.index){
      const predicted=trajectory(s,p);
      const at=predicted.landing;
      if(at&&at.n===1){
        const a=this.toScreen(at.x,at.y);
        const hue=at.inside?'#f7ff74':'#ff9979';
        this.target(a.x,a.y,hue,1.02);
        // The remaining arc contracts toward the first bounce over 0.6 s.
        if(!this.calm&&at.ticks<=36){
          const k=this.actor;
          c.save();c.lineWidth=3.3*k;c.strokeStyle=hue;
          c.beginPath();c.ellipse(a.x,a.y,23*k,17*k,0,-tau/4,tau*(at.ticks/36-.25));c.stroke();
          c.restore();
        }
      }
      if(predicted.target&&!p.assisted){
        const spot=this.toScreen(predicted.target.x,predicted.target.y);
        const from=this.toScreen(p.x,p.y),dx=spot.x-from.x,dy=spot.y-from.y;
        if(Math.hypot(dx,dy)>REACH*z){
          c.save();c.translate(from.x,from.y);c.rotate(Math.atan2(dy,dx));
          c.strokeStyle='#f9ffff';c.lineWidth=3*z;c.lineCap='round';
          for(const x of [34*z,44*z]){
            c.beginPath();c.moveTo(x,-6*z);c.lineTo(x+6*z,0);c.lineTo(x,6*z);c.stroke();
          }
          c.restore();
        }
        oval(c,spot.x,spot.y,7*z,4*z,'#fff5','#f7ffff',1.9*z);
      }
    }
    const serve=s.phase==='serve'&&s.server===p.index;
    if(serve||(s.phase==='rally'&&p.charging&&s.lastHitter!==p.index)){
      const avg=1-.72**Math.max(1,p.aimTicks);
      const aim=serve?{x:+!!(p.prevMask&8)-!!(p.prevMask&4),y:+!!(p.prevMask&2)-!!(p.prevMask&1)}:
        {x:p.aimX/avg,y:p.aimY/avg};
      const target=aimPoint(s,p.index,aim,serve?.85:p.charge/CHARGE_MAX,serve,p.lob);
      const point=this.toScreen(target.x,target.y);
      this.target(point.x,point.y,'#9cfff2',1.16,true);
    }
    if(!this.calm&&s.shot&&s.tick-s.shot.tick<13){
      const n=(s.tick-s.shot.tick)/13,a=this.toScreen(s.shot.x,s.shot.y);
      c.save();c.globalAlpha=1-n;c.lineCap='round';
      c.translate(a.x,a.y-this.lift(s.shot.z));
      const tint=s.shot.lob?'#d2c5ff':s.shot.power>.81?'#ffd67f':'#c1f4ff';
      for(let j=0;j<9;j++){
        const r=12+17*n;
        c.rotate(tau/9);c.beginPath();c.moveTo(r*z,0);c.lineTo((r+10)*z,0);c.strokeStyle=tint;c.lineWidth=3*z;c.stroke();
      }
      c.restore();
    }
  }

  player(s,p){
    const at=this.toScreen(p.x,p.y),c=this.ctx;
    const near=p.index===this.seat,z=this.actor;
    const can=contact(s,p)&&Math.hypot(p.x-s.ball.x,p.y-s.ball.y)<=REACH;
    const status=can?'#ffff8f':near?'#f8ffff':'#ffcfba';
    if(near||can){
      oval(c,at.x,at.y,z*25,z*10,'#0c1e3656','#0a233a83',6*z);
      oval(c,at.x,at.y,z*25,z*10,null,status,z*3);
    }
    const y=clamp(at.y,56*z,this.canvas.height-6*z);
    athlete(c,{p,x:at.x,y,z,tick:s.tick,horizontal:this.wide,near,calm:this.calm,toward:p.vx/240,side:this.sign});
    if(near){
      const y1=y+14*z;
      if(y1+7*z<this.canvas.height){
        c.fillStyle='#fff890';c.strokeStyle='#143154';c.lineWidth=1.8*z;
        c.beginPath();c.moveTo(at.x-7*z,y1+8*z);c.lineTo(at.x,y1);c.lineTo(at.x+7*z,y1+8*z);
        c.closePath();c.fill();c.stroke();
      }
    }
    if(p.charging||p.tossing){
      const toss=(s.tick-p.tossAt)/TOSS_APEX;
      const pct=p.tossing?clamp(1-Math.abs(1-toss),0,1):p.charge/CHARGE_MAX;
      const w=z*60,x=clamp(at.x-w/2,2,this.canvas.width-w-2);
      const yy=y<78*z?y+12*z:y-69*z;
      band(c,x-2*z,yy-2*z,w+4*z,11*z,5*z,'#0b1c35de');
      band(c,x,yy,Math.max(1,pct*w),7*z,4*z,pct>.84?'#ffe979':p.lob?'#d2baff':'#9dffdf');
    }
  }
  lift(value){
    return Math.min(99,value*.45,54+value*.09)*this.zoom;
  }
  ball(s){
    const b=s.ball,c=this.ctx,z=this.actor,px=this.px;
    const a=this.toScreen(b.x,b.y),h=this.lift(b.z);
    const r=clamp(z*(7.6+Math.min(2.4,b.z/75)),4.5*px,12*px);
    const x=clamp(a.x,r+1,this.canvas.width-r-1);
    const y=clamp(a.y-h,r+1,this.canvas.height-r-1);
    oval(c,a.x,a.y,r*1.32,r*.66,'#06213680');
    const me=s.players[this.seat],age=s.tick-me.tossAt;
    const tossing=s.phase==='serve'&&s.server===this.seat&&me.tossing;
    this.atApex=tossing&&Math.abs(age-TOSS_APEX)<=5;
    this.inReach=b.live&&contact(s,me)&&!me.cooldown&&Math.hypot(me.x-b.x,me.y-b.y)<=REACH;
    if(tossing){
      // Top of the arc marks the serve apex, independent of device density.
      const a=-Math.PI/2,k=clamp(age/TOSS_APEX,0,2),radius=r+8*px;
      const segment=(l,h,tint,width)=>{
        c.beginPath();c.arc(x,y,radius,a+l,a+h);c.lineWidth=width*px;c.strokeStyle=tint;c.stroke();
      };
      c.save();c.lineCap='round';
      segment(-2.3,2.3,'#0b183dcb',5.8);
      segment(-.35,.35,'#f7cf57',4.1);
      if(!this.calm){
        const cursor=2.3*(k-1);
        if(cursor<-.36)segment(-2.3,cursor,'#69eddf',2.8);
        else if(cursor>.36)segment(cursor,2.3,'#ff9271',2.8);
        oval(c,x+Math.cos(cursor+a)*radius,y+Math.sin(cursor+a)*radius,3*px,3*px,'#ffffff','#112742',1.2*px);
      }else if(this.atApex)segment(-.55,.55,'#ffffff',4);
      c.restore();
    }else if(this.inReach){
      oval(c,x,y,r+4.5*px,r+4.5*px,null,'#082439b8',3.7*px);
      oval(c,x,y,r+4.5*px,r+4.5*px,null,'#a2fff4',1.9*px);
    }
    if(h>r*2){
      c.save();c.setLineDash([2*px,3*px]);c.strokeStyle='#fff7';c.lineWidth=px;
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(x,y);c.stroke();c.restore();
    }
    if(s.phase==='rally'&&!this.calm&&b.live&&s.shot){
      const back=Math.min(.084,(s.tick-s.shot.tick)/60,s.bounces&&s.mark?(s.tick-s.mark.tick)/60:1);
      const t=this.toScreen(b.x-b.vx*back,b.y-b.vy*back),ty=t.y-this.lift(Math.max(0,b.z-b.vz*back));
      if(back>.008){
        const glow=c.createLinearGradient(t.x,ty,x,y);
        const tone=s.shot.lob?'#d1baff':s.shot.power>.86?'#ffda75':'#e8ffff';
        glow.addColorStop(0,tone+'00');glow.addColorStop(1,tone+'db');
        c.strokeStyle=glow;c.lineWidth=r*1.1;c.beginPath();c.moveTo(t.x,ty);c.lineTo(x,y);c.stroke();
      }
    }
    c.save();
    c.shadowColor='#d8f742aa';c.shadowBlur=r;
    oval(c,x,y,r,r,'#e9ff4e','#243f22',Math.max(1.4*z,1.2*px));
    c.shadowBlur=0;
    oval(c,x-r*.35,y-r*.37,r*.37,r*.24,'#ffffffd0',-.62);
    c.beginPath();c.arc(x+r*.89,y,r*.79,Math.PI*.65,Math.PI*1.27);
    c.strokeStyle='#fff';c.lineWidth=Math.max(1,z*1.2);c.stroke();
    c.restore();
  }


  badge(s){
    const c=this.ctx,z=this.px,w=this.canvas.width,h=this.canvas.height;
    // Don't cover a charging player, a lob or the opponent on a narrow phone.
    const traffic=[...s.players,s.ball].map(o=>this.toScreen(o.x,o.y));
    const open=(x1,x2)=>!traffic.some(p=>p.x>=x1-27*this.actor&&p.x<=x2+27*this.actor&&p.y<34*z+84*this.actor);
    const coop=s.config.mode==='rally',duel=s.points.every(n=>n>=3);
    const score=coop?'连拍 '+s.rally.current+' / '+s.config.goal:duel&&s.points[0]===s.points[1]?'平分':
      pointLabel(s,0)+'  :  '+pointLabel(s,1);
    const width=Math.min(w*.45,(coop?110:92)*z);
    if(open(0,width+6*z)){
      band(c,z*6,z*6,width,24*z,8*z,'#09213bdc');
      if(!coop){
        for(let i=0;i<2;i++)oval(c,6*z+(i?width-8*z:8*z),18*z,z*3,z*3,medal[i]);
      }
      words(c,z*6+width/2,z*18,score,12*z,'#fcfff1',width-(coop?10:24)*z);
    }
    const val=coop?'最佳 '+s.rally.best:s.phase==='serve'?'发球 '+Math.ceil(s.serveLeft/60)+'s':s.rallyLength+' 拍';
    const n=Math.min(78*z,w*.4);
    if(!open(w-n-6*z,w))return;
    band(c,w-n-z*6,z*6,n,24*z,8*z,'#09213bdc');
    words(c,w-n/2-z*6,z*18,val,12*z,s.phase==='serve'&&s.serveLeft<240?'#ffb088':'#fcfff1',n-10*z);
  }
  call(s){
    const c=this.ctx,w=this.canvas.width,h=this.canvas.height;
    const z=Math.min(this.px*1.3,w/204,h/164);
    const x=w/2,y=h/2;
    const coop=s.config.mode==='rally';
    const top=s.phase==='over'?s.message:s.pointWinner<0?s.message:s.pointWinner===this.seat?'我方得分':'对方得分';
    const bottom=coop?'最佳 '+s.rally.best+' 拍 · 目标 '+s.config.goal+' 拍':s.phase==='over'?'局分 '+s.games.join(' : '):
      s.pointWinner<0?'第二次发球':s.message+'  ·  '+pointLabel(s,0)+' : '+pointLabel(s,1);
    band(c,x-94*z,y-32*z,188*z,z*64,14*z,'#081c36ed');
    const col=s.pointWinner===-1?'#f8db88':medal[s.pointWinner];
    band(c,x-28*z,y-32*z,z*56,3*z,2*z,col);
    words(c,x,y-9*z,top,17*z,'#fffef4',162*z);
    words(c,x,y+13*z,bottom,12*z,'#c6edee',168*z);
  }
}
