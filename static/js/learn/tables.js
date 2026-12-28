/* Public example hands only, independent of in-room private player views. */
(() => {
  'use strict';
  const { add, move, row, svg, esc } = FirstMoves;
  const suit = { s: '♠', c: '♣', d: '♦', h: '♥' },
    word = { s: '黑桃', c: '梅花', d: '方块', h: '红桃' };
  const desc = (c) => word[c[0]] + c.slice(1);
  const face = (c) =>
    `<span class="ls-face" data-suit="${c[0]}"><b>${esc(c.slice(1))}</b><i>${suit[c[0]]}</i></span>`;
  const fixed = (c) => `<span class="ls-fixed" role="img" aria-label="${desc(c)}">${face(c)}</span>`;
  const hand = (list, first = 0, clickable = true) =>
    `<div class="ls-hand">${list
      .map((c, i) =>
        clickable
          ? move('h' + (i + first), face(c), desc(c), 'ls-piece', 'aria-pressed="false"')
          : fixed(c),
      )
      .join('')}</div>`;
  const label = (s) => `<span class="ls-caption">${esc(s)}</span>`;
  // Swipe through a hand to select a continuous range. Pressing and lifting
  // on the same card still follows native click/keyboard activation.
  function selection(t, n, describe, command, effect = 'select') {
    const chosen = new Set(),
      buttons = Array.from({ length: n }, (_, i) => t.el('h' + i));
    const state = () => {
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(chosen.has(i))));
      describe(chosen);
    };
    const toggle = (i) => {
      if (chosen.has(i)) chosen.delete(i);
      else chosen.add(i);
      state();
      t.sound(effect);
    };
    let drag = null,
      ignore = -1;
    t.action = (id, b, e) => {
      if (id.startsWith('h')) {
        if (e?.detail && performance.now() < ignore) {
          ignore = -1;
          return;
        }
        toggle(+id.slice(1));
      } else if (id === 'clear') {
        chosen.clear();
        state();
        t.sound('click');
      } else command(chosen, id, b);
    };
    for (const hand of t.all('.ls-hand')) {
      const cards = buttons.filter((b) => hand.contains(b));
      if (cards.length < 2) continue;
      hand.onpointerdown = (e) => {
        const b = e.target.closest('[data-step]');
        if (!t.active() || !b || e.button !== 0 || !e.isPrimary) return;
        ignore = -1;
        drag = {
          x: e.clientX,
          id: e.pointerId,
          start: cards.indexOf(b),
          remove: chosen.has(buttons.indexOf(b)),
          base: new Set(chosen),
          hand,
          last: null,
        };
      };
      hand.onpointermove = (e) => {
        if (!drag || drag.hand !== hand || drag.id !== e.pointerId || !t.active()) return;
        if (!drag.moved) {
          if (Math.abs(e.clientX - drag.x) < 7) return;
          drag.moved = true;
          hand.setPointerCapture(e.pointerId);
        }
        const end = cards.findIndex((c) => e.clientX < c.getBoundingClientRect().right);
        const right = end < 0 ? cards.length - 1 : end;
        if (drag.last === right) return;
        drag.last = right;
        for (let i = 0; i < cards.length; i++) {
          const idx = buttons.indexOf(cards[i]);
          const inside = i >= Math.min(drag.start, right) && i <= Math.max(drag.start, right);
          if (inside ? !drag.remove : drag.base.has(idx)) chosen.add(idx);
          else chosen.delete(idx);
        }
        t.sound(effect);
        state();
      };
      const end = (e) => {
        if (!drag || e.pointerId !== drag.id) return;
        if (drag.moved) {
          ignore = performance.now() + 430;
          if (e.type !== 'pointerup') {
            chosen.clear();
            for (const i of drag.base) chosen.add(i);
            state();
          }
        }
        drag = null;
      };
      hand.onpointerup = hand.onpointercancel = end;
      // Touch implicitly captures to a child card first. Its bubbling loss
      // on transfer to the hand isn't a release of the hand's own capture.
      hand.onlostpointercapture = (e) => {
        if (e.target === hand && drag?.moved) end(e);
      };
    }
    state();
    return chosen;
  }
  const submit = (s) => move('clear', '重选') + move('submit', s, '', 'ls-go');
  function playTo(t, start, finish) {
    const a = start.getBoundingClientRect(),
      b = finish.getBoundingClientRect();
    t.flash(
      finish,
      [
        { translate: a.left - b.left + 'px ' + (a.top - b.top) + 'px', rotate: '-9deg' },
        { translate: '0 0', rotate: '0deg' },
      ],
      285,
    );
  }

  add('doudizhu', '跟一手对子', (t) => {
    const cards = t.odd ? ['d5', 'c7', 's7', 'h10', 'd10'] : ['c4', 's4', 'd7', 'c9', 'h9'];
    const rank = t.odd ? 8 : 6;
    t.prompt('上家出了对 ' + rank + '。点选或横滑选出能压住它的一对，再出牌。');
    t.set(
      row(label('上家'), hand(['s' + rank, 'd' + rank], 0, false)) +
        '<div class="ls-count"></div>' +
        hand(cards),
      submit('出牌'),
    );
    t.hint = () => t.guide('需要两张相同点数的牌，而且都要比 ' + rank + ' 大。', 'h3', 'h4');
    selection(
      t,
      5,
      (s) => {
        t.$('.ls-count').textContent = '手牌 · 已选 ' + s.size + ' 张';
        t.say(
          s.size ? '选好后点出牌。再次点已选的牌可以放下。' : '这里没有炸弹。跟牌需要牌型相同、点数更大。',
        );
      },
      (s) => {
        const a = [...s].sort();
        if (s.size !== 2) return t.miss('跟对子需要选两张牌。');
        if (cards[a[0]].slice(1) !== cards[a[1]].slice(1))
          return t.miss('这两张点数不一样，不能组成对子。');
        if (+cards[a[0]].slice(1) <= rank) return t.miss('对子的点数还不够大。再看看右边的两张。');
        t.all('.ls-fixed').forEach((b, i) => {
          b.innerHTML = face(cards[a[i]]);
          b.setAttribute('aria-label', desc(cards[a[i]]));
          const f = t.el('h' + a[i]);
          playTo(t, f, b);
          f.classList.add('ls-used');
        });
        t.$('.ls-count').textContent = '我出 · 对 ' + cards[a[0]].slice(1);
        t.win('大对子压住了小对子。其他两位都不出，下一手就可以换牌型。', 'card');
      },
    );
  });

  add('poker', '从七张里挑同花', (t) => {
    const cards = t.odd
      ? ['hA', 'd9', 'h4', 'h7', 'hJ', 's2', 'hK']
      : ['sA', 's4', 'h7', 's9', 'd3', 'sJ', 'sK'];
    const target = t.odd ? 'h' : 's';
    t.prompt('在五张公共牌和两张底牌中，挑出五张同花色的牌。');
    t.set(
      label('公共牌') + hand(cards.slice(0, 5)) + '<div class="ls-count"></div>' + hand(cards.slice(5), 5),
      submit('确认五张'),
    );
    t.hint = () =>
      t.guide(
        '找出所有' + word[target] + suit[target] + '。底牌不一定要用完。',
        ...cards.flatMap((c, i) => (c[0] === target ? ['h' + i] : [])),
      );
    selection(
      t,
      7,
      (s) => {
        t.$('.ls-count').textContent = '我的底牌 · 已选 ' + s.size + ' / 5';
        t.say('同花只看花色。点数可以不连续，花色图案要相同。');
      },
      (s) => {
        if (s.size !== 5) return t.miss('最终比较的牌型只用五张，现在选了 ' + s.size + ' 张。');
        const suits = new Set([...s].map((i) => cards[i][0]));
        if (suits.size !== 1) return t.miss('这五张里还有不同的花色。看牌面下半部的符号。');
        cards.forEach((_, i) => {
          if (!s.has(i)) t.el('h' + i).classList.add('ls-used');
        });
        t.win(
          '五张' +
            word[target] +
            '组成同花。这次用到' +
            (t.odd ? '一' : '两') +
            '张底牌，有时五张公共牌就能成牌。',
          'chips',
        );
      },
      'card',
    );
  });

  add('guandan', '用逢人配补顺子', (t) => {
    const level = t.odd ? '3' : '2',
      cards = t.odd ? ['h3', 'd3', 'hJ'] : ['c2', 'h2', 'dJ'];
    const index = t.odd ? 0 : 1,
      wanted = t.odd ? 8 : 5;
    const ready = t.odd ? ['s6', 'h7', null, 'd9', 'c10'] : ['s3', 'd4', null, 's6', 'c7'];
    t.prompt('这局打 ' + level + '。从下方三张里选一张代替 ' + wanted + '，补齐顺子。');
    t.set(
      label('本级点数 ' + level) +
        `<div class="ls-hand">${ready.map((c) => (c ? fixed(c) : '<span class="ls-hole">?</span>')).join('')}</div>` +
        label('可用手牌') +
        hand(cards),
    );
    t.say('只有红桃级牌能充当逢人配，替代任意非王的牌。');
    t.hint = () => t.guide('找红桃 ♥，点数还要和本级相同。', 'h' + index);
    t.action = (id, b) => {
      if (!id.startsWith('h')) return;
      const i = +id.slice(1);
      if (i !== index)
        return t.miss(
          cards[i][0] === 'h' ? '花色对了，点数也要是本级。' : '点数对了，只有红桃这门花色能配牌。',
          b,
        );
      const slot = t.$('.ls-hole');
      slot.textContent = wanted;
      slot.classList.add('ls-filled');
      b.setAttribute('aria-pressed', 'true');
      playTo(t, b, slot);
      t.win(
        '红桃 ' + level + ' 在这里当 ' + wanted + '，刚好连成五张顺子。大小王不能用逢人配代替。',
        'card',
      );
    };
  });

  function tile(k) {
    const n = +k[0],
      suit = k[1];
    let art = '';
    if (suit === '万') art = `<span class="ls-wan">${'〇一二三四五六七八九'[n]}<b>万</b></span>`;
    else {
      const round = suit === '筒';
      const points = {
        2: [
          [20, 15],
          [20, 39],
        ],
        3: [
          [10, 12],
          [20, 27],
          [30, 42],
        ],
        4: [
          [10, 14],
          [30, 14],
          [10, 40],
          [30, 40],
        ],
        5: [
          [10, 11],
          [30, 11],
          [20, 27],
          [10, 43],
          [30, 43],
        ],
        6: [
          [10, 11],
          [30, 11],
          [10, 27],
          [30, 27],
          [10, 43],
          [30, 43],
        ],
      }[n];
      art = svg(
        40,
        54,
        points
          .map(([x, y], i) => {
            const c = ['#146d68', '#24559a', '#be3038'][i % 3];
            return round
              ? `<circle cx="${x}" cy="${y}" r="6.9" fill="none" stroke="${c}" stroke-width="2.4"/><circle cx="${x}" cy="${y}" r="3.7" fill="${c}"/>`
              : `<path stroke="${c}" stroke-linecap="round" stroke-width="5" d="M${x} ${y - 5}v10m-3-5h6"/>`;
          })
          .join(''),
      );
    }
    return `<span class="ls-ma">${art}</span>`;
  }
  add('mahjong', '换三张要同门', (t) => {
    const tiles = t.odd
      ? ['3万', '2条', '3条', '5条', '4筒', '6筒']
      : ['2万', '5万', '8万', '3条', '2筒', '5筒'];
    const start = t.odd ? 1 : 0;
    t.prompt('这是手牌的一部分。挑出同一花色的三张牌，完成换牌。');
    t.set(
      label('换出区') +
        '<div class="ls-rack" aria-hidden="true"></div>' +
        label('手牌') +
        `<div class="ls-hand">${tiles.map((tileName, i) => move('h' + i, tile(tileName), tileName, 'ls-piece', 'aria-pressed="false"')).join('')}</div>`,
      submit('换三张'),
    );
    t.hint = () =>
      t.guide(
        t.odd ? '看绿色短条，三张条子可以一起换。' : '牌面有「万」字的是同一门，找齐三张。',
        ...Array.from({ length: 3 }, (_, i) => 'h' + (start + i)),
      );
    selection(
      t,
      tiles.length,
      (s) => {
        const names = [...s].map((i) => tiles[i]);
        t.$('.ls-rack').innerHTML = Array.from({ length: 3 }, (_, i) =>
          names[i] ? tile(names[i]) : '<span class="ls-slot">+</span>',
        ).join('');
        t.say(
          names.length ? '已选 ' + names.join('、') + '。' : '万、条、筒是三门。换牌看花色，数字不用一样。',
        );
      },
      (s) => {
        if (s.size !== 3) return t.miss('需要正好三张牌。再点一次可以取消选中。');
        if (new Set([...s].map((i) => tiles[i][1])).size !== 1)
          return t.miss('现在有两种以上的花色。三张都要属于同一门。');
        for (const i of s) t.el('h' + i).classList.add('ls-used');
        t.flash(t.$('.ls-rack'), [{ translate: '0 16px' }, { translate: '0' }]);
        t.win('三张同门，可以换出。正式牌局等四家都选好，再交换、定缺。', 'tile');
      },
      'tile',
    );
  });

  add('blackjack', 'A 有两种点数', (t) => {
    const cards = t.odd ? ['hA', 'c5', 'd7', 's7'] : ['sA', 'h6', 'c8', 'd5'];
    let count = 2;
    const total = () => {
      const small = 1 + cards.slice(1, count).reduce((a, c) => a + Number(c.slice(1)), 0);
      return small + 10 <= 21 ? [small + 10, 11] : [small, 1];
    };
    t.prompt('用这叠练习牌，把手牌要到 20 点再停牌。');
    t.set(
      '<div class="ls-total"></div><div class="ls-bj"></div>' + label('练习牌序固定 · 正式对局随机发牌'),
      move('draw', '要牌', '', 'ls-loud') + move('stand', '停牌'),
    );
    const render = () => {
      const [pts, ace] = total();
      t.$('.ls-bj').innerHTML = hand(cards.slice(0, count), 0, false);
      t.$('.ls-total').innerHTML = `<b>${pts}</b> 点 <span>A 算 ${ace} 点</span>`;
      t.flash(
        t.all('.ls-fixed').at(-1),
        [
          { translate: '24px -24px', opacity: 0, rotate: '14deg' },
          { translate: '0 0', opacity: 1, rotate: '0deg' },
        ],
        285,
      );
    };
    render();
    t.say('A 默认算 11 点。如果总点数超过 21，它会自动改算 1 点。');
    t.hint = () =>
      t.guide(
        count === 4 ? '已经 20 点，按停牌完成。' : '这叠练习牌还能要一张。观察 A 的计分变化。',
        count === 4 ? 'stand' : 'draw',
      );
    t.action = (id, b) => {
      if (id === 'stand') {
        if (total()[0] !== 20) return t.miss('这次的练习目标是 20 点。试着再要一张。', b);
        t.win('停在 20 点！A 按 1 点计算，避免了爆牌。', 'check');
      } else if (count === 4) t.miss('这叠练习牌已经用完，按停牌完成。', b);
      else {
        count++;
        render();
        t.sound('draw');
        t.say(
          count === 3
            ? 'A 已自动算作 1 点。点数变小了，还可以继续。'
            : '正好 20 点了。停牌就能保留当前点数。',
        );
      }
    };
  });

  function prism(c) {
    const name = { r: '红', y: '黄', b: '蓝', g: '绿' }[c[0]];
    return `<span class="ls-prism" data-hue="${c[0]}"><b>${c[1]}</b><i>${name}</i></span>`;
  }
  add('uno', '剩两张时喊牌', (t) => {
    let called = false;
    const [top, ...mine] = t.odd ? ['b3', 'y1', 'r3'] : ['r7', 'b7', 'g4'];
    const labels = t.odd ? ['黄 1', '红 3'] : ['蓝 7', '绿 4'],
      legal = t.odd ? 1 : 0;
    t.prompt('你只剩两张牌。先喊 UNO，再跟一张和桌面数字相同的牌。');
    t.set(
      `<div class="ls-prism-zone"><div>${label('桌面')}<div class="ls-discard">${prism(top)}</div></div>
    <div>${label('我的手牌')}<div class="ls-hand">${mine.map((c, i) => move('h' + i, prism(c), labels[i], 'ls-piece')).join('')}</div></div></div>`,
      move('call', '喊 UNO！', '', 'ls-go', 'aria-pressed="false"'),
    );
    t.say('剩两张就可以提前喊。剩一张如果忘喊，被抓到要摸两张。');
    t.hint = () =>
      t.guide(
        called ? '比对正中的大数字，颜色可以不同。' : '先点下方的「喊 UNO！」。',
        called ? 'h' + legal : 'call',
      );
    t.action = (id, b) => {
      if (id === 'call') {
        if (called) return t.say('已经喊过了，跟一张同数字的牌。');
        b.textContent = '已喊 UNO';
        called = true;
        b.setAttribute('aria-pressed', 'true');
        t.sound('bell');
        return t.say('喊好了。桌面是 ' + top[1] + '，找相同的数字。');
      }
      if (!called) return t.miss('这次练习先喊牌，避免剩一张时忘记喊。', t.el('call'));
      if (+id[1] !== legal) return t.miss('颜色和数字都没对上，再看一下另一张。', b);
      const pile = t.$('.ls-discard');
      pile.innerHTML = prism(mine[legal]);
      playTo(t, b, pile);
      b.classList.add('ls-used');
      t.win('跟上了数字，轮到下一位。留下最后一张时，别人已经不能抓你漏喊。', 'flip');
    };
  });
})();

/* Three resource tables use one public snapshot apiece. */
(() => {
  'use strict';
  const { add, move, svg, esc } = FirstMoves;
  const gemNames = ['钻石', '蓝宝石', '祖母绿', '红宝石', '黑曜石'];
  const shades = ['#d8f1ff', '#5da6ff', '#62e8a2', '#ff767c', '#8f8bae'];
  function gem(i) {
    const path = [
      '5,17 16,6 40,6 51,17 28,51',
      '12,6 44,6 51,15 51,41 44,50 12,50 5,41 5,15',
      '28,3 50,15 50,41 28,53 6,41 6,15',
      '28,3 52,28 28,53 4,28',
      '20,5 36,5 51,20 51,36 36,51 20,51 5,36 5,20',
    ][i];
    return svg(
      56,
      56,
      `<polygon points="${path}" fill="${shades[i]}" stroke="#edfcff" stroke-width="1.1"/>
      <path fill="#092254" opacity=".29" d="M28 49L7 26 27 35 49 26Z"/>
      <polygon points="${path}" transform="translate(9.8 9.8) scale(.65)" fill="${shades[i]}" stroke="#fff" stroke-opacity=".52"/>
      <path d="M13 18L28 8 42 17 25 14Z" fill="white" opacity=".58"/>`,
    );
  }
  add('gems', '一次拿两颗同色', (t) => {
    const bank = t.odd ? [2, 1, 3, 4, 3] : [3, 4, 2, 2, 3],
      stock = bank.indexOf(4),
      bag = [];
    t.prompt('看清库存，连续点两次同种宝石，拿到两颗后确认。');
    t.set(
      `<div class="ls-caption">银行库存</div><div class="ls-bank">${bank
        .map((n, i) => move('g' + i, gem(i) + `<b>${n}</b>`, gemNames[i] + '，库存 ' + n, 'ls-gem'))
        .join('')}</div>
      <div class="ls-bag"></div>`,
      move('clear', '重选') + move('take', '确认拿取', '', 'ls-go'),
    );
    const bagView = () => {
      t.$('.ls-bag').innerHTML =
        '本次拿取 ' + [0, 1].map((i) => `<span>${i < bag.length ? gem(bag[i]) : '+'}</span>`).join('');
      for (const [i, b] of t.all('.ls-bank b').entries())
        b.textContent = bank[i] - bag.filter((j) => j === i).length;
    };
    bagView();
    t.say('同色拿两颗，要求拿之前银行至少有四颗该颜色的宝石。');
    t.hint = () =>
      t.guide(
        bag.length === 2
          ? '已经选满两颗，可以确认。'
          : '库存为 4 的是' + gemNames[stock] + '。第一颗拿完，仍能再取一颗。',
        bag.length === 2 ? 'take' : 'g' + stock,
      );
    t.action = (id, b) => {
      if (id === 'clear') {
        bag.length = 0;
        bagView();
        return t.say('已放回。先看拿取前的库存数字。');
      }
      if (id === 'take') {
        if (bag.length < 2) return t.miss('还要再选 ' + (2 - bag.length) + ' 颗同色宝石。');
        return t.win('两颗' + gemNames[stock] + '到手。下次也可以选择拿三颗不同颜色。', 'gem');
      }
      if (bag.length === 2) return t.miss('已经选了两颗，按确认拿取或重选。', b);
      const i = +id.slice(1);
      if (i !== stock)
        return t.miss('这堆只有 ' + bank[i] + ' 颗，不能一次拿两颗同色。找库存至少四颗的。', b);
      bag.push(i);
      bagView();
      t.sound('gem');
      t.flash(t.all('.ls-bag span')[bag.length - 1], [
        { translate: '0 -29px', scale: 0.7, opacity: 0.2 },
        { translate: '0 0', scale: 1, opacity: 1 },
      ]);
      t.say(bag.length === 1 ? '拿之前有 4 颗，再点一次同色。' : '两颗已经选好，点确认拿取。');
    };
  });

  const spell = [null, '火龙', '幽灵', '好梦', '猫头鹰', '闪电', '飞雪', '火球', '药水'];
  const rune = [
    null,
    '',
    'M9 35V20a15 15 0 0 1 30 0v15l-8-5-7 8-7-8zM18 20h1M29 20h1',
    'M38 32A18 18 0 0 1 19 7 18 18 0 1 0 38 32ZM32 9v12M26 15h12',
    'M8 13l16 6 16-6v12q-1 12-16 14Q8 37 8 25zM16 25h2m12 0h2M21 31l3 3 3-3',
    'M27 4 11 27h12l-2 17 17-25H25z',
  ];
  add('magic', '排除不能连用的咒语', (t) => {
    const last = t.odd ? 4 : 3,
      candidates = t.odd ? [5, 3, 4] : [2, 3, 4],
      goal = last + 1;
    t.prompt('上一枚是 ' + last + ' 号。从这三枚里选一个还能继续喊、也可能在你手里的咒语。');
    t.set(
      `<div class="ls-caption">上手命中 <b>${last} 号 · ${spell[last]}</b></div>
      <div class="ls-tomes">${candidates
        .map((n) => {
          const seen = n === last ? n : n - 1;
          return move(
            'm' + n,
            svg(
              48,
              48,
              `<path d="${rune[n]}" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`,
            ) + `<b>${n} ${spell[n]}</b><small>已见 ${seen} / ${n}</small>`,
            '第 ' + n + ' 号，' + spell[n] + '，共 ' + n + ' 枚，已见 ' + seen + ' 枚',
            'ls-rune',
            'aria-pressed="false"',
          );
        })
        .join('')}</div>`,
      move('cast', '确认施法', '', 'ls-go'),
    );
    t.say('连续施法只能喊相同或更大的数字。已见数量包含桌面和其他人的牌。');
    let choice = 0;
    t.hint = () =>
      t.guide(last + ' 号已经全都出现。比它大、还有一枚没看见的只有 ' + goal + ' 号。', 'm' + goal);
    t.action = (id, b) => {
      if (id !== 'cast') {
        choice = +id.slice(1);
        for (const r of t.all('.ls-rune')) r.setAttribute('aria-pressed', String(b === r));
        t.sound('select');
        t.say('已选 ' + choice + ' 号「' + spell[choice] + '」。看一下已见数量再确认。');
        return;
      }
      if (!choice) return t.miss('先点选一枚咒语。');
      if (choice < last)
        return t.miss('已经连续命中 ' + last + ' 号。接下来不能喊比它更小的数字。', t.el('m' + choice));
      if (choice === last)
        return t.miss('这个编号共 ' + last + ' 枚，已经全都出现，你手里不可能有。', t.el('m' + last));
      t.win('排除正确。' + goal + ' 号还有一枚未见，可能在你手里，也可能在牌堆里。', 'magic');
    };
  });

  function coast(x, y, tint, number, kind, icon) {
    const corners = Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3;
      return (53.5 * Math.sin(a)).toFixed(1) + ',' + (-53.5 * Math.cos(a)).toFixed(1);
    }).join(' ');
    return `<g transform="translate(${x} ${y})">
     <polygon points="${corners}" fill="${tint}" stroke="#fcebb4" stroke-width="3" stroke-linejoin="round"/>
     <g transform="translate(0 -13)" stroke="#64341d" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">${icon}</g>
     <rect x="-28" y="5" width="56" height="26" rx="13" fill="#fff2ce"/>
     <text text-anchor="middle" y="24" fill="#392d26" font-size="17" font-weight="750">${esc(kind)} ${number}</text>
    </g>`;
  }
  add('island', '把村庄建在交界处', (t) => {
    const tree = '<path d="M-3 10V5h-12l9-11h-6L0-20 12-6H6L15 5H3v5z" fill="#226b4a" stroke="#143f31"/>';
    const brick = '<path fill="#d57754" d="M-15-2h30V9h-30zM-8-13H8v11H-8zM0-2V9"/>';
    const wheat = '<path d="M0-16V9M0 4L-9-2M0-3L-9-9M0 4L9-2M0-3L9-9" stroke="#8c5f19" stroke-width="4"/>';
    const tiles = [
      ['#6fb37b', 9, '木', tree],
      ['#d88a68', 6, '砖', brick],
      ['#e6bf59', 5, '麦', wheat],
    ];
    if (t.odd) tiles.unshift(tiles.pop());
    const places = [
      [150, 112],
      [102, 84],
      [198, 84],
      [150, 167],
    ];
    const landscape = [
      [150, 57],
      [102.37, 139.5],
      [197.63, 139.5],
    ]
      .map(([x, y], i) => coast(x, y, ...tiles[i]))
      .join('');
    const drawing = svg(
      300,
      201,
      `<path d="M24 65q6-5 12 0t12 0m-6 8q6-5 12 0t12 0M218 37q6-5 12 0t12 0m-6 8q6-5 12 0t12 0" stroke="#94daee" stroke-width="2" opacity=".6" fill="none"/>${landscape}<path class="ls-road" fill="none" stroke="#15415e" stroke-width="9" stroke-linecap="round"/>`,
      '木、砖、麦三块地形，中央路口邻接三块地，其余邻接两块。',
    );
    const dots = places
      .map(([x, y], i) =>
        move(
          'v' + i,
          '',
          ['中间路口', '左路口', '右路口', '下路口'][i],
          'ls-town',
          `style="left:${x / 3}%;top:${(100 * y) / 201}%"`,
        ),
      )
      .join('');
    let built = false;
    t.prompt('第二座村庄可以立即收资源。选一个能同时拿到木、砖、麦的路口。');
    t.set(`<div class="ls-coast">${drawing}${dots}</div><div class="ls-caption">点白色路口选址</div>`);
    t.say('看地块交界处。这次只练放村庄和一段相邻道路。');
    t.hint = () =>
      t.guide(
        built ? '点任意相邻路口，向那边铺一段路。' : '三块地共用一个顶点，它在正中间。',
        built ? 'v2' : 'v0',
      );
    t.action = (id, b) => {
      const i = +id.slice(1);
      if (!built) {
        if (i !== 0) return t.miss('这里只贴着两块地。看看哪一个白点同时碰到三块地。', b);
        built = true;
        b.classList.add('ls-built');
        b.setAttribute('aria-label', '我的村庄');
        b.innerHTML = svg(
          40,
          40,
          '<path d="M3 18L20 4 37 18v17H3Z" fill="#18518e" stroke="#fff" stroke-width="3"/><path d="M15 36V22h10v14" fill="#fff"/>',
        );
        t.prompt('村庄建好了。点它相邻的任一路口，铺出一段路。');
        t.$('.ls-caption').textContent = '已收获　木 ×1　砖 ×1　麦 ×1';
        t.sound('wood');
        t.say('开局这段路必须和刚建好的村庄相连。');
        return;
      }
      if (i === 0) return t.miss('点旁边的白点，选它作为道路的另一头。', b);
      const [x, y] = places[i],
        road = t.$('.ls-road');
      road.setAttribute('d', 'M150 112L' + x + ' ' + y);
      t.flash(
        road,
        [
          { strokeDasharray: '60', strokeDashoffset: 60 },
          { strokeDasharray: '60', strokeDashoffset: 0 },
        ],
        270,
      );
      t.win('拿到三种资源，铺好第一段路。以后要到距离其他村庄至少两段路的地方建村。', 'wood');
    };
  });
})();
