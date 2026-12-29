// Things the higher sections share: buildings from pieces of ground, and clouds.

import { mixed, shade } from "../sculpt.js";

// The walls of an outline that face the camera get rows of windows
export function glaze(s, poly, top, floors, colour, { gap = 2.6, tall = 1.3, first = 1.4, lit = null, rand = null } = {}) {
  const n = poly.length;
  const cx = poly.reduce((t, p) => t + p[0], 0) / n, cz = poly.reduce((t, p) => t + p[1], 0) / n;
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1.8) continue;
    let nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len;
    if ((a[0] - cx) * nx + (a[1] - cz) * nz < 0) { nx = -nx; nz = -nz; }
    if (nx + nz > 0.2) continue;
    const [p, q] = nx * (b[1] - a[1]) - nz * (b[0] - a[0]) > 0 ? [a, b] : [b, a];
    const at = (k, y) => [p[0] + (q[0] - p[0]) * k + nx * 0.03, y, p[1] + (q[1] - p[1]) * k + nz * 0.03];
    const cols = Math.max(1, Math.floor(len / 1.7)), edge = 0.35 / len;
    for (let f = 0; f < floors; f++) {
      const y = top - first - f * gap;
      if (!lit) {
        const c = f > floors - 3 ? mixed(colour, "#ffffff", 0.2) : colour;
        s.quad(at(1 - edge, y - tall), at(edge, y - tall), at(edge, y), at(1 - edge, y), c);
        continue;
      }
      for (let k = 0; k < cols; k++) {
        const u = edge + (k / cols) * (1 - 2 * edge), w = ((1 - 2 * edge) / cols) * 0.65;
        s.quad(at(u + w, y - tall), at(u, y - tall), at(u, y), at(u + w, y), rand() < 0.14 ? lit : colour);
      }
    }
  }
}

// A building: walls up from `low`, a roof with a lip, and windows
export function block(s, poly, low, top, wall, roof, lip = 0.35) {
  s.prism(poly, low, top, { cap: shade(wall, 1.12), high: wall, low: shade(wall, 0.7) });
  const n = poly.length;
  const cx = poly.reduce((t, p) => t + p[0], 0) / n, cz = poly.reduce((t, p) => t + p[1], 0) / n;
  const inner = poly.map(([x, z]) => {
    const k = Math.max(0, 1 - lip / (Math.hypot(x - cx, z - cz) || 1));
    return [cx + (x - cx) * k, cz + (z - cz) * k];
  });
  s.prism(inner, top, top + 0.05, { cap: roof });
}

// Whether a point is inside a convex outline
export function within(poly, x, z) {
  let way = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const side = Math.sign((b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]));
    if (side && way && side !== way) return false;
    way ||= side;
  }
  return true;
}

// A soft lump of cloud, about two across
export function puff(s, rand, top = "#ffffff", low = "#cfc8e4") {
  s.rock(rand, 2, 1.3, 2, top, { low, rough: 0.16 });
  s.at({ x: 0.7, y: -0.1, z: 0.25 }, () => s.rock(rand, 1.2, 0.9, 1.2, top, { low, rough: 0.18, detail: 0 }));
  s.at({ x: -0.65, y: -0.15, z: -0.3 }, () => s.rock(rand, 1.3, 0.85, 1.3, top, { low, rough: 0.18, detail: 0 }));
}
