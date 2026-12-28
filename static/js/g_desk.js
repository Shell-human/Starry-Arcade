// Starry Lounge four-seat tables. The server is authoritative. The optional
// browser classifier is the same MIT-licensed DeskPark implementation.
(() => {
  'use strict';
  const H = window.Hub, esc = H.esc;
  const suits = {wan:'万',tiao:'条',tong:'筒'};
  const pip = {S:'♠',H:'♥',C:'♣',D:'♦',J:''};
  const ranks = ['','','2','3','4','5','6','7','8','9','10','J','Q','K','A','','小','大'];
  const kinds = {single:'单张',pair:'对子',trio:'三同张',fullhouse:'三带二',straight:'顺子',tube:'三连对',plate:'钢板',bomb:'炸弹',straightflush:'同花顺',jokerbomb:'天王炸'};
  const places = ['头游','二游','三游','末游'];
  const positions = ['我','下家','对家','上家'];
  const exchangeDir = {next:'给下家',prev:'给上家',across:'和对家互换'};
  const words = {hu:'胡',gang:'杠',pass:'过',peng:'碰',play:'出牌',discard:'打出',exchange:'换三张',que:'定缺',return:'还贡'};
  const plus = n => n>0?'+'+n:String(n);
  const relative = (i,me)=>(i-me+4)%4;
  const short = TableKit.compactName;
  const tileName = t=>t.rank+suits[t.suit];
  const cardName = c=>c.suit==='J'?ranks[c.rank]+'王':pip[c.suit]+ranks[c.rank];
  const tileKind=t=>Math.floor(t.id/4);
  const kindTile=k=>({id:k*4,suit:Object.keys(suits)[Math.floor(k/9)],rank:k%9+1});
  function patternName(p,level){
    const title=kinds[p.kind];
    if(p.kind==='jokerbomb')return title;
    const length={straight:5,straightflush:5,plate:2,tube:3}[p.kind];
    if(length)return title+' '+(ranks[p.main-length+1]||'A')+'–'+ranks[p.main];
    const rank=p.main===15?ranks[level]:p.main>=16?ranks[p.main]+'王':ranks[p.main];
    return (p.kind==='bomb'?p.size+'张':'')+title+' '+rank;
  }
  let patterns=null,attempt=0;
  let numeric=TableKit.load('mj-digits');
  let quick=TableKit.load('mj-repeat',!matchMedia('(pointer:coarse)').matches);

  // Draw all 27 ivory faces locally, with high-contrast engraved motifs.
  const dots = [[],[[1,1]],[[.45,.4],[1.55,1.6]],[[0,0],[1,1],[2,2]],
    [[0,0],[2,0],[0,2],[2,2]],[[0,0],[2,0],[1,1],[0,2],[2,2]],
    [[0,0],[2,0],[0,1],[2,1],[0,2],[2,2]],
    [[0,0],[1,.26],[2,.5],[0,1.2],[2,1.2],[0,2],[2,2]],
    [[0,0],[2,0],[0,.68],[2,.68],[0,1.32],[2,1.32],[0,2],[2,2]],
    Array.from({length:9},(_,i)=>[i%3,Math.floor(i/3)])];
  const tileFaces = new Map();
  function face(t) {
    const k=tileKind(t);
    if(tileFaces.has(k))return tileFaces.get(k);
    const n=t.rank, red='#c52a2c', green='#00765d', blue='#14346a';
    let svg='';
    if(t.suit==='wan'){
      svg='<text x="18" y="20" text-anchor="middle" fill="'+blue+'" font-size="21">'+
        ' 一二三四五六七八九'[n]+'</text><text x="18" y="42" text-anchor="middle" font-size="23" fill="'+red+'">萬</text>';
    } else if(t.suit==='tong'){
      const r=n===1?14:n===2?8.2:n<=6?5.65:4.25;
      svg=dots[n].map(([x,y],i)=>{
        const color = n===1?green:n===2?[green,blue][i]:n===3?[blue,red,green][i]:
          n===4?[blue,green,green,blue][i]:n===5?(i===2?red:blue):n===6?(i<2?green:red):
          n===7?(i<3?red:green):n===8?blue:[green,red,blue][Math.floor(i/3)];
        return '<g transform="translate('+(18+(x-1)*(n===2?8:8.9))+' '+(24+(y-1)*(n===2?15:14))+')">'+
          '<circle r="'+(r-1)+'" stroke="'+color+'" fill="none" stroke-width="1.8"/>'+
          '<circle r="'+r*.53+'" fill="'+(n===1?red:color)+'"/><circle r="'+r*.19+'" fill="#ffffda"/>'+
          (n===1?'<circle r="10" stroke="#123865" stroke-width="3" stroke-dasharray="1.8 2" fill="none"/>':'')+'</g>';
      }).join('');
    } else if(n===1){
      svg='<path fill="'+green+'" d="M9 45Q15 24 7 16Q6 5 16 4L21 10L30 12L18 15Q14 22 28 21Q29 34 18 34L15 43Z"/>'+
        '<path fill="'+blue+'" d="M11 41Q21 28 13 18L23 24Q26 27 11 41"/><circle cx="14" cy="10" r="2" fill="#fff"/>'+
        '<path fill="'+red+'" d="M9 6L7 1L14 4L19 2L19 7Z M18 34L27 41L18 40L14 44Z"/>';
    } else {
      const b = n===2?[[1,0],[1,2]]:n===3?[[1,0],[0,2],[2,2]]:n===8?dots[8].map(([x,y])=>[x,(y*2+.5)/2.5]):dots[n];
      svg=b.map(([x,y],i)=>{
        const c = (n===5&&i===2)||(n===7&&i<3)||(n===9&&x===1)?red:green;
        const s=n<=4?1.28:n===8?.74:.98;
        return '<g transform="translate('+(18+(x-1)*9)+' '+(24+(y-1)*(n<=4?10:n===8?18:13.5))+') scale('+s+')">'+
          '<path fill="'+c+'" d="M-2 -6H2L2.8 -4L2 -3V3L2.8 4L2 6H-2L-2.8 4L-2 3V-3L-2.8 -4Z"/>'+
          '<path stroke="#ffffdc" d="M-1 -4V4M-2 -2H2M-2 2H2" opacity=".75"/></g>';
      }).join('');
    }
    const html='<svg viewBox="0 0 36 48" aria-hidden="true">'+svg+'</svg>';
    tileFaces.set(k,html);
    return html;
  }

  function tile(t,cls='') {
    const k=tileName(t);
    return '<span role="img" aria-label="'+k+'" title="'+k+'" data-family="'+tileKind(t)+'" class="ds-tile '+cls+'">'+
       (numeric?`<span class="ds-digits ds-${t.suit}"><b>${t.rank}</b><i>${suits[t.suit]}</i></span>`:face(t))+'</span>';
  }
  function card(c,level) {
    const red=c.suit==='H'||c.suit==='D'||c.rank===17;
    const wild=c.rank===level&&c.suit==='H';
    return '<span class="ds-card'+(red?' ds-red':'')+(wild?' ds-wild':c.rank===level?' ds-level':'')+'">'+
      TableKit.paper(ranks[c.rank],c.suit,true)+(wild?'<em>配</em>':'')+'</span>';
  }
  function button(cmd,label,style='sec',disabled=false) {
    return '<button type="button" class="sm '+style+'" data-desk="'+cmd+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
  }
  const credit = '<a class="ds-credit" href="/static/packs/desk/LICENSE.txt" target="_blank" rel="noopener">规则引擎 · DeskPark © solitern · MIT</a>';
  function lobby(S,host,mj){
    const o=S.game.options;
    function option(title,key,choices) {
      return '<div class="ds-choice"><span>'+title+'</span><div>'+choices.map(([v,label])=>
        button('opt:'+key+':'+v,label,o[key]===v?'teal':'sec',!host)).join('')+'</div></div>';
    }
    const sw=[[true,'开启'],[false,'关闭']];
    const extra = (mj?
      option('盘数','rounds',[[1,'1 盘'],[4,'4 盘'],[8,'8 盘']])+option('换三张','exchange',sw)+option('金钩钓','jingoudiao',sw):
      option('起始级牌','startLevel',[[2,'2'],[8,'8'],[12,'Q']])+option('进贡还贡','tribute',sw))+
      '<div class="ds-tools">'+button('help','玩法说明')+'</div>'+credit;
    return H.renderLobbyPanel(mj?'四川麻将':'掼蛋',mj?
      '成都血战到底 · 四人定缺，只碰杠不吃牌。胡牌者亮牌离场，其余人继续打到三家胡或牌墙摸完。':
      '四人两副牌，对家是队友。红桃级牌可配任意非王牌，两人配合抢头游，率先打过 A 的一队获胜。',extra,host,S);
  }

  function help(mj){
    const tips=mj?[
      ['换三张','点选三张同花色的牌，按桌面指示的方向交换。也可用「推荐」代选。'],
      ['定缺','选一门优先打光。还有缺门时只能先打该门，不能碰、杠或胡。'],
      ['出牌','点牌再点「打出」。长按看大图，点座位查看牌河。碰牌后不用摸牌。可在此开启再次点同一张牌打出。'],
      ['看牌','别人出牌时点手牌，会标亮同牌并显示未见张数，再点一次取消。轮到你时看牌标记自动消失。牌河上方可展开全部 27 种牌的余张。'],
      ['听牌','桌上会列出能听的牌。未见张数只扣除了本人的手牌和已亮出的牌，其中可能有别人手里的牌。'],
      ['胡牌','四组顺子或刻子加一对将，或七对。可一炮多响。过胡后要等再摸牌才能胡别人打出的牌。牌墙剩四张及以内时有胡必胡。'],
      ['计分','平胡 1 番，对对胡 2 番，清一色或暗七对 3 番。每增一番分数翻倍，5 番封顶。暗杠每家付 2 分，直杠由点杠者付 2 分，及时补杠每家付 1 分。'],
      ['查账','流局查花猪、查大叫和退税。结算可看逐笔得失。保留四个座位续盘时延续庄家和累计分。']
    ]:[
      ['队友','坐你对面的是队友。每人 27 张。出完牌后，若无人接得住最后一手，由队友接风领出。'],
      ['级牌','2 到 A 从小到大，本级点数比 A 大、小于王。红桃级牌可替代任意非王牌。顺子中按自然点数，可将 A 当 1。'],
      ['牌型','单、对、三张、三带二、五张顺子、三连对、两组三张相连的钢板。跟牌要同型且更大，炸弹可跨牌型。'],
      ['炸弹','四至十张同点，张数多优先。同花顺大于五炸、小于六炸。四张王组成最大的天王炸。'],
      ['升级','头游与对家按二游、三游、末游分别升 3、2、1 级。自己一方主打 A 时拿到头游且对家非末游，赢得整场。'],
      ['进贡','末游自动交最大非逢人配给头游，双下时两人进贡。进贡方合有两张大王可抗贡。收贡者选一张 10 或以下的非王牌还贡。'],
      ['操作','点按、横滑或跨行选牌，往回滑可缩小选区。电脑上 Shift 加方向键也能选牌和回缩。长按看大图。先选牌再点「提示」可找包含它们的方案。等对手时也可以提前选牌。']
    ];
    return tips.map(([k,v])=>'<p><b>'+k+'</b> '+v+'</p>').join('')+
      '<p>托管后可随时接手。有人留在桌边时，离线玩家轮到操作超过 30 秒会由 AI 代打，重连即恢复。</p><p>'+TableKit.helpRule+'</p>'+credit;
  }

  function pop(title,html) {
    return RoomUI.open('ds-modal',title,'<h3>'+esc(title)+'</h3>'+html);
  }

  function rivers(g,v){
    const counts=v.visible.map((n,k)=>`<span class="${n===4?'gone':''}">${tile(kindTile(k))}<b>${4-n}</b></span>`).join('');
    return `<details class="ds-counts"><summary>查看 27 种牌的未见张数</summary>
      <div>${counts}</div><p>已扣除手牌和亮牌。未见牌也可能在别人手中。</p></details>
      <p class="sheet-note">淡色为已被碰、杠或胡的牌，金边是最近一张。</p>`+
      v.players.map((p,i)=>'<article data-keep="'+i+'"><b>'+esc(g.names[i])+' · '+p.handCount+' 张'+(p.que?' · 缺'+suits[p.que]:'')+'</b>'+
      (p.melds.length?'<div class="ds-faces">'+p.melds.map(m=>'<span>'+m.tiles.map(t=>tile(t)).join('')+'</span>').join('')+'</div>':'')+
      (p.hand?'<div class="ds-faces">'+p.hand.map(t=>tile(t)).join('')+'</div>':'')+
      '<div class="ds-faces">'+(p.river.map(r=>tile(r.tile,(r.claimedBy!=null?'ds-taken ':'')+(v.lastDiscard?.id===r.tile.id?'ds-last':''))).join('')||'暂无弃牌')+'</div></article>').join('');
  }
  function feed(g) {
    return g.feed.slice().reverse().map((f,i)=>'<p data-keep="'+(g.serial-i)+'">'+(f.seat!=null?'<b>'+esc(g.names[f.seat])+'</b> ':'')+esc(f.text)+'</p>').join('')||'<p>牌局刚开始。</p>';
  }

  function seatBox(S,g,v,i,mj){
    const d=relative(i,v.seat), p=S.players.find(x=>x.id===g.seats[i]);
    const m=mj?v.players[i]:null;
    const current=mj?(v.phase==='exchange'?!m.exchangeChosen:v.phase==='dingque'?!m.queChosen:v.turn===i&&!v.window):v.turn===i;
    const sub=mj? (m.won?(m.won.selfDrawn?'自摸':'已胡')+' · '+m.won.score.fanCharged+' 番':
      v.phase==='exchange'?(m.exchangeChosen?'已交牌':'选三张'):
      v.phase==='dingque'?(m.queChosen?'已定缺':'定缺中'):
      '缺'+suits[m.que]+' · '+m.handCount+' 张'):
      v.finished.includes(i)?places[v.finished.indexOf(i)]:v.handCounts[i]+' 张';
    const low=!mj&&v.handCounts[i]>0&&v.handCounts[i]<=2;
    const rel=!mj&&d===2?'队友':positions[d];
    const status=!p?.connected?'离线':(d===0?'我':short(g.names[i]));
    const moves=v.lastMoves?.[i];
    let extras='';
    if (mj) {
      if(m.melds.length)extras+='<div class="ds-open" data-total="'+m.melds.length+'">'+m.melds.map(q=>{
        const name=q.type==='pung'?'碰':'杠';
        return '<span class="ds-group" role="img" aria-label="'+name+tileName(q.tiles[0])+'">'+tile(q.tiles[0])+'<i>'+name+'</i></span>';
      }).join('')+'</div>';
      extras+='<div class="ds-river">'+m.river.slice(-6).map(r=>tile(r.tile,
        r.claimedBy!=null?'ds-taken':v.lastDiscard?.id===r.tile.id?'ds-last':'')).join('')+'</div>';
    } else {
      extras='<div class="ds-backs">'+Array.from({length:Math.min(v.handCounts[i],7)},()=>'<i>'+TableKit.paper('?')+'</i>').join('')+'</div>';
      if(moves)extras+='<span class="ds-move">'+(moves.type==='pass'?'不出':kinds[moves.kind])+'</span>';
    }
    return '<button type="button" data-desk="'+(mj?'river':'log')+'" class="ds-seat ds-pos'+d+(current?' ds-turn':'')+'">'+
      (!mj?TableKit.portrait(i):'')+
      '<span class="ds-tag"><i style="background:'+esc(p?.color||'#83d8cc')+'"></i>'+
      '<b>'+status+'</b>'+(i===v.dealer?'<strong>庄</strong>':d===2&&!mj?'<strong>搭档</strong>':'')+'</span>'+
      '<span class="ds-sub'+(low?' ds-few':'')+'">'+(low?'仅剩 ':d&&!(d===2&&!mj)?'<span class="ds-rel">'+rel+' · </span>':'')+sub+'</span>'+extras+'</button>';
  }

  function tableCenter(g,v,mj){
    if (mj) {
      if(v.phase==='exchange')return '<div class="ds-seal"><strong>换三张</strong><b>'+exchangeDir[v.exchangeDir]+'</b></div>';
      if(v.phase==='dingque')return '<div class="ds-seal"><strong>定缺</strong>'+(v.exchange?'<small>换入</small><div class="ds-given">'+v.exchange.received.map(t=>tile(t)).join('')+'</div>':'<b>选一门</b>')+'</div>';
      const last=v.lastDiscard;
      const disc=last&&v.players[last.seat].river.find(r=>r.tile.id===last.id)?.tile;
      const line=g.feed.at(-1);
      // A self-draw or concealed kong can leave the previous discard in
      // the river. Only show the tile from the latest public announcement.
      const pick=v.window?.tile||(Number.isInteger(line?.face)?kindTile(line.face):!line?disc:null);
      return '<div class="ds-seal">'+(pick?tile(pick):'<strong>血战</strong>')+'<b>'+
        (v.window?.kind==='rob'?'可抢杠胡':line&&line.seat!=null&&pick?short(g.names[line.seat])+' '+esc(line.text):'庄家先出')+'</b></div>';
    }
    const last=v.lastPlay;
    if (v.phase==='tribute') {
      return '<div class="ds-salute"><strong>进贡还贡</strong>'+v.tribute.pays.map(p=>'<span>'+short(g.names[p.from])+' → '+short(g.names[p.to])+' · '+cardName(p.card)+'</span>').join('')+'</div>';
    }
    if (last)return '<div class="ds-trick"><b>'+short(g.names[last.seat])+' · '+patternName(last.pattern,v.level)+'</b><div class="ds-spread" style="--n:'+last.cards.length+'">'+
      last.cards.map(c=>card(c,v.level)).join('')+'</div></div>';
    return '<div class="ds-salute"><strong>'+(v.jiefeng!==null?'接风':v.tribute?.anti&&g.serial===1?'抗贡成功':'自由领出')+'</strong><span>'+
      short(g.names[v.turn])+' 先出</span></div>';
  }

  function cloth(S,g,v,mj){
    return '<div class="ds-cloth">'+[0,1,2,3].map(i=>seatBox(S,g,v,i,mj)).join('')+
      '<div class="ds-core">'+tableCenter(g,v,mj)+'</div></div>';
  }
  function result(S,g,v,host,mj){
    const r=v.result;
    const lead='<div class="ds-tools">'+button('print','保存战报')+(host?button('next',g.continuing?'下一盘':'再来一局','gold')+
      button('back','回准备区'):'<p>等待房主开下一局</p>')+'</div>';
    let rows='';
    if(mj){
      rows=[0,1,2,3].sort((a,b)=>r.deltas[b]-r.deltas[a]).map(i=>{
        const m=v.players[i], w=m.won;
        const note=w? (w.selfDrawn?'自摸':'胡牌')+' · '+v.fan[i]+' '+w.score.fanCharged+' 番':
          r.huazhu.includes(i)?'花猪':r.ting.some(t=>t.seat===i)?'已听牌':'未胡牌';
        return '<article class="'+(v.seat===i?'mine':'')+'"><header><strong>'+short(g.names[i])+TableKit.markerFor(g,i)+'</strong><span>'+note+
          '</span><b>'+plus(r.deltas[i])+'　累计 '+plus(v.scores[i])+'</b></header><div class="ds-faces">'+
          m.melds.map(q=>'<span>'+q.tiles.map(t=>tile(t)).join('')+'</span>').join('')+
          m.hand.map(t=>tile(t,w?.selfDrawn&&w.tile.id===t.id?'ds-last':'')).join('')+
          (w&&!w.selfDrawn?tile(w.tile,'ds-last'):'')+'</div></article>';
      }).join('');
    } else {
      rows=r.order.map((i,j)=>'<article class="'+(v.seat===i?'mine':'')+'"><header><strong>'+places[j]+' · '+short(g.names[i])+TableKit.markerFor(g,i)+'</strong><span>'+
        (i%2===v.seat%2?'我方':'对方')+' '+ranks[r.levelsBefore[i%2]]+' → '+ranks[r.levelsAfter[i%2]]+'</span><b>'+
        (v.revealed[i].length?'余 '+v.revealed[i].length+' 张':'已出完')+'</b></header>'+
        '<div class="ds-left">'+v.revealed[i].map(c=>card(c,v.level)).join('')+'</div></article>').join('');
    }
    return '<section class="ds-result"><div class="ds-winner"><span>第 '+r.round+' 盘 · '+
      (mj?(r.reason==='wall'?'牌墙摸完':'三家已胡'):r.matchWon?'整场结束':'本盘结算')+
      '</span><h2>'+esc(g.winner.name)+'</h2>'+lead+'</div>'+TableKit.helpResult(g)+rows+
      (mj?'<details><summary>查看结算明细 · '+v.ledger.length+' 笔</summary>'+v.ledger.map(e=>'<p>'+short(g.names[e.from])+' → '+short(g.names[e.to])+' · '+e.label+'　+'+e.amount+'</p>').join('')+'</details>':'')+credit+'</section>';
  }

  function print(g,v,mj){
    const r=v.result;
    if(!r||g.phase!=='ended')return;
    const rows=g.names.map((name,i)=>{
      const win=g.winner.ids.includes(g.seats[i]);
      const p=mj?v.players[i]:null;
      const status=mj?p.won?(p.won.selfDrawn?'自摸':'胡牌'):r.huazhu.includes(i)?'花猪':r.ting.some(t=>t.seat===i)?'听牌':'未胡':places[r.order.indexOf(i)];
      return {name,color:TableKit.tone[i],win,cells:mj?[status+TableKit.markerFor(g,i),p.won?.score?.fanCharged||0,plus(r.deltas[i]),plus(v.scores[i])]:
        [i%2?'乙队':'甲队',status+TableKit.markerFor(g,i),ranks[r.levelsBefore[i%2]],ranks[r.levelsAfter[i%2]]]};
    });
    TableKit.record({key:mj?'mahjong':'guandan',rows,label:'第 '+v.round+' 盘',frame:mj?'血战到底':'双人搭档',
      columns:mj?['状态','番数','本盘','总分']:['队伍','顺位','原级','现级'],
      title:names=>mj?(g.winner.ids.length?names.filter((_,i)=>rows[i].win).join('、')+(v.phase==='matchOver'?' 整场领先':' 本盘领先'):g.winner.name):
        (r.winTeam?'乙队':'甲队')+(r.matchWon?' 赢得整场':' 升 '+r.up+' 级'),
      accent:mj?'#88efd3':'#cdc5ff',
      detail:mj?(r.reason==='wall'?'牌墙摸完':'三家已胡')+'　·　'+v.ledger.length+' 笔结算':
        '本盘打 '+ranks[v.level]+'　·　'+(g.options.tribute?'进贡还贡开启':'免贡')});
  }

  // Use only public changes. A serial increment alone could be a private
  // claim decision, so it must never produce a sound for the other seats.
  function mahjongSound(was,v){
    if(was.phase==='exchange'&&v.phase==='dingque')return 'tile';
    if(was.phase==='dingque'&&v.phase==='play')return 'turn';
    if(v.players.some((p,i)=>p.won&&!was.players[i].won))return 'clear';
    for(const [i,p] of v.players.entries()){
      const prev=was.players[i];
      if(p.melds.some((m,j)=>m.type!==prev.melds[j]?.type))return 'capture';
      if(p.river.length>prev.river.length)return 'tile';
    }
    if(v.wallCount<was.wallCount)return 'draw';
  }
  function guandanSound(was,v){
    if(was.phase==='tribute'&&v.handCounts.some((n,i)=>n>was.handCounts[i]))return 'draw';
    const played=v.lastPlay;
    if(played&&played.cards[0].id!==was.lastPlay?.cards[0].id)
      return ['bomb','straightflush','jokerbomb'].includes(played.pattern.kind)?'bomb':'card';
    if(was.phase==='playing'&&was.turn!==v.turn&&v.lastMoves[was.turn]?.type==='pass')
      return v.jiefeng!=null?'turn':'check';
  }
  function tableSound(old,g,mj){
    if(!old||g.phase!=='playing'||!g.desk)return;
    if(old.phase!=='playing'||!old.desk)return H.sfx(mj?'tile':'deal');
    if(g.deal!==old.deal||g.serial<=old.serial)return;
    const cue=(mj?mahjongSound:guandanSound)(old.desk,g.desk);
    if(cue)H.sfx(cue);
  }
  function table(mj) {
    let quietSnapshot=false, root, state, deal, last, g, v, drag, bySuit=false, hintIndex=0;
    let chosen = new Set(), observer, hintPool, closePeek, peekArea, timer, inspecting=null;
    const lens=TableKit.marker(),keys=TableKit.rackKeys();
    let wholeHint=false;
    function resetHint(){hintPool=null;hintIndex=0;wholeHint=false}
    function stopDrag(){
      clearTimeout(timer);lens.close();drag=null;
    }
    function send(type,data={}){
      const adopted=wholeHint&&(!hintPool||(hintIndex-1)%hintPool.length===0)&&type===v.advice?.type;
      H.sendAction(type,{...data,key:g.key,adopted});
    }

    function cleanup(){
      if(root){
        root.onclick=root.onpointerdown=root.onpointermove=root.onpointerup=root.onpointercancel=root.onlostpointercapture=root.oncontextmenu=null;
      }
      observer?.disconnect();
      observer=null;
      document.removeEventListener('keydown',keyboard);
      closePeek?.();closePeek=peekArea=null;
      stopDrag();resetHint();keys.reset();inspecting=null;
      root=state=g=v=null;
      deal=last=null;
      chosen.clear();
    }

    function tableTop(){
      const pair=v.seat%2;
      const meta=mj?'第 '+v.round+' / '+v.options.rounds+' 盘　余 <b>'+v.wallCount+'</b> 张':
        '第 '+v.round+' 盘　打 <b>'+ranks[v.level]+'</b>　我 '+ranks[v.levels[pair]]+' · 对 '+ranks[v.levels[1-pair]];
      const cash=mj?'本盘 '+plus(v.roundDeltas[v.seat]):'♥'+ranks[v.level]+' 逢人配';
      return '<header><span>'+meta+'</span><div>'+
        button('help','规则')+button(mj?'river':'log',mj?'牌河':'记录')+button('auto',g.auto?'接管':'托管',g.auto?'gold':'sec')+'</div></header>'+
        cloth(state,g,v,mj)+'<div class="ds-row"><span class="ds-caption">'+cash+'</span>'+
        '<b id="ds-status" aria-live="polite"></b></div>';
    }

    const multi=w=>mj?v.hand.length>8&&w<500:v.hand.length>15&&w<630;
    function myHand(){
      const restore=keys.remember(root);
      const h=[...v.hand];
      if(mj&&v.drawn!==null)h.sort((a,b)=>Number(a.id===v.drawn)-Number(b.id===v.drawn));
      if(!mj&&bySuit)h.sort((a,b)=>'JSHCD'.indexOf(a.suit)-'JSHCD'.indexOf(b.suit)||b.rank-a.rank);
      const clickable=c=>{
        let cls='';
        if(mj){
          if(v.drawn===c.id)cls=' ds-drawn';
          if(v.legal?.discard.length&&!v.legal.discard.includes(c.id))cls+=' ds-dim';
          if(v.phase==='dingque'&&v.exchange?.received.some(t=>t.id===c.id))cls+=' ds-new';
        }
        return '<button type="button" class="ds-pick'+cls+'" data-card="'+c.id+'" aria-pressed="'+chosen.has(c.id)+'" aria-label="'+
          (mj?tileName(c):cardName(c)+(c.rank===v.level?c.suit==='H'?' 逢人配':' 本级牌':''))+'">'+(mj?tile(c):card(c,v.level))+'</button>';
      };
      function rack(cards){
        return '<div class="ds-rack" style="--n:'+cards.length+'">'+cards.map(clickable).join('')+'</div>';
      }
      const area=root.querySelector('#ds-hand');
      if(!area)return;
      closePeek?.();
      if(!h.length)area.innerHTML='<div class="ds-empty">手牌已出完</div>';
      else if(multi(area.clientWidth)){
        let split=Math.ceil(h.length/2);
        if(mj){
          const cuts=[split,split-1,split+1].filter(i=>i<=8&&h.length-i<=8);
          split=cuts.find(i=>h[i-1].suit!==h[i].suit)??cuts.find(i=>tileKind(h[i-1])!==tileKind(h[i]))??split;
        }else{
          for(const j of [split,split-1,split+1,split-2,split+2]){
            if(j<=14&&h.length-j<=14&&h[j-1].rank!==h[j].rank){split=j;break}
          }
        }
        area.innerHTML=rack(h.slice(0,split))+rack(h.slice(split));
      }else area.innerHTML=rack(h);
      area.classList.toggle('ds-twin',area.children.length===2);
      restore?.();
      if(!mj||peekArea===area)return;
      peekArea=area;
      closePeek=TableKit.peek(area,'[data-card]',b=>{
        const t=v.hand.find(t=>t.id===+b.dataset.card);
        if(!t)return '';
        const waits=listen(v.waits?.[tileKind(t)]);
        return tile(t)+'<b>'+tileName(t)+'</b><small>'+(waits||'同牌未见 '+(4-v.visible[tileKind(t)])+' 张')+'</small>';
      });
    }

    function listen(ids,brief=false){
      if(brief&&ids?.length>2)return '听 '+ids.length+' 种 · 未见 '+sumWaits(v,ids)+' 张';
      const waits=ids?.length?ids.map(k=>tileName(kindTile(k))+'×'+(4-v.visible[k])).join('、'):'';
      return waits?'听 '+waits:'';
    }
    function unseen(t){return tileName(t)+' · 未见 '+(4-v.visible[tileKind(t)])+' 张'}
    function markFamily(k){
      for(const t of root.querySelectorAll('.ds-game [data-family]')){
        t.classList.toggle('ds-alike',+t.dataset.family===k);
      }
    }
    function controls(){
      if(!v || g.phase!=='playing')return;
      const actions=root.querySelector('#ds-actions');
      if(!actions)return;
      const pick=v.hand.filter(c=>chosen.has(c.id));
      let line='',cmds='';
      const one=pick[0], L=v.legal;
      if(mj)markFamily(one&&L?.discard.length?tileKind(one):inspecting);
      if(g.auto){
        line='AI 托管中';
        cmds=button('auto','接管手牌','gold');
      } else if(mj){
        if (L?.exchange){
          line='选同花色三张 · '+pick.length+' / 3';
          cmds=button('clear','重选','sec',!pick.length)+button('hint','推荐')+button('exchange','换三张','teal',pick.length!==3);
        }else if(L?.que){
          line='请选择优先打光的花色';
          cmds=Object.entries(suits).map(([s,n])=>button('que:'+s,'缺'+n+' · '+v.hand.filter(t=>t.suit===s).length+'张',v.advice.suit===s?'teal':'sec')).join('');
        }else if(L){
          if (L.discard.length){
            line=(one?listen(v.waits[tileKind(one)],true)||'选中 '+unseen(one):
              L.discard.length<v.hand.length?'先打缺门 · '+suits[v.players[v.seat].que]:'点牌选中，再点打出');
            if(!L.hu&&!L.gang.length)cmds+=button('hint','提示');
            if(Object.values(v.waits).some(list=>list.length))cmds+=button('waits','听牌');
            cmds+=button('discard','打出','teal',!one||!L.discard.includes(one.id));
          }
          if(L.pass)cmds+=button('pass','过');
          if(L.peng)cmds+=button('peng','碰','teal');
          for(const m of L.gang){
            const t=v.hand.find(x=>x.id===m.tile)||v.window?.tile;
            cmds+=button('gang:'+m.tile,({zhi:'杠',an:'暗杠',ba:'补杠'})[m.type]+' '+tileName(t),'teal');
          }
          if(L.hu)cmds+=button('hu',v.window?'胡牌':'自摸','gold');
          if(L.mustHu)line='最后四张，有胡必胡';
          else if(v.window)line=(v.window.kind==='rob'?'抢杠 · ':'响应 · ')+tileName(v.window.tile);
          else if(L.hu)line='可以自摸';
        }else{
          const p=v.players[v.seat];
          line=p.won?'已胡牌 · 等待其余玩家':inspecting!==null?'看 '+unseen(kindTile(inspecting)):listen(v.waits.now,true)||
            (v.phase!=='play'?'已提交，等待其他人':v.turn===v.seat?'等待回应':short(g.names[v.turn])+' 的回合');
          cmds=(v.waits.now?.length?button('waits','我的听牌','teal'):'')+button('log','查看牌局记录');
        }
      }else{
        cmds=button('sort',bySuit?'按点数':'按花色')+button('clear','重选','sec',!pick.length);
        if(v.finished.includes(v.seat)){
          line='已获'+places[v.finished.indexOf(v.seat)]+'，等待队友';
          cmds=button('log','查看出牌记录');
        }else if(v.active){
          cmds+=button('hint','提示');
          if(v.phase==='tribute'){
            const small=v.hand.some(c=>c.rank<=10);
            line='还一张'+(small?' 10 或以下的牌':'非王牌');
            cmds+=button('return','还贡','teal',pick.length!==1||one.suit==='J'||(small&&one.rank>10));
          }else{
            const p=pick.length&&patterns?.resolveGd(pick,v.level,v.lastPlay?.pattern||null);
            if(pick.length)line=p?patternName(p,v.level)+' · '+pick.length+' 张':!patterns?'已选 '+pick.length+' 张':
              patterns.resolveGd(pick,v.level,null)?'未压过桌面牌':'请调整牌型';
            else if(v.lastPlay)line=v.lastPlay.seat===(v.seat+2)%4?'搭档出牌，可不出':
              v.moves.length?'请跟牌 · '+kinds[v.lastPlay.pattern.kind]:'没有更大的牌';
            else line='轮到你领出';
            if(p&&hintPool?.length>1&&hintIndex)line+=' · '+((hintIndex-1)%hintPool.length+1)+'/'+hintPool.length;
            if(v.lastPlay)cmds+=button('pass','不出');
            cmds+=button('play','出牌','teal',!pick.length||!!(patterns&&!p));
          }
        }else if(pick.length&&v.phase==='playing'){
          const p=patterns?.resolveGd(pick,v.level,null);
          line='预选 '+(p?patternName(p,v.level):pick.length+' 张')+' · '+positions[relative(v.turn,v.seat)]+'出牌中';
        }else line=v.phase==='tribute'?'等待还贡':short(g.names[v.turn])+' 的回合';
      }
      root.querySelector('#ds-status').innerHTML=line;
      actions.innerHTML=cmds;
    }

    function refresh(){
      root.querySelectorAll('[data-card]').forEach(b=>b.setAttribute('aria-pressed',chosen.has(+b.dataset.card)));
      controls();
    }
    function select(id,press){
      const c=v.hand.find(t=>t.id===id);
      if(!c||g.auto)return;
      const quickHint=wholeHint&&mj&&quick&&chosen.has(id)&&v.legal?.discard?.includes(id);
      resetHint();keys.reset();
      if(mj){
        const L=v.legal;
        if(L?.exchange){
          if (chosen.has(id))chosen.delete(id);
          else if (chosen.size===3)return H.toast('已选三张，点已选牌可以取消');
          else if (v.hand.some(t=>chosen.has(t.id)&&t.suit!==c.suit))return H.toast('请选择同一花色的三张牌');
          else chosen.add(id);
        }else if (L?.discard.length){
          if(!L.discard.includes(id))return H.toast('请先打出缺门牌');
          if(chosen.has(id)){
            if(quick){wholeHint=quickHint;return send('discard',{tile:id})}
            chosen.clear();refresh();return;
          }
          chosen=new Set([id]);
        }else if(!L&&v.phase==='play'&&!v.players[v.seat].won){
          inspecting=inspecting===tileKind(c)?null:tileKind(c);
        }else return;
      }else{
        if(v.phase==='tribute')chosen.clear();
        if(press??!chosen.has(id))chosen.add(id);else chosen.delete(id);
      }
      H.sfx('select');
      refresh();
    }
    function hint(){
      const a=v.advice;
      if(!a)return;
      let ids=a.cards||a.tiles||[a.tile??a.card];
      if(!hintPool)wholeHint=(wholeHint||!chosen.size)&&['play','return','discard','exchange'].includes(a.type);
      if(!mj&&v.phase==='playing'){
        // A second deck gives two copies of every face. Keep the very copy
        // the player touched, and never substitute a different suit or wild.
        const groups=hintPool||(hintPool=TableKit.matchMoves(v.hand,[a.cards,...v.moves],chosen,
          (a,b)=>a.rank===b.rank&&a.suit===b.suit));
        if(!groups.length){H.toast(chosen.size?'提示里没有这组牌，重选后再试':'没有可跟的牌，可以不出');return;}
        ids=groups[hintIndex++%groups.length];
      }
      chosen=new Set(ids);
      if(wholeHint&&(!hintPool||(hintIndex-1)%hintPool.length===0))TableKit.assistNotice(g);
      refresh();
    }

    function command(cmd){
      const [op,key,value]=cmd.split(':');
      keys.reset();
      if(op==='help')return settings();
      if(op==='opt')return H.sendAction('set_options',{[key]:JSON.parse(value)});
      if(op==='fill')return H.sendAction('desk_fill');
      if(op==='next')return H.sendAction('start_game');
      if(op==='back')return H.sendAction('back_to_lobby');
      if(!v)return;
      if(op==='auto')return TableKit.delegate(g);
      if(op==='log')return mj?TableKit.liveSheet('ds-modal','最近操作',feed,g):TableKit.logCards(g,kinds);
      if(op==='waits')return showWaits();
      if(op==='print')return print(g,v,mj);
      if(op==='river')return TableKit.liveSheet('ds-modal','牌河与亮牌',rivers,g);
      if(op==='sort'){bySuit=!bySuit;myHand();controls();return;}
      if(op==='clear'){chosen.clear();resetHint();refresh();return;}
      if(op==='hint')return hint();
      if(!v.active)return;
      const id=[...chosen][0];
      const params={exchange:{tiles:[...chosen]},discard:{tile:id},play:{cards:[...chosen]},return:{card:id},que:{suit:key},gang:{tile:+key}};
      if(words[op])send(op,params[op]);
    }

    function settings(){
      const opts=mj?`<label class="motion-choice"><input data-digits type="checkbox" ${numeric?'checked':''}>简明数字牌面</label>
        <label class="motion-choice"><input data-quick type="checkbox" ${quick?'checked':''}>再点一次选中牌直接打出</label>`:'';
      const d=pop(mj?'四川麻将 · 血战到底':'掼蛋 · 双人搭档',opts+help(mj));
      if(!mj)return;
      d.querySelector('[data-digits]').onchange=e=>{
        numeric=e.target.checked;
        TableKit.save('mj-digits',numeric);
        if(v&&g.phase==='playing'){
          last=null;
          render(root,state,state.host_id===state.you);
        }
      };
      d.querySelector('[data-quick]').onchange=e=>{
        quick=e.target.checked;
        TableKit.save('mj-repeat',quick);
      };
    }
    function sumWaits(view,list){
      return list.reduce((sum,k)=>sum+4-view.visible[k],0);
    }
    function waitFaces(view,list){
      const count=sumWaits(view,list);
      return `<span class="ds-targets">${list.map(k=>`<span>${tile(kindTile(k))} ×${4-view.visible[k]}</span>`).join('')}</span>
        <small>听 ${list.length} 种 · 最多还有 ${count} 张未见</small>`;
    }
    function showWaits(){
      if(!mj||!v)return;
      if(!v.active&&v.waits.now?.length){
        return TableKit.liveSheet('ds-modal','我的听牌',(_,view)=>{
          const list=view.waits.now;
          if(!list?.length)return '<p>牌面已更新，请回到牌桌。</p>';
          return `<div class="ds-waits ds-waiting">${waitFaces(view,list)}</div><p>未见张数含对手手牌，随亮牌更新。</p>`;
        },g);
      }
      if(!v.active||!v.legal?.discard?.length)return;
      const key=g.key;
      const variants=Object.entries(v.waits).filter(([k,list])=>k!=='now'&&list.length).map(([k,list])=>{
        const t=v.hand.find(c=>tileKind(c)===+k&&v.legal.discard.includes(c.id));
        return {t,list,count:sumWaits(v,list)};
      }).filter(p=>p.t).sort((a,b)=>b.count-a.count);
      if(!variants.length)return;
      const w=pop('听牌选择',`<p>点一行选中要打的牌，再点「打出」确认。未见张数含对手手牌，不保证能摸到。</p>
        <div class="ds-waits">${variants.map(({t,list})=>`<button type="button" class="sec" data-select="${t.id}">
          <span>打 ${tile(t)}</span><span>${waitFaces(v,list)}</span></button>`).join('')}</div>`);
      w.querySelector('.ds-waits').onclick=e=>{
        const n=e.target.closest('[data-select]');
        if(!n)return;
        H.closeModal();
        const id=+n.dataset.select;
        if(!v?.active||g?.key!==key||!v.legal?.discard.includes(id)||g.auto)return H.toast('牌面已更新');
        chosen=new Set([id]);refresh();H.sfx('select');
      };
    }
    function keyboard(e){
      if(!v||g.phase!=='playing'||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.defaultPrevented||
         !(e.target instanceof Element)||!e.target.isConnected||e.target.closest('input,textarea,select,[contenteditable],.modal,[inert]')||
         root.closest('[inert]')||document.querySelector('.modal-bg'))return;
      if(e.key==='Escape'){
        stopDrag();chosen.clear();inspecting=null;resetHint();keys.reset();refresh();return;
      }
      const pick=e.target.closest('.ds-pick');
      if(pick){
        if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();
        const range=!mj&&v.phase==='playing'&&!g.auto;
        if(!drag)keys.move(e,[...root.querySelectorAll('.ds-pick')],chosen,
          range?next=>{chosen=next;resetHint();refresh()}:null);
        return;
      }
      if(e.repeat||e.target.closest('button,a'))return;
      if(e.key==='Enter'&&chosen.size&&!g.auto&&v.active)
        root.querySelector('#ds-actions [data-desk]:is([data-desk="play"],[data-desk="return"],[data-desk="discard"],[data-desk="exchange"]):not(:disabled)')?.click();
    }

    function bind(el){
      root=el;
      document.addEventListener('keydown',keyboard);
      el.onclick=e=>{
        const b=e.target.closest('[data-desk],[data-card]');
        if(!b||b.disabled)return;
        if(b.dataset.desk)return command(b.dataset.desk);
        if(mj||!e.detail||v?.phase==='tribute')select(+b.dataset.card);
      };
      observer=new ResizeObserver(()=>{
        const hand=el.querySelector('#ds-hand');
        if(!hand||!v||!hand.clientWidth)return;
        const rows=multi(hand.clientWidth)?2:1;
        if(hand.children.length!==rows){
          if(drag)chosen=drag.prev;
          stopDrag();myHand();controls();
        }
      });
      observer.observe(el);
      if(mj)return;
      function mark(index,show){
        const cards=drag.cards;
        const ids=cards.slice(Math.min(index,drag.i),Math.max(index,drag.i)+1).map(n=>+n.dataset.card);
        chosen=new Set(drag.prev);
        for(const id of ids)if(drag.add)chosen.add(id);else chosen.delete(id);
        drag.last=index;
        refresh();
        if(show){
          const b=cards[index],c=v.hand.find(c=>c.id===+b.dataset.card);
          const special=c.rank===v.level?(c.suit==='H'?'逢人配':'本级牌'):'';
          lens.open(b,TableKit.paper(ranks[c.rank],c.suit),cardName(c)+' '+special,'已选 '+chosen.size+' 张');
        }
      }
      el.oncontextmenu=e=>{if(e.target.closest('#ds-hand'))e.preventDefault()};
      el.onpointerdown=e=>{
        const b=e.target.closest('[data-card]');
        if(!b||g.auto||!v||v.phase!=='playing'||e.button!==0||!e.isPrimary||drag)return;
        const area=el.querySelector('#ds-hand'),cards=[...area.querySelectorAll('.ds-pick')];
        const i=cards.indexOf(b);if(i<0)return;
        const rows=[...area.querySelectorAll('.ds-rack')].map(row=>{
          const bounds=row.getBoundingClientRect();
          return {mid:bounds.top+bounds.height/2,list:[...row.children].map(c=>({i:cards.indexOf(c),x:c.getBoundingClientRect().left}))};
        });
        drag={id:e.pointerId,i,cards,rows,prev:new Set(chosen),x:e.clientX,y:e.clientY,add:!chosen.has(+b.dataset.card)};
        resetHint();keys.reset();area.setPointerCapture(e.pointerId);
        mark(i,false);H.sfx('select');
        timer=setTimeout(()=>{if(drag)mark(drag.last,true)},273);
      };
      const move=e=>{
        if(!drag||e.pointerId!==drag.id||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5&&!drag.moved)return;
        clearTimeout(timer);
        const row=drag.rows.reduce((a,b)=>Math.abs(b.mid-e.clientY)<Math.abs(a.mid-e.clientY)?b:a);
        const index=(row.list.findLast(c=>c.x<=e.clientX)||row.list[0]).i;
        if(index!==drag.last||!drag.moved)mark(index,true);
        drag.moved=true;
      };
      el.onpointermove=move;
      el.onpointerup=e=>{if(e.pointerId===drag?.id){move(e);stopDrag()}};
      el.onpointercancel=el.onlostpointercapture=e=>{
        if(e.pointerId===drag?.id){chosen=drag.prev;stopDrag();resetHint();refresh()}
      };
    }
    function render(el,S,host){
      if(root!==el){cleanup();bind(el)}
      const before=v,animated=!quietSnapshot&&g?.deal===S.game.deal&&g?.serial<S.game.serial&&v&&S.game.desk&&!RoomUI.reduced();
      if(!quietSnapshot)tableSound(g,S.game,mj);
      quietSnapshot=false;
      state=S;g=S.game;v=g.desk;
      TableKit.syncSheet(g);
      if(g.phase==='lobby'){
        closePeek?.();stopDrag();
        el.innerHTML=lobby(S,host,mj);
        last=deal=null;
        return;
      }
      if(g.phase==='ended'){
        closePeek?.();stopDrag();last=null;
        if(!v?.result){
          el.innerHTML=H.renderEndedBanner(g.winner,host);
          return;
        }
        el.innerHTML=result(S,g,v,host,mj);
        if(animated)TableKit.burst(el.querySelector('.ds-winner h2'),true);
        if(host&&S.players.length<4)el.querySelector('.ds-winner .ds-tools').insertAdjacentHTML('afterbegin',button('fill','补齐 AI'));
        return;
      }
      if(!v){
        el.innerHTML='<div class="ds-empty">正在洗牌…</div>';
        return;
      }
      const snapshot=[g.deal,g.serial,g.auto,...S.players.map(p=>p.connected)].join('/');
      if(snapshot===last)return;
      const restore=keys.remember(root);
      const first=deal!==g.deal;
      const lastKey=root.querySelector('.ds-game')?.dataset.key;
      if(first){chosen.clear();bySuit=false;keys.reset()}
      if(first||v.active||g.auto||v.phase!=='play')inspecting=null;
      if(first||g.key!==lastKey)resetHint();
      // When a different seat acts, keep the rack attached so a gesture is
      // not cancelled by lostpointercapture halfway through a range.
      const rack=el.querySelector('#ds-hand');
      const keep=rack&&last&&!first&&!g.auto&&before?.phase===v.phase&&
        before.drawn===v.drawn&&before.legal?.discard?.join()===v.legal?.discard?.join()&&
        before.hand.length===v.hand.length&&before.hand.every((c,i)=>c.id===v.hand[i].id);
      if(!keep){
        if(drag)chosen=drag.prev;
        stopDrag();
      }
      if(g.auto||(mj&&!v.active)){chosen.clear();keys.reset()}
      else chosen=new Set(v.hand.filter(c=>chosen.has(c.id)).map(c=>c.id));
      deal=g.deal;
      last=snapshot;
      if(keep){
        while(rack.previousElementSibling)rack.previousElementSibling.remove();
        rack.insertAdjacentHTML('beforebegin',tableTop());
      }else{
        el.innerHTML='<section class="ds-game '+(mj?'ds-mj':'ds-gd')+'">'+tableTop()+
          '<div id="ds-hand"></div><div id="ds-actions"></div></section>';
        myHand();
      }
      root.querySelector('.ds-game').dataset.key=g.key||'';
      refresh();
      if(!first&&!g.auto)restore?.();
      if(animated){
        const cue=mj?mahjongSound(before,v):guandanSound(before,v);
        const core=root.querySelector('.ds-core');
        if(!mj){
          v.handCounts.forEach((n,i)=>{
            if(n>0&&n<=2&&n<before.handCounts[i])
              root.querySelector('.ds-pos'+relative(i,v.seat)+' .ds-few')?.animate(
                [{scale:.82},{scale:1.12},{scale:1}],{duration:300,easing:'ease-out'});
          });
        }
        if(['bomb','clear','capture'].includes(cue))TableKit.burst(core,cue!=='capture');
        if(['card','bomb','tile'].includes(cue)){
          const n=core.querySelector('.ds-spread,.ds-seal>.ds-tile');
          if(n){
            const k=relative(mj?v.lastDiscard?.seat??v.turn:v.lastPlay?.seat??v.turn,v.seat);
            n.animate([{translate:['0 32px','48px 0','0 -32px','-48px 0'][k],opacity:.18,scale:.8},{translate:'0px 0px',opacity:1,scale:1}],
              {duration:245,easing:'cubic-bezier(.13,.7,.25,1)'});
          }
        }
        if(mj&&v.drawn!=null&&v.drawn!==before.drawn)
          root.querySelector('.ds-drawn .ds-tile')?.animate([{translate:'16px -21px',opacity:.4,rotate:'8deg'},{translate:'0 0',opacity:1,rotate:'0deg'}],{duration:255});
      }
    }
    return {render,cleanup,onReconnect(){
      quietSnapshot=true;
      closePeek?.();
      if(drag){chosen=drag.prev;stopDrag();refresh()}
    }};
  }
  window.GameRenderers.mahjong=table(true);
  window.GameRenderers.guandan=table(false);
  window.GameRenderers.guandan.prepare=async()=>{
    if(!patterns)patterns=await import('/static/packs/desk/patterns.js?v=430&r='+attempt++);
  };
})();
