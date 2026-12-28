'use strict';
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const stats={debt:0,stacked:0,shout:0,challenge:0,confirm:0,skip:0,hold:0,wild:0,draw:0,keys:0,rounds:[]};
async function hold(t,sel){
  const xy=await t.pos(sel,.27,.34);
  await t.touch('Start',xy);await wait(375);
  await t.waitForSelector('.hand-lens');
  await t.snap('peek');
  const before=await t.g();
  await t.touch('End');await wait(150);
  assert.equal(await t.locator('.hand-lens').count(),0);
  const after=await t.g();
  assert.equal(before.step,after.step);
  assert.equal(await t.locator('.unp-dialog,.unp-chosen').count(),0);
  stats.hold++;
}
async function play(b){
  const {p,q,all,until,turn,start,stop}=await table(b,'uno',['desktop','phone']);
  for(const k of ['stack','challenge']){
    await p.hit('[data-k="'+k+'"][data-val="1"]');
    await until(k=>Hub.getState().game.options[k]===1,k);
  }
  for(let round=1;round<=Number(process.env.ROUNDS||3);round++){
    if(round===2)await q.orient('side');
    if(round===3)await q.orient('small');
    await start();await wait(690);
    await all(t=>t.snap('start-'+round));
    if(round===1){
      await hold(q,'.unp-card');
      await q.hit('.unp-help');await q.hit('[data-careful]');await q.hit('.unp-close');
      await q.hit('[data-u=sort]');await wait(330);
      assert.equal((await q.g()).step,0);
    }
    let n=0,intercepted=false;
    while((await p.g()).phase==='playing'&&n++<480){
      const t=await turn();let g=await t.g();
      const step=g.step;
      assert.equal((await p.g()).step,step);
      assert(!Object.keys(g.round_stats).length);
      if(g.can_call_uno){
        await t.hit('.unp-actions [data-u=call_uno]');stats.shout++;
        await until(()=>Hub.getState().game.players.some(p=>p.count<=2&&p.uno));
        await t.until(()=>!Hub.getState().game.can_call_uno);g=await t.g();
      }
      if(!intercepted&&step>4){
        intercepted=true;
        await t.send('draw',{round_id:g.round_id,step:step-1});await wait(82);
        assert.equal((await t.g()).step,step);
        await t.hit('[data-u=history]');await t.snap('history-'+round);await t.hit('.sheet-x');
      }
      if(g.challenge){
        assert.equal(g.challenge.to,(await t.state()).you);
        assert(!('illegal' in g.challenge));
        if(stats.challenge<3)await t.snap('challenge');
        await t.hit(stats.challenge++%2?'[data-u=accept_four]':'[data-u=challenge_four]');
      }else if(g.playable_ids.length){
        const cards=g.hand.filter(c=>g.playable_ids.includes(c.id));
        const c=cards.find(c=>c.v==='+2')||cards.find(c=>c.v==='+4')||cards.find(c=>c.c!=='W')||cards[0];
        if(g.debt){assert.equal(c.v,'+2');stats.stacked++}
        const sel='[data-face="'+c.id+'"]';
        if(t===q&&stats.hold===1){await wait(350);await hold(t,sel)}
        if(t===p&&stats.keys<2){
          await t.locator(sel).focus();
          await t.keyboard.press('ArrowRight');await t.keyboard.press('ArrowLeft');
          assert.equal(await t.evaluate(()=>document.activeElement.dataset.face),c.id);
          await t.keyboard.press('Enter');stats.keys++;
        }else{
          const pos=await t.pos(sel,.28,.35);
          assert.equal(await t.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('[data-face]')?.dataset.face,pos),c.id);
          await t.at(pos);
        }
        if(c.c==='W'){
          if(!stats.wild++)await t.snap('color');
          await t.hit('[data-u=pick][data-tone="'+(g.hand.find(c=>c.c!=='W')?.c||'R')+'"]');
        }else if(t===q){
          await t.waitForSelector('[data-u=commit]');
          if(!stats.confirm++){
            await t.snap('confirm');await t.hit('[data-u=reset]');
            assert.equal((await t.g()).step,step);
            await t.at(await t.pos(sel,.28,.35));
          }
          await t.hit('[data-u=commit]');
        }
      }else{
        if(g.debt){if(!stats.debt)await t.snap('debt');stats.debt++}
        if(g.drawn_card_id){await t.hit('.unp-actions [data-u=pass]');stats.skip++}
        else{await t.hit('.unp-actions [data-u=draw]');stats.draw++}
      }
      await until(n=>Hub.getState().game.step===n,step+1);
    }
    const final=await p.g();assert.equal(final.phase,'ended');
    assert(final.history.length<=10);assert.equal(final.players.find(s=>s.id===final.winner.id).count,0);
    assert.equal(Object.keys(final.round_stats).length,2);
    stats.rounds.push({turns:final.step,won:final.winner.id===(await p.state()).you?'desktop':'touch'});
    await all(t=>t.snap('over-'+round));
    await print(round%2?q:p,'uno',round,'[data-u=print]');
    console.log('uno',round,final.step);
  }
  await stop();
  if(process.env.FULL){
    const full=await table(b,'uno',['desktop','phone','side','narrow','tablet','small','phone','phone','desktop','desktop']);
    await full.start();await wait(720);await full.all(t=>t.snap('full'));
    const t=await full.turn();
    assert.equal((await t.g()).players.length,10);
    await t.hit('.unp-actions [data-u=draw]');
    await full.until(()=>Hub.getState().game.step===1);
    await full.stop();stats.seats=10;
  }
  console.log(JSON.stringify(stats));
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(stats,null,2));
}
run(play).catch(failure);
