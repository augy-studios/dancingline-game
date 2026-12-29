// Scenery for The Piano: keys along the path, then strings and hammers below it.

import {
  BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshLambertMaterial, SphereGeometry,
} from "../../vendor/three.min.js";
import { mulberry32, pointAt } from "./level.js";

const DEEP = 46;
const BLACK_BACK = 6.5;
const AFTER_WHITE = [true, true, false, true, true, true, false]; // gaps that hold a black key
const FIRST = 2.16;

const smooth = (v) => v * v * (3 - 2 * v);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

export function buildPiano(world) {
  const { level } = world;
  const group = new Group();
  const rand = mulberry32(level.def.seed);
  const mat = {
    white: new MeshLambertMaterial({ color: "#ffffff", emissive: "#3a3a36" }),
    black: new MeshLambertMaterial({ color: "#2b2b28" }),
    wood: new MeshLambertMaterial({ color: "#fbe3b6" }),
    string: new MeshLambertMaterial({ color: "#6d4c36" }),
    felt: new MeshLambertMaterial({ color: "#f1f2ea", emissive: "#2c2c28" }),
    arm: new MeshLambertMaterial({ color: "#d9bd96" }),
    lid: new MeshLambertMaterial({ color: "#fbe3b6" }),
  };
  const box = () => new BoxGeometry(1, 1, 1);
  const solid = (b, m, cast = true) => {
    const mesh = new Mesh(box(), m);
    mesh.position.set((b.x0 + b.x1) / 2, (b.top + b.bottom) / 2, (b.z0 + b.z1) / 2);
    mesh.scale.set(b.x1 - b.x0, b.top - b.bottom, b.z1 - b.z0);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  /* Keys */

  const GAP = 0.05;
  const { keys } = level;
  const whites = world.instanced(box(), mat.white, Math.max(1, keys.length));
  const put = (mesh, i, b) => world.place(
    mesh, i, (b.x0 + b.x1) / 2, (b.top + b.bottom) / 2, (b.z0 + b.z1) / 2, b.x1 - b.x0, b.top - b.bottom, b.z1 - b.z0
  );
  keys.forEach((k, i) => put(whites, i, k.dir === 0
    ? { ...k, x0: k.x0 + GAP, x1: k.x1 - GAP } : { ...k, z0: k.z0 + GAP, z1: k.z1 - GAP }));

  const blacks = [];
  for (const dir of [0, 1]) {
    const side = keys.filter((k) => k.dir === dir);
    side.forEach((k, i) => {
      const next = side[i + 1];
      if (!next || !AFTER_WHITE[(i + dir * 3) % 7]) return;
      const [edge, start] = dir === 0 ? ["x", "z"] : ["z", "x"];
      if (Math.abs(next[`${edge}0`] - k[`${edge}1`]) > 0.01) return;
      const mid = k[`${edge}1`], front = Math.max(k[`${start}0`], next[`${start}0`]) + BLACK_BACK;
      const wide = Math.min(1.15, (k[`${edge}1`] - k[`${edge}0`]) * 0.36, (next[`${edge}1`] - next[`${edge}0`]) * 0.36);
      blacks.push({
        [`${edge}0`]: mid - wide, [`${edge}1`]: mid + wide, [`${start}0`]: front, [`${start}1`]: front + 60,
        bottom: k.top - 0.2, top: k.top + 1.1,
      });
    });
  }
  const black = world.instanced(box(), mat.black, Math.max(1, blacks.length));
  blacks.forEach((b, i) => put(black, i, b));
  for (const m of [whites, black]) m.castShadow = m.receiveShadow = true;
  group.add(whites, black);

  /* The two wooden beds the keys stand on */

  const first = pointAt(level, FIRST + 64), second = pointAt(level, FIRST + 128);
  const h = level.def.width / 2;
  solid({ x0: -70, x1: first.x + h, z0: -70, z1: first.z + h, top: -0.03, bottom: -DEEP }, mat.wood);
  solid({ x0: second.x - 0.6 * level.upb - 1, x1: second.x + 150, z0: second.z - h, z1: second.z + 150, top: second.y - 0.03, bottom: second.y - DEEP }, mat.wood);

  // The fallboard ahead lifts away as the keys run out.
  const lid = solid({ x0: first.x - 8, x1: first.x + 64, z0: first.z + h + 0.1, z1: first.z + 64, top: 0.9, bottom: -0.2 }, mat.lid);
  const lidY = lid.position.y;

  /* Strings beside every corner of the middle section */

  const middle = level.turns.map((t, i) => ({ ...t, dir: level.segments[i + 1].dir }))
    .filter((t) => t.beat > FIRST + 64.5 && t.beat < FIRST + 127);
  const strings = world.instanced(box(), mat.string, Math.max(1, middle.length));
  middle.forEach((t, i) => {
    const out = (h + 0.45) * (t.dir === 1 ? 1 : -1);
    world.place(strings, i, t.x + out, t.y + 24, t.z - out, 0.42, 120, 0.42);
  });
  strings.castShadow = true;
  group.add(strings);

  /* Hammers: a still row far below, and some that strike with the notes */

  const hammers = [];
  for (let b = FIRST + 63; b < FIRST + 131; b += 0.8) {
    const p = pointAt(level, b);
    for (const side of [-1, 1]) {
      hammers.push({ x: p.x + side * (13 + rand() * 1.5), z: p.z - side * (13 + rand() * 1.5), y: p.y - 17, side, beat: null });
    }
  }
  middle.forEach((t, i) => {
    if (i % 2) return;
    const side = i % 4 ? 1 : -1;
    hammers.push({ x: t.x + side * 9, z: t.z - side * 9, y: t.y - 13, side, beat: t.beat });
  });
  const felts = world.instanced(new SphereGeometry(1, 14, 10), mat.felt, hammers.length);
  const arms = world.instanced(new CylinderGeometry(0.5, 0.5, 1, 6), mat.arm, hammers.length);
  const drawHammer = (n, i, lift) => {
    const turn = Math.PI / 4;
    world.place(felts, i, n.x, n.y + lift, n.z, 1.7, 4.4, 4.2, turn);
    world.place(arms, i, n.x + n.side * 1.2, n.y + lift - 11, n.z - n.side * 1.2, 1.1, 18, 1.1, turn);
  };
  hammers.forEach((n, i) => drawHammer(n, i, 0));
  group.add(felts, arms);

  const lidColour = new Color();
  return {
    group,
    update(beat, colours) {
      const open = smooth(clamp01((beat - FIRST - 60.5) / 3.2));
      lid.visible = open < 1;
      lid.position.y = lidY + open * 46;
      lidColour.copy(colours.path);
      mat.wood.color.copy(lidColour);
      mat.lid.color.copy(lidColour);
      let moved = false;
      hammers.forEach((n, i) => {
        if (n.beat === null || Math.abs(beat - n.beat) > 4) return;
        const t = beat - n.beat;
        const lift = world.calm ? 0 : 9 * (t < 0 ? Math.exp(t * 3) : Math.exp(-t * 1.4));
        drawHammer(n, i, lift);
        moved = true;
      });
      if (moved) felts.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      Object.values(mat).forEach((m) => m.dispose());
    },
  };
}
