/* Cue room interface. Coordinates, projection and animation are in pool_table.
   The server owns the table, legal contacts, turn clock, rolls and points. */
(()=>{
  'use strict';
  const {H,esc,cue,editing,reducedMotion,setCleanup,stopArcade}=ArcadeKit;
  const P=PoolTable;
  const labels={short:'三球抢二',eight:'美式八球',nine:'九球',snooker:'六红斯诺克',practice:'单人练习'};
  const instructions={
    short:'先打进两球获胜。犯规时进的球算给对方。',
    eight:'第一颗合法进球决定花色。先清完本方球，再单独打进黑八。提前打进黑八或进黑八时犯规会输。',
    nine:'先碰台面上号码最小的球。合法组合击球也能赢，犯规打进的 9 号会复位。',
    snooker:'红球 1 分，彩球按黄、绿、棕、蓝、粉、黑依次计 2 到 7 分。每进红球可打一杆彩球，彩球入袋后复位。最后一红一彩结束后按分值从低到高清台。犯规对方至少得 4 分。最后黑球结算时平分就加赛。',
    practice:'自由清台。可以移动白球、尝试推荐球路或撤回上一杆。反复点「看球路」可比较最多三种打法。提示只预估几何方向，实际结果还会受到旋转、力度和碰撞摩擦的影响。'
  };
  const drills={rack:'全桌',straight:'三球入门',line:'一字阵',rail:'贴库练习'};
  const aids={full:'完整辅助',short:'短线',off:'无辅助'};
  const snames=['黄','绿','棕','蓝','粉','黑'];
  const levels={easy:'入门',club:'标准',pro:'挑战'};
  const sceneKeys=Object.keys(P.palettes);
  const center=()=>[0,0];
  const spinName=([x,y])=>{
    const height=y>.055?'高杆':y<-.055?'低杆':'';
    const side=x>.055?'右塞':x<-.055?'左塞':'';
    return height+side||'中杆';
  };
  const degrees=a=>((a*180/Math.PI+360)%360).toFixed(1)+'°';
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const tape=[];
  let room,reviewStop,palette='pine';
  try{
    const v=localStorage.getItem('pool.palette');
    if(sceneKeys.includes(v))palette=v;
  }catch{}
  const role=(g,i)=>g.group[i]===1?'全色':g.group[i]===2?'花色':'';
  const isSnook=g=>g.options.rules==='snooker';
  const practice=g=>g.options.rules==='practice';
  const ballName=(n,g)=>!n?'白球':isSnook(g)?(n<=15?'红':snames[n-16])+'球':n+' 号';
  const text=(el,t)=>{if(el&&(window.ArcadeLang?.source?.(el)??el.textContent)!==String(t))el.textContent=t};
  const playerTurn=m=>m.g.phase==='playing'&&m.g.turn===m.me&&!m.g.moving;
  const ready=m=>playerTurn(m)&&m.wait<performance.now()&&m.active();
  function objective(g){
    if(!g.allowed.length)return '清台';
    if(g.allowed.length===1)return ballName(g.allowed[0],g);
    if(isSnook(g))return g.allowed[0]<16?'红球':'任意彩球';
    return role(g,g.turn)||(g.options.rules==='eight'?'任一花色':'任意球');
  }
  function describe(g){
    const opts=g.options;
    if(practice(g))return instructions.practice;
    const foul=isSnook(g)?'红或彩首碰正确时，无需额外碰库。':
      '未进球时，合法首碰后至少有一球要碰库。'+(opts.fouls==='place'?'犯规后对方可重新摆一次白球。':'白球落袋自动复位。');
    return instructions[opts.rules]+foul+(opts.clock?'每杆 '+opts.clock+' 秒，连续两次未出杆判负。':'')+'最多 120 杆，届时按比分结算。';
  }
  function lobby(el,S,host){
    const g=S.game,o=g.options;
    const options=[['rules','球局',labels]];
    if(practice(g))options.push(['drill','球位',drills]);
    else{
      if(!isSnook(g))options.push(['fouls','犯规',{auto:'自动复位',place:'自由球'}]);
      options.push(['clock','限时',{0:'不限',30:'30 秒',60:'60 秒'}]);
    }
    options.push(['guide','瞄准',aids]);
    if(!practice(g)&&(S.players.length===1||S.players.some(p=>p.is_ai)))options.push(['level','电脑',levels]);
    const rows=options.map(([k,t,values])=>`<div class="pq-select pq-${k}"><b>${t}</b><div>${
      Object.entries(values).map(([v,name])=>{
        const disabled=!host||v==='practice'&&S.players.length!==1;
        return `<button type="button" class="sec sm" data-pq="${k}" data-value="${v}"
          aria-pressed="${String(o[k])===v}" ${disabled?'disabled':''}>${name}</button>`;
      }).join('')}</div></div>`).join('');
    const help=practice(g)?'只有一人时可练球。朋友加入后会切到三球抢二。':S.players.length===1?'单人开局会自动安排电脑陪练。':'';
    el.innerHTML=H.renderLobbyPanel(S.game_name,instructions[o.rules]+help,`<div class="pq-choose">${rows}</div>`,host,S);
    for(const b of el.querySelectorAll('[data-pq]'))b.onclick=()=>{
      const {pq:key,value}=b.dataset;
      H.sendAction('set_options',{[key]:typeof o[key]==='number'?+value:value});
    };
  }
  function options(m){
    const g=m.g;
    const controls=`<h3>${labels[g.options.rules]}</h3><p>${describe(g)}</p>
      <h4>操作</h4><p>俯视时点按或拖动球桌瞄准，在标尺上横滑精调。球杆视角横拖转向。
      点白球圆盘选择高低杆或左右塞，中心复位。键盘用左右键微调，上下键调力度，V 切视角，空格出杆。W、S 调高低杆，A、D 调左右塞，X 复位。</p>
      <p>摆白球时可用方向键移球，空格确认，Esc 取消。按住 Shift 可精调方向或球位。${practice(g)?'按 T 轮换练习球路，切换视角时仍会显示当前建议。':''}</p>
      ${g.options.guide==='full'?'<p>黄线预估目标球方向，浅蓝点线显示白球偏转方向。第一颗碰球不合法时辅助线变红。借库只预测一次反弹，旋转和力度可能改变落点。</p>':''}
      <h4>台呢颜色</h4>
      <div class="pq-scenes">${sceneKeys.map(k=>`<button class="sec" type="button" data-scene="${k}" aria-pressed="${palette===k}">
        <i style="background:${P.palettes[k][1]}"></i>${P.palettes[k][0]}</button>`).join('')}</div>
      <div class="pq-confirm"><button type="button" data-resign class="sec" ${g.moving?'disabled':''}>${practice(g)?'结束练习':'认输'}</button>
      <button type="button" class="teal" data-to-game>返回球桌</button></div>`;
    const d=RoomUI.open('pq-rules-panel','球局选项',controls);
    for(const b of d.querySelectorAll('[data-scene]'))b.onclick=()=>{
      palette=b.dataset.scene;
      try{localStorage.setItem('pool.palette',palette)}catch{}
      for(const x of d.querySelectorAll('[data-scene]'))x.setAttribute('aria-pressed',String(b===x));
      m.dirty=true;
    };
    d.querySelector('[data-to-game]').onclick=()=>H.closeModal();
    const resign=d.querySelector('[data-resign]');
    resign.onclick=()=>{
      if(!resign.dataset.again){resign.dataset.again='1';resign.textContent=practice(g)?'确认结束':'确认认输';return}
      H.closeModal();
      if(m.active()&&m.g.rid===g.rid&&!m.g.moving)H.sendAction('resign',{rid:g.rid,serial:m.g.serial});
    };
  }
  function side(g,i){
    if(!g.seats[i])return `<div class="pq-player single">${drills[g.options.drill]}</div>`;
    const r=role(g,i);
    return `<div class="pq-player ${g.turn===i&&g.phase==='playing'?'on':''}">
      <i></i><bdi>${esc(g.labels[i])}</bdi>${r?`<span>${r}</span>`:''}<strong>${g.scores[i]}</strong>
      </div>`;
  }
  function advice(m){
    const {tip,g,q}=m,show=tip&&!m.placing&&playerTurn(m);
    const last=q('.pq-last');
    last.classList.toggle('pq-coaching',!!show);
    if(show){
      const n=m.tips.length;
      const route=tip.pocket?(tip.pocket[0]===420?'腰袋':'角袋'):'首碰';
      text(last,(n>1?(m.tipIndex+1)+'/'+n+' · ':'')+tip.number+' 号 · '+route+' · 建议 '+Math.round(tip.power*100)+'%');
    }else text(last,g.message);
    if(practice(g))text(q('[data-pq-tip]'),show&&m.tips.length>1?'换球路':'看球路');
  }
  function hud(m){
    const {g,q}=m;
    const h=side(g,0)+`<span>第 ${g.shots+1} 杆</span>`+side(g,1);
    if(h!==m.hud){q('.pq-players').innerHTML=h;m.hud=h}
    const play=playerTurn(m);
    text(q('[data-cam]'),m.cam?'俯视':'球杆视角');
    q('[data-cam]').disabled=m.placing;
    q('[data-pq-replay]').disabled=!tape.length||g.moving;
    for(const node of m.el.querySelectorAll('.pq-micro button,.cue-set input'))node.disabled=!play||m.placing;
    const p=q('[data-pq-place]');
    p.hidden=!practice(g)&&!g.hand;
    p.disabled=!play;text(p,m.placing?'取消摆球':'摆白球');
    if(practice(g)){
      q('[data-pq-tip]').disabled=!play||m.placing||!m.tips.length;
      q('[data-pq-undo]').disabled=!play||!g.undo||m.placing;
    }
    q('.pq-train').hidden=!practice(g)&&!g.hand;
    q('.pq-train span').hidden=practice(g);
    text(q('.pq-train span'),play?'自由球 · 可直接打':'对手可重新摆球');
    q('.cue-set input').value=Math.round(m.power*100);
    text(q('.cue-set label b'),Math.round(m.power*100)+'%');
    q('[data-hit]').disabled=!ready(m)||m.placing&&(!m.ghost||!P.valid(g.balls,...m.ghost));
    text(q('[data-hit]'),m.placing?'放好':g.moving?'走球中':'击球');
    const s=play?'你出杆':g.moving?'走球中':'对方出杆';
    text(q('.pq-task b'),m.placing?'摆放白球':s);
    text(q('.pq-task strong'),m.placing?'点选空位':'先碰 '+objective(g));
    if(!g.deadline){
      text(q('.pq-phase'),g.options.clock&&!practice(g)?'':labels[g.options.rules]);
      q('.pq-phase').classList.remove('urgent');
    }
    advice(m);
    P.spin(q('.cue-set canvas'),m.spin);
  }
  function reset(m){
    m.angle=m.g.aim?.angle||0;m.spin=center();m.placing=false;m.ghost=null;
    const g=m.g;
    m.tips=practice(g)&&g.phase==='playing'?(g.aim.tips||[g.aim.tip]).filter(t=>
      t&&P.analyze(g.balls,t.angle,g.allowed)?.ball===t.number):[];
    m.dirty=true;m.wait=0;m.tip=null;m.tipIndex=-1;m.targetText=null;
    m.release?.();
  }
  function prepare(m,g){
    const before=m.g;
    m.g=g;
    if(!before||before.serial!==g.serial){
      const prev=m.motion;
      if(prev&&prev.serial!==g.serial){
        if(tape.at(-1)?.serial!==prev.serial){
          tape.push({...prev,shot:g.shots,outcome:g.log.at(-1)});if(tape.length>5)tape.shift();
        }
        m.motion=null;
      }
      if(before&&before.shots>g.shots){
        const removed=tape.pop();
        if(removed){
          reset(m);m.angle=removed.angle;m.power=removed.power;m.spin=removed.offset.slice();
        }else reset(m);
      }else reset(m);
      m.stamp=null;
    }
    if(g.moving&&!before?.moving){m.release?.();m.dirty=true}
    const raw=g.motion;
    if(raw&&raw.serial!==m.motion?.serial){
      m.motion=P.expand(raw);m.dirty=true;
      m.played=Math.max(-1,(H.now()-raw.at-100)*raw.fps/1000);
      m.struck=m.played>4||document.hidden;
    }
    hud(m);
  }
  function fire(m){
    if(!ready(m))return;
    const {g}=m;
    const args={rid:g.rid,serial:g.serial};
    if(m.placing){
      if(!m.ghost||!P.valid(g.balls,...m.ghost))return;
      H.sendAction('pool_place',{...args,x:m.ghost[0],y:m.ghost[1]});
    }else H.sendAction('strike',{...args,power:m.power,angle:wrap(m.angle),sx:m.spin[0],sy:m.spin[1]});
    m.wait=performance.now()+1400;
    hud(m);
  }

  function controls(m){
    const {q,cv}=m;
    const pad=q('.cue-set canvas'),tune=q('.pq-ruler');
    let held=0,at=0,pointer=null,lensTill=0,spinTill=0;
    const set=a=>{
      m.angle=wrap(a);m.dirty=true;
      if(m.tip){m.tip=null;advice(m)}
    };
    const lens=()=>{lensTill=performance.now()+490};
    const spinNotice=q('.pq-spin-note');
    const spin=(x,y)=>{
      const scale=Math.max(1,Math.hypot(x,y)/.45);
      m.spin=[x/scale,y/scale];m.dirty=true;
      P.spin(pad,m.spin);P.spin(spinNotice.querySelector('canvas'),m.spin);
      text(spinNotice.querySelector('b'),spinName(m.spin));
      if(spinNotice.hidden){
        spinNotice.hidden=false;
        const base=q('.pq-ctrl').getBoundingClientRect(),pos=pad.getBoundingClientRect();
        spinNotice.style.top=Math.max(6-base.top,pos.top-base.top-spinNotice.offsetHeight-8)+'px';
        spinNotice.style.left=P.clamp(pos.left-base.left,0,base.width-spinNotice.offsetWidth)+'px';
      }
      spinTill=performance.now()+690;
    };
    function release(){
      const p=pointer;pointer=null;
      if(p?.el.hasPointerCapture(p.id))p.el.releasePointerCapture(p.id);
      lensTill=held=0;m.zoom=false;m.dirty=true;
      if(!p||p.el!==pad){spinNotice.hidden=true;spinTill=0}
    }
    function cancel(){
      const p=pointer;release();spinNotice.hidden=true;spinTill=0;
      if(!p||!ready(m)||p.serial!==m.g.serial)return;
      m.angle=p.a;m.ghost=p.ghost;m.spin=p.spin;m.tip=p.tip;hud(m);
    }
    function bind(el,drag,onStart,allow=()=>true){
      el.onpointerdown=e=>{
        if(!e.isPrimary||pointer){cancel();return}
        if(!ready(m)||e.button!==0||!allow())return;
        pointer={el,id:e.pointerId,x:e.clientX,y:e.clientY,a:m.angle,serial:m.g.serial,spin:m.spin,ghost:m.ghost,tip:m.tip};
        el.setPointerCapture(e.pointerId);onStart?.(e);drag(e,pointer);
      };
      el.onpointermove=e=>{if(pointer?.id===e.pointerId)drag(e,pointer)};
      el.onpointercancel=el.onlostpointercapture=e=>{
        if(pointer?.id===e.pointerId)cancel();
      };
      el.onpointerup=e=>{
        if(pointer?.id!==e.pointerId)return;
        drag(e,pointer);release();
        if(el===tune||el===cv&&m.placing)lens();
      };
    }
    bind(cv,(e,p)=>{
      const [x,y]=P.world(cv,e,m.tall);
      if(m.placing){
        m.ghost=[P.clamp(x,10,830),P.clamp(y,10,410)];m.dirty=true;lens();hud(m);return;
      }
      if(m.cam){set(p.a+(e.clientX-p.x)*.0048);return}
      const [,cx,cy]=P.object(m.g.balls,0);
      if(Math.hypot(y-cy,x-cx)>5)set(Math.atan2(y-cy,x-cx));
      if(e.pointerType!=='mouse')lens();
    });
    bind(tune,(e,p)=>{
      set(p.a+(e.clientX-p.x)*.00041);
      lens();
    },null,()=>!m.placing);
    bind(pad,e=>{
      const b=pad.getBoundingClientRect();
      const u=(e.clientX-b.left)/b.width-.5,v=.5-(e.clientY-b.top)/b.height;
      const l=Math.hypot(u,v);
      const f=Math.min(1.29,.45/Math.max(.001,l));
      if(l<.064)spin(0,0);
      else spin(u*f,v*f);
    },null,()=>!m.placing);
    const press=n=>{
      if(!ready(m)||m.placing)return;
      held=n;at=performance.now();set(m.angle+.00145*n);lens();
    };
    for(const [name,n] of [['left',-1],['right',1]]){
      const b=q('[data-'+name+']');
      b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);press(n)};
      b.onlostpointercapture=b.onpointerup=b.onpointercancel=()=>{held=0};
      b.onclick=e=>{if(!e.detail){press(n);held=0}};
    }
    function cam(){
      if(m.placing)return;
      m.cam=!m.cam;m.dirty=true;hud(m);release();cue('flip');
    }
    q('[data-cam]').onclick=cam;
    q('[data-guide]').onclick=()=>{release();options(m)};
    q('[data-hit]').onclick=()=>fire(m);
    q('[data-pq-replay]').onclick=()=>{release();review(m.g)};
    q('[data-pq-place]').onclick=()=>{
      if(!ready(m))return;
      m.cam=false;m.placing=!m.placing;m.ghost=null;release();hud(m);
    };
    if(practice(m.g)){
      q('[data-pq-undo]').onclick=()=>{
        if(!ready(m)||!m.g.undo)return;
        H.sendAction('pool_undo',{rid:m.g.rid,serial:m.g.serial});
      };
      q('[data-pq-tip]').onclick=()=>{
        const tips=m.tips;
        if(!ready(m)||m.placing||!tips[0])return;
        release();
        m.tipIndex=(m.tipIndex+1)%tips.length;
        const tip=tips[m.tipIndex];
        set(tip.angle);m.power=tip.power;m.spin=center();m.tip=tip;
        hud(m);cue('click');
      };
    }
    const slider=q('.cue-set input');
    // A pointer adjustment ends on the table. Keep Tab navigation and
    // keyboard range steps native when the player chose them deliberately.
    m.stage.addEventListener('click',e=>{
      if(e.detail&&e.target.closest('button,input[type=range]'))cv.focus({preventScroll:true});
    },true);
    slider.onpointerup=slider.onpointercancel=()=>{
      if(document.activeElement===slider)cv.focus({preventScroll:true});
    };
    slider.oninput=()=>{m.power=+slider.value/100;m.dirty=true;text(q('.cue-set label b'),slider.value+'%')};
    const spins={KeyW:[0,1],KeyA:[-1,0],KeyS:[0,-1],KeyD:[1,0],KeyX:[0,0]};
    const arrows={ArrowUp:[0,-1],ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1]};
    function key(e){
      const fromPower=document.activeElement===slider&&['KeyV','KeyT','Space',...Object.keys(spins)].includes(e.code)
        &&!e.isComposing&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!document.querySelector('#modal-root .modal-bg');
      if((!fromPower&&editing(e))||!m.active()||!ready(m)||pointer)return;
      if(e.code==='Space'&&document.activeElement?.matches('button'))return;
      if(m.placing&&arrows[e.code]){
        e.preventDefault();
        cv.focus({preventScroll:true});
        const [a,b]=arrows[e.code],[dx,dy]=m.tall?[-b,a]:[a,b],step=e.shiftKey?1:7;
        const [x,y]=m.ghost||P.object(m.g.balls,0).slice(1);
        m.ghost=[P.clamp(x+dx*step,10,830),P.clamp(y+dy*step,10,410)];
        m.dirty=true;lens();hud(m);return;
      }
      if(!m.placing&&spins[e.code]){
        e.preventDefault();
        const [dx,dy]=spins[e.code],delta=e.shiftKey?.015:.075;
        if(dx||dy)spin(m.spin[0]+dx*delta,m.spin[1]+dy*delta);else spin(0,0);
        return;
      }
      if(e.code==='KeyT'&&practice(m.g)&&!m.placing){
        e.preventDefault();if(!e.repeat)q('[data-pq-tip]').click();return;
      }
      if(!['KeyV','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Escape'].includes(e.code))return;
      if(e.code==='Escape'&&!m.placing)return;
      e.preventDefault();
      if(e.code==='ArrowUp'||e.code==='ArrowDown'){
        m.power=P.clamp((Math.round(m.power*100)+(e.code==='ArrowUp'?1:-1))*.01,.05,1);
        hud(m);m.dirty=true;return;
      }
      if(e.repeat)return;
      if(e.code==='Space')fire(m);
      if(e.code==='KeyV')cam();
      if(e.code==='ArrowLeft')press(e.shiftKey?-.2:-1);
      if(e.code==='ArrowRight')press(e.shiftKey?.2:1);
      if(e.code==='Escape')q('[data-pq-place]').click();
    }
    const up=e=>{if(e.code==='ArrowLeft'||e.code==='ArrowRight')held=0};
    document.addEventListener('visibilitychange',cancel);
    window.addEventListener('blur',cancel);
    window.addEventListener('resize',cancel);
    window.addEventListener('keydown',key);window.addEventListener('keyup',up);
    m.release=release;
    m.update=(t,dt)=>{
      if(spinTill&&t>spinTill&&pointer?.el!==pad){spinTill=0;spinNotice.hidden=true}
      if(held&&ready(m)&&t-at>180){
        set(m.angle+held*dt*(t-at>910?.146:.048));lens();
      }
      const zoom=!m.cam&&(t<lensTill||!!pointer&&(pointer.el===tune||pointer.el===cv)&&lensTill>0);
      if(m.zoom!==zoom){m.zoom=zoom;m.dirty=true}
    };
    m.dispose=()=>{
      release();cancelAnimationFrame(m.raf);
      document.removeEventListener('visibilitychange',cancel);
      window.removeEventListener('blur',cancel);
      window.removeEventListener('resize',cancel);
      window.removeEventListener('keydown',key);window.removeEventListener('keyup',up);
    };
  }
  function tick(m,t){
    if(!m.active())return;
    const {q,g,cv,motion}=m;
    const dt=P.clamp((t-m.prev)/1000,0,.05);
    m.update(t,dt);m.prev=t;
    const tall=!m.cam&&m.stage.clientWidth<608&&innerHeight>innerWidth;
    if(m.tall!==tall){
      m.tall=tall;m.dirty=true;
      cv.classList.toggle('upright',tall);
      m.stage.classList.toggle('pq-tall',tall);
    }
    if(m.dirty||innerHeight!==m.vh||innerWidth!==m.vw){
      m.vh=innerHeight;m.vw=innerWidth;m.dirty=true;
      const space=innerHeight-(q('.pq-train').hidden?350:412);
      const crop=m.cam&&innerWidth<611&&innerHeight>innerWidth
          ?Math.ceil(P.clamp(m.stage.clientWidth*540/Math.max(space,120),576,960)):null;
      if(crop!==m.crop){
        m.crop=crop;
        cv.style.aspectRatio=crop?crop+'/540':'';
      }
    }
    if(m.wait&&m.wait<t){m.wait=0;hud(m)}
    if(g.deadline&&g.phase==='playing'){
      const seconds=Math.max(0,Math.ceil((g.deadline-H.now())/1000));
      if(m.stamp!==seconds){
        text(q('.pq-phase'),seconds+' 秒');
        q('.pq-phase').classList.toggle('urgent',seconds<=7);
        if(playerTurn(m)&&seconds>0&&seconds<=5)cue('turn',550);
        m.stamp=seconds;
      }
    }
    if(m.dirty||motion){
      let pieces=g.balls,flash=[],step=0,show=playerTurn(m),angle=m.angle,recoil=0;
      if(motion){
        const ms=H.now()-motion.at;
        const sample=P.sample(motion,ms);
        pieces=sample.pieces;flash=reducedMotion.matches?[]:sample.flash;step=sample.k;angle=motion.angle;
        if(ms>=0&&!m.struck){
          if(ms<240)cue('cue');
          m.struck=true;
        }
        if(ms<0){show=true;recoil=(10+motion.power*25)*P.clamp((90+ms)/90)}
        if(ms>=0){
          for(const ev of motion.events){
            if(ev.pos>step)break;
            if(ev.pos<=m.played||step-ev.pos>4)continue;
            if(ev.k==='rail'){if(ev.force>36)cue('cushion',128)}
            else cue(ev.k,ev.k==='pocket'?114:90);
          }
          m.played=step;
        }
      }
      const level=practice(g)&&m.tip?'full':g.options.guide;
      const guide=show&&!motion&&!m.placing&&level!=='off';
      const aim=guide?P.analyze(g.balls,m.angle,g.allowed,level):null;
      if(aim&&m.tip?.pocket&&aim.ball===m.tip.number)aim.suggested=m.tip.pocket;
      P.draw(cv,{pieces,angle,origin:g.balls,snooker:isSnook(g),palette,tall,cam:m.cam,crop:m.crop,aim,show,
        power:motion?.power??m.power,ghost:m.ghost,flash,step,recoil,lens:m.zoom&&!motion});
      const badge=q('.pq-contact');
      let tag=m.placing?(m.ghost?P.valid(g.balls,...m.ghost)?'可放':'太近':'选位置'):!guide?g.moving?'走球':degrees(m.angle):
          aim.pocket?'白球落袋':aim.ball?ballName(aim.ball,g):degrees(m.angle);
      if(aim?.bad&&aim.ball)tag='误碰 '+tag;
      if(m.targetText!==tag||m.bad!==!!aim?.bad){
        text(badge,tag);m.targetText=tag;m.bad=!!aim?.bad;
        badge.classList.toggle('urgent',m.bad);
        badge.style.setProperty('--ball',aim?.ball?P.tint(aim.ball,isSnook(g)):'transparent');
      }
      q('.pq-ruler').style.setProperty('--roll',(angle*1900%18).toFixed(1)+'px');
      m.dirty=false;
    }
    m.raf=requestAnimationFrame(t0=>tick(m,t0));
  }
  function mount(el,S,h){
    stopArcade();tape.length=0;
    const g=S.game,me=g.seats.indexOf(S.you);
    el.innerHTML=`<div class="pq-match">
      <div class="pq-players"></div>
      <div class="cue-wrap"><canvas class="game-cv" tabindex="-1" width="1920" height="1080" aria-label="俯视点击球桌瞄准，或切换球杆视角横向拖动"></canvas></div>
      <div class="pq-ctrl">
        <div class="pq-task"><b></b><strong></strong><span class="pq-phase"></span></div>
        <div class="pq-micro">
          <button class="sec" type="button" data-left aria-label="向左微调">−</button>
          <div class="pq-ruler" role="group" aria-label="横向滑动精调"><i></i><span class="pq-contact"></span></div>
          <button class="sec" type="button" data-right aria-label="向右微调">＋</button>
        </div>
        <div class="cue-set">
          <canvas width="192" height="192" aria-label="拖动设置白球击球点，点中心重置"></canvas>
          <label>力度 <b>69%</b><input type="range" aria-label="力度" min="5" max="100" value="69"></label>
          <button class="gold" type="button" data-hit>击球</button>
        </div>
        <div class="pq-spin-note" hidden role="status"><canvas width="192" height="192" aria-hidden="true"></canvas><b></b></div>
        <div class="pq-train" hidden>
          <button type="button" class="sec" data-pq-place>摆白球</button>
          ${practice(g)?'<button type="button" class="sec" data-pq-tip>看球路</button><button type="button" class="sec" data-pq-undo>重打</button>':''}
          <span hidden>自由球</span>
        </div>
        <div class="cue-tools">
          <button class="sec" type="button" data-cam>球杆视角</button>
          <button class="sec" type="button" data-pq-replay>回放</button>
          <button class="sec" type="button" data-guide>球局选项</button>
        </div>
        <p class="pq-last" role="status"></p>
      </div>
      <div class="pq-keys">拖动球桌瞄准，横滑标尺微调　·　白球圆盘调旋转　·　V 切视角　·　空格出杆</div>
    </div>`;
    document.activeElement?.blur?.();
    const q=s=>el.querySelector(s);
    const m=room={q,el,me,h,stage:q('.pq-match'),cv:q('.cue-wrap canvas'),prev:performance.now(),power:.69,cam:false,
      active:()=>room===m&&m.cv.isConnected};
    prepare(m,g);controls(m);tick(m,performance.now());
    setCleanup(()=>{m.dispose();if(room===m)room=null});
  }

  function review(g){
    const list=tape.slice();
    if(!list.length)return;
    let raf=0,then=0,item,cursor=0,slow=false,cam=false;
    const html=`<h3>逐杆回看</h3>
      <div class="pq-steps">${list.map((s,i)=>`<button type="button" class="sec" data-index="${i}">第 ${s.shot} 杆</button>`).join('')}</div>
      <canvas class="pq-film" width="1920" height="1080"></canvas>
      <div class="ax-replay"><button type="button" class="sec" data-play>回放</button>
        <input type="range" min="0" max="100" step="1" value="0" aria-label="回看位置">
        <button type="button" class="sec" data-rate aria-pressed="false">1×</button>
        <button type="button" class="sec" data-cam>球杆视角</button></div>
      <div class="pq-review-meta"><canvas width="148" height="148"></canvas><div><b></b><p></p></div></div>
      ${g.deadline?'<div class="pq-alert">回看时出杆时钟继续倒数</div>':''}`;
    const d=RoomUI.open('pq-review','逐杆回看',html,()=>{cancelAnimationFrame(raf);reviewStop=null});
    reviewStop=()=>{if(d.isConnected)H.closeModal()};
    const q=s=>d.querySelector(s);
    const slider=q('input'),button=q('[data-play]'),rate=q('[data-rate]'),eye=q('[data-cam]');
    function display(){
      const s=P.sample(item,cursor);
      slider.value=String(Math.ceil(cursor));
      P.draw(q('.pq-film'),{...s,origin:item.frames[0],angle:item.angle,power:item.power,
        cam,snooker:isSnook(g),palette,show:cursor===0,step:s.k});
    }
    const stop=()=>{
      cancelAnimationFrame(raf);raf=0;
      text(button,cursor>0&&cursor<item.total?'继续':'回放');
    };
    function animate(t){
      if(document.hidden||!d.isConnected){stop();return}
      cursor=Math.min(item.total,cursor+(t-then)*(slow?.5:1));then=t;
      display();
      if(cursor>=item.total){stop();return}
      raf=requestAnimationFrame(animate);
    }
    function select(i){
      item=list[i];cursor=0;stop();
      slider.max=String(Math.ceil(item.total));
      for(const b of d.querySelectorAll('[data-index]'))b.setAttribute('aria-pressed',String(i===+b.dataset.index));
      const info=item.outcome;
      text(q('.pq-review-meta b'),g.labels[item.seat]+' · 力度 '+Math.round(item.power*100)+'% · '+degrees(item.angle));
      const impact=info?.first>0?'首碰 '+ballName(info.first,g):'未碰到球';
      text(q('.pq-review-meta p'),impact+' · '+(info?.message||'本杆结束'));
      P.spin(q('.pq-review-meta canvas'),item.offset);display();
    }
    for(const b of d.querySelectorAll('[data-index]'))b.onclick=()=>select(+b.dataset.index);
    button.onclick=()=>{
      if(raf){stop();return}
      if(cursor>=item.total)cursor=0;
      then=performance.now();text(button,'暂停');raf=requestAnimationFrame(animate);
    };
    slider.oninput=()=>{cursor=Math.min(item.total,+slider.value);stop();display()};
    rate.onclick=()=>{
      slow=!slow;text(rate,slow?'½×':'1×');rate.setAttribute('aria-pressed',String(slow));
    };
    eye.onclick=()=>{cam=!cam;text(eye,cam?'俯视':'球杆视角');display()};
    select(list.length-1);
  }
  function poster(g,me){
    const {text,open,block}=HallPrints;
    const name=(names,i)=>names?g.labels[i]:i===me?'我':'对手';
    const last=tape.at(-1);
    open({key:'billiards',accent:'#ffdc96',info:names=>({
      frame:labels[g.options.rules],label:P.palettes[palette][0]+' · '+g.shots+' 杆',
      result:g.winner?.cancelled?'本局不计分':practice(g)?(names?g.labels[me]+' · ':'')+g.message:g.winner?.id?name(names,g.seats.indexOf(g.winner.id))+' 获胜':'平分',
      detail:'进袋 '+g.stats[me].pots+' 球 · 犯规 '+g.stats[me].fouls+' 次 · 最佳连杆 '+g.stats[me].best+(isSnook(g)?' 分':' 球')
    }),draw(c,w,h,names){
      const cv=document.createElement('canvas');
      const pieces=last?.frames[0]||g.balls;
      P.draw(cv,{pieces,snooker:isSnook(g),palette,angle:last?.angle||0,power:last?.power||0,show:!!last});
      c.drawImage(cv,0,0,w,w*.5625);
      const line=practice(g)?67:53;
      g.seats.forEach((pid,i)=>{
        const y=272+i*60;
        block(c,8,y,448,line,10,pid===g.winner?.id?'#2b4146':'#192940');
        text(c,name(names,i),24,y+line/2,18,720,'#fff','left',146);
        text(c,g.stats[i].shots+' 杆 · '+g.stats[i].pots+' 进袋',178,y+line/2,16,580,'#a7d8db','left',160);
        text(c,g.scores[i]+' 分',438,y+line/2,22,800,'#ffdc96','right',92);
      });
      if(practice(g))text(c,drills[g.options.drill]+' · '+g.stats[me].best+' 球连进',w/2,370,16,650,'#9bdacc','center');
    }});
  }
  function finish(el,S,h){
    const g=S.game,me=g.seats.indexOf(S.you),key=g.rid+String(h);
    if(el.querySelector('.pq-end')?.dataset.key===key)return;
    if(room?.g.rid===g.rid)prepare(room,g);
    else if(!el.querySelector('.pq-end'))tape.length=0;
    stopArcade();
    reviewStop?.();
    if(document.querySelector('.pq-rules-panel'))H.closeModal();
    el.innerHTML=`<div class="pq-end" data-key="${key}">
      ${H.renderEndedBanner(g.winner,h)}
      <div class="pq-end-lines"><div class="pq-final"><canvas width="1920" height="1080"></canvas></div>
      <div><h3>${labels[g.options.rules]} · ${g.shots} 杆</h3>
      <p>${esc(g.message)}</p>
      ${g.seats.map((pid,i)=>`<div class="pq-stat ${pid===S.you?'self':''}"><div><bdi>${esc(g.labels[i])}</bdi>
        <b>${g.scores[i]} 分</b></div>
        <span>${g.stats[i].pots} 球入袋 · ${g.stats[i].fouls} 犯规 · 最佳连杆 ${g.stats[i].best}${isSnook(g)?' 分':' 球'}</span></div>`).join('')}
      <div class="pq-end-buttons">
        ${tape.length?'<button type="button" class="sec" data-pq-replay>逐杆回看</button>':''}
        <button type="button" class="teal" data-pq-print>保存战报</button></div>
      </div></div>
      <details class="pq-book"><summary>最近球路</summary>${g.log.slice().reverse().map(log=>`<div>
        <b>${log.shot}</b><bdi>${esc(g.labels[log.seat])}</bdi><span>${esc(log.message)}</span></div>`).join('')}</details>
      </div>`;
    const btn=el.querySelector('.result-line button');
    if(btn){btn.disabled=true;setTimeout(()=>{if(btn.isConnected)btn.disabled=false},650)}
    P.draw(el.querySelector('.pq-final canvas'),{pieces:g.balls,snooker:isSnook(g),palette});
    if(tape.length)el.querySelector('[data-pq-replay]').onclick=()=>review(g);
    el.querySelector('[data-pq-print]').onclick=()=>poster(g,me);
  }
  function clear(){
    stopArcade();reviewStop?.();tape.length=0;room=null;P.clear();
  }
  window.GameRenderers.billiards={
    cleanup:clear,onReconnect:clear,
    render(el,S,h){
      const g=S.game;
      if(g.phase==='lobby'){clear();lobby(el,S,h);return}
      if(g.phase==='ended'){finish(el,S,h);return}
      if(!room?.active()||room.g.rid!==g.rid){
        reviewStop?.();mount(el,S,h);return;
      }
      if(room.g.serial!==g.serial||g.moving&&!room.g.moving){
        reviewStop?.();
        if(g.deadline&&document.querySelector('.pq-rules-panel'))H.closeModal();
      }
      prepare(room,g);
    }
  };
})();
