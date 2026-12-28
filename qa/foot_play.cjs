'use strict';
const {room,wait,assert,cv,stick,a0,a1,run,check,failure,fits}=require('./sports_local.cjs');
const options={
  tap:[['phone','desktop'],{mode:'点球决胜',stadium:'蓝调夜场'}],
  spot:[['desktop','phone'],{mode:'点球决胜',stadium:'蓝调夜场'}],
  shoot:[['narrow'],{mode:'点球决胜',difficulty:'挑战',stadium:'青柠午后'}],
  field:[['phone','desktop'],{blue:'菱形中场',red:'3-5-2',stadium:'蓝调夜场'}],
  extra:[['small','side'],{mode:'金球赛',offside:'不判越位',limit:'45 秒',blue:'5-3-2',stadium:'海滨落霞'}],
  solo:[['small'],{blue:'4-4-2',red:'菱形中场',stadium:'海滨落霞',tie:'点球决胜'}],
  direct:[['phone'],{mode:'点球决胜',difficulty:'标准',stadium:'海滨落霞'}],
  classic:[['desktop'],{difficulty:'标准',blue:'3-5-2',red:'4-4-2'}],
  gold:[['tablet'],{mode:'金球赛',offside:'判罚',difficulty:'挑战',stadium:'蓝调夜场'}],
};
async function play(b,kind){
  const [profiles,prefs]=options[kind],ts=await room(b,'websoccer',profiles,prefs),{p,q,all}=ts;
  const opts=p.model.opts;
  const latency=kind==='tap'?Number(process.env.SPORT_INPUT_DELAY||0):0;
  if(latency)await all(t=>t.evaluate(ms=>{
    const send=Hub.sendRaw;
    Hub.sendRaw=m=>m.type==='sport_input'?setTimeout(()=>send(m),ms):send(m);
  },latency));
  let controls=0;
  console.log(kind,opts.mode,opts.stadium,opts.blue,opts.red);
  for(const [field,sel] of Object.entries(prefs)){
    const selected=await p.evaluate(field=>Hub.getState().game.options[field],field).catch(()=>null);
    if(selected)assert.equal(selected,opts[field]);
  }
  const set=async(t,x=0,y=0,k=0,abs=false)=>{
    const state=t.model.s,team=state.teams[t.uid];
    if(abs){
      const sign=-team.attackDir;
      const wide=await t.evaluate(()=>{const c=document.querySelector('canvas[data-sp=canvas]');return c&&c.width>c.height*1.075});
      [x,y]=wide?[-sign*y,sign*x]:[sign*x,sign*y];
    }
    const id=x+','+y+','+k;
    if(t.held===id)return;
    if(t.phone){
      if(t.held&&t.held!=='0,0,0')await t.touch('End');
      const arr=[];
      if(x||y)arr.push([stick,.5+x*.32,.5+y*.32,1]);
      if(k)arr.push([k===1?a1:a0,.5,.5,2]);
      if(arr.length)await t.pads(arr);
    }else{
      const keys=[x<0?'a':x>0?'d':null,y<0?'w':y>0?'s':null,k===1?'Space':k===2?'k':null].filter(Boolean);
      for(const u of t.keys||[])if(!keys.includes(u))await t.keyboard.up(u);
      for(const u of keys)if(!(t.keys||[]).includes(u))await t.keyboard.down(u);
      t.keys=keys;
    }
    t.held=id;controls++;
  };
  const seen=new Set();
  const photo=async label=>{
    if(seen.has(label))return;
    seen.add(label);await all(t=>t.snap(label));
  };
  if(opts.mode!=='penalties'){
    await p.swait(s=>s.phase==='play','whistle');
    if(kind!=='extra'){
      assert.equal(p.model.s.ball.owner?.team,0);
      await set(p,0,0,kind==='field'?2:1);await wait(80);await set(p);
      await check(()=>p.events.kick,'legal kick at whistle');
      if(p.phone)await p.hit('[data-sp=camera]');else await p.keyboard.press('v');
      await wait(120);await photo('pitch');
      if(p.phone)await p.hit('[data-sp=camera]');else await p.keyboard.press('v');
      if(kind==='solo'){
        await p.hit('[data-sp=pause]');await p.until(()=>Hub.getState().game.paused);
        await p.orient('side');await p.field();await photo('pause');
        await p.rejoin();await p.until(()=>Hub.getState().game.paused);
        await p.hit('[data-sp=pause]');await wait(170);
        await p.orient('small');await p.field();
      }
    }
  }
  const penalties=async (t,s)=>{
    const pk=s.shoot,mine=t.uid===pk.team;
    if(s.phase==='pk_ready'||s.phase==='pk_result'){
      await set(t);return;
    }
    if(mine){
      if(s.phase!=='pk_aim'){await set(t);return}
      const side=pk.turn%4<2?-1:1;
      const command=pk.turn%3===0?2:1;
      if(kind==='tap'&&t.direct!==pk.turn){
        const x=side>0?.74:.26;
        const pt=await t.pos(cv,x,.36);
        await t.at(pt);
        t.direct=pk.turn;
        await t.swait(s=>s.phase==='pk_aim'&&side*s.shoot.aim>.47,'short tap moves to target side',1400);
        await check(()=>(t.inputs.at(-1)&12)===0,'automatic stop after tap');
        const rect=await t.locator(cv).boundingBox(),w=rect.width,h=rect.height;
        const expected=(x-.5)*2*w/Math.min(w*(w>h*1.12?.72:.846),h*1.27);
        if(latency)await wait(900);
        const target=pk.aim;
        await wait(88);assert(Math.abs(target-pk.aim)<.085,'stopped on selected spot');
        assert(Math.abs(expected-pk.aim)<.09,'marker '+pk.aim+' should stop near '+expected);
        await t.snap('spot-tap');
        console.log('target',t.device,pk.turn,pk.aim.toFixed(2));
      }
      if(kind==='direct'&&t.direct!==pk.turn){
        const [cx,cy]=await t.pos(cv,side>0?.79:.21,.36);
        await t.touch('Start',[cx,cy]);await wait(373);await t.touch('End');
        t.direct=pk.turn;
        await wait(90);assert(Math.abs(pk.aim)>.37);
      }
      if(kind==='direct'&&pk.turn===2&&!pk.charge)return;
      if(pk.elapsed<21&&kind!=='direct'&&kind!=='tap')await set(t,side);
      else if(pk.charge<26)await set(t,0,0,command);
      else await set(t);
    }else if(kind==='tap'&&s.phase==='pk_aim'&&t.keeper!==pk.turn){
      const side=pk.turn%2?1:-1;
      const rect=await t.locator(cv).boundingBox(),w=rect.width,h=rect.height;
      const wanted=.24*side*w/Math.min(w*(w>h*1.12?.72:.846),h*1.27);
      await t.at(await t.pos(cv,.5+side*.12,.44));t.keeper=pk.turn;
      await t.swait(s=>s.shoot.hand*side>.21,'keeper steps to tapped spot',1300);
      await wait(165+latency);
      await check(()=>(t.inputs.at(-1)&12)===0,'keeper stops after touch',740);
      await wait(124+latency);
      assert(Math.abs(pk.hand-wanted)<.055,'keeper '+pk.hand+' should stop near '+wanted);
      console.log('keeper',t.device,pk.turn,pk.hand.toFixed(2));
    }else if(s.phase==='pk_flight'&&pk.shot?.age>7&&pk.shot.age<22){
      const side=Math.abs(pk.shot.x)<.18?0:Math.sign(pk.shot.x);
      const high=pk.shot.high!==(t.uid===1&&pk.turn%4===0);
      await set(t,side,0,high?2:1);
    }else if(pk.elapsed<54&&pk.turn%4===2)await set(t,-1);
    else await set(t);
  };
  const regular=async(t,s)=>{
    if(kind==='extra'||s.phase!=='play'){await set(t);return}
    const team=s.teams[t.uid],side=team.attackDir,b=s.ball;
    const player=team.players[team.controlled];
    if(b.owner?.team===t.uid){
      const near=side<0?player.y-80:1080-player.y;
      const across=player.x-400;
      const k=player.idx===0?2:near<275?1:player.holdTicks>97?2:0;
      const x=near<275?(across>0?-1:1):Math.abs(across)>160?-Math.sign(across):0;
      await set(t,x,side,k,true);
      if(!t.checked&&k===1){
        t.checked=true;await wait(65);
        assert(t.inputs.some(m=>m&16&&m&(side<0?1:2)),'shoot + forward');
      }
    }else{
      const x=b.x-player.x,y=b.y-player.y;
      const slide=b.owner&&b.owner.team!==t.uid&&Math.hypot(x,y)<44&&!player.cooldown&&!player.slide;
      if(slide)await set(t,Math.sign(x),Math.sign(y),1,true);
      else if(!t.switched&&!player.slide&&s.halfTick>105){
        t.switched=true;await set(t,0,0,2);await wait(74);await set(t);
      }else await set(t);
    }
  };
  const st=Date.now();
  let resumed=false;
  while(Date.now()-st<230000){
    if((await p.g()).phase==='ended')break;
    const s=p.model.s;
    if(s.shoot){
      const pk=s.shoot;
      if(kind==='spot'&&pk.turn===1&&!resumed&&s.phase==='pk_aim'){
        await set(q);await q.rejoin();await q.field();resumed=true;
      }
      await all(t=>penalties(t,t.model.s));
      if(pk.charge>9&&s.phase==='pk_aim')await photo('penalty');
      if(pk.shot?.age>=12&&s.phase==='pk_flight')await photo('dive');
      if(pk.outcome)await photo(pk.outcome);
      if(pk.turn>=6)await photo('sudden');
    }else{
      await all(t=>regular(t,t.model.s));
      if(s.phase==='halftime')await photo('break');
      if(s.phase==='goal')await photo('scored');
      if(s.phase==='restart')await photo('restart');
      if(s.half===2&&s.halfTick>50)await photo('second');
      if(s.halfTick>210)await photo('run');
      if(s.teams.some(t=>t.players.some(p=>p.charge>=8)))await photo('shoot');
      if(s.teams.some(t=>t.players.some(p=>p.slide>0)))await photo('slide');
    }
    await wait(s.shoot?27:65);
  }
  await all(t=>set(t));
  const r=(await p.g()).result;assert(r);
  console.log('moves',controls,'score',r.scores,'shootout',r.pk||null,'moments',[...seen].join(','));
  if(opts.mode==='classic'){
    assert.equal(r.last.halfTick,r.last.config.halfTicks);assert.equal(r.last.half,2);
    assert(seen.has('break'));assert(seen.has('second'));
  }
  if(kind==='extra')assert.deepEqual(r.scores,[0,0]);
  if(kind==='tap')assert(p.direct>=2&&q.direct>=3,'both played at least twice');
  if(opts.mode==='penalties'||kind==='extra'){
    assert(r.pk);assert(r.last.shoot.turn>=3);assert(seen.has('penalty'));assert(seen.has('dive'));
    assert.deepEqual(r.pk,r.last.shoot.made);assert.equal(r.winner,r.pk[0]===r.pk[1]?-1:r.pk[0]>r.pk[1]?0:1);
  }
  await ts.review(kind);
}
run(async b=>{for(const kind of process.argv.slice(2))await play(b,kind)}).catch(failure);
