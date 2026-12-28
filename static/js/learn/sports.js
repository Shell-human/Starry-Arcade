/* Hold and release, tap twice for an overhead serve, or use an untimed slider
 * to inspect any instant. All clocks stop at blur, reset and room transitions. */
(() => {
  'use strict';
  const { add, move, svg } = FirstMoves;
  const clamp = (f) => Math.min(1, Math.max(0, f));
  const translate = (node, x, y, a = 0) =>
    node.setAttribute('transform', `translate(${x} ${y}) rotate(${a})`);
  const point = (x, y, r, c, border = 'none', thickness = 1.5) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${border}" stroke-width="${thickness}"/>`;
  const field = (art, title) => svg(320, 170, art, title, 'class="ls-arena"');
  const stepBtn = () => move('steps', '分步', '分步练习', '', 'aria-pressed="false"');
  const hold = (id, caption) => move(id, caption, '', 'ls-go ls-hold', 'aria-pressed="false"');
  const sideBtns = () =>
    move('left', '◀', '瞄准左侧', '', 'aria-pressed="false"') +
    move('right', '▶', '瞄准右侧', '', 'aria-pressed="false"');
  function power(t, o) {
    const L = o.low,
      R = o.high ?? 1;
    t.scene.insertAdjacentHTML(
      'beforeend',
      `
       <div class="ls-bench">
        <span class="ls-track" style="--low:${L * 100}%;--high:${R * 100}%" role="meter" aria-label="${o.label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></span>
        <input type="range" class="ls-pause" hidden aria-label="${o.label}" min="0" max="100" value="0" />
        <b></b>
       </div>`,
    );
    const scale = t.$('.ls-track'),
      hand = t.$('.ls-track i'),
      meter = t.$('.ls-pause'),
      badge = t.$('.ls-bench b');
    const manual = t.el('steps'),
      triggers = t.all('.ls-hold');
    const byKey = o.keys;
    let frame = 0,
      running = null,
      owner = null,
      paused = false,
      start = 0,
      value = 0;
    function show(f) {
      value = clamp(f);
      const label = o.display(value);
      const n = Math.round(value * 100);
      hand.style.left = n + '%';
      scale.setAttribute('aria-valuenow', n);
      scale.setAttribute('aria-valuetext', label);
      meter.setAttribute('aria-valuetext', label);
      meter.value = String(n);
      badge.textContent = label;
      badge.classList.toggle('ls-timed', value >= L && value <= R);
      o.draw?.(value);
    }
    function stop() {
      cancelAnimationFrame(frame);
      running = owner = null;
      for (const b of triggers) b.setAttribute('aria-pressed', 'false');
    }
    function abandon() {
      if (!running || !t.active()) return;
      stop();
      show(0);
      t.say('这次练习已暂停。准备好就可以重试。');
    }
    function mode(next) {
      stop();
      paused = next;
      manual.setAttribute('aria-pressed', String(next));
      manual.textContent = next ? '实时' : '分步';
      manual.setAttribute('aria-label', next ? '返回实时练习' : '分步练习');
      meter.hidden = !next;
      scale.hidden = next;
      show(0);
      t.say(next ? o.steps : o.note);
    }
    function fire(id) {
      if (!t.active()) return;
      stop();
      const problem = o.check(id, value);
      if (problem) return t.miss(problem, t.el(id));
      o.success(id, value);
    }
    function tick(time) {
      if (!t.active() || !running) return;
      const f = clamp((time - start) / o.ms);
      if (o.apex && owner !== 'latched' && f >= o.apex) {
        show(o.apex);
        fire(running);
        return;
      }
      show(f);
      if (f === 1) {
        fire(running);
        return;
      }
      frame = requestAnimationFrame(tick);
    }
    function begin(id, token) {
      if (!t.active() || !t.el(id)) return;
      if (paused) return fire(id);
      if (running) {
        if (owner === 'latched') {
          show((performance.now() - start) / o.ms);
          fire(id);
        }
        return;
      }
      running = id;
      owner = token;
      start = performance.now();
      t.el(id).setAttribute('aria-pressed', 'true');
      show(0);
      o.ready?.();
      frame = requestAnimationFrame(tick);
    }
    function end(token) {
      if (!running || owner !== token || !t.active()) return;
      if (o.apex) {
        owner = 'latched';
        return;
      }
      show((performance.now() - start) / o.ms);
      fire(running);
    }
    for (const b of triggers) {
      t.on(b, 'pointerdown', (e) => {
        if (e.button !== 0 || !t.active()) return;
        e.preventDefault();
        b.setPointerCapture(e.pointerId);
        begin(b.dataset.step, e.pointerId);
      });
      t.on(b, 'pointerup', (e) => end(e.pointerId));
      for (const type of ['pointercancel', 'lostpointercapture'])
        t.on(b, type, (e) => {
          if (owner === e.pointerId) abandon();
        });
      t.on(b, 'contextmenu', (e) => e.preventDefault());
    }
    t.on(window, 'blur', abandon);
    t.on(document, 'visibilitychange', () => {
      if (document.hidden) abandon();
    });
    t.on(window, 'keyup', (e) => end(e.code));
    t.dispose(stop);
    t.on(meter, 'input', () => {
      if (t.active()) show(+meter.value / 100);
    });
    t.action = (id, b, e) => {
      if (id === 'steps') return mode(!paused);
      if (!b.classList.contains('ls-hold')) return o.other?.(id, b);
      // Pointer handlers above already dispatched the press. Accessibility
      // tools can activate a button without a pointer or a physical key.
      if (e?.detail > 0) return;
      begin(id, 'latched');
    };
    t.keydown = (e) => {
      if (e.target === meter) return false;
      let id = byKey[e.code];
      if (e.target.matches('.ls-hold') && ['Space', 'Enter'].includes(e.code)) id = e.target.dataset.step;
      else if (e.target.matches('button') && ['Space', 'Enter'].includes(e.code)) return false;
      if (!id) return o.keydown?.(e);
      if (!e.repeat) begin(id, e.code);
      return true;
    };
    mode(!!RoomUI.reduced());
  }
  function car(c, helmet) {
    return `<ellipse cy="6" rx="17" ry="23" fill="#080f2466"/>
      <path stroke="#111e2d" stroke-width="8" stroke-linecap="round" d="M-12 -13v7m24 -7v7M-12 8v8m24 -8v8"/>
      <path d="M-8 -19H8L11 -12V14L5 20H-5L-11 14V-12Z" fill="${c}" stroke="#d1faff"/>
      <path d="M-8 -13H8L7 -10H-7Z" fill="#fff3c7"/>
      <rect x="-8" y="-8" width="16" height="18" rx="6" fill="#14324e"/>
      ${
        helmet
          ? point(0, 0, 7, '#ffc158', '#fff', 1) +
            '<rect x="-6" y="-5" width="12" height="5" rx="2" fill="#264374"/>'
          : '<path d="M-5 -6H5L8 0H-8Z" fill="#acf3ff"/><path d="M-6 8H6L7 5H-7Z" fill="#6faccc"/>'
      }
      <path d="M-14 16H14" stroke="#163456" stroke-width="5"/>
      <path d="M-11 15H11" stroke="${c}" stroke-width="2"/>`;
  }
  const turbo = `<g class="ls-flare" opacity="0"><path d="M-10 17L-6 42 -2 20 M10 17L6 42 2 20" fill="#fdec83" stroke="#ffa74f" stroke-width="3"/>
    <path d="M-14 16L-12 38 M14 16L12 38" stroke="#ddffff" stroke-width="2"/></g>`;
  const laneArrow =
    '<path d="M-18 12L0 0L18 12M-18 0L0 -12L18 0" stroke="#b6f7eb" stroke-width="5" fill="none"/>';
  add('webracing', '打方向，抢一颗星', (t) => {
    const path = t.odd ? -1 : 1,
      label = t.odd ? '左' : '右';
    const goal = 160 + path * 72;
    const map = `<rect width="320" height="170" fill="#112644"/>
      <path d="M34 0V170 M286 0V170" stroke="#b565b3" stroke-width="12"/>
      <path d="M34 0V170 M286 0V170" stroke="#ffd0fb" stroke-width="7" stroke-dasharray="18 19"/>
      <rect x="41" width="238" height="170" fill="#2c3957"/>
      <path d="M45 0V170M275 0V170" stroke="#9bcafa" stroke-width="3"/>
      <path d="M124 0V170M196 0V170" stroke="#7c8aae" stroke-width="2" stroke-dasharray="10 8"/>
      <g transform="translate(160 59)">${laneArrow}</g>
      <g transform="translate(${320 - goal} 40) scale(.81) rotate(-12)">${car('#eb6359')}</g>
      <g class="ls-prize" transform="translate(${goal} 35)">${point(0, 0, 22, '#f6da4d22', '#ffcc6388')}
        <path d="M0 -19L5 -6 19 -5 8 4 11 17 0 10 -11 17 -8 4 -19 -5 -5 -6Z" fill="#ffda66" stroke="#fff0c1" stroke-width="2"/></g>
      <path class="ls-route" fill="none" stroke="#abffdb" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 6"/>
      <g class="ls-racer" transform="translate(160 132)">${turbo + car('#2f9be7')}</g>`;
    t.prompt('只踩油门会直走。看清星星在哪一侧，选好方向再给油。');
    t.set(
      field(map, '蓝车在中间，金星在' + label + '前方。'),
      sideBtns() + move('throttle', '油门', '', 'ls-go'),
    );
    t.say('集星赛比谁在 60 秒内捡的星多。练习先选方向，再起步。');
    const carNode = t.$('.ls-racer'),
      route = t.$('.ls-route');
    let dir = 0;
    function aim() {
      route.setAttribute('d', `M160 124C160 86 ${160 + 72 * dir} 102 ${160 + 72 * dir} 35`);
      translate(carNode, 160, 132, dir * 17);
      for (const key of ['left', 'right'])
        t.el(key).setAttribute('aria-pressed', String(dir === (key === 'left' ? -1 : 1)));
    }
    aim();
    t.hint = () =>
      t.guide(
        '星星在' + label + '边，按' + label + '再给油。',
        dir === path ? 'throttle' : t.odd ? 'left' : 'right',
      );
    t.action = (id, b) => {
      if (id !== 'throttle') {
        dir = id === 'left' ? -1 : 1;
        t.sound('select');
        aim();
        return t.say((dir < 0 ? '向左' : '向右') + '转，虚线显示练习路线。');
      }
      if (dir !== path)
        return t.miss(dir ? '这边是红车，星星在另一边。' : '直行能吃到加速箭头，但会错过星星。', b);
      t.sound('boost');
      t.$('.ls-flare').setAttribute('opacity', '1');
      const len = route.getTotalLength();
      t.animate(
        745,
        (f) => {
          const p = route.getPointAtLength(len * f);
          translate(carNode, p.x, p.y, path * 38 * Math.sin(Math.PI * f));
          if (f > 0.69) t.$('.ls-prize').setAttribute('opacity', clamp((1 - f) / 0.31));
        },
        () => {
          t.$('.ls-flare').setAttribute('opacity', '0');
          t.win('星星到手！实战中镜头跟着车头，松开方向就直走。入弯收油，车头对准出口后再加速。', 'pickup');
        },
      );
    };
    t.keydown = (e) => {
      const id = {
        ArrowLeft: 'left',
        ArrowRight: 'right',
        KeyA: 'left',
        KeyD: 'right',
        KeyW: 'throttle',
        ArrowUp: 'throttle',
        Space: 'throttle',
      }[e.code];
      if (!id || (e.code === 'Space' && e.target.matches('button'))) return false;
      t.tap(id);
      return true;
    };
  });
  add('pitparty', '出弯放加速', (t) => {
    const wanted = t.odd ? 2 : 1,
      turn = t.odd ? -1 : 1;
    const road = 'M92 200C92 54 134 70 360 -20';
    const map = `<rect width="320" height="170" fill="#3d8c6e"/>
      <g transform="${t.odd ? 'translate(320 0) scale(-1 1)' : ''}">
       <path d="${road}" stroke="#1d574e" stroke-width="153" fill="none"/>
       <path d="${road}" stroke="#db6752" stroke-width="143" fill="none"/>
       <path d="${road}" stroke="ivory" stroke-width="140" fill="none" stroke-dasharray="21 24"/>
       <path d="${road}" stroke="#374a5f" stroke-width="116" fill="none"/>
       <path class="ls-curve" d="M103 136C115 67 185 47 247 25" stroke="#bbc7c9" stroke-width="2" fill="none" stroke-dasharray="14 12"/>
       ${[
         [16, 52],
         [40, 22],
         [242, 134],
         [272, 147],
         [292, 115],
         [317, 131],
       ]
         .map(
           ([x, y]) =>
             point(x - 2, y + 6, 17, '#235649') +
             point(x, y, 16, '#69b757', '#316944', 2) +
             point(x - 3, y - 4, 9, '#97d46e'),
         )
         .join('')}
       <g transform="translate(219 36) rotate(68)">${laneArrow}</g>
      </g>
      <g class="ls-kart">${turbo + car('#33c9e3', true)}</g>
      <g transform="translate(${t.odd ? 19 : 234} 74)">
        ${[0, 1, 2].map((i) => `<rect class="ls-boost" x="${i * 23}" width="18" height="9" rx="3" fill="#173746" stroke="#98e9e7"/>`).join('')}
      </g>`;
    t.prompt('练习车已在' + (t.odd ? '左' : '右') + '转。按住漂移，蓄到至少 ' + wanted + ' 格后松手加速。');
    t.set(field(map, '蓝车正在转弯，右下或左下亮格显示漂移等级。'), stepBtn() + hold('drift', '按住漂移'));
    const curve = t.$('.ls-curve'),
      carNode = t.$('.ls-kart'),
      level = t.all('.ls-boost');
    const tiers = (p) => [1, 2.2, 3.6].filter((n) => 4 * p > n).length;
    const at = (p, a) => {
      const point = curve.getPointAtLength(curve.getTotalLength() * p);
      translate(carNode, turn < 0 ? 320 - point.x : point.x, point.y, turn * a);
    };
    const hint =
      wanted === 1 ? '指针进绿色后松手，蓄够一格就有加速。' : '这次多等一会儿，蓄到第二格再松手。';
    t.hint = () => t.guide(hint, 'drift');
    power(t, {
      label: '漂移能量',
      keys: { ShiftLeft: 'drift', ShiftRight: 'drift' },
      low: wanted === 1 ? 0.26 : 0.56,
      ms: 2270,
      note: '按住漂移或 Shift。手机实战中可以从油门滑到漂移，再滑回油门加速。',
      steps: '拖动进度条让亮格达到 ' + wanted + ' 格，再点漂移。',
      ready: () => t.sound('skid'),
      display: (f) => tiers(f) + ' / 3 格',
      draw(f) {
        level.forEach((n, i) =>
          n.setAttribute('fill', i < tiers(f) ? ['#59fafe', '#ffcf5d', '#fb8cb8'][i] : '#173746'),
        );
        at(f * 0.54, 14 + Math.min(1, f * 6) * 58);
      },
      check: (_, f) => (tiers(f) < wanted ? '松手太早。蓄够 ' + wanted + ' 格，看到绿色数字再松手。' : ''),
      success(_, f) {
        t.sound('boost');
        t.$('.ls-flare').setAttribute('opacity', '1');
        const a = f * 0.54;
        t.animate(
          640,
          (k) => at(a + (1 - a) * k, 72 - 8 * k),
          () =>
            t.win('触发 ' + tiers(f) + ' 级加速！实战先按油门起步，自己打方向入弯，同时按住漂移。', 'checkpoint'),
        );
      },
    });
  });

  add('webtennis', '在抛球高点发球', (t) => {
    const x = t.odd ? 112 : 208,
      u = 320 - x;
    const court = `
      <rect width="320" height="170" fill="#1e6f67"/>
      <path d="M20 170L73 8H247L300 170Z" fill="${t.odd ? '#b35734' : '#3166aa'}" stroke="#faefde" stroke-width="2"/>
      <path d="M41 170L85 8M279 170L235 8M58 111H262M77 32H243M160 32V111" fill="none" stroke="#e0ebff" stroke-width="2"/>
      <g transform="translate(${u} 49)">
        <ellipse rx="21" ry="10.5" fill="#92ffcf30" stroke="#76fadf" stroke-width="2"/>
        <ellipse rx="11" ry="5.5" fill="#9df8ce" opacity=".95"/>
      </g>
      <path d="M37 57H283V73H37Z" fill="#0b243bbb" stroke="#032441"/>
      <path d="M37 57H283" stroke="white" stroke-width="3"/>
      <path d="M38 63H283 M38 68H283" stroke="#e4f5ff66" stroke-width="1"/>
      <path d="M40 57H281" stroke="#b8d8f366" stroke-width="28" stroke-dasharray="1 5" transform="translate(0 8) scale(1 .85)"/>
      <path d="M38 54V77M282 54V77" stroke="#c0ccce" stroke-width="5"/>
      <g transform="translate(${x} 126) scale(${t.odd ? -1 : 1} 1)">
        <ellipse cx="19" cy="26" rx="24" ry="6" fill="#17214688"/>
        <path d="M11 9L5 23M27 9L33 23" stroke="#c1e6ff" stroke-width="7" stroke-linecap="round"/>
        <path d="M3 22H9M30 22H36" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
        <rect x="5" y="-14" width="28" height="28" rx="8" fill="#0b3d6a" stroke="#aadaee"/>
        <path d="M8 -8L-2 0M32 -8L44 -15" stroke="#ffdaaf" stroke-width="6" stroke-linecap="round"/>
        ${point(18, -20, 13, '#ffcc9e', '#622d28')}
        <path d="M5 -23Q19 -50 33 -23V-12Q15 -6 5 -17Z" fill="#163354"/>
        <path d="M1 -22L33 -25" stroke="#6adeff" stroke-width="5"/>
        <g transform="translate(44 -15)">
          <g class="ls-racquet">
            <path d="M0 2L3 -30" stroke="#ffd88e" stroke-width="5"/>
            <ellipse cx="5" cy="-36" rx="12" ry="17" fill="#fff3" stroke="#fffedc" stroke-width="3"/>
            <path d="M0 -51V-22M6 -51V-22M12 -49V-24M-6 -43H16M-6 -36H16M-6 -29H16" stroke="#fff9"/>
          </g>
        </g>
      </g>
      <path d="M${x} 125V27" stroke="#e1ffff" stroke-dasharray="2 4" stroke-width="2"/>
      ${point(x, 27, 13, '#caff5922', '#fff798', 2)}
      <g class="ls-tennis">${point(0, 0, 7, '#e2fa40', '#fbffda')}
        <path d="M-4 -5Q-1 0 -4 5 M4 -5Q2 0 4 5" fill="none" stroke="white" stroke-width="1.5"/></g>`;
    t.prompt('瞄准对角发球区。在黄圈高点击球，发到青色圈里。');
    t.set(
      field(court, '近端准备发球。黄色圈在球的正上方，青色落点在斜对面。'),
      stepBtn() + hold('serve', '发球'),
    );
    t.hint = () => t.guide('一直按住发球，球到最高点会自动击出。分步时拖到 50%。', 'serve');
    const ball = t.$('.ls-tennis'),
      racquet = t.$('.ls-racquet'),
      height = (f) => 126 - 396 * f * (1 - f);
    power(t, {
      keys: { Space: 'serve' },
      label: '抛球时机',
      low: 0.38,
      high: 0.62,
      apex: 0.5,
      // The court reaches TOSS_APEX 33 ticks after the toss starts at 60 Hz.
      ms: 1100,
      note: '像实战一样按住发球，或点一次抛球，到高点再点。电脑可用空格。',
      steps: '拖动进度条把球送到最高处，再点发球。',
      ready: () => t.sound('bounce'),
      display: (f) => (f === 0 ? '待发球' : f < 0.38 ? '上升中' : f <= 0.62 ? '高点' : '已回落'),
      draw(f) {
        translate(ball, x, height(f));
        translate(racquet, 0, 0, f === 0 ? 34 : 55 * f);
      },
      check: (_, f) =>
        f < 0.38
          ? '抛得还不够高。多等一下，或者一直按住发球。'
          : f > 0.62
            ? '错过高点了。等球接近黄色圈时再点一次。'
            : '',
      success(_, f) {
        t.sound('racket');
        const top = height(f);
        t.animate(
          760,
          (k) => {
            const p = clamp((k - 0.21) / 0.79);
            translate(racquet, 0, 0, 55 * f - 113 * clamp(k * 4));
            translate(ball, x + (u - x) * p, top + (49 - top) * p - 13 * Math.sin(p * Math.PI));
          },
          () => t.win('斜线发球进区！接发球时要等球先落地，再尝试回击。', 'bounce'),
        );
      },
    });
  });
  add('websoccer', '点球选角', (t) => {
    const side = t.odd ? -1 : 1,
      high = !t.odd,
      x = 160 + 87 * side,
      y = high ? 30 : 80,
      sideName = t.odd ? '左' : '右';
    let pick = 0;
    const label = sideName + (high ? '上' : '下') + '角';
    const stadium = `<rect width="320" height="170" fill="#207751"/>
      <rect width="320" height="63" fill="#142c4d"/>
      <rect y="69" width="320" height="21" fill="#29694b"/>
      <rect y="110" width="320" height="30" fill="#228055"/>
      <path d="M0 97H320M14 98L0 129H320L306 98" fill="none" stroke="#b2e4c5"/>
      <defs><pattern id="ls-net" width="9" height="9" patternUnits="userSpaceOnUse">
        <path d="M9 0H0V9" fill="none" stroke="#a8daea99" stroke-width="1.3"/></pattern></defs>
      <path d="M50 96V11H270V96Z" fill="#142c3c"/>
      <path d="M50 96V11H270V96Z" fill="url(#ls-net)"/>
      <path d="M49 97V11H271V97" fill="none" stroke="#edf9ff" stroke-width="6"/>
      <path d="M160 146L160 55" class="ls-soc-aim" stroke="#fff297" stroke-width="2" stroke-dasharray="4 5"/>
      ${point(x, y, 14, '#ffde7f44', '#ffda68', 2) + point(x, y, 6, '#f9cc59')}
      <g class="ls-keeper" transform="translate(160 68)">
        <ellipse cy="27" rx="26" ry="5" fill="#192d3e88"/>
        <path d="M-5 4L-14 23M5 4L14 23" stroke="#335a93" stroke-width="8"/>
        <path d="M-16 23H-11M12 23H17" stroke="#caebfa" stroke-width="6" stroke-linecap="round"/>
        <path d="M-10 -6L-21 -15M10 -6L21 -15" stroke="#f1a653" stroke-width="7"/>
        ${point(-22, -16, 5, '#fff') + point(22, -16, 5, '#fff')}
        <rect x="-11" y="-11" width="22" height="20" rx="5" fill="#ef813c" stroke="#ffd28e" stroke-width="2"/>
        <path d="M0 -6V3" stroke="#fff" stroke-width="3"/>
        ${point(0, -21, 10, '#e8af85', '#8f4b3f') + point(-4, -20, 1.5, '#402338') + point(4, -20, 1.5, '#402338')}
        <path d="M-11 -23Q-8 -38 9 -29L12 -23L5 -24 -2 -22Z" fill="#481b16"/>
      </g>
      <g class="ls-ball" transform="translate(160 146)">
        <ellipse cy="10" rx="13" ry="4" fill="#13293c99"/>
        ${point(0, 0, 12, '#fbf9e8', '#1b3042')}
        <path d="M0 -6L6 -1 3 5 -4 5 -6 -2ZM-4 -10L-10 -4 -6 -4ZM6 -9L10 -4 6 -5ZM-6 8L0 11 6 8Z" fill="#172843"/>
      </g>`;
    t.prompt('瞄准球门' + label + '的黄色标记。按住' + (high ? '高' : '低') + '射，在绿色区间松手。');
    t.set(
      field(stadium, '门将居中。射门目标是' + label + '。'),
      stepBtn() + sideBtns() + hold('low', '低射') + hold('high', '高射'),
    );
    const line = t.$('.ls-soc-aim'),
      ball = t.$('.ls-ball'),
      keeper = t.$('.ls-keeper');
    const shot = high ? 'high' : 'low';
    t.hint = () =>
      t.guide(
        '先按向' + sideName + '，再按住' + (high ? '高' : '低') + '射，力度约 55% 时松开。',
        side > 0 ? 'right' : 'left',
        shot,
      );
    power(t, {
      label: '射门力度',
      low: 18 / 44,
      high: 32 / 44,
      ms: 1460,
      keys: { Space: 'low', KeyK: 'high' },
      note: '先点方向再射门。空格低射，K 高射。练习的蓄力速度比实战慢。',
      steps: '选好方向后，拖动进度条到 41% 至 72%，再点低射或高射。',
      display: (f) => Math.round(f * 100) + '%',
      draw(f) {
        line.setAttribute('stroke-width', 2 + f * 3);
      },
      other(id) {
        pick = id === 'left' ? -1 : 1;
        for (const d of ['left', 'right']) t.el(d).setAttribute('aria-pressed', String(id === d));
        line.setAttribute('d', 'M160 146L' + (160 + pick * 87) + ' 55');
        t.sound('move');
      },
      keydown(e) {
        const id = { KeyA: 'left', KeyD: 'right', ArrowLeft: 'left', ArrowRight: 'right' }[e.code];
        if (!id) return false;
        t.tap(id);
        return true;
      },
      check: (id, f) =>
        pick !== side
          ? '还没对准。先按箭头，让虚线指向' + sideName + '侧。'
          : id !== shot
            ? '角度不对。黄圈在' + label + '，该用' + (high ? '高' : '低') + '射。'
            : f < 18 / 44
              ? '力度有点小，等指针进绿色区再松手。'
              : f > 32 / 44
                ? '蓄力太久容易打偏，进绿色区就可以松手。'
                : '',
      success() {
        t.sound('kick');
        t.animate(
          595,
          (k) => {
            const leap = clamp(k * 1.28);
            translate(
              keeper,
              160 - side * 36 * leap,
              68 - 12 * Math.sin(leap * Math.PI),
              -side * 32 * leap,
            );
            ball.setAttribute(
              'transform',
              `translate(${160 + (x - 160) * k} ${146 + (y - 146) * k - 12 * Math.sin(k * Math.PI)}) scale(${1 - k * 0.48}) rotate(${k * 270})`,
            );
          },
          () => t.win('打进了！绿色区间兼顾力度和准度。轮到守门时，也要同时判断方向和高低。', 'goal'),
        );
      },
    });
  });
})();
