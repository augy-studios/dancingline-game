// The city, beats 125.25 to 150, cut in all at once.

import {
  BufferGeometry, CanvasTexture, Float32BufferAttribute, Matrix4, Mesh, Quaternion, SRGBColorSpace, Vector3,
} from "../../../vendor/three.min.js";
import { rgb, Sculpt } from "../sculpt.js";

const R = Math.SQRT1_2;
const CUT = 125.249, GONE = 158;
// Ground is painted over this stretch of the world: x from, z from, width, depth
const X0 = 420, Z0 = 520, WIDE = 300, LONG = 320, SCALE = 6;
// The road ends at the stepwell: this side of x, and short of this much up the screen
const EDGE_X = 625.6, EDGE_T = 969;
// A place as the inventory has it: `a` to screen left, `t` up the screen
const wx = (a, t) => (a + t) * R, wz = (a, t) => (t - a) * R;

/* The layout, traced from the recording. Boxes are [x0, x1, z0, z1]. */

const ROADS = [[480, 546, 628.4, 639.2], [547.6, 556.6, 590, 700], [556, 620, 655, 661.4], [480, 570, 699, 707], [612.5, 625.6, 720, 840]];
// The long avenue the line runs down, as [a from, a to, t from, t to]
const AVENUE = [-83.4, -69.2, 876, EDGE_T];
const GRASS = [[537, 545, 621, 626], [526, 535.5, 641, 646], [549.8, 552, 640, 647], [559, 567, 666, 674], [549, 556, 670, 675],
  [561, 581, 662.6, 664], [520, 543, 653, 657], [500, 526, 640.6, 643], [560, 590, 649, 653], [533, 544, 668, 694], [486, 570, 716, 719]];
// Stripes across a road: [x, z, along x?, width of the road]
const ZEBRAS = [[545, 633.8, true, 10], [552.1, 652.5, false, 9], [561, 658.2, true, 6], [552.1, 624.5, false, 9]];
// Tower blocks: [x0, x1, z0, z1, height]
const TOWERS = [
  [518, 529, 643, 654, 14], [505, 515, 611, 625, 16], [530, 540, 607, 621, 12], [556, 569, 607, 624, 15], [568.5, 579, 665, 675, 17],
  [550, 564, 680, 691, 14], [527, 540, 662, 678, 13], [506, 522, 664, 684, 22], [573, 590, 627, 645, 18], [490, 505, 600, 622, 24],
  [500, 516, 682, 696, 26], [528, 546, 718, 736, 26], [604, 618, 632, 650, 26], [592, 610, 753, 772, 44], [584, 606, 780, 802, 36],
  [596, 611, 812, 834, 46], [556, 580, 756, 782, 40],
];
// Towers square to the avenue: [a0, a1, t0, t1, height]
const AVENUE_TOWERS = [
  [-66, -55, 877, 889, 15], [-66, -50, 893, 910, 34], [-67, -51, 913, 929, 26], [-66, -50, 932, 946, 32], [-67, -48, 950, 966, 24],
  [-95, -85.5, 882, 894, 12], [-104, -87, 934, 950, 24], [-103, -86, 953, 966, 20], [-116, -100, 884, 898, 22],
  [-44, -22, 905, 925, 30], [-42, -24, 938, 958, 26], [-132, -112, 915, 940, 28], [-128, -108, 955, 975, 22],
];
// Flat white roofs with their raised rims, as L and U shapes
const BLOCKS = [[539.2, 542.4, 641.6, 649.4, 6], [534.5, 539.6, 645, 649.4, 6]];

/* Traffic: [kind, from [x, z], to [x, z], beat it is at `from`, units a beat] */

export const TRAFFIC = [];
const drive = (kind, from, to, first, speed) => TRAFFIC.push({ kind, from, to, first, speed });
const avenue = (kind, a, t0, t1, first, speed) => drive(kind, [wx(a, t0), wz(a, t0)], [wx(a, t1), wz(a, t1)], first, speed);
// Down the avenue towards the camera, and away up the other side
// (they start where the avenue ends: nothing drives over the drop)
for (const [first, kind] of [[132, "taxi"], [135, "taxi"], [139, "bus"], [143.5, "taxi"], [146, "taxi"], [149.5, "taxi"]]) {
  avenue(kind, -70.6, 963, 890, first, 4.5);
}
for (const [first, kind] of [[132.5, "taxi"], [135.2, "bus"], [137.6, "taxi"], [140, "bus"], [142.3, "taxi"], [144.5, "taxi"], [146.4, "taxi"]]) {
  avenue(kind, -82.6, 912, 965, first, 9);
}
// The road beside the stepwell, both ways
for (const [first, kind] of [[134, "taxi"], [139, "taxi"], [144, "bus"], [147, "taxi"], [151, "taxi"]]) {
  drive(kind, [616, 743], [616, 830], first, 7);
  drive("taxi", [621.8, 830], [621.8, 743], first + 1.5, 7);
}
// The cross streets and the roads of the first blocks
drive("taxi", [537, 628.8], [478, 628.8], 115.5, 4.5);
drive("taxi", [532, 638.6], [480, 638.6], 114, 4);
drive("bus", [547, 628], [547, 594], 123.5, 3);
drive("taxi", [547, 680], [547, 592], 118.5, 5);
drive("bus", [556.8, 590], [556.8, 628], 109.5, 4);
drive("taxi", [547, 696], [547, 668], 127.6, 4.5);
drive("taxi", [565, 655.6], [618, 655.6], 125.5, 4);
drive("bus", [618, 660.4], [566, 660.4], 128, 3);
drive("bus", [480, 705], [566, 705], 122, 4);
drive("taxi", [566, 701], [480, 701], 126, 5);
drive("bus", [500, 705], [566, 705], 133, 3);
drive("taxi", [480, 701], [545, 701], 129, 5);

/* Building */

// A canvas as a texture
const texture = (w, h, draw) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

// One window to a tile; the tile's edge is plain wall.
function windows() {
  const t = texture(64, 64, (g) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#1d2440";
    g.fillRect(16, 12, 34, 38);
    const sky = g.createLinearGradient(16, 50, 50, 12);
    sky.addColorStop(0, "#6a9ac0");
    sky.addColorStop(0.55, "#2c3a5c");
    g.fillStyle = sky;
    g.fillRect(19, 16, 31, 34);
  });
  t.wrapS = t.wrapT = 1000;
  return t;
}

// The roads, verges, stripes and the long hard shadows, all painted flat
function ground(cast) {
  return texture(WIDE * SCALE, LONG * SCALE, (g) => {
    const X = (x) => (x - X0) * SCALE, Z = (z) => (z - Z0) * SCALE;
    const rect = (x0, x1, z0, z1, c) => {
      g.fillStyle = c;
      g.fillRect(X(x0), Z(z0), X(x1) - X(x0), Z(z1) - Z(z0));
    };
    const shape = (points) => {
      points.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z))));
      g.closePath();
    };
    const slant = (a0, a1, t0, t1, c) => {
      g.beginPath();
      shape([[a0, t0], [a1, t0], [a1, t1], [a0, t1]].map(([a, t]) => [wx(a, t), wz(a, t)]));
      g.fillStyle = c;
      g.fill();
    };
    const [a0, a1, t0, t1] = AVENUE;
    rect(X0, X0 + WIDE, Z0, Z0 + LONG, "#d8d4d8");
    for (const r of GRASS) rect(...r, "#b0a755");
    // Verges along every road, broken where another crosses
    for (const [x0, x1, z0, z1] of ROADS) {
      if (x1 - x0 > z1 - z0) {
        rect(x0, x1, z0 - 2.2, z0 - 0.8, "#b0a755");
        rect(x0, x1, z1 + 0.8, z1 + 2.2, "#b0a755");
      } else {
        rect(x0 - 2.2, x0 - 0.8, z0, z1, "#b0a755");
        rect(x1 + 0.8, x1 + 2.2, z0, z1, "#b0a755");
      }
    }
    slant(a0 - 1.8, a0 - 0.4, t0 + 8, t1, "#b0a755");
    slant(a1 + 0.4, a1 + 1.8, t0 + 8, t1, "#b0a755");
    for (const r of ROADS) rect(...r, "#6e5961");
    slant(a0, a1, t0, t1, "#6e5961");
    // Where the avenue bends off from the old streets
    g.beginPath();
    shape([[545, 668], [561, 662], [wx(a0, 892), wz(a0, 892)], [wx(a1, 884), wz(a1, 884)]]);
    g.fillStyle = "#6e5961";
    g.fill();
    // White lines
    const line = "#f4f2f4";
    rect(478, 541, 632.7, 633.1, line);
    rect(478, 541, 636.8, 637.2, line);
    rect(618.7, 619.4, 724, 840, line);
    for (let z = 592; z < 690; z += 5) if (z < 622 || z > 668) rect(551.9, 552.3, z, z + 1.8, line);
    for (let x = 566; x < 620; x += 4) rect(x, x + 1.8, 658, 658.4, line);
    for (let x = 484; x < 572; x += 5) if (x < 540 || x > 566) rect(x, x + 1.8, 702.8, 703.2, line);
    for (let t = 898; t < t1 - 4; t += 6) slant(-77.1, -76.4, t, t + 3.2, line);
    // The stop line at the end
    slant(a0, a1, t1 - 1.4, t1 - 0.4, line);
    for (const [x, z, alongX, wide] of ZEBRAS) {
      for (let k = -wide / 2 + 0.6; k < wide / 2 - 0.3; k += 1.3) {
        if (alongX) rect(x - 1.3, x + 1.3, z + k - 0.3, z + k + 0.3, line);
        else rect(x + k - 0.3, x + k + 0.3, z - 1.3, z + 1.3, line);
      }
    }
    // Shadows, as one shape so they never double
    g.globalCompositeOperation = "multiply";
    g.fillStyle = "#ada0aa";
    g.beginPath();
    for (const s of cast) {
      // Every outline wound the same way, so overlaps stay filled
      const turn = s.reduce((n, [x, z], i) => n + x * s[(i + 1) % s.length][1] - s[(i + 1) % s.length][0] * z, 0);
      shape(turn > 0 ? s : [...s].reverse());
    }
    g.fill("nonzero");
  });
}

// The smallest convex outline round some points
function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => list.reduce((h, c) => {
    while (h.length > 1) {
      const [a, b] = h.slice(-2);
      if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break;
      h.pop();
    }
    h.push(c);
    return h;
  }, []).slice(0, -1);
  return [...half(p), ...half([...p].reverse())];
}

// Triangles with a place on the window texture. Faces are lit by which way they look.
function skin() {
  const pos = [], col = [], uv = [];
  const tri = (p, c, u) => {
    for (let i = 0; i < 3; i++) {
      pos.push(...p[i]);
      col.push(...rgb(Array.isArray(c) ? c[i] : c));
      uv.push(...(u ? u[i] : [0.02, 0.02]));
    }
  };
  const quad = (p, c, u) => {
    const cs = Array.isArray(c) ? c : [c, c, c, c];
    tri([p[0], p[1], p[2]], [cs[0], cs[1], cs[2]], u && [u[0], u[1], u[2]]);
    tri([p[0], p[2], p[3]], [cs[0], cs[2], cs[3]], u && [u[0], u[2], u[3]]);
  };
  const tone = (nx, nz) => {
    const n = Math.hypot(nx, nz) || 1, sun = (nx * 0.93 - nz * 0.37) / n;
    return sun > 0.6 ? "#fbfcfc" : sun > 0.1 ? "#ecedf2" : sun > -0.6 ? "#a69da7" : "#988f99";
  };
  // Walls round an outline of [x, z], counted the way that faces out
  const walls = (ring, y0, y1, glazed) => {
    const cx = ring.reduce((t, p) => t + p[0], 0) / ring.length, cz = ring.reduce((t, p) => t + p[1], 0) / ring.length;
    ring.forEach(([x, z], i) => {
      const [X, Z] = ring[(i + 1) % ring.length];
      let nx = Z - z, nz = x - X;
      if (nx * ((x + X) / 2 - cx) + nz * ((z + Z) / 2 - cz) < 0) [nx, nz] = [-nx, -nz];
      const long = Math.hypot(X - x, Z - z), across = Math.round(long / 2.6), high = Math.round((y1 - y0 - 1) / 2.6);
      const u = glazed && across > 1 ? [[0, 0], [across, 0], [across, high], [0, high]] : null;
      if (u) {
        const top = y0 + (y1 - y0 - 1);
        quad([[x, y0, z], [X, y0, Z], [X, top, Z], [x, top, z]], tone(nx, nz), u);
        quad([[x, top, z], [X, top, Z], [X, y1, Z], [x, y1, z]], tone(nx, nz));
      } else quad([[x, y0, z], [X, y0, Z], [X, y1, Z], [x, y1, z]], tone(nx, nz));
    });
  };
  const flat = (ring, y, c) => {
    for (let i = 1; i < ring.length - 1; i++) tri([ring[0], ring[i], ring[i + 1]].map(([x, z]) => [x, y, z]), c);
  };
  // A block with a flat roof and a raised rim round it
  const block = (ring, h, glazed = true) => {
    walls(ring, 0, h, glazed);
    const cx = ring.reduce((t, p) => t + p[0], 0) / ring.length, cz = ring.reduce((t, p) => t + p[1], 0) / ring.length;
    const inner = ring.map(([x, z]) => [x - Math.sign(x - cx) * 0.9, z - Math.sign(z - cz) * 0.9]);
    ring.forEach((p, i) => {
      const j = (i + 1) % ring.length;
      quad([p, ring[j], inner[j], inner[i]].map(([x, z]) => [x, h + 0.6, z]), "#fdfdfd");
    });
    walls(ring, h, h + 0.6, false);
    walls(inner, h, h + 0.6, false);
    flat(inner, h, "#eeecf0");
  };
  // A low-poly dome
  const dome = (x, y, z, r, tall = r) => {
    const n = 8, rows = 4;
    const at = (i, j) => {
      const t = (i / n) * Math.PI * 2, e = (j / rows) * (Math.PI / 2);
      return [x + Math.cos(t) * r * Math.cos(e), y + tall * Math.sin(e), z + Math.sin(t) * r * Math.cos(e)];
    };
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n) * Math.PI * 2;
        quad([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], j > 1 ? "#f4f3f6" : tone(Math.cos(t), Math.sin(t)));
      }
    }
  };
  const mesh = (mat) => {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new Float32BufferAttribute(col, 3));
    geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    return new Mesh(geo, mat);
  };
  return { tri, quad, walls, flat, block, dome, mesh };
}

const box = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
const turned = (a0, a1, t0, t1) => [[a0, t0], [a1, t0], [a1, t1], [a0, t1]].map(([a, t]) => [wx(a, t), wz(a, t)]);

// A domed civic building: a tall plinth, dark arched windows, towers and domes
function civic(s, x0, x1, z0, z1, h) {
  s.block(box(x0, x1, z0, z1), h, false);
  const arch = (p, q, y0, wide, tall) => {
    // p to q is the wall's foot; the arches stand just off it, on the outside
    const dx = q[0] - p[0], dz = q[1] - p[1], long = Math.hypot(dx, dz), ux = dx / long, uz = dz / long;
    let nx = uz, nz = -ux;
    if (nx * (p[0] - (x0 + x1) / 2) + nz * (p[1] - (z0 + z1) / 2) < 0) [nx, nz] = [-nx, -nz];
    const at = (d, y) => [p[0] + ux * d + nx * 0.15, y, p[1] + uz * d + nz * 0.15];
    const n = Math.max(1, Math.floor(long / (wide * 1.7)));
    for (let i = 0; i < n; i++) {
      const c = (long * (i + 0.5)) / n;
      const ring = [at(c - wide / 2, y0), at(c + wide / 2, y0)];
      for (let k = 0; k <= 6; k++) {
        const t = (k / 6) * Math.PI;
        ring.push(at(c + (Math.cos(t) * wide) / 2, y0 + tall + (Math.sin(t) * wide) / 2));
      }
      for (let k = 1; k < ring.length - 1; k++) s.tri([ring[0], ring[k], ring[k + 1]], "#2c3450");
    }
  };
  const ring = box(x0, x1, z0, z1);
  ring.forEach((p, i) => {
    arch(p, ring[(i + 1) % 4], 0.6, 3.6, h * 0.35);
    arch(p, ring[(i + 1) % 4], h * 0.68, 1.3, h * 0.12);
  });
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = Math.min(x1 - x0, z1 - z0);
  s.block(box(cx - w * 0.28, cx + w * 0.28, cz - w * 0.28, cz + w * 0.28), h + 2, false);
  s.walls(Array.from({ length: 8 }, (_, i) => [cx + Math.cos(i * 0.785) * w * 0.22, cz + Math.sin(i * 0.785) * w * 0.22]), h + 2, h + 4.5, false);
  s.dome(cx, h + 4.5, cz, w * 0.23, w * 0.24);
  for (const [x, z] of ring) {
    const X = x + Math.sign(cx - x) * 2, Z = z + Math.sign(cz - z) * 2;
    s.walls(Array.from({ length: 6 }, (_, i) => [X + Math.cos(i * 1.047) * 1.3, Z + Math.sin(i * 1.047) * 1.3]), h, h + 3, false);
    s.dome(X, h + 3, Z, 1.5, 1.7);
  }
}

const CIVICS = [[560, 572, 640, 653, 4.5], [-100, -86, 903, 928, 10]];

function vehicle(kind) {
  const s = new Sculpt();
  // Long side along x
  const block = (x, y, w, h, d, c, top = c, side = c) => s.at({ x, y }, () => s.prism(
    [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], 0, h, { cap: top, high: side, low: side }));
  block(-0.5, 0, kind === "taxi" ? 5.4 : 9, 0.04, kind === "taxi" ? 3.2 : 3.9, "#4a3a44");
  if (kind === "taxi") {
    block(0, 0.3, 4.8, 1, 2.5, "#eab80c", "#ffd618", "#d9a70c");
    block(-0.3, 1.3, 2.6, 0.8, 2.3, "#37405c", "#ffd618", "#37405c");
    block(-0.3, 2.1, 0.8, 0.3, 0.9, "#f6f1dc");
  } else {
    block(0, 0.4, 8.4, 1.2, 3.3, "#d9cdb4", "#efe5c6", "#cdbf9f");
    block(0, 1.6, 8.2, 0.9, 3.2, "#3a5478", "#efe5c6", "#34496a");
    block(0, 2.5, 8.4, 0.5, 3.3, "#e7ddc0", "#f4ecd0", "#d9cfae");
    block(0.6, 3, 4, 0.35, 2.2, "#b9c4a0", "#cfd8b4");
  }
  for (const x of kind === "taxi" ? [-1.5, 1.5] : [-2.8, 2.8]) block(x, 0.05, 1, 0.55, kind === "taxi" ? 2.8 : 3.6, "#2a222c");
  return s.geometry().scale(0.55, 0.55, 0.55);
}

export function city(kit) {
  const { world, basic, group, parts, owned } = kit;
  const add = (...meshes) => {
    meshes.forEach((m) => group.add(m));
    parts.push({ from: CUT, to: GONE, meshes });
  };

  // What throws a shadow: each outline stretched away from the sun
  const stretch = (ring, h) => hull(ring.flatMap(([x, z]) => [[x, z], [x - h * 0.62, z + h * 0.18]]));
  const cast = [
    ...TOWERS.map(([x0, x1, z0, z1, h]) => stretch(box(x0, x1, z0, z1), h * 0.8)),
    ...AVENUE_TOWERS.map(([a0, a1, t0, t1, h]) => stretch(turned(a0, a1, t0, t1), h * 0.45)),
    ...BLOCKS.map(([x0, x1, z0, z1, h]) => stretch(box(x0, x1, z0, z1), h)),
    stretch(box(...CIVICS[0].slice(0, 4)), CIVICS[0][4]),
  ];
  const map = ground(cast), glass = windows();
  owned.push(map, glass);

  // The ground stops short of the stepwell
  const s = skin();
  const floor = basic({ map, side: 2 });
  const corners = [
    [[X0, Z0], [X0 + WIDE, Z0], [X0 + WIDE, EDGE_T / R - X0 - WIDE], [EDGE_T / R - Z0 - LONG, Z0 + LONG], [X0, Z0 + LONG]],
    [[EDGE_T / R - Z0 - LONG, Z0 + LONG], [EDGE_X, EDGE_T / R - EDGE_X], [EDGE_X, Z0 + LONG]],
  ];
  const land = skin();
  for (const ring of corners) {
    for (let i = 1; i < ring.length - 1; i++) {
      const p = [ring[0], ring[i], ring[i + 1]];
      land.tri(p.map(([x, z]) => [x, 0.2, z]), "#ffffff", p.map(([x, z]) => [(x - X0) / WIDE, 1 - (z - Z0) / LONG]));
    }
  }
  add(land.mesh(floor));

  // The drop at the stepwell's edge, fading to white far down
  const drop = ([x, z], [X, Z], c) => {
    s.quad([[x, 0.2, z], [X, 0.2, Z], [X, -7, Z], [x, -7, z]], [c, c, "#8c7f8a", "#8c7f8a"]);
    s.quad([[x, -7, z], [X, -7, Z], [X, -24, Z], [x, -24, z]], ["#8c7f8a", "#8c7f8a", "#fbfaf8", "#fbfaf8"]);
  };
  drop([EDGE_X, EDGE_T / R - EDGE_X], [EDGE_X, Z0 + LONG], "#b9aeb8");
  drop([X0 + WIDE, EDGE_T / R - X0 - WIDE], [EDGE_X, EDGE_T / R - EDGE_X], "#a69da7");
  // A pale kerb along the last road
  s.block(box(624.3, EDGE_X, 744, 838), 0.4, false);

  for (const [x0, x1, z0, z1, h] of [...TOWERS, ...BLOCKS]) s.block(box(x0, x1, z0, z1), h);
  for (const [a0, a1, t0, t1, h] of AVENUE_TOWERS) s.block(turned(a0, a1, t0, t1), h);
  civic(s, ...CIVICS[0]);
  {
    // The second domed one stands square to the avenue
    const [a0, a1, t0, t1, h] = CIVICS[1];
    s.block(turned(a0, a1, t0, t1), h, false);
    for (let t = t0 + 4; t < t1 - 2; t += 6) {
      const p = [t - 1.6, t + 1.6].map((v) => [wx(a1 + 0.15, v), wz(a1 + 0.15, v)]);
      s.quad([[p[0][0], 1, p[0][1]], [p[1][0], 1, p[1][1]], [p[1][0], 6, p[1][1]], [p[0][0], 6, p[0][1]]], "#2c3450");
      s.tri([[p[0][0], 6, p[0][1]], [p[1][0], 6, p[1][1]], [wx(a1 + 0.15, t), 8, wz(a1 + 0.15, t)]], "#2c3450");
    }
    for (const [a, t, r] of [[(a0 + a1) / 2, (t0 + t1) / 2, 4], [a1 - 3, t0 + 4, 1.8], [a1 - 3, t1 - 4, 1.8]]) {
      const x = wx(a, t), z = wz(a, t);
      s.walls(Array.from({ length: 8 }, (_, i) => [x + Math.cos(i * 0.785) * r * 0.9, z + Math.sin(i * 0.785) * r * 0.9]), h, h + r, false);
      s.dome(x, h + r, z, r, r * 1.1);
    }
  }
  // Mint shop roofs on thin legs, and the green shelter
  for (const [x0, x1, z0, z1, y] of [[544, 546.6, 644.4, 648, 2], [549, 553.6, 662, 664.2, 2], [562.8, 565.6, 666.2, 670.4, 2]]) {
    const ring = box(x0, x1, z0, z1);
    s.flat(ring, y + 0.3, "#b9f7ca");
    s.walls(ring, y, y + 0.3, false);
    for (const [x, z] of ring) s.walls(box(x - 0.12, x + 0.12, z - 0.12, z + 0.12), 0, y, false);
  }
  add(s.mesh(basic({ map: glass, vertexColors: true, side: 2 })));

  // Little dark and white blocks by the crossings
  const spots = [[554.8, 634.3, 1], [553.4, 637.1, 0], [547.8, 629.6, 0], [545.3, 642.9, 0], [546, 644.5, 1], [559.5, 665.5, 0],
    [560.5, 668, 1], [558.8, 670, 0], [546.5, 652, 1], [545.5, 655, 0], [541, 668, 0], [543, 671, 1], [541.5, 694, 0]];
  const blocks = kit.cubes(CUT, GONE, spots.map(([x, z, white]) => ({ x, y: 0.2, z, size: 0.8, colour: white ? "#e8e4e8" : "#382a34" })));
  blocks.castShadow = false;

  // Taxis and buses
  const paint = basic({ vertexColors: true, side: 2 });
  for (const kind of ["taxi", "bus"]) {
    const list = TRAFFIC.filter((v) => v.kind === kind);
    const mesh = world.instanced(vehicle(kind), paint, list.length);
    add(mesh);
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), at = new Vector3(), one = new Vector3(1, 1, 1), none = new Vector3();
    kit.move(CUT, GONE, (beat) => {
      list.forEach((v, i) => {
        const dx = v.to[0] - v.from[0], dz = v.to[1] - v.from[1], long = Math.hypot(dx, dz);
        const gone = (beat - v.first) * v.speed, on = gone >= 0 && gone <= long;
        const k = Math.max(0, Math.min(1, gone / long));
        // They swell in and out at the ends of their run.
        const size = on ? Math.min(1, gone / 3 + 0.3, (long - gone) / 3 + 0.3) : 0;
        q.setFromAxisAngle(up, -Math.atan2(dz, dx));
        mesh.setMatrixAt(i, m.compose(at.set(v.from[0] + dx * k, 0.22, v.from[1] + dz * k), q, size ? one.setScalar(size) : none));
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }
}
