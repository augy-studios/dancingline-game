// The ground beside a path, and everything solid that stands on it. No drawing here:
// the rules use this to see what the line hits, and the scenery draws the same shapes.

import { DIRS, EXIT, mulberry32, pointAt } from "./level.js";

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
function clip(poly, nx, nz, d) {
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
export function around(level, first) {
  const spot = (beat) => pointAt(level, Math.max(0, beat + first));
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
    for (const t of level.tiles) {
      const sides = [[1, 0, t.x0 - bank], [-1, 0, -t.x1 - bank], [0, 1, t.z0 - bank], [0, -1, -t.z1 - bank]];
      if (sides.some(([x, z, d]) => clip(poly, -x, -z, -d).length < 3)) continue;
      const cuts = sides.map((c) => clip(poly, ...c)).filter((c) => c.length > 2);
      poly = cuts.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0] ?? [];
      if (!poly.length) break;
    }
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
  const { beside } = around(level, FIRST);
  const out = [
    ...make(1, -13, 58, { size: 10.5, reach: 62 }, (c, pick) => (Math.abs(c.across) > 16
      ? add("shore", c, c.poly, 3, -99, 70)
      : add("floe", c, shrink(c.poly, pick(0.2, 0.7)), pick(0.75, 1.05), -99, 70))),
    // The wall ahead, split by a channel
    ...make(2, 56.5, 66, { size: 11, reach: 30 }, (c) => (c.beat < 59.5 || c.beat > 65.4 ? [] : add("wall", c, c.poly, 0.9, -99, 70))),
    ...make(3, 66, 95, { size: 7.5, reach: 13, gap: 1.2 }, (c, pick, rand) => (rand() < 0.36 && Math.abs(c.beat - 91) > 3 ? add("drift", c, c.poly, pick(0.8, 1.7), 52, 108) : [])),
    ...make(4, 97, 122, { size: 7.5, reach: 27, gap: 1 }, (c, pick, rand) => {
      const off = Math.abs(c.across), storm = c.beat > 111.5;
      if (off > 9 && !storm && c.beat > 98) return add("crag", c, c.poly, pick(4, 13) * (off > 15 ? 1.3 : 0.8), 80, 126);
      return rand() < (storm ? 0.42 : 0.92) ? add("rock", c, c.poly, pick(0.7, 1.7), 80, 126) : [];
    }),
  ];
  const rand = mulberry32(level.def.seed + 5);
  for (const [beat, across, ahead, w, d, tall, turn] of [[3, 17, 1, 17, 14, 8.5, 0.4], [19, -18, 2, 19, 14, 9, 1], [38, 24, 4, 14, 12, 6, 0.2], [47, -25, 2, 15, 12, 7, 0.9]]) {
    const p = beside(beat, across, ahead);
    const poly = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * 6.283, r = 0.85 + rand() * 0.25;
      const x = Math.cos(a) * w * 0.5 * r, z = Math.sin(a) * d * 0.5 * r;
      return [p.x + x * Math.cos(turn) - z * Math.sin(turn), p.z + x * Math.sin(turn) + z * Math.cos(turn)];
    });
    out.push(add("berg", { beat }, poly, tall, -99, 70));
  }
  return out;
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
  [176, 192, "jeep", "#cf8a34", "#ead94a", 0.4, 15],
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
export const solidsOf = (level) => SOLIDS[level.def.stage]?.(level) ?? [];

// Whether a point is in something solid at a beat.
export function blocked(level, beat, x, z) {
  const { solids } = level;
  for (const s of solids) if (beat >= s.from && beat < s.to && inside(s, x, z)) return true;
  for (const c of solids.cars ?? []) {
    if (beat < c.from || beat >= c.to) continue;
    const p = c.at(beat), [lx, lz] = p.road.into(x, z);
    if (Math.abs(lx - p.x) < c.wide && Math.abs(lz - p.z) < c.long) return true;
  }
  return false;
}
