'use strict';
const {room,wait,assert,stick,a0,a1,run,check,failure,raceController}=require('./sports_local.cjs');
const options={
  solo:[['phone'],{track:'早餐桌'}],
  reverse:[['desktop','small'],{track:'彩绘工坊',dir:'逆向',level:'标准'}],
  star:[['side','desktop','phone'],{mode:'集星赛',track:'霓虹电路',level:'挑战'}],
  drop:[['narrow','phone','desktop','tablet'],{mode:'末位淘汰',track:'花园小径'}],
  pool:[['desktop'],{track:'台球桌',laps:'3 圈',level:'标准'}],
  desk:[['small','side'],{track:'书桌',dir:'逆向'}],
  speed:[['desktop','phone'],{mode:'集星赛',track:'彩绘工坊'}]
};
async function play(b,kind){
  const {buttons}=await import('./racing_driver.mjs');
  const [profiles,prefs]=options[kind];
  const ts=await room(b,'webracing',profiles,prefs),{p,q,all}=ts;
  const go=t=>t.hold(t.phone?a1:'w');
  if(kind==='solo'){
    const enabled=()=>p.getAttribute('[data-sp=mode]','aria-pressed');
    await p.hit('[data-sp=mode]');assert.equal(await enabled(),'false');
    await p.hit('[data-sp=mode]');assert.equal(await enabled(),'true');
    assert(p.inputs.every(value=>value===0),'notes must not move a car');
  }
  await all(go);await p.swait(s=>s.phase==='race','start',6700);
  console.log(kind,p.model.opts.track,p.model.opts.mode);
  await wait(1400);
  await all(t=>t.snap('start'));
  if(kind==='solo'){
    await p.touch('End');
    await p.hit('[data-sp=pause]');await p.until(()=>Hub.getState().game.paused);
    await wait(130);const tick=p.model.s.tick;await wait(300);assert.equal(p.model.s.tick,tick);
    await p.snap('pause');await p.hit('[data-sp=pause]');await p.until(()=>!Hub.getState().game.paused);
    await p.orient('side');await p.field();await p.snap('rotated');
    await p.pads([[stick,.82,.45,1],[a1,.5,.5,2]]);
    await wait(195);await p.touch('Cancel');await wait(90);
    assert(p.inputs.some(x=>(x&24)===24),'simultaneous throttle and steering');
    assert.equal(p.inputs.at(-1),0);
    await p.waitForSelector('[data-sp=straight]:enabled');
    await p.hit('[data-sp=straight]');await p.swait(s=>s.cars[0].resetAt>0,'reset');
    await p.orient('phone');await wait(130);await p.rejoin();
    await p.until(()=>Hub.getState().game.paused);
    await p.hit('[data-sp=pause]');await p.until(()=>!Hub.getState().game.paused);
    await go(p);
  }
  if(kind==='reverse'||kind==='star'){
    const t=kind==='reverse'?p:q;
    await t.keyboard.down('ArrowLeft');await wait(185);await t.keyboard.up('ArrowLeft');
    await t.keyboard.down('s');await wait(130);await t.keyboard.up('s');
    await t.keyboard.up('w');await t.waitForSelector('[data-sp=straight]:enabled');
    await t.keyboard.press('r');await t.swait(s=>s.cars[t.uid].resetAt,'R to recover');
    if(kind==='star'){await t.keyboard.press('c');await t.keyboard.press('c');await wait(570);await t.keyboard.press('c')}
    await t.rejoin();await go(t);await wait(120);await t.snap('recover');
  }
  await all(t=>t.hold(t.phone?a1:'w',true));
  const controls=await all(raceController);
  let observer=null,lastCall=false;
  for(let i=0;i<140;i++){
    const g=await p.g();if(g.phase==='ended')break;
    if([2,7,21,41].includes(i))await all(t=>t.snap('run'+i));
    if(kind==='drop'&&!lastCall&&p.model.s.tick>1250&&p.model.s.tick<1485){
      const last=ts.sides[p.model.s.cars.find(c=>c.place===4).index];
      await last.waitForSelector('.sp-runner.sp-cut');
      await last.snap('last-call');lastCall=true;
    }
    if(kind==='drop'&&!observer&&p.model.s.tick>1530){
      const watcher=ts.sides[p.model.s.cars.find(c=>c.outAt).index];
      await watcher.waitForSelector('.sp-watching .sp-following');
      await watcher.snap('eliminated');
      await controls[watcher.uid](0);
      const watched=()=>watcher.locator('.sp-following b').getAttribute('data-sp');
      assert.equal(watcher.inputs.at(-1),0,'out driver still holding an action');
      await watcher.hit('[data-sp=straight]');
      await watcher.until(()=>document.querySelector('[data-sp=raceTime]').textContent!==ArcadeLang.t('跟随领跑者'));
      const seat=await watched();
      await watcher.hit('[data-sp=mode]');
      await check(async()=>seat!==await watched(),'switch spectator car');
      await watcher.snap('next-car');
      const leader='[data-sp=pad][aria-label="'+await watcher.evaluate(()=>ArcadeLang.t('跟随领跑者'))+'"]';
      assert.equal(await watcher.locator(leader).getAttribute('aria-pressed'),'false');
      await watcher.hit(leader);
      await watcher.waitForSelector(leader+'[aria-pressed=true]');
      await watcher.keyboard.press('ArrowRight');
      await watcher.waitForSelector(leader+'[aria-pressed=false]');
      await watcher.keyboard.press('r');
      await watcher.until(()=>document.querySelector('[data-sp=raceTime]').textContent===ArcadeLang.t('跟随领跑者'));
      assert.equal(await watcher.locator('.sp-following').count(),1);
      observer=watcher;
      console.log('spectator',watcher.device,seat,'follow leader restored');
    }
    if(i===12&&kind==='drop'&&!q.model.s.cars[q.uid].outAt){
      await controls[1](0);await q.hold(a0);await wait(460);await q.touch('End');
    }
    const end=Date.now()+680;
    do{
      await all(t=>{
        const car=t.model.s.cars[t.uid];
        return controls[t.uid](car.outAt||car.finished?0:buttons(t.model.s,t.uid,t.phone));
      });
      await wait(18);
    }while(Date.now()<end);
  }
  const outcome=(await p.g()).result;assert(outcome);
  if(kind==='star'){assert(Math.max(...outcome.last.cars.map(c=>c.stars))>12);assert.equal(outcome.last.tick,3780)}
  if(kind==='drop'){assert(observer&&lastCall);assert.equal(outcome.last.cars.filter(c=>c.outAt).length,3)}
  await Promise.all(controls.map(set=>set(0)));
  await ts.review(kind);
}
run(async b=>{for(const kind of process.argv.slice(2))await play(b,kind)}).catch(failure);
