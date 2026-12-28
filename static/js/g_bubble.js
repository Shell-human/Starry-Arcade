(()=>{
  'use strict';
  const {H,esc,cue,setText,fieldScales,editing,stopArcade,setCleanup,isTouchDevice,touchToggleBtnHtml,
    makeFx,bindJoystick,bindHoldButton,lerp,reducedMotion}=ArcadeKit;
  let bmSnap=null,bmRenderPos={},bmFx=null,bmLayer=null,bmKey='',swap='',lastRoom='';
  const tape=ArcadeKit.recorder();
  let message='',noticeUntil=0;
  function notify(label){
    message=label;noticeUntil=performance.now()+1280;
  }
  const bmThemes={
    grove:['#297060','#256353','#689794','#2a515e','#b2ffb7','#ffb865','#a85432','✤'],
    ice:  ['#23507a','#22486e','#85d7fb','#2b558f','#d8fcff','#b69bff','#75519d','❄'],
    dune: ['#945a40','#864b39','#fcd184','#aa5738','#ffe2a5','#f69462','#893446','✦'],
    port: ['#165c71','#10546a','#6fbbbf','#19516d','#77ffea','#ff9b84','#a34860','⚓'],
    night:['#251f52','#211b45','#766eb7','#3a3172','#bba1ff','#ce79ef','#743483','✧'],
    petal:['#542d53','#613555','#e79aa7','#8e475d','#ffd8dc','#99e4cf','#3c8978','花'],
    honey:['#80442d','#8e5035','#ffc447','#a24618','#fff1b4','#9cc7fc','#415790','蜜'],
    koi:  ['#136669','#146065','#6dd18b','#19785b','#d6ff9f','#ffa96d','#c63935','鱼'],
    orbit:['#151e48','#141b43','#5a69ad','#1a377e','#7bf9fc','#bbabff','#673b97','星']
  };
  const bmArena=k=>bmThemes[k]||bmThemes.grove;
  const bmSkills={guard:'护盾',rush:'疾跑',remote:'遥爆',pulse:'强压',pitch:'投掷'};
  const icons={
    guard:'<path d="M12 2 21 6V11Q21 18 12 22 3 18 3 11V6Z"/><path d="m8 12 3 3 5-6"/>',
    remote:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M2 12h4m12 0h4M12 2v4m0 12v4"/>',
    rush:'<path d="M4 4l7 8-7 8M12 4l7 8-7 8"/>',
    pulse:'<path d="M12 2v20M2 12h20M8 6l4-4 4 4m0 12-4 4-4-4M6 16l-4-4 4-4m12 0 4 4-4 4"/>',
    pitch:'<circle cx="5.5" cy="17.5" r="3"/><path d="M5 11Q13-5 21 12m-6-2 6 2 1-6M14 19h7"/>',
    random:'<path d="M3 6h3C11 6 13 18 17 18h4m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 3-3h4m-3-3 3 3-3 3"/>',
    swap:'<path d="M2 8h19l-5-5M22 16H3l5 5"/>',
  };
  const drawIcon=k=>`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]}</svg>`;
  const teamName={lagoon:'海蓝队',coral:'珊瑚队'};
  const teamInk={lagoon:'#68edf9',coral:'#ffa091'};
  const variants={
    classic:['生存战','炸箱捡道具，最后存活的玩家获胜。'],
    relay:['组队救援','4 或 6 人分两队。被困后有 5 秒救援时间，队友碰到解救，敌人碰到淘汰。全队被困或出局即败。'],
    stars:['抢星赛','捡星 +1，击倒对手 +2，出局 2.2 秒后复活。先得 8 分或 75 秒结束时分高者胜。']
  };
  function thumb(k,rows){
    const [base,,stone,side,bright,,]=bmArena(k);
    let stones='';
    rows.forEach((row,i)=>{
      for(const r of new Set([i,8-i]))for(const c of row){
        if((i===1&&[5,7].includes(c))||!c)continue;
        stones+=`<rect x="${(c-1)*6+1}" y="${r*6+1}" width="5" height="5" fill="${stone}" rx="1.4"/>`;
      }
    });
    return `<svg viewBox="-2 -2 70 58" aria-hidden="true">
      <rect x="-1" y="-1" width="68" height="56" rx="5" fill="${base}" stroke="${side}" stroke-width="1.6"/>
      ${stones}<circle fill="${bright}" cx="4" cy="4" r="2.7"/><circle fill="#ffdf75" cx="62" cy="50" r="2.7"/>
    </svg>`;
  }
  function bmLobby(el,S,host){
    const g=S.game,cfg=g.options,choice=cfg.arena,mode=cfg.mode;
    if(lastRoom!==S.code||!g.teams[swap]||mode!=='relay')swap='';
    lastRoom=S.code;
    const opt=(k,v,l,cls='sec',style='')=>`<button type="button" class="${cls}" data-${k==='arena'?'map':k}="${v}" ${host?'':'disabled'}
      aria-pressed="${cfg[k]===v}" style="${style}">${l}</button>`;
    const cards=Object.entries(g.maps).map(([k,[title]])=>
      opt('arena',k,thumb(k,g.terrains[k])+esc(title),'bm-map',`--land:${bmArena(k)[0]};--tone:${bmArena(k)[4]}`)).join('');
    const skills=Object.entries(g.skills).map(([k,sk])=>`<button type="button" class="bm-pick sec" aria-pressed="${g.my_pick===k}" data-skill="${k}">${drawIcon(k)}${sk[0]}</button>`).join('');
    const skill=g.skills[g.my_pick];
    const teams=Object.entries(teamName).map(([k,name])=>{
      const seats=S.players.filter(p=>g.teams[p.id]===k);
      return `<div style="--side:${teamInk[k]}"><small>${name}</small>${seats.map(p=>
        `<button type="button" ${host?'':'disabled'} data-swap="${p.id}" aria-pressed="${swap===p.id}" class="sec"><bdi>${esc(p.name)}</bdi>${p.id===S.you?' · 我':''}</button>`).join('')}</div>`;
    }).join('');
    const extra=`<div class="bm-settings">
      <div class="bm-tabs">${Object.entries(variants).map(([k,[label]])=>opt('mode',k,label)).join('')}</div>
      <p>${variants[mode][1]}</p>
      ${mode==='relay'?`<div class="bm-teams">${teams}</div>
      <p>${host?swap?'再点另一队的成员完成交换':'各选一人即可换队':'房主可以调整队伍'}</p>`:''}
      <div class="bm-select"><b>战场</b>${opt('arena','random',drawIcon('random')+'随机轮换','sec sm')}</div>
      <div class="bm-map-grid">${cards}</div>
      <p>${choice==='random'?'九张地图轮换，随机开箱，连续两局不重复。':esc(g.maps[choice][1])}</p>
      ${mode!=='stars'?`<div class="bm-select bm-close"><b>开始缩圈</b><div>${[45,70,100].map(n=>opt('close',n,n+' 秒')).join('')}</div></div>`:''}
      <div class="bm-select"><b>${cfg.skills?'我的技能':'无技能'}</b>${opt('skills',!cfg.skills,cfg.skills?'关闭技能':'开启技能','sm sec')}</div>
      ${cfg.skills?`<div class="bm-abilities">${skills}</div>
      <p>${skill[1]}，冷却 ${skill[2]} 秒。${g.my_pick==='pitch'?'先按技能瞄准，再放弹。再按技能可取消瞄准。':''}<br>炸箱、拾取各 +1 经验，击倒、救人各 +2。达到 2 和 6 经验升级，每级缩短 2 秒冷却。</p>`:'<p>本局只使用水弹和道具。</p>'}
     </div>`;
    el.innerHTML=H.renderLobbyPanel('泡泡堂','水弹占满一格，放下后可以离开，走出就不能穿回去。',extra,host,S);
    el.querySelector('.bm-settings').onclick=e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      const d=b.dataset;
      if(d.skill)return H.sendAction('pick_skill',{value:d.skill});
      if(d.swap&&host){
        if(swap&&g.teams[swap]!==g.teams[d.swap]){
          H.sendAction('swap',{a:swap,b:d.swap});swap='';return;
        }
        swap=swap===d.swap?'':d.swap;
        el.querySelectorAll('[data-swap]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.swap===swap)));
        el.querySelector('.bm-teams+p').textContent=swap?'再点另一队的成员完成交换':'各选一人即可换队';
        return;
      }
      for(const k of ['map','mode','close','skills'])if(k in d){
        H.sendAction('set_options',{[k==='map'?'arena':k]:k==='close'?+d[k]:k==='skills'?d[k]==='true':d[k]});
      }
    };
  }


  const actorsOf=s=>s.actors.slice().sort((a,b)=>
    (s.mode==='stars'&&(b.points-a.points))||(Number(b.alive)-Number(a.alive))||b.kills-a.kills||
    b.rescues-a.rescues||b.crates-a.crates);
  function bmHud(s,me){
    if(!me)return;
    const byId=id=>s.actors.find(a=>a.id===id);
    const label=bmSkills[me.skill];
    const pitch=me.charged&&me.skill==='pitch';
    const left=pitch?'瞄准中':me.charged?'已蓄力':me.cd>0?Math.ceil(me.cd)+' 秒':me.skill==='remote'&&me.available===me.max_bombs?'待放弹':'就绪';
    const xp=me.level===3?'满级':me.xp+'/'+(me.level===1?2:6);
    const mode=s.mode,dead=!me.alive,can=!dead&&!me.trap;
    const live=s.actors.filter(a=>a.alive);
    const team=k=>live.filter(a=>a.team===k&&!a.trap).length;
    setText('bm-alive',mode==='stars'?`${me.points} / 8`:mode==='relay'?`${team('lagoon')} 对 ${team('coral')}`:live.length);
    setText('bm-sd',mode==='stars'?s.star_time+'s':s.sudden_in>0?s.sudden_in+'s':'进行中');
    const stats=can?`弹 ${me.available}/${me.max_bombs}　火力 ${me.flame}${me.charged&&!pitch?'+2':''}　速度 ${me.speed}`:
      me.trap?'被困 · 等队友解救 '+me.trap.toFixed(1)+' 秒':me.revive?me.revive.toFixed(1)+' 秒后复活':'已淘汰 · 正在观战';
    setText('bm-stats',stats);
    setText('bm-counter',can?(label?`${label} Lv.${me.level} · ${xp} · ${left}`:'无技能'):`击倒 ${me.kills} 人`);
    setText('bm-skill-time',pitch?'取消':left);
    setText('bm-action',pitch?me.target?'投弹':'受阻':'放弹');
    const level=document.getElementById('bm-level');
    if(level&&level.dataset.xp!==String(me.xp)){
      level.dataset.xp=String(me.xp);
      for(const [i,segment] of Array.from(level.children).entries()){
        segment.classList.toggle('filled',i<me.xp);
      }
    }
    const place=document.getElementById('bm-bomb-btn'),ability=document.getElementById('bm-skill-btn');
    if(place){
      place.disabled = !can || me.available===0 || (pitch && !me.target);
      place.classList.toggle('strong',me.charged&&!pitch);
      place.classList.toggle('pitch',pitch);
    }
    if(ability){
      ability.disabled=!can||me.cd>0||(me.charged&&!pitch)||left==='待放弹';
      ability.classList.toggle('pitch',pitch);
      const base=H.getState()?.game?.skills?.[me.skill]?.[2]||14;
      ability.style.setProperty('--cd',me.cd?Math.min(100,100*me.cd/(base-2*(me.level-1)))+'%':'0%');
    }
    const notice=s.news.at(-1);
    let info='';
    if(notice&&s.elapsed-notice.at<2.2){
      const title=id=>id===me.id?'我':Array.from(byId(id)?.name||'').slice(0,5).join('');
      info=title(notice.actor)+({kill:' 击倒了 '+title(notice.other),trap:' 被困住了',rescue:' 救出了 '+title(notice.other),out:' 出局',crush:' 没躲开缩圈'})[notice.what];
    }
    const trapped=me.team&&live.find(a=>a.team===me.team&&a.trap);
    if(performance.now()<noticeUntil&&(!notice||s.elapsed-notice.at>.74))info=message;
    if(trapped&&trapped!==me)info='快救 '+Array.from(trapped.name).slice(0,5).join('')+' · '+trapped.trap.toFixed(1)+' 秒';
    if(can&&pitch){
      if(me.target){
        const steps=Math.abs(Math.floor(me.y)-me.target[0])+Math.abs(Math.floor(me.x)-me.target[1]);
        info=`落点 ${steps} 格 · 再按技能取消`;
      }else info='前方受阻 · 换个方向或取消';
    }else if(can&&me.blocked)info='水弹封路 · 换个方向';
    document.getElementById('bm-feed')?.classList.toggle('warn',!!(can&&(me.blocked||pitch&&!me.target)));
    setText('bm-feed',info||(
      mode==='stars'?'捡星 +1 · 击倒 +2':me.team?teamName[me.team]+' · 接触被困队友解救':'先撤出水弹范围'));
    document.querySelectorAll('.bm-runner').forEach(el=>{
      const a=byId(el.dataset.runner);
      if(!a)return;
      el.classList.toggle('out',!a.alive);
      el.classList.toggle('help',a.trap>0);
      const d=a.trap?Math.ceil(a.trap)+'s':mode==='stars'?String(a.points):a.alive?'':'×';
      if(d!==el.lastElementChild.textContent)el.lastElementChild.textContent=d;
    });
  }

  function runners(s,you){
    const sorted=s.actors.slice().sort((a,b)=>a.team.localeCompare(b.team));
    return `<div class="bm-runners" style="--n:${s.actors.length}">${sorted.map(a=>
      `<div class="bm-runner${a.id===you?' mine':''}" style="--ink:${teamInk[a.team]||esc(a.color)}" data-runner="${a.id}">
        <i></i><span>${a.id===you?'我':esc(a.name)}</span><b></b></div>`).join('')}</div>`;
  }
  function bmEnd(el,S,h){
    const g=S.game,s=g.snap,mode=s.mode,me=s.actors.find(a=>a.id===S.you);
    if(el.querySelector('#bm-end')?.dataset.key===s.round+String(h))return;
    stopArcade();
    const win=g.winner?.ids||[],title=g.maps[s.map_id][0];
    const order=actorsOf(s).sort((a,b)=>Number(win.includes(b.id))-Number(win.includes(a.id)));
    const metric=a=>mode==='stars'?a.points:mode==='relay'?a.rescues:a.crates;
    const rows=order.map(a=>`<div class="bm-line ${a.id===S.you?'mine':''}">
      <b><i style="background:${teamInk[a.team]||esc(a.color)}"></i>${win.includes(a.id)?'★ ':''}${esc(a.name)}</b>
      <span>${a.kills}</span><span>${metric(a)}</span><span>${a.skill?bmSkills[a.skill]+' '+a.level:'—'}</span></div>`).join('');
    el.innerHTML=`<div id="bm-end" data-key="${s.round+String(h)}">${H.renderEndedBanner(g.winner,h)}
      <div class="bm-summary"><div><div class="bm-select"><b>${title} · ${variants[mode][0]}</b><small>${s.elapsed.toFixed(1)} 秒</small></div>
      <div class="bm-line labels"><span>玩家</span><span>击倒</span><span>${mode==='stars'?'得分':mode==='relay'?'救人':'炸箱'}</span><span>技能等级</span></div>${rows}
      <button type="button" data-water-print class="gold">保存战报</button></div>
      <div class="bm-cinema"><canvas id="bm-final" class="game-cv" width="1144" height="968"></canvas><div id="bm-replay"></div></div>
      </div></div>`;
    const again=el.querySelector('.result-line button');
    if(again){again.disabled=true;setTimeout(()=>{if(again.isConnected)again.disabled=false},680)}
    if(bmSnap?.round!==s.round)tape.clear();
    tape.push(s,true);
    const cv=el.querySelector('#bm-final');
    const draw=(snapshot,at,dt,cut)=>{
      if(cut){bmFx=makeFx();bmRenderPos={}}
      else bmFx.step(dt);
      renderBombermanFrame(cv,snapshot,S.you,at,Math.max(.05,dt));
    };
    tape.show(el.querySelector('#bm-replay'),draw);
    el.querySelector('[data-water-print]').onclick=()=>{
      const {open,block,text,dot}=HallPrints;
      const ac=bmArena(s.map_id)[4],won=win.includes(S.you);
      const tied=mode==='stars'&&win.length>1;
      let result=g.winner?.cancelled?'本局不计分':'平局';
      if(won)result=tied?'并列第一':'本局获胜';
      else if(win.length)result=mode==='relay'?teamName[g.winner.team]+'胜出':'本局完成';
      open({key:'bomberman',accent:ac,info:()=>({
        frame:title,label:variants[mode][0]+' · '+s.elapsed.toFixed(1)+' 秒',
        result,
        detail:'击倒 '+me.kills+' 人 · 炸箱 '+me.crates+' 个 · '+(mode==='stars'?'总分 '+me.points:mode==='relay'?'救人 '+me.rescues+' 次':'拾取 '+me.taken+' 件')}),
        draw(c,w,height,names){
          const map=paintMap(s);
          c.drawImage(map,w*.5-112,0,224,189);
          const line=188/order.length;
          order.forEach((a,i)=>{
            const mine=a.id===S.you,y=198+line*i;
            block(c,10,y,w-20,line-4,7,mine?'#254660':'#182439');
            const mid=y+(line-4)*.5;
            dot(c,25,mid,5.2,teamInk[a.team]||a.color);
            text(c,names?a.name:mine?'我':'玩家 '+(i+1),40,mid,16,750,'#ffffff','left',169);
            if(win.includes(a.id))text(c,tied?'并列':'胜',216,mid,16,800,ac);
            text(c,'击倒 '+a.kills,287,mid,15,600,'#d6e7ff','center');
            text(c,(mode==='stars'?'得分 ':mode==='relay'?'救援 ':'炸箱 ')+metric(a),w-23,mid,16,750,ac,'right');
          });
        },
      });
    };
  }
  window.GameRenderers.bomberman={
    cleanup(){tape.clear();bmLayer=null;bmSnap=null;bmRenderPos={};bmFx=null;swap='';stopArcade()},
    onReconnect(){
      if(ArcadeKit.mounted==='bomberman')H.sendRaw({type:'bm_input',round:bmSnap?.round,dx:0,dy:0});
      stopArcade();tape.clear();
    },
    render(el,S,isHost){
      const g=S.game;
      if(g.phase==='lobby'){
        stopArcade();tape.clear();bmSnap=null;bmLobby(el,S,isHost);return;
      }
      if(g.phase==='ended'){bmEnd(el,S,isHost);return}
      if(ArcadeKit.mounted==='bomberman'&&document.getElementById('bm-cv')&&bmSnap?.round===g.round)return;
      stopArcade();tape.clear();swap='';
      ArcadeKit.mounted='bomberman';
      try{document.activeElement?.blur()}catch{}
      bmSnap=g.snap;noticeUntil=0;
      bmRenderPos={};bmFx=makeFx();
      bmLayer=null;bmKey='';
      const ability=g.options.skills?g.my_pick:'',mode=g.options.mode;
      el.innerHTML=`<div class="hud-bar bm-head">
        <span class="bm-zone" style="color:${bmArena(bmSnap.map_id)[4]}">${g.maps[bmSnap.map_id][0]}</span>
        <span>${mode==='stars'?'得分':mode==='relay'?'可动':'存活'} <b id="bm-alive">–</b></span>
        <span>${mode==='stars'?'剩余':'缩圈'} <b id="bm-sd">–</b></span>
        ${touchToggleBtnHtml('bm-touch')}
      </div>
      <canvas id="bm-cv" class="game-cv" width="1144" height="968" aria-label="水弹战场，可滑动控制移动"></canvas>
      <div class="bm-readout"><span id="bm-stats"></span><b id="bm-counter"></b>
        ${ability?'<div id="bm-level" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>':''}
      </div>
      <div class="bm-extra">${runners(bmSnap,S.you)}<span id="bm-feed"></span></div>
      <div class="bm-drops" role="group" aria-label="道具效果">
        ${[['bomb','水弹 +1'],['flame','火力 +1'],['speed','提速']].map(([kind,name])=>
          `<span><canvas data-drop="${kind}" width="72" height="72" aria-hidden="true"></canvas>${name}</span>`).join('')}
      </div>
      <div id="bm-touch" class="arcade-controls ${isTouchDevice()?'show':''}">
        <div class="touch-bar">
          <div class="joy-base" id="bm-joy" data-legend="移动"><div class="joy-knob"></div></div>
          <div class="bm-right">
          ${ability?`<button class="action-btn" id="bm-skill-btn">${drawIcon(ability)}<span>${bmSkills[ability]}</span><small id="bm-skill-time">就绪</small></button>`:''}
          <button class="action-btn danger" id="bm-bomb-btn"><span id="bm-action">放弹</span></button>
          </div>
        </div>
      </div>
      <div class="pc-hint">WASD / 方向键移动　·　空格放弹${ability?'　·　E 使用'+bmSkills[ability]:''}　·　离开水弹格后不能折返</div>`;
      for(const drop of el.querySelectorAll('[data-drop]')){
        const c=drop.getContext('2d');
        c.scale(2,2);
        prize(c,18,15,drop.dataset.drop,0);
      }
      bmHud(bmSnap,bmSnap.actors.find(a=>a.id===S.you));

      const inp = { dx: 0, dy: 0 };
      let lastInput=0;
      const sendInp = (bomb = false, skill = false) => {
        lastInput=performance.now();
        H.sendRaw({round:g.round,skill,type:'bm_input',dx:inp.dx,dy:inp.dy,bomb});
      };

      const held = new Set();
      const updKeys = () => {
        inp.dx = (held.has('KeyD') || held.has('ArrowRight') ? 1 : 0) - (held.has('KeyA') || held.has('ArrowLeft') ? 1 : 0);
        inp.dy = (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0) - (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0);
        sendInp(false);
      };
      const kd = (e) => {
        if (editing(e)) return;
        if (e.code === 'KeyE' && ability) {e.preventDefault();if(!e.repeat)sendInp(false,true);return}
        if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) sendInp(true); return; }
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
        if(!['KeyW','KeyS','KeyA','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code))return;
        if (!held.has(e.code)) { held.add(e.code); updKeys(); }
      };
      const ku = (e) => { if (held.delete(e.code)) updKeys(); };
      let swipe=null;
      const onBlur = () => { swipe=null;held.clear(); updKeys(); };
      window.addEventListener('keydown', kd);
      window.addEventListener('keyup', ku);
      window.addEventListener('blur', onBlur);

      let lastJoySend = 0, pendingMove = false;
      const joystick=(dx,dy)=>{
        // Thumb drift should not pull a player out of a one-tile corridor.
        inp.dx = Math.abs(dx)<Math.abs(dy)*.43 ? 0 : dx;
        inp.dy = Math.abs(dy)<Math.abs(dx)*.43 ? 0 : dy;
        const now = performance.now();
        pendingMove = !!(dx || dy) && now - lastJoySend < 32;
        if (!pendingMove) { lastJoySend = now; sendInp(false); }
      };
      const unbindJoy=bindJoystick(document.getElementById('bm-joy'),joystick);
      const field=el.querySelector('#bm-cv');
      field.onpointerdown=e=>{
        if(e.button!==0||swipe)return;
        e.preventDefault();
        field.setPointerCapture(e.pointerId);
        swipe={id:e.pointerId,x:e.clientX,y:e.clientY};
      };
      field.onpointermove=e=>{
        if(swipe?.id!==e.pointerId)return;
        const x=e.clientX-swipe.x,y=e.clientY-swipe.y,m=Math.hypot(x,y);
        if(m>38){swipe.x=e.clientX-38*x/m;swipe.y=e.clientY-38*y/m}
        const n=Math.max(23,m);
        if(m<5)joystick(0,0);else joystick(x/n,y/n);
      };
      field.onpointerup=field.onpointercancel=field.onlostpointercapture=e=>{
        if(swipe?.id===e.pointerId){swipe=null;joystick(0,0)}
      };
      const unbindBomb = bindHoldButton(document.getElementById('bm-bomb-btn'), () => sendInp(true));

      const unbindSkill=bindHoldButton(document.getElementById('bm-skill-btn'),()=>sendInp(false,true));
      let lastWide=innerWidth>innerHeight;
      const turn=()=>{
        if(!isTouchDevice()||lastWide===(innerWidth>innerHeight))return;
        lastWide=!lastWide;
        onBlur();
        requestAnimationFrame(()=>{if(document.getElementById('bm-cv'))ArcadeKit.fitStage(el)});
      };
      window.addEventListener('resize',turn);
      const hide=()=>{if(document.hidden)onBlur()};
      document.addEventListener('visibilitychange',hide);
      let rafId = 0, lastT = performance.now();
      const loop = (now) => {
        const dt = Math.min(0.05, (now - lastT) / 1000);
        lastT = now;
        const cv = document.getElementById('bm-cv');
        if (!cv) return;
        if (pendingMove && now - lastJoySend >= 32) { pendingMove = false; lastJoySend = now; sendInp(); }
        if((inp.dx||inp.dy) && now-lastInput>215)sendInp();
        bmFx.step(dt);
        if (bmSnap) renderBombermanFrame(cv, bmSnap, S.you, now, dt);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);

      setCleanup(() => {
        cancelAnimationFrame(rafId);
        window.removeEventListener('keydown', kd);
        window.removeEventListener('keyup', ku);
        window.removeEventListener('blur', onBlur);
        window.removeEventListener('resize',turn);
        unbindJoy(); unbindBomb(); unbindSkill();
        document.removeEventListener('visibilitychange',hide);
      });
    },
    onEvent(msg) {
      if (msg.type === 'bm_tick' && ArcadeKit.mounted === 'bomberman') {
        if(msg.state?.round!==bmSnap?.round)return;
        bmSnap = msg.state;tape.push(bmSnap);
        const me=bmSnap.actors.find(a=>a.id===H.getState()?.you);
        bmHud(bmSnap,me);
        const T = 44;
        for (const ev of (bmSnap.events || [])) {
          if (ev.k === 'boom') {
            bmFx.burst(ev.x*T,ev.y*T,'#6feffc',16,220,4,.44);
            bmFx.ring(ev.x * T, ev.y * T, '#96fbff', 44 * (ev.r || 2) * 0.6, 0.32);
            bmFx.shake(5); cue('splash',190);
          } else if (ev.k === 'brick') {
            bmFx.burst(ev.x * T, ev.y * T, '#d99b52', 10, 140, 4, 0.42);
          } else if (ev.k === 'pickup') {
            bmFx.ring(ev.x * T, ev.y * T, '#4ecdc4', 32, 0.35);
            if(ev.pid===me?.id){
              notify(({flame:'火力提升',bomb:'水弹容量提升',speed:'速度提升'})[ev.item]);
              cue('pickup',180);
            }
          } else if (ev.k === 'level' || ev.k==='skill') {
            const y=ev.y*T;
            bmFx.ring(ev.x*T,y,'#aefdec',49,.52);
            if(me?.id===ev.pid){
              notify(ev.k==='level'?'技能升级 · Lv.'+ev.level:bmSkills[ev.skill]+'已发动');
              if(ev.k==='level')cue('checkpoint');
              else if(ev.skill==='guard')cue('good');
              else if(ev.skill==='rush')cue('boost');
              else if(ev.skill==='pulse'||ev.skill==='pitch')cue('boost');
            }
          } else if(['rescue','trap','revive','star'].includes(ev.k)){
            const col=ev.k==='star'?'#ffd778':ev.k==='trap'?'#bff0ff':'#77ffd2';
            const tag={star:'星星 +1',trap:'被困',rescue:'救援成功',revive:'复活'}[ev.k];
            bmFx.ring(ev.x*T,ev.y*T,col,38,.47);
            if(ev.pid===me?.id||ev.helper===me?.id)notify(tag);
            if(ev.pid===me?.id||ev.helper===me?.id)cue({star:'pickup',trap:'bubble',rescue:'good',revive:'start'}[ev.k]);
          } else if (ev.k === 'pitch') {
            if(!reducedMotion.matches){
              const distance=Math.hypot(ev.sx-ev.x,ev.sy-ev.y);
              for(let i=1;i<distance*3;i++){
                const f=i/(distance*3);
                bmFx.ring(lerp(ev.sx,ev.x,f)*T,lerp(ev.sy,ev.y,f)*T,'#97fcff',7+f*3,.09+.21*f);
              }
            }
            bmFx.ring(ev.x*T,ev.y*T,'#ffe2a8',36,.4);
            if(ev.pid===me?.id)notify('投弹成功 · 留意水柱');
          } else if (ev.k === 'place') {
            cue('bubble',145);
          } else if (ev.k === 'crush') {
            cue('impact',950);
          } else if (ev.k === 'die') {
            bmFx.burst(ev.x * T, ev.y * T, ev.color || '#ff5c77', 26, 220, 6, 0.65);
            bmFx.shake(6);
            if(me?.color===ev.color)cue('die',400);
          }
        }
      }
    },
  };


  function ellipse(g,x,y,rx,ry,color,angle=0){
    g.beginPath();g.ellipse(x,y,rx,ry,angle,0,Math.PI*2);g.fillStyle=color;g.fill();
  }
  function shine(g,x,y,r,n=4){
    g.beginPath();
    for(let i=0;i<n*2;i++){
      const a=Math.PI*(i/n-.5),d=i%2?r*.42:r;
      g[i?'lineTo':'moveTo'](x+Math.cos(a)*d,y+Math.sin(a)*d);
    }
    g.closePath();
  }
  function prize(ctx,x,y,kind,now){
    ctx.save();ctx.translate(x,y);ctx.lineWidth=1.9;ctx.lineCap='round';ctx.lineJoin='round';
    const golden=kind==='star';
    const primary={star:'#ffcb4c',bomb:'#9cfbff',flame:'#ff895e',speed:'#acffa9'}[kind];
    const dark={star:'#fb8630',bomb:'#6566e3',flame:'#ca2b49',speed:'#30886d'}[kind];
    ellipse(ctx,0,15.1,13,4.1,'#05132d70');
    const wave=Math.sin(now*.0042+(x+y)/33);
    ctx.translate(0,2.1*wave);
    const g=ctx.createRadialGradient(-5,-5,1,0,0,golden?23:14);
    g.addColorStop(0,'#fff5b6');g.addColorStop(.57,primary);g.addColorStop(1,dark);
    if(golden){
      ctx.rotate(wave*.14);bmDot(ctx,0,0,20,primary+'36');
      for(const i of [-1,1]){
        shine(ctx,i*14,8*wave*i,3.1+i*wave);
        ctx.fillStyle='#fff4ab';ctx.fill();
      }
      shine(ctx,0,1,17,5);
      ctx.fillStyle=g;ctx.strokeStyle='#7e461e';ctx.lineWidth=3.8;ctx.stroke();ctx.fill();
      ctx.strokeStyle='#fffdc3';ctx.lineWidth=1.5;ctx.stroke();
      shine(ctx,-1,-2,7,5);ctx.fillStyle='#fff8bd';ctx.fill();
    }else{
      bmBox(ctx,-14,-13,28,29,9,dark);
      bmBox(ctx,-14,-15,28,27,9,g);ctx.strokeStyle='#fffcde';ctx.lineWidth=1.5;ctx.stroke();
      bmBox(ctx,-11,-12,22,22,7,'#18243ec9');
      if(kind==='flame'){
        ctx.fillStyle='#ff7b46';
        ctx.beginPath();ctx.moveTo(-1,-10);ctx.bezierCurveTo(1,-3,-9,-3,-7,4);
        ctx.bezierCurveTo(-5,12,10,10,7,-2);ctx.lineTo(4,0);ctx.quadraticCurveTo(5,-7,-1,-10);ctx.fill();
        ellipse(ctx,-.4,4,3.2,4.6,'#ffe492',.24);
      }else if(kind==='bomb'){
        bmDot(ctx,0,1,7.2,'#5bb5fa');ctx.strokeStyle='#fdffff';ctx.stroke();
        ellipse(ctx,-2.3,-1.8,2.6,1.55,'white',-.63);
        shine(ctx,5,-7,4.5);ctx.fillStyle='#ffdc7a';ctx.fill();
      }else{
        ctx.fillStyle=primary;
        for(const i of [-3,3]){
          ctx.beginPath();ctx.moveTo(0,i-5);ctx.lineTo(7,i+2);ctx.lineTo(7,i+6);
          ctx.lineTo(0,i);ctx.lineTo(-7,i+6);ctx.lineTo(-7,i+2);ctx.closePath();ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  // A different head silhouette for each seat also identifies players when
  // the room happens to assign two similar colours.
  function swimmer(g,a,x,y,idx,now,mine,team){
    const speed=a.moving&&!a.trap&&!reducedMotion.matches;
    const stride=speed?Math.sin(now*.019)*3.1:0;
    const bob=speed?Math.abs(stride)*.9:Math.sin(now*.0032+idx)*.6;
    const edge=mine?'#ffe796':teamInk[a.team]||'#edf9ff';
    const [u,v]={left:[-3,0],right:[3,0],up:[0,-3],down:[0,1.5]}[a.facing];
    g.save();g.translate(x,y);g.lineJoin='round';
    if(a.rush&&now){
      const [dir,ver]={up:[0,1],down:[0,-1],left:[1,0],right:[-1,0]}[a.facing];
      for(let j=4;j>0;j--)bmDot(g,dir*j*8,ver*j*8,11-j*1.6,'#a9ffe392');
    }
    ellipse(g,0,13,17.2,6.3,'#05163389');
    if(mine||team){g.strokeStyle=edge;g.lineWidth=2.1;g.stroke()}
    for(const d of [-1,1]){
      ellipse(g,d*7,12+d*stride,5.2,4,'#152740',d*.24);
      ellipse(g,d*7,11+d*stride,3.9,2.7,'#e1f5ff',d*.24);
    }
    g.translate(0,-bob);
    g.rotate(speed?stride*.022:0);
    const gel=g.createRadialGradient(-5,-9,2,1,1,23);
    gel.addColorStop(0,'#fffcdd');gel.addColorStop(.45,a.color);gel.addColorStop(.7,a.color);gel.addColorStop(1,'#233151');
    const outline=w=>{g.strokeStyle='#0c1e39';g.lineWidth=w;g.stroke()};
    for(const d of [-1,1]){
      g.save();g.scale(d,1);
      switch(idx%6){
        case 0: // Paw ears
          g.beginPath();g.moveTo(3,-12);g.lineTo(14,-20);g.lineTo(15,-3);
          g.closePath();g.fillStyle=a.color;outline(3);g.fill();
          g.beginPath();g.moveTo(7,-12);g.lineTo(12.7,-16.4);g.lineTo(13,-8);
          g.fillStyle='#ffe3cf';g.fill();break;
        case 1:
          bmDot(g,9.5,-12.5,6,a.color);outline(2.2);
          bmDot(g,9.6,-13,4,'#edffda');bmDot(g,10,-13.5,2.2,'#151d42');break;
        case 2:
          ellipse(g,8,-15,4.8,9,a.color,.23);outline(2.1);
          ellipse(g,8,-16,2,5.5,'#ffcbb3',.23);break;
        case 3:
          ellipse(g,10,-13.6,6.1,5.8,a.color);outline(2.2);bmDot(g,10,-13,3.5,'#ffeccc');break;
        case 4:
          ellipse(g,14,1,5.2,8.5,'#deecff',-.36);outline(2);
          ellipse(g,15,1,3.4,5.1,a.color,-.36);break;
        default:
          g.beginPath();g.moveTo(1,-8);g.lineTo(10,-21);g.lineTo(11,-8);g.fillStyle='#ffde61';outline(2);g.fill();break;
      }
      g.restore();
    }
    bmBox(g,-15.8,-14.7,31.6,28.1,13,gel);outline(2.55);
    bmBox(g,-14.4,-13.2,28.8,25.1,12,'#0000');g.strokeStyle=edge+'af';g.lineWidth=1.55;g.stroke();
    g.save();g.translate(u,v);
    bmBox(g,-11.8,-7.5,23.6,15.6,7,'#ffebcd');outline(1.4);
    for(const d of [-1,1]){
      ellipse(g,d*8.45,3.1,2.25,1.3,'#f28e83a6');
      if(a.trap){
        g.beginPath();g.moveTo(d*6.6,-1.8);g.lineTo(d*3.4,.5);g.lineTo(d*6.6,2.8);outline(2.1);
      }else{
        const blink=now>0&&(now*.001+idx*1.27)%4.1<.105;
        ellipse(g,d*5.15,-.6,2.1,blink?.68:3.15,'#102343');
        if(!blink)bmDot(g,d*5.15-.4,-1.9,.75,'#fff');
      }
    }
    g.beginPath();g.arc(0,a.trap?5:1.5,2.42,a.trap?Math.PI:0,a.trap?2*Math.PI:Math.PI);outline(1.4);
    g.restore();
    ellipse(g,-6.2,-9.7,4.25,1.72,'#fffafaab',-.32);
    if(a.guard||a.trap){
      const trapped=a.trap>0;
      const rad=trapped?23:21;
      const shield=g.createRadialGradient(-3,-3,10,0,0,rad);
      shield.addColorStop(0,'#8efffd18');shield.addColorStop(1,trapped?'#48b9ffae':'#b4ffec5c');
      bmDot(g,0,0,rad,shield);g.strokeStyle=trapped?'#82dfff':'#befff2';g.lineWidth=2;g.stroke();
      ellipse(g,-9,-15,6,2.5,'#f5ffffba',-.53);
      if(trapped){
        g.beginPath();g.arc(0,0,rad+2,-Math.PI/2,-Math.PI/2+2*Math.PI*a.trap/5);
        g.strokeStyle='#ffd165';g.lineWidth=3;g.stroke();
      }else{
        for(let i=0;i<3;i++){
          const a=now*.003+i*2.094;
          shine(g,Math.cos(a)*21,Math.sin(a)*21,3.7);
          g.fillStyle='#e6fff1';g.fill();
        }
      }
    }
    g.restore();
    return bob;
  }

  function waterWall(g,key,seed,ink,accent){
    g.save();g.translate(22,17.5);
    if(key==='koi'){
      ellipse(g,0,0,13,11,'#317861');
      ellipse(g,.5,-1,13,11,'#95d84d');
      g.beginPath();g.moveTo(0,0);g.lineTo(14,2);g.lineTo(11,8);
      g.fillStyle='#317861';g.fill();
      for(let i=0;i<6;i++){
        g.rotate(Math.PI/3);
        ellipse(g,4,0,5,2.5,seed%2?'#fff3de':'#ffc4d2');
      }
      bmDot(g,0,0,3,'#ffd169');
    }else if(key==='petal'){
      g.rotate(.3*seed);
      for(let i=0;i<5;i++){
        g.rotate(2*Math.PI/5);
        ellipse(g,6,1.5,6,3,'#8c425e70');
        ellipse(g,6,0,6,3.5,'#ffe8df');
      }
      bmDot(g,0,0,3.2,'#f8af33');
    }else if(key==='honey'){
      for(const [y,x] of [[-6,0],[4,-6],[4,6]]){
        g.beginPath();
        for(let i=0;i<6;i++)g.lineTo(x+Math.sin(i*Math.PI/3)*6,y+Math.cos(i*Math.PI/3)*6);
        g.closePath();g.fillStyle=ink;g.strokeStyle='#ffe280';g.fill();g.stroke();
      }
    }else if(key==='orbit'){
      g.rotate(-.42);
      bmDot(g,0,0,8.8,seed%2?'#b794ff':'#7df3ff');
      g.strokeStyle='#effdff';g.lineWidth=2.5;
      g.beginPath();g.ellipse(0,0,14,3.6,0,0,Math.PI);g.stroke();
      bmDot(g,-3,-4,2,'#f5ffffab');
    }else if(key==='night'){
      g.rotate(Math.PI*.25);
      bmBox(g,-8,-8,16,16,3,ink);
      bmBox(g,-6,-6,12,12,2,accent);
      bmBox(g,-4,-4,8,8,2,'#493475');
    }else if(key==='port'){
      bmDot(g,0,0,11.4,'#f77257');
      for(let i=0;i<4;i++){
        g.rotate(Math.PI*.5);
        bmBox(g,-3,-11.5,6,7,1.5,'#fff4cd');
      }
      bmDot(g,0,0,6.5,ink);
    }else if(key==='dune'){
      g.beginPath();g.moveTo(-13,8);g.lineTo(0,-11);g.lineTo(13,8);g.fillStyle=ink;g.fill();
      g.beginPath();g.moveTo(-12,7);g.lineTo(0,-10);g.lineTo(2,7);g.fillStyle=accent;g.fill();
      bmDot(g,9,-7,3.7,'#fff5ae');
    }else if(key==='grove'){
      g.rotate(seed*.46);
      for(let i=0;i<4;i++){
        g.rotate(Math.PI*.5);
        ellipse(g,6,0,6.2,4.7,'#a3ed89');ellipse(g,5,0,4,.8,'#359962');
      }
      bmDot(g,0,0,2.8,'#feea85');
    }else{
      g.strokeStyle=accent;g.lineWidth=2.5;
      for(let i=0;i<6;i++){
        g.rotate(Math.PI/3);g.beginPath();g.moveTo(0,0);g.lineTo(0,-13);
        g.moveTo(-4,-10);g.lineTo(0,-6);g.lineTo(4,-10);g.stroke();
      }
    }
    g.restore();
  }

  // Keep the preview tied to the referee's exact tile. A diagonal stick
  // still aims down one row or column. Never imply a throw can cross a wall.
  function pitchGuide(ctx, me, tile, now){
    const [dy,dx]={left:[0,-1],right:[0,1],up:[-1,0],down:[1,0]}[me.facing];
    const row=Math.floor(me.y),col=Math.floor(me.x);
    const [targetRow,targetCol]=me.target||[row+dy,col+dx];
    const cells=Math.abs(targetRow-row)+Math.abs(targetCol-col);
    const x=(targetCol+.5)*tile,y=(targetRow+.5)*tile;
    const active=Boolean(me.target),tone=active?'#8afff2':'#ff9a80';
    ctx.save();ctx.translate(x,y);ctx.lineJoin='round';ctx.lineCap='round';
    ctx.fillStyle=active?'#09425c99':'#5b101179';
    ctx.beginPath();ctx.arc(0,0,16,0,Math.PI*2);ctx.fill();
    ctx.beginPath();
    if(active){
      const wave=1.4*Math.sin(now*.008);
      ctx.arc(0,0,13+wave,0,Math.PI*2);
      for(let i=0;i<4;i++){
        ctx.moveTo(8,0);ctx.lineTo(19,0);
        ctx.rotate(Math.PI/2);
      }
      ctx.rotate(Math.atan2(dy,dx));
      for(let n=1;n<cells;n++){
        const u=-tile*n+wave;
        ctx.moveTo(u-4,-6);ctx.lineTo(u+3,0);ctx.lineTo(u-4,6);
      }
    }else{
      ctx.moveTo(-7,-7);ctx.lineTo(7,7);ctx.moveTo(7,-7);ctx.lineTo(-7,7);
    }
    ctx.lineWidth=6;ctx.strokeStyle='#092643';ctx.stroke();
    ctx.lineWidth=3;ctx.strokeStyle=tone;ctx.stroke();
    ctx.restore();
    return {x,y};
  }

  function renderBombermanFrame(cv, snap, you, now, dt) {
    const ctx = cv.getContext('2d');
    const T = 44;
    if(reducedMotion.matches)now=0;
    ctx.save();
    ctx.scale(2,2);
    const key=snap.map_id+snap.grid.map(r=>r.join('')).join('/');
    if(!bmLayer||key!==bmKey){
      bmKey=key;bmLayer=paintMap(snap);
    }
    ctx.drawImage(bmLayer,0,0,572,484);
    bmFx.applyShake(ctx);
    for(const [tile,kind] of Object.entries(snap.items)){
      const [r,c]=tile.split(',').map(Number);
      prize(ctx,(c+.5)*T,(r+.5)*T,kind,now);
    }
    for(const [r,c] of snap.stars)prize(ctx,(c+.5)*T,(r+.5)*T,'star',now);
    // Warn only along open blast paths; the first crate absorbs the wave.
    for (const b of snap.bombs || []) {
      if (b.t > 1.1) continue;
      ctx.fillStyle = b.t < 0.45 ? '#ff5a475e' : '#ffc75a36';
      ctx.strokeStyle = b.t < 0.45 ? '#ff8469' : '#ffc75a99';
      ctx.lineWidth = 2;
      for (const [dr,dc] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        for (let n = 1; n <= b.range; n++) {
          const r = b.r + dr*n, c = b.c + dc*n;
          const cell = snap.grid[r]?.[c];
          if (cell === 1 || cell == null) break;
          ctx.fillRect(c*T+2, r*T+2, T-4, T-4);
          ctx.strokeRect(c*T+4, r*T+4, T-8, T-8);
          if (cell === 2) break;
        }
      }
    }
    if(snap.closing){
      for(const [r,c] of snap.upcoming.slice(1)){
        if(snap.grid[r]?.[c]===1)continue;
        ctx.fillStyle='#ff4d6c36';ctx.fillRect(c*T,r*T,T,T);
        ctx.strokeStyle='#fa7582aa';ctx.lineWidth=1;
        ctx.strokeRect(c*T+3,r*T+3,T-6,T-6);
      }
      const [r,c] = snap.closing;
      ctx.strokeStyle = '#ff4769'; ctx.lineWidth = 4;
      ctx.strokeRect(c*T+3, r*T+3, T-6, T-6);
      ctx.fillStyle = '#ff476944'; ctx.fillRect(c*T, r*T, T, T);
    }

    // Bombs with pulsing warning + fuse spark
    for (const b of (snap.bombs || [])) {
      const cx = (b.c + 0.5) * T, cy = (b.r + 0.5) * T;
      const urgent = b.t < 0.7;
      const rad = 17.2 + Math.sin(now * (urgent ? 0.028 : 0.011)) * (urgent ? 1.7 : 1);
      ctx.beginPath(); ctx.ellipse(cx, cy + 14, 13, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fill();
      const grad = ctx.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, rad);
      grad.addColorStop(0, urgent ? '#ffbd88' : b.strong?'#ffee9a':'#adf9ff');
      grad.addColorStop(1, urgent ? '#c9235b' : b.strong?'#de6943':'#1c56e3');
      ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fillStyle = grad; ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, 19, -Math.PI/2, -Math.PI/2 + (1 - b.p)*Math.PI*2);
      ctx.strokeStyle = urgent ? '#ff7059' : '#ffe28f'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle='#ffffffbf';ctx.beginPath();ctx.ellipse(cx-6,cy-7,6,3,-.6,0,Math.PI*2);ctx.fill();
      if(b.owner===you||b.strong){
        ctx.font='850 15px system-ui';ctx.fillStyle='#ffffff';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.lineWidth=2.4;ctx.strokeStyle='#133468';ctx.strokeText(String(b.range),cx,cy+1);ctx.fillText(String(b.range),cx,cy+1);
      }
      // Fuse spark
      ctx.beginPath(); ctx.arc(cx + 8, cy - 13, 3.5 + Math.sin(now/39) * 1.6, 0, Math.PI * 2);
      ctx.fillStyle = '#ffd166'; ctx.fill();
    }

    // Propagating water columns: an opaque core, a blue rim and drifting droplets.
    for (const f of snap.flames) {
      const cx=(f.c+.5)*T,cy=(f.r+.5)*T;
      const k=Math.max(0,f.p), span=13+7*k;
      ctx.save();ctx.translate(cx,cy);
      ctx.globalAlpha=Math.min(1,k*2);
      if(f.tag==='v')ctx.rotate(Math.PI/2);
      const major=f.tag==='c'?span+3:23;
      const water=ctx.createLinearGradient(0,-span,0,span);
      for(const [i,c] of [[0,'#3780ff'],[.36,'#4eeaff'],[.5,'#fff'],[.75,'#85faff'],[1,'#195ed4']]) water.addColorStop(i,c);
      bmBox(ctx,-major,-span,major*2,2*span,10,water);
      for(let n=0;n<4;n++){
        const theta=n*1.57+f.r*.8+k;
        bmDot(ctx,Math.cos(theta)*(24-9*k),Math.sin(theta)*(24-9*k),1+3*k,'#f2ffff');
      }
      ctx.restore();
    }

    const me=snap.actors.find(a=>a.id===you);
    const aim=me?.alive&&!me.trap&&me.charged&&me.skill==='pitch'?pitchGuide(ctx,me,T,now):null;
    if(me?.blocked){
      const [r,c]=me.blocked;
      ctx.save();ctx.translate((c+.5)*T,(r+.5)*T);
      ctx.strokeStyle='#ffc473';ctx.lineWidth=3;
      ctx.beginPath();ctx.roundRect(-20,-20,40,40,9);ctx.stroke();
      ctx.restore();
    }
    // Draw the local swimmer last. Reserve label rectangles in priority
    // order so adjacent players can still tell which bubble needs a rescue.
    const tagSize=Math.max(15,Math.min(19,6*(fieldScales.get(cv)||2.8)));
    const all=snap.actors,marks=[];
    const active=all.filter(a=>a.alive).sort((a,b)=>Number(a.id===you)-Number(b.id===you)||a.y-b.y);
    for (const a of active){
      const rp=bmRenderPos[a.id]??={x:a.x,y:a.y};
      const cut=Math.hypot(rp.x-a.x,rp.y-a.y)>1.32;
      const alpha=cut||dt>=.05?1:1-Math.exp(-dt*(you===a.id?60:37));
      rp.x=lerp(rp.x,a.x,alpha);
      rp.y=lerp(rp.y,a.y,alpha);
      const cx=rp.x*T,cy=rp.y*T;
      const mine=you===a.id;
      const bob=swimmer(ctx,a,cx,cy,all.indexOf(a),now,mine,!!a.team);
      marks.push({a,cx,cy:cy-bob,mine});
    }
    // A trapped player has to see the fuse in the next cell. Keep all
    // nameplates off bombs, including when the nearest exit is directly up.
    const occupied=(snap.bombs||[]).map(b=>({x:(b.c+.5)*T,y:(b.r+.5)*T,b}));
    for(const {x,y,b} of occupied){
      if(!marks.some(m=>Math.abs(m.cx-x)<22&&Math.abs(m.cy-y)<22))continue;
      ctx.save();ctx.lineCap='round';
      ctx.beginPath();ctx.arc(x,y,20,-Math.PI/2,Math.PI*1.5);
      ctx.strokeStyle='#280d35bb';ctx.lineWidth=4.5;ctx.stroke();
      ctx.beginPath();ctx.arc(x,y,20,-Math.PI/2,-Math.PI/2+(1-b.p)*Math.PI*2);
      ctx.strokeStyle=b.t<.7?'#ff555c':'#ffd268';ctx.lineWidth=3;ctx.stroke();
      ctx.restore();
    }
    if(aim)occupied.push(aim);
    const used=[];
    const myTeam=me?.team;
    marks.sort((a,b)=>Number(b.mine)-Number(a.mine)||b.a.trap-a.a.trap);
    for(const {a,cx,cy,mine} of marks){
      ctx.save();
      ctx.font='800 '+tagSize+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
      const buddy=!!a.team&&a.team===myTeam;
      const tag=a.trap?(buddy?'救 ':'困 ')+Math.ceil(a.trap)+'s':
        mine?'我':(buddy?'友 ':'')+Array.from(a.name).slice(0,4).join('');
      const w=ctx.measureText(tag).width+13,h=tagSize+6;
      const px=Math.max(w*.5+3,Math.min(569-w*.5,cx));
      const up=cy-24-h*.5,down=cy+23+h*.5;
      let py;
      for(const v of [up,down,up-h-3,down+h+3]){
        if(v<h*.5||v>484-h*.5)continue;
        if(occupied.some(b=>Math.abs(b.x-px)<w*.5+19&&Math.abs(b.y-v)<h*.5+20))continue;
        if(!used.some(p=>Math.abs(px-p.x)<(w+p.w)/2+1&&Math.abs(v-p.y)<h+1)&&
          !marks.some(m=>Math.abs(m.cx-px)<w/2+12&&Math.abs(m.cy-v)<h/2+15)){py=v;break}
      }
      if(py==null&&(!mine&&!a.trap||occupied.some(b=>Math.abs(b.x-px)<w*.5+19&&Math.abs(b.y-up)<h*.5+20))){
        ctx.restore();continue;
      }
      py??=Math.max(h*.5,up);
      used.push({x:px,y:py,w});
      const tone=mine?'#ffd974':teamInk[a.team]||'#ffffff';
      bmBox(ctx,px-w/2,py-h/2,w,h,8,mine?'#ffe585':'#071a36d9');
      if(a.team){ctx.lineWidth=1.8;ctx.strokeStyle=teamInk[a.team];ctx.stroke()}
      ctx.fillStyle=mine?'#3a1930':tone;ctx.fillText(tag,px,py+.5);
      if(mine){
        const dir=py<cy?1:-1;
        ctx.beginPath();ctx.moveTo(px-5,py+dir*(h*.5-1));ctx.lineTo(px+5,py+dir*(h*.5-1));
        ctx.lineTo(px,py+dir*(h*.5+4));ctx.fillStyle='#ffe585';ctx.fill();
      }
      ctx.restore();
    }
    bmFx.draw(ctx);
    ctx.restore();

  }
  function bmBox(ctx,x,y,w,h,r,color){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=color;ctx.fill();
  }
  function bmDot(ctx,x,y,r,color){
    ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  }
  // Keep the static painted tiles out of the 60 fps loop.
  function paintMap(snap){
    const cv=document.createElement('canvas');cv.width=1144;cv.height=968;
    const ctx=cv.getContext('2d');ctx.scale(2,2);
    const [base,alt,stone,side,light,top,wood]=bmArena(snap.map_id);
    const grad=(c1,c2,h=40)=>{const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,c1);g.addColorStop(1,c2);return g};
    const stroke=(x,y,u,v,w,col)=>{ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke()};
    for(let r=0;r<11;r++)for(let c=0;c<13;c++){
      ctx.save();ctx.translate(44*c,44*r);
      const v=snap.grid[r][c],edge=!c||!r||c===12||r===10,seed=(c*13+r*83)%23;
      ctx.fillStyle=(c+r)%2?base:alt;ctx.fillRect(0,0,44,44);
      stroke(0,1,44,1,1,'#06163025');stroke(1,0,1,44,1,'#06163025');
      if(!v){
        if(snap.map_id==='petal'&&seed%3===0){
          ellipse(ctx,13,16,5,2.7,'#ffeada50',.75+seed);
          ellipse(ctx,25,21,4,2.1,'#fff5ea3e',-.65);
        }else if(snap.map_id==='honey'&&seed%3===0){
          bmDot(ctx,13,16,2.5,'#ffd78165');bmDot(ctx,21,9,1.8,'#ffd78165');
        }else if(snap.map_id==='koi'){
          ellipse(ctx,14,17,8,2.5,'#b6fcff22',.15*seed);ellipse(ctx,23,26,6,1.6,'#b6fcff2b',.15*seed);
        }else if(snap.map_id==='orbit'){
          shine(ctx,12+seed,15+seed%7,2+seed%4);
          ctx.fillStyle='#fff8cf80';ctx.fill();
          bmDot(ctx,34-seed,32,.87,'#ffd4da');
        }else if(snap.map_id==='night'){
          stroke(1,1,8,1,1.6,'#8b82ff99');stroke(1,1,1,8,1.6,'#8b82ff99');
        }else if(snap.map_id==='port'){
          for(const x of [8,22,36])stroke(x,3,x,40,2,'#0e2f5133');
        }else if(snap.map_id==='ice'){
          stroke(9,13,20,6,2,'#84cfff26');stroke(12,18,24,10,1,'#84cfff26');
        }else if(seed%3===0){
          for(let i=0;i<3;i++)stroke(10+seed+i*4,32-seed,9+seed+i*5,28-seed-i%2*3,1.6,light+'42');
        }
      }else if(v===1){
        bmBox(ctx,1,1,42,43,7,'#071932');bmBox(ctx,1,1,42,41,7,side);
        bmBox(ctx,1,1,42,34,7,grad(stone,side,54));
        bmBox(ctx,4,3,36,28,5,grad(stone,side,72));
        stroke(8,3,35,3,2,light+'bd');stroke(3,8,3,25,1.5,'#ffffff54');
        stroke(7,33,36,33,1.8,'#08132a55');
        if(!edge||(r+c)%3===0){
          waterWall(ctx,snap.map_id,seed,side,light);
        }else for(const x of [10,34]){
          bmDot(ctx,x,17,2.7,side);bmDot(ctx,x,16,2,light+'ad');
        }
        if(edge)bmBox(ctx,0,0,44,44,0,'#07183738');
      }else{
        bmBox(ctx,2,3,40,41,6,'#04111f85');bmBox(ctx,2,1,40,40,5,wood);
        bmBox(ctx,3,2,38,34,4,grad(top,wood,52));bmBox(ctx,7,6,30,26,2,wood);
        for(let j=0;j<3;j++)bmBox(ctx,8+10*j,8,8,22,1,grad(top,wood,40));
        stroke(8,30,35,8,6,wood);stroke(8,28,35,7,5,top);
        stroke(7,3,37,3,1.8,'#fff0c098');
        for(const x of [6,37])for(const y of [5,32])bmDot(ctx,x,y,1.55,'#48324a');
      }
      ctx.restore();
    }
    return cv;
  }
})();
