/* Private practice sets: only invented names, prompts and example answers.
 * No chat, drawing, ballot or task action crosses into a live room. */
(() => {
  'use strict';
  const { add, move, svg, esc } = FirstMoves;
  const confirm = (label = '确认') => move('ok', label, '', 'ls-go');
  const pressed = (node, on) => node.setAttribute('aria-pressed', String(!!on));
  const group = (words, cols = 2, cls = '') =>
    `<div class="ls-words ${cls}" style="--n:${cols}">${words
      .map((w, i) => move('w' + i, esc(w), '', 'ls-word', 'aria-pressed="false"'))
      .join('')}</div>`;

  add('draw_guess', '补齐关键轮廓', (t) => {
    const [left, peak, right] = [
      [54, 83],
      [150, 22],
      [246, 83],
    ];
    const marks = [left, peak, right];
    const ink = t.odd ? '#216fae' : '#d7653b';
    const line = (color, d, width = 5) =>
      `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
    const card = svg(
      300,
      181,
      `<defs>
      <pattern id="ls-points" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="1.3" fill="#396aa223"/></pattern></defs>
      <rect width="300" height="181" fill="#fffaf0"/><rect width="300" height="181" fill="url(#ls-points)"/>
      <path d="M74 84V157H226V84Z" fill="#ffe7af" stroke="#905132" stroke-width="5" stroke-linejoin="round"/>
      <path d="M103 156v-46q17-16 34 0v46" fill="#84cab9" stroke="#356568" stroke-width="4"/>
      <rect x="164" y="103" width="35" height="27" rx="2" fill="#b8ddf9" stroke="#4474a3" stroke-width="4"/>
      ${line('#4474a3', 'M182 105v23m-16-11h31', 3)}
      ${line('#307d66', 'M41 156q-20-27-3-22l11 13 5-20q8-6 8 15M23 158h251', 4)}
      <path d="M54 83L150 22 246 83" fill="none" stroke="#ba9374" stroke-width="2.5" stroke-dasharray="6 8"/>
      <path class="ls-stroke" d="" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M54 83H246" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>`,
      '画板上有门窗，缺少三角形屋顶。',
    );
    const dots = marks
      .map(([x, y], i) =>
        move(
          'p' + i,
          String(i + 1),
          ['左檐', '屋顶尖角', '右檐'][i],
          'ls-node',
          `style="left:${x / 3}%;top:${(100 * y) / 181}%;--pen:${ink}"`,
        ),
      )
      .join('');
    t.prompt('从一边屋檐画到尖顶，再到另一边。可以一笔拖过，也可以依次点三个圆点。');
    t.set(`<div class="ls-sketch">${card}${dots}</div>`, move('undo', '撤销') + confirm('完成画作'));
    t.say('先画外轮廓，再补小细节。正式对局别把答案直接写出来。');
    const path = [],
      strokes = [];
    const target = t.$('.ls-sketch'),
      pen = t.$('.ls-stroke');
    const expected = () => (path.length < 2 ? 1 : 2 - path[0]);
    function paint() {
      let d = '';
      if (path.length) {
        d = 'M' + marks[path[0]].join(' ');
        strokes.forEach((segment) => {
          for (const [x, y] of segment) d += 'L' + x + ' ' + y;
        });
      }
      pen.setAttribute('d', d);
      for (let i = 0; i < 3; i++) pressed(t.el('p' + i), path.includes(i));
    }
    let pointer = null;
    const next = (i, trail = []) => {
      if (path.at(-1) === i) return;
      if (!path.length ? i === 1 : i !== expected() || path.length >= 3) {
        t.miss(
          path.length === 0 ? '从左檐或右檐起笔，再经过尖顶。' : '别跳过屋顶尖角。画偏了可以撤销。',
          t.el('p' + i),
        );
        return;
      }
      if (path.length) strokes.push([...trail, marks[i]]);
      path.push(i);
      paint();
      t.sound('pencil');
      t.say(['', '现在连到尖顶。', '再连到另一边屋檐。', '轮廓完整了，点完成画作。'][path.length]);
    };
    t.hint = () =>
      t.guide(
        '按 1、2、3 或 3、2、1 的顺序连线，画好再提交。',
        path.length === 3 ? 'ok' : path.length ? 'p' + expected() : 'p0',
      );
    function local(e) {
      const r = target.getBoundingClientRect();
      return [
        Math.round((300 * (e.clientX - r.x)) / r.width),
        Math.round((181 * (e.clientY - r.y)) / r.height),
      ];
    }
    target.onpointerdown = (e) => {
      const b = e.target.closest('[data-step]');
      if (!t.active() || !b || !e.isPrimary || e.button !== 0 || path.length === 3) return;
      const [x, y] = local(e);
      pointer = { id: e.pointerId, start: +b.dataset.step.slice(1), x, y, points: [] };
    };
    target.onpointermove = (e) => {
      if (pointer?.id !== e.pointerId || !t.active() || path.length >= 3) return;
      const p = pointer,
        [x, y] = local(e);
      if (!p.moved) {
        if (Math.hypot(x - p.x, y - p.y) < 4) return;
        p.moved = true;
        target.setPointerCapture(e.pointerId);
        if (p.start !== path.at(-1)) next(p.start);
      }
      if (!path.length || path.at(-1) !== p.start) return;
      const goal = expected(),
        [gx, gy] = marks[goal];
      if (Math.hypot(x - gx, y - gy) < 21) {
        next(goal, p.points);
        p.points = [];
        p.start = goal;
        return;
      }
      if (x < 1 || x > 299 || y < 0 || y > 180 || p.points.length > 480) return;
      if (!p.points.length || Math.hypot(x - p.points.at(-1)[0], y - p.points.at(-1)[1]) > 2) {
        p.points.push([x, y]);
        paint();
        pen.setAttribute('d', pen.getAttribute('d') + p.points.map(([a, b]) => 'L' + a + ' ' + b).join(''));
      }
    };
    target.onpointercancel = target.onpointerup = (e) => {
      if (pointer?.id === e.pointerId) {
        pointer = null;
        paint();
      }
    };
    t.action = (id) => {
      if (id === 'undo') {
        path.pop();
        strokes.pop();
        paint();
        t.say(path.length ? '已撤销一段。' : '可以重新起笔。');
        return;
      }
      if (id === 'ok') {
        if (path.length !== 3) return t.miss('还有一段轮廓没连上。点提示看看下一笔。');
        target.classList.add('ls-inked');
        return t.win('轮廓出来了！正式画板可以切换笔色、擦除、撤销和重做。', 'stamp');
      }
      next(+id.slice(1));
    };
  });

  add('gartic', '用一句话传下去', (t) => {
    const sail = t.odd;
    const picture = svg(
      290,
      138,
      `<rect width="290" height="138" rx="12" fill="#fef6dc"/>
      <circle cx="44" cy="31" r="17" fill="#ffd274"/>
      <g stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path stroke="#674235" fill="#ffbb76" d="M114 61L110 27 130 39Q145 33 159 39L179 27 175 60Q178 81 146 85Q110 83 114 61Z"/>
      <path d="M130 56v3m29-3v3m-17 3h5l-3 4m-9 3q5 5 9-3 6 8 11 3m-36-6l-15-4m14 10-14 3m68-9 15-4m-14 10 14 3" stroke="#684032" stroke-width="3"/>
      <path d="M127 83l-6 22h48l-6-22" fill="#ffb970" stroke="#734635"/>
      ${
        sail
          ? `<path d="M70 94h151l-21 24H91Z" stroke="#305378" fill="#6abce5"/>
       <path d="M171 84l55 33M215 110l17 10" stroke="#925128" stroke-width="8"/>
       <path d="M16 121q16-8 32 0t32 0t32 0t32 0t32 0t32 0t32 0t32 0" stroke="#339cd5"/>
       <path d="M219 24q7-7 13 0 7-7 14 0" stroke="#7d8da3"/>`
          : `<path d="M121 104v9m48-9v9m-58 1h70" stroke="#805039"/>
       <path d="M96 96q-12 2-10-8l7-58m-7 38 33 20" stroke="#98502c"/>
       <path d="M42 44Q76-22 155 23 127 20 120 30 103 23 92 36 66 33 42 44Z" fill="#ff897e" stroke="#bf4945"/>
       <path d="M31 68l-4 8m171-50-4 8m28 23-4 8m41 26-4 8M66 104l-4 8m175-100-4 8M28 111l-4 8" stroke="#5dacca"/>`
      }
      </g>`,
      sail ? '水面上，小猫坐在船里，旁边有桨。' : '雨点落下，小猫抓着伞柄。',
    );
    t.prompt('看上个人传来的画。先选主角，再把动作拼成一句话。');
    t.set(
      picture + '<div class="ls-phrase"></div>' + group(['小猫', '小熊', '在划船', '在撑伞']),
      confirm('传给下一位'),
    );
    const pick = [null, null],
      words = ['小猫', '小熊', '在划船', '在撑伞'];
    const render = () => {
      t.$('.ls-phrase').textContent = (words[pick[0]] || '谁') + '　' + (words[pick[1]] || '在做什么');
      for (let i = 0; i < 4; i++) pressed(t.el('w' + i), pick.includes(i));
    };
    render();
    t.say('正式游戏可以自由写一句话。下个人只看你的句子，再画一张。');
    t.hint = () =>
      t.guide(
        sail ? '看尖耳朵、胡须和水上的小船。' : '看尖耳朵、胡须和头顶那把伞。',
        'w0',
        sail ? 'w2' : 'w3',
      );
    t.action = (id) => {
      if (id === 'ok') {
        if (pick.includes(null)) return t.miss('还缺一个主角或动作。');
        if (pick[0] !== 0) return t.miss('再看一下尖耳朵和两边的胡须。');
        if (pick[1] !== (sail ? 2 : 3)) return t.miss('主角对了，再仔细看看它手里拿着什么。');
        return t.win(
          '「小猫' + words[pick[1]] + '」可以传下去了。主角和动作清楚，下一棒更好画。',
          'pencil',
        );
      }
      const n = +id[1];
      pick[Math.floor(n / 2)] = n;
      render();
      t.sound('select');
      t.say(pick.includes(null) ? '再选一块词条。' : '选好了，确认后下一位只会看见这句话。');
    };
  });

  add('codenames', '一条线索翻两词', (t) => {
    const list = ['月亮', '船帆', '闹钟', '海豚', '行星', '面包'];
    const yes = t.odd ? [1, 3] : [0, 4],
      clue = t.odd ? '海洋' : '太空',
      right = [];
    t.prompt('队长给了一个词和数量。找出两张相关词牌，再结束猜词。');
    t.set(
      `<div class="ls-clue">线索　<b>${clue}</b> · 2</div>` + group(list, 3, 'ls-agents'),
      confirm('结束猜词'),
    );
    t.say('队员看不见词牌的底色。每翻开一张都要重新判断。');
    t.hint = () =>
      t.guide(
        t.odd ? '船出海要扬起什么？还有一种生活在海里的动物。' : '找一颗绕地球转的卫星，再找天体的类别。',
        ...yes.filter((i) => !right.includes(i)).map((i) => 'w' + i),
      );
    t.action = (id, b) => {
      if (id === 'ok') {
        if (right.length !== 2)
          return t.miss('还差 ' + (2 - right.length) + ' 张相关词牌。实战没把握时可以提前结束。');
        return t.win('两张都翻对了！线索用完就可以交棒，避免多翻一张遇到杀手。', 'bell');
      }
      if (right.length === 2) return t.miss('已经找到两张。试着按结束猜词。', b);
      const i = +id[1];
      if (!yes.includes(i))
        return t.miss(
          i === 2
            ? '这张藏着杀手。实战会直接落败，这里可以再试。'
            : '这是一张路人牌。正式对局会结束本轮猜词。',
          b,
        );
      if (right.includes(i)) return;
      right.push(i);
      pressed(b, true);
      b.innerHTML = Lounge.icon('check') + esc(list[i]);
      t.flash(b, [{ transform: 'rotateX(88deg)' }, { transform: 'rotateX(0)' }]);
      t.sound('flip');
      t.say(right.length === 1 ? '是己方词牌，再找一张。' : '线索指向的两张都翻开了，可以结束。');
    };
  });

  add('bombparty', '连续接上两棒', (t) => {
    // Keep both solutions in the same positions and compare actual letters.
    const en = !!window.ArcadeLang?.en;
    const words = en ? ['nest','goat','rain','moon','tree','bird'] : ['空手', '山水', '星空', '云朵', '水手', '风车'];
    const chain = [en ? (t.odd ? 'frog' : 'star') : (t.odd ? '火山' : '海星')];
    const path = t.odd ? [1, 4] : [2, 0];
    t.prompt('上一词的最后一个字，必须是下一个词的第一个字。用词卡接两棒。');
    t.set('<div class="ls-chain"></div>' + group(words, 3, 'ls-agents'));
    const write = () => {
      t.$('.ls-chain').innerHTML = [0, 1, 2]
        .map((i) =>
          chain[i]
            ? `<span>${esc(chain[i].slice(0, -1))}<b>${esc(chain[i].at(-1))}</b></span>`
            : '<span>？</span>',
        )
        .join(Lounge.icon('arrow'));
    };
    write();
    t.say('练习不限时。正式游戏在答题框输入，已经用过的词不能再用。');
    t.hint = () =>
      t.guide('下一个词要用「' + chain.at(-1).at(-1) + '」开头。', 'w' + path[chain.length - 1]);
    t.action = (id, b) => {
      const word = words[+id[1]],
        end = chain.at(-1).at(-1);
      if (chain.includes(word)) return t.miss('「' + word + '」已经接过了，不能重复。', b);
      if (!word.startsWith(end)) return t.miss('上个词收在「' + end + '」，选一个以它开头的词。', b);
      chain.push(word);
      pressed(b, true);
      write();
      if (chain.length === 3)
        return t.win('两棒都接上了。准备下一棒时，记得留意上一词的最后一个字。', 'good');
      t.say('接上了！这次要从「' + word.at(-1) + '」开始。');
      t.sound('pop');
    };
  });

  add('encrypto', '按线索排编号', (t) => {
    const keys = ['月亮', '沙滩', '风筝', '森林'];
    const order = t.odd ? [3, 1, 2] : [2, 4, 1];
    const clues = ['', '中秋', '贝壳', '牵线', '树木'];
    const chosen = [];
    t.prompt('对照四个密词，按上排线索的顺序，从左到右选出三个编号。');
    t.set(
      '<div class="ls-signal"></div>' +
        group(
          keys.map((w, i) => i + 1 + ' · ' + w),
          2,
        ),
      move('undo', '撤一位') + confirm('确认编号'),
    );
    const render = () => {
      t.$('.ls-signal').innerHTML = order
        .map((n, i) => `<span>${clues[n]}<b>${chosen[i] || '·'}</b></span>`)
        .join('');
      for (let i = 1; i <= 4; i++) pressed(t.el('w' + (i - 1)), chosen.includes(i));
    };
    render();
    t.say('发报员用三个不同的编号给线索。队友按顺序还原。');
    t.hint = () =>
      t.guide(
        '把「' + clues[order[0]] + '」配给「' + keys[order[0] - 1] + '」，再想后两组。',
        'w' + (order[0] - 1),
      );
    t.action = (id, b) => {
      if (id === 'ok') {
        if (chosen.length !== 3) return t.miss('还需要 ' + (3 - chosen.length) + ' 个编号。');
        const wrong = order.findIndex((n, i) => n !== chosen[i]);
        if (wrong !== -1) return t.miss('第 ' + (wrong + 1) + ' 条线索不匹配。撤回或点已选的词可以改。');
        return t.win(
          '编号 ' + chosen.join(' · ') + '，发报成功。多轮之后还能根据对手的旧线索截听。',
          'reveal',
        );
      }
      if (id === 'undo') chosen.pop();
      else {
        const n = +id[1] + 1;
        if (chosen.includes(n)) chosen.splice(chosen.indexOf(n), 1);
        else if (chosen.length === 3) return t.miss('已经选满三位。撤回一位后再改。', b);
        else chosen.push(n);
      }
      t.sound('select');
      render();
      t.say(chosen.length === 3 ? '三个编号已选好，可以确认。' : '已填 ' + chosen.length + ' / 3 位。');
    };
  });
})();

(() => {
  'use strict';
  const { add, move, svg, esc } = FirstMoves;
  add('wavelength', '把线索变成位置', (t) => {
    const target = t.odd ? 18 : 84,
      clue = t.odd ? '杯子里的碎冰' : '刚煮好的姜茶';
    const polar = (n, r = 114) => [
      150 - Math.cos((Math.PI * n) / 100) * r,
      132 - Math.sin((Math.PI * n) / 100) * r,
    ];
    const arc = (a, b, r) =>
      'M' + polar(a, r).join(' ') + 'A' + r + ' ' + r + ' 0 0 1 ' + polar(b, r).join(' ');
    const ticks = Array.from(
      { length: 21 },
      (_, i) => `<path d="M${polar(i * 5, 106).join(' ')}L${polar(i * 5, i % 5 ? 100 : 94).join(' ')}"/>`,
    ).join('');
    const bands = [
      [17, '#ffca79'],
      [11, '#fc866f'],
      [5, '#82ecd0'],
    ]
      .map(
        ([diff, c]) =>
          `<path d="${arc(Math.max(0, target - diff), Math.min(100, target + diff), 115)}" stroke="${c}" stroke-width="21"/>`,
      )
      .join('');
    const dial = svg(
      300,
      160,
      `<defs><linearGradient id="ls-temp"><stop stop-color="#69c5fa"/><stop offset=".48" stop-color="#f8ebc8"/><stop offset="1" stop-color="#ff9172"/></linearGradient></defs>
      <g fill="none"><path d="${arc(0, 100, 115)}" stroke="url(#ls-temp)" stroke-width="16" opacity=".74"/>
      <g stroke-width="2" stroke="#dbebff">${ticks}</g><g class="ls-bands" opacity="0">${bands}</g></g>
      <path class="ls-pointer" d="M150 11 156 127 144 127Z" fill="#fbf4dd" stroke="#2b3e58" stroke-width="1.5"/>
      <circle cx="150" cy="132" r="24" stroke="#abc6dc" stroke-width="2.5" fill="#254163"/>
      <g fill="#eef8fc" font-size="17" font-weight="700" text-anchor="middle">
       <text x="34" y="154">冰凉</text><text x="266" y="154">滚烫</text>
       <text class="ls-val" x="150" y="138">50</text>
      </g>`,
      '从冰凉到滚烫的半圆表盘',
      'class="ls-dial"',
    );
    t.prompt('指针越向右越热。拖动表盘或滑杆，猜队友藏起的位置。');
    t.set(
      `<div class="ls-clue">线索　<b>${clue}</b></div>${dial}`,
      '<input class="ls-range" type="range" aria-label="冰凉到滚烫" min="0" max="100" value="50">' +
        move('lock', '锁定', '', 'ls-go'),
    );
    t.say('偏差在 17 以内就有分，5 以内得 4 分。先看两端的含义。');
    const control = t.$('.ls-range'),
      w = t.$('.ls-dial');
    const value = () => {
      const n = +control.value;
      t.$('.ls-pointer').setAttribute('transform', 'rotate(' + (n - 50) * 1.8 + ' 150 132)');
      t.$('.ls-val').textContent = n;
      control.setAttribute('aria-valuetext', n + '，' + (n < 34 ? '偏冷' : n > 66 ? '偏热' : '适中'));
    };
    value();
    control.oninput = () => {
      if (t.active()) value();
    };
    const touch = (e) => {
      if (!t.active() || !e.isPrimary) return;
      const r = w.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2,
        y = Math.max(0, (132 * r.height) / 160 - e.clientY + r.top);
      if (Math.hypot(x, y) < r.width * 0.062) return;
      control.value = Math.round((Math.atan2(y, -x) / Math.PI) * 100);
      t.$('.ls-bands').setAttribute('opacity', 0);
      value();
    };
    w.onpointerdown = (e) => {
      if (e.button !== 0 || !e.isPrimary || !t.active()) return;
      w.setPointerCapture(e.pointerId);
      touch(e);
    };
    w.onpointermove = (e) => {
      if (w.hasPointerCapture(e.pointerId) && e.buttons) touch(e);
    };
    t.hint = () =>
      t.guide(
        t.odd ? '碎冰很冷。把指针移到偏左的 15 到 20 附近。' : '热姜茶接近右端。试着对准 80 到 85 一带。',
      );
    t.action = () => {
      const n = Number(control.value),
        diff = Math.abs(target - n);
      const pts = diff <= 5 ? 4 : diff <= 11 ? 3 : diff <= 17 ? 2 : 0;
      if (!pts) return t.miss('还没进得分区。再往' + (target < n ? '左' : '右') + '调一些试试。');
      t.$('.ls-bands').setAttribute('opacity', 1);
      control.disabled = true;
      t.el('lock').textContent = pts + ' 分';
      t.win(
        '目标是 ' + target + '，偏差 ' + diff + '，得到 ' + pts + ' 分。正式对局锁定后就会揭晓。',
        'score',
      );
    };
  });

  const seat = (i, label, extra = '') =>
    move(
      's' + i,
      `<i>${i}</i><span>${esc(label)}${extra ? '<small>' + esc(extra) + '</small>' : ''}</span>`,
      i + ' 号 ' + label + ' ' + extra,
      'ls-seat',
      'aria-pressed="false" style="--n:' + i + '"',
    );
  const line = (text) => `<div class="ls-caption">${esc(text)}</div>`;
  const pick = (yes, b) => b.setAttribute('aria-pressed', String(yes));
  const setChoices = (t, id) =>
    t.all('[data-step]').forEach((b) => {
      if (b.hasAttribute('aria-pressed')) pick(b.dataset.step === id, b);
    });
  const ok = (text) => move('ok', text, '', 'ls-go');
  add('avalon', '组建第一支队伍', (t) => {
    const members = ['我', '桂花', '青松', '可可', '星河'];
    const chosen = new Set();
    t.prompt('五人局第一轮。你是队长，选两个人出任务，可以选自己。');
    t.set(
      '<div class="ls-quorum"></div><div class="ls-seats ls-council">' +
        members.map((w, i) => seat(i + 1, w)).join('') +
        '</div>',
      ok('提交队伍'),
    );
    const update = () => {
      t.$('.ls-quorum').textContent = '任务一　已选 ' + chosen.size + ' / 2';
      for (let i = 1; i <= 5; i++) pick(chosen.has('s' + i), t.el('s' + i));
    };
    t.say('队长先提名，接下来由全员投票决定是否让这支队伍出发。');
    update();
    t.hint = () => t.guide('示例可以选自己和桂花。其他任意两人也合规。', 's1', 's2');
    t.action = (id, b) => {
      if (id === 'ok') {
        if (chosen.size !== 2) return t.miss('首轮要两人。你还需要选 ' + (2 - chosen.size) + ' 人。');
        t.$('.ls-quorum').textContent = '示例表决　赞成 3 · 反对 2';
        return t.win('示例中赞成票过半，组队通过。接下来只有这两人秘密执行任务。', 'vote');
      }
      if (chosen.has(id)) chosen.delete(id);
      else if (chosen.size === 2) return t.miss('两人已满。再点一次已选队员，就能换人。', b);
      else chosen.add(id);
      update();
      t.sound('select');
      t.say(chosen.size === 2 ? '队员选齐了，交给全员表决。' : '再点一次已选队员可以取消提名。');
    };
  });
  add('werewolf', '守卫的第二个夜晚', (t) => {
    const last = t.odd ? 2 : 1;
    t.prompt('你是守卫。看昨晚的守护记录，选一名今晚可以保护的存活玩家。');
    t.set(
      line('第二夜 · 这里只列出部分座位') +
        '<div class="ls-seats">' +
        ['松子', '青叶', '微风', '白露']
          .map((s, i) => seat(i + 1, s, i + 1 === last ? '昨晚守过' : i === 3 ? '已出局' : '存活'))
          .join('') +
        '</div>',
      ok('确认守护'),
    );
    t.say('同一个人不能连续守护两晚。出局的玩家也不能再选。');
    t.hint = () => t.guide('3 号还在场，并且昨晚没有守过。', 's3');
    let whom = '';
    t.action = (id, b) => {
      if (id === 'ok') {
        if (!whom) return t.miss('先选今晚要保护的人。');
        return t.win('选择已锁定。下一晚要换目标，其他玩家看不到你的守护记录。', 'night');
      }
      if (id === 's' + last) return t.miss('昨晚已经保护过这位玩家，今晚要换一个。', b);
      if (id === 's4') return t.miss('4 号已经出局，选一名还在场的玩家。', b);
      whom = id;
      setChoices(t, id);
      t.sound('select');
      t.say('已选择 ' + id[1] + ' 号。确认前还可以更改。');
    };
  });

  add('undercover', '描述时别说出原词', (t) => {
    const word = t.odd ? '雨伞' : '灯塔';
    const fitting = t.odd ? '下雨天常在门口排成一排' : '天黑后，它在海边指路';
    const choices = t.odd ? [fitting, '这是把雨伞'] : ['我拿到的词是灯塔', fitting];
    let read = false;
    t.prompt('翻开你的词，再选一句能让同伴听懂、又没直接说出原词的描述。');
    t.set(
      move('look', '点开我的词', '', 'ls-secret') +
        '<div class="ls-stack">' +
        choices.map((s, i) => move('w' + i, esc(s), '', '', 'aria-pressed="false"')).join('') +
        '</div>',
    );
    t.say('这里的词是示例。正式对局只看自己的屏幕。');
    t.hint = () =>
      read
        ? t.guide('试着讲它出现的场景或用途。', t.odd ? 'w0' : 'w1')
        : t.guide('先点开词卡，记住后还可以把它盖住。', 'look');
    t.action = (id, b) => {
      if (id === 'look') {
        read = true;
        const open = b.getAttribute('aria-pressed') !== 'true';
        pick(open, b);
        b.textContent = open ? word + ' · 点此盖住' : '查看我的词';
        t.sound('flip');
        return t.say(
          open ? '记住「' + word + '」的意思，选下方的描述。' : '词卡已盖住，选一句不直接说出原词的描述。',
        );
      }
      if (!read) return t.miss('先翻开你的词，再选描述。');
      if (choices[+id[1]].includes(word)) return t.miss('这句直接说了「' + word + '」。换一种说法。', b);
      setChoices(t, id);
      t.el('look').textContent = '词卡已盖住';
      t.win('这句保留了特征，也藏住了原词。实战可以自己写或口头描述。', 'vote');
    };
  });

  add('heart', '悄悄提醒朋友', (t) => {
    const to = t.odd ? 2 : 1;
    const who = to === 1 ? '青叶' : '松子';
    t.prompt('朋友触发了自己的题卡。点对应卡片，再发一次私下提醒。');
    t.set(
      `<div class="ls-said"><b>${who}</b>“真的？我没想到！”</div>
    <div class="ls-seats">${[1, 2].map((i) => seat(i, i === 1 ? '青叶' : '松子', to === i ? '说「真的」' : '拍手')).join('')}</div>`,
      ok('私下提醒'),
    );
    t.say('你看得见朋友的题卡。你自己的那张只有其他人能看到。');
    t.hint = () => t.guide('说出「真的」的是' + who + '，选这位朋友的题卡。', 's' + to);
    let selected = '';
    t.action = (id, b) => {
      if (id === 'ok') {
        if (!selected) return t.miss('先点朋友的题卡。');
        if (selected !== 's' + to) return t.miss('重新对照说话的人和题卡，再提醒一次。');
        return t.win('提醒方式正确。正式对局里只有本人能确认中招，提醒不会公开题卡。', 'bell');
      }
      selected = id;
      setChoices(t, id);
      t.sound('select');
      t.say('准备提醒 ' + b.querySelector('span').firstChild.textContent + '，不会替对方加分。');
    };
  });

  add('truth', '试一轮默契二选一', (t) => {
    const left = t.odd ? '图书馆' : '海边',
      right = t.odd ? '海边' : '图书馆';
    t.prompt('今天的主角说自己喜欢听海浪。猜猜周末更想去哪儿，再揭晓答案。');
    t.set(
      `<div class="ls-said"><b>主角的留言</b>“海浪声特别让人放松。”</div>
     <div class="ls-seats">${[left, right]
       .map((k, i) =>
         move(
           'a' + i,
           svg(
             92,
             43,
             k === '海边'
               ? '<circle cx="61" cy="14" r="11" fill="#ffc96e"/><path fill="none" stroke="#76aeec" stroke-width="5" stroke-linecap="round" d="M10 23q9-7 18 0t18 0t18 0t18 0M10 35q9-7 18 0t18 0t18 0t18 0"/>'
               : '<path stroke="#354366" stroke-width="3" fill="#ffd99a" d="M7 7q20-9 39 4 20-13 39-4v30q-19-8-39 3-19-11-39-3zM46 11v29"/><path stroke="#9a6533" stroke-width="2" d="M15 13q13-4 22 2m18 0q9-6 22-2M15 21q13-4 22 2m18 0q9-6 22-2"/>',
           ) + k,
           k,
           'ls-getaway',
           'aria-pressed="false"',
         ),
       )
       .join('')}</div>`,
      ok('揭晓答案'),
    );
    let chosen = '';
    t.say('这里练习默契模式，揭晓前可以改选。');
    t.hint = () => t.guide('听海浪更方便的是海边。', t.odd ? 'a1' : 'a0');
    t.action = (id) => {
      if (id === 'ok') {
        if (!chosen) return t.miss('先选一个地方，再揭晓。');
        if (chosen !== (t.odd ? 'a1' : 'a0'))
          return t.miss('这道示例里，主角选了能听到海浪的地方。再试一次。');
        t.$('.ls-said').textContent = '示例结果　海边 3 人 · 图书馆 1 人';
        return t.win('猜中了！正式对局只公布主角答案和两边人数，不显示每个人选了什么。', 'reveal');
      }
      chosen = id;
      setChoices(t, id);
      t.sound('select');
      t.say('已选好了，揭晓前还可以改。');
    };
  });

  add('fibfinder', '认出混在里面的真话', (t) => {
    const groups = t.odd ? 4 : 3,
      answer = groups * 2,
      choices = [8, 6, 9];
    const mine = t.odd ? 1 : 2;
    t.prompt('真假答案混在一起。每辆车有两个轮子，' + groups + ' 辆共有几个轮子？');
    t.set(
      `<div class="ls-bikes">${Array.from({ length: groups }, () =>
        svg(
          80,
          60,
          '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#addeff" stroke-width="4" d="M28 42a12 12 0 1 1 0-.1M76 42a12 12 0 1 1 0-.1"/><path stroke="#ffce79" stroke-width="4" d="M16 42l13-21 10 21H16l13-21h24L39 42M29 21l-3-9h-6m33 9-3-14h12m-9 14 11 21"/></g>',
        ),
      ).join('')}</div>` +
        '<div class="ls-words" style="--n:3">' +
        choices
          .map((n, i) =>
            move(
              'a' + i,
              String(n) + ' 个' + (i === mine ? '<small>我写的</small>' : ''),
              '',
              'ls-fib',
              'aria-pressed="false"',
            ),
          )
          .join('') +
        '</div>',
      ok('确认选择'),
    );
    let chosen = -1;
    t.say('写完假答案进入投票时，不能投给自己写的选项。');
    t.hint = () => t.guide('每辆车两个轮子，数一遍全部车轮。', 'a' + choices.indexOf(answer));
    t.action = (id, b) => {
      if (id === 'ok') {
        if (chosen === -1) return t.miss('先选一个别人的选项。');
        if (choices[chosen] !== answer) return t.miss('你选到了假答案，作者会得 500 分。再数数看。');
        return t.win('答对得 1000 分。自己的假答案每骗到一票，还能得 500 分。', 'score');
      }
      if (id === 'a' + mine) return t.miss('这项是你的假答案。正式对局不能给自己投票。', b);
      chosen = +id[1];
      setChoices(t, id);
      t.sound('select');
      t.say('正式对局投票后不能重新选，先检查再确认。');
    };
  });
})();

(() => {
  'use strict';
  const { add, move, svg } = FirstMoves;
  add('score', '转分与收支平衡', (t) => {
    const names = ['松子', '青叶'],
      points = [8, 8],
      from = t.odd ? 0 : 1,
      amount = t.odd ? 2 : 5;
    let n = 1,
      direction = 1 - from;
    t.prompt(
      '把 ' + amount + ' 分从「' + names[from] + '」转给「' + names[1 - from] + '」。先看方向，再选分数。',
    );
    t.set(
      `<div class="ls-scores"><div></div>${move('swap', Lounge.icon('swap'), '互换方向')}<div></div></div>
       <div class="ls-caption">转移分数</div><div class="ls-row">${[1, 2, 5, 10].map((v) => move('p' + v, v + ' 分', '', '', 'aria-pressed="false"')).join('')}</div>`,
      move('confirm', '确认转分', '', 'ls-go'),
    );
    function display() {
      const line = (i, delta) =>
        `<span>${names[i]}</span><b>${points[i]} → ${points[i] + delta}</b><small>${delta < 0 ? '减' : '加'} ${n} 分</small>`;
      const [a, b] = t.all('.ls-scores>div');
      a.innerHTML = line(direction, -n);
      b.innerHTML = line(1 - direction, n);
      for (const el of t.all('.ls-row button'))
        el.setAttribute('aria-pressed', String(el.dataset.step === 'p' + n));
    }
    display();
    t.say('左边减分，右边加分。中间的双箭头能互换方向。');
    t.hint = () =>
      t.guide(
        '左侧要显示「' + names[from] + '」，转移分数为 ' + amount + '。',
        ...(direction === from ? [] : ['swap']),
        'p' + amount,
      );
    t.action = (id, b) => {
      if (id === 'confirm') {
        if (direction !== from) return t.miss('方向反了。先用中间的双箭头互换两人。', t.el('swap'));
        if (n !== amount) return t.miss('题目要求的是 ' + amount + ' 分，调整一下数字。');
        return t.win('一增一减，合计仍为 16 分。正式记分时误操作可以撤销。', 'stamp');
      }
      if (id === 'swap') direction = 1 - direction;
      else n = +id.slice(1);
      display();
      t.sound('select');
      t.say('预览　' + names[direction] + ' 减 ' + n + '，' + names[1 - direction] + ' 加 ' + n + '。');
    };
  });

  function die(n) {
    const table = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
    return svg(
      60,
      60,
      table[n - 1]
        .map(
          (i) =>
            `<circle cx="${13 + (i % 3) * 17}" cy="${13 + Math.floor(i / 3) * 17}" r="${n === 1 ? 7 : 5}" fill="${n === 1 || n === 4 ? '#bd2641' : '#202a44'}"/>`,
        )
        .join(''),
    );
  }
  add('tools', '保留两颗骰子', (t) => {
    const dice = t.odd ? [3, 6, 6] : [6, 2, 6],
      held = new Set(),
      other = dice.findIndex((v) => v !== 6);
    t.prompt('把两颗 6 点的骰子锁住，只重掷剩下那一颗。');
    t.set(
      '<div class="ls-dice">' +
        dice
          .map((v, i) =>
            move(
              'd' + i,
              die(v) + '<small>可重掷</small>',
              '第 ' + (i + 1) + ' 颗 ' + v + ' 点',
              'ls-die',
              'aria-pressed="false"',
            ),
          )
          .join('') +
        '</div>',
      move('roll', '掷骰子', '', 'ls-go'),
    );
    t.say('点骰子就能保留它的点数。再点一次可以解除锁定。');
    t.hint = () =>
      t.guide('只点两颗有六个圆点的骰子。', ...dice.flatMap((v, i) => (v === 6 ? ['d' + i] : [])));
    t.action = (id, b) => {
      if (id === 'roll') {
        if (held.size !== 2 || held.has(other)) return t.miss('先保留两颗 6 点，另一颗要保持未锁定。');
        const f = t.el('d' + other),
          n = t.odd ? 1 : 4;
        t.sound('dice');
        t.animate(
          450,
          (k) => {
            const angle = (1 - k) * Math.PI;
            f.style.transform =
              'translateY(' + -12 * Math.sin(angle) + 'px) rotate(' + (-angle * 160) / Math.PI + 'deg)';
            f.querySelector('svg').outerHTML = die(k === 1 ? n : (Math.floor(k * 17) % 6) + 1);
          },
          () => {
            f.setAttribute('aria-label', '第 ' + (other + 1) + ' 颗 ' + n + ' 点');
            f.querySelector('small').textContent = '新点数';
            t.win('两颗 6 点保留了。示例合计 ' + (12 + n) + ' 点，打开工具可以随机掷一到八颗骰子。', 'pop');
          },
        );
        return;
      }
      const i = +id[1];
      if (held.has(i)) held.delete(i);
      else held.add(i);
      b.setAttribute('aria-pressed', String(held.has(i)));
      b.querySelector('small').textContent = held.has(i) ? '已锁定' : '可重掷';
      t.say('已锁定 ' + held.size + ' 颗，下次只重掷未锁定的骰子。');
      t.sound('click');
    };
  });
})();
