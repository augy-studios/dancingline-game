// The palace gardens on festival night, beats 186 to the end: lamp towers, fountains that
// dance on the melody, elephants with lanterns, sky lanterns, the palace and fireworks.

import { Group, BoxGeometry, Color, Euler, Matrix4, OctahedronGeometry, PlaneGeometry, Quaternion, Vector3 } from "../../../vendor/three.min.js";
import { painted, Sculpt } from "../sculpt.js";
import { at, banks, DOOR, FRONT, gardenPlan, MID, road, START, TOWERS } from "./festival-plan.js";
import { clamp01, ease, FIRST, glow, smooth } from "./kit.js";

const R = Math.SQRT1_2;
// Ground is measured along the last straight: `u` forward, `v` to the left.
const P = (u, v, y) => [(u + v) * R, y, (u - v) * R];
const BEFORE = 181.4; // video beat the garden starts to come up out of the water

const GRASS = "#3d6274", SLAB = "#7c6f9c", LIP = "#c79ab0", WALL = "#4a3a66", FADE = "#1b1f4a";
const GOLD = "#ffc24a", ROSE = "#e23c8a", TEAL = "#27c4b8", MARIGOLD = "#ffae2b", WARM = "#ffd27a";
const WHITE = "#e0889a", SHADE = "#b25e82", DARK = "#4e2a55", TRIM = "#ffe3b0", ROOF = "#1fa89c", ROOF2 = "#147280";
const SHOTS = [MARIGOLD, ROSE, TEAL, "#ffe27a", "#a88aff"];
// Fireworks over the garden on the strong notes: video beat, ahead of the line, to its left, height, size, colour
const EARLY = [
  [201.25, 40, 16, 13, 8, 0], [202.25, 44, -17, 15, 8, 1], [204.25, 42, 18, 14, 9, 2], [206, 46, -18, 17, 9, 3], [207.25, 44, 19, 16, 9, 4],
  [208.25, 48, -18, 19, 10, 0], [210, 44, 19, 17, 10, 1], [210, 56, -24, 22, 8, 2], [210.75, 50, -18, 20, 10, 2], [212, 46, 19, 19, 10, 3],
  [212.75, 52, -19, 22, 11, 4], [213.5, 46, 20, 18, 10, 1], [214, 50, -20, 21, 11, 0], [214, 62, 22, 26, 9, 3], [215.25, 52, 17, 22, 12, 2], [216.25, 48, -17, 21, 12, 1],
];
// Over the palace: video beat, u, to the left of the way in, height, size, colour
const LATE = [
  [217, 1446, -40, 26, 12, 4], [217.6, 1452, 48, 28, 15, 3], [217.6, 1452, -48, 28, 15, 2], [218.5, 1462, 26, 44, 15, 1], [219, 1462, -34, 40, 14, 4],
  [219.5, 1466, 40, 46, 17, 0], [220.25, 1460, -44, 42, 16, 2],
  [220.8, 1476, 0, 62, 34, 3], [220.8, 1470, 60, 40, 22, 1], [220.8, 1470, -60, 40, 22, 0], [221.6, 1480, 30, 58, 20, 2], [222.25, 1480, -30, 56, 20, 4],
  [223, 1476, 6, 66, 30, 1], [224, 1470, 56, 46, 22, 3], [224.75, 1470, -56, 50, 22, 2],
];

// The camera drawing back over the end: video beat, place (u, v, height), how far down it looks, lens
const PULL = [
  [218, 1376, -130, 33, 43, 74], [218.5, 1355, -130, 29, 34, 76], [219.5, 1343, -130, 40, 32, 77], [220.25, 1319, -130, 41, 26, 77],
  [221, 1299, -130, 33, 17, 77], [222, 1280, -131, 27, 12, 78], [223, 1278, -131.8, 18, 7.7, 79],
];

// The end camera at beat `b`: a smooth curve through its keys that never overshoots one
function drawn(b) {
  let i = 0;
  while (i + 2 < PULL.length && PULL[i + 1][0] < b) i++;
  const a = PULL[i], c = PULL[i + 1], step = c[0] - a[0];
  const t = clamp01((b - a[0]) / step), t2 = t * t, t3 = t2 * t;
  return a.map((from, n) => {
    const slope = (p, q) => (p && q ? (q[n] - p[n]) / (q[0] - p[0]) : 0);
    const lean = (x, y) => (x * y > 0 ? (2 * x * y) / (x + y) : 0);
    const here = slope(a, c), m0 = lean(slope(PULL[i - 1], a), here) * step, m1 = lean(here, slope(c, PULL[i + 2])) * step;
    return (2 * t3 - 3 * t2 + 1) * from + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[n] + (t3 - t2) * m1;
  });
}

// Rings of a shape turned about an upright axis: [height, radius, colour]
function lathe(s, x, z, rings, sides = 8, turn = 0) {
  const at = (i, y, r) => { const t = turn + (i / sides) * Math.PI * 2; return [x + Math.cos(t) * r, y, z + Math.sin(t) * r]; };
  for (let k = 0; k + 1 < rings.length; k++) {
    const [y0, r0, colour] = rings[k], [y1, r1] = rings[k + 1];
    for (let i = 0; i < sides; i++) s.quad(at(i, y0, r0), at(i, y1, r1), at(i + 1, y1, r1), at(i + 1, y0, r0), colour);
  }
}

// How high a pointed arch is at `x` from its middle
const arch = (x, half, spring, apex) => spring + (apex - spring) * (1 - Math.min(1, Math.abs(x) / half) ** 1.7);

// Flat wall facing back down the path, between two heights that vary with x
function face(s, z, x0, x1, n, low, high, colour) {
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n;
    s.quad([b, low(b), z], [a, low(a), z], [a, high(a), z], [b, high(b), z], colour);
  }
}

// An upright pointed window or door, facing back down the path
const pane = (s, x, y, z, w, h, colour) => face(s, z, x - w / 2, x + w / 2, 6, () => y, (p) => arch(p - x, w / 2, y + h * 0.6, y + h), colour);

// A little open pavilion with a ribbed bell roof
function pavilion(s, x, y, z, r) {
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * Math.PI * 2;
    s.pole([x + Math.cos(t) * r * 0.75, y, z + Math.sin(t) * r * 0.75], [x + Math.cos(t) * r * 0.75, y + r * 1.3, z + Math.sin(t) * r * 0.75], r * 0.1, TRIM, r * 0.1, 4);
  }
  dome(s, x, y + r * 1.3, z, r);
}
function dome(s, x, y, z, r) {
  lathe(s, x, z, [[y - 0.1, r * 0.8, TRIM], [y + r * 0.1, r * 1.3, GOLD], [y + r * 0.28, r * 1.02, ROOF], [y + r * 0.75, r * 0.82, ROOF2], [y + r * 1.15, r * 0.34, ROOF], [y + r * 1.45, r * 0.14, GOLD], [y + r * 1.6, r * 0.22, GOLD], [y + r * 1.8, 0, GOLD]], 8, Math.PI / 8);
  s.pole([x, y + r * 1.75, z], [x, y + r * 2.4, z], r * 0.05, GOLD, 0.03, 4);
}

// The palace in its own space: x to the left, z away from the line, the doorway at the origin.
// Its walls stand where the grounds expect them; `rows` gets the windows, one list for each storey.
function palace(s, rows) {
  const flat = (y) => () => y;
  const window_ = (row, x, y, z, w, h, turn) => {
    const to = rows[row];
    if (turn) return to.at(turn, () => pane(to, x, y, z, w, h, "#ffffff"));
    pane(to, x, y, z, w, h, "#ffffff");
  };
  // platform and its gold rim
  s.prism([[-55, -30], [55, -30], [55, 66], [-55, 66]], -7, 0.34, { cap: "#7a5c88", high: "#6a4a78", low: "#3c2a50" });
  for (const [x, z, w, d] of [[0, -29.4, 110, 1.2], [-54.4, 18, 1.2, 96], [54.4, 18, 1.2, 96]]) {
    s.at({ x, z, y: 0.34 }, () => s.box(w - 0.1, 0.12, d - 0.1, GOLD, GOLD, GOLD, true));
  }
  const block = (poly, lo, hi, cap = SHADE) => s.prism(poly, lo, hi, { cap, high: WHITE, low: SHADE });
  for (const k of [-1, 1]) {
    block([[6 * k, 1.5], [21 * k, 1.5], [28 * k, 9], [28 * k, 46], [20 * k, 55], [6 * k, 55]], 0.3, 29);
    // the porch beside the arch, with a pavilion on top
    block([[8 * k, -2], [13.5 * k, -2], [13.5 * k, 1.5], [8 * k, 1.5]], 0.3, 32);
    pavilion(s, 10.75 * k, 32, -0.2, 2.7);
    // ledges between the storeys
    for (const y of [9.6, 18.6]) {
      s.at({ x: 17.2 * k, y, z: 1.2 }, () => s.box(7.6, 0.8, 1, TRIM, GOLD));
      s.at({ x: 24.5 * k, y, z: 5.1, ry: -0.82 * k }, () => s.box(10, 0.8, 1, TRIM, GOLD));
    }
    // teeth along the roof
    for (let x = 14.4; x < 21; x += 1.7) s.at({ x: x * k, y: 29, z: 1.9 }, () => s.box(1, 1.4, 0.7, TRIM, GOLD, GOLD, true));
    for (let z = 11; z < 46; z += 3.4) s.at({ x: 27.6 * k, y: 29, z }, () => s.box(0.7, 1.4, 1.8, TRIM, GOLD, GOLD, true));
    for (const [row, y] of [[0, 2], [1, 11], [2, 20.2]]) {
      for (const x of [15.6, 19.2]) {
        pane(s, x * k, y - 0.4, 1.32, 3, 7.4, TRIM);
        window_(row, x * k, y, 1.22, 2.2, 6.4);
      }
      for (const x of [-2.6, 2.6]) {
        const turn = { x: 24.5 * k, z: 5.25, ry: -0.82 * k };
        s.at(turn, () => pane(s, x, y - 0.4, -0.16, 3, 7.4, TRIM));
        window_(row, x, y, -0.24, 2.2, 6.4, turn);
      }
      window_(row, 10.75 * k, y + 1, -2.12, 2.6, 6);
    }
    window_(3, 10.75 * k, 27, -2.12, 2.2, 4);
    // corner pavilions
    pavilion(s, 21 * k, 29, 3.6, 2.4);
    pavilion(s, 25.6 * k, 29, 10, 2.1);
    pavilion(s, 25.6 * k, 29, 44, 2.1);
  }
  // over the hall and behind it
  block([[-6, 1.5], [6, 1.5], [6, 55], [-6, 55]], 19, 29);
  block([[-6, 19], [6, 19], [6, 55], [-6, 55]], 0.3, 19);
  // the great arch: its frame above, then the wall round the door
  face(s, -2, -8, 8, 16, (x) => arch(x, 8, 15, 24), flat(32), WHITE);
  s.quad([-13.5, 32, -2], [13.5, 32, -2], [13.5, 32, 1.5], [-13.5, 32, 1.5], SHADE);
  face(s, -2.15, -8, 8, 16, (x) => arch(x, 8, 15, 24), (x) => arch(x, 8, 15, 24) + 0.7, GOLD);
  face(s, -2.15, -13.5, 13.5, 1, flat(31), flat(32.4), GOLD);
  for (let x = -7; x <= 7; x += 2) window_(3, x, 28, -2.2, 1.3, 2.6);
  face(s, 0.6, -8, -5.6, 3, flat(0.3), (x) => arch(x, 8, 15, 24), SHADE);
  face(s, 0.6, 5.6, 8, 3, flat(0.3), (x) => arch(x, 8, 15, 24), SHADE);
  face(s, 0.6, -5.6, 5.6, 14, (x) => arch(x, 5.6, 12, 18), (x) => arch(x, 8, 15, 24), SHADE);
  // the underside and sides of the arch
  for (let i = 0; i < 16; i++) {
    const a = -8 + i, b = a + 1;
    s.quad([a, arch(a, 8, 15, 24), -2], [b, arch(b, 8, 15, 24), -2], [b, arch(b, 8, 15, 24), 0.6], [a, arch(a, 8, 15, 24), 0.6], DARK);
  }
  for (const k of [-1, 1]) {
    const q = [[8 * k, 0.3, -2], [8 * k, 0.3, 0.6], [8 * k, 15, 0.6], [8 * k, 15, -2]];
    s.quad(...(k > 0 ? q : q.reverse()), SHADE);
  }
  // a tower of three storeys over the hall, each under its own wide eave
  for (const [n, y, r, h] of [[0, 29, 11, 8], [1, 39.2, 8, 7], [2, 48.4, 5.4, 6]]) {
    lathe(s, 0, 18, [[y - 0.2, r, SHADE], [y + h, r * 0.94, WHITE]], 8, Math.PI / 8);
    lathe(s, 0, 18, [[y + h, r * 0.94, TRIM], [y + h, r + 1.8, GOLD], [y + h + 0.7, r + 1.6, ROOF], [y + h + 2.2, r * 0.7, ROOF2]], 8, Math.PI / 8);
    // windows on the three faces that show
    for (const t of [-1, 0, 1]) {
      const turn = { z: 18, ry: (t * Math.PI) / 4 };
      for (const x of n < 2 ? [-1.5, 1.5] : [0]) window_(n === 0 ? 3 : 4, x, y + 2, -r * 0.93 - 0.15, 1.7, h - 3, turn);
    }
    if (n < 2) for (const k of [-1, 1]) pavilion(s, k * r * 0.95, y + h + 0.7, 18 - r * 0.5, 1.5 - n * 0.3);
  }
  pavilion(s, 0, 56.4, 18, 4);
  // round towers at the four corners
  for (const [x, z] of [[-49.5, -26], [49.5, -26], [-43, 52], [43, 52]]) {
    lathe(s, x, z, [[-6, 3.3, SHADE], [1.4, 3.3, SHADE], [1.4, 2.8, WHITE], [36, 2.5, WHITE]], 10);
    for (const y of [11, 23, 34.6]) lathe(s, x, z, [[y - 0.9, 2.6, SHADE], [y, 3.3, TRIM], [y + 0.7, 3.3, GOLD], [y + 0.7, 2.5, TRIM]], 10);
    for (const [row, y] of [[0, 3], [1, 13.5], [2, 25.5]]) window_(row, x, y, z - 2.95, 1.5, 4.5);
    pavilion(s, x, 36, z, 2.7);
    // low walls between the towers and the palace
    if (z < 0) continue;
  }
  for (const k of [-1, 1]) {
    s.at({ x: 38.5 * k, z: 34 }, () => s.box(21, 7, 2, TRIM, WHITE, SHADE, true));
    for (let x = 30; x < 48; x += 4.2) window_(0, x * k, 1.2, 32.8, 2.2, 4.6);
  }
}

// An elephant's body, head and cloth, facing +z, its feet on the ground
function elephant(s, rand) {
  const skin = "#9a96c4", low = "#5c5688";
  s.at({ y: 3, z: -0.2 }, () => s.rock(rand, 3, 2.7, 4.4, skin, { low, rough: 0.12 }));
  s.at({ y: 3.9, z: 2.2 }, () => s.rock(rand, 2, 2.1, 1.8, skin, { low, rough: 0.1 }));
  for (const k of [-1, 1]) {
    s.quad([k * 0.7, 4.8, 2], [k * 2, 4.6, 1.7], [k * 1.8, 2.9, 1.8], [k * 0.7, 3.4, 2.1], "#b4a4d0", "#c87aa8");
    s.pole([k * 0.45, 3.3, 2.9], [k * 0.75, 2.7, 3.8], 0.17, "#fff2d8", 0.04, 4);
    s.at({ x: k * 0.5, y: 4.3, z: 3.02 }, () => s.box(0.2, 0.2, 0.12, "#201438"));
  }
  // the cloth over its back and the cap on its head
  s.prism([[-1.3, -1.4], [1.3, -1.4], [1.3, 1], [-1.3, 1]], 4.05, 4.5, { cap: ROSE, high: ROSE, low: "#a02868" });
  for (const k of [-1, 1]) {
    s.at({ x: k * 1.45, y: 3.4, z: -0.2 }, () => s.box(0.14, 1.6, 2.4, GOLD, ROSE));
    s.at({ x: k * 1.55, y: 2.6, z: -0.2 }, () => s.box(0.1, 0.25, 2.5, GOLD));
  }
  s.at({ y: 4.9, z: 2.35 }, () => s.box(1, 0.25, 1, GOLD, MARIGOLD));
  s.pole([0, 3.6, -2.3], [0, 2.2, -2.75], 0.14, low, 0.05, 4);
}

// A shape for instancing, from flat triangles
function shape(draw) {
  const s = new Sculpt();
  draw(s);
  return s.geometry();
}

export function garden(kit) {
  const { world, level, part, loose, move, pick, rand, spot, group, parts, basic, owned } = kit;

  const way = road(spot), plan = gardenPlan(spot);
  const { near, far: out, ts } = banks(spot);
  const jags = new Map();
  const jag = (u, side) => {
    const k = `${Math.floor(u / 7)}:${side}`;
    if (!jags.has(k)) jags.set(k, pick(-4, 4));
    return jags.get(k);
  };
  const edge = (u, side) => MID + side * (135 + jag(u, side));
  const wall = (s, a, b, va, vb, top, low, side, colour) => {
    const q = [P(a, va, top), P(a, va, low), P(b, vb, low), P(b, vb, top)];
    s.quad(...(side < 0 ? q : q.reverse()), colour);
  };
  const flat = (s, a, b, a0, b0, a1, b1, y, colour) => s.quad(P(a, a0, y), P(b, a1, y), P(b, b1, y), P(a, b0, y), colour);

  // Night things keep a little light of their own
  const stone = world.haze.add(painted({ emissive: "#1a1230" })), pale = world.haze.add(painted({ emissive: "#58304a" }));
  owned.push(stone, pale);
  const solidly = (s, mat, shadow = false) => {
    const mesh = s.mesh(mat, shadow);
    s.pos.length = 0;
    s.col.length = 0;
    return mesh;
  };

  // The garden comes up out of the water: what was last added starts to rise at `start`
  const rises = (start, deep) => {
    const it = parts.at(-1), lift = new Group();
    group.add(lift);
    if (it.meshes.length) lift.add(...it.meshes);
    it.from = start;
    move(-Infinity, Infinity, (b) => { lift.position.y = -deep * (1 - ease(b, start, start + 1.5)); });
  };

  const CHUNK = 14;
  for (let from = 0; from < ts.length - 1; from += CHUNK) {
    const list = ts.slice(from, from + CHUNK + 1);
    part(BEFORE, Infinity, (s) => {
      for (let i = 0; i + 1 < list.length; i++) {
        const a = list[i], b = list[i + 1];
        // a raised stone lip, a step, then the open ground, deepening towards its far edge
        for (const [side, e0, e1] of [[-1, near(a), near(b)], [1, out(a), out(b)]]) {
          const at_ = (e, d) => e + side * d;
          const strip = (from_, to, y, colour) => {
            const [p0, q0] = side < 0 ? [to, from_] : [from_, to];
            flat(s, a, b, at_(e0, p0), at_(e0, q0), at_(e1, p0), at_(e1, q0), y, colour);
          };
          strip(0, 0.7, 0.3, LIP);
          strip(0.7, 3.2, 0.22, SLAB);
          const rim0 = edge(a, side), rim1 = edge(b, side), mid0 = rim0 - side * 22, mid1 = rim1 - side * 22;
          flat(s, a, b, ...(side < 0 ? [mid0, at_(e0, 3.2), mid1, at_(e1, 3.2)] : [at_(e0, 3.2), mid0, at_(e1, 3.2), mid1]), 0.12, GRASS);
          const q = [P(a, mid0, 0.12), P(b, mid1, 0.12), P(b, rim1, 0.12), P(a, rim0, 0.12)], c = [GRASS, GRASS, FADE, FADE];
          const o = side > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0];
          s.tri(q[o[0]], q[o[1]], q[o[2]], c[o[0]], c[o[1]], c[o[2]]).tri(q[o[0]], q[o[2]], q[o[3]], c[o[0]], c[o[2]], c[o[3]]);
          wall(s, a, b, e0, e1, 0.3, -1.2, -side, WALL);
          wall(s, a, b, at_(e0, 3.2), at_(e1, 3.2), 0.22, 0.1, side, LIP);
          wall(s, a, b, rim0, rim1, 0.12, -4, side, FADE);
        }
      }
    }, { shadow: false });
    parts.at(-1).meshes.forEach((m) => { m.receiveShadow = true; });
    rises(BEFORE + (from / CHUNK) * 0.3, 16);
  }
  // the water, dark as the sky
  part(BEFORE, Infinity, (s) => {
    for (let i = 0; i + 1 < ts.length; i++) {
      const a = ts[i], b = ts[i + 1];
      s.quad(P(a, near(a) - 0.3, -0.16), P(b, near(b) - 0.3, -0.16), P(b, out(b) + 0.3, -0.16), P(a, out(a) + 0.3, -0.16), "#1c4a74");
    }
  }, { shadow: false });
  parts.at(-1).meshes.forEach((m) => { m.receiveShadow = true; });
  rises(BEFORE, 16);

  const m4 = new Matrix4(), m5 = new Matrix4(), q = new Quaternion(), e = new Euler(), pos = new Vector3(), size = new Vector3(), tint = new Color();
  const put = (mesh, i, x, y, z, sx = 1, sy = sx, sz = sx, ry = 0) =>
    mesh.setMatrixAt(i, m4.compose(pos.set(x, y, z), q.setFromEuler(e.set(0, ry, 0)), size.set(sx, sy, sz)));
  const hide = (mesh, i) => mesh.setMatrixAt(i, m4.makeScale(0, 0, 0));
  const many = (geo, mat, count, from = BEFORE - 2) => {
    const mesh = world.instanced(geo, mat, count);
    group.add(mesh);
    parts.push({ from, to: Infinity, meshes: [mesh] });
    if (from <= BEFORE) rises(182.4, 24);
    return mesh;
  };
  const changed = (...list) => list.forEach((mesh) => {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  });

  const soft = glow("#ffa540", "#fff0c0");
  owned.push(soft);
  const halo = basic({ map: soft, transparent: true, depthWrite: false, blending: 2, opacity: 0.6 });
  const lying = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const flame = shape((s) => {
    const p = [[0, 0.62, 0], [0.2, 0.18, 0], [0, 0.18, 0.2], [-0.2, 0.18, 0], [0, 0.18, -0.2], [0, 0, 0]];
    for (let i = 1; i <= 4; i++) {
      const a = p[i], b = p[(i % 4) + 1];
      s.tri(p[0], b, a, "#fff6d0", "#ffb43a", "#ffb43a").tri(p[5], a, b, "#ff7a2a", "#ffb43a", "#ffb43a");
    }
  });
  const lit = basic({ vertexColors: true });

  /* Lamp towers: tiered stone pillars with a ring of lamps on each collar */
  const TIERS = [3, 5.8, 8.6, 11.4];
  for (let i = 0; i < 4; i++) {
    const from = [1190, 1232, 1270, 1310][i], to = [1232, 1270, 1310, 1350][i];
    part(BEFORE - 2, Infinity, (s) => {
      for (const [u, v] of TOWERS.filter(([t]) => t >= from && t < to)) {
        const [x, , z] = P(u, v, 0), wide = (y) => 1.25 - y * 0.026;
        lathe(s, x, z, [[-0.5, 1.9, "#6a4a80"], [0.9, 1.9, "#8a6a9c"], [0.9, wide(1), "#a0728e"], [13, wide(13), "#c08a9a"]], 8);
        for (const y of TIERS) lathe(s, x, z, [[y - 0.8, wide(y), "#7a5480"], [y, 1.9, GOLD], [y + 0.3, 1.9, "#e0a48c"], [y + 0.3, wide(y), "#c08a9a"]], 8);
        lathe(s, x, z, [[13, wide(13), GOLD], [14, 1.8, "#e0a48c"], [14, 0, "#8a5a70"]], 8);
      }
      return [solidly(s, stone)];
    });
    rises(181.8 + i * 0.35, 24);
  }
  const towerLamps = [];
  TOWERS.forEach(([u, v]) => {
    const [x, , z] = P(u, v, 0), beat = way.beatAt(u);
    // lit once its tower is up
    const up = 183 + [1232, 1270, 1310].filter((t) => u >= t).length * 0.35;
    TIERS.forEach((y, tier) => {
      for (let i = 0; i < 8; i++) towerLamps.push({ x: x + Math.cos(i * 0.785) * 1.65, y: y + 0.3, z: z + Math.sin(i * 0.785) * 1.65, beat, tier, s: 0.8, up });
    });
    towerLamps.push({ x, y: 14, z, beat, tier: 4, s: 2.1, up });
  });
  /* Little lamps lining the channel */
  for (let u = 1199; u < FRONT - 2; u += 3.3) {
    for (const v of [near(u) - 0.35, out(u) + 0.35]) {
      const [x, , z] = P(u, v, 0);
      towerLamps.push({ x, y: 0.3, z, beat: way.beatAt(u), tier: 0, s: 0.75, low: true, up: 183.6 });
    }
  }
  const flames = many(flame, lit, towerLamps.length);
  const halos = many(lying, halo, towerLamps.length);
  move(BEFORE - 2, Infinity, (b) => {
    towerLamps.forEach((l, i) => {
      // tier by tier up the tower, ahead of the line
      const on = ease(b, l.beat - 6 + l.tier * 0.45, l.beat - 5.2 + l.tier * 0.45);
      const finale = ease(b, 214, 215);
      const s = l.s * Math.max(on, finale) * ease(b, l.up, l.up + 0.8) * (world.calm ? 1 : 1 + 0.18 * Math.sin(b * Math.PI + l.tier * 1.3 + i));
      if (s <= 0) {
        hide(flames, i);
        hide(halos, i);
        return;
      }
      put(flames, i, l.x, l.y, l.z, s);
      put(halos, i, l.x, l.y + (l.low ? 0.03 : 0.1), l.z, (l.low ? 2 : 1.25) * s, 1, (l.low ? 2 : 1.25) * s);
    });
    changed(flames, halos);
  });

  /* Fountains that leap with the melody */
  part(BEFORE, Infinity, (s) => {
    for (const f of plan.fountains) {
      const [x, , z] = P(f.t, f.a, 0);
      lathe(s, x, z, [[0, 1.5, "#8a6aa0"], [0.75, 1.75, GOLD], [0.75, 1.45, "#e0a48c"], [0.5, 1.4, TEAL], [0.5, 0, "#4fe0d8"]], 10);
      s.pole([x, 0.4, z], [x, 1.2, z], 0.2, GOLD, 0.1, 5);
    }
    return [solidly(s, stone)];
  });
  rises(182.4, 20);
  const corners = level.turns.map((t) => t.beat - FIRST).filter((b) => b > 180);
  const DROPS = 8, ARCS = 6, EACH = DROPS * ARCS;
  const water = many(new OctahedronGeometry(0.2), basic({ color: "#ffffff", transparent: true, opacity: 0.85, depthWrite: false }), plan.fountains.length * EACH);
  plan.fountains.forEach((f, n) => {
    for (let i = 0; i < EACH; i++) water.setColorAt(n * EACH + i, tint.set(i < DROPS ? "#eafffc" : n % 3 === 0 ? "#8ff0e8" : n % 3 === 1 ? "#ff9ac8" : "#ffd27a"));
  });
  // how hard the melody pushes: a leap on each corner that falls away
  const push = (b, odd) => corners.reduce((top, c, k) => {
    const d = b - c;
    return d < 0 || d > 3 ? top : Math.max(top, ease(d, 0, 0.3) * Math.exp(-Math.max(0, d - 0.3) * 1.7) * ((k + odd) % 2 ? 0.45 : 1));
  }, 0);
  move(BEFORE, Infinity, (b) => {
    plan.fountains.forEach((f, n) => {
      const on = ease(b, f.beat - 6, f.beat - 4.5), k = push(b, f.i);
      const [x, , z] = P(f.t, f.a, 0), tall = (1.3 + 3.4 * k) * on;
      for (let a = 0; a < ARCS; a++) {
        for (let d = 0; d < DROPS; d++) {
          const i = n * EACH + a * DROPS + d, w = (d / DROPS + b * 0.9) % 1;
          if (on <= 0) hide(water, i);
          else if (!a) put(water, i, x, 1.2 + tall * 1.35 * w, z, 1.25 - w * 0.6);
          else {
            const t = (a / (ARCS - 1)) * Math.PI * 2 + n, r = (0.4 + 0.9 * k) * w * 1.3;
            put(water, i, x + Math.cos(t) * r, 1.2 + tall * 3.2 * w * (1 - w) * 0.9 - w * 0.6, z + Math.sin(t) * r, 0.85);
          }
        }
      }
    });
    changed(water);
  });

  /* Elephants that walk up and raise their lanterns */
  const herd = plan.elephants;
  const hide_ = shape((s) => elephant(s, rand));
  const leg = shape((s) => {
    s.pole([0, 0, 0], [0, -2.2, 0], 0.5, "#837fb0", 0.42, 6);
    s.pole([0, -1.9, 0], [0, -2.2, 0], 0.47, GOLD, 0.47, 6);
  });
  const trunk = shape((s) => s.pole([0, 0, 0], [0, -1.15, 0], 0.4, "#8c88b8", 0.26, 6));
  const lamp = shape((s) => {
    s.pole([0, 0, 0], [0, -0.6, 0], 0.05, GOLD, 0.05, 3);
    lathe(s, 0, 0, [[-1.6, 0.25, GOLD], [-1.45, 0.55, "#ffe9a0"], [-0.9, 0.62, "#ffc24a"], [-0.6, 0.25, ROSE], [-0.5, 0, ROSE]], 8);
  });
  const skin = world.haze.add(painted({ emissive: "#2a2048" }));
  owned.push(skin);
  const bodies = many(hide_, skin, herd.length);
  const legs = many(leg, skin, herd.length * 4);
  const trunks = many(trunk, skin, herd.length * 3);
  const held = many(lamp, lit, herd.length);
  const held2 = many(lying, halo, herd.length);
  bodies.castShadow = legs.castShadow = true;
  const whole = new Matrix4(), one = new Matrix4(), turned = new Quaternion(), end = new Vector3();
  const piece = (mesh, i, x, y, z, rx = 0, rz = 0) => {
    one.compose(pos.set(x, y, z), turned.setFromEuler(e.set(rx, 0, rz)), size.set(1, 1, 1));
    mesh.setMatrixAt(i, m5.multiplyMatrices(whole, one));
  };
  move(BEFORE - 2, Infinity, (b) => {
    herd.forEach((el, n) => {
      const come = ease(b, el.beat - 7, el.beat - 2.5), back = (1 - come) * 6;
      const show = ease(b, el.beat - 8.5, el.beat - 7);
      const lift = ease(b, el.beat - 2.4, el.beat - 0.8);
      const [x, z] = at(el.a + el.side * back, el.t);
      const ry = Math.atan2(-el.side * R - R * lift, el.side * R - R * lift);
      whole.compose(pos.set(x, 0.12, z), q.setFromEuler(e.set(0, ry, 0)), size.setScalar(1.35 * show));
      const walking = come > 0 && come < 1, stride = walking ? Math.sin(back * 2.6) : 0;
      const breathe = Math.sin(b * Math.PI * 0.5 + n * 2) * 0.05;
      piece(bodies, n, 0, Math.abs(stride) * 0.12, 0);
      [[-0.9, 1.1, 1], [0.9, 1.1, -1], [-0.9, -1.5, -1], [0.9, -1.5, 1]].forEach(([lx, lz, way_], i) => piece(legs, n * 4 + i, lx, 2.2 + Math.max(0, stride * way_) * 0.25, lz, stride * way_ * 0.4));
      // the trunk curls forward and up
      let ty = 3.7, tz = 3;
      for (let i = 0; i < 3; i++) {
        const bend = -(0.25 + i * 0.15 + breathe) * (1 - lift) - (0.9 + i * 0.75) * lift;
        piece(trunks, n * 3 + i, 0, ty, tz, bend);
        ty -= Math.cos(bend) * 1.1;
        tz -= Math.sin(bend) * 1.1;
      }
      end.set(0, ty, tz).applyMatrix4(whole);
      put(held, n, end.x, end.y, end.z, show, show, show, ry);
      put(held2, n, end.x, end.y - 1.1, end.z, 4.5 * lift + 0.01, 1, 4.5 * lift + 0.01);
    });
    changed(bodies, legs, trunks, held, held2);
  });

  /* Round trees and tall cypresses, dark against the lamps */
  for (let from = 1225; from < FRONT; from += 30) {
    part(BEFORE, Infinity, (s) => {
      for (const t of plan.trees.filter((t) => t.t >= from && t.t < from + 30)) {
        const [x, , z] = P(t.t, t.a, 0);
        if (t.cypress) lathe(s, x, z, [[0, t.r * 0.85, "#23584e"], [t.h * 0.35, t.r, "#2e6e5a"], [t.h * 0.8, t.r * 0.95, "#3f8a68"], [t.h, t.r * 0.55, "#57a85a"], [t.h + 0.25, 0, "#57a85a"]], 6, t.turn);
        else {
          s.at({ x, y: t.h * 0.45, z, ry: t.turn }, () => s.rock(rand, t.h, t.h, t.h, "#57a87a", { low: "#1f4a50", rough: 0.22 }));
          s.pole([x, 0, z], [x, t.h * 0.3, z], 0.3, "#6a4a5c", 0.25, 4);
        }
      }
      if (!s.pos.length) return [];
      return [solidly(s, stone)];
    });
    rises(182.2 + ((from - 1225) / 30) * 0.2, 20);
  }

  /* Flower patterns on the steps, unfolding as the line comes */
  const rings = shape((s) => {
    [[1.25, ROSE], [0.95, MARIGOLD], [0.62, TEAL], [0.28, WARM]].forEach(([r, c], n) => {
      for (let i = 0; i < 12; i++) {
        const p = (k) => [Math.cos(k * 0.5236) * r * (k % 2 ? 0.72 : 1), n * 0.01, Math.sin(k * 0.5236) * r * (k % 2 ? 0.72 : 1)];
        s.tri([0, n * 0.01, 0], p(i + 1), p(i), c);
      }
    });
  });
  const blooms = [];
  for (let u = 1204, i = 0; u < FRONT - 4; u += 5.5, i++) {
    const side = i % 2 ? 1 : -1;
    blooms.push({ u, v: side > 0 ? out(u) + 1.9 : near(u) - 1.9, beat: way.beatAt(u) });
  }
  const rangoli = many(rings, basic({ vertexColors: true, side: 2 }), blooms.length);
  move(BEFORE - 2, Infinity, (b) => {
    blooms.forEach((f, i) => {
      const k = ease(b, f.beat - 3, f.beat - 1.5);
      const [x, , z] = P(f.u, f.v, 0);
      if (k <= 0) hide(rangoli, i);
      else put(rangoli, i, x, 0.26, z, k * 1.15, 1, k * 1.15, (1 - k) * 2.5);
    });
    changed(rangoli);
  });

  /* The plain beyond, under the palace */
  part(194, Infinity, (s) => {
    const bands = [[1250, "#3a4a70"], [1380, "#32406a"], [1520, "#263060"], [1720, "#1b1f4a"]];
    for (let i = 0; i + 1 < bands.length; i++) {
      const [a, ca] = bands[i], [b, cb] = bands[i + 1];
      const q_ = [P(a, MID - 320, -0.7), P(b, MID - 320, -0.7), P(b, MID + 320, -0.7), P(a, MID + 320, -0.7)];
      s.tri(q_[0], q_[1], q_[2], ca, cb, cb).tri(q_[0], q_[2], q_[3], ca, cb, ca);
    }
  }, { shadow: false });

  /* Sky lanterns, let go in hundreds */
  const paper = shape((s) => lathe(s, 0, 0, [[0, 0.4, "#fff3b0"], [0.45, 0.66, "#ffc24a"], [1.15, 0.55, "#ff8a3a"], [1.3, 0, "#e2506a"]], 5));
  const rising = [];
  const goes = corners.filter((b) => b > 193 && b < 222);
  for (let i = 0; i < 420; i++) {
    // more of them as the night goes on, each batch on a note
    const beat = goes[Math.floor(Math.sqrt(rand()) * goes.length)] + pick(0, 0.3);
    const t = way.tAt(Math.min(beat, 219)) + pick(-6, 90), side = rand() < 0.5 ? -1 : 1;
    rising.push({ beat, t, a: way.smoothA(Math.min(t, 1420)) + side * pick(21, 66), up: pick(1.3, 2.6), phase: rand() * 6, s: pick(0.8, 1.4) });
  }
  const sky = many(paper, basic({ vertexColors: true, fog: false }), rising.length, 193);
  move(193, Infinity, (b) => {
    rising.forEach((l, i) => {
      const age = b - l.beat;
      if (age <= 0) return hide(sky, i);
      // off the ground gently, then steadily up
      const y = 0.4 + l.up * (age < 2 ? (age * age) / 4 : age - 1);
      const [x, z] = at(l.a + Math.sin(age * 0.5 + l.phase) * 1.1, l.t + age * 0.35);
      put(sky, i, x, y, z, l.s * ease(age, 0, 0.8));
    });
    changed(sky);
  });

  /* The way into the palace, in place of the pyramid and the slab under it */
  for (const p of world.laid ?? []) if (Math.abs(p.beat - level.pyramid.beat) < 0.01) world.hide(p);
  const corner = 1394.1;
  part(BEFORE, Infinity, (s) => {
    const top = "#e6c692", side = "#a87a72";
    const poly = [[corner + 1.4, MID - 1], [DOOR + 18, MID - 1], [DOOR + 18, MID + 1], [corner - 0.6, MID + 1], [corner - 1.4, MID + 0.2], [corner - 0.2, MID - 1]]
      .map(([u, v]) => { const p = P(u, v, 0); return [p[0], p[2]]; });
    s.prism(poly, -7, 0.5, { cap: top, high: side, low: side });
  });
  rises(182, 16);

  const [px, , pz] = P(DOOR, MID, 0);
  const rows = Array.from({ length: 5 }, () => new Sculpt());
  part(194, Infinity, (s) => {
    s.at({ x: px, z: pz, ry: Math.PI / 4 }, () => palace(s, rows));
    return [solidly(s, pale)];
  });
  // Its windows, dark until their storey is lit
  const glass = rows.map((s) => {
    const pts = s.pos;
    for (let i = 0; i < pts.length; i += 3) {
      const x = pts[i], z = pts[i + 2];
      pts[i] = px + (x + z) * R;
      pts[i + 2] = pz + (z - x) * R;
    }
    const mat = basic({ color: "#3a2450", side: 2 });
    const mesh = s.mesh(mat, false);
    group.add(mesh);
    parts.push({ from: 194, to: Infinity, meshes: [mesh] });
    return mat;
  });
  const dim = new Color("#3a2450"), warm_ = new Color("#ffdc7a");
  move(194, Infinity, (b) => {
    glass.forEach((mat, i) => mat.color.lerpColors(dim, warm_, ease(b, 209 + i * 1.6, 209.8 + i * 1.6)));
  });
  // inside: warm walls that make their own light
  const inside = basic({ vertexColors: true });
  part(194, Infinity, (s) => {
    s.at({ x: px, z: pz, ry: Math.PI / 4 }, () => {
      const warm = "#ffb45c", deep = "#c2602c", lit_ = "#ffe2a0";
      // side walls, ceiling, the far wall with a lit arch, and a red runner beside the way
      for (const k of [-1, 1]) {
        const w = [[5.95 * k, 0.36, 0.6], [5.95 * k, 0.36, 19], [5.95 * k, 19, 19], [5.95 * k, 19, 0.6]];
        const c = [warm, deep, deep, warm];
        const o = k > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0];
        s.tri(w[o[0]], w[o[1]], w[o[2]], c[o[0]], c[o[1]], c[o[2]]).tri(w[o[0]], w[o[2]], w[o[3]], c[o[0]], c[o[2]], c[o[3]]);
        for (const z of [5, 12]) s.pole([5.4 * k, 0.3, z], [5.4 * k, 18.9, z], 0.55, "#e08a48", 0.55, 6);
      }
      s.quad([-6, 18.95, 0.6], [6, 18.95, 0.6], [6, 18.95, 19], [-6, 18.95, 19], deep);
      face(s, 18.9, -6, 6, 1, () => 0.3, () => 19, warm);
      face(s, 18.7, -3.6, 3.6, 12, () => 0.36, (x) => arch(x, 3.6, 8, 13), lit_);
      s.quad([-6, 0.37, 0.6], [-6, 0.37, 19], [6, 0.37, 19], [6, 0.37, 0.6], "#c8486a");
    });
    return [solidly(s, inside)];
  }, { shadow: false });

  // Two tall arched leaves that swing inwards as the line comes near
  const leaves = [1, -1].map((k) => {
    let mesh;
    part(194, Infinity, (s) => {
      const top = (x) => arch(x + 5.6 * k, 5.6, 12, 18); // x from the hinge
      const [a, b] = k > 0 ? [-5.6, 0] : [0, 5.6];
      face(s, 0, a, b, 8, () => 0.4, top, ROOF2);
      for (const y of [1, 4.6, 8.2, 11.8]) face(s, -0.08, a + 0.5, b - 0.5, 1, () => y, () => y + 0.5, GOLD);
      for (const y of [2.6, 6.2, 9.8]) {
        for (const x of [a + 1.5, b - 1.5]) s.at({ x, y, z: -0.15 }, () => s.box(0.55, 0.55, 0.2, TRIM));
      }
      // the back of the leaf, seen once it stands open
      for (let i = 0; i < 8; i++) {
        const c = a + ((b - a) * i) / 8, d = a + ((b - a) * (i + 1)) / 8;
        s.quad([c, 0.4, 0.3], [d, 0.4, 0.3], [d, top(d), 0.3], [c, top(c), 0.3], ROOF);
      }
      const h = P(DOOR + 0.2, MID + 5.6 * k, 0);
      mesh = loose(s, h[0], 0, h[2], Math.PI / 4);
      mesh.castShadow = false;
      s.pos.length = 0;
      s.col.length = 0;
      return [mesh];
    });
    return { mesh, k };
  });
  // a soft light spilling from the hall
  const spill = basic({ map: soft, transparent: true, depthWrite: false, opacity: 0, blending: 2 });
  part(194, Infinity, () => {
    const mesh = world.instanced(new PlaneGeometry(1, 1), spill, 1);
    const [x, , z] = P(DOOR - 3, MID, 0);
    mesh.setMatrixAt(0, m4.compose(pos.set(x, 6, z), q.setFromEuler(e.set(0, Math.PI * 1.25, 0)), size.set(20, 18, 1)));
    return [mesh];
  });
  move(-Infinity, Infinity, () => {
    // the pyramid stays out of sight
    for (const h of world.halves ?? []) h.mesh.visible = false;
    const open = smooth(clamp01(world.open ?? 0));
    for (const { mesh, k } of leaves) mesh.rotation.y = Math.PI / 4 + k * open * 1.6;
    spill.opacity = 0.5 * open;
  });

  /* Fireworks on the strong notes */
  const shots = [
    ...EARLY.map(([beat, on, left, y, r, c]) => { const t = way.tAt(beat) + on; return { beat, t, a: way.smoothA(way.tAt(beat)) + left, y, r, c }; }),
    // further off, so bigger
    ...LATE.map(([beat, t, left, y, r, c]) => ({ beat, t, a: MID + left * 1.2, y: y + 8, r: r * 1.5, c })),
  ];
  const SPARKS = 90, TAIL = 8, LIVE = 9;
  const spark = basic({ color: "#ffffff", fog: false, transparent: true, depthWrite: false, blending: 2 });
  const fire = many(new OctahedronGeometry(1), spark, LIVE * (SPARKS + TAIL), 199);
  for (let i = 0; i < LIVE * (SPARKS + TAIL); i++) fire.setColorAt(i, tint.set(MARIGOLD));
  // even spread over a ball
  const ball = Array.from({ length: SPARKS }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / SPARKS, w = Math.sqrt(1 - y * y), a = i * 2.39996;
    return [Math.cos(a) * w, y, Math.sin(a) * w];
  });
  move(199, Infinity, (b) => {
    let n = 0;
    for (const f of shots) {
      const age = b - f.beat;
      if (age < -0.9 || age > 2.4 || n >= LIVE) continue;
      const base = n++ * (SPARKS + TAIL), [x, z] = at(f.a, f.t), grain = 0.2 + f.r * 0.022;
      tint.set(SHOTS[f.c]);
      // the climb
      for (let i = 0; i < TAIL; i++) {
        const k = 1 + age / 0.9 - i * 0.045;
        if (world.calm || age > 0 || k < 0) hide(fire, base + i);
        else put(fire, base + i, x, f.y * (1 - (1 - k) ** 2), z, grain * (1 - i / TAIL));
        fire.setColorAt(base + i, tint);
      }
      // the burst: with less motion it only grows faintly and fades
      const wide = world.calm ? f.r * 0.8 : f.r * (1 - Math.exp(-Math.max(0, age) * 3.2));
      const shine = world.calm ? 0.55 * ease(age, 0, 0.8) * (1 - ease(age, 1, 2.4)) : 1 - ease(age, 0.9, 2.3);
      for (let i = 0; i < SPARKS; i++) {
        const j = base + TAIL + i;
        if (age <= 0 || shine <= 0) {
          hide(fire, j);
          continue;
        }
        const inner = i % 3 === 0 ? 0.55 : 1, d = ball[i];
        put(fire, j, x + d[0] * wide * inner, f.y + d[1] * wide * inner - (world.calm ? 0 : age * age * f.r * 0.09), z + d[2] * wide * inner, grain * shine * 1.5);
        fire.setColorAt(j, inner < 1 ? tint.set("#fff2c8") : tint.set(SHOTS[f.c]));
      }
    }
    for (let i = n * (SPARKS + TAIL); i < LIVE * (SPARKS + TAIL); i++) hide(fire, i);
    changed(fire);
  });

  /* The moon and the stars behind the palace */
  const night = basic({ color: "#fff4d0", fog: false, transparent: true, opacity: 0 });
  const stars = many(new OctahedronGeometry(1), night, 160, 208);
  for (let i = 0; i < 160; i++) {
    const [x, , z] = P(1850, MID + pick(-520, 520), 0);
    put(stars, i, x, pick(30, 300), z, pick(0.6, 1.7));
  }
  const moon = shape((s) => {
    for (let i = 0; i < 20; i++) s.tri([0, 0, 0], [Math.cos(i * 0.3142), Math.sin(i * 0.3142), 0], [Math.cos((i + 1) * 0.3142), Math.sin((i + 1) * 0.3142), 0], "#ffffff");
  });
  const full = basic({ color: "#fff0c0", fog: false, transparent: true, opacity: 0, side: 2 });
  const disc = many(moon, full, 1, 208);
  {
    const [x, , z] = P(1800, MID - 230, 0);
    put(disc, 0, x, 170, z, 26, 26, 26, Math.PI / 4);
  }
  let beat = 0;
  move(-Infinity, Infinity, (b) => {
    beat = b;
    night.opacity = full.opacity = ease(b, 212, 219);
  });

  const eye = new Vector3(), target = new Vector3(), aim = new Quaternion(), was = new Quaternion(), from = new Vector3();
  return function after(_, camera) {
    const b = beat;
    // the garden is hazier than the look alone makes it
    const [near, far] = world.colours.fog, haze = ease(b, 186, 189.5);
    const mild = [near + (12 - near) * haze, far + (96 - far) * haze];
    if (b < 217.25) return haze > 0 ? { fog: mild } : null;
    // With reduced motion nothing travels: a cut to the doorway, then one to the last view.
    if (world.calm && b < PULL[0][0]) return { fog: mild };
    const key = world.calm ? (b < 221.5 ? PULL[2] : PULL.at(-1)) : drawn(b);
    const w = world.calm ? 1 : ease(b, 217.25, PULL[0][0]);
    const [, u, v, h, down, fov] = key;
    const tilt = (down * Math.PI) / 180, c = Math.cos(tilt);
    from.copy(camera.position);
    was.copy(camera.quaternion);
    eye.set(...P(u, v, h));
    target.set(eye.x + c * R, h - Math.sin(tilt), eye.z + c * R);
    camera.up.set(0, 1, 0);
    camera.position.copy(eye);
    camera.lookAt(target);
    aim.copy(camera.quaternion);
    camera.position.lerpVectors(from, eye, w);
    camera.quaternion.slerpQuaternions(was, aim, w);
    // Narrow screens keep the same width in view.
    const reach = Math.min(1.35, world.reach ?? 1);
    const wide = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * reach) * 180) / Math.PI;
    camera.fov += (wide - camera.fov) * w;
    camera.far = 900;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // The haze is measured from near the line, so it is pushed out as the camera draws back.
    return { fog: [mild[0] + (70 - mild[0]) * w, mild[1] + (420 - mild[1]) * w] };
  };
}
