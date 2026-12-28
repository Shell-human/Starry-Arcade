// Original twenty-four pixel athletes. Outlines and shirt shading are baked
// once. Sprites can be used at pitch and shootout scales without reallocation.
import {kitFor} from '../constants.js';
const surfaces=new Map();
function shade(color,n){
  const value=parseInt(color.slice(1),16);
  return 'rgb('+[16,8,0].map(s=>Math.max(0,Math.min(255,((value>>s)&255)+n))).join(',')+')';
}
function character(team,i,dir,stride){
  const canvas=document.createElement('canvas');canvas.width=24;canvas.height=29;
  const c=canvas.getContext('2d'),tone=kitFor(team,i);
  const [shirt,light,dark,shorts,sock]=i===0?(team?['#63e999','#b0ffdb','#20875a','#163f42','#84f7aa']:
    ['#ffd951','#fff193','#bc6829','#2b2b47','#ffe686']):
    team?['#ef3f52','#ff9681','#a41e45','#661d3c','#fff0da']:['#2368e1','#77dafa','#1b3985','#12265b','#e8fbff'];
  const skin=tone.skin,hair=tone.hair,skinD=shade(skin,-42),edge='#0b162a';
  const r=(x,y,w,h,v)=>{c.fillStyle=v;c.fillRect(x,y,w,h)};
  const side=dir==='right'||dir==='left',back=dir==='up',mirror=dir==='left';
  const bob=stride===1||stride===3;
  c.save();if(mirror){c.translate(24,0);c.scale(-1,1)}
  const step=stride===1?1:stride===3?-1:0;
  // Boots and socks. A stepping knee is one pixel higher.
  for(const k of [-1,1]){
    const x=side?10+k*(3+step*2):10+k*3;
    const y=side?(step*k>0?20:19):19+step*k;
    r(x,y,4,5,skinD);r(x+1,y,3,3,skin);r(x,y+3,4,3,sock);r(x,y+3,4,1,light);
    r(x+(side?0:k<0?-1:0),y+5,5,2,edge);r(x+1,y+5,3,1,'#547080');
  }
  if(bob)c.translate(0,-1);
  r(7,16,10,4,shorts);r(7,16,10,1,light);r(8,18,3,1,dark);
  r(8,19,3,2,shorts);r(13,19,3,2,shorts);
  r(11,9,4,4,skinD);
  function arm(k){
    const x=side&&k===1?15+step:10+6*k,y=12+k*step;
    r(x,y,4,5,k<0?dark:shirt);r(x,y+3,4,1,light);
    r(x,y+4,4,3,skinD);r(x+1,y+4,3,2,skin);
    if(!i)r(x,y+5,4,3,'#f0ffff');
  }
  arm(side?1:-1);
  r(7,10,10,7,dark);r(8,11,9,5,shirt);
  r(8,10,8,1,light);r(8,11,2,5,light);r(8,16,9,1,dark);
  r(11,10,2,2,'#e9feff');
  if(!side){
    if(back){r(11,12,3,1,sock);r(12,13,2,3,sock)}
    else r(14,12,2,2,'#ffe476');
  }
  if(side){
    r(8,11,4,4,dark);r(8,11,3,1,light);
    r(8-step,14,4,4,skinD);r(9-step,14,3,3,skin);
    if(!i)r(8-step,16,4,3,'#e5f8ff');
  }else arm(1);
  r(8,3,9,7,skinD);r(9,4,8,5,skin);
  r(7,6,2,2,skin);r(16,6,2,2,skin);
  r(7,2,10,4,hair);r(8,1,8,2,hair);r(6,3,2,4,hair);
  r(8,2,5,1,shade(hair,32));r(9,1,3,1,shade(hair,23));
  if(i%3===2)r(14,1,3,3,shade(hair,10));
  if(back){
    r(7,5,10,3,hair);r(9,8,6,1,hair);r(13,6,3,1,shade(hair,20));
  }else if(side){
    r(7,5,4,3,hair);r(16,5,2,1,hair);r(15,6,1,2,edge);r(17,7,2,1,skin);
    r(8,7,2,1,skinD);
  }else{
    r(8,5,1,2,hair);r(16,5,1,2,hair);r(10,6,1,2,edge);r(14,6,1,2,edge);
  }
  if(i%4===1||i===0){r(7,4,10,1,light);r(9,4,5,1,'#f7fbff')}
  c.restore();
  const out=document.createElement('canvas');out.width=24;out.height=29;
  const g=out.getContext('2d');
  for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]])g.drawImage(canvas,x,y);
  g.globalCompositeOperation='source-in';g.fillStyle=edge;g.fillRect(0,0,24,29);
  g.globalCompositeOperation='source-over';g.drawImage(canvas,0,0);
  return out;
}
export function sprite(team,i,dir='down',frame=0){
  const key=team*100+i+'-'+dir+'-'+frame;
  if(!surfaces.has(key))surfaces.set(key,character(team,i,dir,frame));
  return surfaces.get(key);
}
export function facing(x,y){
  if(Math.abs(x)>=Math.abs(y)*.9)return x<0?'left':'right';
  return y<0?'up':'down';
}
export function drawBall(c,x,y,r,spin=0){
  c.save();c.translate(x,y);c.rotate(spin);
  const unit=r/6;
  c.scale(unit,unit);
  const band=(w,y,h,col)=>{c.fillStyle=col;c.fillRect(-w/2,y,w,h)};
  band(14,-3,6,'#112436');band(12,-5,10,'#112436');band(9,-6,12,'#112436');band(6,-7,14,'#112436');
  band(12,-3,6,'#b9d4dd');band(10,-4,8,'#b9d4dd');band(8,-5,10,'#b9d4dd');band(6,-6,12,'#b9d4dd');
  band(8,-5,8,'#fff');band(5,-6,9,'#fff');band(12,-3,4,'#fff');
  band(4,-2,4,'#1b3040');
  c.fillStyle='#254454';c.fillRect(-5,-5,3,2);c.fillRect(2,-5,2,2);
  c.fillRect(-5,2,2,2);c.fillRect(3,2,2,3);
  c.restore();
}
