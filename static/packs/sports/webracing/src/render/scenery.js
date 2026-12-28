/** Miniature landscapes beyond the tables. The repeating panorama scrolls
 * with heading. The track itself, posts and hazards use world coordinates. */
import { box, dot, glow } from './craft.js';
import { pointAt } from '../game/path.js';
import { ellipse, shape, tint } from './paint.js';

const colours = {
  breakfast: ['#759fdd', '#ffb192', '#ffe3ae', '#b7829c', '#8a6988', '#ffebbf'],
  garden: ['#61b4e9', '#a9eef3', '#fff0ce', '#73afa7', '#488579', '#fdfbe0'],
  desk: ['#7792d2', '#dfb7e8', '#ffdaa2', '#9187ad', '#665a88', '#fff5bf'],
  studio: ['#9784ec', '#f8a9d3', '#ffe4ae', '#bf7eae', '#805f9c', '#fff9ca'],
  pool: ['#172f64', '#367fa4', '#ffce92', '#30687e', '#194654', '#ffe3a7'],
  neon: ['#151446', '#6338ab', '#f088c3', '#442b7a', '#242059', '#80ffff'],
};
const TAU = Math.PI * 2;
const frac = (n) => n - Math.floor(n);

export function skyline(c, cam, key, end) {
  const [top, middle, air, far, near, light] = colours[key];
  const { w, h, focal, fx, fy } = cam;
  const night = key === 'neon' || key === 'pool';
  const offset = Math.atan2(fy, fx) / TAU;
  const ratio = w / (TAU * focal);
  const colour = c.createLinearGradient(0, 0, 0, end);
  colour.addColorStop(0, top);
  colour.addColorStop(0.71, middle);
  colour.addColorStop(1, air);
  c.fillStyle = colour;
  c.fillRect(0, 0, w, end);
  const wrap = (count, render) => {
    const i0 = Math.floor((offset - ratio / 2) * count);
    const i1 = Math.ceil((offset + ratio / 2) * count);
    for (let i = i0 - 1; i <= i1 + 1; i++) {
      const n = ((i % count) + count) % count;
      const x = (i / count - offset) * TAU * focal + w / 2;
      render(x, (TAU * focal) / count, n);
    }
  };
  if (night) {
    wrap(112, (x, step, i) => {
      for (let j = 0; j < 3; j++)
        dot(c, x + (j * step) / 3, end * frac(0.3559 * i + 0.2 * j), 0.0017 * h, '#fff7e799');
    });
  }
  wrap(4, (x) => {
    x -= focal * 0.46;
    const y = end * 0.68,
      r = h * 0.054;
    glow(c, x, y, r * 3.6, light + '91');
    dot(c, x, y, r, key === 'neon' ? '#ffb582' : '#fffada');
    if (key === 'neon')
      for (let j = 0; j < 5; j++) {
        const yy = r * (0.19 * j - 0.12),
          ww = Math.sqrt(r * r - yy * yy);
        c.fillStyle = middle;
        c.fillRect(x - ww, y + yy, ww * 2, r * (0.024 + j * 0.017));
      }
  });
  if (!night)
    wrap(15, (x, step, i) => {
      const k = step * (0.057 + 0.037 * (i % 3));
      const y = (0.29 + 0.27 * frac(0.621 * i)) * end;
      c.save();
      c.globalAlpha = 0.3;
      c.beginPath();
      c.moveTo(x - 1.4 * k, y);
      c.bezierCurveTo(x - 1.4 * k, y - 0.59 * k, x - 0.76 * k, y - 0.65 * k, x - 0.62 * k, y - 0.58 * k);
      c.bezierCurveTo(x - 0.5 * k, y - 1.43 * k, x + 0.86 * k, y - 1.34 * k, x + 0.93 * k, y - 0.47 * k);
      c.bezierCurveTo(x + 1.52 * k, y - 0.66 * k, x + 1.87 * k, y - 0.45 * k, x + 2.04 * k, y);
      c.fillStyle = '#ffffed';
      c.fill();
      c.restore();
    });
  // Two depths of low hills or lit buildings, with a continuous join at ±π.
  const towers = night || key === 'desk';
  for (let layer = 0; layer < 2; layer++) {
    const ink = layer ? near : far;
    wrap(towers ? 72 + layer * 33 : 26 + layer * 5, (x, width, i) => {
      const high = end * (0.11 + (layer ? 0.26 : 0.45) * frac(0.73681 * i + 0.2 * layer));
      if (towers) {
        const y = end - high;
        c.fillStyle = ink;
        c.fillRect(x, y, width + 1, high + 1);
        c.fillRect(x + 0.22 * width, y - 0.1 * high, width * 0.5, high * 0.18);
        c.fillStyle = '#1514372d';
        c.fillRect(x + width * 0.75, y, width * 0.25, high);
        if (night) {
          c.fillStyle = (i % 2 ? light : '#ff79c1') + '99';
          if (i % 4 === 1) c.fillRect(x + 0.1 * width, y, 0.055 * width, high);
          for (let j = 0; j < 4; j++) {
            c.fillRect(
              x + (0.17 + 0.09 * (j % 2)) * width,
              y + (0.14 + j * 0.17) * high,
              0.4 * width,
              0.04 * high,
            );
          }
        }
      } else {
        c.beginPath();
        c.moveTo(x - 0.9 * width, end);
        c.bezierCurveTo(
          x - 0.56 * width,
          end - high * 0.55,
          x - width * 0.12,
          end - high * 1.6,
          x + 0.38 * width,
          end - high * 0.73,
        );
        c.lineTo(x + 1.04 * width, end);
        c.fillStyle = ink;
        c.fill();
      }
    });
  }
  const mist = c.createLinearGradient(0, end * 0.56, 0, end);
  mist.addColorStop(0, air + '00');
  mist.addColorStop(1, air);
  c.fillStyle = mist;
  c.fillRect(0, end * 0.56, w, end * 0.44 + 0.5);
  return air;
}

// Set dressing is baked once per direction. For a right bend the marker
// belongs on the left (outside) rail. The arrows have no gameplay effect.
export function landmarks(t) {
  const items = t.props.map((prop, index) => ({ ...prop, index, type: 'obstacle' }));
  const wall = t.edge === 'wall',
    count = Math.round(t.path.total / (wall ? 61 : 90));
  const edge = t.width + t.shoulder;
  for (let i = 0; i < count; i++) {
    const distance = (i * t.path.total) / count;
    const a = pointAt(t.path, distance),
      past = pointAt(t.path, distance - 82),
      next = pointAt(t.path, distance + 58);
    const bend = past.tx * next.ty - past.ty * next.tx;
    for (const sign of [-1, 1]) {
      const offset = (edge + (wall ? 3 : -2)) * sign;
      const x = a.x - a.ty * offset,
        y = a.y + a.tx * offset;
      const start = !i;
      const arrow = !start && bend * sign < -0.38;
      items.push({
        type: 'marker',
        x,
        y,
        sign,
        start,
        arrow,
        index: i,
        wall,
        tx: a.tx,
        ty: a.ty,
        r: start ? 26 : 14,
      });
    }
  }
  return items;
}

function signal(c, cam, key, item, hints, along, right) {
  const { sign, start, arrow, wall } = item;
  const base = cam.local(along, right),
    k = base.scale;
  if (along < -15 && Math.abs(right) < 25) return;
  const front = cam.fx * item.tx + cam.fy * item.ty;
  const marked = arrow && hints && front > 0.08;
  const tall = start || marked;
  const [, , , , , light] = colours[key];
  const paint = key === 'neon' ? light : key === 'pool' ? '#ffdc79' : '#fff3c9';
  const pole = cam.local(along, right, tall ? (start ? 36 : 17) : wall ? 10 : 5);
  const d = marked || start ? 1.38 * k : 1.04 * k;
  c.save();
  if (along < 36 && Math.abs(right) < 40) c.globalAlpha *= Math.max(0.08, (along + 10) / 46);
  ellipse(c, base, 4.1 * k, 1.85 * k, '#0d142773');
  shape(c, null, [base, pole], '#152238', d * 2.3);
  shape(
    c,
    null,
    [pole, { x: base.x * 0.55 + pole.x * 0.45, y: base.y * 0.55 + pole.y * 0.45 }],
    paint,
    d * 1.45,
  );
  if (start) {
    const left = sign > 0 ? pole.x : pole.x - k * 19;
    const top = pole.y - 3 * k;
    box(c, left - k * 0.7, top - k * 0.7, k * 20.4, k * 13.1, k * 0.7, '#15233c');
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 3; j++)
        if ((i + j) % 2 === 0) {
          c.fillStyle = '#fff9e6';
          c.fillRect(left + i * k * 3.8, top + j * k * 3.8, k * 3.86, k * 3.86);
        }
  } else if (marked) {
    const at = cam.local(along, right, 16);
    c.translate(at.x, at.y);
    c.scale(-sign * at.scale, at.scale);
    box(c, -10, -5.8, 20, 11.6, 1.6, '#14213b');
    box(c, -10, -5.8, 20, 11.6, 1.6, paint, 0.67);
    for (const x of [-4, 3]) {
      shape(c, '#ffcb40', [
        { x: x - 3.3, y: -4 },
        { x: x + 0.3, y: -4 },
        { x: x + 3.6, y: 0 },
        { x: x + 0.3, y: 4 },
        { x: x - 3.3, y: 4 },
        { x: x - 0.2, y: 0 },
      ]);
    }
  } else {
    if (key === 'neon' || key === 'pool') glow(c, pole.x, pole.y, k * 7, light + '96');
    dot(c, pole.x, pole.y, d * 1.85, '#182137');
    dot(c, pole.x, pole.y, d * 1.35, item.index % 3 === 1 && key !== 'neon' ? '#ff7454' : paint);
  }
  c.restore();
}

const jar = ['#852842', '#ff8455', '#cc3340', '#841e34'];
const ivory = ['#837189', '#fff9e7', '#fbebcf', '#bb9597'];
const neon = ['#3a286e', '#798bff', '#252161', '#130e45'];
const terracotta = ['#974130', '#fa9662', '#cf542e', '#803038'];

/** Solid objects use the radius of their contact circle. Draw a foreshortened
 * lip at the actual height, so the base sits exactly on the obstacle. */
function obstacle(c, cam, obj, along, right) {
  const { r, kind, index } = obj;
  const at = (z) => cam.local(along, right, z);
  const base = at(0),
    k = base.scale;
  const high = (cam.sin * (cam.distance + along * cam.cos)) / Math.max(1, cam.distance + along);
  const rim = (a, rad, ink, line, stroke) => ellipse(c, a, rad, rad * high, ink, line, stroke);
  const tube = (low, h, rb, rt, tones, cap) => {
    const a = at(low),
      b = at(h);
    const ra = a.scale * rb,
      rd = b.scale * rt;
    const ink = tint(c, { x: b.x - rd, y: b.y }, { x: b.x + rd, y: b.y }, tones);
    rim(a, ra, ink);
    shape(c, ink, [
      { x: a.x - ra, y: a.y },
      { x: b.x - rd, y: b.y },
      { x: b.x + rd, y: b.y },
      { x: a.x + ra, y: a.y },
    ]);
    rim(b, rd, cap);
  };
  const size = k * r;
  ellipse(c, base, size * 1.21, size * 0.56, '#12112961');
  if (kind === 'ball' || kind === 'stone') {
    const a = at(r * 0.97),
      radius = r * a.scale;
    const ink = c.createRadialGradient(a.x - radius * 0.32, a.y - radius * 0.44, 0, a.x, a.y, radius);
    const tones =
      kind === 'stone'
        ? ['#d8dfcf', '#807f8a', '#423f58']
        : [
            ['#ffefa6', '#ffb429', '#a83219'],
            ['#ffad91', '#f34858', '#740b49'],
            ['#97f6ff', '#2c85db', '#282576'],
            ['#b5aafa', '#553b88', '#151433'],
          ][index % 4];
    ink.addColorStop(0, tones[0]);
    ink.addColorStop(0.57, tones[1]);
    ink.addColorStop(1, tones[2]);
    if (kind === 'stone') {
      const pts = [
        [-0.99, 0.58],
        [-0.9, -0.27],
        [-0.56, -0.56],
        [0.31, -0.67],
        [0.92, -0.2],
        [1, 0.67],
        [0.46, 0.88],
        [-0.49, 0.88],
      ].map(([x, y]) => ({ x: a.x + x * radius, y: a.y + y * radius }));
      shape(c, ink, pts);
      shape(c, '#4c3f5d65', pts.slice(3, 7));
      shape(c, '#effad620', pts.slice(1, 5));
    } else {
      dot(c, a.x, a.y, radius, ink);
      dot(c, a.x - radius * 0.36, a.y - radius * 0.45, radius * 0.147, '#ffffff88');
      dot(c, a.x, a.y + radius * 0.08, radius * 0.42, '#fffaec');
      c.textBaseline = 'middle';
      c.textAlign = 'center';
      c.font = '900 ' + radius * 0.63 + 'px system-ui';
      c.fillStyle = '#101731';
      c.fillText(String(index + 1), a.x, a.y + radius * 0.1);
    }
  } else if (kind === 'node') {
    tube(0, 1.36 * r, r, 0.78 * r, neon, '#1d1a43');
    for (const h of [0.18, 0.54, 0.9, 1.23]) {
      const a = at(r * h);
      rim(a, (1.06 - h * 0.12) * a.scale * r, null, '#43e6f4', a.scale * 2);
    }
    const a = at(1.36 * r);
    rim(a, a.scale * r * 0.57, '#ec63e2', '#fff4ff', 1.6 * a.scale);
    glow(c, a.x, a.y, size * 1.6, '#fe67d997');
  } else if (kind === 'eraser') {
    const x = obj.x,
      y = obj.y;
    const slice = (u, v, z) => cam.project(x + u * r, y + v * r, z * r);
    const block = (lo, hi, faces) => {
      for (const s of [-1, 1]) {
        if ((cam.x - cam.fx * cam.cos * cam.distance - x) * s > 0) {
          const u = s > 0 ? hi : lo;
          shape(c, faces[1], [
            slice(u, -0.73, 0),
            slice(u, 0.73, 0),
            slice(u, 0.73, 0.92),
            slice(u, -0.73, 0.92),
          ]);
        }
        if ((cam.y - cam.fy * cam.cos * cam.distance - y) * s > 0)
          shape(c, faces[2], [
            slice(lo, 0.73 * s, 0),
            slice(hi, 0.73 * s, 0),
            slice(hi, 0.73 * s, 0.92),
            slice(lo, 0.73 * s, 0.92),
          ]);
      }
      shape(c, faces[0], [
        slice(lo, -0.73, 0.92),
        slice(hi, -0.73, 0.92),
        slice(hi, 0.73, 0.92),
        slice(lo, 0.73, 0.92),
      ]);
    };
    block(-1, 1, ['#ffbbb9', '#d56680', '#e3697a']);
    block(-0.58, 0.67, ['#def8ff', '#6796bd', '#7ea0c4']);
    block(-0.38, 0.42, ['#4f77b1', '#344c76', '#365685']);
  } else if (kind === 'pot') {
    tube(0, r, r * 0.68, r, terracotta, '#864425');
    tube(r * 0.86, r * 1.16, 1.04 * r, 1.03 * r, terracotta, '#efad6a');
    const a = at(1.16 * r);
    rim(a, a.scale * r * 0.86, '#543037');
    for (let i = 0; i < 9; i++) {
      const theta = i * 2.39;
      const leaf = cam.local(
        along + Math.sin(theta) * r * 0.6,
        right + Math.cos(theta) * r * 0.66,
        (1.56 + (i % 3) * 0.27) * r,
      );
      ellipse(c, leaf, size * 0.41, size * 0.53, ['#578b44', '#77b54c', '#adc952'][i % 3]);
    }
  } else if (kind === 'jar') {
    tube(0, 1.41 * r, r, 0.85 * r, jar, '#641635');
    tube(r * 1.32, r * 1.56, 0.88 * r, 0.87 * r, ivory, '#ffdd9b');
    const a = at(0.63 * r);
    ellipse(c, a, size * 0.58, size * 0.4, '#ffefb8');
    dot(c, a.x, a.y, size * 0.23, '#e44951');
  } else {
    const middle = at(0.87 * r);
    ellipse(
      c,
      { x: middle.x + size * 0.88, y: middle.y },
      size * 0.59,
      size * 0.54,
      null,
      '#d9bdb1',
      size * 0.23,
    );
    tube(0, 1.57 * r, r * 0.89, r, ivory, '#fff6e7');
    const b = at(1.57 * r);
    rim(b, b.scale * r * 0.89, '#7c3e29', '#ecae80', k * 1.4);
    rim(b, b.scale * r * 0.78, '#492431');
    const a = at(0.66 * r);
    dot(c, a.x, a.y, size * 0.34, '#e17046');
    dot(c, a.x, a.y, size * 0.19, '#ffdb96');
  }
}

export function paintLandmark(c, cam, key, prop, hints, fwd, side) {
  if (prop.type === 'marker') signal(c, cam, key, prop, hints, fwd, side);
  else {
    c.save();
    // Obstacles beside and behind the car turn transparent as they pass
    // between the driver and the lens. Physical collisions stay unchanged.
    if (fwd < 10 && Math.abs(side) < prop.r + 28) {
      c.globalAlpha *= Math.max(0, (fwd + 28) / 38);
      if (c.globalAlpha < 0.01) {
        c.restore();
        return;
      }
    }
    obstacle(c, cam, prop, fwd, side);
    c.restore();
  }
}
