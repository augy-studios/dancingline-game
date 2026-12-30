// The quiet stretch: a tunnel of curved ribs hung with lanterns, mirrors standing in still water
// along both sides and paper lanterns rising.

import { BoxGeometry, Color, CylinderGeometry, OctahedronGeometry } from "../../../vendor/three.min.js";
import { put, R } from "./kit.js";
import { Sculpt } from "../sculpt.js";
import { floating } from "./lake.js";
import { ease, ramp } from "./anim.js";

const FROM = 110, TO = 146, LAST = TO + 9;
const TONES = ["#ffb45e", "#ff6f9e", "#63e0ff", "#b98cff"];

// Each pair of lanterns fades once the line is well past it.
const gone = (beat) => beat + 7;

export function tunnel(kit) {
  const { world, centre, part, move, cloth, bulbMat } = kit;
  const hung = [], glows = [], under = [], panes = [];
  // Up out of the water a little ahead of the line, and back under once it is past.
  const stands = (b, beat) => ease(b, Math.max(FROM - 4 + (beat - 114) * 0.15, beat - 13), 2.5) * (1 - ease(b, beat + 8, 2.5));

  // A rib, built from its foot: x is out from the path. It rises from the water and curls in,
  // open along the top so the line stays in sight.
  const FOOT = 8.2;
  const bend = [[0, 0], [-0.2, 5], [-1, 7.4], [-2.4, 9], [-3.9, 9.6]];
  const DROPS = [[-3.9, 9.6, 0, 0.9], [-0.6, 6.4, -0.5, 0.7]];
  const shape = new Sculpt();
  for (let i = 0; i < bend.length - 1; i++) shape.pole([...bend[i], 0], [...bend[i + 1], 0], 0.2 - i * 0.03, "#4a3478", 0.17 - i * 0.03, 5);
  for (const [x, y, dx, drop] of DROPS) shape.pole([x, y, 0], [x + dx, y - drop, 0], 0.025, "#8d7ab8", 0.025, 3);

  const ribs = [];
  for (let beat = 114, n = 0; beat <= 144; beat += 2, n++) {
    const p = centre(beat);
    for (const side of [-1, 1]) {
      const colour = TONES[n % 4];
      const rib = { beat, side, p, rz: 0, y: -2, x: p.x + side * FOOT * R, z: p.z - side * FOOT * R };
      ribs.push(rib);
      for (const [x, y, dx, drop] of DROPS) hung.push({ x: 0, y: 0, z: 0, rib, at: [x + dx, y - drop - 0.35], colour, beat, side });
      under.push({ x: p.x + side * 6.6 * R, z: p.z - side * 6.6 * R, colour, long: 7, wide: 1.6, wake: beat, off: gone(beat), slow: true });
    }
  }
  const frames = world.instanced(shape.geometry(), cloth, ribs.length);
  part(FROM - 4, LAST, [frames]);
  // Curls up as the line comes, then sways, slowly.
  move(FROM - 4, LAST, (b) => {
    ribs.forEach((r, i) => {
      const k = world.calm ? 1 : ease(b, r.beat - 11, 3.5);
      r.rz = -(1 - k) * 1.5 - (world.calm ? 0 : Math.sin((Math.PI * (b + r.beat / 2)) / 4) * 0.012);
      r.y = -2 - (1 - stands(b, r.beat)) * 11;
      put(frames, i, r.x, r.y, r.z, 1, 1, 1, Math.PI / 4 + (r.side < 0 ? Math.PI : 0), 0, r.rz);
    });
    frames.instanceMatrix.needsUpdate = true;
  });
  // The lanterns hang from wherever their rib has got to, and swing.
  const hang = (b) => {
    for (const h of hung) {
      const c = Math.cos(h.rib.rz), s = Math.sin(h.rib.rz), [x, y] = h.at;
      // eight beats there and back, each pair a little after the one before
      const swing = world.calm ? 0 : Math.sin((Math.PI * (b - h.beat / 2)) / 4) * 0.16;
      const out = h.side * (x * c - y * s + swing) * R;
      h.x = h.rib.x + out;
      h.y = h.rib.y + x * s + y * c;
      h.z = h.rib.z - out;
    }
  };
  hang(0);

  // Tall mirrors in gilt frames, turned a little in towards the path
  const gilt = new Sculpt();
  for (const z of [-1.75, 1.75]) gilt.at({ z }, () => gilt.box(0.3, 6.4, 0.22, "#d8b25e", "#b08a48"));
  for (const y of [-3.2, 3.2]) gilt.at({ y }, () => gilt.box(0.34, 0.3, 3.8, "#f4d58a", "#b08a48"));
  gilt.at({ y: 3.7 }, () => gilt.shard(0.6, 0.9, "#d8b25e", "#f4d58a", 4));
  for (let beat = 115; beat <= 143; beat += 4) {
    const p = centre(beat);
    for (const side of [-1, 1]) {
      panes.push({ x: p.x + side * 11.5 * R, z: p.z - side * 11.5 * R, ry: -Math.PI / 4 - side * 0.35, beat, side, turn: 0, y: 2.4 });
    }
  }
  const golds = world.instanced(gilt.geometry(), cloth, panes.length);
  part(FROM - 4, LAST, [golds]);
  // Each rises from the water, and a wave of them flips over every two bars.
  move(FROM - 4, LAST, (b) => {
    panes.forEach((m, i) => {
      const up = stands(b, m.beat);
      const wave = 120 + (m.beat - 115) / 8;
      const flips = world.calm || b < wave ? 0 : Math.floor((b - wave) / 8) + ease(b - wave - Math.floor((b - wave) / 8) * 8, 0, 1.5);
      m.turn = m.ry + flips * Math.PI;
      m.y = 2.4 - (1 - up) * 8 + Math.sin(ramp(flips % 1, 0, 1) * Math.PI) * 1.2;
      put(golds, i, m.x, m.y, m.z, 1, 1, 1, m.turn);
    });
    golds.instanceMatrix.needsUpdate = true;
  });

  // The glass: a faint sheet with bars of light sliding across it on the beat
  const glass = world.instanced(new BoxGeometry(0.06, 6.1, 3.3), kit.own(kit.haloMat.clone()), panes.length);
  glass.material.map = null;
  glass.material.opacity = 1;
  const c = new Color();
  panes.forEach((m, i) => glass.setColorAt(i, c.set("#1a1c48")));
  const glints = world.instanced(new BoxGeometry(0.08, 5.6, 0.22), glass.material, panes.length * 2);
  for (let i = 0; i < glints.count; i++) glints.setColorAt(i, c.set("#4a5cc8"));
  part(FROM - 4, LAST, [glass, glints]);
  move(FROM - 4, LAST, (b) => {
    panes.forEach((m, i) => {
      put(glass, i, m.x, m.y, m.z, 1, 1, 1, m.turn);
      for (let k = 0; k < 2; k++) {
        const o = ((((b / 4 + i * 0.13 + k * 0.16) % 1) + 1) % 1) * 3 - 1.5;
        put(glints, i * 2 + k, m.x + Math.sin(m.turn) * o, m.y, m.z + Math.cos(m.turn) * o, 1, 1, k ? 0.4 : 1, m.turn);
      }
    });
    glass.instanceMatrix.needsUpdate = glints.instanceMatrix.needsUpdate = true;
  });

  // Lanterns that flare on the beat, one after another down the tunnel
  const bodies = world.instanced(new CylinderGeometry(0.34, 0.26, 0.62, 8), bulbMat, hung.length);
  const caps = world.instanced(new OctahedronGeometry(0.2), bulbMat, hung.length);
  hung.forEach((h, i) => {
    caps.setColorAt(i, c.set("#ffe0a0"));
    bodies.setColorAt(i, c.set(h.colour));
  });
  part(FROM - 4, LAST, [bodies, caps]);
  move(FROM - 4, LAST, (b) => {
    hang(b);
    hung.forEach((h, i) => {
      const size = Math.min(1, stands(b, h.beat) * 3);
      put(bodies, i, h.x, h.y, h.z, size);
      put(caps, i, h.x, h.y - 0.45, h.z, size);
      // A soft wave of light down the tunnel
      const on = world.calm ? Number(b >= h.beat - 7) : ease(b, h.beat - 8, 2);
      const wave = world.calm ? 0 : Math.max(0, Math.cos((Math.PI * (h.beat / 2 - b)) / 2)) ** 2;
      const off = world.calm ? 0 : ease(b, gone(h.beat), 1);
      const k = 0.12 + (0.6 + 0.45 * wave) * on * (1 - off);
      bodies.setColorAt(i, c.set(h.colour).multiplyScalar(k));
      caps.setColorAt(i, c.set("#ffe0a0").multiplyScalar(0.2 + 0.8 * on * (1 - off)));
    });
    bodies.instanceMatrix.needsUpdate = caps.instanceMatrix.needsUpdate = true;
    bodies.instanceColor.needsUpdate = caps.instanceColor.needsUpdate = true;
  });
  kit.halos(FROM - 4, LAST, hung.map((h) => Object.assign(h, { size: 1.5, strength: 0.42, wake: h.beat - 5, off: gone(h.beat), slow: true })));
  kit.shine(FROM - 4, LAST, under);
  floating(kit, FROM, TO, 26, 13, 24);
}
