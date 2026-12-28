'use strict';
const {run,wait,assert,out,failure}=require('./play_local.cjs');
const {desk}=require('./desk_play.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const report={games:[],blind:0,matched:0,manual:0,bought:0,discounts:0,noble:0,change:0,check:0,reloaded:false};
const cmd=(t,a)=>t.hit('[data-desk="'+a+'"]');
const hues=['white','blue','green','red','black'];
const sum=o=>Object.values(o).reduce((s,x)=>s+x,0);
async function audit(t,v){
  const m=v.players[v.seat];
  const stock=[...v.market.flat().filter(Boolean),...m.reserved];
  for(const k of [...hues,'gold'])assert.equal(v.bank[k]+v.players.reduce((s,p)=>s+p.tokens[k],0),k==='gold'?5:[0,0,4,5,7][v.players.length]);
  for(const p of v.players){
    assert(p.reserved.length<=3);
    assert.equal(p.points,p.cards.reduce((s,k)=>s+k.points,0)+p.nobles.length*3);
    assert.equal(p.cards.length,sum(p.bonuses));
  }
  for(const k of stock){
    const missing=hues.reduce((s,c)=>s+Math.max(0,k.cost[c]-m.bonuses[c]-m.tokens[c]),0);
    assert.equal(v.buys.includes(k.id),v.phase==='play'&&missing<=m.tokens.gold);
    report.check++;
  }
  assert.equal(await t.locator('.dx-offer.available').count(),v.buys.length);
  if(v.phase==='play')assert.equal(await t.locator('.dx-offer').count(),stock.length);
}
async function openDetails(t,id,n){
  await cmd(t,'gc:'+id);await cmd(t,'price:'+id);
  await wait(235);assert(await t.locator('.dx-prices').isVisible());
  await t.snap('prices-'+n);
  await t.hit('.sheet-x');
}
async function play(b){
  for(const n of [2,4,3]){
    const profiles=['desktop','phone','side','small'].slice(0,n);
    const {p,q,sides,start,all,turn,stop}=await desk(b,'gems',profiles,{3:{reduce:true}});
    if(n===3){
      await sides[2].setViewportSize({width:568,height:320});sides[2].device='tiny';
      await q.setViewportSize({width:320,height:568});q.device='short';
    }
    await start();
    await all(t=>t.snap('start-'+n));
    let steps=0,turns=0,holds=0,peakScroll=0;
    while((await p.g()).phase==='playing'&&steps++<380){
      const t=await turn(),g=await t.g(),v=g.desk,a=v.advice,m=v.players[v.seat];
      await audit(t,v);
      assert.equal(v.turn,v.seat);
      if([4,9,15,28,45,60,80,105].includes(steps))await all(r=>r.snap('run-'+n+'-'+steps));
      if(steps===1){
        const k=v.nobles[0];
        await cmd(t,'noble:'+k.id);await wait(200);
        assert.equal(await t.locator('.dx-lord-detail div').count(),hues.filter(c=>k.need[c]>0).length);
        await t.snap('noble-'+n);await t.hit('.sheet-x');
        await openDetails(t,v.market[1][0].id,n);
        await cmd(t,'clear');
        await cmd(t,'token:white');assert(await t.locator('[data-desk=confirm]').isDisabled());
        await cmd(t,'token:white');assert.equal(await t.locator('[data-desk=confirm]').isDisabled(),false);
        await t.snap('pair-'+n);
        await cmd(t,'token:white');assert(await t.locator('[data-desk=confirm]').isDisabled());
      }
      let type=a.type,id;
      if(v.phase==='play'){
        turns++;
        if(turns<=n){
          await cmd(t,'reserve:1');type='reserve';report.blind++;
          assert.equal(await t.locator('[data-desk=confirm]').innerText(),'确认盲抽');
        }else if(turns<=n*2){
          const k=v.market[0].find(k=>k&&hues.some(c=>v.bank[c]&&k.cost[c]>m.bonuses[c]+m.tokens[c]));
          if(k){
            await openDetails(t,k.id,n);
            if(await t.locator('[data-desk^="match:"]').count()){
              await cmd(t,'match:'+k.id);type='take';report.matched++;
              await t.snap('plan-'+n);
            }else{await cmd(t,'clear');await cmd(t,'advise')}
          }else await cmd(t,'advise');
        }else if(a.type==='buy'&&steps%3){
          id=a.card;
          const card=[...v.market.flat(),...m.reserved].find(x=>x?.id===id);
          await cmd(t,'gc:'+id);
          if(hues.some(c=>m.bonuses[c]&&card.cost[c]))report.discounts++;
          if(!report.reloaded){
            await t.rejoin();assert.equal((await t.v()).turn,v.seat);
            await cmd(t,'gc:'+id);report.reloaded=true;
          }
          if(await t.locator('[data-desk=keep]').count()&&report.change<8){
            await cmd(t,'keep');
            assert.equal(await t.locator('[data-desk=confirm]').innerText(),'确认预留');
            await cmd(t,'purchase');report.change++;
          }
          assert.equal(await t.locator('[data-desk=confirm]').innerText(),'确认购买');
          if(report.manual<5)await t.snap('buy-'+n+'-'+steps);report.manual++;
        }else if(a.type==='take'&&steps%2){
          for(const k of a.gems)await cmd(t,'token:'+k);
          report.manual++;
        }else await cmd(t,'advise');
      }else if(a.type==='discard'){
        for(const k of [...hues,'gold'])for(let j=0;j<a.gems[k];j++)await cmd(t,'token:'+k);
        await t.snap('discard-'+n);holds++;
      }else{
        assert.equal(a.type,'noble');await cmd(t,'noble:'+a.id);
      }
      const ok=t.locator('[data-desk=confirm]');
      assert(await ok.isEnabled(),JSON.stringify({n,steps,type}));
      const box=await ok.boundingBox();
      if(box.y+box.height-t.viewportSize().height>1){
        console.error('confirmation',n,steps,t.device,type,box,await t.evaluate(()=>
          [...document.querySelectorAll('.dx-gems>*,#ds-actions,.dx-prompt')].map(e=>[e.className,e.clientWidth,e.clientHeight,Math.round(e.getBoundingClientRect().top)])));
        await t.snap('clipped-'+n+'-'+steps,true);
      }
      peakScroll=Math.max(peakScroll,Math.ceil(box.y+box.height-t.viewportSize().height));
      await cmd(t,'confirm');await t.next(g);
      const s=await t.g(),after=s.desk,own=after.players[v.seat];
      if(type==='reserve'&&turns<=n){
        assert.equal(own.reserved.length,1);assert(own.reserved[0]);assert.equal(own.tokens.gold,1);
        await all(async r=>{
          const u=await r.v();
          if(r!==t){
            assert.equal(u.players[v.seat].reserved[0],null);
            assert.equal(u.events.findLast(e=>e.type==='reserve').card,undefined);
          }
        });
      }
      if(type==='buy'){
        report.bought++;
        const e=after.events.findLast(e=>e.type==='buy');
        if(id!=null)assert.equal(e.card.id,id);
        assert.equal(own.cards.length,m.cards.length+1);
        for(const k of [...hues,'gold'])assert.equal(m.tokens[k]-own.tokens[k],e.paid[k]);
      }
      report.noble+=own.nobles.length-m.nobles.length;
    }
    const g=await p.g(),v=g.desk;
    assert(peakScroll<2,'confirmation extends below the viewport by '+peakScroll);
    assert.equal(g.phase,'ended');
    const winners=v.ranking.map(i=>v.players[i]);
    assert(winners[0].points>=v.options.target);
    assert.equal(turns%n,0);
    assert(winners.every((p,i)=>!i||winners[i-1].points>=p.points));
    for(const i of v.winners)assert.equal(v.players[i].points,winners[0].points);
    await wait(315);await all(t=>t.snap('over-'+n));
    await print(sides[n-1],'gems',n===2?1:n,'[data-desk=print]');
    report.games.push({n,steps,turns,holds,peakScroll,scores:v.players.map(p=>p.points)});
    console.log(report.games.at(-1));
    await stop();
  }
  console.log('PASS',report);
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(report,null,2));
}
run(play).catch(failure);
