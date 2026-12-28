/* Repeatable multi-seat tests of the room bridge to DeskPark. */
'use strict';
const {table,assert,wait}=require('./play_local.cjs');
async function desk(b,key,layouts,opts){
  const t=await table(b,key,layouts,opts);
  const {all,until,sides,p}=t;
  for(const seat of sides){
    seat.v=async()=>(await seat.g()).desk;
    seat.next=async(g,delay=0)=>{
      await until(n=>Hub.getState()?.game.serial>n,g.serial);
      if(delay)await wait(delay);
    };
    seat.rejoin=async()=>{
      const state=await seat.state();
      await seat.reload();await seat.waitForSelector('#room-bar');
      await seat.until(id=>Hub.getState()?.you===id&&Hub.getState().game.desk,state.you);
      assert.equal((await seat.state()).code,state.code);
    };
  }
  const start=async(next)=>{
    if(!next)await t.start();
    else{
      const before=(await p.g()).deal;
      await p.hit(next);
      await until(id=>Hub.getState().game.deal!==id&&Hub.getState().game.phase==='playing',before);
    }
    await until(()=>Hub.getState().game.desk?.hand!==undefined||!!Hub.getState().game.desk);
    await wait(810);
  };
  const active=async()=>{
    const views=await all(x=>x.v());
    return sides.filter((_,i)=>views[i]?.active);
  };
  const turn=async()=>{const s=await active();assert.equal(s.length,1,'expected a single active seat');return s[0]};
  return {...t,turn,active,start};
}
async function cursor(t,selector,pick){
  const target=t.locator(selector).nth(pick);
  const pt=await t.pos(target,.21,.34);
  assert.equal(await t.evaluate(([x,y,sel])=>[...document.querySelectorAll(sel)].indexOf(document.elementFromPoint(x,y)?.closest(sel)),[...pt,selector]),pick,'selected card index');
  return pt;
}
async function checkRack(t,selector){
  const metrics=await t.evaluate(sel=>{
    const nodes=[...document.querySelectorAll(sel)];
    let collisions=0,last=0;
    for(const el of nodes){
      const b=el.getBoundingClientRect();
      last=Math.max(last,b.bottom);
      if(document.elementFromPoint(b.left+b.width*.22,b.top+b.height*.32)?.closest(sel)!==el)collisions++;
    }
    return {items:nodes.length,collisions,bottom:Math.ceil(last),height:innerHeight};
  },selector);
  return metrics;
}
module.exports={desk,cursor,checkRack};
