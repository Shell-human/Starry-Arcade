'use strict';
// Communicate with the real standalone worker, using a separate local process.
const assert=require('node:assert/strict'),path=require('node:path');
const read=require('node:readline');
const {spawn}=require('node:child_process');
async function engine(run){
  const exe=process.env.DESK_ENGINE||path.join(__dirname,'../vendors/desk/engine.cjs');
  const worker=spawn(process.execPath,[exe],{stdio:['pipe','pipe','inherit']});
  const lines=read.createInterface({input:worker.stdout})[Symbol.asyncIterator]();
  const dispatch=async req=>{
    worker.stdin.write(JSON.stringify(req)+'\n');
    const row=await lines.next();assert(!row.done,'worker ended unexpectedly');
    const res=JSON.parse(row.value);assert(!res.fatal);assert(!res.error,res.error);
    return res;
  };
  try{await run(dispatch)}finally{worker.stdin.end();await lines.return()}
}
async function verifyMagic(request){
  const totals={rounds:0,casts:0,stops:0,hits:0,misses:0,repeated:0,refill:0,held:0};
  const old=process.env.BASELINE==='1';
  for(let count=2;count<=5;count++){
    const humans=Array.from({length:count},(_,i)=>i);
    for(let k=1;k<=100;k++){
      const seed=k*977+count*19;
      const base={id:'magic',count,humans,seed,options:{}};
      let res=await request(base);
      const absent=humans.map(()=>new Set());
      for(let s=0;s<200&&!res.over;s++){
        const seat=res.active[0];
        const view=res.views[seat],action=view.advice,prev=res.state,oldHand=prev.players[seat].rack;
        for(const i of humans){
          const local=res.views[i];
          assert.equal(local.players[i].rack,null);
          assert(local.players.every((p,j)=>j===i||!p.secrets));
          assert(local.players.every(p=>!p.excluded));
          if(!old){
            assert.deepEqual(local.excluded,[...absent[i]]);
            for(const spell of absent[i]){
              assert.equal(local.odds[spell-1].chance,0);
              assert(!prev.players[i].rack.some(t=>t.spell===spell));
            }
          }
        }
        if(action.type==='cast'){
          totals.casts++;
          const hit=oldHand.some(x=>x.spell===action.spell);
          if(!hit){
            totals.misses++;if(absent[seat].has(action.spell))totals.repeated++;
            absent[seat].add(action.spell);
          }else totals.hits++;
        }else{
          assert.equal(action.type,'stop');totals.stops++;
        }
        res=await request({...base,previous:prev,seat,action});
        if(res.state.pool.length<prev.pool.length){
          if(absent[seat].size)totals.refill++;
          absent[seat].clear();
        }else if(absent[seat].size)totals.held++;
        if(!res.over){
          const me=res.views[seat];
          const total=me.odds.reduce((s,o)=>s+(absent[seat].has(o.spell)?0:o.unknown),0);
          if(!old&&absent[seat].size){
            const r=me.players[seat].rackCount;
            for(const o of me.odds){
              let zero=1;
              for(let j=0;j<r;j++)zero*=Math.max(0,total-o.unknown-j)/(total-j);
              const chance=absent[seat].has(o.spell)?0:1-zero;
              assert(Math.abs(chance-o.chance)<1e-9);
            }
          }
        }
      }
      assert(res.over);totals.rounds++;
    }
  }
  if(!old){assert.equal(totals.repeated,0);assert(totals.refill>0)}
  console.log(JSON.stringify(totals));
}
module.exports={engine};
if(require.main===module)engine(verifyMagic).catch(e=>{console.error(e);process.exitCode=1});
