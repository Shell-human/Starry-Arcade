// Articulated vector players, drawn at the display scale. Legs, reach and
// follow-through use simulation time, so stepping backwards is deterministic.
const tau=Math.PI*2;
const kit=[
  {dark:'#0b2861',mid:'#1466da',bright:'#67e4ff',skin:'#ffc891',shadow:'#bd714e',hair:'#372835'},
  {dark:'#792239',mid:'#eb4450',bright:'#ffb377',skin:'#d98e55',shadow:'#823f35',hair:'#2b1e2a'}
];
function oval(c,x,y,w,h,col,rot=0){
  c.beginPath();c.ellipse(x,y,w,h,rot,0,tau);c.fillStyle=col;c.fill();
}
function bar(c,a,b,x,y,r,col){
  c.beginPath();c.moveTo(a,b);c.lineTo(x,y);c.lineWidth=r;c.strokeStyle=col;c.stroke();
}
function racquet(c,x,y,tilt,col){
  c.save();c.translate(x,y);c.rotate(tilt);
  bar(c,0,3,0,-11,3.6,'#142537');bar(c,0,3,0,-6,2,'#ffffee');
  for(const side of [-1,1])bar(c,0,-8,side*4,-14,2,col);
  oval(c,0,-21,7,9,'#18486c8c');
  c.strokeStyle='#102b40';c.lineWidth=4.5;c.stroke();
  c.strokeStyle=col;c.lineWidth=2.5;c.stroke();
  for(const j of [-3,0,3]){
    bar(c,j,-28,j,-14,1,'#f1ffffde');
    bar(c,-5,j-21,5,j-21,1,'#f1ffffcf');
  }
  c.restore();
}
export function athlete(c,{p,x,y,z,tick,horizontal,near,calm,toward,side}){
  const k=kit[p.index],edge='#15213a';
  const velocity=Math.min(1,Math.hypot(p.vx,p.vy)/200);
  const step=calm?0:Math.sin(tick*.32)*velocity;
  const age=tick-p.hitAt;
  const swing=age<19?Math.max(0,1-age/19):0;
  const wind=p.charging?Math.min(1,p.charge/30):p.tossing?.92:0;
  const direction=horizontal?(near?1:-1):(age<19?p.swingSide*side:1);
  const follow=calm?swing*.3:swing;
  c.save();c.translate(x,y);c.scale(z,z);
  c.lineCap=c.lineJoin='round';
  oval(c,2,3,19,6.8,'#09273865');oval(c,9,4,16,5,'#061c282f',.6);
  c.scale(direction,1);
  const stride=horizontal?step*9:step*4;
  const bob=calm?0:Math.abs(step)*2.4;
  for(const j of [-1,1]){
    const footX=j*(6+stride),footY=j*step*5;
    bar(c,4*j,-18,footX,footY-3,9,edge);
    bar(c,4*j,-18,footX,footY-3,6,j<0?k.shadow:k.skin);
    bar(c,footX*.92,footY-7,footX,footY-1,6,'#e8f6fc');
    oval(c,footX+1,footY,6.6,3.9,edge);oval(c,footX+1,footY-1.2,5.4,2.8,'#f4fbff');
  }
  c.translate(step*.65,-bob);
  const lean=calm?0:(horizontal?velocity*.12:-toward*.09)+follow*.17-wind*.17;
  c.rotate(lean);
  // The tossing arm and a split-stance grip.
  const high=p.tossing||age<12&&p.serveAction;
  const free=-14-(high?3:2.7*step),freeY=high?-47:-20-step*5;
  bar(c,-7,-29,free,freeY,8,edge);bar(c,-7,-29,free,freeY,5,k.skin);
  oval(c,free,freeY,3.4,3.7,k.skin);
  bar(c,-6,-15,6,-15,11,edge);bar(c,-6,-16,6,-16,8,'#e9f3ff');
  bar(c,-4,-15,4,-15,3,k.dark);
  const cloth=c.createLinearGradient(-11,-26,11,-24);
  cloth.addColorStop(0,k.dark);cloth.addColorStop(.45,k.mid);cloth.addColorStop(1,k.bright);
  c.beginPath();c.roundRect(-11,-34,22,20,6);c.fillStyle=cloth;c.fill();c.strokeStyle=edge;c.lineWidth=2.6;c.stroke();
  bar(c,-8,-25,7,-29,2.4,'#ffffffa6');bar(c,-8,-18,-7,-29,2.5,k.bright);
  const turn=wind*-.54+follow*1.38;
  const hx=15-wind*5+follow*8,hy=-21-wind*3-follow*14;
  bar(c,7,-29,hx,hy,9,edge);bar(c,7,-29,hx,hy,6,k.skin);bar(c,7,-29,10,-27,8,k.mid);
  racquet(c,hx,hy,.72+turn,k.bright);
  oval(c,hx,hy,3.9,3.9,k.skin);bar(c,hx-5,hy-1,hx-3,hy-1,4,'#fff');
  if(p.index===1){
    oval(c,-10,-42,6,8,k.hair,.3);oval(c,-11,-36,4,7,k.hair,.3);
    oval(c,-9,-44,3,3,k.bright);
  }
  oval(c,0,-42,12,13,edge);
  oval(c,0,-42,10.5,11.6,k.skin);
  oval(c,-1,-47,11.3,7.7,k.hair);
  if(near&&!horizontal){
    oval(c,0,-42,10.6,10.5,k.hair);
    bar(c,-9,-44,9,-44,4.6,'#f9fff6');
    bar(c,-9,-42,9,-42,2,k.bright);
  }else{
    const r=horizontal?3:0;
    for(const j of [-1,1])oval(c,j*4+r,-39,1.55,2.5,edge);
    bar(c,-9,-45,10,-45,5.5,'#ffffef');bar(c,-9,-43,10,-43,2,k.bright);
    if(!p.index)bar(c,2,-43,13,-43,3.8,k.bright);
  }
  c.restore();
}
