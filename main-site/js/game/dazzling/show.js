// The show: the lake again with its piers and searchlights, fireworks on the drums,
// and beams of light behind the pyramid.

import { OctahedronGeometry } from "../../../vendor/three.min.js";
import { clamp01, come, COLOURS, put, R } from "./kit.js";
import { beams } from "./wheels.js";
import { floating, piers, shore, swans } from "./lake.js";
import { festoon } from "./gear.js";

const BURSTS = 14, SPARKS = 56;
// [beat, shape, across]
const SHAPES = [[224, "heart", -10], [240, "star", 10], [256, "crown", -9], [272, "crown", 0], [276, "heart", -15], [278, "star", 15], [308, "heart", 0], [316, "star", -12], [324, "crown", 12]];

// Points spaced round a closed outline
function along(corners) {
  const lengths = corners.map(([x, y], i) => Math.hypot(corners[(i + 1) % corners.length][0] - x, corners[(i + 1) % corners.length][1] - y));
  const all = lengths.reduce((t, l) => t + l, 0);
  return Array.from({ length: SPARKS }, (_, i) => {
    let d = (i / SPARKS) * all, e = 0;
    while (d > lengths[e]) d -= lengths[e++];
    const [x, y] = corners[e], [X, Y] = corners[(e + 1) % corners.length], k = d / lengths[e];
    return [x + (X - x) * k, y + (Y - y) * k];
  });
}
const OUTLINES = {
  heart: () => Array.from({ length: SPARKS }, (_, i) => {
    const t = (i / SPARKS) * Math.PI * 2;
    return [Math.sin(t) ** 3 * 0.95, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17];
  }),
  star: () => along(Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.45 : 1.15;
    return [Math.sin(a) * r, Math.cos(a) * r];
  })),
  crown: () => along([[-1, -0.65], [1, -0.65], [1.15, 0.7], [0.5, 0], [0, 0.95], [-0.5, 0], [-1.15, 0.7]]),
};
const TINTS = { heart: "#ff5f8f", star: "#ffe27a", crown: "#ffd23f" };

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
  // once the line is in, a few last ones
  for (let beat = 304; beat < 350; beat += 2) add(beat, 8, 7);
  // pictures in the sky on the last chorus
  for (const [beat, shape, across] of SHAPES) list.push([beat, across, 24, 8, 7, shape]);
  return list.sort((a, b) => a[0] - b[0]);
}

export function fireworks(kit) {
  const { world, part, move, bulbMat, line, level } = kit;
  const shells = programme().map(([beat, across, ahead, height, size, shape], i) => {
    const p = line(Math.min(beat + 2, level.beats));
    // Once the line is in, they go up wide of the pyramid and high.
    if (beat >= 300) {
      const side = i % 2 ? 1 : -1;
      [across, ahead, height] = [side * (23 + (i % 3) * 5), 18, 13 + (i % 3) * 4];
      size *= 1.4;
    }
    // The last ones go up either side of the pyramid.
    if (beat >= 272 && !shape) [across, ahead, height] = [(i % 2 ? 1 : -1) * (19 + (i % 3) * 4), 6 + (i % 4) * 4, 9 + (i % 3) * 4];
    return { beat, x: p.x + (ahead + across) * R, y: p.y + height, z: p.z + (ahead - across) * R, size, shape, colour: TINTS[shape] ?? COLOURS[(i * 3 + (i >> 2)) % COLOURS.length] };
  });
  // Sparks leave evenly in all directions.
  const rays = Array.from({ length: SPARKS }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / SPARKS, r = Math.sqrt(1 - y * y), a = i * 2.39996;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    // the turns that lay a spark along its own way out
    return [x, y, z, i % 3 ? 1 : 0.62, Math.atan2(x, z), Math.acos(y)];
  });
  const outlines = Object.fromEntries(Object.entries(OUTLINES).map(([name, fn]) => [name, fn()]));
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
    const sea = level.waterAt(beat), there = kit.mirrors(beat);
    for (let n = 0; n < shells.length; n++) {
      const s = shells[n], slot = n % BURSTS;
      const age = (beat - s.beat) * spb;
      // Only the latest shell to use a slot draws into it.
      const next = shells[n + BURSTS];
      if (age < -0.45 || (next && beat >= next.beat - 0.45 / spb)) continue;
      // pictures hang a little longer
      const lasts = s.shape ? 2 : 1.5;
      const open = age > 0 && age < lasts ? 1 - Math.exp(-4.5 * age) : 0;
      const fade = world.calm ? 0 : clamp01((lasts - age) / 0.9);
      rays.forEach(([x, y, z, k, ry, rx], i) => {
        const at = slot * SPARKS + i;
        if (age < 0) {
          // on its way up
          const rise = 1 + age / 0.45;
          const lag = (i % 8) * 0.035;
          const h = Math.max(0, rise - lag);
          put(sparks, at, s.x, s.y - (1 - h) ** 2 * 12, s.z, i < 8 && !world.calm ? 0.22 * (1 - i / 9) : 0);
        } else if (s.shape) {
          // laid out facing back down the way
          const [u, v] = outlines[s.shape][i], r = s.size * open;
          const size = age < lasts ? 0.34 * fade * (i % 4 === Math.floor(age * 6) % 4 ? 1.5 : 1) : 0;
          put(sparks, at, s.x + u * r * R, s.y + v * r - age * age * 0.4, s.z - u * r * R, size);
        } else {
          const r = s.size * open * k;
          const tail = i % 2 ? 1 : 0.86;
          const size = fade > 0 && age < 1.5 ? s.size * 0.048 * fade * (i % 5 === Math.floor(age * 14) % 5 ? 1.7 : 1) : 0;
          put(sparks, at, s.x + x * r * tail, s.y + y * r * tail - age * age * 1.7, s.z + z * r * tail, size * 0.6, size * (1 + 3.5 * fade * (1 - open * 0.6)), size * 0.6, ry, rx);
        }
        sparks.setColorAt(at, colour.set(age < 0.1 || (i % 7 === 0 && !s.shape) ? "#fff6d8" : s.colour));
      });
      const f = flashes[n], c = world.camera.quaternion;
      const bright = age >= 0 && !world.calm ? clamp01(1 - age / 0.9) ** 2 : 0;
      flash.setColorAt(slot, colour.set(f.colour).multiplyScalar(bright * 0.55));
      kit.matrix(flash, slot, f, c, f.size);
      wet.setColorAt(slot, colour.set(f.colour).multiplyScalar(world.water.simple ? 0 : bright * 0.9 * there));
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
  // Up out of the new lake after the flash, and down again behind the line.
  const up = come(208.2, 290, { lead: 12 });
  draw(206, 290, (s) => {
    for (const across of [7, -7]) {
      const got = festoon(kit, s, 214, 266, across, { every: 4, tall: 2.8, sea: true, up });
      strings.push(...got.list);
      under.push(...got.under);
    }
    piers(kit, s, [[214, 11.5, 3], [220, -12.5, 1], [228, 12, 0], [234, -12.5, 2], [242, 11, 1], [248, -11.5, 3], [256, 12, 2], [262, -11, 0], [268, 13, 3]], 206, 290, up);
  }, cloth);
  kit.bulbs(206, 290, strings);
  kit.shine(206, 290, under);
  draw(206, 345, (s) => shore(kit, s, 212, 316, far, come(208.2, 999, { lead: 16, after: 999 })), cloth, false);
  kit.bulbs(206, 345, far);
  swans(kit, [[218, -17], [231, 17], [240, -18], [254, 16], [266, -16]], 208, 290);
  floating(kit, 208, 272, 44);
  const spots = [[220, 19], [228, -20], [238, 24], [246, -18], [256, 21], [262, -23], [272, 17], [276, -16]]
    .map(([b, across], i) => ({ ...kit.beside(b, across, 6), colour: COLOURS[i % 5] }));
  beams(kit, spots, 208.2, 290, 0.24);
  fireworks(kit);

  // Behind the pyramid: a fan of beams and a great soft glow
  const { x, y, z, size, tall } = level.pyramid;
  const mid = { x: x + size / 2, z: z + size / 2 };
  const fan = Array.from({ length: 7 }, (_, i) => {
    const k = i - 3;
    return { x: mid.x + 14 * R + k * 5 * R, z: mid.z + 14 * R - k * 5 * R, colour: COLOURS[(i + 7) % 5] };
  });
  beams(kit, fan, 244, 345, 0.3);
  const dawn = { on: 244, over: 4, depth: 0 };
  kit.halos(244, 345, [
    { x: mid.x, y: y + tall * 0.45, z: mid.z, colour: "#ff9ac0", size: 30, strength: 0.28, r: dawn },
    { x: mid.x, y: y + tall + 1, z: mid.z, colour: "#fff0c0", size: 7, strength: 0.9, r: dawn },
  ]);
  kit.shine(244, 345, [{ x: x + 2, z: z + 2, colour: "#ffc860", long: 22, wide: 14, strength: 0.5, r: dawn }]);

  // Lamps running up the pyramid's near edge and round its foot
  const edge = [];
  for (let i = 0; i < 26; i++) {
    const k = i / 26;
    for (const [fx, fz] of [[size, 0], [0, size]]) {
      edge.push({ x: x + fx + (size / 2 - fx) * k - 0.25, y: y + tall * k, z: z + fz + (size / 2 - fz) * k - 0.25, colour: COLOURS[i % 3], size: 0.3, n: -i, up: 236 + i * 0.15 });
    }
  }
  kit.bulbs(236, 345, edge);
}
