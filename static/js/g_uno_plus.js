/* UNO · 星轨牌桌. Original compass card faces. The server decides all moves. */
(() => {
  'use strict';
  const H = window.Hub,
    esc = H.esc;
  const tones = {
    R: ['红', '#ff8871', '#ff5146', '#c62243', 'M12 1 22 12 12 23 2 12Z'],
    Y: ['黄', '#ffe685', '#ffbf23', '#f98710', 'M12 1 15 8 23 9 17 15 19 23 12 19 5 23 7 15 1 9 9 8Z'],
    G: ['绿', '#86f7ba', '#1ec388', '#04856f', 'M12 2 23 21H1Z'],
    B: ['蓝', '#8cdcff', '#398cff', '#2855cd', 'M12 2a10 10 0 1 0 .01 0Z'],
    W: ['彩', '#dfc1ff', '#403664', '#13192f', 'M12 0 15 9 24 12 15 15 12 24 9 15 0 12 9 9Z'],
  };
  const colors = ['R', 'Y', 'G', 'B'],
    names = { skip: '跳过', rev: '反转', wild: '换色', '+2': '加二', '+4': '换色加四' };
  const icons = {
    dir: 'M20 11a8 8 0 1 0-2.5 7M20 5v6h-6',
    book: 'M12 6c-3-2-7-2-10-1v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14',
    cards: 'm4 18-2-11 7-2m2-2 10 2-3 16-10-2z',
    next: 'm8 6 6 6-6 6m10-13v14',
    cross: 'm6 6 12 12M18 6 6 18',
    plus: 'M12 4v16M4 12h16',
    bell: 'M3 10v4h3l12 5V5L6 10H3Zm4 5 2 5h3l-1-4m10-6v4',
    win: 'M7 3h10v6a5 5 0 0 1-10 0V3ZM7 5H2q0 7 6 7m9-7h5q0 7-6 7m-4 2v6m-4 1h8',
    sort: 'M4 7h16l-4-4m4 14H4l4 4',
  };
  const icon = (v) =>
    `<svg aria-hidden="true" class="unp-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linejoin="round" stroke-linecap="round"><path d="${icons[v]}"/></svg>`;
  const suit = (c) =>
    `<svg aria-hidden="true" class="unp-icon" viewBox="0 0 24 24" fill="currentColor"><path d="${tones[c][4]}"/></svg>`;
  function glyph(v) {
    if (v === 'skip')
      return '<circle r="22" fill="none" stroke="currentColor" stroke-width="9"/><path d="m-16 16 32-32" stroke="currentColor" stroke-width="8"/>';
    if (v === 'rev')
      return '<path fill="currentColor" d="M-24 0q0-17 16-17h10v-10l19 14L2 1v-9h-10q-8 0-16 8Zm48 0q0 17-16 17H-2v10l-19-14L-2-1v9H8q8 0 16-8Z"/>';
    if (v === 'wild')
      return `<g stroke="#fff" stroke-width="2.6" stroke-linejoin="round">${colors.map((c, i) => `<path d="M0-27 23-9 0 0Z" transform="rotate(${i * 90})" fill="${tones[c][1]}"/>`).join('')}</g>`;
    return `<text x="0" y="1" dy=".34em" fill="currentColor" font-size="${v[0] === '+' ? 47 : 66}" font-family="Arial Black, Arial, sans-serif" font-weight="1000" letter-spacing="-2" text-anchor="middle" stroke="currentColor" stroke-width="1">${esc(v)}</text>${['6', '9'].includes(v) ? '<path d="M-15 30h30" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>' : ''}`;
  }
  const compass = `<g stroke="#f6edd9" stroke-width="1.6" stroke-linejoin="round">${colors.map((c, i) => `<g transform="rotate(${i * 90})"><path fill="${tones[c][2]}" d="M0-38 10-10 0 0-10-10Z"/><path fill="${tones[c][1]}" stroke="none" d="M0-34 9-10 0-1Z"/></g>`).join('')}<circle r="5" fill="#fff5d6"/></g>`;
  const back = `<svg viewBox="0 0 100 144" aria-hidden="true"><rect x="5" y="5" width="90" height="134" rx="9" fill="none" stroke="#efd6a4" stroke-width="1.2"/>
    <g transform="translate(50 72)" fill="none" stroke="#dec79a">
    <path d="m-41 0 41-63 41 63-41 63z" opacity=".5"/><circle r="31"/><circle r="26" stroke-dasharray="1 3.5"/>
    <path d="m-34-49 68 98m-68 0 68-98" opacity=".58"/>${compass}
    <path d="M0-55v9m0 92v9" stroke-width="2"/></g>
    ${[0, 180].map((a) => `<path d="m20 12 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" transform="rotate(${a} 50 72)" fill="#f4deae"/>`).join('')}</svg>`;
  const label = (c) => (c.c === 'W' ? '' : tones[c.c][0] + '色 ') + (names[c.v] || c.v);
  function face(card) {
    const { v, c } = card,
      [, light, base, deep] = tones[c];
    const corner = `<g transform="translate(16 17) scale(.4)">${glyph(v)}</g><path d="${tones[c][4]}" transform="translate(10 32) scale(.5)" fill="currentColor"/>`;
    const beams = Array.from(
      { length: 12 },
      (_, i) =>
        `<path transform="rotate(${i * 30 + 5})" d="m0 13-9 80 19 0Z" fill="${c === 'W' ? tones[colors[Math.floor(i / 3)]][2] : '#fff'}"/>`,
    ).join('');
    return `<span class="unp-face unp-${c}" style="--light:${light};--base:${base};--deep:${deep}"><svg aria-hidden="true" viewBox="0 0 100 144">
      <g class="unp-center" transform="translate(50 72)"><g opacity="${c === 'W' ? '.64' : '.088'}">${beams}</g>
      <circle r="36" fill="${deep}" fill-opacity="${c === 'W' ? '.9' : '.23'}" stroke="#fff" stroke-opacity=".55" stroke-width="1.3"/>
      <g transform="translate(0 3.5) skewX(-7)" color="#11132e" opacity=".35">${glyph(v)}</g><g transform="skewX(-7)">${glyph(v)}</g></g>
      ${corner}<g transform="rotate(180 50 72)">${corner}</g></svg></span>`;
  }

  let quietSnapshot = false,
    readyOnly = false,
    byRank = false,
    pending = null,
    modal = null,
    last = null,
    resize,
    stage;
  let updateViewport,
    layoutFrame = 0;
  function detach() {
    resize?.disconnect();
    resize = null;
    cancelAnimationFrame(layoutFrame);
    layoutFrame = 0;
    if (updateViewport) window.removeEventListener('resize', updateViewport);
    updateViewport = null;
  }
  let chosen = null,
    closePeek = null,
    careful = TableKit.load('uno-confirm');
  const btn = (act, text, cls = '') =>
    `<button type="button" class="unp-btn ${cls}" data-u="${act}">${text}</button>`;
  const callButton = () => btn('call_uno', icon('bell') + '喊 UNO！', 'unp-shout');
  function options(g, host) {
    const group = (key, label, items) =>
      `<div><b>${label}</b><span>${items.map(([n, str]) => `<button type="button" ${host ? '' : 'disabled'} data-u="opt" data-k="${key}" data-val="${n}" aria-pressed="${(+g.options[key] || 0) === n}">${str}</button>`).join('')}</span></div>`;
    return `<div class="unp-options">${group('goal', '赛制', [
      [0, '单局'],
      [250, '250 分'],
      [500, '500 分'],
    ])}
      ${group('challenge', '遇到 +4', [
        [0, '直接摸牌'],
        [1, '允许质疑'],
      ])}
      ${group('stack', '遇到 +2', [
        [0, '直接摸牌'],
        [1, '允许累加'],
      ])}
      ${group('bot', 'AI 风格', [
        [0, '轻松'],
        [1, '对抗'],
      ])}
      <p>${g.options.bot ? '对抗 AI 会留牌、抢回合，轮到它时还会抓漏喊。' : ''}${g.options.goal ? '赢家获得其他人剩牌的分数，先达到目标分获胜。' : ''}${g.options.challenge ? '怀疑上家有原色牌就能质疑，猜错摸 6 张。' : ''}
      ${g.options.stack ? '可再出 +2 把罚牌累加给下家。不能用 +4 接，不接就摸够张数并跳过。' : !g.options.challenge ? '遇到 +2 或 +4，摸牌后跳过本回合。' : ''}</p></div>`;
  }
  function avatar(p) {
    const col = /^#[a-f0-9]{3,8}$/i.test(p.color) ? p.color : '#8af2cd';
    return `<span class="unp-avatar" style="--seat:${col}" aria-hidden="true">${
      p.is_ai
        ? '<svg viewBox="0 0 36 36" fill="#172039"><path d="M16.5 4h3v5h-3z"/><circle cx="18" cy="5" r="2.8"/><rect x="4" y="9" width="28" height="20" rx="9"/><path d="M12 16v4m12-4v4" stroke="var(--seat)" stroke-width="4" stroke-linecap="round"/></svg>'
        : esc([...p.name][0])
    }</span>`;
  }
  const shortName = (p) => (p?.is_ai ? p.name.replace(/\s*AI$/i, '') || p.name : p?.name);
  function seat(p, g, S) {
    const active = p.id === g.cur_pid,
      offline = S.players.find((t) => t.id === p.id)?.connected === false && !p.is_ai;
    const n = Math.min(7, p.count),
      tally = g.options.goal ? `<span>${g.totals[p.id] || 0} 分</span>` : '';
    const cards = Array.from({ length: n }, (_, i) => `<i style="--i:${i - (n - 1) / 2}"></i>`).join('');
    const state = p.catchable
      ? btn('catch_uno', '抓漏喊', 'unp-catch')
      : p.uno && p.count <= 2
        ? '<em>UNO!</em>'
        : p.count === 1
          ? '<em>最后一张</em>'
          : '';
    return `<div class="unp-seat ${active ? 'unp-active' : ''} ${p.count === 1 ? 'unp-last' : ''}" data-pid="${esc(p.id)}" title="${esc(p.name)}">
      ${avatar(p)}<div class="unp-person"><b>${esc(shortName(p))}</b><div><i>${offline ? '离线' : active ? (g.challenge ? '回应中' : '出牌中') : p.is_ai ? 'AI' : '玩家'}</i>${tally}</div></div>
      <div class="unp-backs" role="img" aria-label="${p.count} 张手牌">${cards}<strong>${p.count}</strong></div>${state}</div>`;
  }
  function center(g, S, canDraw) {
    // From the bottom seat, clockwise turns travel up the left edge.
    const n = g.players.length,
      me = g.players.findIndex((p) => p.id === S.you),
      rest = Array.from({ length: n - 1 }, (_, i) => g.players[(me + i + 1) % n]);
    const flank = rest.length === 3 ? 1 : Math.max(0, Math.floor((rest.length - 2) / 2));
    const show = (list) => list.map((p) => seat(p, g, S)).join('');
    const ring = `<svg class="unp-orbit" aria-hidden="true" viewBox="0 0 540 250" fill="none" preserveAspectRatio="none">
      <ellipse cx="270" cy="125" rx="258" ry="114" stroke="currentColor" stroke-width="2" stroke-dasharray="1 9"/>
      ${[0, 180].map((a) => `<g transform="rotate(${a} 270 125)"><path d="M35 112C50 57 153 24 258 24" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M253 15 276 24 253 33Z" fill="currentColor"/></g>`).join('')}</svg>`;
    return `<div class="unp-arena" data-flank="${flank}">
      <div class="unp-north">${show(rest.slice(flank, rest.length - flank))}</div>
      <div class="unp-field"><div class="unp-felt">${ring}</div>
        <div class="unp-west">${show(rest.slice(0, flank).reverse())}</div>
        <div class="unp-piles"><button type="button" class="unp-deck" aria-label="${g.debt ? '接下 ' + g.debt + ' 张' : '从牌堆摸牌'}" data-u="draw" ${canDraw ? '' : 'disabled'}>
          <span class="unp-pile">${back}${canDraw ? '<span class="unp-drawmark">' + icon('plus') + '</span>' : ''}</span>
          <span class="unp-remain">牌堆 · ${g.deck_count}</span></button>
          <div class="unp-lastcard" role="group" aria-label="上张牌 ${label(g.top)}"><div class="unp-top">${face(g.top)}</div>
          <strong>${g.debt ? '累加 +' + g.debt : suit(g.cur_color) + ' ' + tones[g.cur_color][0] + '色'}</strong></div>
        </div>
        <div class="unp-east">${flank ? show(rest.slice(-flank)) : ''}</div>
      </div></div>`;
  }

  function rail(g, S, canDraw, legal) {
    const mine = g.cur_pid === S.you,
      me = g.players.find((p) => p.id === S.you),
      who = g.players.find((p) => p.id === g.cur_pid);
    const call = me?.uno && me.count <= 2,
      count = g.hand.length;
    let hint = mine
      ? g.drawn_card_id
        ? '出新牌或跳过'
        : !legal.size
          ? '无可出牌，请摸牌'
          : legal.size + ' 张可出，点亮牌'
      : '跟' +
        tones[g.cur_color][0] +
        '色' +
        (g.top.c === 'W' ? '或换色' : '或' + (names[g.top.v] || g.top.v));
    let title = mine ? '轮到你' : `等待 ${esc(shortName(who))}`;
    if (g.can_call_uno && count === 1) hint = '快喊 UNO，别被抓！';
    if (g.challenge) hint = mine ? '请回应 +4' : '等待回应 +4';
    if (g.debt)
      hint = mine
        ? legal.size
          ? '可出 +2 继续累加'
          : '接下 ' + g.debt + ' 张并跳过'
        : '当前累计 ' + g.debt + ' 张';
    const select = chosen && g.hand.find((c) => c.id === chosen && legal.has(c.id));
    if (select) {
      title = label(select);
      hint = '点其他牌可重选';
    }
    const canFilter =
      mine && count >= 9 && legal.size > 0 && legal.size < count && !g.drawn_card_id && !g.debt;
    const guide = canFilter
      ? `<button type="button" data-u="filter" class="unp-filter" aria-pressed="${readyOnly}" aria-label="只看可出牌">
      <b>${title}</b><small>${readyOnly ? '看全部 ' + count + ' 张' : '只看可出 ' + legal.size + ' 张'} ${icon('sort')}</small></button>`
      : `<b>${title}</b><small>${hint}</small>`;
    const goal = g.options.goal ? `<small>${g.totals[S.you] || 0} 分</small>` : '';
    const act = g.challenge
      ? ''
      : (g.can_call_uno ? callButton() : '') +
        (select
          ? btn('commit', '确认出牌', 'unp-main')
          : canDraw
            ? btn(
                'draw',
                g.debt ? '摸 ' + g.debt + ' 张' : icon('cards') + '摸一张',
                !legal.size ? 'unp-main' : '',
              )
            : mine && g.drawn_card_id
              ? btn('pass', icon('next') + '跳过')
              : '');
    return `<div class="unp-controls ${mine ? 'unp-myturn' : ''}" data-pid="${esc(S.you)}">
      <div class="unp-you">${me ? avatar(me) : ''}<span>我 · ${count === 1 ? '最后一张' : count + ' 张'}${goal}</span>${call ? '<em>UNO!</em>' : ''}</div>
      <div class="unp-guide" aria-live="polite">${guide}</div>
      <div class="unp-actions">${act}${select ? btn('reset', icon('cross'), 'unp-reset') : btn('sort', icon('sort') + `<span>${byRank ? '按颜色' : '按点数'}</span>`, 'unp-sort')}</div>
    </div>`;
  }
  function result(g, host, S) {
    const goal = g.options.goal,
      champ = g.winner?.id === S.you ? '你' : esc(g.winner?.name),
      continuing = goal && !g.match_over;
    const ranks = goal
      ? [...g.players]
          .sort((a, b) => g.totals[b.id] - g.totals[a.id])
          .map(
            (p) => `<div><b>${esc(p.name)}</b>
      <progress value="${Math.min(goal, g.totals[p.id] || 0)}" max="${goal}"></progress>
      <strong>${g.totals[p.id] || 0} / ${goal}</strong></div>`,
          )
          .join('')
      : '';
    return `<div class="unp-result"><div>${icon('win')}<b>${champ}赢得${goal && g.match_over ? '积分赛' : '本局'}</b><strong> +${goal ? g.points : 10} 分</strong>
      ${btn('print', '保存战报')}
      ${host ? btn('start_game', continuing ? '继续积分赛' : goal ? '再开一场' : '再来一局', 'unp-main') : '<small>等待房主开局</small>'}</div>
      ${goal ? `<div class="unp-ranks">${ranks}</div>` : ''}</div>`;
  }
  function challenge(g) {
    const c = g.challenge,
      src = esc(g.players.find((p) => p.id === c.from)?.name),
      color = tones[c.color];
    return `<div class="unp-question" role="region" aria-label="回应加四">
      <b>${src} 打出了 +4，你认为对方还有<span style="color:${color[1]}">${suit(c.color)}${color[0]}色牌</span>吗？</b>
      <small>质疑成功，上家摸 4 张，你继续出牌。失败，你摸 6 张并跳过。</small>
      <div>${btn('accept_four', '摸 4 张并跳过')}${btn('challenge_four', '质疑 +4', 'unp-main')}</div></div>`;
  }
  function dialog(g) {
    const card = g.hand.find((c) => c.id === pending);
    const wild = card
      ? `<h2>选择下个颜色</h2><p>打出${names[card.v]}后，你还剩这些牌</p><div class="unp-colors">
      ${colors.map((c) => `<button data-u="pick" data-tone="${c}" style="--pick:${tones[c][1]}">${suit(c)} ${tones[c][0]}色 <span>${g.hand.filter((x) => x.c === c).length} 张</span></button>`).join('')}</div>
      ${card.v === '+4' && g.options.challenge && g.hand.some((c) => c.c === g.cur_color) ? '<p>你还有原色牌，被质疑成功会罚摸 4 张。</p>' : ''}
      <div>${g.can_call_uno ? callButton() : ''}${btn('close', '取消换色')}</div>`
      : '';
    const rules = `<h2>牌桌指南</h2>
      <label class="motion-choice"><input type="checkbox" data-careful ${careful ? 'checked' : ''}>普通牌出牌前需确认</label>
      <p>按住手牌可看大图，左右滑动预览，松手不出牌。换色牌要选好颜色才打出。手牌超过 8 张，可点「只看可出」临时收起不能出的牌。</p>
      <p><b>出牌</b>　点亮牌打出同色、同点数或同符号的牌。没有合适的牌就摸一张，只能打出新牌或跳过。</p>
      <p><b>喊 UNO</b>　剩两张就能喊，剩一张没喊被抓罚摸 2 张。</p>
      <p><b>行动牌</b>　跳过让下家停一轮，反转改变方向，双人时等同跳过。${g.options.stack ? '遇到 +2 可以再打 +2，罚牌累加到下家。不能用 +4 接。若上一家出完手牌，直接摸够累计张数后结算。' : '+2 让下家摸 2 张并跳过。'}</p>
      <p><b>换色牌</b>　可指定接下来的颜色。+4 还会让下家摸 4 张并跳过。${g.options.challenge ? '若打出时手中还有原色牌，被质疑成功则自己摸 4 张。质疑失败由下家摸 6 张并跳过。' : ''}</p>
      <p><b>获胜</b>　先出完手牌获胜。${g.options.goal ? `赢家获得其余人剩牌分数，数字牌按点数、行动牌 20 分、换色牌 50 分。先到 ${g.options.goal} 分赢得比赛。` : '单局赢家获得 10 分。'}</p>`;
    return `<dialog class="unp-dialog" aria-label="${card ? '选择下个颜色' : '牌桌指南'}">${btn('close', icon('cross') + '<span>关闭</span>', 'unp-close')}${wild || rules}</dialog>`;
  }
  // Reserve enough of each corner to tap. Fit an extra card by gently
  // tightening the fan before adding a second row. The height budget takes
  // account of the real controls, including wrapped names and safe areas.
  function fanPlan(el, n) {
    const short = matchMedia('(orientation: landscape) and (max-height:540px)').matches;
    const slot = el.offsetWidth;
    const ideal = Math.floor(Math.min(short ? 83 : 108, Math.max(short ? 46 : 52, slot * 0.18)));
    const pitch = short ? 29 : slot < 440 ? 30 : 36;
    const span = slot - (short ? 31 : slot < 440 ? 32 : 52);
    const min = Math.max(short ? 43 : 46, Math.floor(ideal * 0.8));
    const widthFor = (k) =>
      Math.floor(Math.min(ideal, span - pitch * (k - 1), span / (1 + 0.51 * (k - 1))));
    const maxPer = Math.max(3, Math.floor((span - min) / Math.max(pitch, 0.51 * min)) + 1);
    const rows = Math.max(1, Math.ceil(n / maxPer)),
      per = Math.ceil(n / rows);
    el.classList.toggle('unp-many', rows > 1);
    const top = Math.round(el.getBoundingClientRect().top + window.scrollY);
    const available = Math.max(short ? 151 : 168, Math.min(495, innerHeight - top - (short ? 12 : 19)));
    const tight = rows > 1 && available < 230;
    el.classList.toggle('unp-tight', tight);
    el.style.setProperty('--hand-limit', available + 'px');
    const gap = tight ? 9 : 14,
      padding = tight ? 22 : 35;
    const fit =
      rows > 1
        ? Math.floor((available - padding - gap * (rows - 1)) / (rows * (tight ? 1.48 : 1.55)))
        : Infinity;
    const floor = short ? 42 : slot < 440 ? 46 : 56;
    const w = Math.max(floor, Math.min(widthFor(per), fit));
    return { rows, per, w, span, tight };
  }
  function reveal(el, t) {
    if (!t) return;
    const pad = Math.min(26, el.clientHeight / 5),
      b = t.getBoundingClientRect(),
      r = el.getBoundingClientRect();
    if (b.top < r.top + pad || b.bottom > r.bottom - 4)
      el.scrollTop += b.top + b.height / 2 - r.top - r.height / 2 - 4;
  }
  function arrange(g, legal) {
    const el = stage.querySelector('.unp-hand');
    if (!el) return;
    const focused = el.contains(document.activeElement) ? document.activeElement.dataset.face : null;
    const hand = readyOnly ? g.hand.filter((c) => legal.has(c.id)) : g.hand;
    const { rows, per, w, span, tight } = fanPlan(el, hand.length);
    const type = (c) => [...colors, 'W'].indexOf(c.c),
      rank = (c) =>
        ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'rev', '+2', 'wild', '+4'].indexOf(c.v);
    const cards = hand.slice().sort((a, b) => {
      const color = type(a) - type(b),
        num = rank(a) - rank(b);
      return byRank ? num || color : color || num;
    });
    let html = '';
    for (let row = 0; row < rows; row++) {
      const line = cards.slice(row * per, (row + 1) * per);
      if (!line.length) break;
      const step = Math.min(w * 0.85, (span - w) / Math.max(line.length - 1, 1));
      const half = (line.length - 1) / 2,
        curve = Math.min(1, half * 0.3) * (rows === 1 ? 1 : tight ? 0.12 : 0.4);
      html += `<div class="unp-fan ${step < w * 0.64 ? 'unp-compact' : step < w * 0.81 ? 'unp-dense' : ''}" style="--cw:${w}px;--delta:${step - w}px;--curve:${Math.round(w * 0.22 * curve)}px">`;
      for (const [i, c] of line.entries()) {
        const ok = legal.has(c.id),
          drawn = c.id === g.drawn_card_id,
          angle = half ? (i - half) / half : 0;
        const cls = ok
          ? 'unp-lit' + (c.id === chosen ? ' unp-chosen' : '')
          : g.cur_pid && legal.size
            ? 'unp-dim'
            : '';
        html += `<button class="unp-card ${cls}" data-u="play" data-face="${esc(c.id)}" type="button" title="${label(c)}" aria-label="${label(c)}${drawn ? ' 刚摸到' : ''}" ${ok ? '' : 'disabled'}
          style="--tilt:${angle * curve * 10}deg;--lift:${angle * angle}"><span class="unp-flight">${face(c)}${drawn ? '<i>新牌</i>' : ''}</span></button>`;
      }
      html += '</div>';
    }
    el.innerHTML = html;
    const target =
      focused && [...el.querySelectorAll('[data-face]')].find((t) => t.dataset.face === focused);
    if (target) target.focus({ preventScroll: true });
    if (rows > 1)
      reveal(
        el,
        target ||
          el.querySelector('.unp-flight i')?.closest('.unp-card') ||
          el.querySelector('.unp-chosen,.unp-lit'),
      );
    updateKeys(el);
    closePeek?.();
    if (g.phase === 'playing' && !el.hasPreview) {
      el.hasPreview = true;
      closePeek = TableKit.peek(el, '[data-face]', (b) => {
        const c = g.hand.find((c) => c.id === b.dataset.face);
        if (!c) return '';
        return `<div class="unp-preview">${face(c)}</div><b>${label(c)}</b><small>${legal.has(c.id) ? '可以打出' : '暂不能出'}</small>`;
      });
    }
  }
  function updateKeys(el) {
    el.onkeydown = (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
      if (e.key === 'Escape' && chosen) {
        chosen = null;
        refresh();
        return;
      }
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      const cards = [...el.querySelectorAll('[data-face]:enabled')],
        idx = cards.indexOf(e.target);
      if (idx < 0) return;
      e.preventDefault();
      const index =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? cards.length - 1
            : (idx + (e.key === 'ArrowLeft' ? -1 : 1) + cards.length) % cards.length;
      const next = cards[index];
      next.focus({ preventScroll: true });
      reveal(el, next);
      const b = next.getBoundingClientRect();
      if (b.bottom > innerHeight - 8 || b.top < 28) next.scrollIntoView({ block: 'nearest' });
    };
  }
  function history(g) {
    const entries = (g.history || []).slice().reverse();
    RoomUI.open(
      'uno-history',
      '最近出牌',
      `<h3>最近出牌</h3>
      <p class="sheet-note">最新的动作在上方，只显示本局最近十条公开记录。</p>
      <ol>${entries.map((m) => '<li>' + esc(m) + '</li>').join('')}</ol>`,
    );
  }
  function print(g) {
    if (g.phase !== 'ended') return;
    const rows = g.players.map((p, i) => {
      const stats = g.round_stats?.[p.id] || {};
      return {
        name: p.name,
        color: p.color,
        win: g.winner?.id === p.id,
        num: i + 1,
        cells: [stats.played || 0, stats.special || 0, stats.drawn || 0, p.count],
      };
    });
    TableKit.record({
      key: 'uno',
      rows,
      columns: ['出牌', '功能牌', '摸牌', '剩牌'],
      label: g.options.goal ? g.options.goal + ' 分赛' : '单局',
      frame: g.players.length + ' 人对局',
      title: (names) => names[rows.findIndex((p) => p.win)] + ' 率先出完',
      detail:
        (g.options.stack ? '+2 可累加' : '常规 +2') +
        '   ·   ' +
        (g.options.challenge ? '可质疑 +4' : '常规 +4'),
    });
  }
  function coordinates(el) {
    const out = new Map();
    el.querySelectorAll('[data-face],[data-pid]').forEach((t) =>
      out.set(
        t.dataset.face || t.dataset.pid,
        (t.querySelector('.unp-flight') || t).getBoundingClientRect(),
      ),
    );
    return out;
  }
  function motion(el, saved, old, g, S) {
    if (RoomUI.reduced() || !el.animate) return;
    const $ = (s) => el.querySelector(s),
      pile = $('.unp-pile').getBoundingClientRect();
    const travel = (src, node, delay = 0, duration = 275, deal = false) => {
      if (!src || !node) return;
      const r = node.getBoundingClientRect(),
        x = src.left - r.left + (src.width - r.width) / 2,
        y = src.top - r.top + (src.height - r.height) / 2;
      if (Math.abs(x) + Math.abs(y) < 2) return;
      node.animate(
        [
          {
            translate: `${x}px ${y}px`,
            scale: deal ? 0.5 : 1,
            rotate: deal ? '-16deg' : '0deg',
            opacity: deal ? 0.48 : 1,
          },
          { translate: '0px 0px', scale: 1, rotate: '0deg', opacity: 1 },
        ],
        { delay, duration, fill: 'backwards', easing: 'cubic-bezier(.16,.76,.27,1)' },
      );
    };
    const initial = !old || (old.phase === 'ended' && g.phase === 'playing');
    const played = !initial && old.top.id !== g.top.id;
    if (played)
      travel(saved.get(g.top.id) || saved.get(old.cur_pid), $('.unp-top .unp-face'), 0, 260, true);
    if (!initial && old.direction !== g.direction)
      $('.unp-icon-dir')?.animate([{ rotate: '0deg' }, { rotate: `${360 * g.direction}deg` }], {
        duration: 500,
      });
    if (!initial && old.cur_pid !== g.cur_pid)
      $('.unp-active .unp-avatar,.unp-myturn .unp-avatar')?.animate(
        [{ scale: 0.86 }, { scale: 1.15 }, { scale: 1 }],
        { duration: 410 },
      );
    if (!initial && old.last_msg !== g.last_msg)
      $('.unp-news')?.animate(
        [
          { translate: '0 3px', opacity: 0.5 },
          { translate: '0 0', opacity: 1 },
        ],
        { duration: 230 },
      );
    // Cards in motion must not change the dimensions, scroll offset or hit
    // regions of the player's hand. Draw transfers above the table, keep
    // the actual interactive face in its final slot from the first frame.
    const board = $('.unp-board'),
      area = board.getBoundingClientRect();
    const fan = $('.unp-hand').getBoundingClientRect();
    const cards = [...el.querySelectorAll('.unp-card')].map((t) => {
      const face = t.querySelector('.unp-flight');
      return { face, src: initial ? null : saved.get(t.dataset.face), dest: face.getBoundingClientRect() };
    });
    let delay = 0;
    for (const { face, src, dest } of cards) {
      if (dest.bottom < fan.top || dest.top > fan.bottom) continue;
      if (src) {
        if (Math.abs(src.left - dest.left) < 10 && Math.abs(src.top - dest.top) < 24) continue;
        face.animate(
          [
            { opacity: 0.65, scale: 0.94 },
            { opacity: 1, scale: 1 },
          ],
          { duration: 165, easing: 'ease-out' },
        );
        continue;
      }
      const floating = document.createElement('span');
      floating.className = 'unp-dealing';
      floating.setAttribute('aria-hidden', 'true');
      Object.assign(floating.style, {
        left: dest.left + dest.width / 2 - area.left + 'px',
        top: dest.top + dest.height / 2 - area.top + 'px',
        width: face.offsetWidth + 'px',
        height: face.offsetHeight + 'px',
      });
      floating.innerHTML = back;
      board.append(floating);
      const x = pile.left + pile.width / 2 - dest.left - dest.width / 2;
      const y = pile.top + pile.height / 2 - dest.top - dest.height / 2;
      const animation = floating.animate(
        [
          { transform: `translate(${x}px,${y}px) rotate(-13deg) scale(.74)`, opacity: 0 },
          { opacity: 0.95, offset: 0.26 },
          { opacity: 0.9, offset: 0.72 },
          { transform: 'translate(0,0) rotate(3deg) scale(1)', opacity: 0 },
        ],
        { duration: 285, delay, easing: 'cubic-bezier(.18,.68,.23,1)', fill: 'both' },
      );
      animation.onfinish = animation.oncancel = () => floating.remove();
      face.animate(
        [
          { scale: '.92 1', opacity: 0.45 },
          { scale: '1 1', opacity: 1 },
        ],
        { delay: delay + 115, duration: 190, fill: 'backwards', easing: 'ease-out' },
      );
      delay = Math.min(delay + 40, 320);
    }
    if (initial) return;
    for (const p of g.players) {
      const prev = old.players.find((a) => a.id === p.id),
        delta = p.count - prev?.count;
      if (!delta || delta < 0 || p.id === S.you) continue;
      const node = [...el.querySelectorAll('.unp-seat')].find((t) => t.dataset.pid === p.id);
      if (!node) continue;
      const marker = node.querySelector('.unp-backs');
      travel(pile, marker, played ? 150 : 0, 300, true);
      node
        .querySelector('strong')
        .animate([{ scale: 1.6, background: '#ac334f' }, { scale: 1 }], { delay: 200, duration: 610 });
    }
  }

  function unoSound(old, g) {
    if (!old || g.phase !== 'playing') return;
    if (old.phase !== 'playing') return H.sfx('deal');
    if (old.top.id !== g.top.id) {
      // Penalty cards can also increase a hand in this update. Never count
      // the same play twice or use another player's face-down cards.
      const special = {
        rev: 'flip',
        skip: 'fold',
        wild: 'magic',
        '+2': 'draw',
        '+4': g.challenge ? 'turn' : 'draw',
      };
      return H.sfx(special[g.top.v] || 'card');
    }
    for (const p of g.players) {
      const was = old.players.find((x) => x.id === p.id);
      if (!was) continue;
      if (p.count > was.count) return H.sfx('draw');
      if (!was.uno && p.uno) return H.sfx('turn');
    }
    if (g.cur_pid !== old.cur_pid) H.sfx('check');
  }

  function syncDialog(g) {
    const prev = stage.querySelector('.unp-dialog');
    if (prev) {
      prev.close();
      prev.remove();
    }
    if (!modal) return;
    stage.querySelector('.unp-board').insertAdjacentHTML('beforeend', dialog(g));
    const d = stage.querySelector('.unp-dialog');
    const check = d.querySelector('[data-careful]');
    if (check)
      check.onchange = () => {
        careful = check.checked;
        TableKit.save('uno-confirm', careful);
        chosen = null;
      };
    d.oncancel = (e) => {
      e.preventDefault();
      dismiss();
    };
    d.showModal();
    (d.querySelector('[data-u="pick"]') || d.querySelector('[data-u="close"]')).focus({
      preventScroll: true,
    });
  }
  function dismiss() {
    const restore =
      [...stage.querySelectorAll('[data-face]')].find((b) => b.dataset.face === pending) ||
      stage.querySelector('[data-u="help"]');
    pending = modal = null;
    stage.querySelector('.unp-dialog')?.close();
    stage.querySelector('.unp-dialog')?.remove();
    restore?.focus({ preventScroll: true });
    if (!careful && stage.querySelector('.unp-chosen')) refresh();
  }
  function interaction(e) {
    const b = e.target.closest('[data-u]'),
      g = last;
    if (!g || !b || b.disabled) return;
    const { u, face: id, tone, k, val } = b.dataset;
    if (u === 'close') return dismiss();
    if (u === 'help') {
      modal = 'help';
      return syncDialog(g);
    }
    if (u === 'history') return history(g);
    if (u === 'print') return print(g);
    if (u === 'reset') {
      chosen = null;
      refresh();
      return;
    }
    if (u === 'sort' || u === 'filter') {
      if (u === 'sort') byRank = !byRank;
      else readyOnly = !readyOnly;
      refresh();
      if (!e.detail) stage.querySelector('[data-u="' + u + '"]')?.focus({ preventScroll: true });
      return;
    }
    if (u === 'opt') return H.sendAction('set_options', { [k]: +val });
    let act = u,
      data = {};
    if (u === 'commit') {
      if (!chosen || !g.playable_ids.includes(chosen)) return;
      act = 'play';
      data.card_id = chosen;
      chosen = null;
    }
    if (u === 'play') {
      if (!g.playable_ids.includes(id)) return;
      if (g.hand.find((c) => c.id === id)?.c === 'W') {
        pending = id;
        modal = 'color';
        H.sfx('select');
        return syncDialog(g);
      }
      if (careful) {
        chosen = chosen === id ? null : id;
        H.sfx('select');
        refresh();
        if (!e.detail && chosen) stage.querySelector('[data-u=commit]')?.focus();
        return;
      }
      data.card_id = id;
    }
    if (u === 'pick') {
      if (!pending || !g.playable_ids.includes(pending)) return dismiss();
      act = 'play';
      data = { card_id: pending, color: tone };
      dismiss();
    }
    if (u === 'catch_uno') data.target = b.closest('.unp-seat').dataset.pid;
    H.sendAction(act, act === 'start_game' ? {} : { ...data, round_id: g.round_id, step: g.step });
  }
  function refresh() {
    const s = H.getState();
    if (stage && s?.game_id === 'uno') api.render(stage, s, s.you === s.host_id);
  }
  function cleanup() {
    detach();
    closePeek?.();
    closePeek = chosen = null;
    pending = modal = last = stage = null;
    byRank = readyOnly = quietSnapshot = false;
  }
  const api = (window.GameRenderers.uno = {
    cleanup,
    onReconnect() {
      quietSnapshot = true;
    },
    render(el, S, host) {
      stage = el;
      const g = S.game,
        old = last;
      closePeek?.();
      closePeek = null;
      const sameStep = old?.round_id === g.round_id && old?.step === g.step && old?.phase === g.phase;
      if (!sameStep || !g.playable_ids?.includes(chosen)) chosen = null;
      if (!sameStep || !g.playable_ids?.length || g.playable_ids.length === g.hand.length)
        readyOnly = false;
      if (!sameStep && pending) pending = modal = null;
      last = g;
      const silent = quietSnapshot;
      if (!silent) unoSound(old, g);
      quietSnapshot = false;
      detach();
      if (g.phase === 'lobby') {
        modal = pending = null;
        el.innerHTML = H.renderLobbyPanel(
          'UNO',
          '跟颜色或牌面，万能牌可换色。剩两张时就能喊 UNO，漏喊被抓会罚摸两张。',
          options(g, host),
          host,
          S,
        );
        el.querySelector('.unp-options').onclick = interaction;
        return;
      }
      const ended = g.phase === 'ended',
        legal = new Set(g.playable_ids),
        mine = g.cur_pid === S.you,
        canDraw = mine && !g.challenge && !g.drawn_card_id;
      if (ended || (pending && !legal.has(pending))) pending = modal = null;
      const session = old?.top && el.querySelector('.unp-board') ? old : null;
      const saved = coordinates(el);
      const prev = el.querySelector('.unp-hand');
      const scroll = prev?.scrollTop || 0;
      const focus = prev?.contains(document.activeElement) ? document.activeElement.dataset.face : null;
      el.innerHTML = `<section class="unp-board ${g.direction === 1 ? '' : 'unp-reverse'}" style="--tone:${tones[g.cur_color][1]}">
        <header class="unp-meta"><span>${icon('win')}${g.options.goal ? g.options.goal + ' 分赛' : '单局'}${g.options.challenge ? ' · 可质疑' : ''}</span>
          <span class="unp-flow"><i class="unp-icon-dir">${icon('dir')}</i>${g.direction === 1 ? '顺时针' : '逆时针'}</span>
          <div class="unp-nav">${btn('history', Lounge.icon('time'), 'unp-history')}${btn('help', icon('book') + '玩法', 'unp-help')}</div></header>
        ${ended ? result(g, host, S) : ''}
        ${center(g, S, canDraw)}
        <div class="unp-news" role="status">${esc(g.last_msg)}</div>
        ${g.challenge?.to === S.you ? challenge(g) : ''}
        ${ended ? '' : rail(g, S, canDraw, legal)}
        <div class="unp-hand" role="group" aria-label="我的手牌"></div></section>`;
      const board = el.querySelector('.unp-board');
      board.querySelector('.unp-history').setAttribute('aria-label', '最近出牌');
      board.querySelector('.unp-reset')?.setAttribute('aria-label', '取消选牌');
      board.onclick = interaction;
      arrange(g, legal);
      const sort = board.querySelector('[data-u="sort"]');
      if (sort) sort.title = sort.ariaLabel = byRank ? '按颜色排序' : '按点数排序';
      if (modal) syncDialog(g);
      const hand = el.querySelector('.unp-hand');
      if (session && sameStep) {
        if (prev?.dataset.filter === String(readyOnly)) hand.scrollTop = scroll;
        const target =
          focus && [...hand.querySelectorAll('[data-face]')].find((t) => t.dataset.face === focus);
        if (target?.matches(':enabled')) target.focus({ preventScroll: true });
        reveal(hand, target || hand.querySelector('.unp-chosen'));
      }
      hand.dataset.filter = String(readyOnly);
      if (!silent) motion(el, saved, session, g, S);
      const dimensions = () => [hand.offsetWidth, innerHeight, innerWidth].join(',');
      let size = dimensions();
      const adapt = () => {
        if (stage === el && hand.isConnected && dimensions() !== size) {
          size = dimensions();
          arrange(g, legal);
        }
      };
      updateViewport = () => {
        if (!layoutFrame && dimensions() !== size)
          layoutFrame = requestAnimationFrame(() => {
            layoutFrame = 0;
            adapt();
          });
      };
      resize = new ResizeObserver(updateViewport);
      window.addEventListener('resize', updateViewport);
      resize.observe(hand);
    },
  });
})();
