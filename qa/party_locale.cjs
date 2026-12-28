// Run against a disposable loopback hall. The two seats use different
// interface languages throughout. Shared content belongs to the room.
'use strict';
const { run, seat, assert, failure } = require('./play_local.cjs');

async function toggle(p, expected, room = false) {
  if (await p.evaluate(() => ArcadeLang.lang) === expected) return;
  if (room) await p.hit('.room-more');
  const button = room ? '.room-options [data-language-button]' : '[data-language-button]:visible';
  await p.hit(button);
  await p.until(lang => ArcadeLang.lang === lang &&
    !document.querySelector('[data-language-button][aria-busy=true]'), expected);
  if (room && await p.locator('.room-options .sheet-x').count()) {
    await p.hit('.room-options .sheet-x');
  }
}

async function pair(b, key, lang, test) {
  const p = await seat(b, 'phone', 0, { name: 'Fern', reduce: true });
  const q = await seat(b, 'desktop', 1, { name: 'Juniper', reduce: true });
  await toggle(p, lang);
  await toggle(q, lang === 'en' ? 'zh' : 'en');
  await p.open(key);
  await q.join((await p.state()).code);
  const both = (fn, value) => Promise.all([p, q].map(t => t.until(fn, value)));
  const phase = name => both(v => Hub.getState().game.phase === v, name);
  await both(v => Hub.getState().players.every(r => r.connected) &&
    Hub.getState().players.length === 2 && Hub.getState().content_lang === v, lang);
  assert.notEqual(await p.evaluate(() => ArcadeLang.lang), await q.evaluate(() => ArcadeLang.lang));
  await test({ p, q, phase, both });
  await p.send('back_to_lobby');
  await phase('lobby');
  await Promise.all([p.dispose(), q.dispose()]);
  console.log(key, lang, 'passed');
}

async function drawing({ p, q, phase }) {
  // The test word has the same spelling as a button label.
  await p.fill('#dg-cw', '开始，结束，下一轮');
  await p.check('#dg-only');
  await p.hit('.bank-save button');
  await p.until(() => Hub.getState().game.options.custom_only);
  assert(!('custom_words' in (await q.g()).options));
  await p.hit('.launch-btn');
  await phase('choosing');
  const [artist, guest] = (await p.g()).is_drawer ? [p, q] : [q, p];
  assert.deepEqual((await guest.g()).word_choices, []);
  const card = '[data-role=choice][data-word="开始"]';
  assert((await artist.innerText(card)).includes('开始'));
  await artist.hit(card);
  await phase('drawing');
  assert.equal((await artist.g()).word, '开始');
  assert.equal((await guest.g()).word, '');
  await guest.fill('#dg-guess', '开始');
  await guest.hit('#dg-form button');
  await phase('reveal');
  for (const s of [artist, guest]) {
    assert.equal(await s.innerText('#dg-hint'), '开始');
    assert.equal((await s.g()).players.find(x => x.is_drawer).points, 0);
  }
}

async function bomb({ p, q, phase, both }) {
  await p.hit('.launch-btn');
  await phase('playing');
  const initial = await p.g();
  const turn = initial.cur_pid === (await p.state()).you ? p : q;
  assert.equal(initial.alphabet, 'latin');
  const word = ['Almond','Banana','Chisel','Dragon','Eagle','Frost','Goat','Harp',
    'Ice','Jar','Knife','Lemon','Moon','Nut','Owl','Pear','Queen','Ring','Snow',
    'Tree','Unicorn','Violin','Wolf','Xylophone','Yak','Zebra'][initial.prompt_char.charCodeAt(0) - 97];
  assert(word);
  await turn.fill('#bp-inp', '中文');
  await turn.waitForSelector('.bp-check.warning');
  await turn.fill('#bp-inp', word);
  const before = await turn.evaluate(() => ArcadeLang.lang);
  await toggle(turn, before === 'en' ? 'zh' : 'en', true);
  assert.equal(await turn.inputValue('#bp-inp'), word);
  assert.equal((await turn.g()).deadline, initial.deadline);
  assert.equal((await turn.state()).content_lang, 'en');
  await turn.press('#bp-inp', 'Enter');
  await both(w => Hub.getState().game.last_word === w, word.toLowerCase());
  assert.equal((await p.g()).used_count, 1);
}

async function relay({ p, q, phase }) {
  await p.hit('.launch-btn');
  await phase('write');
  const starters = (await p.g()).starters;
  assert.deepEqual(starters, (await q.g()).starters);
  assert(starters.every(s => /[a-z]/i.test(s)));
  await p.fill('#gt-txt', 'Hello, second artist!');
  await q.fill('#gt-txt', '返回大厅');
  await toggle(p, 'zh', true);
  assert.equal(await p.inputValue('#gt-txt'), 'Hello, second artist!');
  await toggle(p, 'en', true);
  await p.hit('.gt-write button[type=submit]');
  await q.hit('.gt-write button[type=submit]');
  await phase('draw');
  assert.equal(await p.innerText('#gt-hint'), '返回大厅');
  assert.equal(await q.innerText('#gt-hint'), 'Hello, second artist!');
  // Neither the downloaded image nor line wrapping may translate a caption
  // that happens to be identical to a menu command.
  const check = await p.evaluate(async () => {
    const caption = document.querySelector('#gt-hint').innerText;
    const proto = CanvasRenderingContext2D.prototype;
    const fill = proto.fillText;
    let literal = false;
    try {
      proto.fillText = function (value, ...args) {
        if (value === caption && this.canvas.dataset.i18nSkip !== undefined) literal = true;
        return fill.call(this, value, ...args);
      };
      await Ink.strip({owner:'Fern',items:[{kind:'text',content:caption,name:'Fern'}]},0);
      const link = document.querySelector('.ink-export .save-print');
      return literal && ArcadeLang.t(caption) !== caption &&
        link.href.startsWith('data:image/png') && link.download === 'Starry-SketchRelay-1.png';
    } finally {
      proto.fillText = fill;
    }
  });
  assert(check);
  await p.hit('.ink-export .sheet-x');
}

async function scoreboard({ p, q, phase }) {
  await p.hit('.launch-btn');
  await phase('playing');
  await p.until(() => [...document.querySelectorAll('.chat-line.sys')].some(
    line => line.textContent.includes('Scoreboard')));
  const start = await q.g();
  await toggle(q, 'en', true);
  assert.equal((await q.g()).classic.epoch, start.classic.epoch);
  await toggle(q, 'zh', true);
  assert.equal((await q.g()).classic.epoch, start.classic.epoch);
}

async function wavelength({ p, q, phase, both }) {
  await p.hit('[data-key=rounds][data-value="4"]');
  await both(() => Hub.getState().game.coop_goal === 8);
  await p.hit('[data-key=risk][data-value=true]');
  await p.hit('.launch-btn');
  const devices = new Set();
  for (let r = 1; r <= 2; r++) {
    await phase('clue');
    const [writer, picker] = (await p.g()).is_psychic ? [p, q] : [q, p];
    devices.add(picker.device);
    assert.equal((await picker.g()).target, null);
    await writer.fill('#wl-c', 'Morning rain');
    await writer.hit('#wl-form button');
    await phase('guess');
    for (const op of ['lock', 'double']) {
      assert(await picker.isDisabled('[data-wl=' + op + ']'));
    }
    if (picker.phone) {
      // The dial midpoint is a legitimate choice, including on touch.
      await picker.at(await picker.pos('#wl-cv', .5, .24));
    } else {
      await picker.press('#wl-rng', 'Enter');
    }
    await both(() => Hub.getState().game.tuner && Hub.getState().game.dial === 50);
    await picker.reload();
    await picker.waitForSelector('[data-wl=lock]:enabled');
    assert.equal((await picker.g()).target, null);
    assert.equal((await picker.g()).dial, 50);
    await picker.hit('[data-wl=lock]');
    await phase('reveal');
    assert.equal((await picker.g()).target, (await writer.g()).target);
    await p.hit('[data-wl=next]');
  }
  assert.equal(devices.size, 2);
  await phase('clue');
}

async function tools(browser) {
  const p = await seat(browser, 'phone', 0, { reduce: true });
  await p.open('tools');
  await p.waitForSelector('.pt-wrap');
  await toggle(p, 'en');
  assert((await p.inputValue('#pt-opts')).includes('Hot pot'));
  await p.hit('[data-pt=recipe][data-recipe="去哪玩"]');
  const options = (await p.inputValue('#pt-opts')).split('\n');
  assert(options.includes('Movie'));
  await p.check('#pt-unique');
  await p.hit('#pt-spin-btn');
  await p.until(() => document.querySelector('#pt-wheel').getAttribute('aria-label').includes('Pointer'));
  const idx = options.indexOf(await p.innerText('#pt-wout'));
  assert(idx >= 0);
  await p.hit('[data-pt=clock]');
  await toggle(p, 'zh');
  const chinese = (await p.inputValue('#pt-opts')).split('\n');
  assert.equal(await p.innerText('#pt-wout'), chinese[idx]);
  assert(await p.isChecked('#pt-unique'));
  assert.equal(await p.innerText('#pt-clock-status'), '计时中');
  await p.fill('#pt-opts', '开始\n返回大厅');
  await toggle(p, 'en');
  assert.equal(await p.inputValue('#pt-opts'), '开始\n返回大厅');
  assert.equal(await p.innerText('#pt-clock-status'), 'Running');
  await p.hit('[data-pt=clock]');
  await p.hit('#pt-spin-btn');
  await p.until(() => ['开始', '返回大厅'].includes(document.querySelector('#pt-wout').textContent));
  await p.hit('[data-pt=home]');
  await p.dispose();
  console.log('tools passed');
}

run(async b => {
  await tools(b);
  await pair(b, 'draw_guess', 'zh', drawing);
  await pair(b, 'bombparty', 'en', bomb);
  await pair(b, 'gartic', 'en', relay);
  await pair(b, 'wavelength', 'en', wavelength);
  await pair(b, 'score', 'en', scoreboard);
}).catch(failure);
