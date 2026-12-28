/* Shared input, effects, lifecycle and score sheets for the five arcade boards. */
window.ArcadeKit=(()=>{
  'use strict';
  const H = window.Hub;
  const esc = H.esc;

  let activeCleanup = null;
  let activeMountKey = null;

  // Coalesce simultaneous hits within this board. Reset the gates on rematch.
  const nextCue = new Map();
  function cue(type, gap=110, channel=type) {
    const now=performance.now();
    if(document.hidden || now < (nextCue.get(channel)||0))return;
    nextCue.set(channel,now+gap);
    H.sfx(type);
  }

  const reducedMotion = {get matches(){return RoomUI.reduced()}};
  function setText(id, value) {
    const el = document.getElementById(id);
    if (el && (window.ArcadeLang?.source?.(el)??el.textContent) !== String(value)) el.textContent = value;
  }
  // Text scales against the displayed field, not just its bitmap resolution.
  const fieldScales = new WeakMap();
  function playerLabel(ctx, text, x, y, mine) {
    const cv = ctx.canvas;
    const size = Math.max(13, Math.min(29, 10 * (fieldScales.get(cv) || 1)));
    ctx.save();
    ctx.font = `700 ${size}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    const label = Array.from(text).slice(0, 8).join('');
    const w = ctx.measureText(label).width;
    const px = Math.min(cv.width - w/2 - 7, Math.max(w/2 + 7, x));
    const py = Math.max(size+8, y);
    ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.28;
    ctx.strokeStyle = '#051124da'; ctx.strokeText(label, px, py);
    ctx.fillStyle = mine ? '#ffe9a1' : '#fff'; ctx.fillText(label, px, py);
    ctx.restore();
  }
  function editing(e) {
    return e.isComposing || e.ctrlKey || e.metaKey || e.altKey ||
      document.activeElement?.matches('input, textarea, select, [contenteditable]') ||
      document.querySelector('#modal-root .modal-bg');
  }
  function stopArcade() {
    nextCue.clear();
    activeMountKey = null;
    if (activeCleanup) { activeCleanup(); activeCleanup = null; }
  }
  function setCleanup(fn) {
    if (activeCleanup) activeCleanup();
    const field = document.querySelector('#game-stage .game-cv');
    const observer = new ResizeObserver(entries => {
      const w = entries[0]?.contentRect.width;
      if (w) fieldScales.set(field, field.width / w);
    });
    if (field) observer.observe(field);
    activeCleanup = () => { observer.disconnect(); fn(); };
    window.GameRenderers._cleanup = stopArcade;
    // Wait for the first HUD update before measuring. Some games receive
    // their field and controls several frames after leaving the lobby.
    const cleanup = activeCleanup;
    requestAnimationFrame(() => {
      if (cleanup === activeCleanup) fitStage(document.getElementById('game-stage'));
    });
  }
  function fitStage(stage) {
    if (!stage?.isConnected || document.querySelector('#modal-root .modal-bg')) return;
    const rect = stage.getBoundingClientRect();
    const end = rect.bottom + scrollY;
    if (end <= innerHeight + 3) {
      // A full-height match that fits with its toolbar should keep the
      // home, sound and chat buttons completely visible after a rotation.
      if (scrollY > 1) window.scrollTo({ top: 0, behavior: 'instant' });
    } else if (rect.top < 0 || rect.bottom > innerHeight + 1) {
      stage.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
  function respawnLabel(me) {
    return me.respawn ? `${me.respawn.toFixed(1)} 秒后复活` : '准备复活';
  }

  function isTouchDevice() {
    return ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.innerWidth <= 900;
  }

  function touchToggleBtnHtml(ctrlId) {
    return `<button class="sm sec touch-switch" aria-controls="${ctrlId}" aria-expanded="${isTouchDevice()}" onclick="GameRenderers._toggleArcadeTouch('${ctrlId}',this)">${isTouchDevice() ? '收起按键' : '触屏按键'}</button>`;
  }

  window.GameRenderers._toggleArcadeTouch = function (ctrlId, btn) {
    const el = document.getElementById(ctrlId);
    if (!el) return;
    const isVis = getComputedStyle(el).display !== 'none';
    btn.textContent = isVis ? '触屏按键' : '收起按键';
    btn.setAttribute('aria-expanded', String(!isVis));
    if (isVis) {
      el.classList.remove('show');
      el.classList.add('force-hide');
      if (btn) { btn.classList.remove('teal'); btn.classList.add('sec'); }
    } else {
      el.classList.remove('force-hide');
      el.classList.add('show');
      if (btn) { btn.classList.remove('sec'); btn.classList.add('teal'); }
    }
  };

  // ==================== SHARED PARTICLES & SHAKE ====================
  function makeFx() {
    const parts = [];
    const floats = [];
    let shake = 0;
    return {
      burst(x, y, color, n = 16, spd = 160, size = 4, life = 0.48) {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * Math.PI * 2;
          const v = spd * (0.35 + Math.random() * 0.85);
          parts.push({
            x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
            c: color, s: size * (0.6 + Math.random() * 0.8),
            t: life * (0.6 + Math.random() * 0.5), maxT: life,
          });
        }
      },
      ring(x, y, color, maxR = 45, life = 0.35) {
        parts.push({ ring: true, x, y, c: color, maxR, t: life, maxT: life });
      },
      popup(x, y, text, color = '#ffd166', fontSize=17) {
        floats.push({ x, y, text, c: color, fontSize, t: 1.0, maxT: 1.0 });
      },
      shake(amt) { if (!reducedMotion.matches) shake = Math.max(shake, amt); },
      step(dt) {
        shake = Math.max(0, shake - dt * 28);
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i];
          p.t -= dt;
          if (p.t <= 0) { parts.splice(i, 1); continue; }
          if (!p.ring) {
            p.x += p.vx * dt; p.y += p.vy * dt;
            p.vx *= 0.94; p.vy *= 0.94;
          }
        }
        for (let i = floats.length - 1; i >= 0; i--) {
          const f = floats[i];
          f.t -= dt; f.y -= 36 * dt;
          if (f.t <= 0) floats.splice(i, 1);
        }
      },
      applyShake(ctx) {
        if (shake > 0.2) {
          ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        }
      },
      draw(ctx) {
        for (const p of parts) {
          const k = Math.max(0, p.t / p.maxT);
          ctx.save();
          ctx.globalAlpha = k;
          if (p.ring) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.maxR * (1 - k), 0, Math.PI * 2);
            ctx.strokeStyle = p.c; ctx.lineWidth = 3 * k; ctx.stroke();
          } else {
            ctx.fillStyle = p.c;
            ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1, p.s * k), 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
        for (const f of floats) {
          const k = Math.max(0, f.t / f.maxT);
          ctx.save();
          ctx.globalAlpha = Math.min(1, k * 1.4);
          ctx.font = '900 '+f.fontSize+'px -apple-system,sans-serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3; ctx.strokeStyle = '#000';
          ctx.strokeText(f.text, f.x, f.y);
          ctx.fillStyle = f.c;
          ctx.fillText(f.text, f.x, f.y);
          ctx.restore();
        }
      },
    };
  }

  // ==================== SHARED VIRTUAL ANALOG JOYSTICK ====================
  function handleInterrupt(lost){
    const hide=()=>{if(document.hidden)lost()};
    window.addEventListener('blur',lost);
    window.addEventListener('orientationchange',lost);
    document.addEventListener('visibilitychange',hide);
    return ()=>{
      window.removeEventListener('blur',lost);
      window.removeEventListener('orientationchange',lost);
      document.removeEventListener('visibilitychange',hide);
    };
  }
  function bindJoystick(el, onVec) {
    if (!el) return () => {};
    const knob = el.querySelector('.joy-knob');
    let activeId = null;

    const updateFromEvent = (e) => {
      const r = el.getBoundingClientRect();
      const maxR = Math.max(18, (r.width - (knob?.offsetWidth || 40)) * 0.56);
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      if (knob) knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const mag = Math.min(1, dist / maxR);
      if (mag < 0.14) onVec(0, 0, false);
      else onVec(dx / maxR, dy / maxR, true);
    };
    const reset = () => {
      activeId = null;
      if (knob) knob.style.transform = 'translate(0px, 0px)';
      onVec(0, 0, false);
    };
    const onDown = (e) => {
      if (activeId !== null || e.button!==0) return;
      e.preventDefault();
      activeId = e.pointerId;
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      updateFromEvent(e);
    };
    const onMove = (e) => {
      if (e.pointerId !== activeId) return;
      e.preventDefault();
      updateFromEvent(e);
    };
    const onUp = (e) => {
      if (e.pointerId !== activeId) return;
      e.preventDefault();
      reset();
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    el.addEventListener('lostpointercapture', onUp);
    const detach=handleInterrupt(()=>{if(activeId!==null)reset()});
    return () => {
      detach();
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.removeEventListener('lostpointercapture', onUp);
    };
  }

  function bindHoldButton(el, onDown, onUp) {
    if (!el) return () => {};
    let activeId = null;
    const down = (e) => {
      if (activeId !== null || e.button !== 0) return;
      e.preventDefault();
      activeId = e.pointerId;
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      el.classList.add('pressed');
      if (onDown) onDown();
    };
    const up = (e) => {
      if (activeId === null) return;
      if (e && e.pointerId !== undefined && e.pointerId !== activeId) return;
      activeId = null;
      el.classList.remove('pressed');
      if (onUp) onUp(e?.type !== 'pointerup');
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    const detach=handleInterrupt(()=>up(null));
    return () => {
      detach();
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('lostpointercapture', up);
    };
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpAngle(a, b, t) {
    let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  // Keep a bounded local window of public snapshots. No socket, storage or
  // audio events during review. The caller must only pass immutable snapshots.
  function recorder(span=8000,interval=68){
    const tape=[];
    let raf=0;
    function clear(){
      cancelAnimationFrame(raf);raf=0;tape.length=0;
    }
    function push(scene,final=false){
      const now=performance.now();
      if(!final&&tape.length&&now-tape.at(-1).at<interval)return;
      if(tape.length&&now-tape.at(-1).at>1450)clear();
      tape.push({at:now,scene});
      while(tape.length>1&&now-tape[0].at>span)tape.shift();
    }
    function show(host,draw){
      cancelAnimationFrame(raf);raf=0;
      const list=tape.slice();
      if(!host||!list.length)return;
      const origin=list[0].at,total=list.at(-1).at-origin;
      draw(list.at(-1).scene,list.at(-1).at,0,true);
      if(list.length<3||total<350)return;
      host.innerHTML=`<div class="ax-replay">
        <button type="button" class="sec" data-play>回放</button>
        <input type="range" min="0" step="1" max="${Math.ceil(total)}" value="${Math.ceil(total)}" aria-label="拖动回看本局结尾">
        <output></output>
        <button type="button" class="sec" data-rate aria-label="慢速回放" aria-pressed="false">1×</button>
      </div>`;
      const q=sel=>host.querySelector(sel);
      const play=q('[data-play]'),rate=q('[data-rate]'),slider=q('input'),out=q('output');
      let cursor=total,slow=false,prev=0,index=list.length-1;
      const display=()=>{out.textContent=((cursor-total)/1000).toFixed(1)+' s'};
      display();
      function stop(){
        cancelAnimationFrame(raf);raf=0;
        play.textContent=cursor>=total?'回放':'继续';
        play.setAttribute('aria-pressed','false');
      }
      const seek=(ms,snap)=>{
        cursor=Math.min(total,Math.max(0,ms));
        let i=index;
        while(i+1<list.length&&list[i+1].at-origin<=cursor)i++;
        while(i>0&&list[i].at-origin>cursor)i--;
        if(i!==index||snap){
          const cut=snap||i<index||i>index+4;
          draw(list[i].scene,list[i].at,cut?0:(list[i].at-list[index].at)/1000,cut);
          index=i;
        }
        slider.value=String(Math.ceil(cursor));display();
      };
      function step(now){
        if(!play.isConnected||document.hidden){stop();return}
        seek(cursor+(now-prev)*(slow?.5:1),false);prev=now;
        if(cursor>=total)stop();
        else raf=requestAnimationFrame(step);
      }
      play.onclick=()=>{
        if(raf){stop();return}
        if(cursor>=total)seek(0,true);
        prev=performance.now();raf=requestAnimationFrame(step);
        play.textContent='暂停';play.setAttribute('aria-pressed','true');
      };
      rate.onclick=()=>{
        slow=!slow;rate.textContent=slow?'½×':'1×';rate.setAttribute('aria-pressed',String(slow));
      };
      slider.oninput=()=>{seek(+slider.value,true);stop()};
    }
    return {clear,push,show};
  }

  // Shared round settings and results.
  const variants = {
    snake: [
      ['classic','经典竞技','发光的小珠每颗 10 分，菱形晶石 20 分。撞墙或撞上对手会失去三成分数，2.2 秒后复活。'],
      ['comet','星核追逐','抢到移动的星核得 100 分，免费冲刺 3 秒。星核每次消失 4 秒。撞毁会扣三成分数。'],
      ['bank','珍珠速递','在移动的贝壳站交货，每颗额外加 10 分。攒满 10 颗再交，另奖 50 分和 3 秒免费冲刺。撞毁只丢货。'],
    ],
    tank: [
      ['classic','经典击毁','摧毁木箱，利用钢壁反弹和草丛伏击。达到目标击毁数的战车获胜。'],
      ['control','中心据点','独占中央圆环每秒得 6 分，击毁对手得 10 分。多人占领时暂停计分，先得 60 分获胜。'],
      ['core','能量护送','带上能量核，开到任意亮起的接收站得 20 分。携带时无法隐身，击毁加 4 分，先得 60 分获胜。'],
    ],
    artillery: [
      ['classic','暮色山谷','风向每回合变化，利用掩体保护自己。'],
      ['lunar','月面陨坑','无风、低重力，炮弹飞得更远。缩小力度，借环形山掩护炮车。'],
      ['aurora','极光雪岭','虚线之上风向相反。高射借上层风绕过山脊，低射记得看地面风。'],
      ['tide','潮汐港湾','所有人行动后涨潮。车轮没入水下会损失 16 点生命，尽早爬上高地。'],
    ],
  };
  function arcadeSettings(S, host) {
    const { game_id: id, game: { options: opts } } = S;
    const modes = variants[id];
    const mode = modes.find(m => m[0] === opts.mode) || modes[0];
    function choice(key, label, items, unit) {
      return `<div class="ax-option"><strong>${label}</strong>${items.map(v =>
        `<button class="sec sm" data-arcade-option="${key}-${v}" onclick="Hub.sendAction('set_options',{${key}:${v}})"
        aria-pressed="${v === Number(opts[key])}" ${host?'':'disabled'}>${v}${unit}</button>`).join('')}</div>`;
    }
    return `<div class="ax-modes">${modes.map(([key,title]) =>
      `<button class="sec" data-arcade-mode="${key}" aria-pressed="${mode[0]===key}" ${host?'':'disabled'}
         onclick="Hub.sendAction('set_options',{mode:'${key}'})">${title}</button>`).join('')}</div>
      <p class="ax-description">${mode[2]}</p>
      ${id==='snake'?choice('duration','时长',[30,60,90,180],'s')+choice('pace','速度',[80,100],'%'):''}
      ${id==='tank'&&mode[0]==='classic'?choice('target_kills','目标',[3,7,12],' 次'):''}`;
  }

  // The final frame can contain a different outcome than the last live tick.
  // Build the scorecard from the server's final state.
  function arcadeReport(S, host) {
    const { game:g, game_id:id } = S;
    const players = g.players || g.snap?.snakes || g.snap?.tanks || g.units || [];
    const modeName = variants[id]?.find(m=>m[0]===g.options?.mode)?.[1] || '';
    const rows = players.map(p => {
      let details, metric, value;
      if (id === 'tetris') {
        const digging=g.options.mode==='dig';
        details = `${p.score} 分 · ${p.stats.pieces} 块`;
        if (players.length>1&&!g.goal) details += ` · 击败 ${p.kos} 人`;
        value = digging?g.goal-p.stats.dig:p.lines; metric = digging?'层':'行';
      } else if (id === 'artillery') {
        details = (g.options.match==='team'?g.teams[p.side]+' · ':'')+'击败 '+p.kills+' · 生命 '+p.hp;
        value=p.damage;metric='伤害';
      } else if (id === 'snake') {
        details = `拦截 ${p.kills}` + (g.options.mode==='comet'?` · 星核 ${p.stars}`:g.options.mode==='bank'?` · 交付 ${p.delivered}`:` · 最长 ${p.longest}`);
        value = p.score; metric = '分';
      } else if (g.options.mode === 'control'||g.options.mode==='core') {
        details = `击毁 ${p.kills} · `+(g.options.mode==='core'?'交付 '+p.runs:'反弹 '+p.banked); value = p.points; metric = '分';
      } else {
        details = `反弹 ${p.banked} · 破箱 ${p.boxes}`; value = p.kills; metric = '击毁';
      }
      return {p, value, metric, details, won:g.winner?.id === p.id||g.winner?.ids?.includes(p.id)||false};
    }).sort((a,b)=>Number(b.won)-Number(a.won)||b.value-a.value);
    return `<div class="ax-results">
      ${H.renderEndedBanner(g.winner,host)}
      <h3>本局战报 <small>${modeName}</small></h3>
      ${rows.map(({p,value,metric,details,won})=>`<div class="ax-result-row ${won?'ax-winner':''}">
        <span><i style="background:${esc(p.color)}"></i>${esc(p.name)}${p.id===S.you?'（我）':''}</span>
        <small>${details}</small><strong>${value} <small>${metric}</small></strong></div>`).join('')}
      </div>`;
  }
  function presentReport(el, S, host) {
    el.innerHTML = arcadeReport(S, host);
    // During rapid shooting/tapping the next click can land on the newly mounted rematch button.
    const again = el.querySelector('.ax-results :is(.banner.win,.result-line) button');
    if (again) {
      again.disabled = true;
      setTimeout(() => { if (again.isConnected) again.disabled = false; }, 650);
    }
  }

  return {
    H,esc,cue,reducedMotion,setText,fieldScales,playerLabel,editing,stopArcade,setCleanup,fitStage,recorder,
    respawnLabel,isTouchDevice,touchToggleBtnHtml,makeFx,bindJoystick,bindHoldButton,lerp,lerpAngle,variants,arcadeSettings,arcadeReport,presentReport,
    get mounted(){return activeMountKey},
    set mounted(key){activeMountKey=key}
  };
})();
