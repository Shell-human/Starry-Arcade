/* From the hall root with a local server:
 * HOST=http://127.0.0.1:15929 node qa/racing_manual.cjs steer throttle laps reverse idle coast
 * Uses the Chromium driver and reads only its confirmed local game stream.
 */
'use strict';
const { room, wait, assert, run, check, failure, raceController } = require('./sports_local.cjs');
const mine=t=>t.model.s.cars[t.uid];
const frames=async(t,count)=>{
  const start=t.model.n;
  await check(()=>t.model.n>=start+count,'advance '+count+' confirmed frames',count*40+1800);
};
const last=(t,mask)=>check(()=>t.inputs.at(-1)===mask,'expected control '+mask);

async function steer(browser) {
  const {p,q,all,stop}=await room(browser,'webracing',['desktop','phone'],{track:'霓虹电路'});
  const [keys,touch]=await all(raceController);
  await all(t=>t.swait(s=>s.phase==='race','race',7000));
  const start=[mine(p).angle,mine(q).angle];
  await Promise.all([keys(16),touch(16)]);
  await Promise.all([last(p,16),last(q,16)]);
  await frames(p,11);
  // Positions are rounded on the first moving tick for deterministic replay.
  assert(Math.abs(mine(p).angle-start[0])<1e-6);assert(Math.abs(mine(q).angle-start[1])<1e-6);
  await p.keyboard.press('c');
  assert.equal(await p.getAttribute('[data-sp=mode]','aria-pressed'),'false');
  assert.equal(p.inputs.at(-1),16);
  await p.keyboard.press('c');
  await Promise.all([keys(20),touch(88)]);
  await Promise.all([last(p,20),last(q,88)]);
  await frames(p,6);
  const first=[mine(p).angle,mine(q).angle];
  assert(first[0]<start[0]-.10,'A decreases angle');
  assert(first[1]>start[1]+.05,'thumb right increases angle');
  assert(mine(q).steer>0&&mine(q).steer<=.501,'half-lock');
  await all(t=>t.snap('steering'));
  await Promise.all([keys(24),touch(20)]);
  await Promise.all([last(p,24),last(q,20)]);
  await frames(p,7);
  assert(mine(p).angle>first[0]+.10,'D increases angle');
  assert(mine(q).angle<first[1]-.10,'thumb left decreases angle');
  await Promise.all([keys(16),touch(16)]);
  await frames(p,6);
  const aligned=[mine(p).angle,mine(q).angle];
  await frames(p,4);
  assert.equal(mine(p).steer,0);assert.equal(mine(q).steer,0);
  assert.equal(mine(p).angle,aligned[0]);assert.equal(mine(q).angle,aligned[1]);
  // Keep W down through R, including the waiting interval.
  await p.keyboard.press('r');await touch(0);
  await p.swait(()=>mine(p).resetAt>0,'reset accepted');
  const reset=mine(p).progress;
  await frames(p,30);
  assert.equal(mine(p).awaitRelease,true);
  assert.equal(mine(p).progress,reset);assert.equal(Math.hypot(mine(p).vx,mine(p).vy),0);
  await p.snap('held-after-reset');
  await keys(0);await p.swait(()=>!mine(p).awaitRelease,'pedal released');
  await keys(32);await frames(p,9);
  const me=mine(p);
  assert(me.vx*Math.cos(me.angle)+me.vy*Math.sin(me.angle)<-10,'reverse from rest');
  await keys(0);await last(p,0);
  await all(t=>{assert.deepEqual(t.stream.errors,[]);return t.snap('released')});
  console.log('steer', {start,first,aligned,reset});
  await stop();
}

async function throttle(browser) {
  const ts=await room(browser,'webracing',['desktop','phone'],{track:'早餐桌'});
  const {p,q,all}=ts;
  await p.evaluate(()=>localStorage.setItem('tinycars.assist','2'));
  await p.rejoin();
  assert.equal(await p.evaluate(()=>localStorage.getItem('tinycars.assist')),null);
  await p.swait(s=>s.phase==='race','start',6600);
  await frames(p,2);
  const control=await raceController(p);
  const before=mine(q).progress;
  await control(16);
  const roomURL=q.url();
  await q.goto('about:blank');
  await p.until(()=>Hub.getState().players[1].connected===false);
  await frames(p,192);
  const remote=p.model.s.cars[1];
  assert(remote.human,'disconnected player substituted');
  assert.equal(remote.progress,before);
  assert.equal(remote.throttle,0);assert.equal(remote.steer,0);
  assert.equal(mine(p).awaitRelease,true);
  await p.snap('held-no-wheel');
  const old=q.synced;
  await q.goto(roomURL);await q.hit('.resume-bar .teal');await q.underway();
  await check(()=>q.synced>old,'rejoin checkpoint');
  await last(q,0);
  await all(t=>t.snap('seat-again'));
  await p.until(()=>Hub.getState().game.phase==='ended',null,50000);
  await control(0);
  const result=(await p.g()).result;
  const [a,b,...cpus]=result.last.cars;
  assert(!a.crossing&&!b.crossing);
  assert(cpus.some(c=>c.crossing));
  assert(!p.inputs.some(k=>k&12));
  assert(a.human&&b.human);
  console.log('throttle', {crossings:result.last.cars.map(c=>c.crossing),lost:result.stats[0].falls});
  await ts.review('throttle');
}

async function laps(browser,reverse=false){
  const {buttons}=await import('./racing_driver.mjs');
  const name=reverse?'reverse':'laps';
  const ts=await room(browser,'webracing',['desktop','phone'],{
    track:reverse?'霓虹电路':'早餐桌',direction:reverse?'逆向':'正向',laps:'3 圈',
  });
  const {p,q,all,sides}=ts;
  const controls=await all(raceController);
  const started=Date.now();
  const shots=[];
  // Take screenshots without blocking one driver's next turn on the other
  // browser's image encoder. A gesture continues while the page is captured.
  for(const t of sides)t.onPlay=(event,s)=>{
    if(event.type==='fall'&&event.seat===t.uid){
      const car=mine(t);
      console.log(name,'fall',t.device,{tick:s.tick,along:Math.round(car.along),
        side:Math.round(car.side),lock:car.steer,gas:car.throttle});
    }
  };
  let nextShot=2,previous=-1,ended=false;
  while(Date.now()-started<100000){
    if(p.model.n===previous){
      if(Date.now()-p.stream.last>380&&(await p.g()).phase==='ended'){ended=true;break}
      await wait(8);continue;
    }
    previous=p.model.n;
    await Promise.all(sides.map((t,i)=>controls[i](buttons(t.model.s,t.uid,t.phone))));
    if(nextShot<=3 && mine(p).lap>=nextShot){
      const label=name+'-lap-'+nextShot++;
      shots.push(all(t=>t.snap(label)).catch(error=>error));
    }
    if(p.model.s.phase==='finish'&&p.model.s.phaseTimer<=4)break;
    if(previous%20<2&&(await p.g()).phase==='ended'){ended=true;break}
    await wait(8);
  }
  await Promise.all(controls.map(drive=>drive(0)));
  for(const shot of await Promise.all(shots))if(shot instanceof Error)throw shot;
  if(!ended)await p.until(()=>Hub.getState().game.phase==='ended',null,8000);
  const result=(await p.g()).result;
  const drivers=result.last.cars.slice(0,2);
  console.log(name,JSON.stringify(drivers.map((c,i)=>({
    crossing:c.crossing,laps:c.laps.map(l=>l.ticks),clean:c.laps.filter(l=>l.clean).length,
    position:c.progress,stats:result.stats[i],turns:sides[i].inputs.filter(mask=>mask&12).length
  }))));
  for(const t of [p,q]){
    assert(t.inputs.some(k=>k&4)&&t.inputs.some(k=>k&8),'both directions used');
    assert(t.inputs.some(k=>k&16),'accelerator used');
    assert(!t.inputs.some(k=>k&3),'unexpected low bits');
  }
  assert(q.inputs.some(k=>k&64),'no half-lock');
  assert(drivers.every(c=>c.crossing&&c.laps.length===3),'both drivers should complete three laps');
  await ts.review(name);
}

async function noEntry(browser,gas){
  const name=gas?'coast':'idle';
  const ts=await room(browser,'webracing',['desktop','phone','small','side'],{
    mode:gas?'集星赛':'末位淘汰',track:gas?'霓虹电路':'早餐桌',
  });
  const {p,all}=ts;
  const controls=await all(raceController);
  if(gas)await Promise.all(controls.map(drive=>drive(16)));
  await p.swait(s=>s.tick>=720,'waiting for entry',17000);
  await all(async t=>{
    assert(t.model.s.cars.every(c=>c.human&&!c.entered));
    assert(!t.inputs.some(mask=>mask&12));
    if(!gas)assert(t.model.s.cars.every(c=>c.ghost));
    await t.snap(name+'-no-turn');
  });
  await p.until(()=>Hub.getState().game.phase==='ended',null,65000);
  await Promise.all(controls.map(drive=>drive(0)));
  await ts.phase('ended');
  await all(async t=>{
    const state=await t.state(),g=state.game,r=g.result;
    assert.equal(r.noContest,true);assert.equal(r.winner,-1);
    assert.equal(r.timeout,false);assert.equal(r.last.tick,gas?3780:3660);
    assert(r.last.cars.every(c=>!c.entered&&!c.crossing&&!c.laps.length));
    assert.equal(g.winner.name,'无人参赛 · 试试自己转向');
    assert(state.players.every(p=>!p.score));
    await t.waitForSelector('.sp-result');
    assert.match(await t.innerText('.sp-result'),/未参赛/);
    await t.snap(name+'-verdict',true);
  });
  console.log(name,'no winner or points for the four human seats');
  await ts.review(name);
}
const cases={steer,throttle,laps,reverse:b=>laps(b,true),idle:b=>noEntry(b,false),coast:b=>noEntry(b,true)};
run(async b=>{
  const args=process.argv.slice(2);
  for(const key of args.length?args:Object.keys(cases))await cases[key](b);
}).catch(failure);
