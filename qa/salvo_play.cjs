'use strict';
const {run,table,wait,assert,out,failure,feed,playReview,fits,resume,print,check}=require('./arcade_local.cjs');
const {trace,salvo,forecast}=require('../static/js/art_path.js');
const cli=process.argv.slice(2);
const me=(g,id)=>g.units.find(a=>a.id===id);
const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const option=async(p,key,value)=>{
  const sel=key==='mode'?'[data-arcade-mode="'+value+'"]':'[data-option="'+key+'-'+value+'"]';
  await p.hit(sel);await p.until(([k,v])=>Hub.getState().game.options[k]===v,[key,value]);
};
async function slider(t,axis,n){
  const sel='#art-'+axis+'-rng';
  const field=t.locator(sel);
  const {w,min,max}=await field.evaluate(e=>({w:e.getBoundingClientRect().width,min:+e.min,max:+e.max}));
  const pos=await t.pos(field,(8+(w-16)*(n-min)/(max-min))/w,.5);
  await t.at(pos);
  let value=+await field.inputValue();
  if(Math.abs(value-n)>6){
    await field.focus();
    const key=n-value>0?'ArrowRight':'ArrowLeft';
    for(let i=0;i<Math.abs(n-value);i++)await t.keyboard.press(key);
  }else{
    const delta=n-value>0?1:-1;
    for(let i=0;i<Math.abs(n-value);i++)await t.hit('[data-axis="'+axis+'"][data-delta="'+delta+'"]');
  }
  assert.equal(+await field.inputValue(),n);
}
function choose(g,p,ammo){
  const enemies=g.units.filter(u=>u.alive&&u.side!==p.side).sort((a,b)=>a.hp-b.hp);
  const friendly=g.units.filter(u=>u.alive&&u.side===p.side);
  let best=null;
  for(const enemy of enemies){
    const distance=Math.abs(enemy.x-p.x);
    for(let a=26;a<=80;a+=2){
      const angle=enemy.x<p.x?180-a:a;
      const guess=(Math.sqrt(distance*g.gravity/Math.sin(a*Math.PI/90))-140)/4.9;
      const start=clamp(Math.round(guess)-37,15,100),end=clamp(Math.round(guess)+37,15,100);
      for(let power=start;power<=end;power++){
        const res=trace(g,p,angle,power,ammo);
        if(!res.exploded)continue;
        const {hx:x,hy:y}=res;
        const cost=Math.hypot(x-enemy.x,y-enemy.y+10)+(res.direct===enemy.id?-75:0)+
          friendly.filter(u=>Math.hypot(x-u.x,y-u.y+10)<res.rad+14).length*300+
          Math.abs(48-a)*.42+enemy.hp*.46;
        if(!best||cost<best.cost)best={angle,power,cost};
      }
    }
    if(best?.cost<5)break;
  }
  return best||{angle:p.x>400?110:70,power:42};
}
async function moves(t,g){
  const p=me(g,t.pid);
  const dir=p.x<400?1:-1;
  await t.hit('[data-drive="'+dir+'"]');
  await t.until(()=>Hub.getState().game.fuel===54);
  const b=await t.pos('#art-cv',.5,.52);
  await t.drag(b,await t.pos('#art-cv',p.x<400?.33:.67,.26));
  const a=+await t.locator('#art-a-rng').inputValue();
  await t.hit('[data-axis="a"][data-delta="'+(a>150?-1:1)+'"]');
  assert.equal(+await t.locator('#art-a-rng').inputValue(),a+(a>150?-1:1));
  const begin=+await t.locator('#art-a-rng').inputValue();
  const step=begin>150?-1:1;
  const target=await t.pos('[data-axis="a"][data-delta="'+step+'"]');
  if(t.phone)await t.touch('Start',target);
  else {await t.mouse.move(...target);await t.mouse.down()}
  await wait(750);
  if(t.phone)await t.touch('Cancel');else await t.mouse.up();
  const held=+await t.locator('#art-a-rng').inputValue();
  assert((held-begin)*step>=3,'hold repeats steps');
  await wait(200);
  assert.equal(+await t.locator('#art-a-rng').inputValue(),held);
  if(t.phone){
    await t.touch('Start',await t.pos('#art-hold-btn'));await wait(270);await t.touch('Cancel');
  }else{
    await t.keyboard.down('Space');await wait(280);await t.keyboard.press('Escape');await t.keyboard.up('Space');
  }
  await wait(200);
  assert.equal((await t.g()).shot_seq,g.shot_seq);
}
async function send(t,tag,ammo,photo=false,charge=false){
  let g=await t.g();
  assert.equal(g.cur_pid,t.pid);
  await t.waitForSelector('#art-fire-now');
  await fits(t,['#art-cv','#art-time','#art-hold-btn','#art-fire-now','.art-ammo','.ar-nudge']);
  const p=me(g,t.pid);
  if(!p.ammo[ammo])ammo='normal';
  await t.hit('[data-ammo="'+ammo+'"]');
  const {angle,power}=choose(g,p,ammo);
  await slider(t,'a',angle);await slider(t,'p',power);
  if(photo){
    await wait(210);await t.snap(tag+'-turn-'+g.shot_seq);
  }
  const before=await t.g(),expected=salvo(before,me(before,t.pid),angle,power,ammo);
  const prediction=forecast(before,expected);
  if(before.options.guide==='full'&&prediction.size){
    const risk=Array.from(prediction.values()).some(a=>a.unit.side===p.side);
    await t.until(r=>document.querySelector('#art-last')?.dataset.aim===(r?'danger':'hit'),risk);
  }else if(before.options.guide==='short'){
    assert.equal(await t.locator('#art-last').getAttribute('data-aim'),null);
  }
  if(charge){
    if(t.phone)await t.touch('Start',await t.pos('#art-hold-btn'));else await t.keyboard.down('Space');
    await wait(385);await t.snap(tag+'-charge');
    if(t.phone)await t.touch('End');else await t.keyboard.up('Space');
  }else await t.hit('#art-fire-now');
  await t.until(n=>Hub.getState().game.shot_seq>n,g.shot_seq);
  const next=await t.g(),f=next.flight;
  assert.equal(f.shooter,t.pid);assert.equal(f.shots[0].ammo,ammo);
  assert(f.before.units.every(u=>u.ammo===null));
  if(!charge){
    assert.equal(f.shots.length,expected.length);
    for(const unit of before.units){
      const actual=f.hits.filter(h=>h.kind!=='tide'&&h.pid===unit.id).reduce((damage,h)=>damage+h.dmg,0);
      assert.equal(prediction.get(unit.id)?.damage||0,actual);
    }
    expected.forEach((shot,i)=>{
      assert.equal(shot.exploded,f.shots[i].exploded);
      assert(Math.abs(shot.hx-f.shots[i].hx)<.11&&Math.abs(shot.hy-f.shots[i].hy)<.11);
    });
  }
  if(photo){
    await wait(Math.round(f.duration*450));
    await t.snap(tag+'-flight-'+g.shot_seq);
  }
  console.log(tag,g.turn,t.device,ammo,me(next,t.pid).angle,me(next,t.pid).power,
    f.hits.map(h=>h.kind+' '+h.dmg).join('+')||'miss',g.wind,g.upper,g.tide);
  return next;
}

async function fight(browser,mode,devices,opts={}){
  const {p,q,all,sides,start,lookup,stop}=await table(browser,'artillery',devices,opts.extra);
  for(const t of sides)t.pid=(await t.state()).you;
  await option(p,'mode',mode);
  if(opts.ai){
    for(let i=0;i<opts.ai;i++){
      await p.hit('.lobby-actions button[onclick*="add_ai"]');
      await p.until(n=>Hub.getState().players.length===n,sides.length+i+1);
    }
    await option(p,'level','easy');
  }
  if(opts.short)await option(p,'guide','short');
  if(opts.team){
    await option(p,'match','team');
    await p.hit('[data-side="'+p.pid+'"]');
    await p.until(()=>document.querySelector('.launch-btn').disabled);
    await p.hit('[data-side="'+p.pid+'"]');
    await p.until(()=>!document.querySelector('.launch-btn').disabled);
  }
  await p.snap(mode+'-lobby',true);
  await start();
  await all(t=>t.waitForSelector('#art-cv'));
  await all(t=>t.evaluate(()=>{
    window.victoryTiming=[];
    new MutationObserver(entries=>{
      if(entries.some(e=>[...e.addedNodes].some(n=>n.id==='confetti-cv'))){
        window.victoryTiming.push(!!document.querySelector('#art-final'));
      }
    }).observe(document.body,{childList:true});
  }));
  await wait(410);
  await all(t=>t.snap(mode+'-first'));
  let turns=0,changed=false,refreshed=false,played=0;
  while(turns<58){
    const g=await p.g();
    if(g.phase==='ended')break;
    const t=lookup(g.cur_pid);
    if(!t){
      await p.until(n=>Hub.getState().game.turn>n,g.turn,8000);
      turns++;continue;
    }
    await t.until(n=>Hub.getState().game.turn===n,g.turn);
    await t.waitForSelector('#art-fire-now');
    if(!played&&opts.move)await moves(t,g);
    if(!refreshed&&opts.resume&&played===2){
      const own=await t.g();
      if(t!==p)assert.equal(me(g,t.pid).ammo,null);
      await resume(t,'#art-cv');
      await t.waitForSelector('#art-fire-now');
      const current=await t.g();
      assert.equal(current.cur_pid,t.pid);
      assert.deepEqual(current.terrain,g.terrain);
      assert.deepEqual(me(current,t.pid).ammo,me(own,t.pid).ammo);
      refreshed=true;
    }
    if(opts.turn&&!changed&&t.phone&&played>0){
      await t.orient(t.device==='side'?'phone':'side');
      await t.snap(mode+'-rotated');changed=true;
    }
    const ammo=opts.order?.[played]||(played%3===0?'nuke':'normal');
    const after=await send(t,mode,ammo,played<3||played===6,opts.charge&&played===0);
    if(mode==='aurora')assert(Math.abs(g.upper+1.25*g.wind)<.051,'opposite wind');
    if(mode==='lunar')assert.equal(g.wind,0);
    if(mode==='tide')assert(after.tide<=g.tide);
    turns++;played++;
  }
  await all(t=>t.waitForSelector('#art-final',{timeout:7500}));
  const g=await p.g();
  console.log(mode,'done',g.shot_seq,'shots',sides.length+(opts.ai||0),'players',g.winner.ids.length,'winners',g.cycle,'cycles');
  assert(g.winner&&g.phase==='ended');
  if(opts.team&&g.winner.ids.length)assert(g.winner.ids.length>=2);
  if(opts.team){
    for(const t of sides){
      const times=await t.evaluate(()=>window.victoryTiming);
      if(g.winner.ids.includes(t.pid))assert.deepEqual(times,[true]);
      else assert.deepEqual(times,[]);
    }
    console.log('Celebration only on the winning side after impact');
  }
  await all(t=>t.snap(mode+'-end',true));
  const watch=q||p;
  if(await watch.locator('.ar-recent button').count()>1){
    await watch.hit('.ar-recent button');
    await wait(190);await watch.snap(mode+'-replay-mid');await watch.hit('[data-play]');
    await watch.hit('.ar-recent button:last-child');
    await wait(2220);
  }
  await playReview(watch,mode+'-review');
  await print(p,'salvo-'+mode,1,'[data-salvo-print]');
  await start();
  await p.waitForSelector('#art-cv');
  const again=await p.g();
  assert.equal(again.shot_seq,0);
  assert.notEqual(again.round,g.round);
  assert.equal(me(again,p.pid).ammo.nuke,1);assert(!again.flight);
  await stop();
}
async function timing(b){
  const {p,all,start,stop,lookup}=await table(b,'artillery',['phone','small']);
  await all(async(t,i)=>{t.pid=(await t.state()).you});
  await option(p,'seconds',25);
  await option(p,'mode','aurora');
  await start();const g=await p.g();
  const actor=lookup(g.cur_pid);
  await actor.waitForSelector('#art-hold-btn');
  await actor.setViewportSize({width:568,height:320});await wait(280);
  await fits(actor,['#art-cv','.ar-nudge','#art-time','.art-ammo','#art-fire-now']);
  await actor.snap('mini-land');
  for(const [w,h] of [[320,640],[360,740],[810,1080],[1024,768],[1366,700],[844,390],[667,375]]){
    await actor.setViewportSize({width:w,height:h});await wait(240);
    await actor.snap('aim-'+w);
    await fits(actor,['#art-cv','.ar-nudge','#art-time','.art-ammo','#art-fire-now']);
  }
  await actor.orient('phone');
  await actor.until(()=>document.querySelector('#art-time')?.classList.contains('ar-urgent'),null,19000);
  await actor.snap('urgent');
  await actor.touch('Start',await actor.pos('#art-hold-btn'));
  await actor.until(()=>Hub.getState().game.turn===2,null,10400);
  await actor.touch('End');await wait(300);
  const next=await actor.g();
  assert.equal(next.shot_seq,0);assert.equal(me(next,actor.pid).timeouts,1);
  assert.notEqual(g.cur_pid,next.cur_pid);
  console.log('25 second timeout while charging: next player, zero shots');
  await stop();
}
async function play(b){
  const list={
    timing:()=>timing(b),
    aurora:()=>fight(b,'aurora',['desktop','phone'],{order:['nuke','triple','drill','nuke'],move:true,turn:true,resume:true}),
    tide:()=>fight(b,'tide',['small','side'],{order:['normal','drill','triple','normal','drill'],charge:true,move:true}),
    lunar:()=>fight(b,'lunar',['desktop','side','phone','narrow'],{team:true,short:true,order:['triple','drill','normal','nuke'],move:true,charge:true}),
    classic:()=>fight(b,'classic',['phone','desktop'],{ai:4,team:true,turn:true}),
  };
  for(const id of cli.length?cli:Object.keys(list))await list[id]();
}
run(play).catch(failure);
