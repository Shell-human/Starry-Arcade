/* Tiny tactical positions in scaled fields. Keep all input inside .ls-pad. */
(() => {
  'use strict';
  const { add, move, svg } = FirstMoves;
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const star =
    '<path d="M20 3L25 14 37 15 28 24 31 36 20 30 9 36 12 24 3 15 15 14Z" fill="#ffda66" stroke="#ffe9a6" stroke-width="2"/>';
  const pin = (id, x, y, face, label, css = '') =>
    move(id, face, label, 'ls-pin ' + css, `style="left:${x / 3.2}%;top:${y / 1.7}%"`);
  add('bomberman', '放完就拐弯', (t) => {
    const board = ['#.##.##', '#.C..##', '#C...C.', '##.#..#'];
    let x = 2,
      y = 2,
      planted = false;
    const flip = (i) => (t.odd ? 6 - i : i);
    const id = (a, b) => 'b' + a + '-' + b;
    const actor = svg(
      40,
      40,
      `<ellipse cx="20" cy="34" rx="15" ry="4" fill="#092b3f66"/>
      <path d="M14 31l-3 4m15-4 3 4" stroke="#84eaff" stroke-linecap="round" stroke-width="6"/>
      <circle cx="20" cy="18" r="15.5" fill="#269df2" stroke="#b4efff" stroke-width="2"/>
      <rect x="9" y="13" width="22" height="12" rx="6" fill="#17355a"/><path d="M15 16v4m10-4v4" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M13 8q3-2 8-2" stroke="#d6f7ff" stroke-linecap="round" stroke-width="2"/>`,
      '',
      'class="ls-diver"',
    );
    const bomb = svg(
      40,
      40,
      `<circle cx="20" cy="22" r="14" fill="#3c65ec" stroke="#ccfafa" stroke-width="2"/>
      <circle cx="15" cy="17" r="4" fill="#a1f7ff"/><path d="M20 9q0-7 9-6" stroke="#efc881" fill="none" stroke-width="3"/>
      <circle cx="31" cy="5" r="4" fill="#ffb04f"/>`,
      '',
      'class="ls-water"',
    );
    const fields = [];
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 7; i++) {
        const a = flip(i),
          type = board[j][a],
          home = a === x && j === y,
          goal = a === 3 && j === 1;
        const face =
          type === '#'
            ? '<i></i>'
            : type === 'C'
              ? '<b></b>'
              : home
                ? actor
                : goal
                  ? svg(40, 40, star)
                  : '';
        const label =
          type === '#' ? '固定墙' : type === 'C' ? '木箱' : home ? '我' : goal ? '安全星标' : '可走';
        fields.push(
          move(
            id(a, j),
            face,
            j + 1 + ' 行 ' + (i + 1) + ' 列 ' + label,
            'ls-yard ' + (type === '#' ? 'wall' : type === 'C' ? 'box' : ''),
            type !== '.' ? 'disabled' : '',
          ),
        );
      }
    t.prompt('站在原地放弹，再走到星标处，避开十字水柱。');
    t.set(`<div class="ls-grove">${fields.join('')}</div>`, move('drop', '放弹　空格', '', 'ls-go'));
    t.say('练习会等你走到安全处才爆炸。点相邻格或用方向键移动。');
    // Find an adjacent legal step even after a detour. The starting square
    // is passable on the way out, never on the way back.
    function nextStep() {
      const queue = [[x, y, null]];
      const seen = new Set([id(x, y), id(2, 2)]);
      for (const [i, j, first] of queue) {
        for (const [dx, dy] of Object.values(arrows)) {
          const a = i + dx, b = j + dy;
          if (board[b]?.[a] !== '.' || seen.has(id(a, b))) continue;
          const step = first || [a, b];
          if (a === 3 && b === 1) return step;
          seen.add(id(a, b));
          queue.push([a, b, step]);
        }
      }
      return null;
    }
    function trapped() {
      t.guide('自己的水弹堵住了出口。点「重来」，放弹后先往' + (t.odd ? '左' : '右') + '走一步，再向上拐。');
      t.flash(t.$('[data-ls-reset]'), [{ scale: 1 }, { scale: 1.08 }, { scale: 1 }], 330);
    }
    t.hint = () => {
      if (!planted) return t.guide('先点下方按钮放弹，再看看哪里能拐弯。', 'drop');
      const step = nextStep();
      if (!step) return trapped();
      const [a, b] = step;
      const dir = a === x ? (b < y ? '上' : '下') : flip(a) < flip(x) ? '左' : '右';
      t.guide('先向' + dir + '走一格，跟着亮框绕开水弹。', id(a, b));
    };
    const here = () => t.el(id(x, y));
    t.action = (key, b) => {
      if (key === 'drop') {
        if (planted) return t.miss('水弹已经放下了，赶快拐到安全处。', b);
        planted = true;
        here().insertAdjacentHTML('afterbegin', bomb);
        here().setAttribute('aria-label', '我和刚放下的水弹');
        t.sound('bubble');
        b.textContent = '水弹已放下';
        t.say('能走出刚放弹的格子，但走出去就不能穿回来。');
        return;
      }
      if (!planted) return t.miss('先在原地放下水弹。', t.el('drop'));
      const [a, j] = key.slice(1).split('-').map(Number);
      if (a === 2 && j === 2 && (x !== 2 || y !== 2))
        return t.miss('水弹占着整格，已经走出来就不能再穿回去。', b);
      if (Math.abs(a - x) + Math.abs(j - y) !== 1) return t.miss('每次只能上下左右移动一格，不能斜穿。', b);
      const prev = here(),
        hero = t.$('.ls-diver');
      prev.setAttribute('aria-label', x === 2 && y === 2 ? '水弹格，不能通过' : '空地');
      b.append(hero);
      b.setAttribute('aria-label', '我');
      const dx = (flip(x) - flip(a)) * b.clientWidth,
        dy = (y - j) * b.clientHeight;
      t.flash(hero, [{ translate: dx + 'px ' + dy + 'px' }, { translate: '0 0' }], 118);
      x = a;
      y = j;
      if (a !== 3 || j !== 1) {
        t.sound('move');
        if (!nextStep()) return trapped();
        return t.say('离开水弹后试试折返，或拐到金色星标避开水柱。');
      }
      b.firstElementChild.remove();
      t.$('.ls-water').remove();
      const blast = [
        [2, 2],
        [1, 2],
        [3, 2],
        [4, 2],
        [2, 1],
        [2, 3],
      ];
      for (const [col, r] of blast) {
        const node = t.el(id(col, r));
        node.replaceChildren();
        node.classList.remove('box');
        node.classList.add('ls-spray');
        node.setAttribute('aria-label', '爆炸波及范围');
        t.flash(
          node,
          [
            { opacity: 0, scale: 0.22 },
            { opacity: 1, scale: 1.1, offset: 0.37 },
            { opacity: 1, scale: 1 },
          ],
          465,
          { delay: Math.abs(col - 2) * 65, fill: 'backwards' },
        );
      }
      t.win('拐角安全，木箱炸开！实战放弹前先找退路，以免被自己的水弹堵住。', 'splash');
    };
    t.keydown = (e) => {
      if (e.code === 'Space' && e.target === t.el('drop')) return false;
      if (e.code === 'Space') {
        t.tap('drop');
        return true;
      }
      if (!arrows[e.key]) return false;
      const [dx, dy] = arrows[e.key],
        a = flip(flip(x) + dx),
        j = y + dy;
      if (board[j]?.[a] !== '.') t.miss('木箱和固定墙不能直接穿过。');
      else t.tap(id(a, j));
      return true;
    };
  });

  add('tetris', '一根长条消四行', (t) => {
    const gap = t.odd ? 4 : 6,
      loose = ['#58b6eb', '#81d69c', '#df7b98', '#c89eea', '#f0b063'];
    let x = 3,
      r = 0;
    t.prompt('把青色长条转竖，移到缺口上方，再按落底。');
    const rect = (a, b, c, props = '') =>
      `<rect x="${a * 20 + 1}" y="${b * 20 + 1}" width="18" height="18" rx="3.5" fill="${c}" ${props}/>`;
    let ground = '',
      net = '';
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 10; i++) {
        net += rect(i, j, '#1b2c49');
        if (j >= 4 && i !== gap) ground += rect(i, j, loose[(i + 3 * j) % 5]);
      }
    const view = svg(
      200,
      160,
      net + '<g class="ls-full">' + ground + '</g><g class="ls-guide-block"></g><g class="ls-blocks"></g>',
      '十列，底下四行都空着第 ' + (gap + 1) + ' 列。',
      'class="ls-fall"',
    );
    t.set(
      view,
      move('l', '◀', '左移') +
        move('turn', '旋转') +
        move('r', '▶', '右移') +
        move('down', '落底', '', 'ls-go'),
    );
    const tip = () => (t.odd ? '左' : '右');
    const points = () => {
      const cells = [];
      for (let i = 0; i < 4; i++) {
        let a = i,
          b = 1;
        for (let j = 0; j < r; j++) [a, b] = [3 - b, a];
        cells.push([a + x, b]);
      }
      return cells;
    };
    function projection() {
      const p = points();
      const limit = Math.min(...p.map(([i, j]) => (i === gap ? 7 : 3) - j));
      return { p, limit, valid: p.every(([i]) => i === gap) };
    }
    function paint() {
      const { p, limit, valid } = projection();
      t.$('.ls-blocks').innerHTML = p.map(([i, j]) => rect(i, j, '#76f6fc', 'stroke="#c5fbff"')).join('');
      t.$('.ls-guide-block').innerHTML = p
        .map(([i, j]) => rect(i, j + limit, '#54dfef33', 'stroke="#8ff5f1" stroke-dasharray="3 2"'))
        .join('');
      t.$('.ls-fall').setAttribute(
        'aria-label',
        '目标是第 ' +
          (gap + 1) +
          ' 列，长条' +
          (r % 2 ? '竖在第 ' + (p[0][0] + 1) + ' 列' : '横放') +
          (valid ? '，已对齐' : ''),
      );
    }
    paint();
    t.say('虚线是落点。旋转和移动都可以用方向键，空格落底。');
    t.hint = () =>
      t.guide(
        '从起点顺时针转一次，再往' + tip() + '移一格。虚线要填满整条缝。',
        r % 2 === 0 ? 'turn' : projection().valid ? 'down' : points()[0][0] < gap ? 'r' : 'l',
      );
    t.action = (id) => {
      if (id === 'down') {
        const { valid, limit } = projection();
        if (!valid)
          return t.miss(r % 2 ? '还没对齐。让虚线长条落进四格竖槽。' : '横条进不了竖槽，先旋转。');
        const block = t.$('.ls-blocks'),
          full = t.$('.ls-full');
        t.$('.ls-guide-block').replaceChildren();
        t.sound('drop');
        t.animate(
          435,
          (a) => {
            block.setAttribute('transform', 'translate(0 ' + 20 * limit * Math.min(1, a * a * 4) + ')');
            if (a > 0.55) block.style.opacity = full.style.opacity = String((1 - a) / 0.45);
          },
          () => {
            t.win('一次消了四行！长条留给竖槽，能把多行一起消掉。', 'tetris');
          },
        );
        return;
      }
      if (id === 'turn') {
        r = (r + 1) % 4;
        const columns = points().map((p) => p[0]);
        x += Math.max(0, -Math.min(...columns)) - Math.max(0, Math.max(...columns) - 9);
      } else {
        const dx = id === 'l' ? -1 : 1;
        if (points().some(([i]) => i + dx < 0 || i + dx > 9)) return t.miss('到边缘了，往另一边试试。');
        x += dx;
      }
      paint();
      t.sound(id === 'turn' ? 'rotate' : 'move');
      t.say(
        projection().valid
          ? '落点已经对齐，按落底。'
          : r % 2
            ? '长条现在竖在第 ' + (points()[0][0] + 1) + ' 列，对准第 ' + (gap + 1) + ' 列。'
            : '长条当前横放。先转成竖向。',
      );
    };
    t.keydown = (e) => {
      const id = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'turn', Space: 'down' }[e.code];
      if (!id || (e.code === 'Space' && e.target.matches('button'))) return false;
      t.tap(id);
      return true;
    };
  });

  add('snake', '满载送达贝壳站', (t) => {
    let loaded = false;
    const x = 159,
      y = t.odd ? 125 : 40;
    const glints = Array.from(
      { length: 38 },
      (_, i) =>
        `<circle cx="${(i * 73 + 13) % 320}" cy="${(i * i * 29 + 37) % 169}" r="${0.7 + (i % 5) * 0.33}" fill="#8cd9ff" opacity=".36"/>`,
    ).join('');
    const depot = svg(
      48,
      48,
      `<circle cx="24" cy="24" r="22" fill="#634e83" stroke="#e7cafb" stroke-dasharray="3 3" stroke-width="2"/>
      <path d="M18 36C-8 17 17 6 24 13 34 5 54 18 30 36Z" fill="#f3c3eb" stroke="#eccaff" stroke-width="2"/>
      <path d="M24 14V33m-9-17 8 16m10-16-8 16" stroke="#a577b9" stroke-width="1.8"/>
      <circle cx="24" cy="32" r="6" fill="#fff2ca"/>`,
    );
    const pearl = svg(
      48,
      48,
      '<circle cx="24" cy="24" r="17" fill="#ffe5a433"/><circle cx="24" cy="24" r="10" fill="#ffda75" stroke="#fff2cc" stroke-width="2"/><circle cx="22" cy="20" r="4" fill="#fff5cd"/>',
    );
    const body = svg(
      320,
      170,
      glints + '<path class="ls-tail-path" stroke="none" fill="none"/><g class="ls-body"></g>',
    );
    t.prompt('速递模式。你已有 9 颗珍珠，点目标引导小蛇满载交付。');
    t.set(`<div class="ls-map ls-reef">${body}${pin('station', 257, 84, depot, '贝壳站')}${pin('pearl', x, y, pearl, '一颗珍珠')}</div>
      <span class="ls-caption">随身珍珠　<b>9 / 10</b></span>`);
    t.say('凑满 10 颗再交货，额外得 50 分和 3 秒免费冲刺。');
    const route = t.$('.ls-tail-path'),
      tail = t.$('.ls-body');
    route.setAttribute('d', `M4 95Q35 70 74 91C103 112 108 ${y} ${x} ${y}S219 84 257 84`);
    const arc = route.getTotalLength();
    let via = 0,
      best = Infinity;
    for (let i = 66; i <= arc; i++) {
      const p = route.getPointAtLength(i),
        dist = Math.hypot(x - p.x, y - p.y);
      if (dist < best) {
        best = dist;
        via = i;
      }
    }
    function draw(len) {
      const parts = [];
      for (let i = 9; i >= 0; i--) {
        const p = route.getPointAtLength(len - i * 7.25);
        const c = loaded ? '#ffe58d' : '#55e0c5';
        parts.push(
          `<circle cx="${p.x}" cy="${p.y}" r="${i === 0 ? 10 : 8 - i * 0.33}" fill="${i % 2 ? c : '#89fff2'}" stroke="#22728c" stroke-width="1.3"/>`,
        );
        if (!i)
          parts.push(
            `<circle cx="${p.x + 4}" cy="${p.y - 4}" r="2" fill="#092247"/><circle cx="${p.x + 4}" cy="${p.y + 4}" r="2" fill="#092247"/>`,
          );
      }
      tail.innerHTML = parts.join('');
    }
    draw(74);
    t.hint = () =>
      t.guide(
        loaded ? '已经满载，去右边粉色贝壳那里。' : '还差一颗，先吃发光的金色珍珠。',
        loaded ? 'station' : 'pearl',
      );
    t.action = (id, b) => {
      const count = t.$('.ls-caption b');
      if (!loaded) {
        if (id !== 'pearl') return t.miss('现在交货只能得到 90 分。先凑满 10 颗。', b);
        return t.animate(
          550,
          (a) => draw(74 + (via - 74) * a),
          () => {
            loaded = true;
            b.hidden = true;
            draw(via);
            t.sound('pickup');
            count.textContent = '10 / 10';
            t.say('满载了。再点贝壳站，交付这一趟。');
          },
        );
      }
      if (id === 'station')
        t.animate(
          560,
          (a) => draw(via + (arc - via) * a),
          () => {
            count.textContent = '已交付 10 颗';
            t.win('满载交付得 150 分，3 秒内按住冲刺不消耗长度。实战要预判贝壳站的移动方向。', 'score');
          },
        );
    };
  });
})();

(() => {
  'use strict';
  const { add, move, svg } = FirstMoves;
  function scout(x, y, flying, color) {
    return `<g transform="translate(${x} ${y})">
      <ellipse cx="0" cy="8" rx="13" ry="8" fill="#08193366"/>
      ${
        flying
          ? `<path fill="none" stroke="${color}" stroke-width="4" d="M-9-7 9 7m0-14L-9 7"/>
       ${[-1, 1].map((i) => [-1, 1].map((j) => `<circle cx="${i * 9}" cy="${j * 7}" r="5" fill="#182f4f" stroke="${color}" stroke-width="1.8"/>`).join('')).join('')}
       <circle r="6" fill="${color}" stroke="#fff"/>`
          : `<path stroke="#192c43" stroke-width="6" d="M-12-8H11M-12 8H11"/>
        <rect x="-10" y="-8" width="20" height="16" rx="4" fill="${color}" stroke="#faffff"/>
        <path d="M4 0H17" stroke="#dbffff" stroke-width="4"/><circle r="5" fill="#183d59"/>`
      }
    </g>`;
  }
  add('drones', '分兵抢中继站', (t) => {
    const active = t.odd ? 'land' : 'air',
      site = t.odd ? 'A' : 'B',
      label = t.odd ? '陆军' : '空军';
    const u = site === 'A' ? 44 : 126,
      other = 170 - u;
    const field = svg(
      320,
      170,
      `<defs><pattern id="ls-d-grid" width="16" height="16" patternUnits="userSpaceOnUse">
      <path d="M16 0H0V16" fill="none" stroke="#83cfe7" opacity=".18"/></pattern></defs>
      <rect width="320" height="170" fill="url(#ls-d-grid)"/>
      <path fill="#344654" stroke="#546477" stroke-width="3" d="M113 0H185L169 32 151 37 143 53 130 56Z M125 170L141 134 171 125 177 112 209 170Z"/>
      <path d="M31 43H89L132 85H179L234 44H286 M31 127H99L132 85H179L234 126H286" stroke="#7bded1" opacity=".45" stroke-dasharray="5 7" fill="none"/>
      <g stroke="#ff9083" stroke-width="2" stroke-dasharray="2 3" fill="none"><circle cx="247" cy="${other}" r="34"/></g>
      ${scout(287, other, false, '#ff7763')}
      <g class="ls-squad" data-troop="air">${scout(47, 52, true, '#78e8ff')}${scout(79, 54, true, '#78e8ff')}</g>
      <g class="ls-squad" data-troop="land">${scout(44, 119, false, '#7ff6a5')}${scout(78, 118, false, '#7ff6a5')}</g>
      <text x="62" y="26" fill="#a8ecff" text-anchor="middle" font-size="13" font-weight="700">空军</text>
      <text x="62" y="151" fill="#9bf6c1" text-anchor="middle" font-size="13" font-weight="700">陆军</text>`,
      '左侧是我方空军和陆军。右侧的 ' + site + ' 站没有守军。',
    );
    const points = ['A', 'B']
      .map((s, i) =>
        move(
          s,
          s,
          '中继站 ' + s + (s === site ? ' 无人争夺' : ' 有敌军'),
          'ls-pin ls-outpost ' + (site === s ? '' : 'enemy'),
          `style="left:77.2%;top:${(i ? 126 : 44) / 1.7}%"`,
        ),
      )
      .join('');
    let pick = 'all';
    t.prompt('只派' + label + '前往没有敌军的中继站。选编队，再点地图上的站点。');
    t.set(
      `<div class="ls-map ls-outskirts">${field + points}</div>`,
      ['all', 'land', 'air']
        .map((id, i) =>
          move(id, ['全军', '陆军', '空军'][i], '', '', 'aria-pressed="' + (id === 'all') + '"'),
        )
        .join(''),
    );
    t.say('红圈表示站点附近有敌军。双方争夺时，中继站暂停计分。');
    t.hint = () => t.guide('先选' + label + '，再点 ' + site + ' 站。', active, site);
    t.action = (id, b) => {
      if (['land', 'air', 'all'].includes(id)) {
        pick = id;
        for (const button of t.all('.ls-actions button'))
          button.setAttribute('aria-pressed', String(button === b));
        for (const group of t.all('.ls-squad'))
          group.style.opacity = id === 'all' || id === group.dataset.troop ? 1 : 0.39;
        t.sound('select');
        t.say('已选' + b.textContent + '，点地图上的站点下令。');
        return;
      }
      if (pick !== active) return t.miss('任务要求只派' + label + '。其他部队留下看守基地。', t.el(active));
      if (id !== site) return t.miss('这边有敌军。优先去另一个没人守的站点。', b);
      const squad = t.$('[data-troop=' + active + ']'),
        y = active === 'air' ? 53 : 119;
      t.sound('move');
      t.animate(
        860,
        (f) => {
          const step = 0.5 - 0.5 * Math.cos(Math.PI * f);
          const py = step < 0.5 ? (85 - y) * step * 2 : 85 - y + (u - 85) * (step - 0.5) * 2;
          squad.setAttribute('transform', 'translate(' + 148 * step + ' ' + py + ')');
        },
        () => {
          b.classList.add('ls-held');
          b.textContent = '+1';
          t.win(site + ' 站已接通。无人争抢时每秒加 1 分，先拿到 75 分就能赢。', 'checkpoint');
        },
      );
    };
    t.keydown = (e) => {
      const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (i < 0) return false;
      t.tap(['all', 'land', 'air'][i]);
      return true;
    };
  });
})();
