// Things to put beside a race track, all modelled with a Sculpt.
// Each stands on its own origin and faces away from the camera (towards -z).

import { mixed, shade } from "./sculpt.js";

const TYRE = "#1b1f24", RIM = "#c9ced2", GLASS = "#26333d", STEEL = "#8b9498", DARK = "#3c4145";
const SEATS = ["#e0d43c", "#3f8fd2", "#2f8b3c", "#a8434a", "#c98a2c", "#e6b9a6", "#7fc4d8", "#8c5a3c"];

// Joins rings of points into a hull. `tone(ring, side)` picks each face's colour.
function loft(s, rings, tone) {
  const n = rings[0].length;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n;
      s.quad(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j], tone(i, j));
    }
  }
  for (const [r, i] of [[rings[0], 0], [rings.at(-1), rings.length - 2]]) {
    for (let j = 1; j < n - 1; j++) s.tri(r[0], r[j], r[j + 1], shade(tone(i, 2), 0.8));
  }
}

function wheel(s, x, z, r, w) {
  const out = Math.sign(x);
  s.pole([x - out * w, r, z], [x, r, z], r, TYRE, r, 9);
  s.pole([x, r, z], [x + out * 0.03, r, z], r * 0.62, RIM, r * 0.55, 5);
}

// Rows of [z, floor, shoulder width, shoulder height, roof width, roof height]
const BODIES = {
  sport: [[-3, 0.34, 1.05, 0.55, 0.8, 0.62], [-2.7, 0.25, 1.36, 0.7, 0.95, 0.76], [-1.5, 0.25, 1.42, 0.9, 1, 0.98], [-0.35, 0.25, 1.42, 1, 0.78, 1.52], [0.7, 0.25, 1.45, 1.04, 0.76, 1.56], [2.2, 0.25, 1.48, 1.12, 0.95, 1.18], [2.9, 0.4, 1.36, 1.06, 1, 1.12]],
  rally: [[-2.9, 0.4, 1.1, 0.8, 0.95, 0.88], [-2.7, 0.3, 1.3, 0.92, 1.1, 1], [-1.3, 0.3, 1.36, 1.1, 1.15, 1.2], [-0.5, 0.3, 1.36, 1.18, 0.95, 1.84], [1.2, 0.3, 1.36, 1.2, 0.95, 1.88], [2, 0.3, 1.36, 1.2, 1.12, 1.28], [2.8, 0.45, 1.3, 1.14, 1.12, 1.22]],
  jeep: [[-2.4, 0.7, 1.2, 1.4, 1, 1.5], [-2.2, 0.6, 1.4, 1.5, 1.2, 1.62], [-1, 0.6, 1.4, 1.6, 1.24, 1.72], [-0.5, 0.6, 1.4, 1.7, 1.1, 2.7], [1.9, 0.6, 1.4, 1.7, 1.1, 2.7], [2.1, 0.6, 1.4, 1.66, 1.16, 1.9], [2.4, 0.7, 1.36, 1.6, 1.16, 1.76]],
};

export function car(s, kind, colour, stripe, { wing = kind === "rally", window = GLASS } = {}) {
  if (kind === "formula") return formula(s, colour, stripe);
  const rows = BODIES[kind];
  const rings = rows.map(([z, y, w, h, t, top]) => [[-w * 0.94, y, z], [-w, h, z], [-t, top, z], [t, top, z], [w, h, z], [w * 0.94, y, z]]);
  loft(s, rings, (i, j) => {
    if (j === 5) return DARK;
    const cabin = i >= 2 && i <= 4;
    if (cabin && (j === 1 || j === 3)) return window;
    if (j === 2 && (i === 2 || i === 4)) return window;
    return j === 0 || j === 4 ? shade(colour, 0.82) : colour;
  });
  // Stripes over the bonnet, roof and boot
  for (const x of stripe ? [-0.28, 0.28] : []) {
    for (let i = 0; i < rows.length - 1; i++) {
      if (i === 2 || i === 4) continue;
      const [z, , , , , a] = rows[i], [Z, , , , , b] = rows[i + 1];
      s.quad([x - 0.15, a + 0.02, z], [x + 0.15, a + 0.02, z], [x + 0.15, b + 0.02, Z], [x - 0.15, b + 0.02, Z], stripe);
    }
  }
  const back = rows.at(-1)[0], y = rows.at(-1)[3];
  for (const x of [-0.85, 0.85]) {
    s.at({ x, y: y - 0.16, z: back + 0.03 }, () => s.box(0.5, 0.18, 0.08, "#c22a2c"));
    wheel(s, x * 1.72, rows[1][0] + 0.75, kind === "jeep" ? 0.6 : 0.47, 0.4);
    wheel(s, x * 1.72, back - 0.95, kind === "jeep" ? 0.6 : 0.5, 0.42);
  }
  // Plate in black and white, and a dark bumper
  s.at({ y: 0.5, z: back + 0.03 }, () => s.box(1.9, 0.26, 0.06, DARK));
  for (let i = 0; i < 6; i++) s.at({ x: -0.6 + i * 0.24, y: 0.5, z: back + 0.08 }, () => s.box(0.24, 0.2, 0.02, i % 2 ? "#e9edf0" : "#24292d"));
  if (wing) {
    s.at({ y: y + 0.75, z: back - 0.1 }, () => s.box(2.7, 0.1, 0.55, shade(colour, 0.5)));
    for (const x of [-0.8, 0.8]) s.pole([x, y, back - 0.3], [x, y + 0.7, back - 0.15], 0.08, shade(colour, 0.6));
  }
  return s;
}

function formula(s, colour, stripe) {
  const rows = [[-3.3, 0.3, 0.22, 0.42, 0.14, 0.5], [-1.6, 0.25, 0.4, 0.6, 0.28, 0.78], [-0.4, 0.2, 0.62, 0.72, 0.4, 0.95], [0.2, 0.2, 1.1, 0.7, 0.45, 1], [1.2, 0.2, 1, 0.7, 0.35, 1.35], [2.7, 0.3, 0.4, 0.62, 0.2, 0.8]];
  loft(s, rows.map(([z, y, w, h, t, top]) => [[-w, y, z], [-w, h, z], [-t, top, z], [t, top, z], [w, h, z], [w, y, z]]), (i, j) => (j === 2 && i === 2 ? DARK : j === 2 ? stripe ?? colour : j === 0 || j === 4 ? shade(colour, 0.8) : colour));
  s.at({ y: 0.36, z: -3.2 }, () => s.box(2.6, 0.08, 0.6, colour));
  s.at({ y: 1.25, z: 2.75 }, () => s.box(2, 0.08, 0.6, stripe ?? colour));
  for (const x of [-1, 1]) {
    s.at({ x, y: 0.95, z: 2.75 }, () => s.box(0.07, 0.75, 0.75, colour));
    for (const [z, r] of [[-2, 0.55], [2.1, 0.62]]) {
      s.pole([0, r, z], [x * 1.1, r, z], 0.06, DARK);
      wheel(s, x * 1.62, z, r, 0.55);
    }
  }
  return s;
}

// A strip along the track in short lengths, so it can follow a curve
function along(s, long, x, y, X, Y, colour) {
  const n = Math.max(1, Math.round(long / 7));
  for (let i = 0; i < n; i++) {
    const a = (-long * i) / n, b = (-long * (i + 1)) / n;
    s.quad([x, y, a], [x, y, b], [X, Y, b], [X, Y, a], colour);
  }
}

// Seats on steps that rise to the right (+x), `long` from its near end. The aisles stay empty.
export function stand(s, rand, long, { rows = 7, step = 1.05, rise = 0.62, base = 0.9, grey = STEEL, fill = 0.92, cap = true, seats = SEATS } = {}) {
  const wide = rows * step, tall = base + rows * rise;
  for (let i = 0; i < rows; i++) {
    const x = i * step, y = base + i * rise;
    along(s, long, x, y, x + step, y, mixed(grey, "#ffffff", 0.18));
    along(s, long, x, y - rise, x, y, shade(grey, 0.8));
    for (let z = 0.4; z < long - 1.4;) {
      const w = 1 + Math.floor(rand() * 3) * 0.6;
      if (rand() < fill && (z % 14) < 12.4) {
        const c = seats[Math.floor(rand() * seats.length)];
        s.at({ x: x + step * 0.62, y, z: -z - w / 2 }, () => s.box(step * 0.6, 0.46, w - 0.08, c, shade(c, 0.86), shade(c, 0.7), true));
      }
      z += w;
    }
  }
  if (cap) {
    for (const z of [0, -long]) {
      s.quad([0, 0, z], [wide, 0, z], [wide, tall, z], [0, base, z], shade(grey, 0.75));
      s.tri([wide, tall, z], [wide, tall + 0.9, z], [0, base, z], shade(grey, 0.75));
    }
  }
  along(s, long, wide, 0, wide, tall + 0.9, shade(grey, 0.68));
  return s;
}

// A curved roof along the track, from its back wall out over the seats.
export function roof(s, long, points, colour, posts = 0, foot = null) {
  for (let i = 0; i < points.length - 1; i++) {
    const [x, y] = points[i], [X, Y] = points[i + 1];
    along(s, long, x, y, X, Y, shade(colour, 0.86 + 0.14 * (i % 2)));
  }
  for (let i = 0; i < posts; i++) {
    const z = -((i + 0.5) / posts) * long, [x, y] = foot ?? points.at(-1);
    s.at({ x, y: 0, z }, () => s.box(0.34, y, 0.34, mixed(colour, "#ffffff", 0.25), undefined, undefined, true));
  }
  return s;
}

// The two humped stands either side of the green circuit
export function shell(s, rand, long) {
  stand(s, rand, long, { rows: 9, step: 1.1, rise: 0.66, base: 0.9 });
  const arc = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return [11.6 - t * 14.6, 6.6 + Math.sin(t * Math.PI * 0.86 + 0.24) * 3.4 - t * 0.4];
  });
  roof(s, long, arc, "#777d80", 3, [1.2, 7.6]);
  for (const z of [0, -long]) {
    s.quad([9.9, 0, z], [11.6, 0, z], [11.6, 7.4, z], [9.9, 7.4, z], "#565b5e");
    for (let i = 0; i < 8; i++) s.tri([5, 7.2, z], [...arc[i], z], [...arc[i + 1], z], "#6a7073");
  }
  return s;
}

// A pole with two loudspeakers
export function horns(s, tall, foot = "#7d1f22") {
  s.pole([0, 0, 0], [0, tall, 0], 0.09, "#9aa3a8", 0.07, 5);
  s.at({ y: 0 }, () => s.box(0.6, 1.8, 0.6, foot, foot, foot, true));
  for (const k of [-1, 1]) {
    s.pole([0, tall, 0], [k * 1.7, tall + 0.45, 0.2], 0.16, "#d5742a", 0.62, 6);
    s.pole([k * 1.7, tall + 0.45, 0.2], [k * 1.74, tall + 0.46, 0.2], 0.62, "#8a4a1c", 0.62, 6);
  }
  return s;
}

// The green sign bridge over the desert road
export function gantry(s, half) {
  const c = "#7c8248";
  for (const k of [-1, 1]) {
    s.at({ x: k * half }, () => s.box(0.7, 10, 0.7, c, c, c, true));
    s.pole([k * half, 10, 0], [k * (half - 1.6), 11.4, 0], 0.4, c, 0.4, 4);
    s.at({ x: k * half * 0.45, y: 9 }, () => s.box(6, 4.4, 0.3, "#66713f", "#59633a", "#59633a", true));
  }
  s.at({ y: 11.4 }, () => s.box(half * 2 - 3, 0.7, 0.7, c));
  return s;
}

// An arch over the track: a round lattice outside, and dark boards with white marks under it
export function arch(s, half, tall) {
  const at = (t, r, z) => [Math.cos(t) * half * r, Math.sin(t) * tall * r, z];
  const n = 18;
  for (const z of [0, 1.6]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI;
      s.pole(at(a, 1, z), at(b, 1, z), 0.2, "#5f767b", 0.2, 4);
      s.pole(at(a, 0.9, z), at(b, 0.9, z), 0.16, "#5a7075", 0.16, 4);
      s.pole(at(a, i % 2 ? 1 : 0.9, z), at(b, i % 2 ? 0.9 : 1, z), 0.1, "#6c8388", 0.1, 3);
    }
  }
  for (const k of [0, 1]) {
    const t = (v) => (k ? Math.PI - v : v), Z = 0.8, F = Z + 0.05;
    for (const [from, to] of [[0.02, 0.34], [0.37, 1.02], [1.08, 1.3]]) {
      const m = 6;
      for (let i = 0; i < m; i++) {
        const a = t(from + ((to - from) * i) / m), b = t(from + ((to - from) * (i + 1)) / m);
        s.quad(at(a, 0.88, Z), at(b, 0.88, Z), at(b, 0.7, Z), at(a, 0.7, Z), "#33282d");
        s.quad(at(a, 0.7, Z), at(b, 0.7, Z), at(b, 0.685, Z), at(a, 0.685, Z), "#6d878c");
      }
    }
    // Two chevrons back to back
    for (const [a, b] of [[0.44, 0.68], [0.94, 0.7]]) {
      const w = (b - a) * 0.28;
      for (const e of [0.735, 0.85]) s.quad(at(t(a), 0.79, F), at(t(a + w), 0.79, F), at(t(b), e, F), at(t(b - w), e, F), "#dfeef0");
    }
  }
  return s;
}

export function flag(s, tall, colour, round = false) {
  s.pole([0, 0, 0], [0, tall, 0], 0.07, "#9aa3a8", 0.05, 4);
  const edge = round
    ? [[0.1, 0.36], [0.5, 0.5], [1.5, 0.66], [2, 0.82], [1.7, 0.95], [0.9, 1], [0.1, 0.94]]
    : [[0.1, 0.24], [1.5, 0.3], [1.6, 0.8], [1.2, 0.94], [0.1, 1]];
  for (let i = 1; i < edge.length - 1; i++) {
    const p = ([x, y]) => [x * tall * 0.13, y * tall, 0];
    s.tri(p(edge[0]), p(edge[i]), p(edge[i + 1]), colour);
  }
  s.at({ x: tall * 0.1, y: tall * 0.72, z: 0.06 }, () => s.box(tall * 0.1, tall * 0.05, 0.01, "#ffffff"));
  return s;
}

export function pine(s, tall, colour = "#1f5a4c") {
  s.pole([0, 0, 0], [0, tall * 0.3, 0], tall * 0.03, "#4a3a30", tall * 0.03, 5);
  for (let i = 0; i < 4; i++) {
    const y = tall * (0.14 + i * 0.2), r = tall * (0.24 - i * 0.05);
    s.pole([0, y, 0], [0, y + tall * 0.3, 0], r, shade(colour, 0.85 + i * 0.09), 0, 7);
  }
  return s;
}

export function palm(s, rand, tall) {
  s.pole([0, 0, 0], [0.4, tall, 0], 0.22, "#cfe2d3", 0.13, 5);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * 6.283 + rand() * 0.4, r = 2.6 + rand();
    const p = (k, y, w) => [0.4 + Math.cos(a + w) * r * k, tall + y, Math.sin(a + w) * r * k];
    for (const k of [-1, 1]) {
      s.quad(p(0, 0.1, 0), p(0.5, 1, 0), p(1, -0.9, 0), p(0.55, 0.3, k * 0.34), k > 0 ? "#6fae8c" : "#5a9a80", "#4d8f78");
    }
  }
  return s;
}

export function barn(s, w, h, d, wall, top) {
  s.box(w, h, d, wall, wall, shade(wall, 0.86), true);
  for (const z of [-d / 2 - 0.4, d / 2 + 0.4]) s.tri([-w / 2, h, z * 0.99], [w / 2, h, z * 0.99], [0, h * 1.45, z * 0.99], shade(wall, 0.9));
  for (const k of [-1, 1]) s.quad([k * (w / 2 + 0.6), h - 0.2, -d / 2 - 0.6], [k * (w / 2 + 0.6), h - 0.2, d / 2 + 0.6], [0, h * 1.48, d / 2 + 0.6], [0, h * 1.48, -d / 2 - 0.6], k > 0 ? top : shade(top, 0.85));
  for (let i = 1; i < 6; i++) s.at({ y: (h * i) / 6, z: d / 2 + 0.03 }, () => s.box(w * 0.4, 0.06, 0.04, shade(wall, 0.72)));
  return s;
}

// A low pit building with a long window facing left (-x)
export function pits(s, long, { wall = "#a9b2b3", glass = "#214a63", red = false } = {}) {
  s.at({ x: 6, z: -long / 2 }, () => {
    s.box(9, 5, long, wall, wall, shade(wall, 0.85), true);
    s.at({ x: -0.8, y: 5 }, () => s.box(13, 0.5, long + 3, shade(wall, 1.05), wall, wall, true));
    s.at({ x: 1.5, y: 5.5 }, () => s.box(7, 1.8, long * 0.7, wall, wall, wall, true));
    if (red) s.at({ z: long / 2 }, () => s.box(9.2, 5.4, 1, "#a8343c", "#a8343c", "#8c2c34", true));
  });
  s.quad([1.45, 2.6, -1], [1.45, 2.6, 1 - long], [1.45, 4.5, 1 - long], [1.45, 4.5, -1], glass);
  s.at({ x: 6, y: 2.6, z: 0.04 }, () => s.box(7, 1.9, 0.06, glass, glass, glass, true));
  for (let z = 1; z < long; z += 2.4) s.at({ x: 1.4, y: 2.5, z: -z }, () => s.box(0.12, 2.1, 0.16, "#dfe5e6", "#dfe5e6", "#dfe5e6", true));
  return s;
}

export function tower(s, floors) {
  const wall = "#8f9a9d";
  s.box(8, floors * 4 + 2, 8, wall, wall, shade(wall, 0.85), true);
  for (let i = 0; i < floors; i++) {
    s.at({ y: i * 4 + 2.4 }, () => s.box(8.2, 2.2, 8.2, "#1f4a5c", "#1f4a5c", "#17394a", true));
    s.at({ y: i * 4 + 5 }, () => s.box(10, 0.4, 10, "#aab4b6", undefined, undefined, true));
  }
  return s;
}

export function billboard(s) {
  for (const x of [-3, 3]) s.at({ x }, () => s.box(0.3, 4, 0.3, "#7d878b", undefined, undefined, true));
  s.at({ y: 4 }, () => s.box(9, 5, 0.4, "#38565e", "#38565e", "#2c464e", true));
  s.at({ y: 4.4, z: 0.24 }, () => s.box(8.4, 4.2, 0.02, "#7fb8c4", "#7fb8c4", "#3f8c56", true));
  s.at({ y: 5.4, z: 0.6, sx: 0.8, sy: 0.8, sz: 0.1, ry: 0 }, () => s.box(4, 1.2, 1, "#38b24e", "#38b24e", "#1f6b30", true));
  return s;
}

export function canopy(s) {
  for (const [x, z] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) s.at({ x, z }, () => s.box(0.2, 3, 0.2, "#d7dcd8", undefined, undefined, true));
  for (const [a, b] of [[[-5, -4], [5, -4]], [[5, -4], [5, 4]], [[5, 4], [-5, 4]], [[-5, 4], [-5, -4]]]) s.tri([a[0], 3, a[1]], [b[0], 3, b[1]], [0, 4.6, 0], "#e6ddc0");
  return s;
}

// A cup on a stand
export function trophy(s, colour = "#a9c43c") {
  const n = 12, rows = [[0.55, 0], [0.6, 0.14], [0.2, 0.3], [0.14, 0.8], [0.5, 1.05], [0.95, 1.6], [1.08, 2.4], [1, 2.42]];
  for (let i = 0; i + 1 < rows.length; i++) s.pole([0, rows[i][1], 0], [0, rows[i + 1][1], 0], rows[i][0], shade(colour, 0.8 + 0.05 * (i % 4)), rows[i + 1][0], n);
  for (const k of [-1, 1]) {
    const p = [[1, 2.2], [1.6, 2.1], [1.55, 1.5], [0.8, 1.25]];
    for (let i = 0; i < 3; i++) s.pole([k * p[i][0], p[i][1], 0], [k * p[i + 1][0], p[i + 1][1], 0], 0.11, colour, 0.11, 5);
  }
  return s;
}

// A black and white drum
export function drum(s) {
  for (let i = 0; i < 4; i++) s.pole([0, i * 0.75, 0], [0, (i + 1) * 0.75, 0], 1.05, i % 2 ? "#e6eef0" : "#40464b", 1.05, 9);
  return s;
}

// A barrier with big arrows on it, along points of [x, z]. They point back to the first.
export function chevrons(s, points, y, tall, each, light = "#a9bcc0", dark = "#574f55") {
  let k = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [x, z] = points[i], [X, Z] = points[i + 1], len = Math.hypot(X - x, Z - z);
    const n = Math.max(1, Math.round(len / each));
    for (let j = 0; j < n; j++, k++) {
      const p = (t, h) => [x + ((X - x) * (j + t)) / n, y + h * tall, z + ((Z - z) * (j + t)) / n];
      const c = k % 2 ? light : dark, bend = 0.55;
      s.quad(p(bend, 0), p(1 + bend, 0), p(1, 0.5), p(0, 0.5), c);
      s.quad(p(0, 0.5), p(1, 0.5), p(1 + bend, 1), p(bend, 1), c);
    }
  }
  return s;
}

// A short stand under a vaulted roof
export function vault(s, rand) {
  stand(s, rand, 9, { rows: 7 });
  const arc = Array.from({ length: 8 }, (_, j) => {
    const t = (j / 7) * Math.PI * 0.62;
    return [8.6 - Math.sin(t) * 1.3 * j, 5.6 + Math.sin(t) * 6];
  });
  roof(s, 9, arc, "#a9b7ba", 2, [0.6, 10.6]);
  for (const z of [0, -9]) for (let j = 0; j < 7; j++) s.tri([8.6, 5, z], [...arc[j], z], [...arc[j + 1], z], "#8f9c9f");
  return s;
}
