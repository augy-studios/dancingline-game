// Scenery for The Piano: keys along the path, then strings and hammers below it.

import {
  BoxGeometry, Color, CylinderGeometry, Group, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3, Vector4,
} from "../../vendor/three.min.js";
import { mulberry32, pointAt } from "./level.js";

const DEEP = 46;
const BLACK_BACK = 6.5;
const AFTER_WHITE = [true, true, false, true, true, true, false]; // gaps that hold a black key
const FIRST = 2.16;
const FLECKS = 14; // left lying where each gem was taken
const HINGE = 40; // from a key's front edge to where it tips
const PRESS = 1.5; // how far a struck key's front edge goes down
const SHANK = 24;
const REST = 0.36; // how far a hammer leans back between strikes
const DEPTH = 6; // how far under the path the low hammers strike
const PEG = 1.5; // how far under the path their strings end
const SINK = 30; // how far a low hammer comes up from
const RING = 1.5; // beats a struck string shakes for

const smooth = (v) => v * v * (3 - 2 * v);
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t, a, b) => smooth(clamp01((t - a) / (b - a)));

// All three take beats since the corner, and were timed from the recording.
const pressed = (t) => ease(t, -0.08, 0.2) - ease(t, 0.46, 0.94);
const swung = (t) => clamp01((t + 0.55) / 0.48) ** 1.6 - ease(t, -0.04, 0.42);

const away = (t) => 1 - ease(t, -1.9, -0.8) + ease(t, 0.8, 2.2); // out of sight below
// The low ones never stop: still rising as they swing, sinking as they fall back.
const farSwung = (t) => clamp01((t + 0.9) / 0.9) ** 1.8 - ease(t, 0, 0.55);
const farAway = (t) => 1 - ease(t, -2.6, -0.35) + ease(t, 0.1, 2.4);

// A hammer's head: a felt bulb around a strip of wood, with its flat sides across.
// It points along +x, and turns on a hinge a shank's length below.
function hammerParts() {
  const felt = new CylinderGeometry(1, 1, 2, 28).rotateX(Math.PI / 2);
  const p = felt.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setXY(i, x * 4.3 + 4.9, p.getY(i) * 3.2 * (x < 0 ? 1 + x * 0.55 : 1) + SHANK);
  }
  felt.computeVertexNormals();
  const box = (w, h, d, x, y) => new BoxGeometry(w, h, d).translate(x, y, 0);
  return {
    felt,
    core: box(6.4, 0.36, 2.06, 3, SHANK),
    tail: box(3.4, 1.3, 1.7, -0.6, SHANK),
    shank: box(0.75, SHANK, 0.75, -0.2, SHANK / 2 - 0.5),
  };
}

// A struck string bends the way it was hit and rings, still at both ends of the bend.
// Each one's `struck` is beat, height of the hit, and the way it was pushed.
function ringing(material, struck, now) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { struck: { value: struck }, now });
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        uniform vec4 struck[${struck.length}];
        uniform vec3 now; // beat, and how strongly to shake`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec4 hit = struck[gl_InstanceID];
        float tall = instanceMatrix[1][1];
        bool low = tall < 100.0; // a low one narrows to a point at its top
        if (low) transformed.xz *= clamp((0.5 - transformed.y) * tall / 1.6, 0.0, 1.0);
        float since = now.x - hit.x;
        if (since > 0.0 && since < ${RING.toFixed(2)}) {
          float off = instanceMatrix[3][1] + transformed.y * tall - hit.y;
          float reach = off < 0.0 ? 14.0 : low ? ${(DEPTH - PEG).toFixed(2)} : 14.0;
          float bend = cos(1.5708 * clamp(off / reach, -1.0, 1.0));
          float fade = 1.0 - since / ${RING.toFixed(2)};
          float shake = sin(since * 28.56) * fade * fade * bend * now.y * (low ? 1.1 : 0.65);
          transformed.x += shake * hit.z / instanceMatrix[0][0];
          transformed.z += shake * hit.w / instanceMatrix[2][2];
        }`);
  };
  return material;
}

export function buildPiano(world) {
  const { level } = world;
  const group = new Group();
  const mat = {
    white: new MeshLambertMaterial({ color: "#ffffff", emissive: "#32363f" }),
    black: new MeshLambertMaterial({ color: "#34342f", emissive: "#0c0d0e" }),
    wood: new MeshLambertMaterial({ color: "#fbe3b6" }),
    string: new MeshLambertMaterial({ color: "#63483a" }),
    felt: new MeshLambertMaterial({ color: "#f1f2ea", emissive: "#20201e" }),
    arm: new MeshLambertMaterial({ color: "#d9b898" }),
    shank: new MeshLambertMaterial({ color: "#ecdfc6" }),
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

  const GAP = 0.09;
  const { keys } = level;
  const whites = world.instanced(box(), mat.white, Math.max(1, keys.length));
  const put = (mesh, i, b) => world.place(
    mesh, i, (b.x0 + b.x1) / 2, (b.top + b.bottom) / 2, (b.z0 + b.z1) / 2, b.x1 - b.x0, b.top - b.bottom, b.z1 - b.z0
  );
  const fitted = keys.map((k) => (k.dir === 0
    ? { ...k, x0: k.x0 + GAP, x1: k.x1 - GAP } : { ...k, z0: k.z0 + GAP, z1: k.z1 - GAP }));
  fitted.forEach((k, i) => put(whites, i, k));
  // At each corner the line strikes the key it was heading for.
  const struck = new Map();
  level.turns.forEach((t, i) => {
    const { dir } = level.segments[i];
    const reach = level.def.width / 2 + 0.6;
    const x = t.x + (dir === 0 ? reach : 0), z = t.z + (dir === 1 ? reach : 0);
    const key = keys.findIndex((k) => x > k.x0 && x < k.x1 && z > k.z0 && z < k.z1 && Math.abs(k.bottom - t.y) < 1);
    if (key >= 0) struck.set(key, [...(struck.get(key) ?? []), t.beat]);
  });
  const down = (key, beat) => Math.max(0, ...struck.get(key).map((b) => pressed(beat - b)));
  const was = new Map();
  const at = new Vector3(), size = new Vector3(), tip = new Quaternion(), m = new Matrix4();
  const X = new Vector3(1, 0, 0), Z = new Vector3(0, 0, 1);
  // Tips on a hinge far behind, so the front edge goes down the most.
  const press = (i, much) => {
    const k = fitted[i];
    const angle = Math.asin((much * PRESS) / HINGE);
    const long = k.dir === 0 ? "z" : "x";
    const hinge = { x: (k.x0 + k.x1) / 2, y: k.top, z: (k.z0 + k.z1) / 2 };
    const back = hinge[long] - (k[`${long}0`] + HINGE);
    hinge[long] -= back;
    if (k.dir === 0) {
      tip.setFromAxisAngle(X, -angle);
      at.set(0, (k.bottom - k.top) / 2, back);
    } else {
      tip.setFromAxisAngle(Z, angle);
      at.set(back, (k.bottom - k.top) / 2, 0);
    }
    at.applyQuaternion(tip);
    at.x += hinge.x; at.y += hinge.y; at.z += hinge.z;
    whites.setMatrixAt(i, m.compose(at, tip, size.set(k.x1 - k.x0, k.top - k.bottom, k.z1 - k.z0)));
  };

  const blacks = [];
  for (const dir of [0, 1]) {
    const side = keys.filter((k) => k.dir === dir);
    side.forEach((k, i) => {
      const next = side[i + 1];
      if (!next || !AFTER_WHITE[(i + dir * 3) % 7]) return;
      const [edge, start] = dir === 0 ? ["x", "z"] : ["z", "x"];
      if (Math.abs(next[`${edge}0`] - k[`${edge}1`]) > 0.01) return;
      const mid = k[`${edge}1`], front = Math.max(k[`${start}0`], next[`${start}0`]) + BLACK_BACK;
      const wide = Math.min(1.02, (k[`${edge}1`] - k[`${edge}0`]) * 0.36, (next[`${edge}1`] - next[`${edge}0`]) * 0.36);
      blacks.push({
        [`${edge}0`]: mid - wide, [`${edge}1`]: mid + wide, [`${start}0`]: front, [`${start}1`]: front + 60,
        bottom: k.top - 0.2, top: k.top + 1.1,
      });
    });
  }
  // Black keys slope away at the front.
  const wedge = box();
  const corner = wedge.attributes.position;
  for (let i = 0; i < corner.count; i++) {
    if (corner.getZ(i) < 0 && corner.getY(i) > 0) corner.setXYZ(i, corner.getX(i) * 0.78, corner.getY(i), -0.5 + 1.3 / 60);
  }
  wedge.computeVertexNormals();
  const black = world.instanced(wedge, mat.black, Math.max(1, blacks.length));
  blacks.forEach((b, i) => {
    const wide = b.x1 - b.x0, long = b.z1 - b.z0, turned = wide > long;
    world.place(black, i, (b.x0 + b.x1) / 2, (b.top + b.bottom) / 2, (b.z0 + b.z1) / 2,
      turned ? long : wide, b.top - b.bottom, turned ? wide : long, turned ? Math.PI / 2 : 0);
  });
  for (const m of [whites, black]) m.castShadow = m.receiveShadow = true;
  group.add(whites, black);

  /* The two wooden beds the keys stand on */

  const first = pointAt(level, FIRST + 64), second = pointAt(level, FIRST + 128);
  const h = level.def.width / 2;
  solid({ x0: -70, x1: first.x + h, z0: -70, z1: first.z + h, top: -0.004, bottom: -DEEP }, mat.wood);
  solid({ x0: second.x - level.def.landing - 0.4, x1: second.x + 150, z0: second.z + level.def.landing - 0.4, z1: second.z + 150, top: second.y - 0.004, bottom: second.y - DEEP }, mat.wood);

  // The fallboard ahead rises out of the way as the keys run out.
  const lid = solid({ x0: first.x + 1, x1: first.x + 36, z0: first.z + h + 0.1, z1: first.z + 64, top: 0.9, bottom: -7 }, mat.lid);
  const lidY = lid.position.y;

  /* Strings beside every corner of the middle section, and low ones further out */

  const middle = level.turns.map((t, i) => ({ ...t, dir: level.segments[i + 1].dir }))
    .filter((t) => t.beat > FIRST + 64.5 && t.beat < FIRST + 127);
  // Each corner has a hammer that strikes its string, head on, the way the line comes.
  const hammers = middle.map((t) => {
    const side = t.dir === 1 ? 1 : -1;
    const out = h + 0.45;
    return {
      x: t.x + side * out, y: t.y + 1.4, z: t.z - side * out,
      side, beat: t.beat, lean: null, big: 1, top: t.y + 84, tall: 120,
    };
  });
  // Is a low string here, with its hammer out past it, clear of the path and both beds?
  const clear = (x, z, side) => [0, 4, 8].every((out) => {
    const px = x + (side > 0 ? out : 0), pz = z + (side > 0 ? 0 : out);
    if (px < first.x + h + 1 && pz < first.z + h + 1) return false;
    if (px > second.x - level.def.landing - 1.4 && pz > second.z + level.def.landing - 1.4) return false;
    for (let b = FIRST + 56; b < FIRST + 140; b += 0.25) {
      const p = pointAt(level, b);
      if (Math.hypot(p.x - px, p.z - pz) < 3.4) return false;
    }
    return true;
  });
  // Low ones: a corner's beat each, side about, well under the line so their strings never cross it.
  let last = 0, side = 1;
  for (const t of level.turns) {
    if (t.beat < FIRST + 62 || t.beat > FIRST + 136 || t.beat - last < 0.99) continue;
    // Beside the middle of the zigzag around that beat
    const p = pointAt(level, t.beat), mid = (p.x + p.z) / 2;
    let off = 0;
    for (let d = -3.5; d <= 3.5; d++) {
      const q = pointAt(level, t.beat + d);
      off += (q.x - q.z) / 16;
    }
    for (const [at, wide] of [side, -side].flatMap((at) => [4, 5.5, 7, 8.5].map((wide) => [at, wide]))) {
      const x = mid + off + at * wide, z = mid - off - at * wide;
      if (!clear(x, z, at)) continue;
      // Under the lowest step nearby
      const floor = Math.min(...[-4, -2, 0, 2, 4, 6, 8].map((d) => pointAt(level, t.beat + d).y));
      hammers.push({ x, y: floor - DEPTH, z, side: at, beat: t.beat, lean: null, big: 0.9, top: floor - PEG, tall: 44, far: true });
      last = t.beat;
      side = -at;
      break;
    }
  }

  const struckAt = hammers.map((n) => new Vector4(n.beat, n.y, n.side > 0 ? -1 : 0, n.side > 0 ? 0 : -1));
  const now = { value: new Vector3() };
  const strings = world.instanced(new BoxGeometry(1, 1, 1, 1, 64, 1), ringing(mat.string, struckAt, now), hammers.length);
  hammers.forEach((n, i) => world.place(strings, i, n.x, n.top - n.tall / 2, n.z, n.far ? 0.5 : 0.42, n.tall, n.far ? 0.5 : 0.42));
  strings.castShadow = true;
  group.add(strings);

  /* Hammers */

  const parts = hammerParts();
  // Each stands a hammer's length out from its string.
  for (const n of hammers) n[n.side > 0 ? "x" : "z"] += 9.4 * n.big;
  const pieces = [[parts.felt, mat.felt], [parts.core, mat.arm], [parts.tail, mat.arm], [parts.shank, mat.shank]]
    .map(([shape, material]) => world.instanced(shape, material, hammers.length));
  // The low ones are darker, to show through the haze.
  const plain = new Color("#ffffff"), shade = new Color("#a89c8c");
  pieces.forEach((mesh) => hammers.forEach((n, i) => mesh.setColorAt(i, n.far ? shade : plain)));
  const UP = new Vector3(0, 1, 0), lean = new Quaternion(), one = new Vector3(1, 1, 1);
  // Turned to face the string, then leaned back by `back` and lowered by `low`.
  const setHammer = (n, i, back, low, gone) => {
    tip.setFromAxisAngle(UP, n.side > 0 ? Math.PI : Math.PI / 2).multiply(lean.setFromAxisAngle(Z, back));
    m.compose(at.set(n.x, n.y - SHANK * n.big - low, n.z), tip, one.setScalar(gone ? 0 : n.big));
    pieces.forEach((mesh) => mesh.setMatrixAt(i, m));
  };
  group.add(...pieces);

  /* Splinters of each gem taken stay on the path */

  mat.fleck = new MeshLambertMaterial({ color: "#f4ee52", emissive: "#55521a" });
  const { gems } = level;
  const flecks = world.instanced(new CylinderGeometry(1, 1, 1, 3), mat.fleck, Math.max(1, gems.length * FLECKS));
  const chance = mulberry32(5);
  const bits = gems.flatMap((g) => Array.from({ length: FLECKS }, () => ({
    x: g.x + (chance() - 0.5) * 3, z: g.z + (chance() - 0.5) * 3, y: g.y + 0.03, g,
    size: 0.07 + chance() * 0.11, turn: chance() * 6.3, air: 0.35 + chance() * 0.5,
  })));
  const still = bits.map(() => false);
  // They fly out from the gem, then lie still.
  const scatter = (beat, taken) => {
    let moved = false;
    bits.forEach((b, i) => {
      const gem = Math.floor(i / FLECKS);
      const t = !taken || taken.has(gem) ? (beat - b.g.beat) / b.air : -1;
      if (still[i] && t >= 1) return;
      still[i] = t >= 1;
      const k = clamp01(t), size = t < 0 ? 0 : b.size;
      world.place(flecks, i, b.g.x + (b.x - b.g.x) * k, b.y + (1 - k) * (0.85 + 5 * k), b.g.z + (b.z - b.g.z) * k,
        size, size * 0.3, size * 1.6, b.turn + (1 - k) * 9);
      moved = true;
    });
    if (moved) flecks.instanceMatrix.needsUpdate = true;
  };
  scatter(-1);
  group.add(flecks);

  const lidColour = new Color();
  return {
    group,
    update(beat, colours, dt, view) {
      scatter(beat, view?.gemsTaken);
      const since = Math.max(0, beat - FIRST - 60.5);
      lid.visible = since < 4;
      strings.visible = beat > FIRST + 61.2;
      now.value.set(beat, world.calm ? 0.3 : 1, 0);
      lid.position.y = lidY + 3.4 * since * since;
      lidColour.copy(colours.path);
      mat.wood.color.copy(lidColour);
      mat.lid.color.copy(lidColour);
      let moved = false;
      for (const key of struck.keys()) {
        const much = down(key, beat);
        if (much === (was.get(key) ?? 0)) continue;
        was.set(key, much);
        press(key, much);
        whites.instanceMatrix.needsUpdate = true;
      }
      hammers.forEach((n, i) => {
        const t = beat - n.beat;
        const much = n.far ? farAway(t) : away(t);
        const back = n.far ? 0.5 * (1 - farSwung(t)) : REST * (1 - swung(t));
        const low = much * (n.far ? SINK : 22), key = back + low;
        if (key === n.lean) return;
        n.lean = key;
        setHammer(n, i, back, low, much > 0.995);
        moved = true;
      });
      if (moved) pieces.forEach((mesh) => { mesh.instanceMatrix.needsUpdate = true; });
    },
    // How far a sign lying on a key goes down with it.
    dip(spot, beat) {
      let far = 0;
      for (const key of struck.keys()) {
        const k = keys[key];
        if (spot.x < k.x0 || spot.x > k.x1 || spot.z < k.z0 || spot.z > k.z1 || Math.abs(spot.y - k.top) > 1) continue;
        const along = k.dir === 0 ? spot.z - k.z0 : spot.x - k.x0;
        far = Math.max(far, down(key, beat) * PRESS * (1 - along / HINGE));
      }
      return far;
    },
    dispose() {
      Object.values(mat).forEach((m) => m.dispose());
    },
  };
}
