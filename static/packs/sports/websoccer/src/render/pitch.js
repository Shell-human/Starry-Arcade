import {
  ARC_R, CENTER_R, CORNER_R, FIELD, FIELD_H, FIELD_W, GOAL_DEPTH, GOAL_W,
  PEN_D, PEN_SPOT, PEN_W, SIX_D, SIX_W, WORLD_H, WORLD_W,
} from '../constants.js';

// The pitch never changes, so we draw it once onto an offscreen canvas and then
// only blit the visible part.

export const stadiums={
  day:{label:'青柠午后',turf:['#359350','#3ea357'],deck:'#174b50',light:'#e9ffab',flags:'#e8ff69',sky:'#77c9e7',shadow:'#094833'},
  night:{label:'蓝调夜场',turf:['#207564','#238770'],deck:'#0f2353',light:'#82f5fc',flags:'#92ffdd',sky:'#16346d',shadow:'#091c45'},
  dusk:{label:'海滨落霞',turf:['#498447','#559555'],deck:'#553649',light:'#ffc688',flags:'#ffd279',sky:'#f0a368',shadow:'#42273c'}
};
export function stand(c,w,h,theme,rand){
  c.save();c.fillStyle=theme.deck;c.fillRect(0,0,w,h);
  const colors=['#87e9ff','#e1f5ff','#ef6954','#dfaf64','#6298cc','#9a84db'];
  for(let j=0;j<Math.floor(h/11);j++){
    c.fillStyle='#060f2655';c.fillRect(0,j*11,w,3);
    for(let x=6;x<w-6;x+=11){
      if(rand()<.13||Math.abs(x-w*.5)<11||x%189<15)continue;
      c.fillStyle=colors[Math.floor(rand()*colors.length)];
      const y=11*j+Math.floor(rand()*3);
      c.fillRect(x,y+4,7,6);c.fillStyle=rand()<.73?'#f2b082':'#a56647';c.fillRect(x+1,y+1,5,4);
      c.fillStyle=rand()>.48?'#201725':'#4f3033';c.fillRect(x+1,y,5,2);
    }
  }
  c.restore();
}
function canopy(c,t,key){
  let seed=741;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const W=WORLD_W,H=WORLD_H;
  c.fillStyle=t.turf[0];c.fillRect(0,0,W,H);
  c.fillStyle='#0f302747';c.fillRect(0,0,W,H);
  const stripe=FIELD_H/12;
  for(let i=0;i<12;i++){
    c.fillStyle=t.turf[i%2];c.fillRect(FIELD.left,FIELD.top+i*stripe,FIELD_W,stripe+1);
  }
  for(let i=0;i<20000;i++){
    c.fillStyle=i%2?'#eaffbc10':'#061c2713';
    c.fillRect(24+rand()*(W-48),32+rand()*(H-64),1.2+rand()*3,rand()*3);
  }
  for(let i=0;i<2;i++){
    c.save();if(i){c.translate(W,H);c.rotate(Math.PI)}
    stand(c,W,33,t,rand);
    c.save();c.translate(0,H);c.rotate(-Math.PI/2);stand(c,H,42,t,rand);c.restore();
    c.fillStyle='#10223b';c.fillRect(39,0,16,H);c.fillRect(0,30,W,9);
    for(let j=0;j<14;j++){
      const y=j*86;
      c.fillStyle=j%2?t.flags:t.light;c.fillRect(42,y+6,9,74);
      c.fillStyle=t.deck;c.fillRect(43,y+12,7,6);
      for(let k=0;k<3;k++)c.fillRect(44,y+34+k*8,5,3);
    }
    for(const x of [FIELD.left,FIELD.right]){
      const dir=x===FIELD.left?-1:1;
      c.fillStyle='#0b32418a';c.fillRect(x-1,FIELD.top,14*dir,4);
      c.fillStyle='#fff';c.fillRect(x-1,FIELD.top-19,3,21);
      c.fillStyle=t.flags;c.fillRect(x+1,FIELD.top-19,10*dir,7);
    }
    for(const x of [FIELD.cx-194,FIELD.cx+194]){
      c.shadowBlur=19;c.shadowColor=t.light;
      c.fillStyle=t.light;c.fillRect(x-72,32,144,4);c.shadowBlur=0;
    }
    c.restore();
  }
  const shade=c.createLinearGradient(0,0,W,H);
  shade.addColorStop(0,t.light+'32');shade.addColorStop(.4,'#ffffff02');
  shade.addColorStop(1,t.shadow+'62');c.fillStyle=shade;c.fillRect(0,0,W,H);
  if(key==='night'){
    const g=c.createRadialGradient(FIELD.cx,FIELD.cy,180,FIELD.cx,FIELD.cy,633);
    g.addColorStop(0,'#6bffd51f');g.addColorStop(1,'#07133372');c.fillStyle=g;c.fillRect(0,0,W,H);
  }else if(key==='dusk'){
    c.fillStyle='#4f203515';c.beginPath();c.moveTo(0,0);c.lineTo(360,0);c.lineTo(0,745);c.fill();
  }
  for(let i=0;i<2;i++){
    const x=i?FIELD.right:FIELD.left;
    c.fillStyle=t.deck+'aa';c.fillRect(x+(i?7:-18),FIELD.cy-67,11,134);
    c.fillStyle=i?'#ff7169':'#6db2ff';c.fillRect(x+(i?7:-18),FIELD.cy-67,11,5);
    for(let j=0;j<9;j++){
      c.fillStyle='#d9f6ff';c.fillRect(x+(i?8:-17),FIELD.cy-57+j*14,8,9);
    }
  }
}
export function buildPitch(key='day') {
  const c = document.createElement('canvas');
  c.width = WORLD_W;
  c.height = WORLD_H;
  const g = c.getContext('2d');

  canopy(g,stadiums[key]||stadiums.day,key);
  g.shadowColor='#11282966';g.shadowOffsetY=1.4;
  g.strokeStyle = 'rgba(255,255,255,0.88)';
  g.lineWidth = 3;
  g.lineCap = 'butt';

  // Touchlines and goal lines
  g.strokeRect(FIELD.left, FIELD.top, FIELD_W, FIELD_H);

  // Halfway line + centre circle
  line(g, FIELD.left, FIELD.cy, FIELD.right, FIELD.cy);
  circle(g, FIELD.cx, FIELD.cy, CENTER_R);
  dot(g, FIELD.cx, FIELD.cy);

  for (const side of [-1, 1]) {
    const gy = side < 0 ? FIELD.top : FIELD.bottom;
    const dir = side < 0 ? 1 : -1; // pointing into the pitch

    // Penalty area
    g.strokeRect(FIELD.cx - PEN_W / 2, side < 0 ? gy : gy - PEN_D, PEN_W, PEN_D);
    // Six-yard box
    g.strokeRect(FIELD.cx - SIX_W / 2, side < 0 ? gy : gy - SIX_D, SIX_W, SIX_D);
    // Penalty spot
    dot(g, FIELD.cx, gy + dir * PEN_SPOT);

    // Arc outside the penalty area
    g.save();
    g.beginPath();
    if (side < 0) g.rect(FIELD.left, gy + PEN_D, FIELD_W, 200);
    else g.rect(FIELD.left, gy - PEN_D - 200, FIELD_W, 200);
    g.clip();
    circle(g, FIELD.cx, gy + dir * PEN_SPOT, ARC_R);
    g.restore();

    // Corner arcs
    for (const sx of [-1, 1]) {
      const cxp = sx < 0 ? FIELD.left : FIELD.right;
      g.beginPath();
      g.arc(cxp, gy, CORNER_R, 0, Math.PI * 2);
      g.stroke();
    }

    // Goal + net
    const gx0 = FIELD.cx - GOAL_W / 2;
    const gy0 = side < 0 ? gy - GOAL_DEPTH : gy;
    g.save();
    g.fillStyle = '#0c38487a';
    g.fillRect(gx0, gy0, GOAL_W, GOAL_DEPTH);
    g.strokeStyle = '#e3f7ffb0';
    g.lineWidth = 1;
    for (let x = gx0; x <= gx0 + GOAL_W; x += 8) line(g, x, gy0, x, gy0 + GOAL_DEPTH);
    for (let y = gy0; y <= gy0 + GOAL_DEPTH; y += 8) line(g, gx0, y, gx0 + GOAL_W, y);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 4;
    g.strokeRect(gx0, gy0, GOAL_W, GOAL_DEPTH);
    g.restore();
  }

  return c;
}

function line(g, x0, y0, x1, y1) {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
}

function circle(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
}

function dot(g, x, y) {
  g.beginPath();
  g.arc(x, y, 2.5, 0, Math.PI * 2);
  g.fillStyle = '#ffffff';
  g.fill();
}
