/* Decode real backgrounds, verify every card has a unique source rectangle and
 * check visual accessibility at portrait, landscape and desktop breakpoints. */
const pw = require('playwright-core'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const host = process.env.HOST || 'http://127.0.0.1:15929',
  bname = process.env.BROWSER || 'chromium';
assert.equal(new URL(host).hostname, '127.0.0.1');
const out = process.env.OUT || 'qa-results/cover-' + bname;
fs.mkdirSync(out, { recursive: true });
const results = [];
(async () => {
  const b = await pw[bname].launch(bname === 'chromium' ? { channel: 'chrome' } : {});
  try {
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [430, 932],
      [844, 390],
      [744, 1133],
      [1024, 768],
      [1366, 890],
      [1920, 1080],
    ]) {
      const touch = width < 1000,
        p = await b.newPage({
          viewport: { width, height },
          hasTouch: touch,
          isMobile: touch && bname !== 'firefox',
          reducedMotion: 'reduce',
          serviceWorkers: 'block',
        });
      const errors = [];
      p.on('pageerror', (e) => errors.push(e.name));
      p.on('response', (r) => {
        if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname);
      });
      p.setDefaultTimeout(8000);
      await p.route('**/*', (r) => (new URL(r.request().url()).origin === host ? r.continue() : r.abort()));
      await p.goto(host);
      await p.waitForSelector('.launch .game-art');
      await p.waitForLoadState('networkidle');
      await p.screenshot({ path: `${out}/home-${width}x${height}.jpg`, quality: 91 });
      assert.equal(await p.locator('.game-tile').count(), 43);
      const stats = await p.evaluate(async () => {
        const style = (el, pseudo) => getComputedStyle(el, pseudo);
        const url = (v) => v.match(/url\(["']?([^'")]+)["']?\)/)?.[1];
        // Activate the same cover classes as the observer. All atlases must decode.
        for (const n of document.querySelectorAll('.pending-art')) n.classList.remove('pending-art');
        const bg = url(style(document.querySelector('.cosmos'), '::before').backgroundImage);
        const ids = new Set(),
          paths = new Set([bg]),
          trunc = [],
          crop = [];
        for (const btn of document.querySelectorAll('.launch')) {
          const key = btn.dataset.game;
          const art = btn.querySelector('.game-art'),
            tile = style(art);
          if (art.offsetWidth < 50 || art.offsetHeight < 50) crop.push(key + '-tiny');
          const src = url(tile.backgroundImage);
          paths.add(src);
          ids.add([src, tile.backgroundPosition, tile.backgroundSize].join('|'));
          const title = btn.querySelector('.tile-label b'),
            note = btn.querySelector('.tile-note');
          if (title.scrollWidth > title.clientWidth + 1 || title.scrollHeight > title.clientHeight + 1)
            crop.push(key);
          if (note.scrollWidth > note.clientWidth + 1) trunc.push(key);
        }
        const decoded = await Promise.all(
          [...paths].map(async (u) => {
            if (!u) return null;
            const i = new Image();
            i.src = u;
            await i.decode();
            return [new URL(u).pathname, i.naturalWidth, i.naturalHeight];
          }),
        );
        const overflow = document.documentElement.scrollWidth - innerWidth;
        return { ids: ids.size, decoded, overflow, trunc, crop };
      });
      assert.deepEqual(errors, []);
      assert(stats.overflow <= 1);
      assert.deepEqual(stats.crop, []);
      assert.deepEqual(stats.trunc, []);
      assert.equal(stats.ids, 43);
      assert.equal(stats.decoded.length, 6);
      assert(stats.decoded.every((n) => n && n[1] > 990));
      await p.screenshot({ path: `${out}/shelf-${width}x${height}.jpg`, fullPage: true, quality: 85 });
      console.log(bname, width, 'verified art', stats.ids, 'truncated summaries', stats.trunc.length);
      results.push({ width, height, ...stats });
      await p.close();
    }
    fs.writeFileSync(out + '/coverage.json', JSON.stringify(results, null, 2));
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e.stack.slice(0, 440));
  process.exitCode = 1;
});
