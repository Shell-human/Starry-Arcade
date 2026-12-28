// Shared QA driver. Uses the normal create/join UI with independent browser
// profiles. Restricted to loopback, including all HTTP requests and assets.
'use strict';
const pw=require('playwright-core');
const engine=process.env.BROWSER||'chromium';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const host=process.env.HOST||'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname,'127.0.0.1');
const out=process.env.OUT||path.join(process.cwd(),'qa-results');
fs.mkdirSync(out,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const dims={desktop:[1366,850],phone:[390,844],small:[320,640],side:[844,390],narrow:[667,375],tablet:[820,1180]};
const errors=[];
const point=async(locator,fx=.5,fy=.5)=>{
  await locator.scrollIntoViewIfNeeded({timeout:3000});
  const b=await locator.boundingBox();
  assert(b&&b.width>1&&b.height>1,'empty touch target');
  return [b.x+fx*b.width,b.y+fy*b.height];
};
const english=process.env.UI_LANG==='en';
const names=english?['Sky','Polaris','Breeze','Reef','Ember','June','Cloud','Orange','Dawn','Jet','Ivy','March']:['小麦','北极星','南风','墨鱼','星光','夏天','云舟','橙子','小灰','一路','阿久','三月'];
async function seat(browser,device,index=0,opts={}){
  const phone=device!=='desktop';
  const [width,height]=dims[device];
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:phone,isMobile:phone&&engine!=='firefox',
    deviceScaleFactor:opts.dpr||1,locale:'zh-CN',reducedMotion:opts.reduce?'reduce':'no-preference'});
  const p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(device+' '+e.message.slice(0,200)));
  p.on('dialog',d=>d.accept());
  await p.route('**/*',r=>['data:','blob:'].includes(new URL(r.request().url()).protocol)||new URL(r.request().url()).origin===host?r.continue():r.abort());
  p.setDefaultTimeout(+process.env.TEST_TIMEOUT||6500);
  p.device=device;p.phone=phone;
  // Pinch, pressure and low-level multi-pointer scripts use Chromium. The
  // other suites use ordinary tap / click / key events across all engines.
  p.cd=engine==='chromium'?await ctx.newCDPSession(p):null;
  p.hit=async (sel,opts={})=>{
    const item=typeof sel==='string'?p.locator(sel).first():sel;
    return phone?item.tap(opts):item.click(opts)
  };
  p.until=(fn,args,timeout)=>p.waitForFunction(fn,args,{timeout});
  p.state=()=>p.evaluate(()=>Hub.getState());
  p.g=()=>p.evaluate(()=>Hub.getState().game);
  p.send=(name,payload={})=>p.evaluate(([method,packet])=>Hub.sendAction(method,packet),[name,payload]);
  p.orient=async layout=>{
    const [width,height]=dims[layout];
    p.device=layout;await p.setViewportSize({width,height});await wait(140);
  };
  p.pos=(sel,fx,fy)=>point(typeof sel==='string'?p.locator(sel).first():sel,fx,fy);
  p.at=([x,y])=>phone?p.touchscreen.tap(x,y):p.mouse.click(x,y);
  p.touch=(what,xy)=>p.cd.send('Input.dispatchTouchEvent',{type:'touch'+what,touchPoints:xy?[{x:xy[0],y:xy[1],id:1,radiusX:3,radiusY:3}]:[]});
  p.drag=async(from,to,beforeUp=()=>{},cancel=false)=>{
    if(phone)await p.touch('Start',from);
    else{await p.mouse.move(...from);await p.mouse.down()}
    for(const u of [.15,.35,.6,.82,1]){
      const xy=from.map((v,i)=>v*(1-u)+to[i]*u);
      if(phone)await p.touch('Move',xy);else await p.mouse.move(...xy);
    }
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    await beforeUp();
    if(phone)await p.touch(cancel?'Cancel':'End');else await p.mouse.up();
  };
  p.snap=async(label,full=false)=>{
    const metrics=await p.evaluate(()=>{
      const stage=document.querySelector('#game-stage');
      const b=stage?.getBoundingClientRect();
      return {dx:document.documentElement.scrollWidth-innerWidth,top:Math.round(b?.top||0),bottom:Math.round(b?.bottom||0),
        vh:innerHeight,width:innerWidth};
    });
    const file=path.join(out,label+'-'+p.device+'.jpg');
    await p.screenshot({path:file,quality:92,fullPage:full,timeout:4500});
    assert(metrics.dx<2,label+' horizontal overflow '+metrics.dx);
    return metrics;
  };
  p.go=async()=>{
    await p.goto(host+(english?'/?lang=en':''));await p.fill('#home-name',opts.name||names[index%names.length]);
  };
  p.open=async key=>{
    await p.hit('[data-game="'+key+'"]');
    if(key==='tools')return;
    if(await p.locator('#m-name').count())await p.hit('#modal-root button[type=submit]');
    await p.waitForSelector('.lobby-hero');
    await p.until(()=>Hub.getState().players[0].connected);
  };
  p.join=async code=>{
    await p.fill('#home-code',code);await p.hit('.join-bar button');
    await p.until(()=>Hub.getState()?.players.some(s=>s.id===Hub.getState().you&&s.connected));
  };
  p.dispose=async()=>ctx.close();
  await p.go();return p;
}
async function table(b,key,profiles,extra={}){
  const sides=[];
  for(const [i,k] of profiles.entries()){
    const t=await seat(b,k,i,extra[i]||{});
    if(!i)await t.open(key);
    else await t.join(await sides[0].evaluate(()=>Hub.getState().code));
    sides.push(t);
  }
  const p=sides[0],q=sides[1];
  const all=fn=>Promise.all(sides.map(fn));
  const until=(cond,arg,timeout)=>all(t=>t.until(cond,arg,timeout));
  await until(n=>Hub.getState().players.filter(p=>p.connected).length===n,sides.length);
  const ids=await all(t=>t.evaluate(()=>Hub.getState().you));
  const lookup=pid=>sides[ids.indexOf(pid)];
  const turn=async()=>lookup((await p.g()).cur_pid);
  const phase=x=>until(x=>Hub.getState().game.phase===x,x);
  const start=async()=>{
    if((await p.g()).phase==='lobby')await p.hit('.launch-btn');
    else await p.hit(english?'button:has-text("Play again")':'button:has-text("再来一局")');
    await until(()=>!['lobby','ended'].includes(Hub.getState().game.phase));
  };
  const change=async id=>{
    await p.evaluate(id=>Hub.doSwitch(id),id);
    await until(key=>Lounge.keyFor(Hub.getState())===key&&Hub.getState().game.phase==='lobby',id);
  };
  const stop=async()=>{
    if((await p.g()).phase!=='lobby'){await p.send('back_to_lobby');await phase('lobby')}
    await all(t=>t.dispose());
  };
  return {sides,p,q,all,until,turn,phase,lookup,start,change,stop};
}
async function run(main,options={}){
  const browser=await pw[engine].launch(engine==='chromium'?
    {channel:'chrome',args:['--autoplay-policy=user-gesture-required',...options.args||[]]}:{});
  try{
    await main(browser);
    assert.deepEqual(errors,[]);
  }catch(e){
    for(const [i,p] of browser.contexts().flatMap(c=>c.pages()).entries()){
      const state=await p.evaluate(()=>{const s=window.Hub?.getState();return s?[s.game_id,s.game?.phase,s.game?.move_count,document.querySelector('#toast')?.textContent.slice(0,65)]:[]}).catch(()=>[]);
      console.error('on failure',i,state);
      await p.screenshot({path:path.join(out,'failure-'+i+'.jpg'),quality:89,timeout:2600}).catch(()=>{});
    }
    throw e;
  }finally{await browser.close()}
}
function failure(e){
  const msg=String(e.stack||e).replace(/([?&]token=)[^&\s]+/ig,'$1…');
  console.error(msg.slice(0,1600),errors);process.exitCode=1;
}
module.exports={run,seat,table,wait,assert,point,out,host,failure,errors};
