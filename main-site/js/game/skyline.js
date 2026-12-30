// Scenery for Skyline: a harbour, a narrow street, rooftops, a crane, tower tops, a glass bridge and the clouds.

import { Group } from "../../vendor/three.min.js";
import { painted } from "./sculpt.js";
import { above } from "./skyline/above.js";
import { bridge, crane, towers } from "./skyline/high.js";
import { harbour } from "./skyline/harbour.js";
import { makeKit, setCalm } from "./skyline/kit.js";
import { liveMaterial } from "./skyline/live.js";
import { night } from "./skyline/night.js";
import { sea } from "./skyline/sea.js";
import { show } from "./skyline/show.js";
import { roofs } from "./skyline/roofs.js";
import { street } from "./skyline/street.js";

export function buildSkyline(world) {
  const solid = world.haze.add(painted()), flat = world.haze.add(painted({ emissive: "#3a2c30" }));
  // Parts are drawn only around their own beats; movers are { from, to, move(beat, seconds) }.
  const live = liveMaterial(world.haze);
  const stage = { group: new Group(), solid, flat, live, owned: [solid, flat, live.mat, live.depth], parts: [], movers: [], tops: [], gone: false };
  setCalm(world.calm);
  [harbour, street, roofs, crane, towers, bridge, above, show, sea, night].forEach((build, i) => build(makeKit(world, stage, i * 101)));

  // Flat tops as built, from which js/levels/skyline-ground.js is taken
  stage.group.userData.tops = stage.tops;
  let seconds = 0;
  return {
    group: stage.group,
    update(beat, colours, dt = 0) {
      setCalm(world.calm);
      if (!world.calm) seconds += dt;
      const { uBeat, uCalm } = live.uniforms;
      uBeat.value = beat;
      uCalm.value = world.calm ? 1 : 0;
      for (const p of stage.parts) {
        const seen = beat > p.from && beat < p.to;
        for (const mesh of p.meshes) mesh.visible = seen;
      }
      for (const it of stage.movers) if (beat > it.from && beat < it.to) it.move(beat, seconds);
    },
    dispose() {
      stage.gone = true;
      stage.owned.forEach((m) => m.dispose());
    },
  };
}
