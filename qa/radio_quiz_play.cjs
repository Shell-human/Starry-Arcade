'use strict';
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const record={games:[],privacy:0,entries:0,swaps:0,adopt:0,refresh:0,expired:0,votes:0,checks:0,bounds:[]};
const sel=(a,v)=>'[data-do="'+a+'"]'+(v==null?'':'[data-v="'+v+'"]');
const hit=(t,a,v)=>t.hit(sel(a,v));
const profiles=['desktop','phone','small','side','narrow','tablet','desktop','phone','desktop','phone','small','side'];
const shot=async(t,tag,full=false)=>{
  await wait(270);
  await t.snap(tag,full);
  const problems=await t.evaluate(()=>{
    const b=[...document.querySelectorAll('#game-stage .pp button,#game-stage .pp input')];
    return b.flatMap(el=>{
      const r=el.getBoundingClientRect();
      const bad=r.width&&((r.left<-1||r.right>innerWidth+1||el.scrollWidth>el.clientWidth+1)||
        (r.bottom>innerHeight+2&&el.matches('[data-do=guess],[data-do=confirm],[type=submit]')));
      return bad?[[el.dataset.do||el.tagName,el.scrollWidth-el.clientWidth,Math.round(r.bottom-innerHeight)]]:[];
    });
  });
  if(problems.length){
    console.log('check bounds',tag,t.device,problems);record.bounds.push({tag,device:t.device,problems});
  }
};
async function refresh(t){
  const phase=(await t.g()).phase;
  await t.reload();await t.waitForSelector('#room-bar');await t.until(ph=>window.Hub?.getState()?.game?.phase===ph,phase);
  record.refresh++;
}
async function seq(ts,n,ph){
  await ts.until(([n,ph])=>Hub.getState().game.phase===ph&&Hub.getState().game.turn===n,[n,ph]);
}
async function choose(t,k,v){
  await hit(t,k,typeof v==='boolean'?+v:v);
  await t.until(([k,v])=>Hub.getState().game.options[k]===v,[k,v]);
}
async function mask(t,keys){
  const visible=()=>t.locator('[data-do=hide]').getAttribute('aria-expanded');
  assert.equal(await visible(),'false');
  await hit(t,'hide');assert.equal(await visible(),'true');
  assert.deepEqual(await t.locator('.pp-words b').evaluateAll(nodes=>nodes.map(n=>n.lastChild.textContent)),keys);
  await t.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert.equal(await visible(),'false');
  assert(await t.locator('.pp-words').innerText().then(s=>!keys.some(k=>s.includes(k))));
}
async function signal(ts,ix,n){
  const g=await ts.p.g();
  const author=ts.lookup(g.writer),own=g.teams[g.active].filter(id=>id!==g.writer).map(ts.lookup);
  const enemy=g.teams[1-g.active].map(ts.lookup),a=await author.g();
  const clues=['一号答复'+n,'快车路口'+n,'比昨天更远'+n];
  await ts.all(async t=>{
    const v=await t.g();
    assert(!('all_words' in v));
    assert.equal('answer' in v,t===author);
    assert.equal('partial' in v,t===author);
    assert.equal('issues' in v,t===author);
    if(t!==author)assert.equal(v.words.some(x=>a.words.includes(x)),v.team===a.team);
    assert.equal(v.archive.length,n-1);
    record.privacy++;
  });
  await mask(author,a.words);
  if(n===1){
    await shot(enemy[0],'receive-'+ix);
    await shot(author,'start-'+ix);
    await hit(author,'hide');
    assert.deepEqual(await author.locator('[data-key-slot]').evaluateAll(bs=>bs.map(b=>+b.textContent)),a.answer);
    await author.fill('[name=c1]',a.words[1]);
    await author.until(()=>!!Hub.getState().game.issues?.[1]);
    assert.equal((await author.g()).partial[1],'');await shot(author,'invalid-'+ix);
  }
  for(let i=0;i<3;i++){
    await author.fill('[name=c'+i+']',clues[i]);
    if(i<2){
      await author.keyboard.press('Enter');
      assert.equal(await author.evaluate(()=>document.activeElement.name),'c'+(i+1));
    }
    record.entries++;
  }
  await author.until(keys=>Hub.getState().game.partial.join()===keys.join(),clues);
  if(n===1){
    await refresh(author);
    assert.deepEqual(await author.locator('[data-form=signal] input').evaluateAll(bs=>bs.map(b=>b.value)),clues);
    assert.equal(await author.locator(sel('hide')).getAttribute('aria-expanded'),'false');
  }
  if(n===2||n===1)await shot(author,'encode-'+ix);
  await author.hit('[data-form=signal] [type=submit]');
  await seq(ts,n,'listen');
  await ts.all(async t=>{
    const v=await t.g();
    assert.deepEqual(v.clues,clues);assert(!('answer' in v));
    assert.equal(v.can_guess,own.includes(t)||(n>2&&enemy.includes(t)));
    record.privacy++;
  });
  const code=a.answer;
  const op=own[0];
  if(n===1||n===3){
    await shot(op,'before-'+ix+'-'+n);
    await shot(enemy[0],'hear-'+ix+'-'+n);
  }
  if(n===1){
    const slots=()=>op.locator('.pp-clues strong').allTextContents();
    await op.hit('#room-bar .room-more');
    await op.keyboard.press('1');
    await op.hit('#modal-root .sheet-x');
    assert.deepEqual(await slots(),['·','·','·'],'room menu must block draft hotkeys');
    await hit(op,'target',2);await hit(op,'digit',code[2]);
    assert.deepEqual(await slots(),['·','·',String(code[2])]);
    assert(await op.isDisabled(sel('guess')));
    await op.until(v=>Hub.getState().game.drafts[Hub.getState().you]?.join()===v,[0,0,code[2]].join());
    assert.deepEqual((await enemy[0].g()).drafts,{});
    if(own.length>1){
      const mate=own.at(-1);
      await hit(mate,'borrow','00'+code[2]);
      assert.equal(await mate.isEnabled(sel('guess')),false);
      await hit(mate,'undo');
    }
    await refresh(op);
    assert.deepEqual(await slots(),['·','·',String(code[2])]);
    await hit(op,'digit',code[0]);
    assert.deepEqual(await slots(),[String(code[0]),'·',String(code[2])]);
    await hit(op,'undo');
    assert.deepEqual(await slots(),['·','·',String(code[2])]);
    await hit(op,'undo');
    assert.deepEqual(await slots(),['·','·','·']);
  }
  if(own.length>1){
    const mate=own.at(-1);
    for(const d of code)await hit(mate,'digit',d);
    await op.waitForSelector(sel('borrow'));
    const remote=await enemy[0].g();
    assert.deepEqual(remote.drafts,{});
    assert.equal((await author.g()).drafts,undefined);
    if(n===1||n===3)await shot(op,'team-'+ix+'-'+n);
    await hit(op,'borrow',code.join(''));record.adopt++;
  }else{
    for(const d of code){
      if(op.phone)await hit(op,'digit',d);
      else await op.keyboard.press(String(d));
    }
  }
  const actual=t=>t.locator('.pp-clues strong').evaluateAll(bs=>bs.map(b=>+b.textContent));
  assert.deepEqual(await actual(op),code);
  await hit(op,'target',1);await hit(op,'digit',code[0]);
  assert.deepEqual(await actual(op),[code[1],code[0],code[2]]);
  await hit(op,'target',0);await hit(op,'digit',code[0]);record.swaps+=2;
  if(n===1){
    await op.until(nums=>Hub.getState().game.drafts?.[Hub.getState().you]?.join()===nums,code.join());
    await refresh(op);
  }
  assert.deepEqual(await actual(op),code);
  if(ix===2&&g.active===0){await hit(op,'target',0);await hit(op,'digit',code[2])}
  if(n>2){
    const rival=enemy[0];
    const copied=ix===3?code.slice().reverse():code;
    for(const d of copied)await hit(rival,'digit',d);
    if(n===3)await shot(rival,'intercept-'+ix);
    await hit(rival,'guess');
    await op.until(()=>Hub.getState().game.submitted.length===1);
    assert.deepEqual((await op.g()).submitted,[1-g.active]);
    assert(!('answer' in (await op.g())));
  }
  if(ix===3&&n===1&&process.env.EXPIRE){
    await ts.until(()=>Hub.getState().game.phase==='receipt',undefined,41000);record.expired++;
  }else await hit(op,'guess');
  await ts.until(()=>['ended','receipt'].includes(Hub.getState().game.phase));
  const post=await ts.p.g(),receipt=post.archive.at(-1);
  assert.deepEqual(receipt.answer,code);
  assert.deepEqual(receipt.own,ix===2&&g.active===0?code.slice().reverse():code);
  assert.deepEqual(receipt.other,n<=2?null:ix===3?code.slice().reverse():code);
  record.checks+=3;
  if(n===1||n===3||post.phase==='ended'){
    const label=post.phase==='ended'?'ended-'+ix:'receipt-'+ix+'-'+n;
    await shot(ts.p,label);await shot(ts.q,label);
  }
  return post;
}
async function radio(b,ix,n){
  const ts=await table(b,'encrypto',profiles.slice(0,n));
  const {p,q}=ts;
  if(ix!==1)await choose(p,'fast',true);
  if(ix===2)await choose(p,'fresh',true);
  if(ix===2){
    await hit(q,'swap');await p.until(()=>Hub.getState().game.teams[0].length===4);
    await hit(p,'shuffle');await p.until(()=>Hub.getState().game.teams[0].length===3);
  }
  await ts.start();
  for(let i=1;i<=16;i++){
    const v=await signal(ts,ix,i);
    if(v.phase==='ended'){
      assert.equal(i,ix===1?5:ix===2?3:16);
      assert.equal(v.winning_team,ix===3?null:1);
      assert.equal(v.all_words.flat().length,8);
      const row={key:'encrypto',n,ix,turn:i,score:v.stats,win:v.winner};
      record.games.push(row);console.log('game',row);
      await print(q,'encrypto',ix,sel('print'));break;
    }
    await hit(p,'next');await seq(ts,i+1,'encode');
  }
  await ts.stop();
}


async function radioBatch(b,which){
  for(const [ix,n] of [[1,4],[2,6],[3,8]])if(!which||ix===which)await radio(b,ix,n);
}
if(require.main===module)run(async b=>{
  const [key,which]=process.argv.slice(2);
  if(!key||key==='radio')await radioBatch(b,+which);
  if(!key||key==='quiz')await fibBatch(b,+which);
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(record,null,2));
  console.log(record);
  assert.deepEqual(record.bounds,[]);
}).catch(failure);

async function fib(b,ix,n,rounds,deck){
  const ts=await table(b,'fibfinder',profiles.slice(0,n));
  const {p,q,sides,all}=ts;
  if(rounds!==4)await choose(p,'rounds',rounds);
  if(deck!=='mixed')await choose(p,'deck',deck);
  if(ix!==1)await choose(p,'finale',true);
  await ts.start();
  const score=Array(n).fill(0),topics=[],questions=new Set();
  const clues=['摇摆青松','欢快风铃','花开正浓','柑橘星球','各色糖果','蜿蜒折线','刀叉剪纸','小小长城','木船悠悠','渔歌未尽','并非如此','照相机里'];
  const form='[data-form=lie] input',submit='[data-form=lie] [type=submit]';
  for(let i=1;i<=rounds;i++){
    await seq(ts,i,'quip');
    const g=await p.g();
    assert.equal(g.multiplier,ix>1&&i===rounds?2:1);
    if(deck!=='mixed')assert.equal(g.deck,deck);
    topics.push(g.deck);assert(!questions.has(g.question));questions.add(g.question);
    await all(async t=>{
      const v=await t.g();
      for(const field of ['truth','choices','votes','lies','spares'])assert(!(field in v));
      assert.equal(v.mine,null);
      assert.equal(v.history.length,i-1);record.privacy++;
    });
    const lies=clues.slice(0,n).map((k,j)=>i===2&&ix===2&&j===2?'答案很长'.repeat(9)+'试试看吧':k);
    if(i===1){
      await shot(p,'question-'+ix);await shot(q,'question-'+ix);
      if(n>4)await shot(sides[4],'ask-'+ix);
      await q.fill(form,lies[1]);
      await refresh(q);assert.equal(await q.inputValue(form),lies[1]);
      await q.focus(form);
      await q.evaluate(()=>{window.qaForm=document.activeElement});
      await q.cd.send('Input.imeSetComposition',{text:'润色中',selectionStart:1,selectionEnd:1});
    }
    const skip=(j)=>i===rounds&&ix===1&&j!==1;
    const write=async j=>{
      const t=sides[j];
      if(skip(j)){await hit(t,'skip');return}
      await t.fill(form,lies[j]);await t.hit(submit);record.entries++;
    };
    await write(0);await q.until(()=>Hub.getState().game.done.length===1);
    if(i===1){
      assert(await q.evaluate(()=>qaForm===document.activeElement&&qaForm.value.includes('润色中')));
      assert.equal((await q.g()).mine,null);assert.equal((await q.g()).done.length,1);
      await q.cd.send('Input.insertText',{text:''});
    }
    if(i===1&&ix===1){
      await q.fill(form,lies[0]);await q.hit(submit);
      await q.until(()=>document.querySelector('#toast')?.textContent.includes('选项中'));
      assert.equal((await q.g()).mine,null);
    }
    for(let j=1;j<n;j++)await write(j);
    await seq(ts,i,'fibvote');
    const chosen=[];
    await all(async(t,j)=>{
      const v=await t.g();
      assert.equal(v.choices.length,Math.max(3,lies.filter((v,j)=>!skip(j)).length+1));
      assert(v.choices.every(x=>Object.keys(x).sort().join()==='own,text'));
      assert(!('truth' in v));assert(!('authors' in v));assert(!('votes' in v));
      const mine=v.choices.filter(a=>a.own);
      assert.equal(mine.length,skip(j)?0:1);
      if(!skip(j)){
        assert.equal(mine[0].text,lies[j]);
        assert.equal(await t.isEnabled(sel('vote',v.choices.findIndex(x=>x.own))),false);
      }
      assert.equal(await t.isEnabled(sel('confirm')),false);
      const ok=v.choices.findIndex(row=>!lies.includes(row.text));
      const fake=v.choices.findIndex(row=>!row.own&&lies.includes(row.text));
      const target=(j+i)%3!==0&&fake>=0?fake:ok;
      await hit(t,'vote',v.choices.findIndex((r,k)=>!r.own&&k!==target));
      if(t.device==='desktop'&&i===1){
        await t.keyboard.press(String.fromCharCode(65+target));
        if(!skip(j))await t.keyboard.press(String.fromCharCode(65+v.choices.findIndex(x=>x.own)));
      }else await hit(t,'vote',target);
      chosen[j]=v.choices[target].text;
      assert.equal(await t.locator(sel('vote',target)).getAttribute('aria-pressed'),'true');
      assert.equal(await t.locator('.pp-choice-text').textContent(),chosen[j]);
      assert.equal((await t.g()).vote,null);
      record.privacy++;
    });
    if(ix===2){
      // Visit the last entry in a crowded list, then restore the intended vote.
      await all(async (t,j)=>{
        const v=await t.g();
        const last=v.choices.findLastIndex(o=>!o.own);
        await hit(t,'vote',last);
        assert.equal(await t.locator(sel('vote',last)).getAttribute('aria-pressed'),'true');
        const initial=v.choices.findIndex(o=>o.text===chosen[j]);
        await hit(t,'vote',initial);
        assert.equal(await t.locator(sel('vote',initial)).getAttribute('aria-pressed'),'true');
        await t.evaluate(()=>window.scrollTo(0,0));
      });
    }
    if(i===1||i===2&&ix===2){
      const tag='ballot-'+ix+'-'+i;
      for(const t of sides.slice(0,6))await shot(t,tag,i===2);
    }
    for(const [j,t] of sides.entries()){
      await hit(t,'confirm');record.votes++;
      if(j+1<n){
        await sides[j+1].until(j=>Hub.getState().game.done.length>=j+1,j);
        assert.equal((await sides[j+1].g()).vote,null);
        assert.equal(await sides[j+1].locator(sel('vote')+'[aria-pressed=true]').count(),1);
      }
    }
    await seq(ts,i,i===rounds?'ended':'receipt');
    const h=(await p.g()).history.at(-1);
    const roster=(await p.state()).players;
    for(let j=0;j<n;j++){
      const who=roster[j];
      const ownAnswer=h.rows.find(x=>x.author===who.id);
      const picked=h.rows.find(x=>x.voters.includes(who.id));
      assert.equal(chosen[j],picked.text);
      assert(!ownAnswer||!ownAnswer.voters.includes(who.id));
      const gain=((chosen[j]===h.truth?1000:0)+(ownAnswer?.voters.length||0)*500)*g.multiplier;
      assert.equal(gain,h.delta[who.id]);score[j]+=gain;
      assert.equal(score[j],who.score);record.checks++;
    }
    if(i===1||i===rounds){await shot(p,'receipt-'+ix+'-'+i);await shot(q,'receipt-'+ix+'-'+i,i===rounds)}
    if(i<rounds)await hit(p,'next');
    else{
      assert.equal(await q.locator('.pp-champs>div').count(),n);
      assert.equal(await p.locator('.pp-log').count(),rounds);
      await p.hit('.pp-log summary');assert((await p.locator('.pp-log[open]').count())===1);
      await print(q,'fibfinder',ix,sel('print'));
    }
  }
  if(deck==='mixed'&&rounds>=4)assert.equal(new Set(topics).size,4);
  const row={key:'fibfinder',ix,n,score,rounds,topics};
  record.games.push(row);console.log('game',row);await ts.stop();
}
async function fibBatch(b,which){
  for(const [ix,n,rounds,deck] of [[1,3,2,'classic'],[2,12,2,'puzzle'],[3,6,4,'mixed'],[4,4,6,'table'],[5,3,8,'word']]){
    if(!which||ix===which)await fib(b,ix,n,rounds,deck);
  }
}
