// The gate at sunset, then the midway: striped tents, stalls, balloons and two carousels.

import { Color, CylinderGeometry, Group, IcosahedronGeometry } from "../../../vendor/three.min.js";
import { Sculpt } from "../sculpt.js";
import { COLOURS, FACING, put, R } from "./kit.js";
import { eaves, festoon, tent } from "./gear.js";

const HORSE_TINTS = ["#ffffff", "#ffb8d2", "#b9ecff", "#ffe39a", "#d8c2ff"];

function tower(s, x, z, tall) {
  const N = 10, r = 1.35;
  const ring = (i, k, y) => [x + Math.cos((i / N) * Math.PI * 2) * r * k, y, z + Math.sin((i / N) * Math.PI * 2) * r * k];
  for (let i = 0; i < N; i++) {
    for (let h = 0; h < 6; h++) {
      const y = -0.65 + (h * tall) / 6, up = -0.65 + ((h + 1) * tall) / 6;
      const c = (i + h) % 2 ? "#ff4f6d" : "#fff0dc";
      s.quad(ring(i + 1, 1 - (h + 1) * 0.04, up), ring(i, 1 - (h + 1) * 0.04, up), ring(i, 1 - h * 0.04, y), ring(i + 1, 1 - h * 0.04, y), c);
    }
    s.tri(ring(i + 1, 1.25, tall - 0.65), ring(i, 1.25, tall - 0.65), [x, tall + 2.2, z], i % 2 ? "#8a3f8f" : "#b04a9a");
  }
  s.pole([x, tall + 2.2, z], [x, tall + 3.8, z], 0.08, "#f4d58a", 0.05, 4);
  s.tri([x, tall + 3.8, z], [x, tall + 3, z], [x + 0.9, tall + 3.4, z - 0.9], "#ffd27a");
  s.tri([x + 0.9, tall + 3.4, z - 0.9], [x, tall + 3, z], [x, tall + 3.8, z], "#ffd27a");
}

// A carousel: the floor, roof and horses turn, and the horses ride up and down on the beat.
export function carousel(kit, beat, across, from, to) {
  const { own, move, part, borrow, world, cloth, lit } = kit;
  const at = kit.room(beat, across, 6, 0);
  if (!at) return;
  const y = -0.65, R0 = 4.6, HORSES = 8;
  const still = new Sculpt();
  still.at({ x: at.x, y, z: at.z }, () => {
    still.pole([0, 0, 0], [0, 6.6, 0], 0.55, "#f4d58a", 0.45, 8);
  });
  const turning = new Sculpt();
  const N = 16;
  const ring = (i, r, h) => [Math.cos((i / N) * Math.PI * 2) * r, h, Math.sin((i / N) * Math.PI * 2) * r];
  for (let i = 0; i < N; i++) {
    const c = i % 2 ? "#ff5f8f" : "#fff0dc";
    turning.quad(ring(i, R0, 0.45), ring(i + 1, R0, 0.45), ring(i + 1, R0, 0), ring(i, R0, 0), i % 2 ? "#8a3f8f" : "#f4d58a");
    turning.tri([0, 0.45, 0], ring(i + 1, R0, 0.45), ring(i, R0, 0.45), i % 2 ? "#b4637f" : "#c97a86");
    turning.tri(ring(i + 1, R0 * 1.12, 5.6), ring(i, R0 * 1.12, 5.6), [0, 8, 0], c);
    turning.quad(ring(i + 1, R0 * 1.12, 5.6), ring(i, R0 * 1.12, 5.6), ring(i, R0 * 1.12, 5.1), ring(i + 1, R0 * 1.12, 5.1), i % 2 ? "#f4d58a" : "#8a3f8f");
  }
  turning.pole([0, 7.9, 0], [0, 9.3, 0], 0.1, "#f4d58a", 0.05, 4);
  const spin = new Group();
  spin.add(turning.mesh(cloth, true));
  spin.position.set(at.x, y, at.z);
  part(from, to, [still.mesh(cloth), spin]);
  const poles = world.instanced(new CylinderGeometry(0.07, 0.07, 1, 5), own(cloth.clone()), HORSES);
  poles.material.vertexColors = false;
  poles.material.color.set("#f4d58a");
  poles.material.emissive.set("#6a4a18");
  part(from, to, [poles]);

  let horses = null;
  borrow("horse", from, to, HORSES, (mesh) => {
    horses = mesh;
    const c = new Color();
    for (let i = 0; i < HORSES; i++) mesh.setColorAt(i, c.set(HORSE_TINTS[i % HORSE_TINTS.length]));
  }, cloth);
  move(from, to, (b) => {
    const turn = world.calm ? 0 : b * 0.16;
    spin.rotation.y = -turn;
    for (let i = 0; i < HORSES; i++) {
      const a = turn + (i / HORSES) * Math.PI * 2;
      const x = at.x + Math.cos(a) * 3.55, z = at.z + Math.sin(a) * 3.55;
      // Every other horse is up on the beat while its neighbours are down.
      const lift = world.calm ? 0 : Math.cos(Math.PI * (b + (i % 2)));
      put(poles, i, x, y + 2.9, z, 1, 5, 1);
      if (horses) put(horses, i, x, y + 1.25 + lift * 0.55, z, 1.25, 1.25, 1.25, -a, lift * 0.14);
    }
    poles.instanceMatrix.needsUpdate = true;
    if (horses) horses.instanceMatrix.needsUpdate = true;
  });

  const lamps = [], glows = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    lamps.push({ x: at.x + Math.cos(a) * R0 * 1.14, y: y + 5.35, z: at.z + Math.sin(a) * R0 * 1.14, colour: COLOURS[i % 3], wake: beat - 8, size: 0.2 });
  }
  glows.push({ x: at.x, y: y + 3.2, z: at.z, colour: "#ffb45e", size: 6, strength: 0.35, wake: beat - 8 });
  kit.bulbs(from, to, lamps);
  kit.halos(from, to, glows);
}

// Balloons on strings that sway and nod on the beat.
function balloons(kit, spots, from, to) {
  const { world, own, move, part, solid } = kit;
  if (!spots.length) return;
  const each = 5;
  const skin = own(solid.clone());
  skin.vertexColors = false;
  skin.emissive.set("#3a1830");
  const mesh = world.instanced(new IcosahedronGeometry(1, 1), skin, spots.length * each);
  const strings = world.instanced(new CylinderGeometry(0.02, 0.02, 1, 3), kit.bulbMat, spots.length * each);
  const c = new Color();
  for (let i = 0; i < mesh.count; i++) {
    mesh.setColorAt(i, c.set(COLOURS[(i * 7) % COLOURS.length]));
    strings.setColorAt(i, c.set("#c9a8c8"));
  }
  part(from, to, [mesh, strings]);
  move(from, to, (b, t) => {
    spots.forEach((p, n) => {
      for (let k = 0; k < each; k++) {
        const i = n * each + k, a = k * 2.3;
        const nod = world.calm ? 0 : (1 - (((b % 1) + 1) % 1)) ** 2 * 0.18;
        const x = p.x + Math.cos(a) * 0.7 + Math.sin(t * 1.3 + i) * 0.18;
        const z = p.z + Math.sin(a) * 0.7 + Math.cos(t * 1.1 + i) * 0.18;
        const y = 2.6 + (k % 3) * 0.6 + nod;
        put(mesh, i, x, y, z, 0.48, 0.6, 0.48);
        put(strings, i, (x + p.x) / 2, (y - 0.6 - 0.65) / 2, (z + p.z) / 2, 1, y - 0.6 + 0.65, 1);
      }
    });
    mesh.instanceMatrix.needsUpdate = strings.instanceMatrix.needsUpdate = true;
  });
}

export function gate(kit) {
  const { draw, beside, room, pick, rand, cloth, lit, borrow, part, move, world } = kit;

  // The gate: two striped towers, an arch of lamps between them and fences out to each side.
  const left = beside(7, 10.5), right = beside(7, -10.5);
  const lamps = [], glows = [];
  draw(-20, 26, (s) => {
    tower(s, left.x, left.z, 7.4);
    tower(s, right.x, right.z, 7.4);
  }, cloth);
  for (const p of [left, right]) {
    glows.push({ x: p.x, y: 7, z: p.z, colour: "#ffb45e", size: 3.5 });
    eaves(lamps, p.x, p.z, 1.35, -0.65, 0, 7.4);
  }
  for (const [high, sag] of [[13, -0.1], [8.4, 1.6]]) {
    for (let i = 0; i <= 26; i++) {
      const k = i / 26, up = 4 * k * (1 - k);
      lamps.push({ x: left.x + (right.x - left.x) * k, y: 9 + (high - 9) * up - (sag > 0 ? 1.6 + sag * up : 0), z: left.z + (right.z - left.z) * k, colour: COLOURS[i % 3], wake: 3, size: 0.2, n: i });
    }
  }
  kit.bulbs(-20, 26, lamps);
  kit.halos(-20, 26, glows);

  // Fences of posts and strings from the car park to the midway
  draw(-20, 52, (s) => {
    for (const across of [6.4, -6.4]) {
      const { list } = festoon(kit, s, across > 0 ? -5 : -4, 44, across, { every: 4, tall: 2.4, flags: true });
      kit.bulbs(-20, 52, list);
    }
  });
  // Booths by the gate, stalls down the midway
  const stalls = { booth: [[2, 10], [2, -10], [12, -9.5]], food: [[20, 9.5], [34, -9], [45, 9]], drinks: [[23, -9], [37, 9.5], [48, -9.5]] };
  for (const [name, list] of Object.entries(stalls)) {
    const spots = list.map(([b, across]) => ({ p: room(b, across, 2.2, 4), b })).filter((q) => q.p);
    borrow(name, -20, 58, spots.length, (mesh) => {
      // Their fronts face back towards the camera and in to the path.
      spots.forEach(({ p }, i) => put(mesh, i, p.x, -0.65, p.z, 2.7, 2.7, 2.7, Math.PI + FACING));
    }, cloth);
    kit.halos(-20, 58, spots.map(({ p, b }) => ({ x: p.x - R, y: 2.2, z: p.z - R, colour: "#ffcf80", size: 2, strength: 0.2, wake: b - 4 })));
  }

  carousel(kit, 27, 12, 6, 58);
  carousel(kit, 41, -12.5, 20, 64);

  // Tents near and far
  const near = [], cord = [];
  const tents = [
    [-3, 13, 3], [-2, -14, 2.6], [11, 14, 3.4], [13, -13, 2.8], [18, -12, 3], [21, 19, 4], [29, -13, 3.2], [33, 14, 3],
    [36, -18, 4.4], [39, 17, 3.6], [47, 13, 3.2], [49, -13, 2.8], [5, 22, 4.5], [8, -23, 4], [26, 25, 5], [44, -24, 5], [52, 20, 4],
  ];
  draw(-20, 60, (s) => {
    tents.forEach(([beat, across, r], i) => {
      const p = room(beat, across, r * 1.25, r * 2);
      if (!p) return;
      tent(s, p.x, p.z, r, -0.65, i);
      eaves(near, p.x, p.z, r, -0.65, beat - 4);
    });
    // Far off, the fair goes on.
    for (let i = 0; i < 60; i++) {
      const beat = pick(-10, 60), across = (rand() > 0.5 ? 1 : -1) * pick(28, 55);
      const p = beside(beat, across, pick(-6, 10)), r = pick(2, 4.5);
      if (kit.clear(p.x, p.z, r)) tent(s, p.x, p.z, r, -0.65, i);
    }
    // Paving: flat stones strewn over the ground
    for (let i = 0; i < 520; i++) {
      const p = beside(pick(-8, 54), pick(-22, 22), pick(-3, 3)), w = pick(0.5, 1.5);
      s.quad([p.x - w, -0.64, p.z], [p.x, -0.64, p.z + w], [p.x + w, -0.64, p.z], [p.x, -0.64, p.z - w], ["#8f5782", "#a5668a", "#84507c"][i % 3]);
    }
  }, cloth, false);
  kit.bulbs(-20, 60, near);

  const bunches = [[0, 7.8], [9, -7.6], [17, 8], [24, -7.4], [31, 7.6], [38, -7.8], [46, -8]]
    .map(([b, across]) => room(b, across, 1.3, 5)).filter(Boolean);
  balloons(kit, bunches, -8, 56);
}
