// Scenery for The Chaos: a field of blocks, a walled tunnel, beams over a glow, then cliffs.
// Everything drifts, turns or slides into place as the line comes near.

import { BoxGeometry, Euler, Group, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Quaternion, Vector3 } from "../../vendor/three.min.js";
import { glow } from "./journey/kit.js";
import { mulberry32, pointAt } from "./level.js";

const FIRST = 1.625;
const R = Math.SQRT1_2;
const DEEP = -50;
const CUBE = 6;
const ORANGE = "#d8752c", RUST = "#b9642a", BROWN = "#8a4a1e", WINE = "#960202", BOARD = "#c79e42";

// The big blocks that pass the line in the first part, by the beat they are level with it:
// [beat, across, height, wide, tall, deep, colour]. Across is positive to the left.
const DRIFTERS = [
  [6, 9, 1, 4, 4, 1.2, 1], [8, -8, 3, 4, 3, 0.9, 0], [10, 15, 2, 5, 4, 1, 1], [13, -7, -1, 2, 2, 2, 0], [16, 13, 3, 6, 4, 1.2, 1],
  [21, -15, 7, 15, 14, 1.4, 0], [22, 7, 0, 5, 5, 5, 1], [26, 13, 6, 9, 6, 1.4, 1], [29, -9, -1, 6, 5, 1, 0], [30, -19, 9, 18, 17, 1.6, 0],
  [34, 19, 11, 17, 15, 1.8, 1], [38, -9, 0, 7, 5, 1, 0], [40, 10, 1, 6, 6, 1, 0], [43, -13, 1, 7, 4, 1.2, 0], [45, -18, 9, 15, 14, 1.6, 0],
  [46, 7, -1, 3, 3, 3, 1], [49, -9, 1, 7, 5, 1.2, 0], [51, 13, 4, 8, 6, 1.4, 1], [53, -19, 5, 9, 9, 3, 0], [57, 11, 6, 8, 7, 4, 0],
  [60, 15, 9, 9, 7, 3, 1], [62, 20, 4, 7, 7, 4, 0], [65, -14, -3, 9, 5, 3, 0],
];

const smooth = (v) => v * v * (3 - 2 * v);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t, a, b) => smooth(clamp01((t - a) / (b - a)));

export function buildChaos(world) {
  const { level } = world;
  const rand = mulberry32(level.def.seed);
  const pick = (a, b) => a + rand() * (b - a);
  const group = new Group();
  const mats = [ORANGE, RUST, BROWN, WINE, BOARD].map((color) => world.haze.add(new MeshLambertMaterial({ color })));
  const [orange, rust, brown, wine, board] = mats;
  const tan = world.mat.path;
  const spot = (beat) => pointAt(level, beat + FIRST);
  // A place beside the line: `ahead` along the screen's up, `across` to its left at the usual angle.
  const beside = (beat, across, ahead = 0) => {
    const p = spot(beat);
    return { x: p.x + (ahead + across) * R, z: p.z + (ahead - across) * R };
  };

  const at = new Vector3(), size = new Vector3(), turn = new Quaternion(), angles = new Euler(0, 0, 0, "YXZ"), m = new Matrix4();
  const movers = []; // { from, to, move(beat) } in beats since the first corner
  const pose = (mesh, i, x, y, z, w, h, d, rx, ry, rz) => {
    turn.setFromEuler(angles.set(rx, ry, rz));
    mesh.setMatrixAt(i, m.compose(at.set(x, y, z), turn, size.set(w, h, d)));
    mesh.instanceMatrix.needsUpdate = true;
  };
  // A box whose far end along x is pinched: the long pointed beams.
  const tapered = (end) => {
    const g = new BoxGeometry(1, 1, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getX(i) > 0) p.setXYZ(i, p.getX(i), p.getY(i) * end, p.getZ(i) * end);
    g.computeVertexNormals();
    return g;
  };
  // Many boxes of one colour. `list` items are { x, y, z, w, h, d, ... } with optional motion.
  const boxes = (list, mat, shadows = false, shape = new BoxGeometry(1, 1, 1)) => {
    const mesh = world.instanced(shape, mat, Math.max(1, list.length));
    mesh.castShadow = mesh.receiveShadow = shadows;
    group.add(mesh);
    list.forEach((b, i) => {
      const { x, y, z, w, h, d, rx = 0, ry = 0, rz = 0 } = b;
      pose(mesh, i, x, y, z, w, h, d, rx, ry, rz);
      if (!b.from) return;
      movers.push({ from: b.from, to: b.to, move(beat) {
        const { far = 0, dx = 0, dy = 0, dz = 0, spin = [0, 0, 0], sway = 0 } = b;
        const k = far ? (1 - ease(beat, b.beat - b.early - b.over, b.beat - b.early)) * far : 0;
        const t = beat - b.beat, s = sway * Math.sin(t * 0.35 + i);
        // Some sink again, leaning away as they go.
        const out = b.leave ? ease(beat, b.leave, b.leave + 4.5) : 0;
        pose(mesh, i, x + dx * (k + s), y + dy * (k + s) - out * 44, z + dz * (k + s), w, h, d,
          rx + spin[0] * t + out * (b.lean ?? 0), ry + spin[1] * t, rz + spin[2] * t + out * (b.lean ?? 0));
      } });
    });
    return mesh;
  };

  /* The field of blocks, lined up with the screen */

  const start = spot(-FIRST), end = spot(61.5);
  const LATE = 50; // from here on the rows rise only as the line gets near
  const along = (p) => (p.x + p.z) * R, across = (p) => (p.x - p.z) * R;
  const field = [[], []];
  for (let u = along(start) - 30; u < along(end) + 5; u += CUBE) {
    const beat = Math.max(-FIRST, -FIRST + ((61.5 + FIRST) * (u - along(start))) / (along(end) - along(start)));
    const near = spot(Math.min(61.5, beat));
    const mid = Math.round(across(near) / CUBE) * CUBE;
    for (let v = mid - 66; v <= mid + 66; v += CUBE) {
      const off = Math.abs(v - across(near));
      const x = (u + v) * R, z = (u - v) * R;
      const free = level.tiles.every((t) => x < t.x0 - 4.6 || x > t.x1 + 4.6 || z < t.z0 - 4.6 || z > t.z1 + 4.6);
      const top = free && off < 40 && rand() < 0.05 ? pick(-2.5, 0) : -pick(3.4, 9.5) + Math.min(2.5, off * 0.04);
      field[rand() < 0.5 ? 0 : 1].push({ x, y: (top + DEEP) / 2, z, w: CUBE - 0.25, h: top - DEEP, d: CUBE - 0.25, ry: Math.PI / 4,
        ...(beat > LATE && { from: beat - 14, to: beat + 2, beat, early: 5 + rand(), over: 1.4, far: 40, dy: -1 }) });
    }
  }
  const blocks = [boxes(field[0], orange), boxes(field[1], rust)];

  const drift = [[], [], []];
  for (const [beat, side, y, w, h, d, colour] of DRIFTERS) {
    const p = beside(beat, side);
    drift[colour * 2].push({
      ...p, y, w, h, d, rx: pick(0.5, 1.1), ry: Math.PI / 4 + pick(-0.5, 0.5), rz: pick(-0.8, 0.8),
      from: beat - 26, to: beat + 9, beat, spin: [pick(-0.02, 0.02), pick(-0.03, 0.03), pick(-0.045, 0.045)], dy: 1, sway: 0.5,
    });
  }
  boxes(drift[0], orange, true);
  boxes(drift[2], brown, true);

  /* The tunnel: a floor with low walls, between two high ones. It tips level as the line lands. */

  const mouth = spot(67.2), exit = spot(77.75);
  const tunnel = new Group();
  const long = along(exit) - along(mouth) + 4.5;
  const middle = (across(mouth) + across(exit)) / 2 - across(mouth);
  const part = (w, h, d, x, y, z, mat) => {
    const mesh = new Mesh(new BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    tunnel.add(mesh);
  };
  const WIDE = 25, TALL = 19;
  part(WIDE, 1, long, middle, -0.72, long / 2, board);
  tunnel.children[0].receiveShadow = true;
  part(8, TALL, long, middle + WIDE / 2 + 4, TALL / 2 - 1.2, long / 2, rust);
  part(8, TALL, long, middle - WIDE / 2 - 4, TALL / 2 - 1.2, long / 2, rust);
  const [, , leftWall] = tunnel.children;
  // Loose bars on the floor while it still hangs far off
  const marks = new Group();
  for (const [x, z, long] of [[-6, 6, 6], [4, 9, 6], [-7, 17, 5], [6, 20, 5], [-1, 27, 6], [6, 33, 6], [-6, 37, 5]]) {
    const mark = new Mesh(new BoxGeometry(long, 2, 1.8), wine);
    mark.position.set(middle + x, 0.6, z);
    mark.rotation.y = x < 0 ? 0.6 : -0.75;
    marks.add(mark);
  }
  tunnel.add(marks);
  // Some stay where they are, out of the way.
  for (const [x, z, long, turned] of [[-10, 8, 3, 0.4], [10, 14, 5, 0.7], [-10, 21, 6, -0.75], [10.5, 28, 3.5, 0.6], [-10.5, 35, 3, 1.4], [-9.5, 41, 5, -0.6], [10, 40, 4, 0.8]]) {
    const stray = new Mesh(new BoxGeometry(long, 1.8, 1.8), wine);
    stray.position.set(middle + x, 0.6, z);
    stray.rotation.y = turned;
    tunnel.add(stray);
  }
  const home = { x: mouth.x - 1.6 * R, z: mouth.z - 1.6 * R };
  // Before that it hangs beyond the field, on a ledge of its own.
  const ledge = new Mesh(new BoxGeometry(3.2, 3, 8), tan);
  group.add(ledge);
  tunnel.rotation.order = "YXZ";
  tunnel.rotation.y = Math.PI / 4;
  group.add(tunnel);

  // The low walls slide in over the floor one after another, as loose bars at first.
  const rails = level.walls.filter((w) => w.rail).map((w) => {
    const beat = w.beat - FIRST, wide = w.x1 - w.x0, deep = w.z1 - w.z0;
    const a = rand() * 6.28, r = pick(4, 9);
    return { beat, x: (w.x0 + w.x1) / 2, y: (w.top + w.bottom) / 2, z: (w.z0 + w.z1) / 2, w: wide, h: w.top - w.bottom, d: deep, a, r };
  });
  const rail = boxes(rails.map((r) => ({ ...r, w: 0, h: 0, d: 0 })), wine);
  rail.castShadow = true;
  movers.push({ from: 60, to: 84, move(beat) {
    rails.forEach((r, i) => {
      const k = 1 - ease(beat, Math.max(66.4, r.beat - 3.4), Math.max(67.2, r.beat - 1.3));
      const wide = r.w > r.d, late = Math.max(r.w, r.d) < 2.5 ? 3.6 : 0;
      const grow = ease(beat, Math.max(65.6, r.beat - 6.5 + late), Math.max(66.6, r.beat - 5.5 + late));
      // Short ones start out as long as the rest.
      const long = Math.max(r.w, r.d), stretch = 1 + (Math.max(1, 4.6 / long) - 1) * k;
      pose(rail, i, r.x + Math.cos(r.a) * r.r * k, r.y, r.z + Math.sin(r.a) * r.r * k,
        r.w * grow * (wide ? stretch : 1), r.h * grow, r.d * grow * (wide ? 1 : stretch), 0, 0, 0);
    });
  } });

  /* Beams over the glow */

  const beams = [], bars = [];
  for (let i = 0; i < 46; i++) {
    const beat = 78 + i * 0.86;
    const x = rand() < 0.5;
    const size = pick(1.3, 2.3), length = pick(11, 30);
    const p = beside(beat, pick(-19, 19), pick(-3, 6));
    const y = -pick(3.6, 13);
    beams.push({
      ...p, y, w: x ? length : size, h: size, d: x ? size : length,
      from: beat - 22, to: beat + 9, beat, early: 6, over: 5, far: pick(14, 34) * (rand() < 0.5 ? 1 : -1),
      dx: x ? 1 : 0, dz: x ? 0 : 1, sway: 0.7,
    });
  }
  // A few large ones cross right under the path.
  for (const [beat, side, y, length, x, far] of [[80, 11, -5, 24, 1, 16], [88, -1, -7, 34, 0, -46], [92, 15, -5, 20, 1, 20], [97, -8, -5.5, 24, 1, -26], [95, -15, -6, 20, 0, 30], [103, 17, -5, 34, 1, -24]]) {
    beams.push({
      ...beside(beat, side), y, w: x ? length : 2.8, h: 2.8, d: x ? 2.8 : length,
      from: beat - 22, to: beat + 9, beat, early: -2, over: 12, far, dx: x ? 1 : 0, dz: x ? 0 : 1, sway: 0.8,
    });
  }
  for (const [beat, side, y, length, x] of [[81, 24, -2, 18, 0], [90, -22, -7, 16, 1], [94, -26, -8, 16, 1], [93, 19, -4, 12, 0]]) {
    bars.push({ ...beside(beat, side), y, w: x ? length : 2.2, h: 1.4, d: x ? 2.2 : length, from: beat - 22, to: beat + 9, beat, dy: 1, sway: 0.4 });
  }
  for (const [beat, side, y, length, x] of [[89, 9.5, 0, 26, 0], [101, 11, 1, 30, 0]]) {
    beams.push({ ...beside(beat, side, -5), y, w: x ? length : 2.6, h: 2.6, d: x ? 2.6 : length, from: beat - 22, to: beat + 9, beat, early: -1, over: 6, far: 20, dx: 0, dz: 1, sway: 0.5 });
  }
  boxes(beams, brown);
  boxes(bars, tan);

  /* Cliffs that run beside the path and mirror it */

  const cliffs = [[], [], []];
  const cliff = (list, x0, z0, x1, z1, wide, top, beat, up, leave, lean) => list.push({
    x: (x0 + x1) / 2, y: (top + DEEP) / 2, z: (z0 + z1) / 2, w: Math.abs(x1 - x0) + wide, h: top - DEEP, d: Math.abs(z1 - z0) + wide,
    from: beat - 52, to: beat + 22, beat, early: 22, over: 14, far: up, dy: -1, leave, lean,
  });
  // Outer walls climb in steps and drop again, which reads as a row of pointed fins.
  const fin = (beat, period) => ((beat / period) % 1) * 8 - 8;
  for (const [side, top] of [[6.5, -4], [-6.5, -5]]) {
    for (const s of level.segments) {
      const beat = s.beat - FIRST;
      if (beat < 114.5 || beat > 133.5) continue;
      const o = side * R;
      cliff(cliffs[side > 0 ? 1 : 2], s.x + o, s.z - o, s.end.x + o, s.end.z - o, 1.5, top, beat, 16, 0, 0.3);
    }
  }
  for (const [side, top, wide, list, step] of [[18, -7, 1.6, 1, 1.9], [-17, -6, 1.3, 0, 1.5], [-34, -12, 2.4, 1, 2.6], [38, -13, 2.6, 0, 2.4]]) {
    let p = beside(113, side), left = side > 0;
    for (let beat = 113; beat < 132; beat += step) {
      const len = pick(0.75, 1.25) * step * level.upb;
      const q = { x: p.x + (left ? len : 0), z: p.z + (left ? 0 : len) };
      cliff(cliffs[list], p.x, p.z, q.x, q.z, wide, top + fin(beat + Math.abs(side), 6.5) + 4, beat, 24, 129.5 + rand(), left ? -0.35 : 0.35);
      p = q;
      left = !left;
    }
  }
  // Rows of thin plates, deep in the glow
  for (const [beat, side, x, top] of [[133, 17, 1, -9], [139, -19, 0, -4], [147, 22, 1, -9], [156, -20, 0, -9], [167, 22, 1, -9], [176, 19, 0, -9]]) {
    const p = beside(beat, side);
    for (let i = 0; i < 8; i++) {
      const o = (i - 3.5) * 2.1;
      cliffs[i % 3 ? 1 : 0].push({
        x: p.x + (x ? o : 0), y: (top - i * 0.5 + DEEP) / 2, z: p.z + (x ? 0 : o), w: x ? 0.9 : 13, h: top - i * 0.5 - DEEP, d: x ? 13 : 0.9,
        from: beat - 22, to: beat + 12, beat, early: 5 - i * 0.4, over: 6, far: 26, dy: -1, sway: 0.3,
      });
    }
  }
  cliffs.forEach((list, i) => boxes(list, mats[i]));

  /* Long blocks that float past the last cliffs */

  const floats = [[], []];
  for (let i = 0; i < 18; i++) {
    const beat = 141 + i * 2.1;
    const side = (i % 2 ? 1 : -1) * pick(20, 40) * (i < 3 ? 1.35 : 1);
    const length = pick(30, 46), size = pick(4.4, 7);
    // Most point in at the path.
    const yaw = -Math.PI / 4 + pick(-0.5, 0.5) + (side > 0 ? 0 : Math.PI);
    floats[rand() < 0.7 ? 0 : 1].push({
      ...beside(beat, side), y: Math.abs(side) < 27 ? -pick(11, 20) : -pick(4, 14), w: length, h: size, d: size, rx: pick(-0.4, 0.4), ry: yaw, rz: pick(-0.25, 0.25),
      from: beat - 24, to: beat + 12, beat, early: 3, over: 9, far: pick(8, 26), dx: Math.sign(side) * R, dz: -Math.sign(side) * R,
      spin: [0, pick(-0.012, 0.012), 0], sway: 1,
    });
  }
  // Beams that shoot in from the edge of the picture:
  // [beat, across, ahead, height, length, thick, turned, from across, over]
  for (const [beat, side, on, y, length, size, turned, far, over] of [
    [134.5, -16, 6, -6, 26, 5, 0.9, -30, 2.5], [145.6, 12, -9, -7, 34, 4, 0.3, 40, 0.8], [146.8, -9, 14, -8, 30, 4, 1.4, -44, 0.8],
    [149, -17, 2, -6, 32, 6, 0.2, -50, 1], [154, -13, 3, -5, 30, 3.6, 0.1, -40, 0.8], [155, 14, -2, -5, 28, 3.6, -0.2, 40, 0.8],
    [157.1, -15, 8, -6, 30, 4, 0.35, -40, 0.8], [160.5, 15, 4, -5, 26, 4.4, -0.1, 44, 0.5], [167.5, 13, -10, -7, 24, 4, 0.5, 34, 0.5],
    [173.3, -16, 2, -5, 30, 4, 0.1, -44, 0.9], [176.8, -17, -6, -6, 32, 5, -0.15, -44, 0.8], [177.8, -14, 13, -5, 30, 4, 0.3, -44, 0.5],
    [179.2, 16, 9, -5, 32, 4.4, -0.25, 44, 0.6],
  ]) {
    floats[size > 4.8 ? 1 : 0].push({
      ...beside(beat, side, on), y, w: length, h: size * 0.8, d: size, ry: -Math.PI / 4 + turned + (side > 0 ? 0 : Math.PI),
      from: beat - 3, to: beat + 12, beat, early: 0, over, far, dx: R, dz: -R,
    });
  }
  // A fan of beams around the last pyramid, turning and closing
  const heart = level.pyramid, middleX = heart.x + heart.size / 2, middleZ = heart.z + heart.size / 2;
  for (let i = 0; i < 9; i++) {
    const a = Math.PI / 4 - 2.1 + (i / 8) * 4.2; // none on the side the line comes from
    floats[i % 3 === 1 ? 1 : 0].push({ x: 0, y: -200, z: 0, w: 44, h: 4.6, d: 6.4, from: 172, to: 230, beat: 180, n: i, fan: a, low: -pick(3, 9) });
  }
  const fan = [boxes(floats[0], orange, false, tapered(0.4)), boxes(floats[1], brown, false, tapered(0.4))];
  movers.push({ from: 172, to: 230, move(beat) {
    floats.forEach((list, k) => list.forEach((b, i) => {
      if (b.fan === undefined) return;
      const a = b.fan + (beat - 180) * 0.035, away = 49 - 14 * ease(beat, 174, 181) - 10 * ease(beat, 181, 193);
      // They come up out of the glow one after another.
      const deep = 80 * (1 - ease(beat, 172 + b.n * 0.25, 175.5 + b.n * 0.25));
      pose(fan[k], i, middleX + Math.sin(a) * away, b.low - deep, middleZ + Math.cos(a) * away, b.w, b.h, b.d, 0, a + Math.PI / 2, -0.08);
    }));
  } });

  /* A comb of bars that swings upright, then drops */

  const comb = Array.from({ length: 7 }, (_, i) => i - 3);
  const teeth = boxes(comb.map(() => ({ x: 0, y: -90, z: 0, w: 1, h: 1, d: 1 })), orange);
  const combAt = beside(139, 19, 5);
  movers.push({ from: 134, to: 148, move(beat) {
    const swing = ease(beat, 137, 141.2), up = ease(beat, 134.5, 138), drop = ease(beat, 142, 145.5);
    const a = -0.5 + swing * 1.3;
    comb.forEach((o, i) => pose(teeth, i, combAt.x + Math.cos(a) * o * 2.9, -44 + up * 40 - drop * 40, combAt.z - Math.sin(a) * o * 2.9, 1.9, 1.9, 34, 0, a, 0));
  } });

  // The post the line starts on, pointed at the bottom
  const post = new Mesh(tapered(0.15), brown);
  post.position.set(level.start?.x ?? spot(-FIRST).x, -11.2, level.start?.z ?? spot(-FIRST).z);
  post.rotation.z = -Math.PI / 2;
  post.scale.set(21, 2.4, 2.4);
  group.add(post);

  /* Flares: a ball of light across the screen. Rows are [beat, x, y, size, strength] on a 768 by 432 view. */

  const TAN = Math.tan((40 * Math.PI) / 180), FAR = 8;
  const card = new PlaneGeometry(1, 1);
  const flares = [
    ["#ffa024", [[63.8, 250, 225, 40, 0], [64, 250, 225, 66, 1], [64.5, 190, 290, 54, 0.8], [65.1, 130, 370, 36, 0]]],
    ["#ffb040", [[79.8, 500, 210, 36, 0], [80.2, 495, 120, 90, 1], [80.7, 470, 40, 130, 1], [81.3, 455, -30, 100, 0]]],
    ["#ffc860", [[110.9, 330, 190, 18, 0], [111.1, 322, 180, 34, 1], [111.6, 220, 140, 26, 0.8], [112.2, 110, 90, 18, 0]]],
  ].map(([colour, rows]) => {
    const mat = new MeshBasicMaterial({ map: glow(colour, "#fffef0"), transparent: true, depthTest: false, depthWrite: false, fog: false, blending: 2 });
    mats.push(mat);
    const mesh = new Mesh(card, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 8;
    const tint = colour.match(/\w\w/g).map((v) => parseInt(v, 16) / 255);
    mesh.userData.beam = { colour: tint };
    group.add(mesh);
    return { mesh, rows };
  });
  const flash = (b) => {
    for (const { mesh, rows } of flares) {
      const last = rows.length - 1;
      mesh.visible = b > rows[0][0] && b < rows[last][0];
      if (!mesh.visible) continue;
      let i = 1;
      while (i < last && rows[i][0] < b) i++;
      const p = rows[i - 1], q = rows[i], k = (b - p[0]) / (q[0] - p[0]);
      const [, x, y, wide, strong] = p.map((v, j) => v + (q[j] - v) * k);
      const cam = world.camera, aspect = cam.aspect;
      mesh.position.set((x / 384 - 1) * TAN * aspect * FAR, (1 - y / 216) * TAN * FAR, -FAR).applyMatrix4(cam.matrixWorld);
      mesh.quaternion.copy(cam.quaternion);
      mesh.scale.setScalar(((wide * 1.6) / 216) * TAN * FAR);
      mesh.material.opacity = world.calm ? 0 : strong;
    }
  };

  return {
    group,
    update(beat) {
      const b = beat - FIRST;
      // Outside its own beats a mover holds its first or last pose, so nothing jumps.
      for (const it of movers) {
        const t = Math.max(it.from, Math.min(it.to, b));
        if (t !== it.last) it.move((it.last = t));
      }
      flash(b);
      post.position.y = -11.2 - 30 * ease(b, 10.5, 13.5);
      const thin = Math.max(0.001, 1 - ease(b, 11, 13.5));
      post.scale.set(21 * thin, 2.4 * thin, 2.4 * thin);
      post.visible = b < 13.5;
      tunnel.visible = b > 42 && b < 86;
      // Until then it is a small box that keeps its distance, then comes up and tips level.
      const open = ease(b, 64.8, 67.8), come = ease(b, 60.5, 66.4), near = ease(b, 43, 55);
      const f = world.focus;
      const mix = (far, close, there) => (far + (close - far) * near) * (1 - come) + there * come;
      // It first rises out of the deep.
      const sunk = 45 * (1 - ease(b, 42, 46));
      tunnel.position.set(mix(f.x + 27, f.x + 1, home.x), mix(-6, -0.6, 0) - sunk, mix(f.z + 26, f.z + 19, home.z));
      tunnel.rotation.x = -1.1 * (1 - open);
      const size = 0.2 + 0.03 * near + 0.1 * come + 0.67 * open;
      tunnel.scale.set(size, size, size * (0.5 + 0.5 * open));
      marks.visible = b < 66.7;
      for (const mark of marks.children) mark.scale.setScalar(Math.max(0.001, 1 - ease(b, 65.5, 66.7)));
      leftWall.position.y = TALL / 2 - 1.2 - 30 * (1 - ease(b, 66.8, 68.4));
      world.ground.visible = b < 44 || b > 74;
      // The ledge sinks away once the tunnel has come.
      ledge.visible = tunnel.visible && b < 67.5;
      ledge.position.set(tunnel.position.x, tunnel.position.y - 1.6 - 30 * ease(b, 65.2, 67.5), tunnel.position.z - 4.5);
      ledge.scale.setScalar(Math.max(0.001, 1 - ease(b, 65.5, 67.5)));
      for (const mesh of blocks) mesh.visible = b < 79;
    },
    dispose() {
      mats.forEach((mat) => mat.dispose());
    },
  };
}
