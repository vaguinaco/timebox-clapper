// ============================================================================
// Plano mecánico A3 (420 x 297 mm) a escala 1:1
// Genera un SVG con vistas, cotas, notas y lista de piezas.
// ============================================================================

const fs = require("fs");
const path = require("path");

const W = 420;
const H = 297;
const svg = [];

function line(x1, y1, x2, y2, cls = "edge") {
  svg.push(
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`,
  );
}

function rect(x, y, w, h, cls = "edge", r = 0) {
  svg.push(
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls}"/>`,
  );
}

function circle(cx, cy, r, cls = "edge") {
  svg.push(`<circle cx="${cx}" cy="${cy}" r="${r}" class="${cls}"/>`);
}

function text(x, y, size, content, anchor = "start", cls = "txt", rotate = 0) {
  const transform = rotate ? ` transform="rotate(${rotate} ${x} ${y})"` : "";
  svg.push(
    `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" class="${cls}"${transform}>${content}</text>`,
  );
}

function arrowH(x, y, dir) {
  line(x, y, x + 1.2 * dir, y - 0.65, "dim");
  line(x, y, x + 1.2 * dir, y + 0.65, "dim");
}

function arrowV(x, y, dir) {
  line(x, y, x - 0.65, y + 1.2 * dir, "dim");
  line(x, y, x + 0.65, y + 1.2 * dir, "dim");
}

function dimH(x1, x2, y, label, extY, textAbove = true) {
  const dir = y > extY ? 1 : -1;
  line(x1, extY, x1, y + 2 * dir, "dim");
  line(x2, extY, x2, y + 2 * dir, "dim");
  line(x1, y, x2, y, "dim");
  arrowH(x1, y, 1);
  arrowH(x2, y, -1);
  text(
    (x1 + x2) / 2,
    y + (textAbove ? -1.2 : 2.8),
    2.4,
    label,
    "middle",
  );
}

function dimV(y1, y2, x, label, extX, textLeft = true) {
  const dir = x > extX ? 1 : -1;
  line(extX, y1, x + 2 * dir, y1, "dim");
  line(extX, y2, x + 2 * dir, y2, "dim");
  line(x, y1, x, y2, "dim");
  arrowV(x, y1, 1);
  arrowV(x, y2, -1);
  text(
    x + (textLeft ? -1.2 : 2.8),
    (y1 + y2) / 2,
    2.4,
    label,
    "middle",
    "txt",
    -90,
  );
}

function centerLineH(x1, x2, y) {
  line(x1, y, x2, y, "center");
}

function centerLineV(x, y1, y2) {
  line(x, y1, x, y2, "center");
}

// --------------------------------------------------------------------------
// Marco y cajetín
// --------------------------------------------------------------------------
rect(10, 10, 400, 277, "frame");
rect(12, 12, 396, 273, "frame-thin");

// --------------------------------------------------------------------------
// Vista 1: tapa, cara exterior
// --------------------------------------------------------------------------
const lx = 25;
const ly = 45;
text(lx, 40, 4.2, "1 · TAPA — VISTA EXTERIOR", "start", "title");
rect(lx, ly, 100, 70, "edge", 4);
rect(27.65, 47.65, 94.7, 64.7, "hidden", 3.75);
rect(54, 62.25, 26, 19.5, "edge", 0.6);

centerLineV(67, 52, 92);
centerLineH(44, 92, 72);

for (const [x, y] of [
  [33, 53],
  [117, 53],
  [33, 107],
  [117, 107],
]) {
  circle(x, y, 1.7, "edge");
  circle(x, y, 3.1, "hidden");
}

text(67, 71, 2.3, "VENTANA OLED", "middle", "small");
text(67, 74, 2.0, "26 × 19,5", "middle", "small");

line(80, 55, 96, 50, "leader");
text(97, 49, 2.2, "4 × Ø3,4", "start", "small");
text(97, 52, 2.2, "Ø6,2 avellanado", "start", "small");

dimH(25, 125, 130, "100", 115);
dimH(33, 117, 122, "84", 107);
dimV(45, 115, 15, "70", 25);
dimV(53, 107, 132, "54", 117);
dimH(54, 80, 57, "26", 62.25);
dimV(62.25, 81.75, 87, "19,5", 80, false);

text(25, 136, 2.0, "Labio interior 94,7 × 64,7 · holgura 0,25 mm/lado", "start", "note");

// --------------------------------------------------------------------------
// Vista 2: base, cara interior
// --------------------------------------------------------------------------
const bx = 145;
const by = 45;
text(bx, 40, 4.2, "2 · BASE — VISTA INTERIOR", "start", "title");
rect(bx, by, 100, 70, "edge", 4);
rect(147.4, 47.4, 95.2, 65.2, "hidden", 1.6);

for (const [x, y] of [
  [153, 53],
  [237, 53],
  [153, 107],
  [237, 107],
]) {
  circle(x, y, 3.5, "edge");
  circle(x, y, 2.1, "hidden");
}

// Alojamientos y módulos
const modules = [
  { x: 159, y: 53, w: 50, d: 34, name: "LiPo", sub: "50 × 34" },
  { x: 164.5, y: 88, w: 38, d: 22, name: "DS3231", sub: "38 × 22" },
  { x: 205, y: 95.5, w: 28, d: 17, name: "TP4056", sub: "28 × 17" },
  { x: 210.25, y: 54, w: 22.5, d: 18, name: "ESP32-C3", sub: "22,5 × 18" },
  { x: 211, y: 73, w: 30, d: 20, name: "LTC", sub: "30 × 20" },
];

for (const m of modules) {
  rect(m.x, m.y, m.w, m.d, "module", 1.5);
  text(m.x + m.w / 2, m.y + m.d / 2 - 1, 2.4, m.name, "middle", "small");
  text(m.x + m.w / 2, m.y + m.d / 2 + 2.2, 2.1, m.sub, "middle", "small");
}

// BNC / TRS / USB-C / interruptor
circle(bx, 98, 6.25, "edge");
circle(bx, 98, 8, "hidden");
circle(bx + 100, 98, 3.25, "edge");
rect(220, 113, 10, 2, "edge");
rect(171, 45, 8, 4, "edge");

line(127, 94, 142, 98, "leader");
text(126, 92, 2.2, "BNC", "start", "small");
text(246, 95, 2.2, "TRS", "start", "small");
text(225, 110, 2.0, "USB-C", "middle", "small");
text(175, 43, 2.0, "SW", "middle", "small");

dimH(bx, bx + 100, 130, "100", 115);
dimH(153, 237, 122, "84", 107);
dimV(45, 115, 135, "70", 145);
dimV(53, 107, 250, "54", 237);

text(bx, 136, 2.0, "Alojamientos con 0,2 mm de holgura por lado", "start", "note");

// --------------------------------------------------------------------------
// Vista 3: alzado frontal
// --------------------------------------------------------------------------
const fx = 25;
const fy = 150;
text(fx, 145, 4.2, "3 · ALZADO FRONTAL", "start", "title");
rect(fx, fy, 100, 34, "edge");
line(fx + 2.4, fy, fx + 2.4, fy + 34, "hidden");
line(fx + 97.6, fy, fx + 97.6, fy + 34, "hidden");
line(fx, fy + 31.6, fx + 100, fy + 31.6, "hidden");
line(fx, fy + 34 - 2.4, fx + 100, fy + 34 - 2.4, "hidden");
rect(51, 172, 8, 4, "edge");
text(55, 170, 2.0, "SW", "middle", "small");

dimH(fx, fx + 100, 200, "100", 184);
dimV(fy, fy + 34, 15, "34", fx);
text(25, 205, 2.0, "Pared 2,4 · suelo 2,4 · tapa 2,4 · labio 1,6", "start", "note");

// --------------------------------------------------------------------------
// Vista 4: lateral derecho
// --------------------------------------------------------------------------
const rx = 145;
const ry = 150;
text(rx, 145, 4.2, "4 · LATERAL DERECHO", "start", "title");
rect(rx, ry, 70, 34, "edge");
circle(rx + 53, ry + 14, 3.25, "edge");
line(rx + 68, ry + 34 - 4.5, rx + 70, ry + 34 - 4.5, "edge");
rect(rx, ry + 34 - 12, 4, 4, "edge");

text(rx + 53, ry + 9, 2.0, "TRS Ø6,5", "middle", "small");
text(rx + 60, ry + 33, 1.9, "USB-C", "middle", "small");
text(rx + 3, ry + 24, 1.9, "SW", "middle", "small");

dimH(rx, rx + 70, 200, "70", 184);
dimV(ry, ry + 34, 135, "34", rx);
dimV(ry + 34, ry + 14, 205, "20", rx + 53, false);

// --------------------------------------------------------------------------
// Vista 5: lateral izquierdo
// --------------------------------------------------------------------------
const sx = 230;
const sy = 150;
text(sx, 145, 4.2, "5 · LATERAL IZQUIERDO", "start", "title");
rect(sx, sy, 70, 34, "edge");
circle(sx + 53, sy + 14, 6.25, "edge");
circle(sx + 53, sy + 14, 8, "hidden");
text(sx + 53, sy + 8, 2.0, "BNC Ø12,5", "middle", "small");

dimH(sx, sx + 70, 200, "70", 184);
dimV(sy, sy + 34, 220, "34", sx);
dimV(sy + 34, sy + 14, 295, "20", sx + 53, false);

// --------------------------------------------------------------------------
// Notas
// --------------------------------------------------------------------------
text(310, 45, 4.2, "NOTAS", "start", "title");
const notes = [
  "1. Material: PETG o ABS. Capas 0,2 mm; 3 perímetros; 20 % infill.",
  "2. Insertos térmicos M3×5×4,2 en la base; tornillos M3×10.",
  "3. Tolerancia general ±0,2 mm. Imprimir prueba antes de producir.",
  "4. Ventana OLED 26×19,5. Fijar el módulo con cinta de espuma de 1 mm.",
  "5. Alojamientos: LiPo 50×34×10 máx.; DS3231 38×22; TP4056 28×17;",
  "    ESP32-C3 22,5×18; placa LTC 30×20. Holgura 0,2 mm por lado.",
  "6. BNC Ø12,5; TRS Ø6,5; USB-C 10×4,5; interruptor 8×4.",
  "7. Labio de tapa 1,6 mm; holgura 0,25 mm por lado.",
  "8. No cargar la batería sin supervisión. Ventilar si se calienta.",
  "9. El modelo CAD está en cad/build.js (Manifold).",
];
notes.forEach((n, i) => text(310, 53 + i * 5, 2.15, n, "start", "note"));

// --------------------------------------------------------------------------
// Lista de piezas
// --------------------------------------------------------------------------
text(310, 128, 4.2, "LISTA DE PIEZAS", "start", "title");
const rows = [
  ["1", "Carcasa inferior", "1"],
  ["2", "Tapa", "1"],
  ["3", "Inserto M3×5×4,2", "4"],
  ["4", "Tornillo M3×10", "4"],
  ["5", "BNC panel 75 Ω", "1"],
  ["6", "Jack TRS 3,5 mm", "1"],
  ["7", "USB-C panel / TP4056", "1"],
  ["8", "Interruptor 8×4", "1"],
];
line(310, 132, 405, 132, "edge");
line(310, 138, 405, 138, "edge");
text(312, 136, 2.1, "ITEM", "start", "small");
text(330, 136, 2.1, "PIEZA", "start", "small");
text(397, 136, 2.1, "CANT.", "end", "small");
rows.forEach((r, i) => {
  const y = 143 + i * 7;
  text(313, y, 2.1, r[0], "start", "small");
  text(330, y, 2.1, r[1], "start", "small");
  text(397, y, 2.1, r[2], "end", "small");
  line(310, y + 2, 405, y + 2, "dim");
});

// --------------------------------------------------------------------------
// Cajetín
// --------------------------------------------------------------------------
rect(230, 247, 180, 40, "edge");
line(230, 257, 410, 257, "edge");
line(230, 267, 410, 267, "edge");
line(230, 277, 410, 277, "edge");
line(340, 247, 340, 287, "edge");
line(370, 257, 370, 287, "edge");
text(234, 254, 4.0, "TIMECODE BOX · CARCASA", "start", "title");
text(336, 254, 2.6, "TCB-ENC-001", "end", "small");
text(234, 264, 2.2, "Material: PETG / ABS", "start", "small");
text(342, 264, 2.2, "Rev: A", "start", "small");
text(234, 274, 2.2, "Escala 1:1 · mm", "start", "small");
text(372, 264, 2.0, "Fecha: 2026-12-06", "start", "small");
text(342, 274, 2.2, "Hoja 1/1", "start", "small");
text(234, 284, 2.2, "Diseño: Timecode Box DIY", "start", "small");
text(372, 284, 2.0, "Tol. general ±0,2", "start", "small");

// --------------------------------------------------------------------------
// Salida SVG
// --------------------------------------------------------------------------
const style = `
  .frame { fill: none; stroke: #111; stroke-width: 0.7; }
  .frame-thin { fill: none; stroke: #111; stroke-width: 0.25; }
  .edge { fill: none; stroke: #111; stroke-width: 0.45; stroke-linecap: round; stroke-linejoin: round; }
  .hidden { fill: none; stroke: #555; stroke-width: 0.25; stroke-dasharray: 1.5 1.2; }
  .center { fill: none; stroke: #555; stroke-width: 0.2; stroke-dasharray: 4 1 1 1; }
  .module { fill: #f2f2ee; stroke: #333; stroke-width: 0.3; }
  .dim { fill: none; stroke: #111; stroke-width: 0.2; }
  .leader { fill: none; stroke: #333; stroke-width: 0.2; stroke-dasharray: 1 1; }
  .title { fill: #111; font-family: "Segoe UI", Arial, sans-serif; font-weight: 700; }
  .txt { fill: #111; font-family: "Segoe UI", Arial, sans-serif; }
  .small { fill: #111; font-family: "Segoe UI", Arial, sans-serif; }
  .note { fill: #222; font-family: "Segoe UI", Arial, sans-serif; }
`;

const doc = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 ${W} ${H}">
  <style>@page { size: A3 landscape; margin: 0; } ${style}</style>
  <rect width="${W}" height="${H}" fill="#ffffff"/>
  ${svg.join("\n  ")}
</svg>`;

fs.writeFileSync(path.join(__dirname, "plano-mecanico.svg"), doc);
console.log("plano-mecanico.svg generado");
