'use strict';
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const summary={split:0,double:0,hit:0,stand:0,rounds:[],reconnected:false};
function value(cards){
  const sum=cards.reduce((s,c)=>s+(c.r==='A'?1:Math.min(+c.r||10,10)),0);
  return sum<=11&&cards.some(c=>c.r==='A')?sum+10:sum;
}
async function replay(b){
  const {p,q,sides,turn,all,start,until,stop}=await table(b,'blackjack',['desktop','phone','small','side','narrow','tablet','small'],{4:{name:'晴空和远山的约定'},5:{reduce:true}});
  const tiny=sides.at(-1);
  await tiny.setViewportSize({width:568,height:320});tiny.device='tiny';
  for(let i=1;i<=22;i++){
    await start();const initial=await p.g();
    assert.equal(initial.round_no,i);
    if(i===1)await all(t=>t.snap('bank'));
    await all(async(t,j)=>{
      if(initial.players[j].chips<100){
        await t.hit('[data-bj=rebuy]');await t.until(()=>Hub.getState().game.players.find(x=>x.id===Hub.getState().you).chips===1000);
      }
      await t.hit(i>1?'.bj-repeat [data-amount]':'.chip-20');
    });
    await until(()=>['playing','ended'].includes(Hub.getState().game.phase));
    if(i===1){
      await wait(520);
      await all(t=>t.snap('deal'));
      await q.hit('[data-bj=help]');await wait(230);await q.snap('rules');await q.hit('.sheet-x');
    }
    let moves=0;
    while((await p.g()).phase==='playing'&&moves++<90){
      const t=await turn(),s=await t.state(),g=s.game;
      const me=g.players.find(x=>x.id===s.you),num=g.box_idx;
      assert.equal(g.dealer[1].r,'?');assert.equal(g.dealer.length,2);assert.equal(g.dealer_value,value(g.dealer.slice(0,1)));
      const box=me.boxes[num];
      assert.equal(box.value,value(box.cards));
      if(!summary.reconnected&&me.boxes.length===2){
        await t.reload();await t.waitForSelector('#room-bar');
        await t.until(step=>Hub.getState()?.game.step===step,g.step);
        assert.deepEqual((await t.g()).players.find(x=>x.id===s.you).boxes,me.boxes);
        summary.reconnected=true;
      }
      const action=me.can_split?'split':me.can_double&&(me.boxes.length===2&&num===1||i===2)&&me.value<16?
        'double':me.value<15?'hit':'stand';
      if(action==='split'||me.boxes.length===2){
        await wait(420);await t.snap('split-'+i+'-'+num);
      }
      const sel='[data-bj="'+action+'"]';
      if(me.boxes.length===2||me.hand.length>2)await wait(255);
      const rect=await t.locator(sel).boundingBox();
      assert(rect&&rect.y+rect.height<=t.viewportSize().height+2,t.device+' lost control '+action+' at '+JSON.stringify(rect));
      await t.hit(sel);summary[action]++;
      await until(n=>Hub.getState().game.step===n,g.step+1);
    }
    const g=await p.g();assert.equal(g.phase,'ended');
    const dealer=value(g.dealer);assert.equal(g.dealer_value,dealer);
    for(const [k,x] of g.players.entries()){
      const sum=x.boxes.reduce((n,box)=>{
        const v=value(box.cards),bj=x.boxes.length===1&&v===21&&box.cards.length===2;
        const db=dealer===21&&g.dealer.length===2;
        const multiplier=bj&&!db?1.5:v>21||!bj&&db?-1:dealer>21||v>dealer?1:v===dealer?0:-1;
        assert.equal(box.delta,box.stake*multiplier);return n+box.delta;
      },0);
      assert.equal(sum,x.delta);const before=initial.players[k].chips;
      assert.equal((before<100?1000:before)+sum,x.chips);
      assert.equal(await sides[k].locator('.cloth .pcard.back').count(),0);
    }
    if(i===1){
      await wait(720);await all(t=>t.snap('settle'));await print(q,'blackjack',1,'[data-bj=print]');
    }
    console.log('round',i,'moves',g.step,'split hands',summary.split);
    summary.rounds.push({actions:g.step,hands:g.players.reduce((n,x)=>n+x.boxes.length,0)});
    if(i>=4&&summary.split>=2&&summary.reconnected)break;
  }
  assert(summary.split&&summary.reconnected);
  await q.hit('[data-bj=history]');await wait(210);
  assert.equal(await q.locator('.bj-book li').count(),Math.min(10,summary.rounds.length));
  await q.snap('history');await q.hit('.sheet-x');
  await stop();
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(summary,null,2));
  console.log('OK',summary);
}
run(replay).catch(failure);
