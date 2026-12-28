'use strict';
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const totals=[];
async function play(b){
  const {p,q,sides,lookup,until,all,start,stop}=await table(b,'poker',['desktop','phone','side']);
  const pk=async(t=p)=>(await t.g()).classic.poker;
  const cmd=async(t,a)=>{
    await t.hit('[data-hp="'+a+'"]');
    if(await t.locator('.hp-confirm[open]').count())await t.hit('[data-choice=ok]');
  };
  await start();await wait(760);await all(t=>t.snap('deal'));
  await cmd(q,'ranks');
  assert.equal(await q.locator('.hp-ranks li .hp-front').count(),45);
  await wait(300);await q.snap('reference');await q.hit('[data-cover]');await q.hit('.sheet-x');
  assert.equal(await q.locator('.hp-self .hp-back').count(),2);
  await cmd(q,'mask');
  await cmd(p,'pause');await until(()=>Hub.getState().game.classic.poker.paused);
  await all(async t=>assert.equal(await t.locator('.hp-buttons').count(),0));
  await cmd(p,'pause');await until(()=>!Hub.getState().game.classic.poker.paused);
  const advance=async()=>{
    const before=await pk();
    await cmd(p,'next_hand');await until(n=>Hub.getState().game.classic.poker.hand_no===n,before.hand_no+1);
    assert.equal(await q.locator('.hp-self .hp-back').count(),2);
    await cmd(q,'mask');assert.equal(await q.locator('.hp-self .hp-front').count(),2);
  };
  async function bet(t,max){
    await cmd(t,'open');await t.waitForSelector('dialog.hp-bets[open]');
    if(!max){
      await t.fill('#hp-amount','0');assert(await t.locator('[data-hp=raise]').isDisabled());
      await t.fill('#hp-amount','51.5');assert(await t.locator('[data-hp=raise]').isDisabled());
      await t.fill('#hp-amount','63');assert(!(await t.locator('[data-hp=raise]').isDisabled()));
      await t.keyboard.press('Escape');await t.until(()=>!document.querySelector('.hp-bets'));
      await cmd(t,'open');assert.equal(await t.inputValue('#hp-amount'),'63');
    }
    await t.hit(t.locator('[data-hp=preset]').nth(max?3:1));
    const expected=+(await t.inputValue('#hp-amount'));
    await t.snap('raise');await cmd(t,'raise');return expected;
  }
  for(let round=1;round<=3;round++){
    if(round===2){
      await sides[2].orient('narrow');await q.orient('small');await advance();
    }
    if(round===3){
      for(const t of [q,p]){
        const chips=(await pk(t)).my_chips;
        await cmd(t,'rebuy');await t.until(chips=>Hub.getState().game.classic.poker.my_chips===chips+1000,chips);
      }
      await sides[2].orient('side');await q.orient('phone');await advance();
    }
    let n=0,last='',raises=0;
    while((await pk()).hand_active&&n++<35){
      const g=await pk(),t=lookup(g.turn);
      if(!n||last!==g.street){
        last=g.street;
        await wait(630);
        await all(async x=>{
          const s=(await x.g()).classic;
          assert.deepEqual(s.players.filter(p=>p.hole).map(p=>p.id),[s.me_id]);
          assert.deepEqual(s.players.filter(p=>p.private_best).map(p=>p.id),g.board.length?[s.me_id]:[]);
          assert.equal(await x.locator('.hp-best').count(),g.board.length?5:0);
          await x.snap('street-'+round+'-'+last);
        });
        if(g.board.length&&round===1){
          await cmd(t,'mask');assert.equal(await t.locator('.hp-best').count(),0);
          assert.equal(await t.locator('.hp-self .hp-front').count(),0);
          await cmd(t,'mask');assert.equal(await t.locator('.hp-best').count(),5);
        }
      }
      if(n===1&&round===2){
        const due=(await pk(t)).to_call;
        await t.send('fold',{hand_id:'previous',step:0});await wait(110);
        assert.equal((await pk(t)).to_call,due);assert.equal((await pk()).step,0);
      }
      const button=await t.locator('.hp-buttons .teal').boundingBox();
      assert(button&&button.y+button.height<t.viewportSize().height+2,t.device+' controls out of view');
      let raised;
      if(round===3&&await t.locator('[data-hp=allin]').count()){
        await cmd(t,'allin');raises++;
      }else if(round===1&&n===2||round===2&&n===1||round===3&&await t.locator('[data-hp=open]').count()){
        raised=await bet(t,round===3);raises++;
      }else if(round===2)await cmd(t,'fold');
      else await cmd(t,(await pk(t)).to_call?'call':'check');
      await until(step=>Hub.getState().game.classic.poker.step===step,g.step+1);
      const after=await pk();
      if(raised&&after.hand_active&&after.street===g.street)assert.equal(after.current_bet,raised);
    }
    await wait(760);
    const s=(await p.g()).classic,g=s.poker;
    assert(g.result&&!g.hand_active);
    const chips=s.players.reduce((a,p)=>a+p.chips,0);
    assert.equal(chips,round===3?5000:3000);
    assert.equal(s.players.reduce((a,p)=>a+p.hand_delta,0),0);
    if(round===2){assert.equal(s.players.filter(p=>p.hole).length,1);assert.equal(g.board.length,0)}
    if(round===3){
      assert(g.result.pots.length>=2);
      await q.hit('[data-hp=pot][data-pot="1"]');
      assert.equal(await q.locator('[data-pot="1"]').getAttribute('aria-pressed'),'true');
      assert.equal(await q.locator('.hp-best').count(),5);
    }
    await all(t=>t.snap('settle-'+round));
    await all(async t=>{
      assert.equal((await pk(t)).reviews.length,round);
      await cmd(t,'replay');
      await t.waitForSelector('.hpr-controls');
      assert.equal(await t.locator('.hpr-board .hp-front').count(),0);
      await t.hit('[data-phase="4"]');
      assert.equal(await t.locator('.hpr-board .hp-front').count(),g.board.length);
      assert.equal(+(await t.locator('.hpr-pot b').innerText()),g.pot);
      await wait(465);
      await t.snap('replay-'+round);
      await t.hit('.sheet-x');
    });
    await print(round===1?q:round===2?sides[2]:p,'poker',round,'[data-hp=record]');
    const recap={round,actions:g.step,raises,chips,pots:g.result.pots.map(p=>p.amount)};
    totals.push(recap);console.log(recap);
  }
  await stop();
  if(process.env.FULL){
    const full=await table(b,'poker',['desktop','phone','side','narrow','small','tablet','small','phone','desktop'],{6:{name:'春山很远秋雨很长'}});
    await full.sides[6].setViewportSize({width:568,height:320});full.sides[6].device='tiny';
    await full.sides[7].setViewportSize({width:360,height:740});full.sides[7].device='mini';
    await full.sides[8].setViewportSize({width:1024,height:768});full.sides[8].device='laptop';
    await full.start();let step=0;
    while(step<39){
      const pk=(await full.p.g()).classic.poker;
      if(step%9===0){
        await wait(810);
        await full.all(async x=>{
          await x.snap('full-'+pk.street);
          if(step===0||pk.result)assert.deepEqual(await x.evaluate(()=>{
            const touches=s=>[...document.querySelectorAll(s)].map(el=>el.getBoundingClientRect());
            const a=touches('.hp-seat .hp-plate,.hp-board,.hp-pot'),overlap=[];
            for(const [i,b] of a.entries())for(let j=0;j<i;j++){
              const l=a[j],t=Math.min(l.bottom,b.bottom)-Math.max(l.top,b.top),w=Math.min(l.right,b.right)-Math.max(l.left,b.left);
              if(t>2&&w>2)overlap.push([i,j,Math.floor(t*w)]);
            }
            return overlap;
          }),[],x.device+' obstructed seats');
        });
      }
      if(pk.result){
        assert.equal(step,36);
        await full.all(async x=>{
          await cmd(x,'replay');
          await x.waitForSelector('.hpr-controls');
          await x.hit('[data-phase="4"]');
          await wait(470);
          assert.equal(await x.locator('.hpr-summary tbody tr').count(),9);
          assert.equal(+(await x.locator('.hpr-pot b').innerText()),90);
          await x.locator('.hp-replay').evaluate(n=>n.scrollTop=0);
          await x.snap('full-replay');
          await x.locator('.hp-replay').evaluate(n=>n.scrollTop=n.scrollHeight);
          const top=await x.locator('.hp-replay .sheet-x').evaluate(n=>{
            const r=n.getBoundingClientRect();
            return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
          });
          assert(top,'scrolling the replay hid the close button');
          await x.hit('.sheet-x');
        });
        break;
      }
      const t=full.lookup(pk.turn),turn=(await t.g()).classic.poker;
      await cmd(t,turn.to_call?'call':'check');
      await full.until(n=>Hub.getState().game.classic.poker.step===n,++step);
    }
    totals.push({seats:9,actions:step});await full.stop();
  }
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(totals,null,2));
}
run(play).catch(failure);
