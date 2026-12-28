/** Small drawing primitives shared by the projected scenery and cars. */
export function shape(c, ink, points, stroke, width = 1) {
  if (points.some((p) => p.depth <= 0)) return;
  c.beginPath();
  c.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) c.lineTo(points[i].x, points[i].y);
  if (ink) {
    c.closePath();
    c.fillStyle = ink;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}

export function tint(c, a, b, stops) {
  const gradient = c.createLinearGradient(a.x, a.y, b.x, b.y);
  stops.forEach((colour, i) => gradient.addColorStop(i / (stops.length - 1), colour));
  return gradient;
}

export function ellipse(c, point, rx, ry, ink, edge, thickness) {
  c.beginPath();
  c.ellipse(point.x, point.y, rx, ry, 0, 0, Math.PI * 2);
  if (ink) {
    c.fillStyle = ink;
    c.fill();
  }
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = thickness;
    c.stroke();
  }
}
