(()=>{
  'use strict';
  const {H,esc,cue,reducedMotion,setText,editing,stopArcade,setCleanup,isTouchDevice,touchToggleBtnHtml,makeFx,bindHoldButton,presentReport}=ArcadeKit;

  const T_PALETTE = [
    null,
    { fill: '#22d3ee', hi: '#a5f3fc', lo: '#0891b2' }, // I
    { fill: '#facc15', hi: '#fef08a', lo: '#ca8a04' }, // O
    { fill: '#a855f7', hi: '#e9d5ff', lo: '#7e22ce' }, // T
    { fill: '#22c55e', hi: '#bbf7d0', lo: '#15803d' }, // S
    { fill: '#ef4444', hi: '#fecaca', lo: '#b91c1c' }, // Z
    { fill: '#3b82f6', hi: '#bfdbfe', lo: '#1d4ed8' }, // J
    { fill: '#f97316', hi: '#fed7aa', lo: '#c2410c' }, // L
    { fill: '#64748b', hi: '#94a3b8', lo: '#334155' }, // Garbage
  ];
  const B=window.BlockInput;
  const modes={classic:'经典消行',sprint:'消行竞速',dig:'深层挖掘'};
  const colors=['#fff','#78e9ff','#ffe376','#d5beff','#5afabd','#ff979c','#84b9ff','#ffbc79','#bacfe0'];
  const tape=ArcadeKit.recorder(8000,54);
  let active=null,round='';
  const timeText=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');

  const blocks = new Map();
  function drawBevelCell(ctx, x, y, s, colorIdx, alpha = 1) {
    const pal = T_PALETTE[colorIdx];
    if (!pal) return;
    const key = s*100 + colorIdx;
    let tile = blocks.get(key);
    if (!tile) {
      tile = document.createElement('canvas');
      tile.width = tile.height = s*2;
      const c = tile.getContext('2d');
      c.scale(2,2);
      c.fillStyle = pal.lo;
      c.beginPath(); c.roundRect(.7,.7,s-1.4,s-1.4,s*.18); c.fill();
      const shine = c.createLinearGradient(0,0,s*.7,s);
      shine.addColorStop(0,pal.hi); shine.addColorStop(.35,pal.fill); shine.addColorStop(1,pal.lo);
      c.fillStyle = shine;
      c.beginPath(); c.roundRect(1.3,1.1,s-2.6,s-3.5,s*.16); c.fill();
      c.lineWidth = .9; c.strokeStyle = pal.hi; c.stroke();
      c.fillStyle = '#ffffff78';
      c.beginPath(); c.roundRect(3.3,3,s*.44,1.6,.8); c.fill();
      blocks.set(key,tile);
    }
    ctx.save(); ctx.globalAlpha *= alpha; ctx.drawImage(tile,x,y,s,s); ctx.restore();
  }

  function choice(name,label,items,o,h){
    return `<div class="ax-option"><strong>${label}</strong>${items.map(([value,title])=>
      `<button class="sec sm" data-choice="${name}-${value}" aria-pressed="${value===o[name]}" ${h?'':'disabled'}>${title}</button>`).join('')}</div>`;
  }
  function lobby(el,S,host){
    const o=S.game.options;
    const note={
      classic:'自己玩就挑战最高分。多人时连续消行可反击，点对手棋盘锁定目标，留到最后获胜。',
      sprint:'用相同的一串方块比速度。没有相互攻击，谁先消够行数谁赢。',
      dig:'石层每两行有一道通道。沿缺口开挖，先把所有灰色石块清掉。',
    };
    const extra=`<div class="bl-setup"><div class="bl-picks">${Object.entries(modes).map(([id,title],i)=>
      `<button class="sec" data-arcade-mode="${id}" aria-pressed="${o.mode===id}" ${host?'':'disabled'}>
       <canvas width="176" height="96" aria-hidden="true"></canvas>${title}</button>`).join('')}</div>
      <p class="ax-description">${note[o.mode]}</p>
      ${o.mode==='dig'?choice('layers','石层',[6,10,14].map(n=>[n,n+' 层']),o,host):
        o.mode==='sprint'?choice('lines','目标',[10,20,40].map(n=>[n,n+' 行']),o,host):''}
      ${choice('queue','序列',[['shuffle','随机'],['today','今日同题']],o,host)}
      ${S.players.some(p=>p.is_ai)?choice('level','电脑',[['easy','轻松'],['club','标准'],['pro','挑战']],o,host):''}
      <p class="bl-note">${o.queue==='today'?'每天北京时间 0 点更换方块顺序和石层缺口。':'每轮重新洗牌。每 7 块包含所有形状。'}${S.players.length>1?'多人限时 5 分钟。':''}</p></div>`;
    el.innerHTML=H.renderLobbyPanel('俄罗斯方块','轻点棋盘顺时针转，拖动调整位置。选好落点后再按「落底」。',extra,host,S);
    const pics=[['000000','444070','244777','226666'],['000000','101010','101010','101010'],['002200','002200','880888','880888']];
    el.querySelectorAll('.bl-picks canvas').forEach((cv,i)=>{
      const c=cv.getContext('2d');
      c.scale(2,2);c.translate(11,0);
      let tiles=pics[i];
      if(i===1){
        for(let b=0;b<3;b++){
          c.fillStyle=['#baa1ff','#67e6ff','#70f3bf'][b];c.beginPath();
          c.moveTo(b*23+13,7);c.lineTo(b*23+5,19);c.lineTo(b*23+21,19);c.fill();
          for(let j=b===1?0:1;j<3;j++)drawBevelCell(c,b*23+7,21+8*j,8,[3,1,4][b]);
        }
      }else tiles.forEach((row,y)=>[...row].forEach((v,x)=>drawBevelCell(c,x*11,y*11,11,+v)));
      if(!i){c.fillStyle='#ffd376';c.fillRect(-4,32,74,2)}
    });
    for(const btn of el.querySelectorAll('.bl-setup button')){
      btn.onclick=()=>{
        if(btn.dataset.arcadeMode)H.sendAction('set_options',{mode:btn.dataset.arcadeMode});
        else{
          const [key,value]=btn.dataset.choice.split('-');
          H.sendAction('set_options',{[key]:Number(value)||value});
        }
      };
    }
  }
  function preview(canvas,series){
    const key=series.join(',');
    if(canvas.dataset.stack===key)return;
    canvas.dataset.stack=key;
    const c=canvas.getContext('2d');
    c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,84,canvas.height/2);
    if(!series[0]){
      c.fillStyle='#abc1d9';c.font='600 14px system-ui';c.textAlign='center';c.fillText('空',42,32);
      return;
    }
    series.forEach((type,i)=>{
      const shape=B.shapes[type];
      const piece=shape.turns[0],cell=i===0?17:14;
      const x=42-shape.n*cell/2,y=i*50+25-(type==='I'?1.5:1)*cell;
      for(const [u,v] of piece)drawBevelCell(c,x+u*cell,y+v*cell,cell,shape.color);
    });
  }
  const u=26;
  function backdrop(){
    const bg=document.createElement('canvas');
    bg.width=520;bg.height=1040;
    const c=bg.getContext('2d');c.scale(2,2);
    const sky=c.createLinearGradient(0,0,85,520);
    sky.addColorStop(0,'#1b3154');sky.addColorStop(.27,'#12223f');sky.addColorStop(.75,'#0a142a');sky.addColorStop(1,'#101e36');
    c.fillStyle=sky;c.fillRect(0,0,260,520);
    c.fillStyle='#879beb0b';
    for(let x=0;x<10;x+=2)c.fillRect(x*u,0,u,520);
    c.lineWidth=.6;c.strokeStyle='#9cbbfc25';
    c.beginPath();
    for(let j=1;j<20;j++){
      if(j<10){c.moveTo(j*u,0);c.lineTo(j*u,520)}
      c.moveTo(0,j*u);c.lineTo(260,j*u);
    }
    c.stroke();
    c.fillStyle='#c4e3ff55';
    for(let x=1;x<10;x++)for(let j=1;j<20;j++)c.fillRect(x*u-.7,j*u-.7,1.4,1.4);
    return bg;
  }
  let bg;
  function draw(c,s,still=false,overlay=''){
    bg ||= backdrop();
    c.drawImage(bg,0,0,260,520);
    if(s.grid.slice(0,40).some(Boolean)){
      const warning=c.createLinearGradient(0,0,0,127);
      warning.addColorStop(0,'#fb215640');warning.addColorStop(1,'#fb215600');
      c.fillStyle=warning;c.fillRect(0,0,260,127);
    }
    for(let i=0;i<200;i++)if(s.grid[i]){
      const x=i%10*u,y=Math.floor(i/10)*u;
      drawBevelCell(c,x,y,u,s.grid[i]);
      if(s.grid[i]===8){
        c.strokeStyle='#1a365162';c.lineWidth=2.5;c.beginPath();c.moveTo(x+4,y+16);c.lineTo(x+15,y+5);
        c.moveTo(x+10,y+21);c.lineTo(x+21,y+10);c.stroke();
      }
    }
    if(!s.dead&&s.cur&&!still){
      const p=s.cur,y=B.landing(s.grid,p),id=B.shapes[p.type].color,color=colors[id];
      const pts=B.points(p);
      if(y>p.y){
        const xs=new Set(pts.map(a=>a[0]));
        const x0=(p.x+Math.min(...xs))*u,x1=(p.x+1+Math.max(...xs))*u;
        c.fillStyle=color+'0c';
        c.fillRect(x0,(p.y+1)*u,x1-x0,(y-p.y)*u);
        c.fillStyle=color+'33';c.strokeStyle=color+'d9';c.lineWidth=1.55;
        for(const [a,b] of pts){
          const x=(a+p.x)*u,v=(b+y)*u;
          c.beginPath();c.roundRect(x+1.6,v+1.6,u-3.2,u-3.2,4);c.fill();c.stroke();
        }
      }
      c.save();c.shadowColor=color+'b0';c.shadowBlur=14;
      for(const [a,b] of pts)drawBevelCell(c,(a+p.x)*u,(b+p.y)*u,u,id);
      c.restore();
      if(y===p.y){
        c.fillStyle='#ffffffbe';
        for(const [a,b] of pts)if(!pts.some(([m,n])=>m===a&&n===b+1))c.fillRect((a+p.x)*u+2,(b+p.y+1)*u-3,u-4,2.6);
      }
    }
    if(overlay){
      c.save();
      c.fillStyle='#071225ad';c.fillRect(0,0,260,520);
      c.fillStyle='#0c1c34f7';c.beginPath();c.roundRect(18,205,224,110,14);c.fill();
      c.strokeStyle='#7ad4ee53';c.lineWidth=1;c.stroke();c.textAlign='center';
      c.font='800 22px system-ui';c.fillStyle='#9ff8e5';c.fillText(overlay,130,253);
      c.font='14px system-ui';c.fillStyle='#c4d9fc';
      c.fillText(s.dead?'可以在右侧查看其他玩家':'点这里或按 P 继续',130,282);
      c.restore();
    }
  }
  function mini(cv,p){
    if(cv.dataset.rev===String(p.stats.rev))return;
    cv.dataset.rev=String(p.stats.rev);
    const c=cv.getContext('2d');
    c.fillStyle='#071226';c.fillRect(0,0,100,200);
    function tile(x,y,col){
      c.fillStyle=T_PALETTE[col].fill;c.fillRect(x*10,y*10,9,9);
    }
    for(let i=0;i<200;i++)if(+p.grid[i])tile(i%10,Math.floor(i/10),+p.grid[i]);
    if(p.alive){
      const t=p.stats.cur;
      for(const [x,y] of B.points(t))tile(t.x+x,t.y+y,B.shapes[t.type].color);
    }
  }

  const controls=[
    ['left','L','左移','←'],['down','D','软降','↓'],['right','R','右移','→'],
    ['ccw','CC','逆时针旋转','↶'],['cw','CW','顺时针旋转','↷'],
    ['hold','H','暂存','暂存'],['drop','P','落底','落底'],
  ];
  const keyboard={ArrowLeft:'L',ArrowRight:'R',ArrowDown:'D',ArrowUp:'CW',KeyA:'L',KeyD:'R',KeyS:'D',KeyW:'CW',
    KeyZ:'CC',KeyX:'CW',Space:'P',KeyC:'H',ShiftLeft:'H',ShiftRight:'H'};
  function symbol(op,label){
    const paths={
      CW:'M20 11a8 8 0 1 0-2.5 7 M20 4v7h-7',
      CC:'M4 11a8 8 0 1 1 2.5 7 M4 4v7h7',
      L:'M20 12H4m7-7-7 7 7 7',R:'M4 12h16m-7-7 7 7-7 7',
      D:'M12 3v17M5 13l7 7 7-7',P:'M12 2v14M6 10l6 6 6-6M5 21h14',
    };
    if(!paths[op])return label;
    return `<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[op]}"/></svg>${op==='P'?label:''}`;
  }
  function setup(el,S,host){
    const g=S.game,o=g.options;
    const opponents=g.players.filter(a=>a.id!==S.you);
    const multi=opponents.length>0,versus=multi&&o.mode==='classic';
    const today=o.queue==='today';
    const mode=versus?'消行对战':modes[o.mode];
    const goalName=o.mode==='dig'?'剩余石层':o.mode==='sprint'?'还差':'下一级';
    el.innerHTML=`<div class="bl-layout">
      <div class="bl-hud">
        <div class="bl-title"><i></i>${mode}${today?' · 今日同题':''}</div>
        <span>分数 <b id="t-score">0</b></span><span>消行 <b id="t-lines">0</b></span>
        <span class="bl-clock"><small>${multi?'剩余':'计时'}</small> <b id="t-time">0:00</b></span>
        ${multi?versus?'<span>待抵 <b id="t-garb">0</b></span>':'':'<button class="sec sm" id="t-pause">暂停</button>'}
        ${touchToggleBtnHtml('t-touch')}
      </div>
      <div class="bl-well">
        <section class="bl-left">
          <button class="sec bl-panel" id="t-swap" aria-label="暂存或换回方块"><span id="t-hold-label">暂存</span>
           <canvas id="t-hold" width="168" height="100"></canvas></button>
          <div class="bl-panel bl-queue"><span>接下来</span><canvas id="t-next" width="168" height="400"></canvas></div>
          <div class="bl-panel bl-level"><span>等级</span><b id="t-lvl">1</b></div>
        </section>
        <div class="bl-field">
         <canvas id="t-cv" class="game-cv" aria-label="方块棋盘，点击旋转，拖动移动" width="520" height="1040"></canvas>
         <div class="bl-pending"></div>
         <output class="bl-highlight" hidden></output>
        </div>
        <section class="bl-right">
           <div class="bl-panel bl-goal"><span>${goalName}</span><b id="t-remain"></b>
            <div class="bl-meter"><i id="t-progress"></i></div></div>
           ${multi?`<div class="bl-panel bl-match"><span id="t-target">${versus?'点选对手':'对手'}</span>
            <div class="tetris-opps">${opponents.map(p=>`<button class="bl-opp sec" data-id="${esc(p.id)}" aria-label="${esc(p.name)}"
              ${versus?'':'disabled'}><span>${esc(p.name)}</span><canvas width="100" height="200"></canvas><small></small></button>`).join('')}</div>
           </div>`:`<div class="bl-panel bl-chain"><span>连消</span><b id="t-combo">0</b><span>四消</span><b id="t-quads">0</b></div>
           <div class="bl-panel bl-speed"><span>块 / 分</span><b id="t-pace">0</b></div>`}
        </section>
      </div>
      <div class="bl-watching" hidden></div>
      <div id="t-touch" class="arcade-controls ${isTouchDevice()?'show':''}">
        <div class="bl-pad">${controls.map(([id,k,name,label])=>`<button class="sec" id="tb-${id}" aria-label="${name}" data-op="${k}">${symbol(k,label)}</button>`).join('')}</div>
      </div>
      <div class="pc-hint">← → 移动　·　↑ / Z 旋转　·　↓ 软降　·　空格落底　·　C 暂存${multi?'':'　·　P 暂停'}</div>
    </div>`;
    const q=sel=>el.querySelector(sel);
    const cv=q('#t-cv'), c=cv.getContext('2d');
    const pad=q('#t-touch'), swap=q('#t-swap'),pause=q('#t-pause');
    const fx=makeFx();
    const pending=[];
    const oppButtons=[...el.querySelectorAll('.bl-opp')];
    const dirs=new Map(),heldBy=new Map();
    const highlight=q('.bl-highlight');
    let showUntil=0;
    let pointer=null,serial=g.progress.seq,scene,seat,s=null,raf,glow=null,fall=null,watch=null;
    let last=performance.now(),redraw=true,until=0,pausing=false,repeat=0;
    let lastDrop=0,painted='',tickAt=0;

    function release(){dirs.clear();heldBy.clear();pointer=null}
    function togglePause(force){
      if(!pause||!seat?.alive||pausing||force===scene.paused)return;
      release();pausing=true;
      H.sendAction('block_pause',{round:g.round,pause:force??!scene.paused});
    }
    if(pause)pause.onclick=()=>togglePause();
    function loseFocus(){release();if(!multi&&document.hidden)togglePause(true)}
    for(const btn of oppButtons)btn.onclick=()=>{
      if(btn.disabled)return;
      if(!seat.alive){
        watch=btn.dataset.id;sync(scene);return;
      }
      if(!versus)return;
      H.sendAction('block_target',{round:g.round,target:seat.target===btn.dataset.id?null:btn.dataset.id});
    };

    function refreshSides(){
      preview(q('#t-hold'),[s.hold]);preview(q('#t-next'),s.next.slice(0,4));
      setText('t-hold-label',s.held?'已暂存':'暂存');
      swap.disabled=s.dead||!seat.alive||s.held||scene.paused;
      q('#tb-hold').setAttribute('aria-disabled',String(s.held));
    }
    function showClock(now){
      const t=scene.elapsed+(scene.paused?0:Math.min(1,(now-tickAt)/1000));
      setText('t-time',timeText(scene.limit?Math.ceil(Math.max(0,scene.limit-t)):t));
      if(!multi)setText('t-pace',t<3?0:Math.round(seat.stats.pieces*60/t));
    }
    function showStats(now){
      const shown=watch?scene.players.find(p=>p.id===watch):seat;
      const b=shown.stats;
      refreshSides();showClock(now);
      setText('t-score',shown.score);setText('t-lines',shown.lines);
      setText('t-lvl',1+Math.floor(shown.lines/10));
      setText('t-combo',b.combo);setText('t-quads',b.quads);
      const left=o.mode==='sprint'?Math.max(0,g.goal-shown.lines):o.mode==='dig'?b.dig:10-shown.lines%10;
      setText('t-remain',left+(o.mode==='dig'?' 层':' 行'));
      q('#t-progress').style.width=100*(1-left/(g.goal||10))+'%';
      cv.dataset.pieces=String(b.pieces);cv.dataset.paused=String(scene.paused);
      cv.dataset.dead=String(!seat.alive);
      cv.classList.toggle('bl-danger',s.grid.slice(0,40).some(Boolean));
      pad.inert=!seat.alive||scene.paused;
      if(pause){
        pause.textContent=scene.paused?'继续':'暂停';
        pause.classList.toggle('bl-resume',scene.paused);
      }
      if(multi){
        q('.bl-watching').hidden=!watch;
        if(watch){
          q('.bl-watching').textContent='已出局 · 正在观战 '+shown.name;
          q('.touch-switch').hidden=true;
        }
        setText('t-target',watch?'切换观战':versus?(seat.target?'已锁定':'点选对手'):'对手');
      }
      if(versus){
        setText('t-garb',b.pending.length);
        q('.bl-pending').style.height=b.pending.length*5+'%';
      }
      for(const btn of oppButtons){
        const p=scene.players.find(t=>t.id===btn.dataset.id);
        if(!p)continue;
        mini(btn.querySelector('canvas'),p);
        btn.classList.toggle('is-out',!p.alive);btn.disabled=!p.alive||(!versus&&seat.alive);
        if(versus||watch)btn.setAttribute('aria-pressed',String(p.id===(watch||seat.target)));
        const info=!p.alive?'出局':o.mode==='dig'?p.stats.dig+' 层':p.lines+' 行';
        const span=btn.querySelector('small');if((window.ArcadeLang?.source?.(span)??span.textContent)!==info)span.textContent=info;
      }
    }
    // One announcement replaces the last. Stackable canvas popups used to
    // obscure the landing shadow and each other after fast successive clears.
    function report(text,tint,now){
      highlight.textContent=text;
      highlight.style.color=tint;
      showUntil=now+920;
    }
    function layoutReport(now){
      if(!showUntil)return;
      if(now>=showUntil||scene.paused||!seat.alive||!s.cur){
        highlight.hidden=true;showUntil=0;return;
      }
      const y=B.points(s.cur).map(([x,y])=>y);
      const occupied=s.grid.findIndex(Boolean);
      const low=Math.max(...y)+s.cur.y+1;
      const high=Math.min(occupied<0?20:Math.floor(occupied/10),Math.min(...y)+B.landing(s.grid,s.cur));
      highlight.hidden=high-low<3;
      if(high-low<3)return;
      const row=Math.min(high-1.5,Math.max(low+1.5,6));
      highlight.style.top=(row*5)+'%';
      highlight.style.opacity=reducedMotion.matches?1:Math.min(1,(showUntil-now)/160);
    }
    function effects(prev,now){
      if(!prev)return;
      const b=seat.stats,last=b.last;
      if(b.received>prev.stats.received)cue('bad',290);
      if(prev.alive&&!seat.alive){release();cue('die');return}
      if(!last||b.pieces<=prev.stats.pieces)return;
      if(!last.rows.length&&!last.spin){
        if(!last.fall&&now-lastDrop>270)cue('place',90);
        if(last.applied){
          report('升起 '+last.applied+' 行','#ffb098',now);
          if(!reducedMotion.matches){fx.shake(3);until=now+210}
        }
        return;
      }
      const n=last.rows.length;
      cue(n===4?'tetris':'clear');
      const hue=last.perfect?'#ffe285':last.spin?'#e0bbff':n===4?'#ffca7c':'#7af4e4';
      const label=last.perfect?'全消':last.spin?'T 旋':n===4?'四消':b.combo>1?b.combo+' 连消':n+' 行';
      const msg=last.cancel?'抵消 '+last.cancel+' 行':'+'+last.points;
      report(label+' · '+msg,hue,now);
      if(reducedMotion.matches)return;
      for(const y of last.rows){
        for(let x=30;x<260;x+=70)fx.burst(x,y*26+13,hue,6,90,3,.43);
      }
      if(n>=3)fx.shake(3);
      glow={rows:last.rows,at:now,hue};
      until=now+500;
    }
    function sync(frame){
      if(frame.round!==g.round||scene&&frame.frame<scene.frame)return;
      const next=frame.players.find(p=>p.id===S.you);
      if(!next)return;
      const prev=seat;
      if(prev&&prev.stats.seq>next.stats.seq)return;
      if(frame.paused&&!scene?.paused)release();
      seat=next;scene=frame;tickAt=performance.now();
      if(pausing)pausing=false;
      serial=Math.max(serial,seat.stats.seq);
      while(pending[0]?.n<=seat.stats.seq)pending.shift();
      if(!seat.alive){
        const other=scene.players.find(p=>p.alive&&p.id===watch)||scene.players.find(p=>p.alive);
        watch=other?.id||null;
        if(other){s=B.restore(other);redraw=true;until=0}
        else s=B.restore(seat);
      }else s=B.restore(seat,pending);
      if(prev?.stats.rev!==seat.stats.rev||!prev||scene.paused||cv.dataset.paused==='true'){
        tape.push(seat);
        redraw=true;
      }
      effects(prev,tickAt);
      showStats(tickAt);
    }
    function key(op){
      if(!seat.alive||s.dead||scene.paused||pausing||pending.length>=96||document.hidden)return false;
      if(op==='H'&&s.held)return false;
      const p={...s.cur},distance=op==='P'?B.landing(s.grid,p)-p.y:0;
      if(!B.step(s,op))return false;
      pending.push({n:++serial,op});
      H.sendRaw({type:'block_keys',round:g.round,seq:serial,ops:[op]});
      redraw=true;
      if(op==='H'){cue('flip');refreshSides()}
      else if(op==='CW'||op==='CC')cue('rotate',65);
      else if(op==='L'||op==='R')cue('move',105);
      else if(op==='P'){
        cue('drop',55);
        lastDrop=performance.now();
        if(distance>1&&!reducedMotion.matches){
          fall={p,distance,at:lastDrop};until=Math.max(until,lastDrop+185);
        }
        refreshSides();
      }
      return true;
    }
    function press(op,source){
      if(!scene.paused&&!s.dead&&seat.alive&&['L','R','D'].includes(op)){
        heldBy.set(source,op);
        if(op==='L'||op==='R')dirs.delete(op==='L'?'R':'L');
        dirs.set(op,performance.now()+(op==='D'?62:162));
      }
      key(op);
    }
    function lift(source){
      const op=heldBy.get(source);
      if(!op)return;
      heldBy.delete(source);
      if(op==='D'){
        if(![...heldBy.values()].includes('D'))dirs.delete('D');
        return;
      }
      const other=[...heldBy.values()].reverse().find(v=>v==='L'||v==='R');
      if(other!==op&&dirs.delete(op)&&other){
        // Most recent direction wins. Releasing it resumes a still-held
        // opposite key, including mixed touch and physical keyboard input.
        key(other);dirs.set(other,performance.now()+120);
      }
    }
    const down=e=>{
      if(editing(e))return;
      if(e.code==='KeyP'&&pause){
        e.preventDefault();if(!e.repeat)togglePause();return;
      }
      const op=keyboard[e.code];
      if(!op)return;
      e.preventDefault();if(!e.repeat)press(op,e.code);
    };
    const up=e=>lift(e.code);
    const detach=controls.map(([id,op])=>{
      const btn=q('#tb-'+id);
      btn.onclick=e=>{if(e.detail===0)key(op)};
      return bindHoldButton(btn,()=>press(op,btn),()=>lift(btn));
    });
    swap.onclick=()=>key('H');
    cv.onpointerdown=e=>{
      if(e.button||!e.isPrimary||!seat.alive)return;
      e.preventDefault();cv.setPointerCapture(e.pointerId);
      pointer={id:e.pointerId,x:e.clientX,y:e.clientY,size:cv.clientWidth/10,moved:false,n:s.serial,paused:scene.paused};
    };
    cv.onpointermove=e=>{
      if(!pointer||pointer.id!==e.pointerId||pointer.n!==s.serial||scene.paused)return;
      const {x,y,size}=pointer;
      const dx=Math.trunc((e.clientX-x)/size),dy=Math.trunc((e.clientY-y)/size);
      if(dx||dy)pointer.moved=true;
      for(let i=0;i<Math.min(10,Math.abs(dx));i++)key(dx>0?'R':'L');
      for(let i=0;i<Math.min(20,dy);i++)key('D');
      pointer.x+=dx*size;
      // Returning to the original height after an upward swipe isn't a drop.
      if(dy>0)pointer.y+=dy*size;
    };
    cv.onpointerup=e=>{
      if(pointer?.id!==e.pointerId)return;
      const p=pointer;pointer=null;
      if(!p.moved&&p.n===s.serial){
        if(p.paused)togglePause(false);
        else key('CW');
      }
    };
    cv.onlostpointercapture=cv.onpointercancel=e=>{if(pointer?.id===e.pointerId)pointer=null};
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);
    window.addEventListener('blur',release);window.addEventListener('orientationchange',release);
    document.addEventListener('visibilitychange',loseFocus);
    function paint(now){
      if(now<until||redraw||painted==='effects'){
        const muted=scene.paused||!seat.alive||reducedMotion.matches;
        const effect=!muted&&now<until;
        painted=effect?'effects':'still';redraw=false;
        c.setTransform(2,0,0,2,0,0);
        c.save();
        if(effect){
          fx.step(Math.max(.001,Math.min(.05,(now-last)/1000)));fx.applyShake(c);
        }
        draw(c,s,false,scene.paused?'已暂停':seat.alive||watch?'':'本局已结束');
        if(effect){
          if(fall){
            const k=1-(now-fall.at)/175;
            if(k<=0)fall=null;
            else{
              const {p,distance}=fall;
              c.save();c.globalAlpha=k*.64;
              const color=colors[B.shapes[p.type].color];
              for(const [a,b] of B.points(p)){
                const bottom=(p.y+b+distance+1)*u,start=bottom-Math.min(distance*26,170)*k;
                const trail=c.createLinearGradient(0,start,0,bottom);
                trail.addColorStop(0,color+'00');trail.addColorStop(1,color);
                c.fillStyle=trail;c.fillRect((a+p.x)*u+3,start,u-6,bottom-start);
              }
              c.restore();
            }
          }
          if(glow){
            const k=1-(now-glow.at)/320;
            if(k<=0)glow=null;
            else for(const y of glow.rows){
              c.save();c.globalAlpha=k*.86;c.fillStyle=glow.hue;c.fillRect(0,y*u+(1-k)*13,260,26*k);c.restore();
            }
          }
          fx.draw(c);
        }
        c.restore();
      }
      last=now;
    }
    function loop(now){
      if(!document.hidden){
        if(dirs.size&&!scene.paused&&!s.dead){
          if(document.querySelector('#modal-root .modal-bg'))release();
          for(const [op,due] of dirs){
            if(now>=due){
              key(op);dirs.set(op,now+(op==='D'?30:52));
            }
          }
        }
        if(now-repeat>=140){repeat=now;showClock(now)}
        layoutReport(now);
        paint(now);
      }
      raf=requestAnimationFrame(loop);
    }
    active=sync;sync(g);raf=requestAnimationFrame(loop);
    setCleanup(()=>{
      detach.forEach(fn=>fn());cancelAnimationFrame(raf);active=null;release();
      window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);
      window.removeEventListener('blur',release);window.removeEventListener('orientationchange',release);
      document.removeEventListener('visibilitychange',loseFocus);
    });
  }

  function localRecord(g,p){
    const {mode,queue}=g.options;
    const timed=!!g.goal;
    if(g.winner?.cancelled||g.players.length>1||timed&&g.winner?.reason!=='goal'||g.winner?.reason==='error')return '';
    const key=['hall.blocks',mode,g.goal,queue].join('.');
    const day=queue==='today'?g.seed:0,value=timed?g.elapsed:p.score;
    try{
      const prev=JSON.parse(localStorage.getItem(key)||'null');
      const better=prev?.day!==day||!Number.isFinite(prev.value)||(timed?value<prev.value:value>prev.value);
      if(better)localStorage.setItem(key,JSON.stringify({day,value,round:g.round}));
      const label=better||prev.round===g.round?'本机新纪录':'本机最佳';
      const score=better?value:prev.value;
      return (day?'今日 · ':'')+label+'　'+(timed?score.toFixed(2)+' 秒':score+' 分');
    }catch{return ''}
  }
  function end(el,S,h){
    const g=S.game;
    if(el.querySelector('#t-final')?.dataset.end===g.round+String(h))return;
    stopArcade();
    const p=g.players.find(a=>a.id===S.you);
    if(!p)return;
    const b=p.stats;
    if(g.round!==round)tape.clear();
    tape.push(p,true);presentReport(el,S,h);
    const report=el.querySelector('.ax-results');
    const note=localRecord(g,p);
    const title=modes[g.options.mode]+(g.options.queue==='today'?' · 今日同题':'');
    report.insertAdjacentHTML('beforebegin',`<div class="bl-finish"><div class="bl-review">
       <canvas id="t-final" width="520" height="1040" data-end="${g.round+String(h)}"></canvas>
       <div><span>${title}</span><strong>${p.score} 分</strong>
       ${note?`<em>${note}</em>`:''}
       <div class="bl-metrics"><span>用时<b>${g.elapsed.toFixed(1)} 秒</b></span><span>方块<b>${b.pieces}</b></span>
       <span>最高连消<b>${b.max_combo}</b></span><span>四消<b>${b.quads}</b></span>
       <span>抵消<b>${b.cancelled} 行</b></span><span>T 旋<b>${b.spins}</b></span></div>
       </div></div><div id="t-replay"></div></div>`);
    const c=el.querySelector('#t-final').getContext('2d');c.scale(2,2);
    tape.show(el.querySelector('#t-replay'),(frame)=>draw(c,B.restore(frame)));
    report.insertAdjacentHTML('beforeend','<button type="button" data-block-print class="gold">保存战报</button>');
    el.querySelector('[data-block-print]').onclick=()=>{
      const {open,text,block}=HallPrints;
      open({key:'tetris',accent:'#88efdf',info:names=>({
          label:title,frame:g.options.queue==='today'?'同题 '+String(g.seed):'本局落点',
          result:(names?p.name+' · ':'')+p.score+' 分',
          detail:p.lines+' 行 · '+b.pieces+' 块 · 最长连消 '+b.max_combo+' 次'}),
        draw(c,w,height,names){
          c.save();c.translate(15,9);c.scale(.72,.72);c.beginPath();c.roundRect(0,0,260,520,12);c.clip();
          draw(c,B.restore(p));c.restore();
          const metrics=[['用时',g.elapsed.toFixed(1)+' 秒'],['消行',p.lines+' 行'],['四消',b.quads+' 次'],
                         ['T 旋',b.spins+' 次'],['抵消',b.cancelled+' 行'],['攻击',b.sent+' 行']];
          metrics.forEach(([key,value],i)=>{
            const y=10+i*63;
            block(c,217,y,w-229,54,9,'#192a43');
            text(c,key,231,y+27,16,600,'#c4d9ee','left');
            text(c,value,w-27,y+27,19,800,'#a3f6df','right');
          });
        }
      });
    };
  }
  window.GameRenderers.tetris={
    cleanup(){stopArcade();tape.clear();round=''},
    onReconnect(){stopArcade();tape.clear()},
    render(el,S,h){
      const g=S.game;
      if(g.phase==='lobby'){this.cleanup();lobby(el,S,h);return}
      if(g.phase==='ended'){end(el,S,h);return}
      const key='blocks:'+g.round;
      if(ArcadeKit.mounted===key&&active&&el.querySelector('#t-cv')){active(g);return}
      stopArcade();tape.clear();round=g.round;
      ArcadeKit.mounted=key;setup(el,S,h);
    },
    onEvent(m){if(m.type==='tetris_frame')active?.(m.state)}
  };
})();
