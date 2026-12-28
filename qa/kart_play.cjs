'use strict';
const {run,table,seat,wait,assert,out,failure}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const {driver}=require('./kart_driver.cjs');
const errors=[],report=[];
const engine=process.env.FLAT?'2d':'3d';
const select=(key,value)=>'[data-do="'+key+'"]'+(value?'[data-v="'+value+'"]':'');
const button=key=>'[data-drive="'+key+'"]';
const hold=async(t,key,millis,test=async()=>{})=>{
  const xy=await t.pos(button(key));
  if(t.phone)await t.touch('Start',xy);else{await t.mouse.move(...xy);await t.mouse.down()}
  await t.waitForSelector(button(key)+'.down');
  await wait(millis);await test();
  if(t.phone)await t.touch('End');else await t.mouse.up();
  await t.waitForSelector(button(key)+'.down',{state:'hidden'});
};
const setup=t=>{
  const packet=t.record={frames:0,events:{},drive:0,steer:0,assists:0,resets:0,brake:0,item:0,drift:0,boxes:-1};
  t.on('console',msg=>{
    if(msg.type()==='error')errors.push(msg.text().replace(/https?:\/\/\S+/g,'…').slice(0,200));
  });
  // A socket was opened by the table before this step. Listen on all future
  // document loads through CDP, reading just counts for the controls and race.
  const parse=evt=>{try{return JSON.parse(evt.response.payloadData)}catch{return {}}};
  t.cd.on('Network.webSocketFrameReceived',ev=>{
    const o=parse(ev);
    if(o.type!=='pit_frame')return;
    t.lastKart=o;
    packet.frames++;
    packet.boxes=o.boxes.length;
    for(const e of o.events)packet.events[e.kind]=(packet.events[e.kind]||0)+1;
  });
  t.cd.on('Network.webSocketFrameSent',ev=>{
    const o=parse(ev).data;
    if(o?.type!=='drive')return;
    packet.drive++;
    if(o.s&&Math.abs(o.s)<1)packet.steer++;
    if(o.assist)packet.assists++;
    for(const [col,key] of [['resets','reset'],['brake','b'],['drift','d'],['item','item']])if(o[key])packet[col]++;
  });
  return t.cd.send('Network.enable');
};
async function start(ts){
  await ts.start();
  await ts.all(t=>t.waitForSelector('.pp-world[data-engine="'+engine+'"]',{timeout:14000}));
  await ts.until(()=>document.querySelector('.pp-readout time')?.textContent>'0:01',null,16000);
}
// Send steering through held browser controls, never directly to the socket.
// The referee and browser have the exact same public course geometry.
async function drive(t,label){
  const state=await t.state(),g=state.game,seat=g.roster.find(x=>x.id===state.you);
  const index=g.roster.indexOf(seat),pilot=await driver(g.options.map,g.seed,g.options.trial,seat);
  const road=await t.locator('.pp-road').boundingBox();
  const x=Math.round(road.x+road.width*.46),y=Math.round(road.y+road.height*.45);
  const size=Math.min(106,Math.max(55,road.width*.2))-3;
  let last=-1,steered=0,used=0,offset=0,snap=false,falls=0;
  if(t.phone){
    if(await t.getAttribute(select('gas'),'aria-pressed')!=='true')await t.hit(select('gas'));
    await t.touch('Start',[x,y]);
  }else{
    await t.keyboard.down('KeyW');
    await t.mouse.move(x,y);await t.mouse.down();
  }
  const started=Date.now(), until=started+107000*g.options.laps;
  while(Date.now()<until){
    const f=t.lastKart;
    if(!f||f.seed!==g.seed||f.seq<=last){
      if(await t.locator('.pp-final').count())break;
      await wait(18);continue;
    }
    last=f.seq;
    const raw=f.cars[index],k=pilot.unpack(raw);
    if(k.finished)break;
    const action=pilot.steer(raw),v=action.s;
    if(f.events.some(e=>e.kind==='fall'&&e.kartId===seat.id))falls++;
    const target=Math.round(Math.sign(v)*(Math.abs(v)*size+3));
    if(Math.abs(target-offset)>=1){
      offset=target;steered++;
      if(t.phone)await t.touch('Move',[x+target,y]);else await t.mouse.move(x+target,y);
    }
    if(action.item){
      await t.keyboard.press('Space');used++;
    }
    if(!snap&&f.time>15500){
      snap=true;await t.snap(label+'-corner');
    }
    await wait(14);
  }
  if(t.phone)await t.touch('End');
  else {await t.mouse.up();await t.keyboard.up('KeyW')}
  console.log(label,{steered,used,falls,ms:Date.now()-started});
  assert(steered>12,'expected a driven lap');
  assert.equal(t.record.assists,0,'no assist should be sent');
}
async function summary(ts,label){
  await ts.until(()=>Hub.getState().game.phase==='ended',null,130000);
  const g=await ts.p.g(),n=g.roster.length;
  const stats=g.results.map(({rank,time,splits,peak,boosts,interrupted,distance,picks})=>({rank,time,splits,peak,boosts,interrupted,distance,picks}));
  console.log(label,JSON.stringify(stats));report.push({label,stats});
  assert.equal(stats.length,n);
  for(const [i,row] of stats.entries()){
    assert.equal(row.rank,i+1);
    if(row.time)assert(row.peak>50&&row.distance>500&&row.splits.length===g.options.laps*3&&row.time===row.splits.at(-1));
  }
  const same=g.results.map(o=>[o.id,o.rank,o.time]);
  await ts.all(async t=>{
    assert.deepEqual((await t.g()).results.map(o=>[o.id,o.rank,o.time]),same);
    assert(!(await t.locator('.pp-world').count()));
    await t.snap(label+'-end',true);
  });
  return stats;
}
async function trial(b){
  const ts=await table(b,'pitparty',['phone']),{p}=ts;
  await setup(p);
  const map='islet';
  const best=()=>p.evaluate(k=>JSON.parse(localStorage.getItem('star.kart.clock.2.'+k)),map);
  await p.evaluate(k=>localStorage.setItem('star.kart.clock.1.'+k,JSON.stringify({time:12345})),map);
  await p.hit(select('map',map));await p.hit(select('cartId','drifter'));
  await p.hit(select('charId','peacho'));await p.hit(select('trial'));
  await p.until(()=>Hub.getState().game.options.trial);
  if(engine==='3d'){
    await p.waitForSelector('.kr-sample canvas');
    const x='.kr-sample canvas';
    await p.drag(await p.pos(x,.18,.5),await p.pos(x,.73,.5));
  }
  await p.waitForSelector(process.env.UI_LANG==='en'?'.kr-garage:has-text("Legacy time")':'.kr-garage:has-text("旧版计时")');
  assert.equal(await best(),null);
  await p.snap('trial-ready',true);
  await start(ts);
  assert.equal(await p.locator(button('item')).count(),0);
  await p.drag(await p.pos('.pp-road',.4,.6),await p.pos('.pp-road',.43,.6),async()=>{
    await p.waitForSelector('.kr-steer:not([hidden])');await p.snap('trial-steer');
  },true);
  assert(await p.locator('.kr-steer').isHidden());
  await hold(p,'brake',150);
  await p.hit(select('reset'));await p.waitForSelector('[data-do=reset]:disabled');
  await p.hit(select('full'));await p.orient('side');await wait(350);await p.snap('trial-first');
  await p.orient('phone');await p.hit(select('full'));
  await drive(p,'trial-one');
  const [r]=await summary(ts,'trial-one');
  assert(r.time&&!r.interrupted);
  assert.equal(await p.evaluate(k=>JSON.parse(localStorage.getItem('star.kart.clock.1.'+k)).time,map),12345);
  const old=await best();
  assert.equal(old?.time,r.time);
  assert(old.samples.length>90&&old.samples.length<=1300);
  assert.equal((await p.state()).players[0].score,0);
  assert.equal(p.record.boxes,0);
  console.log('trial',p.record);
  assert(p.record.resets&&p.record.brake&&p.record.steer&&p.record.drive);
  await print(p,'trial',1,'[data-do=print]');
  await start(ts);
  await hold(p,'brake',2600,async()=>{
    await p.waitForSelector('.pp-world[data-shadow=yes]');await p.snap('trial-ghost');
  });
  await p.hit(select('ghost'));await p.waitForSelector('.pp-world[data-shadow=no]');
  await p.hit(select('ghost'));await p.waitForSelector('.pp-world[data-shadow=yes]');
  await p.orient('narrow');
  await p.snap('trial-shadow');
  await drive(p,'trial-two');
  const [r2]=await summary(ts,'trial-two');
  assert(r2.time&&!r2.interrupted);
  assert.equal((await best()).time,Math.min(r.time,r2.time));
  assert.equal(await p.locator('.kr-laps em').count(),3);
  assert.equal((await p.state()).players[0].score,0);
  if(process.env.RECONNECT){
    await start(ts);await wait(580);await p.reload();
    await p.waitForSelector('#room-bar');await p.waitForSelector('.pp-world');
    await drive(p,'trial-rejoin');
    const [r3]=await summary(ts,'trial-rejoin');
    assert(r3.time);
    assert.equal((await best()).time,Math.min(r.time,r2.time));
    await p.waitForSelector(process.env.UI_LANG==='en'?'.kr-title:has-text("Time not recorded")':'.kr-title:has-text("不记纪录")');
  }
  await ts.stop();
}
async function play(b){
  const mode=process.argv[2]||'both';
  if(mode==='grip')await testGrip(b);
  else{
    if(mode!=='race')await trial(b);
    if(mode!=='trial')await race(b);
  }
  fs.writeFileSync(path.join(out,'kart-play.json'),JSON.stringify({report,errors},null,2));
  assert.deepEqual(errors,[]);
}
run(play,{args:process.env.FLAT?['--disable-webgl']:['--enable-unsafe-swiftshader']}).catch(failure);


async function testGrip(b){
  const ts=await table(b,'pitparty',['phone']),{p}=ts;
  await setup(p);
  await start(ts);
  assert.equal(await p.getAttribute(select('gas'),'aria-pressed'),'false');
  assert.equal(await p.locator(select('assist')).count(),0);
  const gas=await p.pos(button('gas')),drift=await p.pos(button('drift')),right=await p.pos(button('right'));
  const multi=(kind,...xy)=>p.cd.send('Input.dispatchTouchEvent',{type:'touch'+kind,
    touchPoints:xy.map(([x,y],i)=>({x,y,id:i+1,radiusX:2,radiusY:2}))});
  await multi('Start',gas);
  await p.until(()=>Number(document.querySelector('.pp-velocity strong')?.textContent)>50);
  await multi('Start',gas,right);await multi('Move',drift,right);
  for(const name of ['gas','right','drift'])await p.waitForSelector(button(name)+'.down');
  await p.waitForSelector('.kr-turbo:not([hidden])');
  await p.snap('grip-slide');
  await multi('Move',gas,right);
  await p.waitForSelector(button('gas')+'.down');
  await p.waitForSelector(button('drift')+'.down',{state:'hidden'});
  await multi('End');
  await p.waitForSelector('.down[data-drive]',{state:'hidden'});
  const sent=[];
  p.cd.on('Network.webSocketFrameSent',e=>{
    const packet=JSON.parse(e.response.payloadData).data;
    if(packet?.type==='drive')sent.push([packet.s,packet.d,packet.b,packet.g]);
  });
  const checkClear=async(label)=>{
    await wait(472);
    const active=await p.locator('[data-drive].down,.kr-steer:not([hidden])').count();
    console.log(label,'held UI',active,'last frame',sent.at(-1));
    await p.snap(label);
    assert.equal(active,0);
    assert.deepEqual(sent.at(-1),[0,false,false,false]);
    assert.equal(await p.getAttribute(select('gas'),'aria-pressed'),'false');
  };
  await p.hit(select('gas'));
  await p.keyboard.down('ArrowLeft');await p.keyboard.down('Shift');
  await p.waitForSelector(button('left')+'.down');
  await p.evaluate(()=>dispatchEvent(new Event('offline')));
  await p.waitForSelector('#net-state');
  await wait(260);
  await p.evaluate(()=>dispatchEvent(new Event('online')));
  await p.waitForSelector('#net-state',{state:'hidden'});
  await checkClear('grip-network');
  await p.keyboard.up('Shift');await p.keyboard.up('ArrowLeft');
  // Drop this loopback socket while the browser remains online. The
  // independent offline handler cannot clear the driving keys this time.
  await p.keyboard.down('ArrowRight');
  await p.waitForSelector(button('right')+'.down');
  await p.evaluate(()=>{
    const send=WebSocket.prototype.send;
    WebSocket.prototype.send=function(){
      WebSocket.prototype.send=send;
      this.close(4100,'test');
    };
  });
  await p.waitForSelector('#net-state');
  await p.waitForSelector('#net-state',{state:'hidden'});
  await checkClear('grip-socket');
  await p.keyboard.up('ArrowRight');
  await p.touch('Start',await p.pos(button('brake')));
  await p.waitForSelector(button('brake')+'.down');
  await p.orient('side');
  await checkClear('grip-rotate');
  await p.touch('End');
  await p.touch('Start',await p.pos(button('left')));
  await p.waitForSelector(button('left')+'.down');
  await p.touch('End');await checkClear('grip-new-touch');
  await ts.stop();
}

async function race(b){
  const ts=await table(b,'pitparty',['desktop','phone']),{p,q}=ts;
  await ts.all(setup);
  for(let i=0;i<2;i++)await p.hit('.lobby-actions button[onclick*="add_ai"]');
  await ts.until(()=>Hub.getState().players.length===4);
  await p.hit(select('map','glen'));
  if(await p.locator('[data-do=pace]').count())await p.hit(select('pace','pro'));
  assert.equal(await p.locator(select('trial')).count(),0);
  await p.hit(select('cartId','dart'));
  await q.hit(select('charId','rex'));
  await ts.until(()=>Hub.getState().game.options.map==='glen');
  await p.snap('race-ready',true);
  await start(ts);
  for(const o of [p,q])await o.hit(select('split'));
  await wait(270);await ts.all(t=>t.snap('race-quad'));
  for(const o of [p,q]){
    assert.equal(await o.locator('.pp-panes span').count(),4);
    const ranks=await o.locator('.pp-panes i').allTextContents();
    assert.deepEqual(ranks.sort(),['1','2','3','4']);
    assert.equal(await o.locator('.pp-panes .leading').count(),1);
    assert.match(await o.locator('.pp-readout b').textContent(),process.env.UI_LANG==='en'?/^You /:/^我 /);
  }
  await q.orient('side');await q.hit(select('full'));await wait(200);await q.snap('race-split');
  const visibleRanks=await q.evaluate(()=>{
    const keys=[...document.querySelectorAll('[data-drive]')].map(el=>el.getBoundingClientRect());
    return [...document.querySelectorAll('.pp-panes span.lower b')].filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width&&r.height&&!keys.some(b=>b.width&&r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top);
    }).length;
  });
  assert.equal(visibleRanks,2,'rank labels must clear the landscape controls');
  await p.hit(select('split'));await q.hit(select('split'));
  const multi=async (kind,...list)=>q.cd.send('Input.dispatchTouchEvent',{type:'touch'+kind,touchPoints:list.map(([x,y],i)=>({x,y,id:i+1,radiusX:2,radiusY:2}))});
  await q.hit(select('gas'));await wait(900);
  const drift=await q.pos(button('drift')),left=await q.pos(button('left'));
  await multi('Start',left,drift);
  await q.waitForSelector('.kr-turbo:not([hidden])');
  await multi('End',left);
  await q.waitForSelector(button('drift')+'.down');
  await q.waitForSelector(button('left')+'.down',{state:'hidden'});
  await wait(890);await q.snap('race-drift');await multi('End');
  await q.waitForSelector('.down[data-drive]',{state:'hidden'});
  await p.keyboard.press('r');await wait(130);
  await p.keyboard.down('KeyW');await p.until(()=>Number(document.querySelector('.pp-velocity strong')?.textContent)>50);
  await p.keyboard.down('ArrowRight');await p.keyboard.down('Shift');
  await wait(195);
  await p.keyboard.up('ArrowRight');
  await p.waitForSelector('.kr-turbo:not([hidden])');
  await wait(675);await p.snap('race-drift');await p.keyboard.up('Shift');
  await p.keyboard.up('KeyW');
  await p.waitForSelector('[data-do=reset]:enabled');await p.keyboard.press('r');
  await q.hit(select('reset'));
  await q.hit(select('full'));await q.orient('phone');
  await p.waitForSelector(button('gas'));
  await p.keyboard.down('KeyW');await p.waitForSelector(button('gas')+'.down');
  await p.evaluate(()=>dispatchEvent(new Event('blur')));await p.waitForSelector(button('gas')+'.down',{state:'hidden'});
  await p.keyboard.up('KeyW');
  await q.reload();await q.waitForSelector('#room-bar');
  await q.waitForSelector('.pp-world[data-engine]');await q.snap('race-rejoin');
  if(process.env.LOSS&&engine==='3d'){
    await q.evaluate(()=>document.querySelector('.pp-world canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await q.waitForSelector('.pp-world[data-engine="2d"]');await q.snap('race-loss');
  }
  await p.hit(select('full'));await p.keyboard.press('Escape');
  assert.equal(await p.locator('.pp-racing.expanded').count(),0);
  await ts.all(t=>drive(t,'race'));
  const rows=await summary(ts,'race');
  assert(rows.some(o=>o.time));assert.equal(rows.length,4);
  const finish=await p.g();
  const humans=finish.results.filter(o=>finish.roster.some(d=>d.human&&d.id===o.id));
  assert(humans.some(o=>o.time),'at least one manually driven kart must finish');
  assert.equal((await p.state()).players.reduce((a,x)=>a+x.score,0),1);
  await ts.all(t=>print(t,'kart'+t.device,1,'[data-do=print]'));
  console.log('controls',p.record,q.record);
  assert(p.record.boxes>0&&q.record.boxes>0);
  assert(p.record.resets&&q.record.resets&&p.record.drift&&q.record.drift);
  await ts.stop();
}
