// Things that stand around the fair, each drawn into a Sculpt.

import { COLOURS, FACING, R } from "./kit.js";

const CLOTHS = [["#ff4f6d", "#fff0dc"], ["#2fb6c8", "#fff0dc"], ["#8a5ad8", "#ffd27a"], ["#ff8a3d", "#fff0dc"]];

// A striped round tent with its rim and roof, standing at y.
export function tent(s, x, z, r, y, cloth, tall = r * 0.75) {
  const N = 12, [a, b] = CLOTHS[cloth % CLOTHS.length];
  const ring = (i, k, h) => [x + Math.cos((i / N) * Math.PI * 2) * r * k, y + h, z + Math.sin((i / N) * Math.PI * 2) * r * k];
  const top = [x, y + tall + r * 0.95, z];
  for (let i = 0; i < N; i++) {
    const c = i % 2 ? a : b;
    s.quad(ring(i + 1, 1, tall), ring(i, 1, tall), ring(i, 1, 0), ring(i + 1, 1, 0), c);
    s.tri(ring(i + 1, 1.18, tall), ring(i, 1.18, tall), ring(i, 0.55, tall + r * 0.36), c);
    s.tri(ring(i + 1, 1.18, tall), ring(i, 0.55, tall + r * 0.36), ring(i + 1, 0.55, tall + r * 0.36), c);
    s.tri(ring(i + 1, 0.55, tall + r * 0.36), ring(i, 0.55, tall + r * 0.36), top, c);
    // the scalloped edge
    s.tri(ring(i + 1, 1.18, tall), ring(i + 0.5, 1.19, tall - r * 0.2), ring(i, 1.18, tall), i % 2 ? b : a);
  }
  s.pole(top, [x, top[1] + 1.3, z], 0.07, "#f4d58a", 0.05, 4);
  s.tri([x, top[1] + 1.3, z], [x, top[1] + 0.7, z], [x + 0.8, top[1] + 1, z - 0.8], a);
  s.tri([x + 0.8, top[1] + 1, z - 0.8], [x, top[1] + 0.7, z], [x, top[1] + 1.3, z], a);
}

// Lamps round a tent's eaves.
export function eaves(list, x, z, r, y, wake, tall = r * 0.75) {
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    list.push({ x: x + Math.cos(a) * r * 1.2, y: y + tall, z: z + Math.sin(a) * r * 1.2, colour: "#ffd58a", wake, size: 0.14 });
  }
}

// A wooden deck on posts, its boards running across.
export function deck(s, x, z, wide, deep, y, under = -3) {
  const tones = ["#8a5f6a", "#7c5263", "#946a72"];
  const n = Math.max(1, Math.round(deep / 0.9));
  for (let i = 0; i < n; i++) {
    const o = (i + 0.5) * (deep / n) - deep / 2;
    s.at({ x: x + o * R, y: y - 0.15, z: z + o * R, ry: FACING }, () => s.box(wide, 0.22, deep / n - 0.07, tones[i % 3], "#4d3150"));
  }
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      const a = (i * wide) / 2.3, b = (j * deep) / 2.3;
      s.pole([x + (a + b) * R, under, z + (b - a) * R], [x + (a + b) * R, y - 0.2, z + (b - a) * R], 0.16, "#3f2a48", 0.16, 5);
    }
  }
}

// A row of little flags hanging between two points.
export function bunting(s, a, b, sag, n) {
  const at = (k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k), a[2] + (b[2] - a[2]) * k];
  for (let i = 0; i < n; i++) {
    const p = at(i / n), q = at((i + 0.8) / n), m = at((i + 0.4) / n);
    const tip = [m[0], m[1] - 0.6, m[2]], c = COLOURS[i % COLOURS.length];
    s.tri(p, tip, q, c).tri(q, tip, p, c);
    s.pole(p, at((i + 1) / n), 0.025, "#2b1d3c", 0.025, 3);
  }
}

// A swan boat, bow towards +x.
export function swan(s) {
  const white = "#fbf3ff", shade = "#cdb8e4";
  s.at({ y: 0.25 }, () => s.prism([[-1.3, -0.75], [0.7, -0.75], [1.35, 0], [0.7, 0.75], [-1.3, 0.75], [-1.7, 0]], -0.3, 0.35, { cap: shade, high: white, low: shade, grow: 1.1 }));
  for (const z of [-0.72, 0.72]) s.tri([-1.8, 1.4, z], [-0.9, 0.55, z], [0.4, 0.55, z], white).tri([0.4, 0.55, z], [-0.9, 0.55, z], [-1.8, 1.4, z], shade);
  s.pole([0.9, 0.5, 0], [1.45, 1.35, 0], 0.2, white, 0.15, 5);
  s.pole([1.45, 1.35, 0], [1.2, 2.05, 0], 0.15, white, 0.13, 5);
  s.at({ x: 1.33, y: 2.12 }, () => s.box(0.45, 0.32, 0.3, white));
  s.tri([1.55, 2.2, -0.14], [2, 1.98, 0], [1.55, 2.2, 0.14], "#ff8a3d").tri([1.55, 2.02, 0.14], [2, 1.98, 0], [1.55, 2.02, -0.14], "#ff8a3d");
  s.at({ x: -0.25, y: 0.72 }, () => s.box(0.9, 0.16, 1.1, "#ff4f6d"));
}

// Posts with strings of lamps and flags between them, along one side of the way.
export function festoon(kit, s, from, to, across, { every = 4, tall = 3.4, foot = -0.65, flags = false, sea = false } = {}) {
  const list = [], under = [];
  let last = null;
  for (let b = from; b <= to; b += every) {
    const p = kit.beside(b, across);
    if (!kit.clear(p.x, p.z, 0.5) || kit.hides(p.x, p.z, 0.8, tall, b)) {
      last = null;
      continue;
    }
    s.pole([p.x, foot - 1.4, p.z], [p.x, tall, p.z], 0.1, "#3f2a55", 0.07, 4);
    const top = [p.x, tall, p.z];
    if (last) {
      kit.string(list, last, top, 0.8, 9, "#ffd58a", b - every);
      if (flags) bunting(s, last, top, 1.5, 9);
    }
    if (sea) under.push({ x: p.x, z: p.z, colour: "#ffb45e", long: 6, wide: 1.4, wake: b });
    last = top;
  }
  return { list, under };
}
