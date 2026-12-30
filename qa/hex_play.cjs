'use strict';
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const path=require('node:path'),fs=require('node:fs');
const sel=i=>'[data-cell="'+i+'"]';
async function play(b){
  const {p,q,start,phase,until,lookup,stop}=await table(b,'hex',['desktop','phone']);
  const final=[];
  for(const [r,n] of [7,13,9].entries()){
    if(r){await p.send('back_to_lobby');await phase('lobby')}
    await q.orient(['phone','small','side'][r]);
    await p.hit('.av-choice button:text-is("'+n+'")');await until(a=>Hub.getState().game.options.size===a,n);
    await start();await phase('playing');
    if(!r)await q.hit('[data-hxp=confirm]');
    const col=Math.floor(n/2);
    for(let i=0;i<2*n-1;i++){
      const g=await p.g(),t=lookup(g.seats[g.turn]);
      const cell=Math.floor(i/2)*n+(i%2?0:col);
      const pos=await t.pos(sel(cell));
      if(t===q&&i<4){
        const from=await q.pos(sel(col+2));
        await q.drag(from,pos,async()=>{
          assert(await q.locator('.hx-mag').isVisible());
          assert.equal(await q.locator('.hx-aim').getAttribute('data-cell'),String(cell));
          await q.snap('aim-'+r);
        });
        assert.equal((await q.g()).moves.length,i);
        assert.equal(await q.locator('.hx-pinned').getAttribute('data-cell'),String(cell));
        await q.snap('preview-'+r);
      }else if(i===0){
        await t.focus(sel(cell-1));await t.keyboard.press('ArrowRight');await t.keyboard.press('Enter');
      }else await t.hit(sel(cell));
      if(t===q)await q.hit('[data-hx-ok]');
      await until(k=>Hub.getState()?.game.moves.length===k,i+1);
      if(i===0&&r!==1){await (t===p?q:p).hit('[data-swap]');await until(()=>Hub.getState().game.swapped)}
      if(i===5){await wait(290);await p.snap('live-'+r);await q.snap('live-'+r)}
    }
    await phase('ended');await wait(590);
    const g=await p.g();
    assert.equal(g.winner.id,(await (r!==1?q:p).state()).you);
    await q.snap('hex-end-'+r,true);
    await q.hit('[data-prev]');
    assert.equal(await q.locator('.hx-line').count(),0);
    await q.hit('[data-hx-play]');
    await q.waitForSelector('.hx-line');
    await q.hit('[data-hxp=numbers]');
    await q.hit('[data-hx-card]');await wait(190);
    await q.until(()=>document.querySelector('.print-art')?.naturalWidth===1080);
    await q.snap('card-'+r);
    await q.hit('.print-panel .sheet-x');
    final.push({n,winnerSeat:g.seats.indexOf(g.winner.id),swap:g.swapped,moves:g.moves.length});
    console.log('PASS hex',final.at(-1));
  }
  fs.writeFileSync(path.join(out,'hex.json'),JSON.stringify(final,null,2));
  await stop();
}
run(play).catch(failure);
