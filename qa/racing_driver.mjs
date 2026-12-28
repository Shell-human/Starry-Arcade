/**
 * QA-only driver. Returns the same explicit pedal and steering buttons a
 * player operates. Never imported by the game, renderer or referee.
 */
import { pointAt, bendAhead, gapAround } from '../static/packs/sports/webracing/src/game/path.js';
import { TOP_SPEED } from '../static/packs/sports/webracing/src/constants.js';

export function buttons(state, seat, touch = false) {
  const car = state.cars[seat];
  if (car.finished || car.mode !== 'run' || car.awaitRelease) return 0;
  if (state.phase === 'countdown') return 16;
  const { path, width, handling } = state.track;
  const speed = Math.hypot(car.vx, car.vy);
  const reach = Math.min(1, speed / TOP_SPEED);
  const look = touch ? 91 + reach * 83 : 83 + reach * 76;
  const aim = pointAt(path, car.along + look);
  if (state.config.mode === 'collect') {
    let distance = 250, pick = null;
    for (const token of state.tokens) {
      const ahead = gapAround(path.total, car.along, token.along);
      if (token.ready > state.tick || ahead < 19 || ahead > distance) continue;
      if (pick && Math.abs(token.side - car.side) > Math.abs(pick.side - car.side) && ahead === distance) continue;
      pick = token;
      distance = ahead;
    }
    if (pick) {
      aim.x -= aim.ty * pick.side * .74;
      aim.y += aim.tx * pick.side * .74;
    }
  }
  // A two-finger gesture spends a paint frame travelling to the browser.
  const error = Math.atan2(aim.y - car.y, aim.x - car.x) - car.angle
    - (touch ? car.steer * .047 : 0);
  const signed = Math.atan2(Math.sin(error), Math.cos(error));
  const offset = Math.abs(signed);
  const corner = bendAhead(path, car.along + 10, look * 1.35);
  const limit = TOP_SPEED * handling.top * (1 - .85 * corner);
  // Hold pedals through small speed changes, instead of trying to tap
  // and release them on alternate wire frames.
  const gas = corner < .07 || speed < limit + (car.prevMask & 16 ? 14 : -7);
  let key = gas ? 16 : speed > Math.max(limit * 1.20, 116) ? 32 : 0;
  if (Math.abs(car.side) > width && speed > 165) key = 0;
  if (touch && key === 16 && (speed > 1.055 * TOP_SPEED * handling.top ||
      (offset > .245 || Math.abs(car.side) > .77 * width) && speed > 248)) key = 0;
  const threshold = touch ? (car.prevMask & 12 ? .033 : .061) : .067;
  if (offset > threshold) {
    key |= signed < 0 ? 4 : 8;
    if (touch && offset < .13) key |= 64;
  }
  return key;
}

export function pack(seat, key) {
  return ((1 << (24 + seat)) | ((key & 63) << (6 * seat)) |
    (key & 64 ? 1 << (28 + seat) : 0)) >>> 0;
}
