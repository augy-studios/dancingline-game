// The garden and the palace, beats 186 to the end.

import { CanvasTexture, Matrix4, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from "../../../vendor/three.min.js";
import { painted } from "../sculpt.js";
import { clamp01, ease, FIRST, glow, PASTELS, POWDER, smooth } from "./kit.js";

const R = Math.SQRT1_2;
// Ground is measured along the last straight: `u` forward, `v` to the left.
const P = (u, v, y) => [(u + v) * R, y, (u - v) * R];
const MID = -126.7; // the way into the palace
const START = 1196, FRONT = 1408, DOOR = 1438; // garden's near end, platform edge, palace face
const BEFORE = 185.5; // video beat the garden comes into view

const GRASS = "#d5cfc0", SLAB = "#d3cbb8", LIP = "#c3b69c", WALL = "#a8957c", FADE = "#f2eee0";
const WHITE = "#f6ebe8", SHADE = "#d3c0bd", DARK = "#a89396", DOME = "#f4e9ea";
const BODY = "#bd6a68", COLLAR = "#fcbda7", BAND = "#c4bccb", CAP = "#f28a70";

// Towers: [u, v], placed by sighting their feet on the recording
const TOWERS = [
  [1205, -117], [1216, -112], [1233, -109], [1260, -114], [1271, -121], [1281, -117], [1295, -124], [1304, -122], [1314, -131],
  [1221, -133], [1233, -134], [1245, -139], [1266, -139], [1282, -141], [1298, -144], [1306, -153], [1318, -154],
];
// Thin walls lying on the terraces: [u0, v0, u1, v1]
const FINS = [[1244, -98, 1221, -102], [1206, -142, 1194, -149], [1272, -83, 1236, -100], [1262, -112, 1244, -105], [1215, -108, 1200, -103]];
// Trees read off the recording: [u, across from the path]. The rest are sown between them.
const TREES = [
  [1263, -18], [1269, 25], [1271, -24], [1273, 18], [1280, -29], [1281, 26], [1290, 33], [1292, -21], [1303, -24], [1307, 40], [1309, -26], [1316, 25], [1319, 15], [1322, -14], [1326, -17], [1330, 13], [1334, -22], [1345, 23], [1347, 9], [1349, -28], [1351, 29], [1353, -26], [1357, -16], [1359, -31], [1362, 14], [1364, -15], [1366, 25], [1370, -23], [1374, 21], [1376, -11], [1378, -32], [1381, 28], [1384, -36], [1388, -20], [1390, 40], [1393, 51], [1394, -18], [1398, -28], [1398, 33], [1400, -16], [1404, 44], [1405, -30],
];
// Powder: [video beat, to the left of the line on screen, up the screen from it, colour, size]
const BURSTS = [
  [186.5, -16, 14, "pink", 14], [186.75, 12, 8, "white", 14], [187.75, 12, 10, "green", 17], [188.75, -12, 10, "pink", 17], [190, 11, 14, "teal", 16],
  [190.5, -13, 4, "orange", 15], [192, 10, 17, "pink", 15], [192, -12, 3, "teal", 14], [192.5, -10, 8, "yellow", 14], [193.25, 11, 16, "pink", 17],
  [193.5, -11, 6, "green", 17], [194.5, -12, 6, "teal", 15], [194.75, 14, 13, "yellow", 17], [196.25, 7, 7, "pink", 17], [196.5, -14, 14, "green", 16],
  [197.5, 2, 6, "#ff9ae0", 32], [197.75, -3, 12, "#ff9ae0", 26], [199.25, -12, 14, "teal", 15], [199.75, 11, 6, "yellow", 16], [200.5, -15, 8, "pink", 18],
  [201.25, -14, 6, "yellow", 15], [202.5, -14, 26, "pink", 20], [203.25, 6, 10, "#fff6a8", 30], [203.5, 14, 6, "#fff6a8", 24], [204.25, -12, 10, "teal", 16],
  [205.25, 10, 22, "pink", 18], [206.5, 8, 16, "green", 17], [206.75, -12, 13, "yellow", 16], [207.75, 9, 14, "green", 16], [208.75, -11, 13, "yellow", 17],
  [209.25, 13, 11, "pink", 19], [210.25, -11, 10, "pink", 19], [210.75, 11, 9, "teal", 18], [211.5, -13, 10, "teal", 14], [212, 12, 9, "orange", 18],
  [213, -13, 10, "green", 19], [214.25, 13, 9, "pink", 19], [214.5, -13, 8, "#a8f0dc", 17], [215.5, -8, 6, "#fff6a8", 32], [215.6, 6, 14, "#fff6a8", 28],
  [216.75, 10, 14, "teal", 15], [217.25, -10, 20, "orange", 15],
];
// The camera drawing back over the end: video beat, place (u, v, height), how far down it looks, lens
const PULL = [
  [218, 1376, -130, 33, 43, 74], [218.5, 1355, -130, 29, 34, 76], [219.5, 1343, -130, 40, 32, 77], [220.25, 1319, -130, 41, 26, 77],
  [221, 1299, -130, 33, 17, 77], [222, 1280, -131, 27, 12, 78], [223, 1278, -131.8, 18, 7.7, 79],
];

// The end camera at beat `b`: a smooth curve through its keys that never overshoots one
function drawn(b) {
  let i = 0;
  while (i + 2 < PULL.length && PULL[i + 1][0] < b) i++;
  const a = PULL[i], c = PULL[i + 1], step = c[0] - a[0];
  const t = clamp01((b - a[0]) / step), t2 = t * t, t3 = t2 * t;
  return a.map((from, n) => {
    const slope = (p, q) => (p && q ? (q[n] - p[n]) / (q[0] - p[0]) : 0);
    const lean = (x, y) => (x * y > 0 ? (2 * x * y) / (x + y) : 0);
    const here = slope(a, c), m0 = lean(slope(PULL[i - 1], a), here) * step, m1 = lean(here, slope(c, PULL[i + 2])) * step;
    return (2 * t3 - 3 * t2 + 1) * from + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[n] + (t3 - t2) * m1;
  });
}

// Rings of a shape turned about an upright axis: [height, radius, colour]
function lathe(s, x, z, rings, sides = 8, turn = 0) {
  const at = (i, y, r) => { const t = turn + (i / sides) * Math.PI * 2; return [x + Math.cos(t) * r, y, z + Math.sin(t) * r]; };
  for (let k = 0; k + 1 < rings.length; k++) {
    const [y0, r0, colour] = rings[k], [y1, r1] = rings[k + 1];
    for (let i = 0; i < sides; i++) s.quad(at(i, y0, r0), at(i, y1, r1), at(i + 1, y1, r1), at(i + 1, y0, r0), colour);
  }
}

// A ringed pink tower with a flat cap and a spike
function tower(s, u, v, rand) {
  const [x, , z] = P(u, v, 0), turn = rand();
  const wide = (y) => 1.75 - y * 0.032;
  const rings = [[-0.5, 1.85, BODY]];
  for (const [y, c] of [[4.3, BODY], [8.6, BODY], [12.4, BAND], [14.3, BODY], [15, BAND], [16.2, BODY]]) rings.push([y, wide(y), c]);
  rings.push([19, wide(19), CAP]);
  lathe(s, x, z, rings, 8, turn);
  for (const y of [4.3, 8.6, 12.4, 16.4]) {
    // a ragged collar
    const at = (i, r, h) => { const t = turn + (i / 16) * Math.PI * 2; return [x + Math.cos(t) * r, h, z + Math.sin(t) * r]; };
    const out = (i) => at(i, wide(y) + (i % 2 ? 0.25 : 0.45), y + (i % 2 ? 0.1 : -0.15));
    for (let i = 0; i < 16; i++) {
      s.quad(at(i, wide(y), y + 0.45), at(i + 1, wide(y), y + 0.45), out(i + 1), out(i), COLLAR);
      s.quad(out(i), out(i + 1), at(i + 1, wide(y), y - 0.3), at(i, wide(y), y - 0.3), COLLAR);
    }
  }
  lathe(s, x, z, [[18.8, 1.65, CAP], [19.6, 1.65, CAP], [19.6, 0, CAP]], 10);
  s.pole([x, 19.5, z], [x, 22.4, z], 0.16, BODY, 0.08, 4);
}

// The white minarets of the palace, about 43 high
function minaret(s, x, z) {
  lathe(s, x, z, [[-6, 3.3, SHADE], [1.2, 3.3, SHADE], [1.2, 2.7, WHITE], [36, 1.8, WHITE]], 10);
  for (const y of [12, 24, 35]) lathe(s, x, z, [[y - 0.9, 2.1, SHADE], [y, 3.5, WHITE], [y + 0.7, 3.5, WHITE], [y + 0.7, 1.8, WHITE]], 10);
  for (let i = 0; i < 6; i++) {
    const t = (i / 6) * Math.PI * 2;
    s.pole([x + Math.cos(t) * 1.6, 35.5, z + Math.sin(t) * 1.6], [x + Math.cos(t) * 1.6, 39, z + Math.sin(t) * 1.6], 0.22, SHADE, 0.22, 4);
  }
  lathe(s, x, z, [[38.6, 2.5, SHADE], [39.2, 2, DOME], [40.6, 2.1, DOME], [42, 1.3, DOME], [43, 0, DOME]], 10);
  s.pole([x, 42.6, z], [x, 45, z], 0.15, DARK, 0.06, 4);
}

// How high a pointed arch is at `x` from its middle
const arch = (x, half, spring, apex) => spring + (apex - spring) * (1 - Math.min(1, Math.abs(x) / half) ** 1.7);

// Flat wall facing back down the path, between two heights that vary with x
function face(s, z, x0, x1, n, low, high, colour) {
  for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n;
    s.quad([b, low(b), z], [a, low(a), z], [a, high(a), z], [b, high(b), z], colour);
  }
}

// The palace in its own space: x to the left, z away from the line, the doorway at the origin.
function palace(s) {
  const flat = (y) => () => y;
  // platform and its bright rim
  s.prism([[-55, -30], [55, -30], [55, 66], [-55, 66]], -7, 0.34, { cap: "#f3e8e6", high: "#e6d8d6", low: "#c4b0b0" });
  for (const [x, z, w, d] of [[0, -29.4, 110, 1.2], [-54.4, 18, 1.2, 96], [54.4, 18, 1.2, 96]]) {
    s.at({ x, z, y: 0.34 }, () => s.box(w - 0.1, 0.12, d - 0.1, "#fffaf8", "#fffaf8", "#fffaf8", true));
  }
  // the body, in blocks round the hall
  const block = (poly, lo, hi, cap = SHADE) => s.prism(poly, lo, hi, { cap, high: WHITE, low: "#e9dcda" });
  for (const k of [-1, 1]) {
    block([[6 * k, 1.5], [21 * k, 1.5], [28 * k, 9], [28 * k, 46], [20 * k, 55], [6 * k, 55]], 0.3, 29);
    // the porch beside the arch
    block([[8 * k, -2], [13.5 * k, -2], [13.5 * k, 1.5], [8 * k, 1.5]], 0.3, 32);
    s.pole([13.5 * k, 0.3, -2], [13.5 * k, 37, -2], 0.45, SHADE, 0.3, 6);
    s.pole([27.8 * k, 0.3, 9], [27.8 * k, 34, 9], 0.4, SHADE, 0.25, 6);
    s.pole([21 * k, 0.3, 1.5], [21 * k, 34, 1.5], 0.4, SHADE, 0.25, 6);
    // two rows of arched niches
    for (const [x, w] of [[17.4, 5]]) {
      for (const y of [2, 15.5]) {
        face(s, 1.3, x * k - w / 2 - 0.8, x * k + w / 2 + 0.8, 1, flat(y - 0.6), flat(y + 11.4), SHADE);
        face(s, 1.1, x * k - w / 2, x * k + w / 2, 8, flat(y), (p) => arch(p - x * k, w / 2, y + 6.5, y + 10), DARK);
      }
    }
    // niches on the slanted corner
    s.at({ x: 24.5 * k, z: 5.25, ry: -0.82 * k }, () => {
      for (const y of [2, 15.5]) face(s, -0.2, -3, 3, 8, flat(y), (p) => arch(p, 3, y + 6.5, y + 10), DARK);
    });
  }
  // over the hall and behind it
  block([[-6, 1.5], [6, 1.5], [6, 55], [-6, 55]], 19, 29);
  block([[-6, 19], [6, 19], [6, 55], [-6, 55]], 0.3, 19);
  // the great arch: its frame above, then the wall round the door
  face(s, -2, -8, 8, 16, (x) => arch(x, 8, 15, 24), flat(32), WHITE);
  s.quad([-13.5, 32, -2], [13.5, 32, -2], [13.5, 32, 1.5], [-13.5, 32, 1.5], SHADE);
  face(s, -2.15, -11, 11, 1, flat(28.6), flat(29.4), DARK);
  face(s, 0.6, -8, -5.6, 3, flat(0.3), (x) => arch(x, 8, 15, 24), SHADE);
  face(s, 0.6, 5.6, 8, 3, flat(0.3), (x) => arch(x, 8, 15, 24), SHADE);
  face(s, 0.6, -5.6, 5.6, 14, (x) => arch(x, 5.6, 12, 18), (x) => arch(x, 8, 15, 24), SHADE);
  // the underside and sides of the arch
  for (let i = 0; i < 16; i++) {
    const a = -8 + i, b = a + 1;
    s.quad([a, arch(a, 8, 15, 24), -2], [b, arch(b, 8, 15, 24), -2], [b, arch(b, 8, 15, 24), 0.6], [a, arch(a, 8, 15, 24), 0.6], DARK);
  }
  for (const k of [-1, 1]) {
    const q = [[8 * k, 0.3, -2], [8 * k, 0.3, 0.6], [8 * k, 15, 0.6], [8 * k, 15, -2]];
    s.quad(...(k > 0 ? q : q.reverse()), SHADE);
  }
  // roof line pinnacles
  for (const [x, z] of [[-13.5, -2], [13.5, -2], [-21, 1.5], [21, 1.5], [-28, 9], [28, 9], [-28, 46], [28, 46]]) {
    lathe(s, x, z, [[33, 0.3, SHADE], [34.2, 0.9, DOME], [35.4, 0.5, DOME], [37.5, 0, DOME]], 6);
  }
  // the four small domes
  for (const x of [-18, 18]) {
    for (const z of [11, 41]) {
      for (let i = 0; i < 6; i++) {
        const t = (i / 6) * Math.PI * 2;
        s.pole([x + Math.cos(t) * 3.6, 29, z + Math.sin(t) * 3.6], [x + Math.cos(t) * 3.6, 33.5, z + Math.sin(t) * 3.6], 0.5, WHITE, 0.5, 4);
      }
      lathe(s, x, z, [[33.2, 4.8, SHADE], [34, 4, DOME], [36, 4.5, DOME], [38, 3.7, DOME], [40, 1.6, DOME], [41, 0.5, DOME], [43, 0, DOME]], 10);
    }
  }
  // the onion dome on its drum
  lathe(s, 0, 20, [[28.8, 11.5, SHADE], [30, 11, WHITE], [35.5, 11, SHADE], [36, 11.6, DOME], [39, 12.8, DOME], [42.5, 12.5, DOME], [46, 10.6, DOME], [49, 7.4, DOME], [51.5, 3.8, DOME], [53.5, 1.4, SHADE], [55, 0.5, DOME]], 16);
  s.pole([0, 54, 20], [0, 60, 20], 0.3, DARK, 0.08, 5);
  lathe(s, 0, 20, [[56, 0.3, DARK], [57, 0.9, DARK], [58, 0.3, DARK]], 6);
  for (const x of [-49.5, 49.5]) minaret(s, x, -26);
  for (const x of [-43, 43]) minaret(s, x, 52);
}

// A ragged cloud made of many soft grains
function cloud(rand) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const dab = (x, y, r, a) => {
    const fill = g.createRadialGradient(x, y, 0, x, y, r);
    fill.addColorStop(0, `rgba(255,255,255,${a})`);
    fill.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = fill;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  dab(128, 128, 110, 0.6);
  for (let i = 0; i < 420; i++) {
    const t = rand() * 6.283, d = rand() ** 0.7 * 100;
    const r = 3 + rand() * (26 - d * 0.18);
    dab(128 + Math.cos(t) * d, 128 + Math.sin(t) * d * 0.85, r, 0.12 + rand() * 0.22);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// A tower's long soft shadow: foot at the left edge, cap at the right
function shade() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d");
  g.filter = "blur(3px)";
  g.fillStyle = "#fff";
  g.fillRect(0, 21, 226, 22);
  for (const x of [52, 104, 150, 198]) g.fillRect(x, 17, 11, 30);
  g.beginPath();
  g.ellipse(230, 32, 18, 24, 0, 0, Math.PI * 2);
  g.fill();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// Two faces, nose to nose, drawn in a soft orange that thins away downwards
function faces() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 208;
  const g = c.getContext("2d");
  const fill = g.createLinearGradient(0, 0, 0, 208);
  fill.addColorStop(0, "rgba(244,172,92,0.7)");
  fill.addColorStop(0.55, "rgba(248,192,116,0.45)");
  fill.addColorStop(1, "rgba(250,214,150,0)");
  g.fillStyle = fill;
  // the left one, a little higher, looking right and down
  g.beginPath();
  g.moveTo(8, 208);
  g.bezierCurveTo(0, 130, 24, 100, 40, 72);
  g.bezierCurveTo(44, 26, 84, -2, 116, 8);
  g.bezierCurveTo(134, 14, 140, 30, 136, 44);
  g.lineTo(126, 70);
  g.lineTo(134, 84);
  g.lineTo(120, 90);
  g.bezierCurveTo(118, 100, 126, 104, 116, 108);
  g.bezierCurveTo(108, 120, 92, 112, 92, 124);
  g.lineTo(100, 208);
  g.fill();
  // the right one, looking left and up, hair falling behind
  g.beginPath();
  g.moveTo(108, 208);
  g.lineTo(122, 130);
  g.bezierCurveTo(106, 130, 106, 118, 116, 114);
  g.lineTo(122, 108);
  g.lineTo(118, 102);
  g.lineTo(136, 92);
  g.lineTo(138, 68);
  g.bezierCurveTo(144, 36, 180, 30, 200, 50);
  g.bezierCurveTo(222, 72, 208, 96, 234, 108);
  g.bezierCurveTo(216, 120, 252, 140, 248, 208);
  g.fill();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function garden(kit) {
  const { world, level, part, loose, move, pick, rand, any, spot, group, parts, basic, solid } = kit;

  // Where the path is, by distance along the garden
  const way = [];
  for (let b = 183; b <= 219.5; b += 0.02) {
    const p = spot(b), u = (p.x + p.z) * R;
    if (!way.length || u > way.at(-1)[0]) way.push([u, (p.x - p.z) * R]);
  }
  way.push([1520, MID]);
  const pathV = (u) => {
    let a = 0, b = way.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (way[m][0] > u) b = m;
      else a = m;
    }
    const k = clamp01((u - way[a][0]) / (way[b][0] - way[a][0]));
    return way[a][1] + (way[b][1] - way[a][1]) * k;
  };
  // The channel's edges: the envelope of the zigzag, wide enough for the second line on the left.
  const window = (u, take, far = 2.6) => take(...[-far, -far / 2, 0, far / 2, far].map((d) => pathV(u + d)));
  const lo = (u) => window(u, Math.min) - 2.6;
  const hi = (u) => window(u, Math.max) + 3 + 2.7 - 2.6 * ease(u, 1370, 1395);

  /* The ground, the terraces and the water */
  // Each bank runs at half a right angle to the way, in long straight runs like the path's own, turning to follow it.
  const SWING = 2.4;
  const bank = (target) => {
    const knots = [[START, target(START)]];
    let v = target(START), lean = 1;
    for (let u = START + 0.5; u < FRONT; u += 0.5) {
      v += lean * 0.5;
      const off = v - target(u);
      if (off * lean >= SWING) {
        knots.push([u, v]);
        lean = -lean;
      }
    }
    const [last, from] = knots.at(-1);
    knots.push([FRONT, from + lean * (FRONT - last)]);
    return knots;
  };
  const along = (knots) => (u) => {
    let i = 0;
    while (i + 2 < knots.length && knots[i + 1][0] < u) i++;
    const [a, va] = knots[i], [b, vb] = knots[i + 1];
    return va + (vb - va) * clamp01((u - a) / (b - a || 1));
  };
  const banks = [bank((u) => lo(u) - SWING + 0.6), bank((u) => hi(u) + SWING - 0.6)];
  const [near, out] = banks.map(along);
  const us = [START];
  for (const u of [...banks.flat().map(([u]) => u), FRONT].sort((a, b) => a - b)) {
    while (u - us.at(-1) > 6) us.push(us.at(-1) + 5);
    if (u - us.at(-1) > 0.01) us.push(u);
  }
  const jags = new Map();
  const jag = (u, side) => {
    const k = `${Math.floor(u / 7)}:${side}`;
    if (!jags.has(k)) jags.set(k, pick(-4, 4));
    return jags.get(k);
  };
  const edge = (u, side) => MID + side * (66 + jag(u, side));
  const wall = (s, a, b, va, vb, top, low, side, colour) => {
    const q = [P(a, va, top), P(a, va, low), P(b, vb, low), P(b, vb, top)];
    s.quad(...(side < 0 ? q : q.reverse()), colour);
  };
  const flat = (s, a, b, a0, b0, a1, b1, y, colour) => s.quad(P(a, a0, y), P(b, a1, y), P(b, b1, y), P(a, b0, y), colour);

  const CHUNK = 14;
  for (let from = 0; from < us.length - 1; from += CHUNK) {
    const list = us.slice(from, from + CHUNK + 1);
    part(BEFORE, Infinity, (s) => {
      for (let i = 0; i + 1 < list.length; i++) {
        const a = list[i], b = list[i + 1];
        // a raised stone lip, a pale step, then the open ground, paling towards its far edge
        for (const [side, e0, e1] of [[-1, near(a), near(b)], [1, out(a), out(b)]]) {
          const at = (e, d) => e + side * d;
          const strip = (from_, to, y, colour) => {
            const [p0, q0] = side < 0 ? [to, from_] : [from_, to];
            flat(s, a, b, at(e0, p0), at(e0, q0), at(e1, p0), at(e1, q0), y, colour);
          };
          strip(0, 0.7, 0.3, LIP);
          strip(0.7, 3.2, 0.22, SLAB);
          const rim0 = edge(a, side), rim1 = edge(b, side), mid0 = rim0 - side * 22, mid1 = rim1 - side * 22;
          flat(s, a, b, ...(side < 0 ? [mid0, at(e0, 3.2), mid1, at(e1, 3.2)] : [at(e0, 3.2), mid0, at(e1, 3.2), mid1]), 0.12, GRASS);
          const q = [P(a, mid0, 0.12), P(b, mid1, 0.12), P(b, rim1, 0.12), P(a, rim0, 0.12)], c = [GRASS, GRASS, FADE, FADE];
          const o = side > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0];
          s.tri(q[o[0]], q[o[1]], q[o[2]], c[o[0]], c[o[1]], c[o[2]]).tri(q[o[0]], q[o[2]], q[o[3]], c[o[0]], c[o[2]], c[o[3]]);
          wall(s, a, b, e0, e1, 0.3, -1.2, -side, WALL);
          wall(s, a, b, at(e0, 3.2), at(e1, 3.2), 0.22, 0.1, side, LIP);
          wall(s, a, b, rim0, rim1, 0.12, -4, side, FADE);
        }
      }
    }, { shadow: false }); // shading comes from the towers and trees
    parts.at(-1).meshes.forEach((m) => { m.receiveShadow = true; });
  }
  // the water, pale as the haze
  part(BEFORE, Infinity, (s) => {
    for (let i = 0; i + 1 < us.length; i++) {
      const a = us[i], b = us[i + 1];
      s.quad(P(a, near(a) - 0.3, -0.16), P(b, near(b) - 0.3, -0.16), P(b, out(b) + 0.3, -0.16), P(a, out(a) + 0.3, -0.16), "#c9cbc2");
    }
  }, { shadow: false });
  parts.at(-1).meshes.forEach((m) => { m.receiveShadow = true; });

  const m4 = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), pos = new Vector3(), size = new Vector3();
  const dust = cloud(rand), flat1 = new PlaneGeometry(1, 1), lying = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  // Deep teal round the line, only early on and over the last stretch
  const deep = basic({ map: glow("#3f6a70", "#2f5b64"), transparent: true, depthWrite: false, opacity: 0 });
  const pool = world.instanced(lying, deep, 1);
  pool.frustumCulled = false;
  group.add(pool);
  parts.push({ from: BEFORE, to: Infinity, meshes: [pool] });
  move(BEFORE, Infinity, (b) => {
    deep.opacity = 0.95 * Math.max(1 - ease(b, 188.6, 190), ease(b, 207, 208.5));
    pool.visible = deep.opacity > 0;
    const p = spot(Math.min(b, 219.5) - 0.3);
    pool.setMatrixAt(0, m4.compose(pos.set(p.x, -0.14, p.z), q.setFromAxisAngle(up, Math.PI / 4), size.set(38, 1, 56)));
    pool.instanceMatrix.needsUpdate = true;
  });
  // Ragged pale patches of foam, mostly along the banks, in two sets that drift past one another
  const froth = basic({ map: dust, color: "#ffffff", transparent: true, depthWrite: false, opacity: 1 });
  const foam = [0, 1].map((n) => {
    const spots = [];
    for (let u = START + n * 2; u < FRONT - 3; u += pick(1.4, 3)) {
      const k = rand(), v = k < 0.42 ? near(u) + pick(0, 0.9) : k < 0.84 ? out(u) - pick(0, 0.9) : near(u) + (out(u) - near(u)) * pick(0.2, 0.8);
      spots.push({ u, v, w: pick(2, 4.6) * (k < 0.84 ? 1 : 0.6), l: pick(2.4, 6), turn: Math.PI / 4 + pick(-0.8, 0.8) });
    }
    const mesh = world.instanced(lying, froth, spots.length);
    mesh.frustumCulled = false;
    spots.forEach((f, i) => mesh.setMatrixAt(i, m4.compose(pos.set(...P(f.u, f.v, -0.1 - n * 0.015)), q.setFromAxisAngle(up, f.turn), size.set(f.w, 1, f.l))));
    group.add(mesh);
    parts.push({ from: BEFORE, to: Infinity, meshes: [mesh] });
    return mesh;
  });
  move(BEFORE, Infinity, (b, t) => {
    foam.forEach((m, i) => {
      const k = Math.sin(t * (0.9 + i * 0.3) + i * 2) * 0.5;
      m.position.set(k * R, 0, k * R);
    });
  });
  // the ragged pale edge in front of the palace
  part(BEFORE, Infinity, (s) => {
    for (let v = -172; v < -80; v += pick(0.8, 2)) {
      s.tri(P(FRONT + 0.5, v - 1, 0.36), P(FRONT + 0.5, v + 1.4, 0.36), P(FRONT - pick(0.6, 3.2), v + pick(-1, 1), 0.36), "#f6f1ea");
    }
  }, { shadow: false });

  part(BEFORE, Infinity, (s) => {
    for (const [a, va, b, vb] of FINS) {
      const len = Math.hypot(b - a, vb - va), across = [(-(vb - va) / len) * 0.45, ((b - a) / len) * 0.45];
      const [p, o] = [P(a, va, 0), P(b, vb, 0)];
      const d = P(across[0], across[1], 0);
      s.prism([[p[0] + d[0], p[2] + d[2]], [o[0] + d[0], o[2] + d[2]], [o[0] - d[0], o[2] - d[2]], [p[0] - d[0], p[2] - d[2]]], 0, 0.7, { cap: "#d3c19d", high: "#b8a285", low: "#a58f72" });
    }
  });

  // The palace is lit a little from itself so it stays pale seen against the light
  const pale = world.haze.add(painted({ emissive: "#877679" }));
  kit.owned.push(pale);
  // and the towers and trees a little, as the recording has no dark sides
  const warm = world.haze.add(painted({ emissive: "#6a3c36" })), leaf = world.haze.add(painted({ emissive: "#2e3822" }));
  kit.owned.push(warm, leaf);
  /* Towers, in clusters so those behind the camera are skipped */
  for (let i = 0; i < 4; i++) {
    const near = [1190, 1232, 1270, 1310][i], far = [1232, 1270, 1310, 1350][i];
    part(BEFORE - 2, Infinity, (s) => {
      TOWERS.filter(([u]) => u >= near && u < far).forEach(([u, v]) => tower(s, u, v, rand));
      const mesh = s.mesh(warm, false);
      s.pos.length = 0;
      return [mesh];
    });
  }

  /* Round trees and tall cypresses */
  const trees = TREES.map(([u, across]) => [u, pathV(u) + across]);
  for (let u = 1262; u < FRONT - 3; u += 5) {
    for (const side of [-1, 1]) {
      const v = MID + side * pick(14, 40);
      if (u > 1285 || rand() < 0.4) trees.push([u + pick(-2, 2), v]);
    }
  }
  const tree = (s, u, v) => {
    const [x, , z] = P(u, v, 0);
    if (rand() < 0.38) {
      const h = pick(7.5, 10.5), r = pick(1.3, 1.7), turn = rand();
      lathe(s, x, z, [[0, r * 0.85, "#5f7c40"], [h * 0.35, r, "#769455"], [h * 0.8, r * 0.95, "#8cab66"], [h, r * 0.55, "#a2bf79"], [h + 0.25, 0, "#a2bf79"]], 6, turn);
    } else {
      const w = pick(4.8, 6.8);
      s.at({ x, y: w * 0.45, z, ry: rand() * 6 }, () => s.rock(rand, w, w * pick(0.85, 1.05), w, "#adc783", { low: "#5c7a43", rough: 0.22 }));
      s.pole([x, 0, z], [x, w * 0.3, z], 0.3, "#7b604c", 0.25, 4);
    }
  };
  // none may stand in the channel, nor in a tower
  const clear = ([u, v]) => u < FRONT - 2 && (v < near(u) - 2.5 || v > out(u) + 2.5) && TOWERS.every(([a, b]) => Math.hypot(a - u, b - v) > 4.5);
  const stand = trees.filter(clear);
  for (let near = 1258; near < FRONT; near += 30) {
    part(BEFORE, Infinity, (s) => {
      stand.filter(([u]) => u >= near && u < near + 30).forEach(([u, v]) => tree(s, u, v));
      if (!s.pos.length) return [];
      const mesh = s.mesh(leaf, false);
      s.pos.length = 0;
      return [mesh];
    });
  }

  // their long soft shadows, all thrown to the right
  const dusk = basic({ map: shade(), color: "#8c7260", transparent: true, depthWrite: false, opacity: 0.45 });
  const thrown = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
  const lay = (list, wide, long) => {
    const mesh = world.instanced(thrown, dusk, list.length);
    mesh.frustumCulled = false;
    list.forEach(([u, v], i) => mesh.setMatrixAt(i, m4.compose(pos.set(...P(u, v, 0.31)), q.setFromAxisAngle(up, -Math.PI * 0.75), size.set(long, 1, wide))));
    group.add(mesh);
    parts.push({ from: BEFORE, to: Infinity, meshes: [mesh] });
  };
  lay(TOWERS, 4.2, 16);
  lay(stand, 4.4, 7.5);

  /* Pastel cubes: two loose rows along the water, and two heaps on the platform */
  const spots = [];
  const cube = (u, v, y, s) => {
    const [x, , z] = P(u, v, 0);
    spots.push({ x, y, z, size: s, ry: Math.PI / 4 + pick(-0.6, 0.6), colour: any(PASTELS.concat("#f0b8f4", "#b8d8f8", "#b8f4cc", "#f8f49c")) });
  };
  for (let u = 1198; u < FRONT - 4; u += pick(1.3, 2.7)) {
    const side = rand() < 0.5 ? -1 : 1, v = side < 0 ? near(u) - pick(2.5, 12) : out(u) + pick(2.5, 10);
    // not on a tower, nor on the 90% mark
    if (TOWERS.every(([a, b]) => Math.hypot(a - u, b - v) > 3.5) && Math.hypot(u - 1246.8, v + 135.2) > 3) cube(u, v, 0.12, 1.6);
  }
  for (const v of [MID + 10.5, MID - 9.5]) {
    for (let i = 0; i < 15; i++) cube(1416 + (i % 5) * 3 + pick(-1, 1), v + (Math.floor(i / 5) - 1) * 3 + pick(-1, 1), 0.34, 1.3);
  }
  kit.cubes(BEFORE - 1, Infinity, spots);

  /* The plain beyond, which the last powder cloud brings in */
  part(215.75, Infinity, (s) => {
    const bands = [[1250, "#ddd3ac"], [1380, "#cfc995"], [1520, "#c6c48e"], [1720, "#d4d2a8"]];
    for (let i = 0; i + 1 < bands.length; i++) {
      const [a, ca] = bands[i], [b, cb] = bands[i + 1];
      const q = [P(a, MID - 320, -0.7), P(b, MID - 320, -0.7), P(b, MID + 320, -0.7), P(a, MID + 320, -0.7)];
      s.tri(q[0], q[1], q[2], ca, cb, cb).tri(q[0], q[2], q[3], ca, cb, ca);
    }
  }, { shadow: false });

  /* The way into the palace, in place of the pyramid and the slab under it */
  for (const p of world.laid ?? []) if (Math.abs(p.beat - level.pyramid.beat) < 0.01) world.hide(p);
  const corner = 1394.1;
  part(BEFORE, Infinity, (s) => {
    const top = "#9a6a5c", side = "#80554b";
    const poly = [[corner + 1.4, MID - 1], [DOOR + 18, MID - 1], [DOOR + 18, MID + 1], [corner - 0.6, MID + 1], [corner - 1.4, MID + 0.2], [corner - 0.2, MID - 1]]
      .map(([u, v]) => { const p = P(u, v, 0); return [p[0], p[2]]; });
    s.prism(poly, -7, 0.5, { cap: top, high: side, low: side });
  });

  const [px, , pz] = P(DOOR, MID, 0);
  part(206, Infinity, (s) => {
    s.at({ x: px, z: pz, ry: Math.PI / 4 }, () => palace(s));
    const mesh = s.mesh(pale);
    s.pos.length = 0;
    return [mesh];
  });
  // inside: warm walls that make their own light
  const inside = basic({ vertexColors: true });
  part(206, Infinity, (s) => {
    s.at({ x: px, z: pz, ry: Math.PI / 4 }, () => {
      const warm = "#ffb45c", deep = "#c2602c", lit = "#ffe2a0";
      // side walls, ceiling, the far wall with a lit arch, and a red runner beside the way
      for (const k of [-1, 1]) {
        const w = [[5.95 * k, 0.36, 0.6], [5.95 * k, 0.36, 19], [5.95 * k, 19, 19], [5.95 * k, 19, 0.6]];
        const c = [warm, deep, deep, warm];
        const o = k > 0 ? [0, 1, 2, 3] : [3, 2, 1, 0];
        s.tri(w[o[0]], w[o[1]], w[o[2]], c[o[0]], c[o[1]], c[o[2]]).tri(w[o[0]], w[o[2]], w[o[3]], c[o[0]], c[o[2]], c[o[3]]);
        for (const z of [5, 12]) s.pole([5.4 * k, 0.3, z], [5.4 * k, 18.9, z], 0.55, "#e08a48", 0.55, 6);
      }
      s.quad([-6, 18.95, 0.6], [6, 18.95, 0.6], [6, 18.95, 19], [-6, 18.95, 19], deep);
      face(s, 18.9, -6, 6, 1, () => 0.3, () => 19, warm);
      face(s, 18.7, -3.6, 3.6, 12, () => 0.36, (x) => arch(x, 3.6, 8, 13), lit);
      s.quad([-6, 0.37, 0.6], [-6, 0.37, 19], [6, 0.37, 19], [6, 0.37, 0.6], "#e79a54");
    });
    const mesh = s.mesh(inside, false);
    s.pos.length = 0;
    return [mesh];
  }, { shadow: false });

  // Two tall arched leaves that swing inwards as the line comes near
  const leaves = [1, -1].map((k) => {
    let mesh;
    part(206, Infinity, (s) => {
      const top = (x) => arch(x + 5.6 * k, 5.6, 12, 18); // x from the hinge
      const [a, b] = k > 0 ? [-5.6, 0] : [0, 5.6];
      face(s, 0, a, b, 8, () => 0.4, top, "#8a5138");
      for (const y of [1, 4.6, 8.2, 11.8]) face(s, -0.08, a + 0.5, b - 0.5, 1, () => y, () => y + 0.5, "#e2ab5c");
      for (const y of [2.6, 6.2, 9.8]) {
        for (const x of [a + 1.5, b - 1.5]) s.at({ x, y, z: -0.15 }, () => s.box(0.55, 0.55, 0.2, "#f4cc7c"));
      }
      // the back of the leaf, seen once it stands open
      for (let i = 0; i < 8; i++) {
        const c = a + ((b - a) * i) / 8, d = a + ((b - a) * (i + 1)) / 8;
        s.quad([c, 0.4, 0.3], [d, 0.4, 0.3], [d, top(d), 0.3], [c, top(c), 0.3], "#c98450");
      }
      const h = P(DOOR + 0.2, MID + 5.6 * k, 0);
      mesh = loose(s, h[0], 0, h[2], Math.PI / 4);
      mesh.castShadow = false;
      s.pos.length = 0;
      return [mesh];
    });
    return { mesh, k };
  });
  // a soft light spilling from the hall
  const spill = basic({ map: glow("#ffb050", "#ffe0a0"), transparent: true, depthWrite: false, opacity: 0, blending: 2 });
  part(206, Infinity, () => {
    const mesh = world.instanced(new PlaneGeometry(1, 1), spill, 1);
    const [x, , z] = P(DOOR - 3, MID, 0);
    mesh.setMatrixAt(0, m4.compose(pos.set(x, 6, z), q.setFromAxisAngle(up, Math.PI * 1.25), size.set(20, 18, 1)));
    mesh.frustumCulled = false;
    return [mesh];
  });
  move(-Infinity, Infinity, () => {
    // the pyramid stays out of sight
    for (const h of world.halves ?? []) h.mesh.visible = false;
    const open = smooth(clamp01(world.open ?? 0));
    for (const { mesh, k } of leaves) mesh.rotation.y = Math.PI / 4 + k * open * 1.6;
    spill.opacity = 0.35 * open;
  });

  // Clouds of coloured powder: up in a quarter beat, then spreading as they thin
  const bursts = BURSTS.map(([at, across, ahead, colour, big]) => {
    // read off the screen, so turned to the way the camera looks at that moment
    const line = spot(at + 0.3), yaw = (world.rig(at + 0.3 + FIRST).yaw * Math.PI) / 180;
    const fx = Math.sin(yaw), fz = Math.cos(yaw), left = across * 0.85, on = ahead - 3;
    const p = { x: line.x + fx * on + fz * left, y: line.y, z: line.z + fz * on - fx * left };
    const meshes = [0, 1].map((n) => {
      const mat = basic({ map: dust, color: POWDER[colour] ?? colour, transparent: true, depthWrite: false, opacity: 0 });
      const mesh = world.instanced(flat1, mat, 1);
      mesh.frustumCulled = false;
      mesh.visible = false;
      group.add(mesh);
      return { mesh, mat, turn: rand() * 6, x: p.x + n * pick(1, 3), y: p.y + 4 - n, z: p.z - n * pick(1, 3), k: n ? 0.75 : 1 };
    });
    return { at, size: big * (big > 27 ? 1.9 : 1.55), meshes };
  });
  const spin = new Quaternion(), front = new Vector3(0, 0, 1);
  move(-Infinity, Infinity, (b) => {
    for (const c of bursts) {
      const t = b - c.at, on = t > 0 && t < 2.1;
      for (const m of c.meshes) {
        m.mesh.visible = on;
        if (!on) continue;
        const rise = 1 - (1 - clamp01(t / 0.35)) ** 2;
        const s = c.size * m.k * (0.35 + 0.65 * rise + 0.14 * t);
        m.mat.opacity = 0.78 * rise * (1 - ease(t, 0.6, 2.1));
        pos.set(m.x, m.y + t * 0.8, m.z);
        // brought towards the eye and shrunk to match, so the ground does not slice through it
        const eyeAt = world.camera.position, near = clamp01((s * 0.45 - pos.y) / Math.max(1, eyeAt.y - pos.y)), f = Math.min(0.55, near);
        pos.lerp(eyeAt, f);
        const wide = s * (1 - f);
        q.copy(world.camera.quaternion).multiply(spin.setFromAxisAngle(front, m.turn + t * 0.12));
        m.mesh.setMatrixAt(0, m4.compose(pos, q, size.set(wide, wide, wide)));
        m.mesh.instanceMatrix.needsUpdate = true;
      }
    }
  });

  /* The end: the two faces in the sky, and the camera drawing back */
  const sky = basic({ map: faces(), transparent: true, depthWrite: false, fog: false, opacity: 0 });
  const picture = world.instanced(new PlaneGeometry(1, 1), sky, 1);
  picture.frustumCulled = false;
  picture.visible = false;
  group.add(picture);
  {
    // Placed along the last view's line of sight, well behind the palace
    const far = 520, f = 180 / Math.tan((79 * Math.PI) / 360); // pixels of a 640 by 360 view
    const tilt = (7.8 * Math.PI) / 180, right = ((316 - 320) / f) * far, above = ((180 - 60) / f) * far;
    const u = 1280 + far * Math.cos(tilt) + above * Math.sin(tilt);
    const y = 18 - far * Math.sin(tilt) + above * Math.cos(tilt);
    pos.set(...P(u, -131.8 - right, y));
    q.setFromAxisAngle(up, Math.PI * 1.25);
    picture.setMatrixAt(0, m4.compose(pos, q, size.set((94 / f) * far, (76 / f) * far, 1)));
  }

  let beat = 0;
  move(-Infinity, Infinity, (b) => {
    beat = b;
    const k = ease(b, 220.9, 226.5);
    sky.opacity = k;
    picture.visible = k > 0;
  });

  const eye = new Vector3(), target = new Vector3(), aim = new Quaternion(), was = new Quaternion(), from = new Vector3();
  return function after(_, camera) {
    const b = beat;
    // the garden is hazier than the look alone makes it
    const [near, far] = world.colours.fog, haze = ease(b, 186, 189.5);
    const mild = [near + (4 - near) * haze, far + (58 - far) * haze];
    if (b < 217.25) return haze > 0 ? { fog: mild } : null;
    // With reduced motion nothing travels: a cut to the doorway, then one to the last view.
    if (world.calm && b < PULL[0][0]) return { fog: mild };
    const key = world.calm ? (b < 221.5 ? PULL[2] : PULL.at(-1)) : drawn(b);
    const w = world.calm ? 1 : ease(b, 217.25, PULL[0][0]);
    const [, u, v, h, down, fov] = key;
    const tilt = (down * Math.PI) / 180, c = Math.cos(tilt);
    from.copy(camera.position);
    was.copy(camera.quaternion);
    eye.set(...P(u, v, h));
    target.set(eye.x + c * R, h - Math.sin(tilt), eye.z + c * R);
    camera.up.set(0, 1, 0);
    camera.position.copy(eye);
    camera.lookAt(target);
    aim.copy(camera.quaternion);
    camera.position.lerpVectors(from, eye, w);
    camera.quaternion.slerpQuaternions(was, aim, w);
    // Narrow screens keep the same width in view.
    const reach = Math.min(1.35, world.reach ?? 1);
    const wide = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * reach) * 180) / Math.PI;
    camera.fov += (wide - camera.fov) * w;
    camera.far = 900;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // The haze is measured from near the line, so it is pushed out as the camera draws back.
    return { fog: [mild[0] + (34 - mild[0]) * w, mild[1] + (212 - mild[1]) * w] };
  };
}
