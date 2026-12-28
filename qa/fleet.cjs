/* Exercise real shuffle and keyboard controls with each engine on loopback.
 * Rejected placements cannot change the fleet, even transiently. */
'use strict';
const pw = require('playwright-core'),
  assert = require('node:assert/strict');
const host = process.env.HOST || 'http://127.0.0.1:15929';
assert.equal(new URL(host).hostname, '127.0.0.1');
const engine = process.env.BROWSER || 'chromium';
const sizes = [
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [568, 320],
  [667, 375],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1366, 768],
];
const cell = ([y, x]) => 'ABCDEFGHIJ'[x] + (1 + y);
async function run(b) {
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.setDefaultTimeout(5500);
  await p.route('**/*', (r) => (new URL(r.request().url()).origin === host ? r.continue() : r.abort()));
  await p.goto(host);
  await p.fill('#home-name', '水手');
  await p.click('[data-game=battleship]');
  await p.click('.lobby-actions button:has-text("添加 AI")');
  await p.click('.launch-btn:enabled');
  await p.waitForSelector('[data-deploy=shuffle]');
  for (const [w, h] of sizes) {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(() => scrollTo(0, 0));
    const faults = await p.evaluate(() => {
      const issues = [];
      for (const el of document.querySelectorAll('.bs-deploy button')) {
        const { top, bottom, left, right, x, y, width, height } = el.getBoundingClientRect();
        if (
          top < 0 ||
          bottom > innerHeight ||
          left < 0 ||
          right > innerWidth ||
          !el.contains(document.elementFromPoint(x + width * 0.5, y + height * 0.5))
        )
          issues.push(el.getAttribute('aria-label') || el.textContent);
      }
      return issues;
    });
    assert.deepEqual(faults, [], engine + ' ' + w + 'x' + h + ' ' + faults.join(' '));
  }
  const fleet = () => p.evaluate(() => Hub.getState().game.my_ships.map((s) => s.cells));
  const rotate = p.locator('[data-deploy=rotate]');
  const orientation = () => rotate.evaluate((b) => b.textContent.includes('纵向'));
  const vertical = (s) => s[0][1] === s[1][1];
  for (let i = 0; i < 7; i++) {
    const old = await fleet();
    await p.click('[data-deploy=shuffle]');
    await p.waitForFunction(
      (old) => JSON.stringify(Hub.getState().game.my_ships.map((s) => s.cells)) !== JSON.stringify(old),
      old,
    );
    assert.equal(await orientation(), vertical((await fleet())[0]));
  }
  const ships = await fleet(),
    idx = 3;
  await p.click('[data-deploy=' + cell(ships[idx][0]) + ']');
  assert.equal(await p.getAttribute('[data-deploy=pick3]', 'aria-pressed'), 'true');
  const desc = await orientation();
  assert.equal(desc, vertical(ships[idx]));
  const first = p.locator('[data-deploy=A1]');
  await first.focus();
  await p.keyboard.press('ArrowRight');
  const active = () => p.evaluate(() => document.activeElement?.dataset.deploy);
  assert.equal(await active(), 'B1');
  await p.keyboard.press('r');
  assert.equal(await active(), 'B1');
  assert.equal(await orientation(), !desc);
  await p.keyboard.press('End');
  assert.equal(await active(), 'J10');
  await p.keyboard.press('Home');
  await p.keyboard.press('ArrowDown');
  assert.equal(await active(), 'A2');
  assert.equal(await p.locator('.bs-cell[tabindex="0"]').count(), 1);
  const away = new Set(
    ships
      .filter((_, i) => i !== idx)
      .flat()
      .map(String),
  );
  let ok, blocked, overlap;
  for (let r = 0; r < 10; r++)
    for (let c = 0; c < 10; c++) {
      if (away.has(String([r, c])) || String([r, c]) === String(ships[idx][0])) continue;
      const candidate = ships[idx].map((_, i) => (desc ? [r, c + i] : [r + i, c]));
      if (candidate.some(([y, x]) => y > 9 || x > 9)) blocked = [r, c];
      else if (candidate.some((z) => away.has(String(z)))) overlap = [r, c];
      else ok = [r, c];
    }
  let rejected = 0;
  for (const pair of [blocked, overlap].filter(Boolean)) {
    await p.locator('[data-deploy=' + cell(pair) + ']').focus();
    assert((await p.locator('.bs-cell.blocked').count()) > 0);
    await p.keyboard.press('Enter');
    assert.deepEqual(await fleet(), ships);
    rejected++;
  }
  assert(rejected > 0);
  assert(ok);
  await p.locator('[data-deploy=' + cell(ok) + ']').focus();
  assert.equal(await p.locator('.bs-cell.preview').count(), 3);
  await p.keyboard.press('Enter');
  await p.waitForFunction((pair) => String(Hub.getState().game.my_ships[3].cells[0]) === String(pair), ok);
  assert.equal(await orientation(), !desc);
  assert.equal(await active(), cell(ok));
  await p.click('.bs-lock .gold');
  await p.waitForFunction(() => Hub.getState().game.cur_pid === Hub.getState().you);
  assert(await p.evaluate(() => !Hub.getState().game.opp_ships));
  assert.equal(await p.locator('.bs-cell.shootable[tabindex="0"]').count(), 1);
  await p.locator('.bs-cell.shootable').first().focus();
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('Enter');
  await p.waitForFunction(() => Hub.getState().game.my_shots['1,1']);
  assert.deepEqual(errors, []);
  p.once('dialog', dialog => dialog.accept());
  await p.evaluate(() => Hub.sendAction('back_to_lobby'));
  await p.waitForSelector('.lobby-hero');
  await p.evaluate(() => Hub.renderHome());
  console.log(
    engine,
    sizes.length,
    'viewports, 7 shuffles, ship tap, keyboard placement and fire, invalid targets',
    rejected,
  );
}
(async () => {
  const b = await pw[engine].launch(engine === 'chromium' ? { channel: 'chrome' } : {});
  try {
    await run(b);
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 650));
  process.exitCode = 1;
});
