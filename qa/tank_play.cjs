'use strict';
const {run,table,wait,assert,out,failure,feed,playReview,fits,resume,print,check}=require('./arcade_local.cjs');
const fs=require('node:fs'),path=require('node:path');
const data=[];
const selectors=['#tk-link','#tk-scores','#tk-scores span','#tk-timer','#tk-cv','#tk-fire-btn','#tk-move-joy','#tk-aim-joy','#tk-status','#tk-feed'];
async function create(b,profiles){
  const ts=await table(b,'tank',profiles,{2:{reduce:true}});
  await ts.all(async t=>{
    await feed(t,'tk_tick');
    t.own=(s=t.stream.s)=>s.tanks.find(a=>a.id===t.pid);
    t.actor=(fn,label,ms)=>t.solve(s=>fn(t.own(s),s),label,ms);
    t.input=(dx,dy,aim,fire,held)=>t.evaluate(([dx,dy,aim,fire,held])=>Hub.sendRaw({type:'tk_input',dx,dy,aim,fire,held,round:Hub.getState().game.round}),[dx,dy,aim,fire,held]);
    t.dual=async(type,points)=>t.cd.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:points.map(([x,y],id)=>({x,y,id:id+1,radiusX:4,radiusY:4}))});
    t.stick=async(x,y)=>t.touch('Start',await t.pos('#tk-move-joy',.5+x*.38,.5+y*.38));
    t.end=()=>t.touch('End');
    t.face=(x,y)=>t.input(0,0,Math.atan2(y-t.own().y,x-t.own().x),true,false);
    t.to=async(x,y)=>{
      await check(async()=>{
        const a=t.own(),dx=x-a.x,dy=y-a.y;
        const d=Math.hypot(dx,dy);
        if(!a.alive)return false;
        if(d<4){await t.input(0,0);return true}
        await t.input(dx/Math.max(14,d),dy/Math.max(14,d));return false;
      },'approach '+[x,y],7800,32);
    };
    t.onSample=s=>{
      for(const p of s.tanks)if(p.id!==t.pid&&p.in_bush&&p.alive){
        if(p.x!==undefined||p.y!==undefined||p.angle!==undefined)t.stream.errors.push('stealth leak');
        t.stream.stats.hidden=(t.stream.stats.hidden||0)+1;
      }
    };
  });
  return ts;
}
async function start(ts,mode,field,kit,add=0){
  const {p,q}=ts;
  await p.hit('[data-arcade-mode="'+mode+'"]');
  if(mode==='classic')await p.hit('[data-arcade-option=target_kills-3]');
  await p.hit('[data-field="'+field+'"]');await p.hit('[data-kit="'+kit+'"]');
  await q.hit('[data-kit="scout"]');
  for(let i=0;i<add;i++)await p.hit('.lobby-actions button[onclick*="add_ai"]');
  if(add)await p.hit('[data-level="pro"]');
  await ts.until(([x,y,m,f,k,n])=>{
    const s=Hub.getState(),g=s.game;
    return s.players.length===n&&g.options.arena===f&&g.options.mode===m&&g.kits[x]===k&&g.kits[y]==='scout';
  },[p.pid,q.pid,mode,field,kit,ts.sides.length+add]);
  await ts.all(t=>t.snap(field+'-ready',true));
  await ts.start();
  await ts.all(async t=>{
    const round=(await t.g()).round;
    await t.solve(s=>s.round===round&&s.tick>=7,'opening');
    assert.equal(t.stream.s.arena,field);
    await fits(t,selectors);await t.snap(field+'-begin');
  });
}

async function end(ts,label,opts={}){
  await ts.until(()=>Hub.getState()?.game?.phase==='ended',null,opts.ms||18000);
  const g=await ts.p.g(),s=g.snap,key=s.core||s.zone?'points':'kills';
  const best=Math.max(...s.tanks.map(a=>a[key]));
  assert.deepEqual(g.winner.ids,s.tanks.filter(a=>a[key]===best).map(a=>a.id));
  await ts.all(async t=>{
    await t.snap(label+'-result',true);
    assert.deepEqual(t.stream.errors,[]);
    assert.deepEqual((await t.g()).winner,g.winner);
  });
  const row={label,arena:s.arena,mode:g.options.mode,ticks:s.tick,frames:ts.p.stream.n,
    events:ts.p.stream.events,hidden:ts.sides.map(t=>t.stream.stats.hidden||0),
    stats:s.tanks.map(a=>[a.kit,a.kills,a.deaths,a.banked,a.runs,a.points,a.shots,a.boxes]),winners:g.winner.ids.length};
  console.log(JSON.stringify(row));data.push(row);
  if(!opts.skip)await Promise.all([playReview(ts.p,label+'-review'),playReview(ts.q,label+'-movie')]);
  if(opts.poster)await print(ts.p,label,1,'[data-tank-print]');
  return g;
}

async function bank(b){
  const ts=await create(b,['phone','desktop']),{p,q}=ts;
  await start(ts,'classic','grove','rover');
  assert.equal(await p.getAttribute('#tk-cv','data-upright'),'true');
  await p.stick(0,1);await p.actor(a=>a.x>102&&a.y===60,'portrait down');
  await p.end();await p.stick(0,-1);await p.actor(a=>a.x<69,'portrait up');await p.end();
  await p.to(60,60);
  for(let i=0;i<3;i++){
    await q.actor(a=>a.alive,'ready again');
    await q.keyboard.down('a');await q.actor(a=>a.x<84,'top lane',5500);await q.keyboard.up('a');
    await q.to(60,500);await wait(95);
    const foe=q.own();
    if(!i){
      const aim=[(1-foe.y/560),foe.x/800];
      await p.at(await p.pos('#tk-cv',...aim));
      await p.actor(a=>a.shots===1&&Math.abs(a.angle-Math.PI/2)<.05,'vertical aim');
      await p.snap('grove-vertical');
    }else{
      if(i===1){
        await p.hit('#tk-view');await fits(p,selectors);
        assert.equal(await p.getAttribute('#tk-cv','data-upright'),'false');
      }else{
        await p.orient('narrow');await fits(p,selectors);
      }
      const x=80-foe.x;
      await p.at(await p.pos('#tk-cv',x/800,foe.y/560));
      await p.actor(a=>a.shots===i+1,'tap to fire');
      await p.solve(s=>s.bullets.some(b=>b.ric),'reflected');await p.snap('grove-bounce'+i);
    }
    await p.actor(a=>a.kills===i+1,'confirmed hit');
  }
  const g=await end(ts,'grove',{poster:true});
  assert.equal(g.winner.id,p.pid);assert.equal(g.snap.tanks[0].banked,2);
  await ts.stop();
}

async function zone(b){
  const ts=await create(b,['desktop','phone']),{p,q}=ts;
  await start(ts,'control','mesa','anvil');
  await q.stick(0,-1);await q.actor(a=>a.x<409,'drive north');await q.end();
  await q.to(400,500);
  await q.stick(1,0);await q.actor(a=>a.points>=2,'claim');await q.end();
  await q.to(400,316);
  await p.keyboard.down('d');await p.actor(a=>a.x>382,'right lane');await p.keyboard.up('d');
  await p.to(400,60);await p.keyboard.down('s');await p.actor(a=>a.y>200,'center');await p.keyboard.up('s');
  await p.to(400,242);await p.solve(s=>s.zone.contested,'contested');
  const score=q.own().points;await wait(620);assert.equal(q.own().points,score);
  await ts.all(t=>t.snap('mesa-contest'));
  await resume(q,'#tk-cv');
  await q.solve(s=>s.zone.contested,'still inside');
  // A supply can land exactly in the capture circle. A triple spread
  // kills the target with one round, then its centre ricochet can take
  // out the stationary shooter. Wait for a clear single-shot duel.
  await p.solve(s=>!p.own(s).triple&&!s.tanks.find(t=>t.id===q.pid).shield,'clear shot',24000);
  const point=await p.pos('#tk-cv',q.own().x/800,q.own().y/560);
  await p.mouse.move(...point);await p.mouse.click(...point);
  await p.actor(a=>a.kills===1,'turret');
  await p.actor(a=>a.points>=16,'take control');
  await p.snap('mesa-holder');
  const g=await end(ts,'mesa',{poster:true});
  assert.equal(g.winner.id,p.pid);assert.equal(g.snap.tanks[0].points,60);
  await ts.stop();
}

async function main(b){
  for(const job of (process.argv[2]||'bank,zone,core,team').split(',')){
    await ({bank,zone,core,team,hud,sight})[job](b);
  }
  fs.writeFileSync(path.join(out,'tank.json'),JSON.stringify(data,null,2));
}
run(main).catch(failure);

async function sight(b){
  const ts=await create(b,['desktop','phone']),{p,q}=ts;
  await start(ts,'control','mesa','anvil');
  await ts.all(t=>t.actor(a=>!a.shield,'outside spawn protection'));
  assert.equal(await q.getAttribute('#tk-cv','data-upright'),'true');
  // Shoot along the empty outside lanes. Ground coordinates are rotated
  // in portrait, but the same ricochet crosses each tank's starting point.
  const trigger=await p.pos('#tk-cv',p.own().x/800,430/560);
  await p.mouse.move(...trigger);
  await q.touch('Start',await q.pos('#tk-aim-joy',.88,.5));
  await q.end();
  await ts.all(async t=>{
    await t.waitForSelector('#tk-status.tk-risk');
    assert.equal(await t.textContent('#tk-status'),process.env.UI_LANG==='en'?'Watch the rebound':'当心回弹');
    await fits(t,selectors);
    await t.snap('self-return');
  });
  await p.mouse.click(...trigger);
  await ts.all(async t=>{
    await t.actor(a=>a.deaths===1,'actual rebound');
    await t.waitForSelector('#tk-status:not(.tk-risk)');
    assert.equal(t.own().kills,0);
    await t.snap('actual-return');
  });
  await ts.stop();
  console.log('self-return: desktop and rotated phone warning preceded the real collision');
}
async function core(b){
  const ts=await create(b,['phone','desktop']),{p,q}=ts;
  await start(ts,'core','port','scout');
  await p.to(140,60);await p.to(140,100);
  await p.actor(a=>a.in_bush,'in the reeds');
  const invisible=s=>s.tanks[0].in_bush&&s.tanks[0].x===undefined;
  await q.solve(invisible,'hidden from opponent');
  await ts.all(t=>t.snap('port-stealth'));
  await resume(q,'#tk-cv');assert.equal((await q.g()).snap.tanks[0].x,undefined);
  await p.at(await p.pos('#tk-cv',1-100/560,350/800));
  await q.solve(s=>!s.tanks[0].in_bush&&s.tanks[0].x>120,'reveal');
  await q.snap('port-reveal');
  await q.solve(invisible,'hidden after flash');
  await p.to(140,60);await p.to(400,60);
  for(let i=1;i<=3;i++){
    await p.to(400,280);
    await p.actor((a,s)=>s.core.carrier===p.pid,'in tow');
    await p.snap('port-tow'+i);
    const [x,y]=p.stream.s.core.pads[0];
    if(i===3){
      const u=x===400?0:-1,v=y===280?0:-1;
      await p.stick(-v,u);await p.actor(a=>a.points>=i*20,'delivery');
      await ts.phase('ended');await wait(+process.env.RELEASE_DELAY||45);await p.end();
      await wait(216);
      assert.equal(await p.locator('#modal-root .modal-bg').count(),0,'joystick release opened a sheet');
      assert.equal((await p.g()).phase,'ended','joystick release restarted the match');
    }else{
      await p.to(x,y);
      await p.actor(a=>a.points>=i*20,'delivery');await p.snap('port-next'+i);
    }
  }
  const g=await end(ts,'port',{poster:true});
  assert.equal(g.winner.id,p.pid);
  assert.equal(g.snap.tanks[0].runs,3);
  assert(q.stream.stats.hidden>0);
  await ts.stop();
}
async function hud(b){
  const ts=await create(b,['small','desktop']),{p,q}=ts;
  await start(ts,'classic','grove','rover',4);
  const switchState=async value=>assert.equal(await p.getAttribute('#tk-link','aria-pressed'),String(value));
  await switchState(true);
  await p.hit('#tk-link');await switchState(false);
  const heading=p.own().angle;
  await p.stick(-1,0);
  await p.actor(a=>a.y>71&&Math.abs(a.hull-Math.PI/2)<.05&&Math.abs(a.angle-heading)<.04,'fixed turret');await p.end();
  await p.hit('#tk-link');await switchState(true);
  await p.actor(a=>Math.abs(a.angle-Math.PI/2)<.05,'turret follows hull');
  await p.touch('Start',await p.pos('#tk-aim-joy',.85,.5));await p.end();await switchState(false);
  await p.hit('#tk-link');await switchState(true);
  await q.mouse.move(...await q.pos('#tk-cv',.8,.75));
  assert.equal(await q.getAttribute('#tk-link','aria-pressed'),'false');
  await q.keyboard.press('r');
  assert.equal(await q.getAttribute('#tk-link','aria-pressed'),'true');
  for(const [width,height] of [[320,568],[375,667],[390,844],[568,320],[667,375],[844,390],[768,1024]]){
    await p.setViewportSize({width,height});await wait(145);
    await p.snap('scores-'+width);
    await fits(p,selectors);
    assert.equal(await p.locator('#tk-scores span').count(),6);
    const crowded=await p.evaluate(()=>{
      const board=document.querySelector('#tk-scores'),r=board.getBoundingClientRect();
      const controls=['#tk-move-joy','#tk-aim-joy','#tk-fire-btn','#tk-cv'].map(id=>document.querySelector(id).getBoundingClientRect());
      return board.clientWidth<board.scrollWidth||controls.some(b=>b.width&&r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top);
    });
    assert(!crowded,'scoreboard overlaps controls at '+width);
    console.log('HUD',width,height,'six seats');
  }
  await ts.stop();
}
async function team(b){
  const ts=await create(b,['small','desktop','side']),{p,q,sides}=ts;
  await start(ts,'core','frost','anvil',3);
  const u=await p.pos('#tk-move-joy',.5,.87),v=await p.pos('#tk-aim-joy',.5,.87);
  await p.dual('Start',[u]);await p.dual('Start',[u,v]);
  await p.actor(a=>a.shots===1&&a.x>95&&Math.abs(a.angle)<.05,'independent sticks');
  await p.snap('two-sticks');
  await p.dual('Cancel',[]);
  await wait(90);
  const x=p.own().x;
  await wait(280);assert.equal(x,p.own().x);
  await q.mouse.move(...await q.pos('#tk-cv',.5,.5));
  await q.mouse.down();await q.keyboard.down('a');
  await q.actor(a=>a.shots>=2&&a.x<683,'mouse');
  await q.mouse.up();await q.keyboard.up('a');
  await sides[2].snap('frost-side');
  await ts.all(t=>fight(t,Date.now()+48000));
  await end(ts,'frost',{ms:145000});
  await ts.stop();
}
async function fight(t,until){
  let saved=false;
  while(Date.now()<until&&Date.now()-t.stream.last<340){
    const a=t.own(),s=t.stream.s;
    if(a.alive){
      const nearest=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
      const enemy=s.tanks.filter(v=>v.id!==a.id&&v.alive&&Number.isFinite(v.x)).sort((p,q)=>nearest(p,a)-nearest(q,a))[0];
      const aiming=enemy?Math.atan2(enemy.y-a.y,enemy.x-a.x):a.angle;
      const [x,y]=s.core.carrier===t.pid?s.core.pads[0]:Math.abs(a.x-400)>8?[400,a.y]:[400,280];
      const d=Math.max(15,Math.hypot(x-a.x,y-a.y));
      await t.input((x-a.x)/d,(y-a.y)/d,aiming,false,!!enemy);
    }
    if(s.tick>=214&&!saved){saved=true;await t.snap('frost-mid')}
    await wait(76);
  }
}
