// Pre-rendered court surfaces. World coordinates are shared with the rules.
// All decoration stays outside the lines used for a singles point.
import {COURT as q,ALLEY,SERVICE_D,WORLD_W as W,WORLD_H as H,SURFACES} from '../constants.js';
export {SURFACES};
const ink={
  hard:{deck:'#0c4965',edge:'#072740',shade:'#07243c',outer:'#197f9d',court:'#2c7dcc',light:'#5eb8e4',trim:'#65fff3',rail:'#2b78a1',row:'#174769',seats:['#639acc','#6ac3ce','#ffe297','#f59c90','#4190b6']},
  clay:{deck:'#714337',edge:'#372532',shade:'#4b2331',outer:'#b5654a',court:'#d87040',light:'#ffa96c',trim:'#ffdc89',rail:'#704032',row:'#744139',seats:['#cb7660','#f7b38b','#f9d57e','#b7a0aa','#56bbac']},
  grass:{deck:'#124037',edge:'#102e32',shade:'#083531',outer:'#298756',court:'#389d58',light:'#90c559',trim:'#f3ee92',rail:'#2b6355',row:'#275947',seats:['#99bb84','#8ab792','#efdc81','#f5a5a1','#ffffff']}
};
const tau=Math.PI*2;
function tint(c,x,y,w,h,top,bottom){
  const g=c.createLinearGradient(x,y,x+w,y+h);
  g.addColorStop(0,top);g.addColorStop(1,bottom);return g;
}
function panel(c,x,y,w,h,r,color){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
}
function line(c,x,y,X,Y,col,width){
  c.strokeStyle=col;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
}
function pot(c,x,y,rng,clay){
  c.save();c.translate(x,y);c.fillStyle='#041f3099';c.beginPath();c.ellipse(6,9,28,18,.52,0,tau);c.fill();
  for(let k=0;k<3;k++){
    for(let i=0;i<8;i++){
      c.rotate(tau/8+rng()*.47);
      c.fillStyle=['#0a3839','#197654','#5aa853'][k];c.beginPath();
      c.ellipse(2,12-k*2,4+rng()*4,11-k*2+rng()*5,.16,0,tau);c.fill();
      line(c,0,2,2,19-k*3,'#c2ea8c46',1.25);
    }
  }
  c.fillStyle=clay?'#fff0a5':'#91cb70';
  c.beginPath();c.arc(0,0,3,0,tau);c.fill();c.restore();
}
function shade(c,x,y,r,p){
  c.save();c.translate(x,y);
  c.fillStyle='#2416295e';c.beginPath();c.arc(7,11,r,0,tau);c.fill();
  for(let k=0;k<10;k++){
    const a=k*tau/10;
    c.beginPath();c.moveTo(0,0);c.arc(0,0,r,a,a+tau/10+.01);c.closePath();
    c.fillStyle=k%2===0?p.trim:'#fff9de';c.fill();
  }
  c.fillStyle='#402535';c.beginPath();c.arc(0,0,3,0,tau);c.fill();c.restore();
}

function gallery(c,p,key,rand){
  panel(c,0,0,W,29,4,p.edge);
  for(let row=0;row<2;row++){
    for(let i=0;i<39;i++){
      const x=8+15*i+(row%2)*7,y=row*13;
      if(x<40||x>W-40||Math.abs(x-W/2)<25)continue;
      const tone=p.seats[Math.floor(rand()*p.seats.length)];
      panel(c,x-5,y+3,11,12,3,p.row);
      if(rand()<.82){
        panel(c,x-4,y+2,9,10,3,tone);
        panel(c,x-3,y,7,6,3,['#a46b58','#dd976b','#f9cf9c'][Math.floor(rand()*3)]);
        panel(c,x-3,y-1,7,4,2,['#643947','#2c3041','#552f2b'][Math.floor(rand()*3)]);
      }
    }
  }
  panel(c,22,28,W-44,8,2,p.rail);panel(c,23,33,W-46,3,1,p.trim);
  // A paired chevron inlay along each short side.
  for(let k=0;k<2;k++){
    c.save();if(k){c.translate(W,0);c.scale(-1,1)}
    for(let i=0;i<4;i++){
      const x=133+i*13;
      line(c,x,45,x+6,51,p.trim+'73',3);line(c,x+6,51,x,57,p.trim+'73',3);
    }
    panel(c,4,52,10,H/2-95,5,p.edge);
    for(let j=0;j<3;j++)panel(c,6,90+j*117,5,72,2,p.trim+'cc');
    panel(c,23,238,24,118,5,p.shade+'85');
    panel(c,19,231,24,118,5,p.edge);
    for(let j=0;j<3;j++)panel(c,22+j*7,234,5,111,2,'#e2be8e');
    for(let j=0;j<2;j++)line(c,19,251+j*78,43,251+j*78,'#502e314d',3);
    if(key==='clay')shade(c,29,202,28,p);
    if(key==='hard'){
      c.shadowBlur=10;c.shadowColor=p.trim;
      for(let j=0;j<4;j++)panel(c,21,132+j*13,21,6,2,p.trim+'bd');
      c.shadowBlur=0;
    }
    pot(c,25,57,rand,key==='clay');pot(c,32,403,rand,false);
    if(key==='grass')pot(c,29,171,rand,false);
    c.restore();
  }
}

export function drawCourt(c,key='hard'){
  const p=ink[key]||ink.hard;
  let seed=19723;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  c.save();
  c.fillStyle=p.edge;c.fillRect(0,0,W,H);
  panel(c,2,4,W-4,H-8,21,tint(c,0,0,W,H,p.deck,p.edge));
  panel(c,34,40,W-68,H-80,20,p.shade);
  panel(c,42,42,W-84,H-84,16,tint(c,0,0,W,H,p.outer,p.deck));
  const left=q.left-ALLEY,right=q.right+ALLEY;
  const wide=right-left,len=q.bottom-q.top;
  c.fillStyle=tint(c,left,q.top,wide,len,p.court,p.light);
  c.fillRect(left,q.top,wide,len);
  c.fillStyle=p.shade+'38';c.fillRect(left,q.top,ALLEY,len);c.fillRect(q.right,q.top,ALLEY,len);
  if(key==='grass'){
    for(let i=0;i<9;i++){
      c.fillStyle=i%2?'#27511520':'#e9ff9c18';
      c.fillRect(42,q.top+i*len/9,W-84,len/9);
    }
  }else{
    c.fillStyle='#ffecc020';
    c.fillRect(q.left,q.cy-SERVICE_D,q.right-q.left,SERVICE_D*2);
  }
  const amount=key==='clay'?16500:key==='grass'?8400:4200;
  for(let i=0;i<amount;i++){
    c.fillStyle=rand()<.47?'#fbf8ce1f':p.shade+'18';
    c.fillRect(44+rand()*(W-88),48+rand()*(H-96),key==='grass'?.9:rand()*2+1,key==='grass'?4:rand()*2+1);
  }
  if(key==='clay'){
    c.strokeStyle='#ffce9340';c.lineWidth=1.2;
    for(let j=0;j<47;j++){
      c.beginPath();c.arc(q.cx+(rand()-.5)*340,(j%2?q.bottom:q.top)+(rand()-.5)*62,15+rand()*71,.8,1+rand());c.stroke();
    }
  }
  // Soft directional sun across the apron. Net shadow lies on the floor.
  const wash=c.createLinearGradient(23,54,W,H);
  wash.addColorStop(0,'#ffeec32e');wash.addColorStop(.32,'#ffffff08');wash.addColorStop(.8,'#051d3b12');wash.addColorStop(1,'#04152530');
  c.fillStyle=wash;c.fillRect(0,0,W,H);
  for(const pass of [0,1]){
    const width=pass?3.4:6,color=pass?'#fffdf3':p.shade+'46';
    c.strokeStyle=color;c.lineWidth=width;c.strokeRect(left,q.top,wide,len);
    for(const x of [q.left,q.right])line(c,x,q.top,x,q.bottom,color,width);
    for(const s of [-1,1]){
      const y=q.cy+s*SERVICE_D,end=s===-1?q.top:q.bottom;
      line(c,q.left,y,q.right,y,color,width);
      line(c,q.cx,end,q.cx,end-s*14,color,width);
    }
    line(c,q.cx,q.cy-SERVICE_D,q.cx,q.cy+SERVICE_D,color,width);
  }
  for(let j=0;j<2;j++){
    c.save();if(j){c.translate(W,H);c.rotate(Math.PI)}
    gallery(c,p,key,rand);
    c.restore();
  }
  const x0=left-19,x1=right+19;
  line(c,x0+7,q.cy+10,x1+7,q.cy+10,'#0717293d',15);
  c.fillStyle='#07192db0';c.fillRect(x0,q.cy-14,x1-x0,16);
  for(let x=x0;x<=x1;x+=6)line(c,x,q.cy-14,x,q.cy+2,'#e3f6f870',1);
  for(let y=q.cy-14;y<=q.cy+2;y+=5)line(c,x0,y,x1,y,'#f6f9f962',1);
  line(c,x0,q.cy-14,x1,q.cy-14,'#fffbf3',4);
  for(const x of [x0,x1]){
    panel(c,x-6,q.cy-22,12,32,3,p.edge);panel(c,x-5,q.cy-22,10,8,2,'#fff');
  }
  c.restore();
}
export function paintedCourt(key,d=2){
  const image=document.createElement('canvas');image.width=W*d;image.height=H*d;
  const c=image.getContext('2d');c.scale(d,d);drawCourt(c,key);return image;
}
export function preview(cv,key){
  const c=cv.getContext('2d');c.save();c.translate(cv.width,0);c.rotate(Math.PI/2);c.scale(cv.height/W,cv.width/H);
  drawCourt(c,key);c.restore();
}
