/* Starry Night holdem table. Game state and legal actions belong to the room. */
(function(){
  'use strict';
  const H = window.Hub, esc = H.esc;
  const reduced = {get matches(){return RoomUI.reduced()}};
  const ranks = ['','','2','3','4','5','6','7','8','9','10','J','Q','K','A'];
  const suitSigns = ['♠','♥','♣','♦'], suitNames = ['黑桃','红心','梅花','方块'];
  // Original 24-unit suit silhouettes. Use paths (including on court cards) to
  // avoid platform-specific emoji fonts, especially on small mobile displays.
  const suits=TableKit.pips;
  const tone=TableKit.tone;
  const lineText = str => esc(str).replaceAll('🂡','♠').replaceAll('🃏','♣');
  const sign = n => (n > 0 ? '+' : '') + n;
  const code = c => c?.[0] * 4 + c?.[1];
  const chip = '<i class="hp-chip" aria-hidden="true"></i>';
  const stamp = `<svg viewBox="0 0 112 24" fill="currentColor" aria-hidden="true">${suits.map((d,i)=>`<path transform="translate(${i*29} 1) scale(.9)" d="${d}"/>`).join('')}</svg>`;
  let stage, stateKey, seen, hand, openBets, amount, selectedPot = 0, masked = false;
  let highlight=TableKit.load('pk-light',true);
  const ranking=[
    ['同花顺','9s 8s 7s 6s 5s','同花又连续，A 最高时为皇家同花顺'],
    ['四条','Ks Kh Kd Kc 3h','四张同点，另比一张散牌'],
    ['葫芦','8s 8h 8d 3s 3h','三张同点加一对，先比三张'],
    ['同花','Ah Jh 9h 6h 2h','五张同花，依次比较点数'],
    ['顺子','5s 4h 3c 2h Ad','连续五张，A 可接 2 或接 K'],
    ['三条','7s 7h 7d Js 4h','三张同点，再比两张散牌'],
    ['两对','Qs Qc 6d 6s 3h','依次比大对、小对、散牌'],
    ['一对','Js Jc Ad 9h 7s','一组成对，再比三张散牌'],
    ['高牌','As Kd 9c 6s 4h','依次从最大一张比到最小一张']
  ];
  function overview(){
    const rows=ranking.map(([title,set,note])=>{
      const sample=set.split(' ').map(pair=>card([ranks.indexOf(pair[0]),'shcd'.indexOf(pair[1])])).join('');
      return `<li><b>${title}</b><span>${sample}</span><small>${note}</small></li>`;
    }).join('');
    const box=RoomUI.open('hp-ranks','牌型速查',`<h3>牌型速查</h3>
      <p class="sheet-note">由强到弱。两张底牌和公共牌里任选最好的五张。相同牌型比点数，花色不分大小。</p>
      <label class="motion-choice"><input type="checkbox" data-light ${highlight?'checked':''}> 翻牌后标出当前最佳五张</label>
      <label class="motion-choice"><input type="checkbox" data-cover ${TableKit.load('pk-cover')?'checked':''}> 新一手、离开页面或断线时自动盖牌</label>
      <ol>${rows}</ol>`);
    box.querySelector('[data-light]').onchange=e=>{
      highlight=e.target.checked;TableKit.save('pk-light',highlight);
      const s=H.getState();
      if(stage&&s?.game_id==='poker')render(stage,s,s.you===s.host_id);
    };
    box.querySelector('[data-cover]').onchange=e=>{
      TableKit.save('pk-cover',e.target.checked);
      if(e.target.checked)shield();
    };
  }
  function print(S){
    const pk=S.poker;
    if(pk.hand_active||!pk.result)return;
    const rows=S.players.filter(p=>p.in_hand).map((p,i)=>({
      name:p.name,num:S.players.indexOf(p)+1,color:tone[i],win:pk.result.pots.some(pot=>pot.winner_ids.includes(p.id)),
      cells:[p.folded?'弃牌':p.hand_name||'未摊牌',sign(p.hand_delta||0),p.chips,sign(p.net)]
    }));
    TableKit.record({key:'poker',label:'第 '+pk.hand_no+' 手　·　虚拟筹码',frame:'底池合计 '+pk.pot,rows,
      columns:['牌型','本手','筹码','总净值'],accent:'#ffe2a5',
      title:names=>names.filter((_,i)=>rows[i].win).join('、')+' 赢得筹码',
      detail:'盲注 '+pk.settings.sb+'/'+pk.settings.bb+'　·　'+pk.result.pots.length+' 个奖池'});
  }

  const face=TableKit.portrait;

  function card(c, best = new Set(), ghost = false) {
    if (!c) return ghost?`<span class="hp-card hp-space">${stamp}</span>`:
      '<span class="hp-card hp-back" role="img" aria-label="未公开底牌"><i>✦</i></span>';
    const [r,s] = c;
    const art=TableKit.paper(ranks[r],suitSigns[s],true);
    return `<span class="hp-card hp-front${best.has(code(c))?' hp-best':''}${s%2?' hp-red':''}">${art}</span>`;
  }

  function setup(el, st, host, S) {
    const data = S.poker.settings;
    const saved = [S.code, data.start_chips, data.sb, data.bb, data.rise || 0].join('/');
    const keep = el.querySelector('.hp-form')?.dataset.saved===saved;
    const val = key => keep ? el.querySelector('#hp-'+key)?.value??'' : data[key]||0;
    const active = el.querySelector('.hp-form :focus')?.id;
    const subtitle = `${data.start_chips} 起始筹码 · 盲注 ${data.sb}/${data.bb} · ${data.rise?'每 '+data.rise+' 手翻倍':'固定盲注'}`;
    const html = host ? `<form class="hp-form" data-saved="${esc(saved)}">
      ${[['start_chips','起始筹码',100,100000],['sb','小盲',1,19999],['bb','大盲',2,20000]].map(([key,caption,min,max])=>`<label>${caption}<input type="number" required id="hp-${key}" min="${min}" max="${max}" value="${esc(val(key))}" inputmode="numeric"></label>`).join('')}
      <label class="hp-rise">盲注结构<select id="hp-rise">${[0,5,10].map(n=>`<option value="${n}" ${+val('rise')===n?'selected':''}>${n?'每 '+n+' 手翻倍':'固定盲注'}</option>`).join('')}</select></label>
      <button class="sec">保存设置</button></form><div class="hp-current">已设定 · ${subtitle}</div>`:
      `<div class="center">${subtitle}</div>`;
    el.innerHTML = H.renderLobbyPanel('德州扑克','2–9 人 · 无限注',html,host,st);
    if (active) document.getElementById(active)?.focus({preventScroll:true});
    const form = el.querySelector('.hp-form');
    if (form) form.onsubmit = e=>{
      e.preventDefault();
      const obj = Object.fromEntries(['start_chips','sb','bb','rise'].map(k=>[k,+form.querySelector('#hp-'+k).value]));
      if (obj.sb>=obj.bb || obj.bb>Math.floor(obj.start_chips/5)) return H.toast('小盲需低于大盲，大盲不能超过起始筹码的 1/5');
      H.sendAction('poker_settings',obj);
    };
  }

  // Clockwise from the local seat. More than eight seats use the lower
  // corners. Mobile side seats move away from the five-card community row.
  const layouts = {
    2: [[50,85],[50,14]],
    3: [[50,85],[29,14],[71,14]],
    4: [[50,85],[13,48,16,30],[50,13],[87,48,84,30]],
    5: [[50,85],[13,52,16,31],[31,13],[69,13],[87,52,84,31]],
    6: [[50,85],[13,54,16,32],[21,12,17,11],[50,11],[79,12,83,11],[87,54,84,32]],
    7: [[50,87],[15,70,16,69],[15,31,16,31],[33,11],[67,11],[85,31,84,31],[85,70,84,69]],
    8: [[50,87],[13,70,16,69],[13,32,16,31],[21,11,17,11],[50,10,50,11],[79,11,83,11],[87,32,84,31],[87,70,84,69]],
    9: [[50,88],[26,89,17,89],[13,69,16,69],[13,31,16,31],[32,11],[68,11],[87,31,84,31],[87,69,84,69],[74,89,83,89]]
  };
  function name(p, online) {
    return esc(p.name)+(online?.is_ai&&!/AI$/i.test(p.name)?' · AI':'');
  }
  function badge(p) {
    return (p.is_dealer?'<b class="hp-dealer" role="img" title="庄家" aria-label="庄家">D</b>':'')+(p.blind?`<b>${esc(p.blind)}</b>`:'');
  }
  function resultText(p) {
    return !p.in_hand?'观战':p.folded?'弃牌':p.hand_name|| (p.allin?'全下':'');
  }
  function seat(p, idx, pos, S, st, best) {
    const pk=S.poker, online=st.players.find(t=>t.id===p.id);
    const won=pk.result?.pots.some(pot=>pot.winner_ids.includes(p.id));
    const mine=p.is_me, action=p.is_turn&&!pk.paused;
    const [x,y,mx=x,my=y] = pos;
    const hide = mine && masked && !p.hand_name;
    const hole = p.in_hand && (!p.folded || mine) ? ((!hide && p.hole) || [null,null]) : [];
    const bet=pk.hand_active&&p.bet?`<span>${chip}${p.bet}</span>`:'';
    const label=!p.in_hand?'观战':p.folded?'弃牌':won?'获胜':p.hand_name || (p.allin?'全下':action?'行动中':'');
    const meter=pk.result&&p.in_hand ? `<span class="${p.hand_delta>=0?'hp-up':'hp-down'}">${sign(p.hand_delta)}</span>`:bet;
    const cards=hole.map(c=>card(c,best)).join('');
    const foldable=mine&&hole.length&&!p.hand_name;
    const describe=hide?'查看底牌':(hole.filter(Boolean).map(([r,s])=>suitNames[s]+ranks[r]).join('、')+'，隐藏底牌');
    return `<div style="--x:${x}%;--y:${y}%;--mx:${mx}%;--my:${my}%" class="hp-seat${mine?' hp-self':''}${action?' hp-act':''}${won?' hp-won':''}${p.folded||!p.in_hand?' hp-folded':''}" data-seat="${idx}">
      <div class="hp-crown">${foldable?`<button class="hp-cards" data-hp="mask" aria-label="${describe}" title="点击${hide?'查看':'隐藏'}底牌">${cards}</button>`:`<span class="hp-cards">${cards}</span>`}
      <span class="hp-badges">${badge(p)}</span></div>
      <div class="hp-plate">
        ${face(idx)}
        <div><strong title="${esc(p.name)}">${mine?'我 · ':''}${name(p,online)}</strong>
        <b>${chip}${p.chips}</b></div>
        ${online && !online.connected?'<i class="hp-off">离线</i>':''}
      </div>
      <div class="hp-tag">${label?`<span>${esc(label)}</span>`:''}${meter}</div>
    </div>`;
  }
  function table(st,S,me) {
    const pk=S.poker, n=S.players.length, index=S.players.indexOf(me);
    const active=pk.result?.pots[selectedPot];
    const left=S.players.filter(p=>p.in_hand&&!p.folded).length;
    const where=layouts[n]||layouts[2];
    const player = me.in_hand && !me.folded;
    const light=player&&!masked&&highlight&&pk.hand_active?me.private_best:null;
    const best=new Set((active?.best||light||[]).map(code));
    const positions=S.players.map((p,i)=>seat(p,i,where[(i-index+n)%n]||[50,85],S,st,best)).join('');
    const text = pk.paused?'已暂停':pk.result?active?.hand:pk.turn===me.id?'轮到你行动':`${pk.turn_name||'对手'} 行动中`;
    const cards=Array.from({length:5},(_,i)=>card(pk.board[i],best,true)).join('');
    const hand=me.hand_name || ((masked||!player)?'':me.private_hand);
    const handLabel=!me.in_hand?'本手观战，下一手入座':me.folded?'你已弃牌':hand?`你的牌型 · ${esc(hand)}`:masked?'点击牌背查看底牌':pk.result?'底牌未公开':'底牌仅你可见';
    return `<div class="hp-scene"><div class="hp-top${pk.settings.bb>999?' hp-large-blind':''}">
      <strong>第 ${pk.hand_no} 手</strong>
      <div class="hp-progress">${[['preflop','翻牌前'],['flop','翻牌'],['turn','转牌'],['river','河牌'],['showdown','结算']].map(([s,label])=>`<span class="${s===pk.street?'hp-now':''}">${label}</span>`).join('')}</div>
      <span>盲注 <b>${pk.settings.sb}/${pk.settings.bb}</b></span>
    </div>
    <div class="hp-arena hp-n${n} ${n>=7?'hp-dense':n>=4?'hp-mid':''}">
      <div class="hp-rail" aria-hidden="true"><div class="hp-felt">${stamp}${stamp}</div></div>
      <div class="hp-pot"><div class="hp-stacks" aria-hidden="true">${[1,2,3].map(()=>`<i>${chip}</i>`).join('')}</div>
        <span>底池</span><strong>${pk.pot}</strong></div>
      <div class="hp-board" role="group" aria-label="公共牌">${cards}</div>
      <div class="hp-action" aria-live="polite"><strong>${esc(text)}</strong><span>${pk.result?`共 ${pk.result.pots.length} 个奖池`:`当前注 ${pk.current_bet} · ${left} 人在局`}</span></div>
      ${positions}
    </div></div>
    <div class="hp-control"><div class="hp-info"><span>${handLabel}</span>
    <span>${pk.result?`本手 ${sign(me.hand_delta??0)}`:`本轮已投 ${pk.my_bet}`}</span></div>`;
  }

  function outcome(pk) {
    if (!pk.result) return '';
    const multi = pk.result.pots.length>1;
    return `<div class="hp-prizes">${pk.result.pots.map((pot,i)=>{
      const cards = (pot.best||[]).map(([r,s])=>`<b class="${s%2?'hp-red':''}">${ranks[r]}${suitSigns[s]}</b>`).join('');
      const title=multi?i?'边池 '+i:'主池':'底池';
      return `<button class="hp-win" data-hp="pot" data-pot="${i}" ${multi?`aria-pressed="${i===selectedPot}"`:''}>
        <span><strong>${title} ${pot.amount}</strong> ${esc(pot.winners.join('、'))}${pot.winners.length>1?' 平分':' 获胜'}</span>
        <span>${esc(pot.hand)} ${cards}</span>
      </button>`;
    }).join('')}${multi?'<small>点选奖池，查看最佳五张</small>':''}</div>`;
  }

  function limit(pk) {
    const max=pk.my_chips+pk.my_bet;
    return {min:Math.min(max,pk.min_raise_to),max};
  }
  function actions(S,me) {
    const pk=S.poker, {min,max}=limit(pk);
    const canRaise=pk.can_raise && max>pk.current_bet;
    const due = pk.to_call;
    const mine = pk.hand_active && pk.turn === S.me_id && !pk.paused;
    const call = due?`跟注 ${Math.min(due,pk.my_chips)}${due>=pk.my_chips?' · 全下':''}`:'让牌';
    const betText = pk.current_bet?'加注':'下注';
    const tooShort=max===min;
    const choices=[['最低',min],['半池',pk.current_bet+Math.round((pk.pot+due)/2)],['一池',pk.current_bet+pk.pot+due],['全下',max]];
    const buttons=mine ? `<div class="hp-buttons">
        <button class="hp-fold" data-hp="fold">弃牌</button>
        <button class="teal" data-hp="${due?'call':'check'}">${call}</button>
        ${canRaise?`<button class="gold" data-hp="${tooShort?'allin':'open'}" ${tooShort?'':`aria-expanded="${!!openBets}"`}>${tooShort?`全下 ${max}`:openBets?'收起':betText+' ▾'}</button>`:''}
      </div>${canRaise && openBets && !tooShort?`<dialog class="hp-bets" aria-label="选择${betText}额">
        <header><span>当前注 <b>${pk.current_bet}</b>　底池 <b>${pk.pot}</b></span><button class="sec" data-hp="close" autofocus>取消</button></header>
        <div class="hp-amount"><label>${betText}到 <input id="hp-amount" min="${min}" max="${max}" value="${esc(amount)}" required step="1" inputmode="numeric" type="number"></label>
        <button class="gold" data-hp="raise">确认${betText}</button></div>
        <div class="hp-range"><small>${min}</small><input aria-label="选择${betText}额" id="hp-slider" type="range" step="1" min="${min}" max="${max}" value="${esc(amount)}"><small>${max}</small></div>
        <div class="hp-picks">${choices.map(([s,v])=>{
          const to=Math.min(max,Math.max(min,v));
          return `<button class="sec" data-hp="preset" data-to="${to}">${s}<small>${to}</small></button>`;
        }).join('')}</div>
        <output class="hp-cost" aria-live="polite"></output>
      </dialog>`:''}`:'';
    const rebuy = !pk.hand_active || !me.in_hand || me.folded;
    const status = !pk.hand_active?'等待房主':pk.paused?'房主已暂停牌局':me.allin&&me.in_hand?'你已全下，等待摊牌':me.folded&&me.in_hand?'你已弃牌':`等待 ${esc(pk.turn_name)} 行动`;
    const last=S.log.at(-1);
    const menu = `<div class="hp-menu">${mine&&last?`<span class="hp-recent">${lineText(last)}</span>`:(!pk.hand_active&&S.is_host)?'':`<span>${status}</span>`}
        ${rebuy?`<button class="sec" data-hp="rebuy">补码 +${pk.settings.start_chips}</button>`:''}
        ${S.is_host?`<button class="sec" data-hp="pause">${pk.paused?'继续':'暂停'}</button>`:''}
        ${S.is_host&&!pk.hand_active?`<button class="teal" data-hp="next_hand" ${pk.paused?'disabled':''}>下一手</button>`:''}
      </div>`;
    const replay=!!pk.reviews?.length;
    const tools=`<div class="hp-access${replay?' hp-more':''}">
      <button class="sec" data-hp="ranks">${Lounge.icon('guide')}牌型表</button>
      ${replay?'<button class="sec" data-hp="replay">'+Lounge.icon('time')+'回放</button>':''}
      ${pk.result?'<button class="sec" data-hp="record">保存战报</button>':me.in_hand?`<button class="sec" data-hp="mask" aria-pressed="${masked}">${masked?'看底牌':'盖底牌'}</button>`:''}</div>`;
    return `<div class="hp-play">${buttons}${menu}${tools}</div>`;
  }

  function ledger(st,S) {
    const pk=S.poker;
    const rows=S.players.map(p=>{
      const online=st.players.find(t=>t.id===p.id);
      const status=online && !online.connected?'离线':p.is_turn?'行动中':resultText(p);
      return `<tr><th>${name(p,online)} ${p.is_me?'· 我':''} ${badge(p)}<small>${esc(status)}</small></th>
        <td>${p.chips}</td><td>${pk.hand_active?p.bet:sign(p.hand_delta??0)}</td><td class="${p.net<0?'hp-down':'hp-up'}">${sign(p.net)}</td><td>${p.hands_won}</td></tr>`;
    }).join('');
    const rise=pk.settings.rise;
    return `<details class="hp-history"><summary>座位与账本 · ${S.players.length}/9</summary>
      <table><thead><tr><th>座位</th><th>筹码</th><th>${pk.hand_active?'本轮注':'本手'}</th><th>净值</th><th>胜局</th></tr></thead><tbody>${rows}</tbody></table>
      <small>D 庄家 · ${rise?'每 '+rise+' 手盲注翻倍':'固定盲注'} · 虚拟筹码</small></details>
      <details class="hp-log"><summary>牌局记录</summary><ol>${S.log.slice().reverse().map(line=>`<li>${lineText(line)}</li>`).join('')}</ol></details>`;
  }
  function animate(root,S,prior) {
    const pk=S.poker;
    const play=(node,frames,ms,delay=0)=>node?.animate?.(frames,{duration:ms,delay,easing:'cubic-bezier(.22,.76,.31,1)',fill:'backwards'});
    const seat=i=>root.querySelector(`[data-seat="${i}"]`);
    const pot=root.querySelector('.hp-pot');
    if (reduced.matches || prior===pk) return;
    const center=n=>{const b=n.getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2];};
    const deal=!prior || pk.hand_no!==prior.hand_no;
    if(deal && pk.hand_active && !pk.board.length) {
      const [x,y]=center(pot);
      const order=S.players.findIndex(p=>p.is_dealer);
      S.players.forEach((p,i)=>{
        seat(i)?.querySelectorAll('.hp-card').forEach((c,j)=>{
          const [cx,cy]=center(c);
          const k=(i-order-1+S.players.length)%S.players.length;
          play(c,[{translate:`${x-cx}px ${y-cy}px`,rotate:'-28deg',scale:'.4',opacity:0},{translate:'0 0',rotate:'0deg',scale:'1',opacity:1}],300,(k+j*S.players.length)*34);
        });
      });
    }
    if(deal) return;
    if(pk.board.length>prior.board.length){
      [...root.querySelectorAll('.hp-board .hp-front')].slice(prior.board.length).forEach((n,i)=>{
        play(n,[{transform:'perspective(500px) translateX(-16px) rotateY(-105deg)',opacity:0},{opacity:1,offset:.38},{transform:'perspective(500px) rotateY(0deg)',opacity:1}],395,i*88);
      });
    }
    const moveChip=(from,to,delay=0)=>{
      if (!from||!to) return;
      const [x,y]=center(from),[dx,dy]=center(to),[ax,ay]=center(root);
      const tok=document.createElement('i');
      tok.className='hp-chip hp-flying';
      tok.style.left=(x-ax+root.clientWidth/2)+'px';
      tok.style.top=(y-ay+root.clientHeight/2)+'px';
      // The previous layout's pixel coordinates expire on rotation.
      let layer=root.querySelector('.hp-flights');
      if (!layer) {
        layer=document.createElement('div');
        layer.className='hp-flights';
        layer.setAttribute('aria-hidden','true');
        root.append(layer);
      }
      layer.append(tok);
      const anim=play(tok,[{transform:'scale(.65)',opacity:0},{opacity:1,offset:.15},{transform:`translate(${(dx-x)*.55}px,${(dy-y)*.55-21}px) rotate(120deg)`},{opacity:.9,offset:.8},{transform:`translate(${dx-x}px,${dy-y}px) rotate(235deg) scale(.75)`,opacity:0}],510,delay);
      if(!anim){tok.remove();return;}
      const clear=()=>{
        window.removeEventListener('resize',clear);
        tok.remove();
        if(!layer.firstChild)layer.remove();
      };
      window.addEventListener('resize',clear,{once:true});
      anim.onfinish=anim.oncancel=clear;
    };
    if (pk.pot>prior.pot) {
      const source=seat(S.players.findIndex(p=>p.id===prior.turn));
      [0,72].forEach(d=>moveChip(source,pot,d));
      play(pot.querySelector('strong'),[{scale:'1'},{scale:'1.22'},{scale:'1'}],400,240);
    }
    if (pk.result&&!prior.result) {
      const delay=120+Math.max(0,pk.board.length-prior.board.length)*88;
      root.querySelectorAll('.hp-won').forEach(n=>[0,68,136].forEach(d=>moveChip(pot,n,delay+d)));
      root.querySelectorAll('.hp-seat:not(.hp-self) .hp-front').forEach(n=>play(n,[{scale:'0 1'},{scale:'1 1'}],345,delay));
      play(root.querySelector('.hp-prizes'),[{opacity:0,translate:'0 10px'},{opacity:1,translate:'0 0'}],350,delay);
    }
  }

  // Keep sensitive decisions on the table. The second action has to be
  // explicit, including for a call that commits the rest of a short stack.
  function confirmChoice(root, pk, fold, commit) {
    if(root.querySelector('.hp-confirm'))return;
    const box=document.createElement('dialog');
    box.className='hp-bets hp-confirm';
    box.setAttribute('aria-labelledby','hp-question');
    box.setAttribute('aria-describedby','hp-explain');
    box.innerHTML=`<p>第 ${pk.hand_no} 手 · ${esc(pk.street_cn)} · 底池 ${pk.pot}</p>
      <h3 id="hp-question">${fold?'现在可以免费让牌':'投入剩余 '+pk.my_chips+' 筹码？'}</h3>
      <div id="hp-explain">${fold?'弃牌后，这手将失去争夺底池的机会。':'本轮合计 '+(pk.my_bet+pk.my_chips)+' · 全下后等待结算。'}</div>
      <footer><button class="sec" autofocus data-choice="cancel">再想想</button>
        <button class="hp-fold" data-choice="ok">${fold?'仍然弃牌':'确认全下'}</button></footer>`;
    const finish=ok=>{
      if(!box.open)return;
      box.close();box.remove();
      if(ok)commit();
    };
    box.oncancel=e=>{e.preventDefault();finish(false)};
    box.querySelector('[data-choice=cancel]').onclick=()=>finish(false);
    box.querySelector('[data-choice=ok]').onclick=()=>finish(true);
    root.append(box);
    box.showModal();
  }
  function bind(root,st,S) {
    const pk=S.poker;
    const number=root.querySelector('#hp-amount'), range=root.querySelector('#hp-slider');
    function update(value) {
      if(!number)return;
      amount=value;
      if(number.value!==String(value))number.value=value;
      range.value=value;
      const valid=number.validity.valid;
      root.querySelector('[data-hp="raise"]').disabled=!valid;
      const extra=number.valueAsNumber-pk.my_bet;
      root.querySelector('.hp-cost').textContent=valid?
        `本次投入 ${extra} · 剩余 ${pk.my_chips-extra}${extra===pk.my_chips?' · 全下':''}`:
        `请输入 ${number.min} 到 ${number.max} 之间的整数`;
      root.querySelectorAll('.hp-picks button').forEach(btn=>{
        btn.classList.toggle('hp-set',valid && +btn.dataset.to===+value);
      });
    }
    if(number) {
      const box=number.closest('dialog');
      box.oncancel=e=>{e.preventDefault();box.querySelector('[data-hp=close]').click()};
      box.showModal();
      number.onkeydown=e=>{
        if(e.key==='Enter'&&!e.isComposing&&!e.repeat){
          e.preventDefault();
          box.querySelector('[data-hp=raise]').click();
        }
      };
      number.oninput=()=>update(number.value);
      range.oninput=()=>update(+range.value);
      update(amount);
    }
    root.onclick=e=>{
      const btn=e.target.closest('button[data-hp]');
      if(!btn||btn.disabled||!root.isConnected||stage?.inert) return;
      const action=btn.dataset.hp;
      const latest=H.getState();
      if(latest?.game_id!=='poker'||latest.code!==st.code) return;
      const refresh=()=>render(stage,latest,latest.host_id===latest.you);
      if(action==='ranks')return overview();
      if(action==='replay')return PokerReplay.open(S,card);
      if(action==='record')return print(S);
      if(action==='mask'){masked=!masked;refresh();return;}
      if(action==='pot'){selectedPot=+btn.dataset.pot;refresh();return;}
      if(action==='open'||action==='close'){
        openBets=action==='open';
        refresh();
        if(!openBets)stage.querySelector('[data-hp=open]')?.focus({preventScroll:true});
        return;
      }
      if(action==='preset') {update(+btn.dataset.to);return;}
      const data={};
      if(action==='raise'){
        if(!number?.checkValidity())return H.toast(`请输入 ${number.min} 到 ${number.max} 之间的整数`);
        data.amount=number.valueAsNumber;
      }
      if(action==='rebuy')data.amount=pk.settings.start_chips;
      function commit(){
        const now=H.getState()?.game?.classic?.poker;
        if(!root.isConnected||stage?.inert||!now||pk.hand_id!==now.hand_id||pk.step!==now.step)return;
        // Block double taps until the server replies, or release on a rejected action.
        const group=btn.closest('.hp-play')||btn;
        for(const node of group.querySelectorAll('button:enabled')){
          node.disabled=true;
          setTimeout(()=>{if(node.isConnected)node.disabled=false;},1100);
        }
        H.sendAction(action,{...data,hand_id:pk.hand_id,step:pk.step});
      }
      const free=action==='fold'&&!pk.to_call;
      const all=(action==='call'&&pk.to_call>=pk.my_chips)||action==='allin'||(action==='raise'&&data.amount===limit(pk).max);
      if(free||all)return confirmChoice(root,pk,free,commit);
      commit();
    };
  }
  // A check can close the street, and a call can trigger a full runout.
  // Prefer the most distinctive event, even when the action and river share a frame.
  let prior;
  function pokerSound(old,S) {
    const pk=S.poker, before=old?.poker;
    if(!before||S.phase!=='playing')return;
    if(old.phase==='lobby'||before.hand_no!==pk.hand_no){
      if(pk.hand_active)H.sfx('deal');
      return;
    }
    if(pk.hand_active===before.hand_active&&S.players.some(p=>{
      const prev=old.players.find(x=>x.id===p.id);
      return prev && p.chips>prev.chips && p.net===prev.net;
    }))return H.sfx('chips'); // public rebuy, including a folded seat
    if(!before.hand_active)return;
    const was=old.players.find(p=>p.id===before.turn);
    const now=S.players.find(p=>p.id===before.turn);
    if(was&&now){
      if(!was.folded&&now.folded)return H.sfx('fold');
      if(!was.allin&&now.allin)return H.sfx('allin');
    }
    if(pk.board.length>before.board.length)return H.sfx('flip');
    if(pk.result||pk.pot>before.pot)return H.sfx('chips');
    if(pk.hand_active&&pk.turn!==before.turn)H.sfx('check');
  }
  function reset(){
    PokerReplay.dismiss();
    prior=null;
    seen=null; stateKey=null; openBets=false; amount=0; selectedPot=0; masked=false; hand=null;
  }
  function shield(){
    if(!stage?.isConnected||stage.dataset.game!=='poker')return;
    const s=H.getState();
    if(s?.game_id!=='poker'||s.game.classic?.phase!=='playing')return;
    PokerReplay.stop();
    stage.querySelectorAll('.hp-confirm').forEach(d=>{d.close();d.remove()});
    if(TableKit.load('pk-cover'))masked=true;
    openBets=false;
    render(stage,s,s.host_id===s.you);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)shield()});
  window.addEventListener('pagehide',shield);
  function render(el,st,host) {
    const S=st.game?.classic, pk=S?.poker;
    if (el!==stage) {reset(); stage=el;}
    if(!pk){reset();el.textContent='正在同步牌桌…';return;}
    if(S.phase==='lobby'){reset();prior=S;setup(el,st,host,S);return;}
    const me=S.players.find(p=>p.is_me);
    if(!me){el.textContent='正在同步座位…';return;}
    PokerReplay.changes(S);
    pokerSound(prior,S);
    prior=S;
    const id=[st.code,S.me_id,pk.hand_id||pk.hand_no].join('-');
    if (id!==hand){hand=id;selectedPot=0;masked=TableKit.load('pk-cover');}
    const key=[id,pk.step,pk.paused,pk.street,pk.current_bet,pk.turn,pk.my_chips,pk.my_bet].join('/');
    if(stateKey!==key){stateKey=key;openBets=false;amount=limit(pk).min;}
    const html='<div class="hp-zone">'+table(st,S,me)+outcome(pk)+actions(S,me)+'</div></div>'+ledger(st,S);
    const old=el.querySelector('.hp-desk');
    if(old?._signature===html&&old._key===key){recovering=false;seen=pk;return;}
    const opened=[...(old?.querySelectorAll('details[open]')||[])].map(n=>n.className);
    const focused=old?.querySelector(':focus')?.id;
    const logTop=old?.querySelector('ol')?.scrollTop;
    const root=document.createElement('section');
    root.className='hp-desk';
    root._key=key;
    root._signature=html;
    root.innerHTML=html;
    el.replaceChildren(root);
    for(const cls of opened)root.querySelector('.'+cls).open=true;
    if(logTop)root.querySelector('ol').scrollTop=logTop;
    bind(root,st,S);
    if(focused)root.querySelector('#'+focused)?.focus({preventScroll:true});
    if(!recovering)animate(root,S,seen);
    recovering=false;
    seen=pk;
  }
  let recovering=false;
  window.GameRenderers.poker={render,onEvent:PokerReplay.receive,onOffline(){PokerReplay.dismiss();shield()},
    onReconnect(){prior=null;openBets=false;if(TableKit.load('pk-cover'))masked=true;recovering=true;},
    cleanup(){reset();stage=null;recovering=false;}};
})();
