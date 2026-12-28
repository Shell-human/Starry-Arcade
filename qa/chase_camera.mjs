/** Run from the hall root with node qa/chase_camera.mjs.
 * Mathematical checks for portrait, landscape, replays and spectator cuts.
 * These import the shipping camera, not a test copy of its equations. */
import assert from 'node:assert/strict';
import { createRace, hashState } from '../static/packs/sports/webracing/src/game/state.js';
import { pointAt } from '../static/packs/sports/webracing/src/game/path.js';
import { TRACK_KEYS } from '../static/packs/sports/webracing/src/game/tracks.js';
import { Renderer } from '../static/packs/sports/webracing/src/render/renderer.js';
import { ChaseCamera } from '../static/packs/sports/webracing/src/render/camera.js';
import { landmarks } from '../static/packs/sports/webracing/src/render/scenery.js';
import { roadDemand } from '../static/packs/sports/webracing/src/assist.js';

const sizes = [
  [256, 214],
  [360, 465],
  [302, 683],
  [758, 222],
  [1010, 566],
  [1580, 832],
];
const near = (a, b) => assert(Math.abs(a - b) < 1e-7, `${a} and ${b} should agree`);
let views = 0,
  cuts = 0;
const stats = { left: 0, right: 0 };

function check(cam, car) {
  const { w, h } = cam;
  const fx = Math.cos(car.angle),
    fy = Math.sin(car.angle);
  const centre = cam.project(car.x, car.y);
  near(centre.x, w / 2);
  assert(centre.y > h * 0.64 && centre.y < h * 0.8);
  const on = (d, r = 0, z = 0) => cam.project(car.x + fx * d - fy * r, car.y + fy * d + fx * r, z);
  let previous = on(-16),
    span = Infinity;
  assert(previous.y < h * 0.91);
  for (const dist of [0, 16, 80, 160, 340, 650, 910]) {
    const next = on(dist),
      left = on(dist, -19),
      right = on(dist, 19);
    near(next.x, centre.x);
    near(right.x - next.x, next.x - left.x);
    assert(next.y < previous.y && next.y > cam.horizon, 'forward projected backwards');
    assert(right.x > centre.x && left.x < centre.x, 'reversed left/right');
    assert(on(dist, 0, 9).y < next.y, 'car projects below road');
    assert(right.x - left.x < span, 'road is not receding');
    span = right.x - left.x;
    const plane = cam.roadAt(next.y);
    near(plane.forward, dist);
    near(plane.scale, next.scale);
    previous = next;
  }
  assert(on(340).y < h * 0.48, 'not enough road in sight');
  assert(on(0, -51).x > 0 && on(0, 51).x < w, 'wide road clipped at centre');
  assert(on(0, 8).x - centre.x > w * 0.017, 'own car too small');
  views++;
}

for (const track of TRACK_KEYS)
  for (const direction of ['forward', 'reverse']) {
    const race = createRace({ track, direction });
    const path = race.track.path;
    const signals = landmarks(race.track);
    for (const post of signals.filter((m) => m.arrow)) {
      const cross = post.sign;
      const th = Math.atan2(post.ty, post.tx);
      assert(Number.isFinite(th));
      assert(cross === 1 || cross === -1);
    }
    const car = race.cars[0];
    for (let j = 0; j < 42; j++) {
      const at = pointAt(path, (path.total * j) / 42);
      const speed = j % 3 === 0 ? 425 : j % 3 === 1 ? 0 : 218;
      Object.assign(car, {
        x: at.x,
        y: at.y,
        along: at.along,
        vx: speed * at.tx,
        vy: speed * at.ty,
        angle: Math.atan2(at.ty, at.tx),
      });
      const demand = roadDemand(race, 0);
      const ahead = pointAt(path, car.along + 90 + 112 * Math.min(1, speed / 340));
      if (Math.abs(demand) > 0.25) {
        const side = at.tx * ahead.ty - at.ty * ahead.tx;
        assert.equal(Math.sign(demand), Math.sign(side));
        stats[demand < 0 ? 'left' : 'right']++;
      }
      // The lens must follow the driver even when the entire track is behind.
      for (const slip of [0, -0.83, 1.12, Math.PI]) {
        car.angle = Math.atan2(at.ty, at.tx) + slip;
        for (const [w, h] of sizes) {
          check(new ChaseCamera(car, w, h, false), car);
          check(new ChaseCamera(car, w, h, true), car);
        }
      }
    }
    // A reverse replay, roster switch or wrap through ±π must never inherit
    // the previous heading. No drawing API is needed to exercise follow().
    const renderer = new Renderer({ width: 785, height: 429, getContext() {} });
    for (const seat of [0, 2, 1, 3, 2, 0]) {
      const prior = hashState(race);
      check(renderer.follow(race, { seat, watching: true, replay: true }), race.cars[seat]);
      assert.equal(renderer.focus, race.cars[seat]);
      assert.equal(hashState(race), prior);
      cuts++;
    }
    race.cars[2].outAt = 942;
    renderer.follow(race, { seat: 2 });
    assert.equal(renderer.focus, race.cars[0]);
    renderer.dispose();
  }
assert(stats.left > 20 && stats.right > 20);
console.log('Chase projection OK', { views, cuts, ...stats });
