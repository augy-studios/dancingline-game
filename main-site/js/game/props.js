// Things that stand in the levels, each drawn into a Sculpt around its own origin.

import { mixed, shade } from "./sculpt.js";

const PLANKS = ["#c9a27c", "#b98f69", "#d6b48e", "#a98260"];
const RAIL = "#4a3a30";
const CLOTH = ["#d8cfc4", "#c9bdb0", "#e4ddd3", "#bfb3aa", "#cfc9cc"];

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

// A wooden hull, bow towards +x. `from` cuts the stern off, for a wreck.
export function hull(s, rand, { long = 18, wide = 5.6, tall = 3.4, from = -1 } = {}) {
  const N = 9, ROWS = [0, 0.4, 0.75, 1];
  const point = (i, row, side) => {
    const t = from + ((1 - from) * i) / N;
    const bow = Math.max(0, t), stern = Math.max(0, -t);
    const w = (wide / 2) * (1 - bow ** 2.6) * (1 - 0.3 * stern ** 3) * (0.3 + 0.7 * Math.sin((ROWS[row] * Math.PI) / 2));
    const lift = tall * (0.32 * bow ** 3 + 0.26 * stern ** 3);
    const keel = tall * 0.6 * bow ** 5;
    return [(t * long) / 2 + bow ** 4 * ROWS[row] * 1.6, keel + (tall + lift - keel) * ROWS[row], side * w];
  };
  for (const side of [-1, 1]) {
    for (let i = 0; i < N; i++) {
      for (let r = 0; r < 3; r++) {
        const q = [point(i, r, side), point(i + 1, r, side), point(i + 1, r + 1, side), point(i, r + 1, side)];
        s.quad(...(side > 0 ? q : q.reverse()), pick(rand, PLANKS));
      }
      s.pole(point(i, 3, side), point(i + 1, 3, side), 0.16, RAIL);
    }
  }
  const down = (p) => [p[0], p[1] - 0.7, p[2] * 0.94];
  for (let i = 0; i < N; i++) {
    s.quad(down(point(i, 3, 1)), down(point(i + 1, 3, 1)), down(point(i + 1, 3, -1)), down(point(i, 3, -1)), i % 2 ? "#dcb98f" : "#cfa97f");
  }
  for (let r = 0; r < 3; r++) s.quad(point(0, r, -1), point(0, r, 1), point(0, r + 1, 1), point(0, r + 1, -1), pick(rand, PLANKS));
  return s;
}

// A patchwork sail between four corners, bellied out to one side.
function sail(s, rand, a, b, c, d, belly = 1.2) {
  const N = 5, M = 6;
  const p = (i, j) => {
    const u = i / N, w = j / M;
    const out = Math.sin(u * Math.PI) * Math.sin(w * Math.PI) * belly;
    return [0, 1, 2].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - w) + (d[k] * (1 - u) + c[k] * u) * w + (k === 2 ? out : 0));
  };
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
      const colour = pick(rand, CLOTH);
      s.quad(...q, colour);
      s.quad(...q.reverse(), shade(colour, 0.86));
    }
  }
}

export function ship(s, rand) {
  hull(s, rand);
  s.pole([1, 2, 0], [1.6, 21, 0], 0.32, RAIL, 0.18);
  s.pole([8, 4, 0], [14, 6.6, 0], 0.18, RAIL, 0.1);
  s.pole([1, 5.2, 0], [-8.6, 5.8, 0], 0.16, RAIL);
  s.pole([1.4, 15.4, 0], [-5.4, 17.8, 0], 0.13, RAIL);
  sail(s, rand, [0.8, 5.6, 0], [-8.2, 6.1, 0], [-5.2, 17.3, 0], [1.2, 15, 0]);
  sail(s, rand, [13.2, 6.6, 0], [2.4, 5.6, 0], [1.9, 18, 0], [2.1, 18.3, 0], 0.8);
  for (const [x, z] of [[-1, 2.6], [1, 2.7], [3, 2.6], [-1, -2.6], [1, -2.7], [3, -2.6]]) s.pole([x, 3.6, z], [1.5, 16, 0], 0.045, "#f3efe8", 0.045, 3);
  s.pole([14, 6.6, 0], [1.6, 20.6, 0], 0.045, "#f3efe8", 0.045, 3);
  s.at({ x: -3, y: 3.2, z: 0.4 }, () => s.box(1, 0.9, 1, "#3aa6d8", "#2a8abb"));
  s.at({ x: 4.6, y: 3.1 }, () => s.box(2, 0.7, 1.6, "#a98260", "#8f6c4e"));
  return s;
}

// The same hull hung under a balloon.
export function airship(s, rand) {
  hull(s, rand, { long: 19, wide: 5.4, tall: 3.2 });
  s.at({ y: 18 }, () => s.rock(rand, 27, 12, 15, "#96887a", { rough: 0.12, low: "#665448" }));
  // Two masts, one of them dark with white bands
  s.pole([-3, 2.4, 0], [-2.4, 14, 0], 0.42, RAIL);
  s.pole([5, 2.6, 0], [6, 14, 0], 0.3, RAIL);
  for (const y of [7, 11]) s.pole([-3 + (y - 2.4) * 0.044, y, 0], [-2.93 + (y - 2.4) * 0.044, y + 1.4, 0], 0.46, "#e8e2d8");
  for (let i = 0; i < 9; i++) {
    const x = -8.4 + i * 2.1;
    for (const side of [-1, 1]) s.pole([x * 0.86, 3.2, side * 2], [x * 1.12, 14.6, side * 5], 0.07, "#d9d2c6", 0.07, 3);
  }
  // Slack cables hanging in loops
  for (const [from, to, sag] of [[-9, -2, 6], [-4, 5, 8], [2, 9, 5]]) {
    for (const z of [-4.6, 4.6]) {
      const at = (k) => [from + (to - from) * k, 13.5 - sag * 4 * k * (1 - k), z];
      for (let i = 0; i < 6; i++) s.pole(at(i / 6), at((i + 1) / 6), 0.07, "#cfc6b6", 0.07, 3);
    }
  }
  // Propeller under the stern
  s.tri([-7.6, 1.4, 0], [-10, -0.6, 0], [-7.6, -0.4, 0], RAIL).tri([-7.6, 1.4, 0], [-7.6, -0.4, 0], [-10, -0.6, 0], RAIL);
  for (const a of [0.4, 2, 3.5, 5.1]) s.pole([-10, -0.5, 0], [-10, -0.5 + Math.sin(a) * 1.7, Math.cos(a) * 1.7], 0.16, "#b9a58c", 0.28, 4);
  return s;
}

export function wreck(s, rand) {
  hull(s, rand, { from: -0.15, long: 20, wide: 7, tall: 4.4 });
  for (let i = 0; i < 7; i++) {
    const z = -3 + i;
    s.pole([-1.2, 1 + rand() * 2, z], [-3.4 - rand() * 2, 3 + rand() * 2.6, z * 1.15], 0.22, pick(rand, PLANKS), 0.08, 4);
  }
  return s;
}

// Without its legs, so those can walk.
export function bearBody(s, rand) {
  const fur = "#ffffff", low = "#c3c9cc";
  s.at({ y: 2.05 }, () => s.rock(rand, 5, 2.5, 2.4, fur, { rough: 0.14, low }));
  s.at({ x: -1.3, y: 2.2 }, () => s.rock(rand, 2.7, 2.5, 2.5, fur, { rough: 0.14, low }));
  s.at({ x: 2.5, y: 1.95, rz: -0.35 }, () => s.rock(rand, 2.2, 1.5, 1.4, fur, { rough: 0.12, low }));
  s.at({ x: 3.5, y: 1.6, rz: -0.3 }, () => s.rock(rand, 1.5, 1.1, 1.1, fur, { rough: 0.12, low }));
  s.at({ x: 4.2, y: 1.35 }, () => s.rock(rand, 0.9, 0.6, 0.6, "#dfe4e6", { rough: 0.1, low }));
  s.at({ x: 4.62, y: 1.42 }, () => s.box(0.16, 0.2, 0.24, "#3b4247"));
  for (const z of [-0.42, 0.42]) s.at({ x: 3.1, y: 2.2, z }, () => s.rock(rand, 0.36, 0.44, 0.3, fur, { low }));
  return s;
}
export const bearLeg = (s) => s.at({ y: -0.75 }, () => s.box(0.78, 1.6, 0.7, "#eef2f3", "#e3e8ea", "#b9c0c4"));

export function cactus(s, rand, tall = 6, green = null) {
  const lit = green ?? "#b4b73c", low = green ? shade(green, 0.5) : "#5c6a26";
  const stem = (a, b, r) => {
    s.pole(a, b, r, mixed(lit, low, 0.55), r * 0.94, 6);
    s.at({ x: b[0], y: b[1], z: b[2] }, () => s.rock(rand, r * 1.95, r * 1.8, r * 1.95, green ?? "#c8cc48", { rough: 0.08, low: lit }));
  };
  stem([0, -0.5, 0], [0, tall, 0], 0.62);
  const turn = rand() * 6.28;
  for (const [k, h, up] of [[1, 0.38, 0.34], [-1, 0.52, 0.3]]) {
    const x = Math.cos(turn) * k, z = Math.sin(turn) * k, y = tall * h;
    s.pole([0, y - 0.3, 0], [x * 1.6, y, z * 1.6], 0.4, mixed(lit, low, 0.7), 0.42, 6);
    stem([x * 1.6, y - 0.1, z * 1.6], [x * 1.75, y + tall * up, z * 1.75], 0.42);
  }
  return s;
}

const STONE = "#dccaa4", STONE_LOW = "#9c8662";

// A doorway standing across a path that runs along x.
export function doorway(s, gap = 5.4) {
  const deep = 2.2, tall = 6.4, side = 3.6;
  for (const k of [-1, 1]) s.at({ z: k * (gap / 2 + side / 2) }, () => s.box(deep, tall, side, STONE, "#c9b48c", STONE_LOW, true));
  s.at({ y: tall - 1.5 }, () => s.box(deep, 1.5, gap + 0.1, STONE, "#c9b48c", STONE_LOW, true));
  s.at({ y: tall }, () => s.box(deep + 0.7, 0.7, gap + side * 2 + 0.7, STONE, "#cdb890", STONE_LOW, true));
  for (const z of [-1.1, 1.1]) s.pole([0, 0, z * 1.95], [0, tall - 1.4, z * 1.95], 0.16, "#5b4a38");
  return s;
}

export function stump(s, rand) {
  s.box(3, 0.8, 3, STONE, "#c4af88", STONE_LOW, true);
  s.at({ y: 0.8, ry: 0.4 }, () => s.box(2.1, 0.8, 2.1, STONE, "#c4af88", STONE_LOW, true));
  s.at({ y: 2.3 }, () => s.rock(rand, 1.9, 2, 1.9, STONE, { rough: 0.16, low: STONE_LOW }));
  return s;
}

// A fallen pillar with a post across it.
export function rubble(s, rand) {
  s.at({ y: 0.5, rz: 0.12 }, () => s.box(5.6, 1.4, 2.2, STONE, "#bda780", STONE_LOW));
  s.at({ x: 3, y: 0.9, ry: 0.5, rz: -0.3 }, () => s.box(2, 1.5, 1.9, STONE, "#bda780", STONE_LOW));
  s.pole([-2.4, 1.4, 0.3], [2, 1.9, -0.2], 0.17, "#51453a");
  s.pole([-0.6, 1.6, -1], [0, 1.7, 1.2], 0.17, "#51453a");
  return s;
}

export function teddy(s, rand) {
  const fur = "#e2d3b6", low = "#a98f6b";
  const ball = (x, y, z, w, h, d, c = fur) => s.at({ x, y, z }, () => s.rock(rand, w, h, d, c, { rough: 0.05, low, detail: 1 }));
  ball(0, 1, 0, 1.6, 1.9, 1.5);
  ball(0.1, 2.35, 0, 1.4, 1.3, 1.4);
  ball(0.75, 2.2, 0, 0.6, 0.5, 0.6, "#f4ead6");
  for (const z of [-0.55, 0.55]) {
    ball(0, 2.95, z, 0.5, 0.5, 0.45);
    ball(0.85, 0.4, z * 1.1, 1.1, 0.6, 0.6);
    ball(0.45, 1.35, z * 1.6, 0.5, 1, 0.5);
    s.at({ x: 0.72, y: 2.5, z: z * 0.55 }, () => s.box(0.14, 0.16, 0.14, "#2d2620"));
  }
  s.at({ x: 0.7, y: 1.72 }, () => s.box(0.3, 0.45, 0.9, "#d8322c", "#a82420"));
  return s;
}

export function balloon(s, rand, colour = "#ff6c43", rope = 6) {
  s.at({ y: rope + 1.1 }, () => s.rock(rand, 1.9, 2.3, 1.9, colour, { rough: 0.02, low: shade(colour, 0.7), detail: 2 }));
  s.pole([0, 0, 0], [0, rope, 0], 0.035, "#fff6e6", 0.035, 3);
  return s;
}

export function daisy(s) {
  const N = 11;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const p = (r, o, y) => [Math.cos(a + o) * r, y, Math.sin(a + o) * r];
    s.quad(p(0.2, -0.2, 0.1), p(0.2, 0.2, 0.1), p(0.86, 0.2, 0.16), p(0.86, -0.2, 0.16), "#f4f4ee", "#ffffff");
    s.tri(p(0.86, -0.2, 0.16), p(0.86, 0.2, 0.16), p(1.05, 0, 0.12), "#ffffff");
  }
  for (let i = 0; i < 8; i++) {
    const p = (k) => [Math.cos((k / 8) * 6.2832) * 0.3, 0.2, Math.sin((k / 8) * 6.2832) * 0.3];
    s.tri(p(i + 1), p(i), [0, 0.34, 0], "#f2a63c", "#f2a63c", "#f8c05c");
  }
  return s;
}

// A rope bridge: separate dark planks with open gaps, thin pale rails on short posts.
// It runs along +x with the planks' tops at 0, and dips by `sag` in the middle.
export function ladder(s, long, wide = 3.2, { sag = 0, drop = 0, plank = "#6e5b4f", rail = "#efe9dd" } = {}) {
  const y = (x) => (drop * x) / long - sag * 4 * (x / long) * (1 - x / long);
  const n = Math.round(long / 1.7), step = long / n, half = wide / 2;
  for (let i = 0; i < n; i++) {
    const a = i * step + 0.2, b = (i + 1) * step - 0.2, z = half * 0.96;
    s.quad([a, y(a), -z], [a, y(a), z], [b, y(b), z], [b, y(b), -z], plank);
    s.quad([a, y(a), z], [a, y(a) - 0.18, z], [b, y(b) - 0.18, z], [b, y(b), z], "#4a3c34");
    s.quad([b, y(b), -z], [b, y(b) - 0.18, -z], [a, y(a) - 0.18, -z], [a, y(a), -z], "#4a3c34");
    s.quad([a, y(a), -z], [a, y(a) - 0.18, -z], [a, y(a) - 0.18, z], [a, y(a), z], "#4a3c34");
  }
  const spans = Math.max(1, Math.round(long / 3.4)), run = long / spans;
  for (let i = 0; i < spans; i++) {
    const a = i * run, b = a + run;
    for (const z of [-half, half]) {
      s.pole([a, y(a) + 0.32, z], [b, y(b) + 0.32, z], 0.08, rail, 0.08, 3);
      s.pole([a, y(a) - 0.2, z], [a, y(a) + 0.36, z], 0.08, "#4a3c34", 0.08, 3);
    }
  }
  return s;
}

// A floating island: a grassy top over hanging rock.
export function island(s, rand, wide, deep, grass = "#c9ec78", stone = "#8d9793", low = "#c9b0a4") {
  const n = 9;
  const poly = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, r = (wide / 2) * (0.78 + rand() * 0.3);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const under = poly.map(([x, z]) => [x * (0.6 + rand() * 0.3), z * (0.6 + rand() * 0.3)]);
  s.prism(poly, -0.5, 0, { cap: grass, high: "#a9c95e" });
  poly.forEach((p, i) => {
    const j = (i + 1) % n, y = -deep * (0.4 + (i % 3) * 0.07), y2 = -deep * (0.4 + (j % 3) * 0.07);
    s.quad([poly[j][0], -0.5, poly[j][1]], [p[0], -0.5, p[1]], [under[i][0], y, under[i][1]], [under[j][0], y2, under[j][1]], stone, mixed(stone, low, 0.4));
    s.tri([under[j][0], y2, under[j][1]], [under[i][0], y, under[i][1]], [0, -deep, 0], mixed(stone, low, 0.4), mixed(stone, low, 0.4), low);
  });
  return s;
}
