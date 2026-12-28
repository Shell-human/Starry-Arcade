// Only creates temporary local rooms. Use a real Chrome installation.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict');
const host=process.env.HOST||'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname,'127.0.0.1');
const wait=ms=>new Promise(r=>setTimeout(r,ms)),errors=[];
function monitor(){
  window.logAudio={events:[],peak:0};
  const connect=AudioNode.prototype.connect;
  AudioNode.prototype.connect=function(dst,...rest){
    const result=connect.call(this,dst,...rest);
    if(this instanceof DynamicsCompressorNode&&dst===this.context.destination){
      window.bus=this.context;
      // Sample the output after the mute gain and compressor. No microphone.
      const meter=this.context.createAnalyser();
      meter.fftSize=4096;
      connect.call(this,meter);
      const samples=new Float32Array(meter.fftSize);
      setInterval(()=>{
        meter.getFloatTimeDomainData(samples);
        let max=logAudio.peak;
        for(const v of samples)if(Math.abs(v)>max)max=Math.abs(v);
        logAudio.peak=max;
      },17);
    }
    return result;
  };
  const start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){
    const result=start.apply(this,args);
    if(this.buffer?.length>1)logAudio.events.push(window.cue??(this.buffer.length===HallSoundBank.render("enable").length?"enable":"untagged"));
    return result;
  };
}
async function install(p){
  await p.waitForFunction(()=>window.HallSound);
  await p.evaluate(()=>{
    const play=HallSound.play;
    HallSound.play=id=>{window.cue=id;play(id)};
  });
}
async function newPage(b,phone,code){
  const p=await b.newPage({viewport:phone?{width:375,height:812}:{width:1366,height:900},
    isMobile:phone,hasTouch:phone,reducedMotion:phone?'reduce':'no-preference'});
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
  p.setDefaultTimeout(5600);
  await p.route('**/*',r=>new URL(r.request().url()).origin===host?r.continue():r.abort());
  await p.addInitScript(monitor);
  await p.goto(host);
  await install(p);
  p.hit=sel=>phone?p.tap(sel):p.click(sel);
  p.xy=async(sel,x,y,w,h)=>{
    const cv=p.locator(sel);
    await cv.scrollIntoViewIfNeeded();
    const box=await cv.boundingBox();
    const a=box.x+x*box.width/w,z=box.y+y*box.height/h;
    if(phone)await p.touchscreen.tap(a,z);else await p.mouse.click(a,z);
  };
  p.place=(r,c)=>p.xy('#gomoku-cv',34+c*452/14,34+r*452/14,520,520);
  p.get=()=>p.evaluate(()=>logAudio);
  p.reset=()=>p.evaluate(()=>{logAudio={events:[],peak:0}});
  await p.fill('#home-name',phone?'试音乙':'试音甲');
  if(code){await p.fill('#home-code',code);await p.hit('.join-bar button')}
  else{
    await p.hit('[data-game=gomoku]');
    if(await p.locator('#m-name').count())await p.hit('#modal-root button[type=submit]');
  }
  await p.waitForSelector('.lobby-hero');
  return p;
}
async function test(b){
  const p=await newPage(b,false),q=await newPage(b,true,await p.evaluate(()=>Hub.getState().code));
  const both=fn=>Promise.all([p,q].map(fn));
  const until=(fn,arg)=>both(t=>t.waitForFunction(fn,arg));
  const turn=async()=>(await p.evaluate(()=>Hub.getState().game.cur_pid===Hub.getState().you))?p:q;
  const moves=n=>until(n=>Hub.getState()?.game.move_count===n,n);
  const reset=()=>both(t=>t.reset());
  const read=()=>both(t=>t.get());
  const check=async(a,z=a)=>{
    const stats=await read();
    assert.deepEqual(stats.map(s=>s.events),[a,z]);
    return stats;
  };
  await until(()=>Hub.getState().players.length===2);
  await p.hit('.launch-btn');
  await moves(0);
  await wait(460);
  await check(['start']);
  await reset();
  await (await turn()).place(7,5);
  await moves(1);await wait(330);
  const wave=await check(['stoneDark']);
  console.log('Black stone peaks, desktop + mobile',wave.map(s=>s.peak));
  for(const s of wave)assert(s.peak>.02&&s.peak<1);
  await reset();
  await (await turn()).place(7,5);
  await both(t=>t.evaluate(()=>{const s=Hub.getState();GameRenderers.board.render(document.querySelector('#game-stage'),s,s.host_id===s.you)}));
  await wait(120);await check([]);
  await p.hit('[data-hall-sound]');
  await wait(180);await reset();
  await (await turn()).place(8,5);
  await moves(2);await wait(330);
  const muted=await check([],['stoneLight']);
  console.log('White stone peaks, muted desktop + mobile',muted.map(s=>s.peak));
  assert.equal(muted[0].peak,0);assert(muted[1].peak>.02);
  await p.reload();await install(p);await p.waitForSelector('#room-bar');await moves(2);
  await p.waitForSelector('[data-hall-sound][aria-label="打开音效"]');
  await wait(150);assert.deepEqual((await p.get()).events,[]);
  await p.hit('[data-hall-sound]');await wait(350);
  assert.deepEqual((await p.get()).events,['enable']);
  await reset();
  await q.hit('button:has-text("悔棋")');await moves(1);await check([]);
  console.log('Occupied cell, redraw, reload, saved mute, enable and undo OK');
  for(let round=1;round<=2;round++){
    if(round>1){
      await p.hit('button:has-text("再来一局")');await moves(0);await wait(380);await reset();
    }
    const expected=[];
    for(let i=round===1?1:0;i<9;i++){
      const t=await turn();
      await t.place(7+i%2,5+Math.floor(i/2));
      await moves(i+1);expected.push(i%2?'stoneLight':'stoneDark');
      await wait(70);
    }
    await until(()=>Hub.getState().game.phase==='ended');
    for(const t of [p,q]){
      const s=await t.get();
      assert.deepEqual(s.events.filter(e=>e.startsWith('stone')),expected);
      assert.deepEqual(s.events.filter(e=>!e.startsWith('stone')),[await t.evaluate(()=>Hub.getState().game.winner.id===Hub.getState().you)?'win':'end']);
    }
    console.log('Gomoku round',round,'both seats verified');
    await reset();await p.hit('button[data-skip="-1"]');await check([]);
    await p.hit('[data-play]');await wait(850);await check(['stoneDark'],[]);
  }
  for(const key of ['connect4','othello','xiangqi','battleship','minesweeper']){
    await p.evaluate(k=>Hub.doSwitch(k),key);
    await until(k=>Lounge.keyFor(Hub.getState())===k&&Hub.getState().game.phase==='lobby',key);
    await reset();await p.hit('.launch-btn');await until(()=>Hub.getState().game.phase!=='lobby');
    await wait(360);await check(['start']);await reset();
    if(key==='battleship'){
      for(const t of [p,q])await t.hit('button:has-text("确认布舰")');
      await until(()=>Hub.getState().game.phase==='playing');await reset();
    }
    const t=await turn();
    if(key==='xiangqi'){
      const [flip,[r,c,R,C]]=await t.evaluate(()=>{const g=Hub.getState().game;return [g.my_side===1,g.legal_moves.find(m=>g.board[m[2]][m[3]]==='.')];});
      for(const [y,x] of [[r,c],[R,C]])await t.xy('#xq-cv',46+(flip?8-x:x)*46,48+(flip?9-y:y)*46,460,510);
    }else if(key==='minesweeper'){
      await q.hit('.ms-cell[data-r="4"][data-c="4"]');
      await until(()=>logAudio.events.length>0);
      const kind=(await p.get()).events[0];assert(['uncover','spread'].includes(kind));await check([kind]);
      await reset();await p.click('.ms-cell[data-value="-1"]',{button:'right'});await until(()=>logAudio.events.length>0);await check(['flag']);
      console.log(key,kind,'flag OK');continue;
    }else await t.hit(({connect4:'.c4-col:enabled',othello:'.ot-cell:enabled',battleship:'.bs-cell.shootable'})[key]);
    await moves(1);await wait(100);
    const e=(await p.get()).events.at(-1);
    assert(({connect4:['drop'],othello:['flip'],xiangqi:['wood'],battleship:['splash','boom','impact']})[key].includes(e),key+' '+e);
    await check(t===p&&key==='xiangqi'?['select',e]:[e],t===q&&key==='xiangqi'?['select',e]:[e]);
    console.log(key,e,'OK');
  }
  await both(t=>t.close());
  const ai=await newPage(b,false);
  await ai.hit('.lobby-actions button:has-text("添加 AI")');await ai.hit('.launch-btn');
  await ai.waitForFunction(()=>Hub.getState().game.cur_pid===Hub.getState().you);
  const n=await ai.evaluate(()=>Hub.getState().game.move_count);
  await ai.reset();await ai.focus('#gomoku-cv');
  for(const key of ['ArrowRight','ArrowRight','Enter'])await ai.keyboard.press(key);
  await ai.waitForFunction(n=>Hub.getState().game.move_count===n+2,n);
  assert.deepEqual((await ai.get()).events,n?['stoneLight','stoneDark']:['stoneDark','stoneLight']);
  console.log('Keyboard and AI reply OK');assert.deepEqual(errors,[]);
}
(async()=>{
  const b=await chromium.launch({channel:'chrome',args:['--autoplay-policy=user-gesture-required']});
  try{await test(b);console.log('PASS 6 board games')}finally{await b.close()}
})().catch(e=>{console.error(e.message,e.stack?.split('\n').filter(x=>x.includes('sfx_boards.cjs')).join('\n'),errors);process.exitCode=1});
