/* Check source credits without loading any third-party pages. */
'use strict';
const { run, seat, failure, assert } = require('./play_local.cjs');
const axe = require.resolve('axe-core/axe.min.js');

run(async (browser) => {
  const p = await seat(browser, 'desktop');
  await p.waitForSelector('.credit a');
  assert.equal(await p.getAttribute('.credit a', 'href'), '/static/sources.html');
  await p.goto(new URL('/static/sources.html', p.url()).href);
  assert.equal(await p.locator('article').count(), 12);
  const links = await p
    .locator('.project')
    .evaluateAll((items) => items.map((a) => new URL(a.href).hostname));
  assert(links.length === 12 && links.every((h) => h === 'github.com'));
  const [download] = await Promise.all([p.waitForEvent('download'), p.hit('.download')]);
  assert.equal(await download.failure(), null);
  assert.match(download.suggestedFilename(), /\.zip$/i);
  await p.addScriptTag({ path: axe });
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [568, 320],
    [768, 1024],
    [1366, 850],
  ]) {
    await p.setViewportSize({ width, height });
    p.device = width + 'x' + height;
    const info = await p.evaluate(async () => {
      const scan = await axe.run(document);
      const small = [...document.links].filter((a) => a.getBoundingClientRect().height < 36);
      const overflow = [...document.querySelectorAll('nav,a,article,.links')].filter(
        (a) => a.scrollWidth > a.clientWidth + 1,
      );
      return {
        small: small.map((a) => a.innerText),
        overflow: overflow.map((a) => a.innerText),
        issues: scan.violations.map((i) => [i.id, i.nodes[0].target]),
      };
    });
    assert.deepEqual(info, { small: [], overflow: [], issues: [] });
    await p.snap('credits', true);
    await p.hit('a[href="#arcade"]');
    await p.until(() => location.hash === '#arcade');
    await p.hit('a[href="#top"]');
    await p.until(() => location.hash === '#top');
    console.log(width, height, '12 credits and 3 anchors passed');
  }
  await p.hit('[href*="webracing/LICENSE"]');
  await p.waitForLoadState('load');
  assert((await p.textContent('body')).includes('Permission is hereby granted'));
  await p.dispose();
}).catch(failure);
