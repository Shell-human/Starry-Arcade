/* Genuine room joins, canvas touch, mouse, shortcuts and normal board timers. */
'use strict';
const {run,table,wait,assert,print,feed,fits,resume,playReview,check,failure}=require('./arcade_local.cjs');
const cv='.dr-field',jobs={
  reach:{profiles:['desktop','phone'],terrain:'riverlands',mode:'relay',opener:'blitz',sight:'open'},
  clock:{profiles:['side','small','desktop','phone'],terrain:'compass-rose',mode:'classic',opener:'airwing',sight:'fog'},
  assault:{profiles:['desktop','phone'],terrain:'proving-grounds',mode:'classic',opener:'blitz',sight:'open'},
  rush:{profiles:['phone','desktop'],terrain:'proving-grounds',mode:'classic',opener:'blitz',sight:'open'},
  solo:{profiles:['small'],terrain:'wild',mode:'relay',opener:'airwing',sight:'fog'},
  ffa:{profiles:['tablet','side','phone'],terrain:'compass-rose',mode:'relay',opener:'industry',sight:'fog'},
  night:{profiles:['narrow','tablet'],terrain:'frostbite',mode:'relay',opener:'blitz',sight:'fog'}
};
const command=(t,k)=>t.hit('[data-dcmd="'+k+'"]:visible');
const group=(t,k)=>t.hit('[data-dgroup="'+k+'"]');
const tab=(t,k)=>t.hit('[data-dtab="'+k+'"]');
const build=(t,k)=>t.hit('[data-order="'+k+'"]');
const help=t=>t.hit('.dr-nav [data-dcmd=help]');
const target=async(t,coords,atlas=true)=>{
  if(atlas)await command(t,'atlas');
  await wait(60);
  const b=await t.locator(cv).boundingBox(),z=Math.min(b.width/t.map.w,(b.height-74)/t.map.h);
  const x=b.x+b.width*.5+z*(coords[0]-t.map.w/2),y=b.y+b.height*.5+z*(coords[1]-t.map.h/2);
  return [x,y];
};
const mark=async(t,a)=>{
  assert(a);const n=t.orders.length;
  await t.at(await target(t,a));
  await check(()=>t.orders.length>n,'map order '+t.device+' '+a.slice(0,2),1100);
  const m=t.orders.at(-1);
  return m;
};
const pinch=async t=>{
  const [x,y]=await t.pos(cv,.5,.51);
  const two=(type,d)=>t.cd.send('Input.dispatchTouchEvent',{type:'touch'+type,touchPoints:d?[-1,1].map((v,i)=>({x:x+v*d,y,id:i+1,radiusX:3,radiusY:3})):[]});
  await two('Start',40);
  await two('Move',50);await wait(40);await two('Move',93);await wait(100);
  await two('End');await wait(50);
};
async function manual(t){
  await tab(t,'build');await t.hit('[data-where]');
  await build(t,'turret');
  await t.at(await t.pos(cv,.45,.68));
  await t.solve(f=>f.plan?.length===2&&f.pending?.[0]==='turret','turret site',1800);
  const current=t.stream.s,plan=current.plan;
  await t.snap('site');
  await tab(t,'land');await build(t,'stinger');await build(t,'stinger');
  await t.solve(f=>f.queue.length===2,'two ordered');
  await tab(t,'queue');await t.snap('refund');
  await t.hit('[data-refund=stinger]');await t.solve(f=>f.queue.length===1,'cancel one');
  await t.solve(f=>f.ents.some(e=>e[2]==='turret'&&e[1]===t.me&&e[3]===plan[0]+.5&&e[4]===plan[1]+.5),'site confirmed',5500);
}
async function commander(t){
  const n=t.orders.length;
  if(t.phone)await pinch(t);
  else{
    await t.mouse.move(...await t.pos(cv));await t.mouse.wheel(0,-160);await wait(80);
  }
  await t.drag(await t.pos(cv,.72,.51),await t.pos(cv,.27,.39));
  assert.equal(t.orders.length,n,'pinch, wheel or pan ordered a unit');
  await t.snap('inspect');
  await t.at(await t.pos('.dr-mini',.27,.69));
  await command(t,'home');
  await command(t,'box');
  await t.drag(await t.pos(cv,.03,.18),await t.pos(cv,.72,.77),()=>t.snap('box'));
  assert.match(await t.locator('[data-dcmd=box]').innerText(),process.env.UI_LANG==='en'?/^Selected/:/^已选/);
  const m=await mark(t,[t.map.w/2,t.map.h/2]);assert.equal(m.group,'pick');assert(m.ids.length);
  await group(t,'all');
  await help(t);await t.snap('brief');await t.hit('.dr-modal [data-dcmd=stop]');
  await command(t,'rally');await t.at(await t.pos(cv,.37,.54));await t.solve(f=>f.rally,'rally');
  await command(t,'home');
}
async function fight(t,kind){
  const ctx=t.stream,seat=t.me,orders=ctx.s.goals;
  const their=t.map.spawns[(seat+1)%t.map.spawns.length],mine=t.map.spawns[seat];
  const dist=p=>Math.hypot(p[0]-mine[0],p[1]-mine[1]);
  const loc=orders.slice().sort((u,v)=>dist(u)-dist(v));
  const closest=loc[0]||their;
  if(kind==='reach'){
    if(!seat){
      await manual(t);await commander(t);
      await mark(t,closest);
      await t.hit('[data-site="'+orders.indexOf(closest)+'"]');
      await t.snap('front');
      await tab(t,'support');await build(t,'emp');
      await mark(t,orders[0]);
      await t.solve(f=>f.cds[1][0]>0,'emp');
      await t.snap('cast');
      await tab(t,'land');
    }else{
      await tab(t,'build');await build(t,'airpad');
      await t.solve(f=>f.pending?.[0]==='airpad','airpad');
      await t.solve(f=>f.ents.some(e=>e[1]===seat&&e[2]==='airpad'),'airport',8000);
      await tab(t,'air');await build(t,'wasp');await build(t,'scout');
      await t.solve(f=>f.ents.some(e=>e[1]===seat&&e[2]==='wasp'),'wasp ready',7800);
      await group(t,'air');await mark(t,orders[0]);
      await wait(280);await t.snap('air');await resume(t,cv);
      await t.solve(f=>f.tick>135,'after reload',5000);assert.equal((await t.g()).rid,t.rid);
      await group(t,'land');await mark(t,orders[0]);
    }
  }
  if(kind==='clock'){
    await t.snap('fog');
    await tab(t,'air');await build(t,'scout');
    await t.solve(f=>f.queue.some(e=>e[0]==='scout'),'scout');
    await group(t,'air');
    const m=await mark(t,[t.map.w/2,t.map.h/2]);
    assert.equal(m.action,'cmd');assert.equal(m.group,'air');
    await t.snap('atlas');
    await command(t,'in');await command(t,'in');
    if(seat===0){
      await t.solve(f=>f.tick>140,'mid game',17000);
      await resume(t,cv);
      await wait(250);assert.equal((await t.g()).rid,t.rid);
      await t.snap('recover');
    }
  }
  if(kind==='assault'){
    if(seat===0){
      await build(t,'stinger');await build(t,'stinger');await build(t,'stinger');await build(t,'stinger');
      await t.solve(f=>f.side[0][6]>=4,'ready',15100);
      await mark(t,their);await t.hit('[data-dseat="1"]');
    }else{
      await command(t,'rally');await mark(t,[t.map.w*.5,t.map.h*.5]);await mark(t,[7,8]);
      await t.hit('[data-dseat="1"]');
    }
  }
  if(kind==='rush'){
    if(!seat){
      await build(t,'stinger');await build(t,'stinger');await build(t,'stinger');await build(t,'stinger');
      await command(t,'rally');await mark(t,[their[0]-4,their[1]+5]);
      await mark(t,their);await t.hit('[data-dseat="1"]');
    }else{
      await t.keyboard.press('Digit2');await mark(t,[t.map.w/2+5,t.map.h/2+5]);
      await t.keyboard.press('KeyH');
      await t.snap('defend');
    }
  }
  if(kind==='solo'){
    await command(t,'pause');await t.until(()=>Hub.getState().game.paused);await wait(260);
    const t0=ctx.s.tick;
    await t.snap('pause');await wait(360);assert.equal(ctx.s.tick,t0);
    await t.hit('.dr-freeze button');await t.solve(f=>f.tick>t0,'unpause');
    await t.orient('side');await wait(120);
    await commanderSolo(t);
    await resume(t,cv);await t.until(()=>Hub.getState().game.paused);await wait(220);
    assert.equal((await t.g()).rid,t.rid);await t.hit('.dr-freeze button');
    await t.orient('small');await group(t,'all');
    await mark(t,closest);await t.snap('newland');
  }
  if(kind==='ffa'||kind==='night'){
    await command(t,'in');await t.at(await t.pos('.dr-mini',.5,.5));await t.snap('mid');
    await group(t,'all');await mark(t,closest);await t.snap('ffa');
    await tab(t,'build');await build(t,'turret');
  }
}
async function commanderSolo(t){
  await t.snap('rotate');
  await fits(t,[cv,'.dr-cap','.dr-menu']);
  await pinch(t);await t.at(await t.pos('.dr-mini',.31,.3));
  await t.snap('zoom');await command(t,'home');await tab(t,'air');await build(t,'wasp');
  await t.solve(f=>f.queue.length,'queue new jet');
}
async function play(b,kind){
  const {profiles,...prefs}=jobs[kind];
  const {p,q,all,until,start,stop,phase,sides}=await table(b,'drones',profiles);
  for(const [k,v] of Object.entries({...prefs,limit:120})){
    if(!(await p.locator('[data-drule="'+k+'"][data-value="'+v+'"]').count()))continue;
    await p.hit('[data-drule="'+k+'"][data-value="'+v+'"]');
    await p.until(([k,v])=>Hub.getState().game.options[k]===v,[k,v]);
  }
  await p.snap('lobby',true);
  await all(async t=>{
    await feed(t,'battle',msg=>msg.frame);
    t.me=sides.indexOf(t);t.orders=[];t.errors=[];t.hidden=0;t.fx=0;t.launch=0;
    t.cd.on('Network.webSocketFrameSent',e=>{
      const a=JSON.parse(e.response.payloadData);if(a.type==='action'&&['cmd','rally','support','stop'].includes(a.action))t.orders.push({action:a.action,...a.data});
    });
    t.onSample=f=>{
      if(f.vis){
        const bytes=Buffer.from(f.vis,'base64');
        for(const [,i,k,x,y] of f.ents)if(i!==t.me&&k!=='hq'&&t.map){
          const z=Math.floor(y)*t.map.w+Math.floor(x);
          if((bytes[z>>2]>>((z&3)*2)&3)!==2)t.errors.push('enemy in fog');
        }
        for(let i=0;i<f.side.length;i++)if(i!==t.me&&f.winner===null){
          t.hidden++;
          if(f.side[i][3]!==null)t.errors.push('ore');
        }
      }
      t.fx+=f.fx.length;
      if(f.zones.length)t.launch++;
    };
  });
  await start();await until(()=>Hub.getState()?.game?.battle);
  await all(async t=>{
    const g=await t.g();t.map=g.field;t.rid=g.rid;
    assert.equal(g.info.sight,prefs.sight);assert.equal(g.info.mode,prefs.mode);assert.equal(g.info.limit,1200);
    await t.solve(f=>f.tick>2,'start tick');await t.snap('start');await fits(t,[cv,'.dr-cap','.dr-menu [data-order]']);
    assert.equal(t.me,g.seats.indexOf(t.pid));
    if(prefs.sight==='fog')assert(t.stream.s.ents.every(e=>e[1]===t.me||e[2]==='hq'));
  });
  const t0=Date.now(),n=p.stream.s.tick;
  console.log(kind,'opening',p.map.w,p.map.biome,n);
  await all(t=>fight(t,kind));console.log('opening actions',sides.map(t=>t.orders.length),p.stream.s.tick);
  for(let i=0;i<155;i++){
    if((await p.g()).phase==='ended')break;
    if(i===13||i===30||i===72)await all(t=>t.snap('mid'+i));
    if((kind==='rush'||kind==='assault')&&i%12===7){
      const f=p.stream.s;
      await mark(p,p.map.spawns[1]);await p.hit('[data-dseat="1"]');
      if(f.cds[0][1]){
        await tab(p,'support');await build(p,'barrage');await mark(p,p.map.spawns[1]);await p.hit('[data-dseat="1"]');
      }
      await tab(p,'land');await build(p,'stinger');
    }
    if(kind==='reach'&&i===31&&q.stream.s.cds[0][1]){
      await tab(q,'support');await build(q,'barrage');await mark(q,p.stream.s.goals[0]);await command(q,'in');
    }
    if(i===28&&kind==='solo'){await tab(p,'air');await build(p,'raptor');await command(p,'in')}
    await wait(920);
  }
  const elapsed=(Date.now()-t0)/1000;
  await phase('ended');
  const end=(await p.g()).battle;
  console.log('result',end.reason,end.winner,end.tick,elapsed,end.side);
  if(kind==='clock'){
    assert.equal(end.tick,1200);assert.equal(end.reason,'time');
    assert(Math.abs(elapsed-(end.tick-n)/10)<3.6);
  }
  if(kind==='reach')assert(end.side[0][1]>1);
  await all(async t=>{
    const f=(await t.g()).battle;
    assert.equal(f.winner,end.winner);assert.equal(f.tick,end.tick);
    assert.deepEqual(t.errors,[]);assert.deepEqual(t.stream.errors,[]);
    if(prefs.sight==='fog')assert(t.hidden>20);
    console.log(t.device,t.orders.length,t.hidden,t.fx,t.launch,t.stream.n);
    await t.snap('final',true);
    if(await t.locator('[data-dr-camera]:visible').count())await t.hit('[data-dr-camera]');
    await playReview(t);await print(t,'drones',t===p?1:2,'[data-dr-print]');
  });
  await stop();
}
run(async b=>{for(const kind of process.argv.slice(2))await play(b,kind)}).catch(failure);
