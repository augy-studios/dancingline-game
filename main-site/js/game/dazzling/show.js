// The show: the lake again with its piers and searchlights, fireworks on the drums,
// and beams of light behind the pyramid.

import { OctahedronGeometry } from "../../../vendor/three.min.js";
import { clamp01, COLOURS, put, R } from "./kit.js";
import { beams } from "./wheels.js";
import { floating, piers, shore, swans } from "./lake.js";
import { festoon } from "./gear.js";

const BURSTS = 14, SPARKS = 56;

// [beat, across, ahead, height above the path, size]
function programme() {
  const list = [
    // the first drop
    [50, 9, 18, 7, 7], [52, -12, 22, 8, 8], [54, 4, 28, 10, 9], [56, 15, 24, 6, 7], [60, -16, 26, 8, 7],
  ];
  const places = [[13, 14], [-12, 20], [5, 30], [-17, 14], [17, 24], [-7, 32], [10, 18], [-14, 28]];
  let n = 0;
  const add = (beat, size, height) => {
    const [across, ahead] = places[n % places.length];
    list.push([beat, across, ahead, height + (n % 3) * 1.6, size]);
    n++;
  };
  // the second drop: a shell on every first and third beat, and more on its stabs
  for (let beat = 208; beat < 272; beat += 2) add(beat, beat % 8 ? 7 : 9.5, 6);
  for (const beat of [210, 211, 213, 227, 228.5, 241, 242, 243, 257, 258, 259, 269, 270.5]) add(beat, 5.5, 4.5);
  // the finish
  for (let beat = 272; beat < 281; beat += 0.75) add(beat, 9.5, 8);
  return list.sort((a, b) => a[0] - b[0]);
}

export function fireworks(kit) {
  const { world, part, move, bulbMat, line, level } = kit;
  const shells = programme().map(([beat, across, ahead, height, size], i) => {
    const p = line(Math.min(beat + 2, level.beats));
    // The last ones go up either side of the pyramid.
    if (beat >= 272) [across, ahead, height] = [(i % 2 ? 1 : -1) * (19 + (i % 3) * 4), 6 + (i % 4) * 4, 9 + (i % 3) * 4];
    return { beat, x: p.x + (ahead + across) * R, y: p.y + height, z: p.z + (ahead - across) * R, size, colour: COLOURS[(i * 3 + (i >> 2)) % COLOURS.length] };
  });
  // Sparks leave evenly in all directions.
  const rays = Array.from({ length: SPARKS }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / SPARKS, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    // the turns that lay a spark along its own way out
    return [x, y, z, i % 3 ? 1 : 0.62, Math.atan2(x, z), Math.acos(y)];
  });
  const sparkMat = kit.own(bulbMat.clone());
  sparkMat.fog = false;
  const sparks = world.instanced(new OctahedronGeometry(1), sparkMat, BURSTS * SPARKS);
  const colour = kit.colour;
  for (let i = 0; i < sparks.count; i++) sparks.setColorAt(i, colour.set("#ffffff"));
  part(-99, level.beats + 99, [sparks]);

  // A glow at each burst, and its picture on the water
  const flashes = shells.map((s) => ({ x: s.x, y: s.y, z: s.z, colour: s.colour, size: s.size * 1.5, strength: 0.32, from: s.beat }));
  const flash = world.instanced(kit.plane(), kit.haloMat, BURSTS);
  const wet = world.instanced(kit.plane().rotateX(-Math.PI / 2), kit.wetMat, BURSTS);
  for (let i = 0; i < BURSTS; i++) {
    flash.setColorAt(i, colour.set("#000000"));
    wet.setColorAt(i, colour);
  }
  flash.renderOrder = wet.renderOrder = 2;
  part(-99, level.beats + 99, [flash, wet]);

  const spb = level.spb;
  move(-99, level.beats + 99, (beat) => {
    const yaw = (world.rig(beat).yaw * Math.PI) / 180, sx = Math.sin(yaw), sz = Math.cos(yaw);
    const sea = level.waterAt(beat);
    for (let n = 0; n < shells.length; n++) {
      const s = shells[n], slot = n % BURSTS;
      const age = (beat - s.beat) * spb;
      // Only the latest shell to use a slot draws into it.
      const next = shells[n + BURSTS];
      if (age < -0.45 || (next && beat >= next.beat - 0.45 / spb)) continue;
      const open = age > 0 && age < 1.5 ? 1 - Math.exp(-4.5 * age) : 0;
      const fade = clamp01((1.5 - age) / 0.9);
      rays.forEach(([x, y, z, k, ry, rx], i) => {
        const at = slot * SPARKS + i;
        if (age < 0) {
          // on its way up
          const rise = 1 + age / 0.45;
          const lag = (i % 8) * 0.035;
          const h = Math.max(0, rise - lag);
          put(sparks, at, s.x, s.y - (1 - h) ** 2 * 12, s.z, i < 8 ? 0.22 * (1 - i / 9) : 0);
        } else {
          const r = s.size * open * k;
          const tail = i % 2 ? 1 : 0.86;
          const size = fade > 0 && age < 1.5 ? s.size * 0.048 * fade * (i % 5 === Math.floor(age * 14) % 5 ? 1.7 : 1) : 0;
          put(sparks, at, s.x + x * r * tail, s.y + y * r * tail - age * age * 1.7, s.z + z * r * tail, size * 0.6, size * (1 + 3.5 * fade * (1 - open * 0.6)), size * 0.6, ry, rx);
        }
        sparks.setColorAt(at, colour.set(age < 0.1 || i % 7 === 0 ? "#fff6d8" : s.colour));
      });
      const f = flashes[n], c = world.camera.quaternion;
      const bright = age >= 0 ? clamp01(1 - age / 0.9) ** 2 : 0;
      flash.setColorAt(slot, colour.set(f.colour).multiplyScalar(bright * 0.55));
      kit.matrix(flash, slot, f, c, f.size);
      wet.setColorAt(slot, colour.set(f.colour).multiplyScalar(sea && !world.water.simple ? bright * 0.9 : 0));
      const long = 16;
      put(wet, slot, s.x - (sx * long) / 2, (sea?.y ?? 0) + 0.21, s.z - (sz * long) / 2, s.size * 0.7, 1, long, yaw);
    }
    for (const mesh of [sparks, flash, wet]) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  });
}

export function show(kit) {
  const { draw, cloth, level } = kit;
  const strings = [], under = [], far = [];
  draw(206, 290, (s) => {
    for (const across of [7, -7]) {
      const got = festoon(kit, s, 214, 266, across, { every: 4, tall: 2.8, sea: true });
      strings.push(...got.list);
      under.push(...got.under);
    }
    piers(kit, s, [[214, 11.5, 3], [220, -11, 1], [228, 12, 0], [234, -12.5, 2], [242, 11, 1], [248, -11.5, 3], [256, 12, 2], [262, -11, 0], [268, 13, 3]], 206, 290);
  }, cloth);
  kit.bulbs(206, 290, strings);
  kit.shine(206, 290, under);
  draw(206, 290, (s) => shore(kit, s, 212, 300, far), cloth, false);
  kit.bulbs(206, 290, far);
  swans(kit, [[218, -17], [231, 17], [240, -18], [254, 16], [266, -16]], 208, 290);
  floating(kit, 208, 272, 44);
  const spots = [[220, 19], [228, -20], [238, 24], [246, -18], [256, 21], [262, -23], [272, 17], [276, -16]]
    .map(([b, across], i) => ({ ...kit.beside(b, across, 6), colour: COLOURS[i % 5] }));
  beams(kit, spots, 208, 290, 0.24);
  fireworks(kit);

  // Behind the pyramid: a fan of beams and a great soft glow
  const { x, y, z, size, tall } = level.pyramid;
  const mid = { x: x + size / 2, z: z + size / 2 };
  const fan = Array.from({ length: 7 }, (_, i) => {
    const k = i - 3;
    return { x: mid.x + 14 * R + k * 5 * R, z: mid.z + 14 * R - k * 5 * R, colour: COLOURS[(i + 7) % 5] };
  });
  beams(kit, fan, 244, 320, 0.3);
  kit.halos(244, 320, [
    { x: mid.x, y: y + tall * 0.45, z: mid.z, colour: "#ff9ac0", size: 30, strength: 0.28 },
    { x: mid.x, y: y + tall + 1, z: mid.z, colour: "#fff0c0", size: 7, strength: 0.9 },
  ]);
  kit.shine(244, 320, [{ x: x + 2, z: z + 2, colour: "#ffc860", long: 22, wide: 14, strength: 0.5 }]);

  // Lamps running up the pyramid's near edge and round its foot
  const edge = [];
  for (let i = 0; i < 26; i++) {
    const k = i / 26;
    for (const [fx, fz] of [[size, 0], [0, size]]) {
      edge.push({ x: x + fx + (size / 2 - fx) * k - 0.25, y: y + tall * k, z: z + fz + (size / 2 - fz) * k - 0.25, colour: COLOURS[i % 3], size: 0.3, n: -i });
    }
  }
  kit.bulbs(236, 320, edge);
}
