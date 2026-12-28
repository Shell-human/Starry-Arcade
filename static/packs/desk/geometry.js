/*! DeskPark https://github.com/solitern/DeskPark
MIT License

Copyright (c) 2026 solitern

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/

// src/games/hexisle/geometry.ts
var HEX_AXIAL = (() => {
  const out = [];
  for (let r = -2; r <= 2; r++)
    for (let q = -2; q <= 2; q++) if (Math.abs(q + r) <= 2) out.push({ q, r });
  return out;
})();
var SQ3 = Math.sqrt(3);
var HEX_CENTER = HEX_AXIAL.map(({ q, r }) => ({
  x: SQ3 * (q + r / 2),
  y: 1.5 * r
}));
var CORNER_ANGLES = [-30, 30, 90, 150, 210, 270].map((d) => d * Math.PI / 180);
var key = (p) => `${Math.round(p.x * 1e3)},${Math.round(p.y * 1e3)}`;
var built = (() => {
  const vertices = [];
  const index = /* @__PURE__ */ new Map();
  const hexVerts = HEX_CENTER.map(
    (c) => CORNER_ANGLES.map((a) => {
      const p = { x: c.x + Math.cos(a), y: c.y + Math.sin(a) };
      const k = key(p);
      let i = index.get(k);
      if (i === void 0) {
        i = vertices.length;
        index.set(k, i);
        vertices.push({ x: Math.round(p.x * 1e4) / 1e4, y: Math.round(p.y * 1e4) / 1e4 });
      }
      return i;
    })
  );
  const edges = [];
  const edgeIndex = /* @__PURE__ */ new Map();
  const hexEdges = hexVerts.map(
    (vs) => vs.map((a, i) => {
      const b = vs[(i + 1) % 6];
      const k = a < b ? `${a}-${b}` : `${b}-${a}`;
      let e = edgeIndex.get(k);
      if (e === void 0) {
        e = edges.length;
        edgeIndex.set(k, e);
        edges.push(a < b ? [a, b] : [b, a]);
      }
      return e;
    })
  );
  return { vertices, hexVerts, edges, hexEdges };
})();
var VERTICES = built.vertices;
var EDGES = built.edges;
var HEX_VERTS = built.hexVerts;
var HEX_EDGES = built.hexEdges;
var VERT_HEXES = VERTICES.map(
  (_, v) => HEX_VERTS.map((vs, h) => vs.includes(v) ? h : -1).filter((h) => h >= 0)
);
var VERT_EDGES = VERTICES.map(
  (_, v) => EDGES.map(([a, b], e) => a === v || b === v ? e : -1).filter((e) => e >= 0)
);
var VERT_NEIGHBORS = VERTICES.map(
  (_, v) => VERT_EDGES[v].map((e) => EDGES[e][0] === v ? EDGES[e][1] : EDGES[e][0])
);
var HEX_NEIGHBORS = HEX_EDGES.map(
  (es, h) => HEX_EDGES.map((other, j) => j !== h && other.some((e) => es.includes(e)) ? j : -1).filter(
    (j) => j >= 0
  )
);
var COAST_EDGES = (() => {
  const count = /* @__PURE__ */ new Map();
  for (const es of HEX_EDGES) for (const e of es) count.set(e, (count.get(e) ?? 0) + 1);
  const coast = [...count].filter(([, c]) => c === 1).map(([e]) => e);
  const angle = (e) => {
    const [a, b] = EDGES[e];
    const mx = (VERTICES[a].x + VERTICES[b].x) / 2;
    const my = (VERTICES[a].y + VERTICES[b].y) / 2;
    return Math.atan2(my, mx);
  };
  return coast.sort((a, b) => angle(a) - angle(b));
})();
var PORT_EDGES = [0, 3, 6, 10, 13, 16, 20, 23, 26].map(
  (i) => COAST_EDGES[i]
);
function edgeMid(e) {
  const [a, b] = EDGES[e];
  return { x: (VERTICES[a].x + VERTICES[b].x) / 2, y: (VERTICES[a].y + VERTICES[b].y) / 2 };
}
export {
  COAST_EDGES,
  EDGES,
  HEX_AXIAL,
  HEX_CENTER,
  HEX_EDGES,
  HEX_NEIGHBORS,
  HEX_VERTS,
  PORT_EDGES,
  VERTICES,
  VERT_EDGES,
  VERT_HEXES,
  VERT_NEIGHBORS,
  edgeMid
};
