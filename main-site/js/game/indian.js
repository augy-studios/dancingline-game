// Scenery for The Indian Journey: a farm, a town, ships, two caves, a station, a city, a stepwell and a palace garden.

import { Group } from "../../vendor/three.min.js";
import { caves } from "./indian/caves.js";
import { city } from "./indian/city.js";
import { farm } from "./indian/farm.js";
import { garden } from "./indian/garden.js";
import { harbour } from "./indian/harbour.js";
import { FIRST, indianKit } from "./indian/kit.js";
import { station } from "./indian/station.js";
import { stepwell } from "./indian/stepwell.js";
import { town } from "./indian/town.js";
import { painted } from "./sculpt.js";

export function buildIndian(world) {
  const solid = world.haze.add(painted()), flat = world.haze.add(painted({ emissive: "#000000" }));
  // Parts are drawn only around their own beats; movers are { from, to, move(beat, seconds) }.
  const stage = { group: new Group(), solid, flat, owned: [solid, flat], parts: [], movers: [] };
  const powder = indianKit(world, stage, 0).powder;
  const ends = [farm, town, harbour, caves, station, city, stepwell, garden].map((build, i) => build({ ...indianKit(world, stage, (i + 1) * 101), powder: powder.puff }));
  powder.build();

  let seconds = 0;
  return {
    group: stage.group,
    // the garden's way of drawing the camera back over the end
    after: (beat, camera) => ends.at(-1)?.(beat, camera),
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
