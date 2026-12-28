/* Polished Renderers for Brain Party games: Draw&Guess, Gartic Phone, Codenames, BombParty, Wavelength */
(function () {
  const H = window.Hub;
  const esc = H.esc;

  let dgMountedKey = null, pad=null, dgRecovering=false;
  // Compare public facts once per state, before any render fast path. The hub
  // handles start and finish. Never infer a cue from a hidden word or card.
  let priorTurn;
  function resetAudio() { priorTurn=null; }
  function turnAudio(S) {
    const g=S.game, phase=g.phase;
    if (phase==='lobby'||phase==='ended'){resetAudio();return}
    const before=priorTurn;
    const now=priorTurn={
      room:S.code, id:S.game_id, phase, sub:g.subphase, turn:g.cur_pid,
      correct:g.guessed?.length, page:g.show_items?.length, book:g.show_chain,
      flipped:g.cards?.filter(c=>c.revealed).length,
      lives:S.game_id==='bombparty'?g.players.reduce((n,p)=>n+p.lives,0):0,
      words:g.used_count, votes:g.votes, step:g.step
    };
    if(!before||before.room!==now.room||before.id!==now.id||document.hidden)return;
    const changed=before.phase!==phase;
    switch(now.id){
      case 'draw_guess':
        if(changed) H.sfx(({choosing:'turn',drawing:'bell',reveal:'reveal'})[phase]);
        else if(now.correct>before.correct) H.sfx('score');
        break;
      case 'gartic':
        if(changed||now.step!==before.step) H.sfx(phase==='showcase'?'reveal':'turn');
        else if(now.book!==before.book||now.page!==before.page) H.sfx('flip');
        break;
      case 'codenames':
        if(now.flipped>before.flipped) H.sfx('flip');
        else if(now.sub!==before.sub) H.sfx(now.sub==='guess'?'bell':'turn');
        break;
      case 'bombparty':
        if(now.lives<before.lives) H.sfx('boom');
        else if(now.words>before.words) H.sfx(now.turn===S.you?'turn':'stamp');
        else if(now.votes>before.votes) H.sfx('vote');
        break;
      case 'wavelength':
        if(changed) H.sfx(phase==='reveal'?(g.last_points?'score':'reveal'):phase==='guess'?'bell':'turn');
        break;
    }
  }

  const variant=(key,val,choices,host,hint='')=>`<div class="party-variants">
    ${choices.map(([k,label])=>`<button class="sec sm" type="button" ${host?'':'disabled'} aria-pressed="${k===val}" data-key="${key}" data-value="${k}" onclick="Hub.sendAction('set_options',{${key}:${k}})">${label}</button>`).join('')}
    ${hint?`<small>${hint}</small>`:''}</div>`;
  let countdownTimer = null;

  const timeSelect = (key,val,allowed,isHost) => `<select aria-label="每轮绘画时间" ${isHost?'':'disabled'} onchange="Hub.sendAction('set_options',{${key}:+this.value})">${allowed.map(n=>`<option value="${n}" ${val===n?'selected':''}>画 ${n} 秒</option>`).join('')}</select>`;
  function picture(content){
    return /^data:image\/(?:jpeg|png);base64,[a-zA-Z0-9+/]+=*$/.test(content)?esc(content):'';
  }
  function stopClock(){clearInterval(countdownTimer);countdownTimer=null;}

  function startCountdown(textId, barId, deadlineMs, totalSec = 75) {
    clearInterval(countdownTimer);
    if (!deadlineMs) return;
    const tick = () => {
      const remMs = Math.max(0, deadlineMs - H.now());
      const rem = Math.ceil(remMs / 1000);
      const el = document.getElementById(textId);
      if (el) { el.textContent = rem + ' 秒'; el.classList.toggle('urgent',rem<=8); }
      if(!el || rem<=0) stopClock();
      const bar = document.getElementById(barId);
      if (bar) bar.style.width = Math.min(100, (remMs / (totalSec * 1000)) * 100) + '%';
    };
    tick();
    countdownTimer = setInterval(tick, 250);
  }

  const ticket=(title,subtitle='')=>`<div class="ink-ticket">
    <div class="ink-sample" aria-hidden="true"><svg viewBox="0 0 190 106" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="M31 75l65 20 71-15-50-25Z" fill="#0e1b34" opacity=".65"/>
      <path d="M57 20l91-9 13 65-91 16Z" fill="#a6eadd"/>
      <g transform="rotate(6 96 53)"><rect x="43" width="104" y="10" height="80" rx="6" fill="#fff8e9"/>
      <circle cx="85" cy="51" r="23" fill="#ffdb89"/>
      <path d="M64 39l-2-15 17 8m16 0 15-8-2 19M71 52q5-8 9 0m13 0q5-8 9 0m-23 6q6 7 8-1 4 7 8 0m-31-3-10-1m12 6-11 2m54-7 11-2m-10 7 10 2" stroke="#332e45" stroke-width="3"/>
      <path d="M84 55h5l-2 3Z" fill="#332e45"/></g>
      <path d="M131 61l25-49 10 6-28 47-11 6z" fill="#ff9d71" stroke="#6b434f" stroke-width="1.5"/>
      <path d="M126 72l2-6 4 3z" fill="#142039"/>
      <path d="M32 17v14M25 24h14m124 39v12m-6-6h12" stroke="#c9a6ff" stroke-width="3"/>
      <circle cx="30" cy="61" r="5" fill="#7ce9c4"/></svg>
    </div><h3>${title}</h3>${subtitle?'<p>'+subtitle+'</p>':''}</div>`;
  const inkHead=(prefix,mark,content,count='',literal=false)=>`<header class="ink-head">
    <small>${mark}</small><b id="${prefix}-hint">${literal?'<span data-i18n-skip>'+esc(content)+'</span>':esc(content)}</b><div>${count}<span id="${prefix}-tm"></span></div>
    <i class="timer-track"><i id="${prefix}-bar" class="timer-fill"></i></i>
  </header>`;
  function expandPrompt(el){
    const title=el.querySelector('.ink-head b');
    if(!title)return;
    const open=()=>RoomUI.open('ink-prompt','查看完整题目',
      '<h3>完整题目</h3><p data-i18n-skip>'+esc(title.textContent)+'</p><button class="teal" onclick="Hub.closeModal()">回到画板</button>');
    title.setAttribute('role','button');title.tabIndex=0;title.title='查看完整题目';
    title.onclick=open;
    title.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}};
  }
  function dgGuess(g,you){
    return g.guessed.includes(you)?'<div class="ink-correct">已猜中 · 等待其他玩家</div>':
      `<form id="dg-form" onsubmit="event.preventDefault();GameRenderers.draw_guess.guess()">
        <input id="dg-guess" aria-label="猜词" maxlength="48" placeholder="输入猜测，答错会发到聊天" autocomplete="off" enterkeyhint="send">
        <button type="submit" class="gold">猜词</button>
      </form>`;
  }
  const skip=g=>`<button class="sm sec" id="dg-skip" onclick="if(confirm('跳过本回合，让大家查看答案？'))Hub.sendAction('skip_turn',{turn:'${g.turn}'})">跳过本回合</button>`;
  function rank(g,you){
    const rows=[...g.players].sort((a,b)=>b.points-a.points),ended=g.phase==='ended';
    return rows.map((p,i)=>{
      const marker=ended?rows.findIndex(q=>q.points===p.points)+1:
        p.is_drawer?Ink.icon('pen'):p.guessed?'✓':i+1;
      return `<span style="--pen:${esc(p.color)}" class="${!ended&&p.guessed?'ink-right':''} ${p.id===you?'ink-me':''}">
        <i>${marker}</i><b>${p.id===you?'我':esc(p.name)}</b><em>${p.points}</em>
      </span>`;
    }).join('');
  }
  // ==================== DRAW & GUESS ====================
  window.GameRenderers.draw_guess = {
    cleanup() {resetAudio();stopClock();Ink.stop();dgMountedKey=pad=null;dgRecovering=false},
    onReconnect(){resetAudio();dgRecovering=true},
    saveBank() {
      const raw=document.getElementById('dg-cw').value.trim().slice(0,2000);
      const only=document.getElementById('dg-only').checked;
      const english=H.getState()?.content_lang==='en',seen=new Set();
      const words=raw.split(/[,，\n]/).map(t=>t.trim().slice(0,24)).filter(word=>{
        if(!word)return false;
        const key=english?(word.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'')||word):word;
        if(seen.has(key))return false;
        seen.add(key);
        return true;
      });
      if(only && words.length<3){H.toast('专属词库至少需要 3 个不同的词');return false}
      H.sendAction('set_options',{custom_words:words.join('，'),custom_only:only});
    },
    render(el, S, isHost) {
      turnAudio(S);
      const g = S.game;
      if (g.phase === 'lobby') {
        stopClock(); Ink.stop(); dgMountedKey = pad = null;
        if(document.querySelector('.ink-album,.ink-prompt'))H.closeModal();
        const input=document.getElementById('dg-cw');
        const draft=input?.value ?? g.options.custom_words;
        const only=document.getElementById('dg-only')?.checked ?? g.options.custom_only;
        const extra=`<div class="party-options">
          ${timeSelect('draw_time',g.options.draw_time,[45,60,75,90,120],isHost)}
          <select aria-label="轮数" ${isHost?'':'disabled'} onchange="Hub.sendAction('set_options',{rounds:+this.value})">
          ${[1,2,3,4,5].map(n=>`<option value="${n}" ${g.options.rounds===n?'selected':''}>每人画 ${n} 轮</option>`).join('')}</select></div>
          ${variant('blind',g.options.blind,[[false,'经典提示'],[true,'盲猜挑战']],isHost,g.options.blind?'不显示字数和首字。猜中额外加 10 分，画手多得 6 分。':'时间过半后揭晓首字。')}
          ${isHost?`<label class="bank-label" for="dg-cw">自定义词库 · 用逗号或换行分隔</label>
          <textarea id="dg-cw" maxlength="2000" rows="2" placeholder="小猫钓鱼，火锅，跳伞">${esc(draft)}</textarea>
          <div class="row bank-save"><label><input id="dg-only" type="checkbox" ${only?'checked':''}> 只用自定义词</label>
          <button class="sm sec" onclick="GameRenderers.draw_guess.saveBank()">保存词库</button>
          <span class="muted">已保存 ${g.options.custom_words?.split(/[,，\n]/).filter(Boolean).length||0} 个</span></div>`:''}`;
        el.innerHTML=H.renderLobbyPanel('你画我猜','轮流选词作画，其他人抢答。越早猜中得分越高，画手也能得分。',extra,isHost,S);
        return;
      }
      const drawing=g.phase==='drawing',edit=drawing&&g.is_drawer;
      const key=g.turn+':'+g.phase;
      const recovering=dgRecovering&&dgMountedKey===key;
      dgRecovering=false;
      const drawer=g.players.find(p=>p.is_drawer);
      const round='第 '+g.round+'/'+g.total_rounds+' 轮';
      if((g.phase!=='ended'&&document.querySelector('.ink-album'))||(!drawing&&document.querySelector('.ink-prompt')))H.closeModal();
      if (g.phase === 'choosing') {
        Ink.stop();dgMountedKey=pad=null;
        el.innerHTML = `<section class="ink-stage">
          ${inkHead('dg',round,g.is_drawer?'选一个词来画':(drawer?.name||'画手')+' 正在选词')}
          ${ticket(g.is_drawer?'这一笔，轮到你':'准备抢答',g.is_drawer?'时间到会自动选择第一个词':'抢先猜中多得 10 分')}
          ${g.is_drawer?`<div class="dg-choices">${g.word_choices.map((w,i)=>`<button data-role="choice" data-i18n-skip data-word="${esc(w)}"
            onclick="Hub.sendAction('choose_word',{word:this.dataset.word,turn:'${g.turn}'})"><small>0${i+1}</small>${esc(w)}</button>`).join('')}</div>`:''}
          <div id="dg-rank">${rank(g,S.you)}</div>
        </section>`;
        startCountdown('dg-tm','dg-bar',g.deadline,18);
        return;
      }
      // Seat changes, guesses and hints must never interrupt a pen or IME composition.
      if(drawing&&!recovering&&dgMountedKey===key&&pad?.cv?.isConnected){
        const hint=document.getElementById('dg-hint');
        if(g.word)hint.innerHTML='<span data-i18n-skip>'+esc(g.hint)+'</span>';
        else hint.textContent=g.hint;
        if(g.guessed.includes(S.you)&&document.getElementById('dg-form')){
          document.getElementById('dg-form').outerHTML=dgGuess(g,S.you);
        }
        document.getElementById('dg-rank').innerHTML=rank(g,S.you);
        if(isHost!==!!document.getElementById('dg-skip'))document.getElementById('dg-moderate').innerHTML=isHost?skip(g):'';
        return;
      }
      const unsent=recovering?el.querySelector('#dg-guess')?.value:'';
      Ink.stop();dgMountedKey=key;pad=null;stopClock();
      if(g.phase==='ended'){
        el.innerHTML=`${H.renderEndedBanner(g.winner,isHost)}<section class="dg-result">
            <div id="dg-rank">${rank(g,S.you)}</div>
            ${g.album.length?`<button class="teal dg-book">${Ink.icon('art')}回看画册 · ${g.album.length} 幅</button>
              <p>逐笔重播，挑一张保存。开始新局会收起本局画册。</p>`:''}
          </section>`;
        const album=el.querySelector('.dg-book');
        if(album)album.onclick=()=>Ink.gallery(g);
        return;
      }
      const label=edit?'你来画':drawing?(drawer?.name||'画手')+' 画':'答案';
      el.innerHTML=`<section class="ink-studio ${edit?'ink-author':''}">
        ${inkHead('dg',round+' · '+esc(label),g.hint,'',!!g.word)}
        ${Ink.canvas('dg',edit)}
        <aside>
          ${edit?Ink.tools('dg'):drawing?dgGuess(g,S.you):`<div class="ink-correct">${g.guessed.length} 人猜中 · ${esc(drawer?.name||'画手')} 作画</div>`}
          <div id="dg-rank">${rank(g,S.you)}</div>
          <div id="dg-moderate">${isHost&&drawing?skip(g):''}</div>
        </aside>
      </section>`;
      startCountdown('dg-tm','dg-bar',g.deadline,drawing?g.options.draw_time:4.5);
      if(drawing)expandPrompt(el);
      pad=Ink.bind(el,'dg',g,edit);
      if(unsent&&el.querySelector('#dg-guess'))el.querySelector('#dg-guess').value=unsent;
    },
    onEvent(msg) {
      if(msg.type==='draw_album')return Ink.receive(msg);
      if(msg.type==='draw_note')return H.toast(msg.text);
      pad?.receive(msg);
    },
    guess() {
      const field=document.getElementById('dg-guess');
      if(!field?.value.trim())return;
      H.sendAction('guess',{text:field.value.trim(),turn:H.getState().game.turn});
      field.value='';
    },
  };

  // ==================== GARTIC PHONE ====================
  let gtMountedStep=null,carryTimer=null;
  const lastPaper='hall_paper';
  function putDraft(id,strokes,text){
    try{
      if(!id)sessionStorage.removeItem(lastPaper);
      else sessionStorage.setItem(lastPaper,JSON.stringify({id,strokes,text,until:H.getState().game.deadline}));
    }catch{}
  }
  function restore(id,writing=false){
    try{
      const draft=JSON.parse(sessionStorage.getItem(lastPaper));
      if(draft?.id===id&&draft.until>H.now()){
        if(writing&&typeof draft.text==='string')return draft.text.slice(0,80);
        if(!writing&&Array.isArray(draft.strokes))return draft.strokes;
      }
      putDraft(null);
    }catch{}
    return writing?'':[];
  }
  function closeBook(){
    Ink.stop();stopClock();clearTimeout(carryTimer);
    if(document.querySelector('.ink-prompt'))H.closeModal();
    gtMountedStep=pad=null;putDraft(null);
  }
  // Illustrations stay in this tab, scoped to one finished book. Only visible
  // pages are requested. Advancing a page needn't reload the previous picture.
  const storyPhotos=(()=>{
    const cache=new Map(),pending=new Map();
    let book='',root=null;
    const tag=(chain,page)=>chain+'-'+page;
    const source=(item,chain,page)=>item.content||cache.get(tag(chain,page));
    function reset(next=''){
      for(const timer of pending.values())clearTimeout(timer);
      pending.clear();
      if(book!==next){cache.clear();book=next}
      root=null;
    }
    function preview(data,label){
      const view=RoomUI.open('gt-preview','查看大图','<h3></h3><img alt="画作">');
      view.querySelector('h3').textContent=label;
      view.querySelector('img').src=data;
    }
    function controls(){
      const save=root?.querySelector('#gt-save');
      if(save)save.disabled=!!root.querySelector('[data-gt-photo]:not(.gt-loaded)');
    }
    function show(node,data){
      const title='第 '+(+node.dataset.gtPhoto+1)+' 步画作';
      const img=new Image();
      img.alt=title;
      img.src=data;
      node.replaceChildren(img);
      node.classList.add('gt-loaded');
      node.setAttribute('aria-label',title+'，点开大图');
      node.disabled=false;
      node.onclick=()=>preview(data,title);
      controls();
    }
    function retry(node){
      node.disabled=false;
      node.textContent='重新加载画作';
      node.removeAttribute('aria-label');
      node.onclick=()=>request(node);
    }
    function request(node){
      const chain=+node.dataset.gtChain,page=+node.dataset.gtPhoto;
      const id=tag(chain,page);
      node.textContent='画作载入中…';
      node.disabled=true;
      if(pending.has(id))return;
      const sent=H.sendRaw({type:'gartic_picture',book,chain,page});
      if(!sent)return retry(node);
      pending.set(id,setTimeout(()=>{
        pending.delete(id);
        const current=find(chain,page);
        if(current)retry(current);
      },6500));
    }
    const find=(chain,page)=>root?.querySelector(`[data-gt-chain="${chain}"][data-gt-photo="${page}"]`);
    function receive(msg){
      if(msg.type!=='gartic_picture'||msg.book!==book)return;
      const id=tag(msg.chain,msg.page);
      clearTimeout(pending.get(id));
      pending.delete(id);
      const node=find(msg.chain,msg.page);
      const data=picture(msg.content);
      if(!data){if(node)retry(node);return}
      cache.set(id,data);
      if(node)show(node,data);
    }
    function mount(el,g,chain,items){
      if(book!==g.book)reset(g.book);
      root=el;
      for(const node of el.querySelectorAll('[data-gt-photo]')){
        const page=+node.dataset.gtPhoto;
        node.dataset.gtChain=chain;
        const data=source(items[page],chain,page);
        if(data)show(node,data);
        else request(node);
      }
      const save=el.querySelector('#gt-save');
      if(save)save.onclick=()=>{
        const album={...g.all_chains[chain], items:items.map((item,page)=>
          item.kind==='draw'?{...item,content:source(item,chain,page)||''}:item)};
        Ink.strip(album,chain);
      };
      controls();
    }
    return {mount,receive,reset,reconnect:()=>reset(book),preview};
  })();
  const card=(item,i)=>`<article class="gt-card gt-story">
    <header><b style="color:${esc(item.color)}">${esc(item.name)}</b>
      <small>${i+1} / ${{draw:'画作',guess:'看图猜句',write:'原句'}[item.kind]}</small></header>
    ${item.kind==='draw'?item.content||item.has_image?`<button type="button" class="gt-polaroid" data-gt-photo="${i}" disabled>画作载入中…</button>`:
    '<div class="gt-void">对方没有完成画作</div>':`<p data-i18n-skip>${esc(item.content)}</p>`}</article>`;
  function bookEnd(el,g,isHost){
    const current=el.querySelector('.gt-index button[aria-pressed=true]')?.dataset.story||0;
    el.innerHTML=H.renderEndedBanner('画册放映完毕',isHost)+
      `<div class="gt-index">${g.all_chains.map((c,i)=>`<button type="button" class="sm sec" data-story="${i}">${esc(c.owner)} 的画册</button>`).join('')}</div>
        <div class="gt-fullbook"><div></div><button type="button" class="teal" id="gt-save">保存这本画册</button></div>`;
    const load=i=>{
      el.querySelectorAll('[data-story]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.story===i));
      el.querySelector('.gt-fullbook>div').innerHTML=g.all_chains[i].items.map(card).join('');
      storyPhotos.mount(el,g,i,g.all_chains[i].items);
    };
    el.querySelectorAll('[data-story]').forEach(b=>b.onclick=()=>load(+b.dataset.story));
    load(+current<g.all_chains.length?+current:0);
  }
  function showcase(el,g,isHost){
    const count=g.show_items.length;
    el.innerHTML=`<section class="gt-show">
      <header><b>第 ${g.show_chain+1} / ${g.chain_count} 册</b><span>${esc(g.chain_owner)} 发起</span><i>${count} / ${g.total_steps} 步</i></header>
      <div class="gt-track">${Array.from({length:g.total_steps},(_,i)=>`<i class="${i<count?'lit':''}"></i>`).join('')}</div>
      <div class="gt-film">${count>1?card(g.show_items.at(-2),count-2):ticket('故事从这句话开始') }
        ${card(g.show_items.at(-1),count-1)}</div>
      <footer>${isHost?`<button class="sec" id="gt-prev" ${!g.show_chain&&count===1?'disabled':''}>上一步</button>
        <button class="teal" id="gt-next">${g.has_next?'下一页':'查看全部画册'}</button>`:'房主翻页后继续放映'}</footer>
      </section>`;
    storyPhotos.mount(el,g,g.show_chain,g.show_items);
    if(isHost){
      const act=action=>H.sendAction(action,{book:g.book,page:[g.show_chain,count-1]});
      el.querySelector('#gt-prev').onclick=()=>act('prev_reveal');
      el.querySelector('#gt-next').onclick=()=>act('next_reveal');
    }
  }

  window.GameRenderers.gartic = {
    onReconnect(){
      resetAudio();storyPhotos.reconnect();
      if(document.querySelector('.gt-show,.gt-fullbook'))gtMountedStep=null;
    },
    onEvent:storyPhotos.receive,
    cleanup(){resetAudio();closeBook();storyPhotos.reset()},
    render(el, S, isHost) {
      turnAudio(S);
      const g = S.game,draw=g.phase==='draw',writing=g.phase==='write'||g.phase==='guess';
      const gallery=g.phase==='showcase'||g.phase==='ended';
      const key=`${g.book}:${S.you}:${g.step}:${g.phase}`+
        (gallery?`:${g.show_chain}:${g.show_items?.length}:${isHost}`:'');
      if(gallery&&key===gtMountedStep&&el.querySelector('.gt-show,.gt-fullbook'))return;
      if(g.phase!=='ended'&&document.querySelector('.ink-export'))H.closeModal();
      if(document.querySelector('.gt-preview')&&key!==gtMountedStep)H.closeModal();
      if(g.phase!=='showcase'&&g.phase!=='ended')storyPhotos.reset();
      if(g.phase!=='lobby'&&!g.submitted&&gtMountedStep===key&&el.querySelector('#gt-cnt')){
        el.querySelector('#gt-cnt').textContent=g.submitted_count+'/'+g.total_count;
        return;
      }
      // A page reload creates a new renderer. Do not erase this tab's paper
      // until the server confirms a submission or moves past the step.
      if(!(draw||writing)||g.submitted)closeBook();
      else{
        Ink.stop();stopClock();clearTimeout(carryTimer);
        if(!draw&&document.querySelector('.ink-prompt'))H.closeModal();
      }
      if (g.phase === 'lobby') {
        el.innerHTML = H.renderLobbyPanel('画画传声筒','每人先写一句话。接到句子就画图，接到画就猜句子，最后一起翻看画册。',`<div class="party-options">${timeSelect('step_time',g.options.step_time,[40,60,90,120],isHost)}<span class="muted">写句和猜句各 40 秒</span></div>${variant('steps',g.options.steps,[[0,'随人数'],[3,'三步短篇'],[5,'五步接力']],isHost,g.options.steps===5?'写句 → 画 → 猜 → 再画 → 再猜':'')}`,isHost,S);
        return;
      }
      if(gallery)gtMountedStep=key;
      if (g.phase === 'showcase')return showcase(el,g,isHost);
      if (g.phase === 'ended')return bookEnd(el,g,isHost);
      const step='第 '+g.step+'/'+g.total_steps+' 步';
      if (g.submitted) {
        el.innerHTML=`<div class="ink-stage">
          ${inkHead('gt',step,'已提交')}
          ${ticket('等大家交卷',g.submitted_count+' / '+g.total_count+' 人完成，交齐后自动进入下一步')}
          <div class="gt-track">${Array.from({length:g.total_count},(_,i)=>`<i class="${i<g.submitted_count?'lit':''}"></i>`).join('')}</div>
        </div>`;
        startCountdown('gt-tm','gt-bar',g.deadline,draw?g.options.step_time:40);
        return;
      }
      gtMountedStep=key;
      const count=`<em id="gt-cnt">${g.submitted_count}/${g.total_count}</em>`;
      if (writing) {
        const write=g.phase==='write';
        const prompt=write?ticket('写一句可以画出来的话','加上动作和地点，看看队友能猜中多少'):
          g.prompt_item?.content?`<button type="button" class="gt-polaroid gt-source gt-loaded" aria-label="查看上一位的画作大图"><img alt="上一位的画作" src="${picture(g.prompt_item.content)}"></button>`:
          ticket('这幅画没赶上','写一句话，让故事继续吧');
        el.innerHTML=`<div class="ink-studio gt-txt-page">
          ${inkHead('gt',step,write?'创作原句':'看图猜句',count)}
          ${prompt}
          <form class="gt-write" onsubmit="event.preventDefault();GameRenderers.gartic.submitText()">
            <label for="gt-txt">${write?'画面里发生了什么？':'用一句话描述这幅画'}</label>
            <textarea id="gt-txt" rows="3" placeholder="${write?'例如，小猫坐着纸飞机去看海…':'你的答案会成为下一棒的题目…'}" maxlength="80"></textarea>
            <div><span>0 / 80</span>${write?'<button type="button" class="sec" onclick="GameRenderers.gartic.inspire()">换个灵感</button>':''}
              <button type="submit" class="teal">交卷</button></div>
          </form></div>`;
        const field=el.querySelector('#gt-txt');
        const photo=el.querySelector('.gt-source img');
        if(photo)photo.parentElement.onclick=()=>storyPhotos.preview(photo.src,photo.alt);
        const countChars=()=>{el.querySelector('.gt-write span').textContent=field.value.length+' / 80'};
        field.value=restore(key,true);
        if(field.value){countChars();H.toast('已恢复未交卷的文字')}
        field.oninput=()=>{
          countChars();
          putDraft(field.value?key:null,undefined,field.value);
        };
        field.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){e.preventDefault();this.submitText()}};
        startCountdown('gt-tm','gt-bar',g.deadline,40);
        return;
      }
      if(draw){
        const strokes=restore(key);
        el.innerHTML=`<section class="ink-studio ink-author gt-draw">
          ${inkHead('gt',step+' · 画图',g.prompt_item?.content||'自由作画',count,!!g.prompt_item?.content)}
          ${Ink.canvas('gt',true)}
          <aside>
            ${Ink.tools('gt')}
            <div class="gt-submit">
              <label><input id="gt-auto" type="checkbox" ${TableKit.load('relay-finish',true)?'checked':''}>最后 2 秒交画</label>
              <button id="gt-done" class="teal" onclick="GameRenderers.gartic.submitDraw()">画好了</button>
            </div>
          </aside>
        </section>`;
        startCountdown('gt-tm','gt-bar',g.deadline,g.options.step_time);
        expandPrompt(el);
        el.querySelector('#gt-auto').onchange=e=>TableKit.save('relay-finish',e.target.checked);
        pad=Ink.bind(el,'gt',{...g,strokes},true,items=>putDraft(key,items));
        if(strokes.length)H.toast('已恢复本页未提交的草稿');
        const deliver=()=>{
          if(key!==gtMountedStep)return;
          const left=g.deadline-H.now();
          if(left<=0)return;
          if(left<=1850&&el.querySelector('#gt-auto')?.checked&&pad?.count())this.submitDraw(true);
          else carryTimer=setTimeout(deliver,Math.max(170,Math.min(left-1850,1500)));
        };
        deliver();
      }
    },
    inspire() {
      const field=document.getElementById('gt-txt');
      const choices=(H.getState()?.game?.starters||[]).filter(t=>t!==field?.value);
      if(field&&choices.length){field.value=choices[Math.floor(Math.random()*choices.length)];field.oninput()}
    },
    submitText() {
      const val=document.getElementById('gt-txt')?.value.trim(),g=H.getState().game;
      if(!val){H.toast('写一句再交卷吧');return}
      H.sendAction('submit',{step:g.step,book:g.book,content:val});
    },
    submitDraw(auto=false){
      const cv=document.getElementById('gt-cv'),button=document.getElementById('gt-done');
      if(!cv||!button||button.disabled||pad?.cv!==cv)return;
      pad.finish();
      if(!pad.count()&&(auto||!confirm('画纸还是空的，确定交卷吗？')))return;
      const g=H.getState().game;
      button.disabled=true;
      H.sendAction('submit',{step:g.step,book:g.book,content:Ink.picture(cv)});
      setTimeout(()=>{if(button.isConnected)button.disabled=false},1200);
    },
  };

  // ==================== CODENAMES ====================
  let cnPick=-1,cnTurn='',cnPlans=new Set(),cnCover=false;
  // Remember only an opaque round marker. Never store the secret, picks
  // or clue text. Refreshing a previously viewed round starts covered.
  function returningToPrivateRound(game,round){
    try{
      const key='hall-private-'+game;
      const old=sessionStorage.getItem(key);
      sessionStorage.setItem(key,round);
      return old===round;
    }catch{return false}
  }
  function coverSharedScreen(){
    const state=H.getState(),el=document.getElementById('game-stage');
    if(!el||!state)return;
    const g=state.game;
    if(state.game_id==='codenames'&&g.is_spymaster&&g.phase==='playing'&&!cnCover&&el.querySelector('.cn-grid')){
      cnCover=true;
      cnCards(el,g);cnStatus(el,g);
    }
    if(state.game_id==='wavelength'&&g.is_psychic&&!wlMask&&el.querySelector('[data-wl=mask]')){
      wlMask=true;dial?.mask();
    }
  }
  window.addEventListener('blur',coverSharedScreen);
  window.addEventListener('pagehide',coverSharedScreen);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)coverSharedScreen()});
  const teams={red:'红队',blue:'蓝队',neutral:'路人',assassin:'杀手'};
  function sigil(role){
    const mark={
      red:'<path d="M12 1 23 12 12 23 1 12ZM12 7 7 12 12 17 17 12Z" fill-rule="evenodd"/>',
      blue:'<path d="M12 2 23 21H1ZM12 10 8 17H16Z" fill-rule="evenodd"/>',
      assassin:'<path d="M3 6 6 3 12 9 18 3 21 6 15 12 21 18 18 21 12 15 6 21 3 18 9 12Z"/>',
      neutral:'<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="4"/>',
      hidden:'<path d="M10 2H14V10H22V14H14V22H10V14H2V10H10Z"/>'
    };
    return `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${mark[role]||''}</svg>`;
  }
  function fieldNotes(g){
    const notes=g.history.slice().reverse();
    const moves=h=>h.picks.map(i=>`<span class="cn-${g.cards[i].role}" data-i18n-skip>${sigil(g.cards[i].role)}${esc(g.cards[i].word)}</span>`).join('')+
      (h.auto!=null?`<span class="cn-blue">自动 · <b data-i18n-skip>${esc(g.cards[h.auto].word)}</b></span>`:'');
    RoomUI.open('cn-notes','行动记录',`<h3>行动记录</h3>
      <p class="sheet-note">显示最近 40 条线索和已翻开的词。${g.coop?'每次结束回合，蓝队会自动翻一张自家牌。':''}</p>
      ${notes.map(h=>`<article><header class="cn-${h.team}">${sigil(h.team)}<b data-i18n-skip>${esc(h.word)} · ${h.num}</b><em>${esc(h.end||'猜词中')}</em></header>
        <div>${moves(h)||'还没有翻牌'}</div></article>`).join('')||'<p class="sheet-note">还没有线索</p>'}
      <h4>本局分队</h4>
      ${['red','blue'].map(k=>`<p class="cn-${k}">${teams[k]}　${g.players.filter(p=>p.team===k).map(p=>(p.is_spy?'队长 ':'')+esc(p.name)).join('、')||'自动'}</p>`).join('')}`);
  }
  function cnPrint(g){
    const winner=g.winner.team;
    const {text,block}=HallPrints;
    HallPrints.open({key:'codenames',names:false,accent:winner==='red'?'#ff9cab':'#91dcff',
      info:()=>({label:(g.coop?'合作':'对抗')+' · '+(g.options.double_agent?'双杀手':'单杀手'),frame:g.side+' × '+g.side+'　已翻 '+g.cards.filter(c=>c.revealed).length+' 张',
        result:g.winner.name,detail:'红队还剩 '+g.red_left+' 张　·　蓝队还剩 '+g.blue_left+' 张'}),
      draw(c,w,h){
        const dx=w/g.side,dy=h/g.side;
        g.cards.forEach((card,i)=>{
          const x=dx*(i%g.side),y=Math.floor(i/g.side)*dy;
          const color={red:'#fb8792',blue:'#71bfed',assassin:'#dcc4fc',neutral:'#e5d5bd'}[card.role];
          const pen=card.revealed?'#101d2f':color;
          block(c,x+3,y+3,dx-6,dy-6,8,card.revealed?color:'#142440',color);
          text(c,(card.revealed?'✓ ':'')+teams[card.role],x+dx/2,y+dy*.31,12,650,pen,'center',dx-12);
          HallPrints.verbatim(c,card.word,x+dx/2,y+dy*.64,Math.min(21,(dx-16)/card.word.length),800,pen,'center',dx-12);
        });
      }});
  }
  const cnLatest=g=>g.history.at(-1);
  const cnCommand=(g,action,data={})=>H.sendAction(action,{...data,match_id:g.match_id,step:g.step});
  const cnSpy=g=>g.phase==='playing'&&g.is_spymaster&&g.my_team===g.turn_team&&g.subphase==='clue';
  const cnGuess=g=>g.phase==='playing'&&!g.is_spymaster&&g.my_team===g.turn_team&&g.subphase==='guess';
  function cnCards(el,g,changed=[]){
    const selected=document.activeElement?.dataset.cell;
    const h=cnLatest(g),recent=h?.auto??h?.picks.at(-1);
    const grid=el.querySelector('.cn-grid');
    const html=g.cards.map((c,i)=>{
      const number=String.fromCharCode(65+Math.floor(i/g.side))+(i%g.side+1);
      const hidden=cnCover&&!c.revealed&&g.phase!=='ended';
      const role=hidden?'hidden':c.role;
      const plan=!hidden&&cnPlans.has(i);
      const disabled=g.phase!=='playing'||c.revealed||g.is_spymaster&&(cnCover||!cnSpy(g)||role!==g.my_team);
      const title=number+' '+c.word+' '+(role==='hidden'?'':teams[role])+(c.revealed?' 已翻开':'');
      const marks=c.mark_ids.map(id=>g.players.find(p=>p.id===id)?.name||'玩家');
      return `<button class="cn-card ${role} ${c.revealed?'rev':''} ${changed[i]?'cn-flip':''} ${recent===i?'cn-last':''} ${c.word.length>=4?'cn-long':''}"
        type="button" data-cell="${i}" title="${esc(title+(marks.length?' · '+marks.join('、')+' 标记':''))}" aria-label="${esc(title)}"
        aria-pressed="${plan||cnPick===i}" ${disabled?'disabled':''}>
        <small><u>${number}</u>${role!=='hidden'?`<i>${sigil(role)}${teams[role].slice(0,1)}</i>`:'<em></em>'}</small>
        <strong data-i18n-skip ${/^[a-z]+$/i.test(c.word)?'lang="en"':''}>${esc(c.word)}</strong>
        <span>${c.revealed?(recent===i?'刚翻开':'✓'):plan?'拟选':marks.length?`<b class="cn-marks">${c.marked?'我':'队友'}${marks.length>1?' · '+marks.length:''}</b>`:''}</span>
      </button>`;
    }).join('');
    if(grid._content!==html){grid._content=html;grid.innerHTML=html}
    if(selected!=null)grid.querySelector('[data-cell="'+selected+'"]')?.focus({preventScroll:true});
  }
  function cnStatus(el,g){
    const bar=el.querySelector('#cn-action');
    const guarded=g.phase==='playing'&&g.is_spymaster;
    const mark=g.cards[cnPick];
    if(g.phase==='ended'){
      bar.innerHTML=`<button class="sm teal" data-cn="print">保存战报</button>`;
    }else if(guarded&&cnCover){
      bar.textContent='已盖住底色';
    }else if(cnSpy(g)){
      bar.innerHTML=cnPlans.size?`<b>私选 ${cnPlans.size} 张</b><button class="sm sec" data-cn="reset">清除</button>`:'点选己方牌构思线索，仅自己可见';
    }else if(mark&&cnGuess(g)){
      bar.innerHTML=`<b data-i18n-skip>${esc(mark.word)}</b><button class="sm sec" data-cn="mark">${mark.marked?'取消标记':'队内标记'}</button>
        <button class="sm teal" data-cn="reveal">确认翻牌</button>`;
    }else{
      bar.textContent=guarded?'你是队长，只有队长看得到底色':cnGuess(g)?'点选一张词牌，再确认翻牌':'点词牌标记 · 仅队友可见';
    }
    el.querySelectorAll('[data-cell]').forEach((node,i)=>node.setAttribute('aria-pressed',i===cnPick||!cnCover&&cnPlans.has(i)));
    const b=el.querySelector('[data-cn=cover]');
    if(b){b.textContent=cnCover?'看底色':'盖底色';b.setAttribute('aria-pressed',cnCover)}
    const field=el.querySelector('#cn-compose');
    if(field)field.hidden=cnCover;
  }
  function cnLobby(g,S,isHost){
    const coop=S.players.length<4;
    const roster=coop?`<div class="cn-roster single">队长 · ${esc(S.players.find(p=>p.id===g.spymasters.red)?.name||S.players[0].name)}</div>`:
      `<div class="cn-roster">${['red','blue'].map(k=>`<button class="sm sec cn-${k}" data-team="${k}" aria-pressed="${g.my_team===k}" onclick="Hub.sendAction('join_team',{team:'${k}'})">
        <b>${sigil(k)}${g.my_team===k?'已在':'加入'}${teams[k]}</b>
        <span>${g.players.filter(p=>p.team===k).map(p=>(p.is_spy?'★ ':'')+esc(p.name)).join('、')||'等待加入'}</span></button>`).join('')}</div>`;
    return H.renderLobbyPanel('行动代号',coop?'队长给线索，队友找红牌。每结束一轮，蓝队会自动翻开一张蓝牌。':
      '两队各至少 2 人，人数不足时自动分队。队长给一个词和一个数字，队员翻牌。避开杀手，先找齐本队特工的一方获胜。',
      roster+`<div class="party-variants"><button class="sm sec" id="cn-lead" onclick="Hub.sendAction('become_spy')">我来当队长</button>
      ${isHost&&!coop?'<button class="sm sec" onclick="Hub.sendAction(\'randomize_teams\')">随机分队</button>':''}</div>`+
      variant('quick',g.options.quick,[[false,'标准 5×5'],[true,'短局 4×4']],isHost)+
      variant('double_agent',g.options.double_agent,[[false,'单杀手'],[true,'双杀手']],isHost,
        (g.options.quick?'先手 6 张，后手 5 张。':'先手 9 张，后手 8 张。')+'翻到杀手立刻落败。'),isHost,S);
  }
  window.GameRenderers.codenames={
    onReconnect(){resetAudio();cnPick=-1;coverSharedScreen()},
    cleanup(){resetAudio();cnPick=-1;cnTurn='';cnPlans.clear();cnCover=false},
    render(el,S,isHost){
      turnAudio(S);
      const g=S.game;
      if(g.phase==='lobby'){
        cnPick=-1;cnTurn='';cnCover=false;cnPlans.clear();
        el.innerHTML=cnLobby(g,S,isHost);return;
      }
      const key=g.match_id+'/'+g.step+'/'+g.phase;
      const over=g.phase==='ended';
      if(key===cnTurn&&el.querySelector('.cn-grid')&&(!over||isHost===!!el.querySelector('.result-line button'))){
        cnCards(el,g);cnStatus(el,g);return;
      }
      const continued=cnTurn.startsWith(g.match_id+'/');
      if(!continued||over)cnCover=!over&&g.is_spymaster&&
        (returningToPrivateRound('codes',g.match_id)||document.hidden);
      const changed=[...el.querySelectorAll('[data-cell]')].map((card,i)=>continued&&!card.classList.contains('rev')&&g.cards[i]?.revealed);
      cnPick=-1;cnPlans.clear();cnTurn=key;
      if(document.querySelector('.cn-notes')&&(!continued||over))H.closeModal();
      const team=g.turn_team,myTurn=team===g.my_team;
      const left=k=>`<div class="cn-${k} ${!over&&team===k?'current':''}">${sigil(k)}${teams[k]}<b>${g[k+'_left']}</b></div>`;
      const clue=g.clue;
      const owner=g.players.find(p=>p.id===g.spymasters[team]);
      const caption=over?'身份揭晓':g.subphase==='clue'?(cnSpy(g)?'轮到你出题':'等待'+teams[team]+'队长'):teams[team]+'猜词';
      const tools=`<div class="cn-stats">${left('red')}${left('blue')}
        <button class="sm sec" data-cn="history" type="button">记录</button>
        ${g.is_spymaster&&!over?'<button class="sm sec" data-cn="cover" type="button">盖底色</button>':''}</div>`;
      const composer=cnSpy(g)?`<form id="cn-compose">
          <input id="cn-w" placeholder="输入一个提示词" aria-label="提示词" maxlength="16" autocomplete="off">
          <select id="cn-n" aria-label="数量">${[1,2,3,4,5,6,7,8,9,0].map(n=>`<option value="${n}">${n} 个</option>`).join('')}</select>
          <button type="submit" class="sm gold">发线索</button></form>`:'';
      const clueBox=clue&&!over?`<div class="cn-key">
        <strong data-i18n-skip>${esc(clue.word)} · ${clue.num}</strong><span>余 ${clue.rem} 次</span>
        ${myTurn?'<button type="button" class="sm sec" data-cn="pass">结束回合</button>':''}</div>`:'';
      el.innerHTML=`${over?H.renderEndedBanner(g.winner,isHost):''}
        <div class="cn-desk" data-n="${g.side}">
          <div class="cn-head">
            ${tools}
            <div class="cn-badge"><b class="cn-${g.my_team}">${teams[g.my_team]}${g.is_spymaster?'队长':'特工'}</b>
              <span>${caption}</span><small>${g.options.double_agent?'双杀手':'单杀手'}</small></div>
            ${clueBox}${composer}
          </div>
          <div class="cn-grid"></div>
          <div class="cn-foot">
            <div id="cn-action" class="cn-guide" aria-live="polite"></div>
            <div class="cn-news">${esc(g.last_msg.replace(/^(✅|❌|💀|🎉)\s*/u,''))}</div>
            <div class="cn-notice">${g.is_spymaster&&!over?'数字 1 到 9 可多猜一次，0 代表最多 9 次。':!over?'队长　'+esc(owner?.name||''):'深色牌已翻开，浅色牌未翻开。'}</div>
          </div>
        </div>`;
      cnCards(el,g,changed);cnStatus(el,g);
      const form=el.querySelector('#cn-compose');
      if(form)form.onsubmit=e=>{
        e.preventDefault();
        const word=el.querySelector('#cn-w').value.trim();
        if(!word){H.toast('请写一个提示词');return}
        if(g.cards.some(c=>!c.revealed&&c.word.toLowerCase()===word.toLowerCase())){
          H.toast('提示词不能直接使用未翻开的牌面词');return;
        }
        cnCommand(g,'give_clue',{word,num:+el.querySelector('#cn-n').value});
      };
      el.querySelector('.cn-desk').onclick=e=>{
        const b=e.target.closest('button');
        if(!b||b.disabled)return;
        const current=H.getState().game;
        if(current.match_id!==g.match_id||current.step!==g.step)return;
        if(b.dataset.cell!=null){
          const i=+b.dataset.cell;
          if(cnSpy(g)){
            if(cnPlans.has(i))cnPlans.delete(i);else cnPlans.add(i);
            el.querySelector('#cn-n').value=String(cnPlans.size||1);
            cnCards(el,current);
          }else if(cnGuess(g))cnPick=cnPick===i?-1:i;
          else return cnCommand(g,'mark',{idx:i});
        }else{
          const op=b.dataset.cn;
          if(op==='cover'){cnCover=!cnCover;cnCards(el,current)}
          if(op==='reset'){
            cnPlans.clear();el.querySelector('#cn-n').value='1';cnCards(el,current);
          }
          if(op==='history')return fieldNotes(current);
          if(op==='print')return cnPrint(current);
          if(op==='pass'){
            if(confirm('把剩余猜词机会让给下一回合？'))cnCommand(g,'end_turn');
            return;
          }
          if((op==='reveal'||op==='mark')&&cnPick>=0){
            cnCommand(g,op,{idx:cnPick});cnPick=-1;
          }
        }
        cnStatus(el,current);
      };
      el.querySelector('.cn-grid').onkeydown=e=>{
        const delta={ArrowLeft:-1,ArrowRight:1,ArrowDown:g.side,ArrowUp:-g.side}[e.key];
        if(!delta||e.target.dataset.cell==null)return;
        e.preventDefault();
        const cells=el.querySelectorAll('[data-cell]');
        for(let i=+e.target.dataset.cell+delta;i>=0&&i<cells.length;i+=delta){
          if(!cells[i].disabled){cells[i].focus({preventScroll:true});break}
        }
      };
    }
  };

  // ==================== BOMBPARTY ====================
  let bpTimer=null,warnedFuse=null,bpViewport=null;
  const timed=(g,action,info)=>H.sendAction(action,{...info,match_id:g.match_id,seq:g.seq});
  function bpStop(){
    clearInterval(bpTimer);
    if(bpViewport)window.visualViewport?.removeEventListener('resize',bpViewport);
    bpTimer=bpViewport=null;
  }
  function bpLogo(ch){
    return `<div class="bp-machine">
      <svg class="bp-clock" viewBox="0 0 242 242" aria-hidden="true">
        <defs><radialGradient id="bp-metal" cx="33%" cy="18%" r="74%">
          <stop stop-color="#6489aa"/><stop offset=".5" stop-color="#2a4766"/><stop offset="1" stop-color="#0b1931"/>
        </radialGradient><linearGradient id="bp-gold" x2="0" y2="1"><stop stop-color="#fff5bf"/><stop offset="1" stop-color="#d28e45"/></linearGradient></defs>
        <g stroke-linejoin="round">
          <g transform="rotate(32 121 125)">
            <g id="bp-cord" stroke-linecap="round" fill="none">
              <path d="M121 34C119 -8 155 10 159 24" stroke="#51395a" stroke-width="8"/>
              <path d="M121 34C119 -8 155 10 159 24" stroke="#ffcd75" stroke-width="4"/>
              <path d="M121 34C119 -8 155 10 159 24" stroke="#fff3bf" stroke-width="1.5"/>
            </g>
            <rect x="99" y="33" width="44" height="26" rx="6" fill="url(#bp-gold)" stroke="#72422c" stroke-width="2"/>
            <path d="M104 38h33m-33 6h33" stroke="#a05b39" stroke-width="3" stroke-linecap="round"/>
            <g id="bp-flame" transform="translate(159 24)"><g class="bp-fire">
              <circle r="17" fill="#ff794d" opacity=".18"/><path d="M0-22 4-8 16-14 9-3 20 2 8 4 13 16 2 8-2 25-5 8-15 13-10 1-19-5-6-5-8-18Z" fill="#ffb056"/>
              <circle r="6" fill="#fff7c9"/></g></g>
          </g>
          <circle cx="121" cy="137" r="91" fill="url(#bp-metal)" stroke="#617b9a" stroke-width="2"/>
          <path d="M47 119Q50 79 93 66" fill="none" stroke="#c4e1ef" opacity=".25" stroke-linecap="round" stroke-width="5"/>
          <circle cx="121" cy="137" r="72" stroke="#090f22" stroke-width="5" fill="#0c1931"/>
          <circle cx="121" cy="137" r="73" stroke="#395573" stroke-width="7" fill="none"/>
          <circle id="bp-fill" cx="121" cy="137" r="73" stroke="currentColor" stroke-width="7" fill="none" pathLength="100"
            stroke-dasharray="100 100" stroke-linecap="round" transform="rotate(-90 121 137)"/>
          ${Array.from({length:36},(_,i)=>`<path transform="rotate(${i*10} 121 137)" d="M121 72v${i%3?3:6}" stroke="#afc5db" stroke-width="${i%3?1.25:2}" opacity="${i%3?.32:.65}"/>`).join('')}
          ${[45,135,225,315].map(a=>`<g transform="rotate(${a} 121 137)"><circle cx="121" cy="54" r="4" fill="#92a9c4"/><path d="M119 54h4" stroke="#263852" stroke-width="2"/></g>`).join('')}
        </g>
      </svg>
      <div class="bp-face"><b class="bomb-char">${esc(ch)}</b><span id="bp-left"></span></div>
    </div>`;
  }
  const heart=`<svg viewBox="0 0 22 20" fill="currentColor" aria-hidden="true"><path d="M11 19C9 17 1 12 1 7a5.6 5.6 0 0 1 10-4 5.6 5.6 0 0 1 10 4c0 5-8 10-10 12Z"/></svg>`;
  function bpSeats(g,you){
    const pos=Math.max(0,g.players.findIndex(p=>p.id===g.cur_pid));
    const rotated=[...g.players.slice(pos),...g.players.slice(0,pos)].sort((a,b)=>+!a.lives-+!b.lives);
    return rotated.map((p,i)=>`<div class="bp-player ${p.id===you?'self':''} ${!p.lives?'out':''} ${g.cur_pid===p.id?'current':''}">
      <div><i style="--seat:${esc(p.color)}">${esc([...p.name][0])}</i><b>${esc(p.name)}${p.id===you?' · 我':''}</b></div>
      <span><em role="img" aria-label="${p.lives?p.lives+' 颗心':'出局'}">${p.lives?heart.repeat(Math.min(5,p.lives)):'出局'}</em><small>${p.words} 词</small></span>
      ${i===1&&g.cur_pid&&p.lives?'<u>下一位</u>':''}
    </div>`).join('');
  }
  function bpLobby(g,S,isHost){
    const opts=g.options,latin=g.alphabet==='latin';
    return H.renderLobbyPanel('词语拆弹','轮流接词，不能重复。每接一词会缩短 0.35 秒，超时扣一颗心。最后一人至少接对一个词才算获胜。',
      `<div class="party-variants">${['contains','chain'].map(k=>`<button class="sm sec" data-bp-mode="${k}" aria-pressed="${opts.mode===k}" ${isHost?'':'disabled'}
        onclick="Hub.sendAction('set_options',{mode:'${k}'})">${k==='chain'?'首尾接龙':'包含指定字'}</button>`).join('')}</div>
      <div class="party-options">
        <select aria-label="生命数" ${isHost?'':'disabled'} onchange="Hub.sendAction('set_options',{lives:+this.value})">
          ${[1,2,3,4,5].map(n=>`<option value="${n}" ${opts.lives===n?'selected':''}>每人 ${n} 颗心</option>`).join('')}</select>
        <select aria-label="词语判定" ${isHost&&!g.dictionary_locked?'':'disabled'} onchange="Hub.sendAction('set_options',{strict:this.value==='yes'})">
          <option value="no">自由组词</option><option value="yes" ${opts.strict?'selected':''}>内置词典</option></select></div>`+
      variant('four',opts.four,[[false,latin?'2 到 12 个字母':'2 到 8 字'],[true,latin?'四字母挑战':'四字挑战']],isHost,opts.strict?(g.dictionary_locked?'人机局双方共用词典。':'')+'内置 '+g.dictionary_size+' 个词。接龙无词可接时自动换字。':'可用词典外的词。至少有两名其他真人在场，才能投票质疑。')+
      variant('blitz',opts.blitz,[[false,'经典 · 12 秒'],[true,'闪电 · 7 秒']],isHost)+
      variant('kit',opts.kit,[[false,'徒手拆弹'],[true,'道具局']],isHost,opts.kit?'每人每局可换字、续时各一次。换字不重置计时，续时加 3 秒。':''),isHost,S);
  }
  function bpPrint(g){
    const rows=g.players.map((p,i)=>({num:i+1,name:p.name,color:p.color,win:p.id===g.winner.id,
        cells:[String(p.lives),String(p.words)]})).sort((a,b)=>+b.win-+a.win||b.cells[1]-a.cells[1]);
    TableKit.record({key:'bombparty',rows,columns:['剩余生命','成功接词'],label:g.mode==='chain'?'首尾接龙':'包含指定字',
      frame:(g.options.blitz?'闪电':'经典')+(g.options.four?(g.alphabet==='latin'?' · 四字母词':' · 四字'):'')+(g.options.kit?' · 道具局':''),
      detail:g.players.length+' 人参赛　·　共接 '+g.used_count+' 词',title:names=>g.no_contest?g.winner.name:names[0]+' 拆弹成功'});
  }
  function bpBook(g,open=null){
    const panel=open||RoomUI.open('bp-book','接词记录','<h3>接词记录</h3><div class="bp-log"></div>');
    const list=panel.querySelector('.bp-log');
    if(list.dataset.count===String(g.used_count))return;
    const top=panel.scrollTop,old=list.offsetHeight;
    list.dataset.count=g.used_count;
    list.innerHTML=`<p class="sheet-note" role="status">本局已接 ${g.used_count} 词。最近 60 词按时间倒序排列，质疑成立的词不计入。</p>
      ${g.records.slice().reverse().map(([w,pid],j)=>{
        const person=g.players.find(p=>p.id===pid);
        return `<p><i>${g.used_count-j}</i><b data-i18n-skip>${esc(w)}</b><em style="color:${esc(person?.color||'#ddd')}">${esc(person?.name||'')}</em></p>`;
      }).join('')||'<p class="sheet-note">还没有成功接词</p>'}`;
    if(top>0)panel.scrollTop=top+list.offsetHeight-old;
  }
  function bpVote(el,g){
    const box=el.querySelector('.bp-clash');
    if(!box)return;
    box.innerHTML=g.last_word?
      `<div><small>${esc(g.last_submitter)}</small><b data-i18n-skip>${esc(g.last_word)}</b></div>
      ${g.can_challenge?`<button type="button" class="sm sec" data-bp="challenge">质疑 ${g.votes}/${g.needed}</button>`:
         g.votes?`<em>${g.voted?'已质疑':'质疑'} ${g.votes}/${g.needed}</em>`:'<em>上一词</em>'}`:
      g.loss?`<div class="bp-loss">${esc(g.loss)}</div>`:'';
  }
  function bpToolButtons(el,g){
    const power=el.querySelector('.bp-gear');
    if(!power)return;
    power.innerHTML=['reroll','extend'].map(k=>`<button type="button" class="sm sec" data-bp="${k}" ${g.tools[k]?'':'disabled'}>
      ${k==='reroll'?'换字':'续时 3 秒'}${g.tools[k]?'':' · 已用'}</button>`).join('');
  }
  function bpClock(el,g,mine){
    clearInterval(bpTimer);
    const fill=el.querySelector('#bp-fill'),time=el.querySelector('#bp-left'),shell=el.querySelector('.bp-room');
    const cord=el.querySelector('#bp-cord'),flame=el.querySelector('#bp-flame');
    const path=cord.firstElementChild,length=path.getTotalLength();
    const total=Math.max(.1,g.fuse_dur+g.extra);
    let previous=(g.deadline-H.now())/1000;
    function tick(){
      if(!shell.isConnected){clearInterval(bpTimer);return}
      const seconds=Math.max(0,(g.deadline-H.now())/1000);
      const left=Math.min(1,seconds/total);
      fill.setAttribute('stroke-dashoffset',100-100*left);
      const point=path.getPointAtLength(length*left);
      cord.setAttribute('stroke-dasharray',length*left+' '+length);
      flame.setAttribute('transform',`translate(${point.x} ${point.y})`);
      time.textContent=seconds.toFixed(1)+' 秒';
      shell.classList.toggle('danger-time',seconds<=3);
      if(mine&&previous>2&&seconds<=2&&seconds>1.5&&warnedFuse!==g.deadline){
        warnedFuse=g.deadline;
        if(!document.hidden)H.sfx('timer');
      }
      previous=seconds;
      if(seconds===0)clearInterval(bpTimer);
    }
    bpTimer=setInterval(tick,66);tick();
  }
  window.GameRenderers.bombparty={
    onReconnect:resetAudio,
    cleanup(){bpStop();resetAudio();warnedFuse=null},
    render(el,S,isHost){
      turnAudio(S);
      const g=S.game,over=g.phase==='ended',mine=g.cur_pid===S.you;
      const prev=el.querySelector('.bp-room');
      if(g.phase==='lobby'){
        bpStop();
        if(document.querySelector('.bp-book'))H.closeModal();
        el.innerHTML=bpLobby(g,S,isHost);return;
      }
      const key=g.match_id+'-'+g.seq;
      if(!over&&prev?.dataset.ticket===key){
        // A vote, power-up or reconnect should not replace the IME field.
        bpVote(el,g);bpToolButtons(el,g);bpClock(el,g,mine);
        el.querySelector('.bp-extra').textContent=g.last_tool;
        return;
      }
      bpStop();
      const book=document.querySelector('.bp-book');
      if(book){
        if(mine||over||!prev)H.closeModal();
        else bpBook(g,book);
      }
      const holder=g.players.find(p=>p.id===g.cur_pid),own=g.players.find(p=>p.id===S.you);
      const chain=g.mode==='chain',four=g.options.four,latin=g.alphabet==='latin';
      const target=(chain?'首字为':'含有')+'「'+esc(g.prompt_char)+'」';
      const tag=(latin?(four?'四字母词':'2–12 字母'):(four?'四字词':'2–8 字'))+' · '+(g.options.strict?'内置词典':'自由组词')+(g.options.blitz?' · 闪电':'');
      const turn=mine?(g.last_chance?'最后一词，接对即胜':'轮到我了'):(holder?.name||'')+' 正在拆弹';
      const end=`<div class="bp-result">${H.renderEndedBanner(g.winner,isHost)}
        <p class="bp-loss">${esc(g.loss)}</p><button type="button" data-bp="print" class="teal sm">保存战报</button></div>`;
      const count=g.players.filter(p=>p.lives).length;
      el.innerHTML=`<section class="bp-room ${mine?'bp-mine':''} ${over?'bp-end':''}" data-ticket="${key}">
        <header><b>${over?'本局回顾':esc(turn)}</b><span>${count} / ${g.players.length} 人存活</span>
          <button type="button" data-bp="book" class="sm sec">记录 · ${g.used_count}</button></header>
        ${over?end:`<div class="bp-console">
          <div class="bp-screen">
            ${bpLogo(g.prompt_char)}
            <div class="bp-rule"><b>${target}</b><span>${tag}</span></div>
          </div>
          <div class="bp-control">
            <div class="bp-clash"></div>
            ${mine?`<form id="bp-form" autocomplete="off">
              <input id="bp-inp" maxlength="24" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${chain?'用「'+esc(g.prompt_char)+'」开头':'输入含「'+esc(g.prompt_char)+'」的词'}" aria-label="输入词语" enterkeyhint="send">
              <button type="submit" class="gold">拆弹</button>
              <div class="bp-check" role="status"></div>
            </form>${g.tools?'<div class="bp-gear"></div>':''}`:
              `<div class="bp-standby">${own?.lives?'想好你的备选词':'本局已出局，可以继续观战'}</div>`}
            <span class="bp-extra">${esc(g.last_tool)}</span>
          </div>
        </div>`}
        <div class="bp-seats" data-count="${g.players.length}">${bpSeats(g,S.you)}</div>
        <div class="bp-trail">${g.trail.map(w=>`<b data-i18n-skip>${esc(w)}</b>`).join('')}</div>
        </section>`;
      const shell=el.querySelector('.bp-room');
      shell.onclick=e=>{
        const op=e.target.closest('button[data-bp]')?.dataset.bp;
        if(!op)return;
        if(op==='book')return bpBook(g);
        if(op==='print')return bpPrint(g);
        if(['reroll','extend','challenge'].includes(op))timed(g,op);
      };
      if(over)return;
      bpVote(el,g);bpToolButtons(el,g);bpClock(el,g,mine);
      if(g.loss&&prev&&!RoomUI.reduced())TableKit.burst(el.querySelector('.bp-machine'),false);
      if(mine){
        const field=el.querySelector('#bp-inp'),status=el.querySelector('.bp-check');
        let composing=false;
        function check(){
          const raw=field.value.trim(),w=latin?raw.toLowerCase():raw;
          const note=!w?'':latin&&!/^[A-Za-z]+$/.test(raw)?'只能填英文字母':
            !latin&&!/^[一-龥]+$/.test(w)?'只能填汉字':
            four&&w.length!==4?(latin?'这局只接四字母词':'这局只接四字词'):
            w.length<2||w.length>(latin?12:8)?(latin?'请输入 2–12 个英文字母':'请输入 2 到 8 个字'):
            chain&&!w.startsWith(g.prompt_char)?'请用「'+g.prompt_char+'」开头':
            !chain&&!w.includes(g.prompt_char)?'请加上「'+g.prompt_char+'」':
            g.recent.includes(w)?'这个词刚用过了':'';
          status.textContent=note||(!w?'':w.length+(latin?' 字母':' 字')+(g.options.strict?' · 提交后查词典':' · 可以提交'));
          status.classList.toggle('warning',!!note);
          return !!w&&!note;
        }
        field.oncompositionstart=()=>{composing=true};
        field.oncompositionend=()=>{composing=false;check()};
        field.oninput=()=>{if(!composing)check()};
        field.onkeydown=e=>{if(e.key==='Enter'&&(e.isComposing||e.keyCode===229))e.stopPropagation()};
        el.querySelector('#bp-form').onsubmit=e=>{
          e.preventDefault();
          if(composing)return;
          if(check())timed(g,'submit',{word:field.value.trim()});
          field.select();
        };
        const vv=window.visualViewport;
        bpViewport=()=>shell.classList.toggle('bp-typing',!!vv&&vv.height<innerHeight*.8&&document.activeElement===field);
        vv?.addEventListener('resize',bpViewport);
        field.onfocus=field.onblur=bpViewport;
        if(!document.activeElement?.matches('textarea,input'))field.focus({preventScroll:true});
      }
    },
  };

  // ==================== WAVELENGTH ====================
  let dial=null,wlTimer=null,wlMask=false;
  const sendWL=(g,action,data={})=>H.sendAction(action,{...data,round:g.round,match_id:g.match_id});
  function wlLobby(g,S,isHost){
    const versus=g.mode==='versus';
    const choices=`<div class="party-variants">
      ${[['coop','合作冲分'],['versus','红蓝对抗']].map(([m,n])=>`<button class="sm sec" data-wl-mode="${m}" aria-pressed="${g.mode===m}"
        ${isHost?'':'disabled'} onclick="Hub.sendAction('set_options',{mode:'${m}'})">${n}</button>`).join('')}</div>`;
    const roster=`<div class="team-rows">${['red','blue'].map(k=>`<div class="team-${k}"><b>${teams[k]}</b>
      <div>${g.players.filter(p=>p.team===k).map(p=>esc(p.name)).join('、')||'等待加入'}</div>
      <button class="sm sec" ${g.players.some(p=>p.id===S.you&&p.team===k)?'disabled':''} onclick="Hub.sendAction('join_team',{team:'${k}'})">加入</button>
      </div>`).join('')}</div>`;
    const opts=versus?roster+
      variant('target_score',g.options.target_score,[[6,'6 分'],[10,'10 分'],[14,'14 分']],isHost,'每队至少 2 人，先达到目标且领先的一队获胜。')+
      variant('intercept',g.options.intercept,[[false,'经典对抗'],[true,'左右竞猜']],isHost,g.options.intercept?'对手锁定后，另一队有 12 秒猜靶心在指针哪边。猜对得 1 分，对手命中 4 分区则无效。':''):
      variant('rounds',g.options.rounds,[[4,'4 轮'],[7,'7 轮'],[10,'10 轮']],isHost,'合作目标 '+g.coop_goal+' 分，每轮平均至少 2 分即可达成。')+
      variant('risk',g.options.risk,[[false,'经典合作'],[true,'双倍挑战']],isHost,g.options.risk?'全队一局可押一次双倍，误差不超过 11 得双倍，否则本轮 0 分。':'');
    return H.renderLobbyPanel('波长','出题官看秘密靶心，给队友一条联想线索。队友按两端的词义拖针，越靠近金色中心，得分越高。',choices+opts,isHost,S);
  }
  const wlAngle=v=>Math.PI*(1+v/100);
  const wlXY=(value,r)=>[280+Math.cos(wlAngle(value))*r,267+Math.sin(wlAngle(value))*r];
  function gauge(cv,value,target,alpha=1){
    const c=cv.getContext('2d'),{block,text,dot}=HallPrints;
    c.setTransform(cv.width/560,0,0,cv.height/312,0,0);
    c.clearRect(0,0,560,312);
    const arc=(radius,a,b,color,width)=>{
      c.beginPath();c.arc(280,267,radius,wlAngle(a),wlAngle(b));
      c.lineWidth=width;c.strokeStyle=color;c.stroke();
    };
    const radial=(v,from,to,color,width)=>{
      c.beginPath();c.moveTo(...wlXY(v,from));c.lineTo(...wlXY(v,to));
      c.strokeStyle=color;c.lineWidth=width;c.stroke();
    };
    const metal=c.createLinearGradient(37,60,518,108);
    ['#9e7555','#ffe8b6','#b3885f','#ffdfaf','#97694a'].forEach((a,i)=>metal.addColorStop(i/4,a));
    const sky=c.createRadialGradient(280,257,4,280,258,265);
    sky.addColorStop(0,'#2c5570');sky.addColorStop(.72,'#0b243f');sky.addColorStop(.92,'#071125');sky.addColorStop(1,'#172740');
    c.beginPath();c.moveTo(17,273);c.arc(280,267,263,Math.PI,2*Math.PI);
    c.lineTo(543,273);c.closePath();c.fillStyle=sky;c.fill();
    arc(260,0,100,metal,5);
    arc(253,0,100,'#a1b4ca65',1);
    arc(219,0,100,'#d2c19a69',1);
    for(const r of [57,96,136,178])arc(r,0,100,'#9dd5f21e',1);
    for(let i=0;i<=100;i+=5)radial(i,53,202,i===50?'#d8ecff5d':'#9dd5f220',1);
    for(let i=0;i<=100;i++){
      const major=i%10===0;
      radial(i,major?199:i%5?211:205,218,major?'#ffe5b1':i%5?'#9dcae780':'#bbd5e8',major?2.5:1.5);
      if(major){
        const [x,y]=wlXY(i,236);
        text(c,String(i),x,y-(i===0||i===100?9:0),17,680,'#edede8','center');
      }
    }
    if(target!=null){
      const a=target;
      c.save();c.globalAlpha=alpha;
      for(const [width,color] of [[17,'#63e3df'],[11,'#ff976e'],[5,'#ffdf75']]){
        const min=Math.max(0,a-width*alpha),max=Math.min(100,a+width*alpha);
        const beam=c.createRadialGradient(280,267,40,280,267,175);
        beam.addColorStop(0,color+'50');beam.addColorStop(.68,color+'ed');beam.addColorStop(1,color);
        arc(123,min,max,beam,148);
      }
      radial(a,49,217,'#fff7cd',2);
      for(const [offset,score] of [[-14,2],[-8,3],[0,4],[8,3],[14,2]]){
        const v=a+offset;
        if(v>2.3&&v<97.7)text(c,score,...wlXY(v,173),19,850,'#111f34','center');
      }
      c.restore();
    }
    block(c,7,268,546,24,9,'#203759','#8ca1b866');
    block(c,11,271,538,3,1.5,metal);
    for(const x of [29,531]){
      dot(c,x,281,5,'#b49573');block(c,x-3,280,6,1.6,.5,'#544737');
    }
    if(value!=null){
      c.save();c.translate(280,267);c.rotate(wlAngle(value));
      c.shadowBlur=9;c.shadowColor='#050710c0';c.shadowOffsetY=4;
      c.beginPath();c.moveTo(2,-7);c.lineTo(212,0);c.lineTo(2,7);c.closePath();
      c.fillStyle='#ff5269';c.strokeStyle='#472030';c.lineWidth=2;c.stroke();c.fill();
      c.shadowColor='transparent';
      c.beginPath();c.moveTo(3,-5);c.lineTo(198,0);c.lineTo(3,0);c.closePath();c.fillStyle='#ffafb0';c.fill();
      c.restore();
    }
    dot(c,280,267,40,'#071426');dot(c,280,267,37,metal);dot(c,280,267,33,'#1a3049');dot(c,280,267,29,'#0b1931');
    text(c,value==null?(target==null?'?':target):Math.round(value),280,267,26,800,
      value==null&&target!=null?'#ffd783':'#eef6ff','center',55);
  }
  function station(cv,g,animate){
    const get=()=>H.getState().game;
    const range=document.getElementById('wl-rng'),number=document.getElementById('wl-number');
    let local=g.dial,pointer=null,pressed=false,raf=0,now=g.dial,drag=false;
    const target=()=>g.is_psychic&&wlMask&&!['reveal','ended'].includes(g.phase)?null:g.target;
    function draw(value,a=1){
      now=value;
      gauge(cv,g.phase==='clue'?null:value,target(),a);
    }
    function show(v,smooth=false){
      cancelAnimationFrame(raf);
      local=+v;
      if(range)range.value=local;
      if(number)number.textContent=local;
      if(smooth&&!RoomUI.reduced()&&Math.abs(now-local)>1){
        const from=now,start=performance.now();
        const tick=t=>{
          const f=Math.min(1,Math.max(0,t-start)/180);
          draw(from+(local-from)*(1-(1-f)**3));
          if(f<1)raf=requestAnimationFrame(tick);
        };
        raf=requestAnimationFrame(tick);
      }else draw(local);
    }
    if(g.phase==='reveal'&&animate&&!RoomUI.reduced()){
      const start=performance.now();
      const tick=t=>{
        const f=Math.min(1,Math.max(0,t-start)/550);
        draw(local,1-(1-f)**3);
        if(f<1)raf=requestAnimationFrame(tick);
      };
      raf=requestAnimationFrame(tick);
    }else show(g.dial);
    const sync=next=>{
      const label=document.getElementById('wl-user');
      const user=next.players.find(p=>p.id===next.tuner);
      if(label)label.textContent=user?(user.id===H.getState().you?'你':user.name)+' 调到了 '+next.dial:
        next.can_guess?'先点选刻度或拖动滑杆，再锁定':'等待队友选定位置';
      cv.closest('.wl-table')?.querySelectorAll('.wl-lock button').forEach(b=>{b.disabled=!next.tuner});
      if(next.dial!==local&&!pressed&&pointer==null)show(next.dial,true);
    };
    const commit=v=>{
      if(!cv.isConnected||get().phase!=='guess')return;
      show(Math.max(0,Math.min(100,v)));sendWL(g,'move_dial',{value:local});
    };
    if(g.can_guess){
      const read=e=>{
        const b=cv.getBoundingClientRect();
        const x=(e.clientX-b.left)*560/b.width-280,y=267-(e.clientY-b.top)*312/b.height;
        if(Math.hypot(x,y)<34)return;
        const angle=Math.atan2(Math.max(0,y),x);
        show(Math.round(100-angle/Math.PI*100));drag=true;
      };
      cv.onpointerdown=e=>{
        if(pointer!=null||!e.isPrimary||e.button!==0)return;
        pointer=e.pointerId;drag=false;e.preventDefault();cv.setPointerCapture(pointer);read(e);
      };
      cv.onpointermove=e=>{if(e.pointerId===pointer)read(e)};
      cv.onpointerup=cv.onlostpointercapture=cv.onpointercancel=e=>{
        if(pointer!==e.pointerId)return;
        pointer=null;
        if(e.type==='pointerup'){read(e);if(drag)commit(local)}
        else show(get().dial);
      };
      range.onpointerdown=()=>{pressed=true};
      range.oninput=()=>show(+range.value);
      range.onchange=()=>{pressed=false;commit(+range.value)};
      range.onpointerup=()=>{
        pressed=false;
        // The range thumb doesn't fire change on a tap at its initial value.
        if(!get().tuner&&+range.value===get().dial)commit(+range.value);
      };
      range.onkeydown=e=>{
        if(e.key==='Enter'||e.key===' '){e.preventDefault();commit(+range.value)}
      };
      range.onpointercancel=()=>{pressed=false;show(get().dial)};
    }
    return {sync,cv,nudge:d=>commit(local+d),mask:()=>{
      show(local);shadeDial(cv.closest('.wl-table'));
    },lock:double=>{
      if(pointer!=null||pressed||!get().tuner)return;
      if(double&&!confirm('使用本局唯一一次双倍机会？误差超过 11 会得 0 分。'))return;
      sendWL(g,'lock_guess',{double,expected:local});
    },stop:()=>cancelAnimationFrame(raf)};
  }
  function wlHistory(g){
    const marks=h=>`<div class="wl-strip"><i style="left:${h.target}%"></i><b style="left:${h.dial}%"></b></div>`;
    RoomUI.open('wl-record','调频记录',`<h3>调频记录</h3>
      <p class="sheet-note">金色圆点为靶心，红线为指针。保留最近 24 轮。</p>
      ${g.history.slice().reverse().map(h=>`<article>
        <div><b>${g.mode==='versus'?teams[h.team]:'第 '+h.round+' 轮'}</b>
          <span data-i18n-skip>${esc(h.clue)}</span><em>${h.double?'双倍 ':''}+${h.pts}</em></div>
        ${marks(h)}<div><small data-i18n-skip>${esc(h.pair[0])}</small><small>偏差 ${h.diff}</small><small data-i18n-skip>${esc(h.pair[1])}</small></div>
        ${h.counter?`<p>对手${{left:'猜左',right:'猜右',skip:'跳过'}[h.counter]}　+${h.bonus}</p>`:''}</article>`).join('')||
        '<p class="sheet-note">第一轮揭晓后，这里会有记录。</p>'}`);
  }
  function wlResult(g){
    const {dot,block,text}=HallPrints;
    const versus=g.mode==='versus',rows=g.history.slice(-10);
    const average=(rows.reduce((n,h)=>n+h.diff,0)/Math.max(1,rows.length)).toFixed(1);
    HallPrints.open({key:'wavelength',accent:'#ffcd81',names:false,
      info:()=>({label:versus?'红蓝对抗':'合作冲分',frame:'共 '+g.round+' 轮',
        result:versus?teams[g.winner.team]+'胜利　'+g.scores.red+' 比 '+g.scores.blue:g.winner.name,
        detail:(rows.length<g.round?'最近 '+rows.length+' 轮':'本局')+'平均偏差 '+average+'　·　金点为靶心'}),
      draw(c,w,h){
        const rh=(h-16)/rows.length;
        rows.forEach((m,i)=>{
          const y=8+rh*i,mid=y+rh/2;
          block(c,1,y+3,w-2,rh-6,9,i%2?'#192b46':'#11213a');
          text(c,'#'+m.round,13,mid,15,650,versus?(m.team==='red'?'#ffa7b2':'#8fceff'):'#c3d9ee');
          const letters=Array.from(m.clue),max=/[^\x00-\x7f]/u.test(m.clue)?10:17;
          const lines=[m.clue];
          if(letters.length>max){
            const half=Math.round(letters.length/2);
            const spaces=letters.map((ch,k)=>ch===' '?k:-1).filter(k=>k>0&&Math.abs(half-k)<=4);
            const split=spaces.sort((a,b)=>Math.abs(a-half)-Math.abs(b-half))[0]||half;
            lines.splice(0,1,letters.slice(0,split).join(''),letters.slice(split).join('').trimStart());
          }
          const size=lines.length===1?15:rh<47?12:14;
          lines.forEach((line,k)=>HallPrints.verbatim(c,line,47,mid+(k-(lines.length-1)/2)*(size+2),
            size,670,'#e2eeff','left',156));
          block(c,217,mid-2,156,4,2,'#6781a1');
          dot(c,217+m.target*1.56,mid,7,'#ffcf75');
          block(c,215+m.dial*1.56,mid-11,4,22,1,'#fc6a78');
          text(c,(m.double?'×2 ':'')+'+'+m.pts,w-13,mid,17,740,m.pts?'#95f2cf':'#a7bdd2','right',67);
        });
      }});
  }
  const wlBonus=h=>h?.bonus?'对手猜中方向，加 1 分':h?.diff<=5?'命中 4 分区，对手不计分':h?.counter==='skip'?'对手放弃竞猜':!h?.counter?'对手未在时限内作答':'对手未猜中方向';
  function wlControls(g,isHost){
    const live=g.players.find(p=>p.is_psychic);
    const versus=g.mode==='versus';
    const clue=`<div class="wl-call"><small>线索</small><b data-i18n-skip>${esc(g.clue)}</b></div>`;
    if(g.phase==='clue'){
      const who=versus?teams[live.team]+' · '+live.name:live.name;
      if(!g.is_psychic)return `<div class="wl-idle"><b>${esc(who)} 正在出题</b><p>等线索出现，再用两端的概念来判断位置。</p></div>`;
      return `<div class="wl-idle"><b>你来出题</b><p>只有你能看到靶心，给队友一个联想词。</p></div>
        <form id="wl-form"><input type="text" id="wl-c" aria-label="联想线索" autocomplete="off" maxlength="32" enterkeyhint="send" placeholder="输入联想词">
        <button class="gold" type="submit">发线索</button></form>`;
    }
    if(g.phase==='guess'){
      if(!g.can_guess)return clue+`<p class="wl-hint">${g.is_psychic?'队友正在调频，等他们锁定':teams[live.team]+' 正在调频'}</p>
        <span class="wl-tuner" id="wl-user"></span>`;
      return clue+`<div class="wl-readout">
        <button class="sm sec" data-wl="minus" aria-label="向左微调">−</button>
        <input aria-label="指针位置" type="range" min="0" max="100" value="${g.dial}" id="wl-rng" data-round="${g.round}">
        <button class="sm sec" data-wl="plus" aria-label="向右微调">＋</button><output id="wl-number">${g.dial}</output>
        </div>
        <span class="wl-tuner" id="wl-user" role="status">先点选刻度或拖动滑杆，再锁定</span>
        <div class="wl-lock">
          <button class="gold" data-wl="lock">锁定并揭晓</button>
          ${g.can_double?'<button class="sec" data-wl="double">押双倍</button><small>仅一次 · 误差不超过 11 翻倍，否则本轮 0 分</small>':''}
        </div>`;
    }
    if(g.phase==='intercept'){
      return clue+`<div class="wl-idle"><b>${g.can_intercept?'靶心在指针的哪一边？':'另一队正在猜方向'}</b>
        <span id="wl-tm"></span><p>猜中得 1 分，命中 4 分区则不计。</p></div>
        ${g.can_intercept?`<div class="wl-guess">
          <button class="sec" data-wl="left">猜左边</button><button class="sec sm" data-wl="skip">跳过</button>
          <button class="sec" data-wl="right">猜右边</button></div>`:''}`;
    }
    const h=g.history.at(-1);
    const final=versus?Math.max(g.scores.blue,g.scores.red)>=g.options.target_score&&g.scores.blue!==g.scores.red:g.round>=g.max_rounds;
    return clue+`<div class="wl-outcome">
      <b>${versus?teams[h.team]:h.double?'双倍挑战':'本轮'} +${h.pts} 分</b>
      <p>目标 ${g.target}　指针 ${g.dial}　误差 ${h.diff}</p>
      ${versus&&g.options.intercept?`<small>${wlBonus(h)}</small>`:''}
      </div>
      <div class="wl-guess">${g.phase==='ended'?'<button class="teal" data-wl="print">保存战报</button>':isHost||g.is_psychic?
        `<button class="teal" data-wl="next">${final?'查看结果':'下一回合'}</button>`:'等待房主或出题官继续'}</div>`;
  }

  function stopDial(){
    clearInterval(wlTimer);wlTimer=null;
    dial?.stop();dial=null;
  }
  function shadeDial(box){
    const mask=box?.querySelector('[data-wl=mask]');
    if(mask){
      mask.textContent=wlMask?'看靶心':'盖靶心';
      mask.setAttribute('aria-pressed',wlMask);
    }
  }
  window.GameRenderers.wavelength={
    onReconnect(){resetAudio();stopDial();wlMask=true},
    cleanup(){resetAudio();stopDial();wlMask=false},
    render(el,S,isHost){
      turnAudio(S);
      const g=S.game,versus=g.mode==='versus';
      const old=el.querySelector('.wl-table');
      const key=[g.match_id,g.round,g.phase].join('-');
      if(old?.dataset.key===key&&dial&&(!['ended','reveal'].includes(g.phase)||(old.dataset.host===String(isHost)))){
        dial.sync(g);return;
      }
      if(document.querySelector('.wl-record')&&(g.phase==='lobby'||g.phase==='ended'||g.can_intercept||g.is_psychic))H.closeModal();
      const animate=!!(dial&&old&&old.dataset.match===g.match_id&&g.phase==='reveal');
      const clueDraft=old?.dataset.key===key?old.querySelector('#wl-c')?.value:'';
      if(g.is_psychic&&g.phase!=='lobby'&&(old?.dataset.match!==g.match_id||old?.dataset.round!==String(g.round)))
        wlMask=returningToPrivateRound('wave',g.match_id+'-'+g.round)||document.hidden;
      stopDial();
      if(g.phase==='lobby'){wlMask=false;el.innerHTML=wlLobby(g,S,isHost);return}
      const psy=g.players.find(y=>y.is_psychic);
      const friendly=g.players.find(y=>y.id===S.you);
      const over=g.phase==='ended',done=g.phase==='reveal'||over;
      const score=versus?`<b class="cn-red">红 ${g.scores.red}</b><b class="cn-blue">蓝 ${g.scores.blue}</b>
        <small class="cn-${friendly.team}">我 · ${teams[friendly.team]}</small>`:`<b>合作 ${g.scores.coop} / ${g.coop_goal} 分</b>`;
      el.innerHTML=`${over?H.renderEndedBanner(g.winner,isHost):''}
        <section class="wl-table" data-key="${key}" data-match="${g.match_id}" data-round="${g.round}" data-host="${isHost}">
          <header>${score}<span>第 ${g.round}${versus?'':' / '+g.max_rounds} 轮</span>
          <button type="button" class="sm sec" data-wl="record">记录</button>
          ${!done&&g.is_psychic?'<button type="button" class="sm sec" data-wl="mask"></button>':''}</header>
          <div class="wl-meter">
            <canvas id="wl-cv" width="1400" height="780" class="${g.can_guess?'can-tune':''}" aria-label="波长指针"></canvas>
            <div class="wl-range" data-i18n-skip><b>${esc(g.left_label)}</b><b>${esc(g.right_label)}</b></div>
            <div class="wl-legend"><i>4 分 ±5</i><i>3 分 ±11</i><i>2 分 ±17</i></div>
          </div>
          <aside>
            ${versus&&!done?`<div class="wl-side cn-${psy.team}">${teams[psy.team]}出题 · 目标 ${g.options.target_score} 分</div>`:''}
            ${wlControls(g,isHost)}
          </aside>
        </section>`;
      const box=el.querySelector('.wl-table');
      shadeDial(box);
      dial=station(box.querySelector('#wl-cv'),g,animate);
      dial.sync(g);
      if(animate&&g.last_points>=4)TableKit.burst(el.querySelector('.wl-outcome b'),true);
      const form=el.querySelector('#wl-form');
      if(form&&clueDraft)form.querySelector('input').value=clueDraft;
      if(form)form.onsubmit=e=>{
        e.preventDefault();
        const clue=el.querySelector('#wl-c').value.trim();
        if(clue)sendWL(g,'give_clue',{clue});else H.toast('请先写一条线索');
      };
      if(g.phase==='intercept'){
        const clock=box.querySelector('#wl-tm');
        const tick=()=>{clock.textContent=Math.max(0,Math.ceil((g.deadline-H.now())/1000))+' 秒'};
        tick();wlTimer=setInterval(tick,190);
      }
      box.onclick=e=>{
        const op=e.target.closest('[data-wl]')?.dataset.wl;
        if(!op||!box.isConnected)return;
        if(op==='record')return wlHistory(H.getState().game);
        if(op==='print')return wlResult(g);
        if(op==='mask'){wlMask=!wlMask;return dial.mask()}
        if(op==='plus'||op==='minus')return dial.nudge(op==='plus'?1:-1);
        if(op==='lock'||op==='double')return dial.lock(op==='double');
        if(op==='next')return sendWL(g,'next_round');
        if(['left','right','skip'].includes(op))sendWL(g,'intercept',{side:op});
      };
    },
  };
})();
