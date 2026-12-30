// The drop onto the lake: piers, strings of lamps over the water, swan boats and floating lanterns.

import { BoxGeometry, Color } from "../../../vendor/three.min.js";
import { Sculpt } from "../sculpt.js";
import { COLOURS, come, put, risen, R, sunk } from "./kit.js";
import { deck, eaves, festoon, swan, tent } from "./gear.js";

// Swan boats circling where there is room, as [beat, across].
export function swans(kit, spots, from, to) {
  const { world, part, move, cloth, level } = kit;
  const when = come(from, to);
  const at = spots.map(([b, across], i) => {
    const p = kit.room(b, across, 3.4, 0);
    return p && { ...p, r: { ...when(b, (i % 3) * 0.4), depth: 4.5 } };
  }).filter(Boolean);
  if (!at.length) return;
  const s = new Sculpt();
  swan(s);
  const mesh = world.instanced(s.geometry(), cloth, at.length);
  mesh.castShadow = false;
  part(from, to, [mesh]);
  move(from, to, (b, t) => {
    const y = (level.waterAt(b)?.y ?? -0.55) + 0.1;
    at.forEach((p, i) => {
      const a = i * 2.1 + (world.calm ? 0 : b * 0.12) * (i % 2 ? 1 : -1);
      const nod = world.calm ? 0 : Math.sin(Math.PI * (b + i)) * 0.07;
      const k = risen(b, p.r), size = 1.15 * Math.min(1, k * 3);
      put(mesh, i, p.x + Math.cos(a) * 1.6, y + nod - sunk(p.r, k, y), p.z + Math.sin(a) * 1.6, size, size, size, (i % 2 ? -1 : 1) * Math.PI / 2 - a, 0, nod * 0.4);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
}

// Paper lanterns drifting on the water, surfacing ahead of the line. `until` keeps them up to the end.
export function floating(kit, from, to, count, near = 7, far = 26, until) {
  const { world, own, part, move, pick, rand, level, bulbMat } = kit;
  const bits = [];
  for (let n = 0; bits.length < count && n < count * 4; n++) {
    const beat = pick(from + 4, to - 4);
    const p = kit.beside(beat, (rand() > 0.5 ? 1 : -1) * pick(near, far), pick(-4, 4));
    if (!kit.clear(p.x, p.z, 1)) continue;
    const r = { ...come(from, until ?? to)(beat, (bits.length % 5) * 0.25), depth: 2.4 };
    if (until) r.off = undefined;
    bits.push({ ...p, r, k: rand() * 6, colour: ["#ffb45e", "#ff8a6a", "#ffd58a"][bits.length % 3] });
  }
  const end = until ?? to;
  const mesh = world.instanced(new BoxGeometry(0.42, 0.5, 0.42), bulbMat, bits.length);
  const c = new Color();
  bits.forEach((p, i) => mesh.setColorAt(i, c.set(p.colour)));
  part(from, end, [mesh]);
  move(from, end, (b, t) => {
    const y = (level.waterAt(b)?.y ?? -0.55) + 0.42;
    bits.forEach((p, i) => {
      const k = risen(b, p.r), size = Math.min(1, k * 3);
      put(mesh, i, p.x + Math.sin(t * 0.3 + p.k) * 0.5, y + Math.sin(t * 1.4 + p.k) * 0.08 - sunk(p.r, k, y), p.z + Math.cos(t * 0.25 + p.k) * 0.5, size, size, size, p.k + t * 0.1);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  kit.halos(from, end, bits.map((p) => ({ x: p.x, y: 0, z: p.z, colour: p.colour, size: 0.95, strength: 0.4, r: p.r })));
  kit.shine(from, end, bits.map((p) => ({ x: p.x, z: p.z, colour: p.colour, long: 3, wide: 0.9, strength: 0.45, r: p.r })));
}

// The far shore: dark tents with a few lit windows.
export function shore(kit, s, from, to, list, up) {
  const { beside, pick, rand } = kit;
  for (let beat = from; beat < to; beat += 2.4) {
    for (const side of [-1, 1]) {
      const p = beside(beat + pick(-1, 1), side * pick(38, 54), pick(-4, 4));
      if (!kit.clear(p.x, p.z, 5)) continue;
      const r = pick(2.2, 4.6);
      const when = up?.(beat, pick(0, 1.5));
      kit.up(s, when, () => {
        s.at({ x: p.x, z: p.z, y: -0.8 }, () => s.shard(r, r * pick(0.8, 1.5), "#2c1f55", "#46306e", 7));
        s.at({ x: p.x, z: p.z, y: -0.8 }, () => s.box(r * 2.6, 0.9, r * 2.6, "#1d1440", "#181038"));
      });
      for (let i = 0; i < 3; i++) list.push({ x: p.x + pick(-r, r), y: pick(0.4, 1.8), z: p.z + pick(-r, r), colour: COLOURS[Math.floor(rand() * 2)], size: 0.22, r: when });
    }
  }
}

export function piers(kit, s, spots, from, to, up) {
  const near = [];
  spots.forEach(([beat, across, style], i) => {
    const p = kit.room(beat, across, 4, 4.5);
    if (!p) return;
    const r = up?.(beat);
    kit.up(s, r, () => deck(s, p.x, p.z, 6, 4.5, -0.1));
    for (const k of [-2.7, 2.7]) kit.lamp(s, p.x + k * R - 1.4 * R, p.z - k * R - 1.4 * R, { y: -0.1, tall: 2.6, colour: COLOURS[i % 2], wake: beat - 3, sea: true, r });
    if (style !== undefined) {
      // the tent goes up once its deck is out
      const later = r && { ...r, on: r.on + 0.8, off: r.off - 0.5 };
      kit.up(s, later, () => tent(s, p.x + R, p.z + R, 1.8, -0.1, style, 1.6));
      const n = near.length;
      eaves(near, p.x + R, p.z + R, 1.8, -0.1, beat - 3, 1.6);
      for (const lamp of near.slice(n)) lamp.r = later;
    }
  });
  kit.bulbs(from, to, near);
  kit.light(from, to);
}

export function lake(kit) {
  const { draw, cloth } = kit;
  const far = [], strings = [], under = [];
  // It all comes up out of the lake as the drop lands, and sinks again behind the line.
  const up = come(48, 92);
  draw(44, 92, (s) => {
    for (const across of [7, -7]) {
      const got = festoon(kit, s, 50, 78, across, { every: 4, tall: 2.8, sea: true, up });
      strings.push(...got.list);
      under.push(...got.under);
    }
    piers(kit, s, [[50, 11, 0], [54, -11.5, 1], [60, 12, 2], [65, -12, 3], [71, 11.5, 1], [76, -11, 0], [80, 13]], 44, 92, up);
  }, cloth);
  kit.bulbs(44, 92, strings);
  kit.shine(44, 92, under);
  draw(44, 92, (s) => shore(kit, s, 46, 92, far, come(48, 92, { lead: 16, after: 14 })), cloth, false);
  kit.bulbs(44, 92, far);
  swans(kit, [[57, -18], [63, 15], [68, -16], [74, 17], [53, 20]], 48, 90);
  floating(kit, 48, 84, 34);
}
