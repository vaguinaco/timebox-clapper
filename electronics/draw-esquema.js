// ============================================================================
// Hoja 1 · Plano de conexiones eléctricas del Timecode Box
// ============================================================================

const fs = require("fs");
const path = require("path");
const { Sheet, STYLE, gnd, resH, resV, capH, net } = require("./lib");

const s = new Sheet(420, 297);

function block(x, y, w, h, title, sub1 = "", sub2 = "") {
  s.rect(x, y, w, h, "block", 2);
  s.text(x + w / 2, y + 10, 3.4, title, "middle", "block-title");
  if (sub1) s.text(x + w / 2, y + 16, 2.2, sub1, "middle", "small");
  if (sub2) s.text(x + w / 2, y + 21, 2.2, sub2, "middle", "small");
}

function pinRight(bx, y, name, netName, netCls, wireCls = "wire") {
  s.line(bx, y, bx + 7, y, wireCls);
  s.text(bx - 2, y + 0.8, 2.0, name, "end", "small");
  if (netName) net(s, bx + 8.5, y + 0.8, netName, netCls, "start");
}

function pinLeft(bx, y, name, netName, netCls, wireCls = "wire") {
  s.line(bx - 7, y, bx, y, wireCls);
  s.text(bx + 2, y + 0.8, 2.0, name, "start", "small");
  if (netName) net(s, bx - 8.5, y + 0.8, netName, netCls, "end");
}

function pinBottom(cx, by, name, netName, netCls, wireCls = "wire") {
  s.line(cx, by, cx, by + 7, wireCls);
  s.text(cx, by - 2, 2.0, name, "middle", "small");
  if (netName) net(s, cx, by + 9.5, netName, netCls, "middle");
}

// Marco y título
s.rect(10, 10, 400, 277, "frame");
s.rect(12, 12, 396, 273, "frame-thin");
s.text(20, 26, 5.2, "PLANO DE CONEXIONES · TIMECODE BOX", "start", "title");
s.text(20, 33, 2.6, "Nodo esclavo ESP32-C3 · LTC · BLE · RTC · Hoja 1/2", "start", "small");

// --------------------------------------------------------------------------
// DS3231
// --------------------------------------------------------------------------
block(20, 48, 90, 62, "DS3231", "RTC TCXO · 0x68", "CR2032 en placa");
pinRight(110, 60, "VCC", "+3V3", "net-3v3", "pwr-3v3");
pinRight(110, 72, "GND", "GND", "net-gnd", "gnd");
pinRight(110, 84, "SDA", "SDA", "net-sda", "sda");
pinRight(110, 96, "SCL", "SCL", "net-scl", "scl");
pinRight(110, 108, "SQW/32K", "NC", "net-gnd", "thin");

// --------------------------------------------------------------------------
// OLED
// --------------------------------------------------------------------------
block(20, 125, 90, 55, "OLED SSD1306", "128 × 64 · 0x3C", "I2C");
pinRight(110, 137, "GND", "GND", "net-gnd", "gnd");
pinRight(110, 147, "VCC", "+3V3", "net-3v3", "pwr-3v3");
pinRight(110, 157, "SDA", "SDA", "net-sda", "sda");
pinRight(110, 167, "SCL", "SCL", "net-scl", "scl");

// --------------------------------------------------------------------------
// ESP32-C3
// --------------------------------------------------------------------------
block(155, 48, 100, 100, "ESP32-C3", "SuperMini / Zero", "BLE + RMT LTC");
s.text(205, 55, 2.0, "USB-C solo programación", "middle", "small");
pinLeft(155, 60, "5V", "+5V_SW", "net-pwr", "pwr");
pinLeft(155, 72, "GND", "GND", "net-gnd", "gnd");
pinLeft(155, 84, "3V3", "+3V3", "net-3v3", "pwr-3v3");
pinRight(255, 100, "GPIO8 / SDA", "SDA", "net-sda", "sda");
pinRight(255, 114, "GPIO9 / SCL", "SCL", "net-scl", "scl");
pinRight(255, 128, "GPIO3 / LTC", "LTC", "net-ltc", "ltc");

// --------------------------------------------------------------------------
// Red LTC: TRS + BNC pasiva
// --------------------------------------------------------------------------
s.rect(285, 48, 115, 82, "block", 2);
s.text(342, 57, 3.4, "RED LTC", "middle", "block-title");
s.text(342, 63, 2.1, "TRS + BNC pasiva opcional", "middle", "small");

// Rama TRS
net(s, 289, 71, "LTC", "net-ltc", "start");
s.line(289, 78, 302, 78, "ltc");
capH(s, 306, 78, "C1 10 µF");
s.text(300, 74, 2.0, "+", "middle", "small");
s.line(309, 78, 317, 78, "ltc");
resH(s, 322, 78, "R1 470 Ω");
s.line(326.5, 78, 340, 78, "ltc");
resV(s, 340, 87, "R2 220 Ω");
s.line(340, 78, 340, 82.5, "ltc");
s.line(340, 91.5, 340, 94, "ltc");
gnd(s, 340, 94, 4);
s.line(340, 78, 366, 78, "ltc");
net(s, 368, 78.8, "LTC_OUT", "net-ltc", "start");

// Rama BNC pasiva
s.rect(288, 97, 109, 31, "hidden", 1.5);
s.circle(289, 78, 1.1, "edge");
s.line(289, 78, 289, 108, "ltc");
s.text(395, 100, 1.9, "opcional alta Z", "end", "small");
s.line(289, 108, 302, 108, "ltc");
capH(s, 306, 108, "C2 10 µF");
s.text(300, 104, 2.0, "+", "middle", "small");
s.line(309, 108, 317, 108, "ltc");
resH(s, 322, 108, "R3 470 Ω");
s.line(326.5, 108, 340, 108, "ltc");
resV(s, 340, 117, "R4 220 Ω");
s.line(340, 108, 340, 112.5, "ltc");
s.line(340, 121.5, 340, 124, "ltc");
gnd(s, 340, 124, 4);
s.line(340, 108, 366, 108, "ltc");
net(s, 368, 108.8, "LTC_OUT_BNC", "net-ltc", "start");

s.text(289, 126, 1.9, "Para 75 Ω usar hoja 2", "start", "small");

// --------------------------------------------------------------------------
// TRS
// --------------------------------------------------------------------------
block(285, 133, 45, 54, "TRS 3.5", "salida LTC", "TIP / RING / SLEEVE");
pinLeft(285, 155, "TIP", "LTC_OUT", "net-ltc", "ltc");
pinLeft(285, 167, "RING", "NC", "net-gnd", "thin");
pinLeft(285, 179, "SLEEVE", "GND", "net-gnd", "gnd");

// --------------------------------------------------------------------------
// BNC
// --------------------------------------------------------------------------
block(345, 133, 55, 54, "BNC 75 Ω", "opcional", "pasiva o activa");
pinLeft(345, 158, "CENTRO", "LTC_OUT_BNC", "net-ltc", "ltc");
pinLeft(345, 178, "MALLA", "GND", "net-gnd", "gnd");
s.circle(370, 178, 8, "edge");
s.circle(370, 178, 2.5, "edge");

// --------------------------------------------------------------------------
// USB-C
// --------------------------------------------------------------------------
block(20, 175, 80, 42, "USB-C", "carga 5 V", "CC: 5,1 kΩ a GND");
pinRight(100, 187, "VBUS", "USB_5V", "net-usb", "usb");
pinRight(100, 197, "GND", "GND", "net-gnd", "gnd");
pinRight(100, 207, "CC1", "", "net-gnd", "thin");
pinRight(100, 215, "CC2", "", "net-gnd", "thin");

// --------------------------------------------------------------------------
// TP4056
// --------------------------------------------------------------------------
block(125, 175, 90, 52, "TP4056", "carga LiPo + protección", "1 A máx.");
pinLeft(125, 187, "IN+", "USB_5V", "net-usb", "usb");
pinLeft(125, 199, "IN−", "GND", "net-gnd", "gnd");
pinRight(215, 187, "OUT+", "+5V_TP", "net-pwr", "pwr");
pinRight(215, 199, "OUT−", "GND", "net-gnd", "gnd");
pinBottom(145, 227, "B+", "VBAT+", "net-pwr", "pwr");
pinBottom(175, 227, "B−", "VBAT−", "net-gnd", "gnd");

// --------------------------------------------------------------------------
// LiPo
// --------------------------------------------------------------------------
block(240, 192, 70, 38, "LiPo 3.7 V", "500–2000 mAh", "con protección");
pinLeft(240, 210, "+", "VBAT+", "net-pwr", "pwr");
pinLeft(240, 222, "−", "VBAT−", "net-gnd", "gnd");

// --------------------------------------------------------------------------
// Interruptor
// --------------------------------------------------------------------------
block(195, 150, 50, 22, "ON/OFF", "SPST ≥ 1 A", "");
pinLeft(195, 161, "IN", "+5V_TP", "net-pwr", "pwr");
pinRight(245, 161, "OUT", "+5V_SW", "net-pwr", "pwr");

// --------------------------------------------------------------------------
// Tabla resumen
// --------------------------------------------------------------------------
s.text(20, 242, 3.0, "TABLA DE CONEXIONES (resumen)", "start", "block-title");
s.line(20, 245, 220, 245, "edge");
const rows = [
  ["+5V_TP", "TP4056 OUT+ → interruptor IN"],
  ["+5V_SW", "interruptor OUT → ESP32 5V"],
  ["+3V3", "ESP32 3V3 → DS3231 VCC / OLED VCC / BNC activa V+"],
  ["GND", "TP4056 OUT−, ESP32, DS3231, OLED, TRS sleeve, BNC malla"],
  ["SDA", "ESP32 GPIO8 ↔ DS3231 SDA ↔ OLED SDA"],
  ["SCL", "ESP32 GPIO9 ↔ DS3231 SCL ↔ OLED SCL"],
  ["LTC", "ESP32 GPIO3 → C1/R1 y C2/R3"],
  ["LTC_OUT", "nodo R1/R2 → TIP TRS; LTC_OUT_BNC → centro BNC"],
  ["VBAT±", "LiPo +/− ↔ TP4056 B+/B−"],
  ["USB_5V", "USB-C VBUS → TP4056 IN+ · GND común"],
];
rows.forEach((r, i) => {
  const y = 249 + i * 3.5;
  s.text(22, y, 1.9, r[0], "start", "net net-pwr");
  s.text(55, y, 1.9, r[1], "start", "small");
  s.line(20, y + 1, 220, y + 1, "thin");
});

// Nota crítica
s.text(20, 284, 1.8, "I2C: una sola pareja de pull-ups 4,7 kΩ a 3V3. No cargar el ESP32 y el TP4056 por USB a la vez.", "start", "note");

// --------------------------------------------------------------------------
// Cajetín
// --------------------------------------------------------------------------
s.rect(230, 247, 180, 40, "edge");
s.line(230, 257, 410, 257, "edge");
s.line(230, 267, 410, 267, "edge");
s.line(230, 277, 410, 277, "edge");
s.line(340, 247, 340, 287, "edge");
s.line(370, 257, 370, 287, "edge");
s.text(234, 254, 4.0, "TIMECODE BOX · CONEXIONES", "start", "title");
s.text(336, 254, 2.6, "TCB-ELE-001", "end", "small");
s.text(234, 264, 2.2, "Hoja 1/2 · Alimentación, I2C y LTC", "start", "small");
s.text(342, 264, 2.2, "Rev: A", "start", "small");
s.text(234, 274, 2.2, "Escala: N/A · mm", "start", "small");
s.text(372, 264, 2.0, "Fecha: 2026-12-06", "start", "small");
s.text(342, 274, 2.2, "Hoja 1/2", "start", "small");
s.text(234, 284, 2.2, "Diseño: Timecode Box DIY", "start", "small");
s.text(372, 284, 2.0, "TP4056: 1 A máx.", "start", "small");

const svg = s.render(STYLE);
fs.writeFileSync(path.join(__dirname, "esquema-conexiones.svg"), svg);
console.log("esquema-conexiones.svg generado");
