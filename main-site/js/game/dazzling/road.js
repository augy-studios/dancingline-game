// The way there, in the last gold of the afternoon: sunflower fields, fair trucks rolling in,
// and a sign whose lamps point on to the gate.

import { Color, CylinderGeometry } from "../../../vendor/three.min.js";
import { Sculpt } from "../sculpt.js";
import { COLOURS, FACING, put, R } from "./kit.js";
import { ease, thump } from "./anim.js";

const FROM = -40, TO = 8, FLOOR = -0.65;

export function road(kit) {
  const { world, draw, part, move, pick, any, rand, cloth, solid, level } = kit;
  if (!level.start) return;
  const spot = (beat, across) => kit.beside(beat, across);

  // Lying flat: ruts and patches of the lane, and grass out in the fields
  draw(FROM, TO, (s) => {
    for (let i = 0; i < 460; i++) {
      const p = spot(pick(-34, 3), pick(-46, 46)), w = pick(0.5, 1.9);
      const c = any(["#a3a851", "#8d9a46", "#b5a552", "#7f9147"]);
      s.quad([p.x - w, FLOOR + 0.01, p.z], [p.x, FLOOR + 0.01, p.z + w], [p.x + w, FLOOR + 0.01, p.z], [p.x, FLOOR + 0.01, p.z - w], c);
    }
    for (let i = 0; i < 240; i++) {
      const p = spot(pick(-32, 2), (rand() > 0.5 ? 1 : -1) * pick(4.5, 40));
      if (!kit.clear(p.x, p.z, 0.8)) continue;
      for (let k = 0; k < 3; k++) {
        const a = pick(0, 6.28), h = pick(0.35, 0.8), x = p.x + pick(-0.4, 0.4), z = p.z + pick(-0.4, 0.4), dx = Math.cos(a) * 0.1, dz = Math.sin(a) * 0.1;
        const tip = [x + pick(-0.2, 0.2), FLOOR + h, z + pick(-0.2, 0.2)], c = any(["#8c9a4a", "#a8a850", "#7a8a48"]);
        s.tri([x - dx, FLOOR, z - dz], [x + dx, FLOOR, z + dz], tip, c).tri([x + dx, FLOOR, z + dz], [x - dx, FLOOR, z - dz], tip, c);
      }
    }
  }, cloth, false);

  // A wooden fence along the lane, and round trees behind it
  draw(FROM, TO + 6, (s) => {
    for (const across of [6.6, -6.6]) {
      let last = null;
      for (let b = -29; b <= -6; b += 1.05) {
        const p = spot(b, across);
        if (!kit.clear(p.x, p.z, 0.4)) { last = null; continue; }
        s.pole([p.x, FLOOR - 0.4, p.z], [p.x, 0.75, p.z], 0.13, "#8a5a44", 0.11, 5);
        if (last) for (const y of [0.05, 0.5]) s.pole([last.x, y, last.z], [p.x, y, p.z], 0.07, "#a87050", 0.07, 4);
        last = p;
      }
    }
    for (let i = 0; i < 34; i++) {
      const p = spot(pick(-32, 1), (i % 2 ? 1 : -1) * pick(20, 52)), h = pick(2.6, 5);
      if (!kit.clear(p.x, p.z, 3) || kit.hides(p.x, p.z, 2.4, h + 2.4, -8)) continue;
      const leaf = any(["#c98a3e", "#b7a043", "#8f9a48", "#d0713e"]);
      s.pole([p.x, FLOOR, p.z], [p.x, h * 0.6, p.z], 0.28, "#6d4038", 0.18, 5);
      s.at({ x: p.x, y: h, z: p.z }, () => s.rock(rand, h * 0.52, h * 0.5, h * 0.52, leaf, { low: "#6d5a3a", rough: 0.16 }));
    }
  }, cloth);

  // Sunflowers in rows. Each turns its face to the line as it goes by, and nods on the beat.
  const flowers = [];
  for (let b = -30; b < 0; b += 0.95) {
    for (const side of [-1, 1]) {
      for (const row of [4.9, 8.2, 10.2, 12.3, 14.5]) {
        const p = spot(b + pick(-0.25, 0.25), side * (row + pick(-0.4, 0.4)));
        if (side > 0 && row > 9 && row < 14 && b > -23) continue; // the trucks' lane
        if (b > -6) continue;
        if (kit.clear(p.x, p.z, 1)) flowers.push({ ...p, tall: row < 6 ? pick(0.7, 1.1) : pick(1.4, 2.3), k: rand() * 6, size: row < 6 ? pick(0.8, 1) : pick(1.25, 1.7) });
      }
    }
  }
  const stem = new Sculpt();
  stem.pole([0, 0, 0], [0, 1, 0], 0.06, "#6f8440", 0.05, 4);
  stem.tri([0, 0.45, 0], [0.42, 0.62, 0.1], [0.1, 0.4, 0.05], "#8a9c4a").tri([0.1, 0.4, 0.05], [0.42, 0.62, 0.1], [0, 0.45, 0], "#8a9c4a");
  const head = new Sculpt();
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * 6.283, at = (o, r, z) => [Math.cos(a + o) * r, Math.sin(a + o) * r, z];
    const c = i % 2 ? "#ffd02e" : "#ffb81f", tip = at(0, 0.72, 0.02), low = at(0, 0.12, 0.05), l = at(-0.3, 0.46, 0.08), r = at(0.3, 0.46, 0.08);
    head.quad(low, r, tip, l, c).quad(low, l, tip, r, "#d99a24");
  }
  head.at({ z: 0.07, rx: Math.PI / 2 }, () => head.pole([0, -0.06, 0], [0, 0.05, 0], 0.25, "#7a4424", 0.17, 8));
  const stems = world.instanced(stem.geometry(), cloth, flowers.length), heads = world.instanced(head.geometry(), cloth, flowers.length);
  part(FROM, TO, [stems, heads]);
  move(FROM, TO, (b, t) => {
    const f = world.focus;
    flowers.forEach((p, i) => {
      const sway = world.calm ? 0 : Math.sin(t * 1.1 + p.k) * 0.05;
      const nod = world.calm ? 0 : thump(b / 2 + (i % 2) / 2) * 0.12;
      put(stems, i, p.x, FLOOR, p.z, 1, p.tall, 1, p.k, sway);
      const near = Math.max(0, 1 - Math.hypot(f.x - p.x, f.z - p.z) / 26);
      // back down the lane, then after the line as it passes
      const sun = -Math.PI * 0.75, to = Math.atan2(f.x - p.x, f.z - p.z);
      const turn = sun + Math.atan2(Math.sin(to - sun), Math.cos(to - sun)) * near * near * (3 - 2 * near);
      put(heads, i, p.x + sway * p.tall, FLOOR + p.tall, p.z, p.size, p.size, p.size, turn, -0.55 + nod);
    });
    stems.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
  });

  // Three trucks bringing the last of the fair, each with a striped trailer
  const truck = (cab, stripe) => {
    const s = new Sculpt();
    // forwards is +z
    s.at({ y: 0.55, z: 3.1 }, () => s.box(1.9, 0.75, 2.3, cab));
    s.at({ y: 1.3, z: 2.75 }, () => s.box(1.8, 0.95, 1.35, cab, cab, cab));
    s.at({ y: 1.48, z: 3.44 }, () => s.box(1.5, 0.55, 0.06, "#ffe9b8"));
    for (const x of [-0.92, 0.92]) s.at({ y: 1.48, z: 2.8, x }, () => s.box(0.06, 0.5, 0.8, "#ffe9b8"));
    s.at({ y: 0.45, z: -0.6 }, () => s.box(2, 0.3, 5, "#5a3566"));
    for (let i = 0; i < 8; i++) s.at({ y: 0.75, z: -2.75 + i * 0.61 }, () => s.box(2.2, 2, 0.61, i % 2 ? stripe : "#fff0dc"));
    s.at({ y: 2.75, z: -0.6 }, () => s.prism([[-1.35, -2.6], [1.35, -2.6], [1.35, 2.6], [-1.35, 2.6]], 0, 0.55, { cap: stripe, high: stripe, low: "#ffd27a", grow: 0.55 }));
    s.pole([0, 3.2, -2.6], [0, 4.3, -2.6], 0.05, "#f4d58a", 0.04, 4);
    s.tri([0, 4.3, -2.6], [0, 3.75, -2.6], [0, 4, -3.6], stripe).tri([0, 4, -3.6], [0, 3.75, -2.6], [0, 4.3, -2.6], stripe);
    return s.geometry();
  };
  const trucks = [[-17.5, "#3f9aa8", "#ff4f6d"], [-13.2, "#ff8a3d", "#63a8e0"], [-9, "#e0486a", "#8a4fb0"]].map(([b, cab, stripe]) => {
    const mesh = world.instanced(truck(cab, stripe), cloth, 1);
    mesh.castShadow = true;
    return { b, mesh };
  });
  const tyre = new CylinderGeometry(0.46, 0.46, 0.34, 10).rotateZ(Math.PI / 2);
  const hub = new Sculpt();
  hub.at({}, () => hub.box(0.38, 0.6, 0.16, "#ffd27a")).at({}, () => hub.box(0.38, 0.16, 0.6, "#ffd27a"));
  const wheels = world.instanced(tyre, kit.own(solid.clone()), trucks.length * 6), hubs = world.instanced(hub.geometry(), cloth, trucks.length * 6);
  wheels.material.vertexColors = false;
  wheels.material.color.set("#3a2438");
  part(FROM, TO + 8, [wheels, hubs, ...trucks.map((q) => q.mesh)]);
  const a = kit.centre(-20), z = kit.centre(4), long = Math.hypot(z.x - a.x, z.z - a.z) / 24;
  const lights = trucks.map(() => ({ x: 0, y: 0.5, z: 0, colour: "#ffe2a0", size: 1.1, strength: 0.5 }));
  move(FROM, TO + 8, (b) => {
    // They roll along at a fair part of the line's pace, then draw up by the gate.
    const u = Math.max(0, Math.min(1, (b + 22) / 24)), gone = world.calm ? 5 : 5.5 * (u - (u ** 3) / 3) * 1.5;
    trucks.forEach((q, i) => {
      const p = spot(-8, 11.4), d = (q.b + gone + 8) * long;
      const x = p.x + d * R, zz = p.z + d * R, hop = world.calm ? 0 : Math.sin(b * 2.1 + i) * 0.025;
      put(q.mesh, 0, x, FLOOR + 0.1 + hop, zz, 1, 1, 1, Math.PI / 4);
      q.mesh.instanceMatrix.needsUpdate = true;
      lights[i].x = x + 4.4 * R;
      lights[i].z = zz + 4.4 * R;
      let n = i * 6;
      for (const at of [3.3, -0.9, -2.2]) {
        for (const side of [-1, 1]) {
          const wx = x + (at + side * 1.02) * R, wz = zz + (at - side * 1.02) * R, spin = (d + at) / 0.46;
          put(wheels, n, wx, FLOOR + 0.46, wz, 1, 1, 1, Math.PI / 4, spin);
          put(hubs, n++, wx, FLOOR + 0.46, wz, 1, 1, 1, Math.PI / 4, spin);
        }
      }
    });
    wheels.instanceMatrix.needsUpdate = hubs.instanceMatrix.needsUpdate = true;
  });
  kit.halos(FROM, TO + 8, lights);

  // The sign: a board on two posts, its arrow of lamps running on towards the gate
  const p = spot(-9.5, -9.6), arrow = [];
  const face = (u, y, out = 0) => [p.x + (u - out) * R, y, p.z + (-u - out) * R];
  draw(FROM, TO, (s) => {
    for (const u of [-2, 2]) s.pole([...face(u, FLOOR)], [...face(u, 4.6)], 0.14, "#6d4038", 0.12, 5);
    s.at({ x: p.x, y: 2.3, z: p.z, ry: FACING }, () => {
      s.at({}, () => s.box(5.4, 2.6, 0.22, "#ff4f6d", "#c92f55"));
      s.at({ y: 0.2 }, () => s.box(4.9, 2.2, 0.32, "#fff0dc", "#fff0dc"));
    });
  }, cloth);
  for (let i = 0; i < 9; i++) arrow.push({ u: -1.6 + i * 0.4, y: 2.4, n: i });
  for (const [u, y, n] of [[1.25, 2.78, 7], [0.9, 3.12, 6], [1.25, 2.02, 7], [0.9, 1.68, 6]]) arrow.push({ u, y, n });
  kit.bulbs(FROM, TO, arrow.map(({ u, y, n }) => {
    const [x, h, zz] = face(u, y, 0.34);
    return { x, y: h, z: zz, colour: "#ff3f5f", size: 0.2, n };
  }));

  // Seeds and petals drifting over the fields
  const bits = Array.from({ length: 60 }, () => ({ ...spot(pick(-24, 6), pick(-24, 24)), y: pick(0.4, 5), k: rand() * 6, v: pick(0.5, 1.2) }));
  const fluff = world.instanced(new CylinderGeometry(0.07, 0.07, 0.07, 5), kit.bulbMat, bits.length);
  const c = new Color();
  bits.forEach((q, i) => fluff.setColorAt(i, c.set(i % 4 ? "#ffe9b0" : COLOURS[i % 5])));
  part(FROM, TO, [fluff]);
  move(FROM, TO, (b, t) => {
    const out = 1 - ease(b, 2, 5);
    bits.forEach((q, i) => put(fluff, i, q.x + (world.calm ? 0 : t * q.v * 0.7), q.y + Math.sin(t * 0.9 + q.k) * 0.5, q.z + Math.cos(t * 0.6 + q.k) * 0.6, out));
    fluff.instanceMatrix.needsUpdate = true;
  });
}
