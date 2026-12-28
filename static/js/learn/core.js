/* One tiny, local position per title. Courses never receive an actual room,
 * a seat, the socket or the live renderer. Stop all animation and listeners on exit. */
window.FirstMoves = (() => {
  'use strict';
  const courses = new Map();
  const { esc } = Hub;
  const { icon, art, name } = Lounge;
  function add(key, title, make) {
    if (courses.has(key)) throw Error('Duplicate exercise');
    courses.set(key, { title, make });
  }
  const move = (id, face, label = '', css = '', props = '') =>
    `<button type="button" class="ls-pick ${css}" data-step="${esc(String(id))}"${label ? ' aria-label="' + esc(label) + '"' : ''} ${props}>${face}</button>`;
  const svg = (
    w,
    h,
    shapes,
    title = '',
    extra = '',
  ) => `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg"
    ${title ? 'role="img" aria-label="' + esc(title) + '"' : 'aria-hidden="true"'} focusable="false" ${extra}>${shapes}</svg>`;
  const row = (...items) => `<div class="ls-row">${items.join('')}</div>`;
  function present(key, random, turn = 0) {
    const item = courses.get(key);
    if (!item) throw new Error('Unknown exercise');
    let ended = false,
      closed = false,
      ticking = false;
    const cleanup = [];
    function dispose() {
      closed = true;
      for (const off of cleanup.splice(0)) off();
    }
    const box = RoomUI.open(
      'lesson',
      name(key) + ' · 上手练习',
      `
      <div class="ls-head">${art(key)}<div>
        <small>${esc(name(key))} <i>·</i> 本机练习</small>
        <h2>${esc(item.title)}</h2></div></div>
      <div class="ls-goal" id="ls-goal"></div>
      <div class="ls-pad" role="group" aria-labelledby="ls-goal">
        <div class="ls-scene"></div>
        <div class="ls-actions"></div>
      </div>
      <div class="ls-note" role="status" aria-live="polite" aria-atomic="true">
        <i aria-hidden="true"></i><span></span>
      </div>
      <div class="ls-buttons">
        <button type="button" data-ls-hint>${icon('info')} 提示</button>
        <button type="button" data-ls-reset>${icon('swap')} 重来</button>
        <button class="teal" type="button" data-ls-back>返回玩法 ${icon('guide')}</button>
      </div>`,
      dispose,
    );
    box.dataset.lesson = key;
    const $ = (s) => box.querySelector(s),
      all = (s) => [...box.querySelectorAll(s)];
    const pad = $('.ls-pad'),
      scene = $('.ls-scene'),
      bar = $('.ls-actions'),
      note = $('.ls-note');
    const back = $('[data-ls-back]'),
      reset = $('[data-ls-reset]'),
      hint = $('[data-ls-hint]');
    const el = (id) => pad.querySelector('[data-step="' + CSS.escape(String(id)) + '"]');
    const on = (node, event, fn, opts) => {
      node.addEventListener(event, fn, opts);
      cleanup.push(() => node.removeEventListener(event, fn, opts));
    };
    function flash(node, frames, ms = 220, options = {}) {
      if (!node?.animate || RoomUI.reduced() || closed) return;
      return node.animate(frames, { duration: ms, easing: 'ease-out', ...options });
    }
    function notice(text, tone = 'info') {
      if (closed || ended) return;
      const sign = tone === 'ok' ? 'check' : tone === 'hint' ? 'flag' : 'info';
      note.dataset.tone = tone;
      note.firstElementChild.innerHTML = icon(sign);
      note.lastElementChild.textContent = text;
      flash(note, [{ opacity: 0.5 }, { opacity: 1 }], 160);
    }
    const prompt = (text) => {
      $('.ls-goal').textContent = text;
    };
    const set = (field, tools = '') => {
      scene.innerHTML = field;
      bar.innerHTML = tools;
    };
    const sound = (type) => {
      if (!closed && type) Hub.sfx(type);
    };
    const active = () => !ended && !closed && !ticking;
    function miss(text, target) {
      if (!active()) return;
      notice(text, 'retry');
      flash(
        target || note,
        [{ translate: '0' }, { translate: '-3px' }, { translate: '3px' }, { translate: '0' }],
        180,
      );
      sound('click');
    }
    function guide(text, ...targets) {
      notice(text, 'hint');
      clearMarks();
      for (const id of targets) el(id)?.classList.add('ls-beacon');
    }
    function clearMarks() {
      for (const b of all('.ls-beacon')) b.classList.remove('ls-beacon');
    }
    function win(text, effect = 'good') {
      if (closed || ended) return;
      clearMarks();
      notice(text, 'ok');
      ended = true;
      box.dataset.complete = 'yes';
      if (
        (pad.contains(document.activeElement) || document.activeElement === hint) &&
        document.activeElement.matches(':focus-visible')
      ) {
        back.focus({ preventScroll: true });
      }
      hint.disabled = true;
      for (const b of all('.ls-pad button,.ls-pad input,.ls-pad select,.ls-pad textarea')) {
        b.setAttribute('aria-disabled', 'true');
        b.tabIndex = -1;
        if (b.matches('input,textarea,select')) b.disabled = true;
      }
      reset.innerHTML = icon('swap') + ' 再试';
      sound(effect);
      TableKit.burst(pad, true);
    }
    function tap(id, node = el(id), event) {
      if (!active()) return;
      clearMarks();
      t.action?.(String(id), node, event);
    }
    // One clock for deliberate short motions. Never leave a timeout updating
    // another exercise after reset, room start, Escape or history navigation.
    let raf = 0;
    cleanup.push(() => cancelAnimationFrame(raf));
    function animate(ms, draw, done = () => {}) {
      if (!active()) return;
      const start = performance.now();
      ticking = true;
      pad.setAttribute('aria-busy', 'true');
      const paint = (now) => {
        if (closed) return;
        const a = RoomUI.reduced() ? 1 : Math.max(0, Math.min(1, (now - start) / ms));
        draw(a);
        if (a < 1) {
          raf = requestAnimationFrame(paint);
          return;
        }
        pad.removeAttribute('aria-busy');
        ticking = false;
        done();
      };
      paint(start);
    }
    const t = {
      box,
      key,
      scene,
      pad,
      bar,
      turn,
      odd: !!(turn % 2),
      $,
      all,
      el,
      on,
      flash,
      prompt,
      set,
      sound,
      active,
      say: notice,
      miss,
      guide,
      win,
      tap,
      animate,
      dispose: (fn) => cleanup.push(fn),
    };
    pad.onclick = (e) => {
      const btn = e.target.closest('button[data-step]');
      if (btn && pad.contains(btn) && !btn.disabled) tap(btn.dataset.step, btn, e);
    };
    box.onkeydown = (e) => {
      if (
        (e.target !== box && !pad.contains(e.target)) ||
        !active() ||
        e.defaultPrevented ||
        e.isComposing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey
      )
        return;
      if (t.keydown?.(e)) e.preventDefault();
    };
    const guard = (e) => {
      if (ended || ticking) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    for (const type of ['click', 'pointerdown', 'input', 'beforeinput']) on(pad, type, guard, true);
    hint.onclick = (e) => {
      if (!active()) return;
      // Return pointer users to the exercise so the next shortcut takes
      // effect. A keyboard activation keeps native focus on the hint.
      if (e.detail && t.keydown) box.focus({ preventScroll: true });
      if (typeof t.hint === 'function') t.hint();
      else guide(t.hint);
    };
    back.onclick = () => {
      Lounge.showGuide(key, random);
      document.querySelector('.try-one')?.focus({ preventScroll: true });
    };
    reset.onclick = () => present(key, random, turn + Number(ended));
    try {
      item.make(t);
    } catch (err) {
      Hub.closeModal();
      throw err;
    }
    box.scrollTop = 0;
    return box;
  }
  return {
    add,
    move,
    row,
    svg,
    esc,
    ready() {
      if (!Object.keys(Playbook).every((k) => courses.has(k))) return;
      window.playFirstMove = present;
    },
  };
})();
