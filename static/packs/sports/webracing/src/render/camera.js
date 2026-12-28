/** Coordinates on the track are x right, y down. Positive heading is clockwise.
 * In the view, forward is always up the road, driver-right is screen-right.
 * No track spline, suggested line or opponent position enters this calculation.
 * The lens and aim point adapt separately so tall and wide layouts keep useful
 * peripheral vision without cutting the rear wheels off. */
import { TOP_SPEED } from '../constants.js';

export class ChaseCamera {
  constructor(car, width, height, calm = false) {
    this.w = width;
    this.h = height;
    this.x = car.x;
    this.y = car.y;
    this.fx = Math.cos(car.angle);
    this.fy = Math.sin(car.angle);
    this.cx = width / 2;
    this.cy = height * 0.73;
    this.horizon = height * 0.192;
    this.focal = Math.max(
      Math.min(width * 0.94, height * 0.96),
      height * 0.61,
      Math.min(width * 0.46, height * 1.43),
    );
    const tangent = (this.cy - this.horizon) / this.focal;
    this.cos = 1 / Math.sqrt(1 + tangent * tangent);
    this.sin = tangent * this.cos;
    const speed = Math.min(1.2, Math.hypot(car.vx, car.vy) / TOP_SPEED);
    this.zoom = Math.min(width / 119, height / 82) / (1 + (calm ? 0.04 : 0.095 * speed * speed));
    this.distance = this.focal / this.zoom;
  }

  /** Signed distance along the heading, independent of camera pitch. */
  forward(x, y) {
    return (x - this.x) * this.fx + (y - this.y) * this.fy;
  }

  right(x, y) {
    return (y - this.y) * this.fx - (x - this.x) * this.fy;
  }

  /** Project a point relative to the centre of the focused car. Positive z is up. */
  local(forward, right, z = 0) {
    const depth = this.distance + forward * this.cos - z * this.sin;
    const scale = this.focal / Math.max(1, depth);
    return {
      x: this.cx + right * scale,
      y: this.cy - (forward * this.sin + z * this.cos) * scale,
      scale,
      depth,
    };
  }

  project(x, y, z = 0) {
    return this.local(this.forward(x, y), this.right(x, y), z);
  }

  /** Inverse of local() on the ground plane. A line at a fixed y samples
   * one horizontal line of the rotated table. Never sample beyond the horizon. */
  roadAt(y) {
    const scale = (this.zoom * (y - this.horizon)) / (this.cy - this.horizon);
    return { scale, forward: (this.cy - y) / (this.sin * scale) };
  }
}
