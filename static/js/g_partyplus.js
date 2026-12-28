/* Native Hub room views for Encrypto and Doot's Fib Finder.
 * MIT credits are bundled with the client in /static/packs/partyplus/LICENSE.txt. */
(() => {
  const {esc:e,sendAction:send,sfx} = Hub;
  const credit='<a class="pp-credit" target="_blank" rel="noopener" href="/static/packs/partyplus/LICENSE.txt">开源署名与许可</a>';
  const button=(a,t,c='sec',v='',off=false)=>`<button type="button" class="${c}" data-do="${a}" data-v="${v}" ${off?'disabled':''}>${t}</button>`;
  const participants=s=>s.game.players??s.players;
  const player=(s,p)=>e(participants(s).find(o=>o.id===p)?.name||'玩家');
  const wrap=(h,c='')=>`<section class="pp ${c}">${h}</section>`;
  const pick=(options,selected,action,can=true)=>`<div class="pp-picks">${options.map(([key,txt])=>button(action,txt,selected===key?'teal':'sec',key,!can)).join('')}</div>`;
  const end=(s,host)=>Hub.renderEndedBanner(s.game.winner,host);
  const next=host=>host?button('next','继续 →','teal'):'<small>倒计时结束自动继续</small>';
  const side=i=>i?'潮汐':'晨曦';
  const category={mixed:'综合',classic:'生活常识',word:'文字游戏',puzzle:'轻推理',table:'玩家专场'};
  const n2=v=>String(v).padStart(2,'0');
  const opt=(g,host,k,a,b)=>pick([[0,a],[1,b]],+g.options[k],k,host);
  const top=(g,label)=>`<header class="pp-top"><b>${g.options.rounds?'第 '+g.turn+' / '+g.options.rounds+' 题':'第 '+g.turn+' 回合'}</b>
    <span>${label}</span>${g.expires?`<time data-until="${g.expires}"></time>`:'<small>终局</small>'}</header>`;
  const inOrder=rows=>[...rows].sort((a,b)=>b.score-a.score);
  let interval, draftTimer, privacyTimer, serial='', hidden=true, digits=[], aim=-1, undoDigits=[];
  let vote=null, mask=null, temp='', latest=null, ballotSize=null;
  function recall(){
    try{
      const row=JSON.parse(sessionStorage.getItem('pp-fib-draft'));
      if(row?.stage===temp&&typeof row.text==='string')return row.text.slice(0,40);
    }catch{}
    return '';
  }
  function memo(text){
    if(!temp)return;
    try{
      if(text)sessionStorage.setItem('pp-fib-draft',JSON.stringify({stage:temp,text}));
      else sessionStorage.removeItem('pp-fib-draft');
    }catch{}
  }
  function suspend(){
    clearInterval(interval);clearTimeout(draftTimer);clearTimeout(privacyTimer);
    ballotSize?.disconnect();ballotSize=null;
    mask=null;hidden=true;digits=[];undoDigits=[];vote=null;aim=-1;memo('');temp='';latest=null;
  }
  function stop(){
    suspend();serial='';
  }
  const cover=()=>{if(!hidden)mask?.(true)};
  window.addEventListener('blur',cover);
  window.addEventListener('pagehide',cover);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cover()});
  function tick(){
    const el=document.querySelector('.pp time[data-until]');
    if(!el)return;
    const left=Math.max(0,Math.ceil((+el.dataset.until-Hub.now())/1000));
    if(el.dataset.left===String(left))return;
    el.dataset.left=left;
    el.textContent=left+' 秒';
    el.classList.toggle('urgent',left<=10);
    const duration=+el.closest('.pp').dataset.limit;
    if(duration)el.closest('.pp').style.setProperty('--elapsed',Math.min(1,left/duration));
  }
  function teams(s,host){
    const g=s.game;
    return `<div class="pp-sides">${g.teams.map((ids,i)=>`<div class="pp-side team-${i}"><b>${side(i)}队 ${i===g.team?' · 我':''}</b>
      ${ids.length?ids.map(p=>`<span>${player(s,p)}</span>`).join(''):'<small>待加入</small>'}</div>`).join('')}</div>
      <div class="pp-picks">${button('swap','换到'+side(1-g.team)+'队','sec','',g.teams[1-g.team].length>=4)}${host?button('shuffle','随机分队'):''}</div>
      <h4>发报与猜测时间</h4>${opt(g,host,'fast','90 秒 · 60 秒','45 秒 · 35 秒')}
      <h4>线索使用</h4>${opt(g,host,'fresh','经典','本队不重复')}
      <p>每队 2–4 人。先截获两次获胜，译错两次落败。前两回合练习发报，第 3 回合起可截听。</p>`;
  }
  function atlas(g){
    const list=[[],[]].map(()=>[[],[],[],[]]);
    for(const r of g.archive)r.answer.forEach((n,k)=>{
      if(r.clues[k]!=='—')list[r.side][n-1].push(r.clues[k]);
    });
    return list;
  }
  function archives(s){
    const g=s.game;
    if(!g.archive.length)return '';
    const seen=atlas(g);
    const tape=[g.active,1-g.active].map(i=>`<div class="pp-side team-${i}"><b>${side(i)}队 · ${g.all_words?'密词对照':'已知线索'}</b>
      ${g.players?`<small class="pp-crew">${g.teams[i].map(id=>player(s,id)).join('、')}</small>`:''}
      ${seen[i].map((v,n)=>`<span><i>${n+1}</i><span data-i18n-skip>${g.all_words?'<b>'+e(g.all_words[i][n])+'</b> · ':''}${v.map(e).join('、')||'—'}</span></span>`).join('')}</div>`);
    return `<section class="pp-sides pp-archive">${tape.join('')}</section>
      <details class="pp-help pp-history"><summary>往来电报 · ${g.archive.length} 份</summary>${g.archive.slice().reverse().map(r=>`
        <article class="pp-record team-${r.side}"><b>${n2(r.turn)} · ${side(r.side)}</b>
        <div data-i18n-skip>${r.clues.map((word,i)=>`<span><b>${r.answer[i]}</b> ${e(word)}</span>`).join('')}</div>
        <small>本队 ${r.own.join(' ')||'未提交'}${r.other?'　截听 '+(r.other.join(' ')||'未提交'):''}</small></article>`).join('')}</details>`;
  }
  function meters(g){
    const dots=(count,hue)=>`<span class="pp-led ${hue}" role="img" aria-label="${count} 次">${[1,2].map(v=>`<i class="${v<=count?'lit':''}"></i>`).join('')}</span>`;
    return `<div class="pp-sides pp-board">${g.stats.map(([ok,bad],i)=>`<div class="pp-side team-${i} ${i===g.active?'on-air':''}">
      <b>${side(i)}队${i===g.team?' · 我':''}<i>${i===g.active?'发报':'监听'}</i></b>
      <span>截获 ${dots(ok,'good')} 失误 ${dots(bad,'bad')}</span></div>`).join('')}</div>`;
  }
  function dial(g){
    return `<div class="pp-tuner" aria-hidden="true">
      <svg viewBox="0 0 356 74" width="356" height="74">
        <path fill="#071c29" d="M0 0H356V74H0Z"/>
        <g stroke="#67fec5" opacity=".23" fill="none">
        <path d="M0 10H356M0 22H356M0 34H356M0 46H356M0 58H356"/>
        ${Array.from({length:35},(_,i)=>`<path d="M${i*10+8} 5v${i%5?'4':'10'}M${i*10+8} 63v${i%5?'4':'10'}"/>`).join('')}</g>
        <g class="pp-wave">${Array.from({length:64},(_,i)=>{
          const x=18+i*5.08,h=1+Math.pow(Math.sin((i-2)*.12),2)*(6+Math.abs(Math.sin(i*1.47))*14);
          return `<path d="M${x} ${35-h}v${2*h}" stroke="#85ffda" stroke-width="2.7" stroke-linecap="round" style="--d:${-i*.13}s"/>`
        }).join('')}</g>
        <path fill="none" stroke="#ffbd6a" stroke-width="1.75" d="M${g.active?112:234} 1v71"/>
        <path fill="#ffbd6a" d="M${g.active?105:227} 0h14l-7 10Z"/>
      </svg></div>`;
  }
  function clueForm(g){
    return `<form data-form="signal" class="pp-lineform">
      <p>${g.options.fresh?'本队不能复用旧线索':'依次写线索，别直接写密词'}<small data-pp-save></small></p>
      ${g.answer.map((n,i)=>`<label><b data-key-slot>${hidden?'?':n}</b><input name="c${i}" aria-label="线索 ${i+1}" maxlength="16" required
        enterkeyhint="${i===2?'send':'next'}" autocomplete="off" spellcheck="false" value="${e(g.partial?.[i]||'')}" placeholder="第 ${i+1} 条线索"></label>`).join('')}
      <small role="status" class="pp-error" hidden></small>
      <button class="teal" type="submit">发出三条线索</button></form>`;
  }
  function peerDrafts(s){
    const g=s.game;
    if(!g.can_guess)return '';
    return Object.entries(g.drafts||{}).filter(([p,d])=>p!==s.you&&d.length).map(([p,d])=>
      button('borrow',`<span>${player(s,p)}</span><b>${d.map(x=>x||'—').join(' · ')}</b><small>采用</small>`,'sec',d.join(''))).join('');
  }
  function listen(s){
    const g=s.game,can=g.can_guess,friend=g.team===g.active;
    const author=g.writer===s.you,known=atlas(g)[g.active];
    const entries=g.clues.map((line,i)=>{
      const n=can?digits[i]:g.drafts?.[s.you]?.[i];
      return `<button class="sec" data-do="target" data-v="${i}" ${can?'':'disabled'}>
        <small>${String.fromCharCode(65+i)}</small><b data-i18n-skip>${e(line)}</b><strong>${n||'·'}</strong></button>`
    }).join('');
    const detail=can?`<div class="pp-entry">
      <p>${friend?'按顺序选本队词号':'用对手旧线索猜词号'} · <span data-pp-aim>点线索可改号</span></p>
      <div class="pp-pad">${[1,2,3,4].map(n=>
        button('digit',`<span>${n}</span>${!friend&&known[n-1].length?`<small data-i18n-skip>${e(known[n-1].at(-1))}</small>`:''}`,digits.includes(n)?'teal':'sec',n)).join('')}</div>
      <div class="pp-picks">${button('undo','撤回一步','sec','',!digits.length)}${button('guess',friend?'提交解码':'提交截听','teal','',!complete())}</div>
      <div class="pp-drafts">${peerDrafts(s)}</div>
      <small>本队首份提交生效 · 超时取最后一份完整草稿</small></div>`:
      `<p>${author?'发报员不参与本轮猜测。':g.turn<3&&!friend?'第 3 回合起可截听。':'本队已提交，等待揭晓。'}</p>`;
    return `<div class="pp-listen"><div class="pp-clues">${entries}</div>${detail}</div>`;
  }
  function receipt(s,host){
    const g=s.game,r=g.archive.at(-1);
    const result=(who,guess,ok,bad)=>{
      if(guess===null)return '<span>本轮无需截听</span>';
      const hit=guess.join()===r.answer.join();
      return `<div class="pp-reply">${who}<b>${guess.join(' · ')||'未提交'}</b><em class="${hit?'ok':''}">${hit?ok:bad}</em></div>`
    };
    return `<div class="pp-paper"><small>${side(r.side)}队发报 · 回执 #${n2(r.turn)}</small>
      <div class="pp-tape" data-i18n-skip>${r.clues.map((clue,i)=>`<span><strong>${r.answer[i]}</strong>${e(clue)}</span>`).join('')}</div>
      ${result('解码',r.own,'译码正确','译码失误')}${result('截听',r.other,'截获成功','截获失败')}</div>
      ${g.phase==='ended'?end(s,host)+button('print','保存电台战报','gold'):next(host)}`;
  }
  function radio(s,host){
    const g=s.game,t=g.team,a=g.active,ph=g.phase,author=g.writer===s.you;
    const reveal=['ended','receipt'].includes(ph);
    let title=author?'你来发报':t===a?'等待本队发报':'监听对方';
    if(ph==='listen')title=g.can_guess?(t===a?'本队解码':'截听对手'):(g.submitted.includes(t)?'已提交':'等待解码');
    if(reveal)title=ph==='ended'?'最终回执':'回合回执';
    const hide=`<button type="button" data-do="hide" class="sec pp-shutter" aria-expanded="${!hidden}"><span>${hidden?'查看本队密词':'收起密词 · 20 秒后隐藏'}</span>
      <span class="pp-words" data-i18n-skip>${g.words.map((word,i)=>`<b><small>0${i+1}</small>${hidden?'•••':e(word)}</b>`).join('')}</span></button>`;
    let control='';
    if(ph==='encode' && author)control=clueForm(g);
    else if(ph==='encode'){
      control=`${dial(g)}<h3>${player(s,g.writer)} 正在发报</h3><p>${t===a?'查看本队密词，准备按线索还原顺序。':g.turn<3?'头两回合暂不截听，留意对方的线索。':'对照已知线索，准备截听发报。'}</p>`;
    }else if(ph==='listen')control=listen(s);
    else control=receipt(s,host);
    return wrap(`${top(g,title)}<div class="pp-radio"><aside>${meters(g)}${!reveal?hide:''}</aside><div class="pp-console">${control}</div></div>
      ${archives(s)}<details class="pp-help"><summary>电台规则</summary>每队有四个固定密词。发报者按三个不同号码写线索，队友解码，对手从第 3 回合起可同时截听。截获两次即胜，译错两次则输。16 回合仍未分胜负就比较截获数减失误数。超时取已存好的线索或本队最近一份完整猜测。${g.options.fresh?'本场同队不能重用旧线索。':''}可用 1–4 选词号，退格键撤销。</details>`,'pp-encrypto pp-'+ph);
  }


  // Question theme emblems are inline vectors, with no extra download.
  const seals={
    classic:'<path d="M13 21h29v10c0 18-29 18-29 0z" fill="#ffdeac"/><path d="M42 24q14-1 9 9t-12 3M13 48h36M24 15q4-4-1-9M34 15q4-4-1-9"/><path d="m21 28 5 4 8-5" stroke="#976131"/>',
    word:'<path fill="#9df9de" d="M9 15H49V44H9Z" transform="rotate(12 29 29)"/><path fill="#235e5b" d="M7 11h39v36H7Z"/><path d="M13 20h26M25 14v6M17 21q8 16 22 19M34 21Q27 36 14 40"/>',
    puzzle:'<path fill="#9465cb" d="M9 12h14c-9-15 18-14 10 0h13v12c-16-7-16 18 0 11v12H33c8-14-18-14-10 0H9V34c13 7 13-17 0-10z"/><path d="m21 28 4 4 8-10"/>',
    table:'<g transform="rotate(-12 29 29)"><rect x="9" y="9" rx="9" width="40" height="40" fill="#af606b"/><path d="M19 20v1M39 20v1M29 29v1M19 38v1M39 38v1" stroke-width="6"/></g>',
  };
  function emblem(k){
    return `<svg class="pp-emblem" aria-hidden="true" viewBox="0 0 58 58" width="58" height="58"><g stroke="#fff2c2" fill="none" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">${seals[k]}</g></svg>`;
  }
  function medal(s,p,delta={}){
    return `<span class="${p.id===s.you?'mine':''}">${e(p.name)} <b>${p.score}</b>${delta[p.id]?`<i>+${delta[p.id]}</i>`:''}</span>`;
  }
  function rowsOf(s,record){
    const sorted=record.rows.slice().sort((a,b)=>Number(b.truth)-Number(a.truth)||b.voters.length-a.voters.length);
    return `<div class="pp-results">${sorted.map((row,i)=>`<section style="--delay:${Math.min(i,8)*36}ms" class="${row.truth?'true-answer':''}">
      <span><small>${row.truth?'✓ 正确答案':row.author?player(s,row.author)+' 编写':'备用答案'}${row.author===s.you?' · 我':''}</small><strong data-i18n-skip>${e(row.text)}</strong></span>
      <b>${row.voters.length} 票</b>${row.voters.length?`<small>${row.voters.map(p=>p===s.you?'<b>我</b>':player(s,p)).join('、')}</small>`:''}</section>`).join('')}</div>`;
  }
  function fibHistory(s){
    const g=s.game;
    return `<div class="pp-hist">${g.history.map((h,i)=>`<details class="pp-help pp-log" data-index="${i}">
      <summary>第 ${i+1} 题 · <span data-i18n-skip>${e(h.question).replace('____','<u>'+e(h.truth)+'</u>')}</span></summary>${rowsOf(s,h)}</details>`).join('')}</div>`;
  }
  function authors(s){
    return inOrder(participants(s)).map(p=>{
      let won=0,fooled=0;
      for(const h of s.game.history)for(const row of h.rows){
        if(row.truth&&row.voters.includes(p.id))won++;
        if(row.author===p.id)fooled+=row.voters.length;
      }
      return {...p,is_me:p.id===s.you,won,fooled};
    });
  }
  function votePanel(g){
    const chosen=g.vote??vote;
    return `<div class="pp-ballot"><div class="pp-options" aria-label="候选答案" role="group">${g.choices.map(({text,own},i)=>`
      <button type="button" class="sec ${Array.from(text).length>9?'long-option':''}" data-do="vote" data-v="${i}" aria-keyshortcuts="${String.fromCharCode(65+i)}" aria-pressed="${chosen===i}" ${own||g.vote!=null?'disabled':''}>
        <i>${String.fromCharCode(65+i)}</i><b data-i18n-skip>${e(text)}</b>${own?'<small>我写的</small>':''}</button>`).join('')}</div>
      <div class="pp-confirm">
        <span class="pp-choice-text" data-i18n-skip role="status" ${chosen==null?'hidden':''}>${chosen==null?'':e(g.choices[chosen].text)}</span>
        ${g.vote==null?button('confirm',chosen==null?'确认投票':'确认投给 '+String.fromCharCode(65+chosen),'teal','',chosen==null):
        `<span>已投给 ${String.fromCharCode(65+g.vote)} · 等待揭晓</span>`}</div></div>`;
  }
  function fib(s,host){
    const g=s.game,ph=g.phase,writing=ph==='quip',reveal=['ended','receipt'].includes(ph),last=g.history.at(-1);
    const done=g.done.length;
    let main='';
    if(writing){
      main=g.mine==null?`<form data-form="lie" class="pp-lieform">
          <input name="text" maxlength="40" value="${e(recall())}" placeholder="填入一个像真的答案…" aria-label="假答案" required enterkeyhint="send" autocomplete="off" spellcheck="false">
          <div class="pp-picks">${button('skip','跳过')}<button type="submit" class="teal">提交假答案</button></div></form>`:
        `<h3>${g.mine?'假答案已送出':'已跳过编写'}</h3><p>等所有答案混在一起，再找出真相。</p>`;
    }else if(!reveal)main=votePanel(g);
    else{
      const my=last.rows.find(r=>r.voters.includes(s.you)),fooled=last.rows.find(r=>r.author===s.you)?.voters.length||0;
      main=`<div class="pp-delta"><b>${!my?'这题未投票':my.truth?'你选对了':'你选中了假答案'}</b> · 你的答案骗到 ${fooled} 票 <strong>+${last.delta[s.you]||0}</strong></div>
        <div class="pp-orders">${ph==='ended'?end(s,host)+button('print','保存答题战报','gold'):next(host)}</div>
        ${rowsOf(s,last)}`;
    }
    const step=writing?'编一个假答案':!reveal?'找出真答案':'揭晓真相';
    const everyone=ph==='ended'?authors(s):[];
    const foot=ph==='ended'?`<div class="pp-champs">${everyone.map((p,i)=>`
      <div class="${p.is_me?'me':''}"><i>${g.no_contest?'–':everyone.findIndex(q=>q.score===p.score)+1}</i><b>${e(p.name)}</b><small>答对 ${p.won} · 骗到 ${p.fooled} 票</small><strong>${p.score}</strong></div>`).join('')}</div>`:
      `<div class="pp-ranks">${inOrder(s.players).map(p=>medal(s,p,reveal?last.delta:{})).join('')}</div>`;
    const q=`<div class="pp-qbody">
      <div class="pp-mast">${emblem(g.deck)}<b>${category[g.deck]}</b>${g.multiplier>1?'<strong>末题 ×2</strong>':''}</div>
      <h2 data-i18n-skip>${e(g.question).replace('____','<u>'+(reveal?e(last.truth):'　　')+'</u>')}</h2>
      ${!reveal?`<div class="pp-meter"><span data-pp-done>${done} / ${s.players.length} 人已${writing?'作答':'投票'}</span><progress value="${done}" max="${s.players.length}"></progress></div>`:''}
    </div>`;
    return wrap(`${top(g,step)}<div class="pp-quiz kind-${g.deck}">${q}<div class="pp-answer">${main}</div></div>
      ${foot}<p class="pp-explain">选中真答案 +${1000*g.multiplier} 分 · 每骗一票 +${500*g.multiplier} 分</p>
      ${g.history.length?fibHistory(s):''}`,'pp-fib pp-'+ph);
  }
  function save(s){
    const g=s.game,radio=s.game_id==='encrypto';
    if(g.phase!=='ended')return;
    const {open,block,text}=HallPrints;
    const seats=radio?[]:authors(s);
    const title=seats[0]?.score??0;
    const names=seats.filter(p=>p.score===title);
    open({key:s.game_id,accent:radio?'#75efd3':'#d9b3ff',names:!radio,
      info:show=>radio?{
        frame:g.turn+' 回合',label:g.options.fresh?'电台 · 线索不重复':'电台 · 经典',result:g.winner,
        detail:'每列依次记录解码和截听结果'}:{
        frame:g.turn+' 题',label:category[g.options.deck]+' · '+(g.options.finale?'末题翻倍':'经典'),
        result:g.no_contest?g.winner:(show?names.map(p=>p.name).join('、')+' · ':'')+'最高 '+title+' 分',
        detail:seats.length<=6?'每题得分条 · 绿为答对，紫为仅骗票':'答对题数、骗到票数和总得分'},
      draw(c,w,h,show){
        if(radio){
          [0,1].forEach(i=>{
            const x=i*w/2,tint=i?'#8bdeff':'#ffd692';
            block(c,x+3,2,w/2-6,h-4,13,i?'#12324a':'#322439');
            text(c,side(i)+'队',x+16,28,22,800,tint);
            text(c,'截获 '+g.stats[i][0]+' · 失误 '+g.stats[i][1],x+16,57,16,650,'#e7f5ff');
            g.all_words[i].forEach((word,k)=>{
              const xx=x+14+k%2*105,yy=78+Math.floor(k/2)*38;
              block(c,xx,yy,98,32,7,tint+'18');
              text(c,String(k+1),xx+9,yy+16,13,750,tint);
              HallPrints.verbatim(c,word,xx+26,yy+16,word.length>=7?12:15,670,'#f5fbff','left',70);
            });
            text(c,'发报回合      解码        对手截听',x+16,177,13,650,'#b3c4de');
            const gap=Math.min(40,190/Math.ceil(g.turn/2));
            g.archive.filter(r=>r.side===i).forEach((r,j)=>{
              const y=190+(j+.5)*gap;
              text(c,n2(r.turn),x+27,y,16,760,tint);
              [r.own,r.other].forEach((d,k)=>{
                const ok=d?.join()===r.answer.join();
                text(c,d==null?'—':ok?'成功':'失手',x+102+k*74,y,15,700,!d?'#8ea5be':ok?'#6decce':'#ffb9b0','center');
              });
            });
          });
        }else{
          const sh=(h-38)/seats.length;
          ['排名','答对','骗到','总分'].forEach((label,i)=>text(c,label,[20,247,321,415][i],18,15,600,'#d6c5f7',i?'center':'left'));
          seats.forEach((p,i)=>{
            const y=36+sh*(i+.5);
            if(i%2===0)block(c,3,y-sh/2,w-6,sh-2,7,'#f2edff0d');
            const rank=seats.findIndex(q=>q.score===p.score)+1;
            text(c,g.no_contest?'–':n2(rank),19,y,15,700,'#ffdd8f');
            text(c,show?p.name:'玩家 '+n2(participants(s).findIndex(q=>q.id===p.id)+1),57,y,16,650,'#eff3ff','left',158);
            [p.won,p.fooled,p.score].forEach((n,k)=>text(c,String(n),[247,321,415][k],y,16,700,k===2?'#8ff1da':'#e9edff','center'));
            if(sh>=55){
              const width=(w-50)/g.history.length;
              g.history.forEach((r,k)=>{
                const score=r.delta[p.id],xx=22+width*k,yy=y+sh*.26;
                block(c,xx,yy,width-4,6,3,'#53658e55');
                if(score>0)block(c,xx,yy,width-4,6,3,r.rows.some(x=>x.truth&&x.voters.includes(p.id))?'#75e9d2':'#e4b1ff');
              });
            }
          });
        }
      }});
  }

  function lobby(s,h){
    const id=s.game_id,g=s.game;
    const [intro,extra]=id==='encrypto'?['写下三条线索，让队友听懂，瞒过对手。',teams(s,h)]:
      ['编一个足以乱真的答案，再投票找出真相。',`<h4>题目数量</h4>${pick([2,4,6,8].map(n=>[n,n+' 题']),g.options.rounds,'rounds',h)}
        <h4>题库</h4>${pick(Object.entries(category),g.options.deck,'deck',h)}
        <h4>计分</h4>${opt(g,h,'finale','经典','末题翻倍')}
        <p>每题 60 秒编写，30 秒投票。找对真相得 1000 分，假答案每骗到一票得 500 分。</p>`];
    return Hub.renderLobbyPanel(s.game_name,intro,wrap(extra+credit,'pp-lobby'),h,s);
  }
  function action(a,d={}){
    if(!latest||Hub.getState()?.game?.serial!==serial)return;
    send(a,{serial,...d});
  }
  function observeBallot(box){
    const scroller=box.querySelector('.pp-options');
    if(!scroller)return;
    const parent=scroller.closest('.pp-ballot');
    const update=()=>{
      parent.classList.toggle('scrolling',scroller.scrollHeight>scroller.clientHeight+1);
      parent.classList.toggle('at-end',scroller.scrollTop+scroller.clientHeight>=scroller.scrollHeight-2);
    };
    scroller.addEventListener('scroll',update,{passive:true});
    ballotSize?.disconnect();
    ballotSize=new ResizeObserver(update);ballotSize.observe(scroller);
    update();
  }
  function showDraft(box,g){
    const form=box.querySelector('form[data-form=signal]');
    if(!form||!g.partial?.length)return;
    const inputs=[...form.querySelectorAll('input')];
    const issue=g.issues?.findIndex(Boolean)??-1;
    const status=form.querySelector('.pp-error');
    inputs.forEach((input,i)=>input.setAttribute('aria-invalid',String(!!g.issues?.[i])));
    const count=g.partial.filter(Boolean).length;
    form.querySelector('[data-pp-save]').textContent='已存 '+count+'/3';
    status.hidden=issue<0;
    status.textContent=issue<0?'':'第 '+(issue+1)+' 条 · '+g.issues[issue];
  }
  const complete=()=>digits.length===3&&digits.every(Boolean);
  const firstBlank=()=>digits.includes(0)?digits.indexOf(0):digits.length;
  function aimAt(box){
    box.querySelectorAll('.pp-clues strong').forEach((n,i)=>{
      const text=String(digits[i]||'·');
      if(n.textContent!==text&&!RoomUI.reduced())
        n.animate?.([{transform:'translateY(-3px)',opacity:.65},{transform:'none',opacity:1}],{duration:150});
      n.textContent=text;
      n.parentNode.setAttribute('aria-pressed',String(aim===i));
      n.parentNode.classList.toggle('empty',aim<0&&firstBlank()===i);
    });
    box.querySelectorAll('[data-do=digit]').forEach(n=>{
      const included=digits.includes(+n.dataset.v);
      n.className=included?'teal':'sec';
      n.setAttribute('aria-pressed',String(included));
    });
    box.querySelector('[data-do=guess]').disabled=!complete();
    box.querySelector('[data-do=undo]').disabled=!digits.length&&!undoDigits.length;
    box.querySelector('[data-pp-aim]').textContent=aim<0?'点任一线索选号':'正在选 '+String.fromCharCode(65+aim);
  }
  function adjust(box,a,v){
    if(!latest?.game.can_guess)return;
    if(a==='target'){
      aim=aim===+v?-1:+v;aimAt(box);return;
    }
    const before=digits.slice();
    if(a==='undo')digits=undoDigits.pop()||digits.slice(0,-1);
    if(a==='borrow')digits=[...v].map(Number);
    if(a==='digit'){
      const d=+v,j=digits.indexOf(d);
      if(aim>=0){
        while(digits.length<=aim)digits.push(0);
        if(j>=0)digits[j]=digits[aim];
        digits[aim]=d;
      }else if(j>=0)digits[j]=0;
      else digits[Math.min(firstBlank(),2)]=d;
    }
    while(digits.at(-1)===0)digits.pop();
    const changed=before.join()!==digits.join();
    if(changed&&a!=='undo'){
      undoDigits.push(before);
      if(undoDigits.length>20)undoDigits.shift();
    }
    aim=-1;aimAt(box);
    if(changed)action('draft',{digits});
  }
  document.addEventListener('keydown',ev=>{
    const g=latest?.game;
    if(!g||ev.defaultPrevented||ev.repeat||ev.isComposing||ev.ctrlKey||ev.metaKey||ev.altKey||
         ev.target.closest?.('input,textarea,select,[contenteditable]')||
         !document.querySelector('#app:not([inert]) #game-stage:not([inert])'))return;
    if(g.phase==='fibvote'&&g.vote==null&&/^[a-m]$/i.test(ev.key)){
      const n=ev.key.toUpperCase().charCodeAt(0)-65;
      const item=document.querySelector(`.pp-options [data-do=vote][data-v="${n}"]:enabled`);
      if(item){
        ev.preventDefault();item.click();item.focus({preventScroll:true});
        item.scrollIntoView({block:'nearest',inline:'nearest'});
      }
      return;
    }
    if(!g.can_guess)return;
    const box=document.querySelector('.pp-encrypto');
    if(!box)return;
    const cmd=/^[1-4]$/.test(ev.key)?'digit':ev.key==='Backspace'?'undo':null;
    if(cmd){ev.preventDefault();adjust(box,cmd,ev.key)}
  });
  function refresh(box,s,previous){
    const g=s.game;
    if(!box)return false;
    if(g.phase==='encode'){
      if(g.writer===s.you)showDraft(box,g);
      return true;
    }
    // Preserve both native IME composition and the down/up pair of a touch
    // while other seats submit a draft, pick an answer or cast a vote.
    if(g.phase==='listen'&&g.can_guess===previous?.game?.can_guess){
      const list=box.querySelector('.pp-drafts');
      if(list){
        const value=peerDrafts(s);
        if(list.dataset.value!==value){list.innerHTML=value;list.dataset.value=value}
      }
      return true;
    }
    if(g.phase==='quip'||g.phase==='fibvote'){
      if(previous?.game?.vote!==g.vote||previous?.game?.mine!==g.mine)return false;
      box.querySelector('[data-pp-done]').textContent=g.done.length+' / '+s.players.length+' 人已'+(g.phase==='quip'?'作答':'投票');
      box.querySelector('progress').value=g.done.length;
      return true;
    }
    return false;
  }
  function render(el,s,h){
    const g=s.game,l=g.phase==='lobby';
    const same=g.serial&&g.serial===serial;
    const old=el.querySelector('.pp'),previous=latest;
    if(same){
      latest={...s,isHost:h};
      if(h===previous?.isHost&&refresh(old,s,previous))return;
    }else{
      if(serial&&g.serial&&!document.hidden){
        const cue={listen:'bell',fibvote:'vote',receipt:'reveal',
          encode:g.turn>1&&'turn',quip:g.turn>1&&'card'}[g.phase];
        if(cue)Hub.sfx(cue);
      }
      suspend();
      serial=g.serial;digits=g.drafts?.[s.you]?.slice()||[];
      if(g.phase==='quip')temp=g.serial;
      if(g.expires)interval=setInterval(tick,250);
    }
    latest={...s,isHost:h};
    if(g.mine!=null)memo('');
    const open=new Set([...(old?.querySelectorAll('details[open]')||[])].map(n=>n.dataset.index??n.className));
    const preserve=same&&old?.querySelector('form');
    el.innerHTML=l?lobby(s,h):s.game_id==='encrypto'?radio(s,h):fib(s,h);
    const box=el.querySelector('.pp');
    if(preserve)box.querySelector('form')?.replaceWith(preserve);
    if(!l){
      if(same)box.querySelectorAll('details').forEach(n=>n.open=open.has(n.dataset.index??n.className));
      box.dataset.limit={encode:g.options.fast?45:90,listen:g.options.fast?35:60,
                         fibvote:30,quip:60,receipt:s.game_id==='encrypto'?14:16}[g.phase]||'';
      if(!same&&box.animate&&!RoomUI.reduced())box.animate([{opacity:.65,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'});
      if(!same&&previous&&el.getBoundingClientRect().top<-70&&!document.querySelector('#modal-root>*')
         &&!document.activeElement?.closest('input,textarea'))el.scrollIntoView({block:'start',behavior:'instant'});
      if(g.can_guess)aimAt(box);
      if(g.phase==='fibvote')observeBallot(box);
      if(g.writer===s.you)showDraft(box,g);
      tick();
    }
    mask=hide=>{
      hidden=hide;clearTimeout(privacyTimer);
      const b=box.querySelector('.pp-shutter');
      if(!b)return;
      b.setAttribute('aria-expanded',String(!hide));
      b.firstElementChild.textContent=hide?'查看本队密词':'收起密词 · 20 秒后隐藏';
      b.querySelectorAll('.pp-words b').forEach((word,i)=>{word.lastChild.textContent=hide?'•••':g.words[i]});
      box.querySelectorAll('[data-key-slot]').forEach((key,i)=>key.textContent=hide?'?':g.answer[i]);
      if(!hide)privacyTimer=setTimeout(()=>mask?.(true),20000);
    };
    box.onclick=ev=>{
      const b=ev.target.closest('button[data-do]');if(!b||b.disabled)return;
      const {do:a,v}=b.dataset;
      if(a==='hide'){mask(!hidden);return}
      if(a==='print')return save(s);
      if(['digit','undo','borrow','target'].includes(a))return adjust(box,a,v);
      if(['rounds','fast','fresh','deck','finale'].includes(a)){
        const value=a==='deck'?v:['fast','fresh','finale'].includes(a)?!!+v:+v;
        send('set_options',{[a]:value});
      }
      else if(a==='guess'&&complete())action('guess',{digits});
      else if(a==='vote'){
        vote=+v;
        box.querySelectorAll('[data-do=vote]').forEach(n=>n.setAttribute('aria-pressed',String(n===b)));
        const preview=box.querySelector('.pp-choice-text');
        preview.textContent=preview.title=g.choices[vote].text;
        preview.hidden=false;
        const ok=box.querySelector('[data-do=confirm]');
        ok.disabled=false;ok.textContent='确认投给 '+String.fromCharCode(65+vote);
      }
      else if(a==='confirm'&&vote!=null)action('vote',{choice:vote});
      else if(a==='skip')action('lie',{skip:true});
      else action(a);
    };
    function remember(input){
      const form=input.form;
      if(form?.dataset.form==='lie')memo(input.value);
      if(form?.dataset.form!=='signal')return;
      clearTimeout(draftTimer);
      const stamp=g.serial;
      form.querySelector('[data-pp-save]').textContent='编辑中';
      draftTimer=setTimeout(()=>{
        if(stamp===serial&&form.isConnected)action('clue_draft',{clues:[...new FormData(form).values()]});
      },300);
    }
    box.oninput=ev=>{if(!ev.isComposing)remember(ev.target)};
    box.addEventListener('compositionend',ev=>remember(ev.target));
    box.onkeydown=ev=>{
      if(ev.key!=='Enter'||ev.isComposing||ev.keyCode===229)return;
      const input=ev.target;
      if(input.form?.dataset.form!=='signal')return;
      const next=input.closest('label').nextElementSibling?.querySelector('input');
      if(next){ev.preventDefault();next.focus()}
    };
    box.onsubmit=ev=>{
      ev.preventDefault();clearTimeout(draftTimer);
      const form=ev.target,entries=new FormData(form);
      if(form.dataset.form==='signal')action('signal',{clues:[...entries.values()]});
      else action('lie',{text:entries.get('text')});
    };
  }

  for(const id of ['encrypto','fibfinder'])
    GameRenderers[id]={render,cleanup:stop,onReconnect:cover};
})();
