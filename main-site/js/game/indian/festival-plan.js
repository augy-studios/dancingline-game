// Where the solid things of the stepwell and the palace gardens stand, so the scenery
// and the grounds agree. `spot(beat)` is the line's place, beats counted from the first
// corner. `a` is to screen left and `t` up the screen. No three.js in this file.

import { mulberry32 } from "../level.js";

const R = Math.SQRT1_2;
// How far to screen left the path has moved from where the scenery was measured, at places [up the screen, by]
const DRIFT = [[20, 0], [40, -3], [50, -0.5], [62, -1], [75, -4], [85, -6.2], [105, -5], [125, -4], [140, -3], [155, -1.5],
  [250, -1], [330, -2.5], [345, -1.5], [590, -1.5], [600, -6], [615, -12.6], [640, -16], [670, -16], [685, -14.6], [755, -14.6],
  [775, -11], [815, -11], [828, -8.5], [870, -9], [905, -12.5], [965, -12.5], [985, -7], [1000, -11], [1020, -10], [1045, -6],
  [1055, -5], [1100, -5], [1115, -8.2], [1165, -8.2], [1185, -3], [1200, -1.8], [1300, -2.5], [1330, -3.4], [1400, -1.9]];
export function drift(u) {
  const i = DRIFT.findIndex(([x]) => x > u);
  if (i < 1) return DRIFT.at(i ? -1 : 0)[1];
  const [x0, y0] = DRIFT[i - 1], [x1, y1] = DRIFT[i];
  return y0 + ((y1 - y0) * (u - x0)) / (x1 - x0);
}
// A world x and z moved over with the path
export const slide = (x, z) => {
  const d = drift((x + z) * R) * R;
  return [x + d, z - d];
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const MID = -126.7 + drift(1438); // the way into the palace
export const START = 1196, FRONT = 1408, DOOR = 1438;
export const at = (a, t) => [(a + t) * R, (t - a) * R];
// The rim of a long wall at `t`
function rim(list, t) {
  let i = 0;
  while (i + 2 < list.length && list[i + 1][0] < t) i++;
  const [t0, a0] = list[i], [t1, a1] = list[i + 1];
  return a0 + (a1 - a0) * clamp01((t - t0) / (t1 - t0));
}

// Blocks beside the gap: [from t, to t, inner a, outer a, top, lean]
const WALLS_AT = [
  [978, 1000, -68, -35, -3, 8], [1008, 1031, -76, -38, 1.5, 7], [1036, 1066, -91, -52, 5, 6], [1072, 1093, -101, -68, 0.2, 8],
  [1098, 1117, -106, -76, 0.2, 9], [979, 1001, -98, -122, 0.2, 5], [1010, 1027, -103, -130, 0.2, 6], [1036, 1061, -122, -150, 0.2, 7],
  [1065, 1079, -124, -150, -1, 6], [1085, 1107, -148, -176, 0.2, 9],
];
export const BLOCKS = WALLS_AT.map(([t0, t1, inner, outer, ...rest]) => {
  const d = drift((t0 + t1) / 2);
  return [t0, t1, inner + d, outer + d, ...rest];
});
// The long walls of the last stretch: [t, a at the rim]
export const LEFT = [[1121, -101], [1140, -102], [1160, -103], [1178, -104], [1194, -106]].map(([t, a]) => [t, a + drift(t)]);
export const RIGHT = [[1112, -156], [1140, -155], [1160, -153], [1178, -151], [1194, -149]].map(([t, a]) => [t, a + drift(t)]);
// Lamp towers of the garden: [t, a]
export const TOWERS = [
  [1205, -117], [1216, -112], [1233, -109], [1260, -114], [1271, -121], [1281, -117], [1295, -124], [1304, -122], [1314, -131],
  [1221, -133], [1233, -134], [1245, -139], [1266, -139], [1282, -141], [1296, -150], [1306, -153], [1318, -154],
].map(([t, a]) => [t, a + drift(t)]);

// Where the path is by distance along the diagonal, and the beat the line gets there
export function road(spot) {
  const way = [];
  for (let b = 145; b <= 221.5; b += 0.02) {
    const p = spot(b), t = (p.x + p.z) * R;
    if (!way.length || t > way.at(-1)[0]) way.push([t, (p.x - p.z) * R, b]);
  }
  way.push([1520, MID, 236]);
  const read = (key, col, out) => (v) => {
    let lo = 0, hi = way.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (way[m][key] > v) hi = m;
      else lo = m;
    }
    const k = clamp01((v - way[lo][key]) / (way[hi][key] - way[lo][key] || 1));
    return way[lo][out ?? col] + (way[hi][out ?? col] - way[lo][out ?? col]) * k;
  };
  const pathA = read(0, 1), beatAt = read(0, 2), tAt = read(2, 0);
  // The middle of the zigzag around a place
  const smoothA = (t, wide = 10) => [-1, -0.6, -0.2, 0.2, 0.6, 1].reduce((n, k) => n + pathA(t + k * wide), 0) / 6;
  return { pathA, beatAt, tAt, smoothA };
}

// The garden's channel: its two banks, each in long straight runs at half a right angle
export function banks(spot) {
  const { pathA } = road(spot);
  const window = (t, take) => take(...[-2.6, -1.3, 0, 1.3, 2.6].map((d) => pathA(t + d)));
  const ease = (t, a, b) => { const k = clamp01((t - a) / (b - a)); return k * k * (3 - 2 * k); };
  const lo = (t) => window(t, Math.min) - 2.6;
  const hi = (t) => window(t, Math.max) + 5.7 - 2.6 * ease(t, 1370, 1395);
  const SWING = 2.4;
  const bank = (target) => {
    const knots = [[START, target(START)]];
    let v = target(START), lean = 1;
    for (let t = START + 0.5; t < FRONT; t += 0.5) {
      v += lean * 0.5;
      if ((v - target(t)) * lean >= SWING) {
        knots.push([t, v]);
        lean = -lean;
      }
    }
    const [last, from] = knots.at(-1);
    knots.push([FRONT, from + lean * (FRONT - last)]);
    return knots;
  };
  const along = (knots) => (t) => {
    let i = 0;
    while (i + 2 < knots.length && knots[i + 1][0] < t) i++;
    const [a, va] = knots[i], [b, vb] = knots[i + 1];
    return va + (vb - va) * clamp01((t - a) / (b - a || 1));
  };
  const lines = [bank((t) => lo(t) - SWING + 0.6), bank((t) => hi(t) + SWING - 0.6)];
  const [near, far] = lines.map(along);
  const ts = [START];
  for (const t of [...lines.flat().map(([t]) => t), FRONT].sort((a, b) => a - b)) {
    while (t - ts.at(-1) > 6) ts.push(ts.at(-1) + 5);
    if (t - ts.at(-1) > 0.01) ts.push(t);
  }
  return { near, far, ts };
}

// Stair treads that slide out from the walls to under the path: { t, a, y, side, out }
export function treads(spot) {
  const { pathA, beatAt } = road(spot);
  const out = [];
  [[1126, 1], [1141, -1], [1156, 1], [1171, -1]].forEach(([t, side]) => {
    const edge = rim(side > 0 ? LEFT : RIGHT, t);
    for (let i = 0; i < 9; i++) {
      const a = edge - side * (1.4 + i * 2.8);
      out.push({ t, a, y: -1.8 - i * 0.42, side, out: beatAt(t) - 5 + i * 0.22 });
      if ((a - pathA(t)) * side < 0) break;
    }
  });
  return out;
}

// Peacocks on the stepwell's edges: { t, a, y, side, beat }
export function peacocks(spot) {
  const { beatAt, pathA } = road(spot);
  const list = [];
  const add = (t, a, y, side) => {
    const clear = [-6, -3, 0, 3, 6].every((d) => Math.abs(pathA(t + d) - a) > 6);
    if (clear) list.push({ t, a, y, side, beat: beatAt(t) });
  };
  for (const i of [1, 2, 3, 4, 6, 7, 9]) {
    const [t0, t1, inner, outer, top] = BLOCKS[i], side = outer > inner ? 1 : -1;
    add(t0 + (t1 - t0) * 0.45, inner + side * 4, top, side);
  }
  for (const [t, side] of [[1134, -1], [1149, 1], [1164, -1], [1180, 1]]) add(t, rim(side > 0 ? LEFT : RIGHT, t) + side * 1.8, 0.2, side);
  return list;
}

// The gardens: elephants, fountains and trees, none in the channel or in one another
export function gardenPlan(spot) {
  const { pathA, beatAt } = road(spot);
  const { near, far } = banks(spot);
  const rand = mulberry32(8080);
  const pick = (a, b) => a + rand() * (b - a);
  const clearOfTowers = (t, a, by) => TOWERS.every(([x, y]) => Math.hypot(x - t, y - a) > by);
  const elephants = [];
  [[1232, 1], [1254, -1], [1284, 1], [1310, -1], [1338, 1], [1362, -1]].forEach(([t0, side]) => {
    // the first place near there with room
    for (let k = 0; k < 40; k++) {
      const t = t0 + (k % 8) * 1.5, out = 5.5 + Math.floor(k / 8) * 1.5;
      const a = side > 0 ? far(t) + out : near(t) - out;
      if (!clearOfTowers(t, a, 6)) continue;
      elephants.push({ t, a, side, beat: beatAt(t) });
      return;
    }
  });
  const fountains = [];
  for (let t = 1210, i = 0; t < FRONT - 8; t += 8.5, i++) {
    const side = i % 2 ? -1 : 1, a = side > 0 ? far(t) + 2.1 : near(t) - 2.1;
    if (clearOfTowers(t, a, 3.6)) fountains.push({ t, a, side, beat: beatAt(t), i });
  }
  const trees = [];
  const clear = (t, a) => t < FRONT - 2 && (a < near(t) - 5 || a > far(t) + 5) && clearOfTowers(t, a, 4.5)
    && elephants.every((e) => Math.hypot(e.t - t, (e.a + e.side * 3 - a) * 0.7) > 6.5)
    && fountains.every((f) => Math.hypot(f.t - t, f.a - a) > 3.5)
    && trees.every((o) => Math.hypot(o.t - t, o.a - a) > 4);
  for (let t = 1232; t < FRONT - 3; t += 4) {
    for (const side of [-1, 1]) {
      const a = pathA(t) + side * pick(11, 38);
      const cypress = rand() < 0.38;
      const h = cypress ? pick(7.5, 10.5) : pick(4.8, 6.8), r = pick(1.3, 1.7);
      if (clear(t, a)) trees.push({ t, a, cypress, h, r, turn: pick(0, 6) });
    }
  }
  return { elephants, fountains, trees };
}
