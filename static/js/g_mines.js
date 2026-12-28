/* Multiplayer Minesweeper. Only reason from the cells already on screen. */
(function () {
  'use strict';
  const H=window.Hub,esc=H.esc;
  const motion=()=>!RoomUI.reduced();
  const coord=(r,c)=>String.fromCharCode(65+c)+(r+1);
  const clueRule='直接照用线索超过一半时，保留通关成绩，不记个人胜利和房间加分。';
  let msFlagMode=false;
  const NUM_COLORS = ['', '#60a5fa', '#4ade80', '#f87171', '#c084fc', '#fb923c', '#2dd4bf', '#f8fafc', '#94a3b8'];
  let msTimer, msRound, msZoom = false, bound=null;
  function detach(){
    clearInterval(msTimer);msRound='';
    bound?.dispose();bound=null;
  }
  function mineTime(seconds) {
    return [Math.floor(seconds / 60), Math.floor(seconds % 60)].map(v=>String(v).padStart(2,'0')).join(':');
  }
  window.GameRenderers.minesweeper = {
    cleanup:detach,
    onReconnect(){
      if(!bound)return;
      bound.cancelPress(true);
      bound.clearPreview();
      bound.recovering=true;
    },
    render(el, S, isHost) {
      clearInterval(msTimer);
      const g = S.game;
      const race = g.options.mode === 'race', timed = g.options.mode === 'challenge';
      if (g.phase === 'lobby') {
        detach();
        const opts = (key, values) => values.map(([k,v]) =>
          `<button class="sm ${g.options[key] === k ? 'teal' : 'sec'}" ${isHost ? '' : 'disabled'}
            onclick="Hub.sendAction('set_options',{${key}:'${k}'})">${v}</button>`
        ).join('');
        const extra = `
          <div class="board-actions">${opts('mode', [['coop','合作排雷'], ['race','竞速抢分'], ['challenge','限时挑战']])}</div>
          <div class="board-tip">${timed ? `首挖后倒计时 ${({easy:90,medium:180,hard:300})[g.options.diff]} 秒，在倒计时结束前合作排完雷区。` : race ? '安全格加 1 分，踩雷扣 10 分。翻开过安全格的玩家中最高分者获胜。' : '翻开所有安全格，一起完成排雷。'}${race?'':' 开出安全格或正确标雷，通关后获得房间加分。'}</div>
          <div class="board-actions">${opts('diff', [['easy','初级 12×12 · 20 雷'],['medium','中级 16×16 · 40 雷'],['hard','高级 24×16 · 70 雷']])}</div>`;
        el.innerHTML = H.renderLobbyPanel('多人联机扫雷', '首次挖掘必定安全，踩雷会暂停操作 3 秒。', extra, isHost, S);
        return;
      }
      const playing = g.phase === 'playing';
      const key = [S.code,g.match_id,g.w,g.h].join('/');
      let grid = el.querySelector('.ms-grid');
      const fresh = msRound!==key || !grid || (playing && grid.dataset.ended);
      if (fresh) {
        detach();
        msFlagMode = msZoom = false;
        msRound = key;
        // Keep cells mounted between server pushes. A teammate's move must not cancel a long press.
        el.innerHTML = `
          <div class="ms-outcome"></div>
          <div class="ms-status"></div>
          <div class="ms-progress"><i></i></div>
          <div class="board-actions ms-actions">
            <button class="sm teal" onclick="GameRenderers.minesweeper.mode(false)">挖掘</button>
            <button class="sm sec" onclick="GameRenderers.minesweeper.mode(true)">⚑ 插旗</button>
            <button class="sm sec" onclick="GameRenderers.minesweeper.zoom()">放大雷区</button>
            <button class="sm sec" data-hint onclick="GameRenderers.minesweeper.hint()">找线索</button>
            <button class="sm teal" data-keep-frame onclick="GameRenderers.minesweeper.card()" hidden>保存战报</button>
          </div>
          <div class="ms-clue" hidden><span role="status"></span><button class="sec" aria-label="关闭线索" type="button">${Lounge.icon('close')}</button></div>
          <div class="ms-grid" style="--n:${g.w};--aspect:${g.w/g.h}"></div>
          <div class="ms-nav" hidden><canvas width="240" height="160" aria-label="雷区缩略图，点击定位"></canvas>
            <span>滑动查看雷区<br>轻点缩略图定位</span></div>
          <div class="ms-scores"></div>
          <div class="board-tip ms-tip"></div>`;
        grid = el.querySelector('.ms-grid');
        grid.innerHTML = g.grid.map((row,r)=>row.map((_,c)=>
          `<button type="button" data-r="${r}" data-c="${c}" class="ms-cell"></button>`
        ).join('')).join('');
        bindMineGrid(grid);
        bindMap(grid);
        bound=grid;
        el.querySelector('.ms-clue button').onclick=()=>clearClue(grid);
      }
      if (!playing) {
        grid.dataset.ended='1';
        el.querySelector('.ms-outcome').innerHTML = H.renderEndedBanner(g.winner,isHost)+
          (g.winner?.assisted?.length?'<div class="board-tip">辅助通关保留挖掘成绩，不记个人胜利和房间加分。</div>':'');
      }
      const sorted = [...g.players].sort((a,b)=>b.points-a.points);
      const scores = sorted.map(p => `<span class="ms-score" style="--seat:${esc(p.color)}">${esc(p.name)}${p.id===S.you?'（我）':''} ${p.points} 分 ${g.winner?.assisted?.includes(p.id)?'<small>辅助通关</small>':''}<b data-stun="${p.stun_ms}"></b></span>`).join('');
      el.querySelector('.ms-scores').innerHTML=scores;

      const serverTime=g.server_time || Date.now()/1000;
      const recent = new Map();
      const last = [...g.players].sort((a,b)=>(b.last?.t||0)-(a.last?.t||0))[0]?.last;
      for (const p of g.players) if (p.last && serverTime - p.last.t < 4) recent.set(p.last.r*g.w+p.last.c,p);
      const quiet = fresh || grid.recovering;
      grid.recovering=false;
      const animate = !quiet && motion();
      const focused=grid.contains(document.activeElement)&&(grid.keyboard||document.activeElement.matches(':focus-visible'))?
        document.activeElement:null;
      let opened=0,bombs=0,detonated=false,newCells=0,flagChanged=false;
      const owners=new Map(g.players.map(p=>[p.id,p]));
      g.grid.forEach((row,r)=>row.forEach((v,c)=>{
        if (v>=0) opened++;
        if (v===-3) bombs++;
        const index = r*g.w+c;
        const node = grid.children[index];
        const author = recent.get(index);
        if (author) {
          node.style.setProperty('--hl',author.color);
          if (node.dataset.recent!==String(author.last.t)) {
            node.dataset.recent=author.last.t;
            node.classList.remove('recent');
            node.style.setProperty('--age','-'+Math.max(0,serverTime-author.last.t)+'s');
            node.classList.add('recent');
          }
        } else node.classList.remove('recent');
        const previous = Number(node.dataset.value);
        node.disabled = !playing || !(v===-1||v===-2||v>0);
        const owner=owners.get(g.flag_owners?.[r+','+c]);
        const priorOwner=node.title;
        if(v===-2&&owner){
          node.style.setProperty('--flagger',owner.color);
          node.title=owner.name+' 插的旗';
        }else if(node.title){
          node.title='';node.style.removeProperty('--flagger');
        }
        if(previous===v){
          if(priorOwner!==node.title)node.setAttribute('aria-label',coord(r,c)+' '+(node.title||'已插旗'));
          return;
        }
        node.dataset.value=v;
        const cls = v===-1?'':v===-2?'flag':v===-3?'boom':v===-4?'mine':v===-5?'wrong':'open';
        node.className='ms-cell '+cls+(author?' recent':'');
        node.style.color=v>0?NUM_COLORS[v]:'';
        node.textContent=v===-2?'⚑':v===-3||v===-4?'✹':v===-5?'×':v>0?v:'';
        const label=({'-1':'未挖','-2':'已插旗','-3':'踩雷','-4':'地雷','-5':'标记错误','0':'空地'})[v] || v;
        node.setAttribute('aria-label',coord(r,c)+' '+(node.title||label));
        if (!fresh) {
          if(v===-3)detonated=true;
          if(v>=0 && previous<0)newCells++;
          if(v===-2||v===-1&&previous===-2)flagChanged=true;
        }
        if (animate) {
          const delay=last && v>=0 ? Math.min(145,12*Math.hypot(last.r-r,last.c-c)) : 0;
          const effect=v===-3?
            [{filter:'brightness(2.6)',transform:'scale(1.24)'},{filter:'none',transform:'none'}]:
            [{transform:'scale(.73)',backgroundColor:'#659fcc'},{transform:'scale(1.03)',offset:.78},{transform:'none'}];
          node.animate(effect,{duration:v===-3?410:170,delay,easing:'ease-out'});
        }
      }));
      if(!playing||newCells||flagChanged||detonated)clearClue(grid,playing);
      if(!quiet){
        if(detonated)H.sfx('boom');
        else if(newCells)H.sfx(newCells>2?'spread':'uncover');
        else if(flagChanged)H.sfx('flag');
      }
      const status = !opened ? '首挖安全' : `已开 ${opened} / ${g.safe_total} 格`;
      const clockValue=elapsed=>timed ? Math.max(0,Math.ceil(g.time_limit-elapsed)) : elapsed;
      el.querySelector('.ms-status').innerHTML = `
        <span>${timed?'限时':race?'竞速':'合作'} · <b id="ms-time">${mineTime(clockValue(g.elapsed))}</b></span>
        <span data-ms-count>${status}</span><span>${playing ? (g.mines_left<0?`多插 ${-g.mines_left} 旗`:`余雷 ${g.mines_left}`) : `踩雷 ${bombs} 次`}</span>`;
      el.querySelector('.ms-progress i').style.width=(100*opened/g.safe_total)+'%';
      syncMineButtons(el,grid);
      grid.keys(focused);
      grid.refreshPreview();
      if(msZoom)grid.drawMap();
      if(!playing)return;
      // Mode/zoom toggles only update controls, so they cannot reset the countdown or stun.
      const since=performance.now();
      grid.until=since+(g.players.find(p=>p.id===S.you)?.stun_ms||0);
      const clock=el.querySelector('#ms-time');
      const stunned=[...el.querySelectorAll('[data-stun]')].filter(b=>+b.dataset.stun);
      const tick=()=>{
        if (!grid.isConnected) { clearInterval(msTimer);return; }
        const elapsed=performance.now()-since;
        if(g.started_at) {
          const left=clockValue(g.elapsed+elapsed/1000);
          clock.textContent=mineTime(left);
          clock.classList.toggle('urgent',timed && left<=15);
        }
        stunned.forEach(b=>{
          const left=Math.ceil((+b.dataset.stun-elapsed)/1000);
          b.textContent=left>0?`暂停 ${left}s`:'';
        });
      };
      tick();
      msTimer=setInterval(tick,200);
    },
    mode(flag) { msFlagMode=flag; syncMineButtons();bound?.clearPreview(); },
    zoom() {
      const grid=document.querySelector('.ms-grid');
      const {w,h}=H.getState().game;
      const focus=grid.clue?.cell||grid.latest||grid.children[Math.floor(h/2)*w+Math.floor(w/2)];
      msZoom=!msZoom;
      syncMineButtons();
      if(msZoom){center(grid,focus);grid.drawMap()}
      else grid.scrollTop=grid.scrollLeft=0;
    },
    hint() { showClue(document.querySelector('.ms-grid'),H.getState().game); },
    card() { minePrint(H.getState().game); },
  };
  function syncMineButtons(el=document.getElementById('game-stage'),grid=el.querySelector('.ms-grid')) {
    const [dig,flag,zoom,hint,keep]=el.querySelectorAll('.ms-actions button');
    const ended=!!grid.dataset.ended;
    dig.hidden=flag.hidden=ended;
    hint.hidden=ended||H.getState().game.options.mode!=='coop';
    keep.hidden=!ended;
    el.querySelector('.ms-nav').hidden=!msZoom;
    dig.className='sm '+(msFlagMode?'sec':'teal');
    flag.className='sm '+(msFlagMode?'gold':'sec');
    dig.setAttribute('aria-pressed',!msFlagMode);
    flag.setAttribute('aria-pressed',msFlagMode);
    zoom.textContent=msZoom?'适应屏幕':'放大雷区';
    zoom.setAttribute('aria-pressed',msZoom);
    grid.classList.toggle('zoom',msZoom);
    grid.classList.toggle('flagging',msFlagMode&&!ended);
    el.querySelector('.ms-tip').textContent=ended
      ? '✹ 表示地雷，× 表示误插的旗。'
      : '右键或长按插旗。按住数字预览，松手连开。每格 1 分，踩雷扣 10 分并暂停 3 秒。';
  }
  function around(g,r,c){
    const out=[];
    for(let y=Math.max(0,r-1);y<=Math.min(g.h-1,r+1);y++)
      for(let x=Math.max(0,c-1);x<=Math.min(g.w-1,c+1);x++)out.push(y*g.w+x);
    return out;
  }
  function center(grid,cell){
    if(!grid||!cell||!msZoom)return;
    grid.scrollTo({top:cell.offsetTop+(cell.offsetHeight-grid.clientHeight)/2,
      left:cell.offsetLeft+(cell.offsetWidth-grid.clientWidth)/2,behavior:'instant'});
  }
  function clearClue(grid,keep=false){
    grid.clue?.cell?.classList.remove('ms-suggest','mine-here');
    grid.querySelectorAll('.ms-source').forEach(n=>n.classList.remove('ms-source'));
    const panel=grid.parentElement?.querySelector('.ms-clue');
    if(panel&&!keep)panel.hidden=true;
    if(keep&&panel&&!panel.hidden)panel.querySelector('span').textContent='雷区已更新，可再找一条线索。';
    grid.clue=null;
  }
  // Treat ALL flags as unknown. Even an incorrect flag must not make a clue
  // unsafe. Count only visible detonations and mines proven by the numbers.
  function deduction(g){
    const values=g.grid.flat(),mines=new Set(),safe=new Set(),rules=[];
    let first=null;
    const mark=(i,bomb,by,second)=>{
      const dst=bomb?mines:safe;
      if(dst.has(i))return;
      dst.add(i);
      if(!bomb||values[i]===-1){
        const candidate={i,bomb,by,second};
        if(!first||!bomb&&first.bomb)first=candidate;
      }
    };
    values.forEach((v,i)=>{
      if(v===-3)mines.add(i);
      if(v<0)return;
      const cells=around(g,Math.floor(i/g.w),i%g.w).filter(k=>values[k]<0);
      if(cells.length)rules.push({by:i,cells,v});
    });
    for(let pass=0;pass<14;pass++){
      let total=mines.size+safe.size;
      const rows=rules.map(({v,cells,by})=>({
        by,count:v-cells.filter(i=>mines.has(i)).length,
        rest:cells.filter(i=>!mines.has(i)&&!safe.has(i))
      })).filter(r=>r.rest.length);
      for(const {by,count,rest} of rows){
        if(count===0||count===rest.length)rest.forEach(i=>mark(i,count!==0,by));
      }
      if(first&&!first.bomb)return first;
      if(safe.size+mines.size>total)continue;
      for(const a of rows)for(const b of rows){
        if(b.rest.length<=a.rest.length||!a.rest.every(i=>b.rest.includes(i)))continue;
        const diff=b.rest.filter(i=>!a.rest.includes(i)),n=b.count-a.count;
        if(n===0||n===diff.length)diff.forEach(i=>mark(i,n!==0,a.by,b.by));
      }
      if(first||total===mines.size+safe.size)break;
    }
    return first;
  }
  function showClue(grid,g){
    if(g.phase!=='playing'||g.options.mode!=='coop')return;
    const panel=grid.parentElement.querySelector('.ms-clue span');
    clearClue(grid);
    panel.parentElement.hidden=false;
    if(!g.started_at){
      panel.textContent='先翻一格吧，第一格和它周围都安全。';return;
    }
    const ans=deduction(g);
    if(!ans){
      panel.textContent='当前没有能直接推断的格子。可以换个区域，或检查之前的旗子。';return;
    }
    const {i,bomb,by,second}=ans;
    const cell=grid.children[i];
    const name=k=>coord(Math.floor(k/g.w),k%g.w);
    const basis=second==null?name(by):name(by)+' 和 '+name(second);
    const verb=bomb?'是雷，可以插旗':cell.dataset.value==='-2'?'是安全格，可先撤旗再挖开':'是安全格，可以挖开';
    panel.textContent='根据 '+basis+' 附近的数字，'+name(i)+' '+verb+'。';
    if(!grid.clueNotice){
      grid.clueNotice=true;
      const note=document.createElement('small');
      note.textContent=clueRule;
      panel.append(document.createElement('br'),note);
    }
    cell.classList.add('ms-suggest');
    cell.classList.toggle('mine-here',bomb);
    grid.children[by].classList.add('ms-source');
    if(second!=null)grid.children[second].classList.add('ms-source');
    grid.clue={cell,bomb};
    center(grid,cell);
    H.sfx('select');
  }
  function miniChart(c,g,w,h,printing=false){
    const u=Math.min(w/g.w,h/g.h),x0=(w-g.w*u)/2,y0=(h-g.h*u)/2;
    const {text,block}=HallPrints;
    g.grid.forEach((row,r)=>row.forEach((v,col)=>{
      const x=x0+col*u,y=y0+r*u;
      const colr=v===-1?'#456486':v===-2?'#f6c86f':v===-3?'#db5352':v===-4?'#789abb':v===-5?'#964353':'#142b44';
      block(c,x+.6,y+.6,u-1.2,u-1.2,Math.min(3,u/6),colr);
      if(v&&!printing&&v>0)HallPrints.dot(c,x+u/2,y+u/2,u*.2,NUM_COLORS[v]);
      if(v&&printing){
        const sym=({'-1':'','-2':'⚑','-3':'✷','-4':'✹','-5':'×'})[v]??v;
        text(c,sym,x+u/2,y+u/2,Math.round(u*.64),800,v===-2?'#52290f':NUM_COLORS[v]||'#fff','center');
      }
    }));
  }
  function minePrint(g){
    if(g.phase!=='ended')return;
    const diff=({easy:'初级',medium:'中级',hard:'高级'})[g.options.diff];
    const bombs=g.grid.flat().filter(v=>v===-3).length, opened=g.grid.flat().filter(v=>v>=0).length;
    const mode=({coop:'合作排雷',race:'竞速抢分',challenge:'限时挑战'})[g.options.mode];
    const result=g.winner?.timeout?'挑战超时':bombs===0?'零失误通关':mode+'完成';
    HallPrints.open({key:'minesweeper',names:false,draw:(c,w,h)=>miniChart(c,g,w,h,true),info:()=>({
      result,label:diff+' · '+mode,frame:g.players.length+' 人 · '+opened+' / '+g.safe_total+' 格',
      detail:'用时 '+Number(g.elapsed).toFixed(1)+' 秒    ·    踩雷 '+bombs+' 次'
    })});
  }
  function bindMap(grid){
    const panel=grid.parentElement.querySelector('.ms-nav'),cv=panel.querySelector('canvas');
    let raf=0;
    grid.drawMap=()=>{
      if(!grid.isConnected||!msZoom)return;
      const g=H.getState()?.game;
      if(!g?.grid||!grid.clientWidth)return;
      panel.hidden=grid.scrollWidth<=grid.clientWidth+1&&grid.scrollHeight<=grid.clientHeight+1;
      if(panel.hidden)return;
      cv.width=g.w*14;cv.height=g.h*14;
      const c=cv.getContext('2d');
      miniChart(c,g,cv.width,cv.height);
      const sx=cv.width/grid.scrollWidth,sy=cv.height/grid.scrollHeight;
      const x=grid.scrollLeft*sx,y=grid.scrollTop*sy,w=grid.clientWidth*sx,h=grid.clientHeight*sy;
      c.fillStyle='#89fdda18';c.fillRect(x,y,w,h);
      c.strokeStyle='#7affde';c.lineWidth=4;c.strokeRect(x+2,y+2,w-4,h-4);
    };
    const scroll=()=>{if(!raf&&msZoom)raf=requestAnimationFrame(()=>{raf=0;grid.drawMap()})};
    grid.onscroll=scroll;
    const ro=new ResizeObserver(scroll);ro.observe(grid);
    grid.dispose=()=>{ro.disconnect();grid.cancelPress?.();cancelAnimationFrame(raf)};
    const pan=e=>{
      const rect=cv.getBoundingClientRect();
      grid.scrollTo({left:grid.scrollWidth*(e.clientX-rect.left)/rect.width-grid.clientWidth/2,
        top:grid.scrollHeight*(e.clientY-rect.top)/rect.height-grid.clientHeight/2,behavior:'instant'});
    };
    cv.onpointerdown=e=>{if(e.isPrimary&&e.button===0){cv.setPointerCapture(e.pointerId);pan(e)}};
    cv.onpointermove=e=>{if(cv.hasPointerCapture(e.pointerId))pan(e)};
  }
  function bindMineGrid(grid) {
    let press,origin,pressed,consumed=false,focus,previewing=null;
    const nearby=(cell,g=H.getState().game)=>{
      const cells=g.grid.flat();
      return around(g,+cell.dataset.r,+cell.dataset.c).map(i=>cells[i]);
    };
    // Chord preview describes a selection, not a guarantee. Flags are
    // player assertions. Show an amber warning before opening those cells.
    grid.clearPreview=()=>{
      previewing=null;
      for(const n of grid.querySelectorAll('[data-ms-brush]'))delete n.dataset.msBrush;
      const status=grid.parentElement?.querySelector('[data-ms-count]');
      if(status?.dataset.saved){
        status.textContent=status.dataset.saved;
        delete status.dataset.saved;
        delete status.dataset.preview;
      }
    };
    const preview=cell=>{
      grid.clearPreview();
      if(!cell||cell.disabled||msFlagMode||+cell.dataset.value<=0)return;
      const g=H.getState().game;
      const cells=around(g,+cell.dataset.r,+cell.dataset.c).map(i=>grid.children[i]);
      const flags=cells.filter(n=>['-2','-3'].includes(n.dataset.value));
      const empty=cells.filter(n=>n.dataset.value==='-1');
      if(!empty.length)return;
      const left=Number(cell.dataset.value)-flags.length;
      const colour=left<0?'extra':left?'need':'open';
      cell.dataset.msBrush='anchor';
      for(const n of flags)n.dataset.msBrush='marker';
      for(const n of empty)n.dataset.msBrush=colour;
      previewing=cell;
      const status=grid.parentElement.querySelector('[data-ms-count]');
      status.dataset.saved=status.textContent;
      status.dataset.preview=colour;
      status.textContent=left<0?'多标 '+(-left)+' 格':left?'还需标 '+left+' 格':'核对旗位 · 连开 '+empty.length+' 格';
    };
    grid.refreshPreview=()=>{
      if(!previewing)return;
      if(pressed?.held&&pressed.target===previewing&&
        String(pressed.nearby)!==String(nearby(previewing))){
        grid.cancelPress(true);
        grid.clearPreview();
      }else preview(previewing);
    };
    const nearest=(from,dy=0,dx=0)=>{
      const y=+from.dataset.r,x=+from.dataset.c;
      let target=null,best=Infinity;
      for(const n of grid.children){
        if(n.disabled||n===from)continue;
        const dr=+n.dataset.r-y,dc=+n.dataset.c-x;
        if((dy||dx)&&dr*dy+dc*dx<=0)continue;
        const distance=Math.hypot(dr,dc)+Math.abs(dr*dx-dc*dy);
        if(distance<best){target=n;best=distance}
      }
      return target;
    };
    grid.keys=previous=>{
      if(focus&&!focus.disabled)return;
      if(focus)focus.tabIndex=-1;
      const cells=[...grid.children];
      if(!focus)cells.forEach(c=>c.tabIndex=-1);
      focus=focus?nearest(focus):cells.find(c=>!c.disabled);
      if(focus){
        focus.tabIndex=0;
        if(previous)focus.focus();
      }
    };
    grid.addEventListener('focusin',e=>{
      if(!e.target.matches('button'))return;
      if(focus)focus.tabIndex=-1;
      focus=e.target;focus.tabIndex=0;
      if((grid.keyboard||focus.matches(':focus-visible'))&&!pressed?.held)preview(focus);
    });
    grid.addEventListener('focusout',()=>{if(!pressed?.held)grid.clearPreview()});
    const act=(cell,forceFlag,pointer=true)=>{
      if(!cell||cell.disabled||!cell.isConnected)return;
      if(pointer&&pressed&&pressed.target===cell&&pressed.value!==cell.dataset.value)return;
      if(performance.now()<grid.until){H.toast('踩雷暂停中，请稍等',850);return;}
      const r=+cell.dataset.r,c=+cell.dataset.c,v=+cell.dataset.value;
      const game=H.getState().game;
      const packet={r,c,match_id:game.match_id,cell:v};
      if(v>0) {
        if(forceFlag||msFlagMode)return;
        const local=nearby(cell,game);
        if(pointer&&pressed?.target===cell&&String(pressed.nearby)!==String(local))return;
        const count=local.filter(n=>n===-2||n===-3).length;
        if(!local.includes(-1))return;
        if(count!==v)return H.toast(count<v?`周围还需标记 ${v-count} 格`:'附近旗子太多，请检查',1000);
        packet.around=local;
      }
      grid.latest=cell;
      const action=v>0?'chord':forceFlag||msFlagMode||v===-2?'flag':'reveal';
      if(v===-1&&grid.clue?.cell===cell&&grid.clue.bomb===(action==='flag')){
        packet.adopted=true;
      }
      H.sendAction(action,packet);
    };
    grid.onkeydown=e=>{
      const cell=e.target;
      if(!cell.matches('button')||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
      grid.keyboard=true;
      if((e.key==='Enter'||e.key===' ')&&e.repeat){e.preventDefault();return}
      if(e.key.toLowerCase()==='f'){
        if(!e.repeat)act(cell,true,false);
        e.preventDefault();return;
      }
      const delta={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];
      if(!delta)return;
      e.preventDefault();
      const g=H.getState().game;
      let y=+cell.dataset.r+delta[0],x=+cell.dataset.c+delta[1];
      for(;y>=0&&y<g.h&&x>=0&&x<g.w;y+=delta[0],x+=delta[1]){
        const next=grid.children[y*g.w+x];
        if(next&&!next.disabled){next.focus();return}
      }
      nearest(cell,...delta)?.focus();
    };
    grid.cancelPress=(skip=false)=>{
      clearTimeout(press);origin=null;
      pressed?.target?.classList.remove('ms-hold');
      if(pressed)pressed.held=false;
      if(skip)consumed=true;
    };
    grid.onpointerover=e=>{if(e.pointerType==='mouse'&&!e.buttons)preview(e.target.closest('button'))};
    grid.onpointerout=e=>{if(e.pointerType==='mouse'&&!e.buttons)grid.clearPreview()};
    grid.onpointerdown=e=>{
      grid.keyboard=false;
      if(!e.isPrimary){grid.cancelPress(true);grid.clearPreview();return}
      grid.cancelPress();
      consumed=false;pressed=null;
      if(!e.target.matches('button:enabled'))return;
      pressed={target:e.target,value:e.target.dataset.value,nearby:nearby(e.target),held:true};
      origin=[e.clientX,e.clientY];
      if(e.target.matches('.open')){preview(e.target);return}
      if(e.pointerType==='mouse')return;
      e.target.classList.add('ms-hold');
      press=setTimeout(()=>{consumed=true;grid.cancelPress();act(e.target,true);},420);
    };
    grid.onpointermove=e=>{
      if(origin&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>8){
        grid.cancelPress(true);grid.clearPreview();
      }
    };
    grid.onpointerup=e=>{
      grid.cancelPress();
      if(e.pointerType!=='mouse')grid.clearPreview();
    };
    grid.onpointercancel=grid.onpointerleave=()=>{
      grid.cancelPress(!!pressed?.held);
      grid.clearPreview();
    };
    grid.oncontextmenu=e=>{
      e.preventDefault();
      if(e.pointerType==='touch'||consumed)return;
      grid.cancelPress();consumed=true;act(e.target.closest('button'),true);
    };
    grid.onclick=e=>{if(!consumed||!e.detail)act(e.target.closest('button'),false,!!e.detail);};
  }
})();
