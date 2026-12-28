/* Games without a board. The server owns the deck, draw bag and ledger.
 * All drafts here are tab-local. A screenshot or CSV is generated on demand. */
window.FriendTable=(()=>{
  'use strict';
  const H=Hub,E=H.esc;
  const q=sel=>document.querySelector(sel);
  const signed=n=>n>0?'+'+n:String(n);
  const n2=n=>String(n).padStart(2,'0');
  const row=(html,cls='')=>`<div class="ft-row ${cls}">${html}</div>`;
  const hint=text=>`<p class="ft-hint">${text}</p>`;
  const btn=(op,txt,cls='sec',attrs='')=>`<button class="${cls}" type="button" data-ft="${op}" ${attrs}>${txt}</button>`;
  const who=(p,label=false)=>`<bdi data-i18n-skip>${E(p.name)}</bdi>${label&&p.is_me?' · 我':''}`;
  const person=(state,id)=>state.players.find(p=>p.id===id);
  const ident=(p)=>`<i class="ft-index">${n2(p.seat)}</i>`;
  const summary=(caption,more,ops)=>`<header><div><b>${caption}</b><small>${more}</small></div>${row(ops)}</header>`;
  const rank=(state)=>{
    const asc=state.game==='heart'||state.settings.order==='low';
    const list=[...state.players].sort((a,b)=>asc?a.score-b.score:b.score-a.score);
    return list.map(p=>({...p,place:1+list.findIndex(a=>a.score===p.score)}));
  };
  const paint=['#9cd3ff','#f8acb8','#89edd6','#ffc683','#c3adff','#f6df90','#94dcc8','#ffabc8'];
  const heartIcon=`<svg viewBox="0 0 64 64" aria-hidden="true" class="ft-heart-icon"><path fill="currentColor" d="M32 57Q2 36 2 21C2 5 21 -1 32 14C43 -1 62 5 62 21Q62 36 32 57Z"/><path fill="none" d="M10 23Q9 15 18 14" stroke-linecap="round" stroke="#ffffffa6" stroke-width="4"/></svg>`;
  const pads=()=>`<div class="ft-sparks" aria-hidden="true"><i></i><i></i><i></i><i></i></div>`;
  let state=null,stage=null,hidden=false;
  function close(){
    if(q('.ft-pop'))H.closeModal();
  }
  function cleanup(){
    close();stage=state=null;hidden=false;
  }
  function send(op,data={},at=state){
    const current=H.getState()?.game?.classic;
    if(!at||at.stamp!==current?.stamp||at.epoch!==current.epoch)return H.toast('本轮已更新，请重新选择');
    H.sendAction(op,{stamp:at.stamp,epoch:at.epoch,...data});
  }
  function sheet(cls,title,body,exit=null){
    const panel=RoomUI.open('ft-pop '+cls,title,`<h3>${title}</h3>${body}`,exit);
    panel.addEventListener('click',dispatch);
    return panel;
  }
  function confirm(op,data,title,prompt,button='确认',style='teal'){
    const at=state;
    const panel=sheet('ft-confirm',title,hint(prompt)+row(btn('close','取消')+btn('yes',button,style)));
    panel.querySelector('[data-ft=yes]').onclick=()=>{close();send(op,data,at)};
  }
  function animate(node,frames,ms=235,delay=0){
    if(node?.isConnected&&!RoomUI.reduced())node.animate?.(frames,{duration:ms,delay,easing:'cubic-bezier(.2,.77,.28,1)',fill:'backwards'});
  }
  function veil(){
    if(state?.game==='heart'&&state.phase!=='ended'){
      if(q('.ft-heart-pop'))close();
      if(!hidden){hidden=true;render(stage,state)}
    }
    if(q('.ft-select-answer'))close();
  }
  window.addEventListener('pagehide',veil);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)veil()});
  window.addEventListener('blur',veil);
  function finishButtons(s){
    return row(btn('print','保存战报','gold')+(s.is_host?btn('again','再来一局','teal')+btn('return','回准备区'):''),'ft-finish');
  }
  function finalScores(t){
    const list=rank(t),hearts=t.game==='heart';
    const winners=list.filter(p=>p.place===1);
    const title=winners.length===list.length?'全员平局':winners.length>1?`${winners.length} 人并列第一`:who(list[0])+' 获胜';
    return `<div class="ft-outcome">${pads()}<h3>${title}</h3>
      ${hint(hearts?`最少中招 ${list[0].score} 次`:`${t.settings.order==='low'?'低分':'高分'}优先 · 第 ${t.round} 局`)}
      ${finishButtons(t)}</div>
      <div class="ft-scores">${list.map(p=>`<div class="${p.place===1?'first':''}">
        <span class="ft-pos">${p.place}</span><span>${who(p,true)}${hearts?`<small data-i18n-skip>${E(p.card)}</small>`:''}</span>
        <b>${p.score} ${hearts?'次':'分'}</b></div>`).join('')}</div>`;
  }
  function printScores(t){
    const list=rank(t),leaders=list.filter(p=>p.place===1);
    const hearts=t.game==='heart',total=list.reduce((a,p)=>a+p.score,0);
    const accent=hearts?'#ffbcd9':'#8aeacf';
    HallPrints.open({
      key:t.game,accent,
      info:visible=>({
        label:hearts?'中招最少获胜':t.settings.order==='low'?'低分优先':'高分优先',
        frame:hearts?`${list.length} 人参与`:`共 ${t.round} 局 · ${list.length} 人`,
        result:leaders.length===list.length?'全员平局':leaders.length>1?leaders.length+' 人并列第一':
          (visible?leaders[0].name:n2(leaders[0].seat)+' 号玩家')+' 获胜',
        detail:hearts?`全场中招 ${total} 次 · 最少 ${list[0].score} 次`:`首位 ${list[0].score} 分 · 合计 ${total} 分`
      }),
      draw:(ctx,w,h,show)=>{
        const {text,block}=HallPrints;
        const cols=list.length<=8?1:2,rows=Math.ceil(list.length/cols),width=w/cols-8;
        const step=Math.min(62,h/rows),top=(h-step*rows)/2;
        list.forEach((p,i)=>{
          const x=4+Math.floor(i/rows)*(width+8),y=top+(i%rows)*step;
          const mid=y+step*.5,first=p.place===1,compact=cols===2;
          const score=String(p.score)+(hearts?' 次':'');
          block(ctx,x,y+3,width,step-6,10,first?'#49382d':'#152643',first?'#ffd598':'#2a4362');
          text(ctx,n2(p.place),x+10,mid,14,650,first?'#ffe6a7':'#97b0d5');
          text(ctx,show?p.name:'玩家 '+n2(p.seat),x+38,mid,compact?15:18,680,'#edf5ff','left',width-(compact?134:151));
          text(ctx,score,x+width-11,mid,compact?15:20,750,first?'#ffd694':accent,'right',compact?82:103);
        });
      }
    });
  }
  function hitBook(open=null){
    const panel=open||sheet('ft-heart-pop ft-journal','中招回顾',
      hint('仅展示已经翻开的题卡，最多保留最近 36 次。')+'<div class="ft-hit-rows"></div>');
    const list=panel.querySelector('.ft-hit-rows'),top=panel.scrollTop,old=list.offsetHeight;
    list.innerHTML=state.hits.length?[...state.hits].reverse().map(h=>
      `<div><span>${E(h.name)}<small>第 ${h.count} 次</small></span><b data-i18n-skip>${E(h.card)}</b></div>`).join(''):hint('还没有人中招。');
    if(top>0)panel.scrollTop=top+list.offsetHeight-old;
  }
  function heartTable(s){
    const three=s.settings.mode==='three',p=s.mine,done=s.phase==='ended';
    const hitCount=s.players.reduce((total,p)=>total+p.score,0);
    const nav=summary(three?'三次挑战':'自由换卡',done?'共中招 '+hitCount+' 次':`你已中招 ${p.score} 次${three?' / 3':''}`,
      (done?'':btn('hide',hidden?'翻开':'盖牌','sec sm'))+btn('log','记录','sec sm'));
    if(done)return nav+finalScores(s);
    const prev=s.last_hit;
    const last=prev?`<div class="ft-last">${heartIcon}
      <div><span>${prev.id===p.id?'你':E(prev.name)} 上次中招</span><b data-i18n-skip>${E(prev.card)}</b></div></div>`:'';
    const message=s.reminders.length?`<div class="ft-reminded">
      <span>${s.reminders.map(i=>who(person(s,i))).join('、')} 提醒你核对</span>${btn('dismiss','忽略','sm sec')}</div>`:'';
    const buttons=row(btn('hit',three&&p.score===2?'我中招了 · 结算':'我中招了','danger')+
      (s.can_swap?btn('swap','盲换一次','sec'):'')+
      (s.is_host&&!three?btn('end','结束本局','sec sm'):''),'ft-heart-tools');
    return nav+`<div class="ft-heart-layout">
      <div class="ft-heart-side">${message}${buttons}
        ${hidden?hint('题卡已盖住，点上方翻开继续。'):hint('引导朋友中招。点题卡可以私下提醒对方。')}
        ${last}</div>
      <div class="ft-heart-grid">${s.players.filter(p=>!p.is_me).map(p=>
        `<button type="button" data-ft="remind" data-who="${p.id}" data-shade="${(p.seat-1)%4}" class="ft-tile" ${hidden?'disabled':''}>
          ${pads()}${heartIcon}
          <span>${ident(p)}${who(p)}</span>
          <b ${hidden?'':'data-i18n-skip'}>${hidden?'已盖牌':E(p.card)}</b>
          <small>${three?`<i class="ft-lives" aria-hidden="true">${[0,1,2].map(i=>`<i class="${i<p.score?'spent':''}">${heartIcon}</i>`).join('')}</i>`:''}
          ${p.reminded?'已提醒':`中招 ${p.score} 次`}</small>
        </button>`).join('')}</div></div>`;
  }
  function heartAction(key,el){
    const s=state,p=s.mine;
    switch(key){
      case 'hide':hidden=!hidden;return render(stage,s);
      case 'dismiss':return send('dismiss',{revision:p.revision});
      case 'swap':return confirm('swap',{revision:p.revision},'使用本局唯一一次盲换？','旧卡不公开，本次不算中招。','换卡','gold');
      case 'hit':return confirm('hit',{revision:p.revision,score:p.score},'确认自己中招？',
          s.settings.mode==='three'&&p.score===2?'这是第三次中招。确认后本局结束，将公布题卡和排名。':'将翻开旧卡，记一次中招，再发给你一张新卡。','确认中招','danger');
      case 'remind':{
        if(hidden)return;
        const player=person(s,el.dataset.who);
        const panel=sheet('ft-heart-pop','提醒 '+E(player.name),`<p class="ft-big" data-i18n-skip>${E(player.card)}</p>`+
          hint(player.reminded?'已经提醒过这张牌，等待朋友自己确认。':'只给对方发送一次提醒，题卡内容保密。由对方确认是否中招。')+
          row(btn('close','关闭')+(player.reminded?'':btn('ping','发送提醒','teal'))));
        const ctl=panel.querySelector('[data-ft=ping]');
        panel.dataset.friend=player.id;
        if(ctl)ctl.onclick=()=>{close();send('remind',{target:player.id,revision:player.revision},s)};
        return;
      }
      case 'log':return hitBook();
    }
  }

  // The server chooses the next unplayed seat. The numbered ring settles on
  // that exact seat even if someone joins in the middle of the animation.
  function compass(s){
    const n=s.players.length,angle=360/n;
    const active=Math.max(0,s.players.findIndex(p=>p.id===s.current));
    const c=Math.round(Math.sin(Math.PI/n)*89);
    const radius=Math.min(20,c*.86);
    return `<div class="ft-draw">
      <div class="ft-orbit">
        <svg viewBox="0 0 260 260" aria-hidden="true">
          <defs>
            <radialGradient id="ft-field"><stop stop-color="#28305e"/><stop offset="1" stop-color="#14203d"/></radialGradient>
            <linearGradient id="ft-arrow"><stop stop-color="#f8b15c"/><stop offset=".52" stop-color="#fff5af"/><stop offset="1" stop-color="#f49d4d"/></linearGradient>
          </defs>
          <circle cx="130" cy="130" r="124" fill="url(#ft-field)" stroke="#716b91" stroke-width="2"/>
          <circle cx="130" cy="130" r="119" fill="none" stroke="#ffd899" stroke-width="1" pathLength="240" stroke-dasharray=".8 3.2"/>
          <circle cx="130" cy="130" r="66" fill="none" stroke="#95c5fe50"/>
          ${Array.from({length:16},(_,i)=>`<g transform="rotate(${i*22.5} 130 130)"><path fill="${i%2?'#9989dc50':'#efd2a848'}" d="M130 66L134 94L130 102L126 94Z"/><circle cx="130" cy="17" r="${i%2?1.5:2.8}" fill="#ffe5ad"/></g>`).join('')}
          <g class="ft-writ">
          ${s.players.map((p,i)=>{
            const x=130+Math.sin(angle*i*Math.PI/180)*92,y=130-Math.cos(angle*i*Math.PI/180)*92;
            const selected=p.id===s.current;
            return `<g transform="translate(${x} ${y})">
              ${selected?`<circle class="ft-focus" r="${radius+1.5}" fill="none" stroke="#ffc058" stroke-width="1.5"/>`:''}
              <circle r="${radius}" fill="${selected?'#ffdf88':s.drawn.includes(p.id)?'#18233f':'#3b456a'}" stroke="${selected?'#fff6b0':p.is_me?'#94f4e0':'#686794'}" stroke-width="1.7"/>
              <text y="1" dominant-baseline="middle" text-anchor="middle" font-size="${Math.min(18,radius*1.26)}" font-weight="700" fill="${selected?'#522e22':s.drawn.includes(p.id)?'#9faeca':'#eff5ff'}">${p.seat}</text>
            </g>`;
          }).join('')}</g>
          <g class="ft-arrow" style="transform:rotate(${active*angle}deg)" data-angle="${active*angle}">
            <path d="M130 61L141 128L130 176L119 128Z" fill="url(#ft-arrow)" stroke="#ffebb4" stroke-width="2"/>
          </g>
          <circle cx="130" cy="130" r="23" fill="#162542" stroke="#ffdca3" stroke-width="3"/>
          <text class="ft-number" x="130" y="132" text-anchor="middle" dominant-baseline="middle" font-size="21" font-weight="850" fill="#fff1bc">${s.current?n2(active+1):'?'}</text>
        </svg>
      </div>
      <div><b>${s.current?who(person(s,s.current),true):'下一位是谁'}</b>
      <small>${s.current?`${s.drawn.length} / ${n} 人已抽到`:'每圈不重复'}</small></div>
    </div>`;
  }
  function syncChoice(u){
    if(u.result){
      const {answer,matched,total,counts}=u.result;
      return `<div class="ft-bars">${counts.map((n,i)=>
        `<div class="${i===answer?'chosen':''}"><i style="width:${n/total*100}%"></i>
        <span>${i===answer?'✓ 主角 · ':''}<bdi data-i18n-skip>${E(u.question[i+1])}</bdi></span><small>${n} 人猜</small></div>`).join('')}</div>
        <p class="ft-caption ft-review">共 ${total} 人猜，${matched} 人猜中
          ${u.mine!=null?btn('mine','我的结果','ft-mine'):''}</p>`;
    }
    return row([0,1].map(i=>btn('answer',E(u.question[i+1]),'sec',`data-i18n-skip data-choice="${i}" ${u.can_answer?'':'disabled'}`)).join(''),'ft-sides')+
      `<p class="ft-caption">${!u.can_answer?'下一轮就能参与':(u.mine!=null?btn('mine','查看我的选择','ft-mine'):'请选择')+' · '+u.count+'/'+u.size+' 已选'}</p>`;
  }
  function truthTable(s){
    const duet=s.settings.mode==='sync',done=s.phase==='ended';
    const c=person(s,s.current),canDraw=c&&(c.is_me||s.is_host),u=s.sync;
    const controls=btn('people','座位','sm sec')+btn('log','记录','sm sec');
    const band=summary(duet?'默契挑战':'真心话大冒险',(s.round?'第 '+s.round+' 轮':'等待抽人')+
      (u?.answered?' · 默契 '+Math.round(100*u.synced/u.answered)+'%':''),controls);
    if(done){
      return band+`<div class="ft-outcome">${pads()}<h3>${E(s.winner)}</h3>
        ${hint(duet?`${s.completed} 轮揭晓 · ${s.sync.synced} / ${s.sync.answered} 次猜中`:'抽题次数按轮计算，换题不重复计数')}
        ${finishButtons(s)}</div>`+historyList(s);
    }
    const live=duet&&c&&!u.result;
    const body=!c?`<small>${duet?'默契二选一':'说真话，还是接挑战'}</small><b>${duet?'谁最懂你？':'今天谁先来？'}</b>
        <p class="ft-caption">${duet?'一人作答，其他人猜。选完一起揭晓。':s.is_host?'抽出一位朋友来选题':'等待房主抽人'}</p>`:
      duet?`<small>${u.result?'答案揭晓':c.is_me?'你来作答，朋友们猜':'猜一猜 '+who(c)+' 会选什么'}</small>
        <b data-i18n-skip>${E(u.question[0])}</b>${syncChoice(u)}`:
      s.card?`<small>${s.kind==='truth'?'真心话':'大冒险'}</small><b data-i18n-skip>${E(s.card)}</b>
        ${canDraw?row(btn('redraw','换一道题','sec sm')+btn('change',s.kind==='truth'?'改选大冒险':'改选真心话','sec sm')):''}`:
        `<small>第 ${n2(c.seat)} 席</small><b>${c.is_me?'轮到你选了':who(c)+' 来选题'}</b>
         ${canDraw?row(btn('truth','真心话','teal')+btn('dare','大冒险','gold')):hint('等待主角选题')}`;
    const ops=s.is_host?row((live&&u.can_reveal?btn('show','提前揭晓','gold'):'')+
      btn('spin',!c?'随机抽人':live?'跳过本轮':'抽下一位',live?'sec':'teal')+
      (s.completed>0?btn('end','结束本局','sec sm'):''),'ft-continue'):'';
    return band+`<div class="ft-truth-layout">${compass(s)}
      <div class="ft-story">
      <div class="ft-question ${duet?'duet':s.kind||''}">${pads()}${body}</div>
      ${ops}</div></div>`+hint(duet?'只公布主角答案和两边人数。可以改选，揭晓后锁定。':'不想回答或做不到，随时可以换题。');
  }
  function historyList(s){
    const sync=s.settings.mode==='sync';
    return s.memories.length?`<div class="ft-storylog">${[...s.memories].reverse().map(m=>
      `<article><small>第 ${m.round} 轮 · ${who(person(s,m.player))}${sync?'':m.kind==='truth'?' · 真心话':' · 大冒险'}</small>
        <b data-i18n-skip>${E(sync?m.question[0]:m.card)}</b>
        ${sync?hint('主角选了「'+E(m.question[m.result.answer+1])+'」 · '+m.result.matched+'/'+m.result.total+' 人猜中'):''}
       </article>`).join('')}</div>`:hint('还没有揭晓记录。');
  }
  function rollCall(s){
    return s.players.map(p=>`<div>${ident(p)}${who(p,true)}<b>${p.id===s.current?'主角':s.drawn.includes(p.id)?'已抽到':''}</b></div>`).join('');
  }
  function truthAction(cmd,el){
    const s=state,round=s.round;
    switch(cmd){
      case 'people':return sheet('ft-persons','座位顺序',hint('所有人都轮到一次后，下一圈重新抽取。')+
        `<div class="ft-people">${rollCall(s)}</div>`);
      case 'log':return sheet('ft-truthlog','本局记录',hint('仅保留最近 24 轮，换题只记最后一题。')+historyList(s));
      case 'spin':
        if(s.sync&&!s.sync.result)return confirm('spin',{round},'本轮还没揭晓','跳过后不计入默契度。要抽下一位吗？','下一位');
        return send('spin',{round});
      case 'answer':return send('answer',{round,choice:+el.dataset.choice});
      case 'mine':{
        const {mine,result,question}=s.sync;
        if(mine==null)return;
        const note=!result?'揭晓前可以点另一项改选。':s.current===s.me_id?
          `${result.total} 位朋友里有 ${result.matched} 人猜中了你的选择。`:
          mine===result.answer?'猜中了，主角也选了这一项。':`猜错了，主角选了「${E(question[1+result.answer])}」。`;
        const view=sheet('ft-select-answer',result?'我的结果':'我的选择',`<p class="ft-big" data-i18n-skip>${E(question[1+mine])}</p>`+
          hint(note)+row(btn('close','收好','teal')));
        setTimeout(()=>{if(view.isConnected)close()},6500);
        return;
      }
      case 'show':return confirm('reveal_sync',{round},'现在揭晓？','尚未作答的人不计入本轮。','提前揭晓','gold');
      case 'truth':
      case 'dare':return send('draw',{kind:cmd,round});
      case 'change':
      case 'redraw':return send('redraw',{round,kind:cmd==='redraw'?s.kind:s.kind==='truth'?'dare':'truth'});
    }
  }
  function printTruth(t){
    const {text,block}=HallPrints,sync=t.settings.mode==='sync';
    HallPrints.open({key:'truth',accent:'#d6b6ff',
      info:()=>({label:sync?'默契挑战':'真心话大冒险',frame:'最近 '+Math.min(6,t.memories.length)+' 轮',
        detail:sync?`${t.sync.synced} / ${t.sync.answered} 次猜中`:'仅显示最后选中的题目',result:t.winner}),
      draw:(ctx,w,h,names)=>{
        const rows=t.memories.slice(-6);
        const start=(h-rows.length*65)/2;
        rows.forEach((m,i)=>{
          const y=start+65*i,p=person(t,m.player);
          block(ctx,4,y+2,w-8,60,11,'#1c3052','#344c77');
          const label='第 '+m.round+' 轮  ·  '+(names?p.name:n2(p.seat)+' 号玩家');
          text(ctx,label,17,y+19,13,650,'#c4d3f8','left',220);
          text(ctx,sync?m.result.matched+'/'+m.result.total+' 猜中':m.kind==='truth'?'真心话':'大冒险',w-18,y+19,14,650,'#f5ce8b','right',155);
          HallPrints.verbatim(ctx,sync?m.question[0]+' · '+m.question[m.result.answer+1]:m.card,17,y+42,16,680,'#fff','left',w-34);
        });
      }
    });
  }

  function scoreboard(s){
    const even=s.settings.balance==='even',host=s.is_host;
    const list=rank(s);
    const nav=summary('第 '+s.round+' 局',`${s.settings.order==='low'?'低分':'高分'}优先 · ${even?'收支平衡':'自由记分'}`,
      btn('graph','走势','sm sec')+btn('scores','明细','sm sec'));
    if(s.phase==='ended')return nav+finalScores(s);
    const controls=!host?'':`<div class="ft-operations">${btn('batch','批量记分','teal')+btn('transfer','转分')+btn('undo','撤销','sec',s.undo_label?'':'disabled')+btn('round','下一局','gold')}</div>`;
    const buttons=s.is_host?row(btn('reset','清零','sec sm')+btn('end','结算排名','sec sm')):'';
    const sequence=host?s.players.map(p=>list.find(a=>a.id===p.id)):list;
    const leaders=list.filter(p=>p.place===1);
    const headline=leaders.length===list.length?'全员并列':leaders.length>1?leaders.length+' 人并列第一':who(leaders[0])+' 领先';
    const top=`<div class="ft-total"><span>${headline}</span><span>总分 <b>${list.reduce((n,p)=>n+p.score,0)}</b></span></div>`;
    return nav+top+controls+`<div class="ft-players ${host&&!even?'editable':''}">
      ${sequence.map(p=>`<div class="ft-stat ${p.place===1?'first':''}" data-score="${p.id}">
        <i class="ft-pos">${p.place}</i>
        <span>${who(p,true)}</span>
        <strong>${p.score}<small>本局 ${signed(p.delta)}</small></strong>
        ${host&&!even?
          `<div class="ft-mini">
            ${[-1,1,5].map(n=>btn('add',signed(n),n===1?'teal':'sec',`data-num="${n}"`)).join('')}
            ${btn('edit','±','sec',`aria-label="自定义分数"`)}
          </div>`:''}
        </div>`).join('')}</div>
      <div class="ft-details">${hint(s.undo_label?'上一步 · '+E(s.undo_label):host?'按座位顺序记分，左侧为当前排名':'按当前排名显示')}
        ${buttons}</div>`;
  }
  function deltaRow(p,n=0){
    return `<div class="ft-input" data-id="${p.id}">
      <label for="ft-${p.id}">${who(p,true)}</label>
      <div class="ft-numpad">
        <button type="button" data-ft="minus" class="sec" aria-label="切换正负号" aria-pressed="${n<0}">${n<0?'−':'+'}</button>
        <input type="text" id="ft-${p.id}" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="0" maxlength="6" value="${n?Math.abs(n):''}">
      </div>
      <output title="新总分">${p.score+n}</output>
    </div>`;
  }
  function formButtons(action){
    return `<footer><div class="ft-sum" role="status" aria-live="polite"></div>
      ${row(btn('close','取消')+`<button type="submit" class="teal" disabled>${action}</button>`)}</footer>`;
  }
  function number(value){
    const v=value.trim().replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248));
    return /^([0-9]{1,6}|)$/.test(v)&&Number(v)<=10000?Number(v):NaN;
  }
  function editScores(whoId){
    const t=state,people=whoId?[person(t,whoId)]:t.players;
    const even=t.settings.balance==='even';
    const panel=sheet('ft-values',whoId?'调整分数':'批量记分',
       hint(even?'点正负号切换方向，所有人合计须为零。':'点正负号切换方向，留空表示不变。')+
       `<form novalidate><div class="ft-input-list">
        <div class="ft-input ft-labels"><span>玩家</span><span>本次增减</span><span>新总分</span></div>
        ${people.map(p=>deltaRow(p)).join('')}</div>
        ${whoId?row([-10,-5,-1,1,5,10].map(n=>btn('preset',signed(n),'sm sec',`data-val="${n}"`)).join(''),'ft-presets'):''}
        ${formButtons('提交记分')}</form>`);
    const area=panel.querySelector('form'),status=area.querySelector('.ft-sum'),submit=area.querySelector('[type=submit]');
    const rows=[...area.querySelectorAll('[data-id]')];
    function update(){
      let sum=0,valid=true,entries=0;
      const deltas={};
      for(const r of rows){
        const input=r.querySelector('input'),sign=r.querySelector('[data-ft=minus]'),id=r.dataset.id;
        if(/^[-−+]/.test(input.value)){
          const negative=!input.value.startsWith('+');
          sign.setAttribute('aria-pressed',negative);
          sign.textContent=negative?'−':'+';
          input.value=input.value.slice(1);
        }
        const delta=number(input.value)*(sign.getAttribute('aria-pressed')==='true'?-1:1);
        input.setAttribute('aria-invalid',!Number.isInteger(delta));
        if(!Number.isInteger(delta))valid=false;
        r.querySelector('output').textContent=Number.isInteger(delta)?person(t,id).score+delta:'—';
        if(delta){sum+=delta;deltas[id]=delta;entries++}
      }
      const mismatch=even&&sum!==0;
      const blocked=!entries||!valid||mismatch;
      submit.disabled=blocked;
      status.classList.toggle('bad',!valid||mismatch);
      status.textContent=!valid?'每人最多加减 10000 分，只能输入整数':mismatch?'相差 '+signed(sum)+' 分，合计应为 0':
        `${entries} 人变动 · 合计 ${signed(sum)} 分`;
      return !blocked?deltas:null;
    }
    area.oninput=update;
    area.onclick=e=>{
      const b=e.target.closest('[data-ft]');if(!b)return;
      if(b.dataset.ft==='minus'){
        const neg=b.getAttribute('aria-pressed')!=='true';
        b.setAttribute('aria-pressed',neg);b.textContent=neg?'−':'+';
      }else if(b.dataset.ft==='preset'){
        const v=+b.dataset.val,sgn=area.querySelector('[data-ft=minus]');
        sgn.setAttribute('aria-pressed',v<0);sgn.textContent=v<0?'−':'+';
        area.querySelector('input').value=Math.abs(v);
      }
      update();
    };
    area.onsubmit=e=>{
      e.preventDefault();
      const deltas=update();
      if(!deltas)return;
      close();send('batch',{deltas,version:t.version},t);
    };
    update();
    if(whoId)area.querySelector('input').focus({preventScroll:true});
  }
  function transfer(){
    const t=state;
    const select=(key,label,i)=>`<label>${label}<select name="${key}">
      ${t.players.map((p,j)=>`<option value="${p.id}" ${j===i?'selected':''}>${n2(p.seat)} · ${E(p.name)}</option>`).join('')}</select></label>`;
    const panel=sheet('ft-transfer','两人转分',hint('一次同时给一方减分、另一方加分。')+
      `<form novalidate>
        <div class="ft-directions">${select('from','减分',0)}${btn('reverse','⇄','sec','aria-label="互换方向"')}${select('to','加分',1)}</div>
        <input aria-label="转移分数" type="text" name="amount" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="输入 1 到 10000">
        ${row([1,2,5,10,20,50].map(n=>btn('preset',n,'sm sec',`data-val="${n}"`)).join(''),'ft-presets')}
        ${formButtons('确认转分')}</form>`);
    const form=panel.querySelector('form'),{from,to,amount}=form.elements;
    function update(){
      const n=number(amount.value);
      const a=person(t,from.value),b=person(t,to.value);
      const ok=a!==b&&n>0;
      const box=panel.querySelector('.ft-sum');
      box.classList.toggle('bad',!ok&&!!amount.value);
      box.textContent=a===b?'请选择两位不同的玩家':!(n>0)?'请填写有效分数':
        `${a.name} ${a.score} → ${a.score-n}　${b.name} ${b.score} → ${b.score+n}`;
      form.querySelector('[type=submit]').disabled=!ok;
      return ok?{[a.id]:-n,[b.id]:n}:null;
    }
    form.oninput=update;
    form.onclick=e=>{
      const b=e.target.closest('[data-ft]');if(!b)return;
      if(b.dataset.ft==='reverse')[from.value,to.value]=[to.value,from.value];
      if(b.dataset.ft==='preset')amount.value=b.dataset.val;
      update();
    };
    form.onsubmit=e=>{
      e.preventDefault();
      const deltas=update();if(!deltas)return;
      close();send('batch',{deltas,version:t.version},t);
    };
    update();
  }
  function rounds(t){
    const list=[...t.archive,...t.rounds,{round:t.round,deltas:Object.fromEntries(t.players.map(p=>[p.id,p.delta]))}];
    const base={};
    for(const p of t.players)base[p.id]=p.score-list.reduce((v,r)=>v+(r.deltas[p.id]||0),0);
    return {list,base,more:list[0].round>1};
  }
  function exportTable(t,show){
    const {list,base,more}=rounds(t);
    const english=window.ArcadeLang?.en;
    const lines=[english?['Seat','Player',...(more?['Carried over']:[]),...list.map(r=>'Round '+r.round),'Total','Rank']:['座位','玩家',...(more?['此前累计']:[]),...list.map(r=>'第'+r.round+'局'),'总计','名次']];
    for(const p of rank(t).sort((a,b)=>a.seat-b.seat)){
      lines.push([p.seat,show?p.name:(english?'Player ':'玩家')+n2(p.seat),...(more?[base[p.id]]:[]),
        ...list.map(r=>r.deltas[p.id]??''),p.score,p.place]);
    }
    const safe=v=>{
      if(typeof v==='number')return String(v);
      let text=String(v).replace(/[\r\n\t]/g,' ');
      if(/^[\s\u0000-\u001f]*[-+=@＝＋－＠]/u.test(text))text="'"+text;
      return '"'+text.replaceAll('"','""')+'"';
    };
    const file=new Blob(['\ufeff'+lines.map(r=>r.map(safe).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});
    const link=document.createElement('a');
    link.download=english?'starry-scores-'+t.round+'.csv':'星夜-记分表-'+t.round+'局.csv';link.href=URL.createObjectURL(file);
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),15000);
  }
  function ledger(t,current=null){
    const {list,base,more}=rounds(t);
    const panel=current||sheet('ft-ledger','逐局明细',hint('')+
      `<div class="ft-scroll"></div>
        <div class="ft-csv"><label><input type="checkbox">导出昵称</label>${btn('save','下载 CSV','teal')}</div>`+
      hint('明细随记分同步，下载时在本机生成文件。'));
    const sc=panel.querySelector('.ft-scroll');
    const tail=sc.scrollWidth-sc.scrollLeft-sc.clientWidth<4;
    const {scrollLeft,scrollTop}=sc;
    panel.querySelector('.ft-hint').textContent='每列为该局分数变化。左右滑动可查看前面的局数。'+
      (more?'保留最近 120 局和本局，更早的分数合并到此前累计。':'');
    sc.innerHTML=`<table><thead><tr><th>玩家</th>${more?'<th>此前累计</th>':''}
        ${list.map(r=>`<th>第 ${r.round} 局</th>`).join('')}<th>总分</th></tr></thead>
        <tbody>${t.players.map(p=>`<tr><th>${who(p)}</th>${more?`<td>${signed(base[p.id])}</td>`:''}
          ${list.map(r=>`<td>${r.deltas[p.id]==null?'—':signed(r.deltas[p.id])}</td>`).join('')}
          <td>${p.score}</td></tr>`).join('')}</tbody></table>`;
    sc.scrollLeft=tail?sc.scrollWidth:scrollLeft;
    sc.scrollTop=scrollTop;
    panel.querySelector('[data-ft=save]').onclick=()=>exportTable(t,panel.querySelector('input').checked);
  }

  function graph(t,current=null){
    const {list,base,more}=rounds(t);
    const panel=current||sheet('ft-graph','分数走势',hint('选择玩家突出显示。拖动图表或滑块逐局查看，移到最右侧可跟随最新分数。')+
      `<div class="ft-chart"><svg viewBox="0 0 500 216" role="img" aria-label="累计分数折线图"></svg></div>
        <div class="ft-ruler"><b></b><input type="range" min="0" max="${list.length}" value="${list.length}" aria-label="查看局数"></div>
        <div class="ft-key"></div>`);
    const colors=[...paint,'#b4dc77','#c8b6ee','#ffbe66','#e3c2a9'];
    const series=t.players.map((p,i)=>{
      let n=base[p.id];
      return {p,color:colors[i%colors.length],vals:[n,...list.map(r=>n+=r.deltas[p.id]||0)]};
    });
    const lo=Math.min(0,...series.flatMap(z=>z.vals)),hi=Math.max(1,...series.flatMap(z=>z.vals));
    const x=i=>78+i/list.length*400,y=n=>19+(hi-n)/(hi-lo)*165;
    const svg=panel.querySelector('.ft-chart svg'),range=panel.querySelector('input'),legend=panel.querySelector('.ft-key');
    const focus=legend.contains(document.activeElement)?document.activeElement.dataset.who:null;
    let selected=legend.querySelector('[aria-pressed=true]')?.dataset.who;
    if(!person(t,selected))selected=t.mine.id;
    // Pin a historical selection to the underlying round number, even when
    // the 120-round window advances. A live selection follows new rounds.
    const pinned=range.dataset.round;
    range.max=String(list.length);
    range.value=String(!pinned?list.length:Math.max(0,Math.min(list.length,+pinned-list[0].round+1)));
    const ticks=[...new Set([lo,hi])];
    for(const n of [0,Math.round((hi+lo)/2)]){
      if(ticks.every(v=>Math.abs(y(v)-y(n))>=29))ticks.push(n);
    }
    const line=(x1,y1,x2,y2,color)=>`<line x1="${x1}" x2="${x2}" y1="${y1}" y2="${y2}" stroke="${color}" stroke-width="1.3"/>`;
    function draw(){
      const idx=+range.value;
      range.dataset.round=idx===list.length?'':String(list[0].round-1+idx);
      const order=series.map(z=>z.vals[idx]).sort((a,b)=>t.settings.order==='low'?a-b:b-a);
      panel.querySelector('.ft-ruler b').textContent=idx?`第 ${list[idx-1].round} 局`:more?'此前累计':'开局';
      range.setAttribute('aria-valuetext',panel.querySelector('.ft-ruler b').textContent);
      svg.innerHTML=ticks.map(n=>line(68,y(n),482,y(n),n===0?'#778eaa':'#384968')+
          `<text x="63" y="${y(n)+6}" text-anchor="end" font-size="${Math.min(20,100/String(n).length)}" fill="#c7dbf8">${n}</text>`).join('')+
        line(x(idx),8,x(idx),198,'#cadbf5b3')+
        [...series].sort((a,b)=>Number(a.p.id===selected)-Number(b.p.id===selected)).map(z=>{
          const active=z.p.id===selected;
          return `<g stroke="${z.color}" opacity="${active?1:.54}">
            <polyline points="${z.vals.map((v,i)=>x(i)+','+y(v)).join(' ')}" fill="none" stroke-width="${active?4.5:2.6}" stroke-linejoin="round" stroke-linecap="round"/>
            <circle cx="${x(idx)}" cy="${y(z.vals[idx])}" r="${active?7:4}" stroke-width="3" fill="#13223d"/>
          </g>`;
        }).join('');
      legend.innerHTML=series.map(z=>btn('highlight',
        `<span>${order.indexOf(z.vals[idx])+1}. ${who(z.p)}</span><b>${z.vals[idx]}</b>`,'sec',
        `style="--colour:${z.color}" aria-pressed="${selected===z.p.id}" data-who="${z.p.id}"`)).join('');
    }
    legend.onclick=e=>{
      const id=e.target.closest('[data-who]')?.dataset.who;
      if(id){selected=id;draw();legend.querySelector(`[data-who="${id}"]`).focus({preventScroll:true})}
    };
    range.oninput=draw;
    const scrub=e=>{
      const b=svg.getBoundingClientRect();
      const index=String(Math.max(0,Math.min(list.length,Math.round((((e.clientX-b.left)*500/b.width)-78)*list.length/400))));
      if(range.value!==index){range.value=index;draw()}
    };
    svg.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return;
      svg.setPointerCapture(e.pointerId);
      scrub(e);
    };
    svg.onpointermove=e=>{if(e.isPrimary&&svg.hasPointerCapture(e.pointerId))scrub(e)};
    svg.onpointerup=e=>{if(e.isPrimary&&svg.hasPointerCapture(e.pointerId))scrub(e)};
    draw();
    if(focus)legend.querySelector(`[data-who="${focus}"]`)?.focus({preventScroll:true});
  }
  function scoreAction(cmd,el){
    const s=state,id=el.closest('[data-score]')?.dataset.score;
    const version=s.version;
    switch(cmd){
      case 'graph':return graph(s);
      case 'scores':return ledger(s);
      case 'batch':return editScores();
      case 'edit':return editScores(id);
      case 'transfer':return transfer();
      case 'add':return send('add',{target:id,delta:+el.dataset.num});
      case 'undo':return send('undo_score',{version});
      case 'round':return confirm('next_round',{version},'进入下一局？',`保存第 ${s.round} 局的明细。累计分数保留，本局变化从零开始。`,'下一局','gold');
      case 'reset':return confirm('reset_scores',{version},'清零并回到第一局？','本局和累计分数都会清零。可在上方使用撤销恢复。','确认清零','danger');
    }
  }
  function dispatch(e){
    const el=e.target.closest('button[data-ft]');
    if(!state||!el||el.disabled)return;
    const key=el.dataset.ft,s=state;
    if(key==='close')return close();
    if(key==='again')return send('start_game');
    if(key==='return')return send('back_to_lobby');
    if(key==='print')return s.game==='truth'?printTruth(s):printScores(s);
    if(key==='end'){
      const msg=s.game==='truth'?'结算已完成的回合。未揭晓的回答不计入结果。':
        s.game==='heart'?'翻开所有题卡并公布排名。':'公布最终排名，结束后可以导出记分表。';
      return confirm(s.game==='truth'?'finish_truth':'finish_scores',
        s.game==='score'?{version:s.version}:{},'结束本局？',msg,'确认结束','gold');
    }
    if(s.game==='heart')return heartAction(key,el);
    if(s.game==='truth')return truthAction(key,el);
    if(s.game==='score')return scoreAction(key,el);
  }
  function effect(prev,s){
    const flip=[{transform:'perspective(750px) rotateY(52deg) scale(.96)',opacity:.7},{transform:'none',opacity:1}];
    if(s.phase==='ended'){
      if(prev?.phase!=='ended')TableKit.burst(stage.querySelector('.ft-outcome h3'),true);
      return;
    }
    if(s.game==='truth'){
      const spun=prev&&prev.round!==s.round;
      if(spun){
        const a=stage.querySelector('.ft-arrow');
        const from=360*Math.max(0,prev.players.findIndex(p=>p.id===prev.current))/prev.players.length;
        animate(a,[{transform:`rotate(${from}deg)`},{transform:`rotate(${720+(+a.dataset.angle)}deg)`}],890);
        animate(stage.querySelector('.ft-focus'),[{transform:'scale(.85)',opacity:0},{transform:'scale(1.4)',opacity:1},{transform:'scale(1)',opacity:1}],465,640);
        animate(stage.querySelector('.ft-number'),[{transform:'scale(.65)',opacity:.18},{transform:'scale(1.17)',opacity:1},{transform:'scale(1)'}],340,630);
        animate(stage.querySelector('.ft-draw b'),[{color:'#bdd1ec'},{color:'#fff4ca',transform:'scale(1.09)'},{transform:'scale(1)'}],360,600);
      }
      if(spun||prev?.card!==s.card||Boolean(prev?.sync?.result)!==Boolean(s.sync?.result))
        animate(stage.querySelector('.ft-question'),flip,330,spun?150:0);
      if(prev&&!prev.sync?.result&&s.sync?.result){
        for(const bar of stage.querySelectorAll('.ft-bars i'))animate(bar,[{transform:'scaleX(0)'},{transform:'scaleX(1)'}],460);
        if(s.sync.result.matched===s.sync.result.total)TableKit.burst(stage.querySelector('.ft-caption'),true);
      }
    }
    if(!prev)return;
    for(const p of s.players){
      const old=person(prev,p.id);if(!old)continue;
      if(old.revision!==p.revision)animate(stage.querySelector(`[data-who="${p.id}"]`),flip,420);
      if(p.score!==old.score){
        const tile=stage.querySelector(`[data-score="${p.id}"] strong`);
        const color=p.score>old.score?'#72fada':'#ffacbb';
        animate(tile,[{color,transform:'scale(1.15)'},{color:'#fcdd9c',transform:'scale(1)'}],390);
      }
    }
  }
  function render(el,incoming,restored=false){
    const prev=state?.stamp===incoming.stamp&&state?.me_id===incoming.me_id?state:null;
    if(!prev)cleanup();
    if(restored){
      if(q('.ft-heart-pop,.ft-select-answer'))close();
      if(incoming.game==='heart')hidden=true;
    }
    if(prev?.epoch!==incoming.epoch){
      if(!q('.ft-ledger,.ft-graph')||prev?.phase!==incoming.phase)close();
      if(prev&&prev.phase!==incoming.phase&&el.getBoundingClientRect().top<0)el.scrollIntoView({block:'start',behavior:'instant'});
    }
    state={...incoming,players:incoming.players.map((p,i)=>({...p,seat:i+1}))};
    state.mine=state.players.find(p=>p.is_me);
    stage=el;
    if(prev&&state.game==='heart'){
      const guide=q('.ft-heart-pop[data-friend]'),id=guide?.dataset.friend;
      if(id&&person(prev,id)?.revision!==person(state,id)?.revision)close();
      const journal=q('.ft-journal');
      if(journal&&state.players.some(p=>person(prev,p.id)?.score!==p.score))hitBook(journal);
    }
    const seats=q('.ft-persons .ft-people');
    if(seats&&prev&&state.players.length!==prev.players.length)seats.innerHTML=rollCall(state);
    if(state.game==='score'&&prev&&(prev.version!==state.version||prev.players.length!==state.players.length)){
      const detail=q('.ft-ledger'),chart=q('.ft-graph');
      if(detail)ledger(state,detail);
      if(chart)graph(state,chart);
    }
    const body=state.game==='truth'?truthTable(state):state.game==='score'?scoreboard(state):heartTable(state);
    const html=`<section class="ft-table ft-${state.game}">${body}</section>`;
    if(el._friends===html&&el.querySelector('.ft-table'))return;
    // Preserve the host's buttons under a flurry of taps. Changing the score
    // must never move a new player into the second tap's target.
    const needle=prev&&prev.round===state.round&&prev.players.length===state.players.length?el.querySelector('.ft-arrow'):null;
    const old=state.game==='score'&&state.is_host?[...el.querySelectorAll('.ft-stat')]:[];
    const focus=el.contains(document.activeElement)?document.activeElement:null;
    el.innerHTML=el._friends=html;
    const table=el.querySelector('.ft-table');
    if(needle)table.querySelector('.ft-arrow')?.replaceWith(needle);
    table.addEventListener('click',dispatch);
    for(const row of old){
      const next=table.querySelector(`[data-score="${row.dataset.score}"]`);
      if(next?.querySelector('.ft-mini')&&row.querySelector('.ft-mini')){
        next.querySelector('.ft-mini').replaceWith(row.querySelector('.ft-mini'));
      }
    }
    if(focus?.isConnected)focus.focus({preventScroll:true});
    effect(prev,state);
  }
  return {render,cleanup};
})();
