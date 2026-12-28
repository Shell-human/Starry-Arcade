/* A private view of this seat. Loaded only on request. Each exported image
 * uses the same local atlas as the hall. Never copy the stage or the chat. */
window.showMyRounds = (() => {
  'use strict';
  const { art, icon, name, coverSource } = Lounge;
  const badges = {
    win: ['获胜', 'sun'],
    team: ['团队获胜', 'sun'],
    clear: ['通关', 'mint'],
    joint: ['合作达成', 'mint'],
    lead: ['并列第一', 'sun'],
    ahead: ['领先', 'sun'],
    limit: ['超时', 'steel'],
    tie: ['平局', 'lilac'],
    assisted: ['辅助局', 'lilac'],
    done: ['已完成', 'steel'],
  };
  const colors = { sun: '#ffe49d', mint: '#8ef6d9', lilac: '#e0caff', steel: '#c6d6f1' };
  const two = (n) => String(n).padStart(2, '0');
  const lengthText = (seconds) =>
    seconds === 0
      ? '不足 1 秒'
      : seconds < 60
        ? seconds + ' 秒'
        : seconds < 3600
          ? Math.floor(seconds / 60) + ' 分 ' + two(seconds % 60) + ' 秒'
          : Math.floor(seconds / 3600) + ' 时 ' + two(Math.floor((seconds % 3600) / 60)) + ' 分';
  const countPeople = (n) => (n === 1 ? '单人' : n + ' 人');
  const overview = (rows) => ({
    games: new Set(rows.map((r) => r.key)).size,
    span: lengthText(rows.reduce((v, r) => v + r.seconds, 0)),
  });

  let active;
  function close() {
    clearTimeout(active?.timer);
    active = null;
  }
  function current(m) {
    return !!m && m === active && m.panel.isConnected;
  }
  const request = (m) => {
    if (!current(m)) return;
    const fail = () => {
      if (!current(m)) return;
      m.waiting = false;
      const hint = m.host.querySelector('[data-rounds-status]');
      if (hint)
        hint.innerHTML =
          '还没收到记录 <button type="button" class="sm sec" data-rounds-again>重新读取</button>';
    };
    m.waiting = true;
    clearTimeout(m.timer);
    if (!Hub.requestRounds()) {
      fail();
      return;
    }
    m.timer = setTimeout(fail, 3800);
  };
  function start(panel) {
    close();
    const host = panel.querySelector('[data-records]');
    const m = (active = { panel, host, filter: '', all: [], n: -1, seq: 0, timer: null, waiting: false });
    host.innerHTML =
      '<h3>我的对局</h3><p role="status" class="sheet-note" data-rounds-status>正在读取房间记录…</p>';
    host.onclick = (e) => {
      if (e.target.closest('[data-rounds-again]')) request(m);
      if (e.target.closest('[data-rounds-share]')) save(m);
      if (e.target.closest('[data-rounds-back]')) {
        render(m);
        m.panel.focus({ preventScroll: true });
      }
    };
    host.onchange = (e) => {
      if (!e.target.matches('[data-rounds-game]')) return;
      m.filter = e.target.value;
      m.seq++;
      render(m);
      m.host.querySelector('[data-rounds-game]')?.focus({ preventScroll: true });
    };
    request(m);
  }
  function refresh(n) {
    const m = active;
    if (current(m) && m.n >= 0 && n > m.n && !m.waiting) {
      const status = m.host.querySelector('[data-rounds-status]');
      if (status)
        status.innerHTML =
          '<button type="button" class="sm sec" data-rounds-again>有新对局 · 点击更新</button>';
    }
  }
  function receive(message) {
    const m = active;
    if (!current(m) || !m.waiting || message.n < m.n) return;
    clearTimeout(m.timer);
    m.waiting = false;
    m.n = message.n;
    m.limit = message.limit;
    m.seq++;
    m.all = message.rows
      .map(([key, badge, seconds, people], i) => ({ key, badge, seconds, people, i: m.n - i }))
      .filter((row) => name(row.key) && Object.hasOwn(badges, row.badge));
    if (!m.all.some((row) => row.key === m.filter)) m.filter = '';
    render(m);
  }
  const filtered = (m) => (m.filter ? m.all.filter((r) => m.filter === r.key) : m.all);
  function render(m) {
    if (!m.all.length) {
      m.host.innerHTML = `<h3>我的对局</h3>
       <div class="rounds-empty">${art(Lounge.keyFor(Hub.getState()))}
       <strong>还没有结算的对局</strong>
       <p>玩完第一局后，回到这里看看吧。<br>在同一房间换游戏，之前的记录还在。</p></div>
       <p class="sheet-note" role="status" data-rounds-status></p>`;
      return;
    }
    const rows = filtered(m),
      { games, span } = overview(rows),
      keys = [...new Set(m.all.map((r) => r.key))];
    const intro =
      m.n > m.limit ? `本房共 ${m.n} 局 · 仅保留最近 ${m.limit} 局` : '仅保留在当前房间，释放座位后清空';
    const select =
      keys.length > 1
        ? `<select data-rounds-game aria-label="按游戏筛选"><option value="">全部游戏</option>${keys
            .map(
              (k) =>
                `<option value="${Hub.esc(k)}" ${k === m.filter ? 'selected' : ''}>${Hub.esc(name(k))}</option>`,
            )
            .join('')}</select>`
        : '';
    m.host.innerHTML = `<div class="rounds-head"><h3>我的对局</h3><div class="rounds-reel" aria-hidden="true">${keys
      .slice(0, 3)
      .reverse()
      .map((k) => art(k))
      .join('')}</div>
     <p><strong>${rows.length} 局</strong> <span>·</span> ${games} 款 <span>·</span> ${span}</p></div>
     <div class="rounds-toolbar">${select}
       <button type="button" class="teal" data-rounds-share>${icon('ticket')} 生成纪念票</button></div>
     <p role="status" class="sheet-note" data-rounds-status></p>
     <ol class="rounds-list" aria-label="最近对局" tabindex="0">${rows
       .map((r) => {
         const [label, tone] = badges[r.badge];
         return `<li><span class="rounds-num" aria-label="第 ${r.i} 局">${two(r.i)}</span>${art(r.key)}
         <div><b>${Hub.esc(name(r.key))}</b><small>${countPeople(r.people)} · ${lengthText(r.seconds)}</small></div>
         <span class="rounds-flag" style="--flag:${colors[tone]}">${label}</span></li>`;
       })
       .join('')}</ol>
     <p class="sheet-note rounds-note">${intro}。时长含暂停，人数不含电脑。德州每手单独记录。</p>`;
  }
  function atlas(url) {
    return new Promise((resolve) => {
      const image = new Image();
      const timer = setTimeout(() => resolve(null), 7500);
      image.onload = () => {
        clearTimeout(timer);
        resolve(image);
      };
      image.onerror = () => {
        clearTimeout(timer);
        resolve(null);
      };
      image.src = url;
    });
  }
  async function print(rows) {
    const { text, block, spark, dot } = HallPrints;
    const { games, span } = overview(rows);
    const sheets = new Map();
    await Promise.all(
      [...new Set(rows.map((r) => coverSource(r.key).url))].map(async (url) =>
        sheets.set(url, await atlas(url)),
      ),
    );
    const cv = document.createElement('canvas');
    const extra = Math.max(0, 5 - rows.length) * 65;
    const h = 434 + rows.length * 117 + extra + 158;
    cv.width = 1080;
    cv.height = h;
    const c = cv.getContext('2d', { alpha: false });
    c.imageSmoothingQuality = 'high';
    const bg = c.createLinearGradient(62, 0, 480, h);
    bg.addColorStop(0, '#162556');
    bg.addColorStop(0.53, '#182449');
    bg.addColorStop(1, '#0a2139');
    c.fillStyle = bg;
    c.fillRect(0, 0, 1080, h);
    const header = c.createLinearGradient(64, 58, 982, 388 + extra);
    header.addColorStop(0, '#143655');
    header.addColorStop(0.66, '#31537b');
    header.addColorStop(1, '#5f6294');
    block(c, 53, 49, 974, h - 103, 40, '#f3eee2');
    block(c, 53, 49, 974, 330 + extra, 40, header);
    c.save();
    c.beginPath();
    c.roundRect(53, 49, 974, 330 + extra, 40);
    c.clip();
    for (let i = 1; i <= 125; i++)
      dot(c, (i * 167.83) % 1080, (i * i * 17.32) % (400 + extra), 0.9 + (i % 3) * 0.53, '#fff3d884');
    c.save();
    c.translate(863, 213 + extra * 0.5);
    c.rotate(-0.33);
    for (let i = 1; i <= 5; i++) {
      c.beginPath();
      c.ellipse(0, 0, 146 + i * 40, 29 + i * 21, 0, 0, Math.PI * 2);
      c.strokeStyle = '#ffefb842';
      c.lineWidth = 2;
      c.stroke();
    }
    c.restore();
    spark(c, 118, 116, 21, '#77f8d8');
    spark(c, 622, 95, 9, '#ffed9d');
    spark(c, 959, 125, 11, '#f6fafc');
    spark(c, 691, 282 + extra * 0.32, 10, '#fac494');
    text(c, '星夜游戏厅', 155, 118, 35, 800, '#daf4ff');
    text(c, '我的对局', 93, 216 + extra * 0.14, 77, 900, '#fff6de');
    text(
      c,
      `${rows.length} 局   /   ${games} 款   /   ${span}`,
      99,
      317 + extra * 0.22,
      34,
      650,
      '#b2ffee',
      'left',
      586,
    );
    const tile = (key, x, y, k) => {
      const source = coverSource(key),
        image = sheets.get(source.url);
      if (!image) {
        spark(c, x + k * 0.5, y + k * 0.5, k * 0.27, '#4aa99f');
        return;
      }
      const size = image.naturalWidth / source.columns;
      c.save();
      c.beginPath();
      c.roundRect(x, y, k, k, k * 0.23);
      c.clip();
      c.fillStyle = '#122342';
      c.fillRect(x, y, k, k);
      c.drawImage(image, size * source.x + 2, size * source.y + 2, size - 4, size - 4, x, y, k, k);
      c.restore();
    };
    c.save();
    c.translate(857, 208 + extra * 0.45);
    c.rotate(0.134);
    const large = 198 + extra * 0.13;
    block(c, -large * 0.5 - 8, -large * 0.5 - 8, large + 16, large + 16, large * 0.24, '#a4f6dd');
    tile(rows[0].key, -large / 2, -large / 2, large);
    c.restore();
    if (extra > 0) {
      const top = 347 + extra * 0.41;
      for (let i = 0; i < 14; i++)
        spark(c, 113 + i * 42, top + 13 * Math.sin(i * 0.85), i % 3 === 0 ? 11 : 5, '#a1f7dd');
    }
    c.restore();
    const rule = (y) => {
      c.save();
      c.beginPath();
      c.setLineDash([11, 10]);
      c.moveTo(98, y);
      c.lineTo(985, y);
      c.strokeStyle = '#7890a999';
      c.lineWidth = 2;
      c.stroke();
      dot(c, 53, y, 24, '#16264a');
      dot(c, 1027, y, 24, '#17274b');
      c.restore();
    };
    rule(405 + extra);
    for (const [i, row] of rows.entries()) {
      const y = 483 + extra + i * 117;
      const [label, tone] = badges[row.badge];
      const ink = { sun: '#7c481d', mint: '#076354', lilac: '#5b4499', steel: '#3c5168' }[tone];
      const tint = { sun: '#ffe1a3', mint: '#b9ecda', lilac: '#ded8fa', steel: '#dce4eb' }[tone];
      if (i > 0) {
        block(c, 101, y - 58, 878, 2, 0, '#29344e27');
      }
      text(c, two(row.i), 133, y, 28, 800, '#53667b', 'center', 78);
      tile(row.key, 195, y - 39, 78);
      text(c, name(row.key), 299, y, ArcadeLang.en ? 29 : 37, 800, '#172d4c', 'left', 292);
      text(c, ArcadeLang.t(lengthText(row.seconds),''), 769, y, 28, 650, '#425670', 'right', 164);
      block(c, 797, y - 31, 176, 62, 31, tint);
      text(c, ArcadeLang.t(label,''), 885, y, ArcadeLang.en ? 25 : 30, 800, ink, 'center', 164);
    }
    rule(h - 149);
    text(c, '星夜游戏厅', 100, h - 103, 29, 800, '#274363');
    text(c, '对局纪念票', 978, h - 103, 29, 650, '#465a73', 'right');
    for (let j = 0; j < 26; j++)
      block(c, 355 + j * 14, h - 116, 2 + ((j * j + rows.length * 7) % 7), 32, 1, '#183052');
    return cv.toDataURL('image/png');
  }
  async function save(m) {
    if (!current(m)) return;
    const task = ++m.seq;
    const button = m.host.querySelector('[data-rounds-share]');
    button.disabled = true;
    button.textContent = '正在绘制…';
    try {
      const data = await print(filtered(m));
      if (!current(m) || task !== m.seq) return;
      m.host.innerHTML = `<h3>对局纪念票</h3><div class="rounds-preview"><img alt="我的对局纪念票">
       <div><p class="sheet-note">图片在本机绘制，不含昵称、房间号或聊天。手机可长按保存。</p>
       <a class="save-print" download="${ArcadeLang.en?'Starry-rounds.png':'星夜-对局纪念票.png'}">保存图片</a>
       <button type="button" class="sec" data-rounds-back>返回记录</button><p class="sheet-note" role="status" data-rounds-status></p></div></div>`;
      m.host.querySelector('img').src = m.host.querySelector('a').href = data;
      m.panel.scrollTop = 0;
      m.host.querySelector('a').focus({ preventScroll: true });
    } catch {
      if (current(m) && task === m.seq) {
        button.disabled = false;
        button.textContent = '重新生成';
        m.host.querySelector('[data-rounds-status]').textContent = '本机生成图片失败，可以再试一次。';
      }
    }
  }
  return Object.assign(start, { receive, refresh, close });
})();
