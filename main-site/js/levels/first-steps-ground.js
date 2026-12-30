// The meadow of First Steps: its grass, the stream at each jump, and the trees and
// mushrooms that grow beside the path. The rules and the drawing both use these shapes.

import { mulberry32, pointAt } from "../game/level.js";

export const REACH = 3.5; // grass beyond the edge of the path
const SINK = 0.22; // how far the grass lies below the path
export const SIDE = 0.8; // how far off the edge of the path the duckling walks

const known = new WeakMap();

// Takes `cut` out of a rectangle, leaving up to four others.
export function minus(r, c) {
  if (c.x0 >= r.x1 || c.x1 <= r.x0 || c.z0 >= r.z1 || c.z1 <= r.z0) return [r];
  const out = [];
  if (c.x0 > r.x0) out.push({ ...r, x1: c.x0 });
  if (c.x1 < r.x1) out.push({ ...r, x0: c.x1 });
  const x0 = Math.max(r.x0, c.x0), x1 = Math.min(r.x1, c.x1);
  if (c.z0 > r.z0) out.push({ ...r, x0, x1, z1: c.z0 });
  if (c.z1 < r.z1) out.push({ ...r, x0, x1, z0: c.z1 });
  return out;
}

// How far a spot is outside a rectangle
export const off = (r, x, z) => Math.max(r.x0 - x, x - r.x1, r.z0 - z, z - r.z1);

function build(level) {
  const rand = mulberry32(level.def.seed * 31 + 5);
  const flat = level.segments.filter((s) => s.dir < 2);
  let grass = [];
  for (const s of flat) {
    const wide = s.h + REACH, back = s.index ? wide : wide + 7;
    const top = Math.min(s.y, s.end.y) - SINK;
    grass.push(s.dir === 0
      ? { x0: s.x - back, x1: s.end.x + wide, z0: s.z - wide, z1: s.z + wide, top }
      : { x0: s.x - wide, x1: s.x + wide, z0: s.z - back, z1: s.end.z + wide, top });
  }
  // Room for the family on both sides of the way into the pyramid
  const { x, y, z } = level.pyramid;
  grass.push({ x0: x - 10, x1: x + 9, z0: z - 10, z1: z + 1, top: y - SINK });
  grass.push({ x0: x - 10, x1: x + 1, z0: z - 1, z1: z + 9, top: y - SINK });

  // A stream under every jump
  const streams = [];
  for (const pad of level.pads) {
    if (pad.edge || pad.flip || pad.dir > 1) continue;
    const s = level.segments.findLast((q) => q.beat <= pad.beat);
    const at = pad.dir === 0 ? pad.x - s.x : pad.z - s.z;
    const gap = s.gaps.find(([a, b]) => at <= a + 0.1 && at >= a - 1.5 && b > a);
    if (!gap) continue;
    const wide = s.h + REACH + 2.5, a = gap[0] + 0.25, b = gap[1] - 0.25;
    streams.push(s.dir === 0
      ? { dir: 0, x0: s.x + a, x1: s.x + b, z0: s.z - wide, z1: s.z + wide, beat: pad.beat }
      : { dir: 1, x0: s.x - wide, x1: s.x + wide, z0: s.z + a, z1: s.z + b, beat: pad.beat });
  }
  // Grass never stands over a lower piece of path.
  const low = level.tiles.filter((t) => t.top < Math.max(...grass.map((g) => g.top)) - 0.05);
  for (const cut of streams) grass = grass.flatMap((r) => minus(r, cut));
  for (const cut of low) grass = grass.flatMap((r) => (cut.top < r.top - 0.05 ? minus(r, cut) : [r]));

  // Trees and mushrooms along the far edge of the grass
  const plants = [];
  const d = level.def.width / 2 + SIDE;
  const marks = [...level.gems, ...level.lanterns, ...level.pads];
  // Where the percentage and crown marks are likely to lie
  const signs = [
    ...Array.from({ length: 9 }, (_, i) => pointAt(level, ((i + 1) / 10) * level.beats)),
    ...level.lanterns.map((l) => pointAt(level, l.beat + 2.4 / level.upb)),
  ];
  const fits = (px, pz) =>
    signs.every((q) => Math.hypot(q.x - px, q.z - pz) > 5.2) &&
    level.tiles.every((t) => off(t, px, pz) > 2.4 && off(t, px - d, pz + d) > 1) &&
    marks.every((m) => Math.hypot(m.x - px, m.z - pz) > 5) &&
    streams.every((t) => off(t, px, pz) > 1.2) &&
    Math.hypot(px - x, pz - z) > 11 &&
    plants.every((q) => Math.hypot(q.x - px, q.z - pz) > 3);
  for (const s of flat) {
    for (let a = 1.5; a < s.len; a += 2.4) {
      for (const side of [-1, 1]) {
        const along = a + rand() * 1.6, across = side * (s.h + 2.9 + rand() * 0.2);
        const px = s.dir === 0 ? s.x + along : s.x + across, pz = s.dir === 0 ? s.z + across : s.z + along;
        const tree = rand() < 0.55, size = 0.85 + rand() * 0.35, turn = rand() * 6.28, tint = Math.floor(rand() * 3);
        const under = grass.find((r) => off(r, px, pz) < -0.4);
        if (!under || !fits(px, pz)) continue;
        plants.push({ x: px, z: pz, y: under.top, kind: tree ? "tree" : "mushroom", size, turn, tint, beat: s.beat + along / level.upb });
      }
    }
  }
  return { grass, streams, plants };
}

export function meadow(level) {
  if (!known.has(level)) known.set(level, build(level));
  return known.get(level);
}

const square = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

export function grounds(level) {
  const { grass, plants } = meadow(level);
  return [
    // The path itself, so a line coming back off the grass runs up onto it
    ...level.tiles.filter((t) => !t.under).map((t) => ({ pts: square(t.x0, t.x1, t.z0, t.z1), top: t.top, bottom: t.top - 0.3 })),
    ...grass.map((r) => ({ pts: square(r.x0, r.x1, r.z0, r.z1), top: r.top, bottom: r.top - 3 })),
    ...plants.map((p) => {
      const tree = p.kind === "tree", r = (tree ? 0.3 : 0.55) * p.size;
      return { pts: square(p.x - r, p.x + r, p.z - r, p.z + r), top: p.y + (tree ? 1.7 : 0.9) * p.size, bottom: p.y - 1, from: p.beat - 1.2 };
    }),
  ];
}

// The pond around the meadow, a little under the lowest grass
export const water = (level) => ({ y: Math.min(0, ...level.tiles.map((t) => t.top)) - 1.25, swell: 0.7, glint: 0.6 });
