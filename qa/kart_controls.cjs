/* Local camera and human-control regression. Samples actual render matrices
 * and rendered panes. The browser drives through the same controls as users. */
'use strict';
const {run,seat,wait,assert,out,failure}=require('./play_local.cjs');
const {delta}=require('./kart_driver.cjs');
const fs=require('node:fs'),path=require('node:path');
const device=process.env.DEVICE||'desktop';
const rows=[];
const key=name=>'[data-drive="'+name+'"]';
const action=name=>'[data-do="'+name+'"]';
async function hook(p){
  await p.until(()=>performance.getEntriesByType('resource').some(o=>o.name.includes('/partyplus/race.js')));
  await p.evaluate(async()=>{
    const url=performance.getEntriesByType('resource').find(o=>o.name.includes('/partyplus/race.js')).name;
    const {PitEngine,RoadView}=await import(url);
    function inspect(race,views,engine,flat){
      const info=views.map(v=>{
        const k=race.getKart(v.kartId),fx=Math.sin(k.heading),fz=Math.cos(k.heading);
        const cam=flat?null:engine.cams.get(v.kartId).cam;
        const pose=flat?engine.cameras.get(v.kartId):engine.cams.get(v.kartId).pose;
        const elt=document.querySelector('.pp-world'),aspect=elt.clientWidth*v.rect.w/(elt.clientHeight*v.rect.h);
        const project=(side,forward)=>{
          const x=k.x+fx*forward-fz*side,y=k.y+.75,z=k.z+fz*forward+fx*side;
          if(cam){
            const a=cam.position.clone().set(x,y,z).project(cam);
            return [(a.x+1)/2,(1-a.y)/2];
          }
          const dx=x-pose.x,dy=y-pose.y,dz=z-pose.z;
          const along=dx*pose.fx+dz*pose.fz,depth=along*pose.cos-dy*pose.sin;
          const focal=.5/Math.tan(pose.fov*Math.PI/360);
          return [.5+(dz*pose.fx-dx*pose.fz)*focal/depth/aspect,
            .5-(dy*pose.cos+along*pose.sin)*focal/depth];
        };
        const model=flat?null:engine.visuals.get(k.id);
        const wheel=model?.fronts[0]?.rotation.y;
        const yaw=model?model.root.rotation.y+model.rig.rotation.y:k.heading;
        return {player:k.id===Hub.getState().you,heading:k.heading,body:yaw,cam:pose.yaw,wheel,
          pos:[k.x,k.z],speed:k.speed,steer:k.steerVis,reverse:k.speed<-.4,drifting:k.drifting,
          offroad:k.offroad,centre:project(0,0),ahead:project(0,12),
          left:project(-2,0),right:project(2,0),mode:flat?'2d':'3d'};
      });
      window.projection=info;
    }
    const web=PitEngine.prototype.render,canvas=RoadView.prototype.draw;
    PitEngine.prototype.render=function(...args){
      const r=web.apply(this,args);inspect(args[0],args[1],this,false);return r;
    };
    RoadView.prototype.draw=function(...args){
      const r=canvas.apply(this,args);inspect(args[1],args[2],this,true);return r;
    };
  });
}
async function pose(p,label,n=1,photo=true){
  await p.until(n=>window.projection?.length===n,n);
  const cams=await p.evaluate(()=>window.projection);
  assert.equal(cams[0].player,true,'driver must always be first');
  for(const t of cams){
    assert(Math.abs(t.centre[0]-.5)<.003,'driver remains centred');
    assert(t.centre[1]>.66&&t.centre[1]<.72,'driver should be below the centre');
    assert(t.ahead[1]<t.centre[1]-.115,'forward should lead upward');
    assert(t.left[0]<t.centre[0]&&t.right[0]>t.centre[0],'left and right match the driver');
    assert(Math.abs(delta(t.heading-t.cam))<.15,'camera follows heading');
    if(!t.drifting)assert(Math.abs(delta(t.heading-t.body))<.015,'body points along heading');
  }
  const t=cams[0];
  console.log(label,cams.length,t.mode,'yaw',t.heading.toFixed(3),'cam',t.cam.toFixed(3),'speed',t.speed.toFixed(1));
  rows.push({label,cams});
  if(photo)await p.snap(label);
  return t;
}
async function play(browser){
  const p=await seat(browser,device,0,{reduce:!!process.env.REDUCE});
  const sent=[],events=[];
  p.on('websocket',ws=>{
    ws.on('framesent',raw=>{
      try{
        const packet=JSON.parse(raw.payload).data;
        if(packet?.type==='drive')sent.push({s:packet.s,g:packet.g,release:packet.release,assist:packet.assist});
      }catch{}
    });
    ws.on('framereceived',raw=>{
      try{
        const packet=JSON.parse(raw.payload);
        if(packet.type==='pit_frame')for(const e of packet.events)events.push(e.kind);
      }catch{}
    });
  });
  await p.evaluate(flat=>{
    localStorage.setItem('star.kart.gas','1');
    localStorage.setItem('star.kart.assist','1');
    if(flat){
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(kind,...args){
        return String(kind).startsWith('webgl')?null:get.call(this,kind,...args);
      };
    }
  },!!process.env.FLAT);
  await p.open('pitparty');
  await p.send('set_options',{map:'sprue'});
  await p.until(()=>Hub.getState().game.options.map==='sprue');
  await hook(p);
  const start=async()=>{
    await p.evaluate(()=>window.projection=null);
    await p.hit('.launch-btn');
    await p.waitForSelector('.pp-world[data-engine]');
    const engine=await p.getAttribute('.pp-world','data-engine');
    if(process.env.FLAT)assert.equal(engine,'2d');
    if(process.env.WEBGL)assert.equal(engine,'3d');
    assert.equal(await p.getAttribute(action('gas'),'aria-pressed'),'false');
    assert.equal(await p.locator(action('assist')).count(),0);
    assert.equal(await p.locator(key('gas')).isVisible(),true);
    assert(await p.evaluate(()=>['gas','assist'].every(k=>localStorage.getItem('star.kart.'+k)===null)));
    await p.until(()=>document.querySelector('.pp-readout time')?.textContent>'0:00.95',null,18000);
  };
  const reset=async label=>{
    await p.waitForSelector('[data-do=reset]:enabled');
    if(p.phone)await p.hit(action('reset'));else await p.keyboard.press('r');
    await p.waitForSelector('[data-do=reset]:disabled');
    await wait(210);
    const k=await pose(p,label,1,false);
    assert.equal(k.speed,0);assert(Math.abs(k.steer)<.02);
  };
  await start();
  const idle=await pose(p,'idle');
  assert.equal(idle.speed,0);
  const turn=async(gas,steer,sign,back,label)=>{
    await p.keyboard.down(gas);
    await p.until(back=>back?window.projection[0].speed<-6:window.projection[0].speed>16,back);
    const anchor=await pose(p,label+'-start',1,false);
    await p.keyboard.down(steer);await wait(280);
    const cur=await pose(p,label,1,false);
    await p.keyboard.up(steer);await p.keyboard.up(gas);
    await p.snap(label);
    const dx=cur.pos[0]-anchor.pos[0],dz=cur.pos[1]-anchor.pos[1];
    const right=-dx*Math.cos(anchor.heading)+dz*Math.sin(anchor.heading);
    const yaw=delta(cur.heading-anchor.heading),cam=delta(cur.cam-anchor.cam);
    assert(sign*right>.04,label+' position '+right);
    assert(sign*yaw*(back?1:-1)>.11,label+' heading '+yaw);
    assert(sign*cam*(back?1:-1)>.04,label+' camera '+cam);
    assert(sign*cur.steer<-.35);
    if(cur.mode==='3d')assert(sign*cur.wheel<-.05);
    await reset(label+'-reset');
  };
  await turn('KeyW','ArrowLeft',-1,false,'left');
  await turn('ArrowDown','KeyD',1,true,'back-right');
  await turn('ArrowUp','ArrowRight',1,false,'right');
  await turn('KeyS','KeyA',-1,true,'back-left');
  await p.hit(action('gas'));
  await p.until(()=>window.projection[0].offroad,null,8500);
  await wait(700);
  const wall=await pose(p,'edge');
  assert(Math.abs(delta(wall.heading-rows.at(-2).cams[0].heading))<.005,'no automatic steering');
  assert(Math.abs(wall.steer)<.01);
  await p.evaluate(()=>dispatchEvent(new Event('blur')));
  await p.until(()=>window.projection[0].speed===0);
  assert.equal(await p.getAttribute(action('gas'),'aria-pressed'),'false');
  await reset('edge-reset');
  await p.keyboard.down('KeyA');await p.keyboard.down('KeyW');
  await p.hit('.room-help');
  await p.waitForSelector('#modal-root .modal-bg');
  assert.equal(await p.locator('[data-drive].down').count(),0);
  await p.keyboard.up('KeyA');await p.keyboard.up('KeyW');
  await p.keyboard.press('Escape');await p.waitForSelector('#modal-root .modal-bg',{state:'hidden'});
  await p.send('back_to_lobby');await p.waitForSelector('.lobby-hero');
  for(let i=0;i<3;i++)await p.hit('button:has-text("添加 AI")');
  await p.until(()=>Hub.getState().players.length===4);
  await p.send('set_options',{map:'glen'});
  await p.until(()=>Hub.getState().game.options.map==='glen');
  await start();
  await p.hit(action('split'));await wait(240);
  assert.equal((await pose(p,'split',4)).speed,0,'computer karts should not push a parked player');
  if(p.phone)await p.orient('side');
  await p.hit(action('full'));await wait(190);
  await pose(p,'split-full',4);
  const overlaps=await p.evaluate(()=>{
    const rect=document.querySelector('.pp-world').getBoundingClientRect();
    return [...document.querySelectorAll('[data-drive]')].some(o=>{
      const r=o.getBoundingClientRect();return r.width&&r.top<rect.bottom;
    });
  });
  assert(!overlaps,'reserve room below other drivers for the split controls');
  await p.hit(action('split'));await wait(190);await pose(p,'single',1,false);
  await p.keyboard.down('KeyW');await wait(844);
  await p.hit(action('split'));await wait(190);await pose(p,'split-resume',4);
  await p.hit(action('full'));await wait(170);
  assert(await p.locator('[data-drive=gas].down').count(),'held pedal survives layout changes');
  await pose(p,'exit-full',4,false);
  await p.keyboard.up('KeyW');
  assert(sent.length>15,'missing live drive inputs');
  assert(sent.every(x=>x.assist===undefined));
  assert(sent.some(x=>x.s===-1&&x.g)&&sent.some(x=>x.s===1&&x.g));
  assert(sent.some(x=>x.release&&!x.g&&!x.s));
  console.log('drive inputs',sent.length,'events',events.length,'walls',events.filter(e=>e==='wall').length);
  fs.writeFileSync(path.join(out,'kart-controls.json'),JSON.stringify({rows,sent:sent.length,events},null,2));
  await p.send('back_to_lobby');await p.waitForSelector('.lobby-hero');
  await p.dispose();
}
run(play,{args:process.env.FLAT?['--disable-webgl']:['--enable-unsafe-swiftshader']}).catch(failure);
