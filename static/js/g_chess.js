/* Chinese room UI for DeskPark Chess. The worker is the sole source of legal
   moves. The replay applies accepted moves to a local copy of the start board. */
(() => {
  'use strict';
  const H=window.Hub, esc=H.esc;
  const pieces={p:'兵',r:'车',n:'马',b:'象',q:'后',k:'王'};
  const sides={w:'白方',b:'黑方'};
  const points={p:1,n:3,b:3,r:5,q:9,k:0};
  const endings={checkmate:'将死',stalemate:'逼和',resign:'认输',repetition:'三次重复局面',
    fifty:'五十回合规则',material:'子力不足',length:'达到回合上限'};
  const files='abcdefgh';
  const sqName=s=>files[s%8]+(1+(s>>3));
  const coords=(s,flip)=>flip?[7-(s%8),s>>3]:[s%8,7-(s>>3)];
  function startBoard(){
    const board=Array(64).fill(null);
    for(let i=0;i<8;i++){
      const t='rnbqkbnr'[i];
      board[i]={id:i,c:'w',t};board[8+i]={id:i+8,c:'w',t:'p'};
      board[48+i]={id:i+16,c:'b',t:'p'};board[56+i]={id:i+24,c:'b',t};
    }
    return board;
  }
  function replay(moves,n){
    const board=startBoard();
    for(const {from,to,promo,castle} of moves.slice(0,n)){
      const p=board[from];
      if(p.t==='p'&&from%8!==to%8&&!board[to])board[to+(p.c==='w'?-8:8)]=null;
      if(castle){
        const src=to>from?from+3:from-4,dst=to>from?from+1:from-1;
        board[dst]=board[src];board[src]=null;
      }
      board[to]=promo?{...p,t:promo}:p;board[from]=null;
    }
    return board;
  }

  // Six original, two-tone chessmen. Each shares the same foot, highlights
  // and outline, with different silhouettes at the crown and shoulders.
  const crowns={
    p:'<path d="M22 47Q27 40 27 30A10 10 0 1 1 37 30Q37 40 42 47Z"/><path class="cg-shine" d="M26 19Q27 15 31 15"/>',
    r:'<path d="M18 47L21 25L15 21V9H23V15H28V9H36V15H41V9H49V21L43 25L46 47Z"/><path class="cg-detail" d="M21 25H43M20 39H44"/><path class="cg-shine" d="M25 29L24 36"/>',
    n:'<path d="M15 47Q15 34 32 25L29 23L18 30L11 25L20 12L24 11L24 5L32 11L39 9L37 14Q51 21 48 47Z"/><path class="cg-detail" d="M20 17L23 16M16 25L19 24M35 17Q44 25 42 39M20 41Q29 40 35 31"/><path class="cg-shine" d="M25 35L31 30"/>',
    b:'<circle cx="32" cy="9" r="4"/><path d="M19 46Q26 40 24 34Q11 26 32 11Q53 26 40 34Q38 40 45 46Z"/><path class="cg-detail" d="M38 17L29 28M23 35H41"/><path class="cg-shine" d="M24 27L27 22"/>',
    q:'<path d="M21 46L11 18L23 27L22 13L29 23L32 9L36 23L43 13L41 27L53 18L43 46Z"/><circle cx="11" cy="17" r="3.4"/><circle cx="22" cy="12" r="3.4"/><circle cx="32" cy="8" r="3.6"/><circle cx="43" cy="12" r="3.4"/><circle cx="53" cy="17" r="3.4"/><path class="cg-detail" d="M18 36Q32 32 46 36M20 40H44"/><path class="cg-gem" d="M32 24L36 29L32 33L28 29Z"/>',
    k:'<path d="M29 20V14H24V9H29V4H35V9H40V14H35V20Z"/><path d="M21 47Q20 40 14 32C7 16 24 14 32 24C40 14 57 16 50 32Q44 40 43 47Z"/><path class="cg-detail" d="M32 24V35M19 39Q32 35 45 39"/><path class="cg-shine" d="M18 28Q17 23 22 23"/>',
  };
  const foot='<path d="M19 45H45L48 51L52 54V58H12V54L16 51Z"/><path class="cg-detail" d="M17 51H47"/>';
  const drawing=(p,compact=false)=>'<svg viewBox="0 0 64 64" class="cg-man cg-'+p.c+(compact?' cg-mini':'')+'" aria-hidden="true">'+
    '<g>'+crowns[p.t]+foot+'</g></svg>';

  function lobby(el,S,host){
    const g=S.game;
    const pick=(key,label,choices)=>'<div class="cg-pick"><b>'+label+'</b><div>'+choices.map(([v,n])=>
      '<button class="sm sec" data-cg-opt="'+key+'" data-value="'+v+'" aria-pressed="'+(g.options[key]===v)+'" '+(host?'':'disabled')+'>'+n+'</button>').join('')+'</div></div>';
    const ai=S.players.some(p=>p.is_ai)||S.players.length<2;
    const extra='<div class="cg-settings">'+pick('side','首位执子',[['random','随机'],['w','白方'],['b','黑方']])+
      (ai?pick('level','电脑棋力',[[1,'入门'],[2,'进阶'],[3,'高手']]):'')+
      '<small>点选或拖动棋子。可选升变、王车易位、吃过路兵。与电脑对弈时可悔棋。</small></div>';
    el.innerHTML=H.renderLobbyPanel('国际象棋','白方先走，围攻对方的王。每盘结束后都能逐步回看。',extra,host,S);
    el.querySelectorAll('[data-cg-opt]').forEach(b=>b.onclick=()=>{
      const key=b.dataset.cgOpt;
      H.sendAction('set_options',{[key]:key==='level'?Number(b.dataset.value):b.dataset.value});
    });
  }

  const finishes={
    jade:['青玉','#d3e7d7','#4a8881','#39746b'],
    wheat:['枫木','#f7e4c1','#b88058','#835328'],
    slate:['雾蓝','#d5e3f3','#627fa1','#435b84']
  };
  const ui={wood:'jade',confirm:false,trace:true};
  try{
    const pref=JSON.parse(localStorage.getItem('chess-local'));
    if(Object.hasOwn(finishes,pref?.wood))ui.wood=pref.wood;
    for(const k of ['trace','confirm'])if(typeof pref?.[k]==='boolean')ui[k]=pref[k];
  }catch{}
  function settings(t){
    const options=Object.entries(finishes).map(([k,[title,light,dark]])=>
      `<button class="sec" data-wood="${k}" aria-pressed="${ui.wood===k}"><i style="--l:${light};--d:${dark}"></i>${title}</button>`).join('');
    const modal=RoomUI.open('board-settings','棋盘设置',`
      <h3>棋盘设置</h3><div class="board-palettes cg-pals">${options}</div>
      <label class="motion-choice"><input type="checkbox" name="trace" ${ui.trace?'checked':''}>标出上一步行棋路线</label>
      <label class="motion-choice"><input type="checkbox" name="confirm" ${ui.confirm?'checked':''}>走棋前需要确认</label>
      <p class="sheet-note">只对这台设备生效。方向键移动光标，回车选子和落子，Esc 取消。</p>
      <button class="teal" data-apply>完成</button>`);
    let wood=ui.wood;
    const buttons=[...modal.querySelectorAll('[data-wood]')];
    for(const b of buttons)b.onclick=()=>{
      wood=b.dataset.wood;
      buttons.forEach(node=>node.setAttribute('aria-pressed',node===b));
    };
    modal.querySelector('[data-apply]').onclick=()=>{
      ui.wood=wood;
      modal.querySelectorAll('input').forEach(c=>ui[c.name]=c.checked);
      try{localStorage.setItem('chess-local',JSON.stringify(ui))}catch{}
      H.closeModal();
      if(t===current){t.intent=null;t.render()}
    };
  }

  // Derive FEN from the selected half-move, including castling rights
  // already lost and the target square immediately after a double step.
  function fen(position,moves){
    const rows=[];
    for(let y=7;y>=0;y--){
      let empty=0,line='';
      for(let x=0;x<8;x++){
        const p=position[8*y+x];
        if(!p){empty++;continue}
        if(empty){line+=empty;empty=0}
        line+=p.c==='b'?p.t:p.t.toUpperCase();
      }
      rows.push(line+(empty||''));
    }
    let rights='KQkq',counter=0,pass='-';
    const old={0:'Q',7:'K',56:'q',63:'k'};
    for(const m of moves){
      if(m.piece==='k')rights=rights.replace(m.color==='w'?/[KQ]/g:/[kq]/g,'');
      for(const p of [m.from,m.to])if(old[p])rights=rights.replace(old[p],'');
      counter=m.piece==='p'||m.captured?0:counter+1;
      pass=m.piece==='p'&&Math.abs(m.to-m.from)===16?sqName((m.from+m.to)/2):'-';
    }
    return [rows.join('/'),moves.length%2?'b':'w',rights||'-',pass,counter,1+(moves.length>>1)].join(' ');
  }
  function pgn(v,names,date){
    const result=v.result?.winner==null?'1/2-1/2':v.colors[v.result.winner]==='w'?'1-0':'0-1';
    const tags={Event:'Starry Night',Site:'?',Date:date,Round:'-',White:names[v.colors.indexOf('w')]||'?',
      Black:names[v.colors.indexOf('b')]||'?',Result:result};
    const lines=Object.entries(tags).map(([k,value])=>'['+k+' "'+String(value)
      .replace(/[\n\r\t]/g,' ').replace(/["\\]/g,c=>'\\'+c)+'"]');
    lines.push('');
    let line='';
    const steps=v.moves.map((m,i)=>(i%2?'':(1+i/2)+'. ')+m.san).concat(result);
    for(const step of steps){
      if(line.length+step.length>76){lines.push(line);line=''}
      line+=(line?' ':'')+step;
    }
    return lines.concat(line,'').join('\n');
  }
  function notebook(t){
    if(!t.over)return;
    t.halt();t.render();
    const f=fen(t.position,t.v.moves.slice(0,t.at));
    const panel=RoomUI.open('cg-notebook','保存棋谱',`<h3>保存棋谱</h3>
      <label>当前局面 · 第 ${t.at} 手</label>
      <textarea rows="2" aria-label="FEN 局面" readonly>${esc(f)}</textarea>
      <button class="sm sec" data-copy-fen>复制 FEN</button>
      <label>完整棋谱 · 共 ${t.v.moves.length} 手</label>
      <textarea rows="7" aria-label="PGN 棋谱" readonly></textarea>
      <label class="motion-choice"><input type="checkbox">在棋谱中显示昵称</label>
      <div class="cg-save"><button class="sec" data-copy-pgn>复制 PGN</button><a class="save-print" download>下载棋谱</a></div>
      <p class="sheet-note">可将 FEN 粘贴到分析棋盘，或把 PGN 导入棋谱阅读器。本地生成，不包含房间号。</p>`);
    const [board,record]=panel.querySelectorAll('textarea'),names=panel.querySelector('input'),a=panel.querySelector('a');
    const today=new Date(),pad=v=>String(v).padStart(2,'0');
    const date=[today.getFullYear(),pad(today.getMonth()+1),pad(today.getDate())].join('.');
    const render=()=>{
      record.value=pgn(t.v,names.checked?t.g.names:[],date);
      a.href='data:application/x-chess-pgn;charset=utf-8,'+encodeURIComponent(record.value);
      a.download='星夜-国际象棋-'+date+'.pgn';
    };
    names.onchange=render;
    panel.querySelector('[data-copy-fen]').onclick=()=>H.copyText(board.value,'FEN 局面');
    panel.querySelector('[data-copy-pgn]').onclick=()=>H.copyText(record.value,'PGN 棋谱');
    render();
  }
  const shapes=new Map();
  function chessman(ctx,p,x,y,size){
    if(!shapes.has(p.t)){
      const holder=document.createElement('div');
      holder.innerHTML=drawing(p);
      const paths=[...holder.querySelectorAll('path,circle')].map(n=>{
        const line=new Path2D(n.getAttribute('d')||'');
        if(n.localName==='circle')line.arc(+n.getAttribute('cx'),+n.getAttribute('cy'),+n.getAttribute('r'),0,2*Math.PI);
        return [line,n.getAttribute('class')];
      });
      shapes.set(p.t,paths);
    }
    ctx.save();ctx.translate(x,y);ctx.scale(size/64,size/64);
    ctx.lineCap=ctx.lineJoin='round';
    const white=p.c==='w';
    for(const [line,kind] of shapes.get(p.t)){
      if(!kind||kind==='cg-gem'){
        ctx.fillStyle=kind?(white?'#b4771b':'#7aeacd'):(white?'#fff7df':'#253454');ctx.fill(line);
      }
      if(kind!=='cg-gem'){
        ctx.lineWidth=kind?2.1:2.5;
        ctx.strokeStyle=kind==='cg-shine'?(white?'#fff':'#abbdd8'):kind==='cg-detail'?
          (white?'#655644':'#8399bc'):(white?'#182438':'#071227');
        ctx.stroke(line);
      }
    }
    ctx.restore();
  }
  function card(t){
    if(!t.over)return;
    t.halt();t.render();
    const {v,at,flip,position}=t,win=v.result?.winner,last=v.moves[at-1];
    const info=show=>{
      const players=v.colors.map((s,i)=>show?t.g.names[i]:sides[s]);
      return {label:(endings[v.result?.reason]||'终局')+(last?' · '+last.san:''),frame:'第 '+at+' 手  /  '+v.moves.length,
        result:win==null?'双方战平':players[win]+' 获胜',
        detail:players[v.colors.indexOf('w')]+'   对阵   '+players[v.colors.indexOf('b')]};
    };
    const [,light,dark]=finishes[ui.wood];
    HallPrints.open({key:'chess',info,draw:(c,w,h)=>{
      const z=h/8;
      c.translate((w-h)/2,0);
      for(let i=0;i<64;i++){
        const [x,y]=coords(i,flip),p=position[i];
        c.fillStyle=last&&(i===last.to||i===last.from)?'#bbcd7d':(x+y)%2?dark:light;
        c.fillRect(x*z,y*z,z,z);
        if(p)chessman(c,p,x*z,y*z,z);
      }
    }});
  }
  class Table{
    constructor(el,S,host){
      this.el=el;this.deal=S.game.deal;this.selected=null;
      this.flip=S.game.desk.colors[S.game.desk.seat]==='b';
      this.nav=this.flip?52:12;
      this.notes=[];this.sketching=false;this.anchor=null;
      this.update(S,host);
    }
    cleanup(){
      this.release();
      this.halt();
      clearTimeout(this.unlock);
    }
    halt(){clearInterval(this.timer);this.timer=null;}
    update(S,host){
      const g=S.game,v=g.desk;
      const changed=this.g?.serial!==g.serial || this.g?.phase!==g.phase;
      // Only an accepted new ply sounds. Undo, replay, board rotation and
      // the initial position after reconnect use a silent board snapshot.
      if(this.v&&!this.recovering&&g.phase==='playing'&&v.moves.length===this.v.moves.length+1){
        const m=v.moves.at(-1);
        H.sfx(m.promo?'clear':m.check?'turn':m.captured?'capture':'wood');
      }
      this.S=S;this.host=host;this.g=g;this.v=v;
      this.over=g.phase==='ended';
      this.active=!this.over && v.turn===v.seat && v.active!==false && !!g.key;
      if(this.recovering){
        this.release();this.pending=false;this.position=null;
        this.promo=this.intent=this.selected=null;this.recovering=false;
      }
      if(changed){
        this.release();this.selected=null;this.pending=false;
        this.at=v.moves.length;this.promo=null;this.intent=null;
        this.notes=[];this.anchor=null;
        if(this.over)this.sketching=false;
      }else if(this.drag)return;
      this.render();
    }
    info(white,board){
      const c=white?'w':'b',v=this.v,i=v.colors.indexOf(c);
      const active=!this.over&&i===v.turn;
      const self=i===v.seat;
      const captures=v.moves.slice(0,this.at).filter(m=>m.color===c&&m.captured).map(m=>m.captured)
         .sort((a,b)=>points[b]-points[a]);
      const taken=captures.map(t=>drawing({c:c==='w'?'b':'w',t},true)).join('');
      const diff=board.reduce((n,p)=>n+(p?points[p.t]*(p.c===c?1:-1):0),0);
      return '<div class="cg-person '+(active?'cg-turn':'')+'"><i class="cg-disc cg-disc-'+c+'"></i>'+
        '<b>'+esc(this.g.names[i])+(self?'（我）':'')+'</b><small>'+sides[c]+'</small>'+
        '<span class="cg-taken" role="img" aria-label="已吃掉 '+captures.length+' 枚 '+captures.map(t=>pieces[t]).join('、')+'">'+taken+'</span>'+
        (diff>0?'<strong>+'+diff+'</strong>':'')+'</div>';
    }
    tile(board,s,x,y,last,check){
      const p=board[s];
      const mark=last&&(s===last.from||s===last.to);
      const a=sqName(s);
      let cls='cg-cell '+((x+y)%2?'cg-dark':'cg-light')+(mark?' cg-last':'')+(check===s?' cg-check':'');
      return '<button class="'+cls+'" type="button" data-square="'+s+'" tabindex="'+(this.nav===s&&(!this.over||this.sketching)?0:-1)+'" aria-label="'+a+(p?' '+sides[p.c]+pieces[p.t]:' 空格')+'">'+
        (x===0?'<b class="cg-rank">'+a[1]+'</b>':'')+(y===7?'<b class="cg-file">'+a[0]+'</b>':'')+
        (p?drawing(p):'')+'</button>';
    }
    history(){
      if(!this.v.moves.length)return '<div class="cg-empty">首步落子后显示棋谱</div>';
      return this.v.moves.map((m,i)=>{
        const tag=sides[m.color]+pieces[m.piece]+' '+sqName(m.from)+' → '+sqName(m.to);
        return (i%2===0?'<small>'+(i/2+1)+'</small>':'')+
          '<button data-ply="'+(i+1)+'" title="'+tag+'" aria-label="'+tag+'" '+(this.over?'':'disabled')+
          ' aria-current="'+(this.at===i+1)+'">'+esc(m.san)+'</button>';
      }).join('');
    }
    action(name,label,off=false){
      return '<button class="sm sec" type="button" data-cg="'+name+'" '+(off?'disabled':'')+'>'+label+'</button>';
    }
    render(){
      const focus=this.grid?.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');
      const v=this.v, n=this.at, moves=v.moves, count=moves.length;
      const old=this.position,full=n===count;
      const board=full?v.pieces:replay(moves,n);
      this.position=board;
      const last=moves[n-1];
      const side=n%2?'b':'w';
      const check=full?v.check:last?.check?board.findIndex(p=>p?.c===side&&p.t==='k'):null;
      let tiles='';
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const s=this.flip?x*-1+7+y*8:x+(7-y)*8;
        tiles+=this.tile(board,s,x,y,last,check);
      }
      const summary=last?sides[last.color]+pieces[last.piece]+' '+sqName(last.from)+' → '+sqName(last.to)+
        (last.castle?' · 易位':last.promo?' · 升'+pieces[last.promo]:last.captured?' · 吃'+pieces[last.captured]:''):'初始局面';
      const end=endings[v.result?.reason]||'终局';
      const title=this.over? (full?end:'复盘中') : this.active?'轮到你':'等待'+sides[v.side];
      const flag=check!=null&&check>=0&&!this.over?' · 将军':'';
      const nav=this.over?'<div class="cg-replay">'+this.action('start','开局',n===0)+this.action('back','上步',n===0)+
        this.action('play',this.timer?'暂停':'播放',count===0)+this.action('next','下步',full)+this.action('end','终局',full)+'</div>':'';
      const [,light,dark,ink]=finishes[ui.wood];
      const palette='--cg-light:'+light+';--cg-dark:'+dark+';--cg-ink:'+ink;
      const trace=last&&ui.trace?this.trace(last):'';
      this.el.innerHTML='<section class="cg-game'+(this.sketching?' cg-sketching':'')+'" style="'+palette+'">'+
        '<div class="cg-table">'+this.info(this.flip,board)+
        '<div class="cg-frame"><div class="cg-grid" role="group" aria-label="国际象棋棋盘">'+tiles+trace+
        '<svg class="cg-ink" viewBox="0 0 800 800" aria-hidden="true"></svg></div><div class="cg-dialog" hidden></div></div>'+
        this.info(!this.flip,board)+'</div>'+
        '<aside class="cg-side">'+
        '<div class="cg-situation"><strong data-cg-state class="'+(flag?'cg-warning':'')+'">'+title+flag+'</strong><span>'+n+(this.over?' / '+count:'')+' 手</span></div>'+
        '<div class="cg-summary" role="status">'+(this.sketching?'点按画圈，拖动画线，仅自己可见':summary)+'</div>'+nav+
        '<div class="cg-cmd"><button type="button" class="sec sm" aria-label="棋盘设置" data-cg="prefs">'+Lounge.icon('sliders')+'</button>'+
        '<button type="button" class="sm sec" data-cg="flip" title="翻转棋盘" aria-label="翻转棋盘">翻转</button>'+
        '<button type="button" class="sm sec" data-cg="sketch" aria-pressed="'+this.sketching+'" title="只在自己棋盘画圈或箭头">'+(this.sketching?'完成':'标注')+'</button>'+
        (this.sketching?this.action('erase','清除标注'):
          !this.over?((this.S.players.some(p=>p.is_ai)?this.action('undo','悔棋',!this.active||!v.canUndo):'')+this.action('resign','认输',!this.active)):this.action('export','棋谱')+this.action('print','战报'))+'</div>'+
        (ui.confirm&&this.active&&!this.sketching?'<div class="cg-confirm">'+this.action('cancel','取消')+this.action('confirm','选好位置再确认',true)+'</div>':'')+
        (this.over?H.renderEndedBanner(this.g.winner,this.host):'')+
        '<div class="cg-moves-head">棋谱'+(this.over?' · 点选任一步回看':'')+'</div>'+
        '<div class="cg-log">'+this.history()+'</div>'+
        '<small class="cg-guide">'+(this.sketching?'再次描画可移除标注。换至下一步自动清空。':this.over?'可用左右方向键逐步复盘。':'点击或拖动棋子。圆点可走，圆环可吃。')+'</small></aside></section>';
      this.grid=this.el.querySelector('.cg-grid');
      this.cells=new Map([...this.grid.querySelectorAll('[data-square]')].map(b=>[+b.dataset.square,b]));
      this.mark();
      this.paintNotes();
      this.events();
      if(focus&&(!this.over||this.sketching))this.cells.get(this.nav)?.focus({preventScroll:true});
      if(this.promo)this.promote(this.promo);
      const log=this.el.querySelector('.cg-log');
      const current=log.querySelector('[aria-current=true]');
      if(current){
        const keepInView=()=>{
          if(!log.isConnected)return;
          log.scrollTop=current.offsetTop-(log.clientHeight-current.offsetHeight)/2;
        };
        keepInView();
        requestAnimationFrame(keepInView);
      }
      if(old&&old!==board&&!RoomUI.reduced()){
        for(let sq=0;sq<64;sq++){
          const p=board[sq]; if(!p)continue;
          const origin=old.findIndex(t=>t?.id===p.id); if(origin===sq||origin<0)continue;
          const [x,y]=coords(origin,this.flip),[dx,dy]=coords(sq,this.flip);
          const icon=this.cells.get(sq).querySelector('.cg-man');
          const dist=this.grid.clientWidth/8;
          icon.animate([{transform:'translate('+(x-dx)*dist+'px,'+(y-dy)*dist+'px)'},{transform:'none'}],{duration:195,easing:'cubic-bezier(.2,.7,.3,1)'});
        }
      }
    }
    // Private board annotations. Always store square IDs, so a board flip
    // and responsive resizes never detach arrows from their endpoints.
    paintNotes(){
      const arrows=this.notes.slice();
      if(this.drag?.pen&&this.drag.to!=null)arrows.push([this.drag.s,this.drag.to]);
      else if(this.anchor!=null)arrows.push([this.anchor,this.anchor]);
      this.grid.querySelector('.cg-ink').innerHTML=arrows.map(([from,to])=>{
        const [a,b]=coords(from,this.flip),[x,y]=coords(to,this.flip);
        const pos=`translate(${a*100+50} ${b*100+50})`;
        if(from===to)return `<circle transform="${pos}" r="42" fill="none" stroke="#f29826" stroke-width="10"/>`;
        const length=Math.hypot(x-a,y-b)*100-9;
        const angle=Math.atan2(y-b,x-a)*180/Math.PI;
        return `<path transform="${pos} rotate(${angle})" d="M14 -8 H${length-33} V-23 L${length} 0 L${length-33} 23 V8 H14 A8 8 0 1 1 14 -8Z"/>`;
      }).join('');
    }
    annotate(from,to){
      this.anchor=null;
      const i=this.notes.findIndex(([a,b])=>a===from&&b===to);
      if(i>=0)this.notes.splice(i,1);
      else {
        if(this.notes.length>=16)this.notes.shift();
        this.notes.push([from,to]);
      }
      this.paintNotes();
    }
    trace(m){
      const [x,y]=coords(m.from,this.flip),[u,v]=coords(m.to,this.flip);
      const angle=Math.atan2(v-y,u-x)*180/Math.PI,dist=Math.hypot(u-x,v-y)*100;
      const gap=dist<130?24:34,head=dist-gap;
      return `<svg class="cg-trace" aria-hidden="true" viewBox="0 0 800 800"><g transform="translate(${50+100*x} ${50+100*y}) rotate(${angle})">
        <path d="M${gap} -5 H${head-21} V-16 L${head} 0 L${head-21} 16 V5 H${gap} Z"/></g></svg>`;
    }
    mark(){
      this.grid.querySelectorAll('.cg-ghost').forEach(n=>n.remove());
      for(const [sq,b] of this.cells){
        const chosen=this.selected===sq;
        const move=this.selected!=null&&this.v.legal.find(m=>m.from===this.selected&&m.to===sq);
        b.classList.toggle('cg-selected',chosen);b.setAttribute('aria-pressed',chosen?'true':'false');
        b.classList.toggle('cg-legal',!!move);
        b.classList.toggle('cg-capture',!!move?.capture);
        b.classList.toggle('cg-aim',this.intent?.to===sq);
        b.classList.remove('cg-leaving');
      }
      const intent=this.intent;
      if(intent){
        const ghost=(from,to,promo)=>{
          const man=this.v.pieces[from];
          if(!man)return;
          this.cells.get(from).classList.add('cg-leaving');
          const spot=this.cells.get(to);
          if(this.v.pieces[to])spot.classList.add('cg-leaving');
          spot.insertAdjacentHTML('beforeend',drawing(promo?{...man,t:promo}:man));
          spot.lastElementChild.classList.add('cg-ghost');
        };
        const {from,to,promo}=intent,p=this.v.pieces[from];
        ghost(from,to,promo);
        if(p.t==='k'&&Math.abs(to-from)===2)ghost(to>from?from+3:from-4,to>from?from+1:from-1);
        if(p.t==='p'&&from%8!==to%8&&!this.v.pieces[to])this.cells.get(to+(p.c==='w'?-8:8))?.classList.add('cg-leaving');
      }
      const commit=this.el.querySelector('[data-cg=confirm]');
      if(commit){
        commit.disabled=!this.intent;
        const m=this.intent;
        commit.textContent=m?'确认 '+sqName(m.from)+' → '+sqName(m.to)+(m.promo?' 升'+pieces[m.promo]:''):'选好位置再确认';
        this.el.querySelector('[data-cg=cancel]').disabled=this.selected==null&&!m;
      }
    }
    plan(move){
      if(!ui.confirm)return this.send('move',move);
      this.intent=move;
      this.mark();H.sfx('select');
    }
    choose(sq){
      if(!this.active||this.pending||this.promo)return;
      const p=this.v.pieces[sq];
      this.intent=null;
      if(p?.c===this.v.side){
        this.selected=this.selected===sq?null:sq;
        this.mark();return;
      }
      if(this.selected==null)return;
      const candidates=this.v.legal.filter(m=>m.from===this.selected&&m.to===sq);
      if(!candidates.length){this.selected=null;this.mark();return;}
      if(candidates[0].promo)this.promote(candidates);
      else this.plan({from:this.selected,to:sq});
    }
    promote(list){
      this.promo=list;
      const dialog=this.el.querySelector('.cg-dialog');
      dialog.hidden=false;
      dialog.innerHTML='<div role="dialog" aria-modal="true" aria-label="请选择升变的棋子"><strong>兵升变</strong><div>'+
        list.map(m=>'<button data-promo="'+m.promo+'" aria-keyshortcuts="'+m.promo+'">'+drawing({c:this.v.side,t:m.promo})+pieces[m.promo]+'</button>').join('')+
        '</div><button class="sm sec" data-cancel>取消</button></div>';
      const buttons=[...dialog.querySelectorAll('button')],cancel=buttons.at(-1);
      const close=(sq)=>{
        this.promo=null;dialog.hidden=true;
        this.cells.get(this.nav).tabIndex=-1;this.nav=sq;
        const target=this.cells.get(sq);
        target.tabIndex=0;target.focus({preventScroll:true});
      };
      cancel.onclick=()=>{close(list[0].from);this.mark();};
      for(const b of dialog.querySelectorAll('[data-promo]'))b.onclick=()=>{
        const m=list.find(x=>x.promo===b.dataset.promo);
        close(m.to);
        this.plan({from:m.from,to:m.to,promo:m.promo});
      };
      dialog.onkeydown=e=>{
        if(e.isComposing||e.metaKey||e.altKey||e.ctrlKey)return;
        const delta={ArrowRight:1,ArrowLeft:-1,Tab:e.shiftKey?-1:1}[e.key];
        const target=e.key==='Escape'?cancel:buttons.find(b=>b.dataset.promo===e.key.toLowerCase());
        if(!delta&&!target)return;
        e.preventDefault();e.stopPropagation();
        if(target){if(!e.repeat)target.click();return}
        const i=(buttons.indexOf(document.activeElement)+delta+buttons.length)%buttons.length;
        buttons[i].focus();
      };
      (dialog.querySelector('[data-promo=q]')||buttons[0]).focus({preventScroll:true});
    }
    send(kind,data={}){
      if(!this.active||this.pending)return;
      this.pending=true;
      H.sendAction(kind,{...data,key:this.g.key});
      clearTimeout(this.unlock);
      this.unlock=setTimeout(()=>{this.pending=false;},1200);
    }
    release(){
      this.grid?.querySelector('.cg-over')?.classList.remove('cg-over');
      if(this.drag){
        const pen=this.drag.pen;
        if(this.drag.icon)this.drag.icon.style.cssText='';
        this.drag=null;
        if(pen)this.paintNotes();
      }
    }
    review(n,autoplay=false){
      if(!this.over)return;
      if(!autoplay||n>=this.v.moves.length)this.halt();
      const next=Math.max(0,Math.min(n,this.v.moves.length));
      if(next!==this.at){
        this.notes=[];this.anchor=null;this.release();
      }
      this.at=next;
      this.render();
    }
    actionClick(cmd){
      if(this.promo)return;
      if(cmd==='sketch'){
        this.halt();this.release();this.intent=this.selected=this.anchor=null;
        this.sketching=!this.sketching;this.render();
        const target=this.sketching?this.cells.get(this.nav):this.el.querySelector('[data-cg=sketch]');
        target.focus({preventScroll:true});
        return;
      }
      if(cmd==='erase'){
        this.notes=[];this.anchor=null;this.paintNotes();return;
      }
      if(cmd==='print')return card(this);
      if(cmd==='export')return notebook(this);
      if(cmd==='prefs')return settings(this);
      if(cmd==='confirm'){if(this.intent)this.send('move',this.intent);return}
      if(cmd==='cancel'){this.intent=this.selected=null;this.mark();return}
      if(cmd==='flip'){this.flip=!this.flip;this.render();return;}
      if(cmd==='undo'){this.send('undo');return;}
      if(cmd==='resign'){
        if(this.active&&confirm('确认认输并结束本盘对局？'))this.send('resign');
        return;
      }
      const end=this.v.moves.length;
      if(cmd==='play'){
        if(this.timer){this.halt();this.render();return;}
        this.notes=[];this.anchor=null;this.sketching=false;
        if(this.at===end)this.at=0;
        this.timer=setInterval(()=>this.review(this.at+1,true),890);
        this.render();return;
      }
      this.review(({start:0,end,back:this.at-1,next:this.at+1})[cmd]);
    }
    events(){
      const grid=this.grid;
      this.el.querySelectorAll('[data-cg]').forEach(b=>b.onclick=()=>this.actionClick(b.dataset.cg));
      this.el.querySelectorAll('[data-ply]').forEach(b=>b.onclick=()=>this.review(+b.dataset.ply));
      grid.oncontextmenu=e=>e.preventDefault();
      grid.onkeydown=e=>{
        if(this.promo||this.over&&!this.sketching||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
        const b=e.target.closest('[data-square]');if(!b)return;
        if(this.sketching){
          if(e.key==='Escape'){
            e.preventDefault();
            if(this.anchor==null)this.actionClick('sketch');
            else {this.anchor=null;this.paintNotes()}
            return;
          }
          if(e.key==='Enter'||e.key===' '){
            e.preventDefault();
            if(e.repeat)return;
            const to=+b.dataset.square;
            if(this.anchor==null){this.anchor=to;this.paintNotes()}
            else this.annotate(this.anchor,to);
            return;
          }
        }
        const delta={ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1]}[e.key];
        if(delta){
          e.preventDefault();
          const [x,y]=coords(+b.dataset.square,this.flip),a=x+delta[0],z=y+delta[1];
          if(a<0||a>7||z<0||z>7)return;
          const k=this.flip?7-a+8*z:a+8*(7-z);
          b.tabIndex=-1;this.nav=k;
          const next=this.cells.get(k);next.tabIndex=0;next.focus();return;
        }
        if(e.key==='Escape'){e.preventDefault();this.actionClick('cancel')}
        if((e.key==='Enter'||e.key===' ')&&this.intent?.to===+b.dataset.square){
          e.preventDefault();if(!e.repeat)this.actionClick('confirm');
        }
      };
      grid.onclick=e=>{
        const b=e.target.closest('[data-square]');
        if(b&&e.detail===0&&!this.sketching)this.choose(+b.dataset.square);
      };
      grid.onpointerdown=e=>{
        const pen=e.pointerType==='mouse'&&e.button===2;
        if(!e.isPrimary||!pen&&e.button!==0||this.promo||this.pending)return;
        const b=e.target.closest('[data-square]'); if(!b)return;
        e.preventDefault();
        const s=+b.dataset.square,p=this.v.pieces[s];
        if(pen||this.sketching){
          if(this.timer){
            this.halt();this.el.querySelector('[data-cg=play]').textContent='播放';
          }
          this.anchor=null;this.drag={id:e.pointerId,pen:true,s,to:s};
          grid.setPointerCapture(e.pointerId);this.paintNotes();return;
        }
        if(!this.active)return;
        if(p?.c!==this.v.side){
          this.drag={s,x:e.clientX,y:e.clientY,id:e.pointerId,pass:true};grid.setPointerCapture(e.pointerId);return;
        }
        this.intent=null;
        this.drag={s,x:e.clientX,y:e.clientY,icon:b.querySelector('svg'),id:e.pointerId,prev:this.selected};
        this.selected=s;this.mark();grid.setPointerCapture(e.pointerId);
      };
      grid.onpointermove=e=>{
        const d=this.drag;
        if(!d||e.pointerId!==d.id)return;
        if(d.pen){
          const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-square]');
          const target=cell&&grid.contains(cell)?+cell.dataset.square:null;
          if(target!==d.to){d.to=target;this.paintNotes()}
          return;
        }
        const dx=e.clientX-d.x,dy=e.clientY-d.y;
        if(!d.moved&&dx*dx+dy*dy<30)return;
        d.moved=true;
        if(d.pass)return;
        const over=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-square]');
        if(d.last!==over){
          d.last?.classList.remove('cg-over');d.last=null;
          if(over&&grid.contains(over)){over.classList.add('cg-over');d.last=over}
        }
        d.icon.style.cssText='transform:translate('+dx+'px,'+dy+'px) scale(1.14);z-index:10;filter:drop-shadow(0 9px 5px #00112988)';
      };
      grid.onpointerup=e=>{
        const d=this.drag;
        if(!d||e.pointerId!==d.id)return;
        this.release();
        const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-square]');
        if(d.pen){
          if(target&&grid.contains(target))this.annotate(d.s,+target.dataset.square);
          return;
        }
        if(d.pass){
          if(!d.moved&&target&&grid.contains(target)&&+target.dataset.square===d.s)this.choose(d.s);
          return;
        }
        if(d.moved&&target&&grid.contains(target)&&+target.dataset.square!==d.s)this.choose(+target.dataset.square);
        else if(!d.moved&&d.prev===d.s){this.selected=null;this.mark();}
      };
      grid.onpointercancel=grid.onlostpointercapture=e=>{
        if(e.pointerId===this.drag?.id&&(e.type==='pointercancel'||e.target===grid))this.release();
      };
    }
  }
  let current=null;
  function reviewKey(e){
    if(!current?.over||current.sketching||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||!current.el.isConnected||document.querySelector('#modal-root>*'))return;
    if(e.target.closest?.('input,select,textarea,[contenteditable=true]'))return;
    const dir=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
    if(dir){e.preventDefault();current.review(current.at+dir);}
  }
  function cleanup(){current?.cleanup();current=null;window.removeEventListener('keydown',reviewKey);}
  window.GameRenderers.chess={
    cleanup,onReconnect(){if(current)current.recovering=true},
    render(el,S,host){
      if(S.game.phase==='lobby'){cleanup();lobby(el,S,host);return;}
      if(!S.game.desk){
        cleanup();
        el.innerHTML=S.game.phase==='ended'?H.renderEndedBanner(S.game.winner,host):'<div class="center muted">正在摆放棋子…</div>';
        return;
      }
      if(current?.deal!==S.game.deal||current.el!==el){
        cleanup();current=new Table(el,S,host);
        window.addEventListener('keydown',reviewKey);
      }else current.update(S,host);
    },
  };
})();
