/* Verify both QR routes with an independent decoder. All invite codes belong
 * to short-lived local test rooms. NODE_PATH must contain jsqr. */
'use strict';
const pw = require('playwright-core'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  sharp = require('sharp'),
  decode = require('jsqr');
const host = process.env.HOST || 'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname, '127.0.0.1');
const engine = process.env.BROWSER || 'chromium',
  out = process.env.OUT || 'qa-results/ticket-' + engine;
fs.mkdirSync(out, { recursive: true });
const sizes = [
  [320, 568],
  [375, 667],
  [390, 844],
  [568, 320],
  [667, 375],
  [844, 390],
  [768, 1024],
  [1366, 768],
];
const errors = [],
  seen = new Set();
const shot = (p, name) =>
  p.screenshot({ path: out + '/' + name + '.jpg', quality: 90, animations: 'disabled' });
let scans = 0;
async function verify(input, expected, label) {
  const { data, info } = await sharp(input).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const link = decode(new Uint8ClampedArray(data), info.width, info.height, {
    inversionAttempts: 'dontInvert',
  });
  if (link?.data !== expected) errors.push('QR ' + label);
  else scans++;
}
async function layout(p, sel, tag) {
  const issues = await p.locator(sel).evaluate((dlg) => {
    const out = [];
    if (dlg.scrollWidth > dlg.clientWidth + 2 || dlg.scrollHeight > dlg.clientHeight + 2)
      out.push('overflow ' + [dlg.clientWidth, dlg.clientHeight, dlg.scrollWidth, dlg.scrollHeight]);
    for (const btn of dlg.querySelectorAll('a,button,textarea,img,#invite-qr')) {
      if (btn.tagName === 'TEXTAREA' && btn.scrollHeight > btn.clientHeight + 2) out.push('clipped invite');
      const { top, bottom, left, right, width, height } = btn.getBoundingClientRect();
      if (!width || !height) continue;
      if (
        left < 0 ||
        right > innerWidth + 0.5 ||
        top < 0 ||
        bottom > innerHeight + 0.5 ||
        !btn.contains(document.elementFromPoint(left + width * 0.5, top + height * 0.5))
      )
        out.push('target ' + (btn.id || btn.className || btn.tagName));
    }
    return out;
  });
  if (issues.length) errors.push(tag + ' ' + issues.join(' / '));
  await shot(p, tag);
}
async function run(b) {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: engine !== 'firefox',
    deviceScaleFactor: 1,
  });
  p.on('pageerror', (e) => errors.push(e.name + ' ' + e.message.slice(0, 72)));
  p.setDefaultTimeout(6700);
  let failQR = true,
    failTicket = true,
    requests = 0;
  await p.route('**/*', (r) => {
    const url = new URL(r.request().url());
    if (url.origin !== host) return r.abort();
    if (url.pathname.endsWith('qrcode.js') && failQR) {
      failQR = false;
      return r.abort();
    }
    if (url.pathname.endsWith('ticket.js')) {
      requests++;
      if (failTicket) {
        failTicket = false;
        return r.abort();
      }
    }
    return r.continue();
  });
  await p.goto(host);
  await p.fill('#home-name', 'PRIVATE-TEST');
  await p.tap('[data-game=bomberman]');
  await p.waitForSelector('.lobby-hero');
  const code = await p.evaluate(() => Hub.getState().code);
  const url = host + '/?join=' + code;
  await p.tap('.room-title');
  await p.tap('#make-ticket:has-text("重试")');
  await p.waitForSelector('#invite-qr svg');
  assert.equal(requests, 0);
  assert.equal(await p.inputValue('.invite-card textarea'), url);
  await p.tap('#make-ticket');
  await p.waitForSelector('#make-ticket:has-text("重新制作")');
  await p.tap('#make-ticket');
  await p.waitForFunction(() => document.querySelector('.invite-image')?.naturalWidth === 1080);
  const [download] = await Promise.all([p.waitForEvent('download'), p.click('.save-ticket')]);
  await download.saveAs(out + '/card.png');
  await verify(fs.readFileSync(out + '/card.png'), url, 'download');
  await p.tap('.ticket-actions button');
  const names = await p.evaluate(() =>
    Lounge.all()
      .filter((g) => !g.client_only)
      .map((g) => g.key),
  );
  for (const [w, h] of sizes) {
    const tag = w + 'x' + h;
    await p.setViewportSize({ width: w, height: h });
    await p.waitForSelector('#invite-qr svg');
    await p.waitForTimeout(195);
    await layout(p, '.invite-card', 'invite-' + tag);
    await verify(
      await p.locator('#invite-qr').screenshot({ animations: 'disabled' }),
      url,
      'invite ' + tag,
    );
    await p.tap('#make-ticket');
    await p.waitForFunction(() => document.querySelector('.invite-image')?.naturalWidth === 1080);
    await p.waitForTimeout(195);
    await layout(p, '.ticket-view', 'ticket-' + tag);
    const rendered = await p.locator('.invite-image').boundingBox();
    if (Math.abs(rendered.width / rendered.height - 0.8) > 0.02) errors.push(tag + ' wrong ratio');
    await verify(await p.locator('.invite-image').screenshot(), url, 'view ' + tag);
    await p.tap('.ticket-actions button');
  }
  assert.equal(requests, 2, 'cache loads successful script once');
  await p.tap('.sheet-x');
  for (const [idx, key] of names.entries()) {
    await p.evaluate((k) => Hub.doSwitch(k), key);
    await p.waitForFunction(
      (k) =>
        document.querySelector('#game-stage')?.dataset.tile === k &&
        Hub.getState().game.phase === 'lobby' &&
        !!document.querySelector('.lobby-hero'),
      key,
    );
    await p.tap('.room-title');
    await p.waitForSelector('#invite-qr svg');
    await p.tap('#make-ticket');
    await p.waitForFunction(() => document.querySelector('.invite-image')?.naturalWidth === 1080);
    const data = await p.locator('.invite-image').getAttribute('src');
    const full = Buffer.from(data.split(',')[1], 'base64');
    const meta = await sharp(full).metadata();
    assert.equal(meta.height, 1350);
    const compact = await sharp(full).resize(320).jpeg({ quality: 55 }).toBuffer();
    fs.writeFileSync(out + '/' + key + '-320x400.jpg', compact);
    await verify(compact, url, key + ' compact');
    if (idx % 4 === 0) await verify(full, url, key + ' full');
    seen.add(
      (
        await sharp(full)
          .extract({ left: 330, top: 155, width: 420, height: 385 })
          .resize(32, 32)
          .toBuffer()
      ).toString('base64'),
    );
    await p.tap('.sheet-x');
  }
  assert.equal(seen.size, 42);
  await p.evaluate(() => Hub.renderHome());
  console.log(
    engine,
    'ticket art',
    seen.size,
    'QR decoded',
    scans,
    'issues',
    errors.length,
    errors.slice(0, 12).join(', '),
  );
  if (errors.length) process.exitCode = 1;
}
(async () => {
  const b = await pw[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
  try {
    await run(b);
  } catch (e) {
    await shot(b.contexts()[0].pages()[0], 'error').catch(() => {});
    throw e;
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 610));
  process.exitCode = 1;
});
