// Pointer -> keyboard handoff, exercise hints and short court layouts.
// Run against a loopback hall. Optional names select individual checks.
'use strict';
const {run,table,seat,wait,assert,failure}=require('./play_local.cjs');
const jobs={};
const pressed=(p,sel)=>p.getAttribute(sel,'aria-pressed');
const focused=(p,sel)=>p.evaluate(sel=>document.activeElement.matches(sel),sel);
const hint='[data-ls-hint]',reset='[data-ls-reset]';
const step=(id)=>'[data-step="'+id+'"]';

jobs.billiards=async b=>{
  const {p,start,stop}=await table(b,'billiards',['desktop']);
  await p.hit('[data-pq=rules][data-value=practice]');
  await p.until(()=>Hub.getState().game.options.rules==='practice');
  await start();
  await p.waitForSelector('[data-hit]:enabled');
  const slider='.cue-set input',camera='[data-cam]';
  const angle=()=>p.$eval('.pq-ruler',e=>e.style.getPropertyValue('--roll'));
  await p.at(await p.pos(slider,.75,.5));
  const power=+await p.inputValue(slider),original=await angle();
  assert(power>69);
  await p.keyboard.press('ArrowLeft');
  await p.until(old=>document.querySelector('.pq-ruler').style.getPropertyValue('--roll')!==old,original);
  assert.equal(+await p.inputValue(slider),power);
  // Explicit keyboard focus still enables native range steps and toggles.
  await p.focus(slider);
  await p.keyboard.press('ArrowLeft');
  assert.equal(+await p.inputValue(slider),power-1);
  await p.focus(camera);
  await p.keyboard.press('Space');
  assert.equal(await p.innerText(camera),'俯视');
  assert(await focused(p,camera));
  assert(!(await p.g()).moving);
  await p.hit(camera);
  await p.keyboard.press('ArrowLeft');
  await p.keyboard.press('Space');
  await p.until(()=>Hub.getState().game.motion);
  assert.equal(await p.innerText(camera),'球杆视角');
  await p.snap('after-camera');
  await stop();
};
jobs.icepop=async b=>{
  const {p,start,stop}=await table(b,'icepop',['desktop']);
  await start();
  await p.waitForSelector('[data-fire]:enabled');
  await p.focus('[data-target]');
  for(const key of ['Space','Enter']){
    await p.keyboard.press(key);
    assert.equal(await pressed(p,'[data-target]'),key==='Space'?'true':'false');
    assert.equal((await p.g()).me.shots,0);
  }
  await p.hit('[data-target]');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('Space');
  await p.until(()=>Hub.getState().game.me.shots===1);
  assert.equal(await pressed(p,'[data-target]'),'true');
  await p.snap('steady-shot');
  await stop();
};
jobs.drones=async b=>{
  const {p,start,stop}=await table(b,'drones',['desktop']);
  await start();
  const air='[data-dgroup=air]';
  const land='[data-dgroup=land]';
  await p.focus(land);
  await p.keyboard.press('Space');
  await p.waitForSelector(land+'[aria-pressed=true]');
  assert(!(await p.g()).paused);
  await p.hit(air);
  await p.waitForSelector(air+'[aria-pressed=true]');
  await p.keyboard.press('Space');
  await p.until(()=>Hub.getState().game.paused);
  await p.snap('air-pause');
  await p.hit('.dr-freeze [data-dcmd=pause]');
  await p.until(()=>!Hub.getState().game.paused);
  await stop();
};
async function lesson(p,id){
  await p.hit('article:has([data-game="'+id+'"]) .tile-guide');
  await p.hit('.try-one');
  await p.waitForSelector('.lesson[data-lesson="'+id+'"]');
}
jobs.hints=async b=>{
  const p=await seat(b,'desktop');
  const keys={
    tetris:'ArrowUp',bomberman:'Space',drones:'3',webracing:'ArrowRight',websoccer:'ArrowRight',
    artillery:'ArrowRight',tank:'ArrowRight',icepop:'ArrowRight',billiards:'ArrowRight',
    pitparty:'Shift',webtennis:'Space'
  };
  for(const [game,key] of Object.entries(keys)){
    await lesson(p,game);
    await p.focus(hint);
    await p.keyboard.press('Space');
    assert(await focused(p,hint),game+' keyboard hint');
    await p.hit(hint);
    assert(await focused(p,'.lesson'),game+' pointer hint');
    if(game==='pitparty'||game==='webtennis'){
      await p.keyboard.down(key);
      await p.until(()=>+document.querySelector('.ls-track').getAttribute('aria-valuenow')>0);
      await p.keyboard.up(key);
    }else if(await p.locator('.ls-range').count()){
      const v=+await p.inputValue('.ls-range');
      await p.keyboard.press(key);
      assert(+await p.inputValue('.ls-range')>v,game+' fine aim');
    }else{
      await p.keyboard.press(key);
      if(game==='tetris')assert.match(await p.getAttribute('.ls-fall','aria-label'),/竖/);
      else if(game==='bomberman')assert.match(await p.innerText(step('drop')),/已放下/);
      else assert.equal(await pressed(p,step(game==='drones'?'air':'right')),'true',game);
    }
    await p.keyboard.press('Escape');
    await p.waitForSelector('.lesson',{state:'detached'});
  }
  await p.dispose();
};
jobs.bomberman=async b=>{
  for(const device of ['phone','desktop']){
    const p=await seat(b,device);
    if(p.phone)await p.setViewportSize({width:320,height:568});
    await lesson(p,'bomberman');
    for(const mirrored of [false,true]){
      if(mirrored)await p.hit(step('drop'));
      else{
        await p.hit(hint);
        await p.keyboard.press('Space');
        assert.match(await p.innerText(step('drop')),/已放下/);
      }
      await p.hit(step('b2-3'));
      await p.hit(hint);
      const text=await p.innerText('.ls-note');
      assert(text.includes('重来')&&text.includes(mirrored?'左':'右'));
      assert.equal(await p.locator('.ls-beacon').count(),0);
      if(!mirrored)await p.snap('blocked');
      await p.hit(reset);
      for(const id of ['drop','b3-2','b4-2','b4-3','b5-3'])await p.hit(step(id));
      for(let i=0;i<4;i++){
        await p.hit(hint);
        const pos=await p.getAttribute('[data-step]:has(.ls-diver)','data-step');
        const next=await p.getAttribute('.ls-beacon','data-step');
        const [x,y]=pos.slice(1).split('-').map(Number);
        const [a,d]=next.slice(1).split('-').map(Number);
        assert.equal(Math.abs(x-a)+Math.abs(y-d),1);
        assert.notEqual(next,'b2-2');
        await p.hit('.ls-beacon');
      }
      await p.waitForSelector('.lesson[data-complete]');
      if(!mirrored)await p.hit(reset);
    }
    await p.dispose();
  }
};
jobs.webtennis=async b=>{
  const p=await seat(b,'desktop');
  await lesson(p,'webtennis');
  await p.hit(hint);
  const start=performance.now();
  await p.keyboard.press('Space');
  await wait(Math.max(0,550-(performance.now()-start)));
  await p.keyboard.press('Space');
  await p.waitForSelector('.lesson[data-complete]');
  await p.snap('apex');
  await p.dispose();
};
jobs.websoccer=async b=>{
  const {p,start,stop}=await table(b,'websoccer',['small','desktop']);
  await p.setViewportSize({width:320,height:568});
  await start();
  await p.waitForSelector('.sp-board canvas');
  const direction=d=>p.until(d=>document.querySelector('[data-sp=tip]').textContent.includes(d),d);
  // A short portrait phone has a wide court; a tall phone uses a tall court.
  await direction('向右');
  await p.until(()=>document.querySelector('[data-sp=tip]').textContent.includes('传给'));
  await p.until(()=>+document.querySelector('[data-sp=canvas]').dataset.frame>=165);
  await p.snap('pass-320');
  await p.orient('phone');
  await direction('向上');
  await p.snap('pass-390');
  // Isolate the radar on a transparent test canvas. Only a nearby receiver,
  // controlled player, pass target or ball should dim its background.
  const opacity=await p.evaluate(async()=>{
    const {Renderer}=await import('/static/packs/sports/websoccer/src/render/renderer.js');
    const cv=document.createElement('canvas');cv.width=292;cv.height=238;
    const r=new Renderer(cv);
    Object.assign(r,{W:cv.width,H:cv.height,wide:true,m:[1,0,0,1,0,0],px:1,z:1,unit:1});
    const field={x:126,y:110},near={x:252,y:86},top={x:247,y:35};
    const draw=(mine,other,target,ball=field,z=0)=>{
      r.ctx.clearRect(0,0,cv.width,cv.height);
      r.hint={receiver:1,target};
      const team={index:0,controlled:0,players:[{...mine,idx:0},{...other,idx:1}]};
      r.radar({teams:[team],ball:{...ball,z}});
      return r.ctx.getImageData(232,24,1,1).data[3];
    };
    return [
      draw(field,field,field),draw(near,field,field),draw(field,near,field),
      draw(field,field,top),draw(field,field,field,near,70),draw(field,{x:500,y:40},field)
    ];
  });
  assert(opacity[0]>120&&opacity[5]===opacity[0],opacity.join());
  assert(opacity.slice(1,5).every(a=>a>0&&a<opacity[0]*.3),opacity.join());
  await stop();
};
run(async b=>{
  for(const name of process.argv.length>2?process.argv.slice(2):Object.keys(jobs)){
    await jobs[name](b);
    console.log('PASS',name);
  }
}).catch(failure);
