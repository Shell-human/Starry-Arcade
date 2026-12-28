/* Cold-profile regression. Each entry starts with an independent browser
 * context and a private loopback room. Never write seat details to reports. */
'use strict';
const pw = require('playwright-core'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const HOST = process.env.HOST || 'http://127.0.0.1:15929';
assert.equal(new URL(HOST).hostname, '127.0.0.1');
const engine = process.env.BROWSER || 'chromium';
const output = process.env.OUT || 'qa-results/walk-' + engine;
const sizes = (process.env.SIZES || '390x844,1366x890').split(',').map((s) => s.split('x').map(Number));
const once = process.argv.slice(2),
  report = [],
  failures = [];
const audit = !!process.env.AUDIT;
const wait = (n) => new Promise((r) => setTimeout(r, n));
const delay = Number(process.env.LINGER || 420);
const clean = (s) =>
  String(s)
    .split('\n')[0]
    .replace(/(?:https?|wss?):\S+|[a-zA-Z0-9_-]{22,}/g, '…')
    .slice(0, 150);
fs.mkdirSync(output, { recursive: true });
const includeCSS = async (p, links) =>
  p.evaluate(async (list) => {
    const text = await Promise.all(list.map(async (url) => (await fetch('/ui/' + url)).text()));
    window.__extra = text.join('\n');
  }, links);
async function snapshot(p, key, kind) {
  const { width, height } = p.viewportSize();
  const row = await p.evaluate((audit) => {
    const stage = document.querySelector('#game-stage,.pt-wrap');
    if (!stage) throw Error('empty stage');
    const rect = (e) => e.getBoundingClientRect();
    const visible = (e) =>
      e.offsetWidth > 0 && e.offsetHeight > 0 && getComputedStyle(e).visibility !== 'hidden';
    const controls = [
      ...stage.querySelectorAll('button,input,select,textarea,[role=button],a[href]'),
    ].filter(visible);
    const small = [
      ...new Set(
        controls
          .filter((e) => Math.min(e.offsetWidth, e.offsetHeight) < 32)
          .map((e) => (e.classList[0] || e.tagName) + ':' + e.offsetWidth + 'x' + e.offsetHeight),
      ),
    ];
    const crop = (el) => Math.max(0, Math.round(rect(el).right - innerWidth), Math.round(-rect(el).left));
    const sheets = [...document.querySelectorAll('link[rel=stylesheet],style[data-pack]')].map(
      (l) => l.dataset.pack || new URL(l.href).pathname,
    );
    const shown = [...stage.querySelectorAll('canvas')]
      .filter(visible)
      .map((c) => [
        c.classList[0] || c.id,
        c.width,
        c.height,
        Math.round(rect(c).width),
        Math.round(rect(c).height),
      ]);
    let html = stage.innerText.trim();
    const stats = {
      extraWidth: document.documentElement.scrollWidth - innerWidth,
      stageWidth: stage.clientWidth,
      stageTop: Math.round(rect(stage).top),
      stageBottom: Math.round(rect(stage).bottom),
      height: document.documentElement.scrollHeight,
      buttons: controls.length,
      small,
      crop: controls.filter((e) => crop(e) > 2).length,
      canvases: shown,
      loading: !!stage.querySelector('.stage-wait'),
      empty: !stage.children.length,
      unavailable:
        html.match(
          /资源加载中断|资源加载失败|无法加载|浏览器不支持.{0,10}3D|浏览器未开启|没有下载完|未能加载|正在装配赛车|暂不支持.{0,8}WebGL/g,
        ) || [],
      styles: sheets,
    };
    if (audit && window.__extra) {
      // Compare current styles with a fully warm page, ignoring animation clocks.
      const freeze = document.createElement('style');
      freeze.textContent = '*{animation-play-state:paused!important;transition:none!important}';
      document.head.append(freeze);
      const nodes = [stage, ...stage.querySelectorAll('*')].filter(
        (e) => e instanceof HTMLElement && !e.matches('canvas,img,source'),
      );
      const fields = (
        'color backgroundColor borderTopWidth borderTopColor borderRadius fontFamily fontWeight fontSize lineHeight ' +
        'display position maxWidth minHeight gap justifyContent alignItems textAlign width height padding margin whiteSpace overflow touchAction'
      ).split(' ');
      const props = nodes.map((e) => getComputedStyle(e));
      const before = props.map((s) => fields.map((k) => s[k]));
      const add = document.createElement('style');
      add.textContent = window.__extra;
      document.head.append(add);
      const changes = new Set();
      props.forEach((s, i) => {
        const names = fields.filter((k, j) => s[k] !== before[i][j]);
        if (names.length) changes.add(nodes[i].tagName + '.' + nodes[i].className + ' ' + names.join('/'));
      });
      stats.drift = [...changes].slice(0, 10);
      add.remove();
      freeze.remove();
    }
    return stats;
  }, audit);
  if (process.env.A11Y) row.ax = await require('./access.cjs').scan(p);
  if (!process.env.NO_SNAPS)
    await p.screenshot({
      path: `${output}/${key}${kind === 'lobby' ? '-lobby' : ''}-${width}x${height}.jpg`,
      fullPage: true,
      quality: 88,
      timeout: 6500,
    });
  return row;
}
async function testOne(b, g, meta, width, height) {
  const key = g.key,
    touch = Math.min(width, height) < 650 || width < 1000;
  const p = await b.newPage({
    viewport: { width, height },
    isMobile: touch && engine !== 'firefox',
    hasTouch: touch,
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
    reducedMotion: 'no-preference',
  });
  const peers = [],
    errors = [],
    requests = [];
  const tag = key + ' ' + width + 'x' + height;
  const record = { key, width, height, touch, engine, errors };
  p.setDefaultTimeout(7500);
  p.on('pageerror', (e) => errors.push(clean(e.message)));
  let measuring = false;
  p.on('response', (r) => {
    const path = new URL(r.url()).pathname;
    if (r.status() >= 400) errors.push(r.status() + ' ' + clean(path));
    if (measuring && (path.startsWith('/ui/') || path.startsWith('/static/packs/')))
      requests.push({ path, bytes: Number(r.headers()['content-length']) || 0 });
  });
  p.on('dialog', (d) => d.accept());
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === HOST ? r.continue() : r.abort()));
  const hit = (sel) => (touch ? p.tap(sel) : p.click(sel));
  try {
    await p.goto(HOST);
    await p.waitForSelector('#home-name');
    await p.fill('#home-name', touch ? '北风' : '仲夏');
    const scripts = await p.evaluate(() => Object.keys(GameRenderers).filter((n) => !n.startsWith('_')));
    assert.equal(scripts.length, 0, 'game renderer loaded on home');
    measuring = true;
    await hit('[data-game="' + key + '"]');
    await p.waitForSelector(g.client_only ? '.pt-wrap' : '.lobby-hero');
    const warm = await p.evaluate((id) => HallAssets.has(id), g.id);
    assert(warm, 'premature render');
    if (audit) {
      measuring = false;
      const extra = [
        ...new Set(
          Object.values(meta.ui)
            .flat()
            .filter((n) => n.endsWith('.css') && !meta.ui[g.id].includes(n)),
        ),
      ];
      await includeCSS(p, extra);
      measuring = true;
    }
    if (!g.client_only) {
      await p.waitForFunction(() => Hub.getState()?.players[0].connected);
      await p.evaluate(() => scrollTo(0, 0));
      await wait(115);
      record.lobby = await snapshot(p, key, 'lobby');
      const [min, ai, code] = await p.evaluate(() => {
        const s = Hub.getState();
        return [s.min_players, s.supports_ai, s.code];
      });
      for (let i = 1; i < min; i++) {
        if (ai) await p.evaluate(() => Hub.sendAction('add_ai'));
        else {
          const seat = await (
            await fetch(HOST + '/api/v2/join', {
              method: 'POST',
              body: JSON.stringify({
                code,
                name: ['风铃', '时雨', '阿澈', '漫游星球', '小麦', '半夏', '一小碗草莓'][i - 1],
              }),
            })
          ).json();
          assert(seat.player_id, 'join');
          const ws = new WebSocket(
            HOST.replace('http:', 'ws:') +
              '/ws/' +
              code +
              '?pid=' +
              encodeURIComponent(seat.player_id) +
              '&token=' +
              encodeURIComponent(seat.token),
          );
          ws.onerror = () => {};
          peers.push(ws);
        }
        await p.waitForFunction(
          (n) => Hub.getState().players.length === n && Hub.getState().players.every((q) => q.connected),
          i + 1,
        );
      }
      await hit('.launch-btn');
      await p.waitForFunction(() => Hub.getState().game.phase !== 'lobby');
    }
    await wait(
      ['pitparty', 'webracing', 'webtennis', 'websoccer', 'drones', 'billiards'].includes(key)
        ? Math.max(1600, delay)
        : delay,
    );
    record.play = await snapshot(p, key, 'play');
    measuring = false;
    const selected = requests
      .filter((r) => r.path.startsWith('/ui/'))
      .map((o) => o.path.slice(4))
      .sort();
    record.bytes = requests.reduce((n, q) => n + q.bytes, 0);
    record.paths = requests.map((x) => x.path);
    assert.deepEqual(selected, [...meta.ui[g.id]].sort(), 'misdirected bundle request');
    for (const state of [record.lobby, record.play].filter(Boolean)) {
      if (state.extraWidth > 1 || state.loading || state.empty || state.unavailable.length)
        errors.push('incomplete layout');
    }
  } catch (e) {
    errors.push(clean(e.message));
    try {
      await p.screenshot({
        path: `${output}/error-${key}-${width}x${height}.jpg`,
        quality: 75,
        timeout: 2100,
      });
    } catch {}
  } finally {
    try {
      if (await p.evaluate(() => !!window.Hub?.getState())) {
        await p.evaluate(() => {
          if (Hub.getState().game.phase !== 'lobby') Hub.sendAction('back_to_lobby');
        });
        await p.waitForFunction(() => Hub.getState()?.game.phase === 'lobby', null, { timeout: 1900 });
        await p.evaluate(() => Hub.renderHome());
      }
    } catch {}
    for (const ws of peers) ws.close();
    await p.close();
  }
  if (errors.length) failures.push({ tag, errors });
  report.push(record);
  const drift = (record.lobby?.drift?.length || 0) + (record.play?.drift?.length || 0);
  console.log(
    tag,
    record.bytes,
    errors.length ? 'FAIL ' + errors.join(' | ') : 'ok',
    drift ? 'styles ' + drift : '',
  );
  fs.writeFileSync(output + '/report.json', JSON.stringify({ report, failures }, null, 2));
}
(async () => {
  const meta = await (await fetch(HOST + '/api/v2/catalog')).json();
  const entries = meta.games.flatMap((o) =>
    (o.subgames || [o.id]).map((key) => ({ key, id: o.id, client_only: !!o.client_only })),
  );
  const selected = once.length ? once.map((key) => entries.find((o) => o.key === key)) : entries;
  assert(selected.every(Boolean));
  const b = await pw[engine].launch(
    engine === 'chromium'
      ? { channel: 'chrome', args: ['--disable-background-networking', '--enable-unsafe-swiftshader'] }
      : {},
  );
  try {
    for (const [w, h] of sizes) for (const game of selected) await testOne(b, game, meta, w, h);
    console.log(engine, report.length, 'entries', failures.length, 'failed');
    if (failures.length) process.exitCode = 1;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(clean(e.message));
  process.exitCode = 1;
});
