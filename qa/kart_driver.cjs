// QA only. Follow the centreline by applying actual steering and pedals.
// The game never imports this module. The worker accepts no destination.
'use strict';
const fs = require('node:fs');
const file = require.resolve('../static/packs/partyplus/race.js');
let bundle;
const loadRace = () => bundle ||= import('data:text/javascript;base64,'+fs.readFileSync(file).toString('base64'));
const delta = a => Math.atan2(Math.sin(a),Math.cos(a));
const limit = (n,lo,hi)=>Math.max(lo,Math.min(hi,n));
async function driver(map,seed,trial,seat){
  const {keys,bakeMap,resolveKart}=await loadRace();
  const t=bakeMap(map,seed,trial), scale=t.n/t.length;
  const {stats}=resolveKart(seat.charId,seat.cartId);
  const unpack=row=>Object.fromEntries(keys.map((field,index)=>[field,row[index]]));
  const steer=row=>{
    const k=unpack(row);
    const look=Math.max(4,Math.round((9+k.speed*.4)*scale));
    const target=t.samples[(k.idx+look)%t.n];
    const error=delta(Math.atan2(target.x-k.x,target.z-k.z)-k.heading);
    const s=limit(-error*(1.62+Math.max(0,k.speed)*.018)/stats.handling,-1,1);
    const a=t.samples[k.idx],b=t.samples[(k.idx+2*look)%t.n];
    const bend=Math.abs(delta(Math.atan2(b.dx,b.dz)-Math.atan2(a.dx,a.dz)));
    const safe=limit(37-13*Math.max(0,bend-.48),19,37);
    return {s:Math.round(s*100)/100,g:k.speed<=safe?1:0,b:k.speed>safe+5?1:0,d:0,
      item:!!k.item&&!trial,reset:false};
  };
  return {track:t,unpack,steer};
}
module.exports={driver,delta,loadRace};
