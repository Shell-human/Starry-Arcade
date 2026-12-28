/* Complete, unaccelerated browser failures. Every human either holds a
 * physical accelerator or explicitly enables the one-race pedal. */
'use strict';
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const reports=[];
async function attempt(browser,mode){
  const trial=mode==='trial',multi=mode==='players';
  const ts=await table(browser,'pitparty',multi?['desktop','phone','side','tablet']:[trial?'phone':'desktop']);
  const {p}=ts;
  const map=trial?'islet':multi?'sprue':'kiln';
  const storage='star.kart.clock.2.'+map;
  if(mode==='cpu'){
    await p.hit('button:has-text("添加 AI")');
    await p.until(()=>Hub.getState().players.length===2);
  }
  await p.send('set_options',{trial,map,pace:'pro'});
  await ts.until(([map,trial])=>Hub.getState().game.options.map===map&&Hub.getState().game.options.trial===trial,[map,trial]);
  const telemetry=await ts.all(async t=>{
    await t.evaluate(()=>{
      const open=HallPrints.open;
      HallPrints.open=opts=>{
        const text=CanvasRenderingContext2D.prototype.fillText;
        window.dnfHeader=opts.info();
        window.dnfLines=[];
        CanvasRenderingContext2D.prototype.fillText=function(...args){
          window.dnfLines.push(String(args[0]));
          return text.apply(this,args);
        };
        try{return open(opts)}finally{CanvasRenderingContext2D.prototype.fillText=text}
      };
    });
    const row={drive:0,gas:0,turn:0,assist:0,aiFrames:0};
    const state=await t.state(),index=state.players.findIndex(x=>x.id===state.you);
    await t.cd.send('Network.enable');
    t.cd.on('Network.webSocketFrameSent',e=>{
      const o=JSON.parse(e.response.payloadData).data;
      if(o?.type!=='drive')return;
      row.drive++;if(o.s)row.turn++;if(o.g)row.gas++;if(o.assist)row.assist++;
    });
    t.cd.on('Network.webSocketFrameReceived',e=>{
      const o=JSON.parse(e.response.payloadData);
      if(o.type==='pit_frame'&&!o.cars[index][5])row.aiFrames++;
    });
    assert.equal(await t.evaluate(k=>localStorage.getItem(k),storage),null);
    return row;
  });
  await ts.start();
  await ts.all(async t=>{
    await t.waitForSelector('.pp-world[data-engine]');
    assert.equal(await t.getAttribute('[data-do=gas]','aria-pressed'),'false');
    const at=ts.sides.indexOf(t);
    if(trial||at%2===1){
      await t.hit('[data-do=gas]');
      assert.equal(await t.getAttribute('[data-do=gas]','aria-pressed'),'true');
    }else if(t.phone){
      await t.touch('Start',await t.pos('[data-drive=gas]'));
    }else await t.keyboard.down('KeyW');
  });
  await ts.until(()=>document.querySelector('.pp-readout time')?.textContent>'0:04',null,14000);
  console.log(mode,'started');
  await p.snap(mode+'-pedal');
  await ts.until(()=>Hub.getState().game.phase==='ended',null,118000);
  const g=await p.g(),rows=g.results;
  assert.equal(rows.length,multi?4:mode==='cpu'?2:1);
  if(mode==='cpu')assert(rows[0].time>0&&!g.roster.find(k=>k.id===rows[0].id).human);
  else assert.match(g.winner,/未冲线|无人冲线/);
  await ts.all(async t=>{
    const index=ts.sides.indexOf(t);
    if(!trial&&index%2===0){if(t.phone)await t.touch('End');else await t.keyboard.up('KeyW')}
    const state=await t.state(),id=state.you;
    const result=rows.find(o=>o.id===id);
    assert.equal(result.time,0);
    assert.equal(state.players.find(o=>o.id===id).score,0);
    assert.equal(await t.evaluate(k=>localStorage.getItem(k),storage),null);
    assert.equal(await t.locator('.pp-podium .dnf').count(),ts.sides.length);
    assert.equal(await t.locator('.pp-podium .me i').textContent(),'—');
    assert.match(await t.locator('.pp-podium .me strong').textContent(),/未冲线/);
    assert.match(await t.locator('.kr-title p').textContent(),/未冲线/);
    await t.snap(mode+'-end',true);
    await print(t,mode+'-'+index,index===0?1:0,'[data-do=print]');
    const [header,lines]=await t.evaluate(()=>[window.dnfHeader,window.dnfLines]);
    assert.match(header.result,/未冲线/);
    assert.doesNotMatch(header.result,/第.*名|完成/);
    assert(lines.includes('未冲线'));
    assert.equal(lines.filter(s=>s==='—').length,ts.sides.length);
    const test=telemetry[index];
    assert.equal(test.turn+test.assist+test.aiFrames,0);
    assert(test.gas>100&&test.gas/test.drive>.92);
  });
  const report={mode,telemetry,result:rows.map(o=>({time:o.time,rank:o.rank,progress:o.progress}))};
  reports.push(report);console.log(JSON.stringify(report));
  await ts.stop();
}
async function play(browser){
  const modes=process.argv.slice(2);
  for(const mode of modes.length?modes:['trial','players','cpu'])await attempt(browser,mode);
  fs.writeFileSync(path.join(out,'kart-timeout.json'),JSON.stringify(reports,null,2));
}
run(play,{args:process.env.FLAT?['--disable-webgl']:['--enable-unsafe-swiftshader']}).catch(failure);
