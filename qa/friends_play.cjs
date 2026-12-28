'use strict';
const {seat,table,run,out,failure,assert,wait}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const report={games:[],checks:0,nudges:0,swaps:0,answers:0,scoreChecks:0,downloads:0,off:0};
const view=async t=>(await t.g()).classic;
const me=v=>v.players.find(p=>p.is_me);
const hit=(t,cmd)=>t.hit('[data-ft="'+cmd+'"]');
const yes=async(t,cmd)=>{await hit(t,cmd);await hit(t,'yes')};
const close=t=>t.hit('.ft-pop .sheet-x');
async function sample(t,tag){
  await wait(275);
  const off=await t.evaluate(()=>{
    const pane=document.querySelector('.ft-pop'),area=pane||document.querySelector('.ft-table');
    return [...area.querySelectorAll('button,input,select')].filter(e=>{
      const b=e.getBoundingClientRect();
      const key=['spin','answer','hit','batch','truth','dare','show','print','hide','scores','graph'].includes(e.dataset.ft);
      return b.left<0||b.right>innerWidth+1||(key&&(b.bottom>innerHeight+1||b.top<0))||
        (e.tagName==='BUTTON'&&e.scrollWidth-e.clientWidth>2);
    }).map(e=>[e.dataset.ft||e.tagName,Math.round(e.getBoundingClientRect().bottom-innerHeight),e.scrollWidth-e.clientWidth]);
  });
  if(off.length)console.log('off',tag,t.device,off);
  report.off+=off.length;
  await t.snap(tag);
}
async function setup(b,key,devices,settings={}){
  const ts=await table(b,key,devices,{2:{reduce:true},3:key==='score'?{name:'=10+4'}:{}});
  const {p,q,until,all,sides}=ts;
  for(const t of sides){
    if(t.device==='small')await t.setViewportSize({width:320,height:568});
    if(t.device==='narrow')await t.setViewportSize({width:568,height:320});
  }
  for(const [name,value] of Object.entries(settings)){
    await p.hit('[data-preset='+name+'][data-option='+value+']');
    await until(([k,v])=>Hub.getState().game.classic.settings[k]===v,[name,value]);
  }
  await p.snap(key+'-setup');
  ts.ids=(await view(p)).players.map(p=>p.id);
  ts.joinLate=async(device)=>{
    const t=await seat(b,device,sides.length);
    await t.join((await p.state()).code);
    sides.push(t);
    await until(n=>Hub.getState().players.length===n,sides.length);
    ts.ids.push((await t.state()).you);
    return t;
  };
  return ts;
}
async function begin(ts,tag){
  await ts.start();
  await ts.all(t=>sample(t,tag+'-start'));
}
async function end(ts,tag,n=1){
  const {p,q,phase,all,sides}=ts;
  await phase('ended');
  const v=await view(p);
  assert(v.winner);
  await all(t=>sample(t,tag+'-end'));
  await print(n>1?p:q,v.game,n,'[data-ft=print]');
  report.games.push({key:v.game,tag,n:sides.length,round:v.round??v.hits.length,winner:v.winner});
  console.log('round',report.games.at(-1));
}
async function verifyHeart(ts){
  const views=await ts.all(view);
  for(const v of views){
    if(v.phase==='ended'){assert(v.players.every(p=>p.card));continue}
    assert(!('card'in me(v)));
    const seen=new Set(v.players.map(p=>p.card));
    assert.equal(seen.size,v.players.length);
    for(const p of v.players.filter(p=>!p.is_me)){
      assert(p.card);
      for(const x of views)if(x.me_id!==p.id)assert.equal(x.players.find(q=>q.id===p.id).card,p.card);
      report.checks++;
    }
  }
}
async function heart(b,three){
  const ts=await setup(b,'heart',three?['phone','desktop','narrow','side','small']:['desktop','small','phone'],
    three?{mode:'three',pack:'voice',redraw:'once'}:{pack:'motion'});
  const {p,q,sides,ids,until,all,stop}=ts,tag='heart-'+(three?'three':'free');
  await begin(ts,tag);
  if(!three)await ts.joinLate('side');
  await verifyHeart(ts);
  const card=await q.innerText('[data-who="'+ids[0]+'"] b');
  await q.evaluate(()=>window.dispatchEvent(new Event('blur')));
  assert.equal(await q.innerText('[data-who="'+ids[0]+'"] b'),'已盖牌');
  await q.snap(tag+'-hidden');await hit(q,'hide');
  assert.equal(await q.innerText('[data-who="'+ids[0]+'"] b'),card);
  if(three){
    await q.hit('[data-ft=remind][data-who="'+ids[0]+'"]');
    assert.equal(await q.locator('.ft-heart-pop .ft-big').textContent(),card);
    await yes(p,'swap');
    await until(()=>Hub.getState().game.classic.players[0].revision===1);
    assert.equal(await p.locator('[data-ft=swap]').count(),0);
    assert.equal(await q.locator('.ft-heart-pop').count(),0,'dismiss stale reminder after friend swaps card');
    assert.notEqual(await q.innerText('[data-who="'+ids[0]+'"] b'),card);
    assert.equal(me(await view(p)).score,0);report.swaps++;
  }
  for(const t of [sides[2],p]){
    await t.hit('[data-ft=remind][data-who="'+ids[1]+'"]');
    await sample(t,tag+'-request');await hit(t,'ping');
    await q.until(()=>Hub.getState().game.classic.reminders.length===1);
    assert(!(await view(p)).reminders.length);
    assert(!(await view(sides.at(-1))).reminders.length);
    await sample(q,tag+'-reminder');
    if(t===sides[2]){
      await hit(q,'dismiss');
      await q.until(()=>!Hub.getState().game.classic.reminders.length);
      assert((await view(t)).players[1].reminded);
    }
    report.nudges++;
  }
  const sequence=three?[1,2,1,3,0,0,1]:[1,2,0,3,2,2];
  await hit(p,'log');
  for(const i of sequence){
    const t=sides[i];
    const old=await view(t);
    const card=(await view(sides[(i+1)%sides.length])).players[i].card;
    await yes(t,'hit');
    await until(([i,n])=>Hub.getState().game.classic.players[i].score===n,[i,old.players[i].score+1]);
    const v=await view(t);
    if(old.hits.length===0){
      assert.equal(await p.locator('.ft-hit-rows>div').count(),1,'refresh the open journal');
      await close(p);
    }
    assert.equal(v.last_hit.card,card);
    if(v.phase!=='ended')assert.notEqual((await view(sides[(i+1)%sides.length])).players[i].card,card);
    await verifyHeart(ts);
  }
  if(!three)await yes(p,'end');
  await end(ts,tag,three?1:2);
  await hit(q,'log');assert.equal(await q.locator('.ft-hit-rows>div').count(),sequence.length);
  await close(q);await stop();
}
async function truth(b,duet){
  const ts=await setup(b,'truth',duet?['phone','desktop','small','side','narrow']:['desktop','phone','side','small'],
    duet?{mode:'sync'}:{deck:'warm'});
  const {p,q,sides,until,ids,lookup,stop,all}=ts,tag=duet?'duet':'draw';
  await begin(ts,tag);
  const dealt=new Set(),questions=new Set();
  let synced=0,answered=0;
  for(let r=1;r<=6;r++){
    await hit(p,'spin');await until(r=>Hub.getState().game.classic.round===r,r);
    const s=await view(p),star=sides[ids.indexOf(s.current)];
    if(dealt.size===sides.length)dealt.clear();
    assert(!dealt.has(s.current));dealt.add(s.current);
    const angle=await q.locator('.ft-arrow').getAttribute('data-angle');
    assert(Math.abs(+angle-ids.indexOf(s.current)*360/ids.length)<.01);
    if(r===1||r===4)await all(t=>sample(t,tag+'-draw-'+r));
    if(!duet){
      const kind=r%2?'truth':'dare';
      await hit(star,kind);
      await until(k=>Hub.getState().game.classic.kind===k,kind);
      const remember=async()=>{
        const card=(await view(p)).card;
        assert(!questions.has(card));questions.add(card);
        assert.equal((await view(q)).memories.at(-1).card,card);
        return card;
      };
      let prev=await remember();
      await hit(p,'redraw');await until(c=>Hub.getState().game.classic.card!==c,prev);
      prev=await remember();
      await hit(star,'change');await until(c=>Hub.getState().game.classic.card!==c,prev);await remember();
      assert.equal((await view(p)).memories.length,r);
      if(r===3)await all(t=>sample(t,tag+'-card'));
    }else{
      assert(!questions.has(s.sync.question[0]));questions.add(s.sync.question[0]);
      const participating=sides.slice();
      if(r===1){
        await hit(q,'people');
        const late=await ts.joinLate('tablet');
        assert.equal(await q.locator('.ft-people>div').count(),sides.length,'show a new arrival in seat list');
        await close(q);
        assert.equal((await view(late)).sync.can_answer,false);
        assert.equal((await view(late)).sync.mine,null);
      }
      const pick=(t,i)=>t.hit('[data-choice="'+i+'"]');
      const main=r%2;
      const other=participating.find(t=>t!==star);
      await pick(star,1-main);await until(()=>Hub.getState().game.classic.sync.count===1);
      await pick(star,main);
      await star.until(i=>Hub.getState().game.classic.sync.mine===i,main);
      if(r===1){
        await hit(star,'mine');
        assert.equal(await star.innerText('.ft-select-answer .ft-big'),s.sync.question[1+main]);
        await star.evaluate(()=>window.dispatchEvent(new Event('blur')));
        assert(!await star.locator('.ft-select-answer').count());
      }
      assert.equal((await view(other)).sync.mine,null);
      let guesses=0,right=0;
      const team=participating.filter(t=>t!==star);
      for(const t of team){
        const snapshot=await view(t);
        assert(!snapshot.sync.result);
        assert(!Object.hasOwn(snapshot.sync,'choices'));
        assert.equal(snapshot.sync.mine,null);
        const choice=r===2||guesses%2?main:1-main;
        await pick(t,choice);
        right+=+(choice===main);guesses++;report.answers++;
        await until(n=>Hub.getState().game.classic.sync.count===n,guesses+1);
        if(r===4){
          await yes(p,'show');break;
        }
      }
      await until(()=>!!Hub.getState().game.classic.sync.result);
      const v=await view(other);
      assert.equal(v.sync.result.answer,main);
      assert.equal(v.sync.result.matched,right);
      synced+=right;answered+=guesses;
      assert.equal(v.sync.synced,synced);assert.equal(v.sync.answered,answered);
      assert.equal(v.completed,r);
      if(r<=2){
        await hit(other,'mine');
        assert.equal(await other.innerText('.ft-select-answer .ft-big'),s.sync.question[1+v.sync.mine]);
        assert((await other.innerText('.ft-select-answer')).includes(r===2?'猜中':'猜错'));
        await close(other);
      }
      if(r===2||r===4)await all(t=>sample(t,tag+'-reveal-'+r));
    }
  }
  await hit(q,'people');assert.equal(await q.locator('.ft-people>div').count(),sides.length);
  await close(q);await yes(p,'end');
  await end(ts,tag,duet?1:2);await stop();
}
async function main(b){
  const args=process.argv.slice(2);
  const want=id=>!args.length||args.includes(id);
  if(want('heart'))for(const rule of [false,true])await heart(b,rule);
  if(want('truth'))for(const mode of [false,true])await truth(b,mode);
  if(want('score'))for(const mode of [false,true])await score(b,mode);
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(report,null,2));
  console.log('PASS',report);
}
run(main).catch(failure);

async function score(b,even){
  const ts=await setup(b,'score',even?['desktop','phone','small','narrow','side']:['phone','desktop','narrow','side'],
    even?{order:'low',balance:'even'}:{});
  const {p,q,sides,until,ids,all,stop}=ts,tag=even?'even':'free';
  await begin(ts,tag);
  // Leave the ledger and graph open on two spectators while the host scores.
  const graphSeat=sides[2];
  await hit(q,'scores');
  await q.hit('.ft-csv input');
  await hit(graphSeat,'graph');
  await graphSeat.hit('.ft-key button:nth-child(2)');
  let live=true;
  let totals=ids.map(()=>0),version=0,round=1;
  const expect=async(n=1)=>{
    version+=n;
    await until(v=>Hub.getState().game.classic.version>=v,version);
    if(live){
      await q.until(a=>JSON.stringify([...document.querySelectorAll('.ft-scroll tbody tr')].map(r=>+r.lastElementChild.textContent))===JSON.stringify(a),totals,1800);
      assert(await q.locator('.ft-csv input').isChecked());
      await graphSeat.until(a=>JSON.stringify([...document.querySelectorAll('.ft-key button b')].map(b=>+b.textContent))===JSON.stringify(a),totals,1800);
      assert.equal(await graphSeat.locator('.ft-key [aria-pressed=true]').getAttribute('data-who'),ids[1]);
    }
    await all(async t=>{
      const v=await view(t);
      assert.equal(v.version,version);
      assert.equal(v.round,round);
      assert.deepEqual(v.players.map(p=>p.score),totals);
      assert.deepEqual((await t.state()).players.map(p=>p.score),totals);
      if(even)assert.equal(totals.reduce((a,b)=>a+b,0),0);
      report.scoreChecks++;
    });
  };
  if(!even){
    // consecutive taps at one coordinate should all credit the intended seat
    const id=ids[1],pos=await p.pos(`[data-score="${id}"] [data-num="1"]`);
    for(let i=0;i<7;i++)await p.at(pos);
    totals[1]=7;await expect(7);
    await p.hit('[data-score="'+ids[2]+'"] [data-ft=edit]');
    await p.hit('[data-val="-10"]');await sample(p,'adjust');
    await p.hit('.ft-values button[type=submit]');totals[2]=-10;await expect();
    await hit(p,'undo');totals[2]=0;await expect();
    await ts.joinLate('small');totals.push(0);await expect(0);
  }
  const choices=[32,-15,-17,0,0];
  for(let i=0;i<3;i++){
    await hit(p,'batch');
    await p.fill('#ft-'+ids[0],'10001');
    assert(await p.isDisabled('.ft-values button[type=submit]'));
    await p.fill('#ft-'+ids[0],''+choices[0]);
    if(even)assert(await p.isDisabled('.ft-values button[type=submit]'));
    await p.fill('#ft-'+ids[1],''+choices[1]);
    await p.fill('#ft-'+ids[2],''+Math.abs(choices[2]));
    await p.hit('[data-id="'+ids[2]+'"] [data-ft=minus]');
    assert(await p.isEnabled('.ft-values button[type=submit]'));
    if(!i)await sample(p,tag+'-draft');
    await p.hit('.ft-values button[type=submit]');
    totals=totals.map((n,i)=>n+choices[i]);await expect();
    await hit(p,'transfer');
    await p.hit('.ft-transfer [data-val="20"]');
    if(i%2)await hit(p,'reverse');
    if(i===1)await sample(p,tag+'-cross');
    await p.hit('.ft-transfer button[type=submit]');
    totals[i%2]-=20;totals[(i+1)%2]+=20;
    await expect();
    await yes(p,'round');round++;await expect();
  }
  await yes(p,'reset');
  const before=totals;
  totals=ids.map(()=>0);round=1;await expect();
  await hit(p,'undo');totals=before;round=4;await expect();
  for(let i=0;i<8;i++){
    await hit(p,'transfer');await p.hit('.ft-transfer [data-val="10"]');
    await p.hit('.ft-transfer button[type=submit]');totals[0]-=10;totals[1]+=10;await expect();
    await yes(p,'round');round++;await expect();
  }
  await graphSeat.focus('.ft-ruler input');
  await graphSeat.keyboard.press('Home');
  await graphSeat.keyboard.press('ArrowRight');
  live=false;
  await hit(p,'transfer');await p.hit('.ft-transfer [data-val="10"]');
  await p.hit('.ft-transfer button[type=submit]');totals[0]-=10;totals[1]+=10;await expect();
  assert.equal(await graphSeat.innerText('.ft-ruler b'),'第 1 局');
  assert.equal(await graphSeat.innerText('.ft-key button:nth-child(3) b'),'-17');
  await q.until(v=>+document.querySelector('.ft-scroll tbody tr td:last-child').textContent===v,totals[0]);
  await hit(p,'undo');totals[0]+=10;totals[1]-=10;await expect();
  await graphSeat.focus('.ft-ruler input');
  await graphSeat.keyboard.press('End');
  await sample(q,tag+'-live-book');
  await sample(graphSeat,tag+'-live-graph');
  await close(q);
  await close(graphSeat);
  const u=await view(q);
  assert.equal(u.rounds.length,8);assert.equal(u.archive.length,3);
  for(let i=0;i<ids.length;i++){
    assert.equal([...u.rounds,...u.archive].reduce((n,r)=>n+(r.deltas[ids[i]]||0),0),totals[i]);
  }
  await all(async t=>{
    await hit(t,'graph');
    assert.equal(await t.locator('.ft-chart svg polyline').count(),sides.length);
    assert.equal(await t.locator('.ft-pop .sheet-x polyline').count(),0);
    assert((await t.locator('.ft-chart svg polyline').first().boundingBox()).width>130);
    await t.hit('.ft-key button:nth-child(3)');
    await t.focus('.ft-ruler input');await t.keyboard.press('Home');
    assert.match(await t.innerText('.ft-ruler b'),/开局/);
    await t.keyboard.press('ArrowRight');
    assert.equal(await t.innerText('.ft-key button:nth-child(3) b'),'-17');
    await t.keyboard.press('End');
    assert.equal(await t.innerText('.ft-key button:nth-child(2) b'),String(totals[1]));
    const chart='.ft-chart svg';
    await t.drag(await t.pos(chart,.91,.52),await t.pos(chart,.16,.52));
    assert.equal(await t.innerText('.ft-ruler b'),'开局');
    await t.drag(await t.pos(chart,.16,.52),await t.pos(chart,.96,.52));
    assert.equal(await t.innerText('.ft-ruler b'),'第 '+round+' 局');
    if(['narrow','side'].includes(t.device)){
      const visible=await t.evaluate(()=>{
        const inside=el=>{
          const r=el.getBoundingClientRect(),m=document.querySelector('.ft-graph').getBoundingClientRect();
          return r.top>=Math.max(0,m.top)-1&&r.bottom<=Math.min(innerHeight,m.bottom)+1;
        };
        return ['.ft-chart svg','.ft-ruler input','.ft-key','.ft-graph h3'].every(s=>inside(document.querySelector(s)));
      });
      assert(visible,'graph and controls should fit landscape');
    }
    await sample(t,tag+'-graph');
    await close(t);
    await hit(t,'scores');
    assert.equal(await t.locator('.ft-scroll thead th').count(),round+2);
    await sample(t,tag+'-book');
  });
  for(const show of [false,true]){
    const t=show?p:q;
    if(show)await t.hit('.ft-csv input');
    const [d]=await Promise.all([t.waitForEvent('download'),hit(t,'save')]);
    const file=path.join(out,tag+'-'+(show?'names':'seats')+'.csv');
    await d.saveAs(file);
    const text=fs.readFileSync(file,'utf8');
    assert.equal(text.charCodeAt(0),0xfeff);
    assert.equal(text.trim().split('\r\n').length,ids.length+1);
    assert.equal(text.includes(u.players[0].name),show);
    assert.equal(text.includes("'=10+4"),show);
    assert(!text.includes(ids[1]));report.downloads++;
  }
  await all(t=>close(t));
  await yes(p,'end');
  await end(ts,tag,even?1:2);
  const v=await view(p);
  const leader=v.players[totals.indexOf((even?Math.min:Math.max)(...totals))];
  assert(v.winner.includes(leader.name));
  await stop();
}
