'use strict';
const {run,table,wait,assert,out,failure}=require('./play_local.cjs');
const {print}=require('./board_play.cjs');
const fs=require('node:fs'),path=require('node:path');
const report={games:[],views:0,guesses:0,interceptions:0,blocked:0,off:0,clock:0};
const hit=(t,op)=>t.hit('[data-wl="'+op+'"]');
const pos=(t,v)=>t.pos('#wl-cv',(280+183*Math.cos(Math.PI*(1+v/100)))/560,(267+183*Math.sin(Math.PI*(1+v/100)))/312);
async function privacy(all){
  const views=await all(t=>t.g());
  for(const g of views){
    if(['clue','guess','intercept'].includes(g.phase)){
      if(!g.is_psychic)assert.equal(g.target,null);else assert(g.target>=12&&g.target<=88);
      assert(g.history.every(a=>a.round<g.round));
    }
    report.views++;
  }
}
async function sample(t,tag){
  const errors=await t.evaluate(()=>{
    return [...document.querySelectorAll('.wl-table button,#wl-rng,#wl-cv,.wl-table output,.wl-call b')].filter(el=>{
      const b=el.getBoundingClientRect();
      return b.left<0||b.right>innerWidth||b.top<0||b.bottom>innerHeight||!el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
    }).map(e=>[e.dataset.wl||e.id,Math.ceil(e.getBoundingClientRect().bottom-innerHeight)]);
  });
  if(errors.length)console.log('off',t.device,tag,errors);
  report.off+=errors.length;
  await t.snap(tag);
}
const score=d=>d<=5?4:d<=11?3:d<=17?2:0;
async function dial(table,t,v,first){
  const {p,until}=table;
  const old=(await p.g()).dial;
  if(first){
    if(t.phone){
      const from=await pos(t,11),to=await pos(t,64);
      await t.drag(from,to,async()=>assert.equal(+(await t.innerText('#wl-number')),64),true);
      await wait(100);
      assert.equal((await t.g()).dial,old);
      assert.equal(+await t.inputValue('#wl-rng'),old);
    }else{
      await t.press('#wl-rng','ArrowRight');await until(()=>Hub.getState().game.dial===51);
      await hit(t,'minus');await until(()=>Hub.getState().game.dial===50);
    }
    await hit(t,'plus');await until(()=>Hub.getState().game.dial===51);
  }
  await t.drag(await pos(t,35),await pos(t,v));
  await until(x=>Hub.getState().game.dial===x,v);
  assert.equal((await p.g()).dial,v);
  report.guesses++;
}
async function match(b,n,intercept=false){
  const ts=await table(b,'wavelength',n===2?['phone','desktop']:n===3?['desktop','small','side']:['desktop','phone','small','side','narrow'],{3:{reduce:true}});
  const {p,q,sides,phase,until,all,lookup,start,stop}=ts;
  const versus=n>3,tag=n+'-'+Number(intercept);
  if(n===3||intercept){
    await sides[n===3?1:2].setViewportSize({width:320,height:568});
    await sides[n===3?2:4].setViewportSize({width:568,height:320});
  }
  if(versus){
    await p.hit('[data-wl-mode=versus]');await until(()=>Hub.getState().game.mode==='versus');
    await p.hit('[data-key=target_score][data-value="6"]');
    if(intercept)await p.hit('[data-key=intercept][data-value=true]');
    await until(k=>Hub.getState().game.options.intercept===k&&Hub.getState().game.options.target_score===6,intercept);
  }else{
    await p.hit('[data-key=risk][data-value=true]');
    if(n===2)await p.hit('[data-key=rounds][data-value="4"]');
    await until(n=>Hub.getState().game.options.risk&&Hub.getState().game.options.rounds===n,n===2?4:7);
  }
  await p.snap('setup-'+tag);
  await start();
  let rounds=0,prev='',bonuses=0,clues=new Set();
  const coop=[11,0,17,18,6,12,5],duel=intercept?[20,20,0,0,4,1]:[0,11,6,0];
  while((await p.g()).phase!=='ended'&&rounds++<15){
    await phase('clue');await privacy(all);
    const g=await p.g(),master=lookup(g.psychic_id);
    const m=await master.g(),team=m.players.find(x=>x.is_psychic).team;
    const pair=JSON.stringify([g.left_label,g.right_label]);assert(!clues.has(pair));clues.add(pair);
    if(versus){assert.notEqual(team,prev);prev=team}
    if(rounds===1){
      await all(t=>sample(t,'clue-'+tag));
      const pixel=()=>master.locator('#wl-cv').evaluate(el=>el.toDataURL().length);
      const before=await pixel();await hit(master,'mask');assert.notEqual(before,await pixel());
      await master.snap('masked-'+tag);await hit(master,'mask');assert.equal(before,await pixel());
    }
    const clue=rounds===1&&intercept?'周末和一群好友在晴朗的海边露营吹海风，直到第二天一早看日出':'夏天的第一杯冰柠茶';
    await master.fill('#wl-c',clue);
    if(master.phone)await master.hit('#wl-form button');else await master.press('#wl-c','Enter');
    await phase('guess');await privacy(all);
    const views=await all(t=>t.g());
    const teamSeats=sides.filter((u,i)=>views[i].can_guess);
    const t=teamSeats[(rounds-1)%teamSeats.length];
    const d=(versus?duel:coop)[rounds-1]??3;
    const goal=m.target+(m.target<50?d:-d);
    if(rounds===1)await all(t=>sample(t,'guess-'+tag));
    if(n===3&&rounds===1){
      await dial(ts,teamSeats[1],80,true);
      await t.send('lock_guess',{expected:50,round:rounds,match_id:m.match_id});
      await t.until(()=>document.querySelector('#toast').textContent.includes('队友刚移动了指针'));
      assert.equal((await t.g()).phase,'guess');await hit(t,'minus');
      await until(()=>Hub.getState().game.dial===79);report.blocked++;
    }
    await dial(ts,t,goal,rounds===1&&n!==3);
    const dbl=!versus&&rounds===1;
    await hit(t,dbl?'double':'lock');
    let bonus=0;
    if(intercept){
      await phase('intercept');await privacy(all);
      const opponents=sides.filter((x,i)=>views[i].players.find(y=>y.is_psychic).team!==m.players[i].team);
      const rival=opponents[0];
      assert.equal((await rival.g()).can_intercept,true);
      if(rounds===1){
        await all(t=>sample(t,'counter-'+tag));
        const before=Date.now();
        await until(()=>Hub.getState().game.phase==='reveal',null,13000);
        report.clock=Date.now()-before;
        assert(report.clock>=10200&&report.clock<13000);
      }else{
        const side=rounds===4?'skip':goal>m.target?'left':'right';
        bonus=side!=='skip'&&d>5?1:0;bonuses+=bonus;
        await hit(rival,side);report.interceptions++;
      }
    }
    await phase('reveal');
    const after=await p.g(),a=after.history.at(-1);
    assert.equal(a.diff,d);assert.equal(a.pts,dbl?score(d)*2:score(d));
    assert.equal(a.dial,goal);assert.equal(a.target,m.target);assert.equal(a.bonus,bonus);
    assert.equal(a.round,rounds);
    if(rounds===1||rounds===3){
      await wait(620);await all(t=>sample(t,'reveal-'+rounds+'-'+tag));
    }
    await hit(rounds%2?p:master,'next');
    await until(i=>Hub.getState().game.phase==='ended'||Hub.getState().game.round>i,rounds);
  }
  await phase('ended');
  const end=await p.g();
  assert.equal(end.history.length,rounds);await all(t=>sample(t,'end-'+tag));
  if(!versus)assert.equal(end.scores.coop,end.history.reduce((n,h)=>n+h.pts,0));
  else assert.equal(end.scores.red+end.scores.blue,end.history.reduce((n,h)=>n+h.pts,0)+bonuses);
  await hit(q,'record');await wait(215);await q.snap('records-'+tag);
  assert.equal(await q.locator('.wl-record article').count(),rounds);await q.hit('.sheet-x');
  await print(sides.at(-1),'wavelength',1,'[data-wl=print]');
  report.games.push({n,versus,intercept,rounds,bonuses,scores:end.scores});
  console.log('round',report.games.at(-1));
  await stop();
}
async function main(b){
  if(!process.env.VERSUS){await match(b,2);await match(b,3)}
  if(!process.env.COOP){await match(b,5,true);await match(b,5)}
  console.log('PASS',report);
  fs.writeFileSync(path.join(out,'rounds.json'),JSON.stringify(report,null,2));
}
run(main).catch(failure);
