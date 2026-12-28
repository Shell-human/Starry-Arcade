'use strict';
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const words=JSON.parse(execFileSync(process.env.PYTHON||(process.platform==='win32'?'python':'python3'),['-B','-c','from core.wordbanks import BOMBPARTY_WORDS; import json;print(json.dumps(sorted(BOMBPARTY_WORDS)))'],
  {cwd:path.join(__dirname,'..'),encoding:'utf8'}));
const report={words:words.length,four:words.filter(w=>w.length===4).length,submits:0,shots:0,votes:0,rounds:[],offs:0};
const control=(t,k)=>t.hit('[data-bp="'+k+'"]');
async function sample(t,tag){
  const box=await t.evaluate(()=>{
    const nodes=[...document.querySelectorAll('#bp-form input,.bp-gear button,[data-bp=challenge],#bp-left')];
    return nodes.map(b=>[b.id||b.dataset.bp,Math.round(b.getBoundingClientRect().bottom-innerHeight)]).filter(([,dy])=>dy>0);
  });
  if(box.length)console.warn('tray',t.device,tag,box);
  report.offs+=box.length;
  await t.snap(tag);report.shots++;
}
async function select(ts,n,r){
  const {p,until,start}=ts;
  await p.hit('[data-key=blitz][data-value=true]');
  await p.hit('[data-key=kit][data-value=true]');
  await p.selectOption('[aria-label=生命数]','1');
  const four=r===2;
  if(four){
    await p.hit('[data-key=four][data-value=true]');
    await p.hit('[data-bp-mode=chain]');
    await p.selectOption('[aria-label=词语判定]','yes');
  }
  await until(f=>{
    const o=Hub.getState().game.options;return o.blitz&&o.kit&&o.lives===1&&o.four===f&&o.strict===f;
  },four);
  await p.snap('setup-'+r);
  await start();
  await until(()=>Hub.getState().game.cur_pid!=null);
  await ts.all(t=>sample(t,'start-'+r));
}
async function submit(ts,word){
  const g=await ts.p.g(),t=ts.lookup(g.cur_pid);
  await t.fill('#bp-inp',word);
  assert.equal(await t.locator('.bp-check.warning').count(),0);
  if(report.submits%2)await t.press('#bp-inp','Enter');
  else await t.hit('#bp-form button');
  await ts.until(seq=>Hub.getState().game.seq>seq,g.seq);
  const next=await ts.p.g();
  assert.equal(next.last_word,word);
  assert.equal(next.used_count,g.used_count+1);
  assert.equal(next.records.at(-1)[0],word);
  assert(next.cur_pid!==g.cur_pid);
  report.submits++;
}
async function valid(ts){
  const g=await ts.p.g(),ch=g.prompt_char;
  const valid=words.filter(w=>(g.mode==='chain'?w.startsWith(ch):w.includes(ch))&&(!g.options.four||w.length===4)&&!g.records.some(([v])=>v===w));
  const answer=valid.find(w=>!g.options.four||words.some(v=>v.length===4&&v!==w&&v.startsWith(w.at(-1))))||valid[0];
  assert(answer,ch);await submit(ts,answer);
}
async function expire(ts,seconds){
  const {p,lookup,until}=ts,g=await p.g(),victim=lookup(g.cur_pid);
  const balance=await victim.evaluate(()=>Hub.getState().game.deadline-Hub.now());
  await wait(Math.max(10,balance-1250));
  assert.equal((await p.g()).cur_pid,g.cur_pid);
  await victim.until(()=>document.querySelector('.bp-room.danger-time'));
  await victim.snap('warning-'+seconds);
  await until(seq=>{const g=Hub.getState().game;return g.phase==='ended'||g.seq>seq},g.seq,4200);
  const after=await p.g();
  assert.equal(after.players.find(p=>p.id===g.cur_pid).lives,0);
  assert.equal(after.players.reduce((s,p)=>s+p.lives,0),g.players.reduce((s,p)=>s+p.lives,0)-1);
  assert(after.loss.includes('超时'));
}
async function tools(ts){
  const {p,until,all,lookup}=ts;
  const wrong=(await p.g()).prompt_char+'夸夸夸';
  await submit(ts,wrong);
  let g=await p.g(),t=lookup(g.cur_pid);
  const other=lookup(g.players.find(e=>e.id!==g.cur_pid&&e.id!==g.records.at(-1)[1]).id);
  const field=t.locator('#bp-inp');
  await field.fill('候选词');
  const handle=await field.elementHandle();
  await control(other,'challenge');
  await until(()=>Hub.getState().game.votes===1);
  await control(other,'book');
  assert.equal(await other.locator('.bp-book p b').textContent(),wrong);
  assert.equal(await handle.evaluate(input=>input.isConnected&&input.value==='候选词'),true);
  await control(t,'extend');
  await until(()=>Hub.getState().game.extra===3);
  let ext=await t.g();
  assert.equal(ext.deadline-g.deadline,3000);
  assert(!ext.tools.extend&&ext.tools.reroll&&ext.votes===1);
  assert.equal(await handle.evaluate(input=>input.isConnected&&input.value==='候选词'),true);
  await control(t,'reroll');
  await until(seq=>Hub.getState().game.seq>seq,g.seq);
  const swap=await t.g();assert(swap.prompt_char!==g.prompt_char);
  assert.equal(swap.cur_pid,g.cur_pid);assert.equal(swap.deadline,ext.deadline);
  assert(!swap.tools.reroll);assert.equal(swap.votes,1);
  assert.equal(await t.inputValue('#bp-inp'),'');
  await all(a=>sample(a,'vote'));
  await control(t,'challenge');
  await until(()=>Hub.getState().game.loss!=='');
  const after=await p.g();
  assert.equal(await other.locator('.bp-book p b').count(),0,'withdraw a challenged word from the open list');
  await other.hit('.bp-book .sheet-x');
  assert.equal(after.used_count,0);assert.equal(after.cur_pid,g.cur_pid);
  assert.equal(after.records.length,0);
  assert.equal(after.players.find(u=>u.id===g.records.at(-1)[1]).lives,0);
  await all(a=>sample(a,'strike'));
  report.votes+=2;
}
async function runTable(b,r){
  const n=3,ts=await table(b,'bombparty',r===1?['desktop','phone','side']:['desktop','small','narrow'],{2:{reduce:true}});
  const {all,p,q,turn,sides,until,lookup,stop}=ts;
  if(r===2){
    await q.setViewportSize({width:320,height:568});
    await sides[2].setViewportSize({width:568,height:320});
  }
  await select(ts,n,r);
  const current=await turn();
  await current.fill('#bp-inp','123');await current.press('#bp-inp','Enter');
  assert.equal(await current.locator('.bp-check.warning').count(),1);
  if(r===1)await tools(ts);
  for(let j=0;j<Math.min(14,r*6);j++){
    if(r===2&&j===0){
      const g=await p.g(),ids=g.players.map(x=>x.id);
      const spectator=lookup(ids[(ids.indexOf(g.cur_pid)+2)%ids.length]);
      await control(spectator,'book');
      await valid(ts);
      assert.equal(await spectator.locator('.bp-book p b').count(),1,'refresh the open list on a new word');
      await valid(ts);
      assert.equal(await spectator.locator('.bp-book').count(),0);
      assert.equal(await spectator.locator('#bp-inp').count(),1);
      await all(t=>sample(t,'ok-'+r+'-1'));
      j++;
      continue;
    }
    await valid(ts);
    if(j%3===1)await all(t=>sample(t,'ok-'+r+'-'+j));
  }
  let extra=0;
  if(r===2){
    const t=await turn(),before=await t.g();
    assert(before.fuse_dur<4);assert.equal(before.can_challenge,false);
    await control(t,'extend');await until(()=>Hub.getState().game.extra===3);
    const beforeLimit=await t.evaluate(()=>Hub.getState().game.deadline-Hub.now()-3000);
    await wait(beforeLimit+390);
    assert.equal((await p.g()).cur_pid,before.cur_pid);
    extra=await t.evaluate(()=>Hub.getState().game.deadline-Hub.now());
    assert(extra>1850&&extra<2700);
    await expire(ts,1);
    await valid(ts);
  }
  await expire(ts,2);
  const end=await p.g();assert.equal(end.phase,'ended');
  const winner=end.players.find(u=>u.lives);
  assert.equal(end.winner.id,winner.id);assert.equal(end.used_count,end.players.reduce((s,p)=>s+p.words,0));
  await all(t=>t.snap('over-'+r));
  await control(p,'book');await wait(250);
  assert.equal(await p.locator('.bp-book p:not(.sheet-note)').count(),end.used_count);
  await p.snap('words-'+r);await p.hit('.sheet-x');
  await print(q,'bombparty',r,'[data-bp=print]');
  report.rounds.push({r,words:end.used_count,extra});
  console.log('round',report.rounds.at(-1));await stop();
}
async function main(b){
  for(const r of (process.env.ROUNDS||'1,2').split(',').map(Number))await runTable(b,r);
  console.log('PASS',report);
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(report,null,2));
}
run(main).catch(failure);
