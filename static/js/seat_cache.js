/* Small origin-local seat list. Reopen an old room only after an explicit
 * selection or a reload with its exact tab marker. No URLs in this data and
 * no seat credentials in history, links, or browser-visible status text. */
window.RoomSeats = function RoomSeats(key) {
  'use strict';
  const limit = 6,
    lifetime = 24 * 60 * 60 * 1000;
  let memory = [],
    local = true;
  const same = (a, b) => !!a && !!b && a.code === b.code && a.pid === b.pid && a.tag === b.tag;
  function write(entries) {
    memory = entries.slice(0, limit);
    try {
      if (!local) return;
      if (!memory.length) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(memory));
    } catch {
      local = false;
    }
  }
  function read() {
    let records = memory;
    if (local) {
      let stored;
      try {
        stored = localStorage.getItem(key);
      } catch {
        local = false;
      }
      if (local) {
        if (!stored) return [];
        try {
          records = JSON.parse(stored);
        } catch {
          records = [];
        }
      }
    }
    const now = Date.now(),
      live = [];
    // Import an existing single-seat entry once. It has no saved timestamp.
    const list = Array.isArray(records) ? records : [records];
    for (const row of list) {
      if (
        !row ||
        typeof row.code !== 'string' ||
        !/^[A-Z0-9]{4,5}$/.test(row.code) ||
        !row.pid ||
        typeof row.pid !== 'string' ||
        typeof row.token !== 'string' ||
        !row.token ||
        live.some((s) => s.code === row.code)
      )
        continue;
      const at = Number.isFinite(row.at) ? row.at : now;
      if (now - at >= lifetime) continue;
      const tag = /^[a-f0-9]{24}$/.test(row.tag || '') ? row.tag : '';
      live.push({ code: row.code, pid: row.pid, token: row.token, tag, at });
      if (live.length === limit) break;
    }
    if (!Array.isArray(records) || live.length !== list.length) write(live);
    return live;
  }
  const byCode = (code) => read().find((s) => s.code === code) || null;
  const byTag = (tag) =>
    /^[a-f0-9]{24}$/.test(tag || '') ? read().find((s) => s.tag === tag) || null : null;
  const latest = () => read()[0] || null;
  function keep(record) {
    write([{ ...record, at: Date.now() }, ...read().filter((s) => s.code !== record.code)]);
  }
  // A delayed rejection from an old tab must not evict a newer occupant.
  function drop(record) {
    const rows = read();
    if (!rows.some((s) => same(s, record))) return false;
    write(rows.filter((s) => !same(s, record)));
    return true;
  }
  return { read, byCode, byTag, latest, keep, drop, same };
};
