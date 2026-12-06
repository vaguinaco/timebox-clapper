const fs = require("fs");
const path = require("path");

class Sheet {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.parts = [];
  }

  line(x1, y1, x2, y2, cls = "edge") {
    this.parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`);
  }

  rect(x, y, w, h, cls = "edge", r = 0) {
    this.parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls}"/>`);
  }

  circle(cx, cy, r, cls = "edge") {
    this.parts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" class="${cls}"/>`);
  }

  text(x, y, size, content, anchor = "start", cls = "txt", rotate = 0) {
    const tr = rotate ? ` transform="rotate(${rotate} ${x} ${y})"` : "";
    this.parts.push(
      `<text x="${x}" y="${y}" font-size="${size}" text-anchor="${anchor}" class="${cls}"${tr}>${content}</text>`,
    );
  }

  path(d, cls = "edge") {
    this.parts.push(`<path d="${d}" class="${cls}"/>`);
  }

  render(style) {
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}mm" height="${this.h}mm" viewBox="0 0 ${this.w} ${this.h}">
  <style>@page { size: A3 landscape; margin: 0; } ${style}</style>
  <rect width="${this.w}" height="${this.h}" fill="#ffffff"/>
  ${this.parts.join("\n  ")}
</svg>`;
  }
}

const STYLE = `
  .frame { fill: none; stroke: #111; stroke-width: 0.7; }
  .frame-thin { fill: none; stroke: #111; stroke-width: 0.25; }
  .block { fill: #f7f7f5; stroke: #111; stroke-width: 0.5; }
  .block-sub { fill: #ffffff; stroke: #777; stroke-width: 0.3; }
  .edge { fill: none; stroke: #111; stroke-width: 0.45; stroke-linecap: round; stroke-linejoin: round; }
  .thin { fill: none; stroke: #555; stroke-width: 0.25; }
  .hidden { fill: none; stroke: #777; stroke-width: 0.25; stroke-dasharray: 1.5 1.2; }
  .center { fill: none; stroke: #777; stroke-width: 0.2; stroke-dasharray: 4 1 1 1; }
  .wire { fill: none; stroke: #111; stroke-width: 0.5; stroke-linecap: round; stroke-linejoin: round; }
  .pwr { fill: none; stroke: #c0392b; stroke-width: 0.55; stroke-linecap: round; }
  .pwr-3v3 { fill: none; stroke: #d68910; stroke-width: 0.55; stroke-linecap: round; }
  .gnd { fill: none; stroke: #333; stroke-width: 0.5; stroke-linecap: round; }
  .sda { fill: none; stroke: #2f6fb0; stroke-width: 0.55; stroke-linecap: round; }
  .scl { fill: none; stroke: #3f8f5f; stroke-width: 0.55; stroke-linecap: round; }
  .ltc { fill: none; stroke: #b8860b; stroke-width: 0.55; stroke-linecap: round; }
  .usb { fill: none; stroke: #7a4fa0; stroke-width: 0.55; stroke-linecap: round; }
  .bias { fill: none; stroke: #8e44ad; stroke-width: 0.5; stroke-linecap: round; }
  .title { fill: #111; font-family: "Segoe UI", Arial, sans-serif; font-weight: 700; }
  .block-title { fill: #111; font-family: "Segoe UI", Arial, sans-serif; font-weight: 700; }
  .txt { fill: #111; font-family: "Segoe UI", Arial, sans-serif; }
  .small { fill: #333; font-family: "Segoe UI", Arial, sans-serif; }
  .note { fill: #333; font-family: "Segoe UI", Arial, sans-serif; }
  .net { font-family: Consolas, "Courier New", monospace; font-weight: 700; }
  .net-pwr { fill: #c0392b; }
  .net-3v3 { fill: #b9770e; }
  .net-gnd { fill: #333333; }
  .net-sda { fill: #2f6fb0; }
  .net-scl { fill: #2e7d4f; }
  .net-ltc { fill: #9a6a00; }
  .net-usb { fill: #6c3483; }
  .net-bias { fill: #7d3c98; }
`;

function gnd(s, x, y, size = 4, cls = "gnd") {
  s.line(x, y, x, y + size * 0.55, cls);
  s.line(x - size / 2, y + size * 0.55, x + size / 2, y + size * 0.55, cls);
  s.line(x - size / 3, y + size * 0.82, x + size / 3, y + size * 0.82, cls);
  s.line(x - size / 6, y + size * 1.09, x + size / 6, y + size * 1.09, cls);
}

function resH(s, cx, cy, label = "", w = 9, h = 3.4) {
  s.rect(cx - w / 2, cy - h / 2, w, h, "edge");
  if (label) s.text(cx, cy - h / 2 - 1.2, 2.1, label, "middle", "small");
}

function resV(s, cx, cy, label = "", w = 3.4, h = 9) {
  s.rect(cx - w / 2, cy - h / 2, w, h, "edge");
  if (label) s.text(cx + w / 2 + 1.2, cy + 0.8, 2.1, label, "start", "small");
}

function capH(s, cx, cy, label = "", gap = 1.8, plate = 7) {
  s.line(cx - gap / 2, cy - plate / 2, cx - gap / 2, cy + plate / 2, "edge");
  s.line(cx + gap / 2, cy - plate / 2, cx + gap / 2, cy + plate / 2, "edge");
  s.line(cx - gap / 2 - 3, cy, cx - gap / 2, cy, "edge");
  s.line(cx + gap / 2, cy, cx + gap / 2 + 3, cy, "edge");
  if (label) s.text(cx, cy - plate / 2 - 1.2, 2.1, label, "middle", "small");
}

function capV(s, cx, cy, label = "", gap = 1.8, plate = 7) {
  s.line(cx - plate / 2, cy - gap / 2, cx + plate / 2, cy - gap / 2, "edge");
  s.line(cx - plate / 2, cy + gap / 2, cx + plate / 2, cy + gap / 2, "edge");
  s.line(cx, cy - gap / 2 - 3, cx, cy - gap / 2, "edge");
  s.line(cx, cy + gap / 2, cx, cy + gap / 2 + 3, "edge");
  if (label) s.text(cx + plate / 2 + 1.2, cy + 0.8, 2.1, label, "start", "small");
}

function net(s, x, y, label, cls = "net-pwr", anchor = "start") {
  s.text(x, y, 2.4, label, anchor, `net ${cls}`);
}

module.exports = { Sheet, STYLE, gnd, resH, resV, capH, capV, net };
