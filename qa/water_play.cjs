'use strict';
const {run,table,wait,assert,out,failure,feed,playReview,fits,resume,print,check}=require('./arcade_local.cjs');
const fs=require('node:fs'),path=require('node:path');
const results=[];
const sizes=['#bm-cv','#bm-touch button','#bm-joy','.bm-head'];
async function seats(b,profiles){
  const group=await table(b,'bomberman',profiles,{2:{reduce:true}});
  for(const t of group.sides){
    await feed(t,'bm_tick');
    t.own=(s=t.stream.s)=>s.actors.find(a=>a.id===t.pid);
    t.actor=(fn,msg,ms)=>t.solve(s=>fn(t.own(s),s),msg,ms);
    t.bomb=()=>t.phone?t.hit('#bm-bomb-btn'):t.keyboard.press('Space');
    t.power=()=>t.phone?t.hit('#bm-skill-btn'):t.keyboard.press('e');
    t.key=(dir,on)=>t.keyboard[on?'down':'up']('Arrow'+dir);
    t.stick=async(dir)=>{
      if(!dir)return t.touch('End');
      const p=await t.pos('#bm-joy',dir==='left'?.07:dir==='right'?.93:.5,dir==='up'?.07:dir==='down'?.93:.5);
      return t.touch('Start',p);
    };
  }
  return group;
}
async function board(ts,mode,map){
  await ts.p.hit('[data-mode="'+mode+'"]');
  await ts.p.hit('[data-map="'+map+'"]');
  await ts.until(m=>Hub.getState().game.options.arena===m&&Hub.getState().players.length>=Hub.getState().min_players,map);
  assert.equal((await ts.p.g()).options.mode,mode);
}
async function launch(ts,label){
  await ts.start();
  const id=(await ts.p.g()).round;
  await ts.all(t=>t.solve(s=>s.round===id,'new match'));
  await wait(278);
  await ts.all(async t=>{await t.snap(label+'-kickoff');await fits(t,sizes)});
}
async function finish(ts,label,opts={}){
  await ts.until(()=>Hub.getState().game.phase==='ended',null,opts.timeout||14000);
  const g=await ts.p.g(),s=g.snap;
  await ts.all(async t=>{
    assert.deepEqual((await t.g()).winner,g.winner);
    await t.snap(label+'-end',true);
    assert.deepEqual(t.stream.errors,[]);
  });
  const row={label,map:s.map_id,mode:s.mode,seconds:s.elapsed,actors:s.actors.map(a=>
    [a.skill,a.placed,a.crates,a.taken,a.kills,a.deaths,a.stars,a.rescues,a.level,a.points]),
    winners:g.winner.ids.length,frames:ts.p.stream.n,events:{...ts.p.stream.events}};
  results.push(row);console.log(JSON.stringify(row));
  if(opts.review)await playReview(ts.p,label+'-review');
  if(opts.print)await print(ts.p,label,1,'[data-water-print]');
  return g;
}
async function classic(b){
  const ts=await seats(b,['phone','desktop']),{p,q}=ts;
  await board(ts,'classic','petal');
  await p.hit('[data-close="45"]');
  await p.hit('[data-skill="pulse"]');
  await q.hit('[data-skill="remote"]');
  await p.snap('pressure-ready',true);
  await launch(ts,'pressure');
  await p.power();await p.actor(a=>a.charged,'arm');
  await p.bomb();await p.solve(s=>s.bombs.some(b=>b.strong&&b.range===4),'powered');
  await p.stick('right');
  await p.actor(a=>a.x>6.2,'escape');
  await p.stick();
  await p.snap('pressure-escape');
  await p.solve(s=>s.flames.length>0,'jet');await p.snap('pressure-blast');
  await p.actor(a=>a.alive&&a.available===1,'rearm');await wait(570);
  await q.bomb();await q.actor(a=>!a.available,'remote armed');await q.power();
  const g=await finish(ts,'pressure',{review:true,print:true});
  assert.equal(g.winner.id,p.pid);
  await p.send('back_to_lobby');await ts.phase('lobby');
  await board(ts,'classic','koi');
  await p.hit('[data-skill="guard"]');
  await q.hit('[data-skill="rush"]');
  await launch(ts,'gate');
  await p.bomb();await p.stick('right');
  await p.actor(a=>a.x>2.68,'leave');
  await p.stick();await p.stick('left');
  await wait(430);assert(p.own().x>=2.279);
  await p.stick();await p.snap('gate-closed');
  await p.solve(s=>s.bombs[0]?.t<.45,'fuse');await p.power();
  await p.actor(a=>a.guard>.6,'shield');
  await p.solve(s=>s.flames.length>0,'bathing');await p.snap('gate-guarded');
  await wait(535);await p.stick('left');await p.actor(a=>a.x<1.64,'open');await p.stick();
  await p.orient('narrow');await fits(p,sizes);
  await p.drag(await p.pos('#bm-cv',.25,.25),await p.pos('#bm-cv',.38,.25),async()=>{
    await p.actor(a=>a.x>2.8,'swipe');await p.snap('gate-swipe');
  },true);
  await wait(180);const x=p.own().x;await wait(220);assert.equal(p.own().x,x);
  await q.power();await q.bomb();await q.key('Left',true);
  await q.actor(a=>a.x<8.1&&a.rush>0,'sprint');
  await q.key('Left',false);
  await resume(q,'#bm-cv');await fits(q,sizes);
  await q.solve(s=>s.flames.length>0,'second bomb');
  await q.actor(a=>a.available===1,'rearm after reload');
  await p.bomb();
  const g2=await finish(ts,'gate',{review:true,print:true});
  assert.equal(g2.winner.id,q.pid);
  await launch(ts,'rematch');
  await q.bomb();await p.bomb();
  const g3=await finish(ts,'rematch');
  assert(g3.winner.ids.length<=1);
  await ts.stop();
}
async function play(browser){
  const mode=process.argv[2]||'all';
  if(['classic','all'].includes(mode))await classic(browser);
  if(['pitch','all'].includes(mode))await pitch(browser);
  if(['block','all'].includes(mode))await block(browser);
  if(['relay','all'].includes(mode))await relay(browser);
  if(['stars','all'].includes(mode))await stars(browser);
  fs.writeFileSync(path.join(out,'water.json'),JSON.stringify(results,null,2));
}
run(play).catch(failure);

async function pitch(b){
  const ts=await seats(b,['phone','desktop','small']),{sides:[p,q,r]}=ts;
  await board(ts,'classic','grove');
  for(const t of ts.sides){
    await t.hit('[data-skill=pitch]');
    await t.until(()=>Hub.getState().game.my_pick==='pitch');
    await t.snap('pitch-lobby',true);
  }
  await launch(ts,'pitch');
  await p.power();await p.actor(a=>a.charged,'arm throw');
  await p.stick('left');await p.actor(a=>a.facing==='left'&&!a.target,'no throw through wall');
  await p.stick();
  await p.until(()=>document.querySelector('#bm-bomb-btn').disabled);
  await p.snap('pitch-wall');
  await p.power();await p.actor(a=>!a.charged&&!a.cd,'cancel throw');
  await p.stick('right');await p.actor(a=>a.facing==='right','turn');await p.stick();
  await p.power();await p.actor(a=>a.target?.[1]===4,'aim throw');
  await resume(p,'#bm-cv');
  await p.until(()=>document.querySelector('#bm-action').textContent===ArcadeLang.t('投弹'));
  await p.orient('narrow');await fits(p,sizes);await p.snap('pitch-lane');
  await p.orient('phone');await fits(p,sizes);
  await r.stick('left');await r.actor(a=>a.x<6.8,'intercept');await r.stick();
  await p.snap('pitch-lane');
  await p.bomb();await p.actor((a,s)=>a.cd>10&&s.bombs.some(b=>b.r===1&&b.c===4),'throw down lane');
  await p.snap('pitch-cast');
  await r.stick('left');await r.actor(a=>a.blocked?.[1]===4,'cannot walk into thrown bomb');
  await r.snap('pitch-obstacle');await r.stick();
  await r.actor(a=>!a.alive,'caught by throw');
  await p.actor(a=>a.kills===1&&a.level>=2,'throw gets experience');
  await p.snap('pitch-up');
  await q.keyboard.press('ArrowLeft');
  await q.actor(a=>a.facing==='left','quick key turn');
  await q.power();await q.actor(a=>a.target?.[1]===8,'desktop aim');
  await q.snap('pitch-desktop');
  await q.bomb();await q.actor((a,s)=>s.bombs.some(b=>b.r===9&&b.c===8),'keyboard throw');
  await q.key('Left',true);await q.actor(a=>a.blocked?.[1]===8,'desktop cut off');await q.key('Left',false);
  const first=await finish(ts,'pitch',{review:true});
  assert.equal(first.winner.id,p.pid);
  assert.equal(p.stream.events.pitch,2);
  await launch(ts,'pitch-rematch');
  await r.power();await r.actor(a=>a.charged,'small arm');
  await r.stick('left');await r.actor(a=>a.target?.[1]===8,'small aim');await r.stick();
  await r.orient('side');await fits(r,sizes);await r.snap('pitch-side');
  await r.bomb();await r.actor(a=>a.placed===1,'small throw');
  await Promise.all([p.bomb(),q.bomb()]);
  const second=await finish(ts,'pitch-rematch',{print:true});
  assert.equal(second.winner.id,r.pid);
  await ts.stop();
}

async function block(b){
  const ts=await seats(b,['phone','small','desktop']),{sides:[p,q,r]}=ts;
  await board(ts,'classic','grove');
  await p.hit('[data-skill=rush]');await q.hit('[data-skill=remote]');
  await launch(ts,'block');
  await aim(p,5.5,1.5);
  await aim(p,5.5,2.5);
  const grid=p.stream.s.grid;
  assert(grid[2][4]===1&&grid[2][6]===1&&grid[3][5]===2);
  await aim(r,5.5,1.5);
  await r.bomb();
  await p.solve(s=>s.bombs[0]?.r===1&&s.bombs[0].c===5,'exit blocked');
  await Promise.all([aim(r,9.5,1.5),(async()=>{
    await p.power();
    await p.stick('up');await wait(450);await p.snap('block-in-pocket');
    assert(p.own().y>=2.279&&p.own().y<=2.38&&p.own().rush>0);
    assert.deepEqual(p.own().blocked,[1,5]);
    await p.until(()=>document.querySelector('#bm-feed')?.textContent.includes(ArcadeLang.en?'Bomb in the way':'水弹封路'));
    await p.stick();
  })()]);
  await r.snap('block-vantage');
  await p.actor(a=>!a.alive,'no escape');await p.snap('block-pop');
  await r.actor(a=>a.kills===1&&a.alive,'credit for kill');
  await q.bomb();await q.actor(a=>!a.available,'armed');await q.power();
  const g=await finish(ts,'block',{review:true});
  assert.equal(g.winner.id,r.pid);
  await ts.stop();
}


async function relay(b){
  const ts=await seats(b,['desktop','phone','narrow','small']),{sides:[p,q,r,s]}=ts;
  await board(ts,'relay','honey');
  const pair=[q.pid,r.pid];
  for(let i=0;i<2;i++){
    for(const id of pair)await p.hit('[data-swap="'+id+'"]');
    await ts.until(([p,q,k])=>{
      const x=Hub.getState().game.teams;
      return (x[p]===x[q])===k;
    },[p.pid,q.pid,i===0]);
  }
  await s.snap('relay-ready',true);
  await launch(ts,'relay');
  await p.bomb();await p.actor(a=>a.trap>0,'trapped');
  await ts.all(t=>t.snap('relay-cage'));
  await r.stick('left');
  await r.actor(a=>a.rescues===1,'assist');
  await r.stick();
  await p.actor(a=>a.guard>0&&!a.trap,'rescued');
  await p.snap('relay-rescued');await r.snap('relay-saver');
  await Promise.all([q.bomb(),s.bomb()]);
  const g=await finish(ts,'relay',{review:true,print:true});
  assert(g.winner.ids.includes(p.pid)&&g.winner.ids.includes(r.pid)&&g.winner.ids.length===2);
  assert.equal(g.snap.actors.find(a=>a.id===r.pid).rescues,1);
  await p.send('back_to_lobby');await ts.phase('lobby');
  await board(ts,'relay','orbit');
  await p.hit('[data-skills=false]');
  await launch(ts,'relay-tag');
  // Meet a rival under their own shield after opening the left-hand lane.
  async function cross(t,front,back){
    await aim(t,1.5,front);
    await t.bomb();
    await t.actor(a=>a.available===0,'planted');
    await aim(t,1.5,back);await aim(t,3.6,back);
    await t.solve(s=>s.flames.length>0,'opening lane');
    await t.solve(s=>!s.flames.length&&!s.bombs.length,'lane cleared');
    await aim(t,1.5,back);
  }
  await Promise.all([cross(p,3.5,1.5),cross(s,7.5,9.5)]);
  if(p.stream.s.grid[5][1]===2)await cross(p,3.5,1.5);
  assert.equal(p.stream.s.grid[5][1],0);
  await aim(p,1.5,4.5);
  await p.bomb();await p.actor(a=>a.trap>0,'trapped');
  await wait(540);
  await s.stick('up');
  await s.actor(a=>a.kills===1,'tag opponent');
  await s.stick();
  await s.snap('relay-tagged');
  await r.bomb();
  const second=await finish(ts,'relay-tag',{review:true});
  // q stayed in the spawn while s broke through and tagged an opponent.
  // The team still wins, but the idle seat earns neither points nor a badge.
  assert.equal(second.winner.team,second.snap.actors.find(a=>a.id===q.pid).team);
  assert.deepEqual(second.winner.ids,[s.pid]);
  assert(second.snap.actors.every(a=>!a.skill));
  const scores=(await p.state()).players.map(p=>p.score);
  assert.deepEqual(scores,[10,0,10,10]);
  await ts.stop();
}

async function move(t,dx=0,dy=0){
  await t.evaluate(([dx,dy])=>Hub.sendRaw({type:'bm_input',dx,dy,round:Hub.getState().game.round}),[dx,dy]);
}
async function aim(t,x,y){
  await check(async()=>{
    const a=t.own(),dx=x-a.x,dy=y-a.y;
    const mag=Math.hypot(dx,dy);
    if(mag<.15){await move(t);return true}
    await move(t,dx/Math.max(mag,.38),dy/Math.max(mag,.38));
    return false;
  },'approach '+x+' '+y,2800,34);
}


async function hunt(t,until){
  let target;
  function find(a,s){
    const start=[Math.floor(a.y),Math.floor(a.x)];
    const cells=s.stars.map(u=>u.join(','));
    const q=[[start,null]],seen=new Set();
    const walls=new Set([...s.bombs,...s.flames].map(o=>[o.r,o.c].join(',')));
    while(q.length){
      const [[y,x],route]=q.shift(),key=[y,x].join(',');
      if(seen.has(key))continue;
      seen.add(key);
      if(s.grid[y][x]||(route&&walls.has(key)))continue;
      if(cells.includes(key))return route||[y,x];
      for(const [dy,dx] of [[0,1],[1,0],[-1,0],[0,-1]]){
        q.push([[y+dy,x+dx],route||[y+dy,x+dx]]);
      }
    }
    return null;
  }
  let last=0;
  while(Date.now()<until){
    const s=t.stream.s,a=t.own(s);
    if(Date.now()-t.stream.last>300||s.star_time<=0||s.actors.some(a=>a.points>=8))break;
    if(a.alive){
      const close=target&&Math.hypot(target[1]+.5-a.x,target[0]+.5-a.y)<.2;
      if(!target||close||Date.now()-last>650){
        target=find(a,s);last=Date.now();
        if(!target&&a.available&&a.guard===0)await t.send('bomb');
      }
      if(target){
        const dx=target[1]+.5-a.x,dy=target[0]+.5-a.y;
        const m=Math.max(.42,Math.hypot(dx,dy));
        await move(t,dx/m,dy/m);
      }else await move(t);
    }else target=null;
    await wait(70);
  }
}
async function stars(b){
  const ts=await seats(b,['phone','desktop']),{p,q}=ts;
  await board(ts,'stars','night');
  await p.hit('[data-skill=rush]');await q.hit('[data-skill=guard]');
  await p.hit('.lobby-actions button[onclick*="add_ai"]');
  await launch(ts,'stars3');
  await p.bomb();await p.actor(a=>a.revive>0,'respawn');
  await p.snap('respawning');
  await p.actor(a=>a.alive&&a.guard,'safe return');
  await p.power();await p.actor(a=>a.rush&&a.guard,'rush after spawn');
  await p.snap('star-return');
  await ts.all(t=>hunt(t,Date.now()+77000));
  const g=await finish(ts,'stars3',{timeout:80000,review:true,print:true});
  assert(g.snap.actors.some(a=>a.deaths>0));
  await p.send('back_to_lobby');await ts.phase('lobby');
  await board(ts,'stars','orbit');
  for(let i=0;i<3;i++)await p.hit('.lobby-actions button[onclick*="add_ai"]');
  await ts.until(()=>Hub.getState().players.length===6);
  await p.snap('six-ready',true);
  await launch(ts,'stars6');await p.orient('side');await fits(p,sizes);
  await p.snap('stars-six');
  await ts.all(t=>hunt(t,Date.now()+77000));
  const six=await finish(ts,'stars6',{timeout:80000,review:true});
  for(const r of [g,six]){
    const a=r.snap.actors,top=Math.max(...a.map(p=>p.points));
    assert(a.every(p=>p.points===p.stars+p.kills*2));
    assert(r.winner.ids.every(id=>a.find(p=>p.id===id).points===top));
    assert(top>=8||r.snap.elapsed>=75);
  }
  await ts.stop();
}
