// The ground beside a path, and everything solid that stands on it. No drawing here:
// the rules use this to see what the line hits, and the scenery draws the same shapes.

import { bearSheet, BEARS, BEAR_TOP, separate } from "./journey/shapes-ice.js";
import { DIRS, EXIT, mulberry32, pointAt } from "./level.js";
import { beforeCar } from "../made/solid.js";

const R = Math.SQRT1_2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => v * v * (3 - 2 * v);
const tidy = (v) => Math.round(v * 1000) / 1000;

/* Pieces of ground */

export const area = (p) => p.reduce((t, [x, z], i) => {
  const [X, Z] = p[(i + 1) % p.length];
  return t + (x * Z - X * z) / 2;
}, 0);

// The part of a convex outline on the near side of a line.
export function clip(poly, nx, nz, d) {
  const out = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const da = a[0] * nx + a[1] * nz - d, db = b[0] * nx + b[1] * nz - d;
    if (da <= 0) out.push(a);
    if (da * db < 0) {
      const k = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
  });
  return out;
}

export function shrink(poly, by) {
  const way = Math.sign(area(poly));
  let out = poly;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    const nx = (dz / len) * way, nz = (-dx / len) * way;
    out = clip(out, nx, nz, a[0] * nx + a[1] * nz - by);
  });
  return out;
}

// Places beside the path. `first` is the beat of the first corner.
// `low` is the first beat it goes back to. Before the level's start it carries on straight back.
export function around(level, first, low = 0) {
  const spot = (beat) => {
    const b = Math.max(low, beat + first), p = pointAt(level, Math.max(level.start, b)), back = Math.max(0, level.start - b) * level.upb * 0.5;
    return back ? { ...p, x: p.x - back, z: p.z - back } : p;
  };
  // The middle of the zigzag, so things keep clear of all of it.
  const centre = (beat) => {
    const p = [-2, -1, 0, 1, 2].map((o) => spot(beat + o));
    return { x: p.reduce((t, a) => t + a.x, 0) / 5, z: p.reduce((t, a) => t + a.z, 0) / 5 };
  };
  // `across` is positive to the left on screen, `ahead` is up the screen.
  const beside = (beat, across, ahead = 0) => {
    const p = centre(beat);
    return { x: p.x + (ahead + across) * R, z: p.z + (ahead - across) * R };
  };
  return { spot, centre, beside };
}

// Splits the ground from one beat to another into pieces that leave the path free.
// Each has its outline, its middle, the beat it is beside and how far `across` it is.
export function pieces(level, { first, from, to, size, reach, gap, rand, bank = 0 }) {
  const { centre } = around(level, first);
  const line = [];
  for (let b = from; b <= to; b += 0.5) line.push({ b, ...centre(b) });
  const near = (x, z) => {
    let best = null, far = Infinity;
    for (const p of line) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < far) [best, far] = [p, d];
    }
    return { beat: best.b, across: (x - best.x - z + best.z) * R, ahead: (x - best.x + z - best.z) * R, far };
  };
  const xs = line.map((p) => p.x), zs = line.map((p) => p.z);
  const seeds = [];
  for (let x = Math.min(...xs) - reach; x < Math.max(...xs) + reach; x += size) {
    for (let z = Math.min(...zs) - reach; z < Math.max(...zs) + reach; z += size) {
      const p = [x + rand() * size * 0.85, z + rand() * size * 0.85];
      const info = near(...p);
      if (info.far < reach + size * 2) seeds.push({ p, info });
    }
  }
  const out = [];
  for (const { p, info } of seeds) {
    if (info.far > reach) continue;
    const s = size * 1.5;
    let poly = [[p[0] - s, p[1] - s], [p[0] + s, p[1] - s], [p[0] + s, p[1] + s], [p[0] - s, p[1] + s]];
    for (const { p: o } of seeds) {
      const dx = o[0] - p[0], dz = o[1] - p[1], d = Math.hypot(dx, dz);
      if (d < 0.01 || d > size * 4) continue;
      poly = clip(poly, dx / d, dz / d, ((o[0] ** 2 + o[1] ** 2 - p[0] ** 2 - p[1] ** 2) / 2) / d);
    }
    poly = cutClear(level, poly, bank);
    if (poly.length < 3) continue;
    if (gap) poly = shrink(poly, gap / 2);
    if (poly.length < 3 || Math.abs(area(poly)) < size * size * 0.06) continue;
    const mid = poly.reduce((t, c) => [t[0] + c[0] / poly.length, t[1] + c[1] / poly.length], [0, 0]);
    out.push({ poly, x: mid[0], z: mid[1], ...near(...mid), size: Math.abs(area(poly)) });
  }
  return out;
}

// An outline with everything the rules need: how high it stands and in which beats it's there.
function solid(kind, poly, from, to, more = {}) {
  const outline = poly.map(([x, z]) => [tidy(x), tidy(z)]);
  const xs = outline.map((p) => p[0]), zs = outline.map((p) => p[1]);
  return {
    kind, from, to, top: 1, ...more, poly: outline, way: Math.sign(area(outline)),
    x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs),
  };
}

export function inside(s, x, z) {
  if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) return false;
  return s.poly.every(([ax, az], i) => {
    const [bx, bz] = s.poly[(i + 1) % s.poly.length];
    return ((bx - ax) * (z - az) - (bz - az) * (x - ax)) * s.way >= 0;
  });
}

// Outlines beside the path as [across, ahead]: the floes of the ice, then those out on the open sea.
const FLOES = [
  [[12, -2.5], [-12, -2.5], [-12, -30], [12, -30]],
  [[18, -25], [18, 8], [6, 8], [0, 2.5], [-3, -25]],
  [[-4, 0.5], [-13, 5], [-20, 1], [-24, -22], [-8, -22]],
  [[-30.5, 28.5], [-35, 28], [-35, 23], [-26, 23], [-26.5, 24.5]],
  [[-26, 22.5], [-32, 22.5], [-31.5, 18], [-28, 15], [-21.5, 16], [-22.5, 18.5]],
  [[-33.5, 31.5], [-38.5, 35.5], [-44, 35.5], [-41.5, 28.5], [-37.5, 27.5]],
  [[-31, 30.5], [-33, 30.5], [-35, 28], [-31, 28]],
  [[-21, 19.5], [-20, 15], [-19, 12], [-16.5, 12], [-16, 14.5]],
  [[-8.5, 8.5], [-11.5, 10], [-11.5, 6.5], [-8.5, 7]],
  [[-2.5, 27.5], [-13.5, 30], [-23.5, 29.5], [-23.5, 26.5], [-15, 19.5], [-9.5, 19.5]],
  [[2.5, 14.5], [-6.5, 18], [-13.5, 18], [-13.5, 17], [-8, 10.5], [0.5, 10]],
  [[-1.5, 23], [-5, 22.5], [-8.5, 19.5], [-2.5, 18]],
  [[6.5, 18], [3, 14.5], [4, 11.5], [6.5, 15]],
  [[7, 9], [-3.5, 9.5], [0.5, 4.5], [-0.5, 0], [7, 0]],
  [[-31, 71], [-44, 74], [-40, 63.5], [-37, 64.5]],
  [[-33.5, 56.5], [-39.5, 62.5], [-46.5, 53], [-44.5, 47.5], [-38.5, 45.5], [-36.5, 52.5]],
  [[-24.5, 55], [-27, 57.5], [-33.5, 51], [-29, 47], [-25, 48]],
  [[-23, 60.5], [-30.5, 60], [-28, 57], [-24.5, 57], [-23, 58.5]],
  [[-33.5, 44.5], [-37, 46.5], [-45, 40.5], [-43.5, 39], [-36.5, 39]],
  [[-13.5, 76], [-20.5, 76.5], [-31.5, 65], [-28, 61], [-23.5, 61.5], [-22.5, 65]],
  [[-9.5, 78], [-14, 79.5], [-16.5, 77], [-10, 76.5]],
  [[-17.5, 82.5], [-23.5, 83], [-35, 77.5], [-30.5, 76.5], [-25, 76.5], [-21.5, 79.5]],
  [[-28, 73.5], [-30.5, 76.5], [-41.5, 74], [-30, 72]],
  [[-13, 86.5], [-22.5, 87], [-27.5, 85], [-27.5, 83.5], [-19.5, 85], [-14.5, 85]],
  [[2.5, 110], [-8, 113.5], [-14.5, 107], [-10, 102.5], [-2.5, 103]],
  [[1.5, 94.5], [-2, 97.5], [-7.5, 99.5], [-7.5, 98.5], [-1.5, 90.5], [0, 91]],
  [[-1.5, 90], [-4.5, 94], [-10, 98], [-14.5, 93], [-9.5, 88], [-2.5, 86.5]],
  [[-13.5, 88.5], [-18, 92.5], [-26.5, 90], [-27.5, 84], [-20, 85.5], [-16.5, 86]],
  [[-14.5, 100.5], [-20, 105.5], [-22.5, 98], [-24, 92.5], [-19.5, 93]],
  [[-15.5, 114], [-17.5, 116], [-26, 113.5], [-25, 105.5], [-20, 106.5]],
  [[-19.5, 116.5], [-25, 122.5], [-33, 122], [-31.5, 115.5], [-27.5, 113]],
  [[-2, 130], [-8, 130], [-11, 122.5], [-8, 121], [-8, 118.5], [-5, 118]],
  [[-5.5, 113.5], [-8, 118.5], [-10.5, 120.5], [-14.5, 121], [-10.5, 114]],
  [[6, 130], [-1, 130], [-4.5, 116.5], [-4.5, 113], [0, 113], [5.5, 119.5]],
  [[-11.5, 130], [-20, 130], [-22, 127], [-16.5, 125.5], [-13.5, 127]],
  [[2.5, 99.5], [-4.5, 101], [-7.5, 99], [-1.5, 97.5]],
  [[-6, 137], [-16.5, 139], [-25.5, 144.5], [-32.5, 141], [-22.5, 132]],
  [[-22, 155], [-30.5, 155], [-33.5, 152], [-27, 148.5], [-25.5, 145.5], [-24, 152]],
  [[-26.5, 161.5], [-35.5, 161.5], [-31, 157], [-27.5, 156.5]],
  [[-24.5, 170], [-29, 170], [-33.5, 164.5], [-31, 161.5], [-25, 161.5]],
  [[-33, 156], [-38, 161], [-45, 161.5], [-38.5, 149.5], [-36.5, 151.5]],
  [[-30.5, 144], [-36.5, 149], [-38.5, 148.5], [-39, 138], [-36.5, 138.5]],
  [[-26.5, 123], [-32.5, 132.5], [-39.5, 133], [-42, 123]],
  [[-37, 168.5], [-38.5, 170], [-49, 166], [-45, 161.5], [-38, 161.5]],
  [[-11, 170], [-23.5, 170], [-24.5, 156.5], [-21, 156], [-25.5, 145.5], [-17.5, 145]],
  [[-3, 135.5], [-11.5, 130.5], [-16.5, 120.5], [-3, 120]],
  [[-24.5, 170], [-27.5, 171], [-33.5, 164.5], [-32.5, 161.5], [-25, 161.5]],
  [[-30.5, 172.5], [-32.5, 174], [-36.5, 169.5], [-34.5, 167.5]],
  [[-35, 167], [-37.5, 169], [-49, 165.5], [-44.5, 160.5], [-36.5, 163]],
  [[-33.5, 179.5], [-37, 183.5], [-37.5, 174.5], [-35.5, 175.5]],
  [[-12.5, 197.5], [-30, 200], [-29.5, 193], [-34.5, 191.5], [-27.5, 178], [-7.5, 168.5]],
  [[-31, 203.5], [-36, 206], [-40, 202.5], [-38.5, 200.5], [-40.5, 199], [-35, 191.5], [-30.5, 193]],
  [[-37, 189.5], [-44, 197], [-49, 197], [-48, 189.5], [-42.5, 186.5], [-40, 186.5]],
  [[-31.5, 203.5], [-36, 206], [-39, 203], [-38.5, 200.5], [-40, 199.5], [-39, 197.5], [-31.5, 199.5]],
  [[-35, 220], [-39, 223.5], [-56, 204.5], [-48.5, 202.5], [-37.5, 211.5]],
  [[-4.5, 214.5], [-33, 214.5], [-33.5, 211.5], [-31.5, 209.5], [-17.5, 203], [-4.5, 207]],
  [[-31, 204.5], [-36, 206], [-43, 200], [-31.5, 200]],
];
const DRIFT = [
  [[-17.5, 256], [-25, 260], [-31, 256], [-31.5, 253.5], [-28, 246], [-21.5, 247]],
  [[-43, 256], [-54.5, 254], [-54.5, 245], [-49, 240], [-39, 240], [-35, 246], [-35.5, 247.5]],
  [[-16, 270.5], [-24, 271.5], [-26, 264], [-21, 258.5], [-18, 264]],
  [[-28.5, 267.5], [-33, 268.5], [-34, 259], [-29.5, 259]],
  [[3.5, 291], [1, 296], [-5, 297.5], [-7.5, 293], [-6.5, 290], [-2.5, 287.5], [2.5, 289]],
  [[1, 305], [-6, 309.5], [-9.5, 307], [-2.5, 300]],
  [[-9.5, 302], [-17.5, 309.5], [-22.5, 300], [-14.5, 298]],
  [[-7, 316], [-9, 317], [-11.5, 313.5], [-10.5, 312], [-5, 313]],
  [[-6.5, 310], [-11.5, 311.5], [-14.5, 310.5], [-11, 307.5], [-6.5, 308.5]],
  [[-14, 309.5], [-15.5, 311.5], [-19, 310.5], [-18.5, 308], [-16, 308.5]],
  [[-8.5, 288], [-10.5, 290], [-13, 290], [-13.5, 286.5], [-10, 286]],
  [[0, 299.5], [-5.5, 300], [-6, 297], [0, 296.5]],
];

// The white shelf either side: [ahead, across] along its water edge.
const SHORES = [
  [1, [[-40, 16], [0, 14], [22, 9], [70, 9], [84, 1], [94, 2], [103, -2], [118, 7], [136, 9], [150, -6], [170, -14], [200, -15], [216, -6], [245, -4]]],
  [-1, [[-40, 26], [-12, -4], [0, -17], [10, -26], [16, -32], [20, -33], [27, -38], [30, -43], [45, -46], [52, -47], [63, -42], [74, -45], [90, -42], [123, -42], [139, -39], [149, -39], [161, -45], [170, -37], [183, -40], [195, -53], [206, -57], [216, -55], [245, -54]]],
];
// The tall slabs across the way, with their heights
const WALLS = [
  [13, [[0, 216], [-12, 214], [-13, 230], [-6, 236], [2, 230]]],
  [18, [[-12.5, 215], [-24, 214], [-27, 228], [-20, 238], [-13, 232]]],
  [15, [[-24.5, 219], [-31, 217], [-34, 222], [-33, 248], [-25, 250]]],
  [17, [[-37, 221], [-46, 218], [-49, 240], [-42, 250], [-37, 246]]],
  [20, [[-46.5, 218], [-57, 217], [-60, 232], [-52, 240], [-49.5, 236]]],
  [14, [[-57.5, 220], [-70, 223], [-70, 238], [-61, 240]]],
];
const BERGS = [
  [8.5, [[-2, 29], [-15, 32], [-20, 43], [-13, 55], [2, 53], [8, 40]]],
  [6, [[-7, 51], [-19, 49], [-22, 57], [-19, 66], [-6, 63]]],
  [11.5, [[-21, 96], [-33, 80], [-44, 93], [-32, 111], [-24, 108]]],
];

// The part of an outline that stays off every piece of path.
function cutClear(level, poly, bank) {
  for (const t of level.tiles) {
    const sides = [[1, 0, t.x0 - bank], [-1, 0, -t.x1 - bank], [0, 1, t.z0 - bank], [0, -1, -t.z1 - bank]];
    if (sides.some(([x, z, d]) => clip(poly, -x, -z, -d).length < 3)) continue;
    const cuts = sides.map((c) => clip(poly, ...c)).filter((c) => c.length > 2);
    poly = cuts.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0] ?? [];
    if (!poly.length) break;
  }
  return poly;
}

// The smallest convex outline round some points.
export function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => list.reduce((h, c) => {
    while (h.length > 1) {
      const [a, b] = h.slice(-2);
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break;
      h.pop();
    }
    h.push(c);
    return h;
  }, []).slice(0, -1);
  return [...half(p), ...half([...p].reverse())];
}

/* The Journey: ice, floes on the open sea, then black rocks */

function journey(level) {
  const FIRST = 11.6325;
  const make = (seed, from, to, o, fn) => {
    const rand = mulberry32(level.def.seed + seed);
    const pick = (a, b) => a + rand() * (b - a);
    return pieces(level, { first: FIRST, from, to, gap: 0, rand, ...o })
      .filter((c) => c.beat > from && c.beat < to).flatMap((c) => fn(c, pick, rand) ?? []);
  };
  const add = (kind, c, poly, top, from, to) => (poly.length > 2 ? solid(kind, poly, from + FIRST, to + FIRST, { ...c, top }) : []);
  const { centre, beside } = around(level, FIRST);
  const line = Array.from({ length: 221 }, (_, i) => ({ b: i / 2 - 12, ...centre(i / 2 - 12) }));
  // A piece drawn by hand, trimmed so the path stays free
  const place = (kind, points, top, from = -99, to = 64, more = {}) => {
    const poly = cutClear(level, hull(points.map(([across, ahead]) => [(ahead + across) * R, (ahead - across) * R])), 0.8);
    if (poly.length < 3 || Math.abs(area(poly)) < 2) return [];
    const x = poly.reduce((t, p) => t + p[0] / poly.length, 0), z = poly.reduce((t, p) => t + p[1] / poly.length, 0);
    const far = (p) => Math.hypot(p.x - x, p.z - z);
    const near = line.reduce((a, b) => (far(b) < far(a) ? b : a));
    const across = (x - near.x - z + near.z) * R;
    return add(kind, { x, z, beat: near.b, across, size: Math.abs(area(poly)), ...more }, poly, top, from, to);
  };
  const tall = mulberry32(level.def.seed + 1);
  const out = [
    ...BEARS.flatMap((bear) => place("floe", bearSheet(bear), BEAR_TOP, -99, 64, { bear: true })),
    ...FLOES.flatMap((p) => place("floe", p, 0.75 + tall() * 0.3)),
    ...SHORES.flatMap(([side, edge]) => edge.slice(1).flatMap(([h, a], i) => {
      const [g, b] = edge[i], far = side > 0 ? 60 : -100;
      return place("shore", [[b, g], [a, h], [far, h], [far, g]], side > 0 ? 3 : 2.2, -99, 64, { side });
    })),
    ...WALLS.flatMap(([high, p]) => place("wall", p, high)),
    ...BERGS.flatMap(([high, p]) => place("berg", p, high)),
    ...DRIFT.flatMap((p) => place("drift", p, 1.1 + tall() * 0.5, 52, 108)),
    ...make(4, 97, 122, { size: 7.5, reach: 27, gap: 1 }, (c, pick, rand) => {
      const off = Math.abs(c.across), storm = c.beat > 111.5;
      // Room for the crown rock
      const k = beside(98, 9, 0.5);
      if (Math.hypot(c.x - k.x, c.z - k.z) < 8) return [];
      if (off > 9 && !storm && c.beat > 98) return add("crag", c, c.poly, pick(5, 14) * (off > 15 ? 1.3 : 0.8), 80, 126);
      if (rand() > (storm && !(c.beat > 115.5 && off < 8) ? 0.55 : 0.95)) return [];
      if (c.beat > 115.5) return add("rock", c, shrink(c.poly, pick(0.2, 0.6)), pick(1.1, 1.9), 80, 126);
      // A flat slab with square notches: an L or a T of blocks cut from the piece
      const xs = c.poly.map((p) => p[0]), zs = c.poly.map((p) => p[1]);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      const turn = Math.floor(rand() * 4), tee = rand() < 0.5, top = pick(0.85, 1.3);
      const blocks = tee ? [[0, 1, 0, 0.56], [0.28, 0.72, 0.56, 1]] : [[0, 1, 0, 0.58], [0, 0.48, 0.58, 1]];
      if (rand() < 0.6) blocks.push(tee ? [0.72, 0.88, 0.56, 0.74] : [0.48, 0.68, 0.58, 0.76]);
      return blocks.flatMap(([a, b, d, e]) => {
        const [u0, u1, v0, v1] = [[a, b, d, e], [1 - e, 1 - d, a, b], [1 - b, 1 - a, 1 - e, 1 - d], [d, e, 1 - b, 1 - a]][turn];
        const part = [[-1, 0, -(x0 + (x1 - x0) * u0)], [1, 0, x0 + (x1 - x0) * u1], [0, -1, -(z0 + (z1 - z0) * v0)], [0, 1, z0 + (z1 - z0) * v1]]
          .reduce((poly, side) => clip(poly, ...side), c.poly);
        return Math.abs(area(part)) > 0.6 ? add("rock", c, part, top, 80, 126) : [];
      });
    }),
    // The crown rock, left of the line
    add("rock", { ...beside(98, 9, 0.5), beat: 98, crown: true }, [[-3.4, -7], [0.8, -5.4], [3.4, 1], [1.8, 7.4], [-2.4, 8], [-4, 0.6]]
      .map(([a, d]) => { const p = beside(98, 9 + a, 0.5 + d); return [p.x, p.z]; }), 2.2, 80, 126),
  ];
  return separate(out);
}

/* The Racing: kerbs, banks, cubes and cars */

// The straight road that best follows the line from one beat to another.
// On it +x is to the right and -z is ahead. Beats count from the first corner.
export function road(level, first, [begin, to], straight = false) {
  const from = Math.max(begin, -first);
  const spots = [];
  for (const s of level.segments) {
    if (s.dir === EXIT) continue;
    const [dx, dz] = DIRS[s.dir];
    for (let b = 0; b < s.beats; b += 0.25) {
      const beat = s.beat + b - first;
      if (beat >= from && beat <= to) spots.push([(s.x + dx * b * level.upb + s.z + dz * b * level.upb) * R, (s.x + dx * b * level.upb - s.z - dz * b * level.upb) * R]);
    }
  }
  const A = spots.reduce((t, p) => t + p[0], 0) / spots.length, L = spots.reduce((t, p) => t + p[1], 0) / spots.length;
  const k = straight ? 0 : spots.reduce((t, p) => t + (p[0] - A) * (p[1] - L), 0) / spots.reduce((t, p) => t + (p[0] - A) ** 2, 0);
  const size = Math.hypot(1, k), step = level.upb * R * size;
  const way = { x: ((1 + k) * R) / size, z: ((1 - k) * R) / size };
  const start = spots[0][0], left = L + k * (start - A);
  const x = (start + left) * R, z = (start - left) * R;
  return {
    x, z, way, step,
    at: (beat) => -(beat - from) * step,
    out: (lx, lz) => [x - way.z * lx - way.x * lz, z + way.x * lx - way.z * lz],
    into: (wx, wz) => [-(wx - x) * way.z + (wz - z) * way.x, -((wx - x) * way.x + (wz - z) * way.z)],
  };
}

export const ROADS = [[-9, 32], [32, 64], [64, 96], [96, 128], [128, 144], [144, 160], [160, 176], [176, 192], [192, 256]];
const CAR = { wide: 1.85, long: 3.8, clear: 3.2 };

// from, to, kind, colour, stripe, how far to the right, how far ahead
const swerve = (b, a, z) => Math.sin(clamp01((b - a) / z) * Math.PI);
const CARS = [
  [-9, 32, "rally", "#a82428", "#20181c", -3.6, 1.2],
  [-9, 32, "rally", "#2468b8", "#58a8e4", 3.6, 1.5],
  // Seen from the front here, so the right is on the left and `ahead` is towards the camera
  [64, 96, "sport", "#a411b4", "#5b0a66", 6.4, (b) => -13 + 17 * smooth(clamp01((b - 73.5) / 1.7)) * (1 - smooth(clamp01((b - 78.6) / 3)))],
  [64, 96, "sport", "#d8d04a", null, -6, (b) => -13 + Math.sin(b * 0.4) * 3],
  [64, 96, "sport", "#1fae3c", "#d8f2dc", 2.4, (b) => -24 + Math.sin(b * 0.33 + 2) * 7],
  [96, 128, "sport", "#12c516", "#f1fff1", -3.6, 0.6],
  [96, 128, "sport", "#a81a24", "#f3e4e4", 3.6, 0.4],
  // Slower ones, caught up with and left behind
  [97, 105.6, "sport", "#3a8fae", null, 9, (b) => 57 - (b - 97) * 9.3],
  [105, 113.8, "sport", "#a02cc0", "#5b0a66", -8.4, (b) => 61 - (b - 105) * 9.3],
  [113.8, 122.4, "sport", "#d8cc58", null, 8.6, (b) => 61 - (b - 113.8) * 9.8],
  [113.8, 121.8, "sport", "#3a8fae", null, -8.2, (b) => 57 - (b - 113.8) * 10],
  [118, 126.6, "sport", "#a02cc0", "#5b0a66", -8.2, (b) => 60 - (b - 118) * 9.6],
  [128, 144, "rally", "#d9dde0", "#d8b431", -3, 27],
  [128, 144, "rally", "#7c2030", "#20181c", 1.6, 25],
  [128, 144, "rally", "#2a5f94", null, -2, 42],
  [144, 160, "formula", "#7d10a0", "#3a1148", -3.8, 0],
  [144, 160, "formula", "#6f8a10", "#22280e", 3.6, 3.4],
  [144, 160, "formula", "#b02424", "#3a1014", -3.4, 19],
  [160, 176, "rally", "#8c2a32", "#20181c", -3.6, 0.4],
  [160, 176, "rally", "#1c70b0", "#4aa4dc", 3.4, 5],
  [176, 192, "jeep", "#a8a060", "#ead94a", 0.4, 15],
  // Two and two: a pair waits far ahead, takes over beside the line, then drops back.
  ...[180, 199.5, 211.5, 223.5, 235.5, 247.75].flatMap((from, i, all) => {
    const to = all[i + 1] ?? 999, paint = i % 2 ? [["#d8cf52", "#6a6528"], ["#1c43c0", "#173070"]] : [["#1cae38", "#d8f2dc"], ["#b4232e", "#f3e4e4"]];
    const near = (b) => (i ? smooth(clamp01((b - from - 0.1) / 0.95)) : 1);
    return paint.map(([colour, stripe], n) => [
      Math.max(192, (all[i - 1] ?? 0) + 1.1), to + 0.45, "sport", colour, stripe,
      (b) => (n ? 1 : -1) * (2.6 + near(b)),
      (b) => (n ? 26 : 36) + (n ? -23.4 : -33.4) * near(b) + 60 * (1 - smooth(clamp01((b - (all[i - 1] ?? 0) - 1.1) / 3))) * (i > 1 ? 1 : 0) - 170 * Math.max(0, b - to) ** 2,
    ]);
  }),
];

// Where the cars are at any beat. The near ones follow the line's zigzag, always leaving it room.
function traffic(level, first, roads) {
  const N = 8; // steps per beat
  const lanes = roads.map((r, i) => {
    const [from, to] = ROADS[i], last = i === ROADS.length - 1 ? 260 : to;
    const own = [];
    for (let k = 0; k <= (last - from + 8) * N; k++) {
      const p = pointAt(level, Math.max(0, Math.min(level.beats, from - 4 + k / N + first)));
      own.push(r.into(p.x, p.z)[0]);
    }
    const get = (list, k) => list[Math.max(0, Math.min(list.length - 1, k))];
    const edge = (sign) => {
      const most = own.map((_, k) => {
        let m = -Infinity;
        for (let j = -6; j <= 9; j++) m = Math.max(m, sign * get(own, k + j));
        return m;
      });
      return most.map((_, k) => {
        let t = 0;
        for (let j = -5; j <= 5; j++) t += get(most, k + j) / 11;
        return t * sign;
      });
    };
    const sides = { [-1]: edge(-1), 1: edge(1) };
    return (sign, beat) => {
      const at = Math.max(0, Math.min(own.length - 1.001, (beat - from + 4) * N)), k = Math.floor(at);
      return sides[sign][k] + (sides[sign][k + 1] - sides[sign][k]) * (at - k);
    };
  });
  return CARS.map(([from, to, kind, colour, stripe, side, ahead], n) => {
    const i = ROADS.findIndex(([a, b]) => from >= a && from < b), r = roads[i], lane = lanes[i];
    const get = (v, b) => (typeof v === "function" ? v(b) : v);
    const place = (b) => {
      const s = get(side, b), sign = s < 0 ? -1 : 1, off = Math.abs(s);
      const k = smooth(clamp01((off - 2.6) / 0.8));
      const x = ((lane(1, b) + lane(-1, b)) / 2 + s) * (1 - k) + k * (lane(sign, b) + sign * (CAR.clear + off - 3.6 + 0.15 + 0.15 * Math.sin(b * 0.5 + n)));
      const p = pointAt(level, Math.max(0, Math.min(level.beats, b + first)));
      const z = r.into(p.x, p.z)[1] - get(ahead, b) - 0.6 * Math.sin(b * 0.3 + n * 2);
      return [x, z];
    };
    return {
      kind, colour, stripe, from: from + first, to: to + first, ...CAR,
      // Its place on its road, and which way it points
      at(beat) {
        const b = beat - first, [x, z] = place(b), [X, Z] = place(b + 0.25);
        const moved = Math.max(0.5, z - Z);
        return { x: tidy(x), z: tidy(z), turn: tidy(-Math.atan2(X - x, moved) * 0.6), road: r };
      },
    };
  });
}

function racing(level) {
  const FIRST = 2;
  const rand = mulberry32(level.def.seed + 1);
  const pick = (a, b) => a + rand() * (b - a);
  const roads = ROADS.map((span, i) => road(level, FIRST, span, i === ROADS.length - 1));
  const out = [];
  const put = (i, kind, lx, lz, poly, more) => {
    const [from, to] = ROADS[i];
    out.push(solid(kind, poly.map(([x, z]) => roads[i].out(lx + x, lz + z)), i ? from + FIRST : -99, i === ROADS.length - 1 ? 999 : to + FIRST, { road: i, lx, lz, ...more }));
  };
  const box = (w, d, turn = 0) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [
    (x * w * Math.cos(turn) + z * d * Math.sin(turn)) / 2, (z * d * Math.cos(turn) - x * w * Math.sin(turn)) / 2]);
  // A long strip beside the road, from x0 to x1
  const strip = (i, kind, x0, x1, more) => {
    const [from, to] = ROADS[i], a = roads[i].at(from - 14), b = roads[i].at(to + 14);
    put(i, kind, 0, 0, [[x0, a], [x1, a], [x1, b], [x0, b]], more);
  };

  // A corridor between two banks, full of cubes everywhere but on the path
  strip(1, "bank", -13, -6.4);
  strip(1, "bank", 5.4, 12.4);
  const free = (x, z, r) => level.tiles.every((t) => x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r);
  const cubes = [];
  for (let i = 0; i < 2600 && cubes.length < 380; i++) {
    const x = pick(-5.5, 4.6), z = roads[1].at(pick(26, 78)), size = pick(0.85, 1.25), turn = rand() * 6;
    if (!free(...roads[1].out(x, z), size * 0.72) || cubes.some((p) => Math.hypot(p[0] - x, p[1] - z) < 1.9)) continue;
    cubes.push([x, z]);
    put(1, "cube", x, z, box(size, size, turn), { size, turn });
  }
  for (const side of [-1, 1]) {
    strip(2, "kerb", side * 11, side * 12.7);
    strip(3, "kerb", side * 11, side * 12.7);
    strip(8, "kerb", side * 11.5, side * 13.6);
    strip(2, "stand", side * 14, side * 30);
    strip(8, "stand", side * 18, side * 40);
  }
  strip(3, "stand", -30, -17);
  strip(4, "rail", 9.6, 60);
  strip(5, "kerb", 9, 10.3);
  strip(6, "wall", 12.2, 12.8);
  // Banks of white sand, in layers
  for (let b = 166; b < 232; b += 5) {
    for (const k of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const w = 26 + i * 8, x = k * (13 + i * 7 + pick(0, 4));
        const poly = Array.from({ length: 7 }, (_, j) => {
          const t = (j / 7) * 6.283;
          return [k * w * 0.5 + Math.cos(t) * w * 0.5 * pick(0.8, 1.1), Math.sin(t) * 15 * pick(0.8, 1.1)];
        });
        put(7, "sand", x, roads[7].at(b + pick(-1, 1)), poly, { layer: i });
      }
    }
  }
  return Object.assign(out, { roads, cars: traffic(level, FIRST, roads) });
}

const SOLIDS = { journey, racing };

// Everything solid beside the path of a level: a list, with `cars` for the ones that move.
export const groundsOf = (def, level) => (typeof def.grounds === "function" ? def.grounds(level) : def.grounds ?? []).map((g) => {
  const xs = g.pts.map((p) => p[0]), zs = g.pts.map((p) => p[1]);
  return {
    from: -Infinity, to: Infinity, bottom: g.top - 3, ...g,
    x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs),
  };
});

// Whether a piece of scenery reaches under a spot
export function covers(g, x, z) {
  if (x < g.x0 || x > g.x1 || z < g.z0 || z > g.z1) return false;
  let odd = false;
  g.pts.forEach(([ax, az], i) => {
    const [bx, bz] = g.pts[(i + 1) % g.pts.length];
    if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) odd = !odd;
  });
  return odd;
}

export const solidsOf = (level) => SOLIDS[level.def.stage]?.(level) ?? [];

// Whether a point is in something solid at a beat.
export function blocked(level, beat, x, z, air) {
  const solids = level.barriers;
  for (const it of solids) {
    if (beat < it.from || beat >= it.to) continue;
    const s = it.now ? it.now(beat, air) : it;
    if (s && inside(s, x, z)) return true;
  }
  for (const c of solids.cars ?? []) {
    if (beat < c.from || beat >= c.to) continue;
    const p = c.at(beat);
    const spot = c.held ? beforeCar(c.held(beat, air), x, z, ...p.road.out(p.x, p.z)) : [x, z];
    if (!spot) continue;
    const [lx, lz] = p.road.into(...spot);
    if (Math.abs(lx - p.x) < c.wide && Math.abs(lz - p.z) < c.long) return true;
  }
  return false;
}
