// The farm, beats 0 to 17. Places are world x and z, measured from the recording.

import { Sculpt } from "../sculpt.js";
import { pointAt } from "../level.js";
import { slide } from "./festival-plan.js";
import { clamp01, ease, FIRST, smooth } from "./kit.js";
import { LANE, LANE_BALES, LANE_HALF, lane } from "../../levels/the-indian-journey-ground.js";

export const FARM_Y = -0.3, TOWN_Y = 2.2;
// Where the farm ends and the town's raised ground starts
export const EDGE = [[10, 200], [64, 150], [90, 103], [98, 90], [97, 84], [106, 79], [111, 74], [124, 68], [139, 60], [156, 45], [210, 0]];
const SAND = "#f1d0ae", WALL = "#b0827c", CAP = "#d8aca2", BRICK = "#c04a30";
const POT = "#a96440", RIM = "#cf9268", BLACK = "#2a1512", POLE = "#a8714e";
const LINE = 0.5; // half the width of the line
const WOOD = "#c98660", WOOD_SIDE = "#8c4c34", SLAT = "#d8905f";

// Sides turned from the sun are painted a deep red-brown
export function bake(s) {
  const P = s.pos, C = s.col, floor = [0.048, 0.007, 0.0036];
  for (let i = 0; i < P.length; i += 9) {
    const ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2], vx = P[i + 6] - P[i], vy = P[i + 7] - P[i + 1], vz = P[i + 8] - P[i + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, long = Math.hypot(nx, ny, nz) || 1;
    if (ny / long > 0.55) continue;
    const away = Math.max(0, -nx / long), side = Math.max(0, -nz / long), under = Math.max(0, -ny / long);
    const k = Math.min(1, away * 1.15 + side * 0.2 + under), cut = [0.52, 0.76, 0.82];
    for (let j = i; j < i + 9; j++) {
      const n = (j - i) % 3;
      // never darker than the deepest shade, nor lighter than it was
      C[j] = Math.max(C[j] * (1 - cut[n] * k), Math.min(C[j], floor[n]));
    }
  }
  return s;
}
// A part with its shade painted on
export const shaded = (kit) => (from, to, draw, o) => kit.part(from, to, (s) => {
  const extra = draw(s);
  bake(s);
  return extra;
}, o);

// Ground from the edge out to one side, as strips
export function apron(s, edge, y, dx, dz, colour) {
  for (let i = 0; i < edge.length - 1; i++) {
    const [ax, az] = edge[i], [bx, bz] = edge[i + 1];
    const a = [ax, y, az], b = [bx, y, bz], c = [bx + dx, y, bz + dz], d = [ax + dx, y, az + dz];
    const up = (bx - ax) * dz - (bz - az) * dx < 0;
    if (up) s.quad(a, b, c, d, colour);
    else s.quad(d, c, b, a, colour);
  }
}

// A turned shape: rows of [radius, height, colour]
export function lathe(s, x, y, z, rows, sides = 9) {
  const at = ([r, h], i) => {
    const t = (i / sides) * Math.PI * 2;
    return [x + Math.cos(t) * r, y + h, z + Math.sin(t) * r];
  };
  for (let k = 0; k < rows.length - 1; k++) {
    for (let i = 0; i < sides; i++) s.quad(at(rows[k], i + 1), at(rows[k], i), at(rows[k + 1], i), at(rows[k + 1], i + 1), rows[k + 1][2] ?? POT);
  }
}

export const potRows = (k = 1) => [[0, 0], [0.8, 0], [1.4, 0.6], [1.55, 1.3], [1.25, 2.1], [0.75, 2.5], [0.95, 2.8, RIM], [0.95, 2.95, RIM], [0.62, 2.95, RIM], [0.55, 2.5, "#3a1a10"]]
  .map(([r, h, c]) => [r * k, h * k, c]);

// A low wall along a line of [x, z] points, with a pale flat cap
export function wall(s, points, y = FARM_Y, tall = 2.6, side = WALL, cap = CAP) {
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1];
    const long = Math.hypot(bx - ax, bz - az);
    s.at({ x: (ax + bx) / 2, y, z: (az + bz) / 2, ry: -Math.atan2(bz - az, bx - ax) }, () => s.box(long + 1, tall, 1.1, cap, side, side, true));
  }
}

// A block of straw with fine combed stripes, slanting, on its top and sides
export function straw(s, x0, x1, y0, y1, z0, z1, rand) {
  const tones = [["#fbdcab", "#d9a569"], ["#e9ba80", "#bc8550"]];
  const face = (a, b, c, d, pair, long) => {
    const point = ([u, v]) => a.map((p, i) => (p + (b[i] - p) * u) * (1 - v) + (d[i] + (c[i] - d[i]) * u) * v);
    // keep the part of a outline where `keep` is not negative
    const clip = (poly, keep) => poly.flatMap((p, i) => {
      const q = poly[(i + 1) % poly.length], i0 = keep(p), i1 = keep(q), out = i0 >= 0 ? [p] : [];
      if (i0 * i1 < 0) out.push([p[0] + (q[0] - p[0]) * (i0 / (i0 - i1)), p[1] + (q[1] - p[1]) * (i0 / (i0 - i1))]);
      return out;
    });
    const n = Math.max(5, Math.round(long * 1.9)), lean = Math.min(0.5, 2 / long);
    for (let k = 0, at = -lean; at < 1; k++) {
      const wide = (0.6 + rand() * 0.8) / n, from = at, to = Math.min(1, at + wide);
      at += wide;
      let poly = [[0, 0], [1, 0], [1, 1], [0, 1]];
      poly = clip(poly, (p) => p[0] - lean * p[1] - from);
      poly = clip(poly, (p) => (to >= 1 ? 1 : to - p[0] + lean * p[1]));
      const c = pair[rand() < 0.12 ? (k + 1) % 2 : k % 2];
      for (let i = 1; i < poly.length - 1; i++) s.tri(point(poly[0]), point(poly[i]), point(poly[i + 1]), c);
    }
  };
  face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], tones[0], x1 - x0);
  face([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], tones[1], x1 - x0);
  face([x1, y1, z1], [x0, y1, z1], [x0, y0, z1], [x1, y0, z1], tones[1], x1 - x0);
  face([x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], tones[1], z1 - z0);
  face([x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [x1, y0, z0], tones[1], z1 - z0);
}

// Bales piled up to a height, each layer a little out of line
function stack(s, rand, [x0, x1, z0, z1, top], base = FARM_Y) {
  const layers = Math.max(1, Math.round((top - base) / 2.8)), each = (top - base) / layers;
  for (let k = 0; k < layers; k++) {
    const dx = (rand() - 0.5) * 0.7, dz = (rand() - 0.5) * 0.7, y = base + k * each;
    straw(s, x0 + dx, x1 + dx, y, y + each - 0.12, z0 + dz, z1 + dz, rand);
    if (k < layers - 1) s.at({ x: (x0 + x1) / 2, y: y + each - 0.07, z: (z0 + z1) / 2 }, () => s.box(x1 - x0 - 0.8, 0.14, z1 - z0 - 0.8, "#7d4a2c"));
  }
}

// A domed thatched hut: rows of ragged plates lapping over each other
function hut(s, rand, x, z, wide, tall) {
  const profile = [[0.95, 0], [1, 0.22], [0.92, 0.44], [0.75, 0.64], [0.52, 0.81], [0.24, 0.93], [0, 1.02]];
  const at = (t, r, h) => [x + Math.cos(t) * r * wide, FARM_Y + h * tall, z + Math.sin(t) * r * wide];
  // a plain dark core behind them
  for (let k = 0; k < profile.length - 1; k++) {
    const [r0, h0] = profile[k], [r1, h1] = profile[k + 1];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.283, b = ((i + 1) / 12) * 6.283;
      s.quad(at(b, r0 * 0.92, h0), at(a, r0 * 0.92, h0), at(a, r1 * 0.92, h1), at(b, r1 * 0.92, h1), "#8a5638");
    }
  }
  for (let k = 0; k < profile.length - 1; k++) {
    const [r0, h0] = profile[k], [r1, h1] = profile[k + 1];
    const n = Math.max(5, Math.round(13 * (r0 + r1) / 2));
    for (let i = 0; i < n; i++) {
      const mid = ((i + k * 0.37 + rand() * 0.3) / n) * 6.283, half = (3.6 + rand() * 1.4) / n;
      const out = 1.05 + rand() * 0.11 + (i % 2) * 0.03, drop = h0 - 0.02 - rand() * 0.07, tip = h1 + 0.02;
      const shadeOf = rand();
      for (let j = 0; j < 5; j++) {
        const low = (q) => mid - half + (2 * half * q) / 5, high = (q) => mid + (low(q) - mid) * 0.75;
        const c = (j + (shadeOf < 0.5)) % 2 ? "#cf9f72" : "#f3cb98";
        const hang = drop + (rand() - 0.5) * 0.07;
        s.quad(at(low(j + 1), r0 * out, hang), at(low(j), r0 * out, hang), at(high(j), r1 * 1.01, tip), at(high(j + 1), r1 * 1.01, tip), c);
      }
    }
  }
}

// Three small red bricks, stepped
function bricks(s, x, y, z, ry) {
  s.at({ x, y, z, ry }, () => {
    for (let i = 0; i < 4; i++) s.at({ x: i * 0.9 - 1.3, y: i % 2 ? 0.55 : 0.25 }, () => s.box(1.5, 0.5, 0.95, "#d0553a", BRICK, "#8d2f1e"));
  });
}

// A sloping slatted roof: slats run along z, low at `low`, high at `high`
function pergola(s, x0, x1, low, high, yLow, yHigh, step = 2.4) {
  const run = high - low, rise = yHigh - yLow, long = Math.hypot(run, rise);
  for (let x = x0; x <= x1; x += step) {
    s.at({ x, y: (yLow + yHigh) / 2, z: (low + high) / 2, rx: -Math.atan(rise / run) }, () => s.box(1.35, 0.4, long + 1.4, SLAT, WOOD_SIDE, "#6a3526"));
  }
  const inner = 0.16;
  for (const [k, posts] of [[inner, [x0 + 1, (x0 + x1) / 2 + 4.5, x1 - 1]], [1 - inner, [x0 + 1, x1 - 1]]]) {
    const z = low + run * k, y = yLow + rise * k - 0.6;
    s.at({ x: (x0 + x1) / 2, y, z }, () => s.box(x1 - x0 + 1, 0.8, 0.8, WOOD, WOOD_SIDE));
    for (const x of posts) s.at({ x, y: FARM_Y, z }, () => s.box(0.9, y - FARM_Y, 0.9, WOOD, "#a2603f", WOOD_SIDE, true));
  }
}

// The second roof, seen end on: its slats run along x, over the bales
function loft(s) {
  for (let z = 34; z <= 47.5; z += 2.25) s.at({ x: 55, y: 13.4, z, rz: 0.07 }, () => s.box(17, 0.4, 1.35, SLAT, WOOD_SIDE, "#6a3526"));
  for (const x of [49.5, 61]) {
    s.at({ x, y: x > 55 ? 13.3 : 12.5, z: 40.7 }, () => s.box(0.8, 0.8, 16, WOOD, WOOD_SIDE));
    for (const z of [34.5, 47.6]) s.at({ x: x + (x > 55 ? 0 : 6), y: FARM_Y, z }, () => s.box(0.9, x > 55 ? 13.7 : 13.2, 0.9, WOOD, "#a2603f", WOOD_SIDE, true));
  }
}

// A heavy trestle: two posts on splayed feet and a beam between
function trestle(s, a, b) {
  for (const [x, z, y] of [a, b]) {
    s.pole([x, FARM_Y, z], [x, y, z], 0.65, WOOD_SIDE, 0.6, 4);
    s.pole([x - 4, FARM_Y, z], [x, y - 0.6, z], 0.55, "#a2603f", 0.5, 4);
  }
  s.pole([a[0], a[2], a[1]], [b[0], b[2], b[1]], 0.6, "#b06a45", 0.6, 4);
}

// The rake lies along -x from the tips of its tines, which are the origin
function rake(s, long) {
  for (const dz of [-1.15, 0, 1.15]) {
    s.pole([-2.6, 0.25, dz], [-1.6, 0.25, dz], 0.2, BLACK, 0.18, 4);
    s.pole([-1.6, 0.25, dz], [0, 0.1, dz * 0.8], 0.18, BLACK, 0.04, 4);
  }
  s.pole([-2.6, 0.25, -1.35], [-2.6, 0.25, 1.35], 0.22, BLACK, 0.22, 4);
  s.pole([-2.6, 0.25, 0], [-long, 0.25, 0], 0.22, POLE, 0.22, 5);
}

// A black hooded snake, standing from y 0
function snake(s) {
  const bend = [[0, 0, 0], [0.25, 0.8, 0.1], [-0.3, 1.7, -0.1], [-0.05, 2.5, 0], [0.1, 3.1, 0]];
  for (let i = 0; i < bend.length - 1; i++) s.pole(bend[i], bend[i + 1], 0.3, BLACK, 0.27, 5);
  s.pole([-0.05, 2.3, 0], [0.1, 3.15, 0], 0.34, "#35201c", 0.55, 4);
  s.pole([0.1, 3.05, 0], [-0.85, 3.25, -0.2], 0.36, BLACK, 0.12, 4);
}

// The beat at which the line first comes this near to a place
function nears(level, x, z, near) {
  for (let b = -3; b < 24; b += 0.02) {
    const p = pointAt(level, b + FIRST);
    if (Math.hypot(p.x - x, p.z - z) < near) return b;
  }
  return 0;
}
// The beat at which the front of the line first meets a box on the ground
function touches(level, x0, x1, z0, z1) {
  for (let b = 0; b < 24; b += 0.01) {
    const p = pointAt(level, b + FIRST);
    if (p.x + LINE > x0 && p.x - LINE < x1 && p.z + LINE > z0 && p.z - LINE < z1) return b;
  }
  return 8.67;
}

export function farm(kit) {
  const { move, loose, rand, world, level } = kit;
  const part = shaded(kit);

  part(-Infinity, 30, (s) => {
    apron(s, EDGE, FARM_Y, -320, -320, SAND);
  });

  // The first yard: huts, walls and the big bales
  part(-Infinity, 21, (s) => {
    hut(s, rand, 17.8, 5.5, 9.8, 12.2);
    wall(s, [[3, 8.6], [4.8, 16], [6, 22.6], [50, 23], [55, 17], [48, -28], [1.5, -28], [1.5, -9], [-2.5, -6.5]]);
    wall(s, [[-15.5, -5], [-7, -6], [-6.5, 4]]);
    wall(s, [[-7.8, 15], [-6.3, 34], [-5, 42]]);
    wall(s, [[-6.8, 33], [-13, 36], [-18, 44]]);
    bricks(s, 3.6, 2.3, 11.2, -1.33);
    bricks(s, -6.7, 2.3, -1, -1.55);
    bricks(s, -7.1, 2.3, 24, -1.5);
    // The loose plank beside the path
    s.at({ x: -3.4, y: FARM_Y, z: 15.5, ry: -1.45 }, () => s.box(6.5, 0.8, 0.9, "#a9684a", "#743c2a", "#5a2a1c", true));
    for (const b of [[-18, -12.5, 4, 11, 13], [-12.5, -8.4, 7.5, 15, 8.5], [-17, -11.5, 14, 21.5, 12], [-12, -8.4, 17, 23.5, 5.5], [-23, -18, 9, 17, 8.5]]) stack(s, rand, b);
    // Under the first pergola, and ahead on the left
    for (const b of [[-1, 4, 43.5, 50, 3.4], [4, 10, 44.5, 51, 6], [10.5, 16, 45.5, 52, 4.6], [22, 27.5, 41.5, 48, 7.5], [27, 32, 45.5, 50, 4.5],
      [30, 34.5, 21.5, 29.5, 5], [34.5, 40, 21, 30, 8.5], [40.5, 45.5, 21, 31, 11], [46, 52, 24, 33, 6.5]]) stack(s, rand, b);
    pergola(s, -2, 21.5, 38.5, 54, 9.8, 15);
    // The low board the first snake's pot stands on
    straw(s, 0.3, 5.2, FARM_Y, 1.3, 32.3, 37, rand);
  });

  // The middle of the farm
  part(-Infinity, 24, (s) => {
    for (const b of [[38.5, 44, 30, 37, 9.5], [44.5, 49.5, 35, 44, 5.5], [39.5, 44, 38.5, 44.5, 3.6], [46, 52, 30, 35, 11.5], [33, 38.5, 32, 36.5, 4.5],
      [50, 55.5, 40, 47.5, 6.5], [56, 62, 44, 51, 4.4]]) stack(s, rand, b);
    loft(s);
    hut(s, rand, 38.4, 70, 9.5, 14.5);
    trestle(s, [26.5, 58.5, 10.6], [23.5, 44, 12.5]);
    // The crate that holds the pot
    stack(s, rand, [56.2, 60.8, 56.6, 60.4, 0.6]);
  });

  // The far yard, seen as the line climbs out
  part(-Infinity, 26, (s) => {
    wall(s, [[76.4, 73], [77, 80], [79, 90], [81, 100], [80, 112], [43, 103], [42, 87], [45, 72], [61, 71], [76.4, 73]]);
    bricks(s, 50.5, 2.3, 71.7, 0.06);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) stack(s, rand, [55 + i * 7, 60.8 + i * 7, 80 + j * 8.5, 87.5 + j * 8.5, 2.4 + ((i + j) % 2) * 1.4]);
    lathe(s, 72, FARM_Y, 76.5, potRows(1.25));
    s.at({ x: 66.5, y: 0, z: 75.7 }, () => rake(s, 13.5));
    trestle(s, [81, 47, 11], [83, 33, 12]);
  });

  // the near bales of the far yard sink away before the view swings low over them
  part(-Infinity, 13.5, () => {
    const s = new Sculpt();
    for (const b of [[82, 88, 55, 61, 9], [76, 82, 54.5, 60, 6], [88, 94, 60, 66, 11.5], [83, 89, 62.5, 68, 5], [76, 81, 52, 57, 4]]) stack(s, rand, b);
    const mesh = loose(bake(s), 0, 0, 0);
    move(-Infinity, 13.5, (b) => { mesh.position.y = -13 * ease(b, 10.5, 13.4); });
    return [mesh];
  });
  // A lane of straw that rises in small steps to the town's ground, with low bales beside it
  part(-Infinity, 30, (s) => {
    s.at({ ry: Math.PI / 4 }, () => {
      for (const { u0, u1, top } of lane(level)) {
        const mid = LANE - LANE_HALF;
        // stripes keep their places from step to step
        for (let k = 0; k < 15; k++) {
          const x0 = mid + k, x1 = x0 + 1;
          s.quad([x0, top, u1], [x1, top, u1], [x1, top, u0], [x0, top, u0], k % 2 ? "#e9ba80" : "#fbdcab");
          s.quad([x0, top, u0], [x1, top, u0], [x1, FARM_Y, u0], [x0, FARM_Y, u0], k % 2 ? "#dca870" : "#eec28c");
        }
        for (const [x, way] of [[mid, -1], [LANE + LANE_HALF, 1]]) {
          const q = [[x, top, u0], [x, top, u1], [x, FARM_Y, u1], [x, FARM_Y, u0]];
          s.quad(...(way < 0 ? q : q.reverse()), "#bc8550");
        }
      }
      for (const [, , x0, x1, z0, z1, top] of LANE_BALES) straw(s, x0, x1, FARM_Y, top, z0, z1, rand);
    });
  });

  // The cobra pots: two on their own, and the pair further on
  part(-Infinity, 22, (s) => {
    lathe(s, 2.7, 1.3, 34.6, potRows(1));
    lathe(s, 14.8, FARM_Y, 28, potRows(1));
    lathe(s, 47, FARM_Y, 49, potRows(1));
    lathe(s, 50.8, FARM_Y, 51, potRows(1));
  });
  // Each snake waits down in its pot, comes up out of it as the line gets near, and sways: [x, y, z, turn, lean, near, until]
  for (const [x, y, z, ry, lean, near, until] of [
    [2.7, 4, 34.6, 0.5, 0, 13, 22], [14.8, 2.4, 28, 0.5, 0, 13, 22], [47, 2.3, 49, 0.5, 0, 14, 22], [50.8, 2.3, 51, 0.9, 0, 11, 22],
    [72, 3, 76.5, 0.6, -0.7, 16, 26],
  ]) {
    const [cx, cz] = slide(x, z), from = nears(level, cx, cz, near);
    part(-Infinity, until, () => {
      const mesh = loose(bake(new Sculpt().at({}, snake)), x, y, z, ry);
      move(-Infinity, until, (b, t) => {
        const k = ease(b, from, from + 0.8);
        mesh.visible = k > 0;
        mesh.position.y = y - 3.4 * (1 - k);
        // upright through the neck of the pot, and only then leaning
        mesh.rotation.set(0, ry + k * (world.calm ? 0 : Math.sin(t * 1.7 + x) * 0.14), lean * ease(b, from + 0.6, from + 1.2));
      });
      return [mesh];
    });
  }

  // The line runs into the rake, which flips over the tips of its tines. Its pole comes down on the pot
  // on the crate, glances off and lands flat, clear of the path.
  const [rakeX, rakeZ] = slide(46.6, 58.6);
  const TOUCH = touches(level, rakeX - 2.6, rakeX, rakeZ - 1.1, rakeZ + 1.1), HIT = TOUCH + 0.31, FLAT = HIT + 0.24;
  part(-Infinity, 24, () => {
    const mesh = loose(bake(new Sculpt().at({}, (r) => rake(r, 14.5))), 46.6, 0, 58.6);
    move(-Infinity, 24, (b) => {
      const up = smooth(clamp01((b - TOUCH) / (HIT - TOUCH))), down = ease(b, HIT, FLAT);
      // a small bounce as it lands
      const bounce = b > FLAT && b < FLAT + 0.27 ? Math.sin(((b - FLAT) / 0.27) * Math.PI) * 0.07 : 0;
      mesh.rotation.set(0, -0.32 * up * (1 - down), -Math.PI * (0.9 * up + 0.1 * down) + bounce);
      mesh.position.z = rakeZ - 3 * up - 1.8 * down;
    });
    return [mesh];
  });
  // The first rake, by the hut
  part(-Infinity, 18, (s) => {
    s.at({ x: 3, y: 0.1, z: 5.4, ry: -1.57 }, () => rake(s, 13));
  });

  // The pot on the crate is knocked off, tumbles and breaks in two
  part(-Infinity, 24, () => {
    const pot = loose(new Sculpt().at({}, (p) => lathe(p, 0, -1.5, 0, potRows(1))), 57.6, 2.1, 58.6);
    // how far the pot was moved with the path, and so all its pieces
    const dx = pot.position.x - 57.6, dz = pot.position.z - 58.6;
    const half = (turn) => new Sculpt().at({}, (p) => {
      // half a pot, lying open
      const rows = potRows(1.05), sides = 9;
      const at = ([r, h], i) => [Math.cos((i / sides) * Math.PI * 2) * r, h - 1.5, Math.sin((i / sides) * Math.PI * 2) * r];
      for (let k = 0; k < 7; k++) {
        for (let i = turn; i < turn + 4 + (k % 2); i++) {
          p.quad(at(rows[k], i + 1), at(rows[k], i), at(rows[k + 1], i), at(rows[k + 1], i + 1), rows[k + 1][2] ?? POT);
          p.quad(at(rows[k], i), at(rows[k], i + 1), at(rows[k + 1], i + 1), at(rows[k + 1], i), "#6e3a24");
        }
      }
    });
    const shards = [[half(0), 60, 66.4, 2.5, 0.4], [half(4), 57.8, 68.8, -1.9, -0.7]].map(([h, x, z, rz, ry]) => {
      const mesh = kit.loose(h, x + dx, 0.4, z + dz);
      mesh.rotation.set(0, ry, rz);
      return { mesh, x, z, rest: mesh.quaternion.clone() };
    });
    move(-Infinity, 24, (b) => {
      pot.visible = b < HIT + 0.6;
      const u = clamp01((b - HIT) / 0.6);
      pot.position.set(57.6 + dx + 1.4 * u, 2.1 + 2.2 * u - 3.2 * u * u, 58.6 + dz + 8.4 * u);
      pot.rotation.set(u * 4.2, 0, -u * 1.3);
      const v = clamp01((b - HIT - 0.6) / 0.3);
      for (const d of shards) {
        d.mesh.visible = b >= HIT + 0.6;
        // the halves set out exactly where the pot was, turned and sized as it was
        d.mesh.position.set(59 + dx + (d.x - 59) * v, 1.1 - 0.5 * v + Math.sin(v * Math.PI) * 1.4, 67 + dz + (d.z - 67) * v);
        d.mesh.quaternion.copy(pot.quaternion).slerp(d.rest, v);
        d.mesh.scale.setScalar((1 + 0.05 * v) / 1.05);
      }
    });
    return [pot, ...shards.map((d) => d.mesh)];
  });

  // The pot hides the gem of beat 10.5 until it has broken
  const gem = level.gems.findIndex((g) => Math.abs(g.beat - FIRST - 10.5) < 0.05);
  if (gem >= 0) {
    const none = new (world.camera.matrixWorld.constructor)().makeScale(0, 0, 0);
    move(-Infinity, HIT + 0.9, () => {
      world.gems.setMatrixAt(gem, none);
      world.gems.instanceMatrix.needsUpdate = true;
    });
  }
}
