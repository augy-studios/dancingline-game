// What the line stirs up: sparks where it turns, a ring where it lands, water running off new path.

import { COLOURS, R } from "./kit.js";
import { spray } from "./anim.js";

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
}
