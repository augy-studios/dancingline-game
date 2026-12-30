// What the line stands on or bumps into, when it belongs to a scenery piece a player changed. No three.js.
// A change says which with `holds` (names from nameOf) and where the piece rests with `home`: [x, y, z, half its height].

import { area, hull } from "../game/ground.js";
import { gated, poseAt } from "./moves.js";

const DEG = Math.PI / 180;
const GONE = 0.04; // smaller than this holds nothing
const FREE = 1.5; // lifted this far, something that stood on the ground no longer blocks it

// Named by its place, so the name lasts as long as the piece it belongs to.
export function nameOf(kind, pts, top) {
  let h = 2166136261;
  for (const n of [...pts.flat(), top]) h = Math.imul(h ^ Math.round(n * 20), 16777619);
  return kind + (h >>> 0).toString(36);
}

// Turned like the game's things: about y last, x before it and z first.
function turning([x, y, z], [sx, sy, sz]) {
  const a = Math.cos(x * DEG), b = Math.sin(x * DEG), c = Math.cos(y * DEG), d = Math.sin(y * DEG), e = Math.cos(z * DEG), f = Math.sin(z * DEG);
  return [
    (c * e + d * f * b) * sx, (d * e * b - c * f) * sy, a * d * sz,
    a * f * sx, a * e * sy, -b * sz,
    (c * b * f - d * e) * sx, (d * f + c * e * b) * sy, a * c * sz,
  ];
}
const times = (m, x, y, z) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];

const still = { at: [0, 0, 0], turn: [0, 0, 0], size: [1, 1, 1] };
const upright = (t) => Math.abs(((t[0] % 360) + 360 + 1) % 360) < 2 && Math.abs(((t[2] % 360) + 360 + 1) % 360) < 2;

// How a change and its moves carry a point at a beat, or null when the piece is gone.
function carrier(change, moves, beat) {
  if (change.gone) return null;
  const { home } = change;
  const move = moves.length ? poseAt({ id: change.key, ...still }, moves, beat) : still;
  if (Math.min(...change.size.map((n, i) => n * move.size[i])) < GONE) return null;
  const own = turning(change.turn, change.size), more = turning(move.turn, move.size);
  const mid = [0, 1, 2].map((i) => home[i] + change.at[i]);
  const foot = mid[1] - home[3] * change.size[1];
  return {
    level: upright(change.turn) && upright(move.turn),
    turn: (change.turn[1] + move.turn[1]) * DEG,
    grow: Math.sqrt(change.size[0] * change.size[2] * move.size[0] * move.size[2]),
    by: [0, 1, 2].map((i) => change.at[i] + move.at[i]),
    carry(x, y, z) {
      const p = times(own, x - home[0], y - home[1], z - home[2]);
      const q = times(more, p[0], p[1] + mid[1] - foot, p[2]);
      return [q[0] + mid[0] + move.at[0], q[1] + foot + move.at[1], q[2] + mid[2] + move.at[2]];
    },
  };
}

function edged(shape) {
  const xs = shape.pts.map((p) => p[0]), zs = shape.pts.map((p) => p[1]);
  shape.x0 = Math.min(...xs);
  shape.x1 = Math.max(...xs);
  shape.z0 = Math.min(...zs);
  shape.z1 = Math.max(...zs);
  return shape;
}

// A flat top with sides, carried along. One that leans becomes the outline it covers.
function moved(shape, how) {
  const { pts, top, bottom } = shape;
  const low = Number.isFinite(bottom) ? bottom : top - 3;
  const upper = pts.map(([x, z]) => how.carry(x, top, z));
  if (how.level) {
    return edged({ ...shape, pts: upper.map((p) => [p[0], p[2]]), top: upper[0][1], bottom: how.carry(pts[0][0], low, pts[0][1])[1] });
  }
  const all = [...upper, ...pts.map(([x, z]) => how.carry(x, low, z))], ys = all.map((p) => p[1]);
  return edged({ ...shape, pts: hull(all.map((p) => [p[0], p[2]])), top: Math.max(...ys), bottom: Math.min(...ys) });
}

// name -> { change, moves } for a level a player remade, or null when nothing solid was changed
function heldBy(def) {
  const { pieces, moves } = def.made ?? {};
  let held = null;
  for (const change of pieces ?? []) {
    if (!change.home || !change.holds?.length) continue;
    const its = change.gone ? [] : (moves ?? []).filter((m) => m.who.includes(change.key));
    held ??= new Map();
    for (const name of change.holds) if (!held.has(name)) held.set(name, { change, moves: its });
  }
  return held;
}

// The list with changed ones put in their new place. One that moves has `now(beat)`, which gives its shape or null.
function follow(list, held, shapeOf, back) {
  const out = [];
  for (const it of list) {
    const shape = shapeOf(it), by = held.get(shape.name);
    if (!by) {
      out.push(it);
      continue;
    }
    const at = (beat, air) => {
      const how = carrier(by.change, gated(by.moves, air), beat);
      return how && back(it, moved(shape, how));
    };
    if (!by.moves.length) {
      const there = at(0);
      if (there) out.push(there);
      continue;
    }
    let beat = null, seen, shown = null;
    out.push({ from: it.from, to: it.to, now(b, air) {
      if (b !== beat || air !== seen) shown = at(beat = b, seen = air);
      return shown;
    } });
  }
  return out;
}

export function groundsNow(def, grounds) {
  const held = grounds.length ? heldBy(def) : null;
  return held ? follow(grounds, held, (g) => ({ ...g, name: nameOf("g", g.pts, g.top) }), (g, shape) => shape) : grounds;
}

export function solidsNow(def, solids) {
  const held = solids.length ? heldBy(def) : null;
  if (!held) return solids;
  const out = follow(solids, held, (s) => ({ pts: s.poly, top: s.top, bottom: 0, name: nameOf("s", s.poly, s.top) }), (s, shape) => {
    // These stop the line at any height, so one that hangs in the air or has sunk isn't kept.
    if (shape.bottom > FREE || shape.top < 0.05) return null;
    return { ...s, poly: shape.pts, top: shape.top, way: Math.sign(area(shape.pts)), x0: shape.x0, x1: shape.x1, z0: shape.z0, z1: shape.z1 };
  });
  if (solids.cars) {
    out.cars = solids.cars.map((car, i) => {
      const by = held.get(`c${i}`);
      return by ? { ...car, held: (beat, air) => carrier(by.change, gated(by.moves, air), beat) } : car;
    });
  }
  return out;
}

// A point as a changed car would find it before the change, with the car's middle at (cx, cz). Null when the car is gone.
export function beforeCar(how, x, z, cx, cz) {
  if (!how || how.by[1] > FREE || how.by[1] < -FREE) return null;
  const dx = (x - cx - how.by[0]) / how.grow, dz = (z - cz - how.by[2]) / how.grow, c = Math.cos(how.turn), s = Math.sin(how.turn);
  return [cx + dx * c - dz * s, cz + dx * s + dz * c];
}
