(()=>{
'use strict';
const R=GameRenderers,H=Hub,E=H.esc,$=s=>document.querySelector(s),send=(a,d={})=>H.sendAction(a,d);
const settings={
 hex:['轮流落子，先连通自己颜色的两条边就赢。棋盘可旋转，方向看名字旁的箭头。允许交换时，后手可在第一步后交换颜色。',{size:['棋盘',5,7,9,11,13],pie:['首手交换',[1,'允许'],[0,'关闭']]}],
};
function options(g,o,host){
 return Object.entries(o).map(([k,[label,...values]])=>'<div class="av-choice"><b>'+label+'</b>'+values.map(v=>{
 let [key,text]=Array.isArray(v)?v:[v,v];return '<button class="sm '+(g.options[k]===key?'teal':'sec')+'" '+(!host?'disabled':'')+' onclick=\'Hub.sendAction("set_options",'+JSON.stringify({[k]:key})+')\'>'+text+'</button>'
 }).join('')+'</div>').join('')
}
function dot(c,x,y,r,fill,stroke,lw=1){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();if(stroke){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke()}}
function line(c,x,y,u,v,color,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=color;c.stroke()}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
let id='',my=-1,st,g,stage,local={},active,host;
// Gates belong to the active room and disappear with its local render state.
function cue(type,ms=100) {
 if(document.hidden)return
 const at=performance.now(),next=local.cues||(local.cues=Object.create(null))
 if(at<(next[type]||0))return
 next[type]=at+ms
 H.sfx(type)
}
function finish(){
 clearInterval(local.hexTimer);
 local.unwatch?.();
 id='';local={};active=null
}
function render(root,S,isHost){
 st=S;g=S.game;host=isHost;stage=root;
 if(g.phase==='lobby'){
  finish();let [desc,opts]=settings[S.game_id];
  if(S.game_id==='hex'&&S.players.some(p=>p.is_ai)){
   opts={...opts,level:['陪练难度',['easy','入门'],['normal','标准'],['hard','挑战']]}
  }
  root.innerHTML=H.renderLobbyPanel(S.game_name,desc,options(g,opts,host),host,S);return
 }
 my=g.seats.indexOf(S.you);
 const newGame=id!==g.rid||!root.querySelector('.av-main')
 if(newGame){
   finish();id=g.rid;active=objects[S.game_id];
   root.innerHTML='<div class="av-main"><div class="av-end"></div><div class="av-hud"></div><div class="av-body"></div><div class="av-status"></div></div>';
   active.create($('.av-body'))
 }
 $('.av-end').innerHTML=g.phase==='ended'?H.renderEndedBanner(g.winner,host):'';
 active.update(newGame||local.recovering)
 local.recovering=false
}
function status(msg){const n=$('.av-status');if(n&&(window.ArcadeLang?.source?.(n)??n.textContent)!==msg)n.textContent=msg}
function hud(s){let n=$('.av-hud');if(n.innerHTML!==s)n.innerHTML=s}
const side=(name,color,on=true)=>'<b style="color:'+color+'" class="'+(on?'current':'')+'">'+E(name)+'</b>';
const hexStyle={
  red:'#fc7978',blue:'#6ccfff',empty:'#2a4366',r:28,
  get dx(){return Math.sqrt(3)*this.r}
};
const hxName=(i,n)=>String.fromCharCode(65+i%n)+(1+Math.floor(i/n));
function hexLayout(n,vertical=false){
  const {dx,r}=hexStyle,dy=r*1.5;
  const pad=36,x0=pad+dx/2,y0=pad+r;
  const base=i=>[x0+dx*(i%n+Math.floor(i/n)*.5),y0+dy*Math.floor(i/n)];
  const [endX,endY]=base(n*n-1),w=x0+endX,h=y0+endY;
  // Rotate the geometry only. Screen-reader order, server cell numbers,
  // printed coordinates and the orientation of numbers stay unchanged.
  const rotate=([x,y])=>vertical?[h-y,x]:[x,y];
  const point=i=>rotate(base(i));
  const axis=(i,top)=>rotate(top?[base(i)[0],12]:[base(i*n)[0]-r*1.93,base(i*n)[1]+1]);
  const [width,height]=vertical?[h,w]:[w,h];
  const vertices=Array.from({length:6},(_,i)=>{
    const theta=Math.PI*(2*i+1)/6+(vertical?Math.PI/2:0);
    return [Math.cos(theta)*r*.936,Math.sin(theta)*r*.936];
  });
  const shape=vertices.map(pair=>pair.map(x=>x.toFixed(2)).join(',')).join(' ');
  const edges=[
    [[x0-8,pad-6],[base(n-1)[0]+8,pad-6]],
    [[base(n*(n-1))[0]-8,h-pad+6],[endX+8,h-pad+6]],
    [[x0-r*1.36,y0],[base(n*(n-1))[0]-r*1.36,endY]],
    [[base(n-1)[0]+r*1.36,y0],[endX+r*1.36,endY]]
  ].map(edge=>edge.map(rotate));
  return {n,dx,vertices,shape,width,height,point,edges,vertical,axis};
}
function hexPicture({n,shape,width,height,point,edges,axis},cells,moves,route,anim,turn){
  const col=['',hexStyle.red,hexStyle.blue],end=moves.at(-1)?.[0];
  const seq=new Map(moves.map(([cell],i)=>[cell,i+1]));
  let html=`<svg class="hxsvg" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="六贯棋盘，方向键选择，回车落子">
  <defs>
    <linearGradient id="hx-plain" x2=".24" y2="1"><stop stop-color="#395679"/><stop offset="1" stop-color="#1a314f"/></linearGradient>
    <radialGradient id="hx-fill1" cx=".33" cy=".22" r=".8"><stop stop-color="#ffc095"/><stop offset=".45" stop-color="#ff746b"/><stop offset="1" stop-color="#aa2c47"/></radialGradient>
    <radialGradient id="hx-fill2" cx=".33" cy=".22" r=".8"><stop stop-color="#c2fbff"/><stop offset=".45" stop-color="#58cbff"/><stop offset="1" stop-color="#2461ba"/></radialGradient>
  </defs><g id="hx-surface">`;
  for(const [j,[a,b]] of edges.entries()){
    const ink=col[j<2?1:2];
    html+=`<path d="M${a} L${b}" stroke="${ink}" stroke-width="5.2" stroke-linecap="round"/>`;
  }
  for(let i=0;i<n;i++){
    const [x,y]=axis(i,true),[u,v]=axis(i,false);
    const fs=Math.min(24,Math.max(15,n*2));
    html+=`<text class="hx-axis" font-size="${fs}" x="${x}" y="${y}">${hxName(i,n)[0]}</text>
      <text class="hx-axis" font-size="${fs}" x="${u}" y="${v}">${i+1}</text>`;
  }
  let links='';
  cells.forEach((v,i)=>{
    const [x,y]=point(i),c=i%n,row=Math.floor(i/n);
    const on=route.includes(i),last=i===end;
    const label=hxName(i,n)+(v===1?' 红棋':v===2?' 蓝棋':' 空格');
    const active=turn&&v===0;
    const fill=v?'url(#hx-fill'+v+')':'url(#hx-plain)';
    const edgeY=row===0||row===n-1,edgeX=c===0||c===n-1;
    const line=on?'#fffbd3':v?col[v]:edgeY?col[1]:edgeX?col[2]:'#4c6f94';
    html+=`<g class="hxcell hx-${v}${last&&anim?' hx-rise':''}${on?' hx-connected':''}" role="button" tabindex="${i===local.nav?0:-1}"
      aria-label="${label}" aria-disabled="${!active}" data-cell="${i}" transform="translate(${x} ${y})">
      <polygon points="${shape}" transform="translate(0 1.75)" fill="#061126"/>
      <polygon class="hx-face" points="${shape}" fill="${fill}" stroke="${line}" stroke-width="${on?3.6:v||edgeX||edgeY?1.9:1.3}"/>
      <path d="M-18 -12 L0 -22 18 -12" fill="none" stroke="#ffffff" opacity="${v?.45:.13}" stroke-width="1.7"/>
      ${v?`<circle r="17" fill="#132844" opacity=".12"/><path d="M-14 -6 Q-10 -17 3 -15" fill="none" stroke="#fff" stroke-linecap="round" stroke-width="2.5" opacity=".33"/>`:''}
      ${v&&local.numbers?`<text class="hx-seq" y="1">${seq.get(i)}</text>`:last?'<circle class="hx-last" r="6" fill="white" stroke="#153859" stroke-width="1.5"/>':''}
    </g>`;
    if(!v) return;
    for(const j of [i-n,i-n+1,i-1]){
      if(j<0||cells[j]!==v||Math.abs(c-j%n)>1)continue;
      const [a,b]=point(j),u=x+(a-x)*.355,z=y+(b-y)*.355;
      links+=`<path d="M${u} ${z} L${a+(x-a)*.355} ${b+(y-b)*.355}" stroke="${col[v]}" stroke-width="7" stroke-linecap="round"/>`;
    }
  });
  html+='<g pointer-events="none">'+links+'</g>';
  if(route.length){
    const pts=route.map(i=>point(i).join(',')).join(' ');
    html+=`<polyline class="hx-line" points="${pts}" fill="none" pathLength="1" stroke="#fff5b1" stroke-width="${local.numbers?2:4.5}" stroke-opacity="${local.numbers?.32:1}" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>`;
  }
  return html+'</g></svg>';
}
function hexPrint(game,layout,grid,frame,path){
  const {width,height,point,vertices,edges,n}=layout;
  const col=[hexStyle.empty,hexStyle.red,hexStyle.blue],names=['红方','蓝方'];
  const win=game.seats.indexOf(game.winner?.id),num=local.numbers;
  const seq=new Map(game.moves.slice(0,frame).map(([cell],i)=>[cell,i+1]));
  const info=show=>{
    const sides=show?game.labels:names;
    return {result:win>=0?sides[win]+' 获胜':'本局结束',detail:sides[0]+'  对阵  '+sides[1],
      label:n+' × '+n+' 路'+(game.swapped?' · 首手交换':''),frame:'第 '+frame+' 手  /  '+game.moves.length};
  };
  HallPrints.open({key:'hex',info,accent:win===0?'#ff988a':'#8de6ff',draw:(c,w,h)=>{
    const size=Math.min(w/width,h/height);
    c.translate((w-width*size)/2,(h-height*size)/2);c.scale(size,size);c.lineJoin=c.lineCap='round';
    edges.forEach((edge,i)=>line(c,...edge[0],...edge[1],col[i<2?1:2],6));
    grid.forEach((v,i)=>{
      const [x,y]=point(i);
      c.beginPath();
      vertices.forEach(([u,z],k)=>k?c.lineTo(x+u,y+z):c.moveTo(x+u,y+z));c.closePath();
      const fill=c.createRadialGradient(x-7,y-11,0,x,y,27);
      fill.addColorStop(0,['#385476','#ffb48b','#b7f3ff'][v]);fill.addColorStop(.65,col[v]);
      fill.addColorStop(1,['#1b3452','#af3752','#2860a4'][v]);c.fillStyle=fill;c.fill();
      c.strokeStyle=path.includes(i)?'#fff8cc':v?col[v]:'#4c6f94';c.lineWidth=2;c.stroke();
      if(v&&num)HallPrints.text(c,seq.get(i),x,y,18,780,'#13223d','center');
      else if(v&&seq.get(i)===frame)dot(c,x,y,6,'#fff','#13223d',1);
    });
    if(!num)for(let i=1;i<path.length;i++)line(c,...point(path[i-1]),...point(path[i]),'#fffac3',5);
  }});
}
function hexInputs(layout,grid,choose,allow){
  const {n,dx,point,vertical}=layout;
  const svg=$('.hxsvg'),area=$('.av-hx'),mag=$('.hx-mag'),note=$('[data-hx-aim]');
  let held=null,current=null;
  mag.hidden=true;
  const centers=grid.map((v,i)=>point(i));
  const find=e=>{
    const matrix=svg.getScreenCTM();if(!matrix)return -1;
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
    let i=-1,min=(dx*.59)**2;
    for(let j=0;j<centers.length;j++){
      const [x,y]=centers[j],d=(p.x-x)**2+(p.y-y)**2;
      if(d<min){i=j;min=d}
    }
    return i;
  };
  const cell=i=>svg.querySelector('[data-cell="'+i+'"]');
  const aim=(i,zoom=false)=>{
    if(current!==i){
      if(current!=null)cell(current)?.classList.remove('hx-aim');
      current=i;
      if(i>=0)cell(i)?.classList.add('hx-aim');
      note.textContent=i>=0?hxName(i,n)+(grid[i]?' · 有棋子':''):local.selected!=null?'待确认 '+hxName(local.selected,n):'';
    }
    if(!zoom||i<0){mag.hidden=true;return}
    const box=area.getBoundingClientRect(),here=cell(i).getBoundingClientRect();
    const top=here.top+here.height*.5;
    const zoomed=mag.querySelector('svg');
    const [x,y]=point(i);
    zoomed.setAttribute('viewBox',[x-58,y-58,116,116].join(' '));
    mag.style.left=clamp(here.left+here.width*.5-box.left,48,box.width-48)+'px';
    mag.style.top=top-box.top+(top>144?-81:87)+'px';
    mag.querySelector('b').textContent=hxName(i,n);
    mag.hidden=false;
  };
  const info=(e)=>{const i=find(e);aim(i,held!=null&&e.pointerType!=='mouse')};
  svg.classList.toggle('hx-on',allow);
  svg.oncontextmenu=e=>e.preventDefault();
  svg.onpointerdown=e=>{
    if(!allow||e.button!==0||!e.isPrimary)return;
    held=e.pointerId;svg.setPointerCapture(held);
    if(e.pointerType!=='mouse'){
      // Reuse the SVG definitions; a cloned interactive board would duplicate
      // element IDs, tab stops and click targets.
      mag.querySelector('use').setAttribute('href','#hx-surface');
    }
    info(e);
  };
  svg.onpointermove=e=>{if(allow&&e.isPrimary&&(held===e.pointerId||e.pointerType==='mouse'))info(e)};
  svg.onpointerleave=()=>{if(held==null)aim(-1)};
  const up=e=>{
    if(e.type==='lostpointercapture'&&e.target!==svg)return;
    if(held!==e.pointerId)return;
    const i=e.type==='pointerup'?find(e):-1;
    held=null;aim(-1);if(i>=0)choose(i);
  };
  svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=up;
  svg.onclick=e=>{
    const t=e.target.closest('[data-cell]');
    if(!e.detail&&t&&allow)choose(+t.dataset.cell);
  };
  svg.onkeydown=e=>{
    if(!allow||e.isComposing||e.altKey||e.ctrlKey||e.metaKey)return;
    const t=e.target.closest('[data-cell]');if(!t)return;
    const i=+t.dataset.cell;
    if(e.key==='Escape'){choose(-1);aim(-1);return}
    if(e.key==='Enter'||e.key===' '){
      e.preventDefault();
      if(!e.repeat){
        if(local.selected===i)$('[data-hx-ok]')?.click();
        else choose(i);
      }
      return;
    }
    const delta=(vertical?{ArrowUp:-1,ArrowDown:1,ArrowLeft:n,ArrowRight:-n}:
      {ArrowUp:-n,ArrowDown:n,ArrowLeft:-1,ArrowRight:1})[e.key];
    if(!delta)return;
    e.preventDefault();
    const pos=i+delta;
    if(pos<0||pos>=grid.length||Math.abs(i%n-pos%n)>1)return;
    t.setAttribute('tabindex','-1');local.nav=pos;
    const target=cell(pos);target.setAttribute('tabindex','0');target.focus();aim(pos);
  };
  svg.addEventListener('focusout',()=>{if(held==null)aim(-1)});
}
function hexRead(k){try{return localStorage.getItem('hx-'+k)==='1'}catch{return false}}
const hex={
 create(el){
  el.innerHTML='<div class="av-hx"><div class="hx-draw"></div><div class="hx-mag" hidden aria-hidden="true"><svg><use/></svg><b></b></div></div>'+
    '<div class="hx-choices"></div><div class="av-controls"></div>';
  local.move=-1;local.nav=Math.floor(g.n*g.n/2);local.confirm=hexRead('confirm');local.numbers=hexRead('numbers');
  const narrow=matchMedia('(max-width: 560px) and (min-height: 620px) and (max-aspect-ratio: 5/9)');
  local.layout=hexLayout(g.n,narrow.matches);
  const rotate=()=>{
    local.layout=hexLayout(g.n,narrow.matches);
    hex.update(false);
  };
  narrow.addEventListener('change',rotate);
  local.unwatch=()=>narrow.removeEventListener('change',rotate);
 },
 update(fresh){
  const {n}=g,playing=g.phase==='playing',len=g.moves.length;
  const stamp=g.rid+':'+len+':'+g.swapped+':'+g.phase;
  if(local.stamp!==stamp){local.selected=null;local.stamp=stamp}
  const rv=local.review==null?len:local.review,grid=g.grid.map(()=>0);
  for(const [j,t] of g.moves.slice(0,rv))grid[j]=t;
  const moved=!fresh&&len===local.move+1;
  if(moved)cue(g.moves.at(-1)[1]===1?'stoneDark':'stoneLight',60);
  if(!fresh&&!local.swapped&&g.swapped)cue('flip');
  local.swapped=g.swapped;local.move=len;
  const path=rv===len?(window.pathForReview?.(grid,n)||g.path):[];
  const mine=playing&&g.turn===my, prev=rv?g.moves[rv-1]:null;
  const {vertical,width,height}=local.layout;
  const graphic=hexPicture(local.layout,grid,g.moves.slice(0,rv),path,moved,mine);
  const frame=$('.hx-draw');
  const focused=frame.contains(document.activeElement)?document.activeElement.closest('[data-cell]')?.dataset.cell:null;
  $('.hx-mag').hidden=true;
  frame.innerHTML=graphic;
  if(focused!=null&&playing)frame.querySelector('[data-cell="'+focused+'"]')?.focus({preventScroll:true});
  const board=$('.av-hx');
  board.dataset.color=my===0?'red':'blue';
  board.dataset.direction=vertical?'tall':'wide';
  board.style.setProperty('--hx-ratio',width/height);
  const who=(i,arrows,col)=>side(arrows+' '+g.labels[i]+(i===my?' · 我':''),col,playing&&g.turn===i);
  const caption='第 '+rv+' 手'+(prev?' · '+hxName(prev[0],n):'');
  const orientation=vertical?'横放棋盘':'竖放棋盘';
  hud(who(0,vertical?'↔':'↕',hexStyle.red)+'<button type="button" class="hx-caption" title="'+orientation+
    '" aria-label="'+orientation+'，'+caption+'">'+caption+'<span aria-hidden="true">↻</span></button>'+who(1,vertical?'↕':'↔',hexStyle.blue));
  $('.hx-caption').onclick=()=>{
    local.layout=hexLayout(n,!vertical);
    hex.update(false);
    $('.hx-caption').focus({preventScroll:true});
  };
  const pie=mine&&rv===1&&g.options.pie&&!g.swapped;
  const put=(name,payload={})=>{
    if(stamp!==local.stamp)return;
    send(name,{...payload,rid:g.rid,ply:len,swapped:g.swapped});
  };
  const controls=$('.av-controls');
  const toggle=(k,label)=>`<button class="sec sm" aria-pressed="${!!local[k]}" data-hxp="${k}">${label}</button>`;
  if(playing){
    $('.hx-choices').innerHTML=`<div><strong>${mine?'请落子':'等待对手'}</strong><span data-hx-aim></span></div>
      ${pie?'<p>首手交换后，你执红方，轮到对方执蓝落子。</p>':''}`;
    controls.innerHTML=(pie?'<button class="teal" data-swap>交换颜色</button>':'')+
      (mine&&local.confirm?'<button class="teal" data-hx-ok disabled>确认落子</button>':'')+
      toggle('confirm','防误触')+toggle('numbers','手数')+'<button class="sec sm" data-end>认输</button>';
    if(pie)$('[data-swap]').onclick=()=>put('swap');
    $('[data-end]').onclick=()=>{if(confirm('认输并结束本局？'))put('resign')};
    const mark=()=>{
      $('.hx-pinned')?.classList.remove('hx-pinned');
      const btn=$('[data-hx-ok]');if(!btn)return;
      const i=local.selected;
      btn.disabled=i==null;btn.textContent=i==null?'确认落子':'确认 '+hxName(i,n);
      if(i!=null)frame.querySelector('[data-cell="'+i+'"]')?.classList.add('hx-pinned');
      $('[data-hx-aim]').textContent=i==null?'':'待确认 '+hxName(i,n);
    };
    const play=cell=>{if(cell!=null&&cell>=0&&!grid[cell])put('place',{cell})};
    if(mine&&local.confirm)$('[data-hx-ok]').onclick=()=>play(local.selected);
    const choose=cell=>{
      if(!mine)return;
      if(cell<0){local.selected=null;mark();return}
      if(grid[cell])return;
      if(!local.confirm)return play(cell);
      local.selected=cell;cue('select');mark();
    };
    mark();hexInputs(local.layout,grid,choose,mine);
    status((g.swapped?'已换边 · ':'')+(my?'你执蓝，连通':'你执红，连通')+
      (Boolean(my)===vertical?'上下':'左右')+'两边');
  }else{
    $('.hx-choices').innerHTML='';
    const seek=(r,auto=false)=>{
      if(!auto||r>=g.moves.length){clearInterval(local.hexTimer);local.hexTimer=null}
      local.review=clamp(+r,0,g.moves.length);hex.update(false);
    };
    if(!controls.querySelector('[data-hx-play]')){
      controls.innerHTML='<div class="hx-play-row"><button class="sec sm" data-prev>上一步</button>'+
        '<input type="range" aria-label="复盘" min="0" max="'+len+'" value="'+rv+'"><button class="sec sm" data-next>下一步</button></div>'+
        '<button class="sec sm" data-hx-play>播放</button>'+toggle('numbers','手数')+'<button class="teal sm" data-hx-card>保存战报</button>';
      const slider=controls.querySelector('input');
      slider.oninput=()=>seek(slider.value);
    }
    $('[data-prev]').disabled=rv<=0;$('[data-next]').disabled=rv>=len;
    $('[data-prev]').onclick=()=>seek(rv-1);$('[data-next]').onclick=()=>seek(rv+1);
    controls.querySelector('input').value=rv;
    $('[data-hx-play]').textContent=local.hexTimer?'暂停':'播放';
    $('[data-hx-play]').onclick=()=>{
      if(local.hexTimer){seek(rv);return}
      if(!len)return;
      const rid=g.rid;
      local.hexTimer=setInterval(()=>{if(id===rid)seek(local.review+1,true)},len>40?360:680);
      seek(rv===len?0:rv,true);
    };
    $('[data-hx-card]').onclick=()=>{seek(rv);hexPrint(g,hexLayout(n),grid,rv,path)};
    const ending=g.path?.length&&vertical?g.turn?'蓝方贯通上下':'红方贯通左右':g.message;
    status(rv===len?ending:rv===0?'复盘 · 开局':(prev[1]===1?'红方':'蓝方')+'落在 '+hxName(prev[0],n));
  }
  controls.querySelectorAll('[data-hxp]').forEach(b=>{
    const k=b.dataset.hxp;
    b.setAttribute('aria-pressed',local[k]);
    b.onclick=()=>{
      local[k]=!local[k];
      try{localStorage.setItem('hx-'+k,local[k]?'1':'0')}catch{}
      if(k==='confirm')local.selected=null;
      hex.update(false);
    };
  });
 }
};
const objects={hex};
function mount(){for(const k of Object.keys(objects))R[k]={render,cleanup:finish,
  onReconnect(){local.selected=null;local.recovering=true},
  onEvent(e){if(e.rid===id)active?.event?.(e)}}}
mount()
})();
