/* Short local positions. Coordinates are [file, row] from the top left.
 * One tab stop per board. Arrow keys scan cells and Enter places the piece. */
(() => {
  'use strict';
  const { add, move, esc } = FirstMoves;
  const code = (x, y) => 'c' + x + '-' + y;
  const pos = (x, y) => String.fromCharCode(65 + x) + (y + 1);
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  const color = { b: '黑子', w: '白子', r: '红子', y: '黄子', u: '蓝子' };
  const dot = (c) => (c ? `<span class="ls-dot ls-${c}"></span>` : '');
  const disc = (c) => [dot(c), color[c] || '空位'];
  const keyMap = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  function grid(
    t,
    w,
    h,
    css,
    describe,
    select,
    controls = '',
    focus = [Math.floor(w / 2), Math.floor(h / 2)],
  ) {
    const cells = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const [face, label, cls = ''] = describe(x, y);
        const active = same([x, y], focus);
        cells.push(
          move(
            code(x, y),
            face,
            pos(x, y) + ' ' + label,
            'ls-space ' + cls,
            `tabindex="${active ? 0 : -1}" data-x="${x}" data-y="${y}" style="--x:${x};--y:${y}"`,
          ),
        );
      }
    t.set(
      `<div class="ls-net ${css}" style="--nx:${w};--ny:${h};--ratio:${w / h}">${cells.join('')}</div>`,
      controls,
    );
    function cursor(x, y, keyboard = false) {
      const active = t.el(code(x, y));
      if (!active) return;
      t.$('.ls-space[tabindex="0"]').tabIndex = -1;
      active.tabIndex = 0;
      if (keyboard) active.focus({ preventScroll: true });
    }
    t.keydown = (e) => {
      const diff = keyMap[e.key],
        b = e.target.closest('.ls-space');
      if (!b || !diff) return false;
      cursor(+b.dataset.x + diff[0], +b.dataset.y + diff[1], true);
      return true;
    };
    t.action = (id, b, event) => {
      if (!b.classList.contains('ls-space')) return t.tool?.(id, b);
      const x = +b.dataset.x,
        y = +b.dataset.y;
      cursor(x, y);
      select([x, y], b, event);
    };
  }
  function mark(t, cell, c) {
    const b = t.el(code(...cell));
    b.innerHTML = dot(c);
    b.setAttribute('aria-label', pos(...cell) + ' ' + color[c]);
    t.flash(b.firstElementChild, [{ scale: 1.4, opacity: 0 }, { scale: 0.95 }, { scale: 1 }], 225);
  }
  function path(t, cells) {
    for (const p of cells) t.el(code(...p)).classList.add('ls-victory');
  }
  add('gomoku', '一手连五', (t) => {
    const line = Array.from({ length: 5 }, (_, i) => [i + 1, t.odd ? i : 2]);
    const goal = line[t.odd ? 1 : 2];
    const whites = t.odd
      ? [
          [2, 0],
          [3, 1],
          [1, 2],
          [3, 3],
        ]
      : [
          [0, 2],
          [3, 1],
          [4, 1],
          [2, 3],
        ];
    t.prompt('你执黑。找出一个交叉点，让五颗黑子连成一线。');
    t.say('这是棋盘的一角。横、竖、斜线都算。');
    t.hint = () =>
      t.guide(
        t.odd ? '顺着左上到右下的斜线，看哪两颗之间缺一子。' : '从第三行往两侧数，补上两对黑子之间的空隙。',
        code(...goal),
      );
    grid(
      t,
      7,
      6,
      'ls-wood',
      (x, y) => {
        const p = [x, y];
        return disc(
          same(goal, p)
            ? ''
            : line.some((a) => same(a, p))
              ? 'b'
              : whites.some((a) => same(a, p))
                ? 'w'
                : '',
        );
      },
      (p, b) => {
        if (b.firstElementChild) return t.miss('这个交叉点已经有棋子了，找旁边的空位。', b);
        if (!same(p, goal)) return t.miss('这里还不够五颗。找一条已经摆了四颗黑子的线。', b);
        mark(t, p, 'b');
        path(t, line);
        t.win('连成五子！双方都快连五时，先找自己能直接赢的落点。', 'stoneDark');
      },
    );
  });
  add('othello', '一子翻三颗', (t) => {
    const board = ['..wwb', '.b.b.', '...w.', 'bww..', '.....'].map((s) =>
      t.odd ? s.split('').reverse() : s.split(''),
    );
    const goal = [t.odd ? 1 : 3, 3];
    function captured([x, y]) {
      const out = [];
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          if (!i && !j) continue;
          let a = x + i,
            b = y + j,
            trail = [];
          while (board[b]?.[a] === 'w') {
            trail.push([a, b]);
            a += i;
            b += j;
          }
          if (board[b]?.[a] === 'b') out.push(...trail);
        }
      return out;
    }
    t.prompt('你执黑。下一颗黑子，同时翻转三颗白子。');
    t.say('用新落的黑子和已有黑子夹住白子，中间不能留空。');
    t.hint = () => t.guide('两颗横排白子的旁边，还有一颗能从竖向夹住。', code(...goal));
    grid(
      t,
      5,
      5,
      'ls-reversi',
      (x, y) => {
        const c = board[y][x];
        return c === '.'
          ? [
              '',
              '空格' + (captured([x, y]).length ? '，可落子' : ''),
              captured([x, y]).length ? 'ls-legal' : '',
            ]
          : disc(c);
      },
      (p, b) => {
        if (board[p[1]][p[0]] !== '.') return t.miss('棋子只能放在空格。', b);
        const flipped = captured(p);
        if (flipped.length !== 3)
          return t.miss(
            flipped.length
              ? '这里会翻 ' + flipped.length + ' 颗。试试把横竖两条线连起来。'
              : '这一手夹不到白子。留心有小点的格子。',
            b,
          );
        for (const spot of t.all('.ls-legal')) {
          spot.classList.remove('ls-legal');
          spot.setAttribute('aria-label', spot.getAttribute('aria-label').replace(/，可落子|, playable/g, ''));
        }
        mark(t, p, 'b');
        for (const [i, cell] of flipped.entries()) {
          const stone = t.el(code(...cell)).firstElementChild;
          const white = getComputedStyle(stone).backgroundImage;
          const seq = [
            { transform: 'rotateY(0)', backgroundImage: white },
            { transform: 'rotateY(90deg)', offset: 0.48 },
            { transform: 'rotateY(180deg)' },
          ];
          stone.className = 'ls-dot ls-b';
          stone.parentNode.setAttribute('aria-label', pos(...cell) + ' 黑子');
          t.flash(stone, seq, 330, { delay: i * 68, fill: 'backwards' });
        }
        t.win('横向夹两颗，竖向夹一颗。换到角落落子，也能沿斜线一起翻。', 'flip');
      },
    );
  });
  add('connect4', '搭出一条斜线', (t) => {
    const cols = ['r', 'yr', 'yyr', 'yry', 'ry', '', 'r'];
    const at = (x) => (t.odd ? 6 - x : x);
    if (t.odd) cols.reverse();
    t.prompt('你拿红子。点一列落下，马上连成斜向的四子。');
    t.say('棋子一直落到最下面的空位，不能悬空。');
    t.hint = () => t.guide('数一数已有的台阶。中间列正好能托起第四枚红子。', '3');
    t.set(
      `<div class="ls-connect">${cols
        .map((col, i) => {
          const spots = Array.from(
            { length: 5 },
            (_, row) => `<span class="ls-socket">${dot(col[4 - row])}</span>`,
          );
          return move(
            i,
            spots.join(''),
            '第 ' + (i + 1) + ' 列，从底向上 ' + (Array.from(col, (k) => color[k]).join('、') || '空'),
            'ls-column',
          );
        })
        .join('')}</div>`,
    );
    t.action = (id, col) => {
      const x = +id,
        target = col.children[4 - cols[x].length];
      if (t.$('.ls-sample')) t.$('.ls-sample').remove();
      target.innerHTML = dot('r');
      const disc = target.firstElementChild;
      t.flash(
        disc,
        [
          { translate: '0 -220%', opacity: 0.3 },
          { translate: '0 0', offset: 0.77 },
          { translate: '0 -13%' },
          { translate: '0' },
        ],
        315,
      );
      if (x !== 3) {
        disc.classList.add('ls-sample');
        return t.miss('红子会停在这里，还差一段。沿下方三颗红子的斜线向上找。', col);
      }
      for (let j = 0; j < 4; j++) t.el(at(j)).children[4 - j].classList.add('ls-victory');
      t.win('斜着连成四枚！给对手垫高一列之前，也要留心这个落点。', 'drop');
    };
  });

  function capture(t, west) {
    const from = west ? [t.odd ? 3 : 1, 3] : t.odd ? [3, 4] : [1, 3];
    const goal = west ? [2, 1] : t.odd ? [3, 0] : [5, 3];
    const screen = t.odd ? [3, 2] : [3, 3];
    const others = west
      ? [
          [[1, 2], '白兵'],
          [[2, 2], '白兵'],
          [[3, 2], '白兵'],
          [[0, 1], '黑兵'],
        ]
      : [
          [screen, '红兵'],
          [t.odd ? [1, 4] : [1, 1], '黑马'],
          [t.odd ? [1, 2] : [4, 1], '黑卒'],
        ];
    const labels = [[from, west ? '白马' : '红炮'], [goal, west ? '黑后' : '黑车'], ...others];
    let picked = false;
    const face = (name) => {
      const glyph = { 白马: '♞', 白兵: '♟', 黑后: '♛', 黑兵: '♟' }[name] || name[1];
      return `<span class="ls-man" data-side="${name[0]}">${esc(glyph)}</span>`;
    };
    const own = labels[0][1],
      other = labels[1][1];
    t.prompt('棋盘局部。先选' + own + '，再点' + other + '把它吃掉。');
    t.say(west ? '马走日字格，跳过相邻的棋子，一长一短。' : '炮吃子要隔着一枚棋子，它就是炮架。');
    t.hint = () =>
      t.guide(
        picked
          ? west
            ? '竖走两格，再横移一格，就能跳到黑后的位置。'
            : '顺着炮和兵看过去，隔一枚兵就是对方的车。'
          : '先点' + own + '，选中后会有亮框。',
        code(...(picked ? goal : from)),
      );
    grid(
      t,
      west || t.odd ? 5 : 7,
      west ? 4 : 5,
      west ? 'ls-chess' : 'ls-wood ls-xq',
      (x, y) => {
        const n = labels.find(([p]) => same(p, [x, y]))?.[1];
        return [n ? face(n) : '', n || '空格', west && (x + y) % 2 ? 'ls-dark' : ''];
      },
      (p, b) => {
        if (same(p, from)) {
          picked = !picked;
          b.setAttribute('aria-pressed', String(picked));
          t.sound('select');
          t.say(
            picked
              ? west
                ? '白马已选中。它可以越过挡在前面的兵。'
                : '红炮已选中。炮架可以是任意一方的棋子。'
              : '已取消选中，再点一次' + own + '。',
          );
          return;
        }
        if (!picked) return t.miss('先选自己的' + own + '。', b);
        if (!same(p, goal))
          return t.miss(
            west ? '这一步没有吃到黑后。数两格，再转弯一格。' : '只有隔着一枚棋子，炮才能沿直线吃掉目标。',
            b,
          );
        const src = t.el(code(...from));
        const dx = src.offsetLeft - b.offsetLeft,
          dy = src.offsetTop - b.offsetTop;
        b.innerHTML = src.innerHTML;
        src.replaceChildren();
        b.setAttribute('aria-label', pos(...p) + ' ' + own);
        src.setAttribute('aria-label', pos(...from) + ' 空格');
        src.removeAttribute('aria-pressed');
        t.flash(
          b.firstElementChild,
          [{ translate: dx + 'px ' + dy + 'px' }, { scale: 1.19, offset: 0.54 }, { translate: '0 0' }],
          300,
        );
        t.win(
          west
            ? '马跳过了兵，吃掉黑后。国际象棋里的马不会被蹩住。'
            : '借兵做炮架，隔子吃车。炮不吃子时，只能沿空路直走。',
          'capture',
        );
      },
      '',
      from,
    );
  }
  add('xiangqi', '隔子吃车', (t) => capture(t, false));
  add('chess', '越过兵阵', (t) => capture(t, true));

  add('battleship', '最后一节船身', (t) => {
    const row = t.odd ? 1 : 2,
      dir = t.odd ? -1 : 1,
      goal = [t.odd ? 1 : 4, row];
    const wet = [
      [t.odd ? 4 : 1, row],
      [0, 0],
      [3, 0],
      [3, 3],
      [5, 3],
      [1, 1 + (t.odd ? 1 : 0)],
    ];
    const hit = [
        [2, row],
        [3, row],
      ],
      spot = (c) => (c === 'hit' ? '<i class="ls-hit">×</i>' : '<i class="ls-miss"></i>');
    t.prompt('只剩一艘长三格的船。已命中两格，点最后一格击沉它。');
    t.say('橙色叉号代表命中，蓝点代表落空。整艘船沿直线放置。');
    t.hint = () => t.guide('沿着两个叉号找船头，有蓝点的一边肯定没船。', code(...goal));
    grid(
      t,
      6,
      4,
      'ls-radar',
      (x, y) => {
        const p = [x, y];
        if (wet.some((a) => same(a, p))) return [spot('water'), '落空'];
        return hit.some((a) => same(a, p)) ? [spot('hit'), '已命中'] : ['', '未知'];
      },
      (p, b) => {
        if (b.firstElementChild) return t.miss('这个坐标已开过火，试试其他格子。', b);
        if (!same(p, goal)) return t.miss('三格船不会拐弯。沿命中的方向再找一格。', b);
        b.innerHTML = spot('hit');
        b.setAttribute('aria-label', pos(...p) + ' 命中');
        for (const [x, y] of [...hit, goal]) {
          const cell = t.el(code(x, y));
          cell.classList.add('ls-sunk');
          t.flash(cell, [{ scale: 0.7 }, { scale: 1, backgroundColor: '#f09761' }], 280, {
            delay: (2 + (x - 3) * dir) * 55,
          });
        }
        t.win('击沉！用落空的位置排除另一头，命中后就能趁机连射。', 'boom');
      },
      '',
      [2, row],
    );
  });

  add('minesweeper', '用一个数字找雷', (t) => {
    let flag = false;
    const goal = [t.odd ? 3 : 1, 1],
      clue = [t.odd ? 4 : 0, 0];
    // Every exposed number is nonzero, consistent with the main game's flood fill.
    const mines = [goal, [t.odd ? 1 : 3, 1], [t.odd ? 3 : 1, 2]];
    const known = [
      [0, 0],
      [1, 0],
      [0, 1],
      [2, 0],
      [3, 0],
      [4, 0],
      [0, 2],
      [0, 3],
      [1, 3],
    ].map(([x, y]) => [t.odd ? 4 - x : x, y]);
    t.prompt('先切到插旗，再标出金框数字 1 旁边唯一的雷。');
    t.say('角落的格子只有三个邻居，包括对角线那一格。');
    t.hint = () =>
      t.guide(
        flag
          ? '三个邻居中，有两个已翻开。旗子要插到剩下那个暗格。'
          : '先点下方「插旗」，也可以对目标格按鼠标右键。',
        flag ? code(...goal) : 'flag',
      );
    grid(
      t,
      5,
      4,
      'ls-mines',
      (x, y) => {
        const here = [x, y];
        if (!known.some((p) => same(here, p))) return ['', '未打开'];
        const n = mines.filter(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) < 2).length;
        return [
          n || '',
          (same(clue, here) ? '金框提示，' : '') + '已开 ' + n,
          'ls-dug' + (same(clue, here) ? ' ls-clue' : ''),
        ];
      },
      (p, b) => {
        if (b.classList.contains('ls-dug')) return t.miss('数字只是线索，旗子要插在还没翻开的格子上。', b);
        if (!flag) return t.miss('先切到插旗模式，再点格子。', t.el('flag'));
        if (!same(p, goal)) return t.miss('这个格子离金框太远了。横、竖和斜向只看紧邻的一格。', b);
        b.innerHTML = Lounge.icon('flag');
        b.classList.add('ls-flagged');
        b.setAttribute('aria-label', pos(...p) + ' 已标记');
        t.win('找对了！数字代表相邻的雷数，旗子只是你做的记号。', 'flag');
      },
      move('open', '挖开', '', '', 'aria-pressed="true"') +
        move('flag', Lounge.icon('flag') + '插旗', '', '', 'aria-pressed="false"'),
      clue,
    );
    t.tool = (id) => {
      flag = id === 'flag';
      t.el('open').setAttribute('aria-pressed', String(!flag));
      t.el('flag').setAttribute('aria-pressed', String(flag));
      t.sound('select');
      t.say(flag ? '插旗模式。点一下你认为有雷的格子。' : '现在是挖开模式。正式扫雷时，先确认安全再挖。');
    };
    t.scene.oncontextmenu = (e) => {
      const b = e.target.closest('button[data-step]');
      if (!b || !t.active()) return;
      e.preventDefault();
      t.tool('flag');
      t.tap(b.dataset.step, b);
    };
  });

  add('hex', '接通同色两边', (t) => {
    const rotate = (p) => (t.odd ? [4 - p[0], 4 - p[1]] : p);
    const goal = rotate([2, 2]);
    const pathCells = [
      [3, 0],
      [3, 1],
      [2, 3],
      [1, 4],
    ].map(rotate);
    const blue = [
      [3, 2],
      [4, 2],
      [1, 1],
      [1, 2],
    ].map(rotate);
    t.prompt('你执红。补上一格，接通练习棋盘上下两条红边。');
    t.say('共边才算连接。实战中棋盘可旋转，看名字旁的箭头确认方向。');
    t.hint = () => t.guide('看两段红路的尽头。中间这格能同时碰到它们。', code(...goal));
    grid(
      t,
      5,
      5,
      'ls-honey',
      (x, y) => {
        const p = [x, y];
        return disc(blue.some((v) => same(v, p)) ? 'u' : pathCells.some((v) => same(v, p)) ? 'r' : '');
      },
      (p, b) => {
        if (b.firstElementChild) return t.miss('选择一格还没落子的六边形。', b);
        if (!same(p, goal)) return t.miss('两段红路还没有接起来，找一格能同时贴着它们的位置。', b);
        mark(t, p, 'r');
        path(t, [...pathCells, p]);
        t.win('上下连通！六边形同一格可以从六个方向接上。', 'stoneDark');
      },
    );
  });
})();
