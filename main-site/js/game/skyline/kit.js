// What every section of Skyline builds with. Beats are the level's own.

import { Color, Euler, Group, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from "../../../vendor/three.min.js";
import { mulberry32 } from "../level.js";
import { around, pieces, Sculpt, shrink } from "../sculpt.js";
import { area, clip } from "../ground.js";
import { liveMaterial, Living, TWIN } from "./live.js";
import { geometry, loadModels } from "./models.js";

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const smooth = (v) => v * v * (3 - 2 * v);
export const ease = (t, a, b) => smooth(clamp01((t - a) / (b - a)));
// Yaw that points a model along (vx, vz), for noses built along +x
export const heading = (vx, vz) => Math.atan2(-vz, vx);
// A slow swing between -1 and 1, once every `beats`
export const swing = (b, beats, off = 0) => calm ? 0 : Math.sin((b / beats + off) * Math.PI * 2);
// Reduced motion keeps everything still
let calm = false;
export const setCalm = (v) => { calm = v; };
// A little past the end and back
export const back = (t) => { const c = clamp01(t) - 1; return 1 + 2.7 * c * c * c + 1.7 * c * c; };
// 1 on the beat, gone before the next
export const thump = (b, every = 1) => calm ? 0 : Math.pow(1 - ((((b / every) % 1) + 1) % 1), 3);
export const R = Math.SQRT1_2;
// How far below its place a mover still is, coming up over three beats from `at`
export const sunk = (b, at, deep, over = 3) => deep * (1 - ease(b, at, at + over));
// Beats from a fly-past, in units flown: far out of view until it is nearly due
export const flown = (d, pace) => d * pace + Math.sign(d) * Math.max(0, Math.abs(d) - 6) ** 2 * 4;

const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, "YXZ"), at = new Vector3(), size = new Vector3();

// Puts instance `i` somewhere. A size of 0 hides it.
export function set(mesh, i, x, y, z, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) {
  mesh.setMatrixAt(i, m4.compose(at.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), size.set(sx, sy, sz)));
}

// A quad on a wall that faces the camera: the -z side ("z") or the -x side ("x")
export function face(s, way, depth, u0, u1, y0, y1, colour, top = colour) {
  if (way === "z") s.quad([u1, y0, depth], [u0, y0, depth], [u0, y1, depth], [u1, y1, depth], colour, top);
  else s.quad([depth, y0, u0], [depth, y0, u1], [depth, y1, u1], [depth, y1, u0], colour, top);
}

const kept = new Map();
export function color(hex) {
  if (!kept.has(hex)) kept.set(hex, new Color(hex));
  return kept.get(hex);
}
// What a shower's `put` fills in for each bit
const bit = { x: 0, y: 0, z: 0, ry: 0, sx: 1, sy: 1, sz: 1, rx: 0, rz: 0 };

// The outward sides of a convex outline, and how far it reaches along a direction
const edges = (poly) => {
  const way = Math.sign(area(poly));
  return poly.map((a, i) => {
    const b = poly[(i + 1) % poly.length], len = (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) * way;
    return [(b[1] - a[1]) / len, (a[0] - b[0]) / len];
  });
};
const reach = (poly, nx, nz) => Math.max(...poly.map(([x, z]) => x * nx + z * nz));
// The space between two outlines, less than nothing where they overlap
const apart = (a, b) => {
  const side = (p, q) => Math.max(...edges(p).map(([nx, nz]) => -reach(q, -nx, -nz) - reach(p, nx, nz)));
  return Math.max(side(a, b), side(b, a));
};

export function makeKit(world, stage, salt) {
  const { level } = world;
  const rand = mulberry32(level.def.seed + salt);
  const pick = (a, b) => a + rand() * (b - a);
  const any = (list) => list[Math.floor(rand() * list.length)];
  const { spot, centre, beside } = around(level, 0);
  const { group, solid, flat, owned, parts, movers } = stage;
  const basic = (o) => {
    const m = new MeshBasicMaterial(o);
    owned.push(m);
    return m;
  };

  // Meshes drawn only between two beats
  const add = (from, to, ...meshes) => {
    meshes.forEach((m) => group.add(m));
    parts.push({ from, to, meshes });
    return meshes[0];
  };
  const part = (from, to, draw, { shadow = true, mat = stage.live.mat } = {}) => {
    const s = new Living();
    draw(s);
    if (!s.pos.length) return;
    const mesh = s.mesh(mat, shadow);
    if (mat === stage.live.mat) mesh.customDepthMaterial = stage.live.depth;
    add(from, to, mesh);
  };
  // Another material whose pieces move with the rest
  const living = (o) => {
    const { mat, depth } = liveMaterial(world.haze, o, stage.live.uniforms);
    owned.push(mat, depth);
    return mat;
  };
  // How a piece of path comes into place, for stonework that has to come with it
  const twin = (t) => {
    const r = level.def.rise?.find((q) => t.beat >= q.from && t.beat < q.to);
    return !r || r.roll ? { kind: 0 } : { kind: TWIN, when: t.beat - r.ahead, over: r.over, amt: r.depth };
  };
  // A flat top that can hold the line, between two beats
  const solidTop = (pts, top, from, to, bottom = -34) => stage.tops.push({ pts, top, from, to, bottom });
  const square = (x, z, w, d = w) => [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
  // The ground plan. Everything that stands takes a plot, so nothing is built into anything else.
  const { plots } = stage;
  // A block turned to face the line: `wide` across the way ahead, `deep` along it
  const facing = (x, z, wide, deep) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [x + ((a * wide + b * deep) / 2) * R, z + ((-a * wide + b * deep) / 2) * R]);
  const claim = (poly, gap = 1) => {
    if (plots.some((q) => apart(q, poly) < gap)) return false;
    plots.push(poly);
    return true;
  };
  // What is left of an outline once it keeps clear of every plot
  const carve = (poly, gap) => {
    for (const q of plots) {
      if (poly.length < 3) break;
      if (apart(q, poly) >= gap) continue;
      const cuts = edges(q).map(([nx, nz]) => clip(poly, -nx, -nz, -(reach(q, nx, nz) + gap)));
      poly = cuts.reduce((a, b) => (b.length > 2 && (a.length < 3 || Math.abs(area(b)) > Math.abs(area(a))) ? b : a), []);
    }
    return poly;
  };
  const later = (build) => stage.later.push(build);
  // Bits thrown about by things that happen at a beat. `events` are { at, ... }; each
  // throws `n` bits which `put(event, j, beats since, bit)` places for `life` beats.
  const shower = (from, to, { events, n, life, live = 3, draw, mat = flat, colour, put }) => {
    events.sort((a, b) => a.at - b.at);
    const mesh = many(from, to, draw, n * live, { mat });
    if (colour) for (let i = 0; i < n * live; i++) mesh.setColorAt(i, color("#ffffff"));
    move(from, to, (b) => {
      let used = 0;
      for (const ev of events) {
        const t = b - ev.at;
        if (calm || t < 0) continue;
        if (t >= (ev.life ?? life) || used + n > n * live) continue;
        for (let j = 0; j < n; j++) {
          bit.x = bit.y = bit.z = bit.ry = bit.rx = bit.rz = 0;
          bit.sx = bit.sy = bit.sz = 1;
          put(ev, j, t, bit);
          set(mesh, used, bit.x, bit.y, bit.z, bit.ry, bit.sx, bit.sy, bit.sz, bit.rx, bit.rz);
          if (colour) mesh.setColorAt(used, color(colour(ev, j)));
          used++;
        }
      }
      mesh.count = used;
      mesh.instanceMatrix.needsUpdate = true;
      if (colour) mesh.instanceColor.needsUpdate = true;
    });
    return mesh;
  };
  const move = (from, to, fn) => movers.push({ from, to, move: fn });
  // A loose mesh of its own at a place, for things that move
  const loose = (from, to, x, y, z, draw, { shadow = true, mat = solid } = {}) => {
    const s = new Sculpt();
    draw(s);
    const mesh = s.mesh(mat, shadow);
    mesh.position.set(x, y, z);
    return add(from, to, mesh);
  };
  // Many copies of one shape
  const many = (from, to, draw, count, { shadow = false, mat = solid } = {}) => {
    const s = new Sculpt();
    draw(s);
    const mesh = world.instanced(s.geometry(), mat, Math.max(1, count));
    mesh.castShadow = shadow;
    return add(from, to, mesh);
  };
  // A loaded model in a group of its own, which can be moved before the file arrives
  const model = (from, to, name, x, y, z, ry = 0, s = 1, shadow = true) => {
    const holder = new Group();
    holder.position.set(x, y, z);
    holder.rotation.y = ry;
    holder.scale.setScalar(s);
    add(from, to, holder);
    world.late.push(loadModels().then((models) => {
      if (stage.gone || !models.has(name)) return;
      const mesh = new Mesh(geometry(models.get(name)), solid);
      mesh.castShadow = mesh.receiveShadow = shadow;
      holder.add(mesh);
    }));
    return holder;
  };

  // Path tiles that start between two beats
  const tiles = (from, to) => level.tiles.filter((t) => t.beat >= from && t.beat < to && t.beat < level.pyramid.beat);
  const free = (x, z, r) => level.tiles.every((t) => x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r)
    && level.segments.every((s) => s.gaps.every(([a, b]) => {
      const [dx, dz] = s.dir === 0 ? [1, 0] : [0, 1];
      const m = (a + b) / 2;
      return Math.hypot(x - s.x - dx * m, z - s.z - dz * m) > (b - a) / 2 + r;
    }));
  // Whether something this wide, its top at `top`, would stand between the camera and the line
  const hides = (x, z, wide, top, from, to) => {
    for (let b = Math.max(0, from); b < Math.min(to, level.beats); b += 0.5) {
      const p = spot(b), r = world.rig(b);
      const tall = top - p.y;
      if (tall < 0.2) continue;
      const yaw = (r.yaw * Math.PI) / 180, pitch = (r.pitch * Math.PI) / 180;
      const cx = -Math.sin(yaw) * Math.cos(pitch) * r.dist, cz = -Math.cos(yaw) * Math.cos(pitch) * r.dist;
      for (let k = 0.04; k < 1.05; k += 0.06) {
        if (Math.sin(pitch) * r.dist * k < tall && Math.hypot(p.x + cx * k - x, p.z + cz * k - z) < wide + 1) return true;
      }
    }
    return false;
  };
  // Height of the path at a beat, jumps and all
  const height = (b) => {
    const seg = level.segments.findLast((s) => s.beat <= b) ?? level.segments[0];
    return seg.heightAt((b - seg.beat) * level.upb);
  };
  const split = (from, to, o) => pieces(level, { first: 0, from, to, rand, size: 9, reach: 30, gap: 1, ...o })
    .filter((c) => c.beat >= from && c.beat < to)
    .flatMap((c) => {
      const poly = carve(c.poly, o.gap);
      // Too thin to be a building
      if (poly.length < 3 || shrink(poly, 1.2).length < 3) return [];
      plots.push(poly);
      const mid = [0, 1].map((k) => poly.reduce((t, p) => t + p[k], 0) / poly.length);
      return [{ ...c, poly, x: mid[0], z: mid[1], size: Math.abs(area(poly)) }];
    });

  return { world, level, rand, pick, any, spot, centre, beside, group, solid, flat, owned, basic, add, part, move, loose, many, model, shower, twin, living, tiles, free, hides, height, split, solidTop, square, facing, claim, plots, later };
}
