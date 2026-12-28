/* Local racing room. MIT notices are bundled under /static/packs/partyplus/. */
(()=>{
  'use strict';
  const {esc:e,sendAction:send} = Hub;
  const credit='<a class="pp-credit" target="_blank" rel="noopener" href="/static/packs/partyplus/LICENSE.txt">开源署名与许可</a>';
  const button=(a,t,c='sec',v='',off=false)=>`<button type="button" class="${c}" data-do="${a}" data-v="${v}" ${off?'disabled':''}>${t}</button>`;
  const wrap=(h,c='')=>`<section class="pp ${c}">${h}</section>`;
  const pick=(options,selected,action,can=true)=>`<div class="pp-picks">${options.map(([key,txt])=>button(action,txt,selected===key?'teal':'sec',key,!can)).join('')}</div>`;
  const end=(s,host)=>Hub.renderEndedBanner(s.game.winner,host);
  const tracks={kiln:'落日峡谷',islet:'月光海湾',glen:'秋林山谷',sprue:'熔岩工厂', neon:'霓虹高架', ember:'余烬矿场', prism:'星尘环道'};
  const chasses={standard:'经典',cruiser:'巡游',scooter:'轻骑',drifter:'漂移',hauler:'重型',dart:'飞梭'};
  const drivers={socket:['星芒','#f2c11e'],fern:['青叶','#4caf6d'],moth:['月影','#b48ae0'],kelzo:['火花','#e23b4f'],rex:['薄荷','#2aa8a0'],plug:['雪糕','#e8e3d6'],jaira:['珊瑚','#d0322f'],peacho:['蜜桃','#ffb16e'],bean:['蓝莓','#8374b6']};
  let library;
  function engine(){
    return library ||= import('/static/packs/partyplus/race.js?v=431k').catch(err=>{library=null;throw err});
  }
  const courses={
    kiln:['#fca662','长弯 · 沙地减速'],islet:['#6de7d9','宽弯 · 小心落水'],glen:['#ffb766','折返 · 林间急弯'],
    sprue:['#ff9063','起伏 · 两侧护栏'],neon:['#6adefe','直道 · 连续转角'],ember:['#ff9083','窄道 · 急弯密集'],prism:['#d8b0ff','悬空 · 无护栏'],
  };
  const bound=(x,min,max)=>Math.min(max,Math.max(min,x));
  // v1 records may have been driven by lane assist. Leave the old time
  // readable in the garage, but never compare it or replay its trajectory.
  const speedCode=(map)=>'star.kart.clock.2.'+map;
  function oldTime(map){
    try{
      const t=JSON.parse(localStorage.getItem('star.kart.clock.1.'+map))?.time;
      return Number.isInteger(t)&&t>0&&t<=105100?t:0;
    }catch{return 0}
  }
  try{
    localStorage.removeItem('star.kart.gas');
    localStorage.removeItem('star.kart.assist');
  }catch{}
  const fmt=ms=>ms?Math.floor(ms/60000)+':'+(ms%60000/1000).toFixed(3).padStart(6,'0'):'未冲线';
  const delta=ms=>(ms<0?'−':ms>0?'+':'±')+(Math.abs(ms)/1000).toFixed(3)+' 秒';
  const n2=v=>String(v).padStart(2,'0');
  // Clamp to the current checkpoint interval, including after a reset. The
  // starting grid is just before zero on a closed track, never near 100%.
  function fraction(car, samples, laps){
    const leg=car.lastCp||0;
    const progress=leg===0&&car.idx>samples*.88?0:bound(car.idx/samples,leg/12,(leg+1)/12);
    return car.finished?1:bound((car.lap-1+progress)/laps,0,1);
  }
  const pcolor=seat=>drivers[seat?.charId]?.[1]||'#ffffff';
  const pref=k=>{try{return localStorage.getItem('star.kart.'+k)!=='0'}catch{return true}};
  const storePref=(k,v)=>{try{localStorage.setItem('star.kart.'+k,v?'1':'0')}catch{}};
  let stand=null,standFail=false,view=null,post=null,watch=null;
  function previous(map){
    try{
      const v=JSON.parse(localStorage.getItem(speedCode(map)));
      if(!v||!Number.isInteger(v.time)||v.time<=0||v.time>105100||!Array.isArray(v.samples)||
         v.samples.length>1300||v.samples.length<5||!Array.isArray(v.splits)||v.splits.length!==3||
         v.splits.at(-1)!==v.time||!v.splits.every((t,i)=>Number.isFinite(t)&&t>(v.splits[i-1]||0))||
         v.samples.at(-1)?.[0]!==v.time||!v.samples.every((row,i)=>Array.isArray(row)&&row.length===5&&
           row.every(Number.isFinite)&&(!i||row[0]>v.samples[i-1][0])))return null;
      return v;
    }catch{return null}
  }
  function archive(view,g){
    const own=g.results?.find(r=>r.id===view?.first);
    if(!view||view.seed!==g.seed||!g.options.trial||!own)return null;
    const before=view.record;
    const trace={before,kept:false,unavailable:false,incomplete:!view.recordable||own.interrupted};
    if(!own.time||trace.incomplete||(before&&own.time>=before.time))return trace;
    const rows=view.samples.filter(row=>row[0]<own.time);
    const k=g.frame?.cars?.[view.audioSeat];
    if(!k||rows.length<8||rows[0][0]>2200||rows.at(-1)[0]<own.time-1250)return trace;
    rows.push([own.time,...k.slice(0,4)]);
    const body={time:own.time,splits:own.splits,samples:rows};
    try{localStorage.setItem(speedCode(g.options.map),JSON.stringify(body));trace.kept=true}
    catch{trace.unavailable=true}
    return trace;
  }
  function pace(record,time,index){
    if(!record||time<=0||time>record.time)return null;
    const rows=record.samples;
    let i=Math.max(1,index);
    while(i+1<rows.length&&time>rows[i][0])i++;
    const a=rows[i-1],b=rows[i];
    const t=bound((time-a[0])/(b[0]-a[0]),0,1);
    if(Math.hypot(a[1]-b[1],a[3]-b[3])>11)return {index:i,hide:true};
    const lerp=j=>a[j]+t*(b[j]-a[j]),angle=b[4]-a[4];
    return {index:i,x:lerp(1),y:lerp(2),z:lerp(3),
      heading:a[4]+t*Math.atan2(Math.sin(angle),Math.cos(angle))};
  }
  function noStand(color){
    return `<svg viewBox="0 0 210 115" fill="${color}" aria-hidden="true">
      <ellipse cx="102" cy="97" rx="87" ry="9" fill="#0715329c"/>
      <path d="M35 42v20l97-6-2-10L97 51 79 37Z" fill="#293f66"/>
      <path d="m18 45 18-8 89 9-30 10Z"/>
      <path d="M51 54 99 48 172 60 193 78 99 96 25 82 32 63Z"/>
      <path d="m41 58 48 12 38-9-42-6Z" fill="#fff8c966"/>
      <g fill="#191e30" stroke="#3c3d50" stroke-width="2">
        <circle cx="52" cy="82" r="18"/><circle cx="158" cy="83" r="17"/><circle cx="185" cy="71" r="13"/></g>
      <g fill="#dbe2ef"><circle cx="48" cy="82" r="8"/><circle cx="154" cy="83" r="7"/></g>
      <rect x="97" y="19" width="33" height="40" rx="11"/><rect x="104" y="27" width="32" height="14" rx="7" fill="#14253c"/>
      <path d="M111 30l-2 6h13l4-6Z" fill="#a8eaf4"/><path d="m171 64 10 12-18-7Z" fill="#fffbc4"/>
    </svg>`;
  }
  function garage(s,h){
    const g=s.game,seat=g.seats[s.you],cfg=g.options,map=cfg.map;
    const best=previous(map),legacy=cfg.trial&&!best?oldTime(map):0;
    const options=Object.entries(tracks).map(([k,name])=>`<button type="button" class="sec" data-do="map" data-v="${k}" aria-pressed="${map===k}"
      style="--kc:${courses[k][0]}" ${h?'':'disabled'}><svg viewBox="0 0 70 43" aria-hidden="true" data-curve="${k}"></svg>${name}</button>`).join('');
    return `<div class="kr-garage" style="--kc:${courses[map][0]}">
      <section class="kr-map">
        <div class="kr-location"><b>${tracks[map]}</b><small>${courses[map][1]} · <span data-distance>测量中</span></small></div>
        <div class="kr-routes">${options}</div>
        <div class="kr-mode">
          ${h&&s.players.length===1?button('trial',cfg.trial?'个人计时 ✓':'个人计时',cfg.trial?'gold':'sec',cfg.trial?'0':'1'):''}
          ${cfg.trial?`<b>一圈 · ${best?'本机最佳 '+fmt(best.time):'还没有纪录'}</b>`:
            h?pick([1,2,3].map(n=>[n,n+' 圈']),cfg.laps,'laps'):`<b>道具竞速 · ${cfg.laps} 圈</b>`}
        </div>
        ${s.players.some(x=>x.is_ai)?`<div class="kr-mode kr-pace"><b>电脑车手</b>${pick([['club','休闲'],['pro','竞技']],cfg.pace,'pace',h)}</div>`:''}
      </section>
      <section class="kr-model">
        <div class="kr-stand" style="--paint:${pcolor(seat)}"><div class="kr-sample">${noStand(pcolor(seat))}</div>
          <small>${drivers[seat.charId][0]} · ${chasses[seat.cartId]}</small></div>
        <div class="kr-attributes">${['极速','加速','操控','涡轮','重量'].map(n=>`<span>${n}<i><b></b></i></span>`).join('')}</div>
      </section>
      <section class="kr-tune">
        ${pick(Object.entries(chasses),seat.cartId,'cartId')}
        <div class="pp-colors">${Object.entries(drivers).map(([key,[name,color]])=>{
          const busy=Object.entries(g.seats).find(([id,p])=>p.charId===key&&id!==s.you);
          return `<button type="button" title="${name}" style="--paint:${color}" aria-pressed="${seat.charId===key}" data-do="charId" data-v="${key}" ${busy?'disabled':''}><i></i><span>${name}</span></button>`
        }).join('')}</div>
      </section>
      <p>按住油门起步，自己掌控方向。${cfg.trial?'无道具，跑完一圈可挑战本机最快影子车。'+(legacy?'旧版计时 '+fmt(legacy)+' 单独保留。':''):'入弯时同时按住漂移，蓄满一格后松手加速。'}</p>
    </div>`;
  }
  const curves=new Map();
  function course(lib,k){
    if(!curves.has(k)){
      const t=lib.bakeMap(k,'gallery',true),b=t.bounds;
      const scale=Math.min(61/b.sx,34/b.sz);
      const points=t.samples.filter((_,i)=>i%8===0).map(p=>[
        +(35+(p.x-(b.nx+b.xx)/2)*scale).toFixed(1),+(21+(p.z-(b.nz+b.xz)/2)*scale).toFixed(1)]);
      const path='M'+points.map(x=>x.join(' ')).join('L')+'Z';
      curves.set(k,{distance:Math.round(t.length),points,
        html:`<path d="${path}" stroke="#0b1225" stroke-width="7" fill="none"/><path d="${path}" stroke="currentColor" stroke-width="3" stroke-linejoin="round" fill="none"/><circle cx="${points[0][0]}" cy="${points[0][1]}" r="3" fill="#fff4c3"/>`});
    }
    return curves.get(k);
  }
  function releaseModel(){
    watch?.disconnect();watch=null;stand?.dispose();stand=null;
  }
  async function garageMount(box,s){
    const lib=await engine();
    if(!box.isConnected)return;
    const seat=s.game.seats[s.you],kart=lib.resolveKart(seat.charId,seat.cartId);
    const bars=lib.statBars(kart.stats);
    box.querySelectorAll('.kr-attributes b').forEach((b,i)=>b.style.width=bound(bars[i].value*100,6,100)+'%');
    box.querySelectorAll('[data-curve]').forEach(svg=>svg.innerHTML=course(lib,svg.dataset.curve).html);
    box.querySelector('[data-distance]').textContent=course(lib,s.game.options.map).distance+' 米';
    if(!standFail){
      try{
        stand??=new lib.Stand();
        const el=box.querySelector('.kr-sample');
        stand.mount(el,kart);
        watch?.disconnect();
        watch=new ResizeObserver(()=>stand?.draw());watch.observe(el);
      }catch{standFail=true;releaseModel()}
    }
  }
  function finishRace(s,h){
    const g=s.game,cfg=g.options,me=g.results.find(o=>o.id===s.you);
    const old=post?.result?.before,personal=post?.result;
    const best=cfg.trial?previous(cfg.map):null;
    const splitList=me?.splits||[];
    const splits=splitList.map((ms,i)=>{
      const d=ms-(splitList[i-1]||0),gap=old&&i<old.splits.length?ms-old.splits[i]:null;
      return `<div><small>${cfg.laps>1?n2(1+Math.floor(i/3))+' 圈 · ':''}第 ${'一二三'[i%3]} 段</small>
        <b>${(d/1000).toFixed(3)} 秒</b>${gap!=null?`<em class="${gap<0?'faster':''}">${delta(gap)}</em>`:''}</div>`;
    }).join('');
    const note=me&&!me.time?(cfg.trial?'未冲线，本次不记纪录。转弯时请按方向键或划动赛道。':'未冲线，按赛道进度排列，不计名次。'):
      cfg.trial?(me?.interrupted||personal?.incomplete?'中途断连或回座，本次不记纪录':personal?.kept?'刷新本机纪录！':
      personal?.unavailable?'浏览器未能保存本次纪录':best?'本机最佳 '+fmt(best.time):'完整跑完一圈即可记录影子车'):
      '首车冲线 15 秒后收车，未冲线的车辆按赛道进度排列。';
    return wrap(`<div class="kr-title" style="--kc:${courses[cfg.map][0]}"><small>${cfg.trial?'个人计时':'道具竞速 · '+cfg.laps+' 圈'}</small>
      <h3>${tracks[cfg.map]}</h3><p>${note}</p></div>
      <div class="pp-podium">${g.results.map(r=>`<section class="${r.id===s.you?'me ':''}${r.time?'finished':'dnf'}"><i>${r.time?r.rank:'—'}</i><b>${e(g.roster.find(k=>k.id===r.id)?.name||'车手')}${r.id===s.you?' · 我':''}</b>
        <strong>${r.time?fmt(r.time):'未冲线<small>进度 '+Math.max(0,r.progress)+' 米</small>'}</strong></section>`).join('')}</div>
        ${end(s,h)}${me?`<div class="kr-laps">${splits}</div>
        <div class="kr-data">最高 ${me.peak} km/h　加速 ${me.boosts} 次　行驶 ${me.distance} 米</div>
        ${button('print','保存赛车战报','gold')}`:''}`,'pp-final');
  }
  function saveRace(s){
    const g=s.game,r=g.results.find(a=>a.id===s.you);
    if(!r||g.phase!=='ended')return;
    const {open,text,block,dot}=HallPrints,accent=courses[g.options.map][0],info=curves.get(g.options.map);
    open({key:'pitparty',accent,
      info:()=>({label:tracks[g.options.map],frame:g.options.trial?'个人计时':'道具竞速 · '+g.options.laps+' 圈',
        result:r.time?(g.options.trial?'本次计时':'第 '+r.rank+' 名')+' · '+fmt(r.time):
          '未冲线 · 进度 '+Math.max(0,r.progress)+' 米',
        detail:'峰值 '+r.peak+' km/h · 加速 '+r.boosts+' 次 · '+r.distance+' 米'}),
      draw(c,w,height,names){
        if(info){
          c.beginPath();
          info.points.forEach(([x,y],i)=>i?c.lineTo(x*6+22,y*4.85+8):c.moveTo(x*6+22,y*4.85+8));c.closePath();
          c.lineJoin='round';c.lineWidth=14;c.strokeStyle=accent+'66';c.stroke();c.lineWidth=4;c.strokeStyle=accent;c.stroke();
          dot(c,info.points[0][0]*6+22,info.points[0][1]*4.85+8,8,'#fff4ce');
        }
        const sh=164/g.results.length;
        if(g.options.trial&&r.time&&r.splits.length){
          text(c,names?s.players.find(p=>p.id===s.you)?.name:'单人挑战',20,243,18,700,'#edffff','left',242);
          for(let i=0;i<r.splits.length;i++){
            const xx=i*148+11;
            block(c,xx,282,140,91,10,'#233451');text(c,'第 '+'一二三'[i]+' 段',xx+70,307,14,600,'#c6defd','center');
            text(c,((r.splits[i]-(r.splits[i-1]||0))/1000).toFixed(3)+' 秒',xx+70,344,18,800,accent,'center');
          }
          return;
        }
        g.results.forEach((a,i)=>{
          const y=218+(i+.5)*sh,color=a.id===s.you?'#253f52':'#1c2948';
          block(c,4,y-18,w-8,36,8,color);text(c,a.time?n2(a.rank):'—',20,y,16,700,accent);
          text(c,names?g.roster.find(k=>k.id===a.id)?.name:'车手 '+n2(i+1)+(a.id===s.you?' · 我':''),72,y,17,700,'#eff5ff','left',218);
          text(c,fmt(a.time),w-18,y,17,750,'#bff6ee','right');
        });
      }});
  }
  function stop(){
    releaseModel();view?.dispose();view=null;post=null;
  }
  function render(el,s,h){
    const g=s.game;
    if(g.phase==='race'){
      if(view?.seed===g.seed){view.feed(g.frame);return}
      stop();view=new Racing(el,s);return;
    }
    if(view){
      if(g.phase==='ended')post={seed:g.seed,result:archive(view,g)};
      view.dispose();view=null;
    }
    const l=g.phase==='lobby';
    if(l)post=null;
    el.innerHTML=l?Hub.renderLobbyPanel(s.game_name,'七条赛道 · 道具竞速和单人计时',
      wrap(garage(s,h)+credit,'pp-lobby'),h,s):finishRace(s,h);
    const box=el.querySelector('.pp');
    if(l)garageMount(box,s).catch(()=>{if(box.isConnected)box.querySelector('[data-distance]').textContent='载入中'});
    box.onclick=ev=>{
      const b=ev.target.closest('button[data-do]');if(!b||b.disabled)return;
      const {do:a,v}=b.dataset;
      if(a==='print')return saveRace(s);
      if(a==='map'||a==='pace'||a==='laps'||a==='trial')send('set_options',{[a]:a==='laps'?+v:a==='trial'?v==='1':v});
      if(a==='cartId'||a==='charId')send('garage',{[a]:v});
    };
  }


  const itemName={boost:'加速',triple:'连喷',wrench:'追踪',slick:'油渍',volt:'闪电'};
  const kartCues={pick:'pickup',boost:'boost',bump:'impact',hit:'impact',throw:'launch',
    zap:'shot',lap:'checkpoint',finalLap:'checkpoint',finish:'checkpoint'};
  class Racing{
    constructor(el,s){
      const g=s.game,map=g.options.map;
      this.seed=g.seed;this.s=s;this.first=s.you;
      this.audioSeat=g.roster.findIndex(p=>p.id===s.you);
      this.nextCue=new Map();
      this.held=new Set();this.pressed=new Map();this.abort=new AbortController();
      this.trial=!!g.options.trial;
      this.record=this.trial?previous(map):null;
      this.samples=[];this.paceIndex=1;this.recordable=this.trial&&!(g.frame?.time>1200);
      this.opts={gas:false,split:false,ghost:pref('ghost')};
      this.roster=g.roster.slice().sort((a,b)=>(b.id===s.you)-(a.id===s.you));
      this.root=el;this.lastSeq=-1;this.events=[];this.instances=new Map();
      const key=(a,text,aria=text)=>`<button type="button" data-drive="${a}" class="sec" aria-label="${aria}">${text}</button>`;
      const steer=dir=>key(dir,`<svg width="27" height="27" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><path d="${dir==='left'?'M18 5 9 14l9 9':'M10 5l9 9-9 9'}"/></svg>`,dir==='left'?'向左':'向右');
      el.innerHTML=wrap(`<div class="pp-dash">
        <strong>${tracks[map]}</strong>
        <div>${this.record?button('ghost','影子车'):''}${g.roster.length>1?button('split','分屏'):''}${button('full','全屏')}</div>
        </div><div class="pp-road" role="group" aria-label="可左右滑动控制转向">
          <div class="pp-world"></div><div class="pp-panes"></div>
          <canvas class="pp-mini" width="235" height="235"></canvas>
          <div class="pp-readout"><b></b><time></time><small></small></div>
          <div class="kr-progress"></div>
          <div class="pp-velocity"><strong>0</strong><small>km/h</small><i></i></div>
          <div class="kr-turn"></div><div class="kr-steer" hidden><i></i></div>
          <div class="pp-flare" aria-live="polite">正在装配赛车…</div>
          <div class="kr-turbo" hidden><b>漂移</b><i></i><i></i><i></i></div>
        </div>
        <div class="pp-controls">
          <div>${steer('left')+steer('right')}</div>
          <div>${key('brake','刹车','刹车，按住倒车')+(this.trial?'':key('item','道具'))+key('drift','漂移')+key('gas','油门','按住油门加速，滑到漂移可同时加速漂移')}</div>
        </div>
        <div class="pp-switches">${button('gas','自动油门')+button('reset','回到赛道')}</div>
        <p class="kr-directions"><span>↑ / W 油门 · ← → / A D 转向 · ↓ / S 刹车倒车 · Shift 漂移${this.trial?'':' · 空格道具'} · R 复位</span><span>按住油门，滑至漂移可同时加速 · 划动赛道转向</span></p>`,'pp-racing');
      this.base=el.querySelector('.pp-racing');
      this.find=q=>this.base.querySelector(q);
      this.world=this.find('.pp-world');this.flare=this.find('.pp-flare');
      this.cached={};
      for(const sel of ['.pp-readout b','.pp-readout time','.pp-readout small','.pp-velocity','.pp-velocity strong','.pp-mini',
        '.kr-turbo','.kr-turn','.kr-progress','.pp-road','[data-do=reset]','[data-drive=item]'])this.cached[sel]=this.find(sel);
      this.switches();this.bind();this.feed(g.frame);
      this.init().catch(()=>{
        if(!this.dead)this.flare.textContent='加载失败，刷新后可重连';
      });
    }
    switches(){
      this.base.classList.toggle('manual',!this.opts.gas);
      this.base.classList.toggle('trial',this.trial);
      for(const [a,name] of [['gas','自动油门'],['ghost','影子车']]){
        const b=this.find('[data-do='+a+']');if(!b)continue;
        b.textContent=name+(this.opts[a]?' 开':' 关');b.setAttribute('aria-pressed',String(this.opts[a]));
      }
    }
    blocked(){
      return document.hidden||this.root.inert||!!document.querySelector('#modal-root .modal-bg');
    }
    clear(){
      this.held.clear();this.pressed.clear();this.swipe=null;
      if(this.opts.gas){this.opts.gas=false;this.switches()}
      this.released=true;
      this.find('.kr-steer').hidden=true;this.input();
    }
    bind(){
      const ids={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'gas',KeyW:'gas',ArrowDown:'brake',KeyS:'brake',ShiftLeft:'drift',ShiftRight:'drift',Space:'item',KeyR:'reset'};
      const bind=(el,ev,fn)=>el.addEventListener(ev,fn,{signal:this.abort.signal});
      bind(window,'keydown',ev=>{
        if(ev.target.closest?.('input,textarea,select,[contenteditable]')||ev.metaKey||ev.ctrlKey||ev.altKey||ev.isComposing||!ids[ev.code]||
          this.blocked())return;
        ev.preventDefault();if(ev.repeat)return;
        this.released=false;this.held.add(ev.code);this.input(ids[ev.code]);
      });
      this.ids=ids;
      bind(window,'keyup',ev=>{if(this.held.delete(ev.code))this.input()});
      const road=this.cached['.pp-road'],track=this.find('.kr-steer');
      const updateSwipe=(x)=>{
        const sw=this.swipe,dx=bound(x-sw.x,-sw.size,sw.size);
        sw.amount=bound(Math.sign(dx)*Math.max(0,Math.abs(dx)-3)/(sw.size-3),-1,1);
        track.style.setProperty('--angle',sw.amount);
      };
      bind(this.base,'pointerdown',ev=>{
        if((ev.button!==0&&ev.pointerType==='mouse')||this.blocked())return;
        const b=ev.target.closest('button[data-drive]');
        if(b){
          ev.preventDefault();this.released=false;b.setPointerCapture(ev.pointerId);
          this.pressed.set(ev.pointerId,b.dataset.drive);this.input(b.dataset.drive);return;
        }
        if(this.swipe||!ev.target.closest('.pp-road'))return;
        const r=road.getBoundingClientRect();
        ev.preventDefault();this.released=false;road.setPointerCapture(ev.pointerId);
        const size=bound(r.width*.2,55,106);
        this.swipe={id:ev.pointerId,x:ev.clientX,size,amount:0};
        track.style.left=bound(ev.clientX-r.left,size+8,r.width-size-8)+'px';
        track.style.top=bound(ev.clientY-r.top-43,36,r.height-29)+'px';
        track.style.width=(2*size)+'px';
        this.changed=0;track.hidden=false;updateSwipe(ev.clientX);
      });
      bind(this.base,'pointermove',ev=>{
        if(this.swipe?.id===ev.pointerId){
          updateSwipe(ev.clientX);
          const now=performance.now();
          if(now-(this.changed||0)>22){this.changed=now;this.input()}
          return;
        }
        const was=this.pressed.get(ev.pointerId);
        if(!was)return;
        const next=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-drive]')?.dataset.drive;
        let action=was;
        if((was==='left'||was==='right')&&(next==='left'||next==='right'))action=next;
        // Two thumbs can steer + accelerate + drift. The gas finger can
        // slide one key over, then slide back to release only the drift.
        if(was==='gas'||was==='slide'){
          if(next==='drift')action='slide';
          if(next==='gas')action='gas';
        }
        if(action!==was){this.pressed.set(ev.pointerId,action);this.input()}
      });
      for(const name of ['lostpointercapture','pointerup','pointercancel'])bind(this.base,name,ev=>{
        if(this.pressed.delete(ev.pointerId))this.input();
        if(this.swipe?.id===ev.pointerId){this.swipe=null;track.hidden=true;this.input()}
      });
      // A key or finger released while the game is inert can miss its
      // matching event. Never carry an old turn into a newly visible track.
      for(const event of ['blur','offline','orientationchange','pagehide'])bind(window,event,()=>this.clear());
      bind(document,'focusin',ev=>{
        if(ev.target.closest?.('input,textarea,select,[contenteditable]'))this.clear();
      });
      this.focusObserver=new MutationObserver(()=>{if(this.blocked())this.clear()});
      this.focusObserver.observe(this.root,{attributes:true,attributeFilter:['inert']});
      const modal=document.querySelector('#modal-root');
      if(modal)this.focusObserver.observe(modal,{childList:true});
      let landscape=innerWidth>innerHeight;
      bind(window,'resize',()=>{
        const wide=innerWidth>innerHeight;
        if(wide!==landscape){landscape=wide;this.clear()}
      });
      bind(document,'visibilitychange',()=>{if(document.hidden)this.clear()});
      bind(window,'keydown',ev=>{if(ev.key==='Escape'&&this.base.classList.contains('expanded'))this.expand(false)});
      bind(this.base,'contextmenu',ev=>ev.preventDefault());
      bind(this.base,'click',ev=>{
        const b=ev.target.closest('button[data-do]');if(!b)return;
        const a=b.dataset.do;
        if(a==='full')this.expand(!this.base.classList.contains('expanded'));
        else if(a==='reset'){this.released=false;this.input('reset')}
        else if(a in this.opts){
          this.opts[a]=!this.opts[a];
          if(a==='split'){
            b.textContent=this.opts.split?'单屏':'分屏';b.setAttribute('aria-pressed',String(this.opts.split));this.layout();
          }else{
            if(a==='ghost')storePref(a,this.opts[a]);
            if(a==='gas'){
              this.released=false;
              this.note=this.opts.gas?'自动油门 · 请自己转弯':'手动油门';
              this.until=performance.now()+1800;
            }
            this.switches();this.input();
          }
        }
      });
    }
    expand(on){
      // Keep a held pedal and keyboard steering through a layout change.
      // A track swipe is the only control tied to the old road rectangle.
      if(this.swipe){this.swipe=null;this.find('.kr-steer').hidden=true;this.input()}
      this.base.classList.toggle('expanded',on);
      document.documentElement.classList.toggle('pp-expanded',on);
      this.find('[data-do=full]').textContent=on?'退出全屏':'全屏';
    }
    input(edge){
      if(this.dead||!this.ready)return;
      if(this.blocked()&&!this.released){this.clear();return}
      const keys=new Set([...Array.from(this.held,x=>this.ids[x]),...this.pressed.values()]);
      if(keys.has('slide')){keys.add('gas');keys.add('drift')}
      const held=k=>keys.has(k);
      const steer=held('left')||held('right')?Number(held('right'))-Number(held('left')):(this.swipe?.amount||0);
      const fresh=edge==='reset'&&this.frame?.phase==='race'&&performance.now()>(this.restore||0);
      if(fresh)this.restore=performance.now()+2870;
      Hub.sendRaw({type:'drive',seed:this.seed,s:Math.round(steer*100)/100,
        d:held('drift'),g:!held('brake')&&(this.opts.gas||held('gas')),b:held('brake'),
        item:edge==='item'&&!this.trial,reset:fresh,release:!!this.released});
      this.base.querySelectorAll('[data-drive]').forEach(b=>b.classList.toggle('down',held(b.dataset.drive)));
    }

    layout(){
      this.narrow=this.world.clientWidth<370;
      const roster=this.opts.split?this.roster:[this.roster[0]],n=roster.length;
      const single={x:0,y:0,w:1,h:1};
      this.views=roster.map((k,i)=>{
        let rect=single;
        if(n===2)rect=this.world.clientWidth/this.world.clientHeight>1.65?
          {x:i/2,y:0,w:.5,h:1}:{x:0,y:(1-i)/2,w:1,h:.5};
        if(n>2)rect=n===3?i===0?{x:0,y:.5,w:1,h:.5}:{x:(i-1)/2,y:0,w:.5,h:.5}:
          {x:i%2/2,y:i<2?.5:0,w:.5,h:.5};
        return {kartId:k.id,rect};
      });
      this.find('.pp-panes').innerHTML=n===1?'':this.views.map(({rect:r},i)=>
        `<span class="${r.y===0?'lower':''}" style="left:${r.x*100}%;bottom:${r.y*100}%;width:${r.w*100}%;height:${r.h*100}%">
          <b><i></i>${i===0?'我':e(roster[i].name)}</b></span>`).join('');
      this.panes=Array.from(this.base.querySelectorAll('.pp-panes span'),(el,i)=>({
        id:roster[i].id,el,rank:el.querySelector('i'),
      }));
      this.base.classList.toggle('split',n>1);
    }
    async init(){
      const lib=await engine();if(this.dead)return;
      this.fields=lib.keys;
      const g=this.s.game;
      course(lib,g.options.map);
      const track=this.track=lib.bakeMap(g.options.map,this.seed,g.options.trial);
      const specs=g.roster.map(p=>({id:p.id,...lib.resolveKart(p.charId,p.cartId)}));
      const scene=this.scene=new lib.PitEngine();
      let ok=await scene.init(this.world);
      if(this.dead){scene.dispose();return}
      this.race={karts:specs.map(v=>({id:v.id,paint:v.paint})),boxes:track.itemBoxes.map(p=>({...p})),
          getKart:id=>this.race.karts.find(k=>k.id===id),projectiles:[],slicks:[]};
      const useFlat=()=>{
        if(this.dead||this.flat)return;
        ok=false;
        this.roadView=new lib.RoadView(track,g.options.map,specs);
        this.flat=document.createElement('canvas');this.world.replaceChildren(this.flat);
        scene.baked=track;this.flat.width=this.world.clientWidth*2;this.flat.height=this.world.clientHeight*2;
        this.world.dataset.engine='2d';this.ready&&this.layout();
      };
      if(ok){
        try{
          scene.loadMap(track,lib.getMap(g.options.map));scene.syncKarts(specs);
          scene.getCanvas().addEventListener('webglcontextlost',useFlat,{signal:this.abort.signal});
        }catch{useFlat()}
      }else useFlat();
      this.world.dataset.engine=ok?'3d':'2d';
      this.observer=new ResizeObserver(()=>{
        const w=this.world.clientWidth,h=this.world.clientHeight;
        if(!w||!h)return;
        if(ok)scene.resize(w,h);
        else{this.flat.width=w*2;this.flat.height=h*2}
        this.layout();
      });
      this.observer.observe(this.world);
      this.layout();
      this.ready=true;
      this.input();this.inputTimer=setInterval(()=>this.input(),150);
      this.animate=now=>{
        if(this.dead)return;
        if(this.frame){
          try{this.draw(now)}catch(err){
            if(this.flat)throw err;
            console.warn('切换到轻量赛道');useFlat();
          }
        }
        this.raf=requestAnimationFrame(this.animate);
      };
      this.raf=requestAnimationFrame(this.animate);
    }
    feed(frame){
      if(!frame||frame.seed!==this.seed||frame.seq<=this.lastSeq)return;
      const prev=this.frame;
      this.lastSeq=frame.seq;this.frame=frame;
      this.received=performance.now();
      if(this.trial&&frame.phase==='race'){
        const car=frame.cars[this.audioSeat];
        if(!car[5])this.recordable=false;
        if(this.recordable&&frame.time-(this.samples.at(-1)?.[0]??-1000)>=95)
          this.samples.push([frame.time,...car.slice(0,4)]);
        const sections=frame.sectors?.[this.audioSeat]||0;
        if(sections&&(prev?.sectors?.[this.audioSeat]||0)<sections){
          const best=this.record?.splits[sections-1];
          this.splitText='第 '+'一二三'[sections-1]+' 段 · '+(best?delta(frame.time-best):fmt(frame.time));
          this.splitUntil=performance.now()+2250;
        }
      }
      let cue;
      if(prev?.phase==='count'&&frame.phase==='race')cue='launch';
      const drift=this.fields?.indexOf('drifting')??-1;
      if(drift>=0 && prev?.cars[this.audioSeat] && frame.cars[this.audioSeat][drift] &&
        !prev.cars[this.audioSeat][drift])cue='skid';
      for(const evt of frame.events){
        this.events.push(evt);
        if(evt.kartId===this.first&&kartCues[evt.kind])cue=kartCues[evt.kind];
        if(evt.kartId===this.first&&['pick','boost','hit','zap','lap','finalLap','finish'].includes(evt.kind)){
          this.note=({pick:'拾取道具',boost:'涡轮加速',hit:'受到撞击',zap:'闪电',lap:'进入下一圈',finalLap:'最后一圈',finish:'冲线！'})[evt.kind];
          this.until=performance.now()+800;
        }
      }
      if(cue && prev && this.ready && !document.hidden){
        const now=performance.now();
        if(now>=(this.nextCue.get(cue)||0)){
          this.nextCue.set(cue,now+(cue==='skid'?750:cue==='impact'?350:145));
          Hub.sfx(cue);
        }
      }
      if(this.events.length>50)this.events.splice(0,this.events.length-50);
    }
    draw(now){
      const f=this.frame,r=this.race,c=this.cached;
      const dt=bound((now-(this.prev||now-16))/1000,.001,.09);this.prev=now;
      const mix=1-Math.exp(-dt*27);
      // Bridge 20 Hz poses without predicting across a checkpoint reset.
      const look=f.phase==='race'?bound(now-this.received,0,52)/1000:0;
      for(let i=0;i<r.karts.length;i++){
        const k=r.karts[i],raw=f.cars[i];
        const jump=k.teleport=k.x==null||Math.hypot(k.x-raw[0],k.z-raw[2])>6||
          this.events.some(e=>e.kartId===k.id&&e.kind==='respawn');
        for(let j=0;j<this.fields.length;j++){
          const key=this.fields[j];let to=raw[j];
          if(!jump&&j<=3){
            if(j===0)to+=Math.sin(raw[3])*raw[4]*look;
            if(j===2)to+=Math.cos(raw[3])*raw[4]*look;
            const diff=to-k[key];
            k[key]+=(j===3?Math.atan2(Math.sin(diff),Math.cos(diff)):diff)*mix;
          }else k[key]=to;
        }
      }
      const me=r.getKart(this.first),laps=this.s.game.options.laps;
      r.boxes.forEach((b,i)=>{b.active=f.boxes[i]>=0;b.t=f.boxes[i]});
      if(this.posted!==f.seq){
        const live=new Set();
        const update=rows=>rows.map(([id,x,y,z,heading,spin,life])=>{
          const m=this.instances.get(id)||{};
          live.add(id);this.instances.set(id,m);
          return Object.assign(m,{x,y,z,heading,spin,life});
        });
        r.slicks=update(f.oil);r.projectiles=update(f.shots);
        for(const id of this.instances.keys())if(!live.has(id))this.instances.delete(id);
        this.posted=f.seq;
      }
      const ghost=this.record&&this.opts.ghost?pace(this.record,f.time+look*1000,this.paceIndex):null;
      if(ghost)this.paceIndex=ghost.index;
      this.echo=ghost&&!ghost.hide&&Math.hypot(ghost.x-me.x,ghost.z-me.z)>1.75?ghost:null;
      this.world.dataset.shadow=this.echo?'yes':'no';
      if(this.flat)this.roadView.draw(this.flat,r,this.views,this.echo,dt,RoomUI.reduced());
      else{
        this.scene.reduced=RoomUI.reduced();this.scene.showPace(this.echo);
        this.scene.render(r,this.views,this.events,dt,now);
      }
      this.events.length=0;
      if(now<(this.nextUI||0))return;
      this.nextUI=now+60;
      if(f.phase==='race'&&!me.finished&&!this.blocked()&&now-this.received<950)HallSound.engine(Math.abs(me.speed)/44,me.boostT>0,me.offroad);
      else HallSound.stopMotor();
      if(!this.opts.split)this.scene.drawMinimap(c['.pp-mini'],r,this.first,this.echo);
      const label=(el,t)=>{if((window.ArcadeLang?.source?.(el)??el.textContent)!==t)el.textContent=t};
      label(c['.pp-readout b'],this.trial?'个人计时':this.opts.split?
        `我 ${me.rank}/${r.karts.length}　${Math.min(laps,me.lap)}/${laps} 圈`:
        this.narrow?`第 ${me.rank} 名 · ${Math.min(laps,me.lap)}/${laps} 圈`:
        `第 ${me.rank} / ${r.karts.length} 名　${Math.min(laps,me.lap)} / ${laps} 圈`);
      label(c['.pp-readout time'],fmt(Math.max(1,f.time)).slice(0,-1));
      label(c['.pp-readout small'],this.record?'最佳 '+fmt(this.record.time):'');
      label(c['.pp-velocity strong'],(me.speed<-.8?'倒车 ':'')+Math.round(Math.abs(me.speed)*3.6));
      c['.pp-velocity'].style.setProperty('--speed',bound(Math.abs(me.speed)/45,0,1));
      c['.pp-road'].classList.toggle('boosting',!RoomUI.reduced()&&me.boostT>0);
      const t=this.track;
      c['.kr-progress'].style.setProperty('--progress',fraction(me,t.n,laps));
      for(const pane of this.panes){
        const other=r.getKart(pane.id);
        const rank=other.finished?other.place:other.rank;
        label(pane.rank,(other.finished?'🏁':'')+rank);
        pane.el.classList.toggle('leading',rank===1);
        pane.el.style.setProperty('--progress',fraction(other,t.n,laps));
      }
      const turbo=c['.kr-turbo'];
      turbo.hidden=!me.drifting;
      if(me.drifting){
        turbo.querySelectorAll('i').forEach((n,j)=>{
          const cuts=[0,1,2.2,3.6];
          n.style.setProperty('--load',bound((me.driftCharge-cuts[j])/(cuts[j+1]-cuts[j]),0,1));
        });
        label(turbo.firstElementChild,me.driftTier?'松手加速':'漂移');
      }
      const starting=f.phase==='count'||(f.time<1600&&me.speed<8);
      const ahead=t.samples[(me.idx+Math.round((starting?34:12+Math.abs(me.speed)*.8)*t.n/t.length))%t.n];
      const tangent=t.samples[me.idx],ang=Math.atan2(ahead.dx,ahead.dz)-Math.atan2(tangent.dx,tangent.dz);
      const turn=Math.atan2(Math.sin(ang),Math.cos(ang));
      const offset=(me.x-tangent.x)*Math.cos(me.heading)-(me.z-tangent.z)*Math.sin(me.heading);
      const cue=me.offroad&&Math.abs(offset)>3?(offset<0?'↰ 向左回场':'向右回场 ↱'):
        (me.speed>7||starting)&&Math.abs(turn)>.34?(turn>0?'↰ 左弯':'右弯 ↱'):'';
      label(c['.kr-turn'],!this.opts.split&&!me.falling&&me.wrongT<.25&&!me.finished?cue:'');
      let note='';
      if(now-this.received>1450)note='正在同步赛况';
      else if(f.phase==='grid')note='等待车手就位';
      else if(f.phase==='count')note=String(Math.max(1,Math.ceil(3-f.count)));
      else if(me.finished)note=`第 ${me.place} 名 · 等待完赛`;
      else if(f.time<750)note='出发！';
      else if(me.falling)note='即将复位';
      else if(me.speed<-1)note='倒车中 · 按油门前进';
      else if(me.wrongT>.7)note='逆行 · 请调头或复位';
      else if(me.offroad)note='偏离赛道 · 可复位';
      else if(me.speed<.7&&!this.opts.gas)note=matchMedia('(pointer:coarse)').matches?'按住油门起步':'按住 ↑ 或 W 起步';
      else if(now<this.splitUntil)note=this.splitText;
      else if(now<this.until)note=this.note;
      else if(f.first>0)note=`剩 ${Math.max(0,Math.ceil(15-(f.time-f.first)/1000))} 秒`;
      label(this.flare,note);
      this.flare.classList.toggle('count',f.phase==='count');
      const fire=c['[data-drive=item]'];
      if(fire){
        label(fire,itemName[me.item]?itemName[me.item]+(me.item==='triple'?me.itemCharges:''):'道具');
        fire.classList.toggle('loaded',!!me.item);
      }
      const reset=c['[data-do=reset]'],left=Math.ceil(((this.restore||0)-now)/1000);
      reset.disabled=left>0||f.phase!=='race'||me.finished;
      label(reset,left>0?'复位 '+left+' 秒':'回到赛道');
    }

    dispose(){
      HallSound.stopMotor();
      this.dead=true;this.abort.abort();clearInterval(this.inputTimer);
      cancelAnimationFrame(this.raf);this.observer?.disconnect();this.focusObserver?.disconnect();
      document.documentElement.classList.remove('pp-expanded');
      this.scene?.dispose();
    }
  }
  GameRenderers.pitparty={
    render,cleanup:stop,
    onReconnect(){
      if(!view)return;
      view.clear();
      view.events.length=0;
      view.until=0;
      view.splitUntil=0;
    },
    onEvent:msg=>{if(msg.type==='pit_frame')view?.feed(msg)}
  };
})();
