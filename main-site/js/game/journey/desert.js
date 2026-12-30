// The Journey: the desert

import { Matrix4, Mesh, PlaneGeometry, Quaternion, Vector3 } from "../../../vendor/three.min.js";
import { area } from "../ground.js";
import * as props from "../props.js";
import { mixed, rgb, Sculpt, shade } from "../sculpt.js";
import { ease, FIRST, glow } from "./kit.js";

const SAND = "#ffc05c", RIDGE = "#ffcc70", LEE = "#efb055";
const MESA = "#ffa45c", MESA_SHADE = "#e08a50", MESA_LOW = "#c87442";
const STONE = "#d9bc8e", STONE_SIDE = "#bd9f79", STONE_LOW = "#927653", IRON = "#473b33";
const R = Math.SQRT1_2;
const SUN = new Vector3(23, 26, -13).normalize().toArray();

// The causeway under the path: [across, height]
const BANK = [[13, -1.04], [6, -0.08], [0, -0.06], [-5.6, -0.08], [-9, -1.04]];

// Rock slabs traced over the recording: [beat, foot, [[across, ahead, top], ...]]
const MESAS = [
  [145, -1.3, [[-3.1,1.0,0.9],[-8.3,1.9,0.9],[-5.5,-4.7,0.9],[-4.0,-3.3,0.9],[-1.1,-1.5,0.9]]],
  [146, -1.3, [[1.1,-0.5,0.7],[-1.3,1.3,0.7],[-2.1,-1.9,0.7],[-0.0,-2.5,0.7]]],
  [144, -1.3, [[1.9,1.4,0.4],[0.1,1.7,0.4],[-1.1,-0.4,0.4],[0.4,-1.5,0.4]]],
  [145, -1.3, [[8.6,2.0,0.8],[3.9,10.1,0.8],[1.0,6.5,0.8],[4.4,-0.7,0.8]]],
  [156, -1.3, [[20.0,8.4,1.2],[7.0,24.2,1.2],[0.9,-2.2,1.2],[1.1,-11.0,1.2],[8.2,-11.0,1.2],[12.8,-4.0,1.2]]],
  [156, 1.0, [[14.8,0.2,3.0],[4.9,12.7,3.0],[2.6,-3.9,3.0],[10.2,-6.5,3.0]]],
  [152, -1.3, [[9.0,1.0,0.6],[5.2,7.0,0.6],[0.3,2.9,0.6],[-1.3,-2.3,0.6],[1.3,-5.0,0.6],[3.6,-6.2,0.6],[5.4,-3.8,0.6]]],
  [152, 0.4, [[4.2,-2.5,2.0],[3.2,1.8,2.0],[0.6,-0.1,2.0],[-0.1,-2.3,2.0],[2.1,-4.6,2.0]]],
  [148, -1.3, [[-3.5,4.0,1.4],[-6.1,5.2,1.4],[-10.0,3.1,1.4],[-8.2,0.5,1.4],[-7.0,-0.8,1.4],[-3.8,-0.3,1.4],[-3.5,1.1,1.4]]],
  [148, 1.2, [[-4.9,2.3,3.0],[-8.0,1.7,3.0],[-6.0,-0.2,3.0],[-4.4,-0.1,3.0]]],
  [148, 1.2, [[-3.9,3.1,2.4],[-5.1,3.0,2.4],[-4.2,-0.3,2.4],[-3.3,-0.3,2.4]]],
  [148, -1.3, [[7.3,0.8,1.2],[2.8,-0.5,2.4],[3.2,-3.3,1.6],[8.2,-3.6,0.7]]],
  [148, -1.3, [[1.2,-0.4,0.9],[-0.1,1.3,0.9],[-1.3,-0.0,0.9],[-0.1,-1.1,0.9]]],
  [150, -1.3, [[-1.4,1.5,0.8],[-5.3,-1.3,0.8],[-4.6,-2.7,0.8],[-1.2,-0.4,0.8]]],
  [151, -1.3, [[-1.2,8.2,1.0],[-7.1,4.2,1.0],[-6.3,-2.7,1.0],[-2.9,-1.5,1.0]]],
  [152, -1.3, [[8.9,0.5,0.9],[4.1,4.5,0.9],[-0.0,-0.2,0.9],[1.7,-2.4,0.9],[2.4,-3.1,0.9],[5.2,-3.1,0.9]]],
  [152, 0.7, [[4.8,-1.9,2.0],[3.0,1.5,2.0],[0.5,0.2,2.0],[2.8,-2.7,2.0]]],
  [153, -1.3, [[3.1,0.9,1.3],[1.8,2.7,1.3],[0.1,-0.8,1.3],[1.6,-1.6,1.3]]],
  [151, -1.3, [[-0.7,2.7,0.7],[-5.5,5.1,0.7],[-4.4,0.3,0.7],[-1.5,0.0,0.7]]],
  [153, -1.3, [[-1.6,-1.0,1.2],[-4.1,2.0,1.2],[-4.8,-1.2,1.2],[-2.9,-3.2,1.2]]],
  [152, -1.3, [[-2.3,2.9,0.5],[-3.9,4.4,0.5],[-4.3,1.5,0.5],[-2.9,0.3,0.5]]],
  [154, -1.3, [[-0.6,0.1,0.2],[-2.6,1.8,0.2],[-3.2,-0.6,0.2],[-1.4,-1.5,0.2]]],
  [156, -1.3, [[-1.9,-1.5,0.2],[-6.1,2.4,0.2],[-5.7,-2.5,0.2],[-2.4,-4.6,0.2]]],
  [163, -1.3, [[11.8,3.1,0.4],[6.2,9.1,0.4],[3.7,-6.3,0.4],[8.0,-9.0,0.4]]],
  [157, -1.3, [[10.2,-9.9,1.0],[22.2,7.9,1.0],[7.7,18.5,1.0],[3.7,5.5,1.0],[2.8,-4.2,1.0],[7.4,-9.5,1.0]]],
  [157, 0.8, [[10.9,-5.1,3.0],[14.6,0.2,3.6],[5.3,7.1,3.6],[3.2,1.3,3.0],[5.4,-0.4,2.6]]],
  [160, -1.3, [[10.4,8.1,1.0],[3.5,4.3,1.0],[-1.1,-1.5,1.0],[2.1,-5.4,1.0],[5.4,-3.6,1.0]]],
  [165, -1.3, [[19.5,8.4,0.8],[6.9,13.3,0.8],[4.6,-4.3,0.8],[13.4,-5.8,0.8]]],
  [156, -1.3, [[-0.8,0.8,0.4],[-3.2,2.5,0.4],[-4.4,0.8,0.4],[-2.0,-0.8,0.4]]],
  [155, -1.3, [[-0.0,0.6,0.6],[-1.8,1.4,0.6],[-2.7,-1.0,0.6],[-1.0,-2.4,0.6]]],
  [155, -1.3, [[-2.6,1.3,0.2],[-5.9,1.5,0.2],[-4.9,-1.3,0.2],[-3.4,-0.8,0.2]]],
  [156, -1.3, [[5.6,-0.8,5.6],[5.7,0.4,5.6],[3.2,4.7,5.6],[1.4,1.4,5.6],[1.3,-1.6,5.6],[3.7,-2.3,5.6]]],
  [155, -1.3, [[8.9,3.0,3.0],[3.4,4.5,3.0],[1.2,3.0,3.0],[1.0,1.3,3.0],[1.2,-0.7,3.0],[4.0,-0.8,3.0]]],
  [159, -1.3, [[9.0,3.2,2.2],[3.9,3.2,2.2],[1.3,-1.1,2.2],[2.2,-3.2,2.2],[5.9,-2.4,2.2]]],
  [157, -1.3, [[5.6,4.2,1.6],[2.6,2.7,1.6],[0.8,-1.7,1.6],[2.6,-2.7,1.6],[4.5,-1.0,1.6]]],
  [156, -1.3, [[-0.9,-0.3,0.3],[-3.1,1.4,0.3],[-4.1,0.3,0.3],[-1.5,-2.2,0.3]]],
  [157, -1.3, [[-3.2,0.7,0.4],[-5.8,-0.2,0.4],[-4.4,-2.5,0.4],[-3.0,-1.8,0.4]]],
  [159, -1.3, [[0.3,-1.4,0.2],[-2.8,1.5,0.2],[-3.4,-1.6,0.2],[-0.6,-3.6,0.2]]],
  [161, -1.3, [[12.3,1.7,2.6],[12.0,5.0,3.2],[4.7,6.6,2.6],[4.4,3.7,2.0],[9.4,2.3,2.2],[8.5,-1.1,2.0]]],
  [165, -0.1, [[8.1,6.6,1.7],[4.4,9.6,1.7],[1.9,-4.1,1.7],[4.1,-4.8,1.7]]],
  [165, -1.3, [[16.7,5.6,1.0],[9.6,7.0,1.0],[5.3,0.2,1.0],[10.1,-0.8,1.0]]],
  [167, -0.1, [[8.1,0.6,1.8],[5.6,1.8,1.8],[2.2,-4.3,1.8],[4.3,-4.9,1.8]]],
  [168, -0.1, [[4.7,1.0,1.0],[0.9,1.4,1.0],[0.0,-1.9,1.0],[2.7,-2.8,1.0]]],
  [165, -1.3, [[14.4,1.6,1.6],[9.3,4.0,2.8],[7.1,5.2,1.8],[5.0,2.3,0.8],[11.0,-0.7,0.8]]],
];

// The navy wall, traced too: [beat of its face, depth, tone, [[across, height], ...]]
const WALL = [
  [167, 5, 0, [[-7.2,2.5],[-15.5,1.6],[-19.6,0.7],[-24.5,-2.5],[-26.0,-4.8],[-27.7,-18.2],[-19.0,-19.0],[-10.9,-12.0]]],
  [168.5, 4, 1, [[-5.1,7.8],[-10.1,7.4],[-15.0,6.4],[-15.6,0.1],[-6.9,1.1]]],
  [166.6, 0.8, 0, [[-4.9,4.8],[-5.9,5.0],[-7.2,4.3],[-8.9,-14.6],[-7.8,-26.6],[-5.9,-18.5]]],
  [166.8, 1, 1, [[-3.0,3.6],[-4.4,3.7],[-5.3,-4.4],[-3.5,-8.4],[-2.8,-2.3]]],
  [167.5, 2, 1, [[-2.2,-0.2],[-3.4,3.2],[-5.2,3.4],[-5.5,-0.3],[-3.4,-1.6]]],
  [170, 3, 0, [[5.2,-4.4],[0.8,-1.3],[-4.8,-2.2],[-4.0,-6.9],[0.3,-5.6]]],
  [169.5, 1.5, 1, [[3.4,-1.7],[0.2,3.2],[-0.5,2.1],[2.1,-2.2]]],
  [167.5, 4, 2, [[-9.5,-8.0],[-18.2,-16.8],[-17.6,-34.3],[-11.9,-45.0],[-8.2,-26.1]]],
  [173, 5, 3, [[22.2,21.5],[8.5,21.5],[7.4,-17.9],[21.7,-11.7]]],
  [174, 5, 4, [[9.1,22.7],[-5.8,22.7],[-8.2,-6.9],[9.0,-20.1]]],
];

// [beat, across, ahead, tall, lean across, lean ahead, the beat it sprouts]
const CACTI = [
  [137, 4.3, 0.4, 5.8, 0, 0, 137.07], [138, -3.4, 0, 6.8, 0, 0, 137.67], [140, 3.4, 0.4, 4.6, 0.3, 0.45, 138.1],
  [142, -4.8, -1.6, 6.6, 0, 0, 138.6], [141, -5.8, -2, 7.8, 0.12, 0, 140.5], [142, -3.3, 0.2, 6.4, -0.05, 0.15, 141],
  [141, 5, 3.3, 4.2, 0.1, 0, 141.5], [142, 3.1, 1, 5.4, 0.1, -0.05, 141.8], [145, 3, -0.8, 5.8, 0.1, 0, 142],
  [145, 4.3, 0.2, 5.3, 0, 0, 142.5], [146, -4.2, 1, 5.2, 0, 0, 143], [142, 2.3, 0.5, 6.2, 0.6, -0.3, 142.5],
  [143, 6.4, 0, 5, 0.9, 1.3, 143.5], [143, -5.2, 0.8, 7, -4.5, 1.8, 143.6],
];

export function desert(kit) {
  const { rand, pick, any, centre, beside, part, cut, move, loose, parts, group, world, level, solid, basic } = kit;

  const spot3 = (b, across, ahead, y) => {
    const p = beside(b, across, ahead);
    return [p.x, y, p.z];
  };
  const groundAt = (across) => {
    if (across >= BANK[0][0] || across <= BANK[BANK.length - 1][0]) return -1.02;
    const i = BANK.findIndex(([a]) => a <= across);
    const [a, y] = BANK[i - 1], [c, z] = BANK[i];
    return y + ((z - y) * (a - across)) / (a - c);
  };
  // A triangle facing up, whichever way round it was given
  const up = (s, a, b, c, ca, cb = ca, cc = ca) => {
    const flip = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0;
    if (flip) s.tri(a, c, b, ca, cc, cb);
    else s.tri(a, b, c, ca, cb, cc);
  };
  const sheet = (s, a, b, c, d, colour, far = colour) => {
    up(s, a, b, c, colour, colour, far);
    up(s, a, c, d, colour, far, far);
  };

  // Cuts an outline of [x, y, z] back to one side of a line.
  const clip = (poly, nx, nz, d) => {
    const out = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length];
      const da = a[0] * nx + a[2] * nz - d, db = b[0] * nx + b[2] * nz - d;
      if (da <= 0) out.push(a);
      if (da * db < 0) out.push(a.map((v, j) => v + ((b[j] - v) * da) / (da - db)));
    });
    return out;
  };
  const flat = (p) => p.map((v) => [v[0], v[2]]);
  // Raised rock never reaches over the path.
  const offPath = (poly) => {
    for (const t of level.tiles) {
      const gap = 0.6;
      const sides = [[1, 0, t.x0 - gap], [-1, 0, -t.x1 - gap], [0, 1, t.z0 - gap], [0, -1, -t.z1 - gap]];
      if (sides.some(([x, z, d]) => clip(poly, -x, -z, -d).length < 3)) continue;
      poly = sides.map((c) => clip(poly, ...c)).filter((c) => c.length > 2)
        .sort((a, b) => Math.abs(area(flat(b))) - Math.abs(area(flat(a))))[0] ?? [];
      if (!poly.length) break;
    }
    return poly;
  };

  // A flat rock: a faceted top, a sharp chamfer and sides down to its foot.
  const slab = (s, top, foot, { colour = MESA, edge = 0.4, flare = 0.5 } = {}) => {
    if (top.length < 3) return;
    if (area(flat(top)) > 0) top = [...top].reverse();
    const n = top.length;
    const mid = [0, 1, 2].map((k) => top.reduce((t, p) => t + p[k], 0) / n);
    const ring = (out, y) => top.map((p) => {
      const d = Math.hypot(p[0] - mid[0], p[2] - mid[2]) || 1;
      return [p[0] + ((p[0] - mid[0]) / d) * out, y(p), p[2] + ((p[2] - mid[2]) / d) * out];
    });
    const lip = ring(edge, (p) => p[1] - edge * 1.1), base = ring(edge + flare, () => foot);
    const peak = [mid[0], mid[1] + edge * 0.35, mid[2]];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      s.tri(peak, top[i], top[j], shade(colour, 0.97 + rand() * 0.05));
      // Sides turned away from the sun are a shade darker.
      const x = top[j][2] - top[i][2], z = top[i][0] - top[j][0];
      const out = (x * (top[i][0] - mid[0]) + z * (top[i][2] - mid[2])) < 0 ? -1 : 1;
      const away = (out * (x * SUN[0] + z * SUN[2])) / (Math.hypot(x, z) || 1) < 0.1;
      s.quad(top[j], top[i], lip[i], lip[j], away ? MESA_SHADE : colour);
      s.quad(lip[j], lip[i], base[i], base[j], away ? MESA_SHADE : colour, away ? MESA_LOW : MESA_SHADE);
    }
  };

  /* Sand */

  part(123.5, 169.6, (s) => {
    // Uneven only well away from the path
    const a = centre(124), end = centre(167), drop = centre(160.5), step = 7;
    const height = (x, z) => {
      let far = Infinity;
      for (let b = 120; b < 176; b += 2) {
        const p = centre(b);
        far = Math.min(far, Math.hypot(p.x - x, p.z - z));
      }
      return -1.05 + Math.max(0, far - 24) * 0.08 * (Math.sin(x * 0.07 + 1) + Math.sin(z * 0.09) + 0.4);
    };
    const X0 = a.x - 60, Z0 = a.z - 60, N = 34;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const x = X0 + i * step, z = Z0 + j * step;
        if ((x + z - end.x - end.z) * R > 0) continue;
        // Nothing right of the path where the chasm begins
        const mx = x + step / 2 - drop.x, mz = z + step / 2 - drop.z;
        if ((mx + mz) * R > 0 && (mx - mz) * R < 2) continue;
        const p = (u, w) => [x + u * step, height(x + u * step, z + w * step), z + w * step];
        s.quad(p(0, 1), p(1, 1), p(1, 0), p(0, 0), SAND);
      }
    }
  });
  part(123.5, 168, (s) => {
    const colours = [SAND, RIDGE, RIDGE, LEE];
    for (let b = 124; b < 163; b++) {
      BANK.slice(1).forEach(([a, y], i) => {
        if (b >= 160 && i > 1) return;
        const [c, z] = BANK[i];
        sheet(s, spot3(b, c, 0, z), spot3(b + 1, c, 0, z), spot3(b + 1, a, 0, y), spot3(b, a, 0, y), colours[i], i === 3 ? LEE : colours[i]);
      });
    }
    // Big dunes with sharp crests: lit beyond, shaded this side
    for (const crest of [
      [[152, 8, 0, 0.6], [152, 16, -4, 2.6], [152, 30, -7, 1.6], [152, 44, -6, 0.2]],
      [[149, -13, 10, 0.3], [150, -22, 10, 2.6], [155, -32, 8, 3.4], [161, -40, 2, 0.4]],
      [[140, 20, 4, 0.3], [144, 24, -2, 2.6], [149, 17, -3, 1.8], [153, 13, 4, 0.2]],
      [[140, -11, 1, 0.1], [142, -19, -5, 2.4], [143, -30, -9, 0.6]],
      [[136, 36, -8, 0.6], [136, 23, 0, 2.6], [139, 15, 4, 0.2]],
      [[154, -9, 0, 0.1], [156, -17, -1, 1.8], [158, -28, 0, 2.4], [159, -34, 0, 0.4]],
    ]) {
      const at = crest.map(([b, across, ahead, h]) => spot3(b, across, ahead, -1.04 + h * 0.6));
      const skirt = (p, k) => [p[0] + k * R, -1.05, p[2] + k * R];
      for (let i = 1; i < at.length; i++) {
        const a = at[i - 1], c = at[i];
        sheet(s, a, c, skirt(c, -3 - (c[1] + 1) * 3), skirt(a, -3 - (a[1] + 1) * 3), mixed(LEE, SAND, 0.1), mixed(LEE, SAND, 0.7));
        sheet(s, a, c, skirt(c, 3 + (c[1] + 1) * 4), skirt(a, 3 + (a[1] + 1) * 4), mixed(RIDGE, SAND, 0.6), SAND);
      }
    }
  });

  /* Rock */

  part(136, 172, (s) => {
    for (const [b, foot, rim] of MESAS) {
      const top = rim.map(([across, ahead, y]) => spot3(b, across, ahead, y));
      slab(s, offPath(top), foot, { edge: foot > -1 ? 0.25 : 0.4, flare: foot > -1 ? 0.2 : 0.5 });
    }
    // Loose rocks further off, into the haze
    for (const c of cut(150, 166, { size: 6, reach: 13, gap: 1.8 })) {
      if (Math.abs(c.across) < 5 || rand() < (c.beat < 160 ? 0.72 : 0.6) || c.across < -9) continue;
      const tall = pick(-0.4, 1.4);
      slab(s, offPath(c.poly.map(([x, z]) => [x, tall + pick(-0.4, 0.4), z])), -1.3, { colour: any([MESA, "#f89a55", "#ffad68"]) });
    }
  });
  // From 160 the tops of the rock carry the path: orange right up to it and just under it.
  part(148, 170, (s) => {
    for (const t of level.tiles) {
      const b = t.beat - FIRST;
      if (b < 159 || b >= 169) continue;
      const wide = b < 160 ? 0.4 : 1;
      // Left of the screen is +x and -z, where the rock spreads furthest.
      const x0 = t.x0 - pick(0.3, 0.9), x1 = t.x1 + pick(1.5, 5) * wide;
      const z0 = t.z0 - pick(1.5, 5) * wide, z1 = t.z1 + pick(0.3, 0.9);
      const y = () => pick(-0.12, -0.05);
      slab(s, [
        [x0, y(), z0 + pick(0, 1)], [(x0 + x1) / 2, y(), z0 - pick(0, 1.2)], [x1, y(), z0 + pick(0, 1.5)],
        [x1 + pick(0, 1.2), y(), (z0 + z1) / 2], [x1 - pick(0, 1), y(), z1], [x0 + pick(0, 0.5), y(), z1],
      ], -14, { colour: any([MESA, "#ff9e58", "#ffaa63"]), edge: 0.2, flare: -0.1 });
    }
  });

  /* The ruins */

  part(123.5, 146, (s) => {
    const stand = (b, across, ahead, ry, fn, y = groundAt(across)) => s.at({ ...beside(b, across, ahead), y, ry }, () => fn());
    const DIAG = -Math.PI / 4; // along the way ahead
    const eight = (r) => Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * 6.2832) * r, Math.sin((i / 8) * 6.2832) * r]);
    const pedestal = () => {
      s.box(2.7, 0.6, 2.7, STONE, STONE_SIDE, STONE_LOW, true);
      s.at({ y: 0.6 }, () => s.box(2.2, 0.35, 2.2, STONE, STONE_SIDE, STONE_LOW, true));
      s.prism(eight(0.9), 0.9, 2, { cap: STONE, high: STONE_SIDE, low: STONE_LOW, grow: 0.85 });
      s.at({ y: 2.25 }, () => s.rock(rand, 1.7, 1.2, 1.7, STONE, { rough: 0.08, low: STONE_LOW, detail: 0 }));
    };
    stand(132, -6.3, 0.8, 0.3, pedestal);
    stand(131, 7.3, -1.2, 0.5, pedestal);
    stand(128, 2.6, 0.5, 0.2, pedestal);
    const coffin = (long) => {
      const h = long / 2;
      s.prism([[-h, -0.8], [-h * 0.45, -1.7], [h, -0.9], [h, 0.9], [-h * 0.45, 1.7], [-h, 0.8]], 0, 1.3, { cap: STONE, high: STONE_SIDE, low: STONE_LOW });
      s.pole([-h * 0.75, 1.5, 0], [h * 0.95, 1.5, 0], 0.16, IRON);
      s.at({ x: -h * 0.4, y: 1.45 }, () => s.box(0.35, 0.25, 1.9, IRON));
    };
    stand(127.6, 4.8, 1.8, DIAG, () => coffin(11));
    // Slab with a raised cross
    stand(134.6, -5.6, 2, DIAG - 0.35, () => s.at({ y: 0.5, rx: 0.14 }, () => {
      s.prism([[-4, -1], [1, -1.7], [4, -0.5], [4, 0.5], [1, 1.7], [-4, 1]], -0.3, 0.35, { cap: "#c6a87f", high: "#a8896a", low: "#785f49" });
      s.at({ y: 0.6 }, () => s.box(3, 0.5, 0.7, "#f0ddc0", "#decfba"));
      s.at({ x: 0.5, y: 0.6 }, () => s.box(0.7, 0.5, 2.4, "#f0ddc0", "#decfba"));
    }));
    // Post with two rungs under a lid
    const foot = spot3(134, 8, -1.4, -1.1), head = spot3(135, 6, 0, 1.9);
    s.pole(foot, head, 0.28, IRON, 0.28, 4);
    for (const k of [0.4, 0.68]) {
      const p = foot.map((v, i) => v + (head[i] - v) * k);
      s.pole([p[0] - 0.8 * R, p[1], p[2] + 0.8 * R], [p[0] + 0.8 * R, p[1], p[2] - 0.8 * R], 0.17, IRON, 0.17, 4);
    }
    stand(135, 6, 0, DIAG + 0.25, () => s.prism([[-2.3, -1.6], [2.3, -1.1], [2.3, 1.1], [-2.3, 1.6]], 0, 0.7, { cap: "#c6a87f", high: "#a8896a", low: "#785f49" }), 1.8);
    // Fallen markers, floating just above the sand
    const chunk = (at, w) => s.at({ x: at[0], y: at[1], z: at[2], ry: DIAG + 0.3 }, () => s.rock(rand, w, 1.5, w * 0.75, "#dcb27a", { rough: 0.3, low: "#8d6b3c", detail: 0 }));
    for (const [a, b] of [[spot3(138, -5.6, 0, 0.3), spot3(139, -11.5, -1.5, 0.3)], [spot3(143, -8, 2, 0.1), spot3(144, -13.5, 0.5, 0.1)]]) {
      const past = a.map((v, i) => v + (b[i] - v) * 1.35);
      chunk(a, 3.4);
      chunk(b, 3.8);
      s.pole(a, past, 0.17, IRON, 0.12, 4);
    }
    // Stones by the far bend
    stand(136.5, -11, 6, 1, pedestal);
    stand(136, 3.2, -1.7, 2.4, () => s.at({ s: 0.9 }, () => props.teddy(s, rand)));
  });

  /* The tomb wall the line runs through */

  part(123.5, 140, (s) => {
    const x = 311.3 - 308.9 + kit.spot(132).x, mid = kit.spot(132).z;
    // A block across the way, its outline given as [z from the line, height]
    const block = (outline, deep = 2.1) => {
      const front = outline.map(([z, y]) => [x, y * 0.76, mid + z]);
      const back = front.map(([X, y, z]) => [X + deep, y, z]);
      for (let i = 1; i < front.length - 1; i++) {
        s.tri(front[0], front[i + 1], front[i], "#f0d3a0");
        s.tri(back[0], back[i], back[i + 1], "#f0d3a0");
      }
      front.forEach((a, i) => {
        const j = (i + 1) % front.length;
        s.quad(a, front[j], back[j], back[i], "#e1b479", "#d0a56c");
      });
    };
    // Outlines go anticlockwise seen from the front, z to the right being further left on screen.
    block([[-2.7, -1.1], [-6, -1.1], [-6.1, 6.6], [-5.2, 8], [-2.7, 8.4]].reverse());
    block([[2.6, -1.1], [4.3, -1.1], [4.4, 6.9], [3.6, 8.3], [2.6, 8.4]]);
    block([[-2.7, 6.2], [2.6, 6.2], [2.6, 8.4], [-2.7, 8.4]]);
    for (const z of [-1.7, 1.6]) s.pole([x + 1, 2.9, mid + z], [x + 1, 4.8, mid + z], 0.17, IRON, 0.17, 4);
    s.pole([x + 1, 3.7, mid - 2.7], [x + 1, 3.7, mid + 2.6], 0.17, IRON, 0.17, 4);
  });

  /* Cacti, sprouting one at a time */

  {
    const shapes = [0, 1].map(() => {
      const s = new Sculpt();
      props.cactus(s, rand, 6);
      const g = s.geometry(), col = g.attributes.color;
      for (let i = 0; i < col.array.length; i++) col.array[i] = Math.min(1, col.array[i] * [1.2, 1.32, 1][i % 3]);
      return g;
    });
    const meshes = shapes.map((g, k) => world.instanced(g, solid, Math.ceil(CACTI.length / 2)));
    const cacti = CACTI.map(([b, across, ahead, tall, la, lh, born], i) => {
      const at = new Vector3(...spot3(b, across, ahead, groundAt(across) - 0.1));
      const dir = new Vector3((lh + la) * R, 1, (lh - la) * R).normalize();
      const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), rand() * 6.28));
      return { at, turn, born, k: -1, size: tall / 7.4, mesh: meshes[i % 2], n: i >> 1 };
    });
    const m = new Matrix4(), size = new Vector3();
    meshes.forEach((mesh) => {
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    });
    parts.push({ from: 134, to: 153, meshes });
    move(134, 153, (b) => {
      for (const c of cacti) {
        const t = b - c.born;
        const k = t < 0 ? 0 : t < 0.2 ? 0.1 : t < 0.3 ? 0.1 + (t - 0.2) * 9 : 1;
        if (k === c.k) continue;
        c.k = k;
        c.mesh.setMatrixAt(c.n, m.compose(c.at, c.turn, size.setScalar(k * c.size)));
        c.mesh.instanceMatrix.needsUpdate = true;
      }
    });
  }
  part(139, 153, (s) => {
    for (const [b, across, ahead, wide] of [[142, 7.8, -0.5, 1], [141, 7.5, 0.5, 0.8], [143, 6, 2, 0.9], [144, 8.5, -1, 1], [145, -5.5, 1, 0.8]]) {
      s.at({ ...beside(b, across, ahead), y: groundAt(across) + wide * 0.4 }, () => s.rock(rand, wide, wide, wide, "#b4bd3e", { rough: 0.06, low: "#5c6a26" }));
    }
  });

  /* The red balloon */

  part(123.5, 139, () => {
    const s = new Sculpt();
    s.at({ y: 1.3, s: 0.75 }, () => props.balloon(s, rand, "#ff7050", 3.1));
    const mesh = loose(s, 0, 0, 0);
    // [beat, across, height of its middle]
    const KEYS = [[128, 5, 0.5], [132, 3.8, 1.2], [134, 2.7, 2.8], [135.5, 2.1, 6.3], [136, 1.7, 7.6], [137.2, 0.3, 10.2], [138.5, -0.5, 17]];
    const c = centre(136);
    move(123.5, 139, (b, t) => {
      let i = 1;
      while (i < KEYS.length - 1 && KEYS[i][0] < b) i++;
      const [f, a, y] = KEYS[i - 1], [g, d, z] = KEYS[i];
      const k = Math.max(0, Math.min(1, (b - f) / (g - f))), across = a + (d - a) * k;
      mesh.position.set(c.x + across * R, y + (z - y) * k - 4.7, c.z - across * R);
      mesh.rotation.z = Math.sin(t * 0.8) * 0.04;
    });
    return [mesh];
  });

  /* Dust blowing across as the desert appears */

  part(124, 131.5, () => {
    const mat = basic({ map: glow("#ffdca4", "#ffe2b0"), transparent: true, opacity: 0, depthWrite: false });
    const card = new PlaneGeometry(1, 0.7);
    const puffs = [[128.5, 7, 0, 3, 11], [129, -3, 2, 4, 13], [130, 3, 1, 6, 12], [131, -8, 3, 3, 14], [131.5, 9, 0, 5, 12], [129.5, 0, 4, 7, 10]].map(([b, across, ahead, y, wide], i) => {
      const mesh = new Mesh(card, mat);
      return { mesh, at: beside(b, across, ahead), y, wide, i };
    });
    move(124, 131.5, (b) => {
      const k = Math.max(0, (b - 124.6) / 6.4);
      mat.opacity = 1 - ease(b, 127.5, 131);
      for (const p of puffs) {
        p.mesh.position.set(p.at.x - k * 6 * R, p.y + k * 2, p.at.z + k * 6 * R);
        p.mesh.scale.setScalar(p.wide * (1.3 + k));
        p.mesh.quaternion.copy(world.camera.quaternion);
      }
    });
    return puffs.map((p) => p.mesh);
  });

  /* The fallen "A", grey far off and navy close to */

  part(151, 163.6, () => {
    const s = new Sculpt();
    // Its shape, one unit tall from the feet to the peak, seen from the front
    const plate = (outline, deep = 0.22) => {
      const front = outline.map(([x, y]) => [x, y, deep]), back = outline.map(([x, y]) => [x + 0.06, y + 0.05, -deep]);
      for (let i = 1; i < front.length - 1; i++) s.tri(front[0], front[i], front[i + 1], "#ffffff");
      front.forEach((p, i) => {
        const j = (i + 1) % front.length;
        s.quad(front[j], p, back[i], back[j], "#c4c4c4");
      });
    };
    plate([[-1.02, -1], [-0.66, -1], [0, -0.27], [0.02, 0.02], [-0.16, 0.01]]);
    plate([[0, -0.27], [0.46, -0.93], [0.88, -1.02], [0.02, 0.02]], 0.18);
    plate([[-0.5, -0.45], [-0.33, -0.2], [-0.19, -0.19], [-0.38, -0.42]], 0.3);
    plate([[-0.2, -0.12], [-0.08, 0.1], [0.1, 0.08], [-0.02, -0.14]], 0.3);
    plate([[-0.62, -0.95], [-0.42, -0.72], [-0.2, -0.94], [-0.36, -1]], 0.34);
    const mesh = s.mesh(solid, false);
    const col = mesh.geometry.attributes.color;
    const base = col.array.slice();
    const grey = rgb("#9a8468"), navy = rgb("#5c68a0");
    // Where its peak shows in the recording, and how tall it looks: [beat, x, y, height] on a 960 by 540 view
    const KEYS = [[151, 570, -8, 46], [152, 575, 10, 60], [154, 581, 12, 80], [157, 612, 28, 108], [160, 614, 98, 128], [162, 620, 238, 108], [163.6, 660, 500, 105]];
    const spot = new Vector3();
    let was = -1;
    move(151, 163.6, (b) => {
      let i = 1;
      while (i < KEYS.length - 1 && KEYS[i][0] < b) i++;
      const p = KEYS[i - 1], q = KEYS[i], k = Math.max(0, Math.min(1, (b - p[0]) / (q[0] - p[0])));
      const x = p[1] + (q[1] - p[1]) * k, y = p[2] + (q[2] - p[2]) * k, tall = p[3] + (q[3] - p[3]) * k;
      const cam = world.camera, f = 270 * cam.projectionMatrix.elements[5];
      // As far off as puts its feet on the sand
      spot.set((x - 480) / f, (270 - y - tall) / f, -1).applyQuaternion(cam.quaternion);
      const far = spot.y < -0.02 ? Math.min(45, Math.max(14, (-1.2 - cam.position.y) / spot.y)) : 45;
      const near = Math.min(far, 45 - 32 * ease(b, 156, 160));
      mesh.position.set((x - 480) / f, (270 - y) / f, -1).multiplyScalar(near).applyQuaternion(cam.quaternion).add(cam.position);
      mesh.quaternion.copy(cam.quaternion);
      mesh.scale.setScalar((tall / f) * near);
      const n = Math.round(ease(b, 157.5, 161.5) * 40) / 40;
      if (n === was) return;
      was = n;
      for (let v = 0; v < col.array.length; v++) col.array[v] = base[v] * (grey[v % 3] + (navy[v % 3] - grey[v % 3]) * n);
      col.needsUpdate = true;
    });
    return [mesh];
  });

  /* The navy wall the desert ends in */

  part(150, 170.5, () => {
    const s = new Sculpt();
    const TONES = ["#5a66a0", "#535e8e", "#48527e", "#475280", "#424c76"];
    for (const [b, deep, tone, outline] of WALL) {
      const front = outline.map(([across, y]) => spot3(Math.floor(b), across, (b % 1) * level.upb, y));
      const back = front.map(([x, y, z]) => [x + deep * R, y, z + deep * R]);
      const mid = [0, 1, 2].map((k) => front.reduce((t, p) => t + p[k], 0) / front.length);
      // A blunt point on the face that looks back at the camera
      const tip = [mid[0] - 1.2 * R, mid[1], mid[2] - 1.2 * R];
      // Wound so the face looks back down the way.
      const turn = outline.reduce((t, [a, y], i) => {
        const [c, z] = outline[(i + 1) % outline.length];
        return t + (a * z - c * y);
      }, 0) < 0;
      const tri = (p, q, r, colour) => (turn ? s.tri(p, q, r, colour) : s.tri(p, r, q, colour));
      front.forEach((p, i) => {
        const j = (i + 1) % front.length;
        tri(tip, p, front[j], shade(TONES[tone], 0.92 + (i % 3) * 0.09));
        tri(p, back[i], back[j], TONES[tone]);
        tri(p, back[j], front[j], TONES[tone]);
      });
    }
    // Lost in a sandy haze until it is near
    const mesh = s.mesh(solid, false);
    const col = mesh.geometry.attributes.color;
    const base = col.array.slice(), dust = rgb("#8a7658");
    let was = -1;
    move(150, 170.5, (b) => {
      const n = Math.round((1 - ease(b, 158, 165)) * 30) / 30;
      if (n === was) return;
      was = n;
      for (let v = 0; v < col.array.length; v++) col.array[v] = base[v] + (dust[v % 3] - base[v]) * n * 0.7;
      col.needsUpdate = true;
    });
    return [mesh];
  });
}
