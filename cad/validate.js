// Validación básica de los STL: estanqueidad, volumen y triángulos degenerados.
const fs = require("fs");
const path = require("path");

function readStl(file) {
  const buf = fs.readFileSync(file);
  const count = buf.readUInt32LE(80);
  const vertices = [];
  const triangles = [];
  let min = [Infinity, Infinity, Infinity];
  let max = [-Infinity, -Infinity, -Infinity];

  for (let i = 0; i < count; i++) {
    const base = 84 + i * 50;
    const tri = [];
    for (let v = 0; v < 3; v++) {
      const o = base + 12 + v * 12;
      const p = [
        buf.readFloatLE(o),
        buf.readFloatLE(o + 4),
        buf.readFloatLE(o + 8),
      ];
      tri.push(p);
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], p[k]);
        max[k] = Math.max(max[k], p[k]);
      }
    }
    triangles.push(tri);
  }
  return { triangles, min, max };
}

function key(p, q) {
  const a = p.map((v) => v.toFixed(4)).join(",");
  const b = q.map((v) => v.toFixed(4)).join(",");
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function volume(triangles) {
  let v = 0;
  for (const [a, b, c] of triangles) {
    v +=
      (a[0] * (b[1] * c[2] - b[2] * c[1]) -
        a[1] * (b[0] * c[2] - b[2] * c[0]) +
        a[2] * (b[0] * c[1] - b[1] * c[0])) /
      6;
  }
  return v;
}

function area(a, b, c) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const cross = [
    u[1] * v[2] - u[2] * v[1],
    u[2] * v[0] - u[0] * v[2],
    u[0] * v[1] - u[1] * v[0],
  ];
  return Math.hypot(...cross) / 2;
}

function validate(file) {
  const { triangles, min, max } = readStl(file);
  const edges = new Map();
  let degenerate = 0;
  for (const [a, b, c] of triangles) {
    if (area(a, b, c) < 1e-8) degenerate++;
    for (const [p, q] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      const k = key(p, q);
      edges.set(k, (edges.get(k) || 0) + 1);
    }
  }
  let open = 0;
  let nonManifold = 0;
  for (const count of edges.values()) {
    if (count === 1) open++;
    else if (count > 2) nonManifold++;
  }
  console.log(
    JSON.stringify(
      {
        file: path.basename(file),
        triangles: triangles.length,
        degenerate,
        openEdges: open,
        nonManifoldEdges: nonManifold,
        volumeCm3: Number((volume(triangles) / 1000).toFixed(2)),
        bbox: { min, max },
      },
      null,
      2,
    ),
  );
}

for (const name of ["timecode-box-base.stl", "timecode-box-lid.stl"]) {
  validate(path.join(__dirname, "stl", name));
}
