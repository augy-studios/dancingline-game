// Models and crowds for the festival in the city. Places are (a, t): a is screen left, t is up the street.
// Each model is built facing +z, which `put` turns up the street.

import {
  Color, Euler, Matrix4, OctahedronGeometry, PlaneGeometry, Quaternion, Vector3,
} from "../../../vendor/three.min.js";
import { Sculpt } from "../sculpt.js";
import { drift } from "./festival-plan.js";

const R = Math.SQRT1_2, TAU = Math.PI * 2;
export const P = (a, t, y = 0) => [(a + drift(t) + t) * R, y, (t - a - drift(t)) * R];
export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const smooth = (v) => v * v * (3 - 2 * v);
export const ease = (beat, from, to) => smooth(clamp01((beat - from) / (to - from)));
// Past the mark and back, for things that open with a spring
export const spring = (beat, from, long) => {
  const k = clamp01((beat - from) / long) - 1;
  return 1 + 2.4 * k * k * k + 1.4 * k * k;
};
export const BRIGHT = ["#e23c8a", "#ffae2b", "#27c4b8", "#57a85a", "#d8486a", "#8a5cc8"];

const m4 = new Matrix4(), local = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, "YXZ");
const at = new Vector3(), size = new Vector3(), tint = new Color();
// A place in the world, for things built along the street
export function stand(out, a, t, y, turn = 0, sx = 1, sy = sx, sz = sx) {
  return out.compose(at.set(...P(a, t, y)), q.setFromEuler(e.set(0, Math.PI / 4 + turn, 0)), size.set(sx, sy, sz));
}
// A part hung on a parent: its joint at (x, y, z), turned about the joint
export function joint(out, parent, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  local.compose(at.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), size.set(sx, sy, sz));
  return out.multiplyMatrices(parent, local);
}

// Many copies of one shape, set one by one
export function crowd(kit, add, geo, mat, count, { shadow = true, colours } = {}) {
  const mesh = kit.world.instanced(geo, mat, count);
  mesh.castShadow = shadow;
  mesh.receiveShadow = false;
  if (colours) for (let i = 0; i < count; i++) mesh.setColorAt(i, tint.set(colours(i)));
  add(mesh);
  return mesh;
}
export const colour = (mesh, i, c) => mesh.setColorAt(i, tint.set(c));
export const blend = (mesh, i, c, d, k) => mesh.setColorAt(i, tint.set(c).lerp(new Color(d), k));

// A block by its spans, in a model's own space
export const block = (s, x0, x1, y0, y1, z0, z1, cap, side = cap, low = side) =>
  s.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, { cap, high: side, low });
// An upright round column, narrowing or widening upward
const column = (s, x, y0, y1, z, r, c, top = c, grow = 1, n = 7) =>
  s.prism(Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * TAU) * r, z + Math.sin((i / n) * TAU) * r]), y0, y1, { cap: top, high: c, low: c, grow });
// A rounded lump
const ball = (s, x, y, z, w, h, d, c, low = c, rows = 3, n = 8) => {
  const p = (i, j) => {
    const u = (i / n) * TAU, v = (j / rows - 0.5) * Math.PI;
    return [x + Math.cos(u) * Math.cos(v) * w / 2, y + Math.sin(v) * h / 2, z + Math.sin(u) * Math.cos(v) * d / 2];
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < n; i++) {
      const a = p(i, j), b = p(i + 1, j), cc = p(i + 1, j + 1), dd = p(i, j + 1);
      const col = j === 0 ? low : c;
      if (j > 0) s.tri(a, b, cc, col);
      else s.tri(a, b, cc, low, low, c);
      if (j < rows - 1) s.tri(a, cc, dd, col);
    }
  }
};
const geo = (draw) => {
  const s = new Sculpt();
  draw(s);
  return s.geometry();
};

/* People: standing about, waving, drumming and dancing */

const person = {
  body: () => geo((s) => {
    column(s, 0, 0.9, 2.2, 0, 0.55, "#ffffff", "#ffffff", 0.7, 6);
    block(s, -0.42, 0.42, 1.86, 2.02, -0.42, 0.42, "#ffd27a");
  }),
  head: () => geo((s) => {
    ball(s, 0, 2.62, 0, 0.72, 0.76, 0.72, "#c68a68", "#b07858", 3, 6);
    ball(s, 0, 2.95, -0.04, 0.82, 0.42, 0.82, "#ffffff", "#ffffff", 2, 6);
    for (const x of [-0.14, 0.14]) block(s, x - 0.05, x + 0.05, 2.62, 2.72, 0.32, 0.37, "#2a1c28");
  }),
  leg: () => geo((s) => {
    block(s, -0.14, 0.14, -0.92, 0, -0.14, 0.14, "#5a3a5c");
    block(s, -0.15, 0.15, -0.92, -0.76, -0.14, 0.3, "#3a2438");
  }),
  arm: () => geo((s) => {
    block(s, -0.11, 0.11, -0.72, 0.05, -0.11, 0.11, "#ffffff");
    block(s, -0.1, 0.1, -0.98, -0.72, -0.1, 0.1, "#dba888");
  }),
  drum: () => geo((s) => {
    s.at({ y: 1.4, z: 0.75, rx: -0.3 }, () => {
      column(s, 0, -0.35, 0.35, 0, 0.55, "#c8503c", "#f6e8c8", 1, 8);
      for (const y of [-0.36, 0.24]) column(s, 0, y, y + 0.14, 0, 0.6, "#ffae2b", "#f6e8c8", 1, 8);
    });
  }),
};

// `list` is of { a, t, y, turn, role, beat (comes in), ride(beat) } in that order of things
export function people(kit, add, mat, list) {
  const n = list.length;
  const clothes = (i) => list[i].colour ?? BRIGHT[(i * 5) % BRIGHT.length];
  const body = crowd(kit, add, person.body(), mat, n, { colours: clothes });
  const head = crowd(kit, add, person.head(), mat, n, { shadow: false });
  const legs = crowd(kit, add, person.leg(), mat, n * 2, { shadow: false });
  const arms = crowd(kit, add, person.arm(), mat, n * 2, { shadow: false, colours: (i) => clothes(i >> 1) });
  const drummers = list.filter((p) => p.role === "drum");
  const drums = drummers.length ? crowd(kit, add, person.drum(), mat, drummers.length) : null;
  const root = new Matrix4();
  return (beat) => {
    let d = 0;
    list.forEach((p, i) => {
      const shown = p.beat === undefined ? 1 : spring(beat, p.beat + (i % 4) * 0.12, 0.8);
      let y = p.y ?? 0.2, turn = p.turn ?? 0, a = p.a, t = p.t;
      if (p.ride) ({ a, t, y, turn } = p.ride(beat));
      const k = Math.max(0, shown) * (p.size ?? 1.15);
      if (p.role === "dance") turn += Math.sin((beat + i) * Math.PI * 0.5) * 0.7;
      const bob = p.role === "dance" ? Math.abs(Math.sin(beat * Math.PI)) * 0.14 : Math.abs(Math.sin((beat + i * 0.3) * Math.PI)) * 0.05;
      stand(root, a, t, y + bob * k, turn, k);
      body.setMatrixAt(i, root);
      head.setMatrixAt(i, joint(m4, root, 0, 0, 0, 0, Math.sin(beat * 1.3 + i) * 0.2, 0));
      for (const side of [-1, 1]) {
        const j = i * 2 + (side > 0 ? 1 : 0);
        const step = p.role === "dance" ? Math.max(0, Math.sin(beat * Math.PI) * side) * -0.6 : 0;
        legs.setMatrixAt(j, joint(m4, root, side * 0.22, 0.92, 0, step, 0, 0));
        let rx = Math.sin(beat * Math.PI * 0.5 + i + side) * 0.14, rz = side * 0.16;
        if (p.role === "drum") {
          // Each hand lands on its own beat, one after the other.
          const u = ((((beat + (side > 0 ? 0.5 : 0)) % 1) + 1) % 1);
          rx = -0.75 - Math.sin(Math.PI * u) ** 0.6 * 1.25;
          rz = side * 0.12;
        } else if (p.role === "wave" && side > 0) {
          rz = 2.45 + Math.sin(beat * TAU * 0.5 + i) * 0.45;
          rx = 0;
        } else if (p.role === "dance") {
          rz = side * (2.5 + Math.sin(beat * Math.PI + i) * 0.3);
          rx = -0.2;
        }
        arms.setMatrixAt(j, joint(m4, root, side * 0.55, 2.08, 0, rx, 0, rz));
      }
      if (p.role === "drum") drums.setMatrixAt(d++, root);
    });
    for (const mesh of [body, head, legs, arms]) mesh.instanceMatrix.needsUpdate = true;
    if (drums) drums.instanceMatrix.needsUpdate = true;
  };
}

/* Umbrellas that open in turn and spin, one over each dancer */

export function umbrellas(kit, add, mat, list) {
  const shade = geo((s) => {
    const n = 10;
    const rim = (i, r, y) => [Math.cos((i / n) * TAU) * r, y, Math.sin((i / n) * TAU) * r];
    for (let i = 0; i < n; i++) {
      const c = i % 2 ? "#ffffff" : "#b8b0b8";
      s.tri([0, 0.75, 0], rim(i + 1, 1.7, 0), rim(i, 1.7, 0), c);
      // a fringe round the edge
      s.tri(rim(i, 1.7, 0), rim(i + 1, 1.7, 0), rim(i + 0.5, 1.75, -0.45), "#ffe3a0");
    }
    block(s, -0.06, 0.06, -1.9, 0.95, -0.06, 0.06, "#6a4a30");
    ball(s, 0, 1, 0, 0.3, 0.3, 0.3, "#ffd27a");
  });
  const mesh = crowd(kit, add, shade, mat, list.length, { colours: (i) => BRIGHT[(i * 2 + 1) % BRIGHT.length] });
  return (beat) => {
    list.forEach((u, i) => {
      const k = spring(beat, u.open, 0.9), seen = ease(beat, u.open - 1.5, u.open - 0.6);
      const wide = (0.16 + 0.84 * Math.max(0, k)) * seen;
      const bob = Math.abs(Math.sin(beat * Math.PI)) * 0.2;
      stand(m4, u.a, u.t + 0.5, 4 + bob, (beat - u.open) * (i % 2 ? 1.5 : -1.5), wide * 0.72, (1 + Math.max(0, 1 - k) * 2) * seen * 0.9, wide * 0.72);
      mesh.setMatrixAt(i, m4);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}

/* Elephants: walking legs, swinging trunks and flapping ears */

const HIDE = "#a596b4", HIDE_LOW = "#85769a";
const elephant = {
  body: () => geo((s) => {
    ball(s, 0, 3.05, -0.1, 3.4, 3.1, 4.8, HIDE, HIDE_LOW, 4, 10);
    ball(s, 0, 3.9, 2.4, 2.3, 2.5, 2.1, HIDE, HIDE_LOW, 4, 9);
    // cloth over the back, gold hems down both sides
    block(s, -1.5, 1.5, 4.35, 4.65, -1.7, 1.3, "#e23c8a", "#c22c76");
    for (const x of [-1.78, 1.58]) {
      block(s, x, x + 0.2, 2.5, 4.4, -1.55, 1.15, "#e23c8a");
      block(s, x - 0.02, x + 0.22, 2.35, 2.6, -1.65, 1.25, "#ffd27a");
      for (let z = -1.3; z < 1.1; z += 0.7) block(s, x - 0.04, x + 0.24, 3.3, 3.65, z, z + 0.35, "#27c4b8");
    }
    // the seat with its little roof
    block(s, -1, 1, 4.65, 4.95, -1.2, 0.8, "#27c4b8");
    for (const x of [-0.9, 0.8]) for (const z of [-1.1, 0.6]) block(s, x, x + 0.1, 4.95, 6.3, z, z + 0.1, "#ffd27a");
    column(s, 0, 6.3, 6.5, -0.4, 1.05, "#ffae2b", "#ffae2b", 0.95, 8);
    column(s, 0, 6.5, 7.1, -0.4, 0.9, "#ffae2b", "#ffd27a", 0.15, 8);
    // the rider
    column(s, 0, 4.95, 5.85, -0.2, 0.42, "#57a85a", "#57a85a", 0.7, 6);
    ball(s, 0, 6.1, -0.2, 0.55, 0.55, 0.55, "#c68a68");
    // forehead plate, eyes and tusks
    s.quad([-0.6, 4.95, 3.15], [0.6, 4.95, 3.15], [0.28, 3.9, 3.52], [-0.28, 3.9, 3.52], "#ffae2b", "#e23c8a");
    for (const x of [-0.82, 0.82]) {
      block(s, x - 0.12, x + 0.12, 4.05, 4.3, 3.1, 3.28, "#2a1c28");
      s.pole([x * 0.7, 3.25, 3.1], [x * 1.05, 2.45, 4.2], 0.2, "#fff4dc", 0.06, 5);
    }
    s.pole([0, 3.8, -2.45], [0, 2.2, -2.85], 0.14, HIDE_LOW, 0.08, 4);
    ball(s, 0, 2.1, -2.86, 0.34, 0.5, 0.34, "#5a4a68");
  }),
  leg: () => geo((s) => {
    column(s, 0, -2.3, 0.2, 0, 0.52, HIDE_LOW, HIDE, 1.12, 7);
    column(s, 0, -2.0, -1.75, 0, 0.62, "#ffd27a", "#ffd27a", 1, 7);
    for (const x of [-0.3, 0, 0.3]) block(s, x - 0.1, x + 0.1, -2.3, -2.1, 0.4, 0.55, "#f4e8dc");
  }),
  ear: () => geo((s) => {
    // reaches out along x from its joint
    const ring = [[0, 0.7], [0.75, 1.05], [1.55, 0.6], [1.65, -0.35], [0.95, -1.15], [0.1, -0.7]];
    for (let i = 1; i < ring.length - 1; i++) {
      s.tri(...[ring[0], ring[i], ring[i + 1]].map(([x, y]) => [x, y, 0]), HIDE);
      s.tri(...[ring[0], ring[i], ring[i + 1]].map(([x, y]) => [x * 0.72 + 0.12, y * 0.72, 0.06]), "#d8a0b0");
    }
  }),
  trunk: () => geo((s) => column(s, 0, -0.78, 0.06, 0, 0.42, HIDE, HIDE, 1.2, 7)),
};

// `pose(beat)` gives each one { a, t, turn, gone } where gone is how far it has walked
export function elephants(kit, add, mat, list) {
  const n = list.length;
  const body = crowd(kit, add, elephant.body(), mat, n);
  const legs = crowd(kit, add, elephant.leg(), mat, n * 4);
  const ears = crowd(kit, add, elephant.ear(), mat, n * 2);
  const trunk = crowd(kit, add, elephant.trunk(), mat, n * 6);
  const root = new Matrix4(), link = new Matrix4(), next = new Matrix4();
  return (beat) => {
    list.forEach((one, i) => {
      const { a, t, turn, gone } = one.pose(beat);
      const stride = (gone / 2.2) * TAU;
      const bob = Math.abs(Math.sin(stride)) * 0.1 + Math.sin(beat * Math.PI * 0.5 + i) * 0.04;
      stand(root, a, t, 0.2 + bob, turn, one.size ?? 1);
      body.setMatrixAt(i, root);
      [[-1, 1.45, 0], [1, 1.45, Math.PI], [-1, -1.55, Math.PI * 1.5], [1, -1.55, Math.PI * 0.5]].forEach(([x, z, off], k) => {
        const swing = Math.sin(stride + off), lift = Math.max(0, Math.cos(stride + off)) * 0.3;
        legs.setMatrixAt(i * 4 + k, joint(m4, root, x * 1.05, 2.3 + lift - bob, z, -swing * 0.3, 0, 0));
      });
      for (const side of [-1, 1]) {
        const flap = 0.2 + 0.55 * (0.5 - 0.5 * Math.cos(beat * Math.PI + i));
        ears.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), joint(m4, root, side * 0.95, 4.2, 2.25, 0, side > 0 ? flap : Math.PI - flap, 0));
      }
      // The trunk hangs and sways, and lifts high to greet the line.
      const greet = one.greet === undefined ? 0 : ease(beat, one.greet - 1, one.greet) * (1 - ease(beat, one.greet + 1.5, one.greet + 3));
      joint(link, root, 0, 3.75, 3.3, -0.55 - greet * 1.1, 0, 0);
      for (let k = 0; k < 6; k++) {
        const thin = 1 - k * 0.1;
        trunk.setMatrixAt(i * 6 + k, joint(m4, link, 0, 0, 0, 0, 0, 0, thin, 1, thin));
        const curl = 0.14 - k * 0.075 - greet * 0.3;
        joint(next, link, 0, -0.7, 0, curl + Math.sin(beat * Math.PI * 0.5 + k * 0.6 + i) * 0.07, 0, Math.sin(beat * Math.PI * 0.5 + k * 0.8 + i * 2) * 0.13);
        link.copy(next);
      }
    });
    for (const mesh of [body, legs, ears, trunk]) mesh.instanceMatrix.needsUpdate = true;
  };
}

/* Floats: a bus whose sides fold down, with tiers that rise out of it and a flower that opens */

const float = {
  bus: () => geo((s) => {
    block(s, -1.55, 1.55, 0.5, 1.7, -4.2, 4.2, "#ffd27a", "#8a3c74", "#5a2850");
    for (let z = -4; z < 4; z += 1) block(s, -1.6, 1.6, 1.1, 1.45, z, z + 0.45, "#ffae2b");
    // the cab, its windows and lamps
    block(s, -1.6, 1.6, 1.7, 2.7, 2.6, 4.3, "#27c4b8");
    block(s, -1.62, 1.62, 2.7, 3.55, 2.62, 4.32, "#2c2450");
    block(s, -1.7, 1.7, 3.55, 4.0, 2.5, 4.4, "#ffae2b", "#e0902a");
    for (const x of [-1.5, 0, 1.4]) block(s, x, x + 0.14, 2.7, 3.55, 4.3, 4.38, "#27c4b8");
    for (const x of [-1.2, 0.8]) block(s, x, x + 0.4, 0.9, 1.3, 4.2, 4.34, "#fff4c0");
    block(s, -1.4, 1.4, 4.0, 4.25, 2.9, 3.9, "#e23c8a");
  }),
  // hangs on its joint and stands upright when folded; `x` is outward when opened
  flap: () => geo((s) => {
    block(s, -0.1, 0.1, 0, 1.9, -3.9, 2.5, "#e23c8a");
    for (let z = -3.7; z < 2.3; z += 1.2) {
      block(s, -0.15, 0.15, 0.35, 1.45, z, z + 0.75, "#f4ecd8");
      block(s, -0.17, 0.17, 0.75, 1.05, z + 0.22, z + 0.52, "#27c4b8");
    }
    for (let z = -3.9; z < 2.4; z += 0.8) s.tri([0, 1.9, z], [0, 1.9, z + 0.8], [0, 2.35, z + 0.4], "#ffae2b");
  }),
  tier: () => geo((s) => {
    column(s, 0, 0, 1.1, -0.9, 1.75, "#27c4b8", "#f4ecd8", 0.92, 8);
    column(s, 0, 1.1, 1.3, -0.9, 1.85, "#ffae2b", "#ffae2b", 1, 8);
    column(s, 0, 1.3, 2.3, -0.9, 1.15, "#e23c8a", "#f4ecd8", 0.9, 8);
    column(s, 0, 2.3, 2.5, -0.9, 1.25, "#ffae2b", "#ffd27a", 1, 8);
    for (let i = 0; i < 8; i++) ball(s, Math.cos(i * TAU / 8) * 1.75, 0.55, -0.9 + Math.sin(i * TAU / 8) * 1.75, 0.45, 0.45, 0.45, "#ffd27a", "#ffae2b", 2, 5);
  }),
  petal: () => geo((s) => {
    // one petal, lying outward along z
    s.tri([0, 0, 0], [-0.55, 0.2, 0.9], [0, 0.1, 2.1], "#c8c0c8", "#ffffff", "#ffffff");
    s.tri([0, 0, 0], [0, 0.1, 2.1], [0.55, 0.2, 0.9], "#c8c0c8", "#ffffff", "#ffffff");
  }),
  lamp: () => geo((s) => {
    block(s, -0.08, 0.08, 0, 1.2, -0.08, 0.08, "#ffd27a");
    ball(s, 0, 1.7, 0, 1.2, 1.4, 1.2, "#fff0b0", "#ffae2b", 3, 8);
    s.shard(0.3, 0.8, "#e23c8a");
    column(s, 0, 2.35, 2.9, 0, 0.45, "#e23c8a", "#e23c8a", 0.1, 8);
  }),
  wheel: () => geo((s) => {
    s.at({ rz: Math.PI / 2 }, () => {
      column(s, 0, -0.25, 0.25, 0, 0.7, "#2a1c30", "#2a1c30", 1, 8);
      column(s, 0, -0.3, 0.3, 0, 0.28, "#ffd27a", "#ffd27a", 1, 6);
      block(s, -0.6, 0.6, -0.32, 0.32, -0.08, 0.08, "#c8b0c0");
    });
  }),
};

// `pose(beat)` gives { a, t, turn, gone }; `open` is the beat its sides come down
export function floats(kit, add, mat, list) {
  const n = list.length;
  const bus = crowd(kit, add, float.bus(), mat, n);
  const flaps = crowd(kit, add, float.flap(), mat, n * 2);
  const tiers = crowd(kit, add, float.tier(), mat, n);
  const petals = crowd(kit, add, float.petal(), mat, n * 16, { colours: (i) => BRIGHT[(Math.floor(i / 16) + (i % 16 < 9 ? 0 : 1)) % BRIGHT.length] });
  const lamps = crowd(kit, add, float.lamp(), mat, n);
  const wheels = crowd(kit, add, float.wheel(), mat, n * 6, { shadow: false });
  const root = new Matrix4(), head = new Matrix4();
  return (beat) => {
    list.forEach((f, i) => {
      const { a, t, turn, gone } = f.pose(beat);
      stand(root, a, t, 0.2 + Math.abs(Math.sin(beat * Math.PI)) * 0.04, turn);
      bus.setMatrixAt(i, root);
      const down = spring(beat, f.open, 1);
      for (const side of [-1, 1]) {
        flaps.setMatrixAt(i * 2 + (side > 0 ? 1 : 0), joint(m4, root, side * 1.62, 1.6, 0, 0, 0, -side * down * 1.68));
      }
      const up = Math.max(0, spring(beat, f.open + 0.5, 1.2));
      joint(head, root, 0, 1.65, 0, 0, 0, 0, up > 0 ? 1 : 0, up);
      tiers.setMatrixAt(i, head);
      const bloom = ease(beat, f.open + 1.25, f.open + 2.25);
      const top = 1.65 + 2.45 * up, spin = (beat - f.open) * 0.45 * (i % 2 ? 1 : -1);
      for (let k = 0; k < 16; k++) {
        const outer = k < 9, turnAt = spin + (k / (outer ? 9 : 7)) * TAU;
        const lean = outer ? -1.35 + bloom * 1.1 + Math.sin(beat * Math.PI) * 0.05 : -1.45 + bloom * 0.6;
        petals.setMatrixAt(i * 16 + k, joint(m4, root, 0, top + (outer ? 0 : 0.15), -0.9, lean, turnAt, 0, up > 0.05 ? (outer ? 1.05 : 0.8) : 0));
      }
      lamps.setMatrixAt(i, joint(m4, root, 0, top - 0.4, -0.9, 0, spin * 2, 0, up > 0.05 ? up : 0));
      for (let k = 0; k < 6; k++) {
        wheels.setMatrixAt(i * 6 + k, joint(m4, root, (k % 2 ? 1 : -1) * 1.55, 0.55, [-3, -0.6, 3][k >> 1], gone / 0.7, 0, 0));
      }
    });
    for (const mesh of [bus, flaps, tiers, petals, lamps, wheels]) mesh.instanceMatrix.needsUpdate = true;
  };
}

/* Lanterns that light one after another, each with its halo */

export function lanterns(kit, add, mat, list, halo) {
  const paper = new OctahedronGeometry(0.55, 1);
  paper.scale(1, 1.2, 1);
  const bulbs = crowd(kit, add, paper, mat, list.length, { shadow: false, colours: () => "#8a5878" });
  const glows = crowd(kit, add, new PlaneGeometry(2.6, 2.6), halo, list.length, { shadow: false });
  const faces = new Quaternion(), where = new Vector3(), one = new Vector3();
  return (beat) => {
    faces.copy(kit.world.camera.quaternion);
    list.forEach((l, i) => {
      const lit = ease(beat, l.lit, l.lit + 0.5), pop = Math.max(0, spring(beat, l.lit, 0.8));
      const sway = Math.sin(beat * Math.PI * 0.5 + i * 0.7) * 0.16;
      stand(m4, l.a + sway, l.t, l.y, 0, 0.85 + 0.15 * pop);
      bulbs.setMatrixAt(i, m4);
      blend(bulbs, i, "#8a5878", BRIGHT_LAMPS[i % BRIGHT_LAMPS.length], lit);
      const k = pop * (1 + 0.1 * Math.sin(beat * Math.PI * 2 + i));
      glows.setMatrixAt(i, m4.compose(where.set(...P(l.a + sway, l.t, l.y)), faces, one.setScalar(k)));
    });
    bulbs.instanceMatrix.needsUpdate = glows.instanceMatrix.needsUpdate = true;
    bulbs.instanceColor.needsUpdate = true;
  };
}
const BRIGHT_LAMPS = ["#ffd27a", "#ff9ac0", "#ffd27a", "#8ff0e0"];
