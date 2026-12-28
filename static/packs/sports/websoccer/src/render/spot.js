/** Front-on, pixel-art penalty view. Both players see the same left/right
 * posts. The kick target and the charge gauge are local to the shooter. */
import {clamp} from '../util.js';
import {MAX_CHARGE,keeperPose,strikeWindow,SWEET_MIN,SWEET_MAX,AIM_STEP,HAND_STEP} from '../game/penalty.js';
import {stadiums,stand} from './pitch.js';
import {sprite,drawBall} from './sprites.js';
const tau=2*Math.PI;
const blue='#85cfff',red='#ff9380';
export function text(c,x,y,msg,n,tint='#fff',max=900){
  c.fillStyle=tint;c.font='800 '+n+'px system-ui,"PingFang SC",sans-serif';
  c.textAlign='center';c.textBaseline='middle';c.fillText(msg,x,y,max);
}
export function panel(c,x,y,w,h,r,color='#081930df'){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
export function oval(c,x,y,w,h,tone){
  c.fillStyle=tone;c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill();
}
export function line(c,x,y,u,v,r,tone){
  c.strokeStyle=tone;c.lineWidth=r;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function layout(w,h){
  const wide=w>h*1.12;
  const gw=Math.min(w*(wide?.72:.846),h*1.27);
  const gh=gw*.338,gy=wide?h*.153:h*.263;
  return {gw,gh,gy,wide,cx:w/2,base:gy+gh,ballY:wide?h*.805:h*.78};
}

// Input and paint share the goal frame, including its landscape width cap.
export function spotTarget(canvas,x,kick){
  const {gw}=layout(canvas.width,canvas.height);
  const limit=kick?.96:.79;
  return {x:clamp((x-.5)*2*canvas.width/gw,-limit,limit),step:kick?AIM_STEP:HAND_STEP};
}

function backdrop(key,w,h) {
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d'),t=stadiums[key];
  const {gw,gh,gy,base,cx,ballY}=layout(w,h),x=cx-gw/2,z=gw/400;
  let seed=1794;
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Stepped skyline and floodlights, then banks of home and away fans.
  const sky=c.createLinearGradient(0,0,0,base);sky.addColorStop(0,t.sky);sky.addColorStop(1,t.light);
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  for(let i=0;i<w;i+=22*z){
    const height=(15+rng()*38)*z;
    c.fillStyle=t.deck+'72';c.fillRect(i,base*.55-height,32*z,height);
    for(let j=0;j<4;j++)if(rng()<.45){
      c.fillStyle='#ffdb93a6';c.fillRect(i+4*z,base*.55-height+7*j*z,6*z,3*z);
    }
  }
  for(const sign of [-1,1]){
    c.save();c.translate(sign<0?w*.08:w*.92,base*.3);c.scale(z,z);
    c.fillStyle='#1b354d';c.fillRect(-2,0,4,86);c.fillRect(-29,-16,58,21);
    c.shadowBlur=11*z;c.shadowColor=t.light;
    c.fillStyle='#fffeda';
    for(let i=0;i<5;i++)for(let j=0;j<2;j++)c.fillRect(-26+11*i,-13+8*j,8,6);
    c.restore();
  }
  const fieldY=base-gh*.22;
  c.save();c.translate(0,base*.44);c.scale(z,z);
  stand(c,w/z,(fieldY-base*.44)/z+2,t,rng);c.restore();
  c.fillStyle=t.deck;c.fillRect(0,fieldY-16*z,w,16*z);
  for(let i=0;i<w/(57*z);i++){
    c.fillStyle=i%2?t.flags:t.light;c.fillRect(i*57*z,fieldY-14*z,53*z,10*z);
    c.fillStyle=t.deck;c.fillRect((i*57+8)*z,fieldY-12*z,22*z,6*z);
  }
  c.fillStyle=t.turf[0];c.fillRect(0,fieldY,w,h);
  for(let i=0;i<6;i++){
    const y0=fieldY+(h-fieldY)*(i/6)**1.45;
    c.fillStyle=t.turf[i%2];c.fillRect(0,y0,w,h-y0);
  }
  for(let i=0;i<3200;i++){
    c.fillStyle=i%2?'#ffffff13':'#0c244e18';
    c.fillRect(rng()*w,fieldY+rng()*(h-fieldY),2*z,z);
  }
  line(c,0,base,w,base,z*4,'#ebfadb');
  const edgeY=base+(ballY-base)*.44;
  line(c,0,edgeY,w,edgeY,z*3,'#efffe0d0');
  for(const sign of [-1,1])line(c,cx+sign*.64*gw,base,cx+sign*.92*gw,edgeY,4*z,'#fff');
  oval(c,cx,ballY,14*z,5*z,'#fafde7');
  // The net bows away from the posts.
  const dx=gw*.043,dy=gh*.16;
  c.fillStyle='#132c42a9';c.fillRect(x,gy,gw,gh);
  c.fillStyle='#142c50a1';c.fillRect(x+dx,gy+dy,gw-2*dx,gh-dy*1.6);
  for(let i=0;i<=28;i++){
    const k=i/28;
    line(c,x+dx+k*(gw-2*dx),gy+dy,x+dx+k*(gw-2*dx),base-dy*.6,1.1*z,'#d5ecff8a');
    line(c,x+k*gw,gy,x+dx+k*(gw-2*dx),gy+dy,1*z,'#c9e1ee88');
  }
  for(let j=0;j<=8;j++){
    const y=gy+dy+(gh-dy*1.6)*j/8;
    line(c,x+dx,y,x+gw-dx,y,1.3*z,'#eef7ffa8');
    for(let i=0;i<2;i++)line(c,x+i*gw,gy+gh*j/8,x+i*gw+(i?-dx:dx),y,1*z,'#eefaefbb');
  }
  for(const i of [0,1]){
    const xx=x+gw*i;
    line(c,xx,gy,xx,base,10*z,'#102034');line(c,xx,gy,xx,base,6*z,'#ecffff');
  }
  line(c,x-4*z,gy,x+gw+4*z,gy,11*z,'#11263a');
  line(c,x-3*z,gy,x+gw+3*z,gy,6*z,'#efffff');
  return canvas;
}

function keeper(c,s,pose,cx,base,gw,gh,calm){
  const {x,z,dir,factor}=pose;
  const xx=cx+gw*x*.5,yy=base-z*gh;
  const scale=gh/47;
  oval(c,xx,base,gw*.087,gh*.05,'#092b37aa');
  c.save();c.translate(xx,yy);
  c.rotate(dir*factor*(calm?.7:1.21));c.scale(scale,scale);
  const team=1-s.shoot.team;
  c.drawImage(sprite(team,0),-12,-15);
  for(const k of [-1,1]){
    const lift=dir*k>=0&&(s.shoot.dive?.high||dir)?1:.3;
    line(c,k*6,0,k*12,-lift*7,5,'#162d38');line(c,k*6,0,k*12,-lift*7,3,'#ffcd88');
    c.fillStyle='#183044';c.fillRect(k*13-4,-lift*8-5,8,10);
    c.fillStyle='#f6ffff';c.fillRect(k*13-3,-lift*8-4,6,7);
  }
  c.restore();
}

function series(c,s,canvas,d){
  const h=canvas.height,w=canvas.width,pk=s.shoot;
  const row=Math.min(29*d,.115*h),cw=w/2;
  const a=Math.min(156*d,.47*w);
  for(const i of [0,1]){
    const x=i?w-a-5*d:5*d,y=6*d;
    panel(c,x,y,a,row,7*d);
    const tone=i?red:blue;
    const n=Math.min(13*d,row*.49);
    text(c,x+24*d,y+row*.54,(i?'红 ':'蓝 ')+pk.made[i],n,tone,a*.31);
    const slots=Math.max(3,...pk.attempts,Math.floor(pk.turn/2)+1);
    const gap=(a-52*d)/slots;
    for(let j=0;j<slots;j++){
      const value=pk.history[i][j],r=Math.min(gap*.37,5*d);
      const xx=x+46*d+gap*(j+.5),yy=y+row*.5;
      oval(c,xx,yy,r,r,value==='goal'?'#8cffd2':value?'#ff806e':'#2d4764');
      if(!value&&j===pk.attempts[i]&&pk.team===i&&s.phase!=='pk_result'&&s.phase!=='fulltime'){
        c.strokeStyle='#ffef9b';c.lineWidth=1.8*d;c.stroke();
      }
      if(value&&value!=='goal')line(c,xx-r*.55,yy+r*.55,xx+r*.55,yy-r*.55,1.5*d,'#5e2c31');
    }
  }
}

export function showKick(r,s,info){
  const c=r.ctx,canvas=r.canvas,w=canvas.width,h=canvas.height,d=r.px;
  const pk=s.shoot,{gw,gh,gy,base,cx,ballY,wide}=layout(w,h);
  const key=s.config.stadium;
  if(!r.net||r.net.width!==w||r.net.height!==h||r.netKey!==key){
    r.net=backdrop(key,w,h);r.netKey=key;
  }
  c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=false;c.drawImage(r.net,0,0);
  const mine=pk.team===r.seat,aiming=s.phase==='pk_aim';
  const pose=pk.pose||keeperPose(s),shot=pk.shot;
  keeper(c,s,pose,cx,base,gw,gh,info.reduced);
  const u=shot?clamp(shot.age/shot.flight,0,1):0;
  const kicking=shot&&shot.age<11;
  const run=shot?0:clamp((25-pk.charge)/25,0,1);
  const size=Math.min(gw*.26,h*.25);
  const x=cx-size*(.31+run*.25),y=ballY+size*(.12+run*.11);
  oval(c,x,y,size*.3,size*.064,'#0d333977');
  c.drawImage(sprite(pk.team,1+(Math.floor(pk.turn/2)+8)%10,'up',kicking?1:pk.charge?Math.floor(s.tick/5)%4:0),
    x-size*.414,y-size*.936,size*.828,size);
  r.strike='';
  if(aiming&&Number.isFinite(info.spot)){
    const pin=cx+info.spot*gw*.5,py=base+6*d;
    c.beginPath();c.moveTo(pin,py-5*d);c.lineTo(pin-6*d,py+2*d);c.lineTo(pin+6*d,py+2*d);c.closePath();
    c.fillStyle='#8cfff1';c.fill();c.lineWidth=d;c.strokeStyle='#062038';c.stroke();
  }
  if(mine&&aiming){
    const spread=strikeWindow(pk.charge,pk.high);
    if(pk.charge)r.strike=spread.z>1?'high':Math.abs(pk.aim)+spread.error>1?'wide':
      pk.charge>SWEET_MAX?'strong':pk.charge>=SWEET_MIN?'sweet':'weak';
    const xx=cx+pk.aim*gw*.5,yy=base-gh*(pk.charge?spread.z:.27);
    const aim=['high','wide','strong'].includes(r.strike)?'#ff8773':r.strike==='sweet'?'#64ffdc':'#ffea72';
    const rr=Math.max(d*9,gw*.033);
    const reach=spread.error*gw*.5;
    if(pk.charge&&reach>rr){
      line(c,xx-reach,yy,xx+reach,yy,3*d,'#101628c0');
      line(c,xx-reach,yy,xx+reach,yy,d,aim);
      for(const side of [-1,1])line(c,xx+side*reach,yy-4*d,xx+side*reach,yy+4*d,2*d,aim);
    }
    const v=pk.charge?1:.65;
    c.save();c.lineWidth=d*1.5;c.strokeStyle='#081b33';c.globalAlpha=v;
    oval(c,xx,yy,rr,rr,'#0e1b3675');c.stroke();c.lineWidth=d*2;c.strokeStyle=aim;c.stroke();
    for(let i=0;i<4;i++){
      const dx=Math.cos(i*Math.PI/2)*rr,dy=Math.sin(i*Math.PI/2)*rr;
      line(c,xx+dx*.46,yy+dy*.46,xx+dx*1.32,yy+dy*1.32,d*2,aim);
    }
    c.restore();
  }
  const z=shot?.z||0,f=u*(1.32-.32*u);
  const bx=cx+(shot?.x||0)*gw*.5*f;
  const by=ballY+(base-gh*z-ballY)*f-(shot?.high?38:19)*gw/400*Math.sin(Math.PI*f);
  const radius=gw*(.035-f*.016);
  oval(c,bx,ballY+(base-ballY)*f,radius*1.34,radius*.43,'#06192777');
  drawBall(c,bx,by,radius,info.reduced?0:u*7.6);
  if(aiming&&mine){
    const bar=Math.min(w*.45,185*d),yy=h-17*d;
    panel(c,cx-bar*.5-5*d,yy-5*d,bar+10*d,17*d,8*d);
    bandMeter(c,cx-bar*.5,yy,bar,7*d,pk.charge);
  }
  series(c,s,canvas,d);
  const label=s.phase==='pk_ready'?mine?'准备主罚':'准备守门':
    s.phase==='pk_result'?({goal:'进球！',save:'扑救成功',out:'偏出球门',time:'主罚超时'})[pk.outcome]:
    s.phase==='fulltime'?'点球 '+pk.made.join(' : '):'';
  if(label){
    const yy=base+(ballY-base)*.34,ww=Math.min(w*.62,d*166),hh=Math.min(36*d,h*.13);
    panel(c,cx-ww/2,yy-hh/2,ww,hh,10*d);
    text(c,cx,yy,label,Math.min(17*d,hh*.5),'#fff0aa');
  }
}
function bandMeter(c,x,y,w,h,p){
  for(const [a,b,col] of [[0,SWEET_MIN,'#789bd0'],[SWEET_MIN,SWEET_MAX,'#4ee6b0'],[SWEET_MAX,MAX_CHARGE,'#ef826c']]){
    c.fillStyle=col;c.fillRect(x+w*a/MAX_CHARGE,y,w*(b-a)/MAX_CHARGE,h);
  }
  c.fillStyle='#fffde6';c.fillRect(x+w*p/MAX_CHARGE-h*.26,y-h*.52,h*.52,h*2);
}
