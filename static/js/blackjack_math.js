/* Local arithmetic for a visible hand. No shoe, hole card or prediction model. */
window.BJHands = (() => {
  'use strict';
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const suits = '♠♥♣♦';
  const parse = (id) => ({ r: ranks[id % 13], s: suits[Math.floor(id / 13)] });
  const sign = (n) => (n > 0 ? '+' + n : String(n));
  const color = (n) => (n > 0 ? 'gain' : n < 0 ? 'loss' : '');
  const labels = ['第一手', '第二手'];
  let opened;
  function value(cards) {
    const values = cards.map((c) => (c.r === 'A' ? 1 : c.r === '?' ? 0 : Number(c.r) || 10));
    const low = values.reduce((a, b) => a + b, 0);
    const ace = cards.findIndex((c) => c.r === 'A');
    const soft = low <= 11 && ace !== -1;
    if (soft) values[ace] = 11;
    return {
      low,
      total: low + (soft ? 10 : 0),
      values,
      soft,
      aces: cards.filter((c) => c.r === 'A').length,
    };
  }
  function total(cards, points, natural = false) {
    if (!cards.length) return '待发牌';
    if (natural) return '起手 21 点';
    const { low } = value(cards);
    return (points > low ? low + ' / ' : '') + points + ' 点';
  }
  function desc(calc) {
    if (calc.total > 21) return '已超过 21 点';
    if (calc.soft)
      return calc.aces > 1
        ? '一张 A 算 11，其余 A 各算 1。'
        : 'A 现在算 11。若加牌后超过 21，A 会自动改算 1。';
    if (calc.aces) return '如果有 A 算 11，点数会超过 21。现在每张 A 都算 1。';
    return '数字牌按牌面计分，J、Q、K 都算 10。';
  }
  function fan(cards) {
    return `<div class="bjm-faces" style="--n:${cards.length};--after:${Math.max(1, cards.length - 1)}">
      ${cards.map(({ r, s }) => `<span>${TableKit.paper(r, s)}</span>`).join('')}</div>`;
  }
  function equation(calc) {
    return `<span>${calc.values.join(' + ')} = <b>${calc.total}</b></span>`;
  }
  function open(kind, title, content, g) {
    const box = RoomUI.open('bj-book ' + kind, title, content, () => {
      opened = null;
    });
    opened = {
      box,
      kind,
      round: g.round_id,
      step: g.step,
      old: g.phase,
      mine: g.cur_pid === Hub.getState().you,
    };
    return box;
  }
  function dismiss() {
    if (opened?.box.isConnected) RoomUI.close();
    opened = null;
  }
  function sync(g) {
    if (!opened) return;
    if (!opened.box.isConnected) {
      opened = null;
      return;
    }
    const now = g.cur_pid === Hub.getState()?.you;
    // Never leave a stale calculation covering a turn that just started.
    if (
      g.round_id !== opened.round ||
      (now && !opened.mine) ||
      g.phase !== opened.old ||
      (opened.kind === 'bj-lab' && g.step !== opened.step && opened.mine)
    ) {
      dismiss();
      if (now) Hub.toast('轮到你了');
    }
  }
  function explore(g, me, index) {
    const cards = me.boxes[index].cards;
    const base = value(cards);
    const label = me.boxes.length === 2 ? labels[index] : '我的手牌';
    const current = me.id === g.cur_pid && index === g.box_idx;
    const choices = ranks
      .slice(0, 10)
      .map((r) => {
        const n = value([...cards, { r }]).total;
        const result = n > 21 ? '爆牌' : n + ' 点';
        return `<button type="button" class="sec bjm-rank ${n > 21 ? 'bust' : n === 21 ? 'equal' : ''}"
       data-rank="${r}" aria-pressed="false" aria-label="试加 ${r}，${result}">
       <b>${r}</b><span>${result}</span></button>`;
      })
      .join('');
    const box = open(
      'bj-lab',
      '点数试算',
      `<h3>点数试算</h3>
      <div class="bjm-map">
        <div class="bjm-base">
          <div><span>${label}</span><strong>${base.total} 点</strong></div>
          ${fan(cards)}
          <div class="bjm-formula">${equation(base)}</div>
          <p>${desc(base)}</p>
        </div>
        <div class="bjm-test">
          <strong>假如再来一张</strong>
          <div class="bjm-choices" role="group" aria-label="试算牌面">${choices}</div>
          <output aria-live="polite" class="bjm-equation"></output>
          <button type="button" class="teal bjm-close">${current ? '回到牌桌行动' : '返回牌桌'}</button>
        </div>
      </div>`,
      g,
    );
    const result = box.querySelector('output');
    const prompt = () => {
      result.textContent = '点一张牌查看算式。10 也代表 J、Q、K。试算不会真的要牌。';
    };
    prompt();
    box.querySelector('.bjm-close').onclick = dismiss;
    box.querySelector('.bjm-choices').onclick = (e) => {
      const btn = e.target.closest('button[data-rank]');
      if (!btn) return;
      const was = btn.getAttribute('aria-pressed') === 'true';
      box
        .querySelectorAll('.bjm-rank')
        .forEach((b) => b.setAttribute('aria-pressed', String(b === btn && !was)));
      if (was) {
        prompt();
        return;
      }
      const add = btn.dataset.rank;
      const v = value([...cards, { r: add }]);
      const msg =
        base.soft && !v.soft
          ? '原来的 A 改算 1 点。'
          : add === 'A'
            ? '新来的 A 算 ' + v.values.at(-1) + ' 点。'
            : v.total > 21
              ? '超过 21 点，会爆牌。'
              : v.total === 21
                ? '正好 21 点。'
                : '没有超过 21 点。';
      result.innerHTML = `${equation(v)}<small>${msg} · 仅试算</small>`;
    };
  }
  function outcome(r, h, idx) {
    const cards = h.cards.map(parse),
      value = r.values[idx];
    if (value > 21) return '爆牌';
    if (!h.delta) return '平局';
    if (h.delta > 0 && value === 21 && cards.length === 2 && r.hands.length === 1) return '起手 21 点';
    if (r.up.length === 2 && r.dealer === 21) return '庄家起手 21 点';
    if (r.dealer > 21) return '庄家爆牌';
    return h.delta > 0 ? '胜' : '负';
  }
  function settled(r) {
    if (!r.up || !r.hands) return '';
    const row = (text, cards, n, h, i) => {
      const tag = h && h.stake === r.initial * 2 ? ' · 加倍' : '';
      return `<div class="bj-remember">
       <div><b>${text}${tag}</b><strong>${n} 点${n > 21 ? ' · 爆牌' : ''}</strong></div>
       ${fan(cards.map(parse))}
       ${h ? `<div><span>投入 ${h.stake} · ${outcome(r, h, i)}</span><b class="${color(h.delta)}">${sign(h.delta)}</b></div>` : ''}
      </div>`;
    };
    return `<div class="bjm-recorded">
       ${row('庄家', r.up, r.dealer)}
       ${r.hands.map((h, i) => row(r.hands.length === 2 ? labels[i] : '我', h.cards, r.values[i], h, i)).join('')}
      </div>`;
  }
  function log(g) {
    const history = g.history
      .map(
        (r) => `<li><details data-receipt="${r.round}">
        <summary><b>第 ${r.round} 局</b><span>庄家 ${r.dealer} 点　我 ${r.values.join('、')} 点</span>
          <strong class="${color(r.delta)}">${sign(r.delta)}</strong><small>投入 ${r.stake} · 余额 ${r.balance}</small></summary>
      </details></li>`,
      )
      .join('');
    const box = open(
      'bj-history',
      '最近十局',
      `<h3>最近十局</h3>
      <p class="sheet-note">点开一局，查看庄家和自己的结算牌面。只保留在当前牌桌。</p>
      <ol>${history || '<li>第一局结束后会显示记录。</li>'}</ol>`,
      g,
    );
    for (const [i, detail] of box.querySelectorAll('details').entries()) {
      detail.ontoggle = () => {
        if (!detail.open || !box.isConnected || detail.querySelector('.bjm-recorded')) return;
        detail.insertAdjacentHTML('beforeend', settled(g.history[i]));
      };
    }
  }
  return { explore, log, sync, dismiss, total, value };
})();
