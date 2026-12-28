/* Twenty-one. Private history and per-box totals come from the seat's view.
 * The dealer's second card stays unknown until settlement. */
(() => {
  'use strict';
  const H=Hub,esc=H.esc;
  const names={betting:'待下注',ready:'已下注',playing:'待行动',stand:'停牌',bust:'爆牌',bj:'起手 21 点'};
  const sign=n=>n>0?'+'+n:String(n);
  const ink=n=>n>0?'gain':n<0?'loss':'';
  const pip=c=>`<span class="pcard ${c.r==='?'?'back':''}">${TableKit.paper(c.r,c.s)}</span>`;
  const btn=(a,t,style='sec',more='')=>`<button type="button" class="${style}" data-bj="${a}" ${more}>${t}</button>`;
  let prior,pending,lastTap;
  // A second tap may arrive after the first action has already advanced to
  // the next split hand. Ignore it only at the same spot, never on a key press.
  function accept(e,action,g){
    const t=performance.now();
    if(pending&&pending===action&&lastTap&&t-lastTap.t<1100)return false;
    if(e.detail&&lastTap?.phase===g.phase&&t-lastTap.t<230&&Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<20)return false;
    pending=action;
    lastTap={t,x:e.clientX,y:e.clientY,phase:g.phase};
    return true;
  }
  function sound(old,g){
    if(!old||g.phase==='ended'||g.phase==='lobby')return;
    if(old.phase==='betting'&&g.dealer.length)return H.sfx('deal');
    if(old.phase!==g.phase)return;
    for(const p of g.players){
      const was=old.players.find(x=>x.id===p.id);
      if(!was)continue;
      if(p.boxes.length>was.boxes.length)return H.sfx('deal');
      if(p.bet>was.bet||p.chips>was.chips)return H.sfx('chips');
      if(p.boxes.some((b,i)=>b.cards.length>was.boxes[i]?.cards.length))return H.sfx('draw');
      if(p.boxes.some((b,i)=>b.status==='stand'&&was.boxes[i]?.status==='playing'))return H.sfx('check');
    }
  }
  function animate(el,old,g){
    if(!old||RoomUI.reduced()||old.round_id!==g.round_id)return;
    const dealer=el.querySelector('.cloth');
    const from=dealer.getBoundingClientRect();
    const deal=(node,offset,remote)=>{
      const b=node.getBoundingClientRect(),x=remote?from.x+from.width*.75-b.x:45,y=remote?from.y+from.height*.4-b.y:-22;
      node.animate([{translate:x+'px '+y+'px',rotate:'16deg',scale:.56,opacity:.04},{opacity:.85,offset:.46},
        {translate:'0 0',rotate:'0deg',scale:1,opacity:1}],{duration:270,delay:offset,easing:'cubic-bezier(.16,.78,.29,1)',fill:'backwards'});
    };
    if(old.dealer[1]?.r==='?'&&g.dealer[1]?.r!=='?'){
      dealer.querySelectorAll('.pcard')[1]?.animate([{transform:'perspective(230px) rotateY(95deg)'},{transform:'perspective(230px) rotateY(-11deg)',offset:.68},{transform:'none'}],{duration:355});
    }
    dealer.querySelectorAll('.pcard').forEach((card,i)=>{
      if(i>=old.dealer.length)deal(card,(i-old.dealer.length)*80+(old.dealer.length?210:0),false);
    });
    el.querySelectorAll('[data-seat]').forEach(node=>{
      const was=old.players.find(p=>p.id===node.dataset.seat);
      if(!was)return;
      node.querySelectorAll('.bj-box').forEach((section,k)=>{
        const split=was.boxes.length===1&&node.querySelectorAll('.bj-box').length===2;
        const n=split?1:was.boxes[k]?.cards.length||0;
        section.querySelectorAll('.pcard').forEach((card,i)=>{
          if(i>=n)deal(card,(i-n)*73+k*90,true);
        });
      });
      if(was.bet<+node.dataset.bet){
        node.querySelector('.bj-budget')?.animate([{color:'#ffe7a3',translate:'0 -3px'},{translate:'0 0'}],{duration:335});
      }
    });
  }
  const total=BJHands.total;
  function show(hand){
    return `<div class="bj-fan" style="--n:${hand.length};--after:${Math.max(1,hand.length-1)}">${hand.map(pip).join('')}</div>`;
  }
  function rules(){
    RoomUI.open('bj-book','21 点玩法',`<h3>21 点玩法</h3>
       <p>你和庄家分别摸牌，超过 21 点就爆牌。J、Q、K 都算 10，A 按 1 或 11 点计算。庄家最后才翻暗牌，满 17 点停牌。</p>
       <p><b>要牌或停牌</b>　点要牌再拿一张，点停牌保留现在的点数。达到 21 点就自动停牌。</p>
       <p><b>试算</b>　点自己手牌上方的点数，可以假设加任意一张牌，观察 A 何时从 11 变成 1。结算后点记录查看最近十局。</p>
       <p><b>加倍</b>　手里刚好两张牌时，追加相同筹码，只再补一张。</p>
       <p><b>分牌</b>　起手等值的两张牌，可以追加同额筹码，分为两手分别行动。每人每局只分一次。分出的 A 各补一张就停牌，其他手可以继续加倍。</p>
       <p><b>结算</b>　起手 21 点比普通 21 点大，获胜奖励为初注的 1.5 倍，零头向下取整。分牌后的 21 点按普通点数计算。平局退回筹码。虚拟筹码只在牌桌内使用。</p>`);
  }
  function receipt(g){
    const rows=g.players.map((p,i)=>({num:i+1,name:p.name,color:p.color,win:p.delta>0,played:!!p.boxes.length,
      cells:[p.boxes.map(b=>b.value).join('·'),p.bet,sign(p.delta),p.chips]})).filter(p=>p.played);
    const wins=rows.filter(p=>p.win).length;
    TableKit.record({key:'blackjack',rows,columns:['点数','投入','本局','余额'],accent:'#ffda92',
      label:'第 '+g.round_no+' 局　·　虚拟筹码',frame:rows.length+' 人同桌',
      title:'庄家 '+g.dealer_value+' 点'+(g.dealer_value>21?'爆牌':'')+'　·　'+(wins?wins+' 人获胜':'无人获胜'),
      detail:'庄家亮牌　'+g.dealer.map(c=>c.s+c.r).join('  ')});
  }
  function pile(g,p,b,i,self){
    const active=g.cur_pid===p.id&&g.box_idx===i;
    const split=p.boxes.length>1;
    const note=split?(i?'第二手':'第一手')+' · '+b.stake:'';
    const label=total(b.cards,b.value,b.status==='bj');
    const explore=self&&b.status==='playing'&&g.phase==='playing';
    const detail=explore?`<button type="button" class="bj-total" data-bj="math" data-box="${i}" aria-label="${split?(i?'第二手':'第一手'):''}${label}，点数试算"><b>${label}</b><i>试算</i></button>`:`<b>${label}</b>`;
    const state=b.result||(active?'行动中':names[b.status]);
    return `<div class="bj-box ${split?'bj-double':''} ${active?'bj-lit':''}">
       <div class="bj-meta"><span>${note}</span>${detail}</div>
       ${show(b.cards)}
       ${split?`<div class="bj-sub ${ink(b.delta)}">${state}</div>`:''}</div>`;
  }
  function banner(p,g,self){
    const on=p.id===g.cur_pid;
    const status=p.result||(on?'行动中':names[p.status]||'旁观');
    return `<header><b title="${esc(p.name)}"><i style="--seat:${p.color}"></i>${self?'我':esc(p.name)}</b>
      <span class="bj-budget">余额 <b>${p.chips}</b>${p.bet?'　投入 '+p.bet:''}</span>
      <strong class="${ink(p.delta)}">${status}</strong></header>`;
  }
  function seat(p,g,self=false){
    return `<section class="bj-seat ${p.id===g.cur_pid?'active':''} ${self?'bj-self':'bj-other'}" data-seat="${esc(p.id)}" data-bet="${p.bet}">
       ${banner(p,g,self)}
       ${p.boxes.length?`<div class="bj-boxes">${p.boxes.map((b,i)=>pile(g,p,b,i,self)).join('')}</div>`:''}</section>`;
  }
  function ctrl(g,me,host){
    if(g.phase==='ended'){
      return `<div class="bj-done table-ctrl">${btn('print','保存战报') }
        ${host?btn('restart',Lounge.icon('time')+'再来一局','gold'):'<span>等待房主开局</span>'}</div>`;
    }
    if(g.phase==='betting'&&!me.bet){
      const repeat=g.last_bet&&g.last_bet<=me.chips;
      return `<div class="bj-chips"><strong>点选一枚筹码</strong><span>每人单独和庄家比点数</span></div>
        <div class="table-ctrl bj-bank">${[10,20,50,100,200].map(v=>btn('bet',v,'chip-btn chip-'+v,`aria-label="下注 ${v}" data-amount="${v}" ${me.chips<v?'disabled':''}`)).join('')}</div>
        <div class="bj-repeat">${repeat?btn('bet','沿用初注 · '+g.last_bet,'sm sec','data-amount="'+g.last_bet+'"'):''}${me.chips<100?btn('rebuy','补至 1000','sm teal'):''}</div>`;
    }
    if(me.id===g.cur_pid){
      const b=me.boxes[g.box_idx];
      return `<div class="table-ctrl bj-play">
        ${btn('hit','要牌','teal') }${btn('stand','停牌','gold')}
        ${me.can_double?btn('double','加倍 +'+b.stake):''}${me.can_split?btn('split','分牌 +'+b.stake):''}
        </div><small class="bj-tip">${me.can_split?'等值起手可分两手，分别行动和计分':me.can_double?'加倍追加同额筹码，只再补一张牌':'达到 21 点会自动停牌'}</small>`;
    }
    if(!me.status)return '<div class="board-tip">本局已发牌，下一局轮到你。</div>';
    if(g.phase==='betting')return `<div class="board-tip">等待其他人下注 · 已有 ${g.players.filter(p=>p.bet).length} / ${g.players.length} 人下注</div>`;
    return '';
  }
  function render(el,S,host){
    const g=S.game,old=prior;
    BJHands.sync(g);
    sound(prior,g);prior=g;
    if(pending&&(old?.round_id!==g.round_id||g.step!==old?.step||g.phase!==old?.phase))pending=null;
    if(g.phase==='lobby'){
      el.innerHTML=H.renderLobbyPanel('21 点','每人初始 1000 虚拟筹码。庄家满 17 点停牌，起手等值的两张牌可以分牌。','',host,S);
      return;
    }
    const me=g.players.find(p=>p.id===S.you);
    if(!me)return;
    const rest=g.players.filter(p=>p.id!==S.you);
    const current=g.players.find(p=>p.id===g.cur_pid);
    const note=g.phase==='betting'?'下注阶段':g.phase==='ended'?'本局结算':current===me?'轮到你了':'等待 '+(current?.name||'玩家');
    const natural=g.dealer_value===21&&g.dealer.length===2;
    const main=`<div class="bj-bar"><strong>第 ${g.round_no} 局</strong>
      <b role="status">${esc(note)}</b>${btn('history',Lounge.icon('time')+'记录') }${btn('help',Lounge.icon('guide')+'规则')}</div>
      <div class="bj-grid">
        <div class="cloth">
          <div class="bj-mark" aria-hidden="true">21</div>
          <div class="table-meta"><b>庄家</b><strong>${total(g.dealer,g.dealer_value,natural)}${g.dealer_value>21?' · 爆牌':''}</strong></div>
          ${g.dealer.length?show(g.dealer):'<div class="bj-spots" aria-hidden="true">'+pip({r:'?'})+pip({r:'?'})+'</div>'}
          <small>庄家 17 点停牌　·　起手 21 点奖励 3 比 2</small>
        </div>
        <section class="bj-control">${seat(me,g,true)}${ctrl(g,me,host)}</section>
      </div>`;
    const others=rest.map(p=>seat(p,g)).join('');
    // Keep a chip under a finger while someone else bets. A snapshot can
    // arrive between pointerdown and click, even on a fast local network.
    const previous=el.firstElementChild;
    const reuse=previous?._main===main&&old?.round_id===g.round_id;
    const desk=reuse?previous:document.createElement('section');
    if(!reuse){
      desk.className='card-table bj-table';
      desk._main=main;
      desk.innerHTML=main+'<div class="bj-seats"></div>';
    }
    if(others!==desk._others){
      const seats=desk.querySelector('.bj-seats');
      seats.hidden=!others;
      seats.innerHTML=others;
      desk._others=others;
    }
    desk.onclick=e=>{
      const button=e.target.closest('[data-bj]');
      if(!button||!desk.isConnected||button.disabled)return;
      const {bj,amount}=button.dataset;
      if(bj==='help')return rules();
      if(bj==='history')return BJHands.log(g);
      if(bj==='math')return BJHands.explore(g,me,+button.dataset.box);
      if(bj==='print')return receipt(g);
      if(!accept(e,bj,g))return;
      if(bj==='restart')return H.sendAction('start_game');
      const data={round_id:g.round_id,step:g.step};
      if(amount)data.amount=Number(amount);
      H.sendAction(bj,data);
    };
    desk.onkeydown=e=>{
      if(e.repeat&&(e.key==='Enter'||e.key===' '))e.preventDefault();
    };
    if(!reuse)el.replaceChildren(desk);
    animate(desk,old,g);
  }
  function reset(){prior=pending=lastTap=null;BJHands.dismiss()}
  window.GameRenderers.blackjack={render,onReconnect:reset,onOffline:reset,cleanup:reset};
})();
