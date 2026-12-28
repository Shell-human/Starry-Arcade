'use strict';
// Select legal placements using only the seats' public snapshots. Each move
// is an actual key, tap or drag. Nothing is injected into the game engine.
const {run,table,seat,wait,assert,feed,fits,resume,print,playReview,check,failure}=require('./arcade_local.cjs');
const B=require('../static/js/block_input.js');
const names={L:'left',R:'right',D:'down',CW:'cw',CC:'ccw',H:'hold',P:'drop'};
const keys={L:'ArrowLeft',R:'ArrowRight',D:'ArrowDown',CW:'ArrowUp',CC:'z',H:'c',P:'Space'};
const testing=process.argv.slice(2);
const me=(t,s=t.stream.s)=>s?.players.find(p=>p.id===t.pid);
const ended=t=>t.locator('#t-final').count();
const ready=async t=>{
  await t.waitForSelector('#t-cv');
  const round=(await t.g()).round;
  await t.solve(s=>s.round===round,'first frame');
  await wait(210);
  await fits(t,['#t-cv','#t-next','#t-swap','.bl-goal','.bl-hud','#tb-cw','#tb-drop']);
};
const setting=async(p,k,v)=>{
  await p.hit(k==='mode'?'[data-arcade-mode="'+v+'"]':'[data-choice="'+k+'-'+v+'"]');
  await p.until(([k,v])=>Hub.getState().game.options[k]===v,[k,v]);
};
function rank(s,pre){
  if(s.dead)return 10000;
  const heights=Array(10).fill(0);
  let holes=0,depth=0;
  for(let i=0;i<200;i++){
    const j=i%10,y=20-Math.floor(i/10);
    if(s.grid[i]&&!heights[j])heights[j]=y;
    else if(!s.grid[i]&&heights[j]){holes++;depth+=heights[j]-y}
  }
  const lines=(pre+4-s.grid.filter(Boolean).length)/10;
  return Math.max(...heights)*.9+heights.reduce((v,h,i)=>v+h*.44+(i?Math.abs(h-heights[i-1])*.43:0),0)+
    holes*7.2+depth*.15-(lines>=4?10:1.7*lines);
}
function choose(p){
  const options=[];
  const pre=Array.from(p.grid,Number).filter(Boolean).length;
  for(const hold of p.stats.held?[[]]:[[],['H']]){
    for(const rotation of [[],['CW'],['CC'],['CW','CW']]){
      for(const side of ['L','R']){
        const ops=[...hold,...rotation];
        for(let i=0;i<7;i++){
          const s=B.restore(p);
          if(!ops.every(k=>B.step(s,k)))break;
          B.step(s,'P');
          options.push({value:rank(s,pre)+(hold.length?.3:0)+ops.length*.005,ops:ops.concat('P')});
          ops.push(side);
        }
      }
    }
  }
  return options.sort((a,b)=>a.value-b.value)[0].ops;
}
async function input(t,op){
  if(t.phone){
    t.targets??={};
    t.targets[op]??=await t.pos('#tb-'+names[op]);
    await t.at(t.targets[op]);
  }else await t.keyboard.press(keys[op]);
}
async function put(t,ops,pace=0){
  const p=me(t);
  if(!p?.alive||await ended(t))return false;
  for(const k of ops){
    await input(t,k);
    if(pace)await wait(pace);
  }
  await check(async()=>me(t).stats.pieces>p.stats.pieces||!me(t).alive||await ended(t),'piece placed '+ops.join(' '));
  return true;
}
async function solve(t,tag,goal=150){
  let count=0;
  while(count<goal&&!(await ended(t))&&me(t).alive){
    await put(t,choose(me(t)));
    if([12,28,50].includes(++count))await t.snap(tag+'-'+count);
  }
  return count;
}
async function log(t,tag,reason){
  await t.waitForSelector('#t-final');
  const g=await t.g(),a=me(t,g);
  if(reason)assert.equal(g.winner.reason,reason);
  assert.deepEqual(t.stream.errors,[]);
  console.log(tag,t.device,g.winner.reason,g.players.length+'p',g.elapsed+'s',a.stats.pieces+' pieces',
    a.lines+' lines',a.score+' pts',a.stats.sent+'/'+a.stats.received+' rows',t.stream.raw.block_keys+' inputs');
  await t.snap(tag+'-end',true);
}
async function gestures(b){
  const {p,start,stop}=await table(b,'tetris',['phone']);
  await feed(p,'tetris_frame');
  await start();await ready(p);
  const initial=me(p).stats;
  await p.hit('#t-cv');await p.solve(s=>me(p,s).stats.cur.r===1,'tap spin');
  await p.drag(await p.pos('#t-cv',.56,.4),await p.pos('#t-cv',.32,.64));
  assert.equal(me(p).stats.cur.x,initial.cur.x-2);
  assert(me(p).stats.cur.y>=4);
  assert.equal(me(p).stats.pieces,0);
  await p.hit('#t-swap');await p.solve(s=>me(p,s).stats.held,'hold once');
  await p.touch('Start',await p.pos('#tb-right'));await wait(330);await p.touch('End');
  await p.solve(s=>me(p,s).stats.cur.x>=6,'hold autorepeat');
  await put(p,['P']);
  await p.hit('#t-pause');await p.solve(s=>s.paused,'pause');
  const elapsed=p.stream.s.elapsed;
  await wait(800);assert.equal(p.stream.s.elapsed,elapsed);
  await p.snap('paused');
  await p.hit('#t-cv');await p.solve(s=>!s.paused,'tap resume');
  const before=me(p);
  await resume(p,'#t-cv');
  // The reconnect snapshot arrives before the next 5 s paused heartbeat.
  // Use it to check both the referee and the visible board immediately.
  await p.until(()=>Hub.getState().game.paused&&document.querySelector('#t-cv')?.dataset.paused==='true');
  const resumed=await p.g(),after=me(p,resumed);
  assert.equal(after.grid.join(''),before.grid);
  assert.equal(after.stats.hold,before.stats.hold);
  await p.keyboard.press('p');
  await p.solve(s=>s.frame>=resumed.frame&&!s.paused,'key resume');
  const n=me(p).stats.seq;
  await p.orient('side');p.targets={};
  await fits(p,['#t-cv','#t-next','#tb-hold','#tb-drop']);
  await p.hit('#tb-ccw');await p.solve(s=>me(p,s).stats.seq===n+1,'ccw after reload');
  await p.snap('rotate');
  while(!await ended(p))await put(p,['P']);
  await log(p,'gestures','out');
  await playReview(p,'review');
  await print(p,'tetris',1,'[data-block-print]');
  await stop();
}
async function hands(b){
  const {p,start,stop}=await table(b,'tetris',['side']);
  await feed(p,'tetris_frame');
  await start();await ready(p);
  const testControls=['#t-cv','#t-next','#tb-ccw','#tb-cw','#tb-drop','#tb-down','#tb-left','#tb-right','#tb-hold'];
  for(const [width,height] of [[568,320],[640,360],[720,480],[812,375],[844,390],[932,430]]){
    await p.setViewportSize({width,height});await wait(120);
    await fits(p,testControls);
    const [left,drop,board]=await Promise.all(['#tb-right','#tb-drop','#t-cv'].map(sel=>p.locator(sel).boundingBox()));
    assert(left.x+left.width<board.x&&board.x+board.width<drop.x);
    assert(left.width>=40&&drop.height>=40);
    await p.snap('wings-'+width);
  }
  const center=await p.pos('#t-cv',.5,.55);
  const top=await p.pos('#t-cv',.5,.21);
  const n=me(p).stats.seq;
  await p.touch('Start',center);await p.touch('Move',top);await p.touch('Move',center);await p.touch('End');
  await wait(140);
  assert.equal(me(p).stats.seq,n,'up and back should neither rotate nor drop');
  await p.keyboard.down('ArrowLeft');
  await p.solve(s=>me(p,s).stats.cur.x<=0,'left pressed');
  const x=me(p).stats.cur.x;
  await p.touch('Start',await p.pos('#tb-right'));
  await p.solve(s=>me(p,s).stats.cur.x>=x+2,'new direction');
  await p.touch('End');
  await p.solve(s=>me(p,s).stats.cur.x===x,'release newer direction');
  await p.keyboard.up('ArrowLeft');
  await p.hit('#tb-cw');
  await p.hit('#tb-drop');
  await p.solve(s=>me(p,s).stats.pieces===1,'drop with right thumb');
  console.log('6 sizes split control, upward gesture, mixed keyboard + touch');
  while(!await ended(p))await put(p,['P']);
  await log(p,'hands','out');
  await stop();
}

async function goal(b,device,mode,target){
  const {p,start,stop}=await table(b,'tetris',[device]);
  await feed(p,'tetris_frame');
  await setting(p,'mode',mode);
  if(target)await setting(p,mode==='sprint'?'lines':'layers',target);
  await setting(p,'queue','today');
  await p.snap(mode+'-lobby',true);
  await start();await ready(p);
  const before=me(p);
  await p.snap(mode+'-start');
  const count=await solve(p,mode,190);
  assert(count<190,'solver stalled');
  await log(p,mode,'goal');
  await playReview(p,mode+'-review');
  assert((await p.locator('.bl-review em').innerText()).includes(process.env.UI_LANG==='en'?'device record':'纪录'));
  await start();await ready(p);
  assert.deepEqual(me(p).stats.next,before.stats.next);
  assert.deepEqual(me(p).grid,before.grid);
  await stop();
}
async function versus(b,full){
  const {p,q,start,all,stop}=await table(b,'tetris',full?['desktop','small']:['phone','side']);
  await all(t=>feed(t,'tetris_frame'));
  if(full){
    for(let i=3;i<=8;i++){
      await p.hit('.lobby-actions button[onclick*="add_ai"]');
      await p.until(n=>Hub.getState().players.length===n,i);
    }
    await setting(p,'level','easy');
  }
  await start();await all(ready);
  assert.deepEqual(me(p).stats.next,me(q).stats.next);
  const select='.bl-opp[data-id="'+q.pid+'"]';
  await p.hit(select);await p.solve(s=>me(p,s).target===q.pid,'focus');
  await q.hit('.bl-opp');await q.solve(s=>me(q,s).target===p.pid,'counter');
  await all(t=>t.snap(full?'eight':'duel'));
  await p.hit(select);await p.solve(s=>!me(p,s).target,'clear focus');
  if(full){
    await p.hit('.bl-opp >> nth=2');
    await q.orient('narrow');q.targets={};
    await fits(q,['#t-cv','#t-next','.bl-hud','#tb-drop']);
    await q.snap('eight-rotated');
  }
  let count=0;
  while(count<(full?730:460)&&me(p).alive&&!(await ended(p))){
    const active=me(q).alive&&count<25;
    if(full&&active&&count%3===1)await Promise.all([put(p,choose(me(p))),put(q,choose(me(q)))]);
    else{
      if(full&&count>24&&!me(p).target){
        const target=p.stream.s.players.filter(r=>r.id!==p.pid&&r.alive).sort((a,b)=>b.stats.received-a.stats.received)[0];
        if(target)await p.hit('.bl-opp[data-id="'+target.id+'"]',{timeout:1400}).catch(()=>{});
      }
      await put(p,choose(me(p)),full?42:0);
    }
    if(++count===20||count===65)await all(t=>t.snap('attack-'+count));
    if(!full&&me(q).stats.received>=2)break;
  }
  if(!full){
    assert(me(q).stats.received>=2);
    await q.snap('incoming');
    await put(q,['P']);
    assert(me(q).stats.last.applied>0);
    await q.snap('received');
    while(!await ended(q)&&me(q).alive)await put(q,['P']);
  }
  if(full&&me(q).alive&&!await ended(q)){
    while(!await ended(q)&&me(q).alive)await put(q,['P']);
  }
  if(full)await p.waitForSelector('#t-final',{timeout:55000});
  await all(t=>log(t,full?'eight':'duel','last'));
  assert.equal((await p.g()).winner.id,p.pid);
  await stop();
}
async function delayed(b){
  const t=await seat(b,'phone',0);
  let scene,live=true,calls=0,acked=0;
  const roundTrip=240;
  // Delay real local traffic in both directions. Never change a byte or
  // log a URL, chat message, token or other unneeded frame.
  await t.routeWebSocket('**/ws/**',ws=>{
    const server=ws.connectToServer();
    server.onMessage(data=>{
      const m=JSON.parse(data);
      setTimeout(()=>{
        if(!live)return;
        if(m.type==='tetris_frame'){
          scene=m.state;
          acked=me(t,scene)?.stats.seq||0;
        }
        ws.send(data);
      },roundTrip/2);
    });
    ws.onMessage(data=>{
      if(JSON.parse(data)?.data?.type==='block_keys')calls++;
      setTimeout(()=>{if(live)server.send(data)},roundTrip/2);
    });
  });
  try{
    await t.open('tetris');
    t.pid=await t.evaluate(()=>Hub.getState().you);
    await setting(t,'mode','sprint');
    await setting(t,'queue','today');
    await t.hit('.launch-btn');await t.waitForSelector('#t-cv');
    await check(()=>scene,'first delayed packet');
    await wait(280);
    const upcoming=()=>t.locator('#t-next').getAttribute('data-stack');
    for(let n=0;n<100&&!(await ended(t));n++){
      const p=me(t,scene);
      const ops=choose(p);
      const expected=B.restore(p,ops.map(op=>({op})));
      const begin=Date.now();
      for(const k of ops)await input(t,k);
      const took=Date.now()-begin;
      const now=await upcoming();
      assert.equal(now,expected.next.slice(0,4).join(','),'immediate queue preview');
      if(!n||n%12===0)console.log('preview',n,took+'ms','unconfirmed',calls-acked);
      await check(async()=>await ended(t)||acked===calls&&me(t,scene).stats.pieces>p.stats.pieces,'delayed ack');
      if(!(await ended(t))){
        assert.equal(await upcoming(),now,'no jump after acknowledgement');
        assert.deepEqual(Array.from(me(t,scene).grid,Number),expected.grid);
        if(n===12)await t.snap('delayed-mid');
        await wait(75);
      }
    }
    assert.equal((await t.g()).winner.reason,'goal');
    console.log('240 ms delayed local sprint',calls,'keys',(await t.g()).elapsed+'s');
    await t.snap('delayed-end',true);
    await t.send('back_to_lobby');await t.waitForSelector('.launch-btn');
  }finally{live=false;await t.dispose()}
}

async function spectate(b){
  const {p,q,sides,start,all,stop}=await table(b,'tetris',['desktop','small','side']);
  await all(t=>feed(t,'tetris_frame'));
  await start();await all(ready);
  while(me(q).alive)await put(q,['P']);
  await q.waitForSelector('.bl-watching:visible');
  await q.hit('.bl-opp[data-id="'+sides[2].pid+'"]');
  await put(sides[2],['R','P']);
  await q.until(()=>document.querySelector('#t-cv').dataset.pieces==='1');
  const title=await q.locator('.bl-watching').innerText();
  assert(title.includes(process.env.UI_LANG==='en'?'Breeze':'南风'));
  await q.snap('spectate');
  while(!(await ended(sides[2])))await put(sides[2],['P']);
  await all(t=>log(t,'spectate','last'));await stop();
}

async function play(b){
  const jobs={gestures,delayed,spectate,hands,phone:b=>goal(b,'phone','sprint'),desktop:b=>goal(b,'desktop','dig',10),
    small:b=>goal(b,'small','dig'),side:b=>goal(b,'side','sprint',20),
    duel:b=>versus(b,false),eight:b=>versus(b,true)};
  for(const key of testing.length?testing:Object.keys(jobs))await jobs[key](b);
}
run(play).catch(failure);
