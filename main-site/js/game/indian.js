// Scenery for The Indian Journey: a farm, a town, ships, two caves, a station, a city, a stepwell and a palace garden.

import { Group, Vector3 } from "../../vendor/three.min.js";
import { HARBOUR, SHIFT } from "../levels/the-indian-journey-ground.js";
import { caves } from "./indian/caves.js";
import { city } from "./indian/city.js";
import { farm } from "./indian/farm.js";
import { garden } from "./indian/garden.js";
import { harbour } from "./indian/harbour.js";
import { FIRST, indianKit, slid } from "./indian/kit.js";
import { station } from "./indian/station.js";
import { stepwell } from "./indian/stepwell.js";
import { town } from "./indian/town.js";
import { painted } from "./sculpt.js";

// The world as a section sees it if the path had never moved over by dx and dz
function unmoved(world, [dx, dz]) {
  const level = Object.create(world.level);
  const back = (p) => p && { ...p, x: p.x - dx, z: p.z - dz };
  const box = (b) => ({ ...b, x0: b.x0 - dx, x1: b.x1 - dx, z0: b.z0 - dz, z1: b.z1 - dz });
  level.segments = world.level.segments.map((s) => ({ ...back(s), end: back(s.end) }));
  for (const key of ["turns", "gems", "lanterns", "pads"]) level[key] = world.level[key].map(back);
  for (const key of ["tiles", "walls"]) level[key] = world.level[key].map(box);
  level.finish = back(world.level.finish);
  const view = Object.create(world);
  view.level = level;
  const eye = new Vector3(), moved = new Vector3(dx, 0, dz);
  Object.defineProperty(view, "camera", { get: () => ({ position: eye.copy(world.camera.position).sub(moved), quaternion: world.camera.quaternion }) });
  return view;
}

export function buildIndian(world) {
  const solid = world.haze.add(painted()), flat = world.haze.add(painted({ emissive: "#000000" }));
  // Parts are drawn only around their own beats; movers are { from, to, move(beat, seconds) }.
  const stage = { group: new Group(), solid, flat, owned: [solid, flat], parts: [], movers: [] };
  const powder = indianKit(world, stage, 0).powder;
  const near = [farm, town], far = [caves, station, city, stepwell, garden];
  near.forEach((build, i) => build(slid({ ...indianKit(world, stage, (i + 1) * 101), powder: powder.puff })));

  // A section built where the scenery first stood and moved over as one
  const movedBy = (by) => {
    const group = new Group();
    group.position.set(by[0], 0, by[1]);
    stage.group.add(group);
    const puff = (beat, x, y, z, ...rest) => powder.puff(beat, x + by[0], y, z + by[1], ...rest);
    const then = unmoved(world, by), there = { ...stage, group };
    return (build, salt) => build({ ...indianKit(then, there, salt), powder: puff });
  };
  const over = HARBOUR * Math.SQRT1_2;
  movedBy([over, -over])(harbour, 3 * 101);
  // past the lighthouse the path turns twice more than the recording's, further left
  const past = movedBy(SHIFT), [dx, dz] = SHIFT;
  const ends = far.map((build, i) => past(build, (i + 4) * 101));
  powder.build();

  let seconds = 0;
  return {
    group: stage.group,
    // the garden's way of drawing the camera back over the end
    after(beat, camera) {
      const end = ends.at(-1);
      if (!end) return null;
      // The end camera is set in the unmoved places too
      camera.position.x -= dx;
      camera.position.z -= dz;
      const view = end(beat, camera);
      camera.position.x += dx;
      camera.position.z += dz;
      camera.updateMatrixWorld();
      return view;
    },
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
