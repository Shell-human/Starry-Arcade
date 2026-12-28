(()=>{
  'use strict';
  const {H,esc,cue,reducedMotion,setText,editing,stopArcade,setCleanup,makeFx,bindHoldButton,
         arcadeSettings,variants,presentReport}=ArcadeKit;
  const ammoKeys=['normal','triple','nuke','drill'];
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  const teamColor={red:'#ff8678',blue:'#68d9ff'};
  const picture=id=>'/static/art/salvo/'+id+'.svg';
  const label=g=>variants.artillery.find(x=>x[0]===g.options.mode)[1];
  const me=(g,id)=>g.units.find(p=>p.id===id);
  const colors=p=>teamColor[p.side]||p.color;
  const playback=[];
  const silent={draw(){},applyShake(){}};
  let live=null,turnHistory='',releasePlayer=null,announce=null;

  function choices(key,title,items,S,h){
    return `<div class="ax-option"><strong>${title}</strong>${items.map(([value,word])=>
      `<button class="sec sm" data-option="${key}-${value}" aria-pressed="${S.game.options[key]===value}"
        ${h?'':'disabled'}>${word}</button>`).join('')}</div>`;
  }
  function lobby(el,S,h){
    const g=S.game,o=g.options;
    const team=o.match==='team';
    const red=S.players.filter(p=>g.seats[p.id]==='red').length;
    const even=red>=2&&red*2===S.players.length;
    const settings=`<div class="ar-settings">${arcadeSettings(S,h)}
      ${choices('match','阵营',[['solo','个人战'],['team','组队战']],S,h)}
      ${team?`<div class="ar-seats">${S.players.map(p=>{
        const side=g.seats[p.id]||'blue';
        const can=p.id===S.you||p.is_ai&&h;
        return `<button class="sec" style="--side:${teamColor[side]}" data-side="${p.id}" ${can?'':'disabled'}>
        <i></i><span>${esc(p.name)}${p.id===S.you?'（我）':''}</span><b>${g.teams[side]}</b>${can?' ⇄':''}</button>`;
      }).join('')}</div><div class="ar-team-note ${even?'':'uneven'}">${even?'双方交替开炮，留意误伤。':'组队需要 2 对 2 或 3 对 3。'}点名字换队，房主可以调整电脑。</div>`:''}
      ${choices('guide','瞄准',[['full','显示落点'],['short','只看起段']],S,h)}
      ${choices('seconds','回合',[[25,'25 秒'],[45,'45 秒'],[0,'不限时']],S,h)}
      ${S.players.some(p=>p.is_ai)?choices('level','电脑',[['easy','轻松'],['club','标准'],['pro','挑战']],S,h):''}
      <p class="ar-tip">满 ${g.turn_limit} 轮按剩余生命判胜，同血量比总伤害。</p></div>`;
    el.innerHTML=H.renderLobbyPanel('弹弹堂炮战','拖动战场瞄准，直接发射或按住蓄力。炸掉脚下的地面也能击败对手。',settings,h,S);
    el.querySelectorAll('.ar-settings [data-option]').forEach(b=>b.onclick=()=>{
      const [k,v]=b.dataset.option.split('-');
      H.sendAction('set_options',{[k]:k==='seconds'?+v:v});
    });
    el.querySelectorAll('.ar-seats [data-side]').forEach(b=>b.onclick=()=>{
      const pid=b.dataset.side;
      H.sendAction('art_side',{pid,side:g.seats[pid]==='red'?'blue':'red'});
    });
    if(team&&!even&&h){
      const button=el.querySelector('.launch-btn');
      if(button){button.disabled=true;button.textContent='请先平衡两队人数'}
    }
  }
  function status(g,word,ammo){
    const badge=ammo?`<img src="${picture(ammo)}" alt="">`:
      '<svg viewBox="0 0 32 32" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><circle cx="16" cy="16" r="11"/><path d="M16 1v9m0 12v9M1 16h9m12 0h9"/><circle cx="16" cy="16" r="2" fill="currentColor"/></svg>';
    return `<div class="art-wait"><b class="salvo-wait">${badge}<span>${esc(word)}</span></b>
     <div class="art-hps">${g.order.map(id=>me(g,id)).map(p=>
       `<div style="--unit:${esc(colors(p))}" class="${p.id===g.cur_pid?'next':''} ${p.alive?'':'out'}">
          <span>${g.options.match==='team'?(p.side==='red'?'▲ ':'◆ '):''}${esc(p.name)} · ${p.alive?p.hp:'出局'}</span>
          <progress value="${p.hp}" max="100" aria-label="${esc(p.name)} 生命值"></progress></div>`).join('')}</div>
     <small>${g.options.match==='team'?'两队轮流行动，同色的炮车是队友':'本局次序从左到右，已出局的玩家跳过'}</small></div>`;
  }
  function slider(id,name,value,lo,hi,unit){
    return `<div><div class="ar-nudge"><button class="sec" data-delta="-1" data-axis="${id}" aria-label="减少${name}">−</button>
      <label for="art-${id}-rng">${name} <b id="art-${id}v">${value}${unit}</b></label>
      <button class="sec" data-delta="1" data-axis="${id}" aria-label="增加${name}">＋</button></div>
      <input id="art-${id}-rng" type="range" min="${lo}" max="${hi}" step="1" value="${value}" aria-label="${name}"></div>`;
  }
  function panel(g,p,angle,power,ammo,previous){
    const info=g.ammo_info[ammo];
    return `<div class="art-ammo">${ammoKeys.map((k,i)=>{
      const a=g.ammo_info[k];
      return `<button data-ammo="${k}" title="${i+1} · 伤害 ${a.dmg} · 半径 ${a.radius}"
        aria-pressed="${k===ammo}" class="sm sec" ${p.ammo[k]?'':'disabled'}>
        <img src="${picture(k)}" alt=""><span>${a.name}</span><b>${k==='normal'?'∞':p.ammo[k]}</b></button>`;
    }).join('')}</div>
    <div class="art-spec">
      <span>伤害 <b>${info.dmg}${ammo==='triple'?' × 3':''}</b></span>
      <span>半径 <b>${info.radius}</b></span><span>${p.fired?'上次':'参考'}力度 <b>${previous}%</b></span>
    </div>
    <div class="charge-track"><div class="charge-mark" style="left:${previous}%"></div>
      <div class="charge-fill" id="art-charge-fill" style="width:${power}%"></div></div>
    <div class="salvo-adjust">${slider('a','角度',angle,5,175,'°')}${slider('p','力度',power,15,100,'%')}</div>
    <div class="art-fire">
      <button class="sm sec art-move" data-drive="-1">◀ 左移</button>
      <button class="sm sec art-move" data-drive="1">右移 ▶</button>
      <button class="gold" id="art-hold-btn">蓄力 · 松开发射</button>
      <button id="art-fire-now" class="teal">直接发射</button>
    </div>`;
  }

  // Save the exact public pre-impact position. No player's inventory or
  // private room data is used to render the replay or its locally saved print.
  function clip(g){
    const f=g.flight;
    const before={...g,...f.before,flight:null,shot_seq:f.seq-1};
    const after={...g,flight:null,cur_pid:null,units:g.units.map(p=>({...p,ammo:null}))};
    const length=Math.max(...f.shots.map(sh=>sh.pts.length));
    return {before,after,shooter:f.shooter,seq:f.seq,duration:f.duration,
            shots:f.shots,hits:f.hits,length,total:f.duration+.58,rate:length/f.duration};
  }
  function moment(a,seconds,now){
    const exploded=seconds>=a.duration;
    const step=seconds*a.rate;
    const shots=a.shots.map(s=>({...s,arrived:step>=s.pts.length,impactTime:now-(seconds-s.pts.length/a.rate)*1000}));
    const k=clamp((seconds-a.duration)/.36,0,1);
    const tide=a.before.tide===null?null:a.before.tide+(a.after.tide-a.before.tide)*(k*k*(3-2*k));
    return {exploded,step,rate:a.rate,shooter:a.shooter,before:a.before.terrain,after:a.after.terrain,tide,shots};
  }
  function remember(g){
    if(turnHistory!==g.round){turnHistory=g.round;playback.length=0}
    if(g.flight&&g.flight.seq!==playback.at(-1)?.seq){
      playback.push(clip(g));if(playback.length>5)playback.shift();
    }
  }
  function nudgeHits(a,fx,scale,reduced){
    const hits=new Map();
    for(const h of a.hits){
      const t=hits.get(h.pid)||{x:h.x,y:h.y,total:0,direct:false,wet:false};
      t.total+=h.dmg;t.direct ||= h.kind==='direct';t.wet ||= h.kind==='tide';hits.set(h.pid,t);
    }
    const ui=clamp(1/scale,1,2);
    for(const h of hits.values()){
      const x=h.x+(h.x<400?41:-41)*ui;
      const offset=h.direct?'直击 ':h.wet?'涨潮 ':'';
      fx.popup(clamp(x,50*ui,800-50*ui),h.y+2,offset+'−'+h.total,h.wet?'#a0f9ff':'#ffdc83',18*ui);
      if(!reduced)fx.ring(h.x,h.y+20,'#fff5c9',35);
    }
  }
  function mount(el,S,h){
    const you=S.you;
    let g=S.game,host=h,unit=me(g,you);
    let angle=Math.round(unit.angle),power=Math.round(unit.power),ammo='normal';
    let charge=null,drag=null,seq=g.shot_seq,last=performance.now(),raf=0,flight=null,locked=0;
    let previous=power,unwire=()=>{},boardKey='',lastAim=null,nextDrive=0,drive=0;
    const fx=makeFx();
    const q=sel=>el.querySelector(sel);
    let repeat=null;
    const lunar=g.options.mode==='lunar',aurora=g.options.mode==='aurora',sea=g.options.mode==='tide';
    el.innerHTML=`<div class="hud-bar salvo-head">
      <span id="art-turn-lbl"></span>
      <span class="ar-weather">${aurora?'低':lunar?'月面':'风力'} <b id="art-wind"></b>${aurora?'　高 <b id="art-upper"></b>':''}</span>
      <span class="salvo-fuel"><svg viewBox="0 0 16 20" aria-hidden="true"><path d="M10 1 2 11h5l-1 8 8-11H9z" fill="#ffe195" stroke="#fff0bd" stroke-linejoin="round"/></svg><i>体力</i> <b id="art-fuel"></b></span>
      <span id="art-time"></span>
      </div>
      <canvas id="art-cv" aria-label="${label(g)}，拖动瞄准" class="game-cv" width="${g.w}" height="${g.h}"></canvas>
      <div class="arena-meta"><span id="art-hp"></span><span id="art-last"></span></div>
      <div id="art-ctrl" class="panel"></div>
      <div class="pc-hint">拖动瞄准　·　A / D 移动　·　W / S 调角度　·　1–4 切换弹药　·　按住空格蓄力　·　Esc 取消</div>`;
    const cv=q('#art-cv'),ctrl=q('#art-ctrl');
    const scene=SalvoArtwork.create(cv,g);
    const canPlay=()=>!flight&&g.phase==='playing'&&g.cur_pid===you&&performance.now()>=locked;
    const act=(method,data)=>H.sendAction(method,{round:g.round,turn:g.turn,...data});
    function noCharge(){
      if(charge)power=charge.original;
      charge=null;drag=null;drive=0;repeat=null;sync();
    }
    function sync(){
      setText('art-av',angle+'°');setText('art-pv',power+'%');
      const a=q('#art-a-rng'),p=q('#art-p-rng'),bar=q('#art-charge-fill');
      if(a&&+a.value!==angle)a.value=angle;
      if(p&&+p.value!==power)p.value=power;
      if(bar)bar.style.width=power+'%';
      setText('art-hold-btn',charge?(charge.dir>0?'↑ ':'↓ ')+power+'% · 松开发射':'蓄力 · 松开发射');
    }
    function fire(){
      if(!canPlay()||H.now()<g.ready-15)return;
      if(!unit.ammo?.[ammo])return;
      locked=performance.now()+1600;
      drive=0;charge=null;drag=null;repeat=null;
      previous=power;
      act('fire',{angle,power,ammo});
      sync();
    }
    function begin(){
      if(canPlay()&&!charge){
        charge={original:power,value:15,dir:1};
        drive=0;drag=null;repeat=null;
      }
    }
    function finish(cancelled){
      if(!charge)return;
      if(cancelled||document.hidden||q('#art-hold-btn')==null||document.querySelector('#modal-root .modal-bg')){
        noCharge();return;
      }
      charge=null;sync();fire();
    }
    function move(dir){
      if(canPlay()&&!charge&&g.fuel)act('move',{dx:16*dir});
    }
    function nudge(axis,delta){
      if(!canPlay()||charge)return;
      if(axis==='a')angle=clamp(angle+delta,5,175);
      else power=clamp(power+delta,15,100);
      sync();
    }
    function select(k){
      if(!canPlay()||charge||!unit.ammo?.[k]||k===ammo)return;
      ammo=k;cue('select');
      controls();
    }
    function wire(){
      const loose=[];
      for(const b of ctrl.querySelectorAll('[data-ammo]'))b.onclick=()=>select(b.dataset.ammo);
      for(const b of ctrl.querySelectorAll('[data-delta]')){
        const step=()=>nudge(b.dataset.axis,+b.dataset.delta);
        loose.push(bindHoldButton(b,()=>{
          if(!canPlay()||charge)return;
          step();
          repeat={button:b,step,at:performance.now()+375};
        },()=>{if(repeat?.button===b)repeat=null}));
        // Keyboard activation and assistive technologies dispatch a click
        // without a pointer sequence. Never duplicate the pointer's first step.
        b.onclick=e=>{if(e.detail===0)step()};
      }
      q('#art-a-rng').oninput=e=>{if(!charge)angle=+e.target.value;sync()};
      q('#art-p-rng').oninput=e=>{if(!charge)power=+e.target.value;sync()};
      q('#art-fire-now').onclick=()=>{if(!charge)fire()};
      for(const b of ctrl.querySelectorAll('[data-drive]')){
        const sign=+b.dataset.drive;
        loose.push(bindHoldButton(b,()=>{drive=sign;nextDrive=performance.now()+330;move(sign)},()=>{drive=0}));
        b.onclick=e=>{if(e.detail===0)move(sign)};
      }
      loose.push(bindHoldButton(q('#art-hold-btn'),begin,finish));
      unwire=()=>{repeat=null;drive=0;for(const fn of loose)fn();unwire=()=>{}};
    }
    function controls(){
      const game=flight?.clip.before||g;
      const p=me(game,you),current=me(game,game.cur_pid);
      const mine=!flight&&g.cur_pid===you;
      const show=flight?'飞行中':mine?'轮到你了':(current?.name||'对手')+' 的回合';
      setText('art-turn-lbl',show);
      setText('art-fuel',game.fuel);
      setText('art-wind',lunar?'低重力':game.wind_label);
      setText('art-upper',game.upper_label);
      const side=game.options.match==='team'?game.teams[p.side]+' · ':'';
      const tide=sea&&p.alive&&p.y>=game.tide?' · 水下':'';
      setText('art-hp',side+(p.alive?'生命 '+p.hp+tide:'已出局 · 观战中'));
      const hint=flight?'第 '+game.cycle+' 轮 · 炮弹飞行中':g.last_msg;
      setText('art-last',hint);
      q('#art-last').title=hint;
      ctrl.dataset.turn=String(g.turn);
      cv.dataset.round=g.round;
      cv.dataset.flying=String(!!flight);
      cv.dataset.mode=g.options.mode;
      const key=[g.turn,mine,ammo,!!flight].join('/');
      if(boardKey!==key){
        unwire();boardKey=key;
        if(mine){
          ctrl.innerHTML=panel(g,p,angle,power,ammo,previous);
          wire();sync();
        }else ctrl.innerHTML=status(game,flight?game.ammo_info[flight.clip.shots[0].ammo].name+'飞行中':
          '等待 '+(current?.name||'对手')+' 瞄准',flight?.clip.shots[0].ammo);
      }
      ctrl.querySelectorAll('.art-move').forEach(b=>{b.disabled=!game.fuel});
    }
    function receive(next,isHost){
      host=isHost;
      const fresh=next.game;
      if(fresh.turn<g.turn)return;
      if(g.turn!==fresh.turn)noCharge();
      g=fresh;
      unit=me(g,you);
      remember(g);
      if(g.flight&&g.shot_seq>seq){
        seq=g.shot_seq;
        flight={clip:playback.at(-1),start:performance.now(),arrived:new Set(),burst:false};
        locked=0;cue('cannon');
      }else if(g.shot_seq>seq){seq=g.shot_seq;flight=null}
      if(!unit.ammo[ammo])ammo='normal';
      if(unit.fired)previous=Math.round(unit.power);
      lastAim=null;
      if(!flight&&g.phase==='ended'){end(el,next,host);return}
      controls();
    }
    function pointer(e){
      if(!canPlay()||charge||drag!==e.pointerId)return;
      const r=cv.getBoundingClientRect();
      const dx=(e.clientX-r.left)/r.width*g.w-unit.x;
      const dy=Math.max(0,unit.y-14-(e.clientY-r.top)/r.height*g.h);
      angle=clamp(Math.round(Math.atan2(dy,dx)*180/Math.PI),5,175);
      power=clamp(Math.round(Math.hypot(dx,dy)/2.2),15,100);sync();
    }
    cv.onpointerdown=e=>{
      if(e.button||!e.isPrimary||!canPlay()||charge)return;
      e.preventDefault();drag=e.pointerId;cv.setPointerCapture(drag);pointer(e);
    };
    cv.onpointermove=pointer;
    cv.onlostpointercapture=cv.onpointerup=cv.onpointercancel=e=>{if(e.pointerId===drag)drag=null};
    function keyDown(e){
      const onSlider=document.activeElement?.matches('#art-ctrl input[type=range]');
      const editingSlider=onSlider&&!document.querySelector('#modal-root .modal-bg')&&!e.altKey&&!e.metaKey&&!e.ctrlKey;
      if(e.code==='Escape'){noCharge();return}
      if(!canPlay()||(editing(e)&&!editingSlider))return;
      if(onSlider&&e.code.startsWith('Arrow'))return;
      if(e.code==='Space'){e.preventDefault();if(!e.repeat)begin();return}
      if(charge)return;
      const i=Number(e.key)-1;
      if(ammoKeys[i]){select(ammoKeys[i]);return}
      const k=e.code;
      if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(k)){
        e.preventDefault();if(!e.repeat)move(k==='KeyA'||k==='ArrowLeft'?-1:1);
      }else if(['KeyW','ArrowUp','KeyS','ArrowDown'].includes(k)){
        e.preventDefault();nudge('a',k==='KeyW'||k==='ArrowUp'?1:-1);
      }
    }
    function keyUp(e){if(e.code==='Space')finish(false)}
    function hide(){if(document.hidden)noCharge()}
    window.addEventListener('blur',noCharge);window.addEventListener('orientationchange',noCharge);
    window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp);
    document.addEventListener('visibilitychange',hide);


    function tick(now){
      const dt=clamp((now-last)/1000,0,.05);
      last=now;
      if(!cv.isConnected)return;
      const reduced=reducedMotion.matches;
      if(repeat&&now>=repeat.at){
        if(!canPlay()||charge||document.querySelector('#modal-root .modal-bg'))repeat=null;
        else {repeat.step();repeat.at=now+86}
      }
      if(drive&&now>=nextDrive){
        if(g.fuel)move(drive);else drive=0;
        nextDrive=now+195;
      }
      if(charge){
        if(g.cur_pid!==you||flight||document.querySelector('#modal-root .modal-bg'))noCharge();
        else{
          charge.value+=charge.dir*dt*79;
          if(charge.value>100){charge.value=100;charge.dir=-1}
          if(charge.value<15){charge.value=15;charge.dir=1}
          power=Math.round(charge.value);sync();
        }
      }
      const current=flight?.clip.before||g;
      const remaining=g.deadline?Math.max(0,Math.ceil((g.deadline-Math.max(g.ready,H.now()))/1000)):0;
      const clock=q('#art-time');
      setText('art-time','第 '+current.cycle+' 轮'+(g.deadline&&!flight?' · '+remaining+'s':''));
      clock.classList.toggle('ar-urgent',!flight&&!!g.deadline&&remaining<=8);
      let game=current,anim=null;
      if(flight){
        const a=flight.clip;
        const sec=(now-flight.start)/1000;
        anim=moment(a,sec,now);
        anim.shots.forEach((sh,j)=>{
          if(!sh.arrived||flight.arrived.has(j))return;
          flight.arrived.add(j);
          if(!sh.exploded)return;
          if(!reduced){
            fx.burst(sh.hx,sh.hy,'#ffdd92',18,230,4,.48);
            fx.burst(sh.hx,sh.hy,aurora?'#dbf5ff':lunar?'#b5c6fa':'#b57652',12,170,4,.46);
            fx.ring(sh.hx,sh.hy,'#fff1c7',sh.rad*1.18,.38);
            fx.shake(sh.ammo==='nuke'?10:5);
          }
          cue(sh.ammo==='triple'?'impact':'boom',185,'salvo');
        });
        if(anim.exploded){
          game=a.after;
          if(!flight.burst){
            flight.burst=true;nudgeHits(a,fx,cv.clientWidth/g.w,reduced);
            setText('art-turn-lbl','落点结算');setText('art-last',a.after.last_msg);
            if(a.hits.some(h=>h.kind==='tide'))cue('splash');
          }
          if(sec>=a.duration+.43){
            flight=null;anim=null;game=g;
            if(g.phase==='ended'){end(el,H.getState(),host);return}
            controls();
          }
        }
      }
      fx.step(dt);
      const shots=scene.draw(game,you,anim,fx,angle,power,ammo,unit.impact,now,reduced);
      if(shots&&shots!==lastAim&&!flight&&g.cur_pid===you&&g.options.guide==='full'){
        lastAim=shots;
        const losses=Array.from(scene.forecast().values()).sort((a,b)=>b.damage-a.damage);
        const risk=losses.find(hit=>hit.unit.side===unit.side);
        const focus=risk||losses.find(hit=>hit.direct)||losses[0];
        const atSea=sea&&unit.y>=g.tide;
        let hint=shots.every(s=>!s.exploded)?'预计飞出战场':
          ammo==='drill'?'穿入 31 格土层后爆炸':atSea?'水下会掉血，试试移向高地':g.last_msg;
        const note=q('#art-last');
        if(focus){
          const p=focus.unit;
          const name=p.id===you?'自己':Array.from(p.name).slice(0,5).join('');
          const verb=risk?'注意误伤':focus.fall?'预计坠落':focus.direct?'预计直击':'预计溅射';
          hint=verb+' · '+name+' −'+focus.damage;
          note.title='预计炮击伤害（不含涨潮）'+losses.map(x=>' '+x.unit.name+' −'+x.damage).join('，');
        }else note.title=hint;
        setText('art-last',hint);
        note.dataset.aim=risk?'danger':focus?'hit':'';
      }else if(flight||g.cur_pid!==you)q('#art-last').removeAttribute('data-aim');
      raf=requestAnimationFrame(tick);
    }
    controls();
    raf=requestAnimationFrame(tick);
    setCleanup(()=>{
      unwire();cancelAnimationFrame(raf);scene.dispose();live=null;
      window.removeEventListener('blur',noCharge);window.removeEventListener('orientationchange',noCharge);
      window.removeEventListener('keydown',keyDown);window.removeEventListener('keyup',keyUp);
      document.removeEventListener('visibilitychange',hide);
      cv.onpointerdown=cv.onpointermove=cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=null;
    });
    return {receive};
  }

  function review(el,g,you){
    const host=el.querySelector('.ar-replay'),canvas=el.querySelector('#art-final');
    const scene=SalvoArtwork.create(canvas,g);
    let raf,loadFrame=0,active=playback.at(-1),prev=0,cursor=active?.total||0,rate=1;
    function paint(){
      const now=performance.now();
      const atEnd=!active||cursor>=active.total;
      const data=active?atEnd?active.after:cursor<active.duration?active.before:active.after:g;
      const anim=atEnd?null:moment(active,cursor,now);
      scene.draw(data,you,anim,silent,0,0,'normal',null,now,true,true);
    }
    const initial=performance.now();
    function load(){
      paint();
      if(!scene.ready()&&performance.now()-initial<6000)loadFrame=requestAnimationFrame(load);
    }
    load();
    releasePlayer=()=>{cancelAnimationFrame(raf);cancelAnimationFrame(loadFrame);scene.dispose();releasePlayer=null};
    if(!active)return;
    host.innerHTML=`<div class="ar-recent">${playback.map((a,i)=>`<button class="sec" aria-pressed="${a===active}" data-index="${i}">
      <img src="${picture(a.shots[0].ammo)}" alt="">第 ${a.seq} 炮</button>`).join('')}</div>
      <div class="ax-replay"><button class="sec" data-play>回放</button>
        <input type="range" aria-label="回放进度" min="0" step="1">
        <output></output><button class="sec" aria-label="慢速回放" aria-pressed="false" data-rate>1×</button></div>
      <div class="ar-clip-info"></div>`;
    const q=s=>host.querySelector(s),play=q('[data-play]'),slider=q('input'),speed=q('[data-rate]');
    function show(){
      const shooter=me(active.before,active.shooter);
      const damage=active.hits.filter(h=>h.kind!=='tide').reduce((v,h)=>h.dmg+v,0);
      q('.ar-clip-info').textContent=shooter.name+' · '+shooter.angle+'° · '+shooter.power+'% · '+
        (damage?'合计 '+damage+' 点伤害':'未命中');
      slider.max=String(Math.ceil(active.total*1000));slider.value=String(Math.ceil(cursor*1000));
      q('output').textContent=(cursor-active.total).toFixed(1)+' s';
      paint();
    }
    function stop(){
      cancelAnimationFrame(raf);raf=0;
      play.textContent=cursor>=active.total?'回放':'继续';play.setAttribute('aria-pressed','false');
    }
    function tick(now){
      if(!canvas.isConnected||document.hidden){stop();return}
      cursor=Math.min(active.total,cursor+rate*(now-prev)/1000);prev=now;
      show();
      if(cursor>=active.total)stop();else raf=requestAnimationFrame(tick);
    }
    function run(){
      if(raf)stop();
      if(cursor>=active.total)cursor=0;
      prev=performance.now();raf=requestAnimationFrame(tick);
      play.textContent='暂停';play.setAttribute('aria-pressed','true');
    }
    slider.oninput=()=>{cursor=Math.min(active.total,+slider.value/1000);stop();show()};
    play.onclick=()=>raf?stop():run();
    speed.onclick=()=>{rate=rate===1?.5:1;speed.textContent=rate===1?'1×':'½×';speed.setAttribute('aria-pressed',String(rate<1))};
    const buttons=host.querySelectorAll('[data-index]');
    for(const b of buttons)b.onclick=()=>{
      active=playback[+b.dataset.index];cursor=0;
      for(const t of buttons)t.setAttribute('aria-pressed',String(t===b));
      show();run();
    };
    show();
  }
  function souvenir(g,you){
    const {open,text,block,dot}=HallPrints;
    const player=me(g,you),rank=g.units.slice().sort((a,b)=>b.damage-a.damage);
    const win=g.winner?.ids||[];
    // At the turn limit, a sole winning team still has several winning seats.
    const tied=g.winner?.limit&&!g.winner.team&&win.length>1;
    let result=g.winner?.cancelled?'本局不计分':win.length?'本局完成':'同归于尽';
    if(win.includes(you))result=tied?'并列第一':'本局获胜';
    const accent=({classic:'#ffda9e',lunar:'#bdcaff',aurora:'#8ef8da',tide:'#7be8ff'})[g.options.mode];
    open({key:'artillery',accent,info:()=>({
      label:label(g)+' · '+(g.options.match==='team'?'组队战':'个人战'),
      frame:g.cycle+' 轮 · '+g.shot_seq+' 炮',
      result,
      detail:'伤害 '+player.damage+' · 直击 '+player.direct+' 次 · 击败 '+player.kills+' 人'
    }),draw(c,w,height,names){
      const units=g.units.map((p,i)=>({...p,name:names?p.name:p.id===you?'我':'玩家 '+(i+1)}));
      const data={...g,units};
      const cv=document.createElement('canvas'),scene=SalvoArtwork.create(cv,data);
      scene.draw(data,you,null,silent,0,0,'normal',null,1000,true,true);
      c.save();c.beginPath();c.roundRect(0,0,w,w*.55,12);c.clip();c.drawImage(cv,0,0,w,w*.55);c.restore();
      scene.dispose();
      const step=Math.min(48,124/Math.ceil(rank.length/2));
      for(const [i,p] of rank.entries()){
        const x=i%2*(w/2+3),y=269+Math.floor(i/2)*step;
        block(c,x,y,w/2-3,step-5,7,p.id===you?'#244362':'#182a43');
        dot(c,x+14,y+step/2-2,5,colors(p));
        text(c,me(data,p.id).name,x+26,y+step/2-2,15,700,'#eef6ff','left',100);
        text(c,p.damage+' 伤害',x+w/2-15,y+step/2-2,15,760,accent,'right');
      }
    }});
  }
  function end(el,S,h){
    const g=S.game;
    if(el.querySelector('#art-final')?.dataset.end===g.round+String(h))return;
    stopArcade();releasePlayer?.();announce?.();announce=null;
    presentReport(el,S,h);
    const card=el.querySelector('.ax-results');
    card.insertAdjacentHTML('beforebegin',`<div class="ar-still"><canvas id="art-final" width="1600" height="880"
       data-end="${g.round+String(h)}" aria-label="本局战场和回放"></canvas><div class="ar-replay"></div></div>`);
    card.insertAdjacentHTML('beforeend','<button class="gold" type="button" data-salvo-print>保存战报</button>');
    el.querySelector('[data-salvo-print]').onclick=()=>souvenir(g,S.you);
    review(el,g,S.you);
    if(el.getBoundingClientRect().top< -28)el.scrollIntoView({block:'start'});
  }
  window.GameRenderers.artillery={
    cleanup(){stopArcade();releasePlayer?.();announce=null;turnHistory='';playback.length=0},
    onReconnect(){stopArcade();releasePlayer?.();announce=null},
    waitForResult(S,fn){
      if(!live||!S.game.flight||turnHistory!==S.game.round)return false;
      announce=fn;return true;
    },
    render(el,S,host){
      const g=S.game;
      if(g.phase==='lobby'){this.cleanup();lobby(el,S,host);return}
      const key='salvo:'+g.round;
      if(live&&ArcadeKit.mounted===key&&el.querySelector('#art-cv')){
        live.receive(S,host);return;
      }
      remember(g);
      if(g.phase==='ended'){end(el,S,host);return}
      stopArcade();releasePlayer?.();
      ArcadeKit.mounted=key;
      live=mount(el,S,host);
    },
  };
})();
