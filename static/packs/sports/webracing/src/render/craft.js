/* Miniatures for the six tables. Artwork is reusable at lobby and race scale. */
import {pointAt} from '../game/path.js';
import {CAR_PRESETS} from '../constants.js';
const tau=2*Math.PI;
const accents={breakfast:'#ff8c4a',pool:'#ffedb4',desk:'#fe9c72',garden:'#ffed82',neon:'#66f8f2',studio:'#ff9cde'};
const notes={
  breakfast:'木纹高架，牛奶渍会打滑。留意没有护栏的外沿。',
  garden:'草地会减速，湿滑弯道旁有花盆。',
  desk:'书桌上的连续发夹弯，可以靠外侧护栏稳定车身。',
  pool:'宽阔台呢带护栏，小心六个袋口。',
  neon:'最快的电路板赛道。护栏内有三座发光线圈。',
  studio:'水彩缎带上有湿颜料，折返弯需提前收油。'
};
export const circuitInfo=t=>notes[t.key];
function finish(c,ink,w){
  if(w){c.strokeStyle=ink;c.lineWidth=w;c.stroke()}
  else{c.fillStyle=ink;c.fill()}
}
export function box(c,x,y,w,h,r,ink,lw=0){
  c.beginPath();c.roundRect(x,y,w,h,r);finish(c,ink,lw);
}
function path(c,points,ink,w=0){
  c.beginPath();
  for(const p of points)c.lineTo(...p);
  if(!w)c.closePath();
  finish(c,ink,w);
}
export function dot(c,x,y,r,ink,w=0){
  c.beginPath();c.arc(x,y,r,0,tau);finish(c,ink,w);
}
function gradient(c,x,y,u,v,...stops){
  const d=c.createLinearGradient(x,y,u,v);
  stops.forEach((a,i)=>d.addColorStop(i/(stops.length-1),a));
  return d;
}
export function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function orbit(c,x,y,n,fn){
  c.save();c.translate(x,y);
  for(let i=0;i<n;i++){fn(i);c.rotate(tau/n)}
  c.restore();
}
function chip(c,x,y,w,h){
  c.save();c.translate(x,y);
  for(let i=10;i<w-4;i+=10)for(const yy of [-10,h-6])
    box(c,i,yy,5,18,1,'#a0a2e7');
  box(c,-3,0,w+6,h+4,12,'#080f2c');
  box(c,0,0,w,h,10,gradient(c,0,0,w,h,'#454284','#182c58','#151c3f'));
  box(c,6,6,w-12,h-12,7,'#9fd7ff53',2);
  dot(c,14,16,4,'#affff7');box(c,17,h-21,w*.33,6,2,'#a5baee75');
  for(let i=0;i<3;i++)box(c,w-20-i*9,h-29,4,15,1,'#67ebe5af');
  c.restore();
}
function poppy(c,x,y,r,color){
  c.save();c.translate(x,y);c.scale(r/30,r/30);
  orbit(c,0,0,7,()=>{c.beginPath();c.ellipse(0,17,9,16,0,0,tau);finish(c,color);box(c,-1,8,2,18,1,'#ffffff37')});
  dot(c,0,0,12,'#b54c2a');dot(c,0,-1,10,'#ffc05c');dot(c,-3,-4,4,'#fff2b9');c.restore();
}
function paintDisk(c,x,y,r,f){
  dot(c,x+3,y+6,r+4,'#25102080');dot(c,x,y,r+3,'#fadaae');dot(c,x,y,r,'#713148');
  dot(c,x,y,r*.91,f);dot(c,x-5,y-r*.32,r*.43,'#ffffff2e');
  dot(c,x-r*.3,y-r*.42,4,'#fffadfb8');
}
export function beneath(c,t){
  const {w,h}=t.world,key=t.key,accent=accents[key];
  let seed=key.charCodeAt(0)*67;
  const next=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  c.save();
  if(key==='neon'){
    c.fillStyle=gradient(c,0,0,w,h,'#18234a','#0c2746','#231a47');c.fillRect(0,0,w,h);
    for(let i=0;i<900;i++){
      const x=Math.round(w*next()/24)*24,y=Math.round(h*next()/24)*24;
      const d=24+Math.floor(next()*7)*24;
      const ink=i%5===0?'#db89ff70':'#38d1e451';
      path(c,[[x,y],[x+d,y],[x+d+48,y+48],[x+d+96,y+48]],ink,i%9===1?3:1.6);
      dot(c,x,y,4,ink);dot(c,x+d+96,y+48,3,ink);
    }
    for(let y=144;y<h;y+=490)for(let x=70;x<w;x+=470)chip(c,x,y,156,94);
    for(let i=0;i<48;i++)glow(c,w*next(),h*next(),180,i%2?'#e46dff36':'#49faff26');
  }else if(key==='garden'){
    c.fillStyle=gradient(c,0,0,w,h,'#182e30','#2b6642','#1a383d');c.fillRect(0,0,w,h);
    for(let i=0;i<9000;i++){
      const x=w*next(),y=h*next();
      c.beginPath();c.ellipse(x,y,2,5+next()*8,next()*3,0,tau);
      finish(c,i%3?'#c7f28b23':'#09272164');
    }
    for(let i=0;i<190;i++){
      poppy(c,w*next(),h*next(),8+24*next(),['#ffe9bc','#f98b78','#f7d264','#b79df3'][i%4]);
    }
  }else if(key==='studio'){
    c.fillStyle=gradient(c,0,0,w,h,'#4a3154','#775576','#553553');c.fillRect(0,0,w,h);
    for(let i=0;i<29;i++){
      c.save();c.translate(next()*w,next()*h);c.rotate(next()*4);
      const ink=['#cf93ff','#4ef3cc','#ec6f98','#ffdf62','#45b6f7'][i%5];
      for(let j=0;j<15;j++){
        const y=next()*54;
        path(c,[[next()*45,y],[155+next()*35,y-19],[240+next()*80,y-14]],ink+'45',next()*9);
      }
      for(let j=0;j<5;j++)dot(c,320+next()*70,next()*60,3+next()*8,ink+'97');
      c.restore();
    }
    for(let i=0;i<5;i++)for(let j=0;j<8;j++)paintDisk(c,85+j*305,98+i*322,42,['#f47572','#65cdef','#a994f5','#49dfaf','#efc153'][(j+i)%5]);
  }else if(key==='pool'){
    for(let j=0;j<3700;j++){
      c.fillStyle=j%2?'#022b321e':'#8fe7aa2d';c.fillRect(next()*w,next()*h,4,1);
    }
    for(let x=130;x<w;x+=213)for(const y of [31,h-31])dot(c,x,y,6,'#ffe2a9');
    for(let y=150;y<h;y+=170)for(const x of [31,w-31])dot(c,x,y,6,'#ffe2a9');
  }else{
    if(key==='breakfast'){
      c.fillStyle=gradient(c,0,0,w,h,'#884531','#66412e','#87412d');c.fillRect(0,0,w,h);
      for(let x=0;x<w;x+=94){c.fillStyle='#ffb77117';c.fillRect(x,0,44,h)}
      for(let y=0;y<h;y+=94){c.fillStyle='#ffe5ab21';c.fillRect(0,y,w,44)}
      for(let i=0;i<320;i++){
        const x=next()*w,y=next()*h;
        if(i%7){dot(c,x,y,2+next()*4,'#ffc96f8a');continue}
        const r=18+next()*30;
        dot(c,x+4,y+6,r,'#3816115c');dot(c,x,y,r,'#eb8629');dot(c,x,y,r*.91,'#ffefaf');
        orbit(c,x,y,9,()=>path(c,[[1,3],[-.24*r,.75*r],[.21*r,.75*r]],'#ffb638'));
        dot(c,x-3,y-2,3,'#ffffef');
      }
    }else{
      c.fillStyle=gradient(c,0,0,w,h,'#3b2630','#875034','#4b3031');c.fillRect(0,0,w,h);
      for(let x=120;x<w;x+=370){
        for(let y=78;y<h;y+=540){
          c.save();c.translate(x,y);c.rotate(next()*.53-.25);
          box(c,4,9,280,362,7,'#20132c6b');
          box(c,0,0,280,362,7,'#c0b8a3');
          for(let j=27;j<352;j+=20)path(c,[[9,j],[268,j]],'#617e9860',1.3);
          path(c,[[48,0],[48,362]],'#ba4e5bb3',1.9);
          for(let j=0;j<13;j++)dot(c,17,22+j*26,5,'#503b31');
          c.restore();
        }
      }
    }
    for(let y=0;y<h;y+=7){
      c.fillStyle=y%2?'#fff5e30a':'#0e0b1708';c.fillRect(0,y,w,2);
    }
  }
  c.fillStyle='#08192e34';c.fillRect(0,0,w,h);c.restore();
}
export function finishRoad(c,t){
  const neon=t.key==='neon',edge=t.width+t.shoulder;
  const accent=accents[t.key],line=t.theme.line;
  const len=t.path.total;
  c.save();c.lineJoin=c.lineCap='round';
  const trace=(shift,w,ink)=>{
    c.beginPath();
    for(let i=0;i<len;i+=8){
      const a=pointAt(t.path,i);
      c.lineTo(a.x-a.ty*shift,a.y+a.tx*shift);
    }
    c.closePath();finish(c,ink,w);
  };
  for(const sign of [-1,1]){
    trace(sign*t.width*.54,12,'#08172a13');
    trace(sign*(t.width-4),3,'#130e2e36');
    trace(sign*(edge-4),3,neon?'#80ecf8':'#ffedcb62');
    if(neon){
      c.shadowColor=sign>0?'#55fef8':'#e882ff';c.shadowBlur=17;
      trace(sign*(t.width+3),7,c.shadowColor);c.shadowBlur=0;
      trace(sign*(t.width+3),2.5,'#f2ffff');
    }else{
      c.setLineDash([20,20]);trace(sign*(t.width+1),5,t.key==='pool'?'#ffe59c':'#e5594a');c.setLineDash([]);
    }
    if(t.key==='studio'){
      c.setLineDash([3,9]);trace(sign*(edge-12),4,'#ffedba');c.setLineDash([]);
    }
  }
  for(let j=0;j<len;j+=104){
    const a=pointAt(t.path,j);
    c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(a.ty,a.tx));
    for(const s of [1,-1]){
      const y=s*(edge-10);
      if(j%208===0&&neon)glow(c,0,y,22,'#78f9ffac');
      if(t.key==='garden'){dot(c,0,y,4,'#a5d669');dot(c,3,y,3,'#52a857')}
      else{dot(c,0,y,4,'#09213bb7');dot(c,-1,y-1,2,neon?'#fff4fe':'#ffe3b7c9')}
    }
    if(j%312===0&&j>0){
      for(const u of [-6,5])path(c,[[u-5,-9],[u+2,0],[u-5,9]],line+'ad',4.1);
    }
    c.restore();
  }
  const start=pointAt(t.path,0);
  c.translate(start.x,start.y);c.rotate(Math.atan2(start.ty,start.tx));
  for(const y of [-edge+11,edge-11]){
    box(c,-25,y-10,50,20,6,'#142038');box(c,-25,y-11,50,19,6,accent,1.7);
    for(let x=-15;x<20;x+=15)dot(c,x,y-1,4,accent);
  }
  c.restore();
}
export function minimap(c,t,x,y,w,h,cars=[],seat=-1){
  const k=Math.min((w-14)/t.world.w,(h-14)/t.world.h);
  const ox=x+(w-k*t.world.w)/2,oy=y+(h-k*t.world.h)/2;
  c.save();c.lineCap=c.lineJoin='round';
  box(c,x,y,w,h,10,'#081326db');box(c,x,y,w,h,10,'#c1f3ff45',1);
  c.beginPath();
  for(let j=0;j<t.path.count;j++)c.lineTo(ox+k*t.path.x[j],oy+k*t.path.y[j]);
  c.closePath();
  finish(c,'#63799f',Math.max(4.2,t.width*k*2.2));
  finish(c,accents[t.key],Math.max(1.25,t.width*k*1.5));
  if(!cars.length){
    const a=pointAt(t.path,t.path.total*.02);
    c.save();c.translate(ox+k*a.x,oy+k*a.y);c.rotate(Math.atan2(a.ty,a.tx));
    path(c,[[-14,-13],[14,0],[-14,13],[-7,0]],'#f0ffff');
    c.restore();
  }
  for(const car of cars.slice().sort((a,b)=>(a.index===seat)-(b.index===seat))){
    if(car.mode==='out')continue;
    c.save();
    if(car.ghost&&car.index!==seat)c.globalAlpha=.44;
    const x=ox+k*car.x,y=oy+k*car.y;
    if(car.index===seat){
      c.save();c.translate(x,y);c.rotate(car.angle);
      const arrow=[[7.8,0],[-4.1,-4.6],[-2.6,0],[-4.1,4.6],[7.8,0]];
      path(c,arrow,'#081322',4.1);path(c,arrow,'#fffce8',2.4);path(c,arrow,CAR_PRESETS[car.index].body);
      c.restore();
    }else{
      dot(c,x,y,3.7,'#06162a');
      dot(c,x,y,2.8,CAR_PRESETS[car.index].body);dot(c,x,y,2.8,'#fffff58a',.7);
    }
    c.restore();
  }
  c.restore();
}
export function preview(cv,t){
  minimap(cv.getContext('2d'),t,0,0,cv.width,cv.height);
}
export function star(c,tick,a,at,reduced){
  const age=480-(a.ready-tick);
  c.save();
  c.translate(at.x,at.y);
  const z=at.scale;
  c.scale(z,z);
  if(age<28){
    if(!reduced){
      c.globalAlpha*=1-age/28;dot(c,0,0,17+age,'#fffdbd',2);
      orbit(c,0,0,7,()=>box(c,2,10+age*1.32,2.5,7,1,'#fff8b4'));
    }
  }else{
    const v=reduced?1:.94+.064*Math.sin(tick*.125+a.x);
    c.scale(v,v);
    glow(c,0,0,19,'#ffd54c9a');
    dot(c,0,1,8.7,'#673326');dot(c,0,0,8.42,'#ffbb2f');
    dot(c,0,0,7.6,'#ab531c');dot(c,0,0,7.6,'#fff2ad',1.05);
    const pts=[];
    for(let j=0;j<10;j++){
      const r=j%2?3.3:7.3;
      pts.push([Math.sin(j*tau/10)*r,-Math.cos(j*tau/10)*r]);
    }
    path(c,pts,gradient(c,0,-6,0,6,'#ffffff','#ffdc50'));
  }
  c.restore();
}

export function dashboard(c,s,mine,ratio,reduced,watching,demand,wrong) {
  c.save();c.setTransform(ratio,0,0,ratio,0,0);
  const w=c.canvas.width/ratio,h=c.canvas.height/ratio;
  const small=Math.min(w,h)<330;
  const row=small?8:12;
  const size=small?Math.min(82,w*.29):Math.min(141,w*.238+8);
  const k=CAR_PRESETS[mine.index];
  const cyber=s.track.key==='neon';
  const panel=(x,y,a,b,r=10,tone='#07152be5')=>{
    box(c,x,y,a,b,r,tone);
    box(c,x+.5,y+.5,a-1,b-1,r,'#e6f6ff40',1);
  };
  const label=(str,x,y,sz,f,align='center')=>{
    c.textAlign=align;c.textBaseline='middle';c.font='820 '+sz+'px system-ui';
    c.fillStyle=f;c.fillText(str,x,y);
  };
  const alive=s.config.mode==='survival'?s.cars.filter(car=>!car.outAt).length:s.cars.length;
  const final=s.phase==='over';
  const value=final&&s.config.mode==='classic'&&!mine.crossing?'未冲线':
    final&&mine.entered===false?'未参赛':
    s.config.mode==='collect'?mine.stars+' ★':mine.place+' / '+alive;
  minimap(c,s.track,w-size-row,row,size,size*.65,s.cars,mine.index);
  panel(row,row,small?63:78,33);
  dot(c,row+15,row+16,6.1,k.body);dot(c,row+15,row+16,6.2,'#ffffffaa',1);
  label(value,row+(small?40:47),row+17,small?13:15,'#fffae7');
  const speed=Math.hypot(mine.vx,mine.vy)/340;
  const back=mine.vx*Math.cos(mine.angle)+mine.vy*Math.sin(mine.angle)<-3;
  const urgent=s.config.mode==='survival'?s.cutAt-s.tick:s.config.mode==='collect'?s.finishAt-s.tick:Infinity;
  const pulse=reduced?1:.84+.15*Math.sin(s.tick*.22);
  const sw=w<310?82:102;
  panel(row,h-41-row,sw,41);
  const status=watching?'观战':mine.mode==='falling'?'救援':mine.boost?'涡轮':mine.slip>.25?'尾流':
    back?'倒车':mine.braking?'制动':mine.surface==='slick'?'湿滑':mine.surface==='rough'?'减速带':'车速';
  label(status,row+9,h-26-row,11,'#d8e5fa','left');
  label(String(Math.round(speed*100))+'%',row+sw-9,h-row-26,sw<90?11:14,'#ffea9b','right');
  for(let i=0;i<13;i++){
    const ink=i<9?'#73f3dd':i<11?'#ffd876':'#ff846d';
    const bar=(sw-16)/13;
    box(c,row+9+bar*i,h-14-row,bar-1.6,5.6,1,i<speed*10.5?ink:'#7396b155');
  }
  // Physical steering readout and brake lamps reflect real input, independent
  // of the optional note at the top about the bend ahead.
  const a=w-row-22,b=h-row-22;
  dot(c,a,b,21,'#07162deb');dot(c,a,b,20,'#d9ffff47',1);
  c.save();c.translate(a,b);c.rotate(mine.steer*1.43);
  const active=Math.abs(mine.steer)>.08;
  const tone=active?'#6cffe6':'#d4e7fa';
  dot(c,0,0,13.6,tone,2.8);
  path(c,[[-12,-2],[0,0],[12,-2]],tone,2.7);
  path(c,[[0,0],[0,13]],tone,3);
  dot(c,0,0,4.2,tone);dot(c,0,0,2,cyber?'#7a4edc':'#184266');
  box(c,-2,-15.8,4,4.6,1,mine.braking?'#ff695f':'#ffc553');
  c.restore();

  const room=Math.max(61,w-2*(size+row+6));
  const tip=(word,ink,bg)=>{
    const width=Math.min(room, Math.max(68, Math.ceil(c.measureText(word).width)+32));
    panel((w-width)/2,row,width,32,10,bg);
    label(word,w*.5,row+16.3,small?12:14,ink);
  };
  if(s.phase==='countdown'){
    const left=Math.ceil(s.phaseTimer/60);
    const width=Math.min(124,room),x=w/2,y=row+width*.18;
    c.save();c.translate(x,y);c.scale(width/124,width/124);
    panel(-62,-22,124,44,13,'#081322ed');
    for(let i=0;i<3;i++){
      const xx=-37+i*37;
      dot(c,xx,0,15,'#4e2837');
      if(i<=3-left){
        glow(c,xx,0,23,'#ff77668c');dot(c,xx,0,11.5,'#ff6a58');dot(c,xx-3,-4,3.6,'#fff3d3');
      }
    }
    c.restore();
  }else if(urgent<=5*60&&s.phase==='race'){
    const last=s.config.mode==='survival'&&mine.place===alive&&!watching;
    c.globalAlpha=pulse;
    tip((last?'末位 ':s.config.mode==='survival'?'淘汰 ':'收官 ')+Math.max(0,Math.ceil(urgent/60)),
        '#fff8d5',last?'#b91e32f0':'#7e2939ee');
  }else if(!watching && mine.awaitRelease){
    tip('松开踏板','#fff7b4','#842833ec');
  }else if(wrong){
    tip('逆行','#fff0b9','#982c33ef');
  }else if(s.tick<213){
    tip('出发','#8cffe1','#063f3cec');
  }else if(demand!==null && Math.abs(demand)>.25 && mine.mode==='run'){
    const sharp=Math.abs(demand)>.72;
    tip((demand<0?'↶ 左':'↷ 右')+(sharp?'急弯':'弯'),sharp?'#ffdf89':'#fffcef','#101a34de');
  }
  c.restore();
}
