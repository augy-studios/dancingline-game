// What every section of The Journey and The Indian Journey builds with. Beats count from the first corner.

import { CanvasTexture, Euler, Matrix4, MeshBasicMaterial, Quaternion, SRGBColorSpace, Vector3 } from "../../../vendor/three.min.js";
import { mulberry32 } from "../level.js";
import { around, pieces, Sculpt } from "../sculpt.js";

export const FIRST = 11.6325;
export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const smooth = (v) => v * v * (3 - 2 * v);
export const ease = (t, a, b) => smooth(clamp01((t - a) / (b - a)));

export function glow(colour, middle = "#ffffff") {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fill.addColorStop(0, middle);
  fill.addColorStop(0.18, colour);
  fill.addColorStop(0.5, `${colour}66`);
  fill.addColorStop(1, `${colour}00`);
  g.fillStyle = fill;
  g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// How high above its place the last island still hangs: it comes down from the sky.
export const hanging = (b) => {
  const left = Math.max(0, 265.8 - b);
  return 4.7 * (left < 3 ? (left * left) / 6 : left - 1.5);
};

// `salt` gives each section its own run of chance, so one never changes another.
export function makeKit(world, stage, salt, first = FIRST) {
  const { level } = world;
  const rand = mulberry32(level.def.seed + salt);
  const pick = (a, b) => a + rand() * (b - a);
  const any = (list) => list[Math.floor(rand() * list.length)];
  const { spot, centre, beside } = around(level, first);
  const { group, solid, flat, owned, parts, movers } = stage;
  const basic = (o) => {
    const m = new MeshBasicMaterial(o);
    owned.push(m);
    return m;
  };

  // Parts of the level, each drawn only around its own beats.
  const part = (from, to, draw, { shadow = true } = {}) => {
    const s = new Sculpt();
    const extra = draw(s) ?? [];
    const meshes = [...(s.pos.length ? [s.mesh(solid, shadow)] : []), ...extra];
    meshes.forEach((m) => group.add(m));
    parts.push({ from, to, meshes });
  };
  // The end beats also catch everything beyond them, so those pieces are dropped.
  const cut = (from, to, o) => pieces(level, { first, from, to, size: 9, reach: 26, gap: 0.6, rand, ...o })
    .filter((c) => c.beat > from && c.beat < to);
  // The solid shapes the rules know about
  const of = (kind) => level.solids.filter((s) => s.kind === kind);
  // A boulder that fits where a piece of ground was cut
  const boulder = (s, c, tall, y, colour, low, wide = 1) => {
    const w = Math.sqrt(c.size) * wide;
    s.at({ x: c.x, y, z: c.z, ry: rand() * 6 }, () => s.rock(rand, w * pick(1, 1.25), tall * 2, w * pick(0.9, 1.1), colour, { low, rough: 0.34 }));
  };
  // Whether something this wide and tall would stand between the camera and the line
  const hides = (x, z, wide, tall, from, to) => {
    for (let b = from; b < to; b += 0.5) {
      const p = spot(b), r = world.rig(b + first);
      const yaw = (r.yaw * Math.PI) / 180, pitch = (r.pitch * Math.PI) / 180;
      const cx = -Math.sin(yaw) * Math.cos(pitch) * r.dist, cz = -Math.cos(yaw) * Math.cos(pitch) * r.dist;
      for (let k = 0.1; k < 1.05; k += 0.1) {
        if (Math.sin(pitch) * r.dist * k < tall && Math.hypot(p.x + cx * k - x, p.z + cz * k - z) < wide) return true;
      }
    }
    return false;
  };
  const move = (from, to, fn) => movers.push({ from, to, move: fn });
  const on = (beat) => {
    const p = spot(beat);
    return { ...p, ry: p.dir === 0 ? 0 : -Math.PI / 2 };
  };
  const loose = (s, x, y, z, ry = 0) => {
    const mesh = s.mesh(solid);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    return mesh;
  };

  const bob = (mesh, from, to, y, phase, far = 1) => move(from, to, (b, t) => {
    mesh.position.y = y + Math.sin(t * 0.9 + phase) * 0.22 * far;
    mesh.rotation.x = Math.sin(t * 0.7 + phase) * 0.035 * far;
    mesh.rotation.z = Math.cos(t * 0.55 + phase) * 0.025 * far;
  });
  // Bits that stay around the line and wrap
  const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), at = new Vector3(), size = new Vector3();
  const wrap = (v, w) => ((((v + w / 2) % w) + w) % w) - w / 2;
  const cloud = (from, to, geo, mat, count, box, put) => {
    const mesh = world.instanced(geo, mat, count);
    const bits = Array.from({ length: count }, (_, i) => ({ x: pick(0, box[0]), y: pick(0, box[1]), z: pick(0, box[2]), k: rand(), i }));
    group.add(mesh);
    parts.push({ from, to, meshes: [mesh] });
    move(from, to, (b, t) => {
      const f = world.focus;
      for (const d of bits) {
        const p = put(d, t, b);
        at.set(f.x + wrap(d.x + p.dx - f.x, box[0]), f.y - 3 + ((((d.y + p.dy) % box[1]) + box[1]) % box[1]), f.z + wrap(d.z + p.dz - f.z, box[2]));
        m4.compose(at, q.setFromEuler(e.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)), size.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1));
        mesh.setMatrixAt(d.i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
    return mesh;
  };

  // The beat the line draws level with a spot, going up the screen
  let way;
  const reach = (x, z) => {
    way ??= Array.from({ length: 1200 }, (_, i) => {
      const p = spot(i / 4 - 11);
      return [i / 4 - 11, (p.x + p.z) * Math.SQRT1_2];
    });
    const far = (x + z) * Math.SQRT1_2;
    return (way.find((w) => w[1] >= far) ?? way[way.length - 1])[0];
  };

  // Pieces of one mesh that rise into place and may sink away: [start, end, come, rise, go, drop, beats]
  const rising = (mesh, list, from, to) => {
    const at = mesh.geometry.attributes.position, base = at.array.slice(), was = list.map(() => "");
    mesh.geometry.computeBoundingSphere();
    move(from, to, (b) => {
      list.forEach(([a, z, come, rise, go = Infinity, drop = 0, dur = 2], n) => {
        const down = (1 - ease(b, come, come + dur)) * rise + (go < Infinity ? ease(b, go, go + dur) * drop : 0);
        const now = down.toFixed(2);
        if (now === was[n]) return;
        was[n] = now;
        for (let i = a + 1; i < z; i += 3) at.array[i] = base[i] - down;
        at.needsUpdate = true;
      });
    });
  };
  // Draws one piece and notes where it lies in the shape, for `rising`
  const piece = (s, list, draw, ...how) => {
    const a = s.pos.length;
    draw();
    list.push([a, s.pos.length, ...how]);
  };

  return { reach, rising, piece, world, level, rand, pick, any, spot, centre, beside, group, solid, flat, owned, basic, part, parts, cut, of, boulder, hides, move, on, loose, bob, cloud };
}
