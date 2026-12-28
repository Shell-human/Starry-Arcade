'use strict';
const table=require('../static/js/pool_table.js');
const {evaluate}=require('../vendors/pool.cjs');
const assert=require('node:assert/strict');
let value=94623715;
const rng=()=>((value=(Math.imul(1664525,value)+1013904223)>>>0)/4294967296);
const choose=(a,b)=>a+(b-a)*rng();
let direct=0,bank=0,total=0,odd=0,other=0,valid=0;
const misses=[];
for(let i=0;i<3600;i++){
  const balls=[[0,choose(160,640),choose(55,344)]];
  const n=i%13+1;
  while(balls.length<=n){
    const x=choose(10,830),y=choose(10,410);
    if(table.valid(balls,x,y)&&Math.hypot(balls[0][1]-x,balls[0][2]-y)>21)balls.push([balls.length,x,y]);
  }
  const goal=balls[1+Math.floor(rng()*n)];
  const angle=i%3?Math.atan2(goal[2]-balls[0][2],goal[1]-balls[0][1])+choose(-.033,.033):rng()*Math.PI*2;
  const h=table.analyze(balls,angle,balls.map(p=>p[0]));
  if(!h.ball)continue;
  const s=evaluate({angle,power:1,balls,offset:[0,0]});
  total++;
  if(process.env.DETAIL&&s.first!==h.ball)console.log(JSON.stringify({balls,h,angle,hits:s.hits.slice(0,2),rails:s.rails.slice(0,2)}));
  if(h.line.length===2){
    direct++;
    if(s.first!==h.ball){odd++;misses.push([i,h.ball,s.first])}
  }else{bank++;if(s.first!==h.ball)other++}
  const delta=s.frames.map((frame,i)=>{
    const old=new Map((s.frames[i-1]||[]).map(([n,...p])=>[n,p]));
    return [...frame.filter(([n,x,y])=>old.get(n)?.[0]!==x||old.get(n)?.[1]!==y),
      ...[...old.keys()].filter(n=>!frame.some(p=>p[0]===n)).map(n=>[n])];
  });
  const motion=table.expand({...s,frames:delta,fps:38});
  for(const i of [0,Math.ceil(delta.length/2),delta.length-1]){
    const sample=table.sample(motion,i*1000/38+.0000001);
    const orig=s.frames[i];
    assert.equal(sample.pieces.length,orig.length);
    for(const [n,x,y] of sample.pieces){
      const p=table.object(orig,n);
      assert(Math.hypot(x-p[1],y-p[2])<.001);
    }
    valid++;
  }
}
console.log({total,direct,bank,odd,other,valid,misses:misses.slice(0,8)});
assert.equal(odd,0);
