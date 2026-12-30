// What the line stirs up: sparks where it turns, a ring where it lands, water running off new path.

import { CylinderGeometry } from "../../../vendor/three.min.js";
import { COLOURS, put, R } from "./kit.js";
import { ease, pop, spray } from "./anim.js";

export function react(kit) {
  const { level, line, move, world } = kit;

  const sparks = level.turns.map((t, i) => {
    const p = line(t.beat);
    return { beat: t.beat, x: p.x, y: p.y + 0.3, z: p.z, colour: ["#fff2c0", COLOURS[i % 4]], speed: 4.5, up: 6, fall: 16, size: 0.14 };
  });
  spray(kit, sparks, { per: 10, life: 0.55 });

  // Every landing throws out a ring, of water over the lake.
  const landings = level.pads.filter((p) => !p.edge).map((pad) => {
    const beat = pad.beat + 1, p = line(beat);
    const wet = Boolean(level.waterAt(beat));
    return { beat, x: p.x, y: p.y + 0.2, z: p.z, wet, colour: wet ? ["#ffffff", "#bfeaff"] : ["#ffd27a", "#ff5f8f", "#63e0ff"], speed: 9, up: 7, fall: 18, size: 0.26 };
  });
  spray(kit, landings, { per: 30, life: 0.8 });
  let last = 0;
  move(-99, level.beats + 99, (beat) => {
    for (const e of landings) if (e.wet && last < e.beat && beat >= e.beat && beat - last < 1) world.water.ring(e.x, e.z, 1.4);
    last = beat;
  });

  // Water pouring off the pieces as they come up out of the lake
  const drips = [];
  for (const q of level.def.rise) {
    if (!level.waterAt(q.from)) continue;
    for (let beat = q.from; beat < q.to; beat += 1) {
      const p = line(beat);
      for (const s of [-1.6, 1.6]) {
        drips.push({ beat: beat - q.ahead + q.over * 0.45, x: p.x + s * R, y: -0.3, z: p.z - s * R, colour: ["#dff6ff", "#8fd8ff"], speed: 2.4, up: 5, fall: 14, size: 0.17 });
      }
    }
  }
  spray(kit, drips, { per: 9, life: 0.75 });

  notes(kit);
}

// The quick runs and the slow last glide: a lamp on the outside of each corner, lit by its note.
function notes(kit) {
  const { level, line, move, part, world, cloth, bulbMat } = kit;
  const turns = level.turns.map((t) => t.beat);
  const picked = [];
  for (let i = 0, from = 0; i < turns.length; i++) {
    if (turns[i + 1] - turns[i] <= 0.5) continue;
    const run = turns.slice(from, i + 1);
    if (run.some((b, n) => n && b - run[n - 1] < 0.3)) picked.push(...run.map((beat, n) => ({ beat, n })));
    from = i + 1;
  }
  turns.filter((b) => b >= 272).forEach((beat, n) => picked.push({ beat, n, slow: true }));

  const lamps = picked.map(({ beat, n, slow }) => {
    const p = line(beat), out = (line(beat - 0.05).dir === 0 ? 1 : -1) * (slow ? 3.4 : 3);
    const colour = slow ? ["#ffd27a", "#ff9fd0"][n % 2] : COLOURS[n % 5];
    return { beat, slow, colour, x: p.x + out * R, y: p.y + (slow ? 1.1 : 0.45), z: p.z - out * R };
  }).filter((l) => kit.clear(l.x, l.z, 0.45));

  const heads = world.instanced(kit.bead(), bulbMat, lamps.length);
  const posts = world.instanced(new CylinderGeometry(0.06, 0.09, 3.6, 5).translate(0, -1.8, 0), cloth, lamps.length);
  lamps.forEach((l, i) => heads.setColorAt(i, kit.colour.set(l.colour)));
  posts.castShadow = false;
  const to = level.beats + 40;
  part(-99, to, [heads, posts]);
  move(-99, to, (beat) => {
    lamps.forEach((l, i) => {
      // up out of the dark well ahead, then flaring on its note
      const up = world.calm ? 1 : ease(beat, l.beat - 12, 4);
      const y = l.y - (1 - up) * 5;
      const hit = beat >= l.beat;
      const k = (l.slow ? 0.55 : 0.24) * (hit ? (world.calm ? 1.2 : 0.6 + 0.6 * pop(beat, l.beat, l.slow ? 1.5 : 0.6)) : 0.6);
      put(heads, i, l.x, y, l.z, up ? k : 0, up ? k * 1.35 : 0, up ? k : 0);
      put(posts, i, l.x, y - 0.2, l.z, 1, up ? 1 : 0, 1);
      heads.setColorAt(i, kit.colour.set(l.colour).multiplyScalar(hit ? 1 : 0.22));
    });
    heads.instanceMatrix.needsUpdate = posts.instanceMatrix.needsUpdate = heads.instanceColor.needsUpdate = true;
  });
  // `wake` is four beats early for the glows, so this one opens on the note
  kit.halos(-99, to, lamps.map((l) => ({ x: l.x, y: l.y, z: l.z, colour: l.colour, size: l.slow ? 2.8 : 1.3, strength: l.slow ? 0.6 : 0.42, wake: l.beat + 4, slow: l.slow })));
  spray(kit, lamps.map((l) => ({ beat: l.beat, x: l.x, y: l.y, z: l.z, colour: [l.colour, "#fff6d8"], speed: l.slow ? 1.5 : 2.5, up: l.slow ? 5 : 7, fall: l.slow ? 7 : 18, size: l.slow ? 0.2 : 0.14 })), { per: 7, life: 0.7 });
}
