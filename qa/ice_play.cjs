'use strict';
const {run,table,wait,assert,print,fits,resume,playReview,check,failure}=require('./arcade_local.cjs');
const ice=require('../static/js/ice_path.js');
const cv='.av-ice canvas',kick='[data-fire]';
const lists={
  single:{profiles:['small'],mode:'race',formation:'full',colors:4,rows:5},
  rescue:{profiles:['phone'],mode:'rescue',formation:'arch',colors:5,rows:7},
  duel:{profiles:['desktop','phone'],mode:'attack',formation:'peaks',colors:4,rows:7},
  team:{profiles:['side','tablet','narrow'],mode:'rescue',formation:'random',colors:4,rows:5,bots:3},
  twenty:{profiles:['desktop','small'],mode:'attack',formation:'full',colors:5,rows:7,bots:18},
  calm:{profiles:['narrow','phone'],mode:'race',formation:'arch',colors:3,rows:3,bots:2}
};
function guide(a,usePrism){
  const M=ice.make(a);
  let best=null,points=-Infinity;
  for(const angle of Array.from({length:183},(_,i)=>(i-91)*.0128))for(const swap of [false,true]){
    if(swap&&(a.ball===a.reserve||usePrism))continue;
    const col=swap?a.reserve:a.ball;
    const s=ice.trace(M,angle,col,usePrism);
    if(!s.target)continue;
    const good=s.clear;
    const nStars=good?a.stars.filter(p=>s.connected.has(ice.id(...p))).length:0;
    let value=1.83*s.connected.size+(good?12:0)-.18*s.target[0]-.27*Math.abs(angle)+9*nStars-(swap?1.46:0);
    const score=value,banks=s.line.length-2;
    if(value<points)continue;
    for(const k of [-1,1]){
      const edge=ice.trace(M,angle+.012*k,col,usePrism);
      if(String(edge.target)!==String(s.target))value-=1.7;
    }
    if(value>points){points=value;best={angle,swap,good,nStars,banks,score}}
  }
  assert(best);return best;
}
async function aim(t,angle,drag=false){
  const x=200+Math.sin(angle)*185,y=636-Math.cos(angle)*185;
  const pos=await t.pos(cv,x/400,y/710);
  if(drag)await t.drag(await t.pos(cv,.5,.53),pos,()=>t.snap('aim'));
  else await t.at(pos);
}
async function loop(t,kind){
  const g=await t.g();let steps=0,used=0,swaps=0,bank=0;
  const steady=t.device==='small'||kind==='rescue'||kind==='calm';
  if(steady)await t.hit('[data-target]');
  let presses=t.phone?0:1;
  const status=()=>t.evaluate(()=>{const g=Hub.getState().game;return g.phase==='ended'||g.me.dead||document.querySelector('[data-fire]')?.disabled===false});
  for(let step=0;step<150;step++){
    await check(status,'next shot '+step,5400);
    const s=await t.g(),a=s.me;
    if(s.phase==='ended'||a.dead)break;
    assert.equal(a.shots,steps);
    if(steps===3&&kind==='single'){
      await t.hit('[data-ic-pause]');await t.until(()=>Hub.getState().game.paused_at);
      const old=await t.g();await wait(370);await t.snap('pause');
      await t.hit('[data-continue]');
      await t.until(time=>Hub.getState().game.until>=time,old.until+365);
      await t.orient('side');await wait(150);await fits(t,[cv,kick]);await t.snap('rotate');
      await resume(t,cv);await t.until(()=>Hub.getState().game.paused_at);
      const next=await t.g();assert.deepEqual(a.grid,next.me.grid);
      await t.hit('[data-continue]');await t.until(()=>!Hub.getState().game.paused_at);
      await t.orient('small');await check(status,'after resume');
      assert.equal(await t.locator('[data-target]').getAttribute('aria-pressed'),'true');
    }
    if(steps===0&&kind==='rescue'){
      await t.drag(await t.pos(cv,.4,.61),await t.pos(cv,.78,.66),()=>t.snap('cancel'),true);
      await wait(120);assert.equal((await t.g()).me.shots,0);
      await t.hit('[data-turn-ice="1"]');
    }
    if(steps===0&&kind==='duel'&&!t.phone){
      await t.keyboard.press('ArrowLeft');await t.keyboard.press('KeyC');
      await t.until(()=>Hub.getState().game.me.swaps===1);
      await check(status,'keyboard swap');
      await t.keyboard.press('Space');
    }else{
      const crystal=a.energy>=12;
      const chosen=guide(a,crystal);
      if(chosen.swap){
        if(swaps===0)await t.at(await t.pos(cv,72/400,643/710));
        else await t.hit('[data-swap]');
        swaps++;
        await t.until(v=>{let g=Hub.getState().game;return g.phase==='ended'||g.me.swaps>v},a.swaps);
      }
      if((await t.g()).phase==='ended')break;
      if(crystal){
        await t.hit('[data-crystal]');if(!used++)await t.snap('prism');
      }
      await check(status,'ready');
      if((await t.g()).phase==='ended')break;
      await aim(t,chosen.angle,step===0);
      if(steady){
        assert.equal((await t.g()).me.shots,a.shots);
        if(steps===1)await t.snap('preview');
        await t.hit(kick);
      }
    }
    await t.until(v=>{let g=Hub.getState().game;return g.phase==='ended'||g.me.shots>v},steps);
    const after=(await t.g()).me;
    if(after.shots>steps){
      const f=after.fx;
      const sent=t.submitted[steps];
      assert(sent,'missing submitted angle');
      assert.equal(sent.shots,steps);assert.equal(sent.swaps,after.swaps);
      const shot=ice.project(ice.make(a),{...a,ball:f.color},sent.angle,sent.crystal);
      assert.deepEqual(shot.target,f.target);
      assert.equal(shot.gain,f.gain);assert.equal(shot.freed,f.freed);
      assert.equal(shot.falls.size,f.pops.length-f.total);
      // In a duel, another shooter can legitimately add pressure mid-aim.
      if(g.options.mode!=='attack')assert.equal(shot.rises,f.rises);
      bank+=+(f.line.length>2);steps++;
      if(steps===3){await wait(110);await t.snap('inflight')}
    }
    if(kind==='duel'&&t.phone)await wait(106);
  }
  console.log(kind,t.device,{steps,bank,swaps,used});
}
async function play(b,kind){
  const {profiles,bots=0,...settings}=lists[kind];
  const {p,sides,all,start,phase,stop}=await table(b,'icepop',profiles,{1:{reduce:true}});
  for(let n=0;n<bots;n++){
    await p.send('add_ai');await p.until(k=>Hub.getState().players.length===k,profiles.length+n+1);
  }
  for(const [k,v] of Object.entries({...settings,duration:90,...bots?{level:'easy'}:{}})){
    await p.hit('[data-ic="'+k+'"][data-choice="'+v+'"]');
    await p.until(([k,v])=>Hub.getState().game.options[k]===v,[k,v]);
  }
  await p.snap('settings',true);
  await start();await wait(310);
  const starts=await all(async t=>{
    t.pid=(await t.state()).you;
    t.submitted=[];
    t.cd.on('Network.webSocketFrameSent',e=>{
      const m=JSON.parse(e.response.payloadData);
      if(m.type!=='action'||m.action!=='bubble')return;
      const {angle,crystal,shots,swaps}=m.data;
      t.submitted[shots]={angle,crystal,shots,swaps};
    });
    await t.cd.send('Network.enable');
    const g=await t.g();assert.equal(g.peers.length,bots+profiles.length);
    await t.snap('opening');await fits(t,[cv,kick,'[data-swap]','[data-crystal]','[data-target]','.ic-line time']);
    return g.me.grid;
  });
  for(const grid of starts)assert.deepEqual(grid,starts[0]);
  await all(t=>loop(t,kind));await phase('ended');
  await all(t=>t.waitForSelector('[data-ice-print]'));await wait(180);
  const winners=await all(async t=>{
    const g=await t.g();await t.snap('end',true);
    console.log(kind,t.device,g.message,g.elapsed,g.me.score,g.me.max_chain,g.me.freed,g.me.blocked,g.me.sent);
    return [g.winner,g.peers];
  });
  for(const w of winners)assert.deepEqual(w,winners[0]);
  if(await p.locator('.ax-replay').count())await playReview(p);
  await print(p,'icepop',1,'[data-ice-print]');
  if(kind==='single'){
    await start();await p.waitForSelector(cv);await wait(290);
    assert.equal((await p.g()).me.energy,0);assert.equal((await p.g()).me.shots,0);
  }
  await stop();
}
run(async b=>{for(const kind of process.argv.slice(2))await play(b,kind)}).catch(failure);
