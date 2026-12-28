/* Local board preferences, deliberate touch input, board artwork and replay cards. */
window.BoardKit=(()=>{
  'use strict';
  const H=Hub,$=s=>document.querySelector(s);
  const palettes={
    honey:['榧木','#ffe7ae','#eac185','#daa866','#754521','#6b3d1a','#633513','#6a391d','#ffd788'],
    jade:['青瓷','#e6f5dd','#bdd9c5','#a9c7af','#476b5b','#345746','#295346','#235550','#76e1c6'],
    dusk:['夜海','#284e68','#1c3850','#142742','#6a8c9e','#779aad','#c0dfeb','#0c2031','#76c9d6']
  };
  let prefs={theme:'honey',numbers:false,confirm:false,lens:true},selected=null,paintCache=null;
  try{
    const data=JSON.parse(localStorage.getItem('board-local'));
    if(data&&typeof data==='object'){
      if(Object.hasOwn(palettes,data.theme))prefs.theme=data.theme;
      for(const k of ['numbers','confirm','lens'])if(typeof data[k]==='boolean')prefs[k]=data[k];
    }
  }catch{}
  const save=()=>{try{localStorage.setItem('board-local',JSON.stringify(prefs))}catch{}};
  const label=(row,col)=>String.fromCharCode(65+col)+(row+1);
  const color=()=>palettes[prefs.theme];
  function setup(g,host,hasBot){
    const undo=['gomoku','connect4','xiangqi'].includes(g.subgame);
    return (hasBot?`<div class="practice-opts"><b>陪练难度</b>${[['easy','入门'],['normal','标准'],['hard','挑战']].map(([id,name])=>
       `<button class="sm ${g.options.level===id?'teal':'sec'}" aria-pressed="${g.options.level===id}" ${host?'':'disabled'} onclick="Hub.sendAction('set_options',{level:'${id}'})">${name}</button>`).join('')}</div>`:'')+
       (undo&&!hasBot?`<label class="consent-undo"><input type="checkbox" ${g.options.ask_undo?'checked':''} ${host?'':'disabled'} onchange="Hub.sendAction('set_options',{ask_undo:this.checked})">悔棋需对方同意</label>`:'');
  }
  function request(g,me){
    const u=g.undo_pending;
    if(!u)return '';
    const own=u.from===me;
    return `<div class="undo-pop" role="status">
      <span>${own?'等待对方确认悔棋':'对方想悔一步棋'}</span>
      <button class="sm sec" onclick="Hub.sendAction('undo_reply',{id:'${u.id}',accept:false})">${own?'撤回申请':'拒绝'}</button>
      ${own?'':`<button class="sm teal" onclick="Hub.sendAction('undo_reply',{id:'${u.id}',accept:true})">同意</button>`}
    </div>`;
  }
  function controls(g,turn){
    if(g.phase!=='playing')return '';
    const confirm=prefs.confirm&&turn;
    return `<button type="button" class="sm sec board-options" aria-label="棋盘设置" title="棋盘设置" onclick="BoardKit.settings()">${Lounge.icon('sliders')}</button>
      ${confirm?`<button class="sm teal" id="board-confirm" aria-label="确认操作" disabled onclick="BoardKit.commit()">请先选位置</button>`:''}`;
  }
  function recent(g){
    if(!g.recent)return '';
    const n=g.move_count,rev=g.subgame==='othello',go=g.subgame==='gomoku';
    const list=g.recent.map(([side,r,c,flips],i)=>{
      const position=rev?label(r,c)+'  +'+flips:go?label(14-r,c):'第 '+(c+1)+' 列';
      const value=n-g.recent.length+i+1;
      return `<li data-side="${side}"><small>${value}</small><b>${position}</b></li>`;
    }).join('');
    return `<section class="board-recent"><header>最近落子<span>${n?'共 '+n+' 手':'开局'}</span></header>
      ${n?'<ol>'+list+'</ol>':'<p>双方落子后，这里会显示最近六手。</p>'}</section>`;
  }
  function settings(){
    const g=H.getState().game,go=g.subgame==='gomoku';
    const check=(k,title)=>`<label class="motion-choice"><input type="checkbox" name="${k}" ${prefs[k]?'checked':''}>${title}</label>`;
    const panel=RoomUI.open('board-settings','棋盘设置',`<h3>棋盘设置</h3>
      ${go?`<div class="board-palettes">${Object.entries(palettes).map(([id,v])=>`<button class="sec" data-theme="${id}" aria-pressed="${id===prefs.theme}">
        <span style="--light:${v[1]};--dark:${v[3]};--line-color:${v[5]}"></span>${v[0]}</button>`).join('')}</div>
        ${check('numbers','在棋子上显示手数')+check('lens','触屏瞄准时显示放大镜')}`:''}
      ${check('confirm',g.subgame==='battleship'?'开火前需要确认':'落子前需要确认')}
      <p class="sheet-note">只对自己生效。开启确认后可反复调整位置，用确认按钮提交。也可用方向键选择，回车提交，Esc 取消。</p>
      <button class="teal" data-apply>完成</button>`);
    let theme=prefs.theme;
    for(const btn of panel.querySelectorAll('[data-theme]'))btn.onclick=()=>{
      theme=btn.dataset.theme;
      for(const node of panel.querySelectorAll('[data-theme]'))node.setAttribute('aria-pressed',node===btn);
    };
    panel.querySelector('[data-apply]').onclick=()=>{
      for(const box of panel.querySelectorAll('input'))prefs[box.name]=box.checked;
      prefs.theme=theme;save();H.closeModal();reset();
      const s=H.getState();
      if(s?.game_id==='board')GameRenderers.board.render($('#game-stage'),s,s.you===s.host_id);
    };
  }
  function reset(){
    selected=null;
    $('#board-lens')?.remove();
    $('.pinned-cell')?.classList.remove('pinned-cell');
    const btn=$('#board-confirm');
    if(btn){btn.textContent='请先选位置';btn.disabled=true}
  }
  function choose(g,action,data,caption,el){
    if(!g||g.phase!=='playing')return;
    const packet={...data,match_id:g.match_id,ply:g.move_count,branch:g.branch};
    if(!prefs.confirm)return H.sendAction(action,packet);
    const btn=$('#board-confirm');
    if(!btn)return;
    $('.pinned-cell')?.classList.remove('pinned-cell');
    el?.classList.add('pinned-cell');
    selected={action,packet};
    btn.textContent='确认 '+caption;btn.disabled=false;
    H.sfx('select');
  }
  function commit(){
    if(!selected)return;
    const {action,packet}=selected;
    reset();
    const s=H.getState();
    if(s?.game?.match_id===packet.match_id&&s?.game?.move_count===packet.ply&&
       s?.game?.branch===packet.branch)H.sendAction(action,packet);
  }
  function lens(cv,pos){
    let host=$('#board-lens');
    if(!pos||!prefs.lens){
      host?.remove();return;
    }
    if(!host){
      host=document.createElement('div');host.id='board-lens';host.setAttribute('aria-hidden','true');
      host.innerHTML='<canvas width="192" height="192"></canvas><span></span>';
      cv.parentElement.append(host);
    }
    const [r,c]=pos,step=452/14;
    const rect=cv.getBoundingClientRect(), parent=host.offsetParent.getBoundingClientRect();
    const px=34+c*step,py=34+r*step;
    const x=rect.left-parent.left+px*rect.width/520;
    const y=rect.top-parent.top+py*rect.height/520;
    host.style.left=Math.max(50,Math.min(parent.width-50,x))+'px';
    host.style.top=(rect.top+py*rect.height/520>151?y-80:y+90)+'px';
    const ctx=host.firstChild.getContext('2d'),k=cv.width/520;
    ctx.fillStyle=color()[2];ctx.fillRect(0,0,192,192);
    ctx.drawImage(cv,(px-57)*k,(py-57)*k,114*k,114*k,0,0,192,192);
    ctx.strokeStyle='#1ed3ba';ctx.lineWidth=4;ctx.beginPath();ctx.arc(96,96,29,0,2*Math.PI);ctx.stroke();
    host.lastChild.textContent=label(14-r,c);
  }
  function backdrop(ctx,W,pad,cell){
    const tag=prefs.theme+ctx.canvas.width;
    if(paintCache?.tag===tag){
      ctx.drawImage(paintCache.board,0,0,W,W);return;
    }
    const p=color(),tau=2*Math.PI;
    const grad=(x,y,z,w,...stops)=>{
      const a=ctx.createLinearGradient(x,y,z,w);
      stops.forEach((s,i)=>a.addColorStop(i/(stops.length-1),s));return a;
    };
    const rect=(inset,ink,width=1)=>{ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.strokeRect(inset,inset,W-2*inset,W-2*inset)};
    const night=prefs.theme==='dusk';
    ctx.fillStyle=grad(0,0,W,W,p[1],p[2],p[1],p[3]);ctx.fillRect(0,0,W,W);
    // Stable, low contrast grain. Cache it so a pointer move paints no extra paths.
    let seed=913;
    const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
    ctx.save();
    for(let i=0;i<470;i++){
      const y=rand()*W,pos=rand()*90,angle=Math.sin(.02*y)*10;
      ctx.lineWidth=.24+rand()*1.15;
      ctx.globalAlpha=rand()*(prefs.theme==='honey'?.099:.047);
      ctx.strokeStyle=i%2?'#fff':p[4];
      ctx.beginPath();ctx.moveTo(pos-90,y);
      ctx.bezierCurveTo(127,y+angle,328,y-7+angle,W+10,y+rand()*4);ctx.stroke();
    }
    const sun=ctx.createRadialGradient(W*.32,W*.16,0,W*.5,W*.5,W*.73);
    sun.addColorStop(0,'#ffffff24');sun.addColorStop(.7,'#ffffff00');sun.addColorStop(1,'#26130946');
    ctx.globalAlpha=1;ctx.fillStyle=sun;ctx.fillRect(0,0,W,W);ctx.restore();
    rect(3.5,p[7],7);rect(2.6,p[8],1);rect(6,p[5],1.5);
    ctx.strokeStyle=p[5];ctx.lineWidth=.98;
    ctx.beginPath();
    for(let i=0;i<15;i++){
      const a=pad+i*cell;
      ctx.moveTo(a,pad);ctx.lineTo(a,W-pad);ctx.moveTo(pad,a);ctx.lineTo(W-pad,a);
    }
    ctx.stroke();rect(pad,p[5],1.75);
    ctx.fillStyle=p[6];ctx.font='650 14px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    for(let i=0;i<15;i++){
      ctx.fillText(String.fromCharCode(65+i),pad+i*cell,20);
      ctx.fillText(String(15-i),19,pad+i*cell);
      ctx.beginPath();ctx.arc(pad+i*cell,W-19,i===7?2.4:1.2,0,tau);ctx.fill();
      ctx.beginPath();ctx.arc(W-19,pad+i*cell,i===7?2.4:1.2,0,tau);ctx.fill();
    }
    for(const [r,c] of [[3,3],[3,11],[7,7],[11,3],[11,11]]){
      ctx.beginPath();ctx.arc(pad+c*cell,pad+r*cell,3.65,0,tau);
      ctx.fillStyle=night?'#b8ddeb':p[6];ctx.fill();
    }
    const board=document.createElement('canvas');board.width=board.height=ctx.canvas.width;
    board.getContext('2d').drawImage(ctx.canvas,0,0);paintCache={tag,board};
  }
  function marker(ctx,x,y,rad,v,last,idx){
    if(prefs.theme==='dusk'&&!v){
      ctx.beginPath();ctx.arc(x,y,rad,0,Math.PI*2);ctx.strokeStyle='#8ca8c1';ctx.lineWidth=1;ctx.stroke();
    }
    if(prefs.numbers&&idx>0){
      ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle=last?v?'#b52330':'#ffc58d':v?'#243342':'#fbf8ed';
      ctx.font='750 '+(idx>99?11:14)+'px system-ui';ctx.fillText(idx,x,y+.5);ctx.restore();
    }else if(last){
      ctx.beginPath();ctx.arc(x,y,4.3,0,Math.PI*2);ctx.fillStyle='#f44847';ctx.fill();
      ctx.lineWidth=1.25;ctx.strokeStyle=v?'#862b20':'#ffd4a9';ctx.stroke();
    }
  }
  // Annotate a *finished* game only. Never request hidden moves or send
  // these local replay choices over the room socket.
  function moments(g){
    const {opening,moves}=g.replay;
    const kind=g.subgame,go=kind==='gomoku',four=kind==='connect4';
    const notes=['开局'],keys=[];
    const sides=({xiangqi:['红方','黑方'],connect4:['红方','黄方'],battleship:['先手','后手']})[kind]||['黑棋','白棋'];
    const board=(go||four)?opening.map(row=>row.slice()):null;
    const goal=go?5:4,rays=[[1,0],[0,1],[1,1],[1,-1]];
    function line(r,c,side){
      for(const [dy,dx] of rays){
        let run=1;
        for(const dir of [-1,1]){
          let y=r+dy*dir,x=c+dx*dir;
          while(board[y]?.[x]===side){
            if(++run>=goal)return true;
            y+=dy*dir;x+=dx*dir;
          }
        }
      }
      return false;
    }
    function winningSpots(side){
      const cells=[];
      for(let r=0;r<board.length;r++)for(let c=0;c<board[r].length;c++){
        if(board[r][c]!==-1||four&&board[r+1]?.[c]===-1)continue;
        if(line(r,c,side))cells.push(r*16+c);
      }
      return cells;
    }
    const file=i=>go?label(14-Math.floor(i/16),i%16):'第 '+(i%16+1)+' 列';
    const threatened=[[],[]];
    const fleet=[new Map(),new Map()];
    if(kind==='battleship')for(const side of [0,1]){
      const defenders=side===g.my_side?g.opp_ships:g.my_ships;
      for(const ship of defenders||[]){
        const target={size:ship.cells.length,hits:0};
        for(const pos of ship.cells)fleet[side].set(String(pos),target);
      }
    }
    const pieceNames={K:'帅',A:'仕',B:'相',N:'马',R:'车',C:'炮',P:'兵',k:'将',a:'士',b:'象',n:'马',r:'车',c:'炮',p:'卒'};
    moves.forEach((m,i)=>{
      const side=m.side,seat=sides[side],n=i+1;
      const [r,c,x]=m.coords;
      let key=false,what='';
      if(board){
        const spot=r*16+c,block=threatened[1-side].includes(spot);
        board[r][c]=side;
        what=file(spot);
        if(line(r,c,side)){what+=go?' · 五子连珠':' · 四子连珠';key=true}
        else{
          threatened[side]=winningSpots(side);
          if(block){what+=' · 封堵胜点';key=true}
          else if(threatened[side].length){
            what='胜点 '+threatened[side].slice(0,2).map(file).join('、');key=true;
          }
        }
      }else if(kind==='othello'){
        const corner=(r===0||r===7)&&(c===0||c===7);
        const again=moves[i+1]?.side===side,flips=m.flips.length;
        what=label(r,c)+(corner?' 占角':'')+' · 翻 '+flips+' 枚'+(again?'，可连下':'');
        key=corner||again||flips>=5;
      }else if(kind==='xiangqi'){
        const captured=pieceNames[m.capture];
        what=m.notation+(captured?' 吃'+captured:'')+(m.check?' · 将军':'');
        key=!!captured||m.check;
      }else{
        const ship=fleet[side].get(String([c,x]));
        const sunk=ship&&++ship.hits===ship.size;
        what=label(c,x)+(sunk?' · 击沉 '+ship.size+' 格舰':ship?' 命中':' 落空');
        key=sunk;
      }
      notes.push(seat+' '+what);
      if(key||n===moves.length)keys.push(n);
    });
    return {keys,notes};
  }
  // Only the final game state contains the replay. Select one frame in
  // memory, pause it, and render a separate print without touching the room.
  function card(g,you,cv){
    if(g.phase!=='ended'||!g.replay)return;
    const {open,fit,text,block,dot}=HallPrints;
    const key=g.subgame, total=g.replay.moves.length, n=g.move_count;
    const sides=({xiangqi:['红方','黑方'],connect4:['红方','黄方'],battleship:['先手','后手']})[key]||['黑棋','白棋'];
    const info=show=>{
      const player=side=>show?g.players.find(p=>p.side===side)?.name||sides[side]:sides[side];
      const win=g.players.find(p=>p.id===g.winner?.id);
      const label=g.players.some(p=>p.is_ai)?'陪练 · '+({easy:'入门',normal:'标准',hard:'挑战'}[g.options.level]||'标准'):'双人对弈';
      const score=key==='othello'?' · '+g.counts.join(' 比 '):'';
      return {label:label+score,frame:n===total?'终局 · 共 '+total+' 手':n===0?'开局':'第 '+n+' 手  /  '+total,
        detail:player(0)+'    对阵    '+player(1),result:win?(player(win.side)+' 获胜'):'双方战平'};
    };
    function fleet(c,w,h){
      for(let side=0;side<=1;side++){
        const own=side===g.my_side;
        const ships=own?g.my_ships:g.opp_ships;
        const shots=own?g.opp_shots:g.my_shots, left=own?g.my_remaining:g.opp_remaining;
        const cx=w*(.25+.5*side);
        text(c,sides[side]+'舰队',cx,48,19,690,side===0?'#8ee9df':'#ffe4a6','center');
        text(c,'尚存 '+left+' 艘',cx,78,13,580,'#bad3ec','center');
        const occupied=new Set(ships.flatMap(s=>s.cells.map(String)));
        for(let r=0;r<10;r++)for(let col=0;col<10;col++){
          const x=cx+(col-4.5)*21,y=h*.53+(r-4.5)*21,k=r+','+col;
          const kind=shots[k];
          block(c,x-9.5,y-9.5,19,19,3,kind==='sunk'?'#863543':kind==='hit'?'#b76630':'#17385a');
          if(kind)text(c,kind==='miss'?'•':kind==='hit'?'✷':'×',x,y,15,800,kind==='miss'?'#67bcd4':'#ffddad','center');
          else if(occupied.has(k))block(c,x-7,y-4,14,8,4,'#abd0eb');
        }
        text(c,'受到 '+Object.keys(shots).length+' 次炮击',cx,348,13,540,'#a4cde6','center');
      }
    }
    function discs(c,w,h){
      const rev=key==='othello',step=rev?47:62,x0=w/2-step*g.board[0].length/2,y0=h/2-step*g.board.length/2;
      const won=new Set((g.win_line||[]).map(String));
      const colors=rev?[['#7e90a0','#101824'],['#fff','#cfdfed']]:[['#ffb698','#e33842'],['#fff2a6','#f0b722']];
      block(c,x0-8,y0-8,w-2*x0+16,h-2*y0+16,13,rev?'#0f493d':'#274b89');
      g.board.forEach((row,r)=>row.forEach((v,col)=>{
        const x=x0+(col+.5)*step,y=y0+(r+.5)*step,k=r+','+col;
        if(rev)block(c,x-step*.48,y-step*.48,step*.96,step*.96,3,'#166956');
        else dot(c,x,y,step*.43,'#0d1e39');
        if(v<0)return;
        if(won.has(k))dot(c,x,y,step*.465,'#fff7db');
        const s=c.createRadialGradient(x-7,y-8,1,x,y,step*.42);
        s.addColorStop(0,colors[v][0]);s.addColorStop(.87,colors[v][1]);s.addColorStop(1,colors[v][1]+'b0');
        dot(c,x+1,y+2,step*.411,'#0005');dot(c,x,y,step*.411,s);
        if(String(g.last_move)===k)dot(c,x,y,5,rev?'#fc725e':'#fff');
      }));
    }
    const draw=cv?(ctx,w,h)=>fit(ctx,cv,w,h):key==='battleship'?fleet:discs;
    open({key,draw,info,accent:key==='battleship'?'#68d2ff':key==='connect4'?'#ffdc79':'#76edce'});
  }
  return {setup,request,controls,settings,choose,commit,reset,lens,backdrop,marker,card,recent,moments,
    get numbers(){return prefs.numbers},get confirm(){return prefs.confirm},
    get pending(){return selected?.packet||null},get theme(){return prefs.theme}};
})();
