// ============================================================================
// Hoja 2 · Salida BNC activa 75 Ω (opcional)
// ============================================================================

const fs = require("fs");
const path = require("path");
const { Sheet, STYLE, gnd, resH, resV, capH, capV, net } = require("./lib");

const s = new Sheet(420, 297);

function block(x, y, w, h, title) {
  s.rect(x, y, w, h, "block", 2);
  s.text(x + w / 2, y + 10, 3.2, title, "middle", "block-title");
}

// Marco y título
s.rect(10, 10, 400, 277, "frame");
s.rect(12, 12, 396, 273, "frame-thin");
s.text(20, 26, 5.2, "HOJA 2 · SALIDA BNC ACTIVA 75 Ω", "start", "title");
s.text(20, 33, 2.6, "Variante opcional · OPA354 / LMH6642 · alimentación 3,3 V", "start", "small");

// --------------------------------------------------------------------------
// Entrada y atenuador
// --------------------------------------------------------------------------
net(s, 25, 98, "LTC", "net-ltc", "start");
s.line(25, 105, 40, 105, "ltc");
capH(s, 45, 105, "C1 10 µF");
s.text(40, 101, 2.0, "+", "middle", "small");
s.line(48, 105, 60, 105, "ltc");
resH(s, 66, 105, "R1 10 kΩ");
s.line(70.5, 105, 88, 105, "ltc");
net(s, 88, 99, "LTC_ATT", "net-ltc", "start");
resV(s, 88, 120, "R2 4,3 kΩ");
s.line(88, 105, 88, 115.5, "ltc");
s.line(88, 124.5, 88, 132, "ltc");
gnd(s, 88, 132, 4);

// C2 hacia +IN
capH(s, 106, 105, "C2 100 µF");
s.text(112, 101, 2.0, "+", "middle", "small");
s.line(88, 105, 103, 105, "ltc");
s.line(109, 105, 128, 105, "ltc");

// R3 a VBIAS
resV(s, 128, 93, "R3 100 kΩ");
s.line(128, 105, 128, 97.5, "bias");
s.line(128, 88.5, 128, 80, "bias");
net(s, 128, 77, "VBIAS", "net-bias", "middle");

// --------------------------------------------------------------------------
// Amplificador operacional
// --------------------------------------------------------------------------
s.path("M140 85 L140 155 L205 120 Z", "edge");
s.text(147, 108, 2.6, "+", "middle", "block-title");
s.text(147, 143, 2.6, "−", "middle", "block-title");
s.text(165, 80, 2.8, "U1 OPA354", "middle", "block-title");
s.text(165, 76, 2.0, "SOT-23-5", "middle", "small");

// +IN / −IN / OUT
s.line(128, 105, 140, 105, "wire");
s.text(137, 102, 2.0, "3 +IN", "end", "small");
s.line(128, 135, 140, 135, "wire");
s.text(137, 132, 2.0, "4 −IN", "end", "small");
net(s, 118, 130, "FB", "net-bias", "end");
s.line(118, 135, 128, 135, "bias");
s.line(205, 120, 218, 120, "wire");
s.text(208, 117, 2.0, "1 OUT", "start", "small");
net(s, 218, 108, "OUT_OP", "net-pwr", "start");

// Alimentación del op-amp
s.line(172, 85, 172, 70, "pwr-3v3");
net(s, 172, 67, "+3V3", "net-3v3", "middle");
s.text(175, 75, 1.9, "5 V+", "start", "small");
s.line(172, 155, 172, 168, "gnd");
gnd(s, 172, 168, 4);
s.text(175, 163, 1.9, "2 V−", "start", "small");

// Desacoplo
capV(s, 195, 74, "C5 100 nF");
s.line(195, 70, 195, 67, "pwr-3v3");
s.line(195, 67, 172, 67, "pwr-3v3");
s.line(195, 78, 195, 88, "gnd");
gnd(s, 195, 88, 4);
s.text(202, 84, 1.9, "C6 10 µF en paralelo", "start", "small");

// --------------------------------------------------------------------------
// Realimentación
// --------------------------------------------------------------------------
resV(s, 232, 137, "Rf 100 kΩ");
s.line(218, 120, 232, 120, "pwr");
s.line(232, 120, 232, 132.5, "pwr");
s.line(232, 141.5, 232, 152, "pwr");
net(s, 232, 155, "FB", "net-bias", "middle");

resV(s, 255, 160, "Rg 100 kΩ");
s.line(232, 152, 255, 152, "bias");
s.line(255, 152, 255, 155.5, "bias");
s.line(255, 164.5, 255, 172, "bias");
net(s, 255, 175, "VBIAS", "net-bias", "middle");

// --------------------------------------------------------------------------
// Salida: C4, Rs, Rp y BNC
// --------------------------------------------------------------------------
s.line(218, 120, 222, 120, "pwr");
capH(s, 228, 120, "C4 220 µF");
s.text(223, 116, 2.0, "+", "middle", "small");
s.line(231, 120, 242, 120, "pwr");
resH(s, 249, 120, "Rs 47 Ω");
s.line(253.5, 120, 270, 120, "pwr");
net(s, 270, 114, "BNC_OUT", "net-ltc", "start");
resV(s, 270, 132, "Rp 160 Ω");
s.line(270, 120, 270, 127.5, "pwr");
s.line(270, 136.5, 270, 142, "pwr");
gnd(s, 270, 142, 4);

block(300, 95, 60, 55, "BNC");
s.text(303, 112, 2.0, "CENTRO", "start", "small");
s.text(303, 130, 2.0, "MALLA", "start", "small");
s.line(270, 120, 285, 120, "ltc");
s.line(285, 120, 285, 112, "ltc");
s.line(285, 112, 300, 112, "ltc");
net(s, 286, 108, "BNC_OUT", "net-ltc", "start");
s.line(300, 130, 285, 130, "gnd");
gnd(s, 280, 130, 4);
net(s, 286, 126, "GND", "net-gnd", "start");

// --------------------------------------------------------------------------
// Polarización VBIAS
// --------------------------------------------------------------------------
net(s, 240, 45, "+3V3", "net-3v3", "middle");
s.line(240, 50, 240, 58, "pwr-3v3");
resV(s, 240, 63, "R4 4,7 kΩ");
s.line(240, 67.5, 240, 75, "bias");
net(s, 240, 78, "VBIAS", "net-bias", "middle");
resV(s, 240, 90, "R5 4,7 kΩ");
s.line(240, 94.5, 240, 102, "bias");
gnd(s, 240, 102, 4);
capV(s, 262, 88, "C3 10 µF");
s.text(266, 83, 2.0, "+", "middle", "small");
s.line(262, 80, 262, 75, "bias");
s.line(262, 75, 240, 75, "bias");
s.line(262, 92, 262, 100, "gnd");
gnd(s, 262, 100, 4);

// --------------------------------------------------------------------------
// Notas y BOM
// --------------------------------------------------------------------------
s.text(25, 195, 3.4, "NOTAS", "start", "block-title");
const notes = [
  "1. U1: OPA354 (SOT-23-5) o LMH6642. Verificar el pinout del encapsulado.",
  "2. Alimentar U1 a 3,3 V; C5 y C6 junto a los pines de alimentación.",
  "3. Nivel: ~1,03 Vpp con 75 Ω y ~1,53 Vpp en alta impedancia.",
  "4. C4 elimina la continua; el centro del BNC queda a 0 V.",
  "5. No montar a la vez la red pasiva y la activa en el mismo BNC.",
  "6. Ajuste fino: Rp 150–180 Ω o R2 3,9–4,7 kΩ.",
];
notes.forEach((n, i) => s.text(25, 203 + i * 5, 2.0, n, "start", "note"));

s.text(300, 170, 3.4, "BOM", "start", "block-title");
s.line(300, 174, 405, 174, "edge");
const bom = [
  ["C1", "10 µF / 16 V"],
  ["R1", "10 kΩ 1 %"],
  ["R2", "4,3 kΩ 1 %"],
  ["C2", "100 µF / 16 V"],
  ["R3", "100 kΩ 1 %"],
  ["R4, R5", "4,7 kΩ 1 %"],
  ["C3", "10 µF / 16 V"],
  ["U1", "OPA354 / LMH6642"],
  ["Rf, Rg", "100 kΩ 1 %"],
  ["C4", "220 µF / 16 V"],
  ["Rs", "47 Ω 1 %"],
  ["Rp", "160 Ω 1 %"],
  ["C5", "100 nF"],
  ["C6", "10 µF"],
];
bom.forEach((r, i) => {
  const y = 181 + i * 4.4;
  s.text(302, y, 1.9, r[0], "start", "small");
  s.text(330, y, 1.9, r[1], "start", "small");
  if (i < bom.length - 1) s.line(300, y + 1.4, 405, y + 1.4, "thin");
});

// --------------------------------------------------------------------------
// Cajetín
// --------------------------------------------------------------------------
s.rect(230, 247, 180, 40, "edge");
s.line(230, 257, 410, 257, "edge");
s.line(230, 267, 410, 267, "edge");
s.line(230, 277, 410, 277, "edge");
s.line(340, 247, 340, 287, "edge");
s.line(370, 257, 370, 287, "edge");
s.text(234, 254, 4.0, "TIMECODE BOX · BNC ACTIVA", "start", "title");
s.text(336, 254, 2.6, "TCB-ELE-002", "end", "small");
s.text(234, 264, 2.2, "Hoja 2/2 · Driver BNC 75 Ω", "start", "small");
s.text(342, 264, 2.2, "Rev: A", "start", "small");
s.text(234, 274, 2.2, "Escala: N/A · mm", "start", "small");
s.text(372, 264, 2.0, "Fecha: 2026-12-06", "start", "small");
s.text(342, 274, 2.2, "Hoja 2/2", "start", "small");
s.text(234, 284, 2.2, "Diseño: Timecode Box DIY", "start", "small");
s.text(372, 284, 2.0, "U1: 3,3 V", "start", "small");

const svg = s.render(STYLE);
fs.writeFileSync(path.join(__dirname, "esquema-bnc-activa.svg"), svg);
console.log("esquema-bnc-activa.svg generado");
