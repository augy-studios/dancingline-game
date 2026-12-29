// The great wheel: lamps round its rim and spokes, cars that hang level, turning with a nudge on each beat.

import { CanvasTexture, CylinderGeometry, Group, MeshBasicMaterial, OctahedronGeometry } from "../../../vendor/three.min.js";
import { Sculpt } from "../sculpt.js";
import { COLOURS, put, R } from "./kit.js";
import { trestle } from "./coaster.js";
import { eaves, festoon, tent } from "./gear.js";
import { carousel } from "./gate.js";

const CARS = 12;

// Faces back down the way, its middle `high` above the ground. `from` and `to` are the beats it is shown.
export function wheel(kit, at, radius, high, from, to, sea) {
  const { world, own, part, move, cloth, lit, bulbMat, rand } = kit;
  const foot = -3;
  const still = new Sculpt();
  still.at({ x: at.x, z: at.z, ry: Math.PI / 4 }, () => {
    for (const z of [-1.2, 1.2]) {
      for (const x of [-1, 1]) still.pole([x * radius * 0.55, foot, z * 1.6], [0, high, z], 0.32, "#6a55a0", 0.22, 5);
    }
    still.pole([0, high, -1.5], [0, high, 1.5], 0.7, "#f4d58a", 0.7, 8);
    still.at({ y: foot + 2.2 }, () => still.box(radius * 1.35, 0.6, 5, "#5a3f7a", "#3d2a58"));
  });

  const turning = new Sculpt();
  const point = (i, n, k, z) => [Math.cos((i / n) * Math.PI * 2) * radius * k, Math.sin((i / n) * Math.PI * 2) * radius * k, z];
  for (const z of [-0.6, 0.6]) {
    for (let i = 0; i < CARS * 3; i++) {
      turning.pole(point(i, CARS * 3, 1, z), point(i + 1, CARS * 3, 1, z), 0.16, "#8d7ac8", 0.16, 4);
      turning.pole(point(i, CARS * 3, 0.62, z), point(i + 1, CARS * 3, 0.62, z), 0.08, "#6a55a0", 0.08, 3);
    }
    for (let i = 0; i < CARS; i++) turning.pole([0, 0, z], point(i, CARS, 1, z), 0.09, "#b7a4e8", 0.09, 3);
  }
  const rim = new Group(), frame = new Group();
  rim.add(turning.mesh(lit, false));
  frame.add(rim);

  const list = [];
  for (let i = 0; i < 72; i++) list.push([...point(i, 72, 1.02, -0.8), i]);
  for (let i = 0; i < CARS; i++) for (let k = 2; k < 9; k += 1.5) list.push([...point(i, CARS, k / 10, -0.8), i + Math.round(k)]);
  const lamps = world.instanced(new OctahedronGeometry(1), bulbMat, list.length);
  rim.add(lamps);
  frame.position.set(at.x, high, at.z);
  frame.rotation.y = Math.PI / 4;

  const car = new Sculpt();
  car.pole([0, 0.1, 0], [0, -0.7, 0], 0.08, "#f4d58a", 0.08, 3);
  car.at({ y: -1.45 }, () => car.box(1.7, 1.1, 1.3, "#fff0dc", "#ffd9e8", "#c99ad8"));
  car.at({ y: -0.75 }, () => car.box(2.1, 0.22, 1.6, "#ff5f8f", "#d8437a"));
  car.at({ y: -1.35, z: -0.68 }, () => car.box(1.2, 0.5, 0.06, "#ffd27a"));
  const cars = world.instanced(car.geometry(), cloth, CARS);
  part(from, to, [still.mesh(cloth, false), frame, cars]);

  const colour = kit.colour, size = radius > 12 ? 0.3 : 0.24;
  let shown = NaN;
  move(from, to, (b) => {
    const beat = Math.floor(b), k = b - beat;
    const turn = world.calm ? 0 : (beat + 1 - (1 - k) ** 3) * 0.055;
    rim.rotation.z = turn;
    for (let i = 0; i < CARS; i++) {
      const a = turn + (i / CARS) * Math.PI * 2, x = Math.cos(a) * radius;
      put(cars, i, at.x + x * R, high + Math.sin(a) * radius, at.z - x * R, 1, 1, 1, Math.PI / 4);
    }
    cars.instanceMatrix.needsUpdate = true;
    const step = Math.floor(b * 2);
    if (step === shown) return;
    shown = step;
    const tone = COLOURS[Math.floor(b / 4) % 4];
    list.forEach(([x, y, z, n], i) => {
      const on = ((n - step) % 3 + 3) % 3 === 0;
      put(lamps, i, x, y, z, on ? size * 1.25 : size * 0.8);
      lamps.setColorAt(i, colour.set(i < 72 ? (on ? "#fff2c8" : tone) : tone).multiplyScalar(on ? 1 : 0.75));
    });
    lamps.instanceMatrix.needsUpdate = lamps.instanceColor.needsUpdate = true;
  });

  kit.halos(from, to, [{ x: at.x - R, y: high, z: at.z - R, colour: "#b98cff", size: radius * 0.75, strength: 0.22 }]);
  if (sea) {
    const under = [];
    for (let i = -3; i <= 3; i++) {
      const x = (i / 3) * radius * 0.85;
      under.push({ x: at.x + x * R, z: at.z - x * R, colour: COLOURS[(i + 8) % 4], long: radius * 1.6 * (1 - Math.abs(i) / 7), wide: 2.2, strength: 0.4 });
    }
    kit.shine(from, to, under);
  }
}

// Searchlights standing by the fair, sweeping round to a new place on every other beat.
export function beams(kit, spots, from, to, strength = 0.2) {
  const { world, own, part, move } = kit;
  const mat = own(new MeshBasicMaterial({ transparent: true, blending: 2, depthWrite: false, fog: false, map: fade() }));
  const mesh = world.instanced(new CylinderGeometry(2.6, 0.18, 46, 10, 1, true).translate(0, 23, 0), mat, spots.length);
  const colour = kit.colour;
  spots.forEach((p, i) => mesh.setColorAt(i, colour.set(p.colour).multiplyScalar(strength)));
  mesh.renderOrder = 3;
  part(from, to, [mesh]);
  move(from, to, (b) => {
    const beat = Math.floor(b / 2), k = b / 2 - beat, step = beat + 1 - (1 - Math.min(1, k * 2)) ** 3;
    spots.forEach((p, i) => {
      const s = world.calm ? i : step * 1.9 + i * 2.3;
      put(mesh, i, p.x, -0.6, p.z, 1, 1, 1, 0, Math.sin(s) * 0.5 + 0.12, Math.cos(s * 0.8 + i) * 0.5);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
}

// Bright at the lamp, gone at the far end.
function fade() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 64;
  const g = c.getContext("2d");
  const fill = g.createLinearGradient(0, 64, 0, 0);
  fill.addColorStop(0, "#ffffff");
  fill.addColorStop(1, "#000000");
  g.fillStyle = fill;
  g.fillRect(0, 0, 4, 64);
  return new CanvasTexture(c);
}

// Hoops of lamps standing round the path, which the line runs through.
function hoops(kit, beats) {
  const { line, draw, lit, cloth } = kit;
  const lamps = [], glows = [];
  draw(170, 208.3, (s) => {
    beats.forEach((beat, n) => {
      const p = line(beat), r = 6.4;
      // Open at the top, so nothing crosses in front of the line.
      const point = (i) => {
        const a = Math.PI / 2 + 0.55 + (i / 30) * (Math.PI * 2 - 1.1);
        return [p.x + Math.cos(a) * r * R, p.y + 2 + Math.sin(a) * r, p.z - Math.cos(a) * r * R];
      };
      for (let i = 0; i < 30; i++) {
        s.pole(point(i), point(i + 1), 0.16, n % 2 ? "#8a5ad8" : "#d8508a", 0.16, 4);
        const q = point(i);
        lamps.push({ x: q[0] - 0.14, y: q[1], z: q[2] - 0.14, colour: COLOURS[(n + 1) % 4], wake: beat - 2, size: 0.26, n: i });
      }
      for (const i of [0, 30]) {
        const q = point(i);
        glows.push({ x: q[0], y: q[1], z: q[2], colour: COLOURS[(n + 1) % 4], size: 1.8, wake: beat - 2 });
      }
    });
  }, cloth, false);
  kit.bulbs(170, 208.3, lamps);
  kit.halos(170, 208.3, glows);
}

export function wheels(kit) {
  // Far off across the lake as the drop lands, and again for the show
  const first = kit.beside(78, 24, 22);
  wheel(kit, first, 13, 13, 44, 84, true);
  // The great wheel itself, which the climb goes up beside
  const great = kit.beside(194, 26, 10);
  wheel(kit, great, 17, 17, 140, 208.3, false);
  hoops(kit, [182, 190, 198, 206]);
  const { draw, cloth, pick, rand } = kit;
  const near = [];
  draw(140, 208.3, (s) => {
    trestle(kit, s, 176, 207, -0.7);
    for (const [beat, across, r, style] of [
      [150, 11, 3.2, 0], [153, -12, 3, 1], [160, 14, 4, 2], [164, -10, 2.8, 3], [172, -14, 3.8, 0], [176, 13, 3, 1],
      [184, -12, 3, 2], [194, -15, 4, 3], [202, -11, 3, 0], [206, 15, 3.6, 2],
    ]) {
      const p = kit.room(beat, across, r * 1.25, r * 2);
      if (!p) continue;
      tent(s, p.x, p.z, r, -0.65, style);
      eaves(near, p.x, p.z, r, -0.65, beat - 4);
    }
    for (let i = 0; i < 70; i++) {
      const p = kit.beside(pick(146, 212), (rand() > 0.5 ? 1 : -1) * pick(27, 55), pick(-6, 8)), r = pick(1.8, 4);
      if (!kit.clear(p.x, p.z, r) || Math.hypot(p.x - great.x, p.z - great.z) < 14) continue;
      tent(s, p.x, p.z, r, -0.65, i);
      near.push({ x: p.x - r, y: r * 0.6, z: p.z - r, colour: COLOURS[i % 2], size: 0.24 });
    }
    for (const across of [7, -7]) {
      const got = festoon(kit, s, 146, 172, across, { every: 4, tall: 2.6, flags: true });
      near.push(...got.list);
    }
    // Paving, and lamp posts down both sides
    for (let i = 0; i < 620; i++) {
      const p = kit.beside(pick(142, 212), pick(-24, 24), pick(-3, 3)), w = pick(0.5, 1.6);
      s.quad([p.x - w, -0.64, p.z], [p.x, -0.64, p.z + w], [p.x + w, -0.64, p.z], [p.x, -0.64, p.z - w], ["#3a3f80", "#444a92", "#303670"][i % 3]);
    }
    for (let beat = 146, n = 0; beat < 206; beat += 4, n++) {
      for (const across of [10, -10]) {
        const p = kit.room(beat + (across > 0 ? 0 : 2), across, 1, 4);
        if (p) kit.lamp(s, p.x, p.z, { y: -0.6, tall: 3.4, colour: COLOURS[(n + (across > 0 ? 0 : 1)) % 4], wake: beat - 3 });
      }
    }
  }, cloth, false);
  kit.light(140, 208.3);
  kit.bulbs(140, 208.3, near);
  beams(kit, [[176, 26], [184, -20], [196, -24], [204, 30], [212, -22]].map(([b, across], i) => ({ ...kit.beside(b, across, 10), colour: COLOURS[i % 4] })), 168, 208.3);

  carousel(kit, 166, -12, 144, 190);
  carousel(kit, 199, -13, 172, 208.3);

  const last = kit.beside(248, 26, 20);
  wheel(kit, last, 13, 13, 214, 262, true);
}
