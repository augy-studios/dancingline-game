// After the show: the lake goes quiet. Water lilies open beside the line, swans glide in pairs
// and the last paper lanterns go up.

import { Sculpt } from "../sculpt.js";
import { come, put, risen, sunk } from "./kit.js";
import { ease } from "./anim.js";
import { floating, swans } from "./lake.js";
import { release } from "./lively.js";

const FROM = 262;

export function after(kit) {
  const { world, part, move, pick, rand, cloth, level } = kit;
  const TO = level.beats + 40, last = level.pyramid.beat;
  swans(kit, [[277, -12], [279, -15], [285, 13], [287.5, 16], [293, -17]], FROM, TO);
  floating(kit, 270, last + 6, 46, 6.5, 30, TO);
  release(kit, 110, 278, 22, FROM, TO, 276, [8, 30]);

  // Lilies: pads lying on the water, their petals opening as the line comes up to them
  const pad = new Sculpt(), petal = new Sculpt();
  for (let i = 0; i < 9; i++) {
    const at = (k) => [Math.cos((k / 10) * 6.283), 0, Math.sin((k / 10) * 6.283)];
    pad.tri([0, 0.02, 0], at(i + 1), at(i), i % 2 ? "#3f8a86" : "#357a80");
  }
  for (const [w, high] of [[0.2, 1], [0.16, 0.7]]) {
    petal.tri([0, 0, 0], [-w, high * 0.55, 0.06], [0, high, 0], "#ffd0ea", "#ff9fd0", "#fff2fb").tri([0, 0, 0], [0, high, 0], [w, high * 0.55, 0.06], "#ffd0ea", "#fff2fb", "#ff9fd0");
    petal.tri([0, 0, 0], [0, high, 0], [-w, high * 0.55, 0.06], "#f08abf").tri([0, 0, 0], [w, high * 0.55, 0.06], [0, high, 0], "#f08abf");
  }
  const spots = [];
  for (let b = 272; b < last + 1; b += 1) {
    for (const side of [-1, 1]) {
      const p = kit.beside(b + pick(-0.4, 0.4), side * pick(4.4, 9.5));
      if (!kit.clear(p.x, p.z, 1.3) || spots.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 2.3)) continue;
      const r = { ...come(FROM, TO + 99, { lead: 11, after: 999 })(b, side > 0 ? 0 : 0.5), depth: 2 };
      spots.push({ ...p, b, r, size: pick(0.8, 1.25), k: rand() * 6 });
    }
  }
  const EACH = 8;
  const pads = world.instanced(pad.geometry(), cloth, spots.length), petals = world.instanced(petal.geometry(), cloth, spots.length * EACH);
  const hearts = world.instanced(kit.bead(), kit.bulbMat, spots.length);
  spots.forEach((_, i) => hearts.setColorAt(i, kit.colour.set("#ffd27a")));
  part(FROM, TO, [pads, petals, hearts]);
  move(FROM, TO, (b, t) => {
    const sea = (level.waterAt(b)?.y ?? -0.55) + 0.07;
    spots.forEach((p, i) => {
      // surfacing shut, then opening
      const up = risen(b, p.r), grown = Math.min(1, up * 3);
      const open = world.calm ? 1 : ease(b, p.b - 5, 3), y = sea + (world.calm ? 0 : Math.sin(t * 0.9 + p.k) * 0.03) - sunk(p.r, up, 0);
      put(pads, i, p.x, y, p.z, p.size * 1.15 * grown, 1, p.size * 1.15 * grown, p.k);
      for (let n = 0; n < EACH; n++) {
        // closed up, then leaning out
        put(petals, i * EACH + n, p.x, y + 0.05, p.z, p.size * (0.7 + open * 0.3) * grown, p.size * (0.7 + open * 0.3) * grown, p.size * grown, p.k + (n / EACH) * 6.283, 0.1 + open * (n % 2 ? 0.95 : 0.6));
      }
      put(hearts, i, p.x, y + 0.22 * p.size, p.z, 0.16 * p.size * open * grown);
    });
    pads.instanceMatrix.needsUpdate = petals.instanceMatrix.needsUpdate = hearts.instanceMatrix.needsUpdate = true;
  });
  kit.halos(FROM, TO, spots.map((p) => ({ x: p.x, y: 0, z: p.z, colour: "#ff8ac8", size: 1.3, strength: 0.3, wake: p.b - 1, slow: true, r: p.r })));
}
