import { drawTable } from './table.js';
import { skyline } from './scenery.js';
import { Markings } from './markings.js';

function make(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  return canvas;
}

/** Paint the actual track texture, including the simulator's spills and pockets,
 * onto the ground plane. All objects use the same pinhole projection. Using
 * two staging canvases keeps the near texture sharp, filters distant stripes
 * and bounds memory even in a very wide split window. No GPU context required. */
export class Ground {
  constructor(track) {
    this.key = track.key;
    this.reverse = !!track.reverse;
    this.floor = {
      breakfast: '#a2674d',
      garden: '#377160',
      desk: '#83544e',
      neon: '#21264c',
      pool: '#255757',
      studio: '#805171',
    }[track.key];
    this.table = drawTable(track, make);
    this.markings = new Markings(track);
    this.near = make(1010, 566);
    this.far = make(1032, 498);
  }

  draw(c, cam) {
    const { w, h } = cam;
    const end = Math.ceil(cam.local(1160, 0).y);
    const seam = Math.max(end, Math.round(cam.horizon + 0.185 * h));
    const sky = skyline(c, cam, this.key, end);
    if (seam > end) this.band(c, cam, this.far, end, seam, 0.54);
    this.band(c, cam, this.near, seam, h, 1.35);
    this.markings.draw(c, cam);

    // Aerial perspective hides the texture limit. Objects are faded with
    // the same horizon colour as they recede.
    const haze = c.createLinearGradient(0, end, 0, cam.local(122, 0).y);
    haze.addColorStop(0, sky);
    haze.addColorStop(0.18, sky + '8a');
    haze.addColorStop(0.56, sky + '19');
    haze.addColorStop(1, sky + '00');
    c.fillStyle = haze;
    c.fillRect(0, end, w, h - end);
  }

  band(c, cam, buffer, y0, y1, limit) {
    const ctx = buffer.getContext('2d', { alpha: false });
    const { forward: top, scale } = cam.roadAt(y0);
    const bottom = cam.roadAt(y1).forward;
    const margin = 3;
    const ax = Math.min(limit, ((buffer.width - 2 * margin) * scale) / cam.w);
    const ay = Math.min(limit, (buffer.height - 2 * margin) / (top - bottom));
    const cx = buffer.width / 2,
      cy = top * ay + margin;
    ctx.resetTransform();
    ctx.fillStyle = this.floor;
    ctx.fillRect(0, 0, buffer.width, buffer.height);
    ctx.setTransform(
      -cam.fy * ax,
      -cam.fx * ay,
      cam.fx * ax,
      -cam.fy * ay,
      cx + (cam.fy * cam.x - cam.fx * cam.y) * ax,
      cy + (cam.fx * cam.x + cam.fy * cam.y) * ay,
    );
    ctx.drawImage(this.table, 0, 0);

    // Use integer, half-open destination rows to avoid horizontal seams.
    const step = Math.max(1, Math.round(cam.h / 515));
    let previous = top;
    for (let y = y0; y < y1; y += step) {
      const next = Math.min(y + step, y1);
      const forward = cam.roadAt(next).forward;
      const half = (cam.cx * ax) / cam.roadAt((y + next) / 2).scale;
      c.drawImage(
        buffer,
        cx - half,
        cy - previous * ay,
        2 * half,
        (previous - forward) * ay,
        0,
        y,
        cam.w,
        next - y,
      );
      previous = forward;
    }
  }

  dispose() {
    for (const canvas of [this.table, this.near, this.far]) canvas.width = canvas.height = 1;
  }
}
