'use strict';
const {run,seat,wait,assert,out,failure}=require('./play_local.cjs');
const fs=require('node:fs'),path=require('node:path');
const {driver}=require('./kart_driver.cjs');
const rows=[],errors=[];
async function driven(t,m,read){
  const g=await t.g();
  const pilot=await driver(m,g.seed,false,g.roster[0]);
  let last=-1,turn,total=0,n=0;
  const start=Date.now();
  while(Date.now()-start<14000){
    const f=read();
    if(!f||f.seq===last){await wait(12);continue}
    last=f.seq;
    if(f.time>=4720)break;
    const d=pilot.steer(f.cars[0]);
    if(f.phase==='race'){
      total+=d.s*1.45;
      const next=total<-.51?'KeyA':total>.51?'KeyD':null;
      if(next)total+=next==='KeyA'?1:-1;
      total=Math.min(1,Math.max(-1,total));
      if(turn!==next){
        if(turn)await t.keyboard.up(turn);
        if(next){await t.keyboard.down(next);n++}
        turn=next;
      }
    }
    await wait(9);
  }
  if(turn)await t.keyboard.up(turn);
  const k=pilot.unpack(read().cars[0]);
  assert(n&&k.speed>13&&!k.falling&&!k.offroad,m+' should stay on road');
  return {inputs:n,speed:k.speed};
}
async function play(browser){
  const tracks=process.argv.slice(2).length?process.argv.slice(2):['kiln','islet','glen','prism','neon','sprue','ember'];
  for(const [index,m] of tracks.entries()){
    const device=process.env.DEVICE||['desktop','phone','side','small','narrow','tablet'][index%6];
    const t=await seat(browser,device,index,{dpr:process.env.HD?2:1});
    t.on('console',msg=>{
      if(msg.type()==='error')errors.push([m,msg.text().replace(/https?:\/\/\S+/g,'…').slice(0,400)]);
    });
    let last;
    t.on('websocket',ws=>ws.on('framereceived',e=>{
      try{const m=JSON.parse(e.payload);if(m.type==='pit_frame')last=m}catch{}
    }));
    await t.open('pitparty');
    await t.send('set_options',{map:m});
    await t.until(k=>Hub.getState().game.options.map===k,m);
    await t.send('garage',{charId:['socket','fern','moth','jaira','kelzo','rex','plug'][index%7]});
    await wait(420);
    await t.snap(m+'-lobby',true);
    await t.hit('.launch-btn');
    await t.waitForSelector('.pp-world[data-engine]',{timeout:18000});
    const engine=await t.getAttribute('.pp-world[data-engine]','data-engine');
    assert.equal(engine,process.env.FLAT?'2d':'3d');
    await wait(400);
    await t.snap(m+'-grid');
    await t.evaluate(()=>{
      const samples=window.qFrames=[];
      requestAnimationFrame(function loop(time){samples.push(time);if(samples.length<480)requestAnimationFrame(loop)});
    });
    await t.keyboard.down('KeyW');
    const steering=process.env.KEYS?await driven(t,m,()=>last):await wait(4140);
    await t.keyboard.up('KeyW');
    await t.snap(m+'-race');
    const size=await t.evaluate(()=>{
      const el=document.querySelector('.pp-road'),r=el.getBoundingClientRect(),times=qFrames;
      const ok=document.querySelector('.pp-controls');
      return [r.width,r.height,ok.getBoundingClientRect().bottom-innerHeight,Math.round(1000*(times.length-1)/(times.at(-1)-times[0]))];
    });
    await t.hit('[data-do=full]');
    await wait(440);
    await t.snap(m+'-full');
    const row={m,device,engine,size,steering};
    rows.push(row);console.log('map',row);
    assert(size[0]>=276 && size[1]>=160 && size[2]<=1,'controller offscreen');
    await t.send('back_to_lobby');await t.waitForSelector('.lobby-hero');await t.dispose();
  }
  fs.writeFileSync(path.join(out,'kart.json'),JSON.stringify({rows,errors},null,2));
  assert.deepEqual(errors,[]);
}
run(play,{args:process.env.FLAT?['--disable-webgl']:['--enable-unsafe-swiftshader']}).catch(failure);
