import { BTN } from './constants.js';

/** Bitmask -> direction. Diagonals are normalised. */
export function maskToDir(mask) {
  let x = 0;
  let y = 0;
  if (mask & BTN.LEFT) x -= 1;
  if (mask & BTN.RIGHT) x += 1;
  if (mask & BTN.UP) y -= 1;
  if (mask & BTN.DOWN) y += 1;
  if (x && y) {
    const k = Math.SQRT1_2;
    x *= k;
    y *= k;
  }
  return { x, y };
}
