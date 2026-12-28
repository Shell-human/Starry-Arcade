'use strict';
const {run,table,wait,assert,out,failure,feed,playReview,fits,resume,print,check}=require('./arcade_local.cjs');
const fs=require('node:fs'),path=require('node:path');
const records=[];
const controls=['#sn-joy','#sn-boost-btn','#sn-radar','#sn-cv','#sn-view','.sn-brief'];
function decode(msg){
  const frame=msg.state;
  return {...frame,foods:frame.foods.map(n=>[Math.floor(n/65536)*.5,(n>>5&2047)*.5,1+(n>>4&1)]),
    snakes:frame.snakes.map(a=>{
      const [x,y]=a.segs;
      if(!a.alive)return a;
      return {...a,x:x*.5,y:y*.5};
    })};
}

async function play(b){
  const option=process.argv[2]||'full';
  for(const mode of option==='full'?['classic','comet','bank']:option.split(',')){
    if(mode==='tap')await tap(b);
    else if(mode==='beacon')await beacon(b);
    else if(mode==='compact')await compact(b);
    else await match(b,mode);
  }
  fs.writeFileSync(path.join(out,'serpents.json'),JSON.stringify(records,null,2));
}
run(play).catch(failure);

async function compact(b){
  const ts=await table(b,'snake',['small','desktop']),{p}=ts;
  await feed(p,'sn_tick',decode);
  for(let i=0;i<6;i++)await p.hit('.lobby-actions button[onclick*="add_ai"]');
  await ts.until(()=>Hub.getState().players.length===8);
  await p.setViewportSize({width:320,height:568});
  await p.hit('[data-arcade-mode="bank"]');
  await ts.start();
  await p.solve(s=>s.tick>=8,'playing');
  for(const [width,height] of [[320,568],[360,640],[390,844],[430,932]]){
    await p.setViewportSize({width,height});await wait(160);
    await p.snap('compact-'+width);
    await fits(p,[...controls,'#sn-ranking>span','#room-bar']);
    assert.equal(await p.locator('#sn-ranking>span').count(),8);
    console.log(width,'all eight scores visible');
  }
  await ts.stop();
}

async function beacon(b){
  const ts=await table(b,'snake',['phone','desktop']),{p,q}=ts;
  await feed(p,'sn_tick',decode);
  await p.hit('[data-arcade-mode="comet"]');await p.hit('[data-arcade-option=duration-30]');
  await ts.start();
  await p.solve(s=>s.tick>=5,'playing');
  await q.keyboard.press('ArrowUp');
  await p.keyboard.press('ArrowLeft');
  await p.solve(s=>s.snakes[0].x<280&&s.comet?.x>804,'star off screen',5900);
  await p.snap('star-edge');
  const pin=await p.evaluate(()=>{
    const cv=document.querySelector('#sn-cv'),ctx=cv.getContext('2d');
    const pixels=ctx.getImageData(cv.width-108,cv.height*.4,108,cv.height*.3).data;
    let n=0;
    for(let k=0;k<pixels.length;k+=4){
      if(pixels[k]>245&&pixels[k+1]>184&&pixels[k+2]<176)n++;
    }
    return n;
  });
  assert(pin>180,'off-screen star guide should be visible, found '+pin+' warm pixels');
  console.log('off-screen beacon',pin);
  await p.hit('#sn-view');
  await p.snap('star-map');
  await ts.stop();
}

async function tap(b){
  const ts=await table(b,'snake',['phone','desktop']),{p}=ts;
  await feed(p,'sn_tick',decode);
  const commands=[];
  p.onCommand=o=>{if(o.type==='sn_input')commands.push(o)};
  await p.hit('[data-arcade-mode="comet"]');await p.hit('[data-arcade-option=duration-30]');
  await ts.start();
  await p.solve(s=>s.tick>=5,'playing');
  for(let i=0;i<8;i++){
    const [u,v]=[[.15,.15],[.85,.85],[.15,.85],[.85,.15]][i%4];
    const before=commands.length;
    await p.at(await p.pos('#sn-cv',u,v));
    await wait(66);
    const aim=commands.slice(before).find(o=>Number.isFinite(o.angle));
    assert(aim,'short tap '+(i+1)+' must send the requested turn');
    assert((u-.5)*Math.cos(aim.angle)>0&&(v-.5)*Math.sin(aim.angle)>0,'wrong quadrant for tap '+(i+1));
    assert(!aim.boost);
  }
  console.log('8 quick turns accepted');
  await p.touch('Start',await p.pos('#sn-boost-btn'));
  await p.solve(s=>s.snakes.find(a=>a.id===p.pid).boost,'pressed');
  await resume(p,'#sn-cv');
  await p.solve(s=>!s.snakes.find(a=>a.id===p.pid).boost,'release on reconnect');
  await p.snap('tap-return');
  await ts.stop();
}

async function match(b,mode){
  const slow=mode==='classic',large=mode==='comet';
  const ts=await table(b,'snake',large?['phone','desktop','small','narrow']:['phone','desktop'],{
    2:{reduce:true},3:{name:'一二三四五六七八'}});
  const {p,q,sides}=ts;
  await ts.all(async t=>{
    await feed(t,'sn_tick',decode);
    t.own=(s=t.stream.s)=>s.snakes.find(a=>a.id===t.pid);
    t.actor=(fn,label,ms)=>t.solve(s=>fn(t.own(s),s),label,ms);
    t.steer=(angle,boost=false)=>t.evaluate(([angle,boost])=>Hub.sendRaw({type:'sn_input',angle,boost,round:Hub.getState().game.round}),[angle,boost]);
    t.keys=(k,v)=>t.keyboard[v?'down':'up'](k);
  });
  await p.hit('[data-arcade-mode="'+mode+'"]');await p.hit('[data-arcade-option=duration-30]');
  if(slow)await p.hit('[data-arcade-option=pace-80]');
  if(large){
    for(let i=0;i<4;i++)await p.hit('.lobby-actions button[onclick*="add_ai"]');
    await ts.until(()=>Hub.getState().players.length===8);
    await p.hit('[data-skill="0"]');await ts.until(()=>Hub.getState().game.options.cpu===0);
  }
  await p.hit('[data-look="2"]');await q.hit('[data-look="3"]');
  await ts.until(([a,b,m])=>{
    const g=Hub.getState().game;
    return g.looks[a]===2&&g.looks[b]===3&&g.options.mode===m&&g.options.duration===30;
  },[p.pid,q.pid,mode]);
  await ts.all(t=>t.snap(mode+'-lobby',true));
  await ts.start();
  await ts.all(async t=>{
    await t.solve(s=>s.tick>=6,'online');await wait(92);
    await t.snap(mode+'-go');
    await fits(t,controls);
  });
  assert.equal(p.own().look,2);
  assert.equal(q.own().look,3);
  const seed=p.stream.s.round;
  if(slow){
    await Promise.all([phone(p),desktop(q)]);
    await p.orient('side');await wait(260);
    await fits(p,controls);await p.snap('side-full');
    await resume(q,'#sn-cv');
    await q.solve(s=>s.tick>=113,'resume');
    assert.equal(q.stream.s.round,seed);
    await p.hit('#sn-view');await fits(p,controls);
    await p.snap('side-follow');
    await p.orient('small');await wait(200);await fits(p,controls);
    await p.snap('after-flip');
    await p.orient('phone');
  }else{
    if(!large){
      await p.hit('#sn-view');await p.snap('map-reef');
      await q.keyboard.press('v');await q.snap('follow-reef');
    }
  }
  await ts.all((t)=>hunt(t,mode,Date.now()+33200));
  await ts.phase('ended');
  const g=await p.g(),s=g.snap;
  await ts.all(async t=>{
    assert.deepEqual((await t.g()).winner,g.winner);
    await t.snap(mode+'-results',true);
    assert.deepEqual(t.stream.errors,[]);
  });
  const top=Math.max(...s.snakes.map(a=>a.score));
  assert.deepEqual(g.winner.ids,s.snakes.filter(a=>a.score===top).map(a=>a.id));
  const row={mode,ticks:s.tick,frames:p.stream.n,events:p.stream.events,
    stats:s.snakes.map(a=>[a.score,a.kills,a.deaths,a.stars,a.longest,a.delivered,a.food]),
    playerActions:sides.map(t=>t.stream.raw.sn_input),winners:g.winner.ids.length};
  console.log(JSON.stringify(row));records.push(row);
  assert(s.snakes[0].food>0);
  if(mode==='bank')assert(s.snakes[0].delivered>0&&s.snakes[1].delivered>0);
  if(mode==='comet')assert(s.snakes.some(a=>a.stars>0));
  await Promise.all([playReview(p,mode+'-replay'),playReview(q,mode+'-review')]);
  await print(p,mode,1,'[data-pearl-print]');
  await ts.stop();
}
async function phone(t){
  const a=await t.pos('#sn-joy',.5,.08),b=await t.pos('#sn-boost-btn');
  const touch=(type,points)=>t.cd.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:points.map(([x,y],id)=>({x,y,id:id+1,radiusX:4,radiusY:4}))});
  await touch('Start',[a]);await touch('Start',[a,b]);
  await t.actor(s=>s.boost&&Math.sin(s.angle)<-.87,'turn thrust');
  await t.snap('two-fingers');
  await touch('Cancel',[]);await t.actor(a=>!a.boost,'release');
  await t.hit('#sn-view');
  assert.equal(await t.getAttribute('#sn-view','aria-pressed'),'false');
  await t.drag(await t.pos('#sn-cv',.65,.5),await t.pos('#sn-cv',.2,.79),async()=>{
    await t.actor(a=>Math.sin(a.angle)>.23,'direct aim');
    await t.snap('touch-aim');
  });
  await t.actor(s=>!s.alive,'impact',8000);
  await t.snap('death');await t.actor(s=>s.alive&&s.shield>0,'respawn');
  await t.snap('respawn');
}
async function desktop(t){
  await t.keys('s',true);await t.keys('ShiftLeft',true);await t.keys('Space',true);
  await t.actor(a=>a.boost&&Math.sin(a.angle)>.84,'keyboard');
  await t.keys('ShiftLeft',false);await wait(120);assert(t.own().boost);
  await t.keys('Space',false);await t.keys('s',false);
  await t.actor(a=>!a.boost,'release');
  await t.mouse.move(...await t.pos('#sn-cv',.93,.28));await t.mouse.down();
  await t.actor(a=>a.boost&&Math.cos(a.angle)>.8,'mouse');
  await t.snap('mouse-steer');
  await t.mouse.up();await t.mouse.move(5,4);
  await t.actor(a=>!a.boost,'mouse stop');
}

async function hunt(t,mode,deadline){
  let saved=false,closeUp=false;
  while(Date.now()<deadline){
    const s=t.stream.s,a=t.own(s);
    if(Date.now()-t.stream.last>400)break;
    if(a.alive){
      const dist=([x,y])=>Math.hypot(a.x-x,a.y-y);
      const target=([x,y])=>Math.atan2(y-a.y,x-a.x);
      const price=pt=>dist(pt)+(1-Math.cos(target(pt)-a.angle))*62+(dist(pt)<48&&Math.cos(target(pt)-a.angle)<0?95:0);
      const goal=s.depots.length&&a.load>=6?s.depots.sort((p,q)=>dist(p)-dist(q))[0]
        :s.comet?[s.comet.x,s.comet.y]:s.foods.filter(([x,y])=>x>70&&x<1030&&y>70&&y<630).sort((p,q)=>price(p)-price(q))[0]||[550,350];
      if(Math.min(a.x,1100-a.x,a.y,700-a.y)<56)await t.steer(target([550,350]));
      else await t.steer(target(goal),a.length>18&&dist(goal)>116);
      if(!saved&&s.tick>300){saved=true;await t.snap(mode+'-mid')}
      if(!closeUp&&((s.depots.length&&a.load>=6)||(mode==='comet'&&s.comet&&dist(goal)<140))){
        closeUp=true;await t.snap(mode+'-close');
      }
    }
    if(s.time_left<=0)break;
    await wait(64);
  }
}
