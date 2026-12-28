// npm install --no-save chess.js@1.4.0 playwright-core
'use strict';
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const {Chess}=require('chess.js'),fs=require('node:fs'),path=require('node:path');
const count=Number(process.env.ROUNDS||5);
const index=s=>(s.charCodeAt(0)-97)+8*(Number(s[1])-1);
const tile=s=>'[data-square="'+index(s)+'"]';
const fixtures=[
  'f3 e5 g4 Qh4#',
  'e4 a6 e5 d5 exd6 cxd6 Nf3 Nf6 Be2 e6 O-O Be7 d4 O-O',
  'a4 h5 a5 h4 a6 h3 axb7 hxg2 bxa8=Q gxh1=N',
  'e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#',
  'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8'
];
const outcomes=['checkmate','resign','resign','checkmate','repetition'];
async function prefs(t,wood){
  await t.hit('[data-cg=prefs]');
  await t.hit('[data-wood='+wood+']');
  if(!await t.locator('[name=confirm]').isChecked())await t.hit('.board-settings [name=confirm]');
  await t.hit('.board-settings [data-apply]');
}
async function main(b){
  const {p,q,all,start,until,phase,stop}=await table(b,'chess',['desktop','phone']);
  await p.hit('[data-cg-opt=side][data-value=w]');
  await until(()=>Hub.getState().game.options.side==='w');
  const report=[];
  for(let k=0;k<count;k++){
    await q.orient(['phone','side','small'][k%3]);
    await start();
    await until(()=>Hub.getState().game.desk?.moves.length===0);
    await prefs(q,['wheat','slate','jade'][k%3]);await prefs(p,'jade');
    const oracle=new Chess(),steps=fixtures[k].split(' ');
    const expected=[oracle.fen()];
    for(const [i,n] of steps.entries()){
      const t=(await p.g()).desk.active?p:q;
      const turn=oracle.move(n,{strict:true});
      expected.push(oracle.fen());
      const from=tile(turn.from),to=tile(turn.to);
      if(k===1&&i===0&&t===p){
        await p.focus(from);await p.keyboard.press('Enter');
        await p.keyboard.press('ArrowUp');await p.keyboard.press('ArrowUp');await p.keyboard.press('Enter');
        assert.equal(await p.locator('.cg-aim').getAttribute('data-square'),String(index('e4')));
      }else if(i<3){
        if(t.phone&&i===1){
          await t.drag(await t.pos(from),await t.pos(to),async()=>{
            await t.snap('chess-drag-'+k);
          },true);
          assert.equal(await t.locator('.cg-aim').count(),0,'cancel drag');
        }
        await t.drag(await t.pos(from),await t.pos(to),async()=>assert.equal(await t.locator('.cg-over').count(),1));
      }else{
        await t.hit(from);await t.hit(to);
      }
      if(turn.promotion){
        await t.snap('chess-promotion',true);
        assert.equal(await t.evaluate(()=>document.activeElement.dataset.promo),'q');
        if(t===p){
          await t.keyboard.press('Escape');
          assert(!await t.locator('.cg-dialog').isVisible());
          await t.hit(to);
          await t.keyboard.press(turn.promotion);
        }else await t.hit('[data-promo='+turn.promotion+']');
      }
      assert.equal(await t.locator('.cg-ghost').count(),n==='O-O'?2:1);
      if(n==='exd6')assert.equal(await t.locator('.cg-leaving').count(),2);
      if(i===1)await t.snap('chess-select',true);
      assert.equal((await t.g()).desk.moves.length,i);
      if(k===1&&i===0&&t===p)await t.keyboard.press('Enter');
      else await t.hit('[data-cg=confirm]');
      await until(n=>Hub.getState().game.desk?.moves.length===n,i+1);
      const actual=(await t.g()).desk.moves.at(-1);
      assert.equal(actual.san,n);assert.equal(actual.to,index(turn.to));
    }
    if(outcomes[k]==='resign'){
      const t=(await p.g()).desk.active?p:q;
      await t.hit('[data-cg=resign]');
    }
    await phase('ended');
    assert.equal((await p.g()).desk.result.reason,outcomes[k]);
    await wait(260);
    for(const t of [p,q])assert(await t.locator('.cg-log [aria-current=true]').evaluate(n=>{
      const b=n.getBoundingClientRect(),box=n.parentElement.getBoundingClientRect();
      return b.bottom<=box.bottom+1&&b.top>=box.top-1;
    }),'last move must remain visible');
    await all(t=>t.snap('chess-end-'+k,true));
    for(const t of [p,q]){
      await t.hit('[data-cg=print]');await t.waitForSelector('.print-art');
      await t.until(()=>document.querySelector('.print-art').naturalWidth===1080);
      await wait(190);await t.snap('chess-print');
      await t.hit('.print-panel .sheet-x');
      await t.hit('[data-cg=flip]');
      await t.hit('[data-cg=export]');
      const pgn=await t.locator('textarea[aria-label="PGN 棋谱"]').inputValue();
      assert(!pgn.includes('北极星')&&!pgn.includes('小麦'));
      const other=new Chess();
      other.loadPgn(pgn,{strict:true});
      assert.deepEqual(other.history(),steps);
      const final=await t.locator('textarea[aria-label="FEN 局面"]').inputValue();
      assert.equal(final,expected.at(-1));assert.equal(other.fen(),final);
      if(t===q){
        await wait(190);await t.snap('chess-notation');
        await t.hit('.cg-notebook input');
        const named=await t.locator('textarea[aria-label="PGN 棋谱"]').inputValue();
        assert(named.includes('北极星')&&named.includes('小麦'));
        await t.hit('.cg-notebook input');
        const [dl]=await Promise.all([t.waitForEvent('download'),t.hit('.cg-save a')]);
        const file=path.join(out,'match-'+k+'.pgn');
        await dl.saveAs(file);
        assert.equal(fs.readFileSync(file,'utf8'),pgn);
      }
      await t.hit('.cg-notebook .sheet-x');
    }
    for(let i=0;i<steps.length;i++){
      if(i===0)await p.hit('[data-cg=start]');
      else await p.hit('[data-ply="'+i+'"]');
      await p.hit('[data-cg=export]');
      const current=await p.locator('textarea[aria-label="FEN 局面"]').inputValue();
      const state=new Chess(current);
      assert.equal(state.fen(),expected[i],'ply '+i+' FEN');
      await p.hit('.cg-notebook .sheet-x');
    }
    await p.hit('[data-cg=end]');
    report.push({round:k+1,moves:steps.length,checkedFrames:expected.length,result:(await p.g()).desk.result.reason});
    console.log('PASS chess',report.at(-1));
  }
  fs.writeFileSync(path.join(out,'chess.json'),JSON.stringify(report,null,2));
  await stop();
}
run(main).catch(failure);
