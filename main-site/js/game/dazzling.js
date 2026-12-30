// Scenery for Dazzling: the road there, a funfair gate at sunset, tents and carousels, a lake, a coaster,
// a lantern tunnel, a great wheel, a night of fireworks and the quiet lake after.

import { Group } from "../../vendor/three.min.js";
import { gate } from "./dazzling/gate.js";
import { lake } from "./dazzling/lake.js";
import { coaster } from "./dazzling/coaster.js";
import { tunnel } from "./dazzling/tunnel.js";
import { wheels } from "./dazzling/wheels.js";
import { show } from "./dazzling/show.js";
import { sky } from "./dazzling/sky.js";
import { fair } from "./dazzling/fair.js";
import { lively } from "./dazzling/lively.js";
import { react } from "./dazzling/react.js";
import { road } from "./dazzling/road.js";
import { after } from "./dazzling/after.js";
import { balloon } from "./dazzling/balloon.js";
import { makeKit } from "./dazzling/kit.js";

export function buildDazzling(world) {
  const stage = { group: new Group(), owned: [], parts: [], movers: [], gone: false };
  const kit = makeKit(world, stage);
  [sky, gate, lake, coaster, tunnel, wheels, show, fair, lively, react, balloon, road, after].forEach((build) => build(kit));
  kit.finish();

  // The lake is calm, so its little crests are only faintly lit.
  const foam = world.water.uniforms.uFoam.value;
  foam.set("#7a6ab8");

  let seconds = 0;
  return {
    group: stage.group,
    update(beat, colours, dt = 0) {
      if (!world.calm) seconds += dt;
      for (const p of stage.parts) {
        const seen = beat > p.from && beat < p.to;
        for (const mesh of p.meshes) mesh.visible = seen;
      }
      for (const it of stage.movers) if (beat > it.from && beat < it.to) it.move(beat, seconds, colours);
    },
    dispose() {
      stage.gone = true;
      foam.set("#ffffff");
      stage.owned.forEach((m) => { m.map?.dispose(); m.dispose(); });
    },
  };
}
