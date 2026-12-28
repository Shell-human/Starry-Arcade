/* DeskPark (MIT): room-native cards, private hint and hand selection */
(()=>{
 const H=Hub,E=H.esc,ranks=['','','2','3','4','5','6','7','8','9','10','J','Q','K','A','','小','大'],suits={S:'♠',H:'♥',D:'♦',C:'♣',J:'王'};
 let quietSnapshot=false,patterns,sel=new Set(),v,g,hand,stage,drag,prev='',cursor=0,autoSort=false;
 let observer,hintPool,shown=TableKit.load('ld-counter',true),timer;
 const cursorCard=TableKit.marker(),keys=TableKit.rackKeys();
 let attempt=0;
 const send=(a,d={})=>H.sendAction(a,{key:g.key,...d});
 const plus=n=>n>0?'+'+n:n;
 const describe=c=>c.suit==='J'?ranks[c.rank]+'王':({S:'黑桃',H:'红心',C:'梅花',D:'方块'})[c.suit]+ranks[c.rank];
 function card(c,i,tap){
  const r=ranks[c.rank],art=TableKit.paper(r,c.suit,tap);
  if(!tap)return '<span class="ld-card">'+art+'</span>';
  return `<button type="button" class="ld-card" style="--ci:${i}" data-index="${i}" data-id="${c.id}" aria-label="${describe(c)}">${art}</button>`;
 }
 const mini=(cards=[])=>'<div class="ld-stack '+(cards.length>12?'wide':'')+'" style="--count:'+Math.max(1,cards.length)+'">'+cards.map((c,i)=>card(c,i,false)).join('')+'</div>'
 const bid=n=>n===null?'':n?n+' 分':'不叫';
 const role=i=>v.landlord==null?'待定':v.landlord===i?'地主':'农民'
 function seat(i){
  const n=v.handCounts[i],last=v.lastMoves[i],msg=v.phase==='bidding'?bid(v.bids[i]):last?.type==='pass'?'不出':last?.kind?(patterns?.DDZ_KIND_NAME[last.kind]||'已出牌'):''
  const lord=i===v.landlord,turn=v.turn===i;
  const alarm=n<=2&&n>0;
  return `<div class="ld-player ${turn?'acting':''} ${lord?'lord':''}" data-seat="${i}">
    <div class="ld-avatar">${TableKit.portrait(i)}${lord?'<svg class="ld-crown" viewBox="0 0 40 26" aria-hidden="true"><path d="M6 21 1 2l12 9 7-10 7 10 12-9-5 19Z M6 25h28" stroke="#ffe7a0" stroke-width="2" fill="#eca845"/></svg>':''}</div>
    <div><b>${E(g.names[i])}</b><small>${role(i)} · <em class="${alarm?'low':''}">${n} 张</em> · ${plus(v.scores[i])}</small></div>
    <span>${turn?v.phase==='bidding'?'叫分中':'出牌中':msg||'　'}</span></div>`;
 }
 function countRanks(view){
  return [17,16,2,14,13,12,11,10,9,8,7,6,5,4,3].map(rank=>{
    const mine=view.hand.filter(c=>c.rank===rank).length,used=view.played.filter(c=>c.rank===rank).length;
    return {rank,mine,used,left:(rank>=16?1:4)-mine-used};
  });
 }
 function counter(){
  return '<div class="ld-counter" '+(!shown?'hidden':'')+'>'+countRanks(v).map(({rank,left})=>{
    const recent=v.lastPlay?.cards.some(c=>c.rank===rank);
    return `<div data-rank="${rank}" class="${left===0?'empty':left===4?'full':''}${recent?' recent':''}"><b>${ranks[rank]}</b><span>${left}</span></div>`;
  }).join('')+'<button type="button" data-ld="ledger" title="点开查看手牌、已出和场外明细" aria-label="查看记牌器明细"></button></div>';
 }
 function ledger(_,view){
  const mine=view.hand.length,used=view.played.length;
  const slots=(n,cls)=>`<i class="${cls}"></i>`.repeat(n);
  return `<div class="ld-count-key"><span>场外 <b>${54-mine-used}</b></span><span>手中 <b>${mine}</b></span><span>已出 <b>${used}</b></span></div>
    <div class="ld-count-grid">${countRanks(view).map(({rank,mine,used,left})=>`<div data-rank="${rank}" class="${left===0?'spent':''}"
       aria-label="${ranks[rank]}${rank>=16?'王':''}，场外 ${left} 张，手中 ${mine} 张，已出 ${used} 张" role="img">
      <b>${ranks[rank]}${rank>=16?'王':''}</b><strong>${left}</strong>
      <span>${slots(left,'out')+slots(mine,'mine')+slots(used,'used')}</span>
    </div>`).join('')}</div>
    <p class="sheet-note">每格大数字是场外张数，横杠每段代表一张。只从整副牌扣除你的手牌和已经打出的牌。${view.phase==='bidding'?'叫分时场外包含三张底牌。':''}</p>`;
 }
 function connections(s){
  stage.querySelectorAll('.ld-player').forEach(el=>{
    const pid=g.seats[+el.dataset.seat],p=s.players.find(x=>x.id===pid);
    el.classList.toggle('away',p?.connected===false);
  });
 }
 function sync(){
   const picked=hand.filter(c=>sel.has(c.id)),target=v.lastPlay?.pattern||null;
   const p=picked.length&&patterns?.resolvePlay(picked,target);
   stage.querySelectorAll('.ld-hand [data-index]').forEach(n=>n.setAttribute('aria-pressed',String(sel.has(hand[+n.dataset.index].id))));
   const marked=new Set(picked.map(c=>c.rank));
   stage.querySelectorAll('.ld-counter [data-rank]').forEach(n=>n.classList.toggle('marked',marked.has(+n.dataset.rank)));
   const note=stage.querySelector('.ld-hint'),play=stage.querySelector('[data-ld=play]');
   if(note){
     const detail=p?patterns.describePattern(p)+' · '+picked.length+' 张':patterns?
       (target&&patterns.resolvePlay(picked,null)?'没有压过上家':'已选 '+picked.length+' 张，调整牌型'):'已选 '+picked.length+' 张';
     note.textContent=g.auto?'已开启托管':picked.length?detail:
       v.active&&v.moves?.length===0&&target?'没有更大的牌，可选不出':
       shown&&v.phase==='bidding'?'点张数看记牌明细':matchMedia('(pointer:coarse)').matches?'横滑连选，长按看大图':'拖动连选 · Shift + 方向键调整';
     note.classList.toggle('ld-ok',!!p);
   }
   if(play)play.disabled=!picked.length||!!patterns&&!p;
   const clear=stage.querySelector('[data-ld=clear]');
   if(clear)clear.disabled=!picked.length;
 }
 let wholeHint=false;
 function resetHints(){cursor=0;hintPool=null;wholeHint=false}
 function point(i){
   const c=hand[i];
   if(!c)return;
   cursorCard.open(stage.querySelector(`.ld-hand [data-index="${i}"]`),TableKit.paper(ranks[c.rank],c.suit),describe(c),'已选 '+sel.size+' 张');
 }
 function closePointer(){
   clearTimeout(timer);cursorCard.close();drag=null;
 }
 function bind(){
   const row=stage.querySelector('.ld-hand');
   if(!row)return;
   function mark(to){
     sel=new Set(drag.prev);
     for(let j=Math.min(drag.i,to);j<=Math.max(drag.i,to);j++){
       const id=hand[j].id;
       if(drag.add)sel.add(id);else sel.delete(id);
     }
     sync();
   }
   const sweep=e=>{
     if(!drag||drag.pointer!==e.pointerId)return;
     const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
     if(!drag.moved&&Math.hypot(dx,dy)<6)return;
     const first=!drag.moved;
     drag.moved=true;clearTimeout(timer);
     let band=drag.rows.find(r=>r.top===drag.startTop);
     if(Math.abs(dy)>band.height*.48)band=drag.rows.findLast(r=>r.top<=e.clientY)||drag.rows[0];
     const to=(band.cards.findLast(c=>c.left<=e.clientX)||band.cards[0]).index;
     if(to!==drag.last){drag.last=to;mark(to);point(to)}
     else if(first)point(to);
   };
   row.oncontextmenu=e=>e.preventDefault();
   row.onpointerdown=e=>{
     const btn=e.target.closest('[data-index]');
     if(!btn||!e.isPrimary||e.button!==0||drag||g.auto)return;
     const i=+btn.dataset.index,box=row.getBoundingClientRect(),rows=[];
     for(const c of row.querySelectorAll('[data-index]')){
       const top=box.top+c.offsetTop;
       if(!rows.length||rows.at(-1).top!==top)rows.push({top,height:c.offsetHeight,cards:[]});
       rows.at(-1).cards.push({index:+c.dataset.index,left:box.left+c.offsetLeft});
     }
     resetHints();keys.reset();
     drag={i,last:i,prev:new Set(sel),add:!sel.has(hand[i].id),pointer:e.pointerId,
       rows,startTop:box.top+btn.offsetTop,x:e.clientX,y:e.clientY};
     row.setPointerCapture(e.pointerId);mark(i);H.sfx('select');
     timer=setTimeout(()=>{if(drag&&!drag.moved)point(i)},270);
   };
   row.onpointermove=sweep;
   row.onpointerup=e=>{if(drag?.pointer===e.pointerId){sweep(e);closePointer()}};
   row.onpointercancel=row.onlostpointercapture=e=>{
     if(drag?.pointer===e.pointerId){sel=drag.prev;closePointer();sync()}
   };
   row.onclick=e=>{
     if(e.detail||g.auto)return;
     const n=e.target.closest('[data-index]');
     if(n){
       resetHints();keys.reset();
       const id=hand[+n.dataset.index].id;
       if(sel.has(id))sel.delete(id);else sel.add(id);sync();H.sfx('select');
     }
   };
   row.onkeydown=e=>{
     if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||g.auto||row.closest('[inert]'))return;
     if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();
     if(e.key==='Escape'){closePointer();sel.clear();keys.reset();resetHints();sync();return}
     if(!drag)keys.move(e,[...row.querySelectorAll('[data-index]')],sel,next=>{resetHints();sel=next;sync()});
   };
   sync();
 }
 function drawHand(){
   hand=v.hand.slice();
   if(autoSort){
     const counts={};
     for(const c of hand)counts[c.rank]=(counts[c.rank]||0)+1;
     hand.sort((a,b)=>counts[b.rank]-counts[a.rank]);
   }
   const row=stage.querySelector('.ld-hand');
   if(!row)return;
   const restore=keys.remember(stage);
   let w=row.clientWidth;
   const n=hand.length;
   let mid=n;
   if(n>=11&&w<592){
     mid=Math.ceil(n/2);
     let best=Infinity;
     for(let i=Math.max(4,n-10);i<=Math.min(n-1,10);i++){
       const cost=Math.abs(n-2*i)+(hand[i].rank===hand[i-1].rank?4:0)+(i<n/2?.1:0);
       if(cost<best){mid=i;best=cost}
     }
   }
   let index=0;
   row.innerHTML=[hand.slice(0,mid),hand.slice(mid)].filter(list=>list.length).map(list=>
     `<div class="ld-row" style="--n:${list.length};--after:${Math.max(list.length-1,1)}">${list.map(c=>card(c,index++,true)).join('')}</div>`).join('');
   row.classList.toggle('ld-pair',mid<n);
   bind();
   restore?.();
   observer?.disconnect();
   observer=new ResizeObserver(()=>{
     if(!row.isConnected||w===row.clientWidth)return;
     const next=row.clientWidth,layout=(w<592)!==(next<592);
     w=next;
     if(drag){sel=drag.prev;closePointer();sync()}
     if(layout)drawHand();
   });
   observer.observe(row);
 }
 function hint(){
   if(!hintPool){
     wholeHint=!sel.size&&v.advice?.type==='play';
     hintPool=TableKit.matchMoves(hand,[v.advice?.cards,...(v.moves||[])],sel,true);
   }
   if(!hintPool.length)return H.toast(sel.size?'没有包含所选牌的提示，点重选后再试':'没有可用提示，可以选择不出');
   const i=cursor++%hintPool.length;
   if(wholeHint&&i===0)TableKit.assistNotice(g);
   sel=new Set(hintPool[i]);sync();
   const text=stage.querySelector('.ld-hint');
   if(text&&hintPool.length>1)text.textContent+=' · '+(i+1)+'/'+hintPool.length;
 }
 function print(){
   const r=v.result;
   if(!r)return;
   const rows=g.names.map((name,i)=>({name,color:TableKit.tone[i],win:g.winner.ids.includes(g.seats[i]),cells:[role(i)+TableKit.markerFor(g,i),v.handCounts[i],plus(r.deltas[i]),plus(v.scores[i])]}));
   TableKit.record({key:'doudizhu',rows,label:'第 '+v.round+' / '+g.options.rounds+' 局',frame:'炸弹 '+r.bombs+' 次',
     title:g.winner.name+(r.spring?r.landlordWin?' · 春天':' · 反春':''),
     detail:'底分 '+g.options.baseScore+'　叫分 '+r.bid+'　倍率 ×'+r.multiplier,columns:['身份','剩牌','本局','总分']});
 }
 function onAction(e){
  const b=e.target.closest('[data-ld]');if(!b)return
  const a=b.dataset.ld;
  keys.reset();
  switch(a){
   case 'hint':return hint()
   case 'play':if(sel.size){send('play',{cards:[...sel],adopted:wholeHint&&cursor>0&&(cursor-1)%hintPool.length===0});sel.clear();sync()}return
   case 'pass':sel.clear();sync();return send('pass')
   case 'bid':return send('bid',{score:+b.value})
   case 'clear':sel.clear();resetHints();sync();return
   case 'history':return TableKit.logCards(g,patterns?.DDZ_KIND_NAME)
   case 'ledger':return TableKit.liveSheet('ld-count-sheet','记牌器明细',ledger,g)
   case 'print':return print()
   case 'sort':autoSort=!autoSort;b.textContent=autoSort?'点数排序':'同点分组';return drawHand()
   case 'count':shown=!shown;TableKit.save('ld-counter',shown);stage.querySelector('.ld-counter').hidden=!shown;b.setAttribute('aria-pressed',String(shown));if(g.phase==='playing')sync();return
   case 'auto':return TableKit.delegate(g)
  }
 }
 function summary(host){
  const r=v.result
  const best=Math.max(...v.scores),leaders=g.names.map((n,i)=>v.scores[i]===best?n+TableKit.markerFor(g,i):null).filter(Boolean)
  const title=g.continuing?'':'<p class="ld-champ">'+(leaders.length===3?'全场平分':(leaders.length>1?'并列冠军':'全场冠军')+' · '+leaders.map(E).join('、'))+' · '+plus(best)+' 分</p>'
  return '<div class="ld-result"><strong>'+E(g.winner.name)+(r.spring?(r.landlordWin?' · 春天！':' · 反春！'):'')+'</strong>'+title+'<p>底分 '+g.options.baseScore+' × 叫分 '+r.bid+' × 倍率 '+r.multiplier+'　/　炸弹 '+r.bombs+' 次</p>'+
   g.names.map((n,i)=>'<div><b>'+E(n)+(i===v.seat?'（我）':'')+' · '+role(i)+TableKit.markerFor(g,i)+'</b><span class="'+(r.deltas[i]>0?'gain':'')+'">'+plus(r.deltas[i])+'　总分 '+plus(v.scores[i])+'</span></div>').join('')+TableKit.helpResult(g)+
   '<button class="sec" data-ld="print">保存战报</button>'+
   (host?'<button class="gold" onclick="Hub.sendAction(\'start_game\')">'+(g.continuing?'继续下一局':'再来一场')+'</button>':'<small>等待房主继续</small>')+
   '<details><summary>查看余牌与计分记录</summary>'+g.names.map((n,i)=>'<p>'+E(n)+'　'+((v.revealed?.[i]||[]).map(c=>ranks[c.rank]+suits[c.suit]).join(' ')||'已出完')+'</p>').join('')+v.history.map(r=>'<p>第 '+r.round+' 局　'+r.deltas.map(plus).join('　/　')+'</p>').join('')+'</details></div>'
 }
 function landlordSound(old,next){
  const was=old?.desk,now=next.desk
  if(!old||!now||next.phase!=='playing')return
  if(old.phase!=='playing'||!was)return H.sfx('deal')
  if(next.deal!==old.deal||next.serial<=old.serial)return
  if(now.redeals>was.redeals)return H.sfx('deal')
  if(was.phase==='bidding'){
   if(now.phase==='playing')return H.sfx('flip')
   if(now.bids[was.turn]!==was.bids[was.turn])H.sfx(now.bids[was.turn]?'turn':'check')
   return
  }
  if(now.played.length>was.played.length)
   return H.sfx(['bomb','rocket'].includes(now.lastPlay?.pattern.kind)?'bomb':'card')
  if(now.turn!==was.turn&&now.lastMoves[was.turn]?.type==='pass')H.sfx('check')
 }
 GameRenderers.doudizhu={
  async prepare(){
   if(!patterns)patterns=await import('/static/packs/desk/landlord.js?v=430&r='+attempt++);
  },
  onReconnect(){
   quietSnapshot=true;
   if(drag){sel=drag.prev;closePointer();sync()}
  },
  cleanup(){observer?.disconnect();observer=null;stage=null;prev='';sel.clear();closePointer();resetHints();keys.reset()},
  render(root,s,host){
   const moving=!quietSnapshot&&stage===root&&g?.deal===s.game.deal&&g?.serial<s.game.serial;
   if(!quietSnapshot&&stage===root)landlordSound(g,s.game)
   quietSnapshot=false
   const same=stage===root&&g?.deal===s.game.deal&&g?.serial===s.game.serial&&g?.phase==='playing'&&
     g?.auto===s.game.auto&&s.game.phase==='playing'&&g.desk&&s.game.desk&&root.querySelector('.ld-hand');
   stage=root;g=s.game;v=g.desk;
   TableKit.syncSheet(g);
   if(same){connections(s);return}
   const restore=keys.remember(root);
   const rack=root.querySelector('.ld-hand');
   const keep=rack&&v&&!g.auto&&g.phase==='playing'&&prev===g.deal+'/'+v.round+'/'+v.redeals&&
     hand?.length===v.hand.length&&hand.every(c=>v.hand.some(n=>n.id===c.id));
   if(!keep){
    if(drag)sel=drag.prev;
    closePointer();observer?.disconnect()
   }
   if(g.phase==='lobby'){
    const choices=(key,name,vals)=>'<div class="av-choice"><b>'+name+'</b>'+vals.map(n=>'<button class="sm '+(g.options[key]===n?'teal':'sec')+'" '+(host?'':'disabled')+' onclick="Hub.sendAction(\'set_options\',{'+key+':'+n+'})">'+n+'</button>').join('')+'</div>'
    return root.innerHTML=H.renderLobbyPanel('斗地主','三人叫分，炸弹与春天翻倍。点选几张后按提示，可以找包含它们的牌型。',choices('baseScore','底分',[1,5,10])+choices('rounds','局数',[1,3,6,10]),host,s)
   }
   if(!v)return root.innerHTML=g.phase==='ended'?H.renderEndedBanner(g.winner,host):'<div class="muted">正在洗牌…</div>'
   const me=v.seat,over=g.phase==='ended',bidding=v.phase==='bidding',active=v.active,key=g.deal+'/'+v.round+'/'+v.redeals
   const fresh=prev!==key;
   if(g.key!==root._ldTurn){resetHints();root._ldTurn=g.key}
   if(fresh){prev=key;sel.clear();resetHints();keys.reset()}
   if(over||g.auto){sel.clear();keys.reset()}
   sel=new Set([...sel].filter(id=>v.hand.some(c=>c.id===id)))
   const controls=g.auto?'<span>电脑正在代打 · 点下方取消托管可接手</span>':!active?'<span>等待 '+E(g.names[v.turn]||'其他玩家')+(bidding?' 叫分':' 出牌')+'</span>':bidding?[0,1,2,3].map(n=>'<button class="'+(n?'gold':'sec')+'" '+(n&&n<=v.currentBid?'disabled':'')+' data-ld="bid" value="'+n+'">'+bid(n)+'</button>').join(''):
    (v.lastPlay?'<button class="sec" data-ld="pass">不出</button>':'')+'<button class="sec" data-ld="clear">重选</button><button class="teal" data-ld="hint">提示</button><button class="gold" data-ld="play">出牌</button>'
   const last=v.lastPlay,played=last?g.deal+':'+last.cards.map(c=>c.id).join(','):'';
   const bottom=v.bottom?mini(v.bottom):[0,1,2].map(()=>'<i>'+TableKit.paper('?')+'</i>').join('');
   const pos=`<div class="ld-opp">${seat((me+2)%3)}${seat((me+1)%3)}</div>`;
   const empty=bidding?(v.redeals?'无人叫分 · 重新发牌':'叫分定地主'):v.active?'轮到你领出':'新一轮 · 自由出牌';
   const showcase=last?`<div class="ld-throw"><small>${E(g.names[last.seat])} · ${patterns?.describePattern(last.pattern)||'出牌'}</small>${mini(last.cards)}</div>`:
     `<div class="ld-water"><svg viewBox="0 0 98 42" aria-hidden="true"><path d="m11 35 17-9M87 35 70 26" fill="none" stroke="currentColor" stroke-width="2"/><path d="m31 5 11 10 7-14 7 14L67 5l-5 23H36ZM37 31H61V35H37Z"/></svg>${empty}</div>`;
   const play=`<div class="ld-center"><div class="ld-bottom">${bottom}</div>${showcase}</div>
      <div class="ld-tools">${controls}</div>
      <div class="ld-own">
        <b class="${v.landlord===me?'lord':''}">${role(me)} · ${v.hand.length} 张 · ${plus(v.scores[me])}</b>
        <span role="status" class="ld-hint"></span>
        <button class="sm sec" data-ld="sort">${autoSort?'点数排序':'同点分组'}</button>
        <button class="sm ${g.auto?'gold':'sec'}" data-ld="auto">${g.auto?'接管':'托管'}</button></div>`;
   const meta=`<header class="ld-meta"><b>第 ${v.round} / ${g.options.rounds} 局</b>
       <span>底分 ${g.options.baseScore}　叫分 ${v.currentBid}　× ${v.result?.multiplier||v.multiplier}</span>
       <button class="sm sec" data-ld="history">记录</button>
       <button class="sm sec" data-ld="count" aria-pressed="${shown}">记牌器</button></header>`;
   const felt=`ld-felt ${over?'ld-ended':''} ${active?'ld-turn':''}`;
   if(keep){
    // Keep the captured pointer and keyboard focus when another player acts.
    root.querySelector('.ld-meta').outerHTML=meta;
    root.querySelector('.ld-counter').outerHTML=counter();
    rack.parentElement.className=felt;
    while(rack.previousElementSibling)rack.previousElementSibling.remove();
    rack.insertAdjacentHTML('beforebegin',pos+play);
    sync();
   }else{
    const area=`<div class="ld-hand ${fresh?'deal':''}" role="group" aria-label="手牌"></div>`;
    root.innerHTML=`<section class="ld-wrap">${meta}${counter()}
     <div class="${felt}">${pos}${over?summary(host):play+area}</div></section>`;
    root.querySelector('.ld-wrap').onclick=onAction
    if(!over)drawHand()
   }
   connections(s);
   if(!over&&!fresh&&!g.auto)restore?.();
   const stack=root.querySelector('.ld-throw')
   if(moving&&stack&&played&&root.dataset.ldPlayed!==played){
    const bomb=['bomb','rocket'].includes(last.pattern.kind)
    if(!RoomUI.reduced()){
     const rel=(last.seat-me+3)%3
     stack.animate([{opacity:.25,transform:'translate('+(rel===0?'0,34':rel===1?'55px,-18':'-55px,-18')+'px) scale(.88)'},{opacity:1,transform:'none'}],{duration:210,easing:'ease-out'})
     if(bomb||last.cards.length>=5)TableKit.burst(stack,bomb)
     if(bomb)stack.animate([{scale:.82},{scale:1.12},{scale:1}],{duration:310})
    }
   }
   root.dataset.ldPlayed=played
   if(over&&moving)TableKit.burst(root.querySelector('.ld-result strong'),true)
  }
 }
})()
