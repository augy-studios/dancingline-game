// Movement worked out from the beat alone, so a revive in the middle looks as it should.

import { Color, OctahedronGeometry } from "../../../vendor/three.min.js";
import { clamp01, put, smooth } from "./kit.js";

// From 0 to 1 over `long` beats, starting at `from`
export const ramp = (beat, from, long = 1) => clamp01((beat - from) / long);
export const ease = (beat, from, long = 1) => smooth(ramp(beat, from, long));
// The same, shooting a little past and settling
export const pop = (beat, from, long = 1) => {
  const k = ramp(beat, from, long) - 1;
  return 1 + 2.7 * k * k * k + 1.7 * k * k;
};
// A soft swell that peaks on each beat, with no jump in it
export const thump = (beat) => ((1 + Math.cos(2 * Math.PI * beat)) / 2) ** 2;

// Bursts of small pieces thrown out from places at beats: sparks, spray, confetti, smoke.
// Each event is { beat, x, y, z, colour, speed, up, fall, size }; `colour` may be a list.
// `stagger` sends the pieces out one after another over that many seconds, for a stream.
export function spray(kit, events, { per = 12, life = 1, stagger = 0, geo = new OctahedronGeometry(1), mat = kit.bulbMat } = {}) {
  if (!events.length) return;
  const { world, level, move, part } = kit;
  const spb = level.spb, long = (life + stagger) / spb;
  events.sort((a, b) => a.beat - b.beat);
  // As many slots as there are ever bursts alive at once
  let slots = 1;
  for (let i = 0, j = 0; i < events.length; i++) {
    while (events[i].beat - events[j].beat >= long) j++;
    slots = Math.max(slots, i - j + 1);
  }
  const rays = Array.from({ length: per }, (_, i) => {
    const a = i * 2.39996, out = 0.35 + 0.65 * Math.sqrt(((i * 7) % per + 0.5) / per);
    return [Math.cos(a) * out, Math.sin(a) * out, 0.55 + 0.45 * (((i * 5) % per) / per), ((i * 3) % per) / per];
  });
  const mesh = world.instanced(geo, mat, slots * per);
  const colour = new Color();
  for (let i = 0; i < mesh.count; i++) mesh.setColorAt(i, colour);
  const shown = new Array(slots).fill(-1), live = new Array(slots).fill(false);
  const from = events[0].beat - 1, to = events.at(-1).beat + long + 1;
  part(from, to, [mesh]);
  move(from, to, (beat) => {
    let last = -1;
    while (last + 1 < events.length && events[last + 1].beat <= beat) last++;
    let moved = false;
    for (let s = 0; s < slots; s++) {
      const j = last - ((((last - s) % slots) + slots) % slots);
      const e = events[j];
      const age = e && !world.calm ? (beat - e.beat) * spb : Infinity;
      if (age >= life + stagger) {
        if (live[s]) {
          for (let i = 0; i < per; i++) put(mesh, s * per + i, 0, -99, 0, 0);
          live[s] = false;
          moved = true;
        }
        continue;
      }
      if (shown[s] !== j) {
        shown[s] = j;
        const list = typeof e.colour === "string" ? null : e.colour;
        for (let i = 0; i < per; i++) mesh.setColorAt(s * per + i, colour.set(list ? list[i % list.length] : e.colour));
        mesh.instanceColor.needsUpdate = true;
      }
      live[s] = moved = true;
      for (let i = 0; i < per; i++) {
        const [dx, dz, up, spin] = rays[i];
        const t = age - (stagger * ((i * 11) % per)) / per;
        const k = t / life, size = k < 0 || k > 1 ? 0 : (e.size ?? 0.14) * (1 - k * k);
        const y = e.y + (e.up ?? 4) * up * t - ((e.fall ?? 9) * t * t) / 2;
        const out = (e.speed ?? 3) * t;
        put(mesh, s * per + i, e.x + dx * out, y, e.z + dz * out, size, size * (e.tall ?? 1), size, spin * 6, e.tall ? 0 : t * 7 * spin);
      }
    }
    if (moved) mesh.instanceMatrix.needsUpdate = true;
  });
}
