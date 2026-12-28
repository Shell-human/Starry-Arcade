'use strict';
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const fs=require('node:fs'),path=require('node:path');
const keys=process.argv.slice(2);
const list=keys.length?keys:['gomoku','connect4','xiangqi','othello','battleship'];
const rounds=Number(process.env.ROUNDS||2);
const progress=[];
async function print(t,key,round,control='[data-keep-frame]'){
  await t.hit(control);
  await t.until(()=>document.querySelector('.print-art')?.naturalWidth===1080);
  assert.equal(await t.locator('.print-art').evaluate(im=>im.naturalHeight),1350);
  const digest=()=>t.locator('.print-art').evaluate(im=>[im.src.length,im.src.slice(-145)]);
  const a=await digest();
  assert(a[0]>18000);
  await t.snap('print-'+key);
  if(await t.locator('.print-panel input').count()){
    assert.equal(await t.locator('.print-panel input').isChecked(),false);
    await t.hit('.print-panel input');assert.notDeepEqual(a,await digest());
    await t.hit('.print-panel input');assert.deepEqual(a,await digest());
  }
  if(round===1){
    const [d]=await Promise.all([t.waitForEvent('download'),t.hit('.save-print')]);
    const file=path.join(out,key+'-print.png');
    await d.saveAs(file);
    assert.equal((await d.failure()),null);
    const png=fs.readFileSync(file);
    assert.equal(png.readUInt32BE(16),1080);assert.equal(png.readUInt32BE(20),1350);
  }
  await t.hit('.print-panel .sheet-x');
}
async function setPrefs(t,confirm,theme,numbers){
  await t.hit('.board-options');
  if(theme)await t.hit('.board-palettes [data-theme="'+theme+'"]');
  if(numbers!=null&&await t.locator('.board-settings [name=numbers]').isChecked()!==numbers)await t.hit('.board-settings [name=numbers]');
  if(await t.locator('.board-settings [name=confirm]').isChecked()!==confirm)await t.hit('.board-settings [name=confirm]');
  await t.hit('.board-settings [data-apply]');
  assert.equal(await t.evaluate(()=>BoardKit.confirm),confirm,'preference');
}
const atGo=(t,r,c)=>t.pos('#gomoku-cv',(34+c*452/14)/520,(34+r*452/14)/520);
async function go(t,i,round){
  const r=(round===1?7:5)+(round===1?0:Math.floor(i/2))+(i%2),
        c=(round===1?4:6)+Math.floor(i/2)-(round>1?2*(i%2):0);
  const here=await atGo(t,r,c);
  if(t.phone&&i<2){
    const start=await atGo(t,r+1,c);
    await t.drag(start,here,async()=>{
      assert(await t.locator('#board-lens').isVisible());
      await t.snap('lens-'+round);
    },true);
    await wait(70);assert.equal((await t.g()).move_count,i);
    await t.drag(start,here,async()=>assert.deepEqual(await t.locator('#board-lens span').innerText(),String.fromCharCode(65+c)+(15-r)));
  }else await t.at(here);
  return [r,c];
}
async function four(t,i,round){
  const col=round===1?(i%2?2:3):(i%2?6:1+Math.floor(i/2));
  const item=t.locator('.c4-col').nth(col);
  if(t.phone&&i<2)await t.drag(await t.pos('.c4-col'),await t.pos(item),async()=>{
    assert(await item.evaluate(n=>n.classList.contains('aim-hover')));await t.snap('c4-aim');
  });
  else await t.hit(item);
  return [round===1||i%2?5-Math.floor(i/2):5,col];
}
async function reversi(t,i,round){
  const g=await t.g();
  const weight=([y,x])=>g.flip_counts[y+','+x]+([0,7].includes(x)&&[0,7].includes(y)?25:0);
  const moves=g.valid_moves.sort((a,b)=>weight(b)-weight(a));
  const [r,c]=moves[round===1?0:(i*3+round)%moves.length];
  const target=t.locator('.ot-cell').nth(8*r+c);
  if(t.phone&&i<2)await t.drag(await t.pos('.ot-cell'),await t.pos(target),async()=>{
    assert.equal(await t.locator('.will-turn').count(),g.flip_counts[r+','+c]);
    await t.snap('reversi-aim');
  });
  else await t.hit(target);
  return [r,c];
}
async function xq(t,i,round){
  const g=await t.g(), f=g.my_side===1;
  const moves=g.legal_moves;
  const move=moves.find(([a,b,r,c])=>g.board[r][c]!=='.')||moves[(i*11+round*3)%moves.length];
  const [r,c,y,x]=move;
  const xy=(a,b)=>t.pos('#xq-cv',(46+(f?8-b:b)*46)/460,(48+(f?9-a:a)*46)/510);
  const from=await xy(r,c),to=await xy(y,x);
  if(i<4){
    await t.drag(from,to,async()=>{if(i<2)await t.snap('xq-drag-'+round)});
  }else{
    await t.at(from);await t.at(to);
  }
  return move;
}
async function fleet(t,i,round){
  const g=await t.g();
  assert.equal(g.opp_ships,undefined);
  const choices=[];
  for(let r=0;r<10;r++)for(let c=0;c<10;c++){
    if(g.my_shots[[r,c]])continue;
    const hits=[[r+1,c],[r-1,c],[r,c+1],[r,c-1]].filter(a=>g.my_shots[a]==='hit').length;
    const score=hits*1000+((r+c+round)%2)*100+((r*17+c*11+round*31)%29);
    choices.push({score,r,c});
  }
  const {r,c}=choices.sort((a,b)=>b.score-a.score)[0];
  const item=t.locator('.bs-board-box:first-child .bs-cell').nth(10*r+c);
  if(t.phone&&i<3)await t.drag(await t.pos('.bs-cell'),await t.pos(item),async()=>{await t.snap('radar-aim')});
  else await t.hit(item);
  return [g.my_side,r,c];
}
async function prepareShips(t,round){
  if(round===1){
    await t.hit('button:has-text("随机重排")');
    await wait(80);
    const g=await t.g();
    const away=new Set(g.my_ships.slice(1).flatMap(s=>s.cells.map(String)));
    const row=g.my_ships[0].cells[0][0]===g.my_ships[0].cells[1][0];
    const cells=Array.from({length:100},(_,i)=>[Math.floor(i/10),i%10]);
    const spot=cells.find(([r,c])=>{
      if(row&&c>5||!row&&r>5||String([r,c])===String(g.my_ships[0].cells[0]))return false;
      return [0,1,2,3,4].every(k=>!away.has(String(row?[r,c+k]:[r+k,c])));
    });
    if(spot){
      const cell=t.locator('.bs-grid .bs-cell').nth(10*spot[0]+spot[1]);
      if(t.phone)await t.drag(await t.pos('.bs-cell'),await t.pos(cell),async()=>assert.equal(await t.locator('.bs-cell.preview').count(),5));
      else await t.hit(cell);
      await t.until(p=>String(Hub.getState().game.my_ships[0].cells[0])===String(p),spot);
    }
  }
  await t.hit('button:has-text("确认布舰")');
}
async function play(b){
  const team=await table(b,list[0],['desktop','phone'],{1:{dpr:2}});
  const {p,q,all,until,turn,phase,start,change,stop}=team;
  const moves=n=>until(n=>Hub.getState().game.move_count===n,n);
  for(const [number,key] of list.entries()){
    if(number)await change(key);
    if(key==='gomoku'){
      await p.hit('.consent-undo input');await until(()=>Hub.getState().game.options.ask_undo);
    }
    for(let round=1;round<=rounds;round++){
      await q.orient(round===1?'phone':'side');
      await start();
      if(key==='battleship')for(const t of [q,p])await prepareShips(t,round);
      await phase('playing');await moves(0);
      if(round===1&&key==='gomoku'){
        const t=await turn(),other=t===p?q:p;
        await t.at(await atGo(t,7,7));await moves(1);
        await t.hit('button:has-text("悔棋")');await other.hit('.undo-pop button:has-text("拒绝")');
        await until(()=>!Hub.getState().game.undo_pending);await moves(1);
        await t.hit('button:has-text("悔棋")');await other.hit('.undo-pop button:has-text("同意")');await moves(0);
      }
      await all(t=>setPrefs(t,true,key==='gomoku'?(round===1?(t.phone?'jade':'dusk'):'honey'):null,key==='gomoku'?round===1:null));
      let i=0;
      while((await p.g()).phase==='playing'){
        const t=await turn();
        assert(t,'no player');
        const method=({gomoku:go,xiangqi:xq,othello:reversi,connect4:four,battleship:fleet})[key];
        const expected=await method(t,i,round);
        if(await t.evaluate(()=>BoardKit.confirm)){
          const btn=t.locator('#board-confirm');
          assert(await btn.isEnabled(),'confirm unavailable '+key+'/'+i);
          assert.equal((await t.g()).move_count,i);
          if(key==='xiangqi'){
            const g=await t.g();
            const index=g.legal_moves.findIndex(m=>String(m)===String(expected));
            assert.equal(await btn.innerText(),'确认 '+g.legal_labels[index]);
          }
          if(i<2)await t.snap(key+'-confirm');
          await t.hit(btn);
        }
        i++;await moves(i);
        const now=await p.g();
        assert.deepEqual(now.last_move,expected,'position '+i+' '+key);
        if(i===3&&now.phase==='playing')await all(t=>setPrefs(t,false));
        if(i===5||i===22){await wait(310);await all(t=>t.snap(key+'-live-'+i,true))}
        if(i===48&&key==='xiangqi'&&now.phase==='playing'){
          // Exercise the agreed end/scorebook path after a long exchange.
          await (await turn()).hit('button:has-text("认输")');await phase('ended');
        }
        assert(i<205);
      }
      await phase('ended');await wait(450);
      await all(t=>t.snap(key+'-end',true));
      await print(round===1?q:p,key,round);
      const [a,b]=await all(t=>t.evaluate(()=>BoardKit.moments(Hub.getState().game)));
      assert.deepEqual(a,b,'both seats must get the same key moves');
      assert.equal(a.keys.at(-1),i);
      assert.equal(a.notes.length,i+1);
      if(a.keys.length>1){
        const peek=round===1?q:p;
        await peek.hit('[data-key-hop]');
        assert.equal(await peek.locator('.board-review input').inputValue(),String(a.keys[0]));
        assert.equal(await peek.locator('.board-info span').textContent(),a.notes[a.keys[0]]);
        assert.equal(await peek.locator('.board-ticks i.current').count(),1);
        await peek.snap(key+'-key',true);
        await peek.locator('.board-review input').focus();await peek.keyboard.press('End');
        assert.equal(await peek.locator('.board-review input').inputValue(),String(i));
      }
      await p.hit('[data-skip="-1"]');
      assert.equal(await p.locator('.board-review input').inputValue(),String(i-1));
      await p.hit('[data-skip="1"]');
      await q.hit('[data-play]');await wait(950);
      assert(+await q.locator('.board-review input').inputValue()>=1);
      await q.hit('[data-play]');await moves(i);
      progress.push({key,round,confirmedMoves:i,ending:key==='xiangqi'&&i===48?'resignation':'played',replayed:true,keys:a.keys});
      fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(progress,null,2));
      console.log('PASS',key,round,i,'moves');
    }
  }
  await stop();
}
module.exports={print};
if(require.main===module)run(play).catch(failure);
