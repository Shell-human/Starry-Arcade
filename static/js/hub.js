/* Unified Hub core: polished home, live stats, confetti celebration, room shell, WS reconnect, HTTP copy fallback, WebAudio SFX */
window.GameRenderers = window.GameRenderers || {};

window.Hub = (function () {
  const SESS_KEY = 'party_hub_v2_sess';
  const NAME_KEY = 'party_name';
  let catalog = null;
  let entryBusy=false, clockSkew=0, restoreY=0, nick='', epoch=0;
  const {art, name:gameName, icon, keyFor} = Lounge;
  const now = () => Date.now() + clockSkew;
  const prepareGames=HallAssets.prepare;
  let waiting=null, joining=null;
  document.addEventListener('pointerdown',event=>{
    // Starting a finger scroll across the library should not fetch a game.
    if(event.pointerType!=='mouse'||event.button!==0)return;
    const tile=event.target.closest?.('[data-game].launch,[data-recent],[data-renderer]');
    if(!tile)return;
    const key=tile.dataset.game||tile.dataset.recent;
    HallAssets.warm(key?Lounge.find(key)?.id:tile.dataset.renderer);
  },{passive:true});
  function loadStage(stage,key,retry=false){
    const id=state.game_id;
    if(waiting&&!retry&&waiting.id===id&&waiting.stage===stage){
      if(waiting.phase!==state.game.phase){
        waiting.phase=state.game.phase;
        waiting.events.length=0;
      }
      return;
    }
    const turn=waiting={stage,id,phase:state.game.phase,events:[],failed:false};
    stage.dataset.game=id;
    stage.dataset.phase='loading';
    stage.dataset.shelf=Lounge.find(key)?.cat||'';
    const current=()=>waiting===turn&&stage.isConnected&&state?.game_id===id;
    const label=esc(gameName(key));
    stage.innerHTML=`<div class="stage-wait" role="status">${art(key)}
       <h2>${label}</h2><p class="muted">正在准备游戏…</p></div>`;
    const pending=joining?.id===id?joining.task:prepareGames(id);
    joining=null;
    pending.then(()=>{
      if(!current())return;
      waiting=null;
      paintState(null,true);
      if(retry){
        // A complete private snapshot replaces any events lost while offline.
        link?.refresh();
      }else{
        for(const event of turn.events)window.GameRenderers[id]?.onEvent?.(event,state);
      }
    },err=>{
      if(!current())return;
      turn.failed=true;
      turn.events.length=0;
      stage.innerHTML=`<div class="stage-wait" role="alert">${art(key)}
        <h2>${label}</h2><p class="muted">${esc(err.message)}</p>
        <button class="teal">重新加载游戏</button></div>`;
      stage.querySelector('button').onclick=()=>{if(current())loadStage(stage,key,true)};
    });
  }
  function cleanupGame() {
    waiting=null;
    joining=null;
    watchLobby(null);
    window.GameRenderers.closeTools?.();
    try { window.GameRenderers[lastRenderGameId]?.cleanup?.(); } catch {}
    try { window.GameRenderers._cleanup?.(); } catch {}
    lastRenderGameId = null;
  }
  function put(el,html) {
    if (el._html !== html) { el.innerHTML=html; el._html=html; }
  }

  let sess = null;
  let state = null;
  let link = null;
  const sound = window.HallSound || {
    muted:true, available:false, play(){}, silence(){}, toggle(){}
  };
  let syncing = false;
  let lastRenderGameId = null;
  let lastEndedKey = null;

  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  function toast(msg, ms = 2400) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.style.display = 'none'; }, ms);
  }

  function soundButton() {
    const muted=sound.muted, text=muted?'打开音效':'关闭音效';
    return `<button type="button" class="sm sec" data-hall-sound title="${text}" onclick="Hub.toggleMute()" aria-label="${text}">${icon(muted?'quiet':'sound')}</button>`;
  }
  window.addEventListener('hall-sound-setting',()=>{
    for(const button of document.querySelectorAll('[data-hall-sound]')){
      const text=sound.muted?'打开音效':'关闭音效';
      button.setAttribute('aria-label',text);
      button.title=text;
      button.innerHTML=icon(sound.muted?'quiet':'sound');
    }
  });
  function toggleMute() {
    sound.toggle();
    toast(!sound.available?'当前浏览器不支持播放音效':sound.muted?'已静音':'音效已开启',1200);
  }
  function sfx(type) {
    if(!syncing)sound.play(type);
  }

  // Never replay historical moves on entry, refresh or a reconnect snapshot.
  const deals = new Set(['uno','poker','doudizhu','guandan','mahjong']);
  function paintState(prev,quiet){
    ArcadeLang.use(keyFor(state),state.players);
    const same=prev && prev.game_id===state.game_id && keyFor(prev)===keyFor(state);
    const phase=state.game.phase;
    if((phase!=='lobby'||!same)&&$('#modal-root :is(.lesson,.playbook .try-one)'))closeModal();
    if(prev&&$('#modal-root .room-options')&&(
      prev.host_id!==state.host_id||!!prev.ballot!==!!state.ballot||
      (prev.game.phase==='lobby')!==(phase==='lobby')||prev.game.waiting_next!==state.game.waiting_next
    ))closeModal();
    if(!same || phase==='lobby' && prev.game.phase!=='lobby')sound.silence();
    syncing=!!quiet;
    try{
      if(same && ['lobby','ended'].includes(prev.game.phase) &&
          !['lobby','ended'].includes(phase) && !deals.has(state.game_id))sfx('start');
      renderRoom();
      if(prev&&(!same||
        (['lobby','ended'].includes(prev.game.phase)&&prev.game.phase!==phase)||
        (phase==='lobby'&&prev.game.phase!=='lobby'))){
        // A long setup form may have scrolled to its launch button. Start with
        // the new game's controls in view, never at the previous form offset.
        window.scrollTo({top:0,left:0,behavior:'instant'});
      }
    }finally{
      syncing=false;
    }
  }

  function wonRound(s) {
    const g=s.game,w=g.winner;
    if(g.no_contest || g.result?.noContest || w?.assisted?.includes(s.you))return false;
    if(s.rounds?.badge)return s.rounds.celebrate===true;
    if(!w || w.timeout || w.cancelled) return false;
    if(s.game_id==='encrypto')return g.winning_team!=null&&g.winning_team===g.team;
    if(s.game_id==='fibfinder')return s.players.find(p=>p.id===s.you)?.score===Math.max(...s.players.map(p=>p.score));
    if(s.game_id==='pitparty')return !!g.results?.[0]?.time&&g.results[0].id===s.you;
    if(s.game_id==='minesweeper' && g.options.mode!=='race') return !w.ids||w.ids.includes(s.you);
    if(s.game_id==='wavelength' && g.mode==='coop') return g.scores.coop>=g.coop_goal;
    if(['bomberman','artillery'].includes(s.game_id)&&w.ids)return w.ids.includes(s.you);
    if(w.ids?.includes(s.you))return true;
    if(w.team!=null) return w.team===(g.my_team??g.players?.find(p=>p.id===s.you)?.team);
    return w.id===s.you || w.ids?.includes(s.you);
  }
  let confettiFrame=0;
  function confetti() {
    sfx('win');
    if (RoomUI.reduced()) return;
    cancelAnimationFrame(confettiFrame);
    const cv=document.getElementById('confetti-cv')||document.createElement('canvas');
    if(!cv.id){cv.id='confetti-cv';document.body.appendChild(cv)}
    cv.width=innerWidth;cv.height=innerHeight;
    const ctx=cv.getContext('2d');
    const colors=['#ffcf68','#69f2cd','#f988af','#b093ff','#7ccfff'];
    const bits=Array.from({length:innerWidth<640?22:40},(_,i)=>({
      dir:i%2?1:-1,x:Math.random()*.13,y:Math.random()*.34,r:2+Math.random()*2,c:colors[i%5]
    }));
    const start=performance.now();
    function draw(t) {
      const u=Math.min(1,(t-start)/920);
      ctx.clearRect(0,0,cv.width,cv.height);
      if(u>=1) return;
      ctx.globalAlpha=.88*(1-u*u);
      for(const b of bits) {
        ctx.save();
        ctx.translate((b.dir>0?0:cv.width)+b.dir*(b.x*u*cv.width+5),
          cv.height*(.29-b.y*Math.sin(u*Math.PI)+.42*u*u));
        ctx.rotate(b.r*3*u);ctx.fillStyle=b.c;ctx.fillRect(-b.r,-b.r*.6,2*b.r,b.r*1.2);
        ctx.restore();
      }
      confettiFrame=requestAnimationFrame(draw);
    }
    confettiFrame=requestAnimationFrame(draw);
  }

  function copyText(text,what='邀请链接') {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => toast('已复制'+what)).catch(() => fallbackCopy(text,what));
    } else {
      fallbackCopy(text,what);
    }
  }
  function fallbackCopy(text,what) {
    const last=document.activeElement;
    const ta = document.createElement('textarea');
    ta.value = text;ta.readOnly=true;
    ta.style.position = 'fixed'; ta.style.left = '-9999px';
    document.body.appendChild(ta);ta.focus({preventScroll:true});ta.select();ta.setSelectionRange(0,text.length);
    try { if (!document.execCommand('copy')) throw Error(); toast('已复制'+what); }
    catch (_) { window.prompt('长按选中并复制'+what,text); }
    document.body.removeChild(ta);
    if(last?.isConnected)last.focus({preventScroll:true});
  }

  function saveName(n){
    const value=Array.from((n||'').trim()).slice(0,16).join('');
    if(value){
      nick=value;
      try{localStorage.setItem(NAME_KEY,nick)}catch{}
    }
    return value;
  }
  function getName(){
    if(nick)return nick;
    try{return localStorage.getItem(NAME_KEY)||''}catch{return ''}
  }
  const seats=RoomSeats(SESS_KEY);
  function promote(record){
    sess=record;
    seats.keep(record);
  }
  function forgetSeat(record){
    if(!record)return false;
    if(!confirm('忘记房间 '+record.code+'？只会删除本机的回座记录，不会让出房间里的座位。若想让座，请先回到准备区，在房间选项中离开并让座。房主需要先转交房主。'))return false;
    const removed=seats.drop(record);
    if(!removed)toast('这条记录已更新，请重新选择');
    paintResume();
    return removed;
  }
  function forgetSess(){forgetSeat(sess)}
  function paintResume(){
    const bar=$('#resume-slot');
    if(!bar||state)return;
    const list=seats.read();
    const pending=sess=list[0]||null;
    if(!pending){bar.replaceChildren();return}
    bar.innerHTML=`<div class="resume-bar">
       <div>上次的房间 <b>${esc(pending.code)}</b> <span class="resume-title"></span></div>
       <div class="row">
        <button type="button" class="sm teal" onclick="Hub.rejoin()">继续游戏</button>
        ${list.length>1?`<button type="button" class="sm sec seat-history" aria-label="最近房间，共 ${list.length} 个" title="最近房间">${icon('time')}<span>最近房间</span></button>`:''}
        <button type="button" class="sm sec" onclick="Hub.forgetSess()" aria-label="忘记上次房间" title="忘记上次房间">${icon('close')}</button>
       </div></div>`;
    bar.querySelector('.seat-history')?.addEventListener('click',roomHistory);
    const title=bar.querySelector('.resume-title');
    api('/api/v2/room/'+pending.code).then(info=>{
      if(!title.isConnected)return;
      title.textContent=gameName(info.subgame||info.game_id);
      bar.querySelector('.teal').dataset.renderer=info.game_id;
    }).catch(e=>{
      if(!title.isConnected||e.status!==404)return;
      seats.drop(pending);paintResume();
    });
  }
  function roomHistory(){
    const box=RoomUI.open('seat-list','最近房间',`
      <h3>最近房间</h3>
      <p class="sheet-note">本浏览器记住最近 24 小时内的 6 个房间。选一个回到原座位。</p>
      <div class="seat-rows"></div>
      <p class="sheet-note">回座会接管其他页面上的同一座位。忘记记录只影响本机。</p>`);
    const rows=box.querySelector('.seat-rows');
    const records=seats.read();
    const empty=()=>{if(!rows.childElementCount)closeModal()};
    records.forEach(record=>{
      const row=document.createElement('div');
      row.className='past-room';
      row.innerHTML=`<button type="button" class="sec past-enter">
         <span class="past-art">${icon('time')}</span>
         <span><b>${esc(record.code)}</b><strong>正在查看…</strong><small>继续游戏</small></span>${icon('arrow')}</button>
         <button type="button" class="sec past-drop" title="忘记房间" aria-label="忘记房间 ${esc(record.code)}">${icon('close')}</button>`;
      rows.appendChild(row);
      const play=row.querySelector('.past-enter');
      play.onclick=()=>{
        if(!seats.same(record,seats.byCode(record.code))){
          closeModal();paintResume();return toast('回座记录已变更，请重新选择');
        }
        closeModal();
        doJoin(record.code,getName());
      };
      row.querySelector('.past-drop').onclick=()=>{
        if(forgetSeat(record)){row.remove();empty()}
      };
      api('/api/v2/room/'+record.code).then(info=>{
        if(!row.isConnected)return;
        const key=info.subgame||info.game_id;
        play.dataset.renderer=info.game_id;
        row.querySelector('.past-art').innerHTML=art(key);
        row.querySelector('strong').textContent=gameName(key)||info.game_name;
        row.querySelector('small').textContent=(info.ended?'已结算':info.playing?'对局中':'准备区')+
          ' · '+info.players+' / '+info.max_players+' 人';
      }).catch(e=>{
        if(!row.isConnected)return;
        if(e.status===404){
          seats.drop(record);row.remove();paintResume();empty();
          toast('已移除失效的房间');return;
        }
        row.querySelector('strong').textContent='无法查看状态';
      });
    });
    empty();
  }
  window.addEventListener('storage',e=>{
    if(e.key!==SESS_KEY&&e.key!==null)return;
    if(!state&&!entryBusy&&$('#resume-slot'))paintResume();
  });

  // A pasted invite is just a source of a code. Never navigate or fetch its URL.
  function parseCode(text){
    const raw=String(text||'').normalize('NFKC').trim();
    const code=raw.match(/(?:[?&]join=|(?:房间码|room\s*code)[\s:：]*)([a-z0-9]{4,5})(?![a-z0-9])/i)?.[1]||
      raw.replace(/[\s-]/g,'');
    return /^[a-z0-9]{4,5}$/i.test(code)?code.toUpperCase():'';
  }

  async function api(path, body) {
    const opts = body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {};
    const ctrl=new AbortController(), timeout=setTimeout(()=>ctrl.abort(),12000);
    let r,d;
    try{
      r=await fetch(path,{...opts,cache:'no-store',signal:ctrl.signal});
      d=await r.json();
    }catch(err){
      throw new Error(err.name==='AbortError'?'连接超时，请重试':'暂时连不上游戏厅，请检查网络');
    }finally{clearTimeout(timeout)}
    if (!r.ok) throw Object.assign(new Error(d.error || '请求失败'),{status:r.status});
    return d;
  }

  async function boot() {
    await ArcadeLang.start();
    sess = seats.byTag(history.state?.hallRoom)||seats.latest();
    const before = Date.now();
    try { catalog = await api('/api/v2/catalog'); }
    catch {
      $('#app').innerHTML='<div class="empty-state">暂时连不上游戏厅<button class="teal" onclick="Hub.boot()">重新连接</button></div>';
      return;
    }
    HallAssets.init(catalog);
    Lounge.init(catalog);
    if (catalog.server_ms) clockSkew = catalog.server_ms - (before + Date.now()) / 2;
    const join = new URLSearchParams(location.search).get('join')?.trim().toUpperCase();
    if (join && /^[A-Z0-9]{4,5}$/.test(join)) {
      renderJoinPrompt(join);
      return;
    }
    // Only a reload of this specific room history entry can reattach silently.
    // A bookmarked home or a fresh tab always opens the hall. History contains
    // only a random tab marker, never a nickname, room code or seat credential.
    if(!location.search&&!location.hash&&sess&&/^[a-f0-9]{24}$/.test(sess.tag||'')&&
        history.state?.hallRoom===sess.tag&&
        performance.getEntriesByType('navigation')[0]?.type==='reload'){
      $('#app').innerHTML=`<div class="stage-wait"><h2>正在回到 ${esc(sess.code)} 房间…</h2>
        <button class="sec" onclick="Hub.renderHome()">返回大厅</button></div>`;
      return enter('join',{code:sess.code,player_id:sess.pid,token:sess.token},'',true);
    }
    renderHome();
    const openGame = location.hash.match(/^#game-([a-z0-9_]+)$/)?.[1];
    if(openGame&&Lounge.find(openGame)){
      const tile=document.querySelector('[data-game="'+openGame+'"]')
      tile?.scrollIntoView({block:'center'});tile?.focus({preventScroll:true})
    }
    if (join) toast('邀请链接无效，请核对房间码');
  }

  let stopPreview=()=>{}, refreshPreview=()=>{};
  function renderJoinPrompt(code){
    stopPreview();
    $('#app').innerHTML=`<main class="hub-wrap join-prompt"><div class="panel center">
      <div class="brand"><img src="/static/art/star.svg" alt="">星夜游戏厅 ${ArcadeLang.control()}</div>
      <div class="join-preview"><h2>加入好友房间</h2></div>
      <b class="code-pill">${esc(code)}</b>
      <p class="room-availability" role="status">正在查看房间…</p>
      <form>
        <input name="nick" aria-label="你的昵称" placeholder="你的昵称" autocomplete="nickname" maxlength="16" value="${esc(getName())}">
        <button class="teal" type="submit" disabled>进入房间</button>
        <button type="button" class="sec" onclick="Hub.renderHome()">返回大厅</button>
      </form></div></main>`;
    const status=$('.room-availability'),form=$('.join-prompt form'),nick=form.elements.nick;
    const join=form.querySelector('[type=submit]');
    let pending=true,checking=false,done=false,timer,delay=0,shown=null,recheck=false;
    const active=()=>!done&&status.isConnected;
    const notice=label=>{if(status.textContent!==label)status.textContent=label};
    const schedule=()=>{
      clearTimeout(timer);
      if(delay&&active()&&!document.hidden)timer=setTimeout(inspect,delay);
    };
    // A held seat is not a queue. Never join a room without a new explicit
    // submit, even if the room becomes available during a touch or keypress.
    let pressed;
    const remember=()=>{pressed={pending,key:shown}};
    join.addEventListener('pointerdown',remember);
    join.addEventListener('pointercancel',()=>{pressed=undefined});
    form.addEventListener('keydown',e=>{if(e.key==='Enter'||e.target===join)remember()});
    form.onsubmit=e=>{
      e.preventDefault();
      const review=pending||pressed?.pending||(pressed&&pressed.key!==shown);
      pressed=undefined;
      if(review)return inspect();
      if(!join.hidden)doJoin(code,nick.value,shown||undefined);
    };
    async function inspect(){
      if(!active()||checking)return;
      checking=true;clearTimeout(timer);
      if(pending)join.disabled=true;
      try{
        const info=await api('/api/v2/room/'+code);
        if(!active())return;
        if (!shown) await ArcadeLang.followRoom(info);
        if(!active())return;
        const key=info.subgame||info.game_id;
        const changed=shown&&shown!==key;
        shown=key;
        join.dataset.renderer=info.game_id;
        put($('.join-preview'),art(key)+'<h2>'+esc(gameName(key)||info.game_name)+'</h2>'+ArcadeLang.deckNote(info));
        const mine=!!seats.byCode(code),full=info.players>=info.max_players;
        pending=!mine&&(full||info.playing&&!info.allow_midgame_join);
        join.hidden=false;
        nick.hidden=mine;
        join.textContent=mine?'继续游戏':pending?'刷新房间状态':'进入房间';
        const desc=mine?'可用上次的座位继续':full?'房间已满':pending?'对局中，暂不能加入':info.ended?'上一局已结束，可先入座':info.playing?'可中途加入':'等你入座';
        notice(`${changed?'房主换了游戏 · ':''}${info.players} / ${info.max_players} 人 · ${desc}${pending?' · 自动刷新中':''}`);
        status.classList.toggle('watching',pending);
        delay=4000;
      }catch(e){
        if(!active())return;
        status.classList.remove('watching');
        if(e.status===404){
          const old=seats.byCode(code);
          if(old)seats.drop(old);
          notice('房间已失效，向好友要一个新链接吧');
          join.hidden=nick.hidden=true;
          delay=0;
        }else{
          const mine=!!seats.byCode(code);
          nick.hidden=mine;
          pending=!!shown&&pending;
          notice(pending?'暂时无法查看房间，请稍后刷新':'暂时无法查看房间，可以直接尝试加入');
          delay=15000;join.textContent=pending?'刷新房间状态':mine?'继续游戏':'进入房间';
        }
      }finally{
        checking=false;join.disabled=false;
        if(recheck){recheck=false;inspect()}else schedule();
      }
    }
    const visible=()=>{
      if(document.hidden)clearTimeout(timer);
      else if(active()&&!join.hidden)inspect();
    };
    refreshPreview=()=>{
      if(checking)recheck=true;
      else inspect();
    };
    document.addEventListener('visibilitychange',visible);
    stopPreview=()=>{
      done=true;clearTimeout(timer);
      document.removeEventListener('visibilitychange',visible);
      stopPreview=refreshPreview=()=>{};
    };
    inspect();
  }

  function renderHome() {
    ArcadeLang.use('');
    stopPreview();
    const leaving=!!state||!!$('.pt-wrap');
    epoch++;entryBusy=false;
    closeWs();
    closeModal();
    RoomUI.reset();
    sound.silence();
    cleanupGame();
    cancelAnimationFrame(confettiFrame);
    $('#confetti-cv')?.remove();
    state = null;
    lastEndedKey = null;
    if (location.search || history.state?.hallRoom) history.replaceState(null,'','/');
    $('#app').removeAttribute('aria-busy');
    document.title = '好友联机游戏大厅 · 星夜游戏厅';
    Lounge.mount(catalog,getName());
    paintResume();
    window.scrollTo(0,leaving ? restoreY : 0);
    if(leaving)Lounge.refresh();
  }

  async function pickGame(key,solo=false) {
    const g=Lounge.find(key);
    if (!g || entryBusy) return;
    const nm=saveName($('#home-name')?.value);
    if(solo&&!g.client_only&&Lounge.fits(g,1))return doCreate(key,nm||getName()||(ArcadeLang.en?'Player':'玩家'),true);
    if(g.client_only){
      entryBusy=true;
      $('#app').setAttribute('aria-busy','true');
      try{
        await prepareGames(g.id);
        restoreY=window.scrollY;
        Lounge.stop();Lounge.remember(key);enterHistory();
        ArcadeLang.use('tools');
        return window.GameRenderers.openTools();
      }catch(e){toast(e.message)}
      finally{entryBusy=false;$('#app').removeAttribute('aria-busy')}
      return;
    }
    if (nm) return doCreate(key,nm);
    RoomUI.open('create-box','创建房间',`
        ${art(key)}<h3>${gameName(key)}</h3>
        <p class="muted">${Lounge.seats(g)} · ${Lounge.tagline(key)}</p>
        <form onsubmit="event.preventDefault();Hub.confirmModalCreate('${key}')">
          <input id="m-name" aria-label="你的昵称" required placeholder="取个好友认得的昵称" maxlength="16" autocomplete="nickname" value="${esc(getName())}">
          <div class="row"><button type="button" class="sec" onclick="Hub.closeModal()">取消</button><button class="teal" type="submit">创建房间 ${icon('arrow')}</button></div>
        </form>`);
    $('#m-name').focus();
  }
  function confirmModalCreate(key) {
    const nm=saveName($('#m-name').value);
    if (!nm) return toast('请输入昵称');
    closeModal();
    if ($('#home-name')) $('#home-name').value=nm;
    doCreate(key,nm);
  }
  function closeModal() { RoomUI.close(); }
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&$('#modal-root>*'))closeModal()});

  async function enter(path,body,soloKey='',reload=false) {
    if (entryBusy) return;
    entryBusy=true;
    const wave=++epoch;
    const previous=body.player_id?seats.byCode(body.code):null;
    $('#app').setAttribute('aria-busy','true');
    try {
      if(path==='create')await prepareGames(body.game);
      else if($('.join-prompt')||body.code===sess?.code)
        HallAssets.warm($('.join-prompt [data-renderer],.resume-bar [data-renderer]')?.dataset.renderer);
      if(wave!==epoch)return;
      const d=await api('/api/v2/'+path,{...body,lang:ArcadeLang.lang});
      if(wave!==epoch)return;
      if(reload)await ArcadeLang.followRoom(d.state);
      if(wave!==epoch)return;
      stopPreview();
      closeModal();
      Lounge.stop();
      const tag=reload?sess.tag:RoomLink.tag();
      if(!reload)promote({code:d.code,pid:d.player_id,token:d.token,tag});
      state=d.state;
      enterHistory(tag);
      restoreY=window.scrollY;
      enterRoom(soloKey,reload);
      window.scrollTo(0,0);
    } catch(e) {
      if(wave!==epoch)return;
      if(previous&&[403,404].includes(e.status)){
        seats.drop(previous);paintResume();
      }
      if(reload){renderHome();toast(e.message||'暂时无法返回原房间');return}
      if(path==='join'&&[400,403,404,409].includes(e.status))refreshPreview(e.status===409);
      toast(e.message || '连接失败，请重试');
    } finally {
      if(wave===epoch)entryBusy=false;
      if(wave===epoch||!entryBusy)$('#app').removeAttribute('aria-busy');
    }
  }
  function doCreate(key,name,solo=false) {
    const g=Lounge.find(key);
    return enter('create',{game:g.id,subgame:g.subgame,name},solo?key:'');
  }
  function quickJoin() { return doJoin($('#home-code').value,$('#home-name').value); }
  function doJoin(code,name,expected) {
    code=parseCode(code);
    if(!code){$('#home-code')?.focus();return toast('请输入 4–5 位房间码，或粘贴邀请链接')}
    const saved=seats.byCode(code);
    const seat=saved?{player_id:saved.pid,token:saved.token}:{};
    return enter('join',{code,name:saveName(name)||(ArcadeLang.en?'Player':'玩家'),expected_game:expected,...seat});
  }
  function rejoin() {
    if(!sess)return;
    if(!seats.same(seats.byCode(sess.code),sess)){
      paintResume();return toast('回座记录已变更，请重新选择');
    }
    return doJoin(sess.code,getName());
  }
  function enterHistory(marker=true){
    if(history.state?.hallRoom){
      history.replaceState({hallRoom:marker},'','/');
      return;
    }
    if(location.search)history.replaceState(null,'','/');
    history.pushState({hallRoom:marker},'','/');
  }
  window.addEventListener('popstate',()=>{
    if(state||$('.pt-wrap')||entryBusy)renderHome();
  });
  function closeWs() {
    link?.stop();
    link=null;
  }
  function connection(message='',retry=false) {
    const el=$('#net-state');
    if(!el)return;
    el.hidden=!message;
    el.querySelector('span').textContent=message;
    const button=el.querySelector('button');
    button.disabled=!retry;
    button.textContent=retry?'立即重连':'连接中…';
    const stage=$('#game-stage');
    if(stage){
      // A modal <dialog> is not made inert by its ancestors. Give the
      // renderer an opportunity to revoke an unconfirmed action right away.
      if(message&&!stage.inert){
        window.GameRenderers[stage.dataset.game]?.onOffline?.();
        // Closing a sheet can restore focus to its original opener. Blur it
        // before the next key event can implicitly click a disconnected control.
        if(stage.contains(document.activeElement))document.activeElement.blur();
      }
      stage.inert=!!message;
      if(message)stage.setAttribute('aria-busy','true');
      else stage.removeAttribute('aria-busy');
    }
    if(message)RoomUI.updatePing();
  }
  function connectWs(soloKey='',reload=false) {
    closeWs();
    if (!sess || !state) return;
    const seat=sess;
    const stored=seats.byCode(seat.code)?.tag===seat.tag;
    const checkSeat=()=>api('/api/v2/join',{code:seat.code,player_id:seat.pid,token:seat.token});
    function superseded(){
      const other=seats.byCode(seat.code);
      if(!stored&&!reload)return false;
      return other?.pid===seat.pid&&other.code===seat.code&&other.tag!==seat.tag;
    }
    function onLatency(elapsed,serverMs){
      RoomUI.updatePing(elapsed);
      if(Number.isFinite(serverMs)&&elapsed<700)clockSkew=serverMs+elapsed/2-Date.now();
    }
    function onEnd(code){
      if(code!==4001)seats.drop(seat);
      sess=seats.latest();
      renderHome();
      toast(({4000:'你已被移出房间',4001:'已在另一个页面打开此房间',
        4002:'已离开并释放座位',4003:'原座位已失效，可用房间码重新加入',
        4004:'原房间已结束，可邀请好友开新房'})[code]||'连接已结束');
    }
    function onMessage(msg,resumed,first){
      if(msg.type==='state'){
        if(resumed){
          if(!reload||!first)toast('已恢复连接',1400);
          reload=false;
          if(waiting)waiting.events.length=0;
        }
        // A refresh can reach the first private snapshot before the game
        // bundle arrives. Defer the reset until this table can actually paint.
        // An ordinary first deal that started from a lobby keeps its animation.
        if(resumed||first&&state.game.phase!=='lobby'){
          const stage=$('#game-stage');
          if(stage)stage.dataset.restoring=keyFor(msg.state);
        }
        const wasHost=state.you===state.host_id;
        const prev=state;
        state=msg.state;
        // Consume a quick launch only once and only on an empty waiting table.
        // A second connection never repeats it, even if the first reply was lost.
        if(soloKey){
          const wanted=soloKey;
          soloKey='';
          if(keyFor(state)===wanted&&state.game.phase==='lobby'&&
              state.players.length===1&&state.host_id===state.you){
            sendAction('solo_start',{key:wanted});
            return;
          }
        }
        paintState(prev,resumed||first);
        if(!wasHost&&state.you===state.host_id)toast('你已接任房主',3000);
        else if(wasHost&&state.you!==state.host_id)toast('房主已转交',1800);
      } else if(msg.type==='rounds'){
        window.showMyRounds?.receive?.(msg);
      } else if(msg.type==='ballot'){
        if(state?.ballot&&msg.ballot?.round===state.ballot.round){
          state.ballot=msg.ballot;
          Ballot.refresh();
        }
      } else if(msg.type==='chat' && state){
        if(!state.chat.some(e=>e.id===msg.entry.id)) state.chat.push(msg.entry);
        if(state.chat.length>40)state.chat=state.chat.slice(-40);
        renderChatOnly();
      } else if(msg.type==='error'){
        if($('.solo-starting'))paintState(null,true);
        toast(msg.message);sfx('bad');
      } else if(state&&!state.game.waiting_next){
        if(waiting){
          if(!waiting.failed){
            if(waiting.events.length>=90)waiting.events.shift();
            waiting.events.push(msg);
          }
        }else window.GameRenderers[state.game_id]?.onEvent?.(msg,state);
      }
    }
    link=RoomLink.create({seat,reload,checkSeat,superseded,onLatency,onEnd,onMessage,onStatus:connection});
    $('#net-state button').onclick=()=>link?.retry();
    link.start();
  }

  function sendAction(action, data = {}) {
    if (action==='back_to_lobby' && state && !['lobby','ended'].includes(state.game.phase) && !confirm('结束当前对局，所有人一起回到准备区？')) return;
    if (action==='kick' && !confirm('将这位玩家移出房间？')) return;
    if(state&&(action==='start_game'||action==='switch_subgame'&&state.game.phase!=='lobby')){
      const away=state.players.filter(p=>!p.is_ai&&p.id!==state.you&&!p.connected);
      if(away.length&&!confirm(away.length+' 位玩家离线，可能轮到他们时无法操作。仍然开局？'))return;
    }
    if (link?.connected()) {
      if (action==='start_game' && state.game_id==='draw_guess' && $('#dg-cw')) {
        if (window.GameRenderers.draw_guess.saveBank()===false) return;
      }
      if(!link.send({type:'action',action,data}))toast('操作未发送，连接后请重试');
    }
    else toast('正在连接，稍后再试');
  }
  function sendRaw(data) {
    return link?.send({type:'raw',data}) || false;
  }
  function sendChat() {
    const inp = document.getElementById('chat-inp');
    if (!inp) return;
    const text = inp.value.trim();
    if (!text) return;
    if (link?.send({type:'chat', text})) inp.value='';
    else toast('消息未发送，恢复连接后可以重试');
  }

  function enterRoom(soloKey,reload) {
    ArcadeLang.use(keyFor(state),state.players);
    renderRoomShell();
    renderBar();
    const key=soloKey||keyFor(state);
    // Fetch the UI and open the wire concurrently. Keep even an early
    // failed download until the first snapshot, so retry is deterministic.
    if(!state.game.waiting_next){
      joining={id:state.game_id,task:prepareGames(state.game_id)};
      joining.task.catch(()=>{});
    }
    $('#game-stage').innerHTML=`<div class="stage-wait ${soloKey?'solo-starting':''}" role="status">${art(key)}
      <h2>${esc(gameName(key))}</h2><p class="muted">${soloKey?(state.min_players>1?'正在安排 AI 对手…':'正在准备游戏…'):reload?'正在恢复对局…':'正在同步房间…'}</p></div>`;
    connectWs(soloKey,reload);
  }

  function renderRoomShell() {
    $('#app').innerHTML = `
      <div class="room-wrap">
        <div class="room-bar" id="room-bar"></div><div id="net-state" role="status" hidden><span></span><button type="button" class="sm sec">立即重连</button></div>
        <div class="room-grid">
          <div class="stage" id="game-stage"></div>
          <aside class="side" id="room-side">
            <div class="panel">
              <h3 class="side-head"><span>${icon("group")} 房间玩家 <span id="p-count" class="muted"></span></span>
                <button id="rounds-link" type="button" onclick="RoomUI.rounds()" hidden>${icon("time")} 对局</button></h3>
              <div class="plist" id="player-list" role="region" aria-label="房间玩家" tabindex="0"></div>
            </div>
            <div class="panel chat-panel">
              <h3>${icon("chat")} 聊天与动态</h3>
              <div class="chat-box" id="chat-box" role="log" aria-label="房间动态" aria-live="polite" aria-relevant="additions" tabindex="0"></div>
              <form class="chat-form" onsubmit="event.preventDefault();Hub.sendChat()">
                <input id="chat-inp" aria-label="发送消息" placeholder="发消息…" maxlength="120" autocomplete="off">
                <button type="submit" class="sm">发送</button>
              </form>
            </div>
          </aside>
        </div>
      </div>`;
  }

  function renderBar() {
    const isHost=state.you===state.host_id;
    const title=gameName(keyFor(state))||state.game_name;
    document.title=title+' · '+state.code+' · 星夜游戏厅';
    put($('#room-bar'),`<div class="room-bar-left">
      <button class="sm sec room-home" aria-label="返回大厅" title="返回大厅，保留座位" onclick="Hub.leaveRoom()">${icon('home')} <span>大厅</span></button>
      <button class="room-title" title="显示邀请二维码" onclick="RoomUI.invite()"><strong>${esc(title)}</strong>
       <span class="code-pill">${esc(state.code)} ${icon('qr')}</span></button>
      <span data-ping></span>
    </div>
    <div class="room-bar-right">
      ${ArcadeLang.control()}
      ${soundButton()}
      <button class="sm sec room-help" aria-label="怎么玩" title="查看玩法" onclick="Lounge.showGuide('${keyFor(state)}')">${icon('guide')} <span>怎么玩</span></button>
      <button class="sm sec room-chat" aria-label="玩家与聊天" title="玩家与聊天" onclick="RoomUI.drawer()">${icon('chat')}<b id="room-unread" hidden></b></button>
      <button class="sm teal room-invite" onclick="RoomUI.invite()">${icon('qr')} 邀请好友</button>
      ${isHost ? `<button class="sm sec room-swap" onclick="Hub.openSwitchModal()">${icon('swap')} 换游戏</button>` : ''}
      ${!isHost&&state.ballot?`<button class="sm sec room-swap" onclick="Ballot.open()">${icon('vote')} 下局投票</button>`:''}
      ${isHost && state.game.phase!=='lobby' ? `<button class="sm sec room-back" onclick="Hub.sendAction('back_to_lobby')">准备区</button>` : ''}
      <button class="sm sec room-more" aria-label="房间选项" title="房间选项" onclick="RoomUI.more()">${icon('more')}</button>
    </div>`);
    if(!$('#room-bar [data-ping]').firstChild)RoomUI.updatePing(RoomUI.latency);
    RoomUI.updateBadge();
  }
  function renderRoom() {
    if (!state) return;
    if (!$('#game-stage')) renderRoomShell();
    const isHost=state.you===state.host_id;
    const key=keyFor(state);
    if(lastRenderGameId&&lastRenderGameId!==state.game_id){cleanupGame();closeModal()}
    const changedTile=$('#game-stage').dataset.tile!==key;
    if(changedTile){
      closeModal();
      Lounge.remember(key);
      $('#game-stage').dataset.tile=key;
    }
    renderBar();paintSwitch();Ballot.refresh();RoomUI.inviteStatus();

    $('#p-count').textContent = `(${state.players.length}/${state.max_players})`;
    const records=$('#rounds-link');
    records.hidden=!state.rounds?.n;
    records.setAttribute('aria-label',`我的对局，共 ${state.rounds?.n||0} 局`);
    window.showMyRounds?.refresh?.(state.rounds?.n||0);
    put($('#player-list'),state.players.map((p) => `
      <div class="prow ${p.connected ? '' : 'off'}">
        <span class="avatar" style="background:${esc(p.color)}">${p.is_ai ? '🤖' : esc([...p.name][0])}</span>
        <span class="pname">
          <bdi>${esc(p.name)}</bdi>${p.id===state.you?' <small>我</small>':''}
          <small>${p.connected?(p.id===state.host_id?'房主':p.is_ai?'AI':state.game.phase==='lobby'?(p.ready?'已准备':'等待中'):'在线'):'离线'}</small>
        </span>
        ${state.game.phase!=='lobby'||p.score?`<span class="side-score">${Number(p.score)||0}</span>`:''}
        ${isHost&&p.id!==state.you&&['lobby','ended'].includes(state.game.phase)?`<button class="sm sec seat-edit" aria-label="管理${esc(p.name)}" onclick="RoomUI.member('${p.id}')">${icon('more')}</button>`:''}
      </div>`).join(''));

    $('#player-list .host-away')?.remove();
    if(state.host_away)$('#player-list').insertAdjacentHTML('beforeend',
        '<p class="host-away">房主暂时离线。90 秒内未重连，将由在场玩家接任。</p>');
    renderChatOnly();

    // Confetti on newly ended game
    const endedKey = `${state.code}:${state.game_id}:${state.game.phase}:${JSON.stringify(state.game.winner || '')}`;
    if (state.game.phase === 'ended' && state.game.winner && lastEndedKey !== endedKey) {
      lastEndedKey = endedKey;
      if(!syncing){
        const won=wonRound(state);
        const announce=()=>{if(lastEndedKey===endedKey)(won?confetti():sfx('end'))};
        // Finish the last shot or move before disclosing its outcome.
        if(!window.GameRenderers[state.game_id]?.waitForResult?.(state,announce))announce();
      }
    } else if (state.game.phase !== 'ended') {
      lastEndedKey = null;
    }

    lastRenderGameId=state.game_id;
    const stage=$('#game-stage');
    if(state.game.waiting_next){
      joining=waiting=null;
      stage.dataset.game=state.game_id;
      stage.dataset.phase='ended';
      stage.dataset.shelf=Lounge.find(key)?.cat||'';
      delete stage.dataset.restoring;
      put(stage,`<section class="stage-wait next-seat" data-waiting-next>
        ${art(key)}
        <div class="next-chip">${esc(gameName(key))} · 已入座</div>
        <h2>${isHost?'准备下一局':'等房主开下一局'}</h2>
        <p class="muted" role="status">上一局已结束。${isHost?'回到准备区，和大家一起选玩法。':'你的座位已保留，开局后会自动进入。'}</p>
        <div class="row">
          ${isHost?'<button class="teal" onclick="Hub.sendAction(\'back_to_lobby\')">回准备区</button>':'<button class="teal" onclick="RoomUI.drawer()">玩家与聊天</button>'}
          ${state.ballot?'<button class="sec" data-vote-link onclick="Ballot.open()">下局投票</button>':''}
          <button class="sec" onclick="Lounge.showGuide('${key}')">怎么玩</button>
        </div>
      </section>`);
      Ballot.updateLink();
      return;
    }
    if(stage.querySelector('[data-waiting-next]'))stage._html=null;
    if(!HallAssets.has(state.game_id)){
      loadStage(stage,key);
      return;
    }
    joining=null;
    waiting=null;
    const renderer=window.GameRenderers[state.game_id];
    const restoring=stage.dataset.restoring===key;
    delete stage.dataset.restoring;
    if(restoring)renderer?.onReconnect?.();
    const sameLobby=!changedTile&&stage.dataset.game===state.game_id&&stage.dataset.phase==='lobby'&&state.game.phase==='lobby';
    const offsets=sameLobby?['.lobby-scroll','.lobby-summary','.lobby-avatars','.lobby-settings']
      .map(sel=>[sel,stage.querySelector(sel)?.scrollTop||0]):[];
    const editing=sameLobby&&stage.contains(document.activeElement)?document.activeElement:null;
    const field=editing?.matches('input[id]:not([type=checkbox],[type=radio],[type=range]),textarea[id]')?{
      id:editing.id,value:editing.value,sel:editing.selectionStart,end:editing.selectionEnd
    }:null;
    // A setting change or another player joining rebuilds the options. Preserve
    // keyboard focus only when the same control still exists, never a new action.
    const refocus=editing?.matches('button,select,input')&&!field?
      rememberControl(stage,editing):null;
    stage.dataset.game=state.game_id;
    stage.dataset.shelf=Lounge.find(key)?.cat||"";
    stage.dataset.phase=state.game.phase;
    if (renderer?.render) renderer.render(stage,state,isHost);
    else stage.innerHTML='<div class="center muted">正在加载游戏…</div>';
    Ballot.updateLink();
    if(field&&!editing.isConnected){
      const newField=document.getElementById(field.id);
      if(newField&&!newField.disabled&&stage.contains(newField)){
        newField.value=field.value;newField.focus({preventScroll:true});
        if(field.sel!=null)newField.setSelectionRange(field.sel,field.end);
      }
    }
    if(refocus&&!editing.isConnected){ArcadeLang.refresh(stage);refocus()}
    for(const [sel,top] of offsets)if(top){
      const panel=stage.querySelector(sel);
      if(panel)panel.scrollTop=top;
    }
    if(stage.dataset.phase==='lobby'||lobbyScroll)watchLobby(stage.querySelector('.lobby-scroll'));
  }

  // The mobile action strip lives outside the scrolling list. Fade an edge
  // only when there is content beyond it, including after a roster update.
  let lobbyScroll=null, lobbySize;
  function watchLobby(view) {
    if(view===lobbyScroll)return;
    lobbySize?.disconnect();
    if(lobbyScroll)lobbyScroll.onscroll=null;
    lobbyScroll=view;
    if(!view)return;
    const shade=()=>{
      if(!view.isConnected)return;
      const open=view.clientHeight>0;
      view.classList.toggle('has-above',open&&view.scrollTop>5);
      view.classList.toggle('has-below',open&&view.scrollHeight-view.clientHeight-view.scrollTop>5);
    };
    view.onscroll=shade;
    if(window.ResizeObserver){
      lobbySize=new ResizeObserver(shade);
      lobbySize.observe(view);
      for(const child of view.children)lobbySize.observe(child);
    }
    shade();
  }

  function rememberControl(stage,el){
    const query=el.tagName;
    const match=b=>el.id?b.id===el.id:el.textContent===b.textContent&&
      el.getAttribute('aria-label')===b.getAttribute('aria-label')&&
      el.getAttribute('onclick')===b.getAttribute('onclick')&&
      JSON.stringify(el.dataset)===JSON.stringify(b.dataset);
    const options=()=>[...stage.querySelectorAll(query)].filter(match);
    const index=options().indexOf(el);
    return ()=>options()[index]?.focus({preventScroll:true});
  }

  function renderChatOnly() {
    const box = document.getElementById('chat-box');
    if (!box || !state) return;
    const latest=state.chat?.at(-1)?.id;
    if(box.dataset.last===latest)return;
    RoomUI.chat(box,state.chat||[],syncing||!box.dataset.last);
  }

  function copyInvite() { if (state) copyText(`${location.origin}/?join=${state.code}`); }
  function leaveRoom() {
    if(sess&&seats.same(sess,seats.byCode(sess.code)))seats.keep(sess);
    renderHome();
  }

  function openSwitchModal() {
    if(!state||state.host_id!==state.you)return;
    const dialog=RoomUI.open('switcher','换游戏',`<h3>换游戏<button class="view-ballot" onclick="Ballot.open()">${icon('vote')} 下局投票</button></h3>
      <p class="muted">保留房间码和好友，换游戏后重新计分。</p>
      <div class="sw-finder">
        <input type="search" id="sw-query" placeholder="搜索游戏或拼音首字母" aria-label="搜索可切换的游戏">
        <select id="sw-cat" aria-label="选择分类"><option value="all">所有分类</option>
          ${Lounge.groups.map(k=>`<option value="${k}">${Lounge.cats[k]}</option>`).join('')}</select>
      </div>
      <label class="sw-now"><input type="checkbox" id="sw-now">只看当前人数可玩 <span></span></label>
      <div class="sw-grid"></div>`);
    dialog.oninput=()=>paintSwitch(true);
    paintSwitch(true);
  }
  function paintSwitch(rank=false){
    const grid=$('.sw-grid');
    if(!grid)return;
    if(!state||state.host_id!==state.you)return closeModal();
    $('.view-ballot').hidden=!state.ballot;
    const count=state.players.filter(p=>!p.is_ai).length;
    // A late vote must never put a different game under the host's finger.
    if(rank)grid.votes={...state.ballot?.tally};
    const cat=$('#sw-cat').value, now=$('#sw-now').checked;
    const rows=Lounge.all().filter(g=>!g.client_only&&(!now||Lounge.fits(g,count)&&keyFor(state)!==g.key)&&
      (cat==='all'||cat===g.cat)&&Lounge.matches(g,$('#sw-query').value))
      .sort((a,b)=>(grid.votes?.[b.key]||0)-(grid.votes?.[a.key]||0));
    $('.sw-now span').textContent=count+' 位真人 · '+rows.length+' 款';
    put(grid,rows.map(g=>{
      const disabled=count>g.max||keyFor(state)===g.key;
      const text=keyFor(state)===g.key?'正在玩':count>g.max?'人数超出':count<g.min?(g.ai?'可补 '+(g.min-count)+' AI':'还差 '+(g.min-count)+' 人'):Lounge.seats(g);
      return `<button class="sw-item" ${disabled?'disabled':''} onclick="Hub.doSwitch('${g.key}')">
        <strong data-tally="${g.key}" hidden></strong>
        ${art(g.key)}${gameName(g.key)}<small>${text}</small></button>`;
    }).join('')||'<p class="empty-state">试试其他名称或分类</p>');
    Ballot.badges(state.ballot);
  }
  function doSwitch(key) {
    const g=Lounge.find(key);
    if(!g||!state||state.you!==state.host_id||g.client_only)return;
    if(!['lobby','ended'].includes(state.game.phase) && !confirm('结束本局并切换到'+gameName(key)+'？'))return;
    closeModal();
    HallAssets.warm(g.id);
    sendAction('switch_game',{game_id:g.id,options:g.subgame?{subgame:g.subgame}:{}});
  }

  function renderLobbyPanel(title,desc,extraHtml,isHost,st) {
    const key=keyFor(st);
    const missing=Math.max(0,st.min_players-st.players.length);
    const me=st.players.find(p=>p.id===st.you);
    const chips=st.players.map(p=>`<span class="lobby-chip ${!p.connected?'is-off':p.ready?'is-ready':''}">
      <i style="background:${esc(p.color)}"></i><bdi>${esc(p.name)}</bdi>
      ${!p.connected?'离线':p.id===st.host_id?'房主':p.is_ai?'AI':p.ready?icon('check'):''}</span>`).join('');
    const fill=isHost&&st.supports_ai&&missing>1;
    const seats=st.min_players===st.max_players?st.min_players+' 人':st.min_players+'–'+st.max_players+' 人';
    return `<div class="lobby-hero${extraHtml?' has-settings':''}">
      <div class="lobby-scroll">
      <div class="lobby-summary">
      <div class="lobby-heading">${art(key)}
       <div><h2>${gameName(key)||title}</h2>
        <div class="lobby-meta">${icon('group')} ${seats}<button type="button" onclick="Lounge.showGuide('${key}')">${icon('guide')} 怎么玩</button></div>
       </div>
      </div>
      <div class="muted lobby-desc">${['avalon','werewolf','poker','truth','undercover','heart','score'].includes(key)?Lounge.tagline(key):desc}</div>
      <div class="lobby-avatars">${chips}${missing?`<button class="open-seat" onclick="RoomUI.invite()">＋ 邀请 ${missing} 人</button>`:''}</div>
      ${ArcadeLang.deckNote(st)}
      ${st.ballot?`<button class="next-vote" onclick="Ballot.open()">${icon('vote')}<span>下局投票</span>${icon('arrow')}</button>`:''}
      </div>
      ${extraHtml?`<div class="panel lobby-settings" role="region" aria-label="对局设置">${extraHtml}</div>`:''}
      </div>
      <div class="lobby-controls"><div class="lobby-actions row">
        <button class="sec" onclick="Hub.copyInvite()">${icon('copy')} 复制邀请</button>
        ${isHost&&st.supports_ai&&st.players.length<st.max_players?`<button class="sec" onclick="Hub.sendAction('add_ai')">＋ 添加 AI</button>`:''}
        ${fill?`<button class="teal ai-fill" onclick="Hub.sendAction('fill_ai')">补齐 ${missing} 位 AI</button>`:''}
        ${isHost&&!fill?`<button class="teal launch-btn" ${missing?'disabled':''} onclick="Hub.sendAction('start_game')">${missing?'还差 '+missing+' 人':icon('play')+' 开始游戏'}</button>`:''}
        ${!isHost?`<button class="${me?.ready?'sec':'teal'} ready-seat" aria-pressed="${!!me?.ready}" onclick="Hub.sendAction('ready_seat',{ready:${!me?.ready}})">${me?.ready?icon('check')+' 已准备':'我准备好了'}</button>`:''}
      </div>${isHost?'':'<p class="muted seat-wait">等待房主开始游戏</p>'}</div></div>`;
  }

  function renderEndedBanner(winner, isHost) {
    const label = typeof winner === 'string' ? winner : (winner?.name || '本局结束');
    return `
      <div class="banner win result-line" role="status">
        <span>${Lounge.icon('flag')}<bdi>${esc(label)}</bdi></span>
        ${isHost ? `<button class="sm gold" onclick="Hub.sendAction('start_game')">${Lounge.icon('time')}再来一局</button>` : ''}
      </div>`;
  }

  return {
    boot, renderHome, now, forgetSess, pickGame, quickJoin, doJoin, rejoin, parseCode,
    stats:()=>api('/api/v2/catalog'),prepareGames,
    confirmModalCreate, closeModal, sendAction, sendRaw, sendChat, copyInvite,copyText,
    leaveRoom, openSwitchModal, doSwitch, renderLobbyPanel, renderEndedBanner,
    toast, sfx, toggleMute, soundButton, confetti, esc,
    getState: () => state,
    requestRounds: () => link?.send({type:'rounds'})||false,
  };
})();
