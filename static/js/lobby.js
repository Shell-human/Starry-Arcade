/* One art atlas per nine games. Game ids and seat limits come from the server. */
window.Lounge = (() => {
  const titles = {
    uno: ['UNO', '喊牌、质疑，挑战积分赛'],
    doudizhu: ['斗地主', '记牌、滑选，打多局积分'],
    poker: ['德州扑克', '围桌博弈，可选自动涨盲'],
    blackjack: ['21 点', '要牌或停牌，别超过 21'],
    minesweeper: ['扫雷', '合作排雷，挑战限时通关'],
    gomoku: ['五子棋', '横、竖、斜线先连五子'],
    xiangqi: ['中国象棋', '楚河对弈，逐步复盘'],
    connect4: ['四子棋', '选列落子，抢先连四'],
    othello: ['黑白棋', '夹住对手，翻转棋子'],
    battleship: ['海战棋', '布下舰队，盲猜对方坐标'],
    draw_guess: ['你画我猜', '画出关键词，让好友抢答'],
    gartic: ['画画传声筒', '传一句画一张，越传越歪'],
    codenames: ['行动代号', '听线索找队友，避开杀手'],
    bombparty: ['词语拆弹', '接上词，把炸弹传下去'],
    wavelength: ['波长', '转动指针，猜队友的想法'],
    tetris: ['俄罗斯方块', '连消对战，竞速挖穿石层'],
    bomberman: ['泡泡堂', '九张地图，升级技能封路'],
    snake: ['贪吃蛇', '冲刺截击，运送珍珠'],
    tank: ['坦克大战', '选战车，抢点或护送'],
    artillery: ['弹弹堂', '借风开炮，躲避涨潮'],
    avalon: ['阿瓦隆', '组队做任务，掩护梅林'],
    werewolf: ['狼人杀', '夜里行动，白天找狼'],
    undercover: ['谁是卧底', '描述手中的词，揪出卧底'],
    heart: ['害你在心口难开', '当心说出自己的禁忌'],
    truth: ['真心话大冒险', '抽题挑战，匿名测默契'],
    score: ['记分板', '分局记分，支持低分获胜'],
    tools: ['聚会小工具', '骰子、硬币、转盘和分组'],
    webracing: ["桌面飞车", '弯道漂移，竞速或集星'],
    mahjong: ["四川麻将", "换三张，定缺，血战到底"],
    drones: ["无人机前线", '穿越迷雾，空地协同'],
    billiards: ["3D 台球", '瞄准走位，练习杆法'],
    guandan: ["掼蛋", '两两组队，争当头游'],
    encrypto: ["暗号截听", "编暗号，截听对方频道"],
    webtennis: ["街机网球", "预判落点，蓄力打弧线球"],
    websoccer: ["像素足球", '直塞、射门和点球决胜'],
    hex: ["六贯棋", "突破封锁，连通同色两边"],
    icepop: ["冰泡对决", '反弹连消，救出星星'],
    fibfinder: ["真假答案", "编个假答案，骗过所有人"],
    pitparty: ["分屏卡丁车", "漂移蓄能，冲向终点"],
    chess: ["国际象棋", '王车易位，设局将杀'],
    magic: ["魔法出包", '看对手，猜自己的咒语'],
    island: ["卡旦岛", "修路建村，交换资源拓荒"],
    gems: ["宝石商会", "积累宝石，经营你的商会"],
  };
  const icons = {
    ticket:'<path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM15 5v2m0 4v2m0 4v2"/>',
    vote:'<path d="M9 12h6M3 15h18v5H3zm1 0 2-5h2m12 5-2-5h-2"/><path d="M8 15V4h8v11M10 8l1.5 1.5L14 7"/>',
    flag:'<path d="M5 21V4m0 1c5-6 9 4 15-1v10c-6 5-10-5-15 1"/>',
    guide: '<path d="M12 6a9 9 0 0 0-9-2v14a9 9 0 0 1 9 2 9 9 0 0 1 9-2V4a9 9 0 0 0-9 2v14"/>',
    sliders: '<path d="M3 6h3m5 0h10M3 17h9m5 0h4"/><circle cx="8.5" cy="6" r="2.5"/><circle cx="14.5" cy="17" r="2.5"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="5"/><path stroke-width="3.3" d="M8 8h.01M16 8h.01M12 12h.01M8 16h.01M16 16h.01"/>',
    time: '<path d="M3 12a9 9 0 1 0 2-6l-2 3m0-5v5h5m4-2v6l3 2"/>',
    more: '<path stroke-width="3.8" d="M5 12h.01M12 12h.01M19 12h.01"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    link: '<path d="m8 16 8-8M8 10l-3 3a4.24 4.24 0 0 0 6 6l3-3m-4-8 3-3a4.24 4.24 0 0 1 6 6l-3 3"/>',
    qr: '<path d="M3 3h6v6H3zm12 0h6v6h-6zM3 15h6v6H3zm12 0h2v2h-2zm6 0v2m-6 4h2m4 0h.01"/>',
    signal:'<path stroke-width="2.8" d="M4 16v3m5-7v7m5-11v11m5-15v15"/>',
    fullscreen:'<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',
    top:'<path d="m5 13 7-7 7 7m-7-7v15M4 2h16"/>',
    door:'<path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/>',
    info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.2"/>',
    search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
    star: '<path d="m12 2 3.2 6.4 7 1-5.1 5 1.2 7L12 18l-6.3 3.4 1.2-7-5.1-5 7-1z"/>',
    group: '<circle cx="9" cy="8" r="3.3"/><path d="M2 20c0-8.4 14-8.4 14 0m0-15c4.1.7 4.1 5.3 0 6m2 3q4 1.2 4 6"/>',
    arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
    home: '<path d="m3 11 9-8 9 8v10h-6v-7H9v7H3z"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 4q0-1-2-1H5Q3 3 3 5v8q0 2 1 2"/>',
    swap: '<path d="M4 7h16l-4-4M20 17H4l4 4"/>',
    sound: '<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14"/>',
    quiet: '<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
    chat: '<path d="M6 18H4q-2 0-2-2V6q0-2 2-2h16q2 0 2 2v10q0 2-2 2h-8l-6 4zM7 9h10M7 13h6"/>',
    play: '<path fill="currentColor" d="m6 4 14 8-14 8z"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>'
  };
  const icon = key => `<svg class="ui-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[key]}</svg>`;
  // Both sets are searchable, independent of the device's UI language.
  const english={
    uno:['UNO','Call UNO before you go out'],
    doudizhu:['Dou Dizhu','Bid to play the landlord'],
    poker:['Texas Hold’em','Bluff or build the best hand'],
    blackjack:['Blackjack','Beat the dealer without going bust'],
    minesweeper:['Minesweeper','Clear a field together or race'],
    gomoku:['Gomoku','Make a line of five'],
    xiangqi:['Xiangqi','Outfox the opposing general'],
    connect4:['Connect Four','Drop discs to line up four'],
    othello:['Reversi','Trap and flip rival discs'],
    battleship:['Battleship','Hide your fleet and take aim'],
    mahjong:['Sichuan Mahjong','Trade three and drop a suit'],
    guandan:['Guandan','Team up and race to go out'],
    hex:['Hex','Link your sides of the board'],
    chess:['Chess','Castle, attack, checkmate'],
    magic:['Spell Clash','Deduce your hidden spells'],
    island:['Island Settlers','Trade, build and settle'],
    gems:['Gem Market','Collect gems and attract nobles'],
    draw_guess:['Draw & Guess','Sketch a clue, race to guess'],
    gartic:['Sketch Relay','Pass a drawing down the line'],
    codenames:['Codenames','Give a clue, avoid the assassin'],
    bombparty:['Word Bomb','Find a word before time runs out'],
    wavelength:['Wavelength','Tune in to your team’s thinking'],
    encrypto:['Code Intercept','Crack the other team’s code'],
    fibfinder:['Bluff Quiz','Make up a convincing answer'],
    tetris:['Falling Blocks','Clear lines and dig through rock'],
    bomberman:['Bubble Arena','Trap rivals on nine maps'],
    snake:['Snake','Cut off rivals and ferry pearls'],
    tank:['Tank Battle','Capture points or carry the core'],
    artillery:['Wind Artillery','Read the wind and land a shot'],
    webracing:['Tabletop Racer','Steer around miniature tracks'],
    drones:['Drone Front','Scout the fog and take control'],
    billiards:['3D Pool','Plan the angle and cue ball path'],
    webtennis:['Arcade Tennis','Move into position and swing'],
    websoccer:['Pixel Soccer','Pass, shoot and save penalties'],
    icepop:['Bubble Duel','Bank shots and rescue stars'],
    pitparty:['Split Kart','Drift and boost to the finish'],
    avalon:['Avalon','Send a team and protect Merlin'],
    werewolf:['Werewolf','Act at night, vote by day'],
    undercover:['Undercover','Describe your word, find the spy'],
    heart:['Forbidden Actions','Catch a friend breaking a rule'],
    truth:['Truth or Dare','Pick a challenge or take a poll'],
    score:['Scoreboard','Track high or low scores'],
    tools:['Party Tools','Dice, coins, teams and a wheel']
  };
  const aliases = {
    xiangqi:'Chinese chess',othello:'Othello',doudizhu:'Fight the landlord',
    tetris:'tetris puzzle',bomberman:'bomberman water bomb',billiards:'billiards 8 ball eight ball',
    pitparty:'split screen kart racing',webracing:'car race racing',artillery:'cannon shooting',
    websoccer:'football soccer',draw_guess:'drawing sketch',gartic:'telephone',gems:'gem merchant',
    connect4:'connect 4', truth:'t or d',heart:'taboo', tools:'random spin picker',
  };
  const ids = Object.keys(titles);
  window.ArcadeLang?.add('common',Object.fromEntries(ids.flatMap(k=>
    titles[k].map((s,i)=>[s,english[k][i]]))));
  function coverSource(key){
    const i=ids.indexOf(key);
    if(i<0)return null;
    const set=i>=39?4:i>=27?3:Math.floor(i/9);
    const columns=set===4?2:set===3?4:3, cell=i-[0,9,18,27,39][set];
    return {url:'/static/art/set'+set+'.avif',columns,x:cell%columns,y:Math.floor(cell/columns)};
  }
  function art(key) {
    const source=coverSource(key);
    if(!source)return '';
    const {x,y,columns}=source;
    const cls=columns===2?'more-atlas':columns===4?'new-atlas':'atlas-'+Math.floor(ids.indexOf(key)/9);
    return `<span aria-hidden="true" class="game-art ${cls}" style="background-position:${x*100/(columns-1)}% ${y*(columns===2?100:50)}%"></span>`;
  }
  const keyFor = st => st.game_id === 'board' ? st.game.subgame || st.game.options?.subgame || 'gomoku' : st.game_id;
  const name = key => titles[key]?.[0] || '';
  const tagline = key => titles[key]?.[1] || '';
  const seats = g => g.min===g.max ? g.min + ' 人' : g.min + '–' + g.max + ' 人';
  const updated = new Set(['uno','poker','xiangqi','doudizhu']);
  const cats = {all:'全部',fresh:'新上架',cards:'棋牌益智',party:'脑洞派对',arcade:'实时动作',classic:'聚会推理',stars:'收藏'};
  const $=sel=>document.querySelector(sel);
  const readList=(key)=>{
    try{
      const data=JSON.parse(localStorage.getItem(key));
      if(Array.isArray(data))return data.filter(id=>ids.includes(id));
    }catch{}
    return [];
  };
  const writeList=(key,entries)=>{
    try{localStorage.setItem(key,JSON.stringify(entries));return true}catch{return false}
  };
  let list=[], filter=location.hash==='#new'?'fresh':'all', query='', partySize=0;
  let favorites=new Set(readList('game_stars')), recent=readList('hall_recent').slice(0,5);
  let poll=0, selection='', results=[], observer;
  const groups=['cards','party','arcade','classic'];
  const norm=t=>String(t||'').normalize('NFKC').toLowerCase().replace(/[\s·'’_&-]+/g,'');
  const fits=(game,n)=>!n||n<=game.max&&(n>=game.min||game.ai);
  const soloButton=g=>`<button class="solo-play" data-solo="${g.key}" data-renderer="${g.id}"
    aria-label="${name(g.key)}，${g.min>1?'人机':'单人'}开局" onclick="Hub.closeModal();Hub.pickGame('${g.key}',true)">${icon('play')} ${g.min>1?'人机开局':'单人开局'}</button>`;
  const matches=(game,needle)=>{
    const q=norm(needle);
    if(!q)return true;
    if(q==='ai')return game.ai;
    if(['单人','solo','1player','singleplayer'].includes(q))return fits(game,1);
    if(['双人','duo','2players','twoplayer'].includes(q))return fits(game,2);
    return game.terms.some(t=>t.includes(q));
  };
  function init(catalog){
    list=ids.map(key=>{
      const g=catalog.games.find(item=>item.id===key||item.subgames?.includes(key));
      if(!g)return null;
      if(g.id===key && g.name) ArcadeLang.add('common',{[g.name]:english[key][0]});
      const terms=[key,g.name,g.subgames?'':g.desc,name(key),tagline(key),...english[key],aliases[key],...Playbook[key][0].split(' ')].map(norm).filter(Boolean);
      return {...g,terms,key,subgame:g.id==='board'?key:undefined};
    }).filter(Boolean);
  }
  function remember(key) {
    if(!ids.includes(key)||recent[0]===key)return;
    recent=[key,...recent.filter(k=>k!==key)].slice(0,5);
    writeList('hall_recent',recent);
  }
  function resetRecent(){
    recent=[];
    writeList('hall_recent',[]);
    $('.recent-games')?.remove();
    Hub.toast('已清空本机的最近游玩记录');
  }
  function recentBar(){
    if(!recent.length)return '';
    return `<div class="recent-games">
      <span>${icon('time')} 最近玩过</span>
      <div>${recent.map(k=>`<button data-recent="${k}" onclick="Hub.pickGame('${k}')" title="新建${name(k)}">${art(k)}${name(k)}</button>`).join('')}</div>
      <button aria-label="清空最近游玩" title="清空最近游玩" onclick="Lounge.resetRecent()">${icon('close')}</button>
    </div>`;
  }
  function stop(){
    observer?.disconnect();
    clearInterval(poll);
    poll=0;
  }
  function mount(catalog, nickname){
    stop();
    const esc=Hub.esc;
    $('#app').innerHTML=`
      <main class="lounge">
        <header class="mast">
          <div class="brand"><img alt="" src="/static/art/star.svg">星夜游戏厅</div>
          <div class="mast-right">
           <span class="status-pill"><i></i>${catalog.online_players||0} 人在线</span>
           ${ArcadeLang.control()}
           <button class="pref-open" aria-label="声音与显示设置" title="声音与显示设置" onclick="RoomUI.preferences()">${icon('sliders')}</button>
          </div>
        </header>
        <section class="cosmos">
          <h1>好友联机<span>游戏大厅</span></h1>
          <p>选游戏开房，或粘贴好友的邀请链接加入。</p>
          <form class="join-bar" onsubmit="event.preventDefault();Hub.quickJoin()">
            <input id="home-name" maxlength="16" placeholder="你的昵称" aria-label="你的昵称" autocomplete="nickname" value="${esc(nickname)}">
            <input id="home-code" maxlength="500" placeholder="房间码或链接" aria-label="房间码或邀请链接" spellcheck="false" autocomplete="off" autocapitalize="characters" enterkeyhint="go">
            <button type="submit" class="teal">加入房间 ${icon('arrow')}</button>
          </form>
        </section>
        <div id="resume-slot"></div>
        ${recentBar()}
        <div id="filter-origin" aria-hidden="true"></div>
        <div class="filter-bar" id="game-filters">
          <nav aria-label="游戏分类">${Object.keys(cats).map(c=>`<button class="nav-item" aria-label="${cats[c]}" data-cat="${c}" onclick="Lounge.filterBy('${c}')">${c==='stars'?icon('star'):''}${cats[c]}</button>`).join('')}</nav>
          <div class="finder">
            <label>${icon('search')}<input type="search" aria-label="搜索游戏" id="lookup" value="${esc(query)}" placeholder="搜索游戏" enterkeyhint="search" autocomplete="off"></label>
            <select aria-label="按人数筛选" id="party-size">${Array.from({length:21},(_,n)=>`<option value="${n}" ${partySize===n?'selected':''}>${n===0?'不限人数':n===1?'一个人玩':n+' 人玩'}</option>`).join('')}</select>
            <button class="dice-pick" onclick="Lounge.surprise()" title="从筛选结果中随机挑一款" aria-label="随机挑一款">${icon('dice')}<span>随机</span></button>
          </div>
        </div>
        <div id="found" aria-live="polite" aria-atomic="true"></div>
        <div id="library"></div>
        <footer class="credit"><a target="_blank" rel="noopener" href="/static/sources.html">开源项目、许可与源码</a></footer>
        <button class="jump-up sec" aria-label="返回筛选" title="返回筛选" hidden>${icon('top')}</button>
      </main>`;
    const search=$('#lookup'), join=$('#home-code');
    join.oninput=()=>{const id=Hub.parseCode(join.value);if(id)join.value=id};
    if(innerWidth<441)join.placeholder='房间码';
    if(innerWidth<370)search.placeholder='搜索';
    search.oninput=()=>{query=search.value;paint(true)};
    search.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==='Enter'){
        e.preventDefault();
        if(results.length===1)showGuide(results[0].key);
        else search.blur();
      }
    };
    $('#party-size').onchange=e=>{partySize=+e.target.value;paint(true)};
    $('.jump-up').onclick=()=>$('#filter-origin').scrollIntoView({block:'start',behavior:RoomUI.smooth()});
    paint();
    poll=setInterval(refresh,45000);
  }
  async function refresh(){
    const status=$('.status-pill');
    if(document.hidden||!status)return;
    try {
      const data=await Hub.stats();
      if(!status.isConnected)return;
      status.innerHTML=`<i></i>${data.online_players} 人在线`;
      status.classList.remove('waiting');
    }catch{
      status.innerHTML='<i></i>网络未连接';
      status.classList.add('waiting');
    }
  }
  document.addEventListener('visibilitychange',()=>{if(poll&&!document.hidden)refresh()});
  window.addEventListener('online',()=>{if(poll)refresh()});
  window.addEventListener('scroll',()=>{
    const top=$('.jump-up');
    if(top)top.hidden=scrollY<Math.max(690,innerHeight*.95);
  },{passive:true});
  window.addEventListener('keydown',e=>{
    if(e.key==='/'&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&!e.isComposing&&!e.target.closest('input,textarea,select,[contenteditable=true]')&&!$('#modal-root>*')&&$('#lookup')){
      e.preventDefault();$('#lookup').focus();$('#lookup').select();
    }
  });
  window.addEventListener('storage',e=>{
    if(e.key!=='game_stars')return;
    favorites=new Set(readList('game_stars'));
    if($('#library'))paint();
  });
  function paint(snap=false) {
    if(!$('#library'))return;
    results=list.filter(g=>fits(g,partySize)&&
      (filter==='all'||(filter==='fresh'&&g.fresh)||filter===g.cat||(filter==='stars'&&favorites.has(g.key)))&&matches(g,query));
    document.querySelectorAll('.nav-item').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.cat===filter));
    const active=query.trim()||partySize||filter!=='all';
    $('.dice-pick').disabled=!results.length;
    $('#found').innerHTML=active?`<span>${results.length} 款匹配${partySize&&results.some(g=>partySize<g.min)?' · 含 AI 可补位的游戏':''}</span><button onclick="Lounge.reset()">清空筛选 ${icon('close')}</button>`:'';
    $('#library').innerHTML=groups.map(c=>{
      const games=results.filter(g=>g.cat===c);
      if(!games.length)return '';
      return `<section class="shelf shelf-${c}"><h2>${cats[c]} <small>${games.length}</small></h2><div class="library-grid">${games.map(g=>{
        const fill=partySize>0&&g.min>partySize?g.min-partySize:0;
        const solo=!g.client_only&&(partySize===1||!partySize&&['单人','solo','1player','singleplayer'].includes(norm(query)));
        return `<article class="game-tile ${solo?'can-solo ':''}${window.IntersectionObserver?'pending-art':''}" style="--hue:${[331,38,262,172,210,242,348][ids.indexOf(g.key)%7]}">
          <button class="launch" data-game="${g.key}" onclick="Hub.pickGame('${g.key}')" aria-label="打开${name(g.key)}，${g.client_only?'免建房':seats(g)}${g.ai?'，可添加 AI':''}">
            <span class="cover">${art(g.key)}${g.fresh?'<span class="fresh-label">新</span>':updated.has(g.key)?'<span class="fresh-label revised">新版</span>':''}${g.ai?`<span class="ai-tag">${fill?'补 '+fill+' AI':'AI'}</span>`:''}</span>
            <span class="tile-label"><b>${name(g.key)}</b><span>${icon('group')}${g.client_only?'即用':seats(g)}</span></span>
            <span class="tile-note">${tagline(g.key)}</span>
          </button>
          <button class="star-btn" aria-label="收藏${name(g.key)}" aria-pressed="${favorites.has(g.key)}" onclick="Lounge.star('${g.key}',this)">${icon('star')}</button>
          <button class="tile-guide" title="怎么玩" aria-label="${name(g.key)}怎么玩" onclick="Lounge.showGuide('${g.key}')">${icon('guide')}</button>
          ${solo?soloButton(g):''}
        </article>`
      }).join('')}</div></section>`;
    }).join('')||`<div class="empty-state">${filter==='stars'&&!favorites.size?'点击游戏右上角的星标，就能收藏到这里。':'换个关键词或人数试试。'}<button class="sm sec" onclick="Lounge.reset()">查看全部</button></div>`;
    // Load atlases just ahead of scrolling. The first two mobile rows only
    // need one image, no matter how many titles are in the full collection.
    if(window.IntersectionObserver){
      observer?.disconnect();
      observer=new IntersectionObserver(entries=>{
        for(const {target,isIntersecting} of entries)if(isIntersecting){
          target.classList.remove('pending-art');observer.unobserve(target);
        }
      },{rootMargin:'150px 0px'});
      for(const el of document.querySelectorAll('.pending-art'))observer.observe(el);
    }
    if(snap){
      const anchor=$('#filter-origin');
      if(anchor.getBoundingClientRect().top<0)anchor.scrollIntoView({block:'start'});
    }
  }
  function filterBy(id){
    filter=id;
    history.replaceState(null,'',id==='fresh'?'#new':'/');
    paint(true);
  }
  function star(key,btn){
    if(favorites.has(key))favorites.delete(key);else favorites.add(key);
    const saved=writeList('game_stars',[...favorites]);
    Hub.toast((favorites.has(key)?'已收藏':'已取消收藏')+' · '+name(key)+(saved?'':'（仅本页有效）'),1200);
    if(filter==='stars')paint();else btn.setAttribute('aria-pressed',favorites.has(key));
  }
  function reset(){
    query='';partySize=0;
    $('#lookup').value='';$('#party-size').value='0';
    filterBy('all');
  }
  function surprise(){
    if(!results.length)return;
    const choices=results.filter(g=>g.key!==selection);
    const g=choices.length?choices[Math.floor(Math.random()*choices.length)]:results[0];
    selection=g.key;
    showGuide(g.key,true);
  }
  function showGuide(key,random=false){
    const g=list.find(item=>item.key===key);
    if(!g)return;
    const detail=Playbook[key], inRoom=!!Hub.getState()||!!$('.pt-wrap');
    const badge=g.client_only?'无需建房':seats(g)+(g.min===1?' · 可单人':g.ai?' · 可补 AI':' · 真人同玩');
    const solo=!inRoom&&!g.client_only&&partySize<=1&&fits(g,1);
    const available=!inRoom||Hub.getState()?.game.phase==='lobby';
    const tryIt=available?`<button type="button" class="try-one">${icon('play')} 试一手</button>`:'';
    const box=RoomUI.open('playbook',name(key)+'怎么玩',`
      <div class="book-top">${art(key)}<div><small>${random?'随机推荐':cats[g.cat]}</small><h2>${name(key)}</h2><span>${badge}</span></div></div>
      <dl>${['目标','怎么操作','小技巧'].map((k,i)=>`<div><dt>${k}${i===1?tryIt:''}</dt><dd>${Hub.esc(detail[i+1])}</dd></div>`).join('')}</dl>
      <div class="book-buttons${solo?' can-solo':''}">
        ${random&&results.length>1?`<button class="sec" onclick="Lounge.surprise()">${icon('dice')} 换一款</button>`:''}
        ${solo?soloButton(g):''}
        ${inRoom?'<button class="teal" onclick="Hub.closeModal()">知道了</button>':`<button class="teal" onclick="Hub.closeModal();Hub.pickGame('${key}')">${g.client_only?'打开工具':'创建房间'} ${icon('arrow')}</button>`}
      </div>`);
    const sample=box.querySelector('.try-one');
    if(!sample)return;
    sample.onclick=async()=>{
      if(sample.getAttribute('aria-busy')==='true')return;
      sample.setAttribute('aria-busy','true');
      sample.textContent='准备中…';
      try{
        const run=await HallAssets.extra('lesson',key);
        if(sample.isConnected)run(key,random);
      }catch{
        if(sample.isConnected){
          sample.removeAttribute('aria-busy');
          sample.textContent='重新加载';
          Hub.toast('练习未加载成功，可以重试或直接开局');
        }
      }
    };
  }
  return {init,mount,reset,filterBy,star,stop,remember,showGuide,surprise,resetRecent,refresh,
    matches,fits,groups,cats,find:key=>list.find(g=>g.key===key),all:()=>list,name,tagline,keyFor,seats,art,icon,coverSource};
})();
