// The Journey: the garden in the sky

import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Matrix4, Mesh, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from "../../../vendor/three.min.js";
import * as props from "../props.js";
import { mixed, painted, rgb, Sculpt } from "../sculpt.js";
import { clamp01, ease, FIRST, hanging } from "./kit.js";
import { LAWN, skyShapes, slatFlat } from "./shapes.js";

const GRASS = "#c9ea74", ROCK = "#a7b0ae";
const TOP = "#c8e86f", LIT = "#8e9392", SHADE = "#6c7372", MIST = "#dff5f3";
const R = Math.SQRT1_2;
const TAN = Math.tan((40 * Math.PI) / 180), WIDE = 16 / 9; // the recording's view, for things placed on screen

// Outlines as [across, ahead] from beat 236, traced from the recording.
const LEFT = [
  [-20, [[60, 30], [72, 74], [126, 76], [170, 78], [170, 26], [97, 23], [72, 22]]],
  [-20, [[70, 85], [72, 108], [54, 110], [54, 150], [72, 152], [76, 170], [110, 174], [230, 170], [230, 88], [98, 88]]],
  [-18, [[99, 176], [110, 181], [107, 226], [240, 226], [240, 186], [170, 181], [165, 174]]],
  [-18, [[52, 196], [58, 250], [90, 264], [230, 262], [230, 234], [100, 232], [78, 196]]],
  [-26, [[44, 24], [46, 57], [56, 51], [50, 26]]],
  [-30, [[38, 66], [40, 96], [48, 92], [45, 68]]],
];
const RIGHT = [
  [-14, [[-72, 8], [-80, -40], [-74, -48], [-80, -100], [-220, -100], [-220, 8]]],
  [-14, [[-64, 36], [-76, 93], [-83, 127], [-117, 147], [-220, 140], [-220, 15], [-76, 15], [-66, 20], [-67, 32], [-83, 31], [-106, 48], [-82, 48]]],
  [-13, [[-50, 113], [-52, 186], [-70, 182], [-62, 159], [-80, 155], [-72, 112]]],
  [-14, [[-54, 196], [-56, 264], [-210, 264], [-210, 152], [-120, 150], [-80, 172]]],
  [-28, [[-44, 112], [-44, 140], [-52, 138], [-52, 114]]],
];

// Splits any simple outline into triangles.
function ears(poly) {
  const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let total = 0;
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; total += p[0] * q[1] - q[0] * p[1]; });
  const left = total > 0 ? [...poly] : [...poly].reverse();
  const out = [];
  while (left.length > 3) {
    const n = left.length;
    let found = 1;
    for (let i = 0; i < n; i++) {
      const a = left[(i + n - 1) % n], b = left[i], c = left[(i + 1) % n];
      if (turn(a, b, c) <= 0) continue;
      if (left.some((p) => p !== a && p !== b && p !== c && turn(a, b, p) >= 0 && turn(b, c, p) >= 0 && turn(c, a, p) >= 0)) continue;
      found = i;
      break;
    }
    out.push([left[(found + n - 1) % n], left[found], left[(found + 1) % n]]);
    left.splice(found, 1);
  }
  out.push(left);
  return { tris: out, ring: total > 0 ? poly : [...poly].reverse() };
}

// A canvas drawing as a texture
function paint(size, draw) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function sky(kit) {
  const { world, level, rand, pick, any, reach, rising: lift, piece, spot: along, beside, group, solid, flat, owned, basic, part, parts, move, loose, cloud } = kit;
  const shapes = skyShapes(level);

  // World [x, z] of a place given from beat `b`
  const xz = (b, across, ahead) => { const p = beside(b, across, ahead); return [p.x, p.z]; };
  const unlit = basic({ vertexColors: true });
  const free = (x, z, r) => level.tiles.every((t) => x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r);
  const addPart = (from, to, meshes) => {
    meshes.forEach((m) => group.add(m));
    parts.push({ from, to, meshes });
  };

  // Far things come out of the haze instead of popping up: faint first, then solid.
  const hazed = (o) => {
    const m = world.haze.add(painted({ transparent: true, opacity: 0, ...o }));
    owned.push(m);
    return m;
  };
  const faint = basic({ vertexColors: true, transparent: true, opacity: 0 });
  const veiled = hazed(), veiledShip = hazed();
  const emerge = (meshes, from, to, thin, full = solid) => {
    for (const m of meshes) {
      m.renderOrder = -1;
      m.userData.also = full;
    }
    move(from - 100, 400, (b) => {
      const k = ease(b, from, to);
      thin.opacity = k;
      for (const m of meshes) m.material = k < 1 ? thin : full;
    });
  };

  // A flat floor on any outline, facing up
  const floor = (s, ring, y, colour) => {
    for (const [a, b, c] of ears(ring).tris) s.tri([a[0], y, a[1]], [c[0], y, c[1]], [b[0], y, b[1]], colour);
  };
  // A long slab with sheer faces that fade into the mist
  const cliff = (s, ring, top) => {
    const out = ears(ring).ring;
    floor(s, ring, top, TOP);
    out.forEach((a, i) => {
      const c = out[(i + 1) % out.length];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      const lit = ((c[1] - a[1]) * 0.95 + (c[0] - a[0]) * 0.32) / len;
      const tone = mixed(SHADE, LIT, clamp01(lit * 1.5 + 0.4));
      const levels = [[top, tone], [top - 16, mixed(tone, MIST, 0.08)], [top - 34, mixed(tone, MIST, 0.6)], [top - 55, MIST]];
      for (let k = 0; k < 3; k++) {
        const [y, hi] = levels[k], [y2, lo] = levels[k + 1];
        s.quad([a[0], y, a[1]], [c[0], y, c[1]], [c[0], y2, c[1]], [a[0], y2, a[1]], hi, lo);
      }
    });
  };
  {
    const s = new Sculpt();
    for (const [top, ring] of [...LEFT, ...RIGHT]) cliff(s, ring.map(([a, h]) => xz(236, a, h)), top);
    const mesh = s.mesh(unlit, false);
    addPart(203, 400, [mesh]);
    emerge([mesh], 203, 209.5, faint, unlit);
  }

  /* The rope bridge */

  {
    const s = new Sculpt();
    const g = level.segments.find((q) => Math.abs(q.beat - FIRST - 209.5) < 0.01);
    const along = g.dir === 0;
    s.at({ x: g.x, y: -0.02, z: g.z, ry: along ? 0 : -Math.PI / 2 }, () => props.ladder(s, g.len, 3.3));
    // Long ropes tied across it, off to the left
    for (const [h, a, h2, y] of [[1.4, 75, -28, -4], [-1.8, 70, -18, -3], [-4.6, 70, -13, -2]]) {
      const [x, z] = xz(213.5, 0, h), [x2, z2] = xz(213.5, a, h2);
      s.pole([x, -0.35, z], [x2, y, z2], 0.09, "#a49a8e", 0.09, 3);
    }
    // and to the airship
    for (const [h, a2, h2] of [[4, -13, 6], [-2, -14, 2], [10, -12, 10]]) {
      const [x, z] = xz(213.5, -1.7, h), [x2, z2] = xz(213.5, a2, h2);
      s.pole([x, -0.35, z], [x2, 3.4, z2], 0.06, "#bdb4a8", 0.06, 3);
    }
    const mesh = s.mesh(solid);
    addPart(204.5, 228, [mesh]);
    emerge([mesh], 204.5, 209.3, veiled);
  }
  {
    const s = new Sculpt();
    props.airship(s, rand);
    const [x, z] = xz(213.5, -17.5, 8);
    const mesh = loose(s, x, 2.5, z);
    addPart(199, 232, [mesh]);
    emerge([mesh], 199, 205, veiledShip);
    move(196, 232, (b, t) => {
      // It settles lower and drifts in a little as the camera draws level.
      const low = ease(b, 206, 213), near = ease(b, 211, 216) * (1 - ease(b, 219, 224));
      mesh.position.set(x + near * 1.6 * R, 2.5 - low * 2.2 + Math.sin(t * 0.7) * 0.3, z - near * 1.6 * R);
      mesh.rotation.z = Math.sin(t * 0.5) * 0.012;
    });
  }

  /* Rock beside the path */

  // An irregular faceted rock under an uneven top, narrowing to a point below
  const chunk = (s, { ring, top, deep }) => {
    const out = ears(ring).ring;
    const cx = out.reduce((t, p) => t + p[0], 0) / out.length, cz = out.reduce((t, p) => t + p[1], 0) / out.length;
    const up = out.map(([x, z, y]) => [x, y, z]);
    const mid = out.map(([x, z]) => {
      const k = pick(0.95, 1.15);
      return [cx + (x - cx) * k, top - deep * pick(0.2, 0.45), cz + (z - cz) * k];
    });
    const end = [cx + pick(-1, 1), top - deep, cz + pick(-1, 1)];
    for (const [a, b, c] of ears(out).tris) {
      const p = (q) => up[out.indexOf(q)];
      s.tri(p(a), p(c), p(b), any([ROCK, "#b0b9b7", "#9da6a5"]));
    }
    up.forEach((p, i) => {
      const j = (i + 1) % up.length;
      s.tri(p, mid[i], mid[j], ROCK).tri(p, mid[j], up[j], ROCK);
      s.tri(mid[i], end, mid[j], ROCK);
    });
  };
  for (const [from, to, { chunks, floors }] of [[204, 248, shapes.near], [244, 300, shapes.far]]) {
    const s = new Sculpt();
    // The far ones rise out of the mist ahead of the line.
    const start = from < 210 ? from : 236, list = [];
    const up = (ring, top, draw) => {
      if (from < 210) return draw();
      const x = ring.reduce((t, p) => t + p[0], 0) / ring.length, z = ring.reduce((t, p) => t + p[1], 0) / ring.length;
      piece(s, list, draw, Math.max(start, reach(x, z) - 10) + rand() * 0.6, top + 45, Infinity, 0, 2.5);
    };
    for (const c of chunks) up(c.ring, c.top, () => chunk(s, c));
    for (const f of floors) up(f.ring, f.y, () => floor(s, f.ring, f.y, GRASS));
    const mesh = s.mesh(solid);
    addPart(start, to, [mesh]);
    if (from < 210) emerge([mesh], from, 209.3, hazed());
    else lift(mesh, list, start, to);
  }
  // The lawn, once the slats have made it
  part(233.2, 300, () => {
    const s = new Sculpt();
    s.prism(shapes.lawn, -1.5, LAWN.top, { cap: "#d0ef76", high: "#8fae55", low: "#77855f" });
    const mesh = s.mesh(solid);
    // It starts thin, hidden inside the flat slats, and thickens as they melt into it.
    move(233.2, 300, (b) => {
      mesh.scale.y = 0.6 + 0.4 * ease(b, 233.3, 234.2);
      mesh.position.y = LAWN.top * (1 - mesh.scale.y) - 0.01;
    });
    return [mesh];
  });

  /* Yellow slats that untwist into the lawn */

  {
    const bar = new Sculpt();
    bar.box(8.4, 0.95, 1.2, "#ffffff", "#d3b450", "#ad9136", true);
    const COUNT = LAWN.slats;
    const slats = world.instanced(bar.geometry(), basic({ vertexColors: true }), COUNT);
    const yellow = new Color("#f8dc52"), green = new Color("#cbec76"), tint = new Color();
    const where = Array.from({ length: COUNT }, (_, i) => beside(236, 0, LAWN.from + (i + 0.5) * LAWN.slat));
    const yaw = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 4), roll = new Quaternion();
    const axis = new Vector3(R, 0, R), at = new Vector3(), size = new Vector3(), m = new Matrix4();
    addPart(222.5, 234.7, [slats]);
    move(222.5, 234.7, (b) => {
      for (let i = 0; i < COUNT; i++) {
        const flatten = ease(b, ...slatFlat(i));
        // Each a little further round than the last, so together they make a twist
        const turn = (1 - flatten) * (((0.5 + i * 0.44 + b * 0.35) % Math.PI) - Math.PI / 2);
        const grow = ease(b, 222.5 + i * 0.045, 223.3 + i * 0.045);
        const melt = ease(b, 233.7, 234.6); // sinks into the lawn, which has grown round it by then
        roll.setFromAxisAngle(axis, turn).multiply(yaw);
        at.set(where[i].x + melt * 0.35, LAWN.top - 0.475 - melt * 0.06, where[i].z + melt * 0.35);
        const narrow = grow * (0.68 + 0.82 * flatten) * (1 - melt * 0.02); // as wide as the lawn once flat
        m.compose(at, roll, size.set(narrow, grow, grow * (0.6 + 0.86 * flatten)));
        slats.setMatrixAt(i, m);
        slats.setColorAt(i, tint.copy(yellow).lerp(green, ease(b, 229 + i * 0.05, 233)));
      }
      slats.instanceMatrix.needsUpdate = slats.instanceColor.needsUpdate = true;
    });
  }

  /* Islands */

  // Far islands: flat tops over pale rock, all the way down in the mist
  const pale = (s, ring, top, deep, grass, stone) => {
    const out = ears(ring).ring;
    const cx = out.reduce((t, p) => t + p[0], 0) / out.length, cz = out.reduce((t, p) => t + p[1], 0) / out.length;
    floor(s, ring, top, grass);
    out.forEach((a, i) => {
      const c = out[(i + 1) % out.length];
      const under = (p) => [cx + (p[0] - cx) * 0.6, top - deep * 0.35, cz + (p[1] - cz) * 0.6];
      const tone = mixed(stone, MIST, i % 3 * 0.14);
      s.quad([a[0], top, a[1]], [c[0], top, c[1]], under(c), under(a), tone, mixed(tone, MIST, 0.4));
      s.tri(under(a), under(c), [cx, top - deep, cz], mixed(tone, MIST, 0.4), mixed(tone, MIST, 0.4), MIST);
    });
  };
  {
    const s = new Sculpt();
    // The island beside the path, far below, and one further off
    const near = [[-22, 69], [-33, 82], [-56, 79], [-66, 66], [-64, 47], [-47, 25], [-36, 26], [-27, 35], [-23, 53]];
    pale(s, near.map(([a, h]) => xz(236, a, h)), -55, 34, "#d2ee96", "#a9bdb8");
    pale(s, [[95, 183], [86, 208], [67, 202], [60, 178], [69, 159], [86, 166]].map(([a, h]) => xz(236, a, h)), -44, 30, "#d8f0a8", "#b4c9c6");
    // Their sagging bridges
    const span = (a, ay, b, by, sag) => {
      const [x, z] = xz(236, a[0], a[1]), [x2, z2] = xz(236, b[0], b[1]);
      s.at({ x, y: ay, z, ry: -Math.atan2(z2 - z, x2 - x) }, () => props.ladder(s, Math.hypot(x2 - x, z2 - z), 3.4, { sag, drop: by - ay, plank: "#8a8280", rail: "#eef2ee" }));
    };
    span([3, -55], -3, [-40, 40], -54.5, 19);
    span([-35, 78], -54.5, [66, 168], -44, 12);
    const mesh = s.mesh(unlit, false);
    addPart(205, 300, [mesh]);
    emerge([mesh], 205, 210, basic({ vertexColors: true, transparent: true, opacity: 0 }), unlit);
  }
  // Small hanging islands ahead, pink in the sun
  {
    const s = new Sculpt();
    for (const [a, y, h, w, deep] of [[6.7, -24, 110, 17, 30], [-1.4, -11, 170, 18, 30], [-25, -32, 90, 7, 15], [42, -27, 130, 13, 13], [5.9, -5, 190, 12, 14]]) {
      const [x, z] = xz(236, a, h);
      s.at({ x, y, z, ry: rand() * 6 }, () => props.island(s, rand, w, deep, "#dbe680", "#d3a48c", "#e88a66"));
    }
    const mesh = s.mesh(solid, false);
    addPart(204, 236, [mesh]);
    emerge([mesh], 204, 210, hazed());
  }

  // The pyramid's island: gold under its left side, red-brown under its right
  const { x: px, z: pz, size } = level.pyramid, mx = px + size / 2, mz = pz + size / 2;
  {
    const rim = shapes.disc, N = rim.length;
    const s = new Sculpt(), glow = new Sculpt();
    floor(s, rim, -0.13, GRASS);
    const at = (p, k, y) => [mx + (p[0] - mx) * k, y, mz + (p[1] - mz) * k];
    rim.forEach((a, i) => {
      const c = rim[(i + 1) % N];
      s.quad(at(a, 1, -0.13), at(c, 1, -0.13), at(c, 0.93, -4 - (i % 3)), at(a, 0.93, -4 - ((i + 2) % 3)), ROCK);
      const left = clamp01(((a[0] + c[0]) / 2 - mx - ((a[1] + c[1]) / 2 - mz)) / 36 + 0.5);
      const warm = mixed("#ae8278", "#e6c878", left), low = mixed(warm, MIST, 0.45);
      const y = -4 - ((i + 2) % 3), y2 = -4 - (i % 3), deep = -13 - (i % 2) * 4, deep2 = -13 - ((i + 1) % 2) * 4;
      glow.tri(at(a, 0.93, y), at(c, 0.93, y2), at(a, 0.6, deep), mixed(warm, "#8f9691", 0.45));
      glow.tri(at(c, 0.93, y2), at(c, 0.6, deep2), at(a, 0.6, deep), warm, mixed(warm, "#ffffff", 0.08), warm);
      glow.tri(at(a, 0.6, deep), at(c, 0.6, deep2), [mx, -34, mz], shadeOf(warm, i), shadeOf(warm, i), low);
    });
    const island = [s.mesh(solid), glow.mesh(unlit, false)];
    addPart(246, 400, island);
    move(246, 400, (b) => { for (const m of island) m.position.y = hanging(b); });
  }

  // Mountains behind it, flat faced and pointed
  {
    const s = new Sculpt();
    const peak = (outline, h) => {
      const ring = outline.map(([a, y]) => { const [x, z] = xz(236, a, h); return [x, y, z]; });
      const n = ring.length;
      const top = ring.reduce((t, p) => (p[1] > t[1] ? p : t));
      const [bx, bz] = xz(236, outline.reduce((t, p) => t + p[0], 0) / n, h - 16);
      const front = [bx, top[1] * 0.45, bz], foot = [bx, -50, bz];
      for (let i = 0; i < n - 1; i++) {
        const tone = mixed("#a9bbb8", "#c6d8d5", ((i * 5) % n) / n);
        s.tri(ring[i], front, ring[i + 1], tone);
        if (ring[i][1] < 0) s.tri(ring[i], foot, front, mixed(tone, MIST, 0.3));
      }
      s.tri(ring[n - 1], front, foot, "#b9cbc8").tri(ring[0], foot, front, "#aec0bd");
    };
    peak([[170, -26], [160, -8], [104, 14], [72, 17], [56, 32], [46, 32], [32, 28], [27, 5], [22, -30]], 200);
    peak([[-14, -35], [-23, 17], [-31, 44], [-40, 56], [-46, 54], [-60, 34], [-74, 3], [-97, -35]], 225);
    peak([[-53, -26], [-54, 23], [-103, 25], [-127, 11], [-151, -3], [-161, -8], [-174, -28]], 200);
    addPart(236, 400, [s.mesh(unlit, false)]);
  }

  /* Daisies, never on the path. Each is a bud until the line comes by. */

  {
    const petal = new Sculpt();
    const p = (r, o, y) => [Math.cos(o) * r, y, Math.sin(o) * r];
    petal.quad(p(0.2, -0.2, 0.1), p(0.2, 0.2, 0.1), p(0.86, 0.2, 0.16), p(0.86, -0.2, 0.16), "#f4f4ee", "#ffffff");
    petal.tri(p(0.86, -0.2, 0.16), p(0.86, 0.2, 0.16), p(1.05, 0, 0.12), "#ffffff");
    const heart = new Sculpt();
    for (let i = 0; i < 8; i++) {
      const at = (k) => [Math.cos((k / 8) * 6.2832) * 0.3, 0.2, Math.sin((k / 8) * 6.2832) * 0.3];
      heart.tri(at(i + 1), at(i), [0, 0.34, 0], "#f2a63c", "#f2a63c", "#f8c05c");
    }
    const spots = [];
    let fixed = 0; // how many are on the path's side, and not on the island
    const clear = (x, z, gap) => free(x, z, 0.55) && spots.every((q) => Math.hypot(q.x - x, q.z - z) > gap);
    const scatter = (count, gap, y, place) => {
      for (let i = 0, n = 0; i < 900 && n < count; i++) {
        const [x, z] = place();
        if (clear(x, z, gap)) { spots.push({ x, y, z }); n++; }
      }
    };
    scatter(80, 1.9, LAWN.top, () => xz(236, pick(1 - LAWN.wide, LAWN.wide - 1), pick(-4, 62)));
    scatter(16, 2, -0.2, () => xz(272, pick(-6, 9), pick(-26, -4)));
    fixed = spots.length;
    scatter(60, 2.4, -0.14, () => {
      // Over the whole disc, in front of the pyramid and beside it
      const t = rand() * 6.283, k = Math.sqrt(rand()) * 26;
      const x = mx + Math.cos(t) * k, z = mz + Math.sin(t) * k;
      return x > px - 1 && x < px + size + 1 && z > pz - 1 && z < pz + size + 1 ? [px, pz] : [x, z];
    });
    // The beat the line draws near each one, going up the screen
    const way = [];
    for (let b = 225; b <= 274; b += 0.1) {
      const q = along(b);
      way.push([b, (q.x + q.z) * R]);
    }
    for (const q of spots) {
      const reach = (q.x + q.z) * R - 2.5;
      q.opens = (way.find(([, far]) => far >= reach)?.[0] ?? 274) + rand() * 0.3;
      q.k = pick(0.85, 1.3);
      q.turn = rand() * 6.28;
    }
    const PETALS = 11, green = new Color("#a6d455"), white = new Color("#ffffff"), tone = new Color();
    const petalMat = world.haze.add(painted({ emissive: "#33332a", side: 2 }));
    owned.push(petalMat);
    const petalGeo = petal.geometry(), heartGeo = heart.geometry();
    const base = new Matrix4(), m = new Matrix4(), lift = new Matrix4();
    const hinge = new Matrix4().makeTranslation(0.2, 0.1, 0), unhinge = new Matrix4().makeTranslation(-0.2, -0.1, 0);
    const round = Array.from({ length: PETALS }, (_, i) => new Matrix4().makeRotationY((i / PETALS) * 6.2832));
    const up = new Vector3(0, 1, 0), turned = new Quaternion(), at = new Vector3(), wide = new Vector3();
    const lay = (list, born) => {
      const petals = world.instanced(petalGeo, petalMat, list.length * PETALS), hearts = world.instanced(heartGeo, petalMat, list.length);
      petals.castShadow = hearts.castShadow = true;
      const was = list.map(() => -1);
      const show = (b) => {
        let changed = false;
        list.forEach((q, n) => {
          const open = ease(b, q.opens, q.opens + 1.5);
          // The bud grows out of the ground first.
          const due = Math.max(born, reach(q.x, q.z) - 7) + (q.turn % 1);
          const sprout = ease(b, due, due + 1);
          if (open + sprout === was[n]) return;
          was[n] = open + sprout;
          changed = true;
          const k = q.k * (0.85 + 0.15 * open) * sprout;
          base.compose(at.set(q.x, q.y, q.z), turned.setFromAxisAngle(up, q.turn + open * 0.8), wide.set(k, k, k));
          // Closed, the petals stand up and meet over the middle.
          lift.multiplyMatrices(hinge, m.makeRotationZ((1 - open) * 1.35)).multiply(unhinge);
          tone.copy(green).lerp(white, Math.min(1, open * 1.6));
          for (let i = 0; i < PETALS; i++) {
            petals.setMatrixAt(n * PETALS + i, m.copy(base).multiply(round[i]).multiply(lift));
            petals.setColorAt(n * PETALS + i, tone);
          }
          hearts.setMatrixAt(n, m.copy(base).scale(wide.set(0.4 + 0.6 * open, 1, 0.4 + 0.6 * open)));
        });
        if (changed) petals.instanceMatrix.needsUpdate = hearts.instanceMatrix.needsUpdate = petals.instanceColor.needsUpdate = true;
      };
      show(0);
      return { meshes: [petals, hearts], show };
    };
    const lawn = lay(spots.slice(0, fixed), 232), island = lay(spots.slice(fixed), 246);
    addPart(231.5, 400, lawn.meshes);
    addPart(246, 400, island.meshes);
    move(231.5, 400, (b) => lawn.show(b));
    move(246, 400, (b) => {
      island.show(b);
      for (const mesh of island.meshes) mesh.position.y = hanging(b);
    });
  }

  /* The sun: a bloom with rays, and lens rings across the screen. Drawn straight onto the screen. */

  const onScreen = (mat, place) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.place = place;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform vec3 place;")
        .replace("#include <project_vertex>", `
          float aspect = projectionMatrix[1][1] / projectionMatrix[0][0];
          vec2 middle = vec2(place.x * min(1.0, aspect / 1.7778), place.y) * (1.0 - position.z);
          float size = place.z * min(1.0, 0.4 + aspect * 0.5) / 216.0; // smaller on tall screens
          gl_Position = vec4(middle + position.xy * size * vec2(1.0 / aspect, 1.0), 0.0, 1.0);`);
    };
    mat.customProgramCacheKey = () => "onScreen";
    return mat;
  };
  // Squares given as [how far along the line from the sun through the middle, radius, colour, strength, picture]
  const sprites = (list, map, place) => {
    const pos = [], uv = [], col = [], tone = new Color();
    for (const [k, r, colour, alpha, cell = 0, cells = 1] of list) {
      tone.set(colour);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        pos.push(a * r, b * r, k);
        uv.push((cell + (a + 1) / 2) / cells, (b + 1) / 2);
        col.push(tone.r, tone.g, tone.b, alpha);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    geo.setAttribute("color", new Float32BufferAttribute(col, 4));
    const mat = onScreen(basic({ map, vertexColors: true, transparent: true, depthTest: false, depthWrite: false, fog: false }), place);
    const mesh = new Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    return mesh;
  };
  const bloom = paint(256, (g) => {
    const disc = (r, stops) => {
      const fill = g.createRadialGradient(128, 128, 0, 128, 128, r);
      for (const [at, colour] of stops) fill.addColorStop(at, colour);
      g.fillStyle = fill;
      g.fillRect(0, 0, 256, 256);
    };
    disc(128, [[0, "rgba(255,226,170,0.95)"], [0.35, "rgba(255,196,140,0.62)"], [0.7, "rgba(255,180,134,0.24)"], [1, "rgba(255,190,150,0)"]]);
    g.translate(128, 128);
    for (let i = 0; i < 26; i++) {
      const long = 60 + ((i * 37) % 50);
      g.rotate(6.2832 / 26);
      g.fillStyle = "rgba(255,246,185,0.18)";
      g.beginPath();
      g.moveTo(0, -3);
      g.lineTo(long, 0);
      g.lineTo(0, 3);
      g.fill();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    disc(72, [[0, "#fffff6"], [0.45, "rgba(255,253,228,0.95)"], [0.72, "rgba(255,240,188,0.55)"], [1, "rgba(255,224,160,0)"]]);
  });
  // A soft disc, a hexagon and a thin ring side by side
  const lens = paint(384, (g) => {
    g.canvas.height = 128;
    const fill = g.createRadialGradient(64, 64, 0, 64, 64, 62);
    fill.addColorStop(0, "rgba(255,255,255,1)");
    fill.addColorStop(0.7, "rgba(255,255,255,0.85)");
    fill.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = fill;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = "rgba(255,255,255,0.9)";
    g.beginPath();
    for (let i = 0; i < 6; i++) g.lineTo(192 + Math.cos(i * 1.047) * 60, 64 + Math.sin(i * 1.047) * 60);
    g.fill();
    g.strokeStyle = "rgba(255,255,255,0.9)";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(320, 64, 60, 0, 6.2832);
    g.stroke();
  });
  const sunAt = { value: new Vector3() };
  const sun = sprites([[0, 180, "#ffffff", 1]], bloom, sunAt);
  const flare = sprites([
    [0.45, 13, "#f09cf2", 0.5, 0, 3], [0.8, 4, "#ffffff", 0.8, 0, 3], [1.3, 6, "#ffffff", 0.7, 0, 3],
    [1.55, 11, "#efdcff", 0.45, 1, 3], [1.8, 19, "#7593ff", 0.45, 1, 3], [2.1, 9, "#a874ff", 0.55, 1, 3],
    [2.45, 15, "#92eca4", 0.4, 1, 3], [1.75, 92, "#e8f2ff", 0.4, 2, 3], [2.0, 58, "#86a8ff", 0.14, 0, 3], [1.2, 48, "#ffffff", 0.3, 2, 3],
  ], lens, sunAt);
  // Ultra's sunbeams start where it sits on the screen.
  sun.userData.beam = { colour: [1, 0.86, 0.6], at: (camera) => [sunAt.value.x * Math.min(1, camera.aspect / 1.7778), sunAt.value.y] };
  addPart(210, 271, [sun, flare]);
  // Where it sits on the recording's screen (768 by 432), and how strong
  const PATH = [[210, 340, 60, 0, 1], [211.5, 342, 48, 0.6, 1.1], [213, 345, 40, 1, 1.2], [216, 338, 48, 1, 1.2], [220, 320, 28, 1, 1.1], [224, 285, 14, 0.8, 0.85], [230, 285, 16, 0.8, 0.85], [236, 320, 14, 1, 1], [240, 300, -40, 0.7, 1], [246, 250, -10, 0.7, 0.9], [250, 232, 40, 1, 0.85], [254, 224, 92, 1, 0.85], [258, 202, 128, 1, 0.85], [263, 154, 172, 1, 0.9], [268, -10, 156, 0.8, 1], [271, -90, 150, 0, 1]];
  // Reads a row of [beat, ...values] at beat b into `out`
  const track = (rows, b, out) => {
    let i = 1;
    while (i < rows.length - 1 && rows[i][0] < b) i++;
    const from = rows[i - 1], to = rows[i], k = clamp01((b - from[0]) / (to[0] - from[0]));
    for (let j = 1; j < from.length; j++) out[j - 1] = from[j] + (to[j] - from[j]) * k;
    return out;
  };
  const seen = [0, 0, 0, 0];
  move(210, 271, (b, t) => {
    const [u, v, strong, big] = track(PATH, b, seen);
    const pulse = b > 246 ? Math.pow(1 - (b % 1), 2) : 0;
    sunAt.value.set(u / 384 - 1, 1 - v / 216, big * (1 + pulse * 0.1 + Math.sin(t * 1.3) * 0.015));
    sun.material.opacity = strong * (0.9 + pulse * 0.1);
    flare.material.opacity = strong * (0.85 + pulse * 0.15);
  });

  // The white glow that grows over the pyramid at the end
  const lastAt = { value: new Vector3() };
  const last = sprites([[0, 1, "#ffffff", 1]], paint(128, (g) => {
    const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fill.addColorStop(0, "rgba(255,255,255,1)");
    fill.addColorStop(0.55, "rgba(255,255,255,0.95)");
    fill.addColorStop(0.75, "rgba(255,254,240,0.5)");
    fill.addColorStop(1, "rgba(255,254,240,0)");
    g.fillStyle = fill;
    g.fillRect(0, 0, 128, 128);
  }), lastAt);
  /* Butterflies: four long wings each */

  const wings = new Sculpt();
  for (const k of [-1, 1]) {
    for (const end of [-1, 1]) {
      const tip = [k * 0.82, 0, end * (end < 0 ? 0.72 : 0.55)];
      const a = [k * 0.32, 0.04, end * (end < 0 ? 0.52 : 0.46)], c = [k * 0.68, 0, end * 0.2];
      const face = (p, q, r, colour) => (k * end > 0 ? wings.tri(p, r, q, colour) : wings.tri(p, q, r, colour));
      face([0, 0, 0], a, tip, "#ffffff");
      face([0, 0, 0], tip, c, "#dcdcdc");
    }
  }
  const wingGeo = wings.geometry();
  const flutter = cloud(234, 400, wingGeo, basic({ vertexColors: true, side: 2 }), 130, [58, 17, 58], (d, t, b) => {
    const k = (0.4 + d.k * 0.6) * ease(b, 235, 239);
    const flap = Math.abs(Math.sin(t * (9 + d.k * 4) + d.i));
    return {
      dx: Math.sin(t * 0.8 + d.i) * 2.5, dy: Math.sin(t * 1.3 + d.i * 2) * 1.4 + t * 0.3, dz: Math.cos(t * 0.7 + d.i * 3) * 2.5,
      rx: 0.7, ry: d.i + t * (d.k - 0.5) * 1.4, rz: 0.2, sx: k * (0.25 + flap * 0.75), sy: k, sz: k,
    };
  });
  const tint = new Color();
  for (let i = 0; i < 130; i++) flutter.setColorAt(i, tint.set(any(["#f5960d", "#f5960d", "#ed6263", "#f7dd8c", "#ffffff", "#ffffff"])));

  // The ones that cross close to the camera: [beat, across the screen, down it, width in pixels]
  const CROSS = [
    ["#ee5a5c", [[243.55, 330, 470, 62], [243.9, 192, 304, 66], [244.1, 40, 168, 76], [244.35, -90, 40, 76]]],
    ["#ffffff", [[249.6, 30, 240, 34], [249.9, 165, 160, 48], [250.4, 270, 100, 34]]],
    ["#f8930c", [[250.9, 420, 500, 100], [251.2, 322, 420, 130], [251.5, 282, 318, 160], [251.7, 90, 80, 120], [251.9, -110, -20, 110]]],
    ["#f8930c", [[253.5, -60, -20, 62], [254, 42, 44, 62], [254.6, 130, 140, 40]]],
    ["#ffffff", [[253.6, 830, 20, 56], [254, 750, 56, 56], [254.6, 640, 120, 44]]],
    ["#ffffff", [[262.9, 420, 370, 70], [263.2, 384, 240, 84], [263.4, 390, 176, 70], [263.6, 424, 80, 104], [263.95, 500, -80, 100]]],
    ["#ffffff", [[266.6, 690, 340, 60], [267, 620, 230, 70], [267.45, 540, 100, 48]]],
    ["#f8930c", [[267.6, 330, 240, 36], [268, 232, 176, 42], [268.3, 120, 168, 38], [268.9, -60, 150, 38]]],
  ];
  const DEEP = 9, spot = [0, 0, 0], tilt = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 1.15), lean = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 0.4);
  // Each carries on a little past both ends of its path, so it flies in and out.
  const past = (a, b, when) => [when, ...a.slice(1, 3).map((v, i) => v + (v - b[i + 1]) * 1.5), 0];
  for (const [colour, path] of CROSS) {
    const end = path.length - 1;
    const rows = [past(path[0], path[1], path[0][0] - 0.8), ...path, past(path[end], path[end - 1], path[end][0] + 0.8)];
    const from = rows[0][0], to = rows[rows.length - 1][0];
    const mesh = new Mesh(wingGeo, basic({ color: colour, vertexColors: true, side: 2 }));
    mesh.frustumCulled = false;
    addPart(from, to, [mesh]);
    move(from, to, (b, t) => {
      const [u, v, wide] = track(rows, b, spot), cam = world.camera;
      const tall = Math.max(1, 1 / (cam.projectionMatrix.elements[5] * TAN)); // phones see further up and down
      mesh.position.set((u / 384 - 1) * TAN * WIDE * DEEP, (1 - v / 216) * TAN * tall * DEEP, -DEEP).applyMatrix4(cam.matrixWorld);
      mesh.quaternion.copy(cam.quaternion).multiply(lean).multiply(tilt);
      const k = ((wide / 216) * TAN * DEEP) / 1.64;
      mesh.scale.set(k * (0.45 + 0.55 * Math.abs(Math.sin(t * 13))), k, k);
    });
  }

  /* Mist rolling in the chasm, far below */

  {
    const puff = paint(128, (g) => {
      for (let i = 0; i < 16; i++) {
        const x = 64 + pick(-30, 30), y = 64 + pick(-22, 22), r = pick(14, 32);
        const fill = g.createRadialGradient(x, y, 0, x, y, r);
        const tone = i % 3 ? "255,255,255" : "188,208,205";
        fill.addColorStop(0, `rgba(${tone},0.75)`);
        fill.addColorStop(1, `rgba(${tone},0)`);
        g.fillStyle = fill;
        g.fillRect(0, 0, 128, 128);
      }
    });
    const card = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mist = world.instanced(card, basic({ map: puff, transparent: true, opacity: 0.7, depthWrite: false, fog: false }), 54);
    const bits = Array.from({ length: 54 }, (_, i) => {
      const p = beside(208 + i * 1.5, (i % 2 ? 1 : -1) * pick(5, 30), 0);
      return { x: p.x, y: -pick(14, 30), z: p.z, w: pick(14, 26), phase: rand() * 6.28 };
    });
    addPart(207, 400, [mist]);
    move(207, 400, (b, t) => {
      mist.material.opacity = 0.7 * ease(b, 207, 210);
      bits.forEach((d, i) => {
        const k = 1 + Math.sin(t * 0.4 + d.phase) * 0.14;
        world.place(mist, i, d.x + Math.sin(t * 0.22 + d.phase) * 2.5, d.y + Math.sin(t * 0.31 + i) * 0.8, d.z + Math.cos(t * 0.17 + i) * 2.5, d.w * k, 1, d.w * 0.8 * k);
      });
      mist.instanceMatrix.needsUpdate = true;
    });
  }

  /* Balloons let go when the line is inside */

  const ball = new Sculpt();
  ball.rock(rand, 1.9, 2.4, 1.9, "#ffffff", { rough: 0.02, low: [0.8, 0.8, 0.8], detail: 1 });
  const COUNT = 40;
  const bunch = world.instanced(ball.geometry(), basic({ vertexColors: true }), COUNT);
  for (let i = 0; i < COUNT; i++) bunch.setColorAt(i, tint.set(i === 2 ? "#ee6a50" : any(["#f3e2a0", "#efd58c", "#f7ebbd"])));
  // The line may stop before the glow is due, so it counts seconds from the release
  addPart(273, 400, [bunch, last]);

  let rising = 0, before = 0;
  move(273, 400, (b, t) => {
    const dt = Math.max(0, t - before);
    before = t;
    rising = b > 273.6 ? rising + dt : 0;
    const shine = ease(rising, 2.4, 4.6);
    lastAt.value.set(264 / 384 - 1, 1 - 20 / 216, (90 + 45 * shine) * shine);
    last.material.opacity = shine;
    for (let i = 0; i < COUNT; i++) {
      const age = rising - i * 0.13;
      const k = age > 0 ? Math.min(1, age * 2) : 0;
      const up = Math.max(0, age) * (2.4 + (i % 5) * 0.35);
      // Out sideways across the screen as they climb
      const side = Math.sin(i * 2.4) * Math.min(up * 0.8, 15 + (i % 9));
      const deep = Math.cos(i * 1.7) * Math.min(up * 0.2, 5);
      world.place(bunch, i, mx - 4 + (side + deep) * R, 4 + up, mz - 4 + (deep - side) * R, k, k, k);
    }
    bunch.instanceMatrix.needsUpdate = true;
  });
}

// Every other facet under the big island a touch darker
function shadeOf(colour, i) {
  return rgb(colour).map((v) => v * (i % 2 ? 0.86 : 1));
}
