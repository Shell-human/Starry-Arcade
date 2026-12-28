/* Native room adapter for Mark Clausing's WebRacing, WebTennis and WebSoccer.
 * MIT notices ship with the three engines under /static/packs/sports/.
 */
(() => {
  'use strict';
  const H=window.Hub;
  const esc=H.esc;
  const base='/static/packs/sports/';
  const formations=[['433','4-3-3'],['442','4-4-2'],['352','3-5-2'],['532','5-3-2'],['442diamond','菱形中场']];
  const games={
    webracing:{
      title:'桌面飞车', icon:'🏎️', teams:['红车','蓝车','绿车','黄车'],
      colors:['#ff8177','#7db6ff','#74e68c','#ffdb79'],
      intro:'四车同场，空位由电脑补齐。油门只管加速，转弯要自己打方向。入弯前松油，出弯再加速。',
      rules:[
        ['mode','玩法',[['classic','竞速'],['survival','末位淘汰'],['collect','集星赛']]],
        ['track','赛道',[['breakfast','早餐桌'],['garden','花园小径'],['desk','书桌'],['pool','台球桌'],['neon','霓虹电路'],['studio','彩绘工坊']]],
        ['direction','方向',[['forward','正向'],['reverse','逆向']]],
        ['laps','圈数',[[1,'1 圈'],[3,'3 圈'],[5,'5 圈']]],
      ],
      help:'左手推方向，右手按油门。轻推微调，推到底急转。刹停后继续按可倒车。行驶时打方向才能参与排名。回正停在本段路中，本圈不计最快圈。',
      action:['刹车','油门'], keys:'A / D 或 ← / → 转向　W 或空格加速　S 刹车、倒车　R 回正　C 弯道提示',
    },
    webtennis:{
      title:'街机网球', icon:'🎾', teams:['蓝方','红方'], colors:['#7bb5ff','#ff8a7d'],
      intro:'单人或双人。我方在左就向右打，在下就向上打。白箭头提示接球方向，跑位由自己控制。',
      rules:[
        ['mode','玩法',[['match','对抗赛'],['rally','连拍挑战']]],
        ['court','场地',[['hard','海湾硬地'],['clay','落日红土'],['grass','林荫草地']]],
        ['gamesToWin','赛制',[[1,'一局定胜'],[2,'先赢 2 局'],[3,'先赢 3 局']]],
        ['goal','目标',[[8,'8 拍'],[16,'16 拍'],[24,'24 拍']]]
      ],
      help:'长按发球，或点两次在球到顶时出手。先跑到白圈附近，再按住击球蓄力，拖动方向瞄准。每拍都要重新按键。',
      action:['挑高','击球'], keys:'WASD / 方向键移动与瞄准　空格击球　K 挑高　C 跑位提示',
    },
    websoccer:{
      title:'像素足球', icon:'⚽', teams:['蓝方','红方'], colors:['#7bb5ff','#ff8a7d'],
      intro:'每人带一队，单人可对战电脑。我方在左就向右攻，在下就向上攻。中场换边时镜头跟着本队转。',
      rules:[
        ['mode','玩法',[['classic','常规赛'],['golden','金球赛'],['penalties','点球决胜']]],
        ['stadium','球场',[['day','青柠午后'],['night','蓝调夜场'],['dusk','海滨落霞']]],
        ['halfSeconds','半场',[[30,'30 秒'],[60,'1 分钟'],[120,'2 分钟']]],
        ['limit','时限',[[45,'45 秒'],[60,'1 分钟'],[90,'90 秒']]],
        ['tie','平分',[['draw','平局'],['shoot','点球决胜']]],
        ['blue','蓝方',formations],['red','红方',formations],
        ['offside','越位',[[true,'判罚'],[false,'不判越位']]],
      ],
      help:'带球时轻点短传，按住蓄力，靠近球门时可瞄准射门。直塞把球传到队友身前。防守时可换人、滑铲。',
      action:['换人','传射'], keys:'WASD 移动　空格传射或滑铲　K 直塞或换人　V 视角',
    },
  };
  const difficulty=['difficulty','电脑', [['easy','轻松'],['normal','标准'],['hard','挑战']]];
  const dom=(root,key)=>root.querySelector('[data-sp="'+key+'"]');
  // Keep the source text for language switches without replacing a translated
  // HUD node on every frame.
  const text=(el,val)=>{
    if((window.ArcadeLang?.source?.(el)??el.textContent)!==String(val))el.textContent=val;
  };
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const setPressed=(el,on)=>el.setAttribute('aria-pressed',on?'true':'false');
  function credit(id){
    return '<a class="sp-credit" href="'+base+id+'/LICENSE" target="_blank" rel="noopener">原作 Mark Clausing · MIT 许可</a>';
  }

  function lobby(el,S,host){
    const id=S.game_id, meta=games[id],o=S.game.options;
    // Start fetching the one selected sport while players pick their options.
    load(id).catch(()=>{});
    const rows=meta.rules.filter(([key])=>{
      if(key==='halfSeconds'||key==='tie')return o.mode==='classic';
      if(key==='limit')return o.mode==='golden';
      if(['blue','red','offside'].includes(key))return o.mode!=='penalties';
      if(key==='laps')return o.mode==='classic';
      if(key==='gamesToWin')return o.mode==='match';
      if(key==='goal')return o.mode==='rally';
      return true;
    });
    if(S.players.length<meta.teams.length&&o.mode!=='rally')rows.push(difficulty);
    let html='<div class="sp-options">';
    const changes=[];
    for(const [key,label,items] of rows){
      html+='<div data-field="'+key+'"><strong>'+label+'</strong><div>';
      for(const [value,name] of items){
        const i=changes.push({[key]:value})-1;
        html+='<button class="sec sm" data-choice="'+i+'" aria-pressed="'+(o[key]===value)+'" '+(host?'':'disabled')+'>'+name+'</button>';
      }
      html+='</div></div>';
    }
    if(id==='webracing'){
      html+='<small>'+({classic:'按圈数竞速，首车冲线后还有 '+(2+2*o.laps)+' 秒完赛。',survival:'出发 22 秒后淘汰最后一名，再每 18 秒淘汰一辆。留到最后就获胜。',collect:'60 秒内收集星星，数量相同时领先的车获胜。每颗星经过 8 秒重新出现。'})[o.mode]+'</small>';
      html+='<div class="sp-preview" role="group" aria-label="赛道预览"></div>';
    }
    if(id==='webtennis'){
      html+='<div class="sp-preview" role="group" aria-label="球场预览"></div>';
      if(o.mode==='rally')html+='<small>60 秒内合作连续对拉，合法回球才计数。中断后重新累计，达标双方各得 10 分。单人由电脑发球。</small>';
      else html+='<small>一局先得 4 分且领先 2 分。每次发球限时 12 秒，二发再失误则失分。'+(o.gamesToWin>1?'达到目标局数后需净胜两局，最多加赛至一方先赢 '+(o.gamesToWin+2)+' 局。':'')+'</small>';
    }
    if(id==='websoccer'){
      if(o.mode!=='penalties')html+='<div class="sp-preview" role="group" aria-label="双方阵型预览"></div>';
      if(o.mode==='golden')html+='<small>先进球即胜，到时未分胜负转入点球。计时只算比赛进行的时间。</small>';
      if(o.mode!=='classic'||o.tie==='shoot'){
        html+='<small>点球先各踢 3 轮，平分后再逐轮决胜，最多 8 轮。左右瞄准，按住低射或高射，力度到绿色区松手。守门时选方向后按低扑或高扑。</small>';
      }
    }
    if(o.mode!=='penalties')html+='<small>'+meta.help+'</small>';
    html+=credit(id)+'</div>';
    el.innerHTML=H.renderLobbyPanel(meta.icon+' '+meta.title,meta.intro,html,host,S);
    if(id==='webtennis'){
      const wrap=el.querySelector('.sp-preview');
      load(id).then(([,gfx])=>{
        if(!wrap.isConnected)return;
        const item=gfx.SURFACES[o.court];
        wrap.innerHTML='<canvas width="340" height="206"></canvas><small><b>'+item.name+'</b><br>'+item.note+'</small>';
        gfx.preview(wrap.querySelector('canvas'),o.court);
      }).catch(()=>{});
    }
    if(id==='webracing'){
      const wrap=el.querySelector('.sp-preview');
      load(id).then(([rules,graphics])=>{
        if(!wrap.isConnected||!graphics.preview)return;
        const t=rules.create(o).track;
        wrap.innerHTML='<canvas width="340" height="206"></canvas><small><b>'+esc(t.name)+'</b><br>'+esc(graphics.circuitInfo(t))+'</small>';
        graphics.preview(wrap.querySelector('canvas'),t);
      }).catch(()=>{});
    }
    if(id==='websoccer'&&o.mode!=='penalties'){
      const wrap=el.querySelector('.sp-preview');
      load(id).then(([rules,gfx])=>{
        if(!wrap.isConnected)return;
        const s=rules.create(o);
        wrap.innerHTML='<canvas width="350" height="244"></canvas><small><b>'+gfx.stadiums[o.stadium].label+
          '</b><br>蓝方 '+gfx.shapes[o.blue]+'<br>红方 '+gfx.shapes[o.red]+'</small>';
        gfx.preview(wrap.querySelector('canvas'),s);
      }).catch(()=>{});
    }
    if(host)el.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>H.sendAction('set_options',changes[b.dataset.choice]));
  }
  function clock(seconds){
    return Math.floor(seconds/60)+':'+String(Math.floor(seconds)%60).padStart(2,'0');
  }
  function lap(ticks){
    return (ticks/60).toFixed(2)+' 秒';
  }
  function titleName(g,i,meta){
    return g.seats[i]?.name || '电脑'+(meta.teams.length>2?' · '+meta.teams[i]:'');
  }
  // Only these local, vendored modules are loaded. No secondary Socket,
  // analytics endpoint or third-party high-score service.
  const modules=new Map();
  async function load(id){
    if(!modules.has(id)){
      const root=base+id+'/src/';
      const promise=Promise.all([import(base+'sim.js').then(m=>m.engine(id)),
        import(root+'render/renderer.js'), id==='webracing'?import(root+'assist.js'):null]);
      modules.set(id,promise);
      promise.catch(()=>modules.delete(id));
    }
    return modules.get(id);
  }

  const bits={ArrowUp:1,KeyW:1,ArrowDown:2,KeyS:2,ArrowLeft:4,KeyA:4,
    ArrowRight:8,KeyD:8,Space:16,KeyJ:16,KeyK:32,ShiftLeft:32,ShiftRight:32};
  // Sound, minimum separation (ms), priority within a confirmed wire frame.
  const effects={
    webracing:{
      light:['select',420,1],go:['launch',800,3],wall:['impact',300,1],bump:['impact',300,1],
      token:['coin',140,1],eliminate:['die',440,3],reset:['drop',500,1],
      skid:['skid',850,0],boost:['boost',440,2],lap:['checkpoint',500,3],
      finish:['checkpoint',500,3],fall:['die',750,2],
    },
    webtennis:{
      toss:['launch',180,1],hit:['racket',85,2],bounce:['bounce',140,1],
      net:['impact',270,1],fault:['bad',460,2],
    },
    websoccer:{
      whistle:['whistle',510,2],kick:['kick',120,1],goal:['goal',800,3],
      save:['impact',250,2],slide:['skid',380,0],post:['impact',320,2],tackle:['impact',310,1],
      pkGoal:['goal',700,3],pkSave:['impact',410,3],pkMiss:['bad',510,3],pk_dive:['skid',280,0],
    },
  };
  class Match {
    constructor(el,S) {
      const g=S.game;
      this.el=el; this.id=S.game_id; this.g=g; this.round=g.round;
      this.meta=games[this.id];
      this.race=this.id==='webracing'; this.tennis=this.id==='webtennis';this.soccer=this.id==='websoccer';
      this.seat=g.seats.findIndex(p=>p.id===S.you);
      this.solo=g.seats.length===1; this.abort=new AbortController();
      this.keys=new Set(); this.pointers=new Map(); this.mask=0; this.sent=-1;
      this.waiting=[]; this.lastInput=0; this.lastConfirm=0;
      this.frame=0; this.synced=false; this.lastSync=-Infinity; this.lastFrame=0;
      this.nextSounds=new Map(); this.lastSound=-Infinity; this.pendingSound=null;
      this.anticipate=35;
      if(this.race){
        this.hints=true;
        try{
          localStorage.removeItem('tinycars.assist');
          this.hints=localStorage.getItem('webracing.turnHints')!=='off';
        }catch{}
      }
      if(this.tennis){
        this.guide=true;
        try{this.guide=localStorage.getItem('tennis.hall.guide')!=='off'}catch{}
        this.mask=this.guide?64:0;
      }
      this.whole=false;
      if(this.soccer)try{this.whole=localStorage.getItem('pitch.hall.full')==='1'}catch{}
      this.pad=matchMedia('(pointer:coarse), (max-width:700px)').matches;
      this.setup();
    }
    on(target,event,listener,extra={}){
      target.addEventListener(event,listener,{signal:this.abort.signal,...extra});
    }
    stop(){
      this.abort.abort();
      this.renderer?.dispose?.();
      if(this.race)window.HallSound?.stopMotor?.();
      if(this.raf)cancelAnimationFrame(this.raf);
      this.resizeObserver?.disconnect();
      document.documentElement.classList.remove('sp-focus-open');
    }
    setup(){
      const {el,g,meta}=this;
      const self=this.seat;
      const buttons=meta.action.map((name,i)=>'<button class="sp-action '+(i?'sp-primary':'')+'" data-sp="act'+i+'" type="button">'+name+'</button>').join('');
      const layout=meta.teams.map((_,i)=>{
        const name=esc(titleName(g,i,meta));
        const person=g.seats[i]?'<bdi translate="no">'+name+'</bdi>':this.race?
          '<small class="sp-bot">电脑 · </small>'+meta.teams[i]:name;
        return '<div class="sp-runner '+(self===i?'sp-self':'')+'" style="--paint:'+meta.colors[i]+'"><i></i>'+
            '<span>'+person+(self===i?'<small class="sp-me">（我）</small>':'')+'</span><b data-sp="score'+i+'">–</b></div>';
      }).join('');
      el.innerHTML='<section class="sport sp-'+this.id+'" data-pads="'+this.pad+'">'+
        '<div class="sp-menu"><strong data-sp="mine" style="--paint:'+meta.colors[self]+'">'+meta.teams[self]+'</strong>'+
        '<b data-sp="status">正在入场</b><div>'+
        (this.tennis?'<button class="sm sec" data-sp="guide">跑位</button>':'')+
        (this.soccer?'<button class="sm sec" data-sp="camera" aria-label="切换全场或跟随视角">全场</button>':'')+
        (this.solo?'<button class="sm sec" data-sp="pause">暂停</button>':'')+
        '<button class="sm sec" data-sp="pad" title="显示或隐藏触控区">按键</button>'+
        '<button class="sm sec" data-sp="focus">放大</button></div></div>'+
        '<div class="sp-board" data-sp="board"><canvas tabindex="0" data-sp="canvas" aria-label="'+meta.title+'赛场"></canvas>'+
        '<div class="sp-blocker" data-sp="block"><strong data-sp="blockText">准备赛场…</strong><button class="sm teal" data-sp="retry" hidden>重新加载</button></div>'+
        '</div>'+(this.race?'<div class="sp-race-tools"><button class="sm sec" data-sp="mode">提示</button><span data-sp="raceTime"></span><button class="sm sec" data-sp="straight" title="回到当前路段中央并停车（R）">回正</button></div>':'')+
        '<div class="sp-score">'+layout+'</div>'+
        '<div data-sp="tip" class="sp-tip"></div>'+
        '<div class="sp-pads"><div class="sp-stick" role="group" data-sp="stick" aria-label="'+(this.race?'左右转向':'移动摇杆')+'，也可用方向键"><i></i><b></b></div>'+
        '<div class="sp-acts">'+buttons+'</div></div><div class="sp-keys">'+meta.keys+'</div></section>';
      this.root=el.firstElementChild;
      this.cv=dom(el,'canvas');
      this.items={};
      el.querySelectorAll('[data-sp]').forEach(b=>this.items[b.dataset.sp]=b);
      const u=this.items;
      if(this.race){
        this.turnHints(false);
        this.on(u.mode,'click',()=>this.watching?this.followCar(-1):this.turnHints(true));
        this.on(u.straight,'click',()=>this.watching?this.followCar(1):this.resetCar());
        u.act0.setAttribute('aria-label','刹车，刹停后继续按住可倒车');
        u.stick.setAttribute('aria-label','向左或向右推，轻推微调，松开回中');
      }
      setPressed(u.pad,this.pad);
      if(this.soccer){
        this.fieldMode(false);
        this.on(u.camera,'click',()=>this.fieldMode(true));
      }
      if(this.tennis){
        this.tennisAid(false);
        this.on(u.guide,'click',()=>this.tennisAid(true));
      }
      this.on(u.pad,'click',()=>{
        if(this.watching){this.followCar(0);return;}
        this.release();this.pad=!this.pad;
        this.root.dataset.pads=String(this.pad);setPressed(u.pad,this.pad);
      });
      this.on(u.focus,'click',()=>this.expand(!this.expanded));
      if(this.solo)this.on(u.pause,'click',()=>this.pause(!this.g.paused));
      this.on(u.retry,'click',()=>location.reload());
      this.on(u.block,'click',()=>{if(this.g.paused)this.pause(false)});
      const landscape=matchMedia('(orientation:landscape) and (max-height:540px)');
      const focusLayout=()=>{
        if(this.pad&&landscape.matches&&!this.expanded)this.expand(true,true);
        else if(!landscape.matches&&this.autoFocus)this.expand(false);
      };
      focusLayout();
      if(landscape.addEventListener)this.on(landscape,'change',focusLayout);
      this.bindInput();
      this.resizeObserver=new ResizeObserver(()=>this.resize());
      this.resizeObserver.observe(u.board);
      this.on(window,'starry-language',()=>{this.dirty=true;this.resize()});
      this.start().catch(error=>{
        if(this.abort.signal.aborted)return;
        console.error('赛场加载失败',error);
        this.block('赛场加载失败');u.retry.hidden=false;
      });
    }
    async start(){
      const [rules,graphics,notes]=await load(this.id);
      if(this.abort.signal.aborted)return;
      this.rules=rules;this.graphics=graphics;this.notes=notes;
      this.state=rules.create(this.g.params);
      this.renderer=new graphics.Renderer(this.cv);
      this.film=new SportReplay.Film(this);
      this.resize();
      this.synced=this.g.frame===0;
      this.lastFrame=performance.now();
      this.send(true);
      if(!this.synced)this.sync();
      const tick=now=>{
        if(this.abort.signal.aborted)return;
        this.raf=requestAnimationFrame(tick);
        if(!this.g.paused && now-this.lastFrame>850 && this.synced)this.synced=false;
        if(!this.synced)this.sync();
        if(this.directPoint && !this.g.paused && now-(this.movedAt||0)>26){
          this.movedAt=now;this.followPointer?.(this.directPoint);
        }
        if(this.spotTap&&!this.g.paused)this.readInput();
        if(now-this.lastInput>(this.race?200:450))this.send(true);
        this.draw(now);
      };
      this.raf=requestAnimationFrame(tick);
    }
    resize(){
      const rect=this.items.board.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      let w=Math.round(rect.width*Math.min(window.devicePixelRatio||1,2));
      if(this.tennis) w=clamp(w,550,1160);
      else if(!this.race) w=clamp(Math.round(rect.width*1.35),540,1050);
      else w=clamp(w,580,1580);
      const h=Math.round(rect.height*w/rect.width);
      if(this.cv.width!==w || this.cv.height!==h){
        this.cv.width=w;this.cv.height=h;this.dirty=true;
      }
    }
    expand(on,automatic=false){
      if(this.state)this.release();
      this.autoFocus=automatic;
      this.expanded=on;
      this.root.classList.toggle('sp-focus',on);
      document.documentElement.classList.toggle('sp-focus-open',on);
      text(this.items.focus,on?'收起':'放大');
      this.resize();
    }
    fieldMode(change){
      if(change){
        if(this.state?.shoot)return;
        this.whole=!this.whole;this.dirty=true;
        try{localStorage.setItem('pitch.hall.full',this.whole?'1':'0')}catch{}
        H.sfx('select');
      }
      const b=this.items.camera;
      text(b,this.whole?'跟随':'全场');setPressed(b,this.whole);
      b.setAttribute('aria-label','切换到'+(this.whole?'跟随视角':'全场视角'));
    }
    tennisAid(change){
      if(change){
        this.guide=!this.guide;
        try{localStorage.setItem('tennis.hall.guide',this.guide?'on':'off')}catch{}
        H.sfx('select');this.readInput();
      }
      const b=this.items.guide;
      setPressed(b,this.guide);
      text(b,'跑位');
      b.title=this.guide?'白箭头提示跑位，点击关闭':'点击显示跑位箭头';
      b.setAttribute('aria-label',b.title);
      if(change){this.levelUntil=performance.now()+2200;this.levelTip=b.title}
    }
    turnHints(change){
      if(change){
        this.hints=!this.hints;
        try{localStorage.setItem('webracing.turnHints',this.hints?'on':'off')}catch{}
        H.sfx('select');
        this.levelTip=this.hints?'显示弯道提示，方向由你掌握':'已关闭弯道提示';
        this.levelUntil=performance.now()+1600;this.dirty=true;
      }
      const u=this.items.mode;
      setPressed(u,this.hints);
      u.title=(this.hints?'关闭':'开启')+'弯道提示（C）';
      u.setAttribute('aria-label','弯道提示');
    }
    followCar(step){
      const cars=this.state.cars.filter(c=>!c.outAt);
      if(!cars.length)return;
      const from=cars.findIndex(c=>c.index===this.focusSeat);
      this.lockedSeat=step?cars[(Math.max(0,from)+step+cars.length)%cars.length].index:null;
      this.dirty=true;
    }
    raceSeat(){
      // Enter spectator mode only after confirmed elimination. Prediction
      // must never take the controls away on an unconfirmed last-place tie.
      const cars=this.state.cars;
      if(!cars[this.seat]?.outAt)return this.seat;
      if(!this.watching){
        this.release();
        this.watching=true;
        this.root.classList.add('sp-watching');
        const {mode,straight,pad}=this.items;
        text(pad,'领跑');pad.title='跟随领跑者';pad.setAttribute('aria-label',pad.title);
        text(mode,'上一辆');text(straight,'下一辆');
        mode.removeAttribute('aria-pressed');
        mode.title='上一辆赛车';mode.setAttribute('aria-label',mode.title);
        straight.title='下一辆赛车';straight.disabled=false;
        text(this.root.querySelector('.sp-keys'),'← / → 切换车辆　R 跟随领跑者');
      }
      if(cars[this.lockedSeat]?.outAt)this.lockedSeat=null;
      this.focusSeat=this.lockedSeat??cars.find(c=>c.place===1&&!c.outAt)?.index??this.seat;
      return this.focusSeat;
    }
    resetCar(){
      if(this.g.paused||!this.state||!['race','finish'].includes(this.state.phase)||this.items.straight.disabled)return;
      this.mask=3;this.send();
      this.readInput();
    }
    pause(value){
      if(!this.solo||value===this.g.paused)return;
      this.release();
      H.sendAction('sport_pause',{round:this.round,paused:value});
    }
    block(label){
      const u=this.items;
      u.block.hidden=!label;
      if(label)text(u.blockText,label);
    }
    update(g){
      const prior=this.g.paused;
      this.g=g;
      if(g.paused){
        this.release();this.future=null;this.waiting.length=0;
        if(this.race)window.HallSound?.stopMotor?.();
      }
      if(prior&&!g.paused){this.lastFrame=performance.now();this.send(true)}
      if(this.solo)text(this.items.pause,g.paused?'继续':'暂停');
      this.dirty=true;
    }
    send(force=false){
      if(!this.state || this.seat<0)return;
      if(!force&&this.sent===this.mask)return;
      if(this.sent!==this.mask){
        this.sent=this.mask;
        this.waiting.push([this.mask,performance.now()]);
        if(this.waiting.length>15)this.waiting.shift();
      }
      this.lastInput=performance.now();
      H.sendRaw({type:'sport_input',round:this.round,mask:this.mask});
    }
    sync(){
      const now=performance.now();
      if(now-this.lastSync<775)return;
      this.lastSync=now;
      H.sendRaw({type:'sport_sync',round:this.round});
    }
    event(event){
      if(this.race && event.type==='bump'&&!RoomUI.reduced()&&(event.seat===this.seat||event.other===this.seat))this.renderer.knock(event.hard||75);
      if(this.race && event.seat!=null && event.seat!==this.seat && event.other!==this.seat)return;
      let sound=effects[this.id][event.type];
      if(this.tennis && event.type==='point')sound=[event.winner===this.seat?'good':'bad',450,3];
      if(this.tennis&&event.type==='valid'&&event.goal)sound=['checkpoint',650,3];
      if(sound && (!this.pendingSound||sound[2]>this.pendingSound[2]))this.pendingSound=sound;
    }
    playFrameSound(){
      if(!this.pendingSound||document.hidden)return;
      const [type,gap,priority]=this.pendingSound;
      const now=performance.now();
      if(now<(this.nextSounds.get(type)||0) || (priority<2&&now-this.lastSound<70))return;
      this.lastSound=now;
      this.nextSounds.set(type,now+gap);
      H.sfx(type);
    }
    frameIn(m){
      if(!this.state||m.round!==this.round)return;
      if(m.type==='sport_sync'){
        if(m.n<this.frame)return;
        this.state=this.rules.create(this.g.params);
        if(m.state)Object.assign(this.state,m.state);
        for(const bits of m.cmd)this.rules.advance(this.state,bits);
        this.frame=m.n;this.synced=true;
        this.film.reset(this.state,this.frame);
        this.waiting.length=0;this.sent=-1;this.send(true);
      } else if(m.type==='sport_frame'){
        if(m.n<=this.frame || !this.synced)return;
        const offset=this.frame-(m.n-m.cmd.length);
        if(offset<0){ this.synced=false; this.sync();return; }
        // Prediction and checkpoint recovery are silent. Coalesce a delayed
        // batch into one event and only emit after simulation checks succeed.
        this.pendingSound=null;
        for(let i=offset;i<m.cmd.length;i++){
          const events=[];
          this.rules.advance(this.state,m.cmd[i],2,e=>{events.push(e);this.event(e)});
          this.frame++;
          this.film.append(this.state,this.frame,m.cmd[i],events);
        }
        if(m.hash!=null && this.rules.hash(this.state)!==m.hash){
          this.synced=false;
          this.sync();
          return;
        }
        this.playFrameSound();
      }else return;
      this.lastFrame=performance.now();
      this.lastCmd=m.cmd.at(-1)??this.lastCmd??0;
      const mine=((this.lastCmd>>>(this.seat*6))&63)|(!this.soccer&&(this.lastCmd&(1<<(28+this.seat)))?64:0);
      const ack=this.waiting.findIndex(([mask])=>mask===mine);
      if(ack>=0) {
        const ms=this.lastFrame-this.waiting[ack][1];
        if(ms>0&&ms<450)this.anticipate=this.anticipate*.68+ms*.32;
        this.waiting.splice(0,ack+1);
      }
      this.future=null;
      this.dirty=true;
    }
    forecast(now){
      // Predict only the next fraction of a second. The canonical state above
      // is never mutated by prediction or rendering and is verified every second.
      if(!this.frame||this.g.paused||!this.synced)return this.state;
      const ticks=clamp(Math.floor((now-this.lastFrame+Math.max(0,this.anticipate-22))*0.06),0,13);
      if(!ticks)return this.state;
      if(!this.future){
        const {track,...data}=this.state;
        this.future=typeof structuredClone==='function'?structuredClone(data):JSON.parse(JSON.stringify(data));
        if(track)this.future.track=track;
        this.predicted=0;
      }
      const shift=this.seat*6;
      while(this.predicted<ticks){
        const aid=this.soccer?0:1<<(28+this.seat);
        let local=((this.lastCmd>>>shift)&63)|(this.lastCmd&aid?64:0);
        const instant=now-(ticks-this.predicted-1)*16.67;
        for(const [mask,t] of this.waiting)if(t<=instant)local=mask;
        const cmd=(this.lastCmd & ~((63<<shift)|aid)) | ((local&63)<<shift) | (local&64?aid:0);
        this.rules.advance(this.future,cmd,1);
        this.predicted++;
      }
      return this.future;
    }
    draw(now){
      if(this.lastDraw && now-this.lastDraw<13 && !this.dirty)return;
      this.lastDraw=now;
      const waiting=!this.synced || !this.frame;
      this.block(this.g.paused?'已暂停 · 点此继续':waiting?(this.frame?'正在同步…':'等待选手入场…'):'');
      if(this.g.paused && !this.dirty)return;
      this.dirty=false;
      const s=this.forecast(now);
      const before=this.renderer.wide,dir=this.renderer.angle,pk=this.renderer.pk;
      const view=this.race?this.raceSeat():this.seat;
      this.renderer.draw(s,{seat:view,watching:this.watching,reduced:RoomUI.reduced(),hints:this.hints,full:this.whole,spot:this.spotTap?.x});
      if(this.soccer&&(pk!==this.renderer.pk||dir!==this.renderer.angle||before!==this.renderer.wide)||this.tennis&&before!==this.renderer.wide)this.readInput();
      const u=this.items,i=this.seat;
      let title,help;
      if(this.race){
        const mine=s.cars[i],collect=s.config.mode==='collect',survival=s.config.mode==='survival';
        const current=Math.min(s.config.laps,Math.max(1,mine.lap));
        const remaining=survival?s.cars.filter(c=>!c.outAt).length:4;
        const due=Math.max(0,Math.ceil(((collect?s.finishAt:s.cutAt)-s.tick)/60));
        title=collect?'集星 '+clock(Math.min(60,due)):survival?'淘汰 '+Math.min(22,due)+'s':
          s.phase==='finish'?'冲线 '+Math.ceil(s.phaseTimer/60)+'s':'第 '+current+' / '+s.config.laps+' 圈';
        s.cars.forEach((car,j)=>{
          const item=u['score'+j],card=item.parentNode;
          const waitingEntry=car.entered===false&&s.tick>=11*60;
          text(item,car.outAt?'淘汰':waitingEntry?'待转向':collect?car.stars+' ★':'第 '+car.place);
          if(card.style.order!==String(car.place))card.style.order=car.place;
          card.classList.toggle('sp-out',!!car.outAt);
          card.classList.toggle('sp-following',!!this.watching&&j===view);
          card.classList.toggle('sp-cut',survival&&!car.outAt&&s.phase==='race'&&car.place===remaining&&due<=5);
        });
        const demand=this.hints?this.notes.roadDemand(s,view):0;
        const direction=!this.hints?'':demand<-.25?'← 左弯　':demand>.25?'右弯 →　':'↑ 直道　';
        const timer=s.phase==='countdown'?'准备发车':lap(Math.max(0,s.tick-mine.lapStart));
        const viewed=s.cars[view],speed=Math.hypot(viewed.vx,viewed.vy);
        const live=s.phase!=='countdown'&&s.phase!=='over'&&!viewed.finished&&viewed.mode==='run'&&!this.g.paused&&!waiting;
        if(live&&!document.hidden)HallSound.engine(clamp(speed/350,0,1),viewed.boost>0,viewed.surface!=='road');
        else HallSound.stopMotor();
        if(this.watching){
          text(u.mine,'观战 · '+this.meta.teams[view]);
          if(u.mine.style.getPropertyValue('--paint')!==this.meta.colors[view])u.mine.style.setProperty('--paint',this.meta.colors[view]);
          if(this.autoLeader!==(this.lockedSeat==null)){
            this.autoLeader=this.lockedSeat==null;setPressed(u.pad,this.autoLeader);
          }
          text(u.raceTime,this.autoLeader?'跟随领跑者':'锁定'+this.meta.teams[view]);
        }else{
          text(u.raceTime,s.track.name+(s.config.reverse?' · 逆向':'')+(collect?'　'+mine.stars+' ★':survival?'　剩余 '+remaining+' 辆':'　'+(mine.best?'最佳 '+lap(mine.best):timer)));
          const cool=Math.max(0,Math.ceil((mine.resetAt-s.tick)/60));
          u.straight.disabled=!live||cool>0;text(u.straight,cool?cool+'s':'回正');
        }
        help=this.watching?direction+'观战 · 还剩 '+remaining+' 辆赛车':
          mine.finished?'已冲线 · 第 '+mine.place+' 名':
          mine.awaitRelease?'已停车 · 松开踏板后再起步':mine.mode!=='run'?'回到赛道中…':
          now<this.levelUntil?this.levelTip:
          survival&&s.phase==='race'&&mine.place===remaining&&due<=5?'暂居末位 · '+due+' 秒内超过前车':
          s.phase==='countdown'?(this.pad?'左手转向 · 右手按油门':'按住 W 起步 · A / D 转向'):
          this.notes.wrongWay(s,view)?'逆行中 · 调头或点回正':
          mine.entered===false&&s.tick>6*60?'行驶中打方向，才能参与排名':
          mine.braking&&mine.vx*Math.cos(mine.angle)+mine.vy*Math.sin(mine.angle)<-3?'倒车中 · 松开刹车减速':
          direction+(mine.boost?'涡轮加速':mine.slip>.25?'跟车尾流':mine.surface==='slick'?'湿滑路面':collect?'靠近星星收集':survival?'末位将被淘汰':'入弯松油，出弯加速');
      }else if(this.tennis){
        const me=s.players[i],practice=s.config.mode==='rally';
        const mine=s.phase==='serve'&&s.server===i;
        title=practice?'连拍 '+s.rally.current+' · '+clock(Math.max(0,Math.ceil((s.config.duration-s.rally.elapsed)/60))):
          s.phase==='serve'?(s.server===i?'我方':'对方')+(s.serveNumber===2?'二发':'发球')+' '+Math.ceil(s.serveLeft/60)+'s':
          s.phase==='point'?(s.pointWinner===-1?'发球失误':s.pointWinner===i?'我方得分':'对方得分'):
          s.phase==='over'?'终场':'回合 '+s.rallyLength;
        for(let j=0;j<2;j++)text(u['score'+j],practice?s.rally.valid[j]+' 拍':s.games[j]+' 局 · '+this.graphics.pointLabel(s,j));
        const secondTap=mine&&me.tossing&&!(me.prevMask&48);
        text(u.act1,mine&&!me.tossing?'发球':secondTap?'再按':'击球');
        u.act1.classList.toggle('sp-prime',this.renderer.atApex||this.renderer.inReach);
        const accept=s.phase==='rally'&&s.lastHitter!==i;
        help=now<this.levelUntil?this.levelTip:
          s.phase==='point'?(practice?'连拍 '+s.rally.current+' · 继续挑战':s.message):
          mine?(secondTap?(RoomUI.reduced()?'到顶点时再按一次':'白点到金色区再按一次'):me.tossing?'按住至顶点自动发出':me.prevMask&48&&!me.queued?'松开按键后重新发球':'长按发球，或轻点两次'):
          s.phase==='rally'&&s.shot?.i===i&&s.shot.serve&&s.shot.power>.96&&s.tick-s.shot.tick<40?'完美发球':
          this.renderer.inReach&&!me.charging?'击球区内 · 按击球或挑高':
          me.charging?(me.lob?'挑高蓄力':'击球蓄力')+' · 方向瞄准':
          accept?(me.prevMask&48?'松开按键后重新击球':this.guide?'跑向白圈 · 站稳后按住击球':'黄色虚圈为落点 · 先跑位再蓄力'):
          (this.renderer.wide?'我方在左 →':'我方在下 ↑')+'　'+(this.guide?'白箭头提示接球方向':'手动跑位 · 可按住场地');
      }else{
        const team=s.teams[i],own=s.ball.owner?.team===i;
        u.camera.hidden=!!s.shoot;
        if(s.shoot){
          const pk=s.shoot,kick=pk.team===i,round=1+Math.floor(pk.turn/2);
          const seconds=s.phase==='pk_aim'?' '+Math.ceil(s.phaseTimer/60)+'s':'';
          title=(round>3?'加踢 '+(round-3):'第 '+round+' 轮')+seconds;
          text(u.act1,kick?'低射':'低扑');text(u.act0,kick?'高射':'高扑');
          text(u.mine,this.meta.teams[i]+' · '+(kick?'主罚':'守门'));
          for(let j=0;j<2;j++)text(u['score'+j],'点球 '+pk.made[j]);
          const ready=s.phase==='pk_aim'||s.phase==='pk_flight';
          const locked=!kick&&ready&&(!!pk.lock||!!pk.dive);
          this.root.classList.toggle('sp-recovering',locked);
          for(const b of [u.act0,u.act1])b.classList.toggle('sp-prime',kick&&s.phase==='pk_aim'&&this.renderer.strike==='sweet'&&(b===u.act0)===pk.high);
          help=s.phase==='pk_result'?['点球决胜 · ','点球加赛 · '][+(round>3)]+({goal:'进球',save:'扑救成功',out:'射偏',time:'超时'})[pk.outcome]:
            s.phase==='pk_aim'&&(kick?!pk.charge&&(pk.kickerMask&48):!pk.dive&&(pk.keeperMask&48))?'松开按键后重新按下':
            !kick?(locked?pk.dive?'扑救中':'正在起身':'左右移动 · 看准时机选高扑或低扑'):
            s.phase==='pk_flight'?(pk.high?'高射':'低射')+' · 已出脚':
            this.renderer.strike==='high'?'力度过大 · 高出横梁':
            this.renderer.strike==='wide'?'靠近球柱 · 可能射偏':
            this.renderer.strike==='sweet'?'现在松手 · 准度最佳':
            this.renderer.strike==='strong'?'力度过大 · 散布变宽':
            this.pad?'轻点瞄准 · 力度到绿色区松手':'左右瞄准 · 力度到绿色区松手';
          text(this.root.querySelector('.sp-keys'),kick?'A / D 瞄准　空格低射　K 高射':'A / D 移动　空格低扑　K 高扑');
        }else{
          const hint=this.renderer.hint;
          const charging=team.players[team.controlled]?.charging;
          title=(s.config.mode==='golden'?'金球 ':s.half===1?'上半场 ':'下半场 ')+clock(Math.max(0,Math.ceil((s.config.halfTicks-s.halfTick)/60)));
          text(u.mine,this.meta.teams[i]);
          for(let j=0;j<2;j++)text(u['score'+j],s.score[j]+' 球');
          text(u.act1,own?(hint?.shot?'射门':'传射'):'滑铲');text(u.act0,own?'直塞':'换人');
          const dir=this.renderer.wide?'向右 →':'向上 ↑';
          const action=own?(charging?(hint?.shot?'松开射门':'松开传球'):hint?.receiver!=null?'传给 '+(hint.receiver+1)+' 号 · 按住蓄力':'轻点传球 · 按住射门'):
            '移动追球 · 靠近后滑铲';
          help=this.renderer.keeperTime!=null?'门将持球 · '+this.renderer.keeperTime.toFixed(1)+' 秒后自动开球':dir+'　'+(s.message||action);
        }
      }
      text(u.status,title);
      text(u.tip,help);
      if(this.cv.dataset.frame!==String(this.frame))this.cv.dataset.frame=this.frame;
      if(this.cv.dataset.phase!==s.phase)this.cv.dataset.phase=s.phase;
    }
    bindInput(){
      const {stick,act0,act1}=this.items;
      this.on(window,'keydown',e=>{
        if(e.metaKey||e.altKey||e.ctrlKey||e.isComposing)return;
        if(e.target.closest?.('textarea,input,select,[contenteditable=true]')||document.querySelector('#modal-root > *'))return;
        if(e.code==='Escape'&&this.expanded){this.expand(false);return;}
        if(e.code==='KeyP'&&this.solo){e.preventDefault();if(!e.repeat)this.pause(!this.g.paused);return;}
        if(this.watching){
          const step={ArrowLeft:-1,KeyA:-1,ArrowRight:1,KeyD:1,KeyR:0}[e.code];
          if(step!=null){e.preventDefault();if(!e.repeat)this.followCar(step)}
          return;
        }
        if(this.race&&['KeyC','KeyR'].includes(e.code)){e.preventDefault();if(!e.repeat){if(e.code==='KeyC')this.turnHints(true);else this.resetCar()}return}
        if(this.soccer&&e.code==='KeyV'){e.preventDefault();if(!e.repeat)this.fieldMode(true);return}
        if(this.tennis&&e.code==='KeyC'){e.preventDefault();if(!e.repeat)this.tennisAid(true);return}
        if(!bits[e.code])return;
        e.preventDefault();
        if(!e.repeat&&!this.g.paused){this.keys.add(e.code);this.readInput();}
      });
      this.on(window,'keyup',e=>{if(this.keys.delete(e.code))this.readInput();});
      const interrupt=()=>this.release();
      this.on(window,'blur',interrupt);
      this.on(window,'offline',interrupt);
      this.on(window,'orientationchange',interrupt);
      const orientation=matchMedia('(orientation:landscape)');
      if(orientation.addEventListener)this.on(orientation,'change',interrupt);
      const modals=document.querySelector('#modal-root');
      if(modals){
        const observer=new MutationObserver(()=>{
          if(modals.firstElementChild)interrupt();
        });
        observer.observe(modals,{childList:true});
        this.abort.signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
      }
      this.on(document,'visibilitychange',()=>{
        if(document.hidden){this.release();if(this.solo && this.frame>0)this.pause(true);}
        else {this.send(true);if(!this.synced)this.sync();}
      });
      const stickMove=e=>{
        if(this.joyId!==e.pointerId)return;
        const r=stick.getBoundingClientRect(),sz=this.race?r.width/2-22:r.width*.34;
        let x=(e.clientX-r.left-r.width/2)/sz;
        let y=this.race?0:(e.clientY-r.top-r.height/2)/sz;
        const length=Math.max(1,Math.hypot(x,y));
        x/=length;y/=length;
        stick.lastElementChild.style.transform='translate('+x*sz+'px,'+y*sz+'px)';
        const mask=this.race?this.turnMask(x):(x<-.30?4:x>.30?8:0) | (y<-.30?1:y>.30?2:0);
        this.pointers.set(e.pointerId,mask);
        this.readInput();
      };
      this.on(stick,'pointermove',stickMove);
      for(const [b,mask] of [[act0,32],[act1,16],[stick,0]]){
        this.on(b,'contextmenu',e=>e.preventDefault());
        this.on(b,'pointerdown',e=>{
          if(e.button!==0||this.g.paused||this.watching||(!mask&&this.joyId!=null))return;
          e.preventDefault();b.setPointerCapture(e.pointerId);
          b.classList.add('sp-down');
          if(!mask){this.joyId=e.pointerId;stickMove(e);}
          else {this.pointers.set(e.pointerId,mask);this.readInput();}
        });
        const end=e=>{
          if(!this.pointers.delete(e.pointerId))return;
          if(this.joyId===e.pointerId){
            this.joyId=null;
            stick.lastElementChild.style.transform='';
          }
          if(!mask||![...this.pointers].some(([id,value])=>id!==this.directId&&value===mask))b.classList.remove('sp-down');
          this.readInput();
        };
        for(const ev of ['pointerup','pointercancel','lostpointercapture'])this.on(b,ev,end);
      }
      const direct=this.followPointer=e=>{
        if(e.pointerId!==this.directId || this.g.paused)return;
        this.directPoint={pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY};
        if(!this.state||!this.frame||!this.renderer)return;
        const rect=this.cv.getBoundingClientRect();
        const x=(e.clientX-rect.left)/rect.width, y=(e.clientY-rect.top)/rect.height;
        let mask=0;
        if(this.race){
          mask=16|this.turnMask((x-.5)*2,.18,.48);
        }else if(this.soccer&&this.state.shoot){
          const pk=this.state.shoot,playing=pk.team===this.seat;
          const goal=this.graphics.spotTarget(this.cv,x,playing);
          const point=playing?pk.aim:pk.hand,start=this.directStart;
          if(start&&Math.hypot(start.x-e.clientX,start.y-e.clientY)>10)this.directStart=null;
          if(this.directStart&&this.state.phase==='pk_aim'){
            start.goal={...goal,turn:pk.turn,at:start.at,origin:start.goal?.origin??point};
          }
          const delta=goal.x-point;
          mask=delta<-.053?4:delta>.053?8:0;
        }else{
          const t=this.state.teams?.[this.seat];
          const me=t?t.players[t.controlled]:this.state.players[this.seat];
          if(me){
            const spot=this.renderer.toScreen(me.x,me.y);
            const dx=(x-spot.x/this.cv.width)*rect.width,dy=(y-spot.y/this.cv.height)*rect.height;
            const stop=this.tennis?9:11;
            const span=Math.max(stop,Math.hypot(dx,dy)*.29);
            mask=(dx<-span?4:dx>span?8:0)|(dy<-span?1:dy>span?2:0);
          }
        }
        this.pointers.set(e.pointerId,mask);this.readInput();
      };
      this.on(this.cv,'pointerdown',e=>{
        if(this.g.paused||this.watching||this.directId!=null||e.button!==0)return;
        this.spotTap=null;
        this.directStart={x:e.clientX,y:e.clientY,at:performance.now()};
        e.preventDefault();this.cv.setPointerCapture(e.pointerId);this.directId=e.pointerId;direct(e);
      });
      this.on(this.cv,'pointermove',direct);
      for(const ev of ['pointerup','pointercancel','lostpointercapture'])this.on(this.cv,ev,e=>{
        if(e.pointerId!==this.directId)return;
        if(e.type==='pointerup'&&this.directStart?.goal&&performance.now()-this.directStart.at<225){
          this.spotTap={...this.directStart.goal,until:performance.now()+1350};
        }
        this.directId=this.directPoint=this.directStart=null;
        this.pointers.delete(e.pointerId);this.readInput();
      });
    }
    tapDirection(tap,point){
      // A wire frame is two ticks of fixed-speed motion. Schedule the key-up
      // before the round trip completes, then only correct after confirmation.
      const now=performance.now();
      if(tap.settle){
        if(this.waiting.length||now<tap.settle)return 0;
        tap.origin=point;tap.at=now;tap.settle=0;
      }
      const delta=tap.x-tap.origin,unit=tap.step*2;
      if(Math.abs(delta)<=unit*.72){this.spotTap=null;return 0;}
      const duration=Math.round(Math.abs(delta)/unit)*1000/30;
      if(now-tap.at>=duration-6||Math.abs(tap.x-point)<=unit*.68){
        tap.settle=now+Math.max(55,this.anticipate*.75);
        return 0;
      }
      return delta<0?4:8;
    }
    turnMask(x,dead=.16,full=.62){
      if(Math.abs(x)<dead)return 0;
      return (x<0?4:8)|(Math.abs(x)<full&&this.g.params.manual===2?64:0);
    }
    readInput(){
      if(!this.state||this.g.paused||this.watching)return;
      let val=0;
      for(const code of this.keys)val|=bits[code]||0;
      const keyboard=val;
      for(const mask of this.pointers.values())val|=mask;
      if(this.race){
        const turn=(val&12)===12?0:val&12;
        const half=turn&&!(keyboard&12)?val&64:0;
        val=turn|half|(val&17?16:0)|(val&34?32:0);
        this.root.dataset.turn=turn?(turn===4?'left':'right'):'center';
        this.root.dataset.lock=half?'half':turn?'full':'none';
      }
      if(this.soccer){
        // A quick tap only sends normal directional input. The referee still
        // owns every position, including the keeper's lock and dive.
        const tap=this.spotTap,pk=this.state.shoot;
        if(tap){
          const kick=this.seat===pk?.team;
          if(this.state.phase!=='pk_aim'||pk?.turn!==tap.turn||performance.now()>tap.until||
            (val&12)||(!kick&&(pk.dive||pk.lock||(val&48))))this.spotTap=null;
          else val|=this.tapDirection(tap,kick?pk.aim:pk.hand);
        }
        val=this.renderer?.controls(val)??val;
      }
      if(this.tennis)val=(this.renderer?.controls(val)??val)|(val&32?16:0)|(this.guide?64:0);
      this.mask=val;
      this.send();
    }
    release(){
      this.keys.clear();this.pointers.clear();
      this.joyId=this.directId=this.directPoint=this.directStart=this.spotTap=null;
      if(this.race){this.root.dataset.turn='center';this.root.dataset.lock='none'}
      this.items.stick.lastElementChild.style.transform='';
      this.root.querySelectorAll('.sp-down').forEach(b=>b.classList.remove('sp-down'));
      this.mask=this.tennis&&this.guide?64:0;this.send();
    }
  }

  let running=null, review=null,finishTimer=0;
  const stop=()=>{
    clearTimeout(finishTimer);finishTimer=0;
    clearTimeout(review?.retry);
    running?.stop();running=null;
    review?.desk?.stop();review=null;
  };
  function result(el,S,host){
    const g=S.game,round=g.round;
    if(review?.round===round&&review.el===el){
      if(host!==review.host){
        review.host=host;
        const b=el.querySelector('.result-line');if(b)b.outerHTML=H.renderEndedBanner(g.winner,host);
      }
      return;
    }
    const m=running?.round===round?running:null;
    let film=m?.film;
    if(film&&g.result?.last)film.seal(g.result);
    function recover(failed){
      const a=review;
      const alive=()=>a===review&&a?.round===round&&el.isConnected;
      if(!alive())return;
      const retry=()=>{a.receive=null;if(alive())failed()};
      clearTimeout(a.retry);a.retry=setTimeout(retry,7000);
      a.receive=async packet=>{
        if(!alive()||packet.round!==round)return;
        a.receive=null;clearTimeout(a.retry);
        try{
          const [rules,graphics]=await load(S.game_id);
          const me=g.seats.findIndex(c=>c.id===S.you);
          const next=await SportReplay.Film.recover(S.game_id,g,me,rules,graphics,packet.runs,alive);
          if(!alive())return;
          if(!next){retry();return}
          film=next;
          a.desk?.stop();draw(a);
        }catch{retry()}
      };
      H.sendRaw({type:'sport_replay',round});
    }
    function draw(a){
      a.desk=SportReplay.report({el,S,host:a.host,film:g.result?.last?film:null,meta:games[S.game_id],credit:credit(S.game_id),recover});
    }
    const make=()=>{
      const a=review;
      if(!a||a.round!==round||!el.isConnected)return;
      m?.stop();running=null;finishTimer=0;
      draw(a);
      m?.announce?.();
    };
    review={round,el,host};
    if(m?.announce&&g.result?.last){
      const state={...g.result.last,track:m.state.track};
      m.release();m.abort.abort();cancelAnimationFrame(m.raf);
      if(m.race)window.HallSound?.stopMotor?.();
      m.renderer.draw(state,{seat:m.seat,reduced:RoomUI.reduced(),hints:m.hints});
      m.items.tip.textContent=g.winner?.name||'本场结束';
      if(m.tennis&&state.events.some(e=>e.type==='point'))H.sfx('score');
      finishTimer=setTimeout(make,RoomUI.reduced()?120:620);
    }else make();
  }
  const renderer={
    cleanup:stop,onReconnect:stop,
    waitForResult(S,announce){
      if(running?.film&&running.round===S.game.round&&S.game.result?.last&&running.root.isConnected){
        running.announce=announce;return true;
      }
      return false;
    },
    onEvent:m=>m.type==='sport_replay'?review?.receive?.(m):running?.frameIn(m),
    render(el,S,host){
      const g=S.game;
      if(g.phase==='lobby'){stop();lobby(el,S,host);return}
      if(g.phase==='ended'){result(el,S,host);return}
      if(running?.round!==g.round||!running?.root.isConnected){
        stop();running=new Match(el,S);
      }else running.update(g);
    }
  };
  for(const key of Object.keys(games))window.GameRenderers[key]=renderer;
})();
