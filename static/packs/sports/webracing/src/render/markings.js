import { pointAt } from '../game/path.js';
import { shape } from './paint.js';

/** Fine paint is rasterized at screen resolution. Centre distances follow the
 * same polyline used by the physics, including the reverse grid. */
function station(t, d) {
  const a = pointAt(t.path, d);
  // Blend the two adjacent tangents to avoid a sawtooth on tight hairpins.
  const u = pointAt(t.path, d - 11),
    v = pointAt(t.path, d + 11);
  const length = Math.hypot(v.x - u.x, v.y - u.y);
  const tx = (v.x - u.x) / length,
    ty = (v.y - u.y) / length;
  return (off, along = 0) => ({ x: a.x - ty * off + tx * along, y: a.y + tx * off + ty * along });
}

export class Markings {
  constructor(t) {
    this.tiles = [];
    this.grid = [];
    const total = t.path.total;
    const neon = t.key === 'neon';
    const warm = t.key === 'studio' || t.key === 'breakfast';
    const thin = neon ? 2.7 : 3.5;
    const count = Math.ceil(total / 40) * 2;
    const mark = (where, points, ink, edge = '', z = 0) => {
      this.tiles.push({ where, points, ink, edge, z });
    };
    for (let i = 0; i < count; i++) {
      // Split each bevel at the midpoint so adjacent segments share endpoints.
      for (let j = 0; j < 2; j++) {
        const a = station(t, (total * (i + j * 0.5)) / count);
        const b = station(t, (total * (i + (j + 1) * 0.5)) / count);
        for (const sign of [-1, 1]) {
          const outside = (t.width + thin + 1.5) * sign,
            inside = (t.width - thin + 1.5) * sign;
          const scarlet = t.key === 'pool' ? '#f4bc42' : t.key === 'studio' ? '#ee6657' : '#dc493c';
          const colour = neon ? (sign === 1 ? '#4bf7ff' : '#fa7af8') : i % 2 ? scarlet : '#fff9e7';
          const corners = [a(inside), b(inside), b(outside), a(outside)];
          const where = a(t.width * sign);
          mark(where, corners, colour, colour, 0.38);
          if (!neon) {
            mark(
              where,
              [a(inside), b(inside), b(inside - 1.18 * sign), a(inside - 1.18 * sign)],
              i % 2 ? '#861d2edb' : '#af8066bf',
            );
          } else {
            const middle = t.width + 1.5;
            mark(
              where,
              [
                a((middle - 1) * sign),
                b((middle - 1) * sign),
                b((middle + 1) * sign),
                a((middle + 1) * sign),
              ],
              '#fcffff',
              '',
              0.4,
            );
          }
        }
      }
    }
    // A fresh layer of paint over the filtered road texture.
    for (let d = 0; d < total - 17; d += 56) {
      if (d < 30) continue;
      const a = station(t, d),
        b = station(t, d + 13),
        u = station(t, d + 26);
      mark(
        b(0),
        [a(-1.39), b(-1.39), u(-1.39), u(1.39), b(1.39), a(1.39)],
        warm ? '#fff9e482' : t.theme.line + '81',
      );
    }
    const at = pointAt(t.path, 0);
    const point = (ahead, side) => ({
      x: at.x + at.tx * ahead - at.ty * side,
      y: at.y + at.ty * ahead + at.tx * side,
    });
    const square = t.width / 4;
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 8; col++) {
        const u = row * 11 - 16,
          v = (col - 4) * square;
        this.grid.push({
          where: at,
          points: [point(u, v), point(u + 11, v), point(u + 11, v + square), point(u, v + square)],
          ink: (row + col) % 2 ? '#fffbed' : '#111524',
          z: 0.04,
        });
      }
    for (let row = 0; row < 2; row++) {
      const bay = station(t, -t.start.back - row * 46);
      for (const side of [-1, 1]) {
        const lane = t.width * 0.42 * side;
        this.grid.push({
          where: bay(lane),
          points: [bay(lane - 12, 7), bay(lane - 12, -17), bay(lane + 12, -17), bay(lane + 12, 7)],
          ink: null,
          edge: '#fff8ddda',
          z: 0.04,
        });
      }
    }
  }

  draw(c, cam) {
    const render = ({ where, points, ink, edge, z }) => {
      const forward = cam.forward(where.x, where.y);
      if (forward > 327 || forward < -Math.min(56, cam.distance * 0.8)) return;
      const visible = (cam.cx * (cam.distance + forward * cam.cos)) / cam.focal;
      if (Math.abs(cam.right(where.x, where.y)) > visible + 58) return;
      const screen = points.map((p) => cam.project(p.x, p.y, z));
      if (screen.some((p) => p.depth < 10)) return;
      c.globalAlpha = Math.min(1, (328 - forward) / 185);
      shape(c, ink, screen, edge, ink ? 0.65 : 1.62 * screen[0].scale);
    };
    for (const section of this.tiles) render(section);
    for (const tile of this.grid) render(tile);
    c.globalAlpha = 1;
  }
}
