'use strict';
const {run,wait,assert,out,failure}=require('./play_local.cjs');
const {desk}=require('./desk_play.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const report={games:[],trades:{},acts:{},expanded:0,pinch:0,sampled:0};
const cmd=(t,a)=>t.hit('[data-desk="'+a+'"]');
const zoom=(t,a)=>t.hit('[data-zoom="'+a+'"]');
const items=['wood','brick','sheep','wheat','ore'];
async function zoomTest(t,aim,n){
  const sel='[data-desk="site:settle:'+aim+'"]',g=await t.g();
  await cmd(t,'expand');await wait(240);
  const pane=t.locator('.dx-viewport');
  if(t.phone&&t.cd){
    const [x,y]=await t.pos(pane);
    const fingers=(type,d)=>t.cd.send('Input.dispatchTouchEvent',{type:'touch'+type,
      touchPoints:d?[-1,1].map((u,i)=>({id:i+1,x:x+d*u,y,radiusX:3,radiusY:3})):[]});
    await fingers('Start',29);await fingers('Move',40);await fingers('Move',65);await fingers('End');
    await wait(100);assert(parseInt(await t.locator('[data-zoom=home]').innerText())>160);
    report.pinch++;
  }else{
    await zoom(t,'in');await zoom(t,'in');assert.equal(await t.locator('[data-zoom=home]').innerText(),'200%');
  }
  await zoom(t,'next');await zoom(t,'next');await zoom(t,'prev');
  assert.equal(await t.locator('.dx-atlas [aria-pressed=true]').count(),1);
  const [x,y]=await t.pos(pane);
  const pos=()=>pane.evaluate(n=>[n.scrollLeft,n.scrollTop]);
  const before=await pos();
  const room=await pane.evaluate(n=>[n.scrollWidth-n.clientWidth,n.scrollHeight-n.clientHeight]);
  const target=[x+(before[0]<room[0]/2?-65:65),y+(before[1]<room[1]/2?-36:36)];
  if(t.phone&&!t.cd){
    await t.mouse.move(x,y);await t.mouse.down();await t.mouse.move(...target,{steps:5});await t.mouse.up();
  }else await t.drag([x,y],target);
  const after=await pos();
  assert.notDeepEqual(after,before);
  const pan=Math.abs(after[0]-before[0])+Math.abs(after[1]-before[1]);
  const want=Math.min(65,Math.max(before[0],room[0]-before[0]))+Math.min(36,Math.max(before[1],room[1]-before[1]));
  assert(pan>=want-4,'pan ended early on '+t.device+' at '+pan+' of '+want+' px');
  await t.snap('zoom-'+n);await zoom(t,'home');
  await t.hit('.dx-atlas '+sel);
  assert(await t.locator('.dx-atlas '+sel+'[aria-pressed=true]').count());
  const explanation=await t.locator('.dx-explain').innerText();assert(explanation.includes('/36'));
  await zoom(t,'set');assert.equal((await t.g()).serial,g.serial);
  assert.equal(await t.locator('.dx-field '+sel).getAttribute('aria-pressed'),'true');
  await t.snap('placed-'+n);
  await cmd(t,'clear');assert.equal((await t.g()).serial,g.serial);
  await cmd(t,'expand');await wait(210);await zoom(t,'next');await t.hit('.sheet-x');
  assert(await t.locator('[data-desk=confirm]').isDisabled());report.expanded++;
}
async function audit(all,v){
  const views=await all(t=>t.v());
  for(const k of items)assert.equal(views.reduce((s,r)=>s+r.players[r.seat].hand[k],0)+v.bank[k],19,k);
  for(const w of views){
    for(const [i,p] of w.players.entries())if(i!==w.seat){
      assert.equal(p.hand,null);assert.equal(p.devs,null);assert.equal(p.vpTotal,null);
    }
    for(const e of w.events){
      if(e.type==='steal'&&e.seat!==w.seat&&e.victim!==w.seat)assert.equal(e.res,undefined);
      if(e.type==='buy'&&e.seat!==w.seat)assert.equal(e.kind,undefined);
    }
    if(w.trade)assert.deepEqual(Object.keys(w.trade).sort(),['from','give','want']);
  }
  report.sampled++;
  return views;
}
async function trade(t,g,table,mode){
  const {all,active,until}=table;
  const v=g.desk,me=v.players[v.seat];
  if(!me.cards||v.offersThisTurn>=3)return false;
  const others=(await all(t=>t.v())).filter(x=>x.seat!==v.seat);
  const choice=items.flatMap(give=>items.map(want=>({give,want,count:others.filter(s=>s.players[s.seat].hand[want]).length})))
    .filter(({give,want,count})=>count&&give!==want&&me.hand[give]).sort((a,b)=>b.count-a.count)[0];
  if(!choice)return false;
  await cmd(t,'mode:offer');await cmd(t,'give:'+choice.give);await cmd(t,'want:'+choice.want);
  await t.snap('give-'+mode);
  const start=Date.now();
  await cmd(t,'confirm');await t.next(g);
  let proposed=await t.g();
  assert(proposed.desk.trade);await audit(all,proposed.desk);
  const replies=await active();assert.equal(replies.length,choice.count);
  await replies[0].snap('received-'+mode);
  if(mode==='timeout'){
    await wait(1440);
    await replies[0].rejoin();
    const need=await replies[0].v();
    assert(need.tradeMs>0&&need.tradeMs<=10600);
    assert(+await replies[0].locator('.dx-timer strong').innerText()<12);
    await replies[0].snap('trade-resume');
    await until(()=>!Hub.getState().game.desk.trade,null,15000);
    report.closedMs=Date.now()-start;
    assert(report.closedMs>=11900&&report.closedMs<=14500);
    assert.deepEqual((await t.v()).players[v.seat].hand,me.hand);
  }else if(mode==='accept'){
    if(replies.length>1){
      const next=replies.at(-1),key=(await next.g()).key;
      await cmd(replies.shift(),'act:reject');await t.next(proposed);
      assert.equal((await next.g()).key,key);proposed=await t.g();
    }
    await cmd(replies[0],'act:accept');await t.next(proposed);
    assert.equal((await t.v()).players[v.seat].hand[choice.want],me.hand[choice.want]+1);
  }else{
    for(const r of replies){const before=await t.g();await cmd(r,'act:reject');await r.next(before)}
    assert.deepEqual((await t.v()).players[v.seat].hand,me.hand);
  }
  assert.equal((await t.v()).trade,null);
  report.trades[mode]=(report.trades[mode]||0)+1;
  return true;
}
async function play(b){
  for(const n of (process.env.PLAYERS||'2,4,3').split(',').map(Number)){
    const profiles=n===2?['desktop','phone']:n===4?['desktop','phone','small','side']:['desktop','phone','narrow'];
    const table=await desk(b,'island',profiles,{2:{reduce:true}}),{p,q,sides,start,all,active,stop,until}=table;
    if(n===3){
      await sides[2].setViewportSize({width:568,height:320});sides[2].device='tiny';
      await q.setViewportSize({width:320,height:568});q.device='short';
    }
    if(n!==2){await cmd(p,'opt:target:8');await until(()=>Hub.getState().game.options.target===8)}
    if(n===4){await cmd(p,'opt:friendly:true');await until(()=>Hub.getState().game.options.friendly)}
    await start();await all(t=>t.snap('start-'+n));
    const visited=new Set(),modes=n===2?['timeout','accept','reject']:['accept','reject'];
    let steps=0,peakScroll=0,rolls=0;
    const counts=Array(11).fill(0);
    while((await p.g()).phase==='playing'&&steps++<1300){
      const t=(await active())[0];assert(t);
      const g=await t.g(),v=g.desk,a=v.advice;
      assert.deepEqual(v.rolls,counts);
      const projection=a.type==='roll'?await t.evaluate(async()=>{
        const {HEX_VERTS}=await import('/static/packs/desk/geometry.js');
        return window.IslandHarvest.project(Hub.getState().game.desk,HEX_VERTS).dice;
      }):null;
      if(steps%5===1||v.trade)await audit(all,v);
      if(steps%60===0)console.log('progress',n,steps,v.phase,v.players.map(p=>p.vp));
      if([n*4,21,32,66,125,187,275].includes(steps))await all(t=>t.snap('run-'+n+'-'+steps));
      if(v.phase==='main'&&!v.trade&&modes.length&&await trade(t,g,table,modes[0])){
        modes.shift();continue;
      }
      if(v.phase==='setup'&&a.type==='settle'&&!visited.has(t)){
        visited.add(t);await zoomTest(t,a.at,n);
        const collisions=await t.evaluate(()=>[...document.querySelectorAll('.dx-field [data-desk^="site:"]')].filter(el=>{
          const b=el.getBoundingClientRect();return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('[data-desk]')!==el;
        }).map(e=>e.dataset.desk));
        assert.deepEqual(collisions,[]);
        await cmd(t,'stock');await wait(215);await t.snap('store-'+n);
        assert.equal(await t.locator('.dx-supply b').count(),5);await t.hit('.sheet-x');
      }
      let confirm=true;
      if(['road','settle','city'].includes(a.type)){
        if(v.phase==='main')await cmd(t,'mode:'+a.type);
        const sel='.dx-field [data-desk="site:'+a.type+':'+a.at+'"]';
        if(!t.phone&&steps<=n*4){await t.locator(sel).focus();await t.keyboard.press('Enter')}
        else await t.hit(sel);
        assert.equal(await t.locator(sel).getAttribute('aria-pressed'),'true');
        if(!report.acts[a.type]||steps<4)await t.snap('site-'+n+'-'+a.type);
      }else if(a.type==='robber'){
        await cmd(t,'hex:'+a.hex);
        if(a.victim!=null&&await t.locator('[data-desk="victim:'+a.victim+'"]').count())await cmd(t,'victim:'+a.victim);
        if((report.acts.robber||0)<5)await t.snap('robber-'+n);
      }else if(a.type==='bank'){
        await cmd(t,'mode:bank');await cmd(t,'pay:'+a.give);await cmd(t,'get:'+a.get);
        if((report.acts.bank||0)<8)await t.snap('bank-'+n);
      }else if(a.type==='discard'&&steps%2){
        for(const k of items)for(let r=0;r<a.cards[k];r++)await cmd(t,'drop:'+k);
        await t.snap('drop-'+n);
      }else if(['end','roll','buy','accept','reject'].includes(a.type)){
        await cmd(t,'act:'+a.type);confirm=false;
      }else if(a.type==='dev'&&steps%2){
        const i=v.players[v.seat].devs.findIndex(d=>d.kind===a.kind&&d.bought<v.turnNo);
        await cmd(t,'use:'+i);
        for(const k of a.res||[])await cmd(t,'resource:'+k);
        await t.snap('dev-'+a.kind);
      }else await cmd(t,'advise');
      if(confirm){
        const control=t.locator('[data-desk=confirm]');
        assert(await control.isEnabled(),JSON.stringify({n,steps,action:a.type,phase:v.phase}));
        const box=await control.boundingBox();
        const off=Math.ceil(box.y+box.height-t.viewportSize().height);
        if(off>peakScroll){peakScroll=off;await t.snap('scroll-'+n+'-'+steps,true);console.log('clipped',t.device,steps,off,a.type)}
        await cmd(t,'confirm');
      }
      report.acts[a.type]=(report.acts[a.type]||0)+1;
      await t.next(g);
      const after=await t.v();
      if(a.type==='roll'){
        rolls++;assert.equal(after.dice?.length,2);
        const index=after.dice[0]+after.dice[1]-2;
        counts[index]++;
        assert.deepEqual(after.rolls,counts);
        if(index!==5){
          const production=after.events.at(-1);
          assert.equal(production.type,'produce');
          assert.deepEqual(production.gains,projection[index].gains);
          assert.deepEqual(production.blocked,projection[index].blocked);
        }
        if(rolls===5){
          await t.rejoin();assert.deepEqual((await t.v()).rolls,counts);
          await cmd(t,'harvest');await wait(185);await t.snap('harvest-'+n);
          await t.hit('.sheet-x');
        }
        if(rolls===2){await wait(220);await all(u=>u.snap('dice-'+n))}
      }
      if(a.type==='road')assert.equal(after.roads[a.at],v.seat);
      if(a.type==='settle')assert.equal(after.buildings[a.at].owner,v.seat);
      if(a.type==='city')assert(after.buildings[a.at].city);
    }
    const g=await p.g(),v=g.desk;assert.equal(g.phase,'ended');
    assert.deepEqual(v.rolls,counts);
    await cmd(p,'harvest');await wait(185);await p.snap('harvest-end-'+n);
    assert.equal(await p.locator('[data-roll]').count(),11);
    await p.hit('.sheet-x');
    assert(v.players[v.winner].vpTotal>=v.options.target);
    const winner=g.seats[v.winner];
    const aided=g.winner.assisted?.includes(winner);
    assert.deepEqual(g.winner.ids,aided?[]:[winner]);
    await wait(260);await all(t=>t.snap('over-'+n));
    await p.hit('.ds-result summary');await p.snap('map-end-'+n,true);
    await print(sides.at(-1),'island',n===2?1:n,'[data-desk=print]');
    report.games.push({n,steps,rolls,peakScroll,scores:v.players.map(p=>p.vpTotal)});
    console.log('game',report.games.at(-1));
    await stop();
  }
  console.log('PASS',report);
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(report,null,2));
}
run(play).catch(failure);
