/**
 * Display-only bend notes for the racing HUD. Retains the local module path
 * used by the original Mark Clausing WebRacing pack (MIT). No driving input
 * is produced here. The simulator has no dependency on this file.
 */
import { TOP_SPEED } from './constants.js';
import { pointAt } from './game/path.js';

/** Upcoming change in road heading, −1 left through +1 right.
 * Use the two tangents, not the driver's lateral offset. A car beside the
 * centre line on a straight should never receive an instruction to turn. */
export function roadDemand(state, seat) {
  const car = state?.cars?.[seat];
  if (!car || car.mode !== 'run' || !state.track || car.finished) return 0;
  const { path } = state.track;
  const speed = Math.hypot(car.vx, car.vy);
  const look = 90 + 112 * Math.min(1, speed / TOP_SPEED);
  const start = pointAt(path, car.along);
  const end = pointAt(path, car.along + look);
  const turn = Math.atan2(start.tx * end.ty - start.ty * end.tx,
                         start.tx * end.tx + start.ty * end.ty);
  return Math.max(-1, Math.min(1, turn / 0.82));
}

/** A car facing back towards the start needs a different cue than a bend. */
export function wrongWay(state, seat) {
  const car = state?.cars?.[seat];
  if (!car || car.mode !== 'run' || !state.track || car.finished) return false;
  const at = pointAt(state.track.path, car.along);
  return at.tx * Math.cos(car.angle) + at.ty * Math.sin(car.angle) < -0.35;
}
