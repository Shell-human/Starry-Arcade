/* One normalized paper for both drawing games. Geometry is identical on the
 * painter's screen, at the other seats, on reconnect and in the final print.
 * Only the view transform and the temporary shape preview are device-local. */
window.Ink=(()=>{
  'use strict';
  const H=Hub;
  const colors=['#172338','#767e98','#ad683e','#f14760','#ff912d','#ffd32f','#65bc4b','#009783','#21bde7','#3064e6','#8b52d9','#f878b8'];
  const names=['墨蓝','银灰','棕色','红色','橙色','亮黄','草绿','松绿','天蓝','海蓝','紫色','粉色'];
  const widths=[3,7,14,25];
  const paths={
    pen:'M4 20l1-5L17 3q1-1 2 0l2 2q1 1 0 2L9 19zM14 6l4 4',
    line:'M4 20L20 4M3 16v5h5M16 3h5v5',
    oval:'M22 12a10 8 0 1 1-20 0 10 8 0 1 1 20 0',
    rect:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2',
    erase:'M4 16q-2-2 0-4l8-9q1-1 3 0l6 6q1 1-1 3L12 21H9zM8 8l9 8M11 21H22',
    undo:'M9 4l-6 6 6 6M4 10h11a6 5 0 0 1 0 10h-3',
    redo:'M15 4l6 6-6 6M20 10H9a6 5 0 0 0 0 10h3',
    clear:'M4 6h16M10 3h4M6 6l1 15h10l1-15M10 10v7M14 10v7',
    zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6M10 7v6',
    pan:'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4',
    solid:'M13 3Q6 11 6 15a6 6 0 0 0 12 0q0-4-5-12ZM10 15q0 2 2 2',
    art:'M3 18l6-7 4 5 3-4 5 5M3 3h18v18H3zM16 7a1 1 0 1 1-2 0 1 1 0 1 1 2 0'
  };
  function icon(id){
    return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[id]}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  }
  const brush={kind:'pen',c:colors[0],w:7,solid:false};
  let gid=Date.now(),active=null;
  function canvas(prefix,edit){
    return `<div class="ink-page${edit?' ink-edit':''}">
      <div class="ink-paper"><canvas id="${prefix}-cv" width="1440" height="1080" aria-label="${edit?'画板':'画作'}" class="draw-cv"></canvas>
        ${edit?'<canvas width="1440" height="1080" class="ink-preview" aria-hidden="true"></canvas><span class="ink-tip" aria-hidden="true" hidden></span>':''}
      </div>
      <span class="ink-busy" hidden></span></div>`;
  }
  function tools(prefix){
    const btn=(id,name,title,hint='',cls='')=>`<button type="button" data-ink="${id}" aria-label="${name}" title="${title}${hint?' ('+hint+')':''}" class="sm sec ${cls}">${icon(id)}<span>${name}</span></button>`;
    return `<div class="draw-toolbar" id="${prefix}-tb">
      <div class="ink-tray">${colors.map((c,i)=>`<button type="button" aria-label="${names[i]}" title="${names[i]}" class="swatch" data-c="${c}" style="--pigment:${c}"></button>`).join('')}</div>
      <div class="tip-tray">
        ${widths.map(w=>`<button type="button" data-w="${w}" class="brush-btn" title="笔宽 ${w}（[ 变细，] 变粗）" aria-label="笔宽 ${w}"><i style="--weight:${Math.max(4,w*.8)}px"></i></button>`).join('')}
        <label class="ink-color" title="自选颜色"><input type="color" value="${brush.c}" aria-label="自选颜色"></label>
        ${btn('solid','实心','为圆形和方形填色','F')}
      </div>
      <div class="shape-tray">
        ${btn('pen','画笔','画笔','B')+btn('line','直线','拖动预览，松手画直线','L')+btn('oval','椭圆','按住 Shift 画正圆','O')+
          btn('rect','方形','按住 Shift 画正方形','R')+btn('erase','橡皮','橡皮','E')}
      </div>
      <div class="tools-tray">
        ${btn('undo','撤回','撤回上一笔','Ctrl / ⌘ Z','undo-btn')+btn('redo','重做','恢复上一笔','Ctrl / ⌘ Shift Z','redo-btn')+
          btn('clear','清空','清空后可以撤回')+btn('zoom','放大','放大画布，双指平移')+btn('pan','平移','移动放大区域','H')}
      </div>
    </div>`;
  }
  function draw(cv,s){
    const c=cv.getContext('2d');
    const x=s.x1*cv.width/1000,y=s.y1*cv.height/1000;
    const a=s.x2*cv.width/1000,b=s.y2*cv.height/1000;
    c.fillStyle=c.strokeStyle=s.c;
    c.lineWidth=s.w*cv.width/800;
    c.lineJoin=c.lineCap='round';
    c.beginPath();
    if(s.shape==='oval'&&a!==x&&b!==y)c.ellipse((x+a)/2,(y+b)/2,Math.abs(a-x)/2,Math.abs(b-y)/2,0,0,2*Math.PI);
    else if(s.shape==='rect'&&x!==a&&y!==b)c.rect(x,y,a-x,b-y);
    else if(x===a&&y===b){
      c.arc(x,y,c.lineWidth/2,0,2*Math.PI);c.fill();return;
    }else{c.moveTo(x,y);c.lineTo(a,b)}
    if(s.solid&&s.shape!=='line')c.fill();
    c.stroke();
  }
  function paint(cv,items=[]){
    // A consistent raster path matters when re-rendering stroke edges
    // after an export, a history edit, or a fresh connection.
    const c=cv.getContext('2d',{alpha:false,willReadFrequently:true});
    c.fillStyle='white';c.fillRect(0,0,cv.width,cv.height);
    for(const s of items)draw(cv,s);
  }
  function stop(){
    active?.end();active=null;
  }
  document.addEventListener('keydown',e=>{
    if(!active||!active.cv.isConnected||e.isComposing||e.altKey||!document.querySelector('#app:not([inert])')||
        e.target.closest?.('input,textarea,select,[contenteditable]'))return;
    const id=e.metaKey||e.ctrlKey?(['KeyY','KeyZ'].includes(e.code)?e.code==='KeyY'||e.shiftKey?'redo':'undo':''):
      ({KeyB:'pen',KeyL:'line',KeyR:'rect',KeyO:'oval',KeyE:'erase',KeyH:'pan',KeyF:'solid',
        BracketLeft:'thinner',BracketRight:'wider',Escape:'cancel'})[e.code];
    if(id){e.preventDefault();if(!e.repeat)active.command(id)}
  });
  function picture(cv){
    // Choose lossless for flat, clean drawings. JPEG fallback stays below
    // the existing 600 kB per-submission limit even on elaborate paintings.
    let data=cv.toDataURL('image/png');
    if(data.length<=150000)return data;
    for(const quality of [.9,.79,.65]){
      data=cv.toDataURL('image/jpeg',quality);
      if(data.length<=280000)return data;
    }
    const small=document.createElement('canvas');small.width=880;small.height=660;
    small.getContext('2d').drawImage(cv,0,0,880,660);
    return small.toDataURL('image/jpeg',.76);
  }
  function bind(root,prefix,g,edit,onSave){
    stop();
    const cv=root.querySelector('#'+prefix+'-cv');
    const page=cv.closest('.ink-page'),paper=cv.parentElement;
    const preview=page.querySelector('.ink-preview'),tb=root.querySelector('.draw-toolbar');
    const tip=page.querySelector('.ink-tip');
    const live=prefix==='dg',limit=live?6000:10000;
    let items=(g.strokes||[]).slice(),index=g.rev||0,redo=[],cleared=null;
    let canUndo=g.undo||items.length>0,canRedo=g.redo||false;
    let dirty=false,tag=0,waiting=0,pending=[],queued=[],timer=null,pencilAt=-Infinity;
    let tool=null,zoom=1,tx=0,ty=0,pan=false,down=null,gesture=null,touches=new Map();
    const context=preview?.getContext('2d');
    const same=()=>cv.isConnected&&(live?H.getState()?.game.turn===g.turn:H.getState()?.game.book===g.book);
    const send=data=>H.sendRaw({...data,turn:g.turn});
    function flush(){
      clearTimeout(timer);timer=null;
      while(queued.length)send({type:'strokes',items:queued.splice(0,40)});
    }
    function save(){
      if(dirty)onSave?.(items);
      dirty=false;
    }
    function sync(){
      if(!edit)return;
      tb.querySelectorAll('button').forEach(b=>{
        const {ink,c,w}=b.dataset;
        const on=c?c===brush.c&&!pan&&brush.kind!=='erase':w?+w===brush.w:ink==='solid'?brush.solid:pan?ink==='pan':ink===brush.kind;
        if(!['undo','redo','clear','zoom'].includes(ink)){
          b.classList.toggle('active',on);b.setAttribute('aria-pressed',on);
        }
        b.disabled=!!({undo:!canUndo,redo:!canRedo,clear:!items.length,pan:zoom===1,solid:!['rect','oval'].includes(brush.kind)})[ink];
        if(ink==='zoom')b.lastElementChild.textContent=zoom===1?'放大':'还原';
      });
      tb.querySelector('input').value=brush.c;
      tb.style.setProperty('--ink',brush.c);
      const erasing=brush.kind==='erase';
      tip.style.width=(erasing?Math.max(17,brush.w):brush.w)/8+'%';
      tip.style.color=erasing?'#fff':brush.c;
      if(pan||(!erasing&&brush.kind!=='pen'))tip.hidden=true;
      const count=page.querySelector('.ink-busy');
      count.hidden=items.length<limit*.9;
      count.textContent=items.length>=limit?'已满 · 可撤回或清空':'还可画 '+(limit-items.length)+' 段';
      page.classList.toggle('ink-pan',pan);
    }
    function command(op){
      if(op==='cancel'){finish(true);return}
      if(down||gesture)return;
      if(['undo','redo','clear'].includes(op)){
        if((op==='undo'&&!canUndo)||(op==='redo'&&!canRedo)||(op==='clear'&&!items.length))return;
        if(live){
          flush();pending=[];waiting=++tag;
          send({type:'draw_'+op,tag});
        }else{
          if(op==='clear'){cleared=items;items=[];redo=[]}
          if(op==='undo'){
            if(!items.length&&cleared){items=cleared;cleared=null;redo.push(null)}
            else if(items.length){
              let i=items.length-1;
              while(i&&items[i-1].gid===items.at(-1).gid)i--;
              redo.push(items.splice(i));
            }
          }
          if(op==='redo'){
            const chunk=redo.pop();
            if(chunk===null){cleared=items;items=[]}
            else if(chunk)items.push(...chunk);
          }
          canUndo=!!(items.length||cleared);canRedo=!!redo.length;
          paint(cv,items);dirty=true;save();
        }
      }else if(op==='solid'){
        if(['rect','oval'].includes(brush.kind))brush.solid=!brush.solid;
      }else if(op==='thinner'||op==='wider'){
        brush.w=widths[clamp(widths.indexOf(brush.w)+(op==='thinner'?-1:1),0,widths.length-1)];
      }else if(op==='zoom'){
        if(zoom===1)zoom=2.25;else {zoom=1;tx=ty=0}
        pan=false;transform();
      }else if(op==='pan'){
        if(zoom===1)zoom=2.25;
        pan=!pan;transform();
      }else if(['line','oval','rect','pen','erase'].includes(op)){
        brush.kind=op;pan=false;
      }
      sync();
    }
    function receive(msg){
      if(msg.turn!==g.turn||!same()||msg.rev<index)return;
      if(msg.type==='draw_replace'){
        if(edit&&waiting&&msg.tag!==waiting)return;
        waiting=0;
        items=msg.strokes.concat(pending);pending=[];
        canUndo=msg.undo||items.length>0;canRedo=msg.redo;
        if(items.length>msg.strokes.length)canRedo=false;
        index=msg.rev;paint(cv,items);sync();
      }else if(!edit&&['draw_strokes','draw_stroke'].includes(msg.type)&&msg.rev>index){
        if(msg.rev>index+1){send({type:'draw_sync'});return}
        index=msg.rev;
        for(const s of msg.items||[msg.seg]){items.push(s);draw(cv,s)}
      }
    }
    paint(cv,items);
    function end(){
      if(timer)clearTimeout(timer);timer=null;
      if(dirty&&same())save();
      resize?.disconnect();
    }
    const resize=edit?new ResizeObserver(()=>transform()):null;
    const result={cv,receive,end,command,count:()=>items.length,finish:()=>finish(false)};
    if(!edit)return result;
    if(live)gid=Math.max(gid,...items.map(s=>s.gid||0));
    active=result;
    resize.observe(page);sync();
    tb.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled||down||gesture)return;
      if(b.dataset.c){brush.c=b.dataset.c;if(brush.kind==='erase')brush.kind='pen';pan=false}
      else if(b.dataset.w)brush.w=+b.dataset.w;
      else return command(b.dataset.ink);
      sync();
    };
    tb.oninput=e=>{if(e.target.type==='color'){brush.c=e.target.value;if(brush.kind==='erase')brush.kind='pen';pan=false;sync()}};
    const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
    function transform(){
      const mx=page.clientWidth*(zoom-1)/2,my=page.clientHeight*(zoom-1)/2;
      tx=clamp(tx,-mx,mx);ty=clamp(ty,-my,my);
      paper.style.transform=`translate(${tx}px,${ty}px) scale(${zoom})`;
    }
    function coords(e){
      const r=cv.getBoundingClientRect();
      return [clamp((e.clientX-r.left)*1000/r.width,0,1000),clamp((e.clientY-r.top)*1000/r.height,0,1000)];
    }
    const round=x=>Math.round(x*10)/10;
    function segment(a,b){
      const shape=tool.kind,erase=shape==='erase';
      const seg={x1:round(a[0]),y1:round(a[1]),x2:round(b[0]),y2:round(b[1]),
        w:erase?Math.max(17,tool.w):tool.w,c:erase?'#ffffff':tool.c,gid};
      if(shape!=='pen'&&!erase){seg.shape=shape;if(tool.solid&&shape!=='line')seg.solid=true}
      return seg;
    }
    function commit(seg){
      if(items.length>=limit)return;
      items.push(seg);dirty=true;
      draw(cv,seg);canUndo=true;canRedo=false;redo=[];
      if(!live)return;
      if(waiting)pending.push(seg);
      queued.push(seg);
      if(queued.length===40)flush();
      else if(!timer)timer=setTimeout(flush,35);
    }
    function clearPreview(){context.clearRect(0,0,preview.width,preview.height)}
    function commitTentative(){
      if(!down.tentative)return;
      for(const item of down.tentative)commit(item);
      down.tentative=null;
    }
    function finish(cancel){
      if(!down)return;
      if(!down.pan&&!cancel){
        commitTentative();
        if(down.free)commit(segment(down.last,down.sample));
        else commit(segment(down.first,down.sample));
      }
      clearPreview();down=null;
      flush();sync();save();
    }
    function move(e,release=false){
      let b=coords(e);
      if(down.pan){
        tx=down.tx+e.clientX-down.x;ty=down.ty+e.clientY-down.y;transform();return;
      }
      if(down.free){
        const a=down.sample;
        if(!release&&Math.hypot(a[0]-b[0],a[1]-b[1])<2/zoom)return;
        if(!release){
          const next=[(a[0]+b[0])/2,(a[1]+b[1])/2];
          // A first finger can move slightly while the second is landing.
          // Show ink immediately, but don't publish that tiny pinch lead-in.
          if(down.tentative&&(Math.hypot(e.clientX-down.x,e.clientY-down.y)>12||
                e.timeStamp-down.at>135||down.tentative.length>=12))commitTentative();
          const ink=segment(down.last,next);
          clearPreview();
          if(down.tentative){
            down.tentative.push(ink);
            for(const item of down.tentative)draw(preview,item);
          }else commit(ink);
          down.last=next;draw(preview,segment(next,b));
        }
      }else{
        const [x,y]=down.first;
        if(e.shiftKey){
          const dx=b[0]-x,dy=b[1]-y;
          if(tool.kind==='line'){
            if(Math.abs(dx)>Math.abs(dy))b[1]=y;else b[0]=x;
          }else{
            const side=Math.min(Math.abs(dx),.75*Math.abs(dy));
            b=[x+Math.sign(dx)*side,y+Math.sign(dy)*side/.75];
          }
        }
        clearPreview();draw(preview,segment(down.first,b));
      }
      down.sample=b;
    }
    function pair(){
      const [a,b]=[...touches.values()];
      return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))};
    }
    cv.onpointerdown=e=>{
      if(e.button!==0&&e.button!==5)return;
      e.preventDefault();
      if(e.pointerType!=='mouse')tip.hidden=true;
      if(touches.size>=2||down?.pen)return;
      try{cv.setPointerCapture(e.pointerId)}catch{}
      touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(touches.size===2){
        finish(true);gesture={...pair(),tx,ty,zoom};return;
      }
      if(down||gesture)return;
      tool={...brush};
      if(e.pointerType==='pen'&&e.button===5)tool.kind='erase';
      const first=coords(e);
      down={id:e.pointerId,first,sample:first,last:first,free:tool.kind==='pen'||tool.kind==='erase',
        tentative:e.pointerType==='touch'?[]:null,at:e.timeStamp,
        pan,pen:e.pointerType==='pen',tx,ty,x:e.clientX,y:e.clientY};
      if(pan)return;
      const now=performance.now();
      if(now-pencilAt>850)H.sfx('pencil');
      pencilAt=now;
      gid++;draw(preview,segment(first,first));
    };
    cv.onpointerleave=()=>{tip.hidden=true};
    cv.onpointermove=e=>{
      if(e.pointerType==='mouse'&&!pan&&!gesture&&['pen','erase'].includes(brush.kind)){
        const [x,y]=coords(e);
        tip.style.left=x/10+'%';tip.style.top=y/10+'%';
        tip.hidden=false;
      }else tip.hidden=true;
      if(!touches.has(e.pointerId))return;
      e.preventDefault();
      touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(gesture&&touches.size===2){
        const p=pair(),r=page.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
        zoom=clamp(gesture.zoom*p.d/gesture.d,1,4);
        tx=p.x-cx-(gesture.x-cx-gesture.tx)*zoom/gesture.zoom;
        ty=p.y-cy-(gesture.y-cy-gesture.ty)*zoom/gesture.zoom;
        transform();
      }else if(down?.id===e.pointerId)move(e);
    };
    cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=e=>{
      if(!touches.delete(e.pointerId))return;
      if(down?.id===e.pointerId){
        if(e.type==='pointerup')move(e,true);
        finish(e.type!=='pointerup');
      }
      if(gesture&&!touches.size){gesture=null;if(zoom===1)pan=false;sync()}
    };
    return result;
  }

  // Replay by authored pen groups, with seeking and an explicit finish.
  // Printing always uses the final artwork, including after moving the slider.
  let request=null;
  function gallery(g){
    const album=g.album;
    let i=0,raf=0,turn='';
    if(!album?.length)return;
    const shell=RoomUI.open('ink-album','本局画册',`<header><b>本局画册</b><span></span></header>
      <div class="ink-gallery"><canvas width="1440" height="1080"></canvas></div>
      <div class="ink-scrub"><button class="sm sec" data-page="play">重播</button><input type="range" min="0" value="0" max="1" aria-label="绘画进度"></div>
      <div class="ink-caption"></div>
      <footer><button class="sm sec" data-page="prev">上一张</button><button class="sm teal" data-page="save">保存画作</button><button class="sm sec" data-page="next">下一张</button></footer>`,
      ()=>{cancelAnimationFrame(raf);request=null});
    const el=s=>shell.querySelector(s),cv=el('canvas'),scrub=el('input'),btn=el('[data-page=play]');
    function load(){
      cancelAnimationFrame(raf);raf=0;
      const page=album[i];
      turn=page.turn;
      for(const b of shell.querySelectorAll('button[data-page],input'))b.disabled=true;
      el('header span').textContent=(i+1)+' / '+album.length;
      el('.ink-caption').textContent='正在取回画作…';
      paint(cv);
      request=msg=>{
        if(!shell.isConnected||turn!==msg.turn)return;
        const items=msg.strokes;
        btn.disabled=scrub.disabled=el('[data-page=save]').disabled=false;
        el('[data-page=prev]').disabled=i===0;el('[data-page=next]').disabled=i===album.length-1;
        el('.ink-caption').textContent=page.name+' 画了「'+page.word+'」 · '+page.hits+' 人猜中';
        el('[data-page=save]').onclick=()=>{
          const pic=document.createElement('canvas');pic.width=cv.width;pic.height=cv.height;paint(pic,items);
          HallPrints.open({key:'draw_guess',draw:(c,w,h)=>HallPrints.fit(c,pic,w,h),
            info:names=>({frame:page.hits+' 人猜中',label:'第 '+page.round+' 轮 · 第 '+(i+1)+' 幅',
            result:page.word,verbatimResult:true,detail:names?'画手　'+page.name:'星夜画册'})});
        };
        let pos=0;
        scrub.max=items.length;
        const seek=n=>{
          if(n<pos){paint(cv);pos=0}
          while(pos<n)draw(cv,items[pos++]);
          scrub.value=pos;
        };
        const stop=()=>{
          cancelAnimationFrame(raf);raf=0;
          btn.textContent=pos===items.length?'重播':'继续';
        };
        const play=()=>{
          if(raf){stop();return}
          if(pos===items.length)seek(0);
          const start=performance.now(),from=pos,duration=Math.min(11000,Math.max(1400,items.length*10));
          btn.textContent='暂停';
          const step=now=>{
            seek(Math.min(items.length,from+Math.ceil(Math.max(0,now-start)*items.length/duration)));
            if(pos===items.length)stop();else raf=requestAnimationFrame(step);
          };
          raf=requestAnimationFrame(step);
        };
        scrub.oninput=()=>{seek(+scrub.value);stop()};
        btn.onclick=play;
        seek(items.length);stop();
      };
      H.sendRaw({type:'draw_album',turn});
    }
    el('[data-page=next]').onclick=()=>{i++;load()};
    el('[data-page=prev]').onclick=()=>{i--;load()};
    load();
  }
  function receive(msg){request?.(msg)}
  // Put every page of the completed relay on a vertical strip. Player names
  // are opt-in, and the invitation, chat and room state are never included.
  async function strip(book,index){
    if(!book)return;
    const sheet=RoomUI.open('ink-export','保存画册',`<header><b>保存画册</b><span>第 ${index+1} 册</span></header>
      <p class="sheet-note">保留原画和原句。可长按预览保存，图片仅在本机生成。</p>
      <div><img alt="画册长图"></div><footer><label class="motion-choice"><input type="checkbox">显示玩家昵称</label><a class="save-print" download>保存长图</a></footer>`);
    const pics=await Promise.all(book.items.map(async item=>{
      if(item.kind!=='draw'||!item.content)return null;
      const pic=new Image();
      pic.src=item.content;
      try{await pic.decode();return pic}catch{return null}
    }));
    const {block,text,spark}=HallPrints;
    function update(){
      if(!sheet.isConnected)return;
      const names=sheet.querySelector('input').checked;
      const paper=document.createElement('canvas');
      paper.width=1000;
      const c=paper.getContext('2d');
      c.font='600 38px system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
      // Wrap in the language that was actually submitted. A caption can be
      // identical to a translated menu item, even midway through a sentence.
      paper.dataset.i18nSkip='';
      const rows=book.items.map((item,i)=>{
        if(item.kind==='draw'&&pics[i])return {height:766,pic:pics[i]};
        const lines=[''];
        const missing=window.ArcadeLang?.en?'(Drawing unfinished)':'（未完成画作）';
        const caption=String(item.kind==='draw'?missing:item.content);
        for(const part of caption.match(/[A-Za-z0-9'’-]+|[\s\S]/gu)||[]){
          if(part==='\n'){lines.push('');continue}
          if(lines.at(-1)&&c.measureText(lines.at(-1)+part).width>812)lines.push('');
          if(c.measureText(part).width<=812)lines[lines.length-1]+=part;
          else for(const ch of part){
            if(c.measureText(lines.at(-1)+ch).width>812)lines.push('');
            lines[lines.length-1]+=ch;
          }
        }
        return {height:126+55*lines.length,lines};
      });
      delete paper.dataset.i18nSkip;
      paper.height=245+rows.reduce((sum,row)=>sum+row.height+24,0);
      const grad=c.createLinearGradient(0,0,640,paper.height);
      grad.addColorStop(0,'#1a2e53');grad.addColorStop(.5,'#0e1a35');grad.addColorStop(1,'#291e3e');
      c.fillStyle=grad;c.fillRect(0,0,paper.width,paper.height);
      spark(c,80,59,18,'#8ff0d8');
      text(c,'星夜游戏厅　/　画画传声筒',114,59,29,600,'#bfe7ee');
      text(c,names?book.owner+' 的画册':'接力画册 · '+String(index+1).padStart(2,'0'),55,137,53,800,'#fff','left',745);
      text(c,rows.length+' 步',928,136,32,600,'#72ebd1','right');let y=208;
      rows.forEach((row,i)=>{
        const it=book.items[i];
        block(c,54,y,892,row.height,22,'#fff9ec',null);
        text(c,String(i+1).padStart(2,'0')+'    '+(i===0?'起笔':row.pic?'画面':'猜想'),94,y+52,28,750,'#386996');
        if(names)text(c,it.name,898,y+52,29,650,'#454866','right',525);
        if(row.pic){
          c.save();c.translate(90,y+91);
          HallPrints.fit(c,row.pic,820,640);c.restore();
        }else row.lines.forEach((s,k)=>HallPrints.verbatim(c,s,93,y+118+55*k,38,600,'#212942','left',816));
        y+=row.height+24;
      });
      const link=sheet.querySelector('a');
      link.download=(window.ArcadeLang?.en?'Starry-SketchRelay-':'星夜-接力画册-')+(index+1)+'.png';
      link.href=sheet.querySelector('img').src=paper.toDataURL('image/png');
    }
    sheet.querySelector('input').onchange=update;update();
  }
  return {canvas,tools,bind,stop,picture,gallery,receive,strip,icon};
})();
