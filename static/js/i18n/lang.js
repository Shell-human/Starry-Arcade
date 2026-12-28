/* The wire format, player input and room deck never depend on the UI language.
 * Translate text and accessible labels at the presentation boundary. Keep the
 * original nodes, focus, values, event listeners, canvas state and live socket. */
window.ArcadeLang = (() => {
  'use strict';
  const storage = 'starry.lang';
  const html = document.documentElement;
  const packs = new Map(), loaded = new Set(), memo = new Map();
  const cache = new WeakMap(), labels = new WeakMap();
  const attr = ['title','aria-label','aria-description','aria-valuetext','placeholder','alt','data-tooltip','data-legend'];
  const skip = 'script,style,textarea,code,pre,kbd,[data-i18n-skip],[translate=no],[contenteditable=true],.chat-line:not(.sys),.pname bdi,.avatar,.lobby-chip bdi';
  const han = /[\u3400-\u9fff]/u, rx = /\s+/gu;
  const tables = new Set('uno doudizhu poker blackjack minesweeper board gomoku xiangqi connect4 othello battleship mahjong guandan hex chess magic island gems'.split(' '));
  const arcade = new Set('tetris bomberman snake tank artillery webracing drones billiards webtennis websoccer icepop pitparty'.split(' '));
  const decks = new Set('draw_guess gartic codenames bombparty wavelength encrypto fibfinder undercover heart truth'.split(' '));
  const domain = id => !id ? '' : id === 'lessons' ? id : arcade.has(id) ? 'arcade' : tables.has(id) ? 'tables' : 'party';
  let english = false, changing = false, first, canvasReady = false;
  let preference = false, followed = false;
  let currentPlayers, names = new Set(), scope = '', activeKey = '';
  function add(group, words = {}, rules = []) {
    const pack = packs.get(group) || { words:new Map(), rules:[] };
    for(const [zh, en] of Object.entries(words)) pack.words.set(zh.trim().replace(rx,' '), en);
    pack.rules.push(...rules);
    packs.set(group, pack);
    memo.clear();
  }
  function use(id, players) {
    const next = domain(id);
    if(scope !== next || activeKey !== id) {
      scope = next; activeKey = id; memo.clear();
    }
    if(players !== currentPlayers){
      currentPlayers = players;
      names = new Set((players || []).filter(p => !p.is_ai).map(p => p.name));
    }
  }
  function syncScope(){
    const st = window.Hub?.getState?.();
    use(st?.game_id === 'board' ? window.Lounge?.keyFor(st) : st?.game_id ||
      (document.querySelector('.pt-wrap') ? 'tools' : ''), st?.players);
  }
  function find(key, group){
    const local = group && group===scope ? packs.get(activeKey) : null;
    const specific = packs.get(group), base = packs.get('common');
    const value = local?.words.get(key) ?? specific?.words.get(key) ?? base?.words.get(key);
    if (value !== undefined) return typeof value === 'function' ? value(key) : value;
    for (const pack of [local,specific,base]) {
      if (!pack) continue;
      for (const [pattern, replacement] of pack.rules) {
        if (!pattern.test(key)) continue;
        pattern.lastIndex = 0;
        const result = key.replace(pattern, replacement);
        if (result !== key) return result;
      }
    }
  }
  // Rules can translate captures. A malformed rule must not recurse on itself.
  const pending = new Set();
  function translate(text, group) {
    const normalized = text.trim().replace(rx,' ');
    if(!normalized || normalized.length>1800)return text;
    const key = group+'\x00'+normalized;
    if (pending.has(key) || pending.size > 7) return text;
    if (memo.has(key)) return memo.get(key);
    pending.add(key);
    let result;
    try {
      result = find(normalized, group);
      if (result == null && /^[•●]\s/.test(normalized)) {
        result = normalized.slice(0,2) + t(normalized.slice(2),group);
      }
      if (result == null && / ·$/.test(normalized)) result=t(normalized.slice(0,-2),group)+' ·';
      if (result == null && / · |[|｜]|\n/.test(normalized)) {
        result = normalized.split(/( · |[|｜]|\n)/).map(part => han.test(part) ? t(part,group) : part).join('');
      }
      // Several games compose rule cards from complete, conditional sentences.
      if (result == null && /。./u.test(normalized)) {
        const parts = normalized.match(/[^。]+。?/gu) || [];
        // Preserve whole rule paragraphs (some phrases span multiple sentences).
        for(let i=parts.length-1;i>=1;i--){
          const a=parts.slice(0,i).join('').trim(), b=parts.slice(i).join('').trim();
          const lead=find(a,group);
          if (lead!==undefined) { result = lead+' '+t(b,group); break; }
        }
        if (result==null && parts.length>1) result=parts.map(part=>t(part.trim(),group)).join(' ');
      }
      if (result == null) {
        // Lists, shortcut badges and citations use non-word prefixes/suffixes.
        const parts = normalized.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u);
        if (parts && (parts[1] || parts[3])) {
          const value = parts[1] ? find(parts[2]+parts[3],group) : undefined;
          if (value !== undefined) result = parts[1]+value;
          else {
            const middle = find(parts[2],group);
            if (middle !== undefined) result = parts[1] + middle + parts[3];
          }
        }
      }
    } finally { pending.delete(key); }
    if (result == null) return text;
    if (memo.size >= 1800) memo.clear();
    memo.set(key,result);
    return result;
  }
  function t(input, group = scope) {
    if (!english || typeof input !== 'string' || !han.test(input)) return input;
    const stripped = input.trim();
    const result = translate(stripped, typeof group === 'string' ? group : scope);
    if (result === stripped) return input;
    const i = input.indexOf(stripped);
    return input.slice(0,i)+result+input.slice(i+stripped.length);
  }
  // Animation loops compare against the original label. Comparing against
  // its translation would replace the same node on every frame.
  function source(el){
    const text=el.textContent;
    if (!english || !el.firstChild || el.firstChild!==el.lastChild) return text;
    const prior=cache.get(el.firstChild);
    return prior && prior.shown===text ? prior.src : text;
  }
  function renderText(node,group) {
    const value = node.data;
    const prior = cache.get(node);
    const src = prior && value === prior.shown ? prior.src : value;
    if (!han.test(src)) { if (prior) cache.delete(node); return; }
    const parent = node.parentElement;
    if (!parent || parent.closest(skip)) return;
    if (english && names.has(src.trim()) && !parent.closest('.pname,.lobby-chip,.lang-setting,.ls-scene') && (parent.matches('bdi,strong,small,b,i,span,td,th,em') ||
       parent.closest('[data-pid],.name,.winner-name,[data-player]')) &&
       !parent.closest('button,option,[role=button]')) return;
    const next = t(src,group);
    if (next !== src) cache.set(node,{src,shown:next});
    else cache.delete(node);
    if (value !== next) {
      // The default value of a bare <option> is its text. Freeze that value
      // before translating the label, or the server would receive English.
      if (parent.localName === 'option' && !parent.hasAttribute('value')) parent.value = parent.value;
      node.data = next;
    }
  }
  function renderAttrs(el, group, only) {
    let map = labels.get(el);
    if (!el.hasAttributes() && !map) return;
    for (const k of only ? [only] : attr) {
      const value=el.getAttribute(k);
      const prior=map?.get(k);
      const src=prior && prior.shown===value ? prior.src : value;
      if (!src || !han.test(src)) { if (prior)map.delete(k);continue; }
      if (el.closest('[data-i18n-skip],[translate=no]'))continue;
      const next=t(src, group);
      if (src !== next) {
        if (!map) {map=new Map(); labels.set(el,map);}
        map.set(k,{src,shown:next});
      } else map?.delete(k);
      if (value !== next) el.setAttribute(k,next);
    }
  }
  const groupAt = elem => elem?.dataset?.logGame ? domain(elem.dataset.logGame) :
    elem?.closest('.lesson') ? 'lessons' : elem?.closest('.round-book') ? '' :
    elem?.closest('#game-stage,.pt-wrap,.chat-line.sys,.room-options,.modal,#toast,.side,.party-tools') ? scope : '';
  function visit(root) {
    if (!root?.isConnected) return;
    if (root.nodeType === Node.TEXT_NODE) return renderText(root,groupAt(root.parentElement));
    if (root.nodeType !== Node.ELEMENT_NODE || root.closest('[data-i18n-skip]')) return;
    const show = NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT;
    const nodes = document.createTreeWalker(root,show);
    let node = root;
    do {
      if (node.nodeType === Node.TEXT_NODE) {
        if (han.test(node.data) || cache.has(node)) renderText(node,groupAt(node.parentElement));
      } else if (node.hasAttributes()) {
        if (attr.some(k => node.hasAttribute(k))) renderAttrs(node,groupAt(node));
      }
    } while ((node = nodes.nextNode()));
  }
  function watch() {
    if (!english) return;
    observer.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attr});
    const title = document.querySelector('title');
    if (title)observer.observe(title,{subtree:true,childList:true,characterData:true});
  }
  const observer = new MutationObserver(records=>{
    // Most updates replace an entire HUD subtree. Walk each added root once.
    observer.disconnect();
    try {
      const roots=new Set();
      for (const r of records) {
        if (r.type==='attributes') {
          if(r.target.isConnected)renderAttrs(r.target,groupAt(r.target),r.attributeName);
        } else if (r.type==='characterData') {
          if(han.test(r.target.data)||cache.has(r.target)) roots.add(r.target);
        } else for(const n of r.addedNodes) {
          if(n.nodeType===Node.TEXT_NODE && !han.test(n.data) && !cache.has(n)) continue;
          roots.add(n);
        }
      }
      for(const root of roots) if (!roots.has(root.parentNode)) visit(root);
    } finally { watch(); }
  });
  // Translate before measuring live logs or a newly inserted game panel.
  // Leave the observer connected so pending mutations in siblings survive.
  function refresh(root) {
    if (english && root) visit(root);
  }
  function scan() {
    observer.disconnect();
    syncScope();
    try { visit(document.body); visit(document.querySelector('title')); }
    finally { watch(); }
  }
  function adaptCanvas(){
    if (canvasReady) return;
    canvasReady=true;
    // Keep metrics and paint operations in the same language, including
    // offscreen match reports. Preserve native calls for all non-text work.
    const bases = new Set([window.CanvasRenderingContext2D?.prototype,window.OffscreenCanvasRenderingContext2D?.prototype]);
    for(const proto of bases){
      if (!proto)continue;
      for (const key of ['measureText','fillText','strokeText']) {
        const native = proto[key];
        if (typeof native !== 'function')continue;
        try {
          proto[key] = function(text,...rest) {
            if (english && typeof text === 'string' && han.test(text) && !names.has(text) &&
              this.canvas?.dataset?.i18nSkip === undefined) {
              text = t(text,this.canvas?.closest?.('.lesson') ? 'lessons' : scope);
            }
            return native.call(this,text,...rest);
          };
        } catch { /* Hardened browsers may freeze built-ins. */ }
      }
    }
    for (const dialog of ['confirm','prompt','alert']) {
      const call=window[dialog];
      if (typeof call === 'function') {
        try { window[dialog]=function(msg,...args){return call.call(window,t(msg),...args)}; } catch {}
      }
    }
  }
  const prepare = async id => {
    const field=domain(id);
    if(!field || loaded.has(field))return;
    await HallAssets.language(field);
    loaded.add(field);
    if(english && scope===field) scan();
  };
  // Reconnected seats may see logs for a game played earlier in the room.
  // Use its vocabulary, even if the current table uses a different pack.
  function historyPacks(root){
    if (!english || !root) return;
    const pending=new Map();
    for (const el of root.querySelectorAll('[data-log-game]')) {
      const id = el.dataset.logGame, group = domain(id);
      if (group && group!==scope && !loaded.has(group)) pending.set(group,id);
    }
    for(const id of pending.values()) prepare(id).then(()=>refresh(root)).catch(()=>{});
  }
  function control(){
    return `<button type="button" class="lang-switch" data-language-button data-i18n-skip
      title="${english?'切换到中文':'Switch to English'}" aria-label="${english?'切换到中文':'Switch to English'}">
      <svg class="ui-ico" aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 4-5 14 0 18M12 3c5 4 5 14 0 18"/></svg><span lang="en">EN</span><span lang="zh-CN">中文</span></button>`;
  }
  function deckNote(st) {
    const en=st?.content_lang==='en';
    if (!decks.has(st?.game_id))return '';
    return `<span class="deck-language">${en?'本房题库 · 英文':'本房题库 · 中文'}</span>`;
  }
  function setting(st){
    return `<div class="lang-setting"><strong>界面语言</strong>${control()}</div>${st?deckNote(st):''}`;
  }
  function refreshButtons() {
    const label=english?'切换到中文':'Switch to English';
    for (const btn of document.querySelectorAll('[data-language-button]')){
      btn.title=label;btn.setAttribute('aria-label',label);
      btn.setAttribute('aria-busy',String(changing));
    }
  }
  async function select(locale,save=true){
    if (changing || !['zh','en'].includes(locale))return;
    changing=true;refreshButtons();
    try {
      if (locale === 'en') {
        await HallAssets.language('base');
        syncScope();
        if (activeKey) await prepare(activeKey);
        if (document.querySelector('.lesson'))await prepare('lessons');
        adaptCanvas();
      }
      english=locale==='en';
      html.lang=english?'en':'zh-CN';
      if (save) {
        preference=true;
        try {localStorage.setItem(storage,locale)}catch{}
      }
      scan();
      window.dispatchEvent(new CustomEvent('starry-language',{detail:{lang:locale}}));
      if (english) {scan();historyPacks(document.getElementById('chat-box'))}
      return true;
    } catch (e) {
      console.warn('Language pack unavailable',e);
      window.Hub?.toast?.('English could not load. Please try again.');
      return false;
    } finally {changing=false;refreshButtons();}
  }
  function start(){
    if(first)return first;
    const url=new URL(location.href);
    const arg=url.searchParams.get('lang');
    const explicit=arg==='en'||arg==='zh';
    let preferred='zh';
    try {
      const saved = localStorage.getItem(storage);
      preference = saved === 'zh' || saved === 'en';
      if (saved === 'en') preferred='en';
    } catch {}
    if (explicit){
      url.searchParams.delete('lang');
      history.replaceState(history.state,'',url.pathname+url.search+url.hash);
    }
    first=select(explicit?arg:preferred,explicit);
    return first;
  }
  // An invitation never changes a saved preference. A first-time visitor
  // may follow the host for this visit without saving a global preference.
  async function followRoom(st){
    if (preference || followed || changing || !st) return;
    followed=true;
    if (st.content_lang === 'en' && !english) await select('en',false);
  }
  document.addEventListener('click',e=>{
    if (!e.target.closest?.('[data-language-button]'))return;
    e.preventDefault();
    select(english?'zh':'en');
  });
  return Object.freeze({add,start,prepare,control,setting,deckNote,followRoom,t,source,use,scan,refresh,historyPacks,set:select,
    isName:name=>names.has(name),
    has:id=>!english||loaded.has(domain(id)), get key(){return activeKey;},
    get lang(){return english?'en':'zh';},get en(){return english;}});
})();
