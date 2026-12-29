// Low-poly modelling: flat-shaded shapes with their own colours, joined into one mesh.
// Also cuts the ground beside a path into pieces that fit around it.

import { BufferGeometry, Color, Euler, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from "../../vendor/three.min.js";
import { pointAt } from "./level.js";

const R = Math.SQRT1_2;
const known = new Map();
// A colour as [r, g, b], kept so each is only worked out once.
export function rgb(c) {
  if (Array.isArray(c)) return c;
  if (!known.has(c)) known.set(c, new Color(c).toArray());
  return known.get(c);
}
export const mixed = (a, b, k) => rgb(a).map((v, i) => v + (rgb(b)[i] - v) * k);
export const shade = (c, k) => rgb(c).map((v) => v * k);

const v = new Vector3(), m4 = new Matrix4(), q = new Quaternion(), e = new Euler(0, 0, 0, "YXZ");

export class Sculpt {
  constructor() {
    this.pos = [];
    this.col = [];
  }

  tri(a, b, c, ca, cb = ca, cc = ca) {
    this.pos.push(...a, ...b, ...c);
    this.col.push(...rgb(ca), ...rgb(cb), ...rgb(cc));
    return this;
  }

  // Corners in order round the edge. `ca` colours the first two, `cb` the others.
  quad(a, b, c, d, ca, cb = ca) {
    return this.tri(a, b, c, ca, ca, cb).tri(a, c, d, ca, cb, cb);
  }

  // Draws with `fn` in its own space, then puts the result at a place.
  at({ x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx = s, sy = s, sz = s }, fn) {
    const from = this.pos.length;
    fn(this);
    m4.compose(new Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new Vector3(sx, sy, sz));
    for (let i = from; i < this.pos.length; i += 3) {
      v.fromArray(this.pos, i).applyMatrix4(m4).toArray(this.pos, i);
    }
    return this;
  }

  // An upright block on any outline of [x, z] points. `grow` widens or narrows its top.
  prism(poly, bottom, top, { cap, high = cap, low = high, grow = 1, slope = 0 }) {
    const n = poly.length;
    if (area(poly) > 0) poly = [...poly].reverse();
    const cx = poly.reduce((t, p) => t + p[0], 0) / n, cz = poly.reduce((t, p) => t + p[1], 0) / n;
    const up = poly.map(([x, z]) => {
      const X = cx + (x - cx) * grow, Z = cz + (z - cz) * grow;
      return [X, top + slope * (X - cx), Z];
    });
    const down = poly.map(([x, z]) => [x, bottom, z]);
    for (let i = 1; i < n - 1; i++) this.tri(up[0], up[i], up[i + 1], cap);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      this.quad(up[j], up[i], down[i], down[j], high, low);
    }
    return this;
  }

  // A box around its own middle, unless `foot` puts the origin under it.
  box(w, h, d, cap, side = cap, low = side, foot = false) {
    const y = foot ? 0 : -h / 2;
    return this.prism([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], y, y + h, { cap, high: side, low });
  }

  // A stick from one point to another.
  pole(a, b, r, colour, end = r, sides = 5) {
    const dir = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const side = new Vector3(0, 1, 0).cross(dir);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    const other = dir.clone().cross(side);
    const ring = (p, k) => Array.from({ length: sides }, (_, i) => {
      const t = (i / sides) * Math.PI * 2, c = Math.cos(t) * k, s = Math.sin(t) * k;
      return [p[0] + side.x * c + other.x * s, p[1] + side.y * c + other.y * s, p[2] + side.z * c + other.z * s];
    });
    const A = ring(a, r), B = ring(b, end);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.quad(A[i], A[j], B[j], B[i], colour);
      this.tri(B[i], B[j], b, colour);
    }
    return this;
  }

  // A rough boulder. `cut` flattens it at the bottom.
  rock(rand, w, h, d, colour, { rough = 0.28, low = colour, detail = 1, cut = -Infinity } = {}) {
    const p = new IcosahedronGeometry(1, detail).attributes.position;
    const moved = new Map();
    const at = (i) => {
      const key = [p.getX(i), p.getY(i), p.getZ(i)].map((n) => n.toFixed(3)).join();
      if (!moved.has(key)) {
        const k = 1 - rand() * rough;
        moved.set(key, [p.getX(i) * k * w / 2, Math.max(cut, p.getY(i) * k * h / 2), p.getZ(i) * k * d / 2]);
      }
      return moved.get(key);
    };
    const tone = (c) => mixed(low, colour, Math.max(0, Math.min(1, c[1] / h + 0.5)));
    for (let i = 0; i < p.count; i += 3) {
      const t = [at(i), at(i + 1), at(i + 2)];
      this.tri(...t, ...t.map(tone));
    }
    return this;
  }

  // A pointed crystal standing on its base.
  shard(r, h, colour, tip = colour, sides = 5, lean = 0) {
    for (let i = 0; i < sides; i++) {
      const p = (k, w, y) => [Math.cos((k / sides) * Math.PI * 2) * w + lean * y, y, Math.sin((k / sides) * Math.PI * 2) * w];
      this.quad(p(i + 1, r, 0), p(i, r, 0), p(i, r * 0.8, h * 0.6), p(i + 1, r * 0.8, h * 0.6), colour, mixed(colour, tip, 0.6));
      this.tri(p(i + 1, r * 0.8, h * 0.6), p(i, r * 0.8, h * 0.6), [lean * h, h, 0], mixed(colour, tip, 0.6), mixed(colour, tip, 0.6), tip);
    }
    return this;
  }

  geometry() {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(this.pos, 3));
    geo.setAttribute("color", new Float32BufferAttribute(this.col, 3));
    geo.computeVertexNormals();
    return geo;
  }

  mesh(mat, shadow = true) {
    const mesh = new Mesh(this.geometry(), mat);
    mesh.castShadow = mesh.receiveShadow = shadow;
    return mesh;
  }
}

export const painted = (o) => new MeshLambertMaterial({ vertexColors: true, ...o });

/* Pieces of ground */

const area = (p) => p.reduce((t, [x, z], i) => {
  const [X, Z] = p[(i + 1) % p.length];
  return t + (x * Z - X * z) / 2;
}, 0);

// The part of a convex outline on the near side of a line.
function clip(poly, nx, nz, d) {
  const out = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const da = a[0] * nx + a[1] * nz - d, db = b[0] * nx + b[1] * nz - d;
    if (da <= 0) out.push(a);
    if (da * db < 0) {
      const k = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
  });
  return out;
}

export function shrink(poly, by) {
  const way = Math.sign(area(poly));
  let out = poly;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    const nx = (dz / len) * way, nz = (-dx / len) * way;
    out = clip(out, nx, nz, a[0] * nx + a[1] * nz - by);
  });
  return out;
}

// Places beside the path. `first` is the beat of the first corner.
export function around(level, first) {
  const spot = (beat) => pointAt(level, Math.max(0, beat + first));
  // The middle of the zigzag, so things keep clear of all of it.
  const centre = (beat) => {
    const p = [-2, -1, 0, 1, 2].map((o) => spot(beat + o));
    return { x: p.reduce((t, a) => t + a.x, 0) / 5, z: p.reduce((t, a) => t + a.z, 0) / 5 };
  };
  // `across` is positive to the left on screen, `ahead` is up the screen.
  const beside = (beat, across, ahead = 0) => {
    const p = centre(beat);
    return { x: p.x + (ahead + across) * R, z: p.z + (ahead - across) * R };
  };
  return { spot, centre, beside };
}

// Splits the ground from one beat to another into pieces that leave the path free.
// Each has its outline, its middle, the beat it is beside and how far `across` it is.
export function pieces(level, { first, from, to, size, reach, gap, rand, bank = 0 }) {
  const { centre } = around(level, first);
  const line = [];
  for (let b = from; b <= to; b += 0.5) line.push({ b, ...centre(b) });
  const near = (x, z) => {
    let best = null, far = Infinity;
    for (const p of line) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < far) [best, far] = [p, d];
    }
    return { beat: best.b, across: (x - best.x - z + best.z) * R, ahead: (x - best.x + z - best.z) * R, far };
  };
  const xs = line.map((p) => p.x), zs = line.map((p) => p.z);
  const seeds = [];
  for (let x = Math.min(...xs) - reach; x < Math.max(...xs) + reach; x += size) {
    for (let z = Math.min(...zs) - reach; z < Math.max(...zs) + reach; z += size) {
      const p = [x + rand() * size * 0.85, z + rand() * size * 0.85];
      const info = near(...p);
      if (info.far < reach + size * 2) seeds.push({ p, info });
    }
  }
  const out = [];
  for (const { p, info } of seeds) {
    if (info.far > reach) continue;
    const s = size * 1.5;
    let poly = [[p[0] - s, p[1] - s], [p[0] + s, p[1] - s], [p[0] + s, p[1] + s], [p[0] - s, p[1] + s]];
    for (const { p: o } of seeds) {
      const dx = o[0] - p[0], dz = o[1] - p[1], d = Math.hypot(dx, dz);
      if (d < 0.01 || d > size * 4) continue;
      poly = clip(poly, dx / d, dz / d, ((o[0] ** 2 + o[1] ** 2 - p[0] ** 2 - p[1] ** 2) / 2) / d);
    }
    for (const t of level.tiles) {
      const sides = [[1, 0, t.x0 - bank], [-1, 0, -t.x1 - bank], [0, 1, t.z0 - bank], [0, -1, -t.z1 - bank]];
      if (sides.some(([x, z, d]) => clip(poly, -x, -z, -d).length < 3)) continue;
      const cuts = sides.map((c) => clip(poly, ...c)).filter((c) => c.length > 2);
      poly = cuts.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)))[0] ?? [];
      if (!poly.length) break;
    }
    if (poly.length < 3) continue;
    if (gap) poly = shrink(poly, gap / 2);
    if (poly.length < 3 || Math.abs(area(poly)) < size * size * 0.06) continue;
    const mid = poly.reduce((t, c) => [t[0] + c[0] / poly.length, t[1] + c[1] / poly.length], [0, 0]);
    out.push({ poly, x: mid[0], z: mid[1], ...near(...mid), size: Math.abs(area(poly)) });
  }
  return out;
}
