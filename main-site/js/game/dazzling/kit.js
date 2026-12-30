// What every part of Dazzling builds with: places beside the path, lamps, glows and reflections.

import {
  CanvasTexture, Color, Euler, Matrix4, MeshBasicMaterial, OctahedronGeometry,
  PlaneGeometry, Quaternion, SRGBColorSpace, Vector3,
} from "../../../vendor/three.min.js";
import { around, painted, Sculpt } from "../sculpt.js";
import { mulberry32 } from "../level.js";
import { model } from "./models.js";

export const R = Math.SQRT1_2;
export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const smooth = (v) => v * v * (3 - 2 * v);
// Scenery comes up at beat `on` and goes down at `off`, each over `over` beats: 0 is away, 1 in place.
// One with `from` grows out of that point, any other rises `depth` from under the ground or water.
export const risen = (beat, r) => !r ? 1
  : smooth(clamp01((beat - (r.on ?? -1e9)) / (r.over ?? 2))) * (1 - smooth(clamp01((beat - (r.off ?? 1e9)) / (r.over ?? 2))));
export const sunk = (r, k, y) => (r && !r.from ? (1 - k) * (r.depth ?? y + 3.4) : 0);
// Where a small thing of a risen piece is.
const spot = [0, 0, 0];
function placed(r, k, x, y, z) {
  const a = r?.from;
  spot[0] = a ? a[0] + (x - a[0]) * k : x;
  spot[1] = a ? a[1] + (y - a[1]) * k : y - sunk(r, k, y);
  spot[2] = a ? a[2] + (z - a[2]) * k : z;
  return spot;
}
// When the things of one stretch come and go: each a while before the line and after it, none together.
export const come = (from, to, { lead = 10, after = 9, over = 2 } = {}) => (beat, later = 0) => ({
  on: Math.max(beat - lead, from + Math.max(0, beat - from) * 0.2) + later,
  off: Math.min(beat + after, to - over - 1) + later,
  over,
});
// Turns a thing so its x runs across the way ahead and its front faces back down it.
export const FACING = Math.PI / 4;
export const COLOURS = ["#ffd27a", "#ff5f8f", "#63e0ff", "#b98cff", "#8dff9c"];

const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), at = new Vector3(), size = new Vector3();
export function put(mesh, i, x, y, z, sx, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) {
  m4.compose(at.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, "YXZ")), size.set(sx, sy, sz));
  mesh.setMatrixAt(i, m4);
}

function canvas(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const halo = () => canvas(64, 64, (g) => {
  const fill = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fill.addColorStop(0, "#ffffff");
  fill.addColorStop(0.2, "#b8b8b8");
  fill.addColorStop(0.5, "#3c3c3c");
  fill.addColorStop(1, "#000000");
  g.fillStyle = fill;
  g.fillRect(0, 0, 64, 64);
});

// A light lying broken up on the water.
const streak = () => canvas(64, 256, (g) => {
  g.fillStyle = "#000000";
  g.fillRect(0, 0, 64, 256);
  for (let y = 4; y < 252; y += 7) {
    const k = Math.sin((y / 256) * Math.PI) ** 0.8 * (1 - (y / 256) * 0.35);
    const wide = 12 + 16 * Math.abs(Math.sin(y * 1.7));
    const x = 32 + Math.sin(y * 0.9) * 8;
    const fill = g.createLinearGradient(x - wide, 0, x + wide, 0);
    const v = Math.round(215 * k);
    fill.addColorStop(0, "#000000");
    fill.addColorStop(0.5, `rgb(${v},${v},${v})`);
    fill.addColorStop(1, "#000000");
    g.fillStyle = fill;
    g.fillRect(x - wide, y, wide * 2, 4);
  }
});

export function makeKit(world, stage) {
  const { level } = world;
  const rand = mulberry32(level.def.seed);
  const pick = (a, b) => a + rand() * (b - a);
  const any = (list) => list[Math.floor(rand() * list.length)];
  const { centre, beside } = around(level, 0, -Infinity);
  const { group, owned, parts, movers } = stage;
  const own = (m) => {
    owned.push(m);
    return m;
  };
  const solid = own(painted());
  // Cloth that seems lit from inside
  const cloth = own(painted({ emissive: "#2a1420" }));
  const lit = own(new MeshBasicMaterial({ vertexColors: true }));
  const bulbMat = own(new MeshBasicMaterial());
  const glow = halo(), wet = streak();
  const additive = { transparent: true, blending: 2, depthWrite: false, fog: false };
  const haloMat = own(new MeshBasicMaterial({ ...additive, map: glow }));
  const wetMat = own(new MeshBasicMaterial({ ...additive, map: wet }));
  const mats = { solid, cloth, lit, bulbMat, haloMat, wetMat };

  // The path where it really is at a beat, jumps and all.
  const line = (beat) => {
    let s = level.segments[0];
    for (const c of level.segments) {
      if (c.beat > beat) break;
      s = c;
    }
    const a = (beat - s.beat) * level.upb;
    const [dx, dz] = s.dir === 0 ? [1, 0] : s.dir === 1 ? [0, 1] : [R, R];
    return { x: s.x + dx * a, y: s.heightAt(Math.max(0, a)), z: s.z + dz * a, dir: s.dir };
  };

  // Whether a round thing this wide keeps off the path, the signs and the pyramid.
  const clear = (x, z, r) => {
    const { pyramid } = level;
    const free = (t) => x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r;
    return !(x > pyramid.x - r && z > pyramid.z - r) && level.tiles.every(free) && world.signs.every(free);
  };
  // Whether something this wide and tall would stand between the camera and the line
  const hides = (x, z, wide, tall, beat) => {
    for (let b = Math.max(level.start, beat - 7); b < beat + 7; b += 0.5) {
      const p = line(b), r = world.rig(b);
      const yaw = (r.yaw * Math.PI) / 180, pitch = (r.pitch * Math.PI) / 180;
      const cx = -Math.sin(yaw) * Math.cos(pitch) * r.dist, cz = -Math.cos(yaw) * Math.cos(pitch) * r.dist;
      for (let k = 0.06; k < 1.05; k += 0.08) {
        if (p.y + Math.sin(pitch) * r.dist * k < tall && Math.hypot(p.x + cx * k - x, p.z + cz * k - z) < wide) return true;
      }
    }
    return false;
  };
  // Room for something `wide` and `tall` at a beat: tries further out until it fits.
  const room = (beat, across, wide, tall = 0, ahead = 0) => {
    for (let k = 0; k < 8; k++) {
      const p = beside(beat, across + Math.sign(across) * k * 1.5, ahead);
      if (clear(p.x, p.z, wide) && !(tall && hides(p.x, p.z, wide, tall, beat))) return p;
    }
    return null;
  };

  const part = (from, to, meshes) => {
    meshes.forEach((m) => group.add(m));
    parts.push({ from, to, meshes });
    return meshes;
  };
  // Still things drawn once and shown around their own beats.
  const draw = (from, to, fn, mat = solid, shadow = true) => {
    const s = new Sculpt();
    fn(s);
    if (!s.pos.length) return;
    const mesh = s.mesh(mat, shadow);
    part(from, to, [mesh]);
    if (s.risers) raise(from, to, mesh.geometry, s.risers);
  };
  // Draws with `fn` a piece that comes and goes as `r` says (see `risen`).
  const up = (s, r, fn) => {
    const i = s.pos.length;
    fn(s);
    if (r && s.pos.length > i) (s.risers ??= []).push({ i, j: s.pos.length, r });
  };
  // Moves the pieces of a drawn mesh, each as one.
  const raise = (from, to, geo, pieces) => {
    const attr = geo.attributes.position, base = attr.array.slice();
    let deepest = 0;
    for (const { i, j, r } of pieces) {
      if (r.from) continue;
      for (let n = i + 1; n < j; n += 3) r.depth = Math.max(r.depth ?? 0, base[n] + 3.4);
      deepest = Math.max(deepest, r.depth);
    }
    geo.computeBoundingSphere();
    geo.boundingSphere.radius += deepest;
    const was = new Array(pieces.length).fill(1);
    movers.push({ from, to, move: (beat) => {
      pieces.forEach(({ i, j, r }, n) => {
        const k = risen(beat, r);
        if (k === was[n]) return;
        was[n] = k;
        const a = r.from, v = attr.array;
        for (let p = i; p < j; p++) v[p] = a ? a[p % 3] + (base[p] - a[p % 3]) * k : p % 3 === 1 ? base[p] - (1 - k) * r.depth : base[p];
        attr.needsUpdate = true;
      });
    } });
  };
  const move = (from, to, fn) => movers.push({ from, to, move: fn });

  // Copies of a borrowed model. `set` places them once it has arrived.
  const borrow = (name, from, to, count, set, mat = solid) => {
    world.late.push(model(name).then((geo) => {
      if (!geo) return;
      if (stage.gone) return geo.dispose();
      const mesh = world.instanced(geo, mat, count);
      mesh.castShadow = true;
      mesh.visible = false;
      part(from, to, [mesh]);
      set(mesh);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }));
  };

  // Little lamps. Each wakes when the line reaches its `beat`, then runs a chase.
  const paint = new Color();
  const bulbs = (from, to, list) => {
    if (!list.length) return;
    const mesh = world.instanced(new OctahedronGeometry(1), bulbMat, list.length);
    const base = list.map((b) => new Color(b.colour));
    list.forEach((b, i) => {
      put(mesh, i, b.x, b.y, b.z, b.size ?? 0.16);
      mesh.setColorAt(i, base[i]);
    });
    part(from, to, [mesh]);
    let shown = NaN, was = NaN;
    const moving = list.map((b) => b.r ?? (b.up !== undefined || b.off !== undefined ? { on: b.up, off: b.off, over: 1, depth: 0 } : null));
    move(from, to, (beat) => {
      const step = world.calm ? 0 : Math.floor(beat);
      let sum = 0;
      moving.forEach((r, i) => { if (r) sum += risen(beat, r) * (1 + (i % 7)); });
      if (step === shown && sum === was) return;
      shown = step;
      was = sum;
      list.forEach((b, i) => {
        const on = b.wake === undefined || beat >= b.wake - 3;
        const r = moving[i];
        if (r) {
          const k = risen(beat, r), p = placed(r, k, b.x, b.y, b.z);
          put(mesh, i, p[0], p[1], p[2], (b.size ?? 0.16) * Math.min(1, k * 3));
        }
        const k = !on ? 0.16 : (((b.n ?? i) - step) % 3 + 3) % 3 === 0 ? 1.15 : 0.62;
        mesh.setColorAt(i, paint.copy(base[i]).multiplyScalar(k));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    });
    return mesh;
  };

  // Soft glows that always face the camera and swell on the beat.
  const halos = (from, to, list) => {
    if (!list.length) return;
    const mesh = world.instanced(new PlaneGeometry(2, 2), haloMat, list.length);
    list.forEach((h, i) => mesh.setColorAt(i, paint.set(h.colour).multiplyScalar(h.strength ?? 0.6)));
    mesh.renderOrder = 2;
    part(from, to, [mesh]);
    move(from, to, (beat) => {
      const c = world.camera.quaternion;
      list.forEach((h, i) => {
        const off = h.off === undefined || world.calm ? 0 : smooth(clamp01(beat - h.off));
        const on = (h.wake === undefined ? 1 : smooth(clamp01((beat - h.wake + 4) / 1.5))) * (1 - off);
        // breathing over two beats, or four for the slow ones
        const up = risen(beat, h.r), p = placed(h.r, up, h.x, h.y, h.z);
        const k = h.size * on * Math.min(1, up * 1.5) * (1 + (world.calm ? 0 : 0.07 * Math.sin((Math.PI * beat) / (h.slow ? 2 : 1))));
        m4.compose(at.set(p[0], p[1], p[2]), c, size.set(k, k, k));
        mesh.setMatrixAt(i, m4);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  };

  const plane = () => new PlaneGeometry(2, 2);
  const bead = () => new OctahedronGeometry(1);
  const matrix = (mesh, i, p, turn, k) => mesh.setMatrixAt(i, m4.compose(at.set(p.x, p.y, p.z), turn, size.set(k, k, k)));

  // How much the water mirrors, 0 to 1: it comes with the flood and goes before the last of it has drained.
  const mirrors = (beat) => {
    const sea = level.waterAt(beat);
    if (!sea) return 0;
    const come = sea.flood ? smooth(clamp01((beat - sea.from) / sea.flood)) : 1;
    return come * (sea.ebb ? 1 - smooth(clamp01((beat - sea.to + sea.ebb) / (sea.ebb * 0.5))) : 1);
  };

  // Lights mirrored in the water: a streak from below each one towards the camera.
  const shine = (from, to, list) => {
    if (!list.length) return;
    const geo = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mesh = world.instanced(geo, wetMat, list.length);
    list.forEach((h, i) => mesh.setColorAt(i, paint.set(h.colour).multiplyScalar(h.strength ?? 0.55)));
    mesh.renderOrder = 1;
    part(from, to, [mesh]);
    move(from, to, (beat, t) => {
      const sea = level.waterAt(beat);
      mesh.visible = Boolean(sea) && beat > from && beat < to && !world.water.simple;
      if (!mesh.visible) return;
      const yaw = (world.rig(beat).yaw * Math.PI) / 180, there = mirrors(beat);
      const sx = Math.sin(yaw), sz = Math.cos(yaw);
      list.forEach((h, i) => {
        const wide = h.wide * (1 + 0.12 * Math.sin(t * (h.slow ? 1 : 2.4) + i * 2.1));
        const long = h.long * (1 + 0.08 * Math.sin(t * (h.slow ? 0.7 : 1.6) + i));
        const off = h.off === undefined || world.calm ? 0 : clamp01(beat - h.off);
        const on = (h.wake === undefined ? 1 : clamp01((beat - h.wake + 4) / 1.5)) * (1 - off) * risen(beat, h.r) * there;
        put(mesh, i, h.x - (sx * long) / 2, sea.y + 0.2, h.z - (sz * long) / 2, wide * on, 1, long * on, yaw);
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  };

  // A lamp post with its glow, and its picture in the water if there is any.
  const lamps = [];
  const lamp = (s, x, z, { y = 0, tall = 3, colour = "#ffd27a", wake, sea = false, foot = y - 0.6, r } = {}) => {
    up(s, r, () => s.pole([x, foot, z], [x, y + tall, z], 0.1, "#3a2a52", 0.07, 4));
    lamps.push({ x, y: y + tall + 0.2, z, colour, wake, sea, r });
  };
  // Strings of bulbs hanging from one point to another.
  const string = (list, a, b, sag, n, colour, wake, r) => {
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      list.push({
        x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k - sag * 4 * k * (1 - k),
        z: a[2] + (b[2] - a[2]) * k, colour: typeof colour === "string" ? colour : colour[i % colour.length], wake, r,
      });
    }
  };
  // Hands out the lamps gathered so far to one stretch of the level.
  const light = (from, to) => {
    const list = lamps.splice(0);
    bulbs(from, to, list.map((l) => ({ ...l, size: 0.3, n: 0 })));
    halos(from, to, list.map((l) => ({ ...l, size: 1.5, strength: 0.42 })));
    shine(from, to, list.filter((l) => l.sea).map((l) => ({ ...l, long: 5, wide: 1.3 })));
  };

  // The bulbs along both edges of the path, waking just ahead of the line.
  const finish = () => {
    const spots = [];
    const onPath = (x, z) => level.tiles.some((t) => x > t.x0 + 0.02 && x < t.x1 - 0.02 && z > t.z0 + 0.02 && z < t.z1 - 0.02);
    for (const s of level.segments.slice(0, -1)) {
      const dx = s.dir === 0 ? 1 : 0, dz = 1 - dx;
      for (let a = 0.6; a < s.len; a += 1.9) {
        if (s.gaps.some(([from, to]) => a > from - 0.3 && a < to + 0.3)) continue;
        for (const side of [-1, 1]) {
          const x = s.x + dx * a + dz * side * (s.h + 0.1), z = s.z + dz * a + dx * side * (s.h + 0.1);
          if (onPath(x, z)) continue;
          const beat = s.beat + a / level.upb;
          spots.push({ x, y: s.heightAt(a) - 0.13, z, wake: beat, beat, size: 0.13, n: Math.round(a / 1.9) });
        }
      }
    }
    const warm = ["#ffd27a", "#ff7aa8", "#7fe6ff"];
    for (let from = level.start; from < level.beats; from += 24) {
      const list = spots.filter((p) => p.beat >= from && p.beat < from + 24);
      if (list.length) strobes(from - 14, from + 36, list, list.map((p) => (p.beat < 205 ? "#ffd58a" : warm[p.n % 3])));
    }
  };

  // Lamps on the path's edges: they all flash as one on every beat, hardest on the first of the bar,
  // and are dim between. Each only shows once its piece of path is in place.
  const WHITE = new Color("#ffffff");
  const strobes = (from, to, list, colours) => {
    const mesh = world.instanced(new OctahedronGeometry(1), bulbMat, list.length);
    const base = colours.map((c) => new Color(c));
    list.forEach((p, i) => mesh.setColorAt(i, base[i]));
    part(from, to, [mesh]);
    move(from, to, (beat) => {
      const on = ((beat % 1) + 1) % 1, first = ((Math.floor(beat) % 4) + 4) % 4 === 0;
      const flash = world.calm ? 0.35 : (on < 0.14 ? 1 : (1 - clamp01((on - 0.14) / 0.3)) ** 2) * (first ? 1 : 0.8);
      list.forEach((p, i) => {
        const there = world.sunk(p.beat, beat) < 0.05;
        put(mesh, i, p.x, p.y, p.z, there ? 0.11 + flash * 0.13 : 0);
        mesh.setColorAt(i, paint.copy(base[i]).lerp(WHITE, flash * 0.6).multiplyScalar(0.22 + flash));
      });
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    });
  };

  return {
    world, level, rand, pick, any, centre, beside, line, clear, hides, room, part, draw, up, move, borrow, bulbs, halos, mirrors, shine,
    lamp, light, string, finish, plane, bead, matrix, own, group, colour: new Color(), ...mats,
  };
}
