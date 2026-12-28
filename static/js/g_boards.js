/* Polished Renderers for Board Hall (Gomoku/Xiangqi/Connect4/Othello/Battleship) */
(function () {
  const H = window.Hub;
  const Kit=BoardKit;
  const esc = H.esc;

  const XQ_NAMES = {
    K: '帥', A: '仕', B: '相', N: '傌', R: '俥', C: '炮', P: '兵',
    k: '將', a: '士', b: '象', n: '馬', r: '車', c: '砲', p: '卒',
  };
  // This canvas also draws old positions during replay. Redraw the exact
  // visible frame, retaining the keyboard cursor and pending destination.
  window.addEventListener('starry-language',()=>{
    document.getElementById('xq-cv')?.refreshNotation?.();
  });
  let xqSel = null;
  let gmHover = null;
  let shipIdx = 0, shipVertical = false, expandedFleet = false;
  let fleetLayout = '';
  let previousBoard = '';
  let previousGame = null, keyboardAnchor = null;
  const coord = (r, c) => String.fromCharCode(65 + c) + (r + 1);
  const guidance = {
    gomoku: '横、竖或斜线连成五子获胜。拖动瞄准，标红的是上一手。',
    xiangqi: '点选或拖动棋子，绿点可走，红圈可吃。三次同局判和，单方长将者负，连续 120 手未吃子判和。',
    connect4: '轻点或滑动选列，横、竖或斜线连成四子即胜。',
    othello: '按住数字可预览能翻的棋子。终局棋子多的一方获胜。',
    battleship: '双方各有 5 艘舰船。命中可连射，先击沉对方所有舰船获胜。',
  };
  function redraw() {
    const st = H.getState();
    if (st) window.GameRenderers[st.game_id].render(document.getElementById('game-stage'), st, st.you === st.host_id);
  }
  function sharpBoard(cv, width, height) {
    const factor = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    cv.width = Math.round(width * factor);
    cv.height = Math.round(height * factor);
    cv.style.width = width + 'px';
    const ctx = cv.getContext('2d');
    ctx.scale(cv.width / width, cv.height / height);
    return ctx;
  }

  // Only the local renderer seeks through a completed game. No extra socket traffic.
  let lastBoardKey = '', review = null;
  const motion = () => !RoomUI.reduced();
  function clearReview() {
    if (review) clearTimeout(review.timer);
    review = null;
  }
  function replayState(g, index) {
    const {moves, opening} = g.replay;
    const frame = {...g, move_count:index, last_detail:moves[index - 1] || null,
      last_move:moves[index - 1]?.coords || null, win_line:index===moves.length?g.win_line:[]};
    if (g.subgame === 'battleship') {
      frame.my_shots = {};
      frame.opp_shots = {};
      frame.my_remaining = g.my_ships.length;
      frame.opp_remaining = g.opp_ships.length;
      for (const {coords:[side,r,c]} of moves.slice(0,index)) {
        const mine = side === g.my_side;
        const hits = mine ? frame.my_shots : frame.opp_shots;
        const ships = mine ? g.opp_ships : g.my_ships;
        const ship = ships.find(s => s.cells.some(([y,x]) => y===r && x===c));
        hits[[r,c]] = ship ? 'hit' : 'miss';
        if (ship && ship.cells.every(pos => hits[pos])) {
          ship.cells.forEach(pos => { hits[pos]='sunk'; });
          frame[mine?'opp_remaining':'my_remaining']--;
        }
      }
    } else {
      frame.board = opening.map(row=>row.slice());
      for (const {coords:[r,c,y,x], side, flips} of moves.slice(0,index)) {
        if (g.subgame==='xiangqi') {
          frame.board[y][x] = frame.board[r][c];
          frame.board[r][c] = '.';
        } else {
          frame.board[r][c] = side;
          flips?.forEach(([y,x])=>{frame.board[y][x]=side;});
        }
      }
      if (g.subgame==='othello') {
        const cells = frame.board.flat();
        frame.counts = [0,1].map(side=>cells.filter(v=>v===side).length);
      }
    }
    return frame;
  }
  function boardHtml(g, myTurn, you) {
    if (g.subgame === 'gomoku') return '<canvas id="gomoku-cv" class="game-cv" width="520" height="520" tabindex="0" aria-label="五子棋盘，方向键瞄准，回车落子"></canvas>';
    if (g.subgame === 'xiangqi') return '<canvas id="xq-cv" class="game-cv" width="460" height="510" tabindex="0" aria-label="中国象棋，方向键移动光标，回车选择棋子和落点"></canvas>';
    if (g.subgame === 'connect4') return renderConnect4(g, myTurn);
    if (g.subgame === 'othello') return renderOthello(g, myTurn);
    return renderBattleship(g, myTurn, you);
  }
  function paintBoard(g, myTurn, animate) {
    const area = document.querySelector('.board-surface');
    area.classList.toggle('moved', animate && motion());
    if (g.subgame === 'gomoku') drawGomoku(g, myTurn, animate && motion());
    if (g.subgame === 'xiangqi') drawXiangqi(g, myTurn, animate && motion());
  }
  // Use the public, confirmed move, not the input event. Both seats hear the
  // same material once, including a bot's reply, even with reduced motion.
  function moveSound(g) {
    const m=g.last_detail;
    if(!m)return;
    switch(g.subgame) {
      case 'gomoku': H.sfx(m.side===0?'stoneDark':'stoneLight'); break;
      case 'xiangqi':
        H.sfx(m.capture && m.capture!=='.'?'capture':'wood');
        if(m.check)H.sfx('bell');
        break;
      case 'othello': H.sfx('flip'); break;
      case 'connect4': H.sfx('drop'); break;
      case 'battleship': {
        const [side,r,c]=m.coords;
        const shot=(g.my_side===side?g.my_shots:g.opp_shots)?.[r+','+c];
        if(shot)H.sfx(shot==='miss'?'splash':shot==='sunk'?'boom':'impact');
        break;
      }
    }
  }
  function controls(g) {
    if (!g.replay) return '';
    const n=g.replay.moves.length;
    return `<section class="board-review" aria-label="本局复盘">
      <div><span data-frame>终局 · 共 ${n} 手</span>
        <button type="button" class="sm sec" data-play>▶ 复盘</button>
        <button type="button" class="sm sec" data-skip="-1" aria-label="上一步">‹</button>
        <button type="button" class="sm sec" data-skip="1" aria-label="下一步">›</button>
      </div>
      <input type="range" min="0" max="${n}" step="1" value="${n}" aria-label="复盘进度">
      <aside class="board-ticks" aria-hidden="true"></aside>
    </section>`;
  }
  function setupReview(el, S) {
    const g=S.game, panel=el.querySelector('.board-review');
    if (!panel) return;
    const area=el.querySelector('.board-surface'), end=g.replay.moves.length;
    const slider=panel.querySelector('input'), play=panel.querySelector('[data-play]');
    const caption=panel.querySelector('[data-frame]');
    const hop=el.querySelector('[data-key-hop]'),status=el.querySelector('.board-info strong');
    const detail=el.querySelector('.board-info span'),result=detail.textContent;
    const key=S.code+g.match_id+g.subgame+end;
    const old=review?.key===key?review:null;
    clearReview();
    const moments=old?.moments||Kit.moments(g);
    const {keys,notes}=moments;
    hop.hidden=keys.length<2;
    const ticks=panel.querySelector('.board-ticks');
    if(!hop.hidden){
      ticks.innerHTML=keys.map(n=>`<i data-moment="${n}" style="left:${n/end*100}%"></i>`).join('');
    }
    const current={key,index:old?.index??end,playing:false,moments};
    review=current;
    function seek(next, auto=false, render=true) {
      clearTimeout(current.timer);
      if (!area.isConnected || review!==current) return;
      const n=Math.min(end,Math.max(0,next));
      current.playing=auto&&n<end;
      const frame=replayState(g,n);
      if (render) {
        area.innerHTML=boardHtml(frame,false,S.you);
        paintBoard(frame,false,n>0 && n===current.index+1);
        if(auto && n===current.index+1)moveSound(frame);
      }
      current.index=n;
      const final=n===end,active=keys.includes(n);
      status.textContent=final?'终局':active?'关键手':'复盘';
      status.classList.toggle('key-turn',!final&&active);
      detail.textContent=final?result:notes[n];
      caption.textContent=n===0?'开局':final?`终局 · 共 ${end} 手`:`第 ${n} / ${end} 手`;
      if(!hop.hidden){
        const next=keys.find(k=>k>n)??keys[0];
        hop.textContent=final?'看关键手':'下一关键手';
        hop.setAttribute('aria-label',hop.textContent+'，第 '+next+' 手');
        hop.onclick=()=>seek(next);
        ticks.querySelector('.current')?.classList.remove('current');
        ticks.querySelector('[data-moment="'+n+'"]')?.classList.add('current');
      }
      if(g.subgame==='xiangqi'){
        const list=el.querySelector('.xq-list');
        list?.querySelector('[aria-current=true]')?.setAttribute('aria-current','false');
        const move=list?.querySelector('[data-xq-ply="'+n+'"]');
        if(move){
          move.setAttribute('aria-current','true');
          if(list.clientHeight)list.scrollTop=move.offsetTop-list.clientHeight*.5;
        }
      }
      slider.value=n;
      slider.setAttribute('aria-valuetext',caption.textContent+'，'+notes[n]);
      panel.querySelector('[data-skip="-1"]').disabled=n===0;
      panel.querySelector('[data-skip="1"]').disabled=n===end;
      play.textContent=current.playing?'Ⅱ 暂停':n>0&&n<end?'▶ 继续':'▶ 复盘';
      if (current.playing)current.timer=setTimeout(()=>seek(n+1,true),end>45?420:720);
    }
    play.onclick=()=>{
      if (current.playing)seek(current.index,false,false);
      else seek(current.index===end?0:current.index,true,current.index===end);
    };
    slider.oninput=()=>seek(+slider.value);
    el.querySelector('[data-keep-frame]').onclick=()=>{
      seek(current.index);
      Kit.card(replayState(g,current.index),S.you,area.querySelector('canvas.game-cv'));
    };
    if(g.subgame==='xiangqi')el.querySelectorAll('[data-xq-ply]').forEach(b=>b.onclick=()=>seek(+b.dataset.xqPly));
    for (const button of panel.querySelectorAll('[data-skip]'))button.onclick=()=>seek(current.index+Number(button.dataset.skip));
    seek(current.index,old?.playing,current.index!==end);
  }

  window.GameRenderers.board = {
    cleanup() {
      Kit.reset();clearReview(); previousBoard = lastBoardKey = fleetLayout = '';
      previousGame = keyboardAnchor = xqSel = gmHover = null;
    },
    onReconnect() {
      // Recovery is a snapshot. A move missed while offline must not sound
      // again. Keep the replay frame, but drop any unconfirmed live input.
      Kit.reset(); previousBoard = lastBoardKey = '';
      previousGame = keyboardAnchor = xqSel = gmHover = null;
    },
    render(el, S, isHost) {
      const g = S.game;
      if (!g.replay) clearReview();
      const viewKey = [S.code,g.match_id,g.subgame,g.branch].join('/');
      const sameGame = lastBoardKey===viewKey;
      const oldCount=Number(el.querySelector('.board-surface')?.dataset.move);
      const animate=sameGame && g.move_count>oldCount;
      keyboardAnchor = sameGame && g.phase==='playing' ? readAnchor(el) : null;
      lastBoardKey = g.phase === 'lobby' ? '' : viewKey;
      const boardKey = [viewKey, g.phase, g.move_count, g.cur_pid, g.undo_pending?.id, isHost,
        ...g.players.map(p=>p.name)].join('/');
      // An opponent refreshing their tab generates presence-only snapshots.
      // Preserve the player's pointer capture, pending selection and focus.
      if(g.phase==='playing' && previousBoard===boardKey && previousGame!==g &&
        el.querySelector('.board-surface')){
        previousGame=g;
        return;
      }
      previousGame=g;
      const layout=g.phase==='setup'?JSON.stringify(g.my_ships?.map(s=>s.cells)):'';
      const focussed=previousBoard===boardKey&&layout&&el.querySelector('.bs-deploy :focus-visible');
      const focusId=focussed?.getAttribute?.('data-deploy');
      Kit.reset();
      if (previousBoard !== boardKey) {
        previousBoard = boardKey;
        xqSel = gmHover = null;
        shipIdx = 0;
        if (g.phase === 'setup') expandedFleet = false;
        fleetLayout = '';
      }
      if(layout&&layout!==fleetLayout){
        const first = g.my_ships?.[shipIdx]?.cells;
        shipVertical = !!first && first[0][1] === first[1][1];
      }
      fleetLayout=layout;
      const subTabs = Object.entries(g.subgames || {}).map(([k, v]) =>
        `<button class="sm ${g.subgame === k ? 'teal' : 'sec'}" ${isHost ? '' : 'disabled'}
          aria-pressed="${g.subgame === k}" onclick="GameRenderers.board.change('${k}')">${esc(v.split(' ')[0])}</button>`
      ).join('');
      if (g.phase === 'lobby') {
        const extra = `<div class="board-tabs">${subTabs}</div><div class="board-tip">${esc(g.subgames[g.subgame])} · ${guidance[g.subgame]}</div>${Kit.setup(g,isHost,S.players.some(p=>p.is_ai))}`;
        el.innerHTML = H.renderLobbyPanel('经典棋类大厅', '两人对弈，也可以添加 AI 练习。房主可在同一房间切换棋种。', extra, isHost, S);
        return;
      }
      if (g.phase==='ended' && g.subgame==='battleship' && !g.my_ships) {
        el.innerHTML=H.renderEndedBanner(g.winner,isHost)+'<div class="board-tip">本局已结束，等待下一轮布舰。</div>';
        return;
      }
      const myTurn = g.phase === 'playing' && g.cur_pid === S.you;
      const sides = { xiangqi: ['红方','黑方'], connect4: ['红方','黄方'], battleship: ['先手','后手'] };
      const pInfo = (g.players || []).map(p => {
        const side = (sides[g.subgame] || ['黑棋','白棋'])[p.side];
        return `<span class="board-seat ${p.id === g.cur_pid ? 'on' : ''}" data-side="${p.side}"><b>${side}</b><bdi>${esc(p.name)}</bdi>${p.id===S.you?'<small>我</small>':''}</span>`;
      }).join('');
      const turn = myTurn ? '请落子' : '等待对手';
      const status = { setup: '布舰', playing: g.subgame === 'battleship' && myTurn ? '请开火' : turn, ended: '终局' };

      const keepNotes = g.subgame==='xiangqi' && el.querySelector('.xq-notes')?.open;
      const body = boardHtml(g,myTurn,S.you);
      const ended = g.phase === 'ended';
      const summary = g.winner?.id ? (g.winner.id===S.you?'你赢了':g.winner.name+' 获胜') : '平局';
      const undoable = g.phase === 'playing' && ['gomoku', 'connect4', 'xiangqi'].includes(g.subgame);
      const last = g.last_move;
      let note = g.last_msg;
      if (g.subgame==='othello' && last) note = `第 ${g.move_count} 手 · ${note}`;
      if (g.phase === 'setup') {
        note = g.players.find(p=>p.id===S.you)?.ready ? '已锁定，等待对手' : '点选舰船，拖动预览';
      }
      if (g.subgame === 'gomoku' && last) note = `第 ${g.move_count} 手 · ${coord(14 - last[0], last[1])}`;
      if (g.subgame === 'connect4' && last) note = `第 ${g.move_count} 手 · 第 ${last[1]+1} 列`;
      if (g.subgame === 'battleship' && last) {
        const [side, r, c] = last;
        const shot = (side === g.my_side ? g.my_shots : g.opp_shots)[r+','+c];
        note = `${side === g.my_side ? '我方' : '对方'} ${coord(r,c)} · ${({hit:'命中，可连射',miss:'落空',sunk:'击沉战舰'})[shot]}`;
      }
      el.innerHTML = `
        ${ended ? H.renderEndedBanner(summary, isHost) : ''}
        <div class="board-head" data-board="${g.subgame}">${pInfo}</div>
        <div class="board-info" role="status">
          <strong class="${myTurn ? 'on' : ''}">${status[g.phase]}</strong>
          <span class="${g.in_check ? 'alert' : ''}">${esc(ended ? g.last_msg.replace(/^(?:终局|🎉\s*)/,'') : note)}</span>
        </div>
        ${Kit.request(g,S.you)}
        <div class="board-surface" data-move="${g.move_count}" data-theme="${Kit.theme}">${body}</div>
        ${ended ? controls(g) : `<div class="board-tip">${g.subgame==='gomoku'&&Kit.numbers?
          '横、竖或斜线连成五子获胜。棋子上的数字表示落子顺序。':guidance[g.subgame]}</div>${Kit.recent(g)}`}
        ${g.subgame==='xiangqi'?xqScorebook(g):''}
        <div class="board-actions">
          ${Kit.controls(g,myTurn)}
          ${g.replay ? '<button type="button" class="sm sec" data-key-hop hidden>看关键手</button><button type="button" class="sm teal" data-keep-frame>保存战报</button>' : ''}
          ${undoable ? `<button class="sm sec" ${g.can_undo&&!g.undo_pending ? '' : 'disabled'} onclick="Hub.sendAction('undo',{match_id:'${g.match_id}',ply:${g.move_count},branch:${g.branch??0}})">↶ 悔棋</button>` : ''}
          ${isHost ? `<select aria-label="切换棋种" onchange="GameRenderers.board.change(this.value);this.selectedIndex=0">
            <option value="">切换棋种</option>${Object.entries(g.subgames).filter(([k])=>k!==g.subgame).map(([k,v])=>`<option value="${k}">${esc(v)}</option>`).join('')}</select>` : ''}
          ${g.phase === 'playing' ? `<button class="sm sec" onclick="if(confirm('确定认输并结束本局？')) Hub.sendAction('resign',{match_id:'${g.match_id}'})">认输</button>` : ''}
        </div>`;
      paintBoard(g, myTurn, animate);
      if(g.phase==='playing'&&myTurn)bindTargets(el,g);
      if(keyboardAnchor)restoreAnchor(el,g,myTurn);
      if(animate && g.move_count===oldCount+1)moveSound(g);
      const notes=g.subgame==='xiangqi'?el.querySelector('.xq-notes'):null;
      if(notes){
        notes.ontoggle=()=>{
          const list=notes.querySelector('.xq-list');
          const cur=list.querySelector('[aria-current=true]');
          if(notes.open&&cur)list.scrollTop=cur.offsetTop-list.clientHeight*.5;
        };
        if(keepNotes)notes.open=true;
      }
      if (g.replay) setupReview(el, S);
      if (g.subgame === 'battleship' && g.phase === 'setup') {
        const cells = [...el.querySelectorAll('.bs-cell:enabled')];
        if(!cells.length)return;
        const tip=el.querySelector('.bs-heading'),saved=tip.textContent;
        const clear = () => {
          for(const node of el.querySelectorAll('.bs-cell.preview,.bs-cell.blocked'))node.classList.remove('preview','blocked');
          tip.textContent=saved;tip.classList.remove('blocked');
        };
        cells.forEach((cell,idx)=>{
          const aim = () => {
            clear();
            const preview = [], size = g.my_ships[shipIdx].size;
            const start=coord(Math.floor(idx/10),idx%10);
            if(cell.matches('.ship:not(.selected)')){
              tip.textContent=`${start} · 点选 ${cell.dataset.letter} 舰`;
              return;
            }
            for (let i=0; i<size; i++) {
              if (!shipVertical && idx%10+i>=10) break;
              const node = cells[idx+i*(shipVertical?10:1)];
              if (!node) break;
              preview.push(node);
            }
            const blocked = preview.length !== size || preview.some(node=>node.matches('.ship:not(.selected)'));
            const end=preview.at(-1).dataset.deploy;
            tip.classList.toggle('blocked',blocked);
            tip.textContent='ABCDE'[shipIdx]+' 舰 · '+start+(preview.length!==size?' 越界':blocked?' 舰船重叠':' → '+end+' · '+size+' 格');
            preview.forEach(node=>node.classList.add(blocked?'blocked':'preview'));
          };
          cell.onpointerenter = aim;
          cell.onpointerleave = clear;
          cell.onfocus=aim;cell.onblur=clear;
        });
        const grid=el.querySelector('.bs-grid');
        fleetKeys(grid,cells,true);
        dragTargets(grid,'.bs-cell',btn=>{
          clear();btn?.onpointerenter();
        },btn=>btn.click(),clear,true);
        if(focusId)el.querySelector(`[data-deploy="${focusId}"]`)?.focus({preventScroll:true});
      }
    },
    change(subgame) {
      const g = H.getState().game;
      if (!subgame || subgame === g.subgame) return;
      if (['playing','setup'].includes(g.phase) && !confirm('切换棋种将结束本局。确定切换吗？')) return;
      H.sendAction('switch_subgame', {subgame});
    },
    toggleFleet() {
      expandedFleet=!expandedFleet;
      document.querySelector('.bs-defense')?.classList.toggle('expanded',expandedFleet);
    },
    chooseShip(idx) {
      shipIdx = idx;
      const [a,b] = H.getState().game.my_ships[idx].cells;
      shipVertical = a[1] === b[1];
      redraw();
    },
    rotateShip() { H.sfx('rotate'); shipVertical = !shipVertical; redraw(); },
    place(r, c) {
      const ships = H.getState().game.my_ships.map(s => ({ cells:s.cells }));
      const index=ships.findIndex(s=>s.cells.some(([y,x])=>y===r&&x===c));
      if(index>=0&&index!==shipIdx)return this.chooseShip(index);
      const selected = ships[shipIdx];
      const cells = selected.cells.map((_, i) => shipVertical ? [r+i,c] : [r,c+i]);
      if (cells.some(([y,x]) => y > 9 || x > 9)) return H.toast('舰船超出海域，请换起点或旋转');
      const occupied = new Set(ships.filter(s => s !== selected).flatMap(s => s.cells.map(String)));
      if (cells.some(p => occupied.has(String(p)))) return H.toast('此处已有其他舰船');
      selected.cells = cells;
      H.sfx('place');
      const {match_id,layout}=H.getState().game;
      H.sendAction('place_ships', {ships,match_id,layout});
    },
  };

  // A turn change rebuilds the board. Keep keyboard users close to the
  // previous target, without taking focus away from chat or another control.
  const keysSelector='#gomoku-cv,#xq-cv,.c4-col,.ot-cell,.bs-cell';
  function readAnchor(el){
    const node=document.activeElement;
    if(!el.contains(node))return null;
    if(node.matches('[data-key-wait]'))return keyboardAnchor;
    if(!node.matches(keysSelector)||!node.matches(':focus-visible'))return null;
    return {index:[...el.querySelectorAll(keysSelector)].indexOf(node),
      position:node.id==='gomoku-cv'?gmHover:node.nav};
  }
  function restoreAnchor(el,g,myTurn){
    const anchor=keyboardAnchor;
    const cells=[...el.querySelectorAll(keysSelector)];
    const target=cells[anchor.index];
    if(!target)return;
    if(!myTurn){
      const field=el.querySelector('.c4-rack,.ot-board,.bs-grid,.game-cv');
      field.tabIndex=-1;
      field.setAttribute('data-key-wait','');
      field.setAttribute('aria-label','等待对手落子');
      field.focus({preventScroll:true});
      return;
    }
    const n=g.subgame==='othello'?8:g.subgame==='battleship'?10:7;
    const distance=(i,j)=>Math.hypot(i%n-j%n,Math.floor(i/n)-Math.floor(j/n));
    let nearest=null,best=Infinity;
    cells.forEach((node,i)=>{
      if(node.disabled||distance(i,anchor.index)>=best)return;
      best=distance(i,anchor.index);nearest=node;
    });
    if(!nearest)return;
    if(nearest.id==='gomoku-cv')gmHover=anchor.position||null;
    if(nearest.id==='xq-cv')nearest.nav=anchor.position||null;
    nearest.focus({preventScroll:true});
  }

  function drawGomoku(g, myTurn, animate = false) {
    const cv = document.getElementById('gomoku-cv');
    if (!cv) return;
    const ctx = sharpBoard(cv, 520, 520);
    const W = 520, pad = 34, cell = (W - pad * 2) / 14;

    const marks=new Map((g.marks||[]).slice(0,g.move_count).map((m,i)=>[m,i+1]));
    const paint = (progress=1) => {
      Kit.backdrop(ctx,W,pad,cell);

      // Hover ghost stone
      if (myTurn && gmHover && g.board[gmHover[0]]?.[gmHover[1]] === -1) {
        const x = pad + gmHover[1] * cell, y = pad + gmHover[0] * cell;
        ctx.save();
        ctx.strokeStyle = Kit.theme==='dusk'?'#8affdf':'#154a43'; ctx.lineWidth = 2; ctx.setLineDash([5,5]);
        ctx.beginPath(); ctx.moveTo(pad,y); ctx.lineTo(W-pad,y); ctx.moveTo(x,pad); ctx.lineTo(x,W-pad); ctx.stroke();
        ctx.globalAlpha = 0.58;
        ctx.beginPath(); ctx.arc(x, y, cell * 0.43, 0, Math.PI * 2);
        ctx.fillStyle = g.my_side === 0 ? '#111' : '#fff'; ctx.fill();
        ctx.restore();
      }

      // 3D glossy stones with shadow
      const winSet = new Set((g.win_line || []).map(([r, c]) => `${r},${c}`));
      for (let r = 0; r < 15; r++) {
        for (let c = 0; c < 15; c++) {
          const v = g.board[r][c];
          if (v === -1) continue;
          const fresh=g.last_move && g.last_move[0]===r && g.last_move[1]===c;
          const scale=fresh ? 1 + 0.35*(1-progress)*Math.cos(progress*5) : 1;
          const x = pad + c * cell, y = pad + r * cell, rad = cell * 0.44 * scale;
          ctx.beginPath(); ctx.arc(x + 2, y + 3, rad, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(0,0,0,0.34)'; ctx.fill();

          ctx.beginPath(); ctx.arc(x, y, rad, 0, Math.PI * 2);
          const grad = ctx.createRadialGradient(x - rad * 0.35, y - rad * 0.35, 1.5, x, y, rad);
          if (v === 0) { grad.addColorStop(0, '#71717a'); grad.addColorStop(0.45, '#18181b'); grad.addColorStop(1, '#000'); }
          else { grad.addColorStop(0, '#fff'); grad.addColorStop(0.65, '#e2e8f0'); grad.addColorStop(1, '#94a3b8'); }
          ctx.fillStyle = grad; ctx.fill();

          if (winSet.has(`${r},${c}`)) {
            ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.5; ctx.stroke();
          }
          Kit.marker(ctx,x,y,rad,v,fresh,marks.get(r*15+c));
        }
      }
      if (g.win_line?.length && !Kit.numbers) {
        const chain=[...g.win_line].sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
        const [r1,c1]=chain[0], [r2,c2]=chain.at(-1);
        ctx.save(); ctx.lineWidth=4; ctx.strokeStyle='#ffd055'; ctx.lineCap='round';
        ctx.shadowColor='#be6d17'; ctx.shadowBlur=6;
        ctx.beginPath(); ctx.moveTo(pad+c1*cell,pad+r1*cell);
        ctx.lineTo(pad+(c1+(c2-c1)*progress)*cell,pad+(r1+(r2-r1)*progress)*cell);
        ctx.stroke(); ctx.restore();
      }
    };
    if (animate && g.last_move) {
      const start=performance.now(), duration=g.win_line?.length?390:185;
      const tick=now=>{
        if (!cv.isConnected || gmHover) return;
        const progress=Math.min(1,Math.max(0,(now-start)/duration));
        paint(progress);
        if (progress<1) requestAnimationFrame(tick);
      };
      tick(start);
    } else paint();

    const posFromEvent = (e) => {
      const rect = cv.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (W / rect.width);
      const y = (e.clientY - rect.top) * (W / rect.height);
      const c = Math.round((x - pad) / cell);
      const r = Math.round((y - pad) / cell);
      return (r >= 0 && r < 15 && c >= 0 && c < 15) ? [r, c] : null;
    };
    if (!myTurn) return;
    const note = document.querySelector('.board-info span');
    const savedNote = note.textContent;
    const aim = pos => {
      if (String(gmHover) === String(pos)) return;
      gmHover = pos;
      note.textContent = pos ? ('瞄准 ' + coord(14 - pos[0], pos[1]) + (g.board[pos[0]][pos[1]] === -1 ? '' : ' · 此处有子')) : savedNote;
      paint();
    };
    const play = p => {
      Kit.lens(cv,null);
      if(!p||g.board[p[0]][p[1]]!==-1){restore();return}
      aim(Kit.confirm?p:null);
      Kit.choose(g,'move',{r:p[0],c:p[1]},coord(14-p[0],p[1]));
    };
    const restore=()=>{Kit.lens(cv,null);const p=Kit.pending;aim(p?[p.r,p.c]:null)};
    cv.style.cursor = 'crosshair';
    cv.style.touchAction = 'none';
    cv.oncontextmenu=e=>e.preventDefault();
    cv.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      cv.setPointerCapture(e.pointerId);
      const p=posFromEvent(e);aim(p);
      if(e.pointerType!=='mouse')Kit.lens(cv,p);
    };
    cv.onpointermove=e=>{
      if(!e.isPrimary)return;
      const p=posFromEvent(e);
      if(!Kit.pending||cv.hasPointerCapture(e.pointerId))aim(p);
      if(e.pointerType!=='mouse'&&cv.hasPointerCapture(e.pointerId))Kit.lens(cv,p);
    };
    cv.onpointerup = e => {
      if (e.isPrimary && e.button === 0 && cv.hasPointerCapture(e.pointerId)) play(posFromEvent(e));
    };
    cv.onpointerleave=cv.onpointercancel=cv.onblur=restore;
    cv.onfocus=()=>{
      if(cv.matches(':focus-visible')){
        const p=gmHover||[7,7];
        gmHover=null;aim(p);
      }
    };
    cv.onkeydown = e => {
      const dir = {ArrowRight:[0,1],ArrowLeft:[0,-1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];
      if(e.key==='Escape'){Kit.reset();aim(null);return}
      if (dir) {
        e.preventDefault();
        aim(gmHover ? gmHover.map((n,i)=>Math.max(0,Math.min(14,n+dir[i]))) : [7,7]);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if(!e.repeat){
          if(Kit.pending&&String(gmHover)===String([Kit.pending.r,Kit.pending.c]))Kit.commit();
          else play(gmHover||[7,7]);
        }
      }
    };
  }

  function xqScorebook(g) {
    if(!g.notation?.length)return '';
    const n=g.notation.length;
    const rows=g.notation.map((label,i)=>
      (i%2?'':'<small>'+(i/2+1)+'</small>')+'<button type="button" class="xq-move" data-xq-ply="'+(i+1)+'" aria-current="'+(i===n-1)+'" '+
      (g.replay?'':'disabled')+'>'+esc(label)+'</button>').join('');
    return '<details class="xq-notes"><summary>棋谱 · '+n+' 手<span>'+esc(g.notation.slice(-2).join('　'))+
      '</span></summary><div class="xq-list">'+rows+'</div></details>';
  }

  function drawXiangqi(g, myTurn, animate = false) {
    const cv = document.getElementById('xq-cv');
    if (!cv) return;
    cv.refreshNotation = () => drawXiangqi(g,myTurn);
    const ctx = sharpBoard(cv, 460, 510);
    const W = 460, Hh = 510, flip = g.my_side === 1;
    const cell = 46, ox = 46, oy = 48;
    const toScreen = (r, c) => [ox + (flip ? 8 - c : c) * cell, oy + (flip ? 9 - r : r) * cell];

    // A lacquered frame surrounds a warm bamboo board. The linework and the
    // landscape in the river use board coordinates, never a stretched bitmap.
    const grad=(x,y,a,b,...colors)=>{
      const paint=ctx.createLinearGradient(x,y,a,b);
      colors.forEach((color,i)=>paint.addColorStop(i/(colors.length-1),color));return paint;
    };
    const ink='#693e27',tau=2*Math.PI;
    const outline=(x,y,w,h,color,width)=>{
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.strokeRect(x,y,w,h);
    };
    ctx.fillStyle=grad(0,0,W,Hh,'#204f49','#112e37','#29554f','#142d37');ctx.fillRect(0,0,W,Hh);
    outline(4,4,W-8,Hh-8,'#c99b58',1.3);
    outline(8,8,W-16,Hh-16,'#639382',.8);
    ctx.fillStyle=grad(0,18,W,480,'#efd09b','#ffe8bc','#f4d09a','#ffe3ac','#e2b478');
    ctx.fillRect(15,25,W-30,Hh-50);
    outline(14,24,W-28,Hh-48,'#ecc581',1.4);
    outline(17,27,W-34,Hh-54,'#b17d4b',1.1);
    for(let y=31;y<482;y+=3){
      const d=Math.sin(y*.096)*4, left=y%2?18:36;
      ctx.strokeStyle=y%4?'#9758310d':'#fff8df44';ctx.lineWidth=.85;
      ctx.beginPath();ctx.moveTo(left,y);ctx.bezierCurveTo(144,y-d,280,y+d,437,y);ctx.stroke();
    }
    for(const x of [14,446])for(const y of [14,496]){
      ctx.save();ctx.translate(x,y);ctx.scale(x===14?1:-1,y===14?1:-1);
      outline(-3,-3,8,8,'#f3cf84',1.6);outline(-1,-1,7,7,'#b38755',1);
      ctx.fillStyle='#f5d193';ctx.fillRect(9,0,13,2);ctx.fillRect(-2,10,2,15);ctx.restore();
    }
    // Layered ink landscape and ripples between the banks.
    const river=oy+4*cell;
    ctx.save();
    ctx.translate(ox,river);
    ctx.beginPath();ctx.rect(0,0,8*cell,cell);ctx.clip();
    ctx.fillStyle=grad(0,0,0,cell,'#dab780','#f9e4b9','#c0c8a4');
    ctx.fillRect(0,0,8*cell,cell);
    ctx.beginPath();ctx.arc(181,16,11,0,tau);ctx.fillStyle='#c95536a1';ctx.fill();
    for (let i=0;i<3;i++){
      ctx.beginPath();ctx.moveTo(0,46);
      for(let x=0;x<=8*cell;x+=2){
        const y=19+8*i + Math.sin(x*.044+i*3)*7 + Math.cos(x*.122+i)*3.7+Math.cos(x*.43+i);
        ctx.lineTo(x,y);
      }
      ctx.lineTo(8*cell,47);ctx.closePath();ctx.fillStyle=['#68837756','#42736566','#24595686'][i];ctx.fill();
    }
    ctx.fillStyle='#f7dfab9a';
    for(let i=0;i<30;i++)ctx.fillRect((i*83)%366,38+(i%5)*1.5,4+i%17,.8);
    ctx.restore();
    outline(ox-5,oy-5,8*cell+10,9*cell+10,'#94562b',2.5);
    outline(ox-2,oy-2,8*cell+4,9*cell+4,'#fff0c7',1.2);
    ctx.strokeStyle=ink;ctx.lineWidth=1.25;ctx.lineJoin='round';
    for (let r = 0; r < 10; r++) {
      ctx.beginPath(); ctx.moveTo(ox, oy + r * cell); ctx.lineTo(ox + 8 * cell, oy + r * cell); ctx.stroke();
    }
    for (let c = 0; c < 9; c++) {
      if (c === 0 || c === 8) {
        ctx.beginPath(); ctx.moveTo(ox + c * cell, oy); ctx.lineTo(ox + c * cell, oy + 9 * cell); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.moveTo(ox + c * cell, oy); ctx.lineTo(ox + c * cell, oy + 4 * cell); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ox + c * cell, oy + 5 * cell); ctx.lineTo(ox + c * cell, oy + 9 * cell); ctx.stroke();
      }
    }
    for (const r0 of [0, 7]) {
      ctx.beginPath(); ctx.moveTo(ox + 3 * cell, oy + r0 * cell); ctx.lineTo(ox + 5 * cell, oy + (r0 + 2) * cell); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ox + 5 * cell, oy + r0 * cell); ctx.lineTo(ox + 3 * cell, oy + (r0 + 2) * cell); ctx.stroke();
    }
    // Traditional star markers at cannon & pawn positions
    const stars = [[2,1],[2,7],[7,1],[7,7],[3,0],[3,2],[3,4],[3,6],[3,8],[6,0],[6,2],[6,4],[6,6],[6,8]];
    for (const [sr, sc] of stars) {
      const [sx, sy] = toScreen(sr, sc);
      for (const [dx, dy] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
        if ((sx === ox && dx < 0) || (sx === ox + 8 * cell && dx > 0)) continue;
        ctx.beginPath();
        ctx.moveTo(sx + dx * 4, sy + dy * 10); ctx.lineTo(sx + dx * 4, sy + dy * 4); ctx.lineTo(sx + dx * 10, sy + dy * 4);
        ctx.stroke();
      }
    }
    ctx.font=window.ArcadeLang?.en?'700 21px Georgia,serif':'900 25px "STKaiti","KaiTi","Songti SC",serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    for(const [label,col] of [['楚 河',2],['漢 界',6]]){
      const x=ox+col*cell,y=oy+4.5*cell+1;
      ctx.strokeStyle='#f8dfb2c9';ctx.lineWidth=3;ctx.strokeText(label,x,y);
      ctx.fillStyle='#4b351e';ctx.fillText(label,x,y);
    }
    ctx.font='bold 13px "STKaiti","KaiTi",serif';ctx.fillStyle='#ffdd9e';
    for(let i=0;i<9;i++){
      const x=ox+i*cell;
      ctx.fillText(flip?'一二三四五六七八九'[i]:String(i+1),x,15);
      ctx.fillText(flip?String(9-i):'九八七六五四三二一'[i],x,Hh-14);
    }
    function corners(x,y,color){
      ctx.save();ctx.lineCap='round';
      for(const dx of [-1,1])for(const dy of [-1,1]){
        ctx.beginPath();ctx.moveTo(x+dx*21,y+dy*13);ctx.lineTo(x+dx*21,y+dy*21);ctx.lineTo(x+dx*13,y+dy*21);
        ctx.strokeStyle='#18252caa';ctx.lineWidth=4.4;ctx.stroke();
        ctx.strokeStyle=color;ctx.lineWidth=2.7;ctx.stroke();
      }
      ctx.restore();
    }
    if(g.last_move?.length===4){
      const [r,c,a,b]=g.last_move;
      const [x,y]=toScreen(r,c);
      ctx.fillStyle='#1d8d8b33';ctx.beginPath();ctx.arc(x,y,17,0,tau);ctx.fill();
      corners(x,y,'#74e1db');corners(...toScreen(a,b),'#ffe976');
    }

    // Legal move markers
    const legal = g.legal_moves || [];
    const notation=move=>g.legal_labels?.[legal.indexOf(move)]||coord(move[2],move[3]);
    if (myTurn) {
      const info = document.querySelector('.board-info span');
      const n = xqSel ? legal.filter(m=>m[0]===xqSel[0] && m[1]===xqSel[1]).length : 0;
      const aim=cv.drag?.target||cv.nav;
      const step=xqSel&&aim&&legal.find(([a,b,y,x])=>a===xqSel[0]&&b===xqSel[1]&&aim[0]===y&&aim[1]===x);
      const capture=step&&g.board[step[2]][step[3]];
      info.textContent = step?notation(step)+(capture!=='.'?' · 吃'+XQ_NAMES[capture]:''):
        xqSel ? `${XQ_NAMES[g.board[xqSel[0]][xqSel[1]]]} · 有 ${n} 种走法` : g.last_msg;
    }
    if (xqSel) {
      for (const [r1, c1, r2, c2] of legal) {
        if (r1 === xqSel[0] && c1 === xqSel[1]) {
          const [tx, ty] = toScreen(r2, c2);
          const hasCap = g.board[r2][c2] !== '.';
          ctx.beginPath(); ctx.arc(tx, ty, hasCap ? 21 : 8, 0, Math.PI * 2);
          if (hasCap) { ctx.strokeStyle='#e42e28';ctx.lineWidth=4;ctx.stroke();corners(tx,ty,'#ff6c5b'); }
          else { ctx.fillStyle='#137e63';ctx.fill();ctx.strokeStyle='#c8ffe3';ctx.lineWidth=1.8;ctx.stroke(); }
        }
      }
    }

    // Keep the board stable while the moving piece slides along the actual path.
    const last = g.last_move, moving = animate && last && last.length === 4;
    function piece(r,c,x,y) {
      const ch = g.board[r][c];
      if (ch === '.') return;
      const isRed = ch === ch.toUpperCase();
      const sel = xqSel && xqSel[0] === r && xqSel[1] === c;
      const warn=ch.toUpperCase()==='K' && g.last_detail?.check &&
        (isRed?1:0)===g.last_detail.side;
      const accent=isRed?'#a8251b':'#17394a';
      ctx.save();ctx.translate(x,y);
      const ring=(dy,r,color,w=0)=>{
        ctx.beginPath();ctx.arc(0,dy,r,0,tau);
        if(w){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke();}
        else{ctx.fillStyle=color;ctx.fill();}
      };
      if(sel || warn){
        ring(0,22.4,warn?'#f43930':'#25bd91');
        ring(0,21.5,warn?'#ffe484':'#86ffda',1.8);
      }
      ctx.shadowColor='#48240d69';ctx.shadowOffsetY=2;ctx.shadowBlur=3;
      ring(1.6,19.7,'#734020');
      ctx.shadowColor='transparent';
      ring(0,19.6,grad(-7,-17,9,20,'#fff7d5','#bf8244','#aa7036','#6d3920'));
      ring(-.95,18.5,grad(-12,-15,10,19,'#fffbea','#ffedc9','#edc08c'));
      ring(-.7,17.3,accent,1.4);ring(-.7,15.3,isRed?'#c6704988':'#4165659c',.8);
      ctx.beginPath();ctx.arc(0,-.5,18.6,3.5,5.4);ctx.strokeStyle='#fffadb';ctx.lineWidth=1.45;ctx.stroke();
      ctx.font='900 24.5px "STKaiti","KaiTi","Songti SC","Noto Serif CJK SC",serif';
      ctx.fillStyle='#fff7d5';ctx.fillText(XQ_NAMES[ch]||ch,.1,1.25);
      ctx.fillStyle=accent;ctx.fillText(XQ_NAMES[ch]||ch,0,.15);
      ctx.restore();
      if(sel)corners(x,y,'#7bfdda');
    }
    for (let r=0; r<10; r++) for (let c=0;c<9;c++) {
      if (moving && r===last[2] && c===last[3]) continue;
      piece(r,c,...toScreen(r,c));
    }
    if (moving) {
      const [r,c,y,x]=last, [x0,y0]=toScreen(r,c), [x1,y1]=toScreen(y,x);
      const start=performance.now(), token=Symbol();
      cv.slide=token;
      const stationary=document.createElement('canvas');
      stationary.width=cv.width; stationary.height=cv.height;
      stationary.getContext('2d').drawImage(cv,0,0);
      const tick=now=>{
        if (cv.slide!==token || !cv.isConnected) return;
        const t=Math.min(1,Math.max(0,(now-start)/205)), ease=1-(1-t)**3;
        ctx.drawImage(stationary,0,0,W,Hh);
        if (g.last_detail?.capture!=='.') {
          ctx.save(); ctx.globalAlpha=1-t; ctx.strokeStyle='#b91c1c'; ctx.lineWidth=4;
          ctx.beginPath(); ctx.arc(x1,y1,21+15*t,0,2*Math.PI);ctx.stroke();ctx.restore();
        }
        piece(y,x,x0+(x1-x0)*ease,y0+(y1-y0)*ease);
        if(t<1) requestAnimationFrame(tick);
      };
      tick(start);
    } else cv.slide=null;

    if(!myTurn)return;
    if(Kit.pending?.r2!=null)corners(...toScreen(Kit.pending.r2,Kit.pending.c2),'#bdfaff');
    if(cv.nav)corners(...toScreen(...cv.nav),'#71f1db');
    if(cv.drag?.target){
      const {target:[r,c],from}=cv.drag;
      const good=legal.some(([a,b,i,j])=>a===from[0]&&b===from[1]&&r===i&&c===j);
      const [x,y]=toScreen(r,c);
      if(good){
        ctx.save();ctx.globalAlpha=.78;piece(...from,x,y);ctx.restore();
      }
      corners(x,y,good?'#6cffdb':'#ff9573');
    }
    const local=e=>{
      const rect=cv.getBoundingClientRect();
      const x=(e.clientX-rect.left)*W/rect.width, y=(e.clientY-rect.top)*Hh/rect.height;
      const sc=Math.round((x-ox)/cell),sr=Math.round((y-oy)/cell);
      if(sr<0||sr>9||sc<0||sc>8)return null;
      return flip?[9-sr,8-sc]:[sr,sc];
    };
    const target=(r,c)=>{
      if (xqSel) {
        const match=legal.find(([a,b,y,x])=>a===xqSel[0]&&b===xqSel[1]&&y===r&&x===c);
        if(match){
          if(!Kit.confirm)xqSel=null;
          Kit.choose(g,'move',{r1:match[0],c1:match[1],r2:r,c2:c},notation(match));
          if(Kit.confirm)drawXiangqi(g,myTurn);
          return;
        }
      }
      Kit.reset();
      const ch=g.board[r][c];
      const mine=ch!=='.'&&((ch===ch.toUpperCase())===(g.my_side===0));
      if(mine&&!legal.some(m=>m[0]===r&&m[1]===c)){
        drawXiangqi(g,myTurn);
        H.toast('这枚棋子当前无法移动');
        return;
      }
      xqSel=mine&&String(xqSel)!==String([r,c])?[r,c]:null;
      if(xqSel)H.sfx('select');
      drawXiangqi(g,myTurn);
    };
    cv.style.touchAction='none';
    cv.oncontextmenu=e=>e.preventDefault();
    cv.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return;
      cv.nav=null;
      const from=local(e);
      if(!from)return;
      cv.setPointerCapture(e.pointerId);
      cv.drag={from,own:legal.some(([r,c])=>r===from[0]&&c===from[1]),start:[e.clientX,e.clientY]};
    };
    cv.onpointermove=e=>{
      if(!cv.drag||!e.isPrimary)return;
      const d=cv.drag;
      if(!d.moved&&Math.hypot(e.clientX-d.start[0],e.clientY-d.start[1])<7)return;
      d.moved=true;
      if(!d.own)return;
      const aim=local(e);
      if(String(aim)===String(d.target))return;
      if(!d.picked){
        Kit.reset();xqSel=d.from;d.picked=true;H.sfx('select');
      }
      d.target=aim;
      drawXiangqi(g,myTurn);
    };
    cv.onpointerup=e=>{
      if(!cv.drag||!e.isPrimary)return;
      const d=cv.drag, end=local(e);
      cv.drag=null;
      if(!end||d.moved&&(!d.own||String(d.from)===String(end))){
        drawXiangqi(g,myTurn);return;
      }
      target(...end);
    };
    cv.onpointercancel=()=>{cv.drag=null;drawXiangqi(g,myTurn)};
    cv.onfocus=()=>{
      if(cv.matches(':focus-visible')){
        cv.nav= cv.nav || [flip?0:9,4]; drawXiangqi(g,myTurn);
      }
    };
    cv.onblur=()=>{if(cv.nav){cv.nav=null;drawXiangqi(g,myTurn)}};
    cv.onkeydown=e=>{
      if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
      const dir={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];
      if(e.key==='Escape'){cv.nav=xqSel=null;Kit.reset();drawXiangqi(g,myTurn);return}
      if(!dir&&![' ','Enter'].includes(e.key))return;
      e.preventDefault();
      if(!cv.nav)cv.nav=[flip?0:9,4];
      else if(dir)cv.nav=cv.nav.map((v,k)=>Math.max(0,Math.min(9-k,v+(flip?-1:1)*dir[k])));
      if(dir)drawXiangqi(g,myTurn);
      else if(!e.repeat){
        const p=Kit.pending;
        if(p&&p.r2===cv.nav[0]&&p.c2===cv.nav[1])Kit.commit();
        else target(...cv.nav);
      }
    };
  }

  // For touch and pen, preview a target under the pointer instead of treating
  // the initial point of contact as a final choice. Native clicks still handle
  // mouse, switch controls and keyboard activation.
  function dragTargets(grid,selector,preview,submit,clear,mouse=false){
    const hit=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest(selector);
    let held=null, last=null, completed=0;
    grid.classList.add('drag-targets');
    grid.addEventListener('pointerdown',e=>{
      if((e.pointerType==='mouse'&&!mouse)||!e.isPrimary||e.button!==0)return;
      const btn=hit(e);
      if(!btn||!grid.contains(btn))return;
      held=e.pointerId;last=btn;
      grid.setPointerCapture(held);preview(btn);
    });
    grid.addEventListener('pointermove',e=>{
      if(held!==e.pointerId)return;
      const target=hit(e),btn=target&&grid.contains(target)?target:null;
      if(btn===last)return;
      last=btn;
      if(last)preview(last);else clear();
    });
    function up(e){
      if(e.type==='lostpointercapture'&&e.target!==grid)return;
      if(held!==e.pointerId)return;
      const btn=hit(e);
      held=last=null;completed=performance.now();
      clear();
      if(e.type==='pointerup'&&btn&&!btn.disabled&&grid.contains(btn))submit(btn);
    }
    grid.addEventListener('pointerup',up);
    grid.addEventListener('pointercancel',up);
    grid.addEventListener('lostpointercapture',up);
    grid.addEventListener('contextmenu',e=>e.preventDefault());
    grid.addEventListener('click',e=>{
      if(e.detail&&completed&&performance.now()-completed<480){
        e.preventDefault();e.stopImmediatePropagation();
      }
    },true);
  }
  // One tab stop per sea. Left/right wrap across rows so a run of previous
  // shots can never make the remaining targets unreachable by keyboard.
  function fleetKeys(grid,cells,deployment=false){
    const first=cells.find(c=>!c.disabled);
    if(!first)return;
    cells.forEach(c=>c.tabIndex=c===first?0:-1);
    let anchor=first;
    grid.addEventListener('focusin',e=>{
      if(!e.target.matches('.bs-cell:enabled'))return;
      anchor.tabIndex=-1;anchor=e.target;anchor.tabIndex=0;
    });
    grid.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return;
      if(deployment&&e.key.toLowerCase()==='r'){
        e.preventDefault();if(!e.repeat)window.GameRenderers.board.rotateShip();return;
      }
      let next=cells.indexOf(e.target);
      const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-10,ArrowDown:10,Home:1,End:-1}[e.key];
      if(!step||next<0)return;
      e.preventDefault();
      if(e.key==='Home')next=-1;
      if(e.key==='End')next=cells.length;
      do next+=step;while(cells[next]?.disabled);
      cells[next]?.focus({preventScroll:true});
    });
  }
  function bindTargets(el,g){
    const c4=g.subgame==='connect4', ot=g.subgame==='othello', sea=g.subgame==='battleship';
    if(!c4&&!ot&&!sea)return;
    const grid=el.querySelector(c4?'.c4-rack':ot?'.ot-board':'.bs-board-box:first-child .bs-grid');
    const selector=c4?'.c4-col':ot?'.ot-cell':'.bs-cell';
    const buttons=[...grid.querySelectorAll(selector)];
    const info=el.querySelector('.board-info span'), saved=info.textContent;
    const clear=()=>{
      for(const t of grid.querySelectorAll('.aim-hover,.will-turn'))t.classList.remove('aim-hover','will-turn');
      const p=Kit.pending;
      info.textContent=p?'已选 '+(c4?'第 '+(p.c+1)+' 列':coord(p.r,p.c)):saved;
    };
    const spot=btn=>{
      const i=buttons.indexOf(btn), n=ot?8:10;
      return c4?{c:i}:{r:Math.floor(i/n),c:i%n};
    };
    const preview=btn=>{
      clear();
      if(!btn||btn.disabled)return;
      const {r,c}=spot(btn);
      btn.classList.add('aim-hover');
      const pinned=grid.querySelector('.pinned-cell');
      const prefix=pinned===btn?'已选 ':pinned?'预览 ':'';
      info.textContent=prefix+(c4?'第 '+(c+1)+' 列':sea?(prefix?'':'开火位置 · ')+coord(r,c):coord(r,c)+' · 可翻 '+g.flip_counts[r+','+c]+' 枚');
      if(ot){
        for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){
          if(!dr&&!dc)continue;
          let y=r+dr,x=c+dc,seq=[];
          while(g.board[y]?.[x]===1-g.my_side){seq.push(buttons[8*y+x]);y+=dr;x+=dc}
          if(g.board[y]?.[x]===g.my_side)seq.forEach(n=>n.classList.add('will-turn'));
        }
      }
    };
    const submit=btn=>{
      if(btn.disabled)return;
      const {r,c}=spot(btn);
      Kit.choose(g,sea?'fire':'move',c4?{c}:{r,c},c4?'第 '+(c+1)+' 列':coord(r,c),btn);
      if(Kit.confirm)preview(btn);
    };
    for(const btn of buttons){
      btn.onclick=()=>submit(btn);
      btn.onpointerenter=e=>{if(e.pointerType==='mouse')preview(btn)};
      btn.onpointerleave=e=>{if(e.pointerType==='mouse')clear()};
      btn.onfocus=()=>preview(btn);
      btn.onblur=clear;
    }
    if(sea)fleetKeys(grid,buttons);
    grid.addEventListener('keydown',e=>{
      if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
      const btn=e.target.closest(selector);
      const index=buttons.indexOf(btn);
      if(index<0)return;
      if(e.key==='Escape'){
        Kit.reset();clear();
        return;
      }
      if(e.key==='Enter'||e.key===' '){
        e.preventDefault();
        if(!e.repeat){
          if(btn.classList.contains('pinned-cell'))Kit.commit();
          else submit(btn);
        }
        return;
      }
      if(sea)return;
      const direction={ArrowUp:[-1,0],ArrowDown:[1,0],ArrowLeft:[0,-1],ArrowRight:[0,1]}[e.key];
      if(!direction||c4&&direction[0])return;
      e.preventDefault();
      const [dy,dx]=direction, n=ot?8:7;
      // Reversi's legal squares may lie on disconnected diagonals. Seek
      // the nearest playable square in the requested half of the board.
      let nearest=null,best=Infinity;
      for(const [i,node] of buttons.entries()){
        if(node.disabled)continue;
        const y=Math.floor(i/n)-Math.floor(index/n),x=i%n-index%n;
        if(y*dy+x*dx<=0)continue;
        const d=Math.hypot(x,y)+Math.abs(x*dy-y*dx);
        if(d<best){nearest=node;best=d}
      }
      nearest?.focus();
    });
    dragTargets(grid,selector,preview,submit,clear);
  }

  function renderConnect4(g, myTurn) {
    const winSet = new Set((g.win_line || []).map(([r, c]) => `${r},${c}`));
    const cols = g.board[0].map((_, c) => {
      const can = myTurn && g.board[0][c] === -1;
      const landing = g.board.reduce((found, row, r) => row[c] === -1 ? r : found, -1);
      const drop = g.last_move?.[1]===c?g.last_move[0]:-1;
      const slots = g.board.map((row, r) => {
        const val = row[c];
        const win = winSet.has(r+','+c);
        const last = g.last_move && g.last_move[0] === r && g.last_move[1] === c;
        const cls = [val < 0 ? 'hole' : 'p'+val, win ? 'win' : '', last ? 'last' : '', can && landing === r ? 'target' : ''];
        // Each circular aperture shows a different slice of the same fall.
        // The frame remains in front of the disc throughout its trajectory.
        const moving=drop>=r,disc=moving?g.board[drop][c]:val;
        const anim=moving?` style="--from:${-1-r};--to:${drop-r};--time:${Math.round(Math.sqrt(drop+1)*142+86)}ms"`:'';
        return `<span class="c4-slot ${cls.join(' ')}" aria-hidden="true">${disc<0?'':`<i class="c4-disc disc-${disc}${moving?' falling':''}"${anim}></i>`}</span>`;
      }).join('');
      return `<button type="button" class="c4-col" aria-label="第 ${c+1} 列，${landing<0?'已满':'还可落 '+(landing+1)+' 枚'}" ${can ? '' : 'disabled'}>
        <span>${can ? '▾' : c+1}</span>${slots}</button>`;
    }).join('');
    return `<div class="c4-rack" style="--stone:${g.my_side===0?'#ff8080':'#fde047'}">${cols}</div>`;
  }

  function renderOthello(g, myTurn) {
    const flipped = new Set((g.last_detail?.flips||[]).map(String));
    const valid = new Set((g.valid_moves || []).map(([r, c]) => `${r},${c}`));
    const [c0, c1] = g.counts || [2, 2];
    const total = Math.max(1, c0 + c1);
    const pct0 = Math.round((c0 / total) * 100);
    const cells = (g.board || []).map((row, r) =>
      row.map((v, c) => {
        const ok = myTurn && valid.has(`${r},${c}`);
        let inner = '';
        if (v === 0) inner = `<div class="ot-disc b"></div>`;
        else if (v === 1) inner = `<div class="ot-disc w"></div>`;
        else if (ok) inner = `<span class="ot-hint">${g.flip_counts?.[r+','+c] || '·'}</span>`;
        const last = g.last_move && g.last_move[0] === r && g.last_move[1] === c;
        const changed = flipped.has(r+','+c);
        const delay=changed ? 30*Math.max(Math.abs(r-g.last_move[0]),Math.abs(c-g.last_move[1])) : 0;
        const axis=changed?`--ax:${r-g.last_move[0]};--ay:${g.last_move[1]-c};`:'';
        const what=ok?'可翻 '+g.flip_counts[r+','+c]+' 枚':v===0?'黑棋':v===1?'白棋':'空位';
        return `<button class="ot-cell ${last?'last':''} ${changed?'turned':''}" ${ok?'':'disabled'} aria-label="${coord(r,c)}，${what}" style="${axis}--delay:${delay}ms;cursor:${ok ? 'pointer' : 'default'}">${inner}</button>`;
      }).join('')
    ).join('');
    return `<div class="center">
      <div class="ot-score">
        <div class="row" style="justify-content:space-between;margin-bottom:4px">
          <span class="badge">⚫ 黑棋 ${c0}</span><span class="badge">⚪ 白棋 ${c1}</span>
        </div>
        <div style="height:8px;border-radius:99px;background:#e2e8f0;overflow:hidden;border:1px solid var(--border)">
          <div style="height:100%;width:${pct0}%;background:#18181b;transition:width .25s ease"></div>
        </div>
      </div>
      <div class="ot-board">${cells}</div>
    </div>`;
  }

  function renderBattleship(g, myTurn, you) {
    const canEdit = g.phase === 'setup' && !g.players.find(p => p.id === you)?.ready;
    const selected = new Set(canEdit ? g.my_ships[shipIdx].cells.map(String) : []);
    function hulls(ships) {
      const parts = new Map();
      for (const [index,ship] of (ships||[]).entries()) {
        const upright=ship.cells[0][1]===ship.cells[1][1];
        ship.cells.forEach((cell,i)=>{
          const end=i===0?'bow':i===ship.size-1?'stern':'mid';
          parts.set(String(cell),{style:(upright?'vertical ':'horizontal ')+end,letter:'ABCDE'[index],bow:i===0});
        });
      }
      return parts;
    }
    const myShipCells=hulls(g.my_ships), oppShipCells=hulls(g.opp_ships);
    const myShots = g.my_shots || {};
    const oppShots = g.opp_shots || {};

    const colHdrs = `<div></div>` + 'ABCDEFGHIJ'.split('').map((ch) => `<div class="bs-hdr">${ch}</div>`).join('');
    const buildGrid = (isEnemy) => {
      let html = colHdrs;
      for (let r = 0; r < 10; r++) {
        html += `<div class="bs-hdr">${r + 1}</div>`;
        for (let c = 0; c < 10; c++) {
          const k = `${r},${c}`;
          const st = isEnemy ? myShots[k] : oppShots[k];
          const ship = isEnemy ? oppShipCells.get(k) : myShipCells.get(k);
          const can = isEnemy && myTurn && g.phase === 'playing' && !st;
          let cls = 'bs-cell' + (can ? ' shootable' : ''); let txt = '';
          if (st === 'sunk') { cls += ' sunk'; txt = '×'; }
          else if (st === 'hit') { cls += ' hit'; txt = '✷'; }
          else if (st === 'miss') { cls += ' miss'; txt = '•'; }
          else if (ship) {
            cls += ' ship '+ship.style;
            txt = '<i></i>'+(canEdit&&ship.bow?`<b aria-hidden="true">${ship.letter}</b>`:'');
          }
          if (selected.has(k)) cls += ' selected';
          if (g.last_move && g.last_move[1] === r && g.last_move[2] === c && (g.last_move[0] === g.my_side) === isEnemy) cls += ' last';
          const action = canEdit ? `onclick="GameRenderers.board.place(${r},${c})"` : can?'':'disabled';
          const status=({sunk:'已击沉',hit:'已命中',miss:'落空'})[st]||(ship?ship.letter+' 舰':'');
          const deploy=canEdit?`data-deploy="${coord(r,c)}" data-letter="${ship?.letter||''}"`:'';
          html += `<button type="button" class="${cls}" aria-label="${coord(r,c)}${status?'，'+status:''}" title="${coord(r,c)}" ${deploy} ${action}>${txt}</button>`;
        }
      }
      return html;
    };

    if (g.phase === 'setup') {
      return `<div class="center bs-deploy">
        ${canEdit ? `<div class="board-actions bs-fleet-pick" role="group" aria-label="选择舰船并调整方向">
          ${g.my_ships.map((s,i)=>`<button class="sm ${shipIdx===i?'teal':'sec'}" data-deploy="pick${i}"
            aria-label="${'ABCDE'[i]} 舰，长 ${s.size} 格" aria-pressed="${shipIdx===i}"
            onclick="GameRenderers.board.chooseShip(${i})">${'ABCDE'[i]} · ${s.size}</button>`).join('')}
          <button class="sm sec" data-deploy="rotate" aria-label="旋转舰船，当前${shipVertical?'纵向':'横向'}" onclick="GameRenderers.board.rotateShip()">↻ ${shipVertical?'纵向':'横向'}</button>
        </div>
        <div class="board-tip bs-heading" role="status">${'ABCDE'[shipIdx]} 舰 · 轻点起点，向${shipVertical?'下':'右'}放置 ${g.my_ships[shipIdx].size} 格</div>` : ''}
        <div class="bs-board-box"><div class="bs-grid" role="group" aria-label="我方舰队">${buildGrid(false)}</div></div>
        ${canEdit ? `<div class="board-actions bs-lock">
          <button class="sec" data-deploy="shuffle" onclick="Hub.sfx('click');Hub.sendAction('randomize',{match_id:'${g.match_id}',layout:${g.layout??0}})">随机重排</button>
          <button class="gold" onclick="Hub.sfx('good');Hub.sendAction('ready',{match_id:'${g.match_id}',layout:${g.layout??0}})">确认布舰</button>
        </div>` : ''}
      </div>`;
    }
    const stat = shots => {
      const all = Object.values(shots);
      const hits=all.filter(s=>s!=='miss').length;
      return `开火 ${all.length} 次 · 命中 ${hits} 次`;
    };
    return `<div class="bs-wrap">
      <div class="bs-board-box center"><div class="bs-name enemy">敌方雷达 · 剩 ${g.opp_remaining} 艘</div>
        <div class="bs-grid">${buildGrid(true)}</div><div class="bs-log">我方${stat(myShots)}</div></div>
      <div class="bs-board-box center bs-defense ${expandedFleet?'expanded':''}">
        <div class="bs-name">我方舰队 · 剩 ${g.my_remaining} 艘</div>
        <div class="bs-grid">${buildGrid(false)}</div>
        <div class="bs-log">敌方${stat(oppShots)}</div>
        <button type="button" class="sm sec" aria-label="切换舰队视图" onclick="GameRenderers.board.toggleFleet()"></button>
      </div>
    </div>`;
  }
})();
