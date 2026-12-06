// ============================================================================
// Plano A3 de la carcasa carrier para PCB de 92 x 62 mm
// ============================================================================
const fs = require("fs");
const path = require("path");

const W = 420;
const H = 297;
const svg = [];

function line(x1, y1, x2, y2, cls = "edge") {
  svg.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`);
}
function rect(x, y, w, h, cls = "edge", r = 0) {
  svg.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls}"/>`);
}
function circle(cx, cy, r, cls = "edge") {
  svg.push(`<circle cx="${cx}" cy="${cy}" r="${r}" class="${cls}"/>`);
}
function text(x, y, size, content, anchor = "start", cls = "txt", rotate = 0) {
  const tr = rotate ? ` transform="rotate(${rotate} ${x} ${y})"` : "";
  svg.push(`<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" class="${cls}"${tr}>${content}</text>`);
}
function arrowH(x, y, dir) {
  line(x, y, x + 1.2 * dir, y - 0.65, "dim");
  line(x, y, x + 1.2 * dir, y + 0.65, "dim");
}
function arrowV(x, y, dir) {
  line(x, y, x - 0.65, y + 1.2 * dir, "dim");
  line(x, y, x + 0.65, y + 1.2 * dir, "dim");
}
function dimH(x1, x2, y, label, extY) {
  const dir = y > extY ? 1 : -1;
  line(x1, extY, x1, y + 2 * dir, "dim");
  line(x2, extY, x2, y + 2 * dir, "dim");
  line(x1, y, x2, y, "dim");
  arrowH(x1, y, 1);
  arrowH(x2, y, -1);
  text((x1 + x2) / 2, y - 1.2, 2.4, label, "middle");
}
function dimV(y1, y2, x, label, extX) {
  const dir = x > extX ? 1 : -1;
  line(extX, y1, x + 2 * dir, y1, "dim");
  line(extX, y2, x + 2 * dir, y2, "dim");
  line(x, y1, x, y2, "dim");
  arrowV(x, y1, 1);
  arrowV(x, y2, -1);
  text(x - 1.2, (y1 + y2) / 2, 2.4, label, "middle", "txt", -90);
}

// Marco y título
rect(10, 10, 400, 277, "frame");
rect(12, 12, 396, 273, "frame-thin");
text(20, 26, 4.8, "CARCASA CARRIER · PCB 92 × 62 mm", "start", "title");

// --------------------------------------------------------------------------
// 1 · Tapa
// --------------------------------------------------------------------------
const lx = 25, ly = 40;
text(lx, 36, 3.8, "1 · TAPA — VISTA EXTERIOR", "start", "title");
rect(lx, ly, 100, 70, "edge", 4);
rect(27.65, 42.65, 94.7, 64.7, "hidden", 3.75);
rect(54, 57.25, 26, 19.5, "edge", 0.6);
text(67, 66, 2.2, "VENTANA OLED", "middle", "small");
text(67, 69.2, 2.0, "26 × 19,5", "middle", "small");
for (const [x, y] of [[33, 48], [117, 48], [33, 102], [117, 102]]) {
  circle(x, y, 1.7, "edge");
  circle(x, y, 3.1, "hidden");
}
dimH(25, 125, 127, "100", 110);
dimH(33, 117, 119, "84", 102);
dimV(40, 110, 15, "70", 25);
dimV(48, 102, 132, "54", 117);
dimH(54, 80, 52, "26", 57.25);
dimV(57.25, 76.75, 87, "19,5", 80);
text(25, 133, 1.9, "Ventana centrada en (-8, -8) respecto al centro · labio 94,7 × 64,7", "start", "note");

// --------------------------------------------------------------------------
// 2 · Base
// --------------------------------------------------------------------------
const bx = 145, by = 40;
text(bx, 36, 3.8, "2 · BASE — VISTA INTERIOR", "start", "title");
rect(bx, by, 100, 70, "edge", 4);
rect(147.4, 42.4, 95.2, 65.2, "hidden", 1.6);

// Batería centrada
rect(170, 58, 50, 34, "module", 2);
text(195, 73, 2.3, "LiPo 50 × 34", "middle", "small");
text(195, 78, 2.0, "máx. 10 mm", "middle", "small");

// Standoffs de la PCB (3)
for (const [x, y] of [[159, 53], [231, 53], [195, 102.5]]) {
  circle(x, y, 3.5, "edge");
  circle(x, y, 2.1, "hidden");
  text(x, y - 5, 1.8, "PCB", "middle", "small");
}

// Jefes de tapa (4)
for (const [x, y] of [[153, 48], [237, 48], [153, 102], [237, 102]]) {
  circle(x, y, 3.5, "edge");
  circle(x, y, 2.1, "hidden");
}

// Cutouts
circle(245, 93, 6.25, "edge");
circle(245, 78.5, 3.25, "edge");
rect(212, 107, 10, 3, "edge");
rect(181, 40, 8, 4, "edge");
text(248, 91, 1.9, "BNC", "start", "small");
text(248, 76, 1.9, "TRS", "start", "small");
text(217, 105, 1.8, "USB-C", "middle", "small");
text(185, 38, 1.8, "ON/OFF", "middle", "small");

dimH(bx, bx + 100, 127, "100", 110);
dimH(159, 231, 119, "72", 102.5);
dimV(40, 110, 135, "70", 145);
dimV(58, 92, 250, "34", 220);
text(bx, 133, 1.9, "PCB 92 × 62 · taladros M3 en (-36,-22), (36,-22) y (0,-27,5)", "start", "note");

// --------------------------------------------------------------------------
// 3 · Alzado frontal
// --------------------------------------------------------------------------
const fx = 25, fy = 150;
text(fx, 146, 3.8, "3 · ALZADO FRONTAL", "start", "title");
rect(fx, fy, 100, 40, "edge");
line(fx + 2.4, fy, fx + 2.4, fy + 40, "hidden");
line(fx + 97.6, fy, fx + 97.6, fy + 40, "hidden");
// PCB a z=13,4
line(fx + 4, fy + 40 - 13.4, fx + 96, fy + 40 - 13.4, "edge");
// Batería bajo la PCB
rect(fx + 25, fy + 40 - 12.4, 50, 10, "hidden", 1);
text(fx + 50, fy + 40 - 6, 1.9, "LiPo", "middle", "small");
// Tapa y suelo
line(fx, fy + 2.4, fx + 100, fy + 2.4, "hidden");
line(fx, fy + 40 - 2.4, fx + 100, fy + 40 - 2.4, "hidden");
// Interruptor frontal
rect(fx + 46, fy + 40 - 10 - 2, 8, 4, "edge");
text(fx + 50, fy + 26, 1.8, "SW", "middle", "small");
dimH(fx, fx + 100, 200, "100", 190);
dimV(fy, fy + 40, 15, "40", fx);
text(25, 206, 1.9, "PCB a 13,4 mm del fondo · batería 10 mm bajo la PCB · tapa 2,4 mm", "start", "note");

// --------------------------------------------------------------------------
// 4 · Lateral derecho
// --------------------------------------------------------------------------
const rx = 145, ry = 150;
text(rx, 146, 3.8, "4 · LATERAL DERECHO", "start", "title");
rect(rx, ry, 70, 40, "edge");
circle(rx + 53, ry + 40 - 20, 6.25, "edge"); // BNC y=18
circle(rx + 38.5, ry + 40 - 20, 3.25, "edge"); // TRS y=3.5
rect(rx + 66, ry + 40 - 16.5, 4, 4.5, "edge"); // USB-C trasero
rect(rx, ry + 40 - 10 - 2, 4, 4, "edge"); // interruptor frontal
text(rx + 53, ry + 14, 1.8, "BNC", "middle", "small");
text(rx + 38, ry + 18, 1.8, "TRS", "middle", "small");
dimH(rx, rx + 70, 200, "70", 190);
dimV(ry, ry + 40, 135, "40", rx);
dimV(ry + 40, ry + 20, 205, "20", rx + 53);
text(rx + 8, ry + 27, 1.8, "USB-C / SW", "start", "small");

// --------------------------------------------------------------------------
// Notas
// --------------------------------------------------------------------------
text(310, 40, 3.8, "NOTAS", "start", "title");
const notes = [
  "1. Material: PETG/ABS. Capas 0,2 mm; 3 perímetros; 20–30 % infill.",
  "2. PCB portadora: 92 × 62 mm. 3 standoffs M3 a z=13,4 mm.",
  "3. Batería LiPo 50 × 34 × 10 máx. bajo la PCB.",
  "4. Insertos M3×5×4,2: 3 en standoffs de PCB y 4 en jefes de tapa.",
  "5. Tornillos M3×10: 3 para la PCB, 4 para la tapa.",
  "6. BNC Ø12,5 y TRS Ø6,5 en el lateral derecho; USB-C 10×4,5 atrás.",
  "7. Interruptor 8×4 en el frontal; cablear a J6 de la PCB.",
  "8. La OLED va en la tapa y se conecta a J3 con 4 cables.",
  "9. Imprimir prueba y comprobar el encaje de la PCB y los conectores.",
];
notes.forEach((n, i) => text(310, 48 + i * 5, 1.95, n, "start", "note"));

// BOM
text(310, 100, 3.4, "PIEZAS", "start", "title");
const rows = [
  ["1", "Carcasa inferior", "1"],
  ["2", "Tapa", "1"],
  ["3", "Inserto M3×5×4,2", "7"],
  ["4", "Tornillo M3×10", "7"],
  ["5", "BNC panel", "1"],
  ["6", "TRS panel", "1"],
  ["7", "USB-C / TP4056", "1"],
  ["8", "Interruptor 8×4", "1"],
];
line(310, 104, 405, 104, "edge");
line(310, 110, 405, 110, "edge");
text(312, 108, 1.9, "ITEM", "start", "small");
text(330, 108, 1.9, "PIEZA", "start", "small");
text(397, 108, 1.9, "CANT.", "end", "small");
rows.forEach((r, i) => {
  const y = 115 + i * 6;
  text(313, y, 1.9, r[0], "start", "small");
  text(330, y, 1.9, r[1], "start", "small");
  text(397, y, 1.9, r[2], "end", "small");
  line(310, y + 1.5, 405, y + 1.5, "thin");
});

// Cajetín
rect(230, 247, 180, 40, "edge");
line(230, 257, 410, 257, "edge");
line(230, 267, 410, 267, "edge");
line(230, 277, 410, 277, "edge");
line(340, 247, 340, 287, "edge");
line(370, 257, 370, 287, "edge");
text(234, 254, 4.0, "TIMECODE BOX · CARRIER 92×62", "start", "title");
text(336, 254, 2.6, "TCB-ENC-002", "end", "small");
text(234, 264, 2.2, "Carcasa para PCB 92 × 62", "start", "small");
text(342, 264, 2.2, "Rev: A", "start", "small");
text(234, 274, 2.2, "Escala 1:1 · mm", "start", "small");
text(372, 264, 2.0, "Fecha: 2026-12-06", "start", "small");
text(342, 274, 2.2, "Hoja 1/1", "start", "small");
text(234, 284, 2.2, "Diseño: Timecode Box DIY", "start", "small");
text(372, 284, 2.0, "Tol. general ±0,2", "start", "small");

const style = `
.frame { fill:none; stroke:#111; stroke-width:0.7; }
.frame-thin { fill:none; stroke:#111; stroke-width:0.25; }
.edge { fill:none; stroke:#111; stroke-width:0.45; stroke-linecap:round; stroke-linejoin:round; }
.hidden { fill:none; stroke:#555; stroke-width:0.25; stroke-dasharray:1.5 1.2; }
.module { fill:#f2f2ee; stroke:#333; stroke-width:0.3; }
.dim { fill:none; stroke:#111; stroke-width:0.2; }
.thin { fill:none; stroke:#777; stroke-width:0.15; }
.title { fill:#111; font-family:"Segoe UI",Arial,sans-serif; font-weight:700; }
.txt { fill:#111; font-family:"Segoe UI",Arial,sans-serif; }
.small { fill:#111; font-family:"Segoe UI",Arial,sans-serif; }
.note { fill:#222; font-family:"Segoe UI",Arial,sans-serif; }
`;
const doc = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 ${W} ${H}">
<style>@page { size: A3 landscape; margin: 0; } ${style}</style>
<rect width="${W}" height="${H}" fill="#fff"/>
${svg.join("\n")}
</svg>`;
fs.writeFileSync(path.join(__dirname, "plano-mecanico.svg"), doc);
console.log("plano-mecanico.svg generado");
