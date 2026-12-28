/* Frontline RTS. The map, roster and production costs come from the referee.
 * All commands, including those from keyboard shortcuts, use one path. */
(()=>{
  'use strict';
  const {H,esc,cue,stopArcade,setCleanup,editing,reducedMotion}=ArcadeKit;
  const {cartography,sprite,bound,colors}=DroneMap;
  const tape=ArcadeKit.recorder(8000,43);
  const terrains={random:'随机','riverlands':'河谷','dune-sea':'沙海','ashlands':'灰烬荒原','frostbite':'寒霜',
    'proving-grounds':'试验场','wild':'未知大陆','compass-rose':'四方雪原'};
  const biomes={tropical:'群岛',arctic:'冰原',temperate:'林海',volcanic:'火山',desert:'荒漠'};
  const modes={relay:'争夺中继站',classic:'摧毁总部'};
  const names={
    'stinger':['突击车','快速对地'], 'flak-crawler':['防空车','克制飞行器'], 'harvester':['采矿车','自动采集资源'],
    'mortar':['迫击炮','远程范围伤害'], 'mastodon':['重装车','重甲攻城'], 'lancer':['激光车','两栖对空对地'],
    'trooper':['步兵','占点快，能对空'], 'rocket-squad':['火箭兵','反重甲与轰炸机'], 'sniper':['狙击手','林地隐蔽，克步兵'],
    'scout':['侦察机','视野广，速度快'], 'wasp':['黄蜂机','近程对地'], 'raptor':['猛禽机','高速拦截敌机'],
    'hornet':['轰炸机','范围对地'], 'mender':['维修机','修理友军'],
    'hq':['总部','防空、采矿车'], 'fab-plant':['战车厂','生产地面载具'], 'airpad':['机场','生产无人机'],
    'assembly-bay':['兵营','训练机器人小队'], 'tech-lab':['实验室','解锁高级兵种'], 'depot':['矿站','就近交付矿石'],
    'turret':['炮塔','防御陆空敌军'], 'sam-site':['导弹塔','远程防空'], 'radar':['雷达','扩大侦察范围'],
    'barrage':['火力覆盖','预警后炮击'], 'emp':['电磁脉冲','瘫痪范围内敌人'], 'droppod':['空降增援','可见陆地增兵'], 'hammer':['天锤','第 6 分钟解锁']
  };
  const palette={
    land:['stinger','flak-crawler','harvester','trooper','rocket-squad','lancer','mastodon','mortar','sniper'],
    air:['wasp','raptor','scout','mender','hornet'],
    build:['airpad','fab-plant','assembly-bay','tech-lab','turret','radar','sam-site','depot'],
    support:['emp','barrage','droppod','hammer']
  };
  const commands={land:'陆军',air:'空军',build:'建造',support:'支援',squads:'编队',queue:'队列'};
  const title=k=>names[k]?.[0]||'';
  const seconds=n=>Math.max(0,Math.ceil(n/10)),clock=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
  const mapName=(m,i)=>i.mapId==='wild'?'新大陆 · '+biomes[m.biome]:terrains[i.mapId];
  function write(e,t){if((window.ArcadeLang?.source?.(e)??e.textContent)!==String(t))e.textContent=t}
  function lobby(el,S,host){
    const g=S.game,opts=g.options,four=S.players.length>2,solo=S.players.filter(p=>!p.is_ai).length===1;
    const settings={mode:['玩法',modes],terrain:['地图',four?{'compass-rose':terrains['compass-rose']}:terrains],
      opener:['开局',{blitz:'突击纵队',airwing:'空军先遣',industry:'工业扩张'}],
      tempo:['生产',{rapid:'两倍速',standard:'标准'}],sight:['视野',{open:'全图',fog:'战争迷雾'}],
      limit:['时限',{120:'2 分钟',300:'5 分钟',600:'10 分钟'}]};
    if(solo||S.players.some(p=>p.is_ai)||opts.terrain==='compass-rose'||S.players.length===3)
      settings.level=['电脑',{easy:'入门',normal:'标准',hard:'困难'}];
    const panel=Object.entries(settings).map(([k,[label,entries]])=>`<div class="ic-option"><b>${label}</b><div>${
      Object.entries(entries).map(([v,t])=>`<button class="sm sec" data-drule="${k}" data-value="${v}" aria-pressed="${(k==='terrain'&&four)||String(opts[k])===v}" ${!host?'disabled':''}>${t}</button>`).join('')}</div></div>`).join('');
    const rule=opts.mode==='classic'?'守住己方总部，攻破对手的基地。':'占领中继站，每座无人争夺的己方站点每秒积 1 分。先到 75 分，或摧毁所有敌方总部即可获胜。';
    const map=four||opts.terrain==='compass-rose'?'四方雪原自动补齐 4 席。':opts.terrain==='wild'?'未知大陆每局生成一张新的对称地图。':'三人以上自动切换四方雪原。';
    el.innerHTML=H.renderLobbyPanel(S.game_name,rule+map,'<div class="ic-options">'+panel+'</div>',host,S);
    el.querySelectorAll('[data-drule]').forEach(e=>e.onclick=()=>{
      const k=e.dataset.drule,v=e.dataset.value;
      H.sendAction('set_options',{[k]:k==='limit'?Number(v):v});
    });
  }
  const active=m=>m===match&&m?.cv.isConnected;
  const alive=m=>active(m)&&!m.g.paused&&m.g.phase==='playing'&&m.f?.winner==null&&m.f?.side[m.me]?.[0]>0;
  const send=(m,a,d={})=>H.sendAction(a,{...d,rid:m.g.rid});
  function notice(m,t,ms=1900){
    if(!active(m))return;
    write(m.q('.dr-toast'),t);m.q('.dr-toast').hidden=!t;
    clearTimeout(m.msgTime);if(t)m.msgTime=setTimeout(()=>notice(m,''),ms);
  }
  function instruction(m){
    if(!m.f.side[m.me][0])return '总部失守 · 可以继续观战';
    if(m.mode==='box')return '拖框选择作战单位，轻点可加选';
    if(m.mode==='rally')return '轻点地图设置新兵集结点';
    if(m.mode==='support')return title(m.key)+' · 轻点目标区域';
    if(m.mode==='build')return title(m.key)+' · 轻点己方建筑周围的空地';
    if(m.tab==='squads')return '存入当前选择 · 点队名选择，再点定位';
    if(m.tab==='queue')return '点队列里的项目即可取消并退还矿石';
    if(m.tab==='build')return m.manual?'手动选址 · 选择建筑后再点地图':'自动选址 · 点击建筑即可开工';
    if(m.tab==='support')return '选择支援后点地图，能量随时间和交战恢复';
    if(m.group==='pick')return m.pick.size?'点地图指挥已选单位 · 再点全军解除选择':'所选单位已损失 · 请重新选择部队';
    if(m.f.tick<85&&m.f.goals.length)return '点字母定位，再点站点派兵 · 先到 '+m.g.info.goal+' 分获胜';
    return '点地面推进，点敌军集火 · 按住放大瞄准';
  }
  function group(m,code,ids=[]){
    m.reset();
    m.mode='';m.key='';m.group=code;m.pick=new Set(ids);
    update(m);cue('select');
  }
  // Only own unit IDs survive a reconnect in this tab. Never store commands,
  // map coordinates, enemy positions, other seats' views or any room secret.
  const squadStore='dr-squads-v1';
  const squadNames=['一队','二队','三队'];
  function readSquads(m){
    const blank=()=>squadNames.map(()=>new Set());
    try{
      const prev=JSON.parse(sessionStorage.getItem(squadStore));
      if(prev?.rid!==m.g.rid||prev.me!==m.me||!Array.isArray(prev.ids))return blank();
      return squadNames.map((_,i)=>new Set(prev.ids[i].filter(Number.isInteger).slice(0,256)));
    }catch{return blank()}
  }
  function saveSquads(m){
    try{sessionStorage.setItem(squadStore,JSON.stringify({rid:m.g.rid,me:m.me,ids:m.squads.map(s=>[...s])}))}catch{}
  }
  const chosen=(m,ids)=>m.group==='pick'&&ids.size&&m.pick.size===ids.size&&[...ids].every(id=>m.pick.has(id));
  function squad(m,i,save){
    if(!alive(m)||!m.squads[i])return;
    const ids=m.squads[i],name=squadNames[i];
    if(save){
      if(!m.selected.size)return notice(m,'请先选择作战单位');
      if(m.selected.size>256)return notice(m,'请框选不超过 256 个单位');
      m.squads[i]=new Set(m.selected);saveSquads(m);
      update(m);cue('select');
      return notice(m,name+'已编入 '+m.selected.size+' 个单位',1100);
    }
    if(!ids.size)return notice(m,'先选部队，再点「存入」组建'+name);
    if(!chosen(m,ids)){
      group(m,'pick',ids);
      return notice(m,'已选'+name+' · 再点可定位',1050);
    }
    const force=[...ids].map(id=>m.force.get(id));
    const x=force.map(e=>e[3]),y=force.map(e=>e[4]);
    const left=Math.min(...x),right=Math.max(...x),top=Math.min(...y),bottom=Math.max(...y);
    const z=Math.min((m.cv.clientWidth-54)/(right-left+3),(m.cv.clientHeight-88)/(bottom-top+3),25);
    center(m,(left+right)*.5,(top+bottom)*.5,z);
    notice(m,name+' · '+ids.size+' 个单位',900);
  }
  function selectMode(m,mode,key=''){
    if(m.mode===mode&&m.key===key){mode='';key=''}
    m.reset();
    m.mode=mode;m.key=key;m.cursor=null;
    notice(m,'');cue('select');update(m);
  }
  function order(m,x,y,id=0,auto=false){
    if(!alive(m))return;
    if(!m.selected.size){notice(m,'编队里还没有作战单位');return false}
    send(m,'cmd',{group:m.group,ids:[...m.pick],x,y,target:id});
    m.command=[x,y,id?'#ff9e7c':'#fff1b5',performance.now()];
    cue('move');
    if(auto)notice(m,'已召回 '+m.selected.size+' 个单位');
    return true;
  }
  // Preview and release must share hit testing, including fog-filtered enemies.
  function intent(m,x,y){
    const {f,field,mode,key,me}=m;
    if(x<0||y<0||x>=field.w||y>=field.h||m.precise&&m.cursor&&
      (m.cursor[0]<0||m.cursor[1]<0||m.cursor[0]>=m.box.w||m.cursor[1]>=m.box.h))
      return {cancel:true,text:'移出战场 · 松手取消'};
    if(mode==='support'||mode==='build')return {text:title(key)+(mode==='build'?' · 选址':' · 瞄准')};
    if(mode==='rally')return {text:'设置集结点'};
    const a=m.box.z;
    const near=f.ents.map(e=>[e,Math.hypot(x-e[3],y-e[4])*a])
      .filter(([e,d])=>d<=Math.max(12,a*(e[6]?e[6]*.61:.76)))
      .sort((v,w)=>v[1]-w[1]);
    if(mode==='box')return {pick:near.find(([e])=>e[1]===me&&!e[6]&&e[2]!=='harvester')?.[0]};
    const enemy=near.find(([e])=>e[1]!==me)?.[0];
    if(enemy)return {enemy,text:'集火 · '+title(enemy[2])+' '+enemy[5]+'%'};
    const point=f.goals.concat(f.crates).find(p=>Math.hypot(p[0]-x,p[1]-y)*a<Math.max(12,1.25*a));
    if(point){
      const station=f.goals.indexOf(point);
      return {point,text:station<0?'前往补给箱':'前往中继站 '+String.fromCharCode(65+station)};
    }
    const own=near[0]?.[0];
    if(own)return {own,text:(own[6]||own[2]==='harvester'?'查看':'选择')+' · '+title(own[2])+' '+own[5]+'%'};
    return {text:'推进 · '+m.selected.size+' 个单位'};
  }
  function commit(m,x,y){
    if(!alive(m))return;
    const {mode,key}=m;
    const {pick:u,enemy,point,own,text,cancel}=intent(m,x,y);
    if(cancel)return;
    const mark=()=>{m.command=[x,y,'#ffe79d',performance.now()];cue('place');selectMode(m,'')};
    if(mode==='support'){send(m,'support',{key,x,y});mark();return}
    if(mode==='rally'){send(m,'rally',{x,y});mark();return}
    if(mode==='build'){send(m,'order',{key,x,y});mark();return}
    if(mode==='box'){
      if(!u){notice(m,'拖出方框，或点选己方作战单位');return}
      if(m.group!=='pick')m.pick.clear();
      m.group='pick';
      if(m.pick.has(u[0]))m.pick.delete(u[0]);else m.pick.add(u[0]);
      cue('select');update(m);return;
    }
    if(enemy){if(order(m,enemy[3],enemy[4],enemy[0]))notice(m,text,940);return}
    if(point){order(m,point[0],point[1]);return}
    if(own){
      m.focus=own[0];
      if(own[6]||own[2]==='harvester'){
        notice(m,title(own[2])+' '+own[5]+'% · '+names[own[2]][1]);return;
      }
      group(m,'pick',[own[0]]);
      notice(m,title(own[2])+' · '+names[own[2]][1],1260);return;
    }
    order(m,x,y);
  }
  function center(m,x,y,z=null){
    m.cam={x,y,z:z??m.cam.z};
    m.box=m.art.pose(m.cv.clientWidth,m.cv.clientHeight,m.cam);
    Object.assign(m.cam,{x:m.box.x,y:m.box.y,z:m.box.z});
    m.dirty=true;
  }
  function home(m){
    const {lead}=m.art;
    center(m,...lead,Math.max(13,Math.min(m.cv.clientWidth,m.cv.clientHeight)/20));
  }
  function zoom(m,k,xy=null,anchor=null){
    const b=m.box,z=bound(b.z*k,b.min,b.max);
    const [px,py]=xy||[b.w/2,b.h/2];
    const [x,y]=anchor||b.from(px,py);
    center(m,x-(px-b.w/2)/z,y-(py-b.h/2)/z,z);
    if(z===b.min)m.cam.z=0;
  }
  function pointer(m){
    const cv=m.cv,mv=m.q('.dr-mini'),ptr=new Map();
    let gesture=null,timer;
    const clearSight=()=>{
      clearTimeout(timer);m.precise=false;m.dirty=true;
      cv.parentElement?.classList.remove('dr-aiming');
    };
    const rel=(e,el=cv)=>{
      const b=el.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];
    };
    function scan(e){
      const [x,y]=rel(e,mv);
      center(m,x/mv.clientWidth*m.field.w,y/mv.clientHeight*m.field.h,m.box.z>m.box.min*1.01?m.box.z:Math.min(m.cv.clientWidth,m.cv.clientHeight)/21);
    }
    mv.onpointerdown=e=>{e.preventDefault();m.dragRadar=true;mv.setPointerCapture(e.pointerId);scan(e)};
    mv.onlostpointercapture=()=>{m.dragRadar=false;m.dirty=true};
    mv.onpointermove=e=>{if(mv.hasPointerCapture(e.pointerId))scan(e)};
    cv.oncontextmenu=mv.oncontextmenu=e=>e.preventDefault();
    const pinch=()=>{
      const [[x,y],[u,v]]=[...ptr.values()];
      return {pt:[(x+u)/2,(y+v)/2],d:Math.max(5,Math.hypot(x-u,y-v))};
    };
    cv.onpointerdown=e=>{
      if(!m.box||m.g.paused||e.button===1||(!ptr.size&&!e.isPrimary))return;
      e.preventDefault();cv.setPointerCapture(e.pointerId);
      if(e.isPrimary)cv.focus({preventScroll:true});
      clearSight();
      const p=rel(e);ptr.set(e.pointerId,p);m.cursor=p;
      if(ptr.size===1){
        gesture={id:e.pointerId,p,box:m.box,moved:false,select:m.mode==='box'||e.shiftKey,
          additive:e.shiftKey&&m.group==='pick',right:e.button===2};
        if(!gesture.select&&!gesture.right)timer=setTimeout(()=>{
          if(!alive(m)||!gesture||gesture.pinch||gesture.moved)return;
          m.precise=true;m.dirty=true;cv.parentElement.classList.add('dr-aiming');
        },315);
      }
      else if(ptr.size===2){
        const {pt,d}=pinch();m.boxSelect=null;
        gesture={pinch:true,d,z:m.box.z,anchor:m.box.from(...pt)};
      }
      m.dirty=true;
    };
    cv.onpointermove=e=>{
      const [a,b]=rel(e);
      m.cursor=[a,b];m.dirty=true;
      if(!ptr.has(e.pointerId)||!gesture||m.precise)return;
      ptr.set(e.pointerId,[a,b]);
      if(gesture.pinch){
        if(ptr.size>=2){
          const {pt,d}=pinch();
          zoom(m,gesture.z*d/gesture.d/m.box.z,pt,gesture.anchor);
        }
        return;
      }
      const {p:[x,y],box}=gesture;
      if(!gesture.moved&&Math.hypot(a-x,b-y)<(e.pointerType==='mouse'?4:9))return;
      clearTimeout(timer);
      gesture.moved=true;
      if(gesture.select)m.boxSelect=[x,y,a,b];
      else center(m,box.x+(x-a)/box.z,box.y+(y-b)/box.z,box.z);
    };
    function end(e,cancel=false){
      if(!ptr.has(e.pointerId))return;
      const g=gesture;
      clearSight();
      ptr.delete(e.pointerId);
      if(!ptr.size)gesture=null;
      m.cursor=null;m.dirty=true;
      if(!g||g.pinch||g.id!==e.pointerId||cancel||!alive(m)){m.boxSelect=null;return}
      if(g.select&&m.boxSelect){
        const [x,y,u,v]=m.boxSelect;m.boxSelect=null;
        const ids=new Set(g.additive?[...m.pick]:[]);
        for(const [id,i,k,a,b,,s] of m.f.ents){
          if(i!==m.me||s||k==='harvester')continue;
          const [l,t]=g.box.to(a,b);
          if((x-l)*(u-l)<=0&&(y-t)*(v-t)<=0)ids.add(id);
        }
        if(ids.size){group(m,'pick',ids);notice(m,'已选 '+ids.size+' 个单位',920)}
        else notice(m,'框内没有己方作战单位');
      }else if(!g.moved){
        const p=rel(e);
        if(p[0]<0||p[0]>=g.box.w||p[1]<0||p[1]>=g.box.h)return;
        const [x,y]=g.box.from(...p);
        if(g.right&&m.mode)selectMode(m,'');
        else commit(m,x,y);
      }
    }
    cv.onpointerup=e=>end(e);cv.onpointercancel=cv.onlostpointercapture=e=>end(e,true);
    cv.onpointerleave=()=>{if(!ptr.size){m.cursor=null;m.dirty=true}};
    cv.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey||m.g.paused)return;
      if(ptr.size){e.preventDefault();return}
      e.preventDefault();zoom(m,Math.exp(-bound(e.deltaY,-155,155)*.0032),rel(e));
    },{passive:false});
    return ()=>{clearSight();ptr.clear();m.boxSelect=m.cursor=gesture=null};
  }


  function renderMenu(m){
    const {field,f,me,q,tab,buildings}=m;
    const money=f.side[me][3],busy=f.pending;
    const panel=q('.dr-menu');
    const orders=busy?[busy,...f.queue]:f.queue;
    write(q('[data-dtab=queue]'),'队列'+(orders.length?' '+orders.length:''));
    if(tab==='squads'){
      if(m.menuKey!==tab){
        m.menuKey=tab;panel.dataset.menu=tab;
        panel.innerHTML=squadNames.map((name,i)=>
          `<button data-squad="${i}" title="选择${name}，再次点击定位 · ${4+i}"><b>${name}</b><small></small></button>`).join('')+
          squadNames.map((name,i)=>
            `<button data-assign="${i}" title="将选中单位存入${name} · Shift + ${4+i}"><b>存入${name}</b></button>`).join('');
      }
      m.squads.forEach((ids,i)=>{
        const button=q('[data-squad="'+i+'"]'),assign=q('[data-assign="'+i+'"]');
        const air=[...ids].filter(id=>m.force.get(id)[8]).length;
        const label=ids.size?'陆 '+(ids.size-air)+' · 空 '+air:'未编入';
        write(button.querySelector('small'),label);
        button.setAttribute('aria-pressed',!!chosen(m,ids));
        const text=(ids.size?'改存':'存入')+squadNames[i];
        write(assign.querySelector('b'),text);
        assign.disabled=!m.selected.size;
      });
      return;
    }
    if(tab==='queue'){
      const next={};
      for(const [k,t] of orders){
        const a=next[k]||={n:0,t};
        a.n++;a.t=Math.min(a.t,t);
      }
      const keys=Object.keys(next),hash=tab+JSON.stringify(keys);
      if(hash!==m.menuKey){
        m.menuKey=hash;panel.dataset.menu=tab;
        panel.innerHTML=keys.length?keys.map(k=>`<button data-refund="${k}"><b>${title(k)}</b><small></small><i></i></button>`).join(''):'<div class="dr-empty">队列为空 · 训练新兵或建造设施</div>';
      }
      for(const e of panel.querySelectorAll('[data-refund]')){
        const k=e.dataset.refund,{n,t}=next[k],total=10*(field.units[k]?.[3]||field.bases[k][2]);
        write(e.querySelector('small'),'×'+n+' · '+seconds(t)+' 秒');
        e.querySelector('i').style.width=bound(100-t*100/total,0,100)+'%';
      }
      return;
    }
    if(m.menuKey!==tab){
      m.menuKey=tab;panel.dataset.menu=tab;
      const keys=palette[tab];
      panel.innerHTML=keys.map(k=>{
        const u=field.units[k],b=field.bases[k],p=field.powers.find(a=>a[0]===k);
        const desc=names[k][1]+(u||b?' · '+(u?u[3]:b[2])+' 秒':'');
        return `<button data-order="${k}" title="${desc}">${p?'':'<canvas width="68" height="68"></canvas>'}<b>${title(k)}</b><small></small><em>${names[k][1]}</em></button>`;
      }).join('')+(tab==='build'?'<button data-where><b>选址</b><small></small></button>':'');
      for(const cv of panel.querySelectorAll('canvas'))cv.getContext('2d').drawImage(sprite(cv.closest('button').dataset.order,me),0,0,68,68);
    }
    if(tab==='build'){
      write(q('[data-where] small'),m.manual?'手动':'自动');
      q('[data-where]').setAttribute('aria-pressed',m.manual);
    }
    for(const e of panel.querySelectorAll('[data-order]')){
      const k=e.dataset.order,a=field.units[k],b=field.bases[k];
      let line='',tip='';
      if(a||b){
        const cost=(a||b)[0];
        line='◆ '+cost;
        if(a){
          const missing=a.slice(1,3).find(j=>j&&!buildings.has(j));
          if(missing){line='需'+title(missing);tip='先建造'+title(missing)+'以解锁'+title(k)}
        }
        if(b){
          if(busy){line=k===busy[0]?'施工 '+seconds(busy[1])+'s':'等待';tip=title(busy[0])+'施工中，完成后可以继续建造'}
          else if(k==='tech-lab'&&!['fab-plant','airpad','assembly-bay'].some(n=>buildings.has(n))){
            line='需工厂';tip='建造战车厂、机场或兵营后解锁实验室';
          }
        }
        if(!tip&&money<cost)tip='还需 '+(cost-money)+' 矿石';
      }else{
        const i=field.powers.findIndex(v=>v[0]===k);
        const cost=field.powers[i][1],[cd,ok]=f.cds[i];
        line=cd?clock(seconds(cd)):cost?'能量 '+cost:'就绪';
        if(k==='hammer'&&m.g.info.limit<=3600){tip='天锤在 10 分钟局的第 6 分钟解锁';line='仅长局'}
        else if(cd)tip=title(k)+'还需 '+seconds(cd)+' 秒';
        else if(!ok)tip='还需 '+Math.max(1,cost-f.meter)+' 能量';
      }
      if(e.dataset.tip!==tip)e.dataset.tip=tip;
      if(e.classList.contains('dr-locked')!==!!tip)e.classList.toggle('dr-locked',!!tip);
      if(e.classList.contains('dr-focus')!==(m.key===k))e.classList.toggle('dr-focus',m.key===k);
      write(e.querySelector('small'),line);
    }
  }
  function update(m){
    const {f,q,g,me}=m;
    if(!f||!active(m))return;
    const yours=f.side[me];
    const relay=g.info.mode==='relay';
    const counts={all:0,air:0,land:0};
    m.buildings=new Set();m.selected=new Set();m.force=new Map();
    for(const e of f.ents){
      const [id,i,k,,,,size,,air]=e;
      if(i!==me)continue;
      if(size)m.buildings.add(k);
      if(size||k==='harvester')continue;
      m.force.set(id,e);
      const branch=air?'air':'land';
      counts.all++;counts[branch]++;
      if(m.group==='all'||m.group===branch||(m.group==='pick'&&m.pick.has(id)))m.selected.add(id);
    }
    m.dirty=true;
    let changed=false;
    for(const team of m.squads)for(const id of team){
      if(!m.force.has(id)){team.delete(id);changed=true}
    }
    if(changed)saveSquads(m);
    if(m.group==='pick')m.pick=new Set(m.selected);
    for(const e of q('.dr-groups').querySelectorAll('button[data-dgroup]')){
      const k=e.dataset.dgroup;
      const on=m.group===k&&m.mode!=='box';
      e.setAttribute('aria-pressed',on);write(e.querySelector('b'),counts[k]);
    }
    const box=q('[data-dcmd=box]');
    box.setAttribute('aria-pressed',m.mode==='box'||m.group==='pick');
    write(box,m.mode==='box'?'确定':m.group==='pick'?'已选 '+m.pick.size:'框选');
    q('[data-dcmd=rally]').setAttribute('aria-pressed',m.mode==='rally');
    q('.dr-cancel').hidden=!m.mode&&m.group!=='pick';
    write(q('.dr-cancel'),m.mode?'取消':'全选');
    for(const t of q('.dr-tabs').querySelectorAll('button'))t.setAttribute('aria-pressed',m.tab===t.dataset.dtab);
    write(q('.dr-hint'),instruction(m));
    write(q('.dr-ore b'),yours[3]);write(q('.dr-power b'),f.meter);
    write(q('.dr-clock'),clock(seconds(g.info.limit-f.tick)));
    q('.dr-clock').classList.toggle('dr-low',g.info.limit-f.tick<=150);
    write(q('.dr-goal'),relay?'目标 '+g.info.goal:'歼灭战');
    for(let i=0;i<f.side.length;i++){
      const [hp,pt]=f.side[i],card=q('[data-dseat="'+i+'"]');
      write(card.querySelector('b'),hp?(relay?pt+' 分':hp+'%'):'出局');
      card.querySelector('i').style.width=hp+'%';
    }
    const next=f.goals.map((v,i)=>[String.fromCharCode(65+i),v[2],v[5],v[3]]);
    q('.dr-points').hidden=!next.length&&!f.crates.length;
    if(next.length+f.crates.length!==m.pointCount){
      m.pointCount=next.length+f.crates.length;
      q('.dr-points').innerHTML=next.map(([k],i)=>`<button data-site="${i}" title="定位中继站 ${k}">${k}<i></i></button>`).join('')
        +f.crates.map((_,i)=>`<button data-crate="${i}" title="定位补给">◆</button>`).join('');
    }
    next.forEach(([k,seat,contest,progress],i)=>{
      const e=q('[data-site="'+i+'"]'),color=colors[seat]||'#ffdb77';
      e.style.setProperty('--d-mark',contest?'#ff9874':color);
      e.querySelector('i').style.width=progress+'%';
      e.setAttribute('aria-label','定位中继站 '+k+'，'+(contest?'争夺中':seat===me?'己方':seat>=0?'对方':'中立'));
    });
    const dead=!yours[0];
    q('.dr-panel').classList.toggle('dr-dead',dead);
    q('.dr-freeze').hidden=!g.paused;
    q('.dr-watch').hidden=!dead;
    renderMenu(m);
  }
  function dialogs(m,stop=false){
    if(!active(m))return;
    const {f,g,me}=m;
    const info=g.info,relay=info.mode==='relay';
    const body=stop?`<h3>撤离战场？</h3><p>确认后本局将认输，无法撤销。</p><button class="sec" data-resign>确认撤离</button>`:
      `<h3>${mapName(m.field,info)} · ${modes[info.mode]}</h3>
       <div class="dr-orders">${alive(m)?btn('back','回防')+btn('stop','待命')+btn('quit','撤离'):''}${btn('map',m.hideRadar?'开启雷达':'收起雷达')}</div>
       ${f.side.map(([hp,pt,frag,ore],i)=>`<div class="dr-brief" style="--unit:${colors[i]}"><b>${i===me?'我 · ':''}${esc(g.labels[i])}</b><span>${hp?'总部 '+hp+'%':'出局'}${relay?'　'+pt+' 分':''}${frag===null?'':'　击毁 '+frag}</span></div>`).join('')}
       <p>${relay?'占住中继站，每站每秒加 1 分，双方同时在场时暂停。先到 75 分或摧毁敌方全部总部即可获胜。步兵占领更快，采矿车不参与占领。金色补给箱落地后，派作战单位靠近领取。':'集中火力摧毁敌方总部，同时保护自己的基地。'}到时依次比较存活、占点分、总部耐久和击毁数。</p>
       <p>${info.sight==='fog'?'浓雾里只知道总部和中继站的位置。侦察机、雷达可以打开视野，空投需要可见空地。':''}点地图上的单位可单独指挥。拖框选择多支部队，双指或滚轮缩放。点队列可撤销生产。支援消耗能量，先选技能再点地图。</p>
       <p>在地图按住不动可开启放大镜，精调后松手下令，移出地图取消。直接拖动仍是平移。</p>
       <p>在「编队」存入当前选择。点队名调兵，再点定位。电脑按 1 / 2 / 3 选择全军、陆军、空军，按住 Shift 拖框加选。Shift 加 4 / 5 / 6 存入，再按对应数字键选队。</p>
       <p>H 定位总部，F 看全图，R 集结，X 停火待命，V 回防，空格暂停单人局。</p>
       <button data-brief-close>返回战场</button>`;
    const d=RoomUI.open('dr-modal',stop?'撤离战场':'战场情报',body);
    d.querySelectorAll('[data-dcmd]').forEach(b=>b.onclick=()=>{H.closeModal();action(m,b.dataset.dcmd)});
    d.querySelector('[data-resign]')?.addEventListener('click',()=>{H.closeModal();if(alive(m))send(m,'giveup')});
    d.querySelector('[data-brief-close]')?.addEventListener('click',()=>H.closeModal());
  }
  function action(m,k){
    if(!active(m))return;
    m.reset();
    const {g,f}=m;
    if(k==='help'){dialogs(m);return}
    if(k==='pause'&&g.info.solo){send(m,'pause',{paused:!g.paused});return}
    if(k==='home'){home(m);return}
    if(k==='atlas'){center(m,m.field.w/2,m.field.h/2,m.box.min);m.cam.z=0;return}
    if(k==='in'||k==='out'){zoom(m,k==='in'?1.36:1/1.36);return}
    if(k==='map'){
      m.hideRadar=!m.hideRadar;m.dirty=true;return;
    }
    if(!alive(m))return;
    if(k==='quit'){dialogs(m,true);return}
    if(k==='cancel'){
      if(m.mode)selectMode(m,'');
      else group(m,'all');
      return;
    }
    if(k==='box'){
      if(m.mode==='box'&&m.group==='pick'&&!m.pick.size)group(m,'all');
      else selectMode(m,'box');
      return;
    }
    if(k==='rally'){selectMode(m,'rally');return}
    if(k==='stop'){
      if(!m.selected.size){notice(m,'请先选择部队');return}
      send(m,'stop',{group:m.group,ids:[...m.pick]});cue('move');notice(m,'停止前进，就地防守');return;
    }
    if(k==='back'){
      const a=m.art.lead.map((v,i)=>v+(v<m.field.w/2?2.5:-2.5));order(m,...a,0,true);return;
    }
  }
  function click(m,e){
    const b=e.target.closest('button');
    if(!b||!active(m))return;
    // Restoring the map after a pointer selection keeps Space available to pause.
    if(e.detail)m.cv.focus({preventScroll:true});
    const {dcmd,dgroup,dtab,order:key,tip,refund,dseat,site,crate,where}=b.dataset;
    if(dcmd)return action(m,dcmd);
    if(dseat!=null||site!=null||crate!=null){
      const a=dseat!=null?m.field.spawns[dseat]:site!=null?m.f.goals[site]:m.f.crates[crate];
      if(!a)return;
      m.reset();
      center(m,a[0],a[1],Math.max(m.box.z,Math.min(m.cv.clientWidth,m.cv.clientHeight)/20));
      if(site!=null)notice(m,'中继站 '+String.fromCharCode(65+Number(site))+' · 点站点派兵',1100);
      if(crate!=null)notice(m,a[2]>m.f.tick?'补给还有 '+seconds(a[2]-m.f.tick)+' 秒到达':'派兵靠近领取补给',1290);
      if(dseat!=null)notice(m,m.g.labels[dseat]+' · 总部 '+m.f.side[dseat][0]+'%',1000);
      return;
    }
    if(!alive(m))return;
    if(b.dataset.assign!=null)return squad(m,+b.dataset.assign,true);
    if(b.dataset.squad!=null)return squad(m,+b.dataset.squad,false);
    if(dgroup)return group(m,dgroup);
    if(dtab){m.tab=dtab;if(m.mode&&m.mode!=='box')selectMode(m,'');else update(m);return}
    if(where!=null){
      m.manual=!m.manual;
      selectMode(m,'');
      notice(m,m.manual?'点建筑，再轻点地图选址':'已切换到自动选址');
      return;
    }
    if(refund){send(m,'cancel',{key:refund});cue('click');return}
    if(!key)return;
    if(tip){notice(m,tip);return}
    if(m.tab==='support')return selectMode(m,'support',key);
    if(m.tab==='build'&&m.manual)return selectMode(m,'build',key);
    send(m,'order',{key});cue('select',45);notice(m,title(key)+' · '+names[key][1],1040);
  }


  function frame(m,f,quiet=false){
    if(!active(m)||!f||m.f&&f.tick<=m.f.tick)return;
    const now=performance.now(),prev=m.f;
    m.prev=prev&&f.tick-prev.tick<=3?new Map(prev.ents.map(e=>[e[0],e])):null;
    m.f=f;m.at=now;
    if(f.tip)notice(m,f.tip);
    if(!quiet&&prev){
      const a=f.side[m.me],b=prev.side[m.me];
      if(a[0]<b[0]){
        if(now>m.warnAt){notice(m,'总部遇袭 · 点我方颜色定位',1320);m.warnAt=now+5400}
        cue('bomb',1900);
      }
      if(a[6]>b[6]||(prev.pending&&!f.pending&&f.ents.filter(e=>e[6]&&e[1]===m.me).length>
          prev.ents.filter(e=>e[6]&&e[1]===m.me).length))cue('place',320);
      if(a[4]>b[4]){notice(m,'中继站已接通 · 开始计分');cue('checkpoint',500)}
      if(a[5]>b[5]){notice(m,'已取得补给');cue('pickup',400)}
      if(prev.zones.length<f.zones.length)cue('launch',830);
      if(f.crates.length>prev.crates.length){notice(m,'补给即将投放 · 点 ◆ 定位');cue('flag',680)}
      if(f.fx.some(e=>e[0]==='explosion'||e[0]==='calldownImpact'))cue('boom',620);
      else if(f.fx.some(e=>e[0]==='shot'))cue('shoot',365);
      if(f.tick%10===0&&m.g.info.limit-f.tick<=50&&m.g.info.limit>f.tick)cue('turn',380);
    }
    m.fx.push(...f.fx.map(e=>[e,now]));
    if(m.fx.length>106)m.fx=m.fx.slice(-106);
    if(!m.g.paused)tape.push({f,cam:{...m.cam}},f.winner!=null);
    update(m);
  }
  function paint(m,at){
    if(!active(m))return;
    m.raf=requestAnimationFrame(t=>paint(m,t));
    if(!m.f||document.hidden||!m.dirty&&(m.g.paused||at-m.last<22))return;
    const {cv,art,q}=m,c=art.fitCanvas(cv);
    if(!c)return;
    m.last=at;m.dirty=false;
    const box=m.box=art.pose(cv.clientWidth,cv.clientHeight,m.cam);
    const reduce=reducedMotion.matches;
    m.fx=m.fx.filter(([e,t])=>at-t<430);
    const burst=m.fx.map(([e,t])=>[e,(at-t)/(['shot','heal'].includes(e[0])?186:427)]);
    const lock=m.mode==='build'?[m.field.bases[m.key][1],colors[m.me]]:
      m.mode==='support'?[m.field.powers.find(a=>a[0]===m.key)[2],'#ffdc94']:null;
    const blend=reduce?1:bound((at-m.at)/107,0,1);
    const sight=m.precise&&m.cursor?intent(m,...box.from(...m.cursor)):null;
    if(sight&&!m.selected.size&&!m.mode&&!sight.cancel&&!sight.own)sight.text='请先选择部队';
    art.draw(c,box,m.f,{...m,at,burst,reduce,lock,blend,sight});
    const mv=q('.dr-mini'),visible=!m.hideRadar&&box.z>box.min+.1;
    if(visible!==!mv.hidden)mv.hidden=!visible;
    if(visible){
      const corner=box.x>m.field.w*.61&&box.y<m.field.h*.4;
      if(!m.dragRadar&&mv.classList.contains('dr-reverse')!==corner)mv.classList.toggle('dr-reverse',corner);
      art.minimap(mv,m.f,box);
    }
  }
  function shortcuts(m,e){
    if(!active(m)||editing(e))return;
    const k=e.code;
    if(k==='Space'&&m.g.info.solo&&!e.target.closest('button')){e.preventDefault();if(!e.repeat)action(m,'pause');return}
    if(m.g.paused)return;
    if(/^Digit[456]$/.test(k)&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
      e.preventDefault();if(!e.repeat)squad(m,Number(k.at(-1))-4,e.shiftKey);
      return;
    }
    const branch={Digit1:'all',Digit2:'land',Digit3:'air'}[k];
    const cmd={Escape:'cancel',KeyH:'home',KeyF:'atlas',KeyR:'rally',KeyX:'stop',
      KeyB:'box',KeyV:'back',Minus:'out',Equal:'in',KeyM:'map'}[k];
    if(!branch&&!cmd)return;
    e.preventDefault();if(e.repeat&&cmd!=='in'&&cmd!=='out')return;
    if(branch)group(m,branch);else action(m,cmd);
  }
  const btn=(k,label,alt=label)=>`<button data-dcmd="${k}" type="button" title="${alt}" aria-label="${alt}">${label}</button>`;
  function markup(m){
    const {g,field,me}=m;
    return `<div class="dr-main" style="--me:${colors[me]}">
      <div class="bd-view">
        <canvas class="dr-field" tabindex="-1" aria-label="实时战场。轻点下达指令，拖动平移，双指缩放。"></canvas>
        <canvas class="dr-mini" aria-label="轻点雷达定位" hidden></canvas>
        <div class="dr-points"></div>
        <div class="dr-nav">${btn('home','基地','定位我方总部 H')}${btn('atlas','全图','全图 F')}${btn('help','指令','快捷指令与情报')}</div>
        <div class="dr-zoom">${btn('in','＋','放大地图')}${btn('out','−','缩小地图')}</div>
        <div class="dr-toast" hidden role="status"></div>
        <button data-dcmd="cancel" class="dr-cancel" hidden>取消</button>
        <div class="dr-freeze" hidden><strong>战局已暂停</strong>${btn('pause','继续指挥')}</div>
      </div>
      <div class="dr-panel">
        <div class="dr-cap">
          <button data-dcmd="help" class="dr-intel" aria-label="战场情报与操作说明">${mapName(field,g.info)} <span>?</span></button>
          <span class="dr-goal"></span><time class="dr-clock"></time>
          <span class="dr-ore" title="矿石">◆ <b></b></span><span class="dr-power" title="指挥能量">ϟ <b></b></span>
          ${g.info.solo?btn('pause','Ⅱ','暂停对局'):btn('quit','撤离','确认认输后撤离')}
        </div>
        <div class="dr-sides">${g.labels.map((label,i)=>`<button data-dseat="${i}" style="--unit:${colors[i]}" title="定位 ${esc(label)} 的总部"><span>${i===me?'我方':esc(label)}</span><b></b><i></i></button>`).join('')}</div>
        <div class="dr-groups">${['all','land','air'].map((k,i)=>`<button data-dgroup="${k}">${['全军','陆军','空军'][i]} <b></b></button>`).join('')}${btn('box','框选','拖框选兵 B')}${btn('rally','集结','设置集结点 R')}</div>
        <div class="dr-extra">${btn('back','回防','调回所选部队 V')}${btn('stop','待命','原地待命 X')}${btn('help','情报','规则和快捷键')}${g.info.solo?btn('quit','撤离'):''}</div>
        <div class="dr-tabs">${Object.keys(commands).map(k=>`<button data-dtab="${k}">${commands[k]}</button>`).join('')}</div>
        <div class="dr-menu"></div><div class="dr-hint"></div>
        <div class="dr-watch" hidden>总部失守 · 观战中</div>
      </div>
    </div>`;
  }
  let match=null,result=null;
  function clear(){
    if(document.querySelector('.dr-modal'))H.closeModal();
    stopArcade();match=result=null;tape.clear();
  }
  function mount(el,S,host){
    clear();
    const g=S.game,field=g.field,me=g.seats.indexOf(S.you),q=sel=>el.querySelector(sel);
    const art=cartography(field,g.info,me),m=match={el,g,host,me,q,field,art,fx:[],cam:{},group:'all',mode:'',key:'',
      pick:new Set(),tab:g.info.opener==='airwing'?'air':'land',last:0,warnAt:0,manual:false};
    m.squads=readSquads(m);
    el.innerHTML=markup(m);
    const cv=m.cv=q('.dr-field');
    home(m);
    const section=q('.dr-main');section.onclick=e=>click(m,e);
    const key=e=>shortcuts(m,e);
    const hidden=()=>{
      if(document.hidden&&alive(m)&&m.g.info.solo)send(m,'pause',{paused:true});
      if(document.hidden)m.reset();
    };
    m.reset=pointer(m);
    document.addEventListener('keydown',key);
    document.addEventListener('visibilitychange',hidden);
    const blur=()=>m.reset();
    window.addEventListener('blur',blur);
    const ro=new ResizeObserver(()=>{
      m.reset();m.dirty=true;
      if(m.f?.tick<2)home(m);
    });
    ro.observe(cv);
    setCleanup(()=>{
      m.reset();
      ro.disconnect();cancelAnimationFrame(m.raf);clearTimeout(m.msgTime);
      document.removeEventListener('keydown',key);
      document.removeEventListener('visibilitychange',hidden);
      window.removeEventListener('blur',blur);
    });
    frame(m,g.battle,true);paint(m,performance.now());
  }


  function finish(el,S,host){
    const g=S.game,me=g.seats.indexOf(S.you),field=g.field,f=g.battle;
    if(match?.g.rid===g.rid)try{sessionStorage.removeItem(squadStore)}catch{}
    if(!field||!f){clear();el.innerHTML=H.renderEndedBanner(g.winner,host);return}
    if(result?.rid===g.rid&&result.cv.isConnected){
      if(result.host!==host){
        result.host=host;
        el.querySelector('.result-line').outerHTML=H.renderEndedBanner(g.winner,host);
      }
      return;
    }
    if(document.querySelector('.dr-modal'))H.closeModal();
    const seen=match?.g.rid===g.rid,art=seen?match.art:cartography(field,g.info,me);
    stopArcade();match=null;
    if(!seen||!f.tick)tape.clear();
    const relay=g.info.mode==='relay',q=sel=>el.querySelector(sel);
    const caption=mapName(field,g.info)+' · '+modes[g.info.mode];
    const ids=g.labels.map((_,i)=>i).sort((i,j)=>Number(f.winner===j)-Number(f.winner===i)||f.side[j][1]-f.side[i][1]||f.side[j][9]-f.side[i][9]);
    el.innerHTML=H.renderEndedBanner(g.winner,host)+`<div class="dr-end">
      <div class="dr-film"><canvas aria-label="战局回放"></canvas><div class="dr-controls"></div>
        <button class="sec" data-dr-camera hidden aria-pressed="false">查看当时视角</button></div>
      <div class="dr-sheet">
        <b>${caption} · ${clock(seconds(f.tick))}</b><p>${esc(g.message||'本局结束')}</p>
        ${ids.map(i=>{
          const [hp,pt,kills,,caps,crates,built,lost]=f.side[i];
          return `<div class="dr-record" style="--unit:${colors[i]}"><b>${f.winner===i?'★ ':''}${esc(g.labels[i])}${me===i?' · 我':''}</b>
            <strong>${relay?pt+' 分':hp+'%'}</strong><span>总部 ${hp}% · 击毁 ${kills??'—'} · 损失 ${lost??'—'}</span>
            <small>生产 ${built??'—'}${relay?' · 占领 '+(caps??'—')+' · 补给 '+(crates??'—'):''}</small></div>`;
        }).join('')}
        <button class="sec" data-dr-print>保存战报</button>
      </div></div>`;
    const cv=q('.dr-film canvas'),camera=q('[data-dr-camera]');
    result={rid:g.rid,host,cv};
    let scene={f},original=false;
    function replay(item){
      scene=item;
      const c=art.fitCanvas(cv);if(!c)return;
      art.draw(c,art.pose(cv.clientWidth,cv.clientHeight,{...(original?item.cam:{}),paper:true}),scene.f,
        {at:scene.f.tick*100,paper:true,burst:scene.f.fx.map(e=>[e,.51]),reduce:reducedMotion.matches});
    }
    replay(scene);
    if(seen&&f.tick)tape.show(q('.dr-controls'),replay);
    if(q('.dr-controls input')){
      camera.hidden=false;
      camera.onclick=()=>{
        original=!original;
        camera.setAttribute('aria-pressed',original);write(camera,original?'切换回全图':'查看当时视角');
        replay(scene);
      };
    }
    const ro=new ResizeObserver(()=>replay(scene));ro.observe(cv);
    setCleanup(()=>ro.disconnect());
    q('[data-dr-print]').onclick=()=>{
      const who=(i,names)=>names?g.labels[i]:['蓝方','红方','绿方','紫方'][i];
      HallPrints.open({key:'drones',accent:colors[me],
        info:n=>({label:caption,frame:clock(seconds(f.tick))+' · '+(f.vis?'战争迷雾':'全图视野'),
          result:f.winner>=0&&f.winner!=null?who(f.winner,n)+' 获胜':g.message,detail:g.message}),
        draw:(c,w,h,n)=>{
          art.draw(c,art.pose(320,320,{z:0,paper:true}),f,{paper:true,reduce:true});
          const {text}=HallPrints;
          ids.forEach((i,j)=>{
            const y=20+j*78,a=f.side[i];
            text(c,who(i,n),337,y,19,810,colors[i],'left',120);
            text(c,(relay?a[1]+' 分':a[0]+'%')+' · 击毁 '+(a[2]??'—'),337,y+28,15,700,'#eef9ff','left',126);
          });
          const a=f.side[me];
          text(c,'我方总部 '+a[0]+'%　生产 '+a[6]+'　采矿 '+a[8],14,360,19,760,colors[me],'left',440);
        }});
    };
  }
  window.GameRenderers.drones={
    cleanup:clear,onReconnect:clear,
    onEvent(e){if(e.type==='battle'&&match&&e.rid===match.g.rid)frame(match,e.frame)},
    render(el,S,host){
      const g=S.game;
      if(g.phase==='lobby'){clear();lobby(el,S,host);return}
      if(g.phase==='ended'){finish(el,S,host);return}
      if(!g.field||!g.battle){el.innerHTML='<div class="av-status">正在绘制战场…</div>';return}
      if(!active(match)||match.g.rid!==g.rid){mount(el,S,host);return}
      const m=match;
      m.g=g;m.host=host;
      if(g.paused)m.reset();
      if(m.f.tick<g.battle.tick)frame(m,g.battle);
      else update(m);
    }
  };
})();
