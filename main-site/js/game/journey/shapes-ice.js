// The Journey from the ice to the desert: the shapes both the scenery and the rules use. No drawing here.

import { around, area, pieces } from "../ground.js";
import { mulberry32 } from "../level.js";

const FIRST = 11.6325, R = Math.SQRT1_2;
const at = (across, ahead) => [(ahead + across) * R, (ahead - across) * R];
const middle = (p) => p.reduce((t, c) => [t[0] + c[0] / p.length, t[1] + c[1] / p.length], [0, 0]);

/* Ice sheets */

export const ICE_KINDS = ["shore", "wall", "berg", "floe", "drift"];
export const ICE_GAP = 0.9; // open water between two sheets
const WIDER = { berg: 1.06, wall: 1.03, floe: 1.02, drift: 1.02, shore: 1 };

// A sheet as wide as it is drawn
export function outline(c) {
  const k = c.grow ?? WIDER[c.kind] ?? 1, [x, z] = middle(c.poly);
  return c.poly.map(([a, b]) => [x + (a - x) * k, z + (b - z) * k]);
}

function clip(poly, nx, nz, d) {
  const out = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const da = a[0] * nx + a[1] * nz - d, db = b[0] * nx + b[1] * nz - d;
    if (da <= 0) out.push(a);
    if (da * db < 0) out.push(a.map((v, j) => v + ((b[j] - v) * da) / (da - db)));
  });
  return out;
}

// The smallest convex outline round some points
function hull(points) {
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

// Each edge of an outline as [nx, nz, d], facing out
const edges = (p) => {
  const way = Math.sign(area(p));
  return p.flatMap(([x, z], i) => {
    const [X, Z] = p[(i + 1) % p.length], len = Math.hypot(X - x, Z - z);
    if (len < 0.01) return [];
    const nx = ((Z - z) / len) * way, nz = ((x - X) / len) * way;
    return [[nx, nz, nx * x + nz * z]];
  });
};

// How much open water lies between two convex outlines, less than 0 if they cross
export function water(a, b) {
  let most = -Infinity;
  for (const [p, q] of [[a, b], [b, a]]) {
    for (const [nx, nz, d] of edges(p)) most = Math.max(most, Math.min(...q.map(([x, z]) => nx * x + nz * z - d)));
  }
  return most;
}

// Trims each sheet, and each rock after them, so it floats clear of the ones before.
export function separate(solids) {
  const bears = (s) => (s.bear ? 0 : 1);
  const order = [...ICE_KINDS.slice(0, 1), "bear", ...ICE_KINDS.slice(1), "rock", "crag"];
  const rank = (s) => order.indexOf(bears(s) ? s.kind : "bear");
  const sheets = [...solids].sort((a, b) => rank(a) - rank(b));
  // No sheet lies in the way of a ship
  const placed = SHIPS.map((ship) => ({
    kind: "ship", from: SHIP_BEATS[0] + FIRST, to: SHIP_BEATS[1] + FIRST,
    poly: hull(SHIP_BEATS.flatMap((b) => put(...shipAt(ship, b), SHIP_TURN, HULL))),
  })), gone = new Set();
  for (const s of sheets) {
    const rock = s.kind === "rock" || s.kind === "crag";
    const wide = s.grow ?? WIDER[s.kind] ?? 1;
    let poly = s.poly;
    const [x, z] = middle(poly);
    const pad = Math.max(0, wide - 1) * Math.max(...poly.map(([a, b]) => Math.hypot(a - x, b - z)));
    for (const o of placed) {
      // Rocks are only kept off the ice
      if (o.kind === "ship" && s.kind !== "drift") continue;
      if (rock && (o.kind === "rock" || o.kind === "crag")) continue;
      // Each shelf is one long sheet
      if (s.kind === "shore" && o.kind === "shore" && s.side === o.side) continue;
      if (s.from >= o.to || o.from >= s.to || poly.length < 3) continue;
      const other = outline(o);
      if (water(outline({ ...s, poly }), other) >= ICE_GAP) continue;
      const cuts = edges(other).map(([nx, nz, d]) => clip(poly, -nx, -nz, -(d + ICE_GAP + pad))).filter((c) => c.length > 2);
      poly = cuts.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0] ?? [];
    }
    if (poly.length < 3 || Math.abs(area(poly)) < 4) {
      gone.add(s);
      continue;
    }
    if (poly !== s.poly) {
      const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), [mx, mz] = middle(poly);
      Object.assign(s, {
        poly, way: Math.sign(area(poly)), size: Math.abs(area(poly)), x: mx, z: mz,
        x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs),
      });
    }
    placed.push(s);
  }
  return solids.filter((s) => !gone.has(s));
}

/* Polar bears, each on a sheet of its own */

// [across, ahead] at beat 24, size, step in its walk, which way it faces
export const BEARS = [[-13, 132, 1.55, 0, 5 * Math.PI / 4 - 0.15], [-34, 124, 0.65, 1.2, 5 * Math.PI / 4 - 0.5]];
export const BEAR_WALK = [8, 52], BEAR_SPEED = 0.14, BEAR_TOP = 0.95;

// The ground a bear covers at a beat
export function bearFeet([across, ahead, size, , face], beat) {
  const [x, z] = at(across, ahead), fx = Math.cos(face), fz = -Math.sin(face), gone = (beat - 24) * BEAR_SPEED;
  return [[-2.7, 0], [-2.2, -1.3], [2, -1.3], [4.7, -0.3], [4.7, 0.3], [2, 1.3], [-2.2, 1.3]]
    .map(([a, b]) => [x + fx * (gone + a * size) + fz * b * size, z + fz * (gone + a * size) - fx * b * size]);
}

// The sheet under a bear's whole walk, as [across, ahead]
export const bearSheet = (bear) => BEAR_WALK.flatMap((beat) => {
  const feet = bearFeet(bear, beat), [x, z] = middle(feet);
  return feet.map(([a, b]) => {
    const k = 1 + 0.8 / (Math.hypot(a - x, b - z) || 1);
    const X = x + (a - x) * k, Z = z + (b - z) * k;
    return [(X - Z) * R, (X + Z) * R];
  });
});

/* The two sailing ships */

// Its place, how far it sails a beat, the beat it gets there and how many beats it takes
export const SHIPS = [
  { across: -21, ahead: 278, dx: 1.25, dz: 1.15, there: 80, far: 14 },
  { across: -9, ahead: 324, dx: 1.15, dz: 0.65, there: 94, far: 12 },
];
export const SHIP_BEATS = [56, 104], SHIP_TURN = 0.14;

export function shipAt({ across, ahead, dx, dz, there, far }, beat) {
  const left = Math.max(0, Math.min(far, there - beat));
  return at(across - left * dx, ahead - left * dz);
}

// An outline drawn around its own middle, turned and put down
const put = (x, z, ry, pts) => {
  const c = Math.cos(ry), s = Math.sin(ry);
  return pts.map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
};
const box = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
const round = (r) => Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * 6.2832) * r, Math.sin((i / 8) * 6.2832) * r]);
const HULL = [[-9, -2.1], [-5, -2.8], [3, -2.6], [8, -1.3], [10.2, 0], [8, 1.3], [3, 2.6], [-5, 2.8], [-9, 2.1]];

/* The desert */

// The causeway under the path: [across, height]
export const BANK = [[13, -1.04], [6, -0.08], [0, -0.06], [-5.6, -0.08], [-9, -1.04]];
export const SAND_LOW = -1.05;

// Big dunes: [beat, across, ahead, height] along each crest
export const DUNES = [
  [[152, 8, 0, 0.6], [152, 16, -4, 2.6], [152, 30, -7, 1.6], [152, 44, -6, 0.2]],
  [[149, -13, 10, 0.3], [150, -22, 10, 2.6], [155, -32, 8, 3.4], [161, -40, 2, 0.4]],
  [[140, 20, 4, 0.3], [144, 24, -2, 2.6], [149, 17, -3, 1.8], [153, 13, 4, 0.2]],
  [[140, -11, 1, 0.1], [142, -19, -5, 2.4], [143, -30, -9, 0.6]],
  [[136, 36, -8, 0.6], [136, 23, 0, 2.6], [139, 15, 4, 0.2]],
  [[154, -9, 0, 0.1], [156, -17, -1, 1.8], [158, -28, 0, 2.4], [159, -34, 0, 0.4]],
];
export const duneAt = (across, ahead, h) => ({ across, ahead, y: -1.04 + h * 0.6 });
// How far the two faces of a crest reach, along the diagonal
export const duneFoot = (y) => [-3 - (y + 1) * 3, 3 + (y + 1) * 4];

// Rock slabs traced over the recording: [beat, foot, [[across, ahead, top], ...]]
export const MESAS = [
  [145, -1.3, [[-3.1,1.0,0.9],[-8.3,1.9,0.9],[-5.5,-4.7,0.9],[-4.0,-3.3,0.9],[-1.1,-1.5,0.9]]],
  [146, -1.3, [[1.1,-0.5,0.7],[-1.3,1.3,0.7],[-2.1,-1.9,0.7],[-0.0,-2.5,0.7]]],
  [144, -1.3, [[1.9,1.4,0.4],[0.1,1.7,0.4],[-1.1,-0.4,0.4],[0.4,-1.5,0.4]]],
  [145, -1.3, [[8.6,2.0,0.8],[3.9,10.1,0.8],[1.0,6.5,0.8],[4.4,-0.7,0.8]]],
  [156, -1.3, [[20.0,8.4,1.2],[7.0,24.2,1.2],[0.9,-2.2,1.2],[1.1,-11.0,1.2],[8.2,-11.0,1.2],[12.8,-4.0,1.2]]],
  [156, 1.0, [[14.8,0.2,3.0],[4.9,12.7,3.0],[2.6,-3.9,3.0],[10.2,-6.5,3.0]]],
  [152, -1.3, [[9.0,1.0,0.6],[5.2,7.0,0.6],[0.3,2.9,0.6],[-1.3,-2.3,0.6],[1.3,-5.0,0.6],[3.6,-6.2,0.6],[5.4,-3.8,0.6]]],
  [152, 0.4, [[4.2,-2.5,2.0],[3.2,1.8,2.0],[0.6,-0.1,2.0],[-0.1,-2.3,2.0],[2.1,-4.6,2.0]]],
  [148, -1.3, [[-3.5,4.0,1.4],[-6.1,5.2,1.4],[-10.0,3.1,1.4],[-8.2,0.5,1.4],[-7.0,-0.8,1.4],[-3.8,-0.3,1.4],[-3.5,1.1,1.4]]],
  [148, 1.2, [[-4.9,2.3,3.0],[-8.0,1.7,3.0],[-6.0,-0.2,3.0],[-4.4,-0.1,3.0]]],
  [148, 1.2, [[-3.9,3.1,2.4],[-5.1,3.0,2.4],[-4.2,-0.3,2.4],[-3.3,-0.3,2.4]]],
  [148, -1.3, [[7.3,0.8,1.2],[2.8,-0.5,2.4],[3.2,-3.3,1.6],[8.2,-3.6,0.7]]],
  [148, -1.3, [[1.2,-0.4,0.9],[-0.1,1.3,0.9],[-1.3,-0.0,0.9],[-0.1,-1.1,0.9]]],
  [150, -1.3, [[-1.4,1.5,0.8],[-5.3,-1.3,0.8],[-4.6,-2.7,0.8],[-1.2,-0.4,0.8]]],
  [151, -1.3, [[-1.2,8.2,1.0],[-7.1,4.2,1.0],[-6.3,-2.7,1.0],[-2.9,-1.5,1.0]]],
  [152, -1.3, [[8.9,0.5,0.9],[4.1,4.5,0.9],[-0.0,-0.2,0.9],[1.7,-2.4,0.9],[2.4,-3.1,0.9],[5.2,-3.1,0.9]]],
  [152, 0.7, [[4.8,-1.9,2.0],[3.0,1.5,2.0],[0.5,0.2,2.0],[2.8,-2.7,2.0]]],
  [153, -1.3, [[3.1,0.9,1.3],[1.8,2.7,1.3],[0.1,-0.8,1.3],[1.6,-1.6,1.3]]],
  [151, -1.3, [[-0.7,2.7,0.7],[-5.5,5.1,0.7],[-4.4,0.3,0.7],[-1.5,0.0,0.7]]],
  [153, -1.3, [[-1.6,-1.0,1.2],[-4.1,2.0,1.2],[-4.8,-1.2,1.2],[-2.9,-3.2,1.2]]],
  [152, -1.3, [[-2.3,2.9,0.5],[-3.9,4.4,0.5],[-4.3,1.5,0.5],[-2.9,0.3,0.5]]],
  [154, -1.3, [[-0.6,0.1,0.2],[-2.6,1.8,0.2],[-3.2,-0.6,0.2],[-1.4,-1.5,0.2]]],
  [156, -1.3, [[-1.9,-1.5,0.2],[-6.1,2.4,0.2],[-5.7,-2.5,0.2],[-2.4,-4.6,0.2]]],
  [163, -1.3, [[11.8,3.1,0.4],[6.2,9.1,0.4],[3.7,-6.3,0.4],[8.0,-9.0,0.4]]],
  [157, -1.3, [[10.2,-9.9,1.0],[22.2,7.9,1.0],[7.7,18.5,1.0],[3.7,5.5,1.0],[2.8,-4.2,1.0],[7.4,-9.5,1.0]]],
  [157, 0.8, [[10.9,-5.1,3.0],[14.6,0.2,3.6],[5.3,7.1,3.6],[3.2,1.3,3.0],[5.4,-0.4,2.6]]],
  [160, -1.3, [[10.4,8.1,1.0],[3.5,4.3,1.0],[-1.1,-1.5,1.0],[2.1,-5.4,1.0],[5.4,-3.6,1.0]]],
  [165, -1.3, [[19.5,8.4,0.8],[6.9,13.3,0.8],[4.6,-4.3,0.8],[13.4,-5.8,0.8]]],
  [156, -1.3, [[-0.8,0.8,0.4],[-3.2,2.5,0.4],[-4.4,0.8,0.4],[-2.0,-0.8,0.4]]],
  [155, -1.3, [[-0.0,0.6,0.6],[-1.8,1.4,0.6],[-2.7,-1.0,0.6],[-1.0,-2.4,0.6]]],
  [155, -1.3, [[-2.6,1.3,0.2],[-5.9,1.5,0.2],[-4.9,-1.3,0.2],[-3.4,-0.8,0.2]]],
  [156, -1.3, [[5.6,-0.8,5.6],[5.7,0.4,5.6],[3.2,4.7,5.6],[1.4,1.4,5.6],[1.3,-1.6,5.6],[3.7,-2.3,5.6]]],
  [155, -1.3, [[8.9,3.0,3.0],[3.4,4.5,3.0],[1.2,3.0,3.0],[1.0,1.3,3.0],[1.2,-0.7,3.0],[4.0,-0.8,3.0]]],
  [159, -1.3, [[9.0,3.2,2.2],[3.9,3.2,2.2],[1.3,-1.1,2.2],[2.2,-3.2,2.2],[5.9,-2.4,2.2]]],
  [157, -1.3, [[5.6,4.2,1.6],[2.6,2.7,1.6],[0.8,-1.7,1.6],[2.6,-2.7,1.6],[4.5,-1.0,1.6]]],
  [156, -1.3, [[-0.9,-0.3,0.3],[-3.1,1.4,0.3],[-4.1,0.3,0.3],[-1.5,-2.2,0.3]]],
  [157, -1.3, [[-3.2,0.7,0.4],[-5.8,-0.2,0.4],[-4.4,-2.5,0.4],[-3.0,-1.8,0.4]]],
  [159, -1.3, [[0.3,-1.4,0.2],[-2.8,1.5,0.2],[-3.4,-1.6,0.2],[-0.6,-3.6,0.2]]],
  [161, -1.3, [[12.3,1.7,2.6],[12.0,5.0,3.2],[4.7,6.6,2.6],[4.4,3.7,2.0],[9.4,2.3,2.2],[8.5,-1.1,2.0]]],
  [165, -0.1, [[8.1,6.6,1.7],[4.4,9.6,1.7],[1.9,-4.1,1.7],[4.1,-4.8,1.7]]],
  [165, -1.3, [[16.7,5.6,1.0],[9.6,7.0,1.0],[5.3,0.2,1.0],[10.1,-0.8,1.0]]],
  [167, -0.1, [[8.1,0.6,1.8],[5.6,1.8,1.8],[2.2,-4.3,1.8],[4.3,-4.9,1.8]]],
  [168, -0.1, [[4.7,1.0,1.0],[0.9,1.4,1.0],[0.0,-1.9,1.0],[2.7,-2.8,1.0]]],
  [165, -1.3, [[14.4,1.6,1.6],[9.3,4.0,2.8],[7.1,5.2,1.8],[5.0,2.3,0.8],[11.0,-0.7,0.8]]],
];

// Raised rock never reaches over the path.
function offPath(level, poly, gap) {
  const flat = (p) => p.map((v) => [v[0], v[2]]);
  const cut = (p, nx, nz, d) => {
    const out = [];
    p.forEach((a, i) => {
      const b = p[(i + 1) % p.length];
      const da = a[0] * nx + a[2] * nz - d, db = b[0] * nx + b[2] * nz - d;
      if (da <= 0) out.push(a);
      if (da * db < 0) out.push(a.map((v, j) => v + ((b[j] - v) * da) / (da - db)));
    });
    return out;
  };
  for (const t of level.tiles) {
    const sides = [[1, 0, t.x0 - gap], [-1, 0, -t.x1 - gap], [0, 1, t.z0 - gap], [0, -1, -t.z1 - gap]];
    if (sides.some(([x, z, d]) => cut(poly, -x, -z, -d).length < 3)) continue;
    poly = sides.map((c) => cut(poly, ...c)).filter((c) => c.length > 2)
      .sort((a, b) => Math.abs(area(flat(b))) - Math.abs(area(flat(a))))[0] ?? [];
    if (!poly.length) break;
  }
  return poly;
}

// Every rock of the desert: { top: [[x, y, z]], foot, edge, flare, colour }, `carry` for those under the path
const made = new WeakMap();
export function desertRocks(level) {
  if (made.has(level)) return made.get(level);
  const rand = mulberry32(level.def.seed + 211);
  const pick = (a, b) => a + rand() * (b - a);
  const any = (list) => list[Math.floor(rand() * list.length)];
  const { beside } = around(level, FIRST);
  const out = [];
  for (const [b, foot, rim] of MESAS) {
    const edge = foot > -1 ? 0.25 : 0.4;
    const top = rim.map(([across, ahead, y]) => {
      const p = beside(b, across, ahead);
      return [p.x, y, p.z];
    });
    out.push({ top: offPath(level, top, 0.8 + edge), foot, edge, flare: foot > -1 ? 0.2 : 0.5 });
  }
  // Loose rocks further off, into the haze
  for (const c of pieces(level, { first: FIRST, from: 150, to: 166, size: 6, reach: 13, gap: 1.8, rand })) {
    if (c.beat <= 150 || c.beat >= 166 || Math.abs(c.across) < 5 || rand() < (c.beat < 160 ? 0.72 : 0.6) || c.across < -9) continue;
    const tall = pick(-0.4, 1.4);
    const top = c.poly.map(([x, z]) => [x, tall + pick(-0.4, 0.4), z]);
    out.push({ top: offPath(level, top, 1.2), foot: -1.3, edge: 0.4, flare: 0.5, colour: any(["#ffa45c", "#f89a55", "#ffad68"]) });
  }
  // From 160 the tops of the rock carry the path: orange right up to it and just under it.
  for (const t of level.tiles) {
    const b = t.beat - FIRST;
    if (b < 159 || b >= 169) continue;
    const wide = b < 160 ? 0.4 : 1;
    // Left of the screen is +x and -z, where the rock spreads furthest.
    const x0 = t.x0 - pick(0.3, 0.9), x1 = t.x1 + pick(1.5, 5) * wide;
    const z0 = t.z0 - pick(1.5, 5) * wide, z1 = t.z1 + pick(0.3, 0.9);
    const y = () => pick(-0.12, -0.05);
    const top = [
      [x0, y(), z0 + pick(0, 1)], [(x0 + x1) / 2, y(), z0 - pick(0, 1.2)], [x1, y(), z0 + pick(0, 1.5)],
      [x1 + pick(0, 1.2), y(), (z0 + z1) / 2], [x1 - pick(0, 1), y(), z1], [x0 + pick(0, 0.5), y(), z1],
    ];
    out.push({ top, foot: -14, edge: 0.2, flare: -0.1, colour: any(["#ffa45c", "#ff9e58", "#ffaa63"]), carry: true });
  }
  const list = out.filter((r) => r.top.length > 2);
  // Each comes up out of the sand a little ahead of the line, and sinks as the canyon opens.
  const { spot } = around(level, FIRST), way = [];
  for (let b = 100; b <= 200; b += 0.25) {
    const p = spot(b);
    way.push([b, (p.x + p.z) * R]);
  }
  const reach = (far) => (way.find((w) => w[1] >= far) ?? way[way.length - 1])[0];
  list.forEach((r, i) => {
    const ahead = r.top.map((p) => (p[0] + p[2]) * R);
    const come = reach(Math.min(...ahead)) - 8 + (i % 4) * 0.25;
    r.come = come > 125 ? come : 100;
    r.go = (r.carry ? Math.max(169, reach(Math.max(...ahead)) + 1) : 168.4) + (i % 5) * 0.2;
  });
  made.set(level, list);
  return list;
}

// An outline pushed out from its middle
const spread = (pts, by) => {
  const [x, z] = middle(pts);
  return pts.map(([a, b]) => {
    const k = 1 + by / (Math.hypot(a - x, b - z) || 1);
    return [x + (a - x) * k, z + (b - z) * k];
  });
};

/* What holds the line up or stops it, beside the path */

export function iceGrounds(level) {
  const out = [];
  const { spot, centre, beside } = around(level, FIRST);
  const add = (pts, top, from, to, bottom = top - 3) => out.push({ pts, top, bottom, from: from + FIRST, to: to + FIRST });

  // Ice and black rock, as trimmed
  for (const s of level.solids) {
    if ([...ICE_KINDS, "rock", "crag"].includes(s.kind)) out.push({ pts: s.poly, top: s.top, bottom: -3, from: s.from, to: s.to });
  }
  for (const [i, ship] of SHIPS.entries()) {
    for (let b = SHIP_BEATS[0]; b < SHIP_BEATS[1];) {
      const next = b >= ship.there ? SHIP_BEATS[1] : b + 0.25;
      add(put(...shipAt(ship, (b + Math.min(next, ship.there)) / 2), SHIP_TURN, HULL), 2.4, b, next, -3);
      b = next;
    }
  }
  // Wreckage and the rocks tumbling in the storm
  add(put(290.3, 284, (-3 * Math.PI) / 4, box(7.2, 3.5)), 2.5, 106, 126, -2);
  add(put(308.6, 291, (-3 * Math.PI) / 4, box(5.4, 3)), 2.5, 106, 126, -2);
  for (const [b, across, ahead] of [[115, -17, 2], [117, -21, 5], [118, -15, 9]]) {
    const p = beside(b, across, ahead);
    add(put(p.x, p.z, 0, round(1.3)), 1.6, 108, 126, -2);
  }

  // Sand: flat far and wide, then the causeway and its sides in small steps
  const a = centre(124), end = centre(167), drop = centre(160.5), step = 7;
  const X0 = a.x - 60, Z0 = a.z - 60, N = 34;
  for (let i = 0; i < N; i++) {
    let run = null;
    for (let j = 0; j <= N; j++) {
      const x = X0 + i * step, z = Z0 + j * step;
      const mx = x + step / 2 - drop.x, mz = z + step / 2 - drop.z;
      const sand = j < N && (x + z - end.x - end.z) * R <= 0 && !((mx + mz) * R > 0 && (mx - mz) * R < 2);
      if (sand) run ??= z;
      else if (run !== null) {
        add([[x, run], [x + step, run], [x + step, z], [x, z]], SAND_LOW + 0.06, 124, 168);
        run = null;
      }
    }
  }
  const lane = (b, from, to) => {
    const p = centre(b), q = centre(b + 1);
    return [[p.x + from * R, p.z - from * R], [q.x + from * R, q.z - from * R], [q.x + to * R, q.z - to * R], [p.x + to * R, p.z - to * R]];
  };
  const STEPS = 5;
  for (let b = 124; b < 163; b++) {
    add(lane(b, BANK[1][0], b >= 160 ? BANK[2][0] : BANK[3][0]), BANK[2][1], 124, 168);
    for (const [high, low] of b >= 160 ? [[1, 0]] : [[1, 0], [3, 4]]) {
      const [a0, y0] = BANK[high], [a1, y1] = BANK[low];
      for (let k = 0; k < STEPS; k++) add(lane(b, a0 + ((a1 - a0) * k) / STEPS, a0 + ((a1 - a0) * (k + 1)) / STEPS), y0 + ((y1 - y0) * (k + 0.5)) / STEPS, 124, 168);
    }
  }

  // Dunes, in steps the line can run up
  for (const crest of DUNES) {
    const line = crest.map(([b, across, ahead, h]) => {
      const d = duneAt(across, ahead, h), p = beside(b, d.across, d.ahead);
      return [p.x, d.y, p.z];
    });
    for (let i = 1; i < line.length; i++) {
      const [p, q] = [line[i - 1], line[i]];
      for (let h = SAND_LOW + 0.2; h < Math.max(p[1], q[1]); h += 0.2) {
        const cut = (h - p[1]) / (q[1] - p[1] || 1);
        const t = [p[1] > h ? 0 : cut, q[1] > h ? 1 : cut];
        const face = (k, side) => {
          const x = p[0] + (q[0] - p[0]) * k, y = p[1] + (q[1] - p[1]) * k, z = p[2] + (q[2] - p[2]) * k;
          const over = (duneFoot(y)[side] * Math.max(0, y - h)) / (y - SAND_LOW);
          return [x + over * R, z + over * R];
        };
        add([face(t[0], 0), face(t[1], 0), face(t[1], 1), face(t[0], 1)], h, 124, 168);
      }
    }
  }

  // Rock slabs, as wide as they are where the line would meet them
  const windows = (r) => [Math.max(123.5, r.come + 2), r.go];
  for (const r of desertRocks(level)) {
    const top = r.top.reduce((t, p) => t + p[1] / r.top.length, 0), lip = top - r.edge * 1.1;
    const low = r.flare * Math.max(0, Math.min(1, (lip + 0.06) / (lip - r.foot || 1)));
    add(spread(r.top.map((p) => [p[0], p[2]]), r.edge + low), top - 0.02, ...windows(r), r.foot - 1);
  }

  // The ruins
  const DIAG = -Math.PI / 4;
  const stand = (b, across, ahead, ry, pts, top, from = 123.5, to = 146, bottom = -2) => {
    const p = beside(b, across, ahead);
    add(put(p.x, p.z, ry, pts), top, from, to, bottom);
  };
  for (const [b, across, ahead, ry] of [[132, -6.3, 0.8, 0.3], [131, 7.3, -1.2, 0.5], [128, 2.6, 0.5, 0.2], [136.5, -11, 6, 1]]) stand(b, across, ahead, ry, box(2.7, 2.7), 2.5);
  stand(127.6, 4.8, 1.8, DIAG, [[-5.5, -0.8], [-2.5, -1.7], [5.5, -0.9], [5.5, 0.9], [-2.5, 1.7], [-5.5, 0.8]], 1.4);
  stand(134.6, -5.6, 2, DIAG - 0.35, [[-4, -1], [1, -1.7], [4, -0.5], [4, 0.5], [1, 1.7], [-4, 1]], 1.2);
  stand(134, 8, -1.4, 0, round(0.3), 1.9);
  stand(136, 3.2, -1.7, 2.4, round(0.8), 1.8);
  for (const [b, across, ahead] of [[138, -5.6, 0], [139, -11.5, -1.5]]) stand(b, across, ahead, DIAG + 0.3, box(3, 2.3), 1);
  for (const [b, across, ahead] of [[143, -8, 2], [144, -13.5, 0.5]]) stand(b, across, ahead, DIAG + 0.3, box(3.4, 2.6), 0.8);

  // The tomb wall
  const x = 2.4 + spot(132).x, z = spot(132).z;
  for (const [from, to] of [[-6, -2.7], [2.6, 4.4]]) add([[x, z + from], [x + 2.1, z + from], [x + 2.1, z + to], [x, z + to]], 6.4, 123.5, 140, -2);

  // Cacti, from when they stand, and the round ones
  for (const [b, across, ahead, tall, , , born] of CACTI) stand(b, across, ahead, 0, round((0.62 * tall) / 7.4), tall, born + 0.3, 153);
  for (const [b, across, ahead, wide] of BALLS) stand(b, across, ahead, 0, round(wide * 0.45), wide * 0.8, 139.3, 153);

  // The navy wall, where it crosses the height of the line
  for (const [b, deep, , face] of WALL) {
    const cross = face.flatMap(([a0, y0], i) => {
      const [a1, y1] = face[(i + 1) % face.length];
      return (y0 > 0) !== (y1 > 0) ? [a0 + ((a1 - a0) * y0) / (y0 - y1)] : [];
    });
    if (cross.length < 2) continue;
    const p = beside(Math.floor(b), 0, (b % 1) * level.upb);
    const [lo, hi] = [Math.min(...cross), Math.max(...cross)];
    const corner = (across, d) => [p.x + (across + d) * R, p.z + (d - across) * R];
    add([corner(lo, 0), corner(hi, 0), corner(hi, deep), corner(lo, deep)], Math.max(...face.map((v) => v[1])), 148, 170.3, Math.min(...face.map((v) => v[1])));
  }
  return out;
}

// The navy wall, traced too: [beat of its face, depth, tone, [[across, height], ...]]
export const WALL = [
  [167, 5, 0, [[-7.2,2.5],[-15.5,1.6],[-19.6,0.7],[-24.5,-2.5],[-26.0,-4.8],[-27.7,-18.2],[-19.0,-19.0],[-10.9,-12.0]]],
  [168.5, 4, 1, [[-5.1,7.8],[-10.1,7.4],[-15.0,6.4],[-15.6,0.1],[-6.9,1.1]]],
  [166.6, 0.8, 0, [[-4.9,4.8],[-5.9,5.0],[-7.2,4.3],[-8.9,-14.6],[-7.8,-26.6],[-5.9,-18.5]]],
  [166.8, 1, 1, [[-3.0,3.6],[-4.4,3.7],[-5.3,-4.4],[-3.5,-8.4],[-2.8,-2.3]]],
  [167.5, 2, 1, [[-2.2,-0.2],[-3.4,3.2],[-5.2,3.4],[-5.5,-0.3],[-3.4,-1.6]]],
  [170, 3, 0, [[5.2,-4.4],[0.8,-1.3],[-4.8,-2.2],[-4.0,-6.9],[0.3,-5.6]]],
  [169.5, 1.5, 1, [[3.4,-1.7],[0.2,3.2],[-0.5,2.1],[2.1,-2.2]]],
  [167.5, 4, 2, [[-9.5,-8.0],[-18.2,-16.8],[-17.6,-34.3],[-11.9,-45.0],[-8.2,-26.1]]],
  [173, 5, 3, [[22.2,21.5],[8.5,21.5],[7.4,-17.9],[21.7,-11.7]]],
  [174, 5, 4, [[9.1,22.7],[-5.8,22.7],[-8.2,-6.9],[9.0,-20.1]]],
];

// [beat, across, ahead, tall, lean across, lean ahead, the beat it sprouts]
export const CACTI = [
  [137, 4.3, 0.4, 5.8, 0, 0, 137.07], [138, -3.4, 0, 6.8, 0, 0, 137.67], [140, 3.4, 0.4, 4.6, 0.3, 0.45, 138.1],
  [142, -4.8, -1.6, 6.6, 0, 0, 138.6], [141, -5.8, -2, 7.8, 0.12, 0, 140.5], [142, -3.3, 0.2, 6.4, -0.05, 0.15, 141],
  [141, 5, 3.3, 4.2, 0.1, 0, 141.5], [142, 3.1, 1, 5.4, 0.1, -0.05, 141.8], [145, 3, -0.8, 5.8, 0.1, 0, 142],
  [145, 4.3, 0.2, 5.3, 0, 0, 142.5], [146, -4.2, 1, 5.2, 0, 0, 143], [142, 2.3, 0.5, 6.2, 0.6, -0.3, 142.5],
  [143, 6.4, 0, 5, 0.9, 1.3, 143.5], [143, -5.2, 0.8, 7, -4.5, 1.8, 143.6],
];
// Round cacti: [beat, across, ahead, how wide]
export const BALLS = [[142, 7.8, -0.5, 1], [141, 7.5, 0.5, 0.8], [143, 6, 2, 0.9], [144, 8.5, -1, 1], [145, -5.5, 1, 0.8]];
