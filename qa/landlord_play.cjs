'use strict';
const {run,wait,assert,out,failure}=require('./play_local.cjs');
const {desk,cursor,checkRack}=require('./desk_play.cjs');
const {print}=require('./board_play.cjs');
const fs=require('fs'),path=require('path');
const rec={rounds:[],plays:0,passes:0,partial:0,reloaded:false};
const rack='.ld-hand [data-index]';
const marked=async t=>t.locator(rack+'[aria-pressed=true]').evaluateAll(items=>items.map(n=>+n.dataset.id));
const cmd=(t,a)=>t.hit('[data-ld="'+a+'"]');
async function swipes(t){
  const pt=i=>cursor(t,rack,i);
  assert.equal((await checkRack(t,rack)).collisions,0);
  const pos=await pt(0);
  if(t.phone){
    await t.touch('Start',pos);await wait(315);await t.waitForSelector('.card-cursor');
    await t.snap('holding');await t.touch('Cancel');
    assert.equal((await marked(t)).length,0);
  }
  await t.drag(await pt(1),await pt(5),async()=>{
    assert.equal((await marked(t)).length,5);
    await t.snap('selecting');
  });
  assert.equal((await marked(t)).length,5);
  await t.drag(await pt(5),await pt(1));
  assert.deepEqual(await marked(t),[]);
  if(t.phone){
    await t.drag(await pt(3),await pt(13));
    assert.equal((await marked(t)).length,11);
    await t.drag(await pt(13),await pt(3));
    assert.deepEqual(await marked(t),[]);
  }else{
    await t.locator(rack).nth(0).focus();
    await t.keyboard.press('Shift+ArrowRight');
    assert.equal((await marked(t)).length,2);await t.keyboard.press('Escape');
    assert.deepEqual(await marked(t),[]);
  }
  await cmd(t,'sort');await cmd(t,'sort');
  await cmd(t,'count');assert(await t.locator('.ld-counter').isHidden());
  await cmd(t,'count');assert(await t.locator('.ld-counter').isVisible());
}
async function play(b){
  const {p,q,sides,turn,start,all,stop,until}=await desk(b,'doudizhu',['desktop','phone','side']);
  const z=sides[2];
  for(let i=1;i<=3;i++){
    if(i===2){await q.orient('small');await z.orient('narrow')}
    if(i===3){await z.setViewportSize({width:568,height:320});z.device='tiny';await q.orient('phone')}
    await start(i===1?null:'.ld-result .gold');
    await all(t=>t.snap('bidding-'+i));
    if(i===1)await all(swipes);
    const bid=async n=>{
      const t=await turn(),g=await t.g();assert.equal(g.desk.bottom,null);assert.equal(g.plays.length,0);
      await t.hit('[data-ld=bid][value="'+n+'"]');await t.next(g);
    };
    if(i===1){await bid(0);await bid(0);await bid(0);assert.equal((await p.v()).redeals,1)}
    if(i===2){await bid(1);await bid(2)}
    await bid(3);
    const landlord=await turn();
    assert.equal((await landlord.v()).hand.length,20);
    assert.equal((await p.v()).round,i);
    await wait(360);
    await all(async t=>{
      await t.snap('playing-'+i);
      const m=await checkRack(t,rack);
      assert.equal(m.collisions,0,t.device+' initial hand '+JSON.stringify(m));
      assert(m.bottom<=m.height+1,t.device+' initial hand '+JSON.stringify(m));
    });
    let steps=0,played=0,lastCount=54;
    while((await p.g()).phase==='playing'&&steps++<155){
      const t=await turn(),g=await t.g(),v=g.desk;
      assert.equal(v.handCounts.reduce((s,n)=>s+n,0),lastCount);
      const reader=steps===1?sides.find(s=>s.phone&&s!==t):null;
      if(reader)await cmd(reader,'ledger');
      assert.equal(v.played.length+lastCount,54);
      assert.equal(g.plays.length,Math.min(steps-1,16));
      assert.equal(v.revealed,null);
      assert.equal(await t.locator('.ld-counter div span').evaluateAll(a=>a.reduce((n,b)=>n+Number(b.textContent),0)),54-v.played.length-v.hand.length);
      if(steps===5||steps===15)await all(t=>t.snap('step-'+i+'-'+steps));
      if(steps===10){
        await cmd(t,'history');await wait(250);
        assert.equal(await t.locator('.table-journal li').count(),9);
        await t.snap('history');await t.hit('.sheet-x');
        if(!rec.reloaded){await t.rejoin();assert.deepEqual((await t.g()).plays,g.plays);rec.reloaded=true}
      }
      const choice=v.advice;
      if(choice.type==='pass'){
        rec.passes++;
        await cmd(t,'pass');
      }else{
        let part;
        if((steps%6===1||!steps)&&choice.cards?.length){
          part=choice.cards[0];
          const card=t.locator('.ld-hand [data-id="'+part+'"]');
          await t.at(await t.pos(card,.22,.4));assert.deepEqual(await marked(t),[part]);
          rec.partial++;
        }
        await cmd(t,'hint');
        let ids=await marked(t);
        if(part!==undefined)assert(ids.includes(part));
        assert(ids.length>=1);
        const ranks=new Set(v.hand.filter(c=>ids.includes(c.id)).map(c=>c.rank));
        const highlights=await t.locator('.ld-counter .marked').evaluateAll(list=>list.map(el=>+el.dataset.rank));
        assert.deepEqual(new Set(highlights),ranks);
        assert.equal(await t.locator('[data-ld=play]').isDisabled(),false);
        if(steps===1){
          await t.snap('choice-'+i);await cmd(t,'clear');assert.deepEqual(await marked(t),[]);
          await cmd(t,'hint');ids=await marked(t);
        }
        await cmd(t,'play');lastCount-=ids.length;played+=ids.length;rec.plays++;
      }
      await t.next(g);
      const s=await t.g(),most=s.plays.at(-1);
      if(reader){
        const theirs=await reader.v();
        const totals=await reader.locator('.ld-count-key b').evaluateAll(nodes=>nodes.map(b=>+b.textContent));
        assert.deepEqual(totals,[54-theirs.hand.length-played,theirs.hand.length,played]);
        await wait(200);await reader.snap('counter-'+i);
        await reader.hit('[data-journal-back]');
      }
      assert.equal(most.seat,v.seat);
      assert.equal(most.kind==='pass',choice.type==='pass');
      if(most.kind!=='pass'){
        const publicMove=s.desk.lastMoves[v.seat];
        assert.deepEqual(most.cards,publicMove.cards.map(c=>[c.rank,c.suit]));
      }
    }
    const g=await p.g(),v=g.desk;
    assert.equal(g.phase,'ended');assert.equal(v.result.deltas.reduce((n,x)=>n+x,0),0);
    assert.equal(g.continuing,i<3);
    assert.equal(v.played.length,played);
    await wait(310);await all(t=>t.snap('over-'+i));
    await print(sides[i%3],'doudizhu',i,'[data-ld=print]');
    rec.rounds.push({steps,played,bombs:v.result.bombs,landlord:v.result.landlordWin});
    console.log(i,rec.rounds.at(-1));
  }
  await stop();
  console.log('PASS',rec);
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(rec,null,2));
}
run(play).catch(failure);
