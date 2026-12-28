'use strict';
const {run,wait,assert,out,failure}=require('./play_local.cjs');
const {desk,cursor,checkRack}=require('./desk_play.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const report={rounds:[],actions:{},reloaded:false,quick:0,waits:0,guard:0,passive:0};
async function checkWaits(locator,view,kinds){
  const got=await locator.locator('.ds-targets>span').evaluateAll(list=>list.map(el=>[
    +el.querySelector('[data-family]').dataset.family,Number(el.textContent.split('×').at(-1))
  ]));
  assert.deepEqual(got,kinds.map(k=>[k,4-view.visible[k]]));
}
const rack='#ds-hand .ds-pick',picked=t=>t.locator(rack+'[aria-pressed=true]').evaluateAll(list=>list.map(n=>+n.dataset.card));
const cmd=(t,a)=>t.hit('[data-desk="'+a+'"]');
const tile=(t,id)=>t.hit(rack+'[data-card="'+id+'"]');
async function explore(t){
  assert.equal((await checkRack(t,rack)).collisions,0);
  await cmd(t,'help');
  assert.equal(await t.locator('[data-quick]').isChecked(),!t.phone);
  if(t.phone)await t.hit('[data-digits]');
  await t.hit('.sheet-x');
  await wait(250);
  assert.equal((await t.locator('#ds-hand .ds-digits').count())>0,t.phone);
  if(t.phone){
    const from=await cursor(t,rack,0);
    await t.touch('Start',from);await wait(340);await t.waitForSelector('.hand-lens');
    await t.snap('lens');await t.touch('End');await wait(120);
    assert.deepEqual(await picked(t),[]);
  }
  const {hand}=await t.v(),a=hand[0],b=hand.find(x=>x.suit!==a.suit);
  await tile(t,a.id);
  if(b)await tile(t,b.id);
  assert.deepEqual(await picked(t),[a.id]);
  await cmd(t,'clear');assert.deepEqual(await picked(t),[]);
  await t.snap('plain');
}
async function play(b){
  const {p,q,sides,start,all,active,stop}=await desk(b,'mahjong',['desktop','phone','side','small']);
  for(let i=1;i<=4;i++){
    if(i===2){await sides[2].orient('narrow');await sides[3].orient('tablet')}
    if(i===3){await sides[2].setViewportSize({width:568,height:320});sides[2].device='tiny';await sides[3].orient('small')}
    if(i===4){await sides[2].orient('side');await sides[3].orient('small')}
    await start(i===1?null:'[data-desk=next]');
    await all(t=>t.snap('start-'+i));
    if(i===1)await all(explore);
    let steps=0,balance=55;
    while((await p.g()).phase==='playing'&&steps++<180){
      const t=(await active())[0];assert(t);
      const g=await t.g(),v=g.desk,a=v.advice,L=v.legal;
      assert.equal(v.round,i);
      if(v.phase==='play'&&Number.isInteger(g.feed.at(-1)?.face)&&v.window?.kind!=='rob'){
        const kind=g.feed.at(-1).face;
        assert.equal(await t.locator('.ds-seal>.ds-tile').getAttribute('aria-label'),(1+kind%9)+'万条筒'[Math.floor(kind/9)]);
      }
      for(const h of v.players)if(!h.won)assert.equal(h.hand,null);
      assert.equal(v.roundDeltas.reduce((s,x)=>s+x,0),0);
      assert(v.wallCount<=balance);balance=v.wallCount;
      assert(v.visible.every(n=>n>=0&&n<=4));
      if([5,12,27,41,53].includes(steps))await all(t=>t.snap('run-'+i+'-'+steps));
      if(steps===32){
        await cmd(t,'river');await wait(265);await t.snap('river-'+i);
        assert.equal(await t.locator('.ds-modal article').count(),4);
        await t.hit('.sheet-x');
        if(!report.reloaded){await t.rejoin();assert.deepEqual((await t.v()).hand,v.hand);report.reloaded=true}
      }
      const action=L.hu?'hu':L.gang.length?'gang':a.type;
      if(action==='exchange'){
        await cmd(t,'hint');
        const ids=await picked(t);
        assert.equal(ids.length,3);assert.equal(new Set(v.hand.filter(c=>ids.includes(c.id)).map(t=>t.suit)).size,1);
        assert.deepEqual(ids.sort(),a.tiles.sort());await cmd(t,'exchange');
      }else if(action==='que'){
        assert.equal(v.exchange.received.length,3);await cmd(t,'que:'+a.suit);
      }else if(action==='discard'){
        const cant=v.hand.find(c=>!L.discard.includes(c.id));
        if(cant&&report.guard<8){
          await tile(t,cant.id);assert.equal((await picked(t)).length,0);report.guard++;
        }
        let chosen=a.tile;
        if(await t.locator('[data-desk=waits]').count()&&report.waits<12){
          await cmd(t,'waits');await wait(230);
          const button=t.locator('.ds-waits [data-select]').first();
          chosen=+await button.getAttribute('data-select');
          assert(v.waits[Math.floor(chosen/4)].length);
          await checkWaits(button,v,v.waits[Math.floor(chosen/4)]);
          if(report.waits<3)await t.snap('waits-'+i);
          await t.hit(button);report.waits++;
        }else if(steps%4===0)await tile(t,chosen);
        else await cmd(t,'hint');
        assert.deepEqual(await picked(t),[chosen]);
        assert(L.discard.includes(chosen));
        assert.equal(await t.locator('#ds-hand .ds-alike').count(),v.hand.filter(x=>Math.floor(x.id/4)===Math.floor(chosen/4)).length);
        if(t.phone&&steps<=17){
          await tile(t,chosen);assert.deepEqual(await picked(t),[]);
          assert.equal((await t.g()).serial,g.serial);
          await tile(t,chosen);
        }
        if(!t.phone&&(steps%4===1||report.quick<2)){await tile(t,chosen);report.quick++}
        else await cmd(t,'discard');
      }else if(action==='gang'){
        await t.snap('gang-'+i);
        await cmd(t,'gang:'+L.gang[0].tile);
      }else{
        assert(['peng','hu','pass'].includes(action));
        if(action==='hu')await t.snap('hu-'+i);
        await cmd(t,action);
      }
      report.actions[action]=(report.actions[action]||0)+1;
      await t.next(g);
      if(action==='discard'&&report.passive<5){
        const after=await t.g(),view=after.desk;
        if(after.phase==='playing'&&!view.active&&view.waits.now?.length){
          await cmd(t,'waits');
          await checkWaits(t.locator('.ds-waiting'),view,view.waits.now);
          if(!report.passive){await wait(210);await t.snap('current-waits')}
          await t.hit('[data-journal-back]');report.passive++;
        }
      }
    }
    const g=await p.g(),v=g.desk;
    assert.equal(g.phase,'ended');assert.equal(g.continuing,i<4);
    assert.equal(v.result.deltas.reduce((n,x)=>n+x,0),0);
    assert.equal(v.scores.reduce((n,x)=>n+x,0),0);
    const earned=[0,0,0,0];for(const e of v.ledger){earned[e.from]-=e.amount;earned[e.to]+=e.amount}
    assert.deepEqual(earned,v.result.deltas);
    await wait(250);await all(t=>t.snap('over-'+i));
    await q.hit('.ds-result summary');await q.snap('ledger-'+i,true);
    await print(sides[i%4],'mahjong',i,'[data-desk=print]');
    report.rounds.push({steps,reason:v.result.reason,hu:v.players.filter(p=>p.won).length,ledger:v.ledger.length});
    console.log(i,report.rounds.at(-1));
  }
  await stop();console.log('PASS',report);
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(report,null,2));
}
run(play).catch(failure);
