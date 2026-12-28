'use strict';
const {run,wait,assert,out,failure}=require('./play_local.cjs');
const {desk}=require('./desk_play.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const report={rounds:[],cast:0,miss:0,stop:0,chain:0,numeric:0,reloaded:false,odds:0};
const cmd=(t,a)=>t.hit('[data-desk="'+a+'"]');
const C=(n,r)=>{let value=1;for(let i=1;i<=r;i++)value=value*(n+1-i)/i;return value};
function audit(v){
  const {players,seat}=v,me=players[seat];
  assert.equal(me.rack,null);
  for(const [i,p] of players.entries())if(i!==seat){assert.equal(p.secrets,null);assert.equal(p.rack.length,p.rackCount)}
  const visible=[...v.board,...v.removed,...me.secrets,...players.flatMap(p=>p.rack||[])];
  const total=36-visible.length;
  assert.equal(total,v.poolCount+v.secretCount+me.rackCount+players.reduce((s,p)=>s+(p===me?0:p.secretCount),0));
  for(const o of v.odds){
    const seen=visible.filter(s=>s.spell===o.spell).length;
    assert.equal(seen,o.seen);
    const possible=total-v.odds.reduce((s,o)=>s+(v.excluded.includes(o.spell)?o.unknown:0),0);
    const prob=v.excluded.includes(o.spell)?0:1-C(possible-(o.spell-seen),me.rackCount)/C(possible,me.rackCount);
    assert(Math.abs(prob-o.chance)<1e-6);
    report.odds++;
  }
}
async function play(b){
  for(const n of [2,5,3]){
    const layouts=['desktop','phone','side','small','narrow'].slice(0,n);
    const {p,q,sides,start,all,turn,stop}=await desk(b,'magic',layouts,{3:{reduce:true}});
    let scores=Array(n).fill(0);
    const max=n===2?12:n===5?3:2;
    for(let i=1;i<=max;i++){
      if(i===2&&n===5){
        await sides[2].setViewportSize({width:568,height:320});sides[2].device='tiny';
        await sides[3].setViewportSize({width:320,height:568});sides[3].device='short';
      }
      await start(i===1?null:'[data-desk=next]');
      await all(async t=>{
        const m=await t.snap('start-'+n+'-'+i);
        assert(m.bottom<=m.vh+1,t.device+' clipped by '+(m.bottom-m.vh));
        const v=await t.v();
        assert.equal(v.events.length,0,'new round starts with no previous cast');
        assert.equal(v.round,i);assert.deepEqual(v.players.map(p=>p.score),scores);
        assert.equal(await t.locator('.dx-unknown').count(),5);
        audit(v);
      });
      if(i===1){
        await cmd(q,'stones');await wait(220);
        assert.equal(await q.locator('.dx-estimates b').count(),8);await q.snap('stones-'+n);
        await q.hit('[data-odds]');await q.hit('.sheet-x');
        assert(!(await q.locator('.dx-spells').innerText()).includes('%'));
      }
      let steps=0;
      while((await p.g()).phase==='playing'&&steps++<125){
        const t=await turn(),g=await t.g(),v=g.desk,a=v.advice;
        audit(v);
        assert.equal(v.turn,v.seat);
        if(steps===3&&i===1){
          await all(r=>r.snap('play-'+n));
          await cmd(t,'log');await wait(170);await t.snap('log-'+n);await t.hit('.sheet-x');
        }
        if(v.castThisTurn){
          assert(v.chainMin>0);
          assert.equal(await t.locator('.dx-rune:enabled').evaluateAll(a=>a.map(b=>+b.dataset.desk.split(':')[1])).then(a=>a.some(x=>x<v.chainMin)),false);
          if(!report.reloaded){
            await t.rejoin();assert.equal((await t.v()).castThisTurn,v.castThisTurn);report.reloaded=true;
          }
        }
        if(a.type==='stop'&&steps%2){
          await cmd(t,'act:stop');
        }else{
          if(a.type==='cast'&&t===p&&steps%2){
            await t.keyboard.press(String(a.spell));report.numeric++;
            await t.keyboard.press('Escape');
            assert.equal(await t.locator('.dx-rune.chosen').count(),0);
            await t.keyboard.press(String(a.spell));
          }else if(a.type==='cast'&&steps%3)await cmd(t,'cast:'+a.spell);
          else await cmd(t,'advise');
          if(a.type==='cast'){
            assert.equal(await t.locator('.dx-rune.chosen').getAttribute('data-desk'),'cast:'+a.spell);
            if(steps<=3&&i===1)await t.snap('target-'+n+'-'+steps);
          }
          await cmd(t,'confirm');
        }
        await t.next(g);
        const after=await t.v();
        if(a.type==='cast'){
          const e=after.events.findLast(e=>e.type==='cast'||e.type==='fail');
          assert.equal(e.spell,a.spell);assert.equal(e.seat,v.seat);
          if(e.type==='fail')report.miss++;else report.cast++;
          if(v.castThisTurn)report.chain++;
          if(steps===1&&i===1){
            await wait(320);await all(t=>t.snap('fx-'+n));
          }
        }else report.stop++;
      }
      const g=await p.g(),v=g.desk;assert.equal(g.phase,'ended');
      assert.equal(v.history.length,i);
      for(const [s,player] of v.players.entries()){
        assert.equal(player.score,scores[s]+v.result.points[s]);
        assert.equal(v.result.secretPoints[s],player.life>0?player.secrets.length:0);
        assert(Array.isArray(player.rack));
      }
      scores=v.players.map(p=>p.score);
      assert.equal(g.continuing,Math.max(...scores)<8);
      await wait(195);await all(t=>t.snap('over-'+n+'-'+i));
      if(i===1||!g.continuing)await print(sides[i%n],'magic',i,'[data-desk=print]');
      report.rounds.push({n,i,steps,reason:v.result.reason,scores});
      console.log(report.rounds.at(-1));
      if(!g.continuing)break;
    }
    await stop();
  }
  console.log('PASS',report);
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(report,null,2));
}
run(play).catch(failure);
