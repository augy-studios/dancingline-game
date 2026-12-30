// Set pieces on the water: dancing fountains, swans taking off and lanterns let go by the hundred.

import { BoxGeometry, Color, CylinderGeometry } from "../../../vendor/three.min.js";
import { Sculpt } from "../sculpt.js";
import { put, R } from "./kit.js";
import { ease } from "./anim.js";
import { spray } from "./anim.js";
import { swan } from "./gear.js";

const JETS = [["#ffffff", "#7fe6ff"], ["#ffffff", "#ff8ac0"], ["#ffffff", "#c8a8ff"], ["#ffffff", "#ffd27a"]];

// A wave of jets that travels along with the line, high and low by turns.
function fountains(kit, from, to, across) {
  const { line, level } = kit;
  const events = [];
  for (let beat = from; beat < to; beat += 1) {
    const p = line(beat + 4);
    const high = beat % 4 === 0 ? 27 : beat % 2 ? 16 : 21;
    for (const side of [-1, 1]) {
      const a = side * (across + (beat % 8 < 4 ? 0 : 2.5));
      const x = p.x + a * R, z = p.z - a * R;
      if (level.waterAt(beat)) events.push({ beat, x, y: -0.5, z, colour: JETS[Math.floor(beat / 8) % 4], speed: 0.8, up: high, fall: 36, size: 0.34, tall: 3 });
    }
  }
  spray(kit, events, { per: 30, life: 1, stagger: 0.55 });
}

// Swans that run along the water and take to the air on the beat.
function takeoff(kit, flights, from, to) {
  const { world, part, move, cloth, beside } = kit;
  const body = new Sculpt();
  swan(body);
  const wing = new Sculpt();
  wing.tri([0.7, 0, 0], [-0.6, 0, 0], [-1.1, 0.15, 2.6], "#ffffff").tri([0.7, 0, 0], [-1.1, 0.15, 2.6], [-0.6, 0, 0], "#d8c8f0");
  wing.tri([0.7, 0, 0], [-1.1, 0.15, 2.6], [0.4, 0.1, 1.9], "#ffffff").tri([0.7, 0, 0], [0.4, 0.1, 1.9], [-1.1, 0.15, 2.6], "#d8c8f0");
  const birds = [];
  for (const [hit, at, across] of flights) {
    for (let i = 0; i < 5; i++) {
      const p = beside(at + i * 1.5 - 3, across + Math.sign(across) * (i % 3) * 3.5);
      birds.push({ x: p.x, z: p.z, hit: hit + i * 0.6, side: Math.sign(across), i });
    }
  }
  const bodies = world.instanced(body.geometry(), cloth, birds.length);
  const wings = world.instanced(wing.geometry(), cloth, birds.length * 2);
  part(from, to, [bodies, wings]);
  move(from, to, (b) => {
    birds.forEach((s, n) => {
      const t = world.calm ? 0 : Math.max(0, b - s.hit);
      // up out of the water, and dwindling once well away
      const up = ease(b, s.hit - 12 + s.i * 0.2, 2), size = 1.2 * Math.min(1, up * 3) * (1 - ease(t, 8, 2));
      // forwards and outwards, climbing
      const x = s.x + t * t * 0.14 + t * 1.6 + s.side * t * 0.7 * R;
      const z = s.z + t * t * 0.14 + t * 1.6 - s.side * t * 0.7 * R;
      const y = -0.45 + t * t * 0.17 - (1 - up) * 3.5;
      const flap = t > 0 ? Math.sin(t * Math.PI * 1.6 + s.i) * 0.85 : -1.2;
      const k = size;
      put(bodies, n, x, y, z, k, k, k, -Math.PI / 4, 0, Math.min(0.35, t * 0.12));
      for (let w = 0; w < 2; w++) {
        put(wings, n * 2 + w, x, y + 0.75, z, k, k, k * (w ? -1 : 1) * (t > 0 ? 1 : 0.3), -Math.PI / 4, -flap * (w ? -1 : 1));
      }
    });
    bodies.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
  });
  spray(kit, birds.filter((s) => s.i % 2 === 0).map((s) => ({ beat: s.hit, x: s.x, y: -0.3, z: s.z, colour: ["#ffffff", "#aee4ff"], speed: 5, up: 7, fall: 16, size: 0.3 })), { per: 14, life: 0.8 });
}

// Paper lanterns that float on the water until a wave of letting go passes over them.
export function release(kit, count, start, sweep, from, to, at, spread = [9, 34]) {
  const { world, part, move, pick, rand, level, bulbMat, clear } = kit;
  const bits = [];
  for (let n = 0; bits.length < count && n < count * 4; n++) {
    const k = rand();
    const p = kit.beside(at + k * sweep * 1.6 - 2, (rand() > 0.5 ? 1 : -1) * pick(...spread), pick(-4, 4));
    if (clear(p.x, p.z, 1.5)) bits.push({ x: p.x, z: p.z, up: start + k * sweep + pick(0, 1.5), v: pick(1.4, 3), sway: pick(0, 6), size: pick(0.7, 1.3) });
  }
  const mesh = world.instanced(new CylinderGeometry(0.34, 0.24, 0.66, 6), bulbMat, bits.length);
  const flame = world.instanced(new BoxGeometry(0.16, 0.16, 0.16), bulbMat, bits.length);
  const c = new Color();
  bits.forEach((p, i) => {
    mesh.setColorAt(i, c.set(["#ffa24e", "#ffd58a", "#ff7a6a", "#ffb45e"][i % 4]));
    flame.setColorAt(i, c.set("#fff6d8"));
  });
  part(from, to, [mesh, flame]);
  move(from, to, (b) => {
    const sea = level.waterAt(b)?.y ?? -0.55;
    const t = world.calm ? 0 : b;
    bits.forEach((p, i) => {
      const age = world.calm ? 0 : Math.max(0, b - p.up) * level.spb;
      // they surface first, a little hop as each is let go, then steadily up
      const on = ease(b, from + (i % 17) * 0.15, 2), size = p.size * Math.min(1, on * 3) * (1 - ease(b, to - 4, 4));
      const y = sea + 0.4 + Math.min(age, 1) * 0.5 + age * p.v + Math.sin(t * 1.3 + p.sway) * 0.08 - (1 - on) * 2.4;
      const x = p.x + Math.sin(t * 0.2 + p.sway) * (0.4 + age * 0.15), z = p.z + Math.cos(t * 0.17 + p.sway) * (0.4 + age * 0.15);
      put(mesh, i, x, y, z, size);
      put(flame, i, x, y - 0.42 * p.size, z, size);
    });
    mesh.instanceMatrix.needsUpdate = flame.instanceMatrix.needsUpdate = true;
  });
}

export function lively(kit) {
  fountains(kit, 51, 78, 8.5);
  fountains(kit, 209, 268, 8.5);
  takeoff(kit, [[58, 62, 10], [64, 68, -10], [72, 76, 11]], 46, 88);
  takeoff(kit, [[216, 221, -11], [232, 237, 10], [248, 252, -10], [264, 268, 11]], 208, 280);
  // the tunnel's quiet: hundreds go up at once
  release(kit, 210, 126, 14, 108, 146, 120, [12, 36]);
  release(kit, 150, 270, 8, 258, 330, 268);
}
