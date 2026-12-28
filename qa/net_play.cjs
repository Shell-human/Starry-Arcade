'use strict';
const {room,wait,assert,cv,stick,a0,a1,run,check,failure,fits}=require('./sports_local.cjs');
const config={
  duo:[['phone','desktop'],{mode:'连拍挑战',goal:'24 拍',court:'林荫草地'}],
  teach:[['small'],{mode:'连拍挑战',goal:'16 拍',court:'落日红土'}],
  first:[['desktop'],{court:'海湾硬地'}],
  angled:[['narrow'],{court:'林荫草地',skill:'标准'}],
  pair:[['side','small'],{court:'落日红土'}],
  net:[['desktop','phone'],{court:'海湾硬地',games:'先赢 2 局'}],
  timeout:[['small'],{court:'林荫草地'}],
  pro:[['tablet'],{court:'海湾硬地',skill:'挑战'}],
};
async function play(b,kind){
  const [profiles,params]=config[kind];
  const ts=await room(b,'webtennis',profiles,params),{p,q,all}=ts;
  const opts=p.model.opts,rally=opts.mode==='rally';
  console.log(kind,opts.court,opts.mode);
  const off=async t=>{
    if(!t.active)return;
    if(t.phone)await t.touch('End');
    else for(const code of t.active)await t.keyboard.up(code);
    t.active=null;
  };
  const shot=async(t,{toward=0,lob=false}={})=>{
    const wide=await t.evaluate(()=>{let c=document.querySelector('canvas[data-sp=canvas]');return c.width>1.1*c.height});
    const dir=toward*(t.uid===0?1:-1);
    const action=lob?a0:a1;
    const keys=[];
    if(t.phone){
      if(dir)await t.pads([[stick,wide?.5:.5+dir*.32,wide?.5+dir*.32:.5,1],[action,.5,.5,2]]);
      else await t.hold(action);
    }else{
      if(dir)keys.push(wide?(dir>0?'ArrowDown':'ArrowUp'):(dir>0?'ArrowRight':'ArrowLeft'));
      keys.push(lob?'k':'Space');
      for(const code of keys)await t.keyboard.down(code);
    }
    t.active=keys;
  };
  if(kind==='teach'){
    await p.hit('[data-sp=guide]');assert.equal(await p.locator('[data-sp=guide]').innerText(),'手动');
    await p.hit('[data-sp=guide]');
  }
  if(kind==='first'){
    await p.keyboard.press('c');await p.swait(s=>!s.players[0].assisted,'manual');
    await p.keyboard.press('c');await p.swait(s=>s.players[0].assisted,'guided');
    const y=p.model.s.players[0].y;
    await p.keyboard.down('ArrowRight');await wait(420);
    assert.equal(p.model.s.players[0].y,y);
    await p.keyboard.up('ArrowRight');
    await p.keyboard.press('Space',{delay:60});await p.swait(s=>s.players[0].tossing,'toss');
    await p.until(()=>document.querySelector('[data-sp=act1]')?.textContent==='再按');
    await p.swait(s=>s.tick-s.players[0].tossAt>=19,'toss timing');
    await p.snap('toss');
    await p.swait(s=>s.tick-s.players[0].tossAt>=29,'apex');
    await p.keyboard.press('Space',{delay:66});
    await p.swait(s=>s.phase==='rally','serve');
    assert(p.model.s.shot.power>.84,'well-timed second tap beats automatic serve');
    console.log('timed serve',p.model.s.shot.power);
  }
  if(kind==='timeout'){
    await p.swait(s=>s.serveNumber===2,'first fault',14000);
    await p.snap('fault');await p.swait(s=>s.points[1]===1,'double fault',14400);
    assert.equal(p.events.fault,2);await p.snap('double');
  }
  let then=0,tc=0;
  const snaps=new Set(),st=Date.now();
  const photo=async label=>{
    if(snaps.has(label))return;
    snaps.add(label);await all(t=>t.snap(label));
  };
  while(Date.now()-st<192000){
    const s=p.model.s;
    if((await p.g()).phase==='ended')break;
    if(kind==='teach'&&!then&&s.tick>660){
      then++;
      await off(p);await p.hit('[data-sp=pause]');await p.until(()=>Hub.getState().game.paused);
      await p.snap('pause');await p.orient('side');await p.field();
      await p.hit('[data-sp=pause]');await wait(240);
      await p.rejoin();await p.until(()=>Hub.getState().game.paused);
      await p.hit('[data-sp=pause]');await p.field();
      await p.snap('rejoin');
    }
    if(kind==='duo'&&!then&&s.tick>1100){
      then++;
      await off(q);await q.rejoin();await q.field();await q.snap('rejoin');
    }
    if(kind==='duo'&&then===1&&s.tick>1950){
      then++;
      await off(p);await p.orient('side');await p.field();await p.snap('rotated');
    }
    await all(async t=>{
      const s=t.model.s,i=t.uid;
      const mine=s.players[i];
      const hit=Math.max(0,s.tick-(s.lastHitTick||s.tick));
      const shouldServe=s.phase==='serve'&&s.server===i;
      const incoming=s.phase==='rally'&&s.lastHitter!==i;
      if(t.active&&!incoming&&!shouldServe){await off(t);return}
      if(t.active)return;
      if(shouldServe){
        await shot(t);
        if(s.players[i].tossing)await t.snap('serve');
      }else if(incoming&&hit>=12){
        // Keep two players playing for long enough to see a rally, then
        // leave an opening on one side. Distinguish the active receiver.
        if((kind==='net'||kind==='pair')&&i===1&&s.rallyLength>=3)return;
        const aim=s.players[1-i].x>294?-1:1;
        const lob=(kind==='duo'&&s.tick>2200&&s.tick<2500)||(kind==='first'&&tc===1)||
          (kind==='pair'&&s.rallyLength===2);
        await shot(t,{toward:rally?0:aim,lob});tc++;
        if(!rally){
          await check(()=>t.inputs.some(m=>(m&12)===(aim<0?4:8)),t.device+' direction',800);
        }
      }
      if(s.phase==='serve'&&s.server!==i&&kind==='pair'&&!then){
        then++;
        const xy=await t.pos(cv,.63,.6);
        await t.touch('Start',xy);await wait(186);await t.touch('End');
        assert(t.inputs.some(x=>(x&15)!==0),'move by holding the court');
      }
    });
    if(s.phase==='rally'&&s.shot?.lob)await photo('lob');
    if(s.phase==='rally'&&s.rallyLength>2)await photo('rally');
    if(s.phase==='rally'&&s.rallyLength>=5&&s.ball.z>41)await photo('mid');
    if(s.phase==='rally'&&s.rally.current>=opts.goal)await photo('goal');
    if(s.phase==='point')await photo('point');
    if(s.phase==='serve'&&s.server===1&&s.games[0]+s.games[1]>=1)await photo('exchange');
    await wait(42);
  }
  await all(off);
  const r=(await p.g()).result;assert(r,'finish');
  if(rally){
    assert.equal(r.winner,-1);assert(r.duet);assert.equal(r.last.tick,3600);
    assert.equal(r.scores.reduce((v,n)=>v+n,0),p.events.valid);
    assert(r.cleared);assert(r.bestRun>=opts.goal);assert((await p.state()).players.every(t=>t.score===10));
    console.log('longest',r.bestRun, 'returned',r.scores);
  }else{
    assert(r.scores[r.winner]>=opts.gamesToWin);
    if(kind==='net')assert(snaps.has('exchange')||p.events.game);
  }
  await ts.review(kind);
}
run(async b=>{for(const kind of process.argv.slice(2))await play(b,kind)}).catch(failure);
