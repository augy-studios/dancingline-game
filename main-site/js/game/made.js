// Scenery for player-made levels: the things and moves in `level.def.made`.
// Things of one kind and colour are one InstancedMesh.

import { Euler, Group, Matrix4, Quaternion, Vector3 } from "../../vendor/three.min.js";
import { painted } from "./sculpt.js";
import { geometryOf, sizeOf, THINGS } from "./things.js";
import { gated, poseAt } from "../made/moves.js";

const FAR = 90; // things further than this from the camera's focus are left out
const DEG = Math.PI / 180;

const m4 = new Matrix4(), quat = new Quaternion(), euler = new Euler(0, 0, 0, "YXZ");
const pos = new Vector3(), scl = new Vector3();

function matrixOf(m, p, k = 1) {
  quat.setFromEuler(euler.set(p.turn[0] * DEG, p.turn[1] * DEG, p.turn[2] * DEG));
  return m.compose(pos.fromArray(p.at), quat, scl.fromArray(p.size).multiplyScalar(k));
}

export function buildMade(world) {
  const solid = world.haze.add(painted());
  // Glowing things give off their own colours.
  const lit = world.haze.add(painted({ emissive: "#ffffff", emissiveIntensity: 0.55 }));
  const hazed = lit.onBeforeCompile;
  lit.onBeforeCompile = (shader) => {
    hazed(shader);
    shader.fragmentShader = shader.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;");
  };
  lit.customProgramCacheKey = () => "made-glow";

  const group = new Group();
  const byId = new Map(); // id -> { thing, moves, mesh, i, pose, was, reach }
  let meshes = [];
  let now = -1e9;

  const clear = () => {
    for (const mesh of meshes) {
      group.remove(mesh);
      mesh.dispose();
    }
    meshes = [];
    byId.clear();
  };

  const poseOf = (it) => (!world.still && it.moves.length ? poseAt(it.thing, gated(world.calm ? it.once : it.moves, world.air), now, it.pose) : it.thing);

  // Writes one thing's matrix if it has changed.
  function write(it) {
    const p = poseOf(it), { was } = it;
    const focus = world.focus;
    const grown = Math.max(p.size[0], p.size[1], p.size[2]);
    const seen = world.showAll || !focus || Math.hypot(p.at[0] - focus.x, p.at[2] - focus.z) - it.reach * grown < FAR;
    let same = was[9] === (seen ? 1 : 0);
    for (let i = 0; same && i < 3; i++) same = was[i] === p.at[i] && was[i + 3] === p.turn[i] && was[i + 6] === p.size[i];
    if (same) return;
    for (let i = 0; i < 3; i++) {
      was[i] = p.at[i];
      was[i + 3] = p.turn[i];
      was[i + 6] = p.size[i];
    }
    was[9] = seen ? 1 : 0;
    it.mesh.setMatrixAt(it.i, matrixOf(m4, p, seen ? 1 : 0));
    it.mesh.instanceMatrix.needsUpdate = true;
  }

  const refresh = () => byId.forEach(write);

  function sync(data) {
    clear();
    const moves = data?.moves ?? [];
    const groups = new Map();
    for (const thing of data?.things ?? []) {
      if (!Object.hasOwn(THINGS, thing.kind)) continue;
      const key = `${thing.kind}|${thing.colour ?? ""}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(thing);
    }
    const mine = new Map();
    for (const move of moves) {
      for (const id of move.who) {
        if (!mine.has(id)) mine.set(id, []);
        mine.get(id).push(move);
      }
    }
    for (const list of groups.values()) {
      const { kind, colour } = list[0];
      const mesh = world.instanced(geometryOf(kind, colour), THINGS[kind].glow ? lit : solid, list.length);
      mesh.castShadow = mesh.receiveShadow = true;
      const { min, max } = sizeOf(kind);
      const reach = Math.hypot(Math.max(-min[0], max[0]), Math.max(-min[2], max[2]));
      mesh.userData.ids = list.map((t) => t.id);
      meshes.push(mesh);
      group.add(mesh);
      list.forEach((thing, i) => {
        const its = mine.get(thing.id) ?? [];
        byId.set(thing.id, {
          thing, mesh, i, reach, moves: its, once: its.filter((m) => !m.every),
          pose: { at: [0, 0, 0], turn: [0, 0, 0], size: [1, 1, 1] }, was: new Array(10).fill(NaN),
        });
      });
    }
    refresh();
  }

  function place(id, thing) {
    const it = byId.get(id);
    if (!it) return;
    // A new kind or colour belongs to another mesh.
    if (thing.kind !== it.thing.kind || thing.colour !== it.thing.colour) {
      const things = [...byId.values()].map((o) => (o === it ? { ...thing, id } : o.thing));
      sync({ things, moves: [...new Set([...byId.values()].flatMap((o) => o.moves))] });
      return;
    }
    it.thing = { ...thing, id };
    it.was[9] = NaN;
    write(it);
  }

  function pick(raycaster) {
    // Worked out again, as things may have moved.
    for (const mesh of meshes) mesh.boundingSphere = null;
    const hit = raycaster.intersectObjects(meshes, false)[0];
    if (!hit) return null;
    return { id: hit.object.userData.ids[hit.instanceId], point: hit.point };
  }

  // The corners of a thing's box where it stands now: bit 1 is x, bit 2 is y, bit 4 is z.
  function box(id) {
    const it = byId.get(id);
    if (!it) return null;
    const { min, max } = sizeOf(it.thing.kind);
    matrixOf(m4, poseOf(it));
    return Array.from({ length: 8 }, (_, i) => pos.set((i & 1 ? max : min)[0], (i & 2 ? max : min)[1], (i & 4 ? max : min)[2]).applyMatrix4(m4).toArray());
  }

  sync(world.level.def.made);

  return {
    group,
    update(beat) {
      now = beat;
      refresh();
    },
    sync,
    place,
    pick,
    box,
    dispose() {
      clear();
      solid.dispose();
      lit.dispose();
    },
  };
}
