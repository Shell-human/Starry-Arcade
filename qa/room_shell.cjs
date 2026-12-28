/* Loopback only. Playwright Core, sharp, jsqr, and the selected browser. */
'use strict';
const pw=require('playwright-core'),jsQR=require('jsqr'),sharp=require('sharp');
const engine=process.env.BROWSER||'chromium';
const assert=require('node:assert/strict'), fs=require('fs'), path=require('path');
const host=process.env.HOST||'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname,'127.0.0.1');
const out=process.env.OUT||'qa-results/rooms';
fs.mkdirSync(out,{recursive:true});
const errors=[];
const touch={width:390,height:844}, desk={width:1366,height:890};
const snap=async(p,id)=>{
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow in '+id);
  await p.screenshot({path:path.join(out,id+'.jpg'),quality:91,animations:'disabled'});
};
async function page(b,v,game='',blocked=false){
  const phone=v.width<900;
  const p=await b.newPage({viewport:v,isMobile:phone&&engine!=='firefox',hasTouch:phone,deviceScaleFactor:1});
  p.setDefaultTimeout(5500);
  p.on('dialog',d=>d.accept());
  p.on('pageerror',e=>errors.push(e.stack.slice(0,700)));
  await p.route('**/*',r=>{
    if(new URL(r.request().url()).origin===host)return r.continue();
    errors.push('External request');return r.abort();
  });
  await p.addInitScript(block=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>window.copied=s},configurable:true});
    if(block)Object.defineProperty(window,'localStorage',{get(){throw new Error('Blocked by private browser')}});
  },blocked);
  await p.goto(host+'/'+game);
  p.hit=s=>phone?p.tap(s):p.click(s);
  p.code=()=>p.evaluate(()=>Hub.getState()?.code);
  p.wait=(f,a)=>p.waitForFunction(f,a);
  p.room=()=>p.wait(()=>Hub.getState()?.players.find(p=>p.id===Hub.getState().you)?.connected&&document.querySelector('.lobby-hero'));
  p.home=()=>p.waitForSelector('#home-name');
  return p;
}
async function library(b){
  for(const v of [touch,desk,{width:320,height:620},{width:844,height:390}]){
    const p=await page(b,v,'#game-connect4',v.width===320);
    const w=String(v.width);
    await p.home();
    assert.equal(await p.evaluate(()=>document.activeElement?.dataset.game),'connect4');
    assert.equal(await p.locator('.launch').count(),43);
    assert.deepEqual(await p.evaluate(()=>Lounge.all().filter(g=>Playbook[g.key]?.length!==4).map(g=>g.key)),[]);
    await p.evaluate(()=>scrollTo(0,0));
    await snap(p,'hall-'+w);
    await p.hit('.pref-open');
    await p.hit('[data-hall-sound]');
    await p.fill('#hall-volume','36');
    assert.deepEqual(await p.evaluate(()=>[HallSound.volume,HallSound.muted]),[36,false]);
    await p.hit('.motion-choice');
    assert(await p.evaluate(()=>RoomUI.reduced()));
    await snap(p,'preferences-'+w);
    await p.hit('.sheet-x');
    await p.fill('#lookup','wzq');
    assert.equal(await p.locator('.launch').count(),1);
    await p.hit('.star-btn');
    await p.hit('[data-cat=stars]');
    assert.equal(await p.locator('.launch').count(),1);
    await p.hit('.tile-guide');
    await snap(p,'guide-'+w);
    await p.keyboard.press('Escape');
    await p.hit('#found button');
    await p.selectOption('#party-size','5');
    await p.hit('[data-cat=arcade]');
    const bad=await p.evaluate(()=>[...document.querySelectorAll('.launch')].filter(el=>Lounge.find(el.dataset.game).max<5).length);
    assert.equal(bad,0);
    await p.hit('.dice-pick');
    const first=await p.textContent('.book-top h2');
    await p.hit('.book-buttons .sec');
    assert.notEqual(first,await p.textContent('.book-top h2'));
    await p.hit('.book-buttons .teal');
    await p.fill('#m-name','米白');await p.hit('.create-box [type=submit]');await p.room();
    await snap(p,'recommend-'+w);
    await p.hit('.room-home');await p.home();
    await p.waitForSelector('.recent-games');
    await snap(p,'recent-'+w);
    await p.hit('.resume-bar .teal');await p.room();
    await p.goBack();await p.home();
    await p.hit('.recent-games>button');
    assert.equal(await p.locator('.recent-games').count(),0);
    await p.close();
    console.log('PASS catalog, saved settings, random, recent and rejoin',w);
  }
}
async function peers(b){
  const d=await page(b,desk),m=await page(b,touch);
  await d.fill('#home-name','白露');
  await d.hit('[data-game=connect4]');
  await d.room();
  const code=await d.code();
  await d.hit('.room-invite');
  await d.waitForSelector('#invite-qr svg');
  const screen=await d.locator('#invite-qr').screenshot();
  const {data,info}=await sharp(screen).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const link=jsQR(new Uint8ClampedArray(data),info.width,info.height);
  assert(link);assert.equal(link.data,host+'/?join='+code);
  await snap(d,'invite-desktop');
  await d.hit('.invite-card .teal');
  assert.equal(await d.evaluate(()=>window.copied),link.data);
  await d.hit('.sheet-x');
  const visit=await page(b,touch,'?join='+code);
  await visit.waitForSelector('.join-preview .game-art');
  assert.equal(await visit.textContent('.join-preview h2'),'四子棋');
  assert(await visit.locator('.room-availability').textContent().then(a=>a.includes('1 / 2')));
  await snap(visit,'join-preview');
  await m.fill('#home-name','临溪');
  await m.fill('#home-code','一起玩游戏呀！ '+link.data+' 来吗');
  assert.equal(await m.inputValue('#home-code'),code);
  await m.hit('.join-bar button');await m.room();
  assert.equal(await m.code(),code);
  await m.hit('.ready-seat');
  await d.wait(()=>Hub.getState().players.at(-1)?.ready);
  await snap(m,'ready-phone');
  await visit.reload();await visit.waitForFunction(()=>document.querySelector('.room-availability')?.textContent.includes('已满'));
  await visit.close();
  await d.hit('.launch-btn');
  await m.waitForSelector('.c4-col');
  await d.fill('#chat-inp','轮到你啦 <3');
  await d.hit('.chat-form button');
  await m.waitForSelector('#room-unread');
  await snap(m,'chat-alert');
  await m.hit('.room-chat');
  assert.match(await m.textContent('#chat-box'),/轮到你啦 <3/);
  await m.fill('#chat-inp','收到！');await m.hit('.chat-form button');
  await d.wait(()=>document.querySelector('#chat-box').textContent.includes('收到！'));
  await snap(m,'drawer-phone');
  await m.hit('.sheet-x');
  await m.waitForSelector('#room-unread',{state:'hidden'});
  for(let i=0;i<4;i++){
    const next=await d.evaluate(()=>Hub.getState().game.cur_pid===Hub.getState().you);
    const a=next?d:m;
    await a.hit('.c4-col:nth-child('+(i+1)+')');
    for(const p of [m,d])await p.wait(n=>Hub.getState().game.move_count===n,i+1);
  }
  await m.reload();await m.waitForSelector('#room-bar');
  await m.wait(()=>Hub.getState()?.game?.move_count===4);
  assert.equal(await m.code(),code);
  await snap(m,'resume-game');
  await d.hit('.room-back');await d.room();await m.room();
  await d.hit('.seat-edit');await d.hit('.seat-ops .teal');
  await m.wait(()=>Hub.getState().host_id===Hub.getState().you);
  await m.hit('.room-more');await snap(m,'more-phone');
  await m.hit('.room-tool:has-text("换游戏")');
  await m.fill('#sw-query','scmj');
  await m.check('#sw-now');
  await snap(m,'switch-phone');
  await m.hit('.sw-item');
  await d.wait(()=>Hub.getState().game_id==='mahjong');
  assert.equal(await m.code(),code);
  await d.hit('.room-more');await d.hit('.room-tool:has-text("离开并让座")');await d.home();
  await m.wait(()=>Hub.getState().players.length===1);
  await m.hit('.ai-fill');
  await m.wait(()=>Hub.getState().players.length===4);
  await snap(m,'ai-ready');
  await m.hit('.launch-btn');await m.wait(()=>Hub.getState().game.phase!=='lobby');
  await m.hit('.room-help');await snap(m,'guide-game');
  await m.hit('.sheet-x');
  await m.hit('.room-more');await m.hit('.room-tool:has-text("回准备区")');await m.room();
  assert.equal(await m.code(),code);
  console.log('PASS independent phones, QR decoded, paste, full room, readiness, chat, moves, resume, handoff, seat release, switches, AI and launch');
  await Promise.all([d.close(),m.close()]);
}
(async()=>{
 const b=await pw[engine].launch(engine==='chromium'?{channel:'chrome',args:['--enable-unsafe-swiftshader']}:{});
 try{
   if(!process.argv.includes('peers'))await library(b);
   if(!process.argv.includes('library'))await peers(b);
   assert.deepEqual(errors,[]);
 }catch(e){
   for(const [i,p] of b.contexts().flatMap(c=>c.pages()).entries()){
     await p.screenshot({path:path.join(out,'failure-'+i+'.jpg'),quality:86}).catch(()=>{});
   }
   console.log(errors);throw e;
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
