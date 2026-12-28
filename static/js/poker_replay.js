/* Review settled hands only. No access to the engine or to anyone's hole cards. */
window.PokerReplay = (() => {
  'use strict';
  const labels = ['翻牌前', '翻牌', '转牌', '河牌', '结算'];
  const sizes = [0, 3, 4, 5];
  const H = Hub,
    esc = H.esc;
  const plus = (v) => (v > 0 ? '+' : '') + v;
  let dialog, current, pending, playing, retry, card, index, frames, entry;
  const $ = (key) => dialog.querySelector(key);
  const active = () => dialog?.isConnected;
  const actor = (i) => {
    const p = entry.players[i];
    return (entry.me === i ? '我 · ' : '') + (p.seat + ' 号 ') + p.name;
  };
  function close() {
    stop();
    clearTimeout(retry);
    dialog = current = pending = card = index = frames = entry = null;
  }
  function dismiss() {
    if (active()) RoomUI.close();
  }
  function stop() {
    clearTimeout(playing);
    playing = 0;
    if (active() && $('.hpr-play')) {
      const b = $('.hpr-play');
      b.textContent = frames && current === frames.length - 1 ? '重播' : '播放';
      b.setAttribute('aria-pressed', 'false');
    }
  }
  function changes(S) {
    if (!active()) return;
    const pk = S?.poker;
    if (!pk || !pk.reviews?.length || S.phase !== 'playing') return dismiss();
    const mine = pk.hand_active && !pk.paused && pk.turn === S.me_id;
    if (mine && !dialog._mine) {
      dismiss();
      H.toast('轮到你了，已返回牌桌');
      return;
    }
    dialog._mine = mine;
    $('.hpr-live').hidden = !mine;
    if (index[0][0] !== pk.reviews[0][0]) {
      index = pk.reviews;
      const tag = $('select').value;
      if (!index.some((t) => t[0] === tag)) return dismiss();
      choices(tag);
    }
  }
  function choices(tag) {
    $('select').innerHTML = index
      .map(([val, n]) => `<option value="${esc(val)}" ${tag === val ? 'selected' : ''}>第 ${n} 手</option>`)
      .join('');
  }
  function open(S, draw) {
    const pk = S.poker;
    if (!pk.reviews?.length) return;
    dialog = RoomUI.open(
      'hp-replay',
      '牌局回放',
      `<div class="hpr-head"><h3>牌局回放</h3><select aria-label="选择已结算的牌局"></select></div>
      <button class="hpr-live" hidden>轮到你了 · 回到牌桌</button>
      <div class="hpr-main"></div>`,
      close,
    );
    $('.hpr-head').append($('.sheet-x'));
    dialog._mine = pk.hand_active && !pk.paused && pk.turn === S.me_id;
    card = draw;
    index = pk.reviews;
    choices(index[0][0]);
    changes(S);
    $('select').onchange = load;
    $('.hpr-live').onclick = dismiss;
    dialog.onkeydown = (e) => {
      if (e.target.matches('select,input') || e.shiftKey || e.altKey || e.metaKey || !frames) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        seek(current + (e.key === 'ArrowRight' ? 1 : -1));
      }
    };
    load();
  }
  function unavailable() {
    pending = null;
    $('.hpr-main').innerHTML =
      '<p class="sheet-note">这手回放暂时无法读取。</p><button class="sec">重试</button>';
    $('.hpr-main button').onclick = load;
  }
  function load() {
    stop();
    clearTimeout(retry);
    entry = frames = null;
    pending = $('select').value;
    $('.hpr-main').innerHTML = '<p class="sheet-note" role="status">正在取回牌局…</p>';
    if (!H.sendRaw({ type: 'poker_review', tag: pending })) return unavailable();
    retry = setTimeout(() => {
      if (active() && pending) unavailable();
    }, 5200);
  }
  function action(move) {
    const [, , kind, amount, to, all] = move;
    if (kind === 'fold') return '弃牌';
    if (kind === 'check') return '让牌';
    const label = kind === 'bet' ? '下注' : kind === 'raise' ? '加注到' : '跟注';
    return (all ? '全下 · ' : '') + label + ' ' + (kind === 'raise' ? to : amount);
  }
  function build() {
    // One explicit frame per street, even if all remaining hands were all-in.
    // Revealing the river early would spoil a replay of the runout.
    const rows = entry.players.map((p) => ({
      paid: p.posted,
      text: p.blind ? (p.blind === 'sb' ? '小盲' : '大盲') + ' ' + p.posted : '在局',
    }));
    const out = [];
    function push(phase, who, text) {
      const done = phase === 4;
      out.push({
        phase,
        who,
        text,
        n: done ? entry.board.length : sizes[phase],
        rows: rows.slice(),
        pot: rows.reduce((sum, row) => sum + row.paid, 0),
      });
    }
    for (const [phase, count] of sizes.entries()) {
      if (count > entry.board.length) break;
      const note =
        phase === 0
          ? rows
              .filter((x) => x.paid)
              .map((x) => x.text)
              .join(' · ')
          : ['', '发出三张公共牌', '发出第四张公共牌', '发出最后一张公共牌'][phase];
      push(phase, -1, note);
      for (const movement of entry.moves) {
        const [street, i, kind, delta] = movement;
        if (street !== phase) continue;
        const text = action(movement);
        rows[i] = { text, paid: rows[i].paid + delta, folded: kind === 'fold' };
        push(phase, i, text + (kind === 'raise' && delta !== movement[4] ? `（再投 ${delta}）` : ''));
      }
    }
    for (const [i, p] of entry.players.entries()) {
      if (!p.returned) continue;
      rows[i] = { paid: p.paid, text: '退回 ' + p.returned };
      push(out.at(-1).phase, i, '退回无人跟注的 ' + p.returned);
    }
    for (const [i, p] of entry.players.entries()) {
      rows[i] = { paid: p.paid, text: plus(p.net) };
    }
    push(4, -1, '本手净值 ' + plus(entry.players[entry.me].net));
    return out;
  }
  function receive(msg) {
    if (msg.type !== 'poker_review' || !active() || !pending || msg.tag !== pending) return;
    clearTimeout(retry);
    pending = null;
    if (!msg.hand) return unavailable();
    entry = msg.hand;
    frames = build();
    current = -1;
    const spots = labels
      .map((name, i) => {
        const target = frames.findIndex((r) => r.phase === i);
        return target < 0
          ? ''
          : `<button class="sec" data-spot="${target}" data-phase="${i}">${name}</button>`;
      })
      .join('');
    $('.hpr-main').innerHTML = `<div class="hpr-console">
      <div class="hpr-screen">
        <span class="hpr-pot"><i class="hp-chip" aria-hidden="true"></i> 底池 <b></b></span>
        <div class="hpr-board" role="group" aria-label="公共牌"></div>
        <div class="hpr-info" role="status"></div>
      </div>
      <div class="hpr-phases" role="group" aria-label="跳转到回合">${spots}</div>
      <label class="hpr-scrub"><input type="range" min="0" step="1" max="${frames.length - 1}" value="0" aria-label="调整回放进度"><span></span></label>
      <div class="hpr-controls"><button class="sec hpr-prev">上一步</button><button class="teal hpr-play" aria-pressed="false">播放</button><button class="sec hpr-next">下一步</button></div>
    </div>
    <div class="hpr-summary" tabindex="0" role="region" aria-label="本手账本">
      <div class="hpr-pots"></div>
      <table><thead><tr><th>座位</th><th>已投</th><th></th></tr></thead><tbody></tbody></table>
      <p class="sheet-note">仅回放你参与的最近 6 手。底牌不进入回放，筹码只在游戏中使用。</p>
    </div>`;
    $('.hpr-scrub input').oninput = (e) => seek(+e.target.value);
    $('.hpr-prev').onclick = () => seek(current - 1);
    $('.hpr-next').onclick = () => seek(current + 1);
    $('.hpr-play').onclick = toggle;
    dialog.querySelectorAll('[data-spot]').forEach((b) => (b.onclick = () => seek(+b.dataset.spot)));
    $('.hpr-board').innerHTML = Array(5)
      .fill(card(null, undefined, true))
      .join('');
    paint(0);
  }
  function paint(at) {
    if (!active() || !frames || at < 0 || at >= frames.length) return;
    const before = frames[current]?.n || 0;
    const f = frames[at],
      done = f.phase === 4;
    current = at;
    const bar = $('.hpr-scrub input');
    bar.value = at;
    bar.setAttribute('aria-valuetext', `${labels[f.phase]} · 第 ${at + 1} 步，共 ${frames.length} 步`);
    $('.hpr-scrub span').textContent = `${at + 1} / ${frames.length}`;
    $('.hpr-prev').disabled = at === 0;
    $('.hpr-next').disabled = done;
    $('.hpr-play').textContent = done ? '重播' : playing ? '暂停' : '播放';
    $('.hpr-pot b').textContent = f.pot;
    $('.hpr-info').innerHTML = (f.who < 0 ? '' : `<b>${esc(actor(f.who))}</b> `) + esc(f.text);
    dialog
      .querySelectorAll('[data-phase]')
      .forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.phase === f.phase)));
    const board = $('.hpr-board');
    for (let i = Math.min(before, f.n); i < Math.max(before, f.n); i++) {
      board.children[i].outerHTML = i < f.n ? card(entry.board[i]) : card(null, undefined, true);
      if (i < f.n && !RoomUI.reduced())
        board.children[i].animate?.(
          [{ transform: 'translateY(-5px) rotateY(88deg)' }, { transform: 'none' }],
          { duration: 210, delay: 48 * (i - before), fill: 'backwards' },
        );
    }
    $('thead th:last-child').textContent = done ? '本手净值' : '最近操作';
    $('tbody').innerHTML = entry.players
      .map((p, i) => {
        const who = actor(i),
          row = f.rows[i],
          won = done && entry.pots.some((pot) => pot.winners.includes(i));
        return `<tr class="${f.who === i ? 'is-actor' : won ? 'is-winner' : row.folded ? 'is-folded' : ''}">
        <th scope="row" title="${esc(who)}"><span aria-hidden="true">${p.seat}</span>${i === entry.me ? '我 · ' : ''}${esc(p.name)}${i === entry.dealer ? ' <b aria-label="庄家">D</b>' : ''}</th>
        <td>${row.paid}</td><td class="${done ? (p.net > 0 ? 'hp-up' : p.net < 0 ? 'hp-down' : '') : ''}">${esc(row.text)}</td></tr>`;
      })
      .join('');
    $('.hpr-pots').innerHTML = done
      ? entry.pots
          .map(
            (
              p,
              i,
            ) => `<div><strong>${i ? '边池 ' + i : entry.pots.length > 1 ? '主池' : '底池'} ${p.amount}</strong>
      ${esc(p.winners.map((j) => entry.players[j].name).join('、'))} · ${esc(p.label)}</div>`,
          )
          .join('')
      : `<div class="hpr-hint">第 ${entry.number} 手 · ${entry.players.length} 人入局 · ${labels[f.phase]}</div>`;
    if (done) stop();
  }
  function seek(at) {
    stop();
    paint(at);
  }
  function toggle() {
    if (playing) return stop();
    if (current === frames.length - 1) paint(0);
    const btn = $('.hpr-play');
    btn.textContent = '暂停';
    btn.setAttribute('aria-pressed', 'true');
    function advance() {
      if (!active() || document.hidden) return stop();
      paint(current + 1);
      if (playing) playing = setTimeout(advance, 1170);
    }
    playing = setTimeout(advance, 850);
  }
  return { open, changes, dismiss, receive, stop };
})();
