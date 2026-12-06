// ============================================================================
// Vista previa 3D de los STL (proyección isométrica + sombreado plano)
// ----------------------------------------------------------------------------
// No sustituye a un visor CAD: sirve para revisar la geometría exportada.
// ============================================================================

const fs = require("fs");
const path = require("path");

const CANVAS = { w: 1100, h: 850 };
const YAW = (35 * Math.PI) / 180;
const PITCH = (30 * Math.PI) / 180;

function readStl(file) {
  const buf = fs.readFileSync(file);
  const count = buf.readUInt32LE(80);
  const triangles = [];
  let min = [Infinity, Infinity, Infinity];
  let max = [-Infinity, -Infinity, -Infinity];

  for (let i = 0; i < count; i++) {
    const base = 84 + i * 50;
    const nx = buf.readFloatLE(base);
    const ny = buf.readFloatLE(base + 4);
    const nz = buf.readFloatLE(base + 8);
    const vertices = [];
    for (let v = 0; v < 3; v++) {
      const o = base + 12 + v * 12;
      const p = [
        buf.readFloatLE(o),
        buf.readFloatLE(o + 4),
        buf.readFloatLE(o + 8),
      ];
      vertices.push(p);
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k], p[k]);
        max[k] = Math.max(max[k], p[k]);
      }
    }
    triangles.push({ normal: [nx, ny, nz], vertices });
  }

  return { triangles, min, max };
}

function rotate(p) {
  const [x, y, z] = p;
  const x1 = x * Math.cos(YAW) - y * Math.sin(YAW);
  const y1 = x * Math.sin(YAW) + y * Math.cos(YAW);
  return [x1, z, y1];
}

function project(p, center, scale) {
  const [x, y, z] = rotate([p[0] - center[0], p[1] - center[1], p[2] - center[2]]);
  const sx = x;
  const sy = -(z * Math.cos(PITCH) - y * Math.sin(PITCH));
  const depth = y * Math.cos(PITCH) + z * Math.sin(PITCH);
  return { x: sx * scale + CANVAS.w / 2, y: sy * scale + CANVAS.h / 2, depth };
}

function hex(rgb) {
  return (
    "#" +
    rgb
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
  );
}

function render(file, out, color, title) {
  const { triangles, min, max } = readStl(file);
  const center = [
    (min[0] + max[0]) / 2,
    (min[1] + max[1]) / 2,
    (min[2] + max[2]) / 2,
  ];

  const scale = Math.min(
    (CANVAS.w - 140) / (max[0] - min[0] + max[1] - min[1]),
    (CANVAS.h - 160) / (max[1] - min[1] + max[2] - min[2] + 10),
  );

  const projected = triangles.map((t) => {
    const points = t.vertices.map((p) => project(p, center, scale));
    const n = rotate(t.normal);
    const light = [0.35, -0.55, 0.76];
    const len = Math.hypot(...light);
    const l = light.map((v) => v / len);
    const dot = Math.abs(n[0] * l[0] + n[1] * l[1] + n[2] * l[2]);
    const intensity = 0.28 + 0.72 * dot;
    return {
      points,
      depth:
        (points[0].depth + points[1].depth + points[2].depth) / 3,
      fill: hex(color.map((v) => v * intensity)),
    };
  });

  projected.sort((a, b) => a.depth - b.depth);

  const paths = projected
    .map((t) => {
      const d = t.points
        .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
        .join(" ");
      return `<path d="${d} Z" fill="${t.fill}" stroke="${t.fill}" stroke-width="0.35"/>`;
    })
    .join("\n");

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS.w}" height="${CANVAS.h}" viewBox="0 0 ${CANVAS.w} ${CANVAS.h}">
  <rect width="${CANVAS.w}" height="${CANVAS.h}" fill="#f4f4f2"/>
  <text x="40" y="48" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#1c1c1e">${title}</text>
  <text x="40" y="74" font-family="Segoe UI, Arial, sans-serif" font-size="13" fill="#666">Vista isométrica de verificación · no es un render de presentación</text>
  <g>${paths}</g>
  <text x="40" y="${CANVAS.h - 28}" font-family="Consolas, monospace" font-size="12" fill="#777">BBox ${min.map((v) => v.toFixed(1)).join(" x ")} → ${max.map((v) => v.toFixed(1)).join(" x ")} mm · ${triangles.length} triángulos</text>
</svg>`;

  fs.writeFileSync(out, svg);
  console.log(`${path.basename(out)}: ${triangles.length} triángulos`);
}

render(
  path.join(__dirname, "stl", "timecode-box-base.stl"),
  path.join(__dirname, "preview-base.svg"),
  [120, 125, 130],
  "Timecode Box · carcasa inferior",
);

render(
  path.join(__dirname, "stl", "timecode-box-lid.stl"),
  path.join(__dirname, "preview-lid.svg"),
  [70, 105, 145],
  "Timecode Box · tapa",
);
