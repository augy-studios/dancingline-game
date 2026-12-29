// Scenery for The Journey: ice, open sea, black rocks, desert, a crystal canyon and a garden in the sky.

import { Group } from "../../vendor/three.min.js";
import { canyon } from "./journey/canyon.js";
import { desert } from "./journey/desert.js";
import { ice } from "./journey/ice.js";
import { FIRST, hanging, makeKit } from "./journey/kit.js";
import { reef } from "./journey/reef.js";
import { sky } from "./journey/sky.js";
import { painted } from "./sculpt.js";

export function buildJourney(world) {
  const solid = world.haze.add(painted()), flat = world.haze.add(painted({ emissive: "#000000" }));
  // Parts are drawn only around their own beats; movers are { from, to, move(beat, seconds) }.
  const stage = { group: new Group(), solid, flat, owned: [solid, flat], parts: [], movers: [] };
  [ice, reef, desert, canyon, sky].forEach((build, i) => build(makeKit(world, stage, i * 101)));

  let seconds = 0;
  return {
    group: stage.group,
    lift: (beat) => hanging(beat - FIRST),
    update(beat, colours, dt = 0) {
      const b = beat - FIRST;
      if (!world.calm) seconds += dt;
      for (const p of stage.parts) {
        const seen = b > p.from && b < p.to;
        for (const mesh of p.meshes) mesh.visible = seen;
      }
      for (const it of stage.movers) if (b > it.from && b < it.to) it.move(b, seconds);
    },
    dispose() {
      stage.owned.forEach((m) => { m.map?.dispose(); m.dispose(); });
    },
  };
}
