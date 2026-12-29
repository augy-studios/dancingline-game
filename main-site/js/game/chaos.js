// Scenery for The Chaos: a field of blocks, a walled tunnel, beams over a glow, then cliffs.
// Everything drifts, turns or slides into place as the line comes near.

import { BoxGeometry, Euler, Group, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from "../../vendor/three.min.js";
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
  world.path.castShadow = false;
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
  // Many boxes of one colour. `list` items are { x, y, z, w, h, d, ... } with optional motion.
  const boxes = (list, mat) => {
    const mesh = world.instanced(new BoxGeometry(1, 1, 1), mat, Math.max(1, list.length));
    group.add(mesh);
    list.forEach((b, i) => {
      const { x, y, z, w, h, d, rx = 0, ry = 0, rz = 0 } = b;
      pose(mesh, i, x, y, z, w, h, d, rx, ry, rz);
      if (!b.from) return;
      movers.push({ from: b.from, to: b.to, move(beat) {
        const { far = 0, dx = 0, dy = 0, dz = 0, spin = [0, 0, 0], sway = 0 } = b;
        const k = far ? (1 - ease(beat, b.beat - b.early - b.over, b.beat - b.early)) * far : 0;
        const t = beat - b.beat, s = sway * Math.sin(t * 0.35 + i);
        pose(mesh, i, x + dx * (k + s), y + dy * (k + s), z + dz * (k + s), w, h, d, rx + spin[0] * t, ry + spin[1] * t, rz + spin[2] * t);
      } });
    });
    return mesh;
  };

  /* The field of blocks, lined up with the screen */

  const start = spot(-FIRST), end = spot(66);
  const along = (p) => (p.x + p.z) * R, across = (p) => (p.x - p.z) * R;
  const field = [[], []];
  for (let u = along(start) - 30; u < along(end) + 5; u += CUBE) {
    const near = spot(Math.max(-FIRST, Math.min(66, 66 * (u - along(start)) / (along(end) - along(start)))));
    const mid = Math.round(across(near) / CUBE) * CUBE;
    for (let v = mid - 66; v <= mid + 66; v += CUBE) {
      const off = Math.abs(v - across(near));
      const x = (u + v) * R, z = (u - v) * R;
      const free = level.tiles.every((t) => x < t.x0 - 4.6 || x > t.x1 + 4.6 || z < t.z0 - 4.6 || z > t.z1 + 4.6);
      const top = free && off < 40 && rand() < 0.05 ? pick(-2.5, 0) : -pick(3.4, 9.5) + Math.min(2.5, off * 0.04);
      field[rand() < 0.5 ? 0 : 1].push({ x, y: (top + DEEP) / 2, z, w: CUBE - 0.25, h: top - DEEP, d: CUBE - 0.25, ry: Math.PI / 4 });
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
  boxes(drift[0], orange);
  boxes(drift[2], brown);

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
  part(8, TALL, long, middle + WIDE / 2 + 4, TALL / 2 - 1.2, long / 2, rust);
  part(8, TALL, long, middle - WIDE / 2 - 4, TALL / 2 - 1.2, long / 2, rust);
  tunnel.position.set(mouth.x - 1.6 * R, 0, mouth.z - 1.6 * R);
  tunnel.rotation.order = "YXZ";
  tunnel.rotation.y = Math.PI / 4;
  group.add(tunnel);

  // The low walls slide in from around the floor, turned aside until their beat.
  const rails = level.walls.filter((w) => w.rail).map((w) => {
    const beat = w.beat - FIRST, wide = w.x1 - w.x0, deep = w.z1 - w.z0;
    const a = rand() * 6.28, r = pick(3, 6);
    return { beat, x: (w.x0 + w.x1) / 2, y: (w.top + w.bottom) / 2, z: (w.z0 + w.z1) / 2, w: wide, h: w.top - w.bottom, d: deep, a, r };
  });
  const rail = boxes(rails.map((r) => ({ ...r, w: 0, h: 0, d: 0 })), wine);
  movers.push({ from: 60, to: 84, move(beat) {
    rails.forEach((r, i) => {
      const k = 1 - ease(beat, Math.max(66.4, r.beat - 3.2), Math.max(67.2, r.beat - 1.4));
      const grow = ease(beat, 66.2, 67);
      const away = 1 - 0.45 * k;
      const wide = r.w > r.d;
      pose(rail, i, r.x + Math.cos(r.a) * r.r * k, r.y, r.z + Math.sin(r.a) * r.r * k,
        r.w * grow * (wide ? away : 1), r.h * grow, r.d * grow * (wide ? 1 : away), 0, k > 0.5 && i % 3 === 0 ? Math.PI / 2 : 0, 0);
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
  // A few large ones cross close to the camera.
  for (const [beat, side, y, length, x, far] of [[80, 11, 3, 24, 1, 16], [88, -1, 13, 34, 0, -46], [92, 15, 5, 20, 1, 20], [97, -8, 3, 24, 1, -26], [95, -15, 3, 20, 0, 30], [103, 17, 9, 34, 1, -24]]) {
    beams.push({
      ...beside(beat, side), y, w: x ? length : 2.8, h: 2.8, d: x ? 2.8 : length,
      from: beat - 22, to: beat + 9, beat, early: -2, over: 12, far, dx: x ? 1 : 0, dz: x ? 0 : 1, sway: 0.8,
    });
  }
  for (const [beat, side, y, length, x] of [[81, 24, -2, 18, 0], [90, -22, -7, 16, 1], [94, -26, -8, 16, 1], [93, 19, -4, 12, 0]]) {
    bars.push({ ...beside(beat, side), y, w: x ? length : 2.2, h: 1.4, d: x ? 2.2 : length, from: beat - 22, to: beat + 9, beat, dy: 1, sway: 0.4 });
  }
  boxes(beams, brown);
  boxes(bars, tan);

  /* Cliffs that run beside the path and mirror it */

  const cliffs = [[], [], []];
  const cliff = (list, x0, z0, x1, z1, wide, top, beat, up) => list.push({
    x: (x0 + x1) / 2, y: (top + DEEP) / 2, z: (z0 + z1) / 2, w: Math.abs(x1 - x0) + wide, h: top - DEEP, d: Math.abs(z1 - z0) + wide,
    from: beat - 46, to: beat + 14, beat, early: 16, over: 14, far: up, dy: -1,
  });
  for (const [side, top] of [[6.5, -4], [-6.5, -5], [12, -10]]) {
    for (const s of level.segments) {
      const beat = s.beat - FIRST;
      if (beat < 114.5 || beat > 133.5) continue;
      const o = side * R;
      cliff(cliffs[side > 0 ? 1 : 2], s.x + o, s.z - o, s.end.x + o, s.end.z - o, 1.7, top, beat, 16);
    }
  }
  for (const [side, top, wide, list, step] of [[20, -1.5, 3.4, 1, 1.9], [-17, -0.5, 2.4, 0, 1.5], [-34, -4, 4, 1, 2.6], [38, -5, 5, 0, 2.4]]) {
    let p = beside(113, side), left = side > 0;
    for (let beat = 113; beat < 132; beat += step) {
      const len = pick(0.75, 1.25) * step * level.upb;
      const q = { x: p.x + (left ? len : 0), z: p.z + (left ? 0 : len) };
      cliff(cliffs[list], p.x, p.z, q.x, q.z, wide, top, beat, 24);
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
  for (let i = 0; i < 44; i++) {
    const beat = 134 + i * 1.15;
    const side = (i % 2 ? 1 : -1) * pick(17, 38);
    const length = pick(28, 46), size = pick(4.4, 7);
    const y = Math.abs(side) < 25 ? -pick(8, 18) : pick(-14, 3);
    // Most point in at the path.
    const yaw = Math.PI / 4 + pick(-0.6, 0.6);
    floats[rand() < 0.7 ? 0 : 1].push({
      ...beside(beat, side), y, w: length, h: size, d: size, rx: pick(-0.4, 0.4), ry: yaw, rz: pick(-0.3, 0.3),
      from: beat - 24, to: beat + 12, beat, early: 3, over: 9, far: pick(8, 26), dx: Math.sign(side) * R, dz: -Math.sign(side) * R,
      spin: [0, pick(-0.012, 0.012), 0], sway: 1,
    });
  }
  boxes(floats[0], orange);
  boxes(floats[1], brown);

  return {
    group,
    update(beat) {
      const b = beat - FIRST;
      for (const it of movers) if (b > it.from && b < it.to) it.move(b);
      tunnel.visible = b > 30 && b < 86;
      // Until then it is a small box in the distance.
      const open = ease(b, 64.6, 67.4);
      tunnel.rotation.x = -0.7 * (1 - open);
      tunnel.scale.setScalar(0.3 + 0.7 * open);
      for (const mesh of blocks) mesh.visible = b < 79;
    },
    dispose() {
      mats.forEach((mat) => mat.dispose());
    },
  };
}
