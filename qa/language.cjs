/* Local end-to-end checks for preferences, invitations, mixed-language play,
 * replayable history, shared decks and recovery if a bundle is interrupted. */
'use strict';
const { run, seat, wait, assert, host, failure } = require('./play_local.cjs');

const english = async p => p.until(() => ArcadeLang.en && document.documentElement.lang === 'en' &&
  !document.querySelector('[data-language-button][aria-busy=true]'));
const chinese = async p => p.until(() => !ArcadeLang.en && document.documentElement.lang === 'zh-CN' &&
  !document.querySelector('[data-language-button][aria-busy=true]'));
async function flip(p, lang, room=false) {
  const button = room ? '.room-options [data-language-button]' : 'header [data-language-button]';
  if (room) await p.hit('.room-more');
  await p.hit(button);
  await (lang === 'en' ? english : chinese)(p);
  if (room) await p.hit('.room-options .sheet-x');
}
const misses=[];
async function check(p, step, selector='body') {
  await p.waitForSelector(selector);
  const result = await p.evaluate(sel=>{
    const root=document.querySelector(sel);
    const labels=[];
    const chinese=/[\u3400-\u9fff]/u;
    for(const el of [root,...root.querySelectorAll('*')]){
      if(el.closest('[data-i18n-skip],script,style,code,.chat-line:not(.sys),textarea')||
        !el.getClientRects().length)continue;
      for(const s of [...[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.data),
        ...['title','aria-label','alt','placeholder','data-legend','download'].map(k=>el.getAttribute(k))]){
        if (s && chinese.test(s)) labels.push(s.trim().slice(0,100));
      }
    }
    return {labels:[...new Set(labels)],dx:document.documentElement.scrollWidth-innerWidth};
  },selector);
  assert(result.dx<=1,step+' page width');
  if(result.labels.length)misses.push([step,...result.labels.slice(0,10)]);
}
async function ticket(p) {
  await p.hit('.room-title');
  await p.waitForSelector('#make-ticket:enabled');
  await check(p,'invite','.invite-card');
  const url=new URL(await p.inputValue('.invite-card textarea'));
  assert.equal(url.origin,host);
  assert.deepEqual([...url.searchParams.keys()],['join']);
  assert.equal(url.searchParams.get('join'),(await p.state()).code);
  await p.hit('#make-ticket');
  await p.waitForSelector('img.invite-image[src]');
  await check(p,'ticket','.ticket-view');
  assert.equal(await p.getAttribute('.save-ticket','download'),'Starry-connect4-invite.png');
  await p.snap('invite');
  await p.hit('.ticket-view .sheet-x');
  return url.href;
}
async function invite(browser,url) {
  const p=await seat(browser,'small',1,{name:'Leaf'});
  await p.goto(url);
  await english(p);
  await p.waitForSelector('.join-preview .game-art');
  await check(p,'join');
  assert.equal(await p.evaluate(()=>localStorage.getItem('starry.lang')),null);
  await p.fill('input[name=nick]','Leaf');
  await p.hit('.join-prompt [data-language-button]');
  await chinese(p);
  assert.equal(await p.inputValue('input[name=nick]'),'Leaf');
  await p.reload();
  await p.waitForSelector('.join-preview .game-art');
  await chinese(p);
  assert.equal(await p.textContent('.join-preview h2'),'四子棋');
  await p.fill('input[name=nick]','Leaf');
  await p.hit('.join-prompt [type=submit]');
  await p.waitForSelector('.lobby-hero');
  return p;
}
async function hostBrowser(browser){
  const p=await seat(browser,'desktop',0,{name:'Sky'});
  await p.goto(host+'/?lang=en#game-connect4');
  await p.waitForSelector('#home-name');
  await english(p);
  assert.equal(new URL(p.url()).hash,'#game-connect4');
  assert(!new URL(p.url()).searchParams.has('lang'));
  assert.equal(await p.locator('[data-game]').count(),43);
  await check(p,'home');
  await p.fill('#home-name','Sky');
  await p.fill('#home-code','TE');
  await p.fill('#lookup','Gomoku');
  assert.equal(await p.locator('[data-game=gomoku]').count(),1);
  await flip(p,'zh');
  assert.equal(await p.inputValue('#lookup'),'Gomoku');
  assert.equal(await p.inputValue('#home-name'),'Sky');
  assert.equal(await p.inputValue('#home-code'),'TE');
  await p.fill('#lookup','五子棋');
  await flip(p,'en');
  assert.equal(await p.locator('[data-game=gomoku]').count(),1);
  await p.reload();
  await p.waitForSelector('#home-name');
  await english(p);
  await p.fill('#home-name','Sky');
  return p;
}
async function liveLabels(browser) {
  // Events assembled from multiple values often appear only after a match.
  const p=await seat(browser,'phone',0,{name:'Sky'});
  await flip(p,'en');
  const values = await p.evaluate(async () => {
    const lang=ArcadeLang;
    await lang.prepare('tank');
    lang.use('tank');
    const node=document.createElement('span');
    node.textContent='反弹击毁 2';
    const root=document.createElement('div');
    root.id='game-stage';
    document.body.append(root);
    root.append(node);
    lang.refresh(node);
    const source=lang.source(node);
    const result=[source,node.textContent,...[
      'Sky 反弹击毁 Piper AI','总部 100% · 击毁 0 · 损失 16','总部 50%　7 分　击毁 0',
      '星核刷新 2s','获救 3/3','快救 Nova · 4.2 秒','计时完成 · 20.250 秒',
      '第 1 名 · 1/1 圈','加速 3 次','影子车 开','第 三 段','最佳连杆 3 球','连喷1','连喷3'
    ].map(t=>lang.t(t))];
    await lang.set('zh');
    result.push(node.textContent);
    root.remove();
    return result;
  });
  assert.deepEqual(values,['反弹击毁 2','Bank kills 2','Sky took out Piper AI · Bank shot',
    'HQ 100% · Kills 0 · Losses 16','HQ 50% · 7 pts · Kills 0','Next star in 2s',
    'Saved 3/3','Save Nova · 4.2s','Time trial complete · 20.250s','#1 · Lap 1/1',
    'Boosts 3','Ghost on','Sector 3','Best run 3','Jet ×1','Jet ×3','反弹击毁 2']);
  await p.dispose();
}
async function live(browser){
  const p=await hostBrowser(browser);
  let connects=0;
  p.on('websocket',()=>connects++);
  await p.open('connect4');
  await check(p,'lobby');
  const joinUrl=await ticket(p);
  const q=await invite(browser,joinUrl);
  const both=fn=>Promise.all([p,q].map(fn));
  await both(t=>t.until(()=>Hub.getState().players.filter(s=>s.connected).length===2));
  const same=await both(async t=>(await t.state()).you);
  const here=(await p.state()).code;
  await p.fill('#chat-inp','返回大厅');
  await p.press('#chat-inp','Enter');
  await p.waitForFunction(()=>[...document.querySelectorAll('.chat-line:not(.sys)')].some(el=>el.innerText.includes('返回大厅')));
  await p.fill('#chat-inp','测试草稿');
  await p.hit('.room-more');
  await check(p,'options','.room-options');
  await p.hit('.room-options .sheet-x');
  await p.hit('.room-swap');
  await check(p,'switch','.switcher');
  await p.hit('.view-ballot');
  await check(p,'ballot','.vote-modal');
  await p.fill('#vote-query','Snake');
  await p.hit('[data-pick=snake]');
  await p.waitForSelector('[data-pick=snake][aria-pressed=true]');
  await check(p,'voted','.vote-modal');
  await p.hit('.vote-modal .sheet-x');
  await p.hit('.launch-btn');
  await both(t=>t.waitForSelector('.c4-col'));
  for(let i=0;i<7;i++){
    const t=(await p.g()).cur_pid===same[0]?p:q;
    await t.hit('.c4-col:nth-child('+(i%2+1)+')');
    await both(s=>s.until(n=>Hub.getState().game.move_count===n,i+1));
    if(i===2){
      await flip(p,'zh',true);
      await chinese(q);
      await flip(q,'en',true);
      await chinese(p);
      await check(q,'mobile in play');
      await q.snap('turn');
      await flip(p,'en',true);
      await flip(q,'zh',true);
      assert.equal(await p.inputValue('#chat-inp'),'测试草稿');
      assert.equal((await q.g()).move_count,3);
      assert.deepEqual(await both(async t=>(await t.state()).you),same);
      assert.equal(connects,1,'Changing language must not reconnect');
    }
  }
  await both(t=>t.until(()=>Hub.getState().game.phase==='ended'&&Hub.getState().rounds?.n===1));
  await wait(600);
  await check(p,'result');
  await p.snap('result');
  await p.hit('#rounds-link');
  await check(p,'history','.rounds-list');
  await check(p,'history controls','.round-book');
  await p.hit('[data-rounds-share]');
  await check(p,'postcard','.rounds-preview');
  assert.equal(await p.getAttribute('.save-print','download'),'Starry-rounds.png');
  await p.snap('postcard');
  await p.hit('.round-book .sheet-x');
  await p.hit('.room-swap');
  await p.fill('#sw-query','Word Bomb');
  await p.hit('.sw-item:enabled');
  await both(t=>t.until(()=>Hub.getState().game_id==='bombparty'&&Hub.getState().game.alphabet==='latin'));
  await both(t=>t.waitForSelector('.lobby-hero .deck-language'));
  await check(p,'new deck');
  assert.match(await p.innerText('.lobby-hero .deck-language'),/English/);
  assert.match(await q.innerText('.lobby-hero .deck-language'),/英文/);
  await q.reload();
  await q.waitForSelector('.lobby-hero .deck-language');
  await chinese(q);
  assert.equal((await q.state()).you,same[1]);
  assert.equal((await q.state()).code,here);
  assert.equal((await q.state()).content_lang,'en');
  await both(t=>t.dispose());
}
async function retry(browser) {
  const p=await seat(browser,'phone',0,{name:'Nova'});
  await p.route('**/ui/en-base.js*',r=>r.abort(),{times:1});
  await p.hit('header [data-language-button]');
  await p.waitForFunction(()=>document.getElementById('toast').textContent.includes('English'));
  await chinese(p);
  assert.equal(await p.inputValue('#home-name'),'Nova');
  await flip(p,'en');
  await check(p,'retry','header');
  await p.dispose();
}
run(async browser=>{
  await live(browser);
  await retry(browser);
  await liveLabels(browser);
  if(misses.length){
    console.error(JSON.stringify(misses));
    throw Error('Incomplete translations at '+misses.map(x=>x[0]).join(', '));
  }
  console.log('PASS preferences, search, invite, mixed play, chat, voting, history, host deck, reconnect and retry');
}).catch(failure);
