/** A little rally coupé, built in vehicle space. u points through the nose,
 * v towards the driver's right, z up. Body, wheels and lights share a single
 * projection, including when another driver crosses the player's heading. */
import { CAR_PRESETS, SLIDE_MARK } from '../constants.js';
import { dot, glow } from './craft.js';
import { shape, tint, ellipse } from './paint.js';

const sides = [-1, 1];
const pale = ['#ff9b6b', '#82dafa', '#b8f88b', '#ffe991'];
const black = '#12192d';
const white = '#fff8df';

export function raceCar(c, cam, car, fwd, side, tick, calm) {
  const fell = car.mode === 'falling' ? car.fell : 0;
  if (fell >= 1) return;
  const size = 1 - fell * 0.77,
    a = car.angle + (calm ? 0 : fell * 2.3);
  const dx = Math.cos(a),
    dy = Math.sin(a);
  const co = cam.fx * dx + cam.fy * dy,
    sn = cam.fx * dy - cam.fy * dx;
  // Small suspension travel at the shoulders. Keep contact patches planted
  // and the horizon level even while countersteering.
  const roll = calm ? 0 : Math.max(-0.043, Math.min(0.043, car.slide * 0.00053));
  const p = (u, v, z = 0) => {
    const flex = Math.max(0, z - 3) / 7.5;
    const lateral = v + roll * 5.3 * flex;
    const lift = z - roll * v * flex;
    return cam.local(
      fwd + (u * co - lateral * sn) * size,
      side + (u * sn + lateral * co) * size,
      lift * size - 32 * fell * fell,
    );
  };
  const centre = p(0, 0),
    k = centre.scale * size;
  if (centre.depth < 22 || centre.y > cam.h + 28 * k || centre.x < -22 * k || centre.x > cam.w + 22 * k)
    return;
  const eye = -cam.distance * cam.cos - fwd;
  const rear = eye * co - side * sn < 0;
  const nearSide = -eye * sn - side * co;
  const { body, trim } = CAR_PRESETS[car.index],
    clear = pale[car.index];
  c.save();
  const patch = (fill, points, line, width = 0.24) =>
    shape(
      c,
      fill,
      points.map((q) => p(...q)),
      line,
      k * width,
    );
  const seam = (ink, width, ...points) => patch(null, points, ink, width);
  const sideGradient = (u, z, ...colours) => tint(c, p(u, -8, z), p(u, 8, z), colours);
  // Two nested shadows give a soft contact edge without canvas blur.
  for (const i of [1, 0]) {
    const L = 15 + i * 1.5,
      W = 8.8 + i * 1.5;
    patch(i ? '#0a122736' : '#0c112b95', [
      [-L - 1, -W + 2],
      [-L + 1, -W],
      [L - 2, -W],
      [L, -W + 2],
      [L, W - 2],
      [L - 3, W],
      [-L + 1, W],
      [-L - 1, W - 2],
    ]);
  }
  if (car.mode === 'waiting') ellipse(c, centre, 19 * k, 13 * k, '#ffef9f33', '#fff4ba', 1.45 * k);
  if (car.throttle || car.boost)
    for (const sign of sides) {
      const light = tint(c, p(15, 0), p(58, 0), ['#fff3ae70', '#fff0a500']);
      patch(light, [
        [14, sign * 3],
        [14, sign * 7.4],
        [58, sign * 16],
        [56, -sign * 2],
      ]);
    }
  if (car.boost > 0) {
    for (const sign of sides) {
      const v = sign * 5.2;
      const len = calm ? 11 : 14 + 4 * Math.sin(tick * 0.72 + sign);
      const shine = p(-17, v, 2.1);
      glow(c, shine.x, shine.y, k * 8, '#36cdffcc');
      for (const [length, radius, ink] of [
        [1, 2.25, '#09bff6c9'],
        [0.78, 1.55, '#a0faff'],
        [0.56, 0.94, white],
      ]) {
        patch(ink, [
          [-15, v - radius, 2.2],
          [-15 - len * length, v, 2.5],
          [-15, v + radius, 2.2],
        ]);
      }
    }
  } else if (car.slip > 0.22) {
    for (const s of sides)
      seam('#f1fafca3', 0.52, [-13, 10 * s, 2], [-17, 10.8 * s, 2], [-18 - 18 * car.slip, 12 * s, 2]);
  }
  // Wheels are small cylinders. The face of the front pair follows the
  // actual steering, including gentle taps of the touch slider.
  const wheels = (s) => {
    for (const axle of [-9.5, 9.3]) {
      const steer = axle > 0 ? car.steer * 0.5 : 0;
      const cs = Math.cos(steer),
        ss = Math.sin(steer);
      const tyre = (u, v, z) => p(axle + u * cs - v * ss, 7.66 * s + u * ss + v * cs, z);
      const ring = (v, r) =>
        Array.from({ length: 12 }, (_, i) => {
          const angle = (i * Math.PI) / 6;
          return tyre(Math.cos(angle) * r, v, Math.sin(angle) * r + 3.2);
        });
      const outer = ring(1.35 * s, 3.2),
        inner = ring(-1.45 * s, 3.2);
      // Ground contact and tread.
      shape(c, black, [...outer.slice(3, 10), ...inner.slice(3, 10).reverse()]);
      shape(c, '#202639', outer, '#090e1e', k * 0.28);
      if (nearSide * s > 9 || Math.abs(steer) > 0.18) {
        shape(c, '#9aadbd', ring(1.41 * s, 2.08));
        shape(c, '#30344d', ring(1.45 * s, 1.52));
        shape(c, '#fff1cf', ring(1.48 * s, 0.74));
      }
    }
  };
  for (const s of sides) if (s * nearSide <= 9) wheels(s);
  // Body, flared arches, and rocker panels.
  const flank = (s) => [
    [-14.9, s * 7.1, 1.55],
    [-14.9, s * 7.1, 5.3],
    [-12, s * 8.5, 6.8],
    [4, s * 8.3, 6.5],
    [12, s * 7.9, 5.28],
    [15, s * 6.85, 4.3],
    [14.83, s * 6.85, 1.55],
  ];
  for (const s of sides) {
    patch(tint(c, p(0, 8 * s, 0), p(0, 8 * s, 7), [trim, body, clear]), flank(s), trim, 0.33);
    seam(black, 0.89, [-14, 7.2 * s, 1.6], [0, 8.6 * s, 1.5], [14, 7.2 * s, 1.6]);
    seam(white, 0.47, [-13, 8 * s, 5], [-3, 8.5 * s, 5], [10, 8.2 * s, 4.45]);
  }
  const enamel = sideGradient(0, 7, trim, body, clear, body, body, trim);
  patch(enamel, flank(-1).slice(1, -1).concat(flank(1).slice(1, -1).reverse()), trim, 0.4);
  for (const s of sides) if (s * nearSide > 9) wheels(s);
  // Distinct ivory twin stripes catch the light at the bonnet and boot.
  for (const s of sides) {
    const a = s * 0.54,
      b = s * 2.18;
    patch(white, [
      [6, a, 6.36],
      [14.8, a, 4.43],
      [14.8, b, 4.43],
      [6, b, 6.36],
    ]);
    patch(white, [
      [-14.8, a, 5.55],
      [-9, a, 6.9],
      [-9, b, 6.9],
      [-14.8, b, 5.55],
    ]);
  }
  const glass = tint(c, p(0, 0, 6), p(0, 0, 11), ['#13223e', '#234165', '#679bcc']);
  const cabin = (s) => [
    [-10, s * 6.64, 6.76],
    [-5.25, s * 5.63, 10.31],
    [3.45, s * 5.51, 10.42],
    [8.3, s * 6.5, 6.02],
  ];
  const panes = (s) => {
    patch(glass, cabin(s), trim, 0.46);
    seam(body, 0.59, [-1.7, s * 5.7, 10.3], [-1.83, s * 6.8, 6.55]);
    seam(white, 0.29, [2.7, s * 5.77, 9.71], [6.9, s * 6.52, 6.55]);
  };
  for (const s of sides) if (s * nearSide <= 0) panes(s);
  const windshield = (front) => {
    const a = front ? 3.45 : -5.25,
      b = front ? 8.3 : -10,
      z = front ? 6.02 : 6.76;
    patch(
      glass,
      [
        [a, -5.52, 10.38],
        [a, 5.52, 10.38],
        [b, 6.55, z],
        [b, -6.55, z],
      ],
      trim,
      0.59,
    );
    seam('#c2f6ffcc', 0.42, [a, -4.56, 10.21], [a, 2.7, 10.21]);
    patch('#c7f0ff35', [
      [a, -4, 10.22],
      [a, -1, 10.22],
      [b, -3.18, z],
      [b, -5.8, z],
    ]);
  };
  windshield(rear);
  for (const s of sides) if (s * nearSide > 0) panes(s);
  windshield(!rear);
  patch(
    enamel,
    [
      [-5.19, -5.6, 10.4],
      [3.39, -5.6, 10.4],
      [3.73, -4.52, 10.51],
      [3.73, 4.52, 10.51],
      [3.39, 5.6, 10.4],
      [-5.19, 5.6, 10.4],
    ],
    trim,
    0.28,
  );
  const roundel = p(-0.68, 0, 10.54);
  if (roundel.scale > 1.08) {
    const rr = roundel.scale * size;
    ellipse(c, roundel, 3.76 * rr, 2.42 * rr, '#fffbea');
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = black;
    c.font = 'italic 950 ' + 4.94 * rr + 'px system-ui';
    c.fillText(String(car.index + 1), roundel.x, roundel.y + 0.14 * rr);
  }
  for (const s of sides) {
    patch(trim, [
      [3.9, 7.1 * s, 7.2],
      [5.1, 10 * s, 7.25],
      [4.4, 10.32 * s, 8.23],
      [3.78, 7.8 * s, 8.23],
    ]);
    seam(clear, 0.52, [4.38, 10.2 * s, 8.23], [3.78, 7.8 * s, 8.23]);
  }
  if (rear && eye * co - side * sn < -14.8) {
    // Tail lights, exhausts and fin, all anchored to the rear fascia.
    patch(
      trim,
      [
        [-14.9, -7.2, 1.55],
        [-14.9, 7.2, 1.55],
        [-14.9, 7.2, 5.52],
        [-14.9, -7.2, 5.52],
      ],
      black,
      0.29,
    );
    patch('#211d2b', [
      [-15, -7.53, 1.1],
      [-15, 7.53, 1.1],
      [-15, 7.3, 3],
      [-15, -7.3, 3],
    ]);
    seam(black, 1.95, [-15.1, -6.28, 4.18], [-15.1, 6.28, 4.18]);
    for (const s of sides) {
      const brake = car.braking;
      seam(brake ? '#ff5650' : '#ef3139', 1.36, [-15.2, 6.17 * s, 4.27], [-15.2, 3.35 * s, 4.27]);
      seam(brake ? '#fff4b6' : '#ff9678', 0.41, [-15.24, 6 * s, 4.52], [-15.24, 3.84 * s, 4.52]);
      const tip = p(-15.46, 5.22 * s, 1.94);
      ellipse(c, tip, k * 0.88, k * 0.62, car.boost ? '#d4faff' : black, '#8da4be', k * 0.28);
      if (brake && !calm) {
        const q = p(-15.5, 4.67 * s, 4.48);
        glow(c, q.x, q.y, k * 4.26, '#ff3622d1');
        const r = p(-16.3, 4.67 * s, 0.12);
        glow(c, r.x, r.y, k * 5.84, '#ff301d83');
      }
      seam(black, 0.83, [-12.7, 5.69 * s, 6], [-13.76, 5.69 * s, 8.5]);
    }
    seam('#f5df9d', 0.94, [-15.23, -1.31, 3.69], [-15.23, 1.31, 3.69]);
    patch(
      black,
      [
        [-14.72, -8.72, 8.15],
        [-14.72, 8.72, 8.15],
        [-12.36, 8.34, 8.55],
        [-12.36, -8.34, 8.55],
      ],
      '#101426',
      0.22,
    );
    seam(clear, 0.6, [-13.88, -8.34, 8.5], [-13.88, 8.34, 8.5]);
  } else if (!rear) {
    patch(trim, [
      [15, -6.8, 1.5],
      [15, 6.8, 1.5],
      [15, 6.8, 4.34],
      [15, -6.8, 4.34],
    ]);
    for (const s of sides) seam('#fff9b0', 1.25, [15.1, 5.93 * s, 3.9], [15.1, 3.74 * s, 3.9]);
    seam(black, 0.84, [15.1, -2.83, 2.89], [15.1, 2.83, 2.89]);
  }
  if (!calm && Math.abs(car.slide) > SLIDE_MARK) {
    for (let j = 0; j < 6; j++) {
      const f = ((tick + j * 4) % 24) / 24,
        tip = p(-13 - f * 21, (j % 2 ? 7 : -7) + f * car.slide * 0.085, 2 + 4 * f);
      if (tip.depth > 2) dot(c, tip.x, tip.y, k * (1.6 + f * 4), '#fcf7ea46');
    }
  }
  c.restore();
}
