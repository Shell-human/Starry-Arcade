(async function(){
'use strict';
// Chromium only visits the local test app. Wrap Hub.sfx to record actual renderer
// calls without synthesising any action, network frame or game state.
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs');
const host=process.env.HOST||'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname,'127.0.0.1');
const sleep=t=>new Promise(r=>setTimeout(r,t));
const output=process.env.OUT||'qa-results';fs.mkdirSync(output,{recursive:true});
const games=['tetris','tank','snake','bomberman','artillery','icepop','billiards','hex','drones','pitparty','webracing','webtennis','websoccer'];
const jobs=process.argv.slice(2).length?process.argv.slice(2):games;
const b=await chromium.launch({channel:'chrome',args:['--no-first-run','--disable-background-networking','--disable-sync','--disable-component-update','--host-resolver-rules=MAP localhost 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--autoplay-policy=user-gesture-required','--enable-unsafe-swiftshader']});
async function play(game){
 const pages=[],report={game,inputs:[],triggers:[],errors:[]},path=output+'/sfx_arcade_'+game+'.json';
 const pair=['artillery','hex','bomberman','tank','snake','billiards'].includes(game);
 const mobile=['tetris','bomberman','icepop','drones','webtennis','billiards'].includes(game);
 const add=async(i,phone)=>{
   const p=await b.newPage({isMobile:phone,hasTouch:phone,viewport:phone?{width:390,height:844}:{width:1360,height:900}});
   p.phone=phone;pages.push(p);p.setDefaultTimeout(7500);
   p.on('dialog',d=>d.accept());
   p.on('pageerror',e=>report.errors.push(e.message));
   await p.route('**/*',route=>new URL(route.request().url()).origin===host?route.continue():route.abort());
   p.on('websocket',ws=>{
     assert.equal(new URL(ws.url()).hostname,'127.0.0.1');
     ws.on('framesent',({payload})=>{
       const msg=JSON.parse(payload);
       if(msg.type==='action')report.inputs.push([i,msg.action]);
       if(msg.type==='raw'&&msg.data?.type){
         const action=msg.data.type+(msg.data.mask!=null?':'+msg.data.mask:'');
         if(report.inputs.length<90 && report.inputs.at(-1)?.[1]!==action)report.inputs.push([i,action]);
       }
     });
   });
   p.act=(sel,opt={})=>phone?p.tap(sel,opt):p.click(sel,opt);
   p.get=()=>p.evaluate(()=>Hub.getState());
   p.waitCue=(type,timeout=5000)=>p.waitForFunction(type=>window.called.some(x=>x[1]===type),type,{timeout});
   p.cues=()=>p.evaluate(()=>window.called);
   p.point=async(sel,x,y)=>{
     const l=p.locator(sel);await l.scrollIntoViewIfNeeded();
     const r=await l.boundingBox();
     await p.act(sel,{position:{x:r.width*x,y:r.height*y}});
   };
   await p.goto(host);
   await p.waitForSelector('#home-name');
   await p.evaluate(()=>{
     const orig=Hub.sfx;
     window.called=[];window.started=[];
     let active=null;
     const start=AudioBufferSourceNode.prototype.start;
     AudioBufferSourceNode.prototype.start=function(...args){
       const result=start.apply(this,args);
       if(active&&this.buffer?.length>1&&this.buffer.getChannelData(0).some(x=>Math.abs(x)>.001))
         window.started.push([active,this.buffer.length]);
       return result;
     };
     Hub.sfx=function(type,...rest){
       // Ignore room-level start/end UI tones. The caller behind the shared
       // cue limiter now lives in one of the separate renderer bundles.
       const source=(new Error().stack||'').match(/\/ui\/(?!lounge\.)[a-z-]+\.js|\/static\/js\/g_\w+\.js/);
       if(source)window.called.push([Math.round(performance.now()),type,source[0]]);
       active=source?type:null;
       try{return orig.call(this,type,...rest)}finally{active=null}
     };
   });
   await p.fill('#home-name',i?'银耳':'槐花');
   if(i===0){
     await p.act(`[data-game="${game}"]`);
     if(await p.locator('#m-name').count())await p.act('#modal-root button[type=submit]');
   }else{
     await p.fill('#home-code',(await pages[0].get()).code);
     await p.act('.join-bar button');
   }
   await p.waitForSelector('.lobby-hero');
   return p;
 };
 try{
   const d=await add(0,mobile);
   const q=pair?await add(1,!mobile):null;
   if(pair)await d.waitForFunction(()=>Hub.getState().players.length===2);
   await d.act('.launch-btn');
   for(const p of pages)await p.waitForFunction(()=>Hub.getState().game.phase!=='lobby');
   await sleep(310);
   if(game==='tetris'){
     for(const sel of ['left','cw','hold']){await d.act('#tb-'+sel);await sleep(150);}
     assert(await d.locator('#tb-hold').isDisabled());
     const b=await d.locator('#tb-hold').boundingBox();
     await d.touchscreen.tap(b.x+b.width/2,b.y+b.height/2);await sleep(150);
     await d.act('#tb-drop');await sleep(150);
     const sounds=(await d.cues()).map(c=>c[1]);
     assert.equal(sounds.filter(c=>c==='flip').length,1);
     for(const key of ['move','rotate','drop'])assert(sounds.includes(key),key);
   }else if(game==='bomberman'){
     await d.act('#bm-bomb-btn');await d.waitCue('bubble');
     await d.act('#bm-skill-btn');await d.waitCue('good');await d.waitCue('splash');
     await q.waitCue('splash');
   }else if(game==='snake'){
     await d.keyboard.down('Space');await sleep(650);await d.keyboard.up('Space');
     await d.waitCue('boost');
     assert.equal((await d.cues()).filter(x=>x[1]==='boost').length,1);
   }else if(game==='tank'){
     await d.keyboard.down('Space');await sleep(1250);await d.keyboard.up('Space');
     await d.waitCue('shot');await q.waitCue('shoot');await q.act('#tk-fire-btn');await q.waitCue('shot');
   }else if(game==='artillery'){
     for(let i=0;i<2;i++){
       const st=await d.get(),actor=st.you===st.game.cur_pid?d:q;
       if(i===0)await actor.act('.art-ammo button[data-ammo=triple]');
       await actor.locator('#art-p-rng').press('Home'); // Keep both rounds within the field.
       await actor.act('.art-fire button.teal');
       await d.waitForFunction(n=>Hub.getState().game.shot_seq>=n,i+1);
       await sleep(1830);
     }
     for(const p of pages){
       let cues=(await p.cues()).map(c=>c[1]);
       assert.equal(cues.filter(c=>c==='cannon').length,2);assert(cues.includes('boom')&&cues.includes('impact'));
     }
   }else if(game==='icepop'){
     await d.act('[data-swap]');
     await sleep(230);
     for(const x of [.95,.46,.33,.68,.21,.54,.76]){
       if((await d.get()).game.phase!=='playing')break;
       await d.point('.av-ice canvas',x,.76);await sleep(745);
     }
     await d.waitCue('bubble');await d.waitCue('bounce');
   }else if(game==='hex'){
     const s=await d.get(), [first,second]=s.game.seats[0]===s.you?[d,q]:[q,d];
     await first.act('[data-cell="1"]');await second.waitCue('stoneDark');
     await second.act('[data-swap]');await first.waitCue('flip');
     await first.act('[data-cell="2"]');await second.waitCue('stoneLight');await second.act('[data-end]');
     await first.waitForSelector('[data-prev]');const before=(await first.cues()).length;
     await first.act('[data-prev]');await first.act('[data-next]');await sleep(200);
     assert.equal((await first.cues()).length,before);report.reviewSilent=true;
   }else if(game==='billiards'){
     const s=await d.get(), [first,second]=s.game.seats[0]===s.you?[d,q]:[q,d];
     await first.locator('.cue-set input').press('End'); // 100% straight break sinks the 2.
     await first.act('[data-hit]');await first.waitCue('cue');await first.waitCue('impact');
     await second.waitCue('cue');await second.waitCue('impact');
     await first.waitCue('pocket');await second.waitCue('pocket');
     await first.waitForFunction(()=>!Hub.getState().game.moving,null,{timeout:10500});
     for(const p of pages)assert.equal((await p.cues()).filter(x=>x[1]==='cue').length,1);
   }else if(game==='drones'){
     await d.waitForSelector('[data-order][data-tip=""]');
     await d.act('[data-order][data-tip=""]');await sleep(360);
     // Local camera starts over a different HQ on each random map. Switch
     // to the atlas to target open ground or the middle relay, not a unit.
     await d.act('[data-dcmd=atlas]:visible');await sleep(120);
     await d.point('.bd-view .dr-field',.5,.5);
     await d.waitCue('select');await d.waitCue('move');await sleep(4500);
     assert(report.inputs.some(([,a])=>a==='cmd'),'no troop command sent');
   }else if(game==='pitparty'){
     await d.keyboard.down('KeyW');await d.waitCue('launch',15500);await sleep(800);
     await d.keyboard.down('ShiftLeft');await d.keyboard.down('ArrowLeft');await sleep(880);
     await d.keyboard.up('ArrowLeft');await d.keyboard.up('ShiftLeft');await d.keyboard.up('KeyW');await sleep(1000);
   }else if(game==='webracing'){
     await d.keyboard.down('KeyW');await d.waitCue('launch',10500);
     await sleep(730);await d.keyboard.down('ArrowLeft');await sleep(900);
     await d.keyboard.up('ArrowLeft');await d.keyboard.up('KeyW');await sleep(1200);
   }else if(game==='websoccer'){
     await d.waitCue('whistle',7200);
     for(let i=0;i<5;i++){await d.keyboard.press('Space',{delay:140});await sleep(530);}
     await d.waitCue('kick',6700);
   }else if(game==='webtennis'){
     for(let i=0;i<8;i++){
       await d.act('[data-sp=act1]');await sleep(300);
       if((await d.cues()).some(x=>x[1]==='racket'))break;
     }
     await d.waitCue('racket');await sleep(3850);
   }
   assert.deepEqual(report.errors,[]);
   assert(await d.evaluate(()=>window.started.length>0),'no renderer-generated sound buffer started');
 }catch(e){
   report.failure=e.message;console.log('FAIL',game,e.message.slice(0,150));process.exitCode=1;
 }finally{
   for(const p of pages){
     report.triggers.push({device:p.phone?'touch':'desktop',cues:await p.cues().catch(()=>[]),started:await p.evaluate(()=>window.started).catch(()=>[])});
     await p.close();
   }
   fs.writeFileSync(path,JSON.stringify(report,null,2));
   console.log(game,report.triggers.map(p=>p.cues.map(t=>t[1]).join(' ')).join(' | '),report.errors);
 }
}
try{
 for(let i=0;i<jobs.length;i+=3)await Promise.all(jobs.slice(i,i+3).map(play));
}finally{await b.close();}
})();
