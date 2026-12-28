/* Optional axe-core pass for the local cold-room walk. Save only a small
 * description of each rendered control, never inputs, URLs or session IDs. */
const assert = require('node:assert/strict');
exports.scan = async (p) => {
  assert.equal(new URL(p.url()).hostname, '127.0.0.1');
  if (!(await p.evaluate(() => !!window.axe)))
    await p.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  return await p.evaluate(async () => {
    const opts = {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      resultTypes: ['violations'],
      iframes: false,
      elementRef: true,
    };
    const { violations, incomplete, passes } = await axe.run(document, opts);
    const summary = { ok: passes.length, manual: incomplete.map((i) => i.id), failed: {} };
    for (const v of violations) {
      const sample = new Map();
      for (const { element, any, all, none } of v.nodes) {
        const el = element,
          category = el
            ? el.tagName +
              '.' +
              el.classList.value.split(' ').slice(0, 2).join('.') +
              (el.id ? '#' + el.id : '')
            : '?';
        const tag = category.replace(/(ai|p)_[a-f0-9]{8,}/g, 'seat').replace(/[a-f0-9]{12,}/g, '…');
        const desc = (el?.getAttribute('aria-label') || el?.innerText || '').trim().slice(0, 20);
        const msg = [...any, ...all, ...none][0]?.message?.slice(0, 162);
        if (!sample.has(tag)) sample.set(tag, { tag, desc, msg, count: 0 });
        sample.get(tag).count++;
      }
      summary.failed[v.id] = [...sample.values()].slice(0, 10);
    }
    return summary;
  });
};
