// What every section of Skyline builds with. Beats are the level's own.

import { Euler, Group, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from "../../../vendor/three.min.js";
import { mulberry32 } from "../level.js";
import { around, pieces, Sculpt } from "../sculpt.js";
import { geometry, loadModels } from "./models.js";

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const smooth = (v) => v * v * (3 - 2 * v);
export const ease = (t, a, b) => smooth(clamp01((t - a) / (b - a)));
// 1 on the beat, gone before the next
export const thump = (b, every = 1) => Math.pow(1 - ((((b / every) % 1) + 1) % 1), 3);
export const R = Math.SQRT1_2;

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
  const part = (from, to, draw, { shadow = true, mat = solid } = {}) => {
    const s = new Sculpt();
    draw(s);
    if (s.pos.length) add(from, to, s.mesh(mat, shadow));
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
    loadModels().then((models) => {
      if (stage.gone || !models.has(name)) return;
      const mesh = new Mesh(geometry(models.get(name)), solid);
      mesh.castShadow = mesh.receiveShadow = shadow;
      holder.add(mesh);
    });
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
    .filter((c) => c.beat >= from && c.beat < to);

  return { world, level, rand, pick, any, spot, centre, beside, group, solid, flat, owned, basic, add, part, move, loose, many, model, tiles, free, hides, height, split };
}
