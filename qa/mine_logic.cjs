// Property check for the public-grid helper. Never run in a live room.
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const file=path.resolve(__dirname,'../static/js/g_mines.js');
const box={window:{GameRenderers:{},Hub:{esc:String}}};
const code=fs.readFileSync(file,'utf8')
  .replace('  function deduction(g){','  window.hint=deduction; function deduction(g){');
vm.runInNewContext(code,box,{filename:file});
let seed=130273;
const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const counts={total:0,flags:0,safe:0,corrected:0,none:0};
for(const [w,h,density] of [[12,12,.14],[16,16,.155],[24,16,.182]]){
  for(let q=0;q<600;q++){
    const bombs=Array.from({length:w*h},()=>rnd()<density);
    const near=(r,c)=>{
      let count=0;
      for(let y=Math.max(0,r-1);y<Math.min(h,r+2);y++)for(let x=Math.max(0,c-1);x<Math.min(w,c+2);x++)if(bombs[y*w+x])count++;
      return count;
    };
    // Late positions with only mines and possibly 1 safe square remaining
    // force positive mine proofs. Other boards include many incorrect flags.
    const exposed=q%7===0?.998:rnd()*.87;
    const grid=Array.from({length:h},(_,r)=>Array.from({length:w},(_,c)=>{
      const mine=bombs[r*w+c];
      if(mine&&rnd()<.12)return -3;
      if(!mine&&rnd()<exposed)return near(r,c);
      return rnd()<.27?-2:-1;
    }));
    const clue=box.window.hint({grid,w,h});
    counts.total++;
    if(!clue){counts.none++;continue}
    const v=grid.flat()[clue.i];
    assert(v===-1||v===-2);
    assert.equal(clue.bomb,bombs[clue.i]);
    if(clue.bomb)counts.flags++;
    else if(v===-2)counts.corrected++;
    else counts.safe++;
  }
}
assert(counts.corrected>100);assert(counts.flags>10);
console.log('PASS public-only deductions',counts);
