/* Download only the code and styles needed for this table. The server
 * supplies paths relative to /ui, never executable code in the catalog. */
window.HallAssets = (() => {
  'use strict';
  const resources = new Map(),
    jobs = new Map(),
    ready = new Set();
  let index = {};
  const init = (catalog) => {
    index = catalog.ui || {};
  };
  const styles = new Map();
  async function stylesheet(name, url) {
    // A pending <link rel=stylesheet> can hide a whole room in WebKit.
    // Allocate a slot immediately to retain the order on both delays and retries.
    if (!styles.has(name)) {
      const style = document.createElement('style');
      style.dataset.pack = name;
      document.head.append(style);
      styles.set(name, style);
    }
    const slot = styles.get(name);
    const ctl = new AbortController(),
      timer = setTimeout(() => ctl.abort(), 14000);
    try {
      const r = await fetch(url, { signal: ctl.signal, mode: 'same-origin', redirect: 'error' });
      if (!r.ok || !r.headers.get('content-type')?.startsWith('text/css')) throw new Error();
      slot.textContent = await r.text();
      if (!slot.sheet?.cssRules.length) throw new Error();
    } finally {
      clearTimeout(timer);
    }
  }
  function script(url) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = url;
      el.onerror = () => {
        el.remove();
        reject(new Error());
      };
      el.onload = () => {
        el.onload = el.onerror = null;
        resolve();
      };
      document.head.append(el);
    });
  }
  function file(name) {
    if (!/^[a-z][a-z0-9-]*\.(css|js)$/.test(name))
      return Promise.reject(new Error('请刷新游戏厅获取新版本'));
    if (resources.has(name)) return resources.get(name);
    const url = '/ui/' + name + '?v=440';
    const task = (name.endsWith('.js') ? script(url) : stylesheet(name, url)).catch(() => {
      resources.delete(name);
      throw new Error('没有下载完游戏资源，请检查网络后重试');
    });
    resources.set(name, task);
    return task;
  }
  // Never inject the same script twice if a response arrives just after the
  // deadline. An explicit network error evicts that request and permits retry.
  async function deadline(task) {
    let timer;
    try {
      await Promise.race([
        task,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('游戏加载较慢，请稍后重试')), 14500);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }
  const renderer = (id) =>
    id === 'tools' ? window.GameRenderers.openTools : window.GameRenderers[id]?.render;
  async function group(id) {
    const names = index[id];
    if (!Array.isArray(names) || !names.length) throw new Error('游戏厅有更新，请刷新页面');
    await deadline(Promise.all(names.map(file)));
    const load = window.GameRenderers[id]?.prepare;
    if (load) {
      try {
        await deadline(load());
      } catch {
        throw new Error('游戏素材加载中断，请检查网络后重试');
      }
    }
    if (!renderer(id)) {
      // A truncated or unparsable response can still fire script.onload.
      for (const n of names) if (n.endsWith('.js')) resources.delete(n);
      throw new Error('游戏资源未加载完整，请重试');
    }
    ready.add(id);
  }
  function prepare(id) {
    if (!id) return Promise.all([...new Set(Lounge.all().map((g) => g.id))].map(prepare));
    if (!jobs.has(id))
      jobs.set(
        id,
        group(id).catch((e) => {
          jobs.delete(id);
          throw e;
        }),
      );
    const pending = jobs.get(id);
    if (!window.ArcadeLang?.en) return pending;
    return Promise.all([pending, ArcadeLang.prepare(id)]).then(() => undefined);
  }
  function warm(id) {
    if (id && index[id]) prepare(id).catch(() => {});
  }
  // Keep optional, non-room features independent. A failed share action must
  // not affect launching a room, and vice versa.
  const extras = {
    qrcode: ['qrcode', 'qrcode.js'],
    ticket: ['makeRoomTicket', 'ticket.js'],
    rounds: ['showMyRounds', 'rounds.css', 'rounds.js'],
    lesson: ['playFirstMove', 'lesson.css', 'lesson.js'],
  };
  // The aiming exercises use the same standalone collision solvers as the
  // full game. A room may already have supplied one in its own bundle.
  const solvers = {
    artillery: ['SalvoPath', 'art_path'],
    tank: ['TankPath', 'tank_path'],
    icepop: ['IceSight', 'ice_path'],
    billiards: ['PoolTable', 'pool_table', 'analyze'],
  };
  function solver(key) {
    if (!Object.hasOwn(solvers, key)) return Promise.resolve();
    const [symbol, source, method = 'trace'] = solvers[key];
    if (typeof window[symbol]?.[method] === 'function') return Promise.resolve();
    const path = '/static/js/' + source + '.js?v=430';
    if (!resources.has(path)) {
      const job = script(path)
        .then(() => {
          if (typeof window[symbol]?.[method] !== 'function') throw new Error('瞄准组件未加载完整');
        })
        .catch((error) => {
          resources.delete(path);
          throw error;
        });
      resources.set(path, job);
    }
    return resources.get(path);
  }
  async function extra(name, key = '') {
    if (!Object.hasOwn(extras, name)) throw new Error('未知组件');
    const [symbol, ...names] = extras[name];
    const tasks = names.map(file);
    if (name === 'lesson') {
      tasks.push(solver(key));
      if (window.ArcadeLang?.en) tasks.push(ArcadeLang.prepare('lessons'));
    }
    await deadline(Promise.all(tasks));
    if (typeof window[symbol] !== 'function') {
      for (const n of names) if (n.endsWith('.js')) resources.delete(n);
      throw new Error('组件未加载完整，请重试');
    }
    return window[symbol];
  }
  function language(domain) {
    const base = domain === 'base';
    if (!base && !['arcade', 'party', 'tables', 'lessons'].includes(domain))
      throw new Error('Unknown language pack');
    const files = [file('en-' + domain + '.js')];
    if (!base) files.push(file('en-' + domain + '.css'));
    return deadline(Promise.all(files));
  }
  return { init, prepare, warm, extra, language,
    has: (id) => ready.has(id) && (!window.ArcadeLang || ArcadeLang.has(id)) };
})();
