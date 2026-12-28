/* All four previews reuse the actual room's aim solver. Motion between solved
 * points is intentionally slowed down and non-authoritative in this lesson. */
(() => {
  'use strict';
  const { add, svg, move } = FirstMoves;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const trace = (pts, color = '#e7fffc', thick = 4, dash = '2 10') =>
    `<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="${thick}" stroke-dasharray="${dash}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const dot = ([x, y], r, color, stroke = '#fff8cb', width = 2) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="${stroke}" stroke-width="${width}"/>`;
  const put = (node, x, y) => node.setAttribute('transform', `translate(${x} ${y})`);
  function traverse(pts) {
    const d = pts.slice(1).map(([x, y], i) => Math.hypot(x - pts[i][0], y - pts[i][1]));
    const total = d.reduce((a, b) => a + b, 0);
    return (f) => {
      let left = clamp(f) * total;
      for (let i = 0; i < d.length; i++) {
        if (left <= d[i] || i === d.length - 1) {
          const k = d[i] ? left / d[i] : 1;
          return pts[i].map((v, j) => v + (pts[i + 1][j] - v) * k);
        }
        left -= d[i];
      }
      return pts[0];
    };
  }
  function aim(t, o) {
    const { min, max, step = 1, initial, unit = '°', name, title, hint, draw } = o;
    const controls =
      move('minus', '−', '减小' + name) +
      `<input class="ls-range" type="range" aria-label="${name}" min="${min}" max="${max}" step="${step}" value="${initial}"/>` +
      move('plus', '+', '增大' + name) +
      move('fire', o.fire || '发射', '', 'ls-go');
    t.prompt(title);
    t.set(`<div class="ls-sight"></div><div class="ls-meter"><span></span><b></b></div>`, controls);
    const dial = t.$('.ls-range'),
      caption = t.$('.ls-meter span'),
      status = t.$('.ls-meter b'),
      field = t.$('.ls-sight');
    let current, drag;
    function refresh(v) {
      if (!t.active()) return;
      dial.value = String(v);
      const n = Number(dial.value);
      current = draw(n);
      field.innerHTML = current.picture;
      caption.textContent = name + ' ' + n + unit;
      dial.setAttribute('aria-valuetext', n + unit + '，' + current.status);
      status.textContent = current.status;
      status.classList.toggle('ls-lined', current.ok);
    }
    const bump = (d) => refresh(Number(dial.value) + step * d);
    dial.oninput = () => refresh(dial.value);
    t.on(field, 'pointerdown', (e) => {
      if (!t.active() || e.button !== 0 || drag) return;
      field.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, v: Number(dial.value) };
    });
    t.on(field, 'pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId || !t.active()) return;
      refresh(drag.v + ((e.clientX - drag.x) * (max - min)) / field.clientWidth);
    });
    const lift = (e) => {
      if (drag?.id === e.pointerId && (e.type !== 'lostpointercapture' || e.target === field)) drag = null;
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) t.on(field, type, lift);
    t.hint = () => t.guide(hint, ...(current.ok ? ['fire'] : []));
    t.action = (id) => {
      if (id !== 'fire') return bump(id === 'minus' ? -1 : 1);
      drag = null;
      const shot = current,
        at = shot.at || traverse(shot.pts),
        ball = t.$('.ls-bullet');
      t.sound(o.launch);
      const value = dial.value;
      dial.disabled = true;
      t.animate(
        shot.ms || 830,
        (f) => {
          if (shot.animate) shot.animate(f, ball, at);
          else put(ball, ...at(f));
        },
        () => {
          if (shot.ok) {
            if (shot.onHit) shot.onHit(ball);
            else t.flash(ball, [{ opacity: 1 }, { opacity: 0 }], 325, { fill: 'forwards' });
            return t.win(o.success, o.effect);
          }
          dial.disabled = false;
          refresh(value);
          t.miss(shot.miss);
        },
      );
    };
    t.keydown = (e) => {
      if (e.target === dial && e.code !== 'Space') return false;
      if (e.code === 'Space' && !e.target.matches('button')) {
        t.tap('fire');
        return true;
      }
      const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 }[e.code];
      if (!d) return false;
      bump(d);
      return true;
    };
    refresh(initial);
    t.say(o.note || '左右拖动画面或滑块。加减键可以微调，虚线显示预计路线。');
  }
  function rover(x, self) {
    const c = self ? '#248ecb' : '#d64a39',
      dir = self ? 1 : -1;
    return `<g transform="translate(${x} 360) scale(${dir} 1)">
       <ellipse rx="40" ry="9" fill="#25194366"/>
       <path d="M-5 -17 L26 -47" stroke="#112b4b" stroke-width="13"/>
       <path d="M-4 -19 L26 -49" stroke="#c5ddef" stroke-width="7"/>
       <path d="M-30 -10 Q-26 -47 -4 -41L11 -32 27 -24 27 -10Z" fill="${c}" stroke="#102842" stroke-width="4"/>
       <path d="M-16 -32h13l6 8h-19Z" fill="#c4f9fc"/>
       <path d="M-20 -25q7 -19 19 -11" stroke="#fff7c8" stroke-width="2.5" fill="none"/>
       ${[-17, 11].map((i) => dot([i, -7], 10, '#142137', '#062239', 2) + dot([i, -7], 4, '#bed4e7', '#627898', 2)).join('')}
     </g>`;
  }
  add('artillery', '读风定力度', (t) => {
    const wind = t.odd ? -24 : 24,
      me = { id: 'p', x: 102, y: 360, alive: true },
      foe = { id: 'q', x: 664, y: 360, alive: true };
    const g = {
      terrain: Array(800).fill(360),
      w: 800,
      h: 440,
      gravity: 260,
      wind,
      upper: wind,
      shear: 124,
      units: [me, foe],
      ammo_info: { normal: { radius: 34 } },
    };
    const weather = wind > 0 ? '顺风 24 →' : '← 逆风 24';
    aim(t, {
      min: 30,
      max: 65,
      initial: 34,
      unit: '',
      name: '力度',
      title: '固定仰角 45°。根据风向调整力度，让炮弹直接打中红色炮车。',
      hint: wind > 0 ? '风把炮弹推向右边，力度 46 就能打中。' : '风会把炮弹往回推。力度试试 53。',
      launch: 'cannon',
      effect: 'boom',
      success:
        wind > 0
          ? '正中目标！顺风会把炮弹送得更远，同样距离可以少用点力。'
          : '逆风也命中！实战中换了风向，即使对手没动，也要重看落点。',
      draw(n) {
        const p = SalvoPath.trace(g, me, 45, n),
          pts = p.pts,
          ok = p.direct === foe.id,
          far = p.hx > foe.x;
        const status = ok ? '直击目标' : far ? '越过了' : '距离不够';
        const picture = svg(
          800,
          440,
          `
          <rect width="800" height="440" fill="#0b22454d"/>
          <path d="M0 363H800V440H0Z" fill="#584342"/>
          <path d="M0 377H800" stroke="#824f33" stroke-width="20" stroke-dasharray="33 4 15 4 23 2"/>
          <path d="M0 366H800" stroke="#8aaf55" stroke-width="15"/>
          <path d="M0 360H800" stroke="#daeb94" stroke-width="5"/>
          ${trace(pts, '#1c253d88', 11, '1 20') + trace(pts, ok ? '#91ffe2' : '#ffe996', 7, '1 20')}
          <g>
          <rect x="285" y="28" width="230" height="66" fill="#0b162cca" rx="30"/>
          <text text-anchor="middle" x="400" y="72" font-size="36" font-weight="700" fill="#fff6d9">${weather}</text>
          </g>
          <path d="M643 267H685L664 291Z" fill="#ffdaa7" stroke="#7d2d33" stroke-width="6"/>
          ${rover(102, true) + rover(664, false)}
          ${dot([p.hx, p.hy], 19, '#fff1', ok ? '#89ffb3' : '#ffd692', 4)}
          <g class="ls-bullet" transform="translate(${pts[0].join(' ')})">${dot([0, 0], 10, '#fff3a9', '#e1702c', 5)}</g>
          <g class="ls-hit" opacity="0" transform="translate(661 344)">${dot([0, 0], 44, '#ffd76d', '#fff8be', 6)}
            <path d="M-43 -25l-34 -23M0 -45v-37M38 -26l36 -33M43 12l39 8M-43 13l-34 7" stroke="#fff6ab" stroke-width="11"/>
          </g>`,
          weather + '，' + status,
          'class="ls-range-land"',
        );
        return {
          pts,
          ok,
          picture,
          status,
          ms: 920,
          miss: far
            ? '飞过头了。减点力度，让落点回到红车上。'
            : '打在前面的地上了。加些力度，越过前方空地。',
          onHit() {
            const hit = t.$('.ls-hit');
            hit.setAttribute('opacity', '.75');
            t.flash(hit, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0.75 }], 430);
          },
        };
      },
    });
  });
  add('tank', '绕过掩体的反弹炮', (t) => {
    const yy = t.odd ? 260 : 220;
    const grid = Array.from({ length: 9 }, (_, y) =>
      Array.from(
        { length: 16 },
        (_, x) => +(y === 0 || y === 8 || x === 0 || x === 15 || ([7, 8].includes(x) && y >= 4)),
      ),
    );
    const tiles = grid
      .flatMap((r, j) =>
        r.map((wall, i) =>
          wall
            ? `<g transform="translate(${i * 40} ${j * 40})">
        <rect x="1" y="1" width="38" height="38" rx="6" fill="#68859b"/>
        <rect x="2" y="3" width="36" height="29" rx="5" fill="#90aabc"/>
        <path d="M8 7h21" stroke="#c1d8df" stroke-width="3"/>
        <circle cx="12" cy="23" r="3" fill="#63819c"/><circle cx="28" cy="23" r="3" fill="#63819c"/></g>`
            : `<rect x="${i * 40 + 1}" y="${j * 40 + 1}" width="38" height="38" fill="#8aaeb7" opacity="${(i + j) % 2 ? 0.05 : 0.1}"/>`,
        ),
      )
      .join('');
    const target = [540, 220];
    aim(t, {
      min: 10,
      max: 65,
      initial: 18,
      name: '仰角',
      launch: 'shot',
      effect: 'boom',
      title: '中间的墙挡住射线。利用上方墙面反弹一次，击中红靶心。',
      hint: '试试 ' + (t.odd ? 42 : 39) + '°，让折点落到上沿中间附近。',
      success: '命中！提前看折线的第二段，躲在障碍后面的对手也能打到。',
      draw(n) {
        const stages = TankPath.trace(
          grid,
          40,
          { shot: 410, bounce: 1 },
          100,
          yy,
          (-n * Math.PI) / 180,
          755,
        );
        const pts = stages.map(({ x, y }) => [x, y]);
        const [x, y] = pts[1],
          last = pts.at(-1),
          dx = last[0] - x,
          dy = last[1] - y;
        const a = clamp(((540 - x) * dx + (220 - y) * dy) / (dx * dx + dy * dy || 1));
        const px = x + a * dx,
          py = y + a * dy;
        const ok = stages[1].type === 'ricochet' && Math.hypot(px - 540, py - 220) < 18;
        if (ok) pts[pts.length - 1] = [px, py];
        const status = ok ? '反弹命中' : y > 42 ? '碰到掩体' : py < 220 ? '偏高' : '偏低';
        const picture = svg(
          640,
          360,
          tiles +
            dot(target, 29, '#b93442', '#fbc2b3', 4) +
            dot(target, 17, '#fff', '#fff', 1) +
            dot(target, 9, '#e24341', '#fff', 1) +
            trace(pts, ok ? '#a0ffd3' : '#ffde8b', 4, '4 10') +
            dot([x, y], 9, '#fcb557') +
            `<g transform="translate(100 ${yy})">
          <rect x="-23" y="-22" width="46" height="44" rx="9" fill="#0d1d2f" stroke="#7ca2be" stroke-width="2"/>
          <path d="M-19 -16H19M-19 16H19" stroke="#77e3ff" stroke-width="6" stroke-dasharray="6 3"/>
          <g transform="rotate(${-n})"><path d="M0 0H32" stroke="#0b233d" stroke-width="13"/>
          <path d="M0 0H32" stroke="#caffff" stroke-width="8"/>${dot([0, 0], 13, '#378ec9', '#99faff', 3)}</g></g>
          <g class="ls-bullet" transform="translate(${pts[0].join(' ')})">${dot([0, 0], 7, '#ffe394')}</g>`,
          '左下方蓝车，右侧红靶。当前射线' + status,
          'class="ls-bunker"',
        );
        return {
          picture,
          pts,
          ok,
          status,
          miss:
            y > 42
              ? '中间的墙先挡住了炮弹，把角度再调大一点。'
              : py < 220
                ? '第二段从靶心上侧擦过。略微加大角度。'
                : '第二段从靶心下侧错过。试着减小角度。',
        };
      },
    });
  });

  add('icepop', '借壁消三颗', (t) => {
    const colors = ['', '#58e8fa', '#ff8788', '#81f5a0'];
    const dots = [
      [0, 2, 1],
      [0, 3, 1],
      [0, 4, 3],
      [1, 3, 2],
      [1, 4, 2],
    ];
    const grid = t.odd ? dots.map(([r, c, k]) => [r, 7 - (r % 2) - c, k]) : dots;
    const map = IceSight.make({ grid, offset: 0 });
    const toWorld = ([x, y]) => [100 + x * 20, 8 + y * 20];
    const pos = (r, c) => toWorld(IceSight.pt(r, c, 0));
    const bubble = (
      [x, y],
      color,
      fade = false,
    ) => `<g transform="translate(${x} ${y})" opacity="${fade ? 0.65 : 1}">
       ${dot([0, 0], 9.7, colors[color], '#defbff', 0.6)}
       ${dot([-3, -3], 2.8, '#fff9', '#fff8', 0.6)}
       <path d="M2 7Q7 5 7 0" stroke="#113975" stroke-width="1.7" opacity=".48" fill="none"/>
       ${color === 1 ? '<path d="M0 -4L4 0 0 4 -4 0Z" fill="#0c5284"/>' : ''}
       </g>`;
    const side = t.odd ? '左' : '右';
    aim(t, {
      min: -52,
      max: 52,
      initial: 0,
      name: '角度',
      launch: 'shot',
      effect: 'pop',
      title: '稳瞄练习。先反弹一次，再把蓝色冰泡连成三颗。',
      note: '冰泡中间的菱形也表示蓝色。看折线和落点，调整后按发射。',
      hint: '朝' + side + '边瞄。试试 ' + (t.odd ? '−' : '') + '37°，让落点挨着蓝色。',
      success: '借壁消除了三颗蓝色冰泡。正面被挡住时，看看两边的空隙。',
      draw(n) {
        const s = IceSight.trace(map, (n * Math.PI) / 180, 1);
        const times = s.line.length - 2;
        const ok = s.clear && times === 1;
        const status = times + ' 次反弹 · ' + (s.clear ? '可消除' : '未连成');
        const target = s.target ? pos(...s.target) : null;
        const line = s.line.map(toWorld);
        const picture = svg(
          360,
          278,
          `
          <rect x="99" y="6" width="162" height="267" rx="7" fill="#0a2043" stroke="#84c9ec" stroke-width="2"/>
          <g font-size="16" font-weight="600" text-anchor="middle" fill="#abdcff">
            <text x="48" y="141">左壁</text><text x="312" y="141">右壁</text>
          </g>
          <path d="M69 135H89L80 125M89 135L80 145M291 135H271L280 125M271 135L280 145"
            stroke="#9bceff" stroke-width="3" fill="none" stroke-linecap="round"/>
          ${trace(line, ok ? '#afffee' : '#bed5f7', 2.2, '2 6')}
          ${line
            .slice(1, -1)
            .map((p) => dot(p, 4, '#fbc065'))
            .join('')}
          <path d="M157 273Q180 239 203 273Z" fill="#408ab7"/>
          ${grid.map(([r, c, k]) => `<g class="${s.connected.has(IceSight.id(r, c)) ? 'ls-pop' : ''}">${bubble(pos(r, c), k)}</g>`).join('')}
          ${target ? dot(target, 9, '#5af4ff40', ok ? '#ffda6a' : '#99dbff') : ''}
          <g class="ls-bullet" transform="translate(${line[0].join(' ')})">${bubble([0, 0], 1)}</g>`,
          '顶层有两颗相邻的蓝色冰泡，正面被红色冰泡挡住。' + status,
          'class="ls-icetrack"',
        );
        return {
          ok,
          picture,
          status,
          at: (f) => toWorld(IceSight.along(s.line, f)),
          miss: !times
            ? '这是直射。让虚线碰到侧壁一次，再折向蓝色冰泡。'
            : times > 1
              ? '反弹超过一次。把角度往中间收一点。'
              : '落点没有挨到蓝色冰泡，再看一下反弹后的落点。',
          onHit(ball) {
            if (target) put(ball, ...target);
            for (const node of [ball, ...t.all('.ls-pop')]) {
              if (!RoomUI.reduced()) t.flash(node, [{ opacity: 1 }, { opacity: 0 }], 260);
              node.setAttribute('opacity', '0');
            }
          },
        };
      },
    });
  });
  add('billiards', '切进角袋', (t) => {
    const pieces = t.odd
      ? [
          [0, 562, 264],
          [1, 706, 322],
        ]
      : [
          [0, 574, 113],
          [1, 726, 78],
        ];
    const pocket = [840, t.odd ? 420 : 0],
      ideal = t.odd ? 20 : -10,
      corner = t.odd ? '右下' : '右上';
    const ball = (
      x,
      y,
      num,
    ) => `<g class="${num ? 'ls-object' : 'ls-bullet'}" transform="translate(${x} ${y})">
        <ellipse cy="4" rx="11" ry="10" fill="#032f335c"/>
        ${dot([0, 0], 10, num ? '#ffb423' : '#fbfaf1', num ? '#ee8b14' : '#a6d4cd', 1.5)}
        ${num ? dot([0, 0], 6, '#fffdf6', '#fff', 0) + '<path d="M-1 -2L0 -3V3M-2 3H2" stroke="#281c15" stroke-width="1.5" fill="none"/>' : ''}
        ${dot([-3, -5], 2.4, '#fff9', '#fff8', 0.5)}
      </g>`;
    aim(t, {
      min: ideal - 5,
      max: ideal + 4,
      initial: ideal - 4,
      step: 0.5,
      name: '杆角',
      fire: '出杆',
      launch: 'strike',
      effect: 'pocket',
      title: '把 1 号球切进' + corner + '角袋。微调杆角，让黄色虚线指向袋口。',
      note: '白线是母球的路线，黄线是 1 号球的路线。练习只看进球方向。',
      hint: '试试 ' + ideal + '°。黄线对准袋口，白球会沿另一条线偏开。',
      success: '1 号球入袋！实战还要控制力度和击球点，为下一杆留位置。',
      draw(n) {
        const r = PoolTable.analyze(pieces, (n * Math.PI) / 180, [1]);
        const ok = r.line.length === 2 && r.destination?.[0] === 840 && r.destination?.[1] === pocket[1];
        const status = ok ? '对准袋口' : n < ideal ? '增大杆角' : '减小杆角';
        const originY = t.odd ? 210 : -28;
        const cue = pieces[0].slice(1);
        const picture = svg(
          428,
          238,
          `
          <g transform="translate(-450 ${-originY})">
            <rect x="430" y="-28" width="449" height="476" fill="#74432e"/>
            <rect x="420" y="-18" width="438" height="456" rx="9" fill="#0c4d45" stroke="#e8b368" stroke-width="2"/>
            <rect x="422" y="0" width="418" height="420" rx="6" fill="#118271" stroke="#116056" stroke-width="3"/>
            ${[533, 632, 735].map((x) => dot([x, t.odd ? 442 : -22], 2.2, '#fff2c1', '#fff', 0)).join('')}
            ${dot(pocket, 24, '#081b24', ok ? '#92ffdf' : '#ffc674', 3.5) + dot(pocket, 17, '#071520', '#020f18', 1.5)}
            <path d="M-140 0H-21" stroke="#dcad73" stroke-width="7" stroke-linecap="round" transform="translate(${cue.join(' ')}) rotate(${n})"/>
            ${trace(r.line, '#f5fff8', 2.6, '4 7')}
            ${r.deflect ? trace(r.deflect, '#b3efe6', 2, '5 7') : ''}
            ${dot(r.line[1], 10, '#fff1', '#fff8', 1.5)}
            ${r.object ? trace(r.object, '#ffe577', 3.5, '3 7') : ''}
            ${pieces.map(([i, x, y]) => ball(x, y, i)).join('')}
          </g>`,
          '台面右侧，白球和 1 号球。' + status,
        );
        const object = r.object
          ? traverse([...r.object, ...(ok ? [pocket] : [])])
          : () => pieces[1].slice(1);
        const deflect = r.deflect ? traverse(r.deflect) : null;
        return {
          ok,
          picture,
          status,
          pts: r.line,
          ms: 970,
          miss: '黄色虚线指到库边了，试着' + status + '，一次调半度。',
          animate(f, white, at) {
            const k = clamp((f - 0.41) / 0.59),
              fade = ok ? clamp((k - 0.83) / 0.17) : 0;
            put(white, ...(k > 0 && deflect ? deflect(k) : at(f / 0.41)));
            const yellow = t.$('.ls-object');
            put(yellow, ...object(k));
            yellow.setAttribute('opacity', 1 - fade);
          },
          onHit() {
            t.$('.ls-object').setAttribute('opacity', 0);
          },
        };
      },
    });
  });
})();
