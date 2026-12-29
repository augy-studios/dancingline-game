// Low-poly modelling: flat-shaded shapes with their own colours, joined into one mesh.

import { BufferGeometry, Color, Euler, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Mesh, MeshLambertMaterial, Quaternion, Vector3 } from "../../vendor/three.min.js";
import { area } from "./ground.js";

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

export { around, pieces, shrink } from "./ground.js";
