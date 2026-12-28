'use strict';
const {run,wait,assert,out,failure}=require('./play_local.cjs');
const {desk,cursor,checkRack}=require('./desk_play.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const report={hands:[],returns:0,plays:0,passes:0,partial:0,twins:0,alarms:0,reloaded:false};
const hand='#ds-hand .ds-pick',picked=t=>t.locator(hand+'[aria-pressed=true]').evaluateAll(list=>list.map(n=>+n.dataset.card));
const cmd=(t,a)=>t.hit('[data-desk="'+a+'"]');
async function swipes(t){
  const at=i=>cursor(t,hand,i);
  const m=await checkRack(t,hand);
  assert.equal(m.collisions,0,t.device+JSON.stringify(m));
  assert.equal(m.items,27);
  const from=await at(1),to=await at(8),mid=await at(4);
  if(t.phone){
    await t.touch('Start',from);await wait(300);await t.waitForSelector('.card-cursor');
    await t.snap('lens');
    await t.touch('Move',to);await wait(50);assert.equal((await picked(t)).length,8);
    await t.touch('Move',mid);await wait(70);assert.equal((await picked(t)).length,4);
    await t.touch('Cancel');await wait(50);assert.deepEqual(await picked(t),[]);
  }else{
    await t.locator(hand).nth(0).focus();await t.keyboard.press('Shift+ArrowRight');
    assert.equal((await picked(t)).length,2);
    await t.keyboard.press('Escape');assert.deepEqual(await picked(t),[]);
  }
  await t.drag(from,to,async()=>{assert.equal((await picked(t)).length,8);await t.snap('drag')});
  await t.drag(await at(8),await at(1));
  assert.deepEqual(await picked(t),[]);
  await t.drag(await at(3),await at(21));
  assert.equal((await picked(t)).length,19);
  await t.drag(await at(21),await at(3));
  assert.deepEqual(await picked(t),[]);
  await cmd(t,'sort');await t.snap('suits');await cmd(t,'sort');
}
async function play(b){
  const {p,q,sides,start,all,active,stop,lookup}=await desk(b,'guandan',['desktop','phone','side','small']);
  for(let i=1;i<=3;i++){
    if(i===2){await sides[2].orient('narrow');await sides[3].orient('tablet')}
    if(i===3){await sides[2].setViewportSize({width:568,height:320});sides[2].device='tiny';await sides[3].orient('small')}
    await start(i===1?null:'[data-desk=next]');
    await all(t=>t.snap('start-'+i));
    if(i===1)await all(swipes);
    let acts=0,count=0,left=108,bombs=0;
    while((await p.g()).phase==='playing'&&acts++<335){
      const t=(await active())[0];assert(t);
      const g=await t.g(),v=g.desk,a=v.advice;
      assert.equal(v.round,i);assert.equal(v.revealed,null);
      assert.equal(v.handCounts.reduce((a,n)=>a+n,0),left);
      const low=v.handCounts.filter(n=>n>0&&n<=2).length;
      assert.equal(await t.locator('.ds-seat .ds-few').count(),low);
      if(low&&report.alarms++===0){await wait(335);await all(t=>t.snap('last-pair'))}
      if(v.finished.length&&acts%8===0){
        const done=lookup(g.seats[v.finished[0]]);
        assert.equal(await done.locator('#ds-actions [data-desk=sort]').count(),0);
      }
      assert.equal(g.plays.length,Math.min(16,count));
      const reader=acts===20?sides.find(s=>s.phone&&s!==t):null;
      let pin;
      if(reader){
        await cmd(reader,'log');await wait(220);
        pin=await reader.evaluate(()=>{
          const pane=document.querySelector('.table-journal');
          pane.scrollTop=142;
          const edge=pane.querySelector('[data-journal-back]').getBoundingClientRect().bottom;
          const row=[...pane.querySelectorAll('li')].find(el=>el.getBoundingClientRect().bottom>edge);
          return [row.dataset.keep,row.getBoundingClientRect().top-edge];
        });
      }
      if(acts===4||acts===12||acts===33)await all(t=>t.snap('run-'+i+'-'+acts));
      if(acts===15){
        await cmd(t,'log');await wait(200);await t.snap('log');
        assert.equal(await t.locator('.table-journal li').count(),g.plays.length);
        await t.hit('.sheet-x');
        if(!report.reloaded){await t.rejoin();assert.deepEqual((await t.g()).plays,g.plays);report.reloaded=true}
      }
      if(a.type==='return'){
        await cmd(t,'hint');assert.deepEqual(await picked(t),[a.card]);await t.snap('tribute');
        await cmd(t,'return');report.returns++;
      }else if(a.type==='pass'){
        await cmd(t,'pass');report.passes++;
      }else{
        assert.equal(a.type,'play');
        const twin=v.hand.find(c=>!a.cards.includes(c.id)&&v.hand.some(x=>a.cards.includes(x.id)&&x.rank===c.rank&&x.suit===c.suit));
        if(twin&&report.twins<8){
          await t.hit(hand+'[data-card="'+twin.id+'"]');assert.deepEqual(await picked(t),[twin.id]);
          await cmd(t,'hint');assert((await picked(t)).includes(twin.id),'same-face hint preserves touched card');report.twins++;
        }else if(acts%6===1){
          const id=a.cards[0];
          await t.hit(hand+'[data-card="'+id+'"]');assert.deepEqual(await picked(t),[id]);
          await cmd(t,'hint');assert((await picked(t)).includes(id));
          report.partial++;
        }else await cmd(t,'hint');
        const ids=await picked(t);assert(ids.length);assert.equal(await t.locator('[data-desk=play]').isDisabled(),false);
        if(acts<=2)await t.snap('chosen-'+i);
        await cmd(t,'play');left-=ids.length;report.plays++;
      }
      await t.next(g);
      if(reader){
        const shift=await reader.evaluate(([code,before])=>{
          const pane=document.querySelector('.table-journal');
          const edge=pane.querySelector('[data-journal-back]').getBoundingClientRect().bottom;
          return pane.querySelector('[data-keep="'+code+'"]').getBoundingClientRect().top-edge-before;
        },pin);
        assert(Math.abs(shift)<=2,'scrolled history moved '+shift+'px');
        await reader.hit('[data-journal-back]');
      }
      if(a.type==='return')continue;
      const s=await t.g(),entry=s.plays.at(-1);count++;
      assert.equal(entry.seat,v.seat);assert.equal(entry.kind==='pass',a.type==='pass');
      if(['bomb','jokerbomb','straightflush'].includes(entry.kind))bombs++;
      if(acts%9===0)await all(async r=>assert.deepEqual((await r.g()).plays,s.plays));
    }
    const g=await p.g(),v=g.desk;
    assert.equal(g.phase,'ended');
    assert.equal(g.continuing,true);
    assert.equal(v.handCounts.reduce((n,x)=>n+x,0),left);
    assert.equal(v.result.order.length,4);assert.equal(new Set(v.result.order).size,4);
    await wait(230);await all(t=>t.snap('over-'+i));
    await print(sides[i%4],'guandan',i,'[data-desk=print]');
    report.hands.push({acts,count,bombs,left,up:v.result.up});
    console.log(i,report.hands.at(-1));
  }
  await stop();
  console.log('PASS',report);
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(report,null,2));
}
run(play).catch(failure);
