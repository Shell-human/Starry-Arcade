/* Ice Observatory • see ice_path for the exact preview and ice_room for the referee. */
(()=>{
  'use strict';
  const {H,esc,cue,stopArcade,setCleanup,editing,reducedMotion}=ArcadeKit;
  const {make,pt,id,project,along}=IceSight;
  const forms={full:'方阵',arch:'拱桥',peaks:'双峰',random:'随机'};
  const modes={attack:'互相进攻',race:'清场竞速',rescue:'星光救援'};
  const levels={easy:'入门',club:'标准',pro:'挑战'};
  const pi=Math.PI,tau=pi*2,clamp=(x,l=0,h=1)=>Math.min(h,Math.max(l,x));
  const tape=ArcadeKit.recorder(8000,39);
  const ice=['','#58e8fa','#ff8788','#81f5a0','#d9a3ff','#ffdf68'];
  const shade=['','#044183','#972047','#035e50','#572098','#ad520b'];
  const sprites=[];
  let night=null,match;
  const full=a=>a.energy>=12;
  const position=(r,c,o)=>pt(r,c,o).map(x=>50*x);
  const textTime=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  function paper(w,h=w){
    const cv=document.createElement('canvas');
    cv.width=w*2;cv.height=h*2;
    const c=cv.getContext('2d');
    c.scale(2,2);c.lineCap=c.lineJoin='round';
    return c;
  }
  function dot(c,x,y,r,f){
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=f;c.fill();
  }
  function stroke(c,f,w){c.lineWidth=w;c.strokeStyle=f;c.stroke()}
  function path(c,points,f,w=0){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    if(w)stroke(c,f,w);
    else{c.closePath();c.fillStyle=f;c.fill()}
  }
  function fill(c,y1,y2,...inks){
    const d=c.createLinearGradient(0,y1,0,y2);
    inks.forEach((ink,n)=>d.addColorStop(n/(inks.length-1),ink));
    return d;
  }
  function glow(c,x,y,r,color){
    const d=c.createRadialGradient(x,y,0,x,y,r);
    d.addColorStop(0,color);d.addColorStop(1,color.slice(0,7)+'00');
    c.fillStyle=d;c.fillRect(x-r,y-r,2*r,2*r);
  }
  function label(c,str,x,y,size,ink='#f3fcff',w=395){
    c.font='780 '+size+'px system-ui,sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillStyle=ink;c.fillText(str,x,y,w);
  }
  function sky(){
    const c=paper(400,710);
    c.fillStyle=fill(c,0,555,'#071430','#132559','#253c77','#387399');c.fillRect(0,0,400,710);
    glow(c,290,475,186,'#a1fcff99');
    for(let i=0;i<144;i++){
      let x=(i*137+Math.cos(i*3)*360)%400,y=30+((i*i*7.1)%472);
      if(x<0)x+=400;
      dot(c,x,y,i%7===0?1.62:.85,i%4?'#c0f2ff74':'#d7fffca8');
      if(i%21===1){path(c,[[x-3,y],[x+3,y]],'#d9fffba9',1);path(c,[[x,y-4],[x,y+4]],'#d9fffba9',1)}
    }
    for(let layer=0;layer<2;layer++){
      for(let x=0;x<400;x+=2){
        const y=381-55*layer+65*Math.sin(x*.011+layer*3)+18*Math.sin(x*.025+layer*4),length=141+77*Math.sin(x*.015)+Math.cos(x)*7;
        c.fillStyle=fill(c,y-length,y+17,'#5affc600',layer?'#986afd08':'#21eac317',layer?'#6f83fe20':'#68fff425','#d2ffff00');
        c.fillRect(x,y-length,2.08,length+17);
      }
    }
    for(let i=0;i<3;i++){
      for(let j=0;j<7;j++){
        const x=j*76-52-17*i,y=406+i*51+37*Math.sin(j*7.8-i);
        path(c,[[x-115,580],[x-15,y+13],[x,y],[x+70,580]],['#4f679c','#2b477d','#1c3256'][i]);
        path(c,[[x,y],[x+36,y+33],[x+137,580],[x-17,580],[x+9,y+29]],['#344e80','#1f3862','#142648'][i]);
        path(c,[[x-43,y+61],[x-15,y+13],[x,y],[x+36,y+33],[x+8,y+19],[x+9,y+29],[x-1,y+18],[x-14,y+34],[x-18,y+29]],i?'#8ec4d9ab':'#d5f3ffaa');
      }
    }
    c.fillStyle=fill(c,536,610,'#162d5500','#102548','#0d1c38');c.fillRect(0,536,400,174);
    for(let j=0;j<55;j++){
      const x=(j*173)%400,h=(j*97)%26+12+Math.abs(x-200)*.15,y=573+(j%11);
      for(let k=0;k<3;k++){
        const r=h*(.09+k*.055),v=y-h+k*h*.22;
        path(c,[[x-r,v+h*.52],[x,v],[x+r,v+h*.52]],j%3?'#112944':'#143357');
      }
    }
    for(const x of [0,400]){
      c.fillStyle=fill(c,0,590,'#75defd88','#87ffff38','#adfaff99');c.fillRect(x-2,0,4,579);
    }
    c.fillStyle=fill(c,571,592,'#fb526e00','#ff546c26','#fb526e00');c.fillRect(0,571,400,22);
    c.setLineDash([9,9]);path(c,[[0,580],[400,580]],'#ff949ab5',1.9);c.setLineDash([]);
    path(c,[[0,604],[73,604],[126,625],[274,625],[327,604],[400,604],[400,710],[0,710]],fill(c,604,710,'#223d65','#0b1d39'));
    stroke(c,'#73b6e457',2);
    for(let j=-5;j<=5;j++){
      const a=j*.222;
      path(c,[[200+Math.sin(a)*57,636-Math.cos(a)*57],[200+Math.sin(a)*63,636-Math.cos(a)*63]],'#8fcee3a0',2);
    }
    return c.canvas;
  }
  function star(c,x,y,r,f,steps=5){
    const p=[];
    for(let i=0;i<steps*2;i++){
      const a=i*pi/steps,b=i%2?r*.47:r;
      p.push([x+Math.sin(a)*b,y-Math.cos(a)*b]);
    }
    path(c,p,f);
  }
  // Each hue has an independent shape. Draw once at high DPI, including the bevel.
  function icon(i){
    const c=paper(76);c.translate(38,38);
    const col=ice[i],rim=shade[i];
    dot(c,0,1,32.8,'#081737dd');
    const gl=c.createRadialGradient(-9,-15,1,1,-2,36);
    gl.addColorStop(0,'#ffffff');gl.addColorStop(.22,col);gl.addColorStop(.55,col);
    gl.addColorStop(.84,rim);gl.addColorStop(1,col);
    dot(c,0,0,30.9,gl);stroke(c,col,2);
    c.beginPath();c.arc(0,0,28.3,.4,2.4);stroke(c,col+'aa',2);
    c.beginPath();c.arc(0,0,26,3.65,4.25);stroke(c,'#fffffff4',3.2);
    dot(c,4,-24,2.4,'#ffffffb9');
    c.translate(0,1);
    if(i===1)path(c,[[0,-16],[13,0],[0,16],[-13,0]],rim);
    if(i===2){
      c.beginPath();c.moveTo(0,14);c.bezierCurveTo(-28,-5,-9,-22,0,-10);
      c.bezierCurveTo(9,-22,28,-5,0,14);c.fillStyle=rim;c.fill();
    }
    if(i===3){
      c.beginPath();c.moveTo(-14,-.5);
      for(let j=0;j<4;j++){
        c.quadraticCurveTo(-2,-2,-.5,-15);c.lineTo(.5,-15);c.rotate(pi/2);
      }
      c.fillStyle=rim;c.fill();stroke(c,rim,1.5);
    }
    if(i===4)path(c,[[0,-14],[14,11],[-14,11]],rim);
    if(i===5)dot(c,0,0,12,rim);
    stroke(c,'#f3ffff80',1.45);
    return c.canvas;
  }
  function bubble(c,x,y,i,r=24.8){
    const h=r*1.159;
    sprites[i]||=icon(i);
    c.drawImage(sprites[i],x-h,y-h,h*2,h*2);
  }
  function prism(c,x,y,r){
    const d=c.createConicGradient(0,x,y);
    ['#6dd8ff','#bd80ff','#ff8bae','#ffdb6a','#76ffc6','#6dd8ff'].forEach((a,n)=>d.addColorStop(n/5,a));
    dot(c,x,y,r,d);stroke(c,'#efffff',2);
    star(c,x,y,r*.77,'#fdfff9',4);stroke(c,'#20468c',1.8);
  }
  function withStar(c,x,y,r=20){
    star(c,x,y,r,'#fff4a1');stroke(c,'#602708',3.6);
    star(c,x,y,r-1,fill(c,y-r*.7,y+r,'#fffad6','#ffdb36','#f79021'));
    dot(c,x-4,y,2.05,'#532b24');dot(c,x+4,y,2.05,'#532b24');
  }
  function board(c,a,offsetY=0,prediction){
    const stars=new Set(a.stars.map(pair=>id(...pair)));
    for(const [r,k,n] of a.grid){
      const [x,y]=position(r,k,a.offset),py=y+offsetY;
      const key=id(r,k);
      if(stars.has(key))glow(c,x,py,40,'#ffe366e5');
      bubble(c,x,py,n);
      if(stars.has(key))withStar(c,x,py);
      if(prediction?.clear&&prediction.connected.has(key)){
        c.beginPath();c.arc(x,py,21,0,tau);stroke(c,'#fffbe6',2.6);
      }else if(prediction?.falls?.has(key)){
        c.setLineDash([6,5]);
        c.beginPath();c.arc(x,py,20,0,tau);stroke(c,'#ffdc6e',3.2);c.setLineDash([]);
        const v=[[x-6,py+12],[x,py+17],[x+6,py+12]];
        path(c,v,'#382424',6);
        path(c,v,'#fff18b',3.4);
      }
    }
  }
  function sights(c,aim){
    const pts=aim.line.map(([x,y])=>[x*50,y*50]);
    const col=aim.danger?'#ff8380':aim.clear?'#fff4a0':ice[aim.color];
    path(c,pts,'#02172f90',7);c.setLineDash([1.15,13]);
    stroke(c,'#ffffffec',4.3);c.setLineDash([]);
    for(const [x,y] of pts.slice(1,-1)){
      dot(c,x,y,7,'#17304e');stroke(c,col,3);
    }
    if(!aim.target)return;
    const [x,y]=position(...aim.target,aim.offset);
    dot(c,x,y,23.1,ice[aim.color]+'62');stroke(c,col,3);
    dot(c,x,y,4.25,col);
  }

  function turret(c,a,angle,prismOn,travelling,redline,swap){
    c.save();c.translate(200,636);c.rotate(angle);
    const n=travelling?6:0;c.translate(0,n);
    path(c,[[-29,-19],[-25,-47],[25,-47],[29,-19]],fill(c,-46,-23,'#89f2fc','#357196','#203958'));
    stroke(c,'#04243c',2);
    path(c,[[-25,-47],[0,-56],[25,-47]],'#ddfeff',4);
    for(const d of [-1,1])path(c,[[d*20,-42],[d*22,-26]],'#bdfafc',3);
    dot(c,0,0,41,fill(c,-41,38,'#d0f4ff','#58d2ef','#305a83'));
    stroke(c,'#051934',3);dot(c,0,0,34,'#142646');stroke(c,'#2d709a',3);
    if(full(a)){c.beginPath();c.arc(0,0,44,0,tau);stroke(c,'#f2f980',2)}
    c.restore();
    if(!travelling){
      if(prismOn)prism(c,200,636,29);
      else bubble(c,200-128*swap,636+7*swap-28*Math.sin(swap*pi),a.ball,30-8*swap);
    }
    dot(c,72,643,26,'#0b1834');stroke(c,'#98d0e97a',2);
    bubble(c,72+128*swap,643-7*swap+16*Math.sin(pi*swap),a.reserve,22+8*swap);
    label(c,'备用',72,686,19,'#d1edff');
    label(c,'未消除',324,636,18,a.miss===4?'#ffb89c':'#d1edff');
    for(let j=0;j<5;j++)dot(c,281+j*21.5,665,6.6,j<a.miss?'#ff9966':'#587896');
    if(redline){
      label(c,'再失误将下压',324,691,14,'#ffb79a');
    }
  }
  function shot(c,fx,u){
    const [x,y]=along(fx.line,u);
    if(!reducedMotion.matches){
      for(let n=9;n>=1;n--){
        if(u<n*.023)continue;
        const [x,y]=along(fx.line,u-n*.023);
        dot(c,x*50,y*50,2+(9-n)*1.48,ice[fx.color]+'80');
      }
    }
    if(fx.crystal)prism(c,x*50,y*50,24);
    else bubble(c,x*50,y*50,fx.color);
  }
  function splash(c,fx,age,old,a){
    if(reducedMotion.matches)return;
    const u=clamp(age/345),fall=clamp(age/610);
    c.save();
    fx.pops.forEach(([x,y,n],i)=>{
      x*=50;y*=50;
      if(i>=fx.total){
        c.globalAlpha=1-fall**2;
        bubble(c,x+Math.cos(i*72)*45*fall,y+445*fall*fall-50*fall,n,24-6*fall);
        return;
      }
      if(u===1)return;
      c.globalAlpha=1-u;
      c.beginPath();c.arc(x,y,16+25*u,0,tau);stroke(c,'#cafaff',3);
      for(let j=0;j<6;j++){
        const ang=j*1.047+i*2.2,dx=Math.sin(ang)*39*u,dy=Math.cos(ang)*39*u+44*u*u;
        star(c,x+dx,y+dy,7-3*u,j%2?ice[n]:'#edffff',4);
      }
    });
    c.globalAlpha=1;
    if(fx.freed){
      const off=+fx.rises,missing=old.stars.filter(([i,j])=>!a.stars.some(([r,k])=>r===i+off&&k===j));
      for(const [i,j] of missing){
        const [x,y]=position(i,j,old.offset);
        c.globalAlpha=clamp(1-(fall-.68)*3.2);
        withStar(c,x+(200-x)*fall**2,y-(y+50)*fall**2,19+6*fall);
      }
    }
    if(fx.gain&&fall<1){
      const [x,y]=fx.line.at(-1);
      const tag='+'+fx.gain+(fx.freed?'   ★ × '+fx.freed:fx.pops.length>fx.total?'   掉落 '+(fx.pops.length-fx.total):'');
      const cx=clamp(x*50,93,307),cy=clamp(y*50+69-52*fall,36,555);
      c.globalAlpha=Math.min(1,(1-fall)*4);
      c.beginPath();c.roundRect(cx-85,cy-19,170,38,19);
      c.fillStyle='#0b1b37ed';c.fill();
      label(c,tag,cx,cy,23,'#ffea98',158);
    }
    c.restore();
  }
  function frame(cv,state){
    const {a,fx,old,ms,angle,selected,swap,aim}=state;
    const airborne=fx&&ms<fx.ms;
    const boardNow=airborne?old:a;
    const c=cv.getContext('2d');
    c.setTransform(cv.width/400,0,0,cv.height/710,0,0);
    c.lineJoin=c.lineCap='round';
    night||=sky();
    c.drawImage(night,0,0,400,710);
    const rising=fx?.rises&&!airborne&&!reducedMotion.matches;
    board(c,boardNow,rising?-43.301*(1-clamp((ms-fx.ms)/220))**2:0,aim);
    if(aim)sights(c,aim);
    if(fx&&!airborne)splash(c,fx,ms-fx.ms,old,a);
    turret(c,boardNow,angle,selected,airborne,boardNow.miss===4,swap);
    if(airborne)shot(c,fx,ms/fx.ms);
  }

  function lobby(el,S,host){
    const g=S.game;
    const opts=[
      ['mode','目标',modes],['formation','阵形',forms],['rows','排数',{3:'3 排',5:'5 排',7:'7 排'}],
      ['colors','难度',{3:'3 色',4:'4 色',5:'5 色'}],['duration','限时',{90:'90 秒',150:'150 秒',240:'240 秒'}]
    ];
    if(S.players.some(p=>p.is_ai))opts.push(['level','陪练',levels]);
    const desc={
      attack:S.players.length===1?'清空所有冰泡，或邀请对手一起对战。':'连消或大消除能抵挡压力，剩余威力压向对手。积满 6 格，下次出手后下压一排。',
      race:'相同开局，互不干扰。比比谁先清空冰泡。',
      rescue:'消掉带星的冰泡，或让它们掉落。先救出三颗星就赢了。'
    };
    const controls=opts.map(([key,title,values])=>`<div class="ic-option"><b>${title}</b><div>${
      Object.entries(values).map(([k,name])=>`<button type="button" class="sm sec" data-ic="${key}" data-choice="${k}"
        ${host?'':'disabled'} aria-pressed="${String(g.options[key])===k}">${name}</button>`).join('')
    }</div></div>`).join('');
    el.innerHTML=H.renderLobbyPanel(S.game_name,'三颗同色相连就会消除。'+desc[g.options.mode],
      `<div class="ic-options">${controls}</div>`,host,S);
    for(const b of el.querySelectorAll('[data-ic]')){
      b.onclick=()=>{
        const {ic:k,choice:v}=b.dataset;
        H.sendAction('set_options',{[k]:typeof g.options[k]==='number'?+v:v});
      };
    }
  }
  function medal(g,pid){
    if(g.winner?.id===pid)return '本局获胜';
    return g.winner?.ids?.includes(pid)?'并列第一':'';
  }
  function ranks(g,me){
    const won=seat=>Boolean(medal(g,g.seats[seat]));
    const cmp=(a,b)=>+won(b.seat)-+won(a.seat)||+a.dead-+b.dead||b.freed-a.freed||b.score-a.score||a.left-b.left;
    const list=g.peers.slice().sort(cmp);
    return list.map(({seat,score,dead,left,freed,pressure},i)=>`<div class="ic-place ${seat===me?'self':''}">
      <i>${won(seat)?'★':i+1}</i><bdi>${esc(g.labels[seat])}</bdi><span>${
        dead?'出局':g.options.mode==='rescue'?'★ '+freed+'/3':pressure>=6?'压力 '+pressure:'余 '+left
      }</span><b>${score}</b></div>`).join('');
  }
  function badge(a){
    const f=a.fx;
    if(!f)return '松开发射 · 点备用球交换';
    if(a.dead)return '已出局 · 等待本局结束';
    if(f.freed)return '救出 '+f.freed+' 颗星 · +'+f.gain+' 分';
    if(f.rises)return '下压一排 · 留意红线';
    if(f.blocked||f.sent)return (f.blocked?'抵消 '+f.blocked:'')+(f.sent&&f.blocked?' · ':'')+(f.sent?'送出 '+f.sent+' 压力':'');
    if(f.gain)return (a.chain>1?a.chain+' 连击':'消除 '+f.total)+(f.pops.length>f.total?' · 掉落 '+(f.pops.length-f.total):'')+' · +'+f.gain;
    return a.miss===4?'再失误 1 次会下压':'集齐三颗同色来消除';
  }
  function goal(g){
    return g.options.mode==='rescue'?'星光救援':g.seats.length===1?'单人清场':modes[g.options.mode];
  }
  function hint(m){
    const g=m.g,a=g.me,aim=m.aimed&&m.guide;
    let tone='',text;
    if(a.dead||g.paused_at)text=g.paused_at?'暂停中 · 继续后可重新瞄准':'已出局 · 等待本局结束';
    else if(aim){
      if(aim.danger){tone='warning';text='会越过警戒线 · 建议换个落点'}
      else if(aim.clear){
        tone='good';
        const parts=['消 '+aim.connected.size];
        if(aim.falls.size)parts.push('落 '+aim.falls.size);
        if(aim.freed)parts.push('救 '+aim.freed+' ★');
        if(aim.rises)parts.push('下压 1 排');
        else if(aim.blocked)parts.push('抵消 '+aim.blocked);
        parts.push('+'+aim.gain+' 分');
        text='预计 '+parts.join(' · ');
      }else if(aim.rises){tone='warning';text='此处不能消除 · 将下压一排'}
      else text=m.selected?'瞄准有冰泡相邻的空位':'此处未连成三颗 · 可换球或微调';
    }else if(m.selected)text='晶球自动变色 · 碰一颗即可消除';
    else if(a.charge>=6)text='压力 '+a.charge+' · 连消可抵消';
    else if(m.steady)text='点按瞄准 · 按发射键出手';
    else text=badge(a);
    const e=m.q('.ic-hint');
    if((window.ArcadeLang?.source?.(e)??e.textContent)!==text)e.textContent=text;
    if(e.dataset.tone!==tone)e.dataset.tone=tone;
  }
  function update(m){
    const {g,q}=m,a=g.me,paused=!!g.paused_at;
    const rescue=g.options.mode==='rescue',duel=g.options.mode==='attack'&&g.seats.length>1;
    const put=(sel,txt)=>{
      const el=q(sel);
      if((window.ArcadeLang?.source?.(el)??el.textContent)!==String(txt))el.textContent=txt;
    };
    put('.ic-score b',a.score);
    const stars='★'.repeat(a.freed)+'☆'.repeat(3-a.freed);
    const pressure=a.charge<6?'压力 '+a.charge+'/6':'待压 '+Math.floor(a.charge/6)+' 排';
    put('.ic-progress',rescue?stars:duel?pressure:'剩 '+a.grid.length+' 颗');
    q('.ic-progress').classList.toggle('on',duel&&a.charge>=6||rescue);
    const b=q('[data-crystal]');
    b.disabled=!full(a)||a.dead||paused;
    b.style.setProperty('--percent',a.energy/12*100+'%');
    b.setAttribute('aria-pressed',String(m.selected));
    put('[data-crystal] span',m.selected?'已装填':full(a)?'就绪':a.energy+'/12');
    put('[data-target] span',m.steady?'稳瞄':'速射');
    q('[data-target]').setAttribute('aria-pressed',String(m.steady));
    q('.ic-cover').hidden=!paused&&!a.dead;
    q('[data-continue]').hidden=!paused;
    put('.ic-cover strong',paused?'歇一会儿':'已越过红线');
    put('.ic-cover small',paused?'单人计时已暂停':'等其他玩家打完，看看最终排名');
    hint(m);
    if(q('.ic-rank')){
      const h=ranks(g,m.me);
      if(m.ranks!==h){q('.ic-rank').innerHTML=h;m.ranks=h}
    }
    put('.ic-detail',a.shots+' 发　'+a.max_chain+' 最高连击　'+a.falls+' 掉落');
  }

  function inputs(m){
    const {cv,q}=m;
    let finger=null,hold=0,holdStart=0,origin=0;
    const busy=()=>!m.active()||m.g.me.dead||m.g.phase!=='playing'||m.g.paused_at;
    const aim=angle=>{
      m.angle=clamp(angle,-1.17,1.17);
      m.aimed=true;m.dirty=true;
    };
    const request=(action,data={})=>{
      const a=m.g.me;
      if(busy()||m.pending>performance.now()||H.now()<a.ready||m.fly&&!m.fly.hit)return;
      m.pending=performance.now()+1150;
      H.sendAction(action,{rid:m.g.rid,shots:a.shots,swaps:a.swaps,...data});
    };
    const fire=()=>request('bubble',{angle:m.angle,crystal:m.selected});
    const swap=()=>{if(!m.selected)request('swap')};
    const toggle=()=>{
      if(busy()||!full(m.g.me)||m.pending>performance.now()||m.fly&&!m.fly.hit)return;
      m.selected=!m.selected;
      m.guide=null;
      m.dirty=true;cue(m.selected?'pickup':'flip');update(m);
    };
    const pause=paused=>{
      release();
      if(m.active()&&m.g.phase==='playing'&&m.g.seats.length===1&&!!m.g.paused_at!==paused)
        H.sendAction('ice_pause',{rid:m.g.rid,paused});
    };
    function xy(e){
      const b=cv.getBoundingClientRect();
      return [(e.clientX-b.left)*400/b.width,(e.clientY-b.top)*710/b.height];
    }
    const overSwap=([x,y])=>Math.hypot(x-72,y-646)<46;
    const point=([x,y])=>{
      if(y>620&&Math.abs(x-200)<46)return;
      aim(Math.atan2(x-200,Math.max(3,636-y)));
    };
    function release(){
      const id=finger;
      finger=null;hold=0;
      if(id!==null){
        m.angle=origin;m.dirty=true;m.aimed=false;
        if(cv.hasPointerCapture(id))cv.releasePointerCapture(id);
      }
    }
    cv.onpointerdown=e=>{
      if(!e.isPrimary||finger!==null){release();return}
      if(busy()||e.button!==0)return;
      finger=e.pointerId;origin=m.angle;
      cv.setPointerCapture(finger);
      const p=xy(e);m.reserve=overSwap(p);
      if(!m.reserve)point(p);
    };
    cv.onpointermove=e=>{
      if(!busy()&&((finger===e.pointerId&&!m.reserve)||(finger===null&&e.pointerType==='mouse'&&!m.steady&&xy(e)[1]<595)))
        point(xy(e));
    };
    cv.onpointerup=e=>{
      if(finger!==e.pointerId)return;
      const p=xy(e);
      if(p[0]<0||p[0]>400||p[1]<0||p[1]>710||(!m.reserve&&p[1]>597&&Math.abs(p[0]-200)>46)){
        release();return;
      }
      finger=null;
      if(m.reserve){if(overSwap(p))swap();return}
      point(p);if(!m.steady)fire();
    };
    cv.onpointercancel=cv.onlostpointercapture=e=>{if(e.pointerId===finger)release()};
    // Pointer clicks must not leave Space bound to the previous button.
    // Tab or assistive activation has detail 0 and keeps native focus.
    q('.av-ice').addEventListener('click',e=>{
      if(e.detail&&e.target.closest('button'))cv.focus({preventScroll:true});
    },true);
    q('[data-swap]').onclick=swap;
    q('[data-fire]').onclick=fire;
    q('[data-crystal]').onclick=toggle;
    q('[data-target]').onclick=()=>{
      m.steady=!m.steady;
      try{localStorage.setItem('ice.steady',m.steady?'1':'0')}catch{}
      update(m);cue('click');
    };
    if(q('[data-ic-pause]'))q('[data-ic-pause]').onclick=()=>pause(true);
    q('[data-continue]').onclick=()=>pause(false);
    const start=n=>{
      if(busy())return;
      hold=n;holdStart=performance.now();aim(m.angle+n*.0085);
    };
    for(const b of m.el.querySelectorAll('[data-turn-ice]')){
      b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);start(+b.dataset.turnIce)};
      b.onlostpointercapture=b.onpointercancel=b.onpointerup=()=>{hold=0};
      b.onclick=e=>{if(!e.detail)aim(m.angle+.0085*+b.dataset.turnIce)};
    }
    function key(e){
      if(editing(e)||!m.active())return;
      if((e.code==='Space'||e.code==='Enter')&&document.activeElement?.matches('button'))return;
      const f={KeyP:()=>pause(!m.g.paused_at),KeyC:swap,KeyE:toggle,Space:fire,Enter:fire,
        ArrowLeft:()=>start(e.shiftKey?-.2:-1),ArrowRight:()=>start(e.shiftKey?.2:1)}[e.code];
      if(!f||e.code==='KeyP'&&m.g.seats.length>1)return;
      e.preventDefault();
      if(!e.repeat)f();
    }
    const up=e=>{if(e.code==='ArrowLeft'||e.code==='ArrowRight')hold=0};
    function hidden(){if(document.hidden)pause(true);else m.dirty=true}
    window.addEventListener('keydown',key);window.addEventListener('keyup',up);
    window.addEventListener('blur',release);
    window.addEventListener('resize',release);
    document.addEventListener('visibilitychange',hidden);
    m.move=(dt,t)=>{
      if(hold&&!busy()&&t-holdStart>166)aim(m.angle+hold*dt*(t-holdStart>550?1.32:.54));
    };
    m.clear=()=>{
      release();cancelAnimationFrame(m.raf);
      window.removeEventListener('keydown',key);window.removeEventListener('keyup',up);
      window.removeEventListener('blur',release);
      window.removeEventListener('resize',release);
      document.removeEventListener('visibilitychange',hidden);
    };
    m.release=release;
  }
  function paint(m,t){
    const {g,q}=m,a=g.me,f=m.fly;
    const dt=clamp((t-m.prev)/1000,0,.055);
    m.prev=t;m.move(dt,t);
    const rem=Math.max(0,Math.ceil((g.until-(g.paused_at||H.now()))/1000));
    if(rem!==m.rem){
      q('time').textContent=textTime(rem);q('time').classList.toggle('ic-warn',rem<=10);m.rem=rem;
      if(rem<6&&rem>0&&g.phase==='playing'&&!a.dead)cue('turn',580);
    }
    const ms=f?t-f.start:0;
    if(f){
      const fx=a.fx;
      if(!f.bounced&&fx.line.length>2&&along(fx.line,ms/fx.ms)[2]>0){cue('bounce');f.bounced=true}
      if(ms>=fx.ms&&!f.hit){
        f.hit=true;
        if(ms<fx.ms+600)cue(fx.freed?'checkpoint':fx.pops.length>=6?'clear':fx.pops.length?'pop':'place');
        update(m);
      }
      if(ms>=fx.ms+625)m.fly=null;
    }
    const fresh=g.phase==='playing'&&!a.dead&&!g.paused_at;
    const ready=fresh&&t>=m.pending&&H.now()>=a.ready&&(!f||f.hit);
    if(ready!==m.ready||m.dirty){
      q('[data-fire]').disabled=!ready;
      q('[data-swap]').disabled=!ready||m.selected;
      m.ready=ready;m.dirty=true;
    }
    const swap=reducedMotion.matches?0:clamp(1-(t-m.swapped)/204);
    if(m.dirty||f||swap||m.lastSwap){
      const aim=fresh&&(!f||f.hit)?project(m.map,a,m.angle,m.selected):null;
      m.guide=aim;hint(m);
      m.scene={a,fx:f?a.fx:null,old:f?.old,ms,angle:m.angle,selected:m.selected,swap,aim};
      frame(m.cv,m.scene);
      m.lastSwap=swap;m.dirty=false;
    }
    if(!g.paused_at)tape.push(m.scene);
    if(g.phase==='ended'&&(!f||ms>=a.fx.ms+545)){
      finish(m.el,m.state,m.host);m.announce?.();return;
    }
    m.raf=requestAnimationFrame(t0=>paint(m,t0));
  }
  function mount(el,S,host){
    stopArcade();tape.clear();
    const g=S.game;
    const solo=g.seats.length===1;
    const q=sel=>el.querySelector(sel);
    const m=match={g,q,el,state:S,host,me:g.seats.indexOf(S.you),angle:0,selected:false,pending:0,swapped:-1000,
      dirty:true,steady:false,map:make(g.me),prev:performance.now(),active:()=>match===m&&m.cv?.isConnected};
    try{m.steady=localStorage.getItem('ice.steady')==='1'}catch{}
    document.activeElement?.blur?.();
    el.innerHTML=`<div class="av-ice">
      <div class="ic-box">
        <canvas class="game-cv" tabindex="-1" width="800" height="1420" aria-label="拖动瞄准，松手发射。稳瞄模式下请按发射键"></canvas>
        <div class="ic-cover" hidden><strong></strong><small></small><button type="button" class="teal" data-continue>继续游戏</button></div>
      </div>
      <div class="ic-hud">
        <div class="ic-title"><span>${goal(g)}</span><em>${forms[g.formation]} · ${g.options.colors} 色</em></div>
        <div class="ic-line"><span class="ic-score"><b>0</b> 分</span><time></time>
        <strong class="ic-progress"></strong>
        ${solo?'<button type="button" data-ic-pause class="sec" aria-label="暂停">Ⅱ</button>':''}</div>
        <div class="ic-detail"></div>
      </div>
      <div class="ic-pad">
        <div class="ic-hint"></div>
        <div class="ic-row">
          <button type="button" class="sec" data-swap>换球</button>
          <button type="button" class="sec" data-crystal aria-label="消除或击落 12 颗充满，使用晶球"><b>晶球</b><span></span></button>
          <button type="button" data-target class="sec" aria-label="切换稳瞄模式"><span>速射</span></button>
        </div>
        <div class="ic-launch">
          <button class="sec" type="button" data-turn-ice="-1" aria-label="向左微调">‹</button>
          <button class="teal" type="button" data-fire>发射</button>
          <button class="sec" type="button" data-turn-ice="1" aria-label="向右微调">›</button>
        </div>
      </div>
      <aside>${solo?`<div class="ic-lessons">
        <b>观测笔记</b><span>白圈指示同色消除，金色虚线标出掉落的冰泡</span><span>连续 5 发没消除，会下压一排</span>
        <span>消除和掉落可充能，满 12 颗送一发变色晶球</span></div>`:'<div class="ic-rank"></div>'}
      </aside>
      <div class="ic-pc">← → 微调　按住 Shift 精调　空格发射　C 换球　E 晶球${solo?'　P 暂停':''}</div>
    </div>`;
    m.cv=q('canvas');
    inputs(m);update(m);
    setCleanup(()=>{m.clear();if(match===m)match=null});
    paint(m,performance.now());
  }

  function finish(el,S,h){
    const g=S.game,a=g.me,me=g.seats.indexOf(S.you);
    const endKey=g.rid+String(h);
    if(el.querySelector('.ic-end')?.dataset.end===endKey)return;
    let scene={a,angle:0,ms:0,selected:false,swap:0};
    if(match?.g.rid===g.rid)scene.angle=match.angle;
    else tape.clear();
    stopArcade();tape.push(scene,true);
    const summary=g.options.mode==='rescue'?'获救 '+a.freed+'/3':g.seats.length===1&&g.winner.id?'剩余 '+a.grid.length+' 颗':a.score+' 分';
    const tags=[[a.shots,'出手'],[a.max_chain,'最高连击'],[a.falls,'击落'],[a.banks,'反弹球'],[a.used,'晶球'],
      g.options.mode==='attack'&&g.seats.length>1?[a.blocked,'抵消压力']:[a.popped,'消除']];
    el.innerHTML=`<div class="ic-end" data-end="${endKey}">
      <div class="ic-film"><canvas width="800" height="1420"></canvas><div class="ic-review"></div></div>
      <div class="ic-stats">
        ${H.renderEndedBanner(g.winner,h)}
        <h3>${goal(g)} · ${summary}</h3><p>${forms[g.formation]} · ${g.options.colors} 色 · ${g.elapsed.toFixed(1)} 秒</p>
        <div class="ic-numbers">${tags.map(([n,t])=>`<div><b>${n}</b>${t}</div>`).join('')}</div>
        ${g.seats.length===1?'':`<p>${esc(g.message)}</p><div class="ic-rank">${ranks(g,me)}</div>`}
        <button class="teal" type="button" data-ice-print>保存战报</button>
      </div></div>`;
    const again=el.querySelector('.ic-stats .result-line button');
    if(again){again.disabled=true;setTimeout(()=>{if(again.isConnected)again.disabled=false},650)}
    const cv=el.querySelector('.ic-film canvas');
    tape.show(el.querySelector('.ic-review'),s=>frame(cv,s));
    el.querySelector('[data-ice-print]').onclick=()=>{
      const {open,text}=HallPrints;
      open({key:'icepop',accent:'#9eefff',info:names=>({
        frame:goal(g),label:forms[g.formation]+' · '+g.options.colors+' 色 · '+g.elapsed.toFixed(1)+' 秒',
        result:(names?g.labels[me]+' · ':'')+a.score+' 分',
        detail:a.shots+' 发 · '+a.max_chain+' 最高连击 · '+a.falls+' 掉落 · '+(g.options.mode==='rescue'?a.freed+' 颗星':a.used+' 次晶球')
      }),draw(c,w,height){
        c.save();c.translate(3,3);c.beginPath();c.roundRect(0,0,218,387,16);c.clip();
        const temp=document.createElement('canvas');temp.width=800;temp.height=1420;frame(temp,scene);
        c.drawImage(temp,0,0,218,387);c.restore();
        for(let i=1;i<=5;i++)bubble(c,232+i*39,42,i,19);
        const stats=[['总消除',a.popped],['反弹球',a.banks],['最高连击',a.max_chain],['掉落',a.falls],
          [g.options.mode==='rescue'?'星星获救':'晶球',g.options.mode==='rescue'?a.freed:a.used]];
        stats.forEach(([k,v],n)=>{
          text(c,k,256,108+n*52,18,600,'#bfdaeb','left');
          text(c,v+'',438,108+n*52,24,830,'#ffe394','right');
        });
        text(c,medal(g,S.you)||'冰泡对决',345,368,22,720,'#9eefff','center');
      }});
    };
  }
  function clear(){stopArcade();match=null;tape.clear();night=null}
  window.GameRenderers.icepop={
    cleanup:clear,onReconnect:clear,
    waitForResult(S,announce){
      if(match?.active()&&match.g.rid===S.game.rid&&
        (match.fly||S.game.me.fx?.serial!==match.g.me.fx?.serial)){
        match.announce=announce;return true;
      }
      return false;
    },
    render(el,S,h){
      const g=S.game;
      if(g.phase==='lobby'){clear();lobby(el,S,h);return}
      const m=match;
      if(!m?.active()||m.g.rid!==g.rid){
        if(g.phase==='ended')finish(el,S,h);
        else mount(el,S,h);
        return;
      }
      const old=m.g.me,a=g.me;
      m.g=g;m.state=S;m.host=h;
      if(old.charge!==a.charge)m.dirty=true;
      if(a.fx&&old.fx?.serial!==a.fx.serial){
        m.release();m.guide=null;m.aimed=false;
        m.pending=0;m.selected=false;m.dirty=true;m.map=make(a);m.swapped=-1000;
        m.fly={start:performance.now(),old,hit:false,bounced:false};
        cue('bubble');
      }else if(old.swaps!==a.swaps){
        m.release();m.guide=null;
        m.pending=0;m.swapped=performance.now();m.dirty=true;cue('flip');
      }
      if(g.paused_at||a.dead||g.phase==='ended')m.release();
      if(!!g.paused_at!==m.paused){m.paused=!!g.paused_at;m.dirty=true}
      if(!m.fly||m.fly.hit||g.paused_at)update(m);
      if(g.phase==='ended'&&!m.fly)finish(el,S,h);
    }
  };
})();
