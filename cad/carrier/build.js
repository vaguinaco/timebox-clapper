// ============================================================================
// Timecode Box — CAD paramétrico definitivo (Manifold)
// ----------------------------------------------------------------------------
// Genera la carcasa inferior y la tapa en STL, con malla manifold garantizada.
//
// Sistema de coordenadas:
//   X = ancho, Y = fondo, Z = altura. Origen en el centro de la base.
//
// Dimensiones exteriores: 100 x 70 x 40 mm.
// Material previsto: PETG o ABS. Insertos térmicos M3 y tornillos M3 x 10.
//
// Este es el diseño de referencia. Antes de producir, imprime una prueba y
// comprueba las tolerancias de tus módulos y conectores concretos.
// ============================================================================

const fs = require("fs");
const path = require("path");

const P = {
  W: 100,
  D: 70,
  H: 40,
  wall: 2.4,
  floor: 2.4,
  lidT: 2.4,
  cornerR: 4.0,

  lipT: 1.6,
  lipH: 1.6,
  lipClearance: 0.25,

  screw: {
    x: 42,
    y: 27,
    bossD: 7.0,
    insertD: 4.2,
    insertDepth: 5.0,
    lidClearD: 3.4,
    cbD: 6.2,
    cbDepth: 1.6,
  },

  boardStand: {
    d: 7.0,
    insertD: 4.2,
    insertDepth: 5.0,
    height: 11.0,
  },

  oled: {
    cx: -8,
    cy: -8,
    w: 27.3,
    d: 27.8,
    h: 4.0,
    windowW: 26.0,
    windowD: 19.5,
    frameT: 1.2,
    frameH: 3.2,
  },

  battery: { cx: 0, cy: 0, w: 50, d: 34, h: 10, wall: 1.2, rimH: 3.0 },

  bnc: { y: 18, z: 20, holeD: 12.5, recessD: 16.0, recessDepth: 1.2 },
  trs: { y: 3.5, z: 20, holeD: 6.5 },
  usbc: { x: 22, z: 16.5, w: 10.0, h: 4.5 },
  sw: { x: -10, z: 10.0, w: 8.0, h: 4.0 },
};

const BOARD_HOLES = [
  [-36, -22],
  [36, -22],
  [0, -27.5],
];

const BASE_H = P.H - P.lidT;
const INNER_W = P.W - 2 * P.wall;
const INNER_D = P.D - 2 * P.wall;
const INNER_R = Math.max(0.8, P.cornerR - P.wall);

let M;

function roundedRect(w, d, r, segments = 24) {
  const rr = Math.min(r, Math.min(w, d) / 2 - 0.01);
  const points = [];
  const corners = [
    [w / 2 - rr, d / 2 - rr, 0],
    [-w / 2 + rr, d / 2 - rr, 90],
    [-w / 2 + rr, -d / 2 + rr, 180],
    [w / 2 - rr, -d / 2 + rr, 270],
  ];
  for (const [cx, cy, start] of corners) {
    for (let i = 0; i < segments; i++) {
      const angle = ((start + (i * 90) / segments) * Math.PI) / 180;
      points.push([
        cx + rr * Math.cos(angle),
        cy + rr * Math.sin(angle),
      ]);
    }
  }
  return new M.CrossSection([points]);
}

function box(w, d, h, cx = 0, cy = 0, cz = 0) {
  return M.Manifold.cube([w, d, h], true).translate([cx, cy, cz]);
}

function rbox(w, d, h, r, cx = 0, cy = 0, cz = 0) {
  const section = roundedRect(w, d, r);
  return M.Manifold.extrude(section, h).translate([cx, cy, cz - h / 2]);
}

function cyl(d, h, cx = 0, cy = 0, cz = 0, axis = "z") {
  let solid = M.Manifold.cylinder(h, d / 2, d / 2, 48, true);
  if (axis === "x") solid = solid.rotate([0, 90, 0]);
  if (axis === "y") solid = solid.rotate([90, 0, 0]);
  return solid.translate([cx, cy, cz]);
}

function ringFrame(cx, cy, innerW, innerD, wallT, height, zBottom) {
  const outer = rbox(
    innerW + 2 * wallT,
    innerD + 2 * wallT,
    height,
    Math.min(1.5, wallT + 0.2),
    cx,
    cy,
    zBottom + height / 2,
  );
  const inner = rbox(
    innerW,
    innerD,
    height + 1,
    Math.min(1.0, wallT),
    cx,
    cy,
    zBottom + height / 2,
  );
  return outer.subtract(inner);
}

function moduleFrame(m) {
  return ringFrame(
    m.cx,
    m.cy,
    m.w + 0.4,
    m.d + 0.4,
    m.wall,
    m.rimH,
    P.floor,
  );
}

function buildBase() {
  let base = rbox(P.W, P.D, BASE_H, P.cornerR, 0, 0, BASE_H / 2);
  base = base.subtract(
    rbox(
      INNER_W,
      INNER_D,
      BASE_H,
      INNER_R,
      0,
      0,
      P.floor + BASE_H / 2,
    ),
  );

  // Jefes M3 con alojamiento para inserto térmico
  const bossH = BASE_H - P.floor;
  for (const x of [-P.screw.x, P.screw.x]) {
    for (const y of [-P.screw.y, P.screw.y]) {
      base = base.add(
        cyl(P.screw.bossD, bossH, x, y, P.floor + bossH / 2),
      );
      base = base.subtract(
        cyl(
          P.screw.insertD,
          P.screw.insertDepth + 0.2,
          x,
          y,
          BASE_H - P.screw.insertDepth + (P.screw.insertDepth + 0.2) / 2,
        ),
      );
    }
  }

  // Batería bajo la PCB
  base = base.add(moduleFrame(P.battery));

  // Standoffs M3 para la portadora de 92 x 62 mm
  const standTop = P.floor + P.boardStand.height;
  for (const [x, y] of BOARD_HOLES) {
    base = base.add(
      cyl(
        P.boardStand.d,
        P.boardStand.height,
        x,
        y,
        P.floor + P.boardStand.height / 2,
      ),
    );
    base = base.subtract(
      cyl(
        P.boardStand.insertD,
        P.boardStand.insertDepth + 0.2,
        x,
        y,
        standTop - P.boardStand.insertDepth + (P.boardStand.insertDepth + 0.2) / 2,
      ),
    );
  }

  // Pies de goma
  for (const x of [-34, 34]) {
    for (const y of [-24, 24]) {
      base = base.subtract(cyl(8, 1.2, x, y, 0.6));
    }
  }

  // BNC en el lateral derecho
  base = base.subtract(
    cyl(
      P.bnc.holeD,
      P.wall * 2 + 6,
      P.W / 2,
      P.bnc.y,
      P.bnc.z,
      "x",
    ),
  );
  base = base.subtract(
    cyl(
      P.bnc.recessD,
      P.bnc.recessDepth,
      P.W / 2 + P.bnc.recessDepth / 2,
      P.bnc.y,
      P.bnc.z,
      "x",
    ),
  );

  // TRS derecho
  base = base.subtract(
    cyl(
      P.trs.holeD,
      P.wall * 2 + 6,
      P.W / 2,
      P.trs.y,
      P.trs.z,
      "x",
    ),
  );

  // USB-C trasero
  base = base.subtract(
    box(
      P.usbc.w,
      P.wall * 2 + 4,
      P.usbc.h,
      P.usbc.x,
      P.D / 2,
      P.usbc.z,
    ),
  );
  base = base.subtract(
    box(
      P.usbc.w + 4,
      2.0,
      P.usbc.h + 2,
      P.usbc.x,
      P.D / 2 + P.wall / 2,
      P.usbc.z,
    ),
  );

  // Interruptor frontal
  base = base.subtract(
    box(
      P.sw.w,
      P.wall * 2 + 4,
      P.sw.h,
      P.sw.x,
      -P.D / 2,
      P.sw.z,
    ),
  );

  return base;
}

function buildLid() {
  let lid = rbox(P.W, P.D, P.lidT, P.cornerR, 0, 0, BASE_H + P.lidT / 2);

  const lipOuterW = INNER_W - 2 * P.lipClearance;
  const lipOuterD = INNER_D - 2 * P.lipClearance;
  const lip = rbox(
    lipOuterW,
    lipOuterD,
    P.lipH,
    Math.max(0.8, INNER_R - P.lipClearance),
    0,
    0,
    BASE_H - P.lipH / 2,
  ).subtract(
    rbox(
      lipOuterW - 2 * P.lipT,
      lipOuterD - 2 * P.lipT,
      P.lipH + 1,
      Math.max(0.6, INNER_R - P.lipClearance - P.lipT),
      0,
      0,
      BASE_H - P.lipH / 2,
    ),
  );
  lid = lid.add(lip);

  // Ventana y rebaje del OLED
  lid = lid.subtract(
    box(
      P.oled.windowW,
      P.oled.windowD,
      P.lidT + 2,
      P.oled.cx,
      P.oled.cy,
      BASE_H + P.lidT / 2,
    ),
  );
  lid = lid.subtract(
    box(
      P.oled.w + 1.8,
      P.oled.d + 1.8,
      1.0,
      P.oled.cx,
      P.oled.cy,
      BASE_H - 0.5,
    ),
  );

  // Marco de retención bajo la tapa
  lid = lid.add(
    ringFrame(
      P.oled.cx,
      P.oled.cy,
      P.oled.w + 0.3,
      P.oled.d + 0.3,
      P.oled.frameT,
      P.oled.frameH,
      BASE_H - P.oled.frameH,
    ),
  );

  // Taladros y avellanados
  for (const x of [-P.screw.x, P.screw.x]) {
    for (const y of [-P.screw.y, P.screw.y]) {
      lid = lid.subtract(
        cyl(
          P.screw.lidClearD,
          P.lidT + 2,
          x,
          y,
          BASE_H + P.lidT / 2,
        ),
      );
      lid = lid.subtract(
        cyl(
          P.screw.cbD,
          P.screw.cbDepth,
          x,
          y,
          P.H - P.screw.cbDepth / 2,
        ),
      );
    }
  }

  return lid;
}

function writeStl(file, solid) {
  const mesh = solid.getMesh();
  const vp = mesh.vertProperties;
  const tv = mesh.triVerts;
  const count = tv.length / 3;
  const buffer = Buffer.alloc(84 + count * 50);

  buffer.write("Timecode Box CAD - Manifold", 0, "ascii");
  buffer.writeUInt32LE(count, 80);

  let offset = 84;
  for (let i = 0; i < count; i++) {
    const ia = tv[i * 3] * 3;
    const ib = tv[i * 3 + 1] * 3;
    const ic = tv[i * 3 + 2] * 3;
    const a = [vp[ia], vp[ia + 1], vp[ia + 2]];
    const b = [vp[ib], vp[ib + 1], vp[ib + 2]];
    const c = [vp[ic], vp[ic + 1], vp[ic + 2]];

    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
    const len = Math.hypot(...n) || 1;

    buffer.writeFloatLE(n[0] / len, offset);
    buffer.writeFloatLE(n[1] / len, offset + 4);
    buffer.writeFloatLE(n[2] / len, offset + 8);
    buffer.writeFloatLE(a[0], offset + 12);
    buffer.writeFloatLE(a[1], offset + 16);
    buffer.writeFloatLE(a[2], offset + 20);
    buffer.writeFloatLE(b[0], offset + 24);
    buffer.writeFloatLE(b[1], offset + 28);
    buffer.writeFloatLE(b[2], offset + 32);
    buffer.writeFloatLE(c[0], offset + 36);
    buffer.writeFloatLE(c[1], offset + 40);
    buffer.writeFloatLE(c[2], offset + 44);
    buffer.writeUInt16LE(0, offset + 48);
    offset += 50;
  }

  fs.writeFileSync(file, buffer);
  return { triangles: count, bytes: buffer.length };
}

async function main() {
  const Module = (await import("manifold-3d")).default;
  const wasm = await Module();
  wasm.setup();
  M = wasm;

  const outDir = path.join(__dirname, "stl");
  fs.mkdirSync(outDir, { recursive: true });

  const base = buildBase();
  const lid = buildLid();

  for (const [name, solid] of [
    ["timecode-box-base.stl", base],
    ["timecode-box-lid.stl", lid],
  ]) {
    const mesh = solid.getMesh();
    const status = solid.status();
    const box = solid.boundingBox();
    const info = writeStl(path.join(outDir, name), solid);
    console.log(
      `${name}: ${info.triangles} triángulos, ${info.bytes} bytes, ` +
        `estado=${status}, volumen=${(solid.volume() / 1000).toFixed(2)} cm3, ` +
        `bbox=${box.min.map((v) => v.toFixed(1)).join(",")}..${box.max.map((v) => v.toFixed(1)).join(",")}`,
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
