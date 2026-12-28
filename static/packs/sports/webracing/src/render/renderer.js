/** Chase view for the six tabletop circuits. Rendering has no control path
 * into the simulator. Replays and spectators get the same driver-relative view. */
import { BOOST_R, SLIDE_MARK } from '../constants.js';
import { pointAt } from '../game/path.js';
import { roadDemand, wrongWay } from '../assist.js';
import { ChaseCamera } from './camera.js';
import { Ground } from './ground.js';
import { landmarks, paintLandmark } from './scenery.js';
import { raceCar } from './cars.js';
import { dashboard, star, glow } from './craft.js';
import { shape } from './paint.js';

export { preview, circuitInfo } from './craft.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.reset();
  }

  reset() {
    this.marks = [];
    this.trails = [];
    this.shake = 0;
    this.lastTick = -1;
    this.cam = null;
  }

  dispose() {
    this.reset();
    this.ground?.dispose();
    this.ground = null;
    if (this.layer) this.layer.width = this.layer.height = 1;
    this.layer = null;
    this.posts = [];
  }

  knock(hard) {
    this.shake = Math.min(3.8, Math.max(this.shake, hard / 70));
  }

  follow(state, info = {}) {
    const { cars } = state;
    const mine = cars[info.seat] || cars[0];
    this.focus = mine.outAt ? cars.find((c) => c.place === 1 && !c.outAt) || mine : mine;
    const { width, height } = this.canvas;
    this.cam = new ChaseCamera(this.focus, width, height, info.reduced);
    return this.cam;
  }

  toScreen(x, y, z = 0) {
    return this.cam.project(x, y, z);
  }

  draw(state, info = {}) {
    const { track, tick } = state;
    if (this.ground?.key !== track.key || this.ground.reverse !== !!track.reverse) {
      this.dispose();
      this.ground = new Ground(track);
      this.posts = landmarks(track);
    }
    if (info.cut || tick < this.lastTick || tick > this.lastTick + 20) this.reset();
    const cam = this.follow(state, info),
      c = this.ctx;
    const ratio = this.canvas.clientWidth > 0 ? cam.w / this.canvas.clientWidth : 1;
    c.save();
    c.resetTransform();
    c.lineCap = c.lineJoin = 'round';
    c.imageSmoothingEnabled = true;
    if (!info.reduced && this.shake > 0.2) {
      const magnitude = this.shake * ratio;
      this.shake *= 0.81;
      // Overscan protects the canvas edges on impact.
      const scale = 1 + (magnitude * 2.2) / Math.min(cam.w, cam.h);
      c.translate(
        cam.cx + Math.sin(tick * 1.7) * magnitude,
        cam.h * 0.5 + Math.cos(tick * 2.1) * magnitude,
      );
      c.scale(scale, scale);
      c.translate(-cam.cx, -cam.h * 0.5);
    } else this.shake = 0;
    this.ground.draw(c, cam);
    if (!info.reduced) this.tyreMarks(state);
    this.turbos(state, info.reduced);
    this.scene(state, info);
    c.restore();
    const focus = this.focus.index;
    dashboard(
      c,
      state,
      this.focus,
      ratio,
      info.reduced,
      info.watching,
      info.hints === false ? null : roadDemand(state, focus),
      wrongWay(state, focus),
    );
    this.lastTick = tick;
  }

  /** Cull items behind the lens before projection. Collectibles, traffic and
   * obstacles share one depth order, so a distant star cannot cover the car. */
  scene(state, info) {
    const cam = this.cam,
      c = this.ctx;
    const queue = [];
    const consider = (type, item, r) => {
      const { x, y } = item;
      const along = cam.forward(x, y);
      if (along > 915 || along < -Math.min(52, cam.distance * 0.56)) return;
      const side = cam.right(x, y);
      if (Math.abs(side) > r * 1.65 + (cam.cx * (cam.distance + along * cam.cos)) / cam.focal) return;
      queue.push({ type, item, along, side });
    };
    for (const item of this.posts) consider(item.type, item, item.r);
    for (const a of state.tokens)
      if (a.ready - state.tick <= 0 || a.ready - state.tick > 452) consider('star', a, 16);
    for (const car of state.cars) if (!car.outAt && car !== this.focus) consider('car', car, 19);
    queue.sort((a, b) => b.along - a.along);
    for (const { type, item, along, side } of queue) {
      c.globalAlpha = Math.min(1, (925 - along) / 520);
      if (type === 'car') this.vehicle(item, along, side, state.tick, info.reduced);
      else if (type === 'star') star(c, state.tick, item, cam.local(along, side, 9), info.reduced);
      else paintLandmark(c, cam, state.track.key, item, info.hints !== false, along, side);
    }
    c.globalAlpha = 1;
    this.vehicle(this.focus, 0, 0, state.tick, info.reduced);
  }

  vehicle(car, along, side, tick, calm) {
    const c = this.ctx,
      cam = this.cam;
    let alpha = car.mode === 'waiting' ? 0.8 : car.mode === 'falling' ? 1 - car.fell * 0.65 : 1;
    if (car.ghost && car !== this.focus) alpha *= 0.36;
    // Fade a rival between lens and driver as one composited object. Applying
    // opacity per polygon would reveal the axles through the cabin.
    if (along < 0) {
      const clearance = Math.max(0, Math.abs(side) - 9);
      alpha *= Math.min(1, Math.max(0, (along + 39 + clearance * 0.61) / 33));
    }
    if (alpha <= 0.015) return;
    if (alpha >= 1) {
      raceCar(c, cam, car, along, side, tick, calm);
      return;
    }
    if (!this.layer) this.layer = document.createElement('canvas');
    const layer = this.layer;
    if (layer.width !== cam.w) layer.width = cam.w;
    if (layer.height !== cam.h) layer.height = cam.h;
    const temp = layer.getContext('2d');
    temp.clearRect(0, 0, cam.w, cam.h);
    temp.lineCap = temp.lineJoin = 'round';
    raceCar(temp, cam, car, along, side, tick, calm);
    c.save();
    c.globalAlpha *= alpha;
    c.drawImage(layer, 0, 0);
    c.restore();
  }

  tyreMarks(state) {
    // Join consecutive positions of each rear tyre. Break the trail at a
    // recovery, camera cut or long network gap, even if the tyres still slip.
    if (this.lastTick !== state.tick) {
      for (const car of state.cars) {
        if (car.mode !== 'run' || Math.abs(car.slide) < SLIDE_MARK) {
          this.trails[car.index] = null;
          continue;
        }
        const dx = Math.cos(car.angle),
          dy = Math.sin(car.angle);
        const x = car.x - 9.5 * dx,
          y = car.y - 9.5 * dy;
        const pair = [-7.5, 7.5].map((v) => ({ x: x - v * dy, y: y + v * dx }));
        const prev = this.trails[car.index];
        if (prev && state.tick - prev.tick < 7 && Math.hypot(x - prev.x, y - prev.y) < 39) {
          this.marks.push({ from: prev.pair, pair, x, y, tick: state.tick });
        }
        this.trails[car.index] = { pair, x, y, tick: state.tick };
      }
      while (this.marks.length > 320 || this.marks[0]?.tick < state.tick - 194) this.marks.shift();
    }
    const c = this.ctx;
    c.lineCap = 'butt';
    for (const { from, pair, x, y, tick } of this.marks) {
      const d = this.cam.forward(x, y);
      if (d < -40 || d > 390) continue;
      const p = this.toScreen(x, y);
      if (p.x < -24 * p.scale || p.x > this.cam.w + 24 * p.scale) continue;
      c.globalAlpha = 0.26 * (1 - (state.tick - tick) / 195);
      for (let i = 0; i < 2; i++) {
        const a = from[i],
          b = pair[i];
        shape(c, null, [this.toScreen(a.x, a.y), this.toScreen(b.x, b.y)], '#171632', p.scale * 1.65);
      }
    }
    c.lineCap = 'round';
    c.globalAlpha = 1;
  }

  turbos(state, calm) {
    const c = this.ctx;
    for (const boost of state.boosts) {
      const { x, y } = boost;
      const d = this.cam.forward(x, y);
      if (d < -35 || d > 740) continue;
      // A chevron must point down the actual road, even from the wrong side.
      if (!this.boostLines) this.boostLines = new WeakMap();
      let slope = this.boostLines.get(boost);
      if (!slope) {
        const path = state.track.path;
        let best = Infinity,
          at = 0;
        for (let i = 0; i < path.count; i++) {
          const dist = (path.x[i] - x) ** 2 + (path.y[i] - y) ** 2;
          if (dist < best) {
            best = dist;
            at = path.along[i];
          }
        }
        slope = pointAt(path, at);
        this.boostLines.set(boost, slope);
      }
      const { tx, ty } = slope;
      const p = (u, v) => this.toScreen(x + u * tx - v * ty, y + u * ty + v * tx);
      const base = p(0, 0),
        r = BOOST_R;
      const pulse = calm ? 1 : 0.85 + 0.15 * Math.sin(state.tick * 0.16 + boost.born);
      c.globalAlpha = Math.min(1, boost.life / 60) * pulse;
      glow(c, base.x, base.y, r * base.scale * 1.75, '#ffe17ade');
      shape(c, '#ed7919', [p(-r, -r), p(r, -r), p(r, r), p(-r, r)], '#fff295', base.scale);
      for (const j of [-0.38, 0.32]) {
        shape(
          c,
          null,
          [p((j - 0.2) * r, -0.69 * r), p((j + 0.24) * r, 0), p((j - 0.2) * r, 0.69 * r)],
          '#fffee0',
          base.scale * 3.4,
        );
      }
    }
    c.globalAlpha = 1;
  }
}
