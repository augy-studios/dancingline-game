// Up high: the crane and its cradles, the tops of the towers, then the glass bridge over the railway.

import { painted, shade } from "../sculpt.js";
import { block, glaze, puff } from "./blocks.js";
import { face, R, set, thump } from "./kit.js";

const BASE = -34;
const GLASS = ["#4f86b4", "#5fa3b8", "#6c7fb0", "#3f6f98"];
const TRIM = ["#e8f4f8", "#ffe4b8", "#d8e2f0"];
const YELLOW = "#ffb81f", DARK = "#2e3658", ORANGE = "#f2782f";

// A lattice girder from a to b, `tall` deep
function girder(s, a, b, tall, r, colour, step = 2.2) {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step));
  const at = (i, down) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n - down, a[2] + ((b[2] - a[2]) * i) / n];
  s.pole(at(0, 0), at(n, 0), r, colour, r, 4).pole(at(0, tall), at(n, tall), r, colour, r, 4);
  for (let i = 0; i <= n; i++) {
    s.pole(at(i, 0), at(i, tall), r * 0.7, colour, r * 0.7, 3);
    if (i < n) s.pole(at(i, i % 2 ? 0 : tall), at(i + 1, i % 2 ? tall : 0), r * 0.7, colour, r * 0.7, 3);
  }
}

// An upright lattice mast
function mast(s, x, z, low, top, wide, colour) {
  const c = [[-wide, -wide], [wide, -wide], [wide, wide], [-wide, wide]];
  for (const [a, b] of c) s.pole([x + a, low, z + b], [x + a, top, z + b], 0.14, colour, 0.14, 4);
  for (let y = low, k = 0; y < top - 2; y += 2.4, k++) {
    for (let i = 0; i < 4; i++) {
      const [a, b] = c[i], [d, e] = c[(i + 1) % 4];
      s.pole([x + a, y, z + b], [x + d, y + 2.4, z + e], 0.07, colour, 0.07, 3);
      s.pole([x + a, y + 2.4, z + b], [x + d, y + 2.4, z + e], 0.07, colour, 0.07, 3);
    }
  }
}

// A glass tower: walls, window bands and a roof with something on it
function tower(s, x, z, w, d, top, colour, trim, rand) {
  const poly = [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
  block(s, poly, BASE, top, colour, shade(colour, 1.25), 0.4);
  for (let y = top - 1.2; y > top - 24; y -= 2.6) {
    face(s, "z", z - d / 2 - 0.03, x - w / 2, x + w / 2, y, y + 0.22, trim);
    face(s, "x", x - w / 2 - 0.03, z - d / 2, z + d / 2, y, y + 0.22, trim);
  }
  for (let u = -w / 2 + 1.4; u < w / 2 - 0.6; u += 1.4) face(s, "z", z - d / 2 - 0.04, x + u, x + u + 0.1, top - 24, top, shade(colour, 0.7));
  if (rand() < 0.5) {
    s.at({ x, y: top, z }, () => s.box(w * 0.55, 1.2, d * 0.55, shade(colour, 1.3), trim, trim, true));
    s.pole([x, top + 1.2, z], [x, top + 4.5, z], 0.16, "#e8eef4", 0.03, 5);
  }
}

export function crane(kit) {
  const { rand, pick, any, beside, part, loose, move, tiles, free, hides, height, spot } = kit;
  const show = [126, 214];

  // The path rides the jib: girders under every stretch of it
  part(show[0], show[1], (s) => {
    for (const t of tiles(159, 192)) {
      const along = t.dir === 0;
      const y = t.top - 0.55;
      for (const k of [0.06, 0.94]) {
        const a = along ? [t.x0, y, t.z0 + (t.z1 - t.z0) * k] : [t.x0 + (t.x1 - t.x0) * k, y, t.z0];
        const b = along ? [t.x1, y, a[2]] : [a[0], y, t.z1];
        girder(s, a, b, 1.7, 0.14, YELLOW, 1.9);
      }
      for (let u = 0.5; u < (along ? t.x1 - t.x0 : t.z1 - t.z0); u += 3) {
        const a = along ? [t.x0 + u, y - 1.7, t.z0] : [t.x0, y - 1.7, t.z0 + u];
        const b = along ? [t.x0 + u, y - 1.7, t.z1] : [t.x1, y - 1.7, t.z0 + u];
        s.pole(a, b, 0.09, DARK, 0.09, 3);
      }
    }
    // Masts holding it up, with their cabs
    for (const b of [162.3, 170.5, 180.5, 189]) {
      const p = spot(b), y = height(b);
      mast(s, p.x, p.z, BASE, y - 2.4, 1, YELLOW);
      s.at({ x: p.x, y: y - 3, z: p.z }, () => s.box(2.8, 0.7, 2.8, DARK, DARK, DARK));
      s.at({ x: p.x - 1.6, y: y - 4.4, z: p.z - 1.6 }, () => s.box(1.7, 1.5, 1.7, "#f4f6fb", "#c4d4e4", "#98aac4"));
      face(s, "z", p.z - 2.47, p.x - 2.3, p.x - 0.9, y - 4.5, y - 3.9, "#3f5f88");
    }
  });

  // Cradles slung under the landings, painted to be seen
  part(show[0], show[1], (s) => {
    for (const from of [165, 173, 185]) {
      const t = tiles(from, from + 3.5).find((q) => q.beat > from + 0.8);
      if (!t) continue;
      const y = t.top - 0.55, out = 0.45;
      for (const [a, b] of [[[t.x0 - out, t.z0 - out], [t.x1 + out, t.z0 - out]], [[t.x0 - out, t.z0 - out], [t.x0 - out, t.z1 + out]], [[t.x1 + out, t.z0 - out], [t.x1 + out, t.z1 + out]], [[t.x0 - out, t.z1 + out], [t.x1 + out, t.z1 + out]]]) {
        for (const h of [0, -0.9]) s.pole([a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.12, ORANGE, 0.12, 4);
      }
      for (const [x, z] of [[t.x1 + out, t.z1 + out], [t.x0 - out, t.z1 + out], [t.x1 + out, t.z0 - out]]) {
        s.pole([x, y - 0.9, z], [x, y, z], 0.14, ORANGE, 0.14, 4);
        s.pole([x, y, z], [x + 0.5, y + 11, z + 0.5], 0.035, DARK, 0.035, 3);
      }
    }
  }, { shadow: false });

  // Glass towers around, and a building still going up
  const towers = [];
  part(142, 204, (s) => {
    for (let b = 156; b < 196; b += 4.6) {
      for (const side of [-1, 1]) {
        const p = beside(b + (side > 0 ? 2 : 0), side * pick(16, 23), pick(-2, 2));
        const w = pick(5, 7), d = pick(5, 7), y = height(b);
        if (!free(p.x, p.z, 6)) continue;
        let top = y + pick(-3, 9);
        while (hides(p.x, p.z, Math.max(w, d) / 2, top + 5, b - 10, b + 10)) top -= 2;
        const colour = any(GLASS);
        tower(s, p.x, p.z, w, d, top, colour, any(TRIM), rand);
        towers.push({ x: p.x, z: p.z, w, d, top, b, y });
      }
    }
    for (const [b, a] of [[170, -12], [184, 12]]) {
      const p = beside(b, a, 3), y = height(b);
      for (let f = -5; f < 1; f++) {
        const h = y + f * 3;
        s.at({ x: p.x, y: h, z: p.z }, () => s.box(5, 0.25, 5, "#c8cbd8", "#9aa0b4"));
        if (f < 0) for (const [i, j] of [[-2.3, -2.3], [2.3, -2.3], [2.3, 2.3], [-2.3, 2.3]]) s.pole([p.x + i, h, p.z + j], [p.x + i, h + 3, p.z + j], 0.17, "#d8604e", 0.17, 4);
      }
      s.at({ x: p.x, y: BASE, z: p.z }, () => s.box(5, y - 15 - BASE, 5, "#9aa0b4", "#7f8aa8", "#63708c", true));
    }
  });

  // Window cleaners swinging on the towers
  const cradles = towers.filter((t, i) => t.top > t.y - 1 && i % 2 === 0).map((t, i) => {
    const mesh = loose(142, 204, t.x, t.top + 0.2, t.z - t.d / 2 - 0.7, (s) => {
      for (const x of [-1.2, 1.2]) s.pole([x, 0, 0], [x, -4.6, 0], 0.035, DARK, 0.035, 3);
      s.at({ y: -5.4 }, () => s.box(2.8, 0.2, 0.9, ORANGE, shade(ORANGE, 0.8)));
      for (const z of [-0.45, 0.45]) s.pole([-1.4, -4.6, z], [1.4, -4.6, z], 0.06, ORANGE, 0.06, 4);
      for (const x of [-1.4, 1.4]) s.pole([x, -5.4, -0.45], [x, -4.6, -0.45], 0.06, ORANGE, 0.06, 4);
      s.at({ y: -4.8 }, () => s.box(0.5, 0.9, 0.35, "#2f8f9a", "#24707c"));
      s.at({ y: -4.1 }, () => s.rock(() => 0.1, 0.5, 0.5, 0.5, "#f2c49a", { detail: 0 }));
      s.at({ y: -3.86 }, () => s.box(0.45, 0.18, 0.45, "#ffd23a"));
    }, { shadow: false });
    return { mesh, k: i };
  });
  move(142, 204, (b, t) => {
    for (const c of cradles) {
      c.mesh.rotation.z = Math.sin((b / 4 + c.k * 0.37) * Math.PI) * 0.16 + Math.sin(t * 2 + c.k) * 0.02;
    }
  });

  // More cranes, slewing over the roofs
  const jibs = [];
  for (const [b, a, ahead, up, turn] of [[163, -24, 6, 7, 0.6], [178, 25, 4, 9, 3.6], [196, -26, 8, 6, -0.4], [150, 30, 6, 4, 2.2]]) {
    const p = beside(b, a, ahead), y = height(b) + up;
    part(120, 216, (s) => mast(s, p.x, p.z, BASE, y, 0.8, b % 2 ? "#e8604a" : YELLOW));
    const arm = loose(120, 216, p.x, y, p.z, (s) => {
      girder(s, [-5, 1.4, 0], [15, 1.4, 0], 1.3, 0.12, b % 2 ? "#e8604a" : YELLOW, 2.2);
      s.at({ x: -4.4, y: 0.4 }, () => s.box(2.2, 1.4, 1.6, DARK, shade(DARK, 0.8)));
      s.at({ x: 0.9, y: -0.2, z: -0.8 }, () => s.box(1.4, 1.2, 1, "#f4f6fb", "#9ab0cc"));
      s.pole([0, 1.4, 0], [0, 4.6, 0], 0.16, DARK, 0.1, 4);
      for (const x of [-5, 14]) s.pole([0, 4.6, 0], [x, 1.4, 0], 0.045, DARK, 0.045, 3);
      s.pole([11, 0.1, 0], [11, -6, 0], 0.04, DARK, 0.04, 3);
      s.at({ x: 11, y: -6.5 }, () => s.box(2.4, 1, 1.4, any(["#3f8f9a", "#d8604e"]), "#7a6470"));
    }, { shadow: false });
    jibs.push({ arm, turn, k: jibs.length });
  }
  move(120, 216, (b, t) => {
    for (const j of jibs) j.arm.rotation.y = j.turn + Math.sin(t * 0.25 + j.k * 2) * 0.4 + thump(b, 4) * 0.03 * (j.k % 2 ? 1 : -1);
  });

  // Big white clouds standing far off
  part(134, 232, (s) => {
    for (let b = 150; b < 240; b += 9) {
      for (const side of [-1, 1]) {
        const p = beside(b, side * pick(44, 60), pick(0, 20));
        s.at({ x: p.x, y: height(b) + pick(-8, 3), z: p.z, s: pick(4, 7), ry: rand() * 6 }, () => puff(s, rand, "#ffffff", "#b4cfec"));
      }
    }
  }, { shadow: false, mat: kit.flat });
}

export function towers(kit) {
  const { rand, pick, any, part, move, many, tiles, hides, height, split } = kit;
  const FROM = 190, TO = 224;
  const show = [156, 244];

  const beacons = [];
  part(show[0], show[1], (s) => {
    for (const c of split(FROM + 2, TO, { size: 12, reach: 31, gap: 4 })) {
      const near = c.far < 9, y = height(c.beat);
      const wide = Math.sqrt(c.size) / 2;
      let top = y - (near ? pick(4, 6.5) : pick(-4, 9));
      while (top > y - 4 && hides(c.x, c.z, wide, top + 4, c.beat - 10, c.beat + 10)) top -= 2;
      const colour = any(GLASS), trim = any(TRIM);
      block(s, c.poly, BASE, top, colour, shade(colour, 1.3), 0.5);
      glaze(s, c.poly, top, 9, trim, { gap: 2.4, tall: 0.22, first: 1 });
      if (wide < 2.6) continue;
      const x = c.x, z = c.z, kind = rand();
      if (kind < 0.25) {
        // A place for a helicopter
        s.pole([x, top, z], [x, top + 0.2, z], 2.2, "#d8e0e8", 2.2, 16);
        s.pole([x, top + 0.2, z], [x, top + 0.23, z], 1.8, "#e8704a", 1.8, 16);
        for (const [dx, w, d] of [[-0.55, 0.3, 1.8], [0.55, 0.3, 1.8], [0, 1.1, 0.3]]) s.at({ x: x + dx, y: top + 0.28, z }, () => s.box(w, 0.04, d, "#ffffff"));
      } else if (kind < 0.55) {
        s.at({ x, y: top, z }, () => s.box(wide * 0.9, 1.4, wide * 0.9, shade(colour, 1.4), trim, trim, true));
        s.pole([x, top + 1.4, z], [x, top + 3.2, z], 0.12, "#eef2f6", 0.04, 5);
        if (top + 3.4 < y + 6) beacons.push([x, top + 3.3, z]);
      } else if (kind < 0.75) {
        s.at({ x, y: top, z }, () => s.box(wide * 1.3, 0.35, wide, "#eef4f6", "#d8e2e8", "#d8e2e8", true));
        s.at({ x, y: top + 0.36, z }, () => s.box(wide * 1.05, 0.04, wide * 0.75, "#46d2e0", "#46d2e0", "#46d2e0", true));
      } else {
        for (let i = 0; i < 4; i++) s.at({ x: x + pick(-1.5, 1.5), y: top, z: z + pick(-1.5, 1.5) }, () => s.box(pick(0.8, 1.4), pick(0.5, 1), pick(0.8, 1.4), "#dfe6ee", "#aab8cc", "#8a9ab4", true));
      }
    }
    // The walls under the path
    for (const t of tiles(FROM, 223)) {
      const w = t.x1 - t.x0, d = t.z1 - t.z0, x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2;
      s.at({ x, z, y: t.top - 8 }, () => s.box(w - 0.1, 7.5, d - 0.1, "#6fa6cc", "#4f86b4", "#2e4a70", true));
      for (const h of [0.82, 3.2, 5.6]) s.at({ x, z, y: t.top - h }, () => s.box(w + 0.1, 0.22, d + 0.1, "#eef7fa", "#dceaf0", "#dceaf0", true));
      s.at({ x, z, y: t.top - 26 }, () => s.box(Math.min(w, 2.2), 18, Math.min(d, 2.2), "#3f6390", "#3f6390", "#2e4a70", true));
    }
  });
  const lamp = many(show[0], show[1], (s) => s.rock(() => 0, 0.7, 0.7, 0.7, "#ffffff", { detail: 0 }), beacons.length, { mat: kit.basic({ color: "#ff5a3c" }) });
  move(show[0], show[1], (b) => {
    beacons.forEach(([x, y, z], i) => set(lamp, i, x, y, z, 0, 0.6 + thump(b + i, 2) * 0.9));
    lamp.instanceMatrix.needsUpdate = true;
  });
}

export function bridge(kit) {
  const { rand, pick, any, beside, part, move, tiles, free, hides, height, spot, model } = kit;
  const show = [196, 280];
  const RAILWAY = 1;

  // Steel under the walkway and panes of glass hanging from it
  const glass = kit.world.haze.add(painted({ transparent: true, opacity: 0.42, depthWrite: false, emissive: "#173c44" }));
  kit.owned.push(glass);
  part(show[0], show[1], (s) => {
    for (const t of tiles(223, 256)) {
      const along = t.dir === 0, len = along ? t.x1 - t.x0 : t.z1 - t.z0;
      const pane = (a, b) => s.quad(a, b, [b[0], b[1] - 2.2, b[2]], [a[0], a[1] - 2.2, a[2]], "#aef0ee", "#58b8c8").quad(b, a, [a[0], a[1] - 2.2, a[2]], [b[0], b[1] - 2.2, b[2]], "#aef0ee", "#58b8c8");
      for (let u = 0; u < len - 0.1; u += 2) {
        const v = Math.min(len, u + 1.85);
        if (along) pane([t.x0 + u, t.top - 0.55, t.z0 + 0.04], [t.x0 + v, t.top - 0.55, t.z0 + 0.04]);
        else pane([t.x0 + 0.04, t.top - 0.55, t.z0 + u], [t.x0 + 0.04, t.top - 0.55, t.z0 + v]);
      }
    }
  }, { shadow: false, mat: glass });
  part(show[0], show[1], (s) => {
    for (const t of tiles(223, 256)) {
      const along = t.dir === 0;
      for (const k of [0.04, 0.96]) {
        const a = along ? [t.x0, t.top - 0.6, t.z0 + (t.z1 - t.z0) * k] : [t.x0 + (t.x1 - t.x0) * k, t.top - 0.6, t.z0];
        const b = along ? [t.x1, t.top - 0.6, a[2]] : [a[0], t.top - 0.6, t.z1];
        girder(s, a, b, 2.1, 0.11, "#f2f8fa", 2);
      }
    }
    // Great piers with arches spread either side
    for (let b = 226; b < 256; b += 8.5) {
      const p = spot(b), y = height(b) - 2.6;
      s.at({ x: p.x, y: BASE, z: p.z }, () => s.box(1.6, y - BASE, 1.6, "#dfeaee", "#c4d6dc", "#8aa4ae", true));
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (let i = 0; i < 4; i++) {
          const at = (k) => [p.x + dx * k * 2, y - 7 * (1 - Math.sin((k / 4) * Math.PI * 0.5)), p.z + dz * k * 2];
          s.pole(at(i), at(i + 1), 0.2, "#e8f2f4", 0.2, 4);
        }
      }
    }
  });

  // The railway far below, on its own arches, one line along the way and one across
  const a = spot(222), c = spot(262), mid = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 };
  const LINES = [
    { x: mid.x + 13, z: mid.z - 13, way: [R, R], half: 80 },
    { x: mid.x - 9, z: mid.z - 9, way: [R, -R], half: 60 },
  ];
  part(show[0], show[1], (s) => {
    LINES.forEach((line, n) => {
      const y = RAILWAY - n * 5, ry = -Math.atan2(line.way[1], line.way[0]);
      s.at({ x: line.x, y: y - 0.6, z: line.z, ry }, () => {
        s.box(line.half * 2, 0.6, 3.4, "#d9d2c4", "#b9b0a4", "#9a928a");
        for (const z of [-0.55, 0.55]) s.at({ y: 0.36, z }, () => s.box(line.half * 2, 0.12, 0.16, "#5a5668"));
        for (let u = -line.half; u < line.half; u += 1.6) s.at({ x: u, y: 0.3 }, () => s.box(0.4, 0.08, 2, "#8a6a58"));
        for (let u = -line.half + 4; u < line.half; u += 9) s.at({ x: u, y: BASE - y }, () => s.box(1.4, y - 0.9 - BASE, 2.2, "#c9c2b8", "#b4aca4", "#7f8490", true));
      });
    });
    // Towers either side of the crossing
    for (let b = 222; b < 262; b += 4.2) {
      for (const side of [-1, 1]) {
        const p = beside(b, side * pick(19, 30), pick(-3, 3));
        const w = pick(5, 7.5), y = height(b);
        if (!free(p.x, p.z, 7) || LINES.some((l) => Math.abs((p.x - l.x) * l.way[1] - (p.z - l.z) * l.way[0]) < 5.5)) continue;
        let top = y + pick(-8, 6);
        while (hides(p.x, p.z, w / 2, top + 5, b - 10, b + 10)) top -= 2;
        tower(s, p.x, p.z, w, pick(5, 7.5), top, any(GLASS), any(TRIM), rand);
      }
    }
  });
  const trains = [];
  LINES.forEach((line, n) => {
    for (let k = 0; k < 2; k++) {
      const cars = [0, 1, 2, 3, 4].map((i) => model(show[0], show[1], i === 0 || i === 4 ? "trainHead" : "trainCar", 0, -99, 0, 0, 1.7, false));
      trains.push({ cars, line, y: RAILWAY - n * 5 + 0.1, offset: k * line.half + n * 23, dir: (n + k) % 2 ? -1 : 1 });
    }
  });
  move(show[0], show[1], (b) => {
    for (const t of trains) {
      const { line } = t, span = line.half * 2;
      // They run by the beat, so they cross under the line in time with it
      const head = ((((t.offset + b * 2.6) % span) + span) % span) - line.half;
      t.cars.forEach((car, i) => {
        let u = head - i * 4.7;
        if (u < -line.half) u += span;
        u *= t.dir;
        car.position.set(line.x + line.way[0] * u, t.y, line.z + line.way[1] * u);
        car.rotation.y = Math.atan2(line.way[0] * t.dir, line.way[1] * t.dir) + (i === 4 ? Math.PI : 0);
      });
    }
  });
}
