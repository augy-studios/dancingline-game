// The great wheel: lamps round its rim and spokes, cars that hang level, turning with a nudge on each beat.

import { CanvasTexture, CylinderGeometry, Group, MeshBasicMaterial, OctahedronGeometry } from "../../../vendor/three.min.js";
import { Sculpt } from "../sculpt.js";
import { COLOURS, come, put, R, risen } from "./kit.js";
import { trestle } from "./coaster.js";
import { ease, pop, spray, thump } from "./anim.js";
import { eaves, festoon, pitch, unroll } from "./gear.js";
import { carousel } from "./gate.js";

const CARS = 12;

// Faces back down the way, its middle `high` above the ground. `from` and `to` are the beats it is shown.
// It is put up on `rise.on`, the legs first and then the wheel, and goes down again on `rise.off`.
export function wheel(kit, at, radius, high, from, to, sea, roll = Infinity, power = -Infinity, rise = {}) {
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
  const legs = still.mesh(cloth, false);
  part(from, to, [legs, frame, cars]);
  const { on, off: down, over = 3 } = rise;
  const stand = { on, off: down === undefined ? undefined : down + 0.5, over, depth: high + 4 };
  const hoist = { on: on === undefined ? undefined : on + 0.8, off: down, over, depth: high + radius + 4 };

  const colour = kit.colour, size = radius > 12 ? 0.3 : 0.24;
  let shown = NaN;
  move(from, to, (b) => {
    // Once it is off: a hop, a half turn to face its way, then away down the fair.
    const off = world.calm ? 0 : Math.max(0, b - roll);
    legs.position.y = -(1 - risen(b, stand)) * stand.depth;
    const lift = -(1 - risen(b, hoist)) * hoist.depth;
    const gone = off < 2 ? off * off * 1.4 : (off - 2) * 5.6 + 5.6;
    const ry = (Math.PI / 4) * (1 - ease(off, 0, 1.5));
    // faster than the line, and a little out from it
    const ax = gone * 0.79, az = gone * 0.61;
    const hop = Math.sin(Math.min(1, off) * Math.PI) * 3 + (off > 1 ? Math.abs(Math.sin((off - 1) * Math.PI)) * 0.8 : 0);
    const turn = (world.calm ? 0 : b * 0.055) - gone / radius;
    rim.rotation.z = turn;
    const x0 = at.x + ax, z0 = at.z + az, y0 = high + hop + lift, cos = Math.cos(ry), sin = Math.sin(ry);
    frame.position.set(x0, y0, z0);
    frame.rotation.y = ry;
    for (let i = 0; i < CARS; i++) {
      const a = turn + (i / CARS) * Math.PI * 2, x = Math.cos(a) * radius;
      put(cars, i, x0 + x * cos, y0 + Math.sin(a) * radius, z0 - x * sin, 1, 1, 1, ry);
    }
    cars.instanceMatrix.needsUpdate = true;
    const step = Math.floor(b * 2);
    if (step === shown) return;
    shown = step;
    const tone = COLOURS[Math.floor(b / 4) % 4];
    list.forEach(([x, y, z, n], i) => {
      const on = ((n - step) % 3 + 3) % 3 === 0;
      const lit = world.calm || b >= power + (i < 72 ? i / 9 : 8);
      put(lamps, i, x, y, z, on && lit ? size * 1.25 : size * 0.8);
      lamps.setColorAt(i, colour.set(i < 72 && on ? "#fff2c8" : tone).multiplyScalar(!lit ? 0.12 : on ? 1 : 0.75));
    });
    lamps.instanceMatrix.needsUpdate = lamps.instanceColor.needsUpdate = true;
  });

  kit.halos(from, to, [{ x: at.x - R, y: high, z: at.z - R, colour: "#b98cff", size: radius * 0.75, strength: 0.22, r: hoist }]);
  if (sea) {
    const under = [];
    for (let i = -3; i <= 3; i++) {
      const x = (i / 3) * radius * 0.85;
      under.push({ x: at.x + x * R, z: at.z - x * R, colour: COLOURS[(i + 8) % 4], long: radius * 1.6 * (1 - Math.abs(i) / 7), wide: 2.2, strength: 0.4, r: hoist });
    }
    kit.shine(from, to, under);
  }
}

// How a searchlight leans in each figure: all together, a fan opening and shutting, crossing, then circling.
function lean(figure, b, i, count, out) {
  const k = (((figure % 4) + 4) % 4), mid = i - (count - 1) / 2;
  const s = Math.sin((Math.PI * b) / 4), a = (Math.PI * b) / 4 + (i / count) * Math.PI * 2;
  out[0] = k === 0 ? 0.2 : k === 1 ? 0.12 : k === 2 ? 0.15 + 0.2 * s : Math.sin(a) * 0.45 + 0.1;
  out[1] = k === 0 ? s * 0.6 : k === 1 ? mid * 0.17 * (0.35 + Math.abs(s)) : k === 2 ? (i % 2 ? 1 : -1) * s * 0.55 : Math.cos(a) * 0.45;
  return out;
}

// Searchlights standing by the fair, moving in formation.
// They grow from their lamps one after another, and draw back in before `to`.
export function beams(kit, spots, from, to, strength = 0.2) {
  const { world, own, part, move } = kit;
  const mat = own(new MeshBasicMaterial({ transparent: true, blending: 2, depthWrite: false, fog: false, map: fade() }));
  const mesh = world.instanced(new CylinderGeometry(2.6, 0.18, 46, 10, 1, true).translate(0, 23, 0), mat, spots.length);
  const colour = kit.colour;
  spots.forEach((p, i) => mesh.setColorAt(i, colour.set(p.colour).multiplyScalar(strength)));
  mesh.renderOrder = 3;
  part(from, to, [mesh]);
  const was = [0, 0], now = [0, 0];
  move(from, to, (b) => {
    // A new figure every two bars, turning into the next over a beat.
    const n = Math.floor(b / 8), blend = ease(b, n * 8, 1);
    spots.forEach((p, i) => {
      const a = lean(n - 1, b, i, spots.length, was), z = lean(n, b, i, spots.length, now);
      const rx = world.calm ? 0.12 : a[0] + (z[0] - a[0]) * blend;
      const rz = world.calm ? (i - spots.length / 2) * 0.12 : a[1] + (z[1] - a[1]) * blend;
      const k = risen(b, { on: from + i * 0.4, off: to - 3 - (spots.length - i) * 0.2, over: 2.5 });
      put(mesh, i, p.x, -0.6, p.z, Math.min(1, k * 3), k, Math.min(1, k * 3), 0, rx, rz);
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

// Hoops of lamps that spring up round the path just ahead, which the line runs through.
function hoops(kit, beats) {
  const { world, line, part, move, lit, cloth } = kit;
  beats.forEach((beat, n) => {
    const p = line(beat), r = 6.4;
    const ring = new Sculpt(), lamps = new Sculpt();
    // Open at the top, so nothing crosses in front of the line.
    const point = (i, k = r) => {
      const a = Math.PI / 2 + 0.55 + (i / 30) * (Math.PI * 2 - 1.1);
      return [Math.cos(a) * k * R, Math.sin(a) * k, -Math.cos(a) * k * R];
    };
    for (let i = 0; i <= 30; i++) {
      if (i < 30) ring.pole(point(i), point(i + 1), 0.16, n % 2 ? "#8a5ad8" : "#d8508a", 0.16, 4);
      const [x, y, z] = point(i);
      const size = i % 30 === 0 ? 0.55 : 0.3;
      lamps.at({ x: x - 0.16, y, z: z - 0.16 }, () => lamps.box(size, size, size, i % 2 ? COLOURS[(n + 1) % 4] : "#fff2c8"));
    }
    const hoop = ring.mesh(cloth, false);
    hoop.add(lamps.mesh(lit, false));
    part(beat - 14, Math.min(beat + 6, 208.4), [hoop]);
    move(beat - 14, Math.min(beat + 6, 208.4), (b) => {
      const k = (world.calm ? ease(b, beat - 9, 1.8) : pop(b, beat - 9, 1.8)) * (1 - ease(b, Math.min(beat + 4, 206.8), 1.5));
      const knock = world.calm ? 0 : thump(b / 2) * 0.02;
      hoop.position.set(p.x, p.y + 2 - (1 - k) * 11, p.z);
      hoop.scale.setScalar(Math.max(0.01, k + knock));
    });
  });
}

export function wheels(kit) {
  // Far off across the lake as the drop lands, and again for the show
  const first = kit.beside(78, 24, 22);
  wheel(kit, first, 13, 13, 44, 86, true, Infinity, -Infinity, { on: 48, off: 82 });
  // The great wheel itself, which the climb goes up beside
  const great = kit.beside(194, 26, 10);
  wheel(kit, great, 17, 17, 122, 211, false, 196, 152, { off: 207.6 });
  spray(kit, Array.from({ length: 12 }, (_, i) => {
    const gone = i < 2 ? i * i * 1.4 : (i - 2) * 5.6 + 5.6;
    return { beat: 196 + i, x: great.x + gone * 0.79, y: -0.4, z: great.z + gone * 0.61, colour: ["#ffd27a", "#ffffff", "#b98cff"], speed: 7, up: 7, fall: 14, size: 0.36 };
  }), { per: 20, life: 0.8 });
  hoops(kit, [182, 190, 198, 206]);
  const { draw, cloth, pick, rand } = kit;
  const near = [], stand = [], flags = [];
  // What is still up at the drop goes down behind the line, one thing after another.
  const down = (beat) => ({ off: Math.min(beat + 9, 207 + (((beat * 7) % 5) + 5) % 5 * 0.3), over: 2.2 });
  draw(122, 212, (s) => trestle(kit, s, 176, 207, -0.7, (b) => ({ off: b + 4, over: 2 })), cloth, false);
  draw(122, 212, (s) => {
    for (const [beat, across, r, style] of [
      [150, 11, 3.2, 0], [153, -12, 3, 1], [160, 14, 4, 2], [164, -10, 2.8, 3], [172, -14, 3.8, 0], [176, 13, 3, 1],
      [184, -12, 3, 2], [194, -15, 4, 3], [202, -11, 3, 0], [206, 15, 3.6, 2],
    ]) {
      const p = kit.room(beat, across, r * 1.25, r * 2);
      if (!p) continue;
      const off = down(beat).off;
      stand.push({ x: p.x, z: p.z, r, cloth: style, up: beat - 9, off });
      const from = near.length;
      eaves(near, p.x, p.z, r, -0.65, beat - 4);
      for (let n = from; n < near.length; n++) Object.assign(near[n], { up: beat - 9, off });
    }
    for (let i = 0; i < 70; i++) {
      const p = kit.beside(pick(146, 212), (rand() > 0.5 ? 1 : -1) * pick(27, 55), pick(-6, 8)), r = pick(1.8, 4);
      if (!kit.clear(p.x, p.z, r) || Math.hypot(p.x - great.x, p.z - great.z) < 14) continue;
      // Ones in the way of the rolling wheel duck out of it just before it arrives.
      const dx = p.x - great.x, dz = p.z - great.z, along = dx * 0.79 + dz * 0.61;
      const off = along > -4 && Math.abs(dx * 0.61 - dz * 0.79) < 10 ? 195.5 + Math.max(0, along - 5.6) / 5.6 : 206.8 + (i % 7) * 0.3;
      stand.push({ x: p.x, z: p.z, r, cloth: i, off, up: 146 + Math.max(0, (p.x + p.z) * R - (kit.centre(146).x + kit.centre(146).z) * R) * 0.04 + (i % 5) * 0.4 });
      near.push({ x: p.x - r, y: r * 0.6, z: p.z - r, colour: COLOURS[i % 2], size: 0.24, off });
    }
    for (const across of [7, -7]) {
      const got = festoon(kit, s, 146, 172, across, { every: 4, tall: 2.6, flags, up: down });
      near.push(...got.list);
    }
    // Paving, and lamp posts down both sides
    for (let i = 0; i < 620; i++) {
      const p = kit.beside(pick(142, 212), pick(-24, 24), pick(-3, 3)), w = pick(0.5, 1.6);
      // the last of the stones go under with everything else
      kit.up(s, { off: 207.6 + (i % 7) * 0.3, over: 2 }, () => s.quad([p.x - w, -0.64, p.z], [p.x, -0.64, p.z + w], [p.x + w, -0.64, p.z], [p.x, -0.64, p.z - w], ["#3a3f80", "#444a92", "#303670"][i % 3]));
    }
    for (let beat = 146, n = 0; beat < 206; beat += 4, n++) {
      for (const across of [10, -10]) {
        const p = kit.room(beat + (across > 0 ? 0 : 2), across, 1, 4);
        if (p) kit.lamp(s, p.x, p.z, { y: -0.6, tall: 3.4, colour: COLOURS[(n + (across > 0 ? 0 : 1)) % 4], wake: beat - 3, r: down(beat) });
      }
    }
  }, cloth, false);
  pitch(kit, stand, 122, 212);
  unroll(kit, flags, 122, 212);
  kit.light(122, 212);
  kit.bulbs(122, 212, near);
  beams(kit, [[176, 26], [184, -20], [196, -24], [204, 30], [212, -22]].map(([b, across], i) => ({ ...kit.beside(b, across, 10), colour: COLOURS[i % 4] })), 168, 209.5);

  carousel(kit, 166, -12, 122, 192, 160);
  carousel(kit, 199, -13, 172, 210, 193);

  const last = kit.beside(248, 26, 20);
  wheel(kit, last, 13, 13, 214, 264, true, Infinity, -Infinity, { on: 214, off: 260 });
}
