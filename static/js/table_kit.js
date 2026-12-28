/* Local aids for a seat. Result tables accept only rows the whole room can see. */
window.TableKit=(()=>{
  'use strict';
  const H=Hub;
  const helpRule='托管或直接照用电脑提示超过一半决策时，不记个人胜利和房间加分。';
  let noticeDeal;
  function assistNotice(g){
    if(noticeDeal===g.deal)return;
    noticeDeal=g.deal;
    H.toast(helpRule,4300);
  }
  function delegate(g){
    if(!g.auto)assistNotice(g);
    H.sendAction('desk_auto',{on:!g.auto});
  }
  const assisted=(g,i)=>!!g.winner?.assisted?.includes(g.seats[i]);
  // A six-character cut loses the final letter of short names like "Nova AI".
  // Match the available width in East Asian cells and compact Latin letters.
  function compactName(value){
    let used=0,label='';
    for(const ch of value){
      used+=ch.codePointAt(0)<128 ? 1 : 2;
      if(used>12)break;
      label+=ch;
    }
    return H.esc(label.trimEnd());
  }
  const markerFor=(g,i)=>assisted(g,i)?' · 辅助':'';
  const helpResult=g=>g.winner?.assisted?.length
    ?'<p class="sheet-note">辅助席保留桌面成绩，不记个人胜利和房间加分。扣分照常。</p>':'';
  const load=(key,def=false)=>{try{const raw=localStorage.getItem('table:'+key);return raw==null?def:raw==='1'}catch{return def}};
  const save=(key,value)=>{try{localStorage.setItem('table:'+key,value?'1':'0')}catch{}};
  function record({key,title,frame,detail,columns,rows,accent='#72edce',label}) {
    if(!rows.length)return;
    const {text,block,dot}=HallPrints;
    const safe=rows.map((p,i)=>({...p,num:p.num||i+1}));
    const name=(p,show)=>show?p.name:p.num+' 号';
    const info=show=>({label,frame,detail,result:typeof title==='function'?title(safe.map(p=>name(p,show))):title});
    const draw=(c,w,h,show)=>{
      if(safe.length<4){
        const rh=(h-12)/safe.length,col=(w-28)/columns.length;
        safe.forEach((p,i)=>{
          const y=6+rh*i,r=rh-10;
          block(c,4,y,w-8,r,15,p.win?'#154043':'#142741',p.win?accent+'a8':'#4d6887');
          const ink=p.win?accent:'#bedaff',ay=y+r*.23;
          block(c,18,ay-14,30,28,9,ink);
          text(c,String(p.num),33,ay,16,840,'#10253d','center');
          text(c,show?p.name:'玩家 '+p.num,60,ay,20,740,'#f2f7ff','left',w-169);
          if(p.win){
            block(c,w-94,ay-13,70,26,11,'#ffdc97');
            text(c,'获胜',w-59,ay,15,810,'#4e341e','center');
          }
          block(c,20,y+r*.43,w-40,1,0,'#a8dad838');
          columns.forEach((k,j)=>{
            const t=String(p.cells[j]),cx=14+col*(j+.5);
            text(c,k,cx,y+r*.58,14,650,'#bad0e6','center',col-4);
            text(c,t,cx,y+r*.80,r>130?27:22,800,t.startsWith('-')?'#ffb199':ink,'center',col-5);
          });
        });
        return;
      }
      const count=columns.length, gap=(w-148)/count, x=k=>140+gap*(k+.5);
      const row=Math.min(61,(h-45)/safe.length);
      const top=35+Math.max(0,(h-44-row*safe.length)/2);
      text(c,'玩家',18,top-19,15,680,'#acbdd9');
      columns.forEach((name,i)=>text(c,name,x(i),top-19,14,650,'#aec5df','center',gap-4));
      c.font='14px system-ui';
      safe.forEach((p,i)=>{
        const y=top+row*i,middle=y+row/2;
        block(c,3,y+2,w-6,row-4,8,p.win?'#17474a':i%2?'#1a2940':'#16263e',p.win?'#5fe2c9bb':null);
        dot(c,20,middle,5,p.color||'#a5c9ff');
        text(c,name(p,show),35,middle,16,680,p.win?accent:'#d9e8fa','left',108);
        p.cells.forEach((v,k)=>{
          const tone=String(v).startsWith('-')?'#ffa88d':p.win&&k===count-1?'#ffdf9c':'#e1f3ff';
          text(c,String(v),x(k),middle,k===count-1?17:15,k===count-1?790:610,tone,'center',gap-4);
        });
      });
    };
    HallPrints.open({key,draw,info,accent});
  }

  // A hold or a horizontal exploration gesture previews a card. Swiping a
  // scrolled hand vertically never plays one. No document-level event handlers.
  function peek(hand,selector,render){
    let press,shown,box,lastTap=0,timer;
    function close(){
      clearTimeout(timer);press=null;shown=null;
      box?.remove();box=null;
    }
    const show=target=>{
      if(!press||!hand.isConnected)return close();
      press.preview=true;
      if(shown===target)return;
      shown=target;
      if(!target||!hand.contains(target)){box?.remove();box=null;return}
      if(!box){
        box=document.createElement('aside');box.className='hand-lens';
        box.setAttribute('aria-hidden','true');document.body.append(box);
      }
      box.innerHTML=render(target);
      const b=target.getBoundingClientRect(),a=box.getBoundingClientRect();
      const x=Math.max(8,Math.min(innerWidth-a.width-8,b.left+(b.width-a.width)/2));
      const y=b.top-a.height-17;
      box.style.left=x+'px';
      box.style.top=(y>5?y:Math.min(innerHeight-a.height-7,b.bottom+16))+'px';
    };
    hand.oncontextmenu=e=>e.preventDefault();
    hand.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return;
      close();lastTap=0;
      const b=e.target.closest(selector);if(!b)return;
      press={id:e.pointerId,x:e.clientX,y:e.clientY,preview:false};
      timer=setTimeout(()=>show(b),285);
    };
    hand.onpointermove=e=>{
      if(!press||e.pointerId!==press.id)return;
      if(!press.preview){
        const dx=e.clientX-press.x,dy=e.clientY-press.y;
        if(dx*dx+dy*dy<64)return;
        clearTimeout(timer);
        if(Math.abs(dy)>Math.abs(dx)){press.preview=true;return}
      }
      show(document.elementFromPoint(e.clientX,e.clientY)?.closest(selector));
    };
    hand.onpointercancel=hand.onpointerup=hand.onpointerleave=e=>{
      if(!press||e.pointerId!==press.id)return;
      if(press.preview)lastTap=performance.now();
      close();
    };
    hand.addEventListener('click',e=>{
      if(e.detail&&lastTap&&performance.now()-lastTap<550){
        e.preventDefault();e.stopImmediatePropagation();
      }
    },true);
    return close;
  }
  // Small suits are paths rather than emoji. Cache the 54 pieces of artwork,
  // never the selected state or hand to which a card belongs.
  const suitCodes=['♠','♥','♣','♦'];
  const pips=[
    'M12 1Q10 4 5 8C-5 16 5 24 11 17L8 23H16L13 17C19 24 29 16 19 8Q14 4 12 1',
    'M12 22Q2 14 1.5 8C1 1 9 0 12 6C15 0 23 1 22.5 8Q22 14 12 22',
    'M10 17C4 23-2 16 2 11Q4 9 8 10C3 2 14-2 17 4Q19 7 16 10C25 7 26 18 20 19Q17 20 14 17L17 23H7Z',
    'M12 0Q17 8 22 12Q16 18 12 24Q8 18 2 12Q7 8 12 0'
  ];
  const art=new Map();
  function paper(rank,suit,largeIndex=false){
    const index=suitCodes.includes(suit)?suitCodes.indexOf(suit):'SHCD'.indexOf(suit);
    const joker=rank==='大'||rank==='小',red=index===1||index===3||rank==='大';
    const back=rank==='?'||(!joker&&(!/^(10|[2-9JQKA])$/.test(rank)||index<0||index>3));
    const key=back?'?':String(rank)+index+(largeIndex?'b':'s');
    if(art.has(key))return art.get(key);
    const gold='#dfa358', navy='#152e4c', plum='#b32649', ink=red?plum:navy;
    const pip=(x,y,size,flip=false)=>`<path transform="translate(${x} ${y}) rotate(${flip?180:0}) scale(${size/24}) translate(-12 -12)" d="${pips[index]||pips[0]}"/>`;
    const twice=body=>body+'<g transform="rotate(180 50 70)">'+body+'</g>';
    const a=largeIndex?20:16;
    const corner=joker?`<g font-size="30" font-weight="900" text-anchor="middle"><text x="19" y="30">${rank}</text><text x="19" y="61">王</text></g>`:
      `<text x="${a}" y="${largeIndex?34:29}" font-family="Arial, sans-serif" text-anchor="middle" font-size="${largeIndex?(rank==='10'?30:36):rank==='10'?23:28}" font-weight="900">${rank}</text>`+pip(a,largeIndex?52:43,largeIndex?25:20);
    let body='';
    if(back){
      const loop=i=>`<ellipse rx="${14+i*.46}" ry="${30+i*.56}" transform="rotate(${i*11.25})"/>`;
      body=`<rect x="2" y="2" width="96" height="136" rx="11" fill="#182f51"/>
        <g fill="none" stroke="#ffda98"><rect x="8" y="8" width="84" height="124" rx="7" stroke-width="1.5"/>
        <path d="M50 11 90 70 50 129 10 70Z"/><path d="M13 15H87V125H13Z" stroke-dasharray="1 4"/>
        <g transform="translate(50 70)" stroke="#a9ecdf" stroke-width="1.2">${Array.from({length:16},(_,i)=>loop(i)).join('')}</g></g>
        <circle cx="50" cy="70" r="19" fill="#1e5063" stroke="#ffda98" stroke-width="2"/>
        <path fill="#ffdd95" d="m50 54 4 12 12 4-12 4-4 12-4-12-12-4 12-4Z"/>`;
    }else if(joker){
      body=`<g transform="translate(50 70) rotate(-28) scale(${largeIndex?.66:.87})">
        <path d="M-23-2Q-29-48-37-40Q-18-46-6-25Q-8-44 7-48Q1-40 12-26Q27-39 40-30Q24-25 23-2Z" fill="${ink}"/>
        <path d="M-6-25Q-8-44 7-48Q1-40 12-26L10 0H-8Z" fill="${gold}"/>
        <g fill="#ffcc62" stroke="#995320"><circle cx="-36" cy="-40" r="4"/><circle cx="7" cy="-48" r="4"/><circle cx="40" cy="-30" r="4"/></g>
        <path d="M-25-4L-20 18 0 33 20 18 25-4Q0-17-25-4" fill="#fff5dc" stroke="${ink}" stroke-width="3"/>
        <path d="M-17-1L-5 4Q-17 11-17-1M17-1 5 4Q17 11 17-1M-12 14Q0 17 12 14Q0 30-12 14"/>
        <circle cy="9" r="4" fill="#db3954"/></g>`;
    }else if(['J','Q','K'].includes(rank)){
      const crown=rank==='K'?'M-17-17 -22-37 -10-31 0-43 10-31 22-37 17-17Z':
        rank==='Q'?'M-19-18 -21-33 -12-27 -8-36 0-29 8-36 12-27 21-33 19-18Z':
        'M-19-16Q-25-31-12-34L9-37Q29-35 16-16Z';
      body=`<g transform="translate(50 72) scale(${largeIndex?.68:.87})">
        <path d="M-22-24Q0-38 22-24L23 11 33 25 0 45-33 25-23 11Z"/>
        <path d="M-16 11Q-27 14-29 24L0 39 29 24Q27 14 16 11Z" fill="${red?navy:plum}" stroke="${gold}" stroke-width="2"/>
        <path d="M-15 10 0 26 15 10 21 14 0 33-21 14Z" fill="#ffd276"/>
        <path d="M-18-6 -22-26 -9-19Q0-23 9-19L22-26 18-6Q18 13 0 14Q-18 13-18-6Z" fill="#ffebc5"/>
        <path d="${crown}" fill="${gold}" stroke="#a55f24" stroke-width="1.2"/>
        <path d="M-15-21H15" stroke="#fff5ac" stroke-width="3"/>
        <path d="M0-32 4-27 0-23-4-27Z"/>
        <path d="M-12-9Q-7-15-4-9M4-9Q7-15 12-9M-6 2Q-2 5 0 1Q2 5 6 2" stroke="${navy}" stroke-width="2.8" fill="none"/>
        <path d="M-4-4H4L0 1Z"/>
        ${rank==='K'?'<path d="M-13 5Q0 13 13 5L8 14 0 18-8 14Z"/>':rank==='Q'?'<circle fill="#ffcc55" cx="-18" cy="6" r="4"/><circle fill="#ffcc55" cx="18" cy="6" r="4"/>':''}
        <circle cy="28" r="10" fill="white" stroke="${gold}" stroke-width="2"/>${pip(0,28,14)}</g>`;
    }else if(rank==='A'){
      body=`<path fill="none" stroke="${gold}" stroke-width="2" d="M50 25L78 70 50 115 22 70Z"/>${pip(50,70,largeIndex?47:56)}`;
    }else{
      const n=Number(rank),rows=n<=3?[35,105]:n<=5?[28,112]:n<=8?[27,70,113]:[25,55,85,115];
      const xs=n<=3?[50]:largeIndex?[44,62]:[40,60];
      const size=n<=3?23:largeIndex?14:n<6?18:16;
      const extra=({3:[70],5:[70],7:[48],8:[48,92],9:[70],10:[40,100]})[n]||[];
      body=rows.map(y=>xs.map(x=>pip(x,y,size,y>70)).join('')).join('')+extra.map(y=>pip(50,y,size,y>70)).join('');
      if(largeIndex)body=`<g transform="translate(50 70) scale(.82 .74) translate(-${n>3?53:50} -70)">${body}</g>`;
    }
    const label=back?'盖牌':joker?rank+'王':['黑桃','红心','梅花','方块'][index]+rank;
    const card=`<svg class="paper-art" viewBox="0 0 100 140" fill="${ink}" role="img" aria-label="${label}">
      ${back?'':twice(corner)}${body}</svg>`;
    art.set(key,card);
    return card;
  }
  const tone = ['#ffc275','#91dafa','#ffaac2','#b8a0ff','#78e3ca','#ffc787','#92b8ff','#c4ec8a','#ff9991'];
  function portrait(i) {
    const kind = i%3;
    const ears = [
      'M9 22L7 5Q16 6 22 15H27Q35 6 41 5L39 22',
      'M10 26C-3 7 15 1 21 16H27C33 1 51 7 38 26',
      'M13 22C2 -5 22 -5 21 15H27C26 -5 46 -5 35 22'
    ][kind];
    const eyes = i%4===1?'<path d="M13 28q3-6 6 0m10 0q3-6 6 0" fill="none" stroke="#1a1e39" stroke-width="2.6" stroke-linecap="round"/>':
      '<g fill="#1a1e39"><ellipse cx="16" cy="26" rx="2.4" ry="3.4"/><ellipse cx="32" cy="26" rx="2.4" ry="3.4"/></g><path fill="white" d="M15 24h1.7v1.7H15zm16 0h1.7v1.7H31z"/>';
    return `<svg viewBox="0 0 48 48" class="deck-portrait" aria-hidden="true">
      <g fill="${tone[i%9]}"><path d="${ears}"/><path d="M4 26Q5 10 24 11Q43 10 44 26Q48 44 24 44Q0 44 4 26"/></g>
      ${kind===0?'<path d="M6 30Q15 25 24 34Q33 25 42 30Q41 42 24 42Q7 42 6 30" fill="#fff6e0"/>':'<ellipse cx="24" cy="34" rx="9" ry="6.5" fill="#fff6e0"/>'}
      <path d="M10 32h4m20 0h4" stroke="#ef7a77" stroke-width="3" stroke-linecap="round" opacity=".7"/>
      ${eyes}<path d="M21 31Q24 29 27 31L24 34Z" fill="#393253"/>
      <path d="M20 35Q22 37 24 34Q26 37 28 35" stroke="#312643" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    </svg>`;
  }

  // Advice is a list of validated candidates, not an autoplay. Only the
  // landlord rules allow exchanging suits of equal rank without revalidation.
  function matchMoves(hand,choices,picked,byRank=false){
    const cards=new Map(hand.map(c=>[c.id,c]));
    const seen=new Set(),list=[];
    // Landlord ranks are interchangeable. Double-deck games can supply a
    // stricter predicate to keep suits or wildcards when replacing a twin.
    const same=typeof byRank==='function'?byRank:(a,b)=>a.rank===b.rank;
    if([...picked].some(id=>!cards.has(id)))return list;
    for(const option of choices){
      if(!option?.length||option.length<picked.size||option.some(id=>!cards.has(id)))continue;
      const candidate=option.slice(),reserved=new Set();
      let ok=true;
      for(const id of picked){
        const at=candidate.includes(id)?candidate.indexOf(id):byRank?
          candidate.findIndex(n=>!reserved.has(n)&&!picked.has(n)&&same(cards.get(n),cards.get(id))):-1;
        if(at===-1){ok=false;break}
        reserved.add(id);
        candidate[at]=id;
      }
      if(!ok)continue;
      const key=candidate.slice().sort((a,b)=>a-b).join(',');
      if(!seen.has(key)){seen.add(key);list.push(candidate)}
    }
    return list;
  }

  // The order here is the rendered order, including manual sort and a second
  // row. Reversing Shift+Arrow replays the range over the original selection.
  function rackKeys(){
    let range;
    const reset=()=>{range=null};
    const id=b=>Number(b.dataset.card??b.dataset.id);
    function move(e,list,picked,select){
      const current=e.target.closest('[data-card],[data-id]'),from=list.indexOf(current);
      if(from<0)return;
      const max=list.length-1;
      let to={ArrowLeft:Math.max(0,from-1),ArrowRight:Math.min(max,from+1),Home:0,End:max}[e.key];
      if(e.key==='ArrowUp'||e.key==='ArrowDown'){
        const row=current.parentElement,other=e.key==='ArrowUp'?row.previousElementSibling:row.nextElementSibling;
        const targets=list.filter(b=>b.parentElement===other);
        if(!targets.length)return;
        const x=b=>b.getBoundingClientRect().left;
        const distance=b=>Math.abs(x(b)-x(current));
        to=list.indexOf(targets.reduce((a,b)=>distance(a)<=distance(b)?a:b));
      }
      if(to==null){if(e.key!=='Shift')reset();return}
      e.preventDefault();
      list[to].focus({preventScroll:true});
      if(!e.shiftKey||!select){reset();return}
      if(!range||range.last!==id(current)||range.order!==list.map(id).join(',')){
        range={from,order:list.map(id).join(','),base:new Set(picked)};
      }
      range.last=id(list[to]);
      const next=new Set(range.base);
      for(let j=Math.min(range.from,to);j<=Math.max(range.from,to);j++)next.add(id(list[j]));
      select(next);
    }
    function remember(host){
      const b=document.activeElement;
      if(!host?.contains(b)||!b.matches('[data-card],[data-id]')||b.closest('[inert]'))return;
      const key=b.dataset.card!=null?'card':'id',value=id(b);
      return ()=>{
        if(!host.isConnected||host.closest('[inert]')||document.activeElement!==document.body)return;
        host.querySelector(`[data-${key}="${value}"]`)?.focus({preventScroll:true});
      };
    }
    return {reset,move,remember};
  }

  // Keep the public journal live under a modal. The return control stays in
  // place, including focus, and a reader partway down keeps the same row.
  let sheet;
  function liveSheet(kind,title,paint,g){
    const dialog=RoomUI.open(kind+' table-live',title,`<h3>${H.esc(title)}</h3>
      <button type="button" class="sec" data-journal-back aria-live="polite"></button>
      <div data-journal-body></div>`,()=>{sheet=null});
    const back=dialog.querySelector('[data-journal-back]');
    back.onclick=()=>H.closeModal();
    sheet={dialog,back,body:dialog.querySelector('[data-journal-body]'),paint,deal:g.deal};
    syncSheet(g);
    return dialog;
  }
  function syncSheet(g){
    if(!sheet)return;
    const {dialog,back,body,paint,deal}=sheet;
    if(!dialog.isConnected){sheet=null;return}
    if(g.deal!==deal||!g.desk){H.closeModal();return}
    const active=g.phase==='playing'&&g.desk.active&&!g.auto;
    const stamp=[g.serial,g.auto,g.phase,active].join('/');
    if(sheet.stamp===stamp)return;
    sheet.stamp=stamp;
    const label=g.phase==='ended'?'本盘结束 · 查看结算':active?'轮到你了 · 返回牌桌':'实时更新 · 返回牌桌';
    if(back.textContent!==label)back.textContent=label;
    back.className=active?'gold':'sec';
    window.ArcadeLang?.refresh?.(back);
    const old=dialog.scrollTop,edge=back.getBoundingClientRect().bottom;
    const anchor=old>6&&[...body.querySelectorAll('[data-keep]')].find(el=>el.getBoundingClientRect().bottom>edge);
    const top=anchor&&anchor.getBoundingClientRect().top;
    const details=body.querySelector('details');
    const expanded=details?.open,focused=details?.contains(document.activeElement);
    body.innerHTML=paint(g,g.desk);
    // Measure only the final translated rows so a new play never scrolls
    // a reader away from the entry they are reviewing.
    window.ArcadeLang?.refresh?.(body);
    const updated=body.querySelector('details');
    if(expanded&&updated)updated.open=true;
    if(focused)updated?.querySelector('summary')?.focus({preventScroll:true});
    if(anchor){
      const row=[...body.querySelectorAll('[data-keep]')].find(el=>el.dataset.keep===anchor.dataset.keep);
      if(row)dialog.scrollTop+=row.getBoundingClientRect().top-top;
    }
  }
  const ranks=['','','2','3','4','5','6','7','8','9','10','J','Q','K','A','2','小','大'];
  function logCards(g,kindNames){
    return liveSheet('table-journal','最近出牌',next=>{
      const entries=(next.plays||[]).slice().reverse();
      const rows=entries.map(({seat,kind,cards},index)=>{
        const name=H.esc(next.names[seat]),type=H.esc(kind==='pass'?'不出':kindNames?.[kind]||'出牌');
        return `<li data-keep="${next.serial-index}"><header><b>${name}</b><span>${type}</span></header>
          ${cards.length?'<div>'+cards.map(([r,s])=>`<i>${paper(ranks[r],s)}</i>`).join('')+'</div>':''}</li>`;
      });
      return `<p class="sheet-note">本局最近 16 次已公开的出牌或不出，最新的在上方。</p>
        ${rows.length?`<ol>${rows.join('')}</ol>`:'<p class="sheet-note">还没有人出牌。</p>'}`;
    },g);
  }

  function marker(){
    let node;
    function open(target,art,title,note=''){
      if(!target?.isConnected)return close();
      if(!node){
        node=document.createElement('aside');node.className='card-cursor';
        node.setAttribute('aria-hidden','true');
        document.body.append(node);
      }
      node.innerHTML=`<div>${art}</div><b>${H.esc(title)}</b>${note?`<small>${H.esc(note)}</small>`:''}`;
      const a=node.getBoundingClientRect(),b=target.getBoundingClientRect();
      const x=b.left+(b.width-a.width)/2;
      node.style.left=Math.max(4,Math.min(innerWidth-a.width-4,x))+'px';
      node.style.top=Math.max(4,b.top-a.height-20)+'px';
    }
    function close(){node?.remove();node=null}
    return {open,close};
  }
  function burst(parent,stars=false){
    if(!parent||RoomUI.reduced()||!parent.animate)return;
    const layer=document.createElement('span');
    layer.className='card-burst';
    layer.setAttribute('aria-hidden','true');
    parent.append(layer);
    const n=stars?24:10;
    for(let i=0;i<n;i++){
      const p=document.createElement('i');
      p.style.background=['#ffedaf','#ffba6a','#a0ffe7','#fffbe7'][i%4];
      if(stars&&i%3===0)p.className='spark-star';
      layer.append(p);
      const a=i*Math.PI*2/n,d=(stars?94:53)+i*37%40;
      const vector=u=>`translate(${Math.cos(a)*d*u}px,${Math.sin(a)*d*u*.72}px) rotate(${i*18+u*90}deg) scale(${1.4-u})`;
      p.animate([{transform:vector(.35),opacity:0},{opacity:1,offset:.24},
        {transform:vector(1),opacity:0}],{duration:stars?580:430,delay:i*17%80,fill:'both',easing:'ease-out'});
    }
    const a=layer.animate([{opacity:1},{opacity:1}],{duration:700});
    a.onfinish=a.oncancel=()=>layer.remove();
  }
  return {record,peek,save,load,paper,pips,portrait,tone,matchMoves,rackKeys,liveSheet,syncSheet,logCards,marker,burst,
    delegate,assistNotice,assisted,markerFor,helpRule,helpResult,compactName};
})();
