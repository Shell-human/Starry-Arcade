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
  const {buttons}=await import('./tennis_driver.mjs');
  const [profiles,params]=config[kind];
  const ts=await room(b,'webtennis',profiles,params),{p,q,all}=ts;
  const opts=p.model.opts,rally=opts.mode==='rally';
  console.log(kind,opts.court,opts.mode);
  const press=async(t,mask)=>{
    if((t.active||0)===mask)return;
    const wide=await t.evaluate(()=>{let c=document.querySelector('canvas[data-sp=canvas]');return c.width>1.1*c.height});
    const sign=t.uid===0?1:-1;
    const dx=sign*(+!!(mask&8)-!!(mask&4)),dy=sign*(+!!(mask&2)-!!(mask&1));
    const [x,y]=wide?[-dy,dx]:[dx,dy];
    if(t.phone){
      if(t.active)await t.touch('End');
      const pads=[];
      if(x||y)pads.push([stick,.5+x*.32,.5+y*.32,1]);
      if(mask&48)pads.push([mask&32?a0:a1,.5,.5,2]);
      if(pads.length)await t.pads(pads);
    }else{
      const keys=[x<0?'a':x>0?'d':null,y<0?'w':y>0?'s':null,mask&32?'k':mask&16?'Space':null].filter(Boolean);
      for(const code of t.keys||[])if(!keys.includes(code))await t.keyboard.up(code);
      for(const code of keys)if(!(t.keys||[]).includes(code))await t.keyboard.down(code);
      t.keys=keys;
    }
    t.active=mask;
  };
  const off=t=>press(t,0);
  if(kind==='teach'){
    await p.hit('[data-sp=guide]');assert.equal(await p.locator('[data-sp=guide]').getAttribute('aria-pressed'),'false');
    await p.hit('[data-sp=guide]');
  }
  if(kind==='first'){
    await p.keyboard.press('c');await p.swait(s=>!s.players[0].guide,'manual');
    await p.keyboard.press('c');await p.swait(s=>s.players[0].guide,'guided');
    const y=p.model.s.players[0].y;
    await p.keyboard.down('ArrowRight');await wait(420);
    assert.equal(p.model.s.players[0].y,y);
    await p.keyboard.up('ArrowRight');
    await p.keyboard.press('Space',{delay:60});await p.swait(s=>s.players[0].tossing,'toss');
    await p.until(()=>document.querySelector('[data-sp=act1]')?.textContent===ArcadeLang.t('再按'));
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
  let then=0;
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
      // Each receiving player actually runs to the guide and stops before
      // aiming. In a two-player match leave an opening after a few returns.
      if((kind==='net'||kind==='pair')&&i===1&&s.phase==='rally'&&s.rallyLength>=3)return off(t);
      const lob=(kind==='duo'&&s.tick>2200&&s.tick<2500)||
        ((kind==='first'||kind==='pair')&&s.rallyLength===2);
      await press(t,buttons(s,i,lob?'lob':'smart'));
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
  assert(!r.noContest);
  assert(p.inputs.some(m=>(m&15)!==0),'ran to the incoming ball');
  assert(p.inputs.some(m=>(m&48)!==0),'swung the racket');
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
