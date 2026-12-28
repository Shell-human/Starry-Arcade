/* Synthetic data only. Test expiry, bounded history, old entries and tabs. */
'use strict';
const assert = require('node:assert/strict');
global.window = {};
require('../static/js/seat_cache.js');
const data = new Map();
let denied = false,
  full = false,
  now = 10 * 86400000;
const run = (fn) => {
  if (denied) throw Error('unavailable');
  return fn();
};
Date.now = () => now;
global.localStorage = {
  getItem: (key) => run(() => data.get(key)),
  setItem: (key, v) =>
    run(() => {
      if (full) throw Error('full');
      data.set(key, v);
    }),
  removeItem: (key) => run(() => data.delete(key)),
};
const sample = (n) => ({
  code: String(1000 + n),
  pid: 'seat-' + n,
  token: 'simulated-' + n,
  tag: n.toString(16).padStart(24, '0'),
});
const holder = window.RoomSeats('example');
const next = window.RoomSeats('example');
assert.equal(holder.latest(), null);
data.set('example', JSON.stringify(sample(0)));
assert.equal(holder.latest().pid, sample(0).pid);
assert(Array.isArray(JSON.parse(data.get('example'))));
for (let i = 1; i <= 6; i++) holder.keep(sample(i));
assert.equal(holder.byCode(sample(0).code), null);
assert.deepEqual(
  holder.read().map((e) => e.code),
  [6, 5, 4, 3, 2, 1].map((i) => sample(i).code),
);
const previous = holder.byTag(sample(1).tag);
const takeover = { ...sample(1), tag: sample(21).tag };
next.keep(takeover);
assert.equal(holder.drop(previous), false);
assert.equal(next.latest().tag, takeover.tag);
assert.equal(holder.byTag(previous.tag), null);
assert(next.drop(takeover));
now += 86400000 - 1;
assert.equal(next.read().length, 5);
holder.keep(sample(2));
now += 1;
assert.deepEqual(
  next.read().map((x) => x.code),
  [sample(2).code],
);
now += 86400000;
assert.equal(holder.latest(), null);
assert(!data.has('example'));
data.set('example', JSON.stringify([{}, null, { code: '<b>' }, sample(7), sample(7)]));
assert.equal(holder.read().length, 1);
assert.equal(holder.latest().code, sample(7).code);
denied = true;
const privateTab = window.RoomSeats('blocked');
privateTab.keep(sample(5));
assert.equal(privateTab.latest().code, sample(5).code);
assert(privateTab.drop(sample(5)));
assert.equal(privateTab.latest(), null);
denied = false;
full = true;
const storageFull = window.RoomSeats('example');
storageFull.keep(sample(4));
assert.equal(storageFull.latest().code, sample(4).code);
assert.equal(storageFull.byCode(sample(7).code).pid, sample(7).pid);
console.log(
  'OK legacy records, latest six, stale tab, 24h expiry, invalid data, private browsing, full storage',
);
