'use strict';
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');
const path=require('node:path'),fs=require('node:fs');
const cell=(y,x)=>`.ms-cell[data-r="${y}"][data-c="${x}"]`;
async function main(b){
  const {p,q,phase,all,until,start,stop}=await table(b,'minesweeper',['desktop','phone']);
  await p.hit('button:has-text("高级 24")');
  await until(()=>Hub.getState().game.options.diff==='hard');
  await start();await phase('playing');
  const square=cell(7,11);
  const pos=await q.pos(square);
  await q.touch('Start',pos);
  await wait(100);
  await p.click(cell(1,0),{button:'right'});
  await wait(500);await q.touch('End');
  await until(()=>{const {grid}=Hub.getState().game;return grid[7][11]===-2&&grid[1][0]===-2});
  assert.equal((await p.g()).started_at,0);
  await q.hit(square);await p.click(cell(1,0),{button:'right'});
  await until(()=>Hub.getState().game.mines_left===70);
  await p.focus(cell(4,4));await p.keyboard.press('ArrowRight');await p.keyboard.press('f');
  await until(()=>Hub.getState().game.grid[4][5]===-2);
  await p.keyboard.press('f');await until(()=>Hub.getState().game.mines_left===70);
  await q.hit(square);await until(()=>Hub.getState().game.started_at);
  await q.hit('.ms-actions button:has-text("放大")');
  await q.waitForSelector('.ms-nav canvas');
  await q.hit('[data-hint]');await q.waitForSelector('.ms-clue:visible');
  await q.snap('zoom',true);
  await q.at(await q.pos('.ms-nav canvas',.98,.02));
  await q.until(()=>{const el=document.querySelector('.ms-grid');return el.scrollLeft>el.scrollWidth-el.clientWidth-35});
  await q.orient('side');await q.snap('zoom',true);
  await q.hit('.ms-actions button:has-text("适应")');
  await q.orient('small');await q.snap('field',true);
  await p.send('back_to_lobby');await phase('lobby');
  for(const mode of ['竞速抢分','限时挑战']){
    await p.hit('button:has-text("'+mode+'")');await wait(80);await start();
    await until(()=>Hub.getState().game.phase==='playing');
    assert(!await q.locator('[data-hint]').isVisible());
    await q.hit(square);await until(()=>Hub.getState().game.started_at>0);
    await wait(350);
    if(mode==='限时挑战')assert((await p.g()).time_limit===300);
    await p.send('back_to_lobby');await phase('lobby');
  }
  await p.hit('button:has-text("合作排雷")');
  await until(()=>Hub.getState().game.options.mode==='coop');
  await p.hit('button:has-text("初级 12")');
  await until(()=>Hub.getState().game.options.diff==='easy');
  const report=[];
  for(let round=1;round<=2;round++){
    await q.orient(round===1?'phone':'side');await start();
    const initial=round===1?cell(5,5):cell(0,11);
    await q.hit(initial);await until(()=>Hub.getState().game.started_at>0);
    let hints=0,explore=0;
    for(let step=0;step<180;step++){
      const g=await p.g();
      if(g.phase==='ended')break;
      const seati=step%2===0?0:1;
      let t=seati?p:q;
      if(g.players[1-seati].stun_ms>0)t=seati?q:p;
      if(g.players.every(p=>p.stun_ms))await wait(Math.min(...g.players.map(p=>p.stun_ms))+200);
      await t.hit('[data-hint]');
      let target=t.locator('.ms-suggest');
      const matching=await target.count();
      if(matching)hints++;
      else{
        explore++;
        target=t.locator('[data-value="-1"]').first();
      }
      if(step===4||step===12)await t.snap('hint-'+round,true);
      const [r,c,mine,v]=await target.evaluate(n=>[+n.dataset.r,+n.dataset.c,n.classList.contains('mine-here'),+n.dataset.value]);
      if(mine){
        if(t.phone){
          await t.hit('.ms-actions button:has-text("插旗")');await t.hit(target);await t.hit('.ms-actions button:has-text("挖掘")');
        }else await target.click({button:'right'});
      }else await t.hit(target);
      await until(([r,c,v])=>Hub.getState().game.grid[r][c]!==v,[r,c,v]);
      if(matching){
        const value=(await p.g()).grid[r][c];
        assert(mine?value===-2:value>=0,'incorrect deduction');
      }
    }
    await phase('ended');
    const final=await p.g();
    assert(final.grid.flat().every(v=>v!==-1&&v!==-5));
    await all(t=>t.snap('mines-end',true));await print(q,'minesweeper',round);
    report.push({round,hints,explore,seconds:final.elapsed});
    console.log('PASS 12 x 12',report.at(-1));
  }
  fs.writeFileSync(path.join(out,'mines.json'),JSON.stringify(report,null,2));
  await stop();
}
run(main).catch(failure);
