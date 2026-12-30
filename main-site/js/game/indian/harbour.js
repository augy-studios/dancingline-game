// The harbour, beats 50 to 78: container ships under the path, the hollow lighthouse, boats, gulls and the sea.

import { Color, Group, IcosahedronGeometry, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from "../../../vendor/three.min.js";
import { Sculpt, mixed, painted, shade } from "../sculpt.js";
import { FIRST } from "./kit.js";
import { SHIFT } from "../../levels/the-indian-journey-ground.js";

const R = Math.SQRT1_2;
// Drawn from just before the town's ground breaks until the cave has taken over
const FROM = 50.3, TO = 86;
// The sea lies under the sand before it breaks
const SEAFROM = 49.9;
const SEA = -2.6, DECK = 0.2, PATH = 0.5;
// Past the lighthouse the path, and all beside it, sits this far further left than in the recording
const LEFT = (SHIFT[0] - SHIFT[1]) * Math.SQRT1_2;

const DECKC = "#5d485b", HULL = "#40385a", BOWC = "#6e5a7c", STRIPE = "#b8402c", KEEL = "#7a2a20", TRIM = "#f1ece6";
const WHITE = "#f4f1ec", SHADE = "#cfc8c8", GLASS = "#24405a", STEEL = "#565066";
const RED = "#c14931", RED2 = "#a54b41", PURPLE = "#6e5a7c", SAGE = "#8aa08a", BLUE = "#7a9ab0", PINK = "#e6d8d0", YELLOW = "#f3e476", MAUVE = "#b4a0b0";
const DARKRED = "#8a3029", PLUM = "#564261", SLATE = "#62748a";
const ALL = [RED, RED, RED, RED2, DARKRED, PURPLE, PLUM, SAGE, SAGE, BLUE, SLATE, PINK, MAUVE, YELLOW];
const FREIGHT = [RED, RED, RED, RED, RED2, RED2, DARKRED, DARKRED, DARKRED, PURPLE, PURPLE, PLUM, PLUM, SLATE, SLATE, BLUE, PINK, PINK, MAUVE, SAGE];

// Places here are [u, v]: u runs up the screen's diagonal, v to its left.
const xz = ([u, v]) => [(u + v) * R, (u - v) * R];

// Deck outlines and fittings. `at` and `turn` set each ship's own axis, the bow is at its far end along it.
// The three under the path point back the way the line came, so their tall sterns stand beyond it.
const lefter = (pts) => pts.map(([u, v]) => [u, v + LEFT]);
const SHIPS = [
  {
    at: [322, 2.5], turn: Math.PI, colours: ALL, high: 0.55,
    hull: [[322, -6], [386, -6], [390, -4.5], [393.5, -2.5], [396.5, 1], [397, 6], [393, 9.5], [386, 11], [322, 11], [314, 8.5], [308, 2.5], [314, -3.5]],
    bridge: [388, 7.2, 6.6], cranes: [[362, 8.6], [378, -4]],
  },
  {
    at: [400.5, -28 + LEFT], turn: 0.29 + Math.PI, colours: FREIGHT, high: 0.36,
    hull: lefter([[400, -25], [406, -17.8], [448, -6], [456, -8], [461, -12], [462, -17], [457, -21.5], [448, -23.5], [412, -33.5], [405, -31]]),
    bridge: [453, -14.5 + LEFT, 8], cranes: [[428, -27 + LEFT], [440, -9 + LEFT]],
  },
  {
    at: [447, -26.836], turn: 0.43 + Math.PI, colours: FREIGHT, high: 0.36, mast: true,
    hull: [[438, -26.836], [448, -17.336], [499, 4.864], [506, 1.864], [511.5, -4.836], [509, -11.836], [498, -17.636], [455.5, -37.136], [447, -34.836], [441, -30.836]],
    bridge: [501, -3.836, 8.5], cranes: [[470, -8.836], [488, -1.836]],
  },
  // Moored alongside, further off
  {
    at: [380, 24], turn: -0.12, colours: FREIGHT, high: 0.5, faded: 0.3, haze: [[55, 0.25], [59, 0]],
    hull: [[378, 15], [452, 7.5], [461, 9], [467, 13.5], [461, 19.5], [454, 23], [381, 31], [376, 27.5], [375, 21]],
    bridge: [382.5, 22.8, 10], cranes: [[406, 27], [432, 11]],
  },
];

// Gulls as the recording flies them: [beat, x, y, z]
const GULLS = [
  [[52, 260.3, 9.9, 265], [54, 266.3, 11.4, 274.3], [56, 268.9, 12.5, 265], [57, 275.2, 14.1, 271.3], [58, 290, 16.2, 285.7], [59, 286.5, 17.7, 298.1], [60, 269.8, 22.1, 304.8], [61, 267.2, 21.5, 315.3], [62.5, 272.3, 21.4, 329], [63, 275.8, 16.4, 326.4], [64, 276.1, 19.4, 324.2], [66, 288.5, 14.2, 302.9], [68, 301.4, 17, 316.7], [70.5, 295, 19.9, 346.4], [71, 291.1, 21.2, 349.2], [72, 301.5, 18.1, 337.2], [74, 324.1, 15.4, 331.3], [78, 345, 17, 345]],
  [[52, 280.4, 7.5, 258.1], [54, 284.3, 9.3, 267.5], [56, 278.7, 10.3, 284.6], [57, 271.3, 11, 291.2], [59, 263.2, 15.4, 291.1], [60, 270.1, 20.4, 304.5], [62.5, 304.6, 14.3, 312.6], [64, 305.2, 9.8, 304.8], [66, 293.7, 14.2, 323.3], [68, 295.7, 9.5, 323], [70.5, 298.9, 15.1, 341.8], [71, 307.8, 13.8, 334.9], [72, 289.8, 21.3, 347.4], [74, 308.9, 16.1, 339], [78, 330, 18, 350]],
  [[52, 308.1, 5, 249.9], [56, 278.4, 13.7, 308.3], [59, 308, 11, 259.6], [62.5, 273.7, 14.4, 280.9], [64, 260.1, 16.3, 309.6], [66, 312.1, 8.2, 308.5], [68, 331, 13.9, 334.1], [70, 329.4, 15.9, 353], [72, 325, 16.2, 336.1], [75, 362.8, 20.1, 343], [78, 370, 20, 370]],
];

// How dark the near water lies, beat by beat
const DEPTH = [[49, 0], [54, 0.15], [56, 0.7], [57.5, 1], [59, 0.7], [60.5, 0.15], [62, 0], [66, 0.15], [69, 0.35], [71, 0.85], [72, 0.65], [74, 0.2], [76, 0]];
const along = (keys, b) => {
  const i = keys.findIndex((k) => k[0] > b);
  if (i < 1) return keys[i === 0 ? 0 : keys.length - 1][1];
  const [a, va] = keys[i - 1], [c, vc] = keys[i];
  return va + ((vc - va) * (b - a)) / (c - a);
};

export function harbour(kit) {
  const { part, move, loose, pick, rand, any, spot, powder, world, basic, owned, group, parts, solid } = kit;

  // The path, as [u, v], so deck cargo can keep off it
  const path = [];
  for (let b = 49; b < 80; b += 0.05) {
    const p = spot(b);
    path.push([(p.x + p.z) * R, (p.x - p.z) * R]);
  }

  const foamPaint = basic({ vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false });
  const wavePaint = basic({ vertexColors: true, transparent: true, opacity: 0.92, depthWrite: false });
  // Towards the camera from the line, each time it passes a stretch of path
  const sight = [];
  for (let b = 51.5; b < 76.5; b += 0.25) {
    for (const early of [-0.4, 0, 0.9, 1.8]) {
      const p = spot(b), r = world.rig(b - early + FIRST);
      const yaw = (r.yaw * Math.PI) / 180, x = -Math.sin(yaw), z = -Math.cos(yaw);
      sight.push({ u: (p.x + p.z) * R, v: (p.x - p.z) * R, du: (x + z) * R, dv: (x - z) * R, rise: Math.tan((r.pitch * Math.PI) / 180) });
    }
  }

  // Reflections lie below the water but are depth tested as if painted on it
  const mirrored = basic({ vertexColors: true, depthWrite: false, transparent: true, opacity: 0 });
  mirrored.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
      vec3 ray = (modelMatrix * vec4(transformed, 1.0)).xyz - cameraPosition;
      vec4 onSea = projectionMatrix * viewMatrix * vec4(cameraPosition + ray * ((${(SEA + 0.02).toFixed(2)} - cameraPosition.y) / ray.y), 1.0);
      gl_Position.z = onSea.z / onSea.w * gl_Position.w;`);
  };
  const unlit = (s, mat, order = 0) => {
    const mesh = new Mesh(s.geometry(), mat);
    owned.push(mesh.geometry);
    mesh.renderOrder = order;
    return mesh;
  };
  const up = (s, pts, y, colour) => {
    // A flat convex patch facing up
    const p = pts.map((q) => xz(q));
    for (let i = 1; i < p.length - 1; i++) {
      const a = [p[0][0], y, p[0][1]], b = [p[i][0], y, p[i][1]], c = [p[i + 1][0], y, p[i + 1][1]];
      const faces = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0;
      s.tri(a, faces ? b : c, faces ? c : b, colour);
    }
  };
  const wall = (s, a, b, c, d, high, low = high) => s.quad(a, b, c, d, high, low).quad(b, a, d, c, high, low);
  // The tops of these are listed in the level's ground file, so keep the two in step
  const block = (s, pts, bottom, top, cap, side = cap, low = side) => s.prism(pts.map(xz), bottom, top, { cap, high: side, low });
  // A face turned towards `out`
  const faced = (s, a, b, c, d, out, high, low = high) => {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], g = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]];
    return n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0 ? s.quad(a, b, c, d, high, low) : s.quad(b, a, d, c, high, low);
  };
  const smooth = (v) => v * v * (3 - 2 * v), clamp01 = (v) => Math.max(0, Math.min(1, v));

  // Ragged pale water round an outline
  const foam = (s, outline, centre, wide) => {
    const ring = [];
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.8);
      for (let k = 0; k < n; k++) ring.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    });
    const out = ring.map((p) => {
      const d = Math.hypot(p[0] - centre[0], p[1] - centre[1]) || 1, k = wide * (rand() < 0.15 ? pick(1.6, 2.4) : pick(0.25, 1.1));
      return [p[0] + ((p[0] - centre[0]) / d) * k * 0.5, p[1] + Math.sign(p[1] - centre[1]) * k];
    });
    ring.forEach((p, i) => {
      const j = (i + 1) % ring.length;
      up(s, [p, out[i], out[j], ring[j]], SEA + 0.04, "#efe6e6");
    });
  };

  // How high above the path something here may stand without hiding the line as it passes
  const room = (corners) => {
    const u = corners.map((p) => p[0]), v = corners.map((p) => p[1]);
    const u0 = Math.min(...u) - 0.3, u1 = Math.max(...u) + 0.3, v0 = Math.min(...v) - 0.3, v1 = Math.max(...v) + 0.3;
    let most = 14;
    for (const q of sight) {
      for (let d = 0.2; d < 22; d += 0.25) {
        const x = q.u + q.du * d, y = q.v + q.dv * d;
        if (x > u0 && x < u1 && y > v0 && y < v1) {
          most = Math.min(most, 0.6 + d * q.rise);
          break;
        }
      }
    }
    return most;
  };

  const ship = (s, under, soft, def, extra) => {
    const { hull, faded = 0 } = def;
    const tone = (c) => (faded ? mixed(c, "#e9e2e4", faded) : c);
    const cos = Math.cos(def.turn), sin = Math.sin(def.turn);
    // Ship places: a along the ship, c to its left
    const local = ([u, v]) => [(u - def.at[0]) * cos + (v - def.at[1]) * sin, -(u - def.at[0]) * sin + (v - def.at[1]) * cos];
    const place = ([a, c]) => [def.at[0] + a * cos - c * sin, def.at[1] + a * sin + c * cos];
    const world3 = (a, c, y) => { const [x, z] = xz(place([a, c])); return [x, y, z]; };
    const outline = hull.map(local);
    const a0 = Math.min(...outline.map((p) => p[0])), a1 = Math.max(...outline.map((p) => p[0]));
    const mid = [(a0 + a1) / 2, outline.reduce((t, p) => t + p[1], 0) / hull.length];
    const bowA = a1 - 9;
    const route = path.map(local);
    const centreC = (() => {
      const cs = outline.map((p) => p[1]);
      return (Math.min(...cs) + Math.max(...cs)) / 2;
    })();
    const sides = (a) => {
      const cs = [];
      outline.forEach((p, i) => {
        const q = outline[(i + 1) % outline.length];
        if ((p[0] - a) * (q[0] - a) <= 0 && p[0] !== q[0]) cs.push(p[1] + ((q[1] - p[1]) * (a - p[0])) / (q[0] - p[0]));
      });
      return cs.length > 1 ? [Math.min(...cs), Math.max(...cs)] : null;
    };
    const rect = (a, c, long, wide) => [[a, c - wide / 2], [a + long, c - wide / 2], [a + long, c + wide / 2], [a, c + wide / 2]].map(place);
    const clear = (a, c, long, wide, gap = 1.3) => !route.some((p) => p[0] > a - gap && p[0] < a + long + gap && Math.abs(p[1] - c) < wide / 2 + gap);

    up(s, hull, DECK, tone(DECKC));
    // The bare foredeck, a little paler
    const front = outline.filter((p) => p[0] >= bowA);
    up(s, front.map((p) => place([p[0] - 0.3, mid[1] + (p[1] - mid[1]) * 0.93])), DECK + 0.02, tone(BOWC));

    // The waterline: pulled well back under the bow so it overhangs, and tucked in at the stern
    const keel = outline.map(([a, c]) => {
      const bow = smooth(clamp01((a - (a1 - 16)) / 16)), stern = smooth(clamp01((a0 + 6 - a) / 6));
      return [a - bow * bow * 6 + stern * 2, centreC + (c - centreC) * (0.9 - bow * 0.35 - stern * 0.12)];
    });
    // Height of the wall round the deck: it sweeps up to the bow
    const rise = (a) => 0.3 + 1.9 * smooth(clamp01((a - (a1 - 20)) / 20)) ** 1.4 + 0.45 * smooth(clamp01((a0 + 8 - a) / 8));
    const wet = [];
    outline.forEach((p, i) => {
      const j = (i + 1) % outline.length, q = outline[j];
      const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3));
      const [mx, mz] = xz(place(mid));
      for (let k = 0; k < n; k++) {
        const along2 = (t, list) => [list[i][0] + (list[j][0] - list[i][0]) * t, list[i][1] + (list[j][1] - list[i][1]) * t];
        const d0 = along2(k / n, outline), d1 = along2((k + 1) / n, outline);
        const k0 = along2(k / n, keel), k1 = along2((k + 1) / n, keel);
        const [x0, z0] = xz(place(d0)), [x1, z1] = xz(place(d1));
        const len = Math.hypot(x1 - x0, z1 - z0) || 1;
        let nx = (z1 - z0) / len, nz = -(x1 - x0) / len;
        if (nx * ((x0 + x1) / 2 - mx) + nz * ((z0 + z1) / 2 - mz) < 0) { nx = -nx; nz = -nz; }
        const out = [nx, 0, nz];
        // A point on the side at a height: the flare curves in towards the water
        const at = (deck, low, y, o = 0) => {
          const f = Math.max(0, (DECK - y) / (DECK + 3.3)) ** 1.6;
          const w = world3(deck[0] + (low[0] - deck[0]) * f, deck[1] + (low[1] - deck[1]) * f, y);
          return [w[0] + nx * o, y, w[2] + nz * o];
        };
        const band = (hi, lo, c, o = 0) => faced(s, at(d0, k0, hi, o), at(d1, k1, hi, o), at(d1, k1, lo, o), at(d0, k0, lo, o), out, tone(c));
        band(DECK, -0.6, HULL);
        band(-0.6, -1.2, HULL);
        band(-1.2, -1.45, TRIM, 0.05);
        band(-1.45, -2.75, STRIPE);
        band(-2.75, -3.3, KEEL);
        // The wall above the deck, held low wherever it could cover the line
        const h0 = Math.min(rise(d0[0]), Math.max(0.12, room([place(d0), place(d1)]) - 0.3));
        const h1 = Math.min(rise(d1[0]), h0 + 0.6);
        const top0 = [x0, DECK + h0, z0], top1 = [x1, DECK + h1, z1];
        wall(s, [x0, DECK, z0], [x1, DECK, z1], top1, top0, tone(HULL));
        wall(s, [x0 + nx * 0.02, DECK + h0, z0 + nz * 0.02], [x1 + nx * 0.02, DECK + h1, z1 + nz * 0.02], [x1, DECK + h1 + 0.14, z1], [x0, DECK + h0 + 0.14, z0], tone(TRIM));
        // Rails along the top
        if (room([place(d0), place(d1)]) > Math.max(h0, h1) + 0.9) {
          s.pole([x0, DECK + h0, z0], [x0, DECK + h0 + 0.85, z0], 0.05, tone(TRIM), 0.05, 3);
          s.pole([x0, DECK + h0 + 0.85, z0], [x1, DECK + h1 + 0.85, z1], 0.045, tone(TRIM), 0.045, 3);
        }
        // The hull's own shape in the water, ragged at the bottom
        const a = at(d0, k0, SEA - 0.05, 0.1), b = at(d1, k1, SEA - 0.05, 0.1), deep = pick(1.6, 2.6);
        wall(under, a, b, [b[0] + nx * 0.6, SEA - deep, b[2] + nz * 0.6], [a[0] + nx * 0.6, SEA - deep, a[2] + nz * 0.6], tone("#8e727e"), tone("#a9979f"));
        wet.push([x0, z0]);
      }
    });
    foam(soft, hull, place(mid), 1.3);

    // Fittings keep their places clear of cargo
    const blocked = [];
    const keep = (a, c, long, wide) => blocked.push([a, a + long, c - wide / 2, c + wide / 2]);

    // The bridge house at the stern: storeys of windows, wings, mast and funnel
    {
      const [ba, bc] = local([def.bridge[0], def.bridge[1]]), wide = def.bridge[2], long = 4.2, a = ba - 1.2;
      const most = room(rect(a, bc, long, wide)) - (DECK - PATH);
      const storeys = Math.max(1, Math.min(4, Math.floor((most - 1.2) / 1.45)));
      let y = DECK;
      const windows = (a, c, long, wide, y) => {
        const glass = tone(GLASS), n = Math.floor(wide / 1.15), m = Math.floor(long / 1.15);
        const pane = (p, q, out) => {
          const A = world3(...p, y + 0.45), B = world3(...q, y + 0.45), C = world3(...q, y + 1.05), D = world3(...p, y + 1.05);
          const [ox, oz] = xz([out[0] * cos - out[1] * sin, out[0] * sin + out[1] * cos]);
          const push = (v) => [v[0] + ox * 0.04, v[1], v[2] + oz * 0.04];
          faced(s, push(A), push(B), push(C), push(D), [ox, 0, oz], glass);
        };
        for (let k = 0; k < n; k++) {
          const c0 = c - wide / 2 + (wide * (k + 0.18)) / n, c1 = c - wide / 2 + (wide * (k + 0.82)) / n;
          pane([a, c0], [a, c1], [-1, 0]);
          pane([a + long, c0], [a + long, c1], [1, 0]);
        }
        for (let k = 0; k < m; k++) {
          const p0 = a + (long * (k + 0.18)) / m, p1 = a + (long * (k + 0.82)) / m;
          pane([p0, c - wide / 2], [p1, c - wide / 2], [0, -1]);
          pane([p0, c + wide / 2], [p1, c + wide / 2], [0, 1]);
        }
      };
      for (let k = 0; k < storeys; k++) {
        const w = k ? wide - 1.4 : wide, l = k ? long - 0.5 : long;
        block(s, rect(a, bc, l, w), y, y + 1.35, tone(WHITE), tone(WHITE), tone(SHADE));
        block(s, rect(a - 0.2, bc, l + 0.4, w + 0.4), y + 1.35, y + 1.5, tone(TRIM), tone(SHADE));
        windows(a, bc, l, w, y);
        y += 1.45;
      }
      // Wheelhouse with a band of glass, and wings out to each side
      const room2 = DECK + most;
      if (y + 1.4 <= room2) {
        block(s, rect(a + 0.4, bc, long - 1, wide - 2), y, y + 1.3, tone(WHITE), tone(WHITE), tone(SHADE));
        windows(a + 0.4, bc, long - 1, wide - 2, y - 0.05);
        if (room(rect(a + 1.6, bc, 1.4, wide + 3.4)) - (DECK - PATH) > y + 0.3) block(s, rect(a + 1.6, bc, 1.4, wide + 3.4), y - 0.1, y + 0.2, tone(TRIM), tone(SHADE));
        block(s, rect(a + 0.2, bc, long - 0.6, wide - 1.6), y + 1.3, y + 1.5, tone("#d8d0cc"), tone(SHADE));
        y += 1.5;
      }
      const top = Math.min(y + 3.2, DECK + most + 1.5);
      const foot = world3(a + 1.8, bc, y), head = world3(a + 1.8, bc, top);
      s.pole(foot, head, 0.16, tone(WHITE), 0.08, 5);
      s.pole(world3(a + 1.8, bc - 1.4, y + (top - y) * 0.62), world3(a + 1.8, bc + 1.4, y + (top - y) * 0.62), 0.06, tone(WHITE), 0.06, 3);
      // Radar, turning with the beat
      const radar = new Sculpt();
      radar.box(2.6, 0.32, 0.4, tone(WHITE), tone("#9a3a30"));
      const dish = loose(radar, head[0], head[1] + 0.15, head[2]);
      extra.push(dish);
      spinning.push(dish);
      keep(a - 0.4, bc, long + 0.6, wide + 0.3);

      // Funnel with coloured bands, just aft
      const side = bc + (bc > centreC ? -1 : 1) * 0.6;
      let fa = a - 2.9;
      if (sides(fa - 0.1) === null || fa < a0 + 1.2) fa = a0 + 1.2;
      const fh = Math.max(2.4, Math.min(y + 1.6, DECK + room(rect(fa, side, 2.4, 2.8)) - (DECK - PATH)) - DECK);
      const ring = (r) => Array.from({ length: 8 }, (_, i) => place([fa + 1.2 + Math.cos((i / 8) * 6.283) * r * 0.9, side + Math.sin((i / 8) * 6.283) * r * 1.15]));
      [["#c14931", 0.52], ["#f4f1ec", 0.14], ["#e8b83a", 0.16], ["#f4f1ec", 0.06], ["#2c2438", 0.12]].reduce((from, [c, part]) => {
        block(s, ring(1.15), from, from + fh * part, tone(c));
        return from + fh * part;
      }, DECK);
      keep(fa - 0.2, side, 2.8, 3);
      smoke.push({ at: world3(fa + 1.2, side, DECK + fh), tail: world3(fa - 4, side + 1, DECK + fh), extra, tone: tone("#b9aeb6") });

      // Lifeboats on davits, either side of the house
      for (const way of [-1, 1]) {
        const c = bc + way * (wide / 2 - 0.2);
        const boatY = DECK + 1.75;
        if (room(rect(a, c, 3.6, 1.4)) - (DECK - PATH) < boatY + 0.9) continue;
        const pod = [[a + 0.2, c], [a + 0.9, c - 0.6], [a + 2.9, c - 0.6], [a + 3.6, c], [a + 2.9, c + 0.6], [a + 0.9, c + 0.6]].map(place);
        const boat = new Sculpt();
        boat.prism(pod.map(xz), boatY, boatY + 0.45, { cap: tone("#f08030"), high: tone("#e86a28"), grow: 1.12 });
        boat.prism(pod.map(xz), boatY + 0.45, boatY + 0.8, { cap: tone(WHITE), high: tone("#e86a28"), grow: 0.6 });
        const mesh = boat.mesh(solid);
        owned.push(mesh.geometry);
        extra.push(mesh);
        swaying.push({ mesh, phase: a + way });
        for (const p of [a + 0.7, a + 3]) s.pole(world3(p, c - way * 0.7, DECK + 1.4), world3(p, c, boatY + 1.15), 0.08, tone(STEEL), 0.08, 3);
      }
    }

    // Deck cranes: a post between the boxes and a jib that sways
    for (const spot0 of def.cranes) {
      const [a, c] = local(spot0);
      const s0 = sides(a);
      if (!s0 || !clear(a - 0.8, c, 1.6, 1.6)) continue;
      const most = room(rect(a - 4, c, 8, 2)) - (DECK - PATH), h = Math.min(6, most - 0.4);
      if (h < 2.2) continue;
      block(s, rect(a - 0.6, c, 1.2, 1.2), DECK, DECK + 1, tone("#8a8094"), tone(STEEL));
      s.pole(world3(a, c, DECK + 1), world3(a, c, DECK + h), 0.3, tone("#e8b83a"), 0.24, 4);
      const jib = new Sculpt(), foot = world3(a, c, 0);
      const to = world3(a + 4.4, c, 0);
      const dx = to[0] - foot[0], dz = to[2] - foot[2];
      jib.pole([0, 0, 0], [dx, -h * 0.28, dz], 0.17, tone("#e8b83a"), 0.1, 4);
      jib.pole([0, 0.7, 0], [dx, -h * 0.28, dz], 0.03, tone(STEEL), 0.03, 3);
      jib.pole([0, 0, 0], [0, 0.7, 0], 0.12, tone(STEEL), 0.12, 3);
      jib.pole([dx, -h * 0.28, dz], [dx, -h * 0.28 - 1.1, dz], 0.03, tone(STEEL), 0.03, 3);
      const mesh = jib.mesh(solid);
      mesh.position.set(foot[0], DECK + h - 0.15, foot[2]);
      owned.push(mesh.geometry);
      extra.push(mesh);
      swinging.push({ mesh, phase: a });
      keep(a - 0.8, c, 1.6, 1.6);
    }
    // A foremast light at the very bow of one ship
    if (def.mast) {
      const p = world3(a1 - 6, centreC, DECK);
      s.pole(p, [p[0], 5, p[2]], 0.14, tone(WHITE), 0.06, 4);
    }

    // Cargo: neat rows of containers over hatch covers, filling each gap right up to the groove
    const rib = (colour) => tone(shade(colour, 0.66));
    // Ribs, doors and the boxes away from the line cast no shadow, and the far ship goes without them
    const fine = new Sculpt();
    const box = (a, c, wide, long, y, tall, colour) => {
      const pts = [[a, c], [a + wide, c], [a + wide, c + long], [a, c + long]].map(place);
      const am = a + wide / 2, cm = c + long / 2, near = route.some((p) => Math.hypot(p[0] - am, p[1] - cm) < 7);
      block(near ? s : fine, pts, y, y + tall, tone(colour), tone(shade(colour, 0.95)), tone(shade(colour, 0.75)));
      // Ribs down the long sides and across the roof, doors on the ends, only near the line
      if (faded || !near) return;
      const mark = (p, q, lo, hi, off, colour2) => {
        const [ox, oz] = xz([off[0] * cos - off[1] * sin, off[0] * sin + off[1] * cos]);
        const P = world3(...p, 0), Q = world3(...q, 0), o = (v, h) => [v[0] + ox * 0.025, h, v[2] + oz * 0.025];
        faced(fine, o(P, lo), o(Q, lo), o(Q, hi), o(P, hi), [ox, 0, oz], colour2);
      };
      for (let k = c + 0.45; k < c + long - 0.3; k += 0.72) {
        mark([a, k], [a, k + 0.2], y + 0.12, y + tall - 0.12, [-1, 0], rib(colour));
        mark([a + wide, k], [a + wide, k + 0.2], y + 0.12, y + tall - 0.12, [1, 0], rib(colour));
        const top = [[a + 0.15, k], [a + wide - 0.15, k], [a + wide - 0.15, k + 0.18], [a + 0.15, k + 0.18]].map(place);
        up(fine, top, y + tall + 0.012, tone(shade(colour, 0.84)));
      }
      for (const [end, way] of [[c, -1], [c + long, 1]]) {
        for (const t of [0.12, 0.46, 0.54, 0.88]) mark([a + wide * t - 0.04, end], [a + wide * t + 0.04, end], y + 0.1, y + tall - 0.1, [0, way], rib(colour));
      }
    };
    // One box on the deck, with whatever is stacked on it
    const stack = (a, c, wide, long) => {
      const corners = [[a, c], [a + wide, c], [a + wide, c + long], [a, c + long]].map(place);
      const most = room(corners) - (DECK - PATH);
      const gap = Math.min(9, ...route.filter((p) => p[0] > a - 1 && p[0] < a + wide + 1).map((p) => Math.abs(p[1] - c - long / 2) - long / 2));
      const tall = Math.max(0.9, Math.min(1.45, most));
      box(a, c, wide, long, DECK, tall, any(def.colours));
      let top = tall;
      const tiers = gap > 1.2 && rand() < def.high ? (gap > 3.5 && rand() < 0.3 ? 2 : 1) : 0;
      for (let t = 0; t < tiers; t++) {
        if (top + 1.4 > most) break;
        box(a, c, wide, long, DECK + top + 0.04, 1.4, any(def.colours));
        top += 1.44;
      }
    };
    // Fills one strip across the deck, round the path, the fittings and what already stands there
    const strip = (a, wide, taken) => {
      const s0 = sides(a + 0.01), s1 = sides(a + wide - 0.01);
      if (!s0 || !s1) return;
      // A walkway stays clear inside the rails
      let free = [[Math.max(s0[0], s1[0]) + 0.6, Math.min(s0[1], s1[1]) - 0.6]];
      const take = (lo, hi) => {
        free = free.flatMap(([x, y]) => (hi <= x || lo >= y ? [[x, y]] : [[x, lo], [hi, y]].filter(([p, q]) => q - p > 0.01)));
      };
      const near = route.filter((p) => p[0] > a - 1.2 && p[0] < a + wide + 1.2);
      for (const [, c] of near) take(c - 1.22, c + 1.22);
      for (const [a0, a1, c0, c1] of [...blocked, ...taken]) if (a + wide > a0 + 0.02 && a < a1 - 0.02) take(c0, c1);
      const line = near.length ? near[near.length >> 1][1] : mid[1];
      for (const [lo, hi] of free) {
        // Start from the side nearest the path, so boxes stand against it
        const back = (lo + hi) / 2 < line;
        for (let used = 0; hi - lo - used >= 1.1;) {
          let long = Math.min(4.6, hi - lo - used);
          if (hi - lo - used - long < 1.1) long = Math.min(5.7, hi - lo - used);
          const c = back ? hi - used - long : lo + used;
          used += long + 0.14;
          stack(a + 0.06, c, wide - 0.12, long);
          taken.push([a, a + wide, c - 0.12, c + long + 0.12]);
        }
      }
    };
    const taken = [];
    for (let a = a0 + 2; a + 2.45 < bowA; a += 2.6) {
      // The hatch cover under this row
      const s0 = sides(a + 0.01), s1 = sides(a + 2.5);
      if (s0 && s1) {
        const lo = Math.max(s0[0], s1[0]) + 0.45, hi = Math.min(s0[1], s1[1]) - 0.45;
        up(s, [[a, lo], [a + 2.45, lo], [a + 2.45, hi], [a, hi]].map(place), DECK + 0.05, tone("#3f3248"));
      }
      strip(a, 2.55, taken);
      // Half boxes close up the corners of the zigzag
      strip(a, 1.25, taken);
      strip(a + 1.3, 1.25, taken);
    }

    if (fine.pos.length) {
      const mesh = fine.mesh(solid);
      mesh.castShadow = false;
      owned.push(mesh.geometry);
      extra.push(mesh);
    }

    // The raised forecastle at the bow, with its winch
    const fore = outline.filter((p) => p[0] > a1 - 7.5);
    if (fore.length > 2) {
      const pts = fore.map((p) => place([p[0] - 0.4, centreC + (p[1] - centreC) * 0.9]));
      const h = Math.min(1.25, room(pts) - (DECK - PATH) - 0.2);
      if (h > 0.25) {
        block(s, pts, DECK, DECK + h, tone(BOWC), tone(HULL));
        const c = fore.reduce((t, p) => t + p[1] / fore.length, 0);
        if (room(rect(a1 - 5.5, c, 1.2, 2)) - (DECK - PATH) > h + 0.8) block(s, rect(a1 - 5.5, c, 1.2, 2), DECK + h, DECK + h + 0.55, tone(STEEL));
      }
    }

    // The bow wave, and the wake trailing behind, sliding with the beat
    const surf = new Sculpt();
    const foot = (a, c) => { const [x, z] = xz(place([a, c])); return [x, SEA + 0.07, z]; };
    for (const way of [-1, 1]) {
      let last = [a1 - 5, centreC + way * 0.4];
      for (let k = 1; k <= 7; k++) {
        const next = [a1 - 5 - k * 2.4, centreC + way * (0.4 + k * 1.35 + Math.sqrt(k) * 0.9)], w = 1.1 * (1 - k / 9);
        const p = foot(...last), q = foot(...next), r = foot(next[0] - w, next[1]), t = foot(last[0] - w, last[1]);
        faced(surf, p, q, r, t, [0, 1, 0], tone("#ffffff"));
        last = next;
      }
    }
    const wake = new Sculpt();
    for (let k = 0; k < 16; k++) {
      const a = a0 - 0.6 - (k % 8) * 1.5 - pick(0, 1.2), way = k < 8 ? -1 : 1, spread = (a0 - a) * 0.34;
      const c = centreC + way * (1.2 + spread + pick(-0.4, 0.4)), w = pick(0.45, 0.9) * (1 - (a0 - a) / 18), len = pick(1.4, 2.8);
      faced(wake, foot(a, c), foot(a - len * 0.5, c + way * (0.3 + w)), foot(a - len, c + way * 0.6), foot(a - len * 0.45, c + way * (0.3 - w)), [0, 1, 0], tone("#ffffff"));
    }
    const trail = unlit(wake, wavePaint, -1);
    extra.push(unlit(surf, wavePaint, -1));
    extra.push(trail);
    const [wx, wz] = xz([-cos, -sin]);
    trailing.push({ mesh: trail, x: wx, z: wz });
  };

  // Everything here comes up out of the sea as the sand breaks, each a moment after the last
  const rise = (from, start, deep) => {
    const lift = new Group();
    group.add(lift);
    for (const p of parts.slice(from)) if (p.meshes.length) lift.add(...p.meshes);
    move(-Infinity, TO, (b) => { lift.position.y = -deep * (1 - smooth(clamp01((b - start) / 1.15))); });
    return lift;
  };
  // The sea drains off as the cave takes over, and its foam and reflections go with it
  const drained = (b) => smooth(clamp01((b - 81.6) / 2.2));
  move(-Infinity, TO, (b) => {
    const left = 1 - smooth(clamp01((b - 81.2) / 1.6));
    mirrored.opacity = smooth(clamp01((b - 51.3) / 1.2)) * left;
    foamPaint.opacity = 0.6 * left;
    wavePaint.opacity = 0.92 * left;
  });

  const sky = { value: new Color() };
  const spinning = [], swaying = [], swinging = [], trailing = [], smoke = [];
  const lifts = SHIPS.map((def, n) => (part(FROM, TO, (s) => {
    const under = new Sculpt(), soft = new Sculpt(), extra = [];
    if (!def.haze) {
      ship(s, under, soft, def, extra);
      extra.push(unlit(under, mirrored, -2), unlit(soft, foamPaint, -1));
      return extra;
    }
    const far = new Sculpt(), fade = { value: 0 }, mat = painted();
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uSky: sky, uGone: fade });
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uSky;\nuniform float uGone;")
        .replace("#include <fog_fragment>", "#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uSky, uGone);");
    };
    ship(far, under, soft, def, extra);
    extra.push(unlit(under, mirrored, -2), unlit(soft, foamPaint, -1));
    const mesh = far.mesh(mat);
    owned.push(mat, mesh.geometry);
    move(FROM, TO, (b) => {
      fade.value = along(def.haze, b);
      sky.value.copy(world.colours.sky).convertLinearToSRGB();
    });
    return [mesh, ...extra];
  }), rise(parts.length - 1, FROM + [0, 0.2, 0.35, 0.5][n], 22)));

  move(FROM, TO, (b) => {
    for (const m of spinning) m.rotation.y = b * 1.7;
    for (const { mesh, phase } of swinging) mesh.rotation.y = Math.sin(b * 0.45 + phase) * 0.22;
    for (const { mesh, phase } of swaying) mesh.position.y = Math.sin(b * 1.2 + phase) * 0.05;
    // The wake's flecks drift astern and back
    for (const { mesh, x, z } of trailing) {
      const k = Math.sin(b * 1.3) * 0.5 + 0.5;
      mesh.position.set(x * k, 0, z * k);
    }
  });
  // Smoke drifting from each funnel
  const puffShape = new IcosahedronGeometry(1, 0), m4 = new Matrix4(), q = new Quaternion(), at3 = new Vector3(), size = new Vector3();
  owned.push(puffShape);
  smoke.forEach(({ at, tail, tone }, n) => {
    const mat = basic({ color: new Color(...(Array.isArray(tone) ? tone : new Color(tone).toArray())), transparent: true, opacity: 0.45, depthWrite: false });
    const mesh = world.instanced(puffShape, mat, 6);
    mesh.frustumCulled = false;
    lifts[n].add(mesh);
    parts.push({ from: FROM, to: 78, meshes: [mesh] });
    move(FROM, 78, (b) => {
      for (let i = 0; i < 6; i++) {
        const k = ((((b * 0.3 + i / 6 + n * 0.37) % 1) + 1) % 1);
        at3.set(at[0] + (tail[0] - at[0]) * k, at[1] + 0.3 + k * 2.6 + Math.sin(k * 7 + i) * 0.2, at[2] + (tail[2] - at[2]) * k);
        // the funnels fall quiet before they are put away
        const r = (0.25 + k * 1.1) * Math.min(1, (1 - k) * 3) * (1 - clamp01((b - 76.6) / 1.4));
        mesh.setMatrixAt(i, m4.compose(at3, q, size.set(r, r * 0.8, r)));
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
  });

  const before = parts.length;
  lighthouse();
  rise(before, FROM + 0.35, 36);

  // The lighthouse in the water between the ships: hollow, with an arch for the line each way
  function lighthouse() {
    const C = [399.6, -7.6], APOTHEM = 7.1, THICK = 1.2, TOP = 22, SLICES = 72;
    const DEG = Math.PI / 180;
    // Way in and way out, and the sector that slides down on the camera side
    const ARCHES = [151 * DEG, -30 * DEG], HALF = 27 * DEG, LEAVES = [-165, -128, -91, -55].map((d) => d * DEG);
    const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const radius = (t, y) => {
      const d = t - Math.round(t / (Math.PI / 4)) * (Math.PI / 4);
      return (APOTHEM / Math.cos(d)) * (1 - 0.007 * Math.max(0, y));
    };
    const pt = (t, y, inset = 0) => {
      const r = radius(t, y) - inset;
      const [x, z] = xz([C[0] + Math.cos(t) * r, C[1] + Math.sin(t) * r]);
      return [x, y, z];
    };
    const out = (t) => { const [x, z] = xz([Math.cos(t), Math.sin(t)]); return [x, 0, z]; };
    const back = (t) => out(t).map((v) => -v);
    // How high the arch opens at an angle, or nothing where there is wall
    const open = (t) => {
      for (const a of ARCHES) {
        const d = Math.abs(turn(t - a)) / HALF;
        if (d < 1) return 4.6 + 2.6 * Math.sqrt(1 - d * d);
      }
      return 0;
    };
    const R1 = "#8c1206", R2 = "#a82a1a", W = "#e7d1c9";
    const BANDS = [[-3.4, -1.4, W], [-1.4, 0.2, R2], [0.2, 1.6, R2], [1.6, 4.6, W], [4.6, 7.6, R1], [7.6, 10.4, W], [10.4, 13, R2], [13, 16.4, W], [16.4, 19.4, R1], [19.4, TOP, W]];
    const inside = ["#f1d6b6", "#e8c6a4"], sliding = (t) => t > LEAVES[0] && t < LEAVES[3];
    const lit = basic({ vertexColors: true });
    // One upright slice of wall between two angles and two heights
    const slice = (s, inner, t0, t1, y0, y1, colour, warm) => {
      const m = (t0 + t1) / 2, arch = open(m), lo = arch && y1 > 0.2 ? Math.max(y0, Math.min(arch, y1)) : y0;
      if (y0 < 0.2 && arch && y1 > 0.2) slice(s, inner, t0, t1, y0, 0.2, colour, warm);
      if (y1 - lo < 0.01) return;
      faced(s, pt(t0, lo), pt(t1, lo), pt(t1, y1), pt(t0, y1), out(m), colour);
      faced(inner, pt(t0, lo, THICK), pt(t1, lo, THICK), pt(t1, y1, THICK), pt(t0, y1, THICK), back(m), warm);
    };
    const ring = (s, y, from, to, colour, test = () => true) => {
      for (let i = 0; i < SLICES; i++) {
        const t0 = -Math.PI + (i / SLICES) * 2 * Math.PI, t1 = t0 + (2 * Math.PI) / SLICES;
        if (test((t0 + t1) / 2)) faced(s, pt(t0, y, from), pt(t1, y, from), pt(t1, y, to), pt(t0, y, to), [0, 1, 0], colour);
      }
    };
    const step = (2 * Math.PI) / SLICES;

    part(FROM, TO, (s) => {
      const glow = new Sculpt(), under = new Sculpt(), soft = new Sculpt();
      for (let i = 0; i < SLICES; i++) {
        const t0 = -Math.PI + i * step, t1 = t0 + step, m = (t0 + t1) / 2;
        BANDS.forEach(([y0, y1, colour], n) => {
          // Where the wall slides, only the foot and the top stand still
          if (sliding(m) && y0 >= 0.2 && y1 <= 13) return;
          slice(s, glow, t0, t1, y0, y1, colour, inside[n % 2]);
        });
        // The pale stones round each arch, and the underside
        const h0 = open(t0 + 0.001), h1 = open(t1 - 0.001), h = open(m);
        if (h) {
          const a = h0 || 4.6, b = h1 || 4.6;
          faced(glow, pt(t0, a), pt(t1, b), pt(t1, b, THICK), pt(t0, a, THICK), [0, -1, 0], "#d9ae8a");
          faced(s, pt(t0, a, -0.12), pt(t1, b, -0.12), pt(t1, b + 0.55, -0.12), pt(t0, a + 0.55, -0.12), out(m), i % 2 ? "#f4e6da" : "#cdb0a4");
        }
        for (const [edge, other] of [[t0, t0 - step / 2], [t1, t1 + step / 2]]) {
          // The jambs, where wall meets opening
          if (h || !open(other)) continue;
          const side = edge === t0 ? -1 : 1, n = [-Math.sin(edge) * side, 0, 0];
          const [nx, nz] = xz([-Math.sin(edge) * side, Math.cos(edge) * side]);
          n[0] = nx;
          n[2] = nz;
          faced(glow, pt(edge, 0.2), pt(edge, 4.6), pt(edge, 4.6, THICK), pt(edge, 0.2, THICK), n, "#d9ae8a");
          faced(s, pt(edge - 0.02 * side, 0.2, -0.12), pt(edge + 0.07 * side, 0.2, -0.12), pt(edge + 0.07 * side, 4.6, -0.12), pt(edge - 0.02 * side, 4.6, -0.12), out(edge), "#f4e6da");
        }
      }
      // The wall's thickness seen from above where it opens, and the gallery
      ring(glow, 13, 0, THICK, "#c99a7e", sliding);
      ring(s, TOP, -1, 1.4, "#c9aca4");
      for (let i = 0; i < 24; i++) {
        const t = (i / 24) * 2 * Math.PI;
        s.pole(pt(t, TOP, -0.9), pt(t, TOP + 1.2, -0.9), 0.08, "#f4e6da", 0.08, 3);
        const u = ((i + 1) / 24) * 2 * Math.PI;
        s.pole(pt(t, TOP + 1.2, -0.9), pt(u, TOP + 1.2, -0.9), 0.07, "#f4e6da", 0.07, 3);
      }
      const eight = (r) => Array.from({ length: 8 }, (_, i) => xz([C[0] + Math.cos((i / 8) * 6.283 + 0.39) * r, C[1] + Math.sin((i / 8) * 6.283 + 0.39) * r]));
      s.prism(eight(4.6), TOP, TOP + 1, { cap: R1 });
      glow.prism(eight(3.6), TOP + 1, TOP + 3.8, { cap: "#ffe9a0", high: "#ffd45a", low: "#ffefb8" });
      for (const [x, z] of eight(3.75)) s.pole([x, TOP + 1, z], [x, TOP + 3.8, z], 0.14, "#3a262c", 0.14, 4);
      s.prism(eight(4.9), TOP + 3.8, TOP + 7.4, { cap: "#c9aca4", grow: 0.02 });
      // Round windows high on the wall
      for (const t of [-112 * DEG, 60 * DEG, 105 * DEG]) {
        for (const y of [15.2, 20.4]) {
          const d = 0.055;
          faced(s, pt(t - d, y, -0.08), pt(t + d, y, -0.08), pt(t + d, y + 1.3, -0.08), pt(t - d, y + 1.3, -0.08), out(t), "#24141c");
        }
      }

      // Inside: the lit floor, a spiral stair up the far wall and the hanging lamp
      for (let i = 0; i < SLICES; i++) {
        const t0 = -Math.PI + i * step, t1 = t0 + step;
        const at = (t, k) => pt(t, 0.21, radius(t, 0) * (1 - k));
        glow.tri(at(t0, 0), at(t0, 0.5), at(t1, 0.5), "#f4c884").tri(at(t0, 0), at(t1, 0.5), at(t0, 0.5), "#f4c884");
        for (const [k0, k1, colour] of [[0.5, 0.76, i % 6 < 3 ? "#ffdca0" : "#f9d290"], [0.76, 1, i % 6 < 3 ? "#eab070" : "#e2a466"]]) {
          faced(glow, at(t0, k0), at(t1, k0), at(t1, k1), at(t0, k1), [0, 1, 0], colour);
        }
      }
      for (let i = 0; i < 17; i++) {
        const t = (-2 + i * 7.4) * DEG, y = 1 + i * 0.66, d = 0.062;
        const P = (a, inset, h) => pt(a, h, inset);
        faced(glow, P(t - d, THICK, y), P(t + d, THICK, y), P(t + d, THICK + 1.5, y), P(t - d, THICK + 1.5, y), [0, 1, 0], "#8a4a38");
        faced(glow, P(t - d, THICK + 1.5, y - 0.28), P(t + d, THICK + 1.5, y - 0.28), P(t + d, THICK + 1.5, y), P(t - d, THICK + 1.5, y), back(t), "#6b3428");
        faced(glow, P(t - d, THICK, y - 0.28), P(t - d, THICK + 1.5, y - 0.28), P(t - d, THICK + 1.5, y), P(t - d, THICK, y), [Math.sin(t), 0, -Math.sin(t)], "#5a2c22");
        glow.pole(P(t, THICK + 1.4, y), P(t, THICK + 1.4, y + 1.2), 0.06, "#4a2a24", 0.06, 3);
        if (i) glow.pole(P(t - 7.4 * DEG, THICK + 1.4, y + 0.54), P(t, THICK + 1.4, y + 1.2), 0.07, "#4a2a24", 0.07, 3);
      }
      // Its broken reflection, and the foam at its foot
      for (let y = -34.6; y <= -3.1; y += 0.55) {
        const src = 2 * SEA - y, band = BANDS.find(([a, b]) => src >= a && src < b);
        const jx = pick(-0.2, 0.2), jz = pick(-0.2, 0.2);
        if (!band) {
          // The gallery, lantern room and roof above the wall
          if (src < TOP || src >= TOP + 7.4) continue;
          const [r, colour] = src < TOP + 1 ? [4.6, R1] : src < TOP + 3.8 ? [3.6, "#ffd45a"] : [(4.9 * (TOP + 7.4 - src)) / 3.6, "#c9aca4"];
          const ring = eight(r).map(([x, z]) => [x + jx, z + jz]);
          ring.forEach(([x, z], i) => {
            const [X, Z] = ring[(i + 1) % 8];
            under.quad([x, y, z], [X, y, Z], [X, y - 0.55, Z], [x, y - 0.55, z], mixed(colour, "#c4b9bf", 0.25));
          });
          continue;
        }
        for (let i = 0; i < SLICES; i += 2) {
          const t0 = -Math.PI + i * step, t1 = t0 + 2 * step, m = (t0 + t1) / 2;
          if ((open(m) && src > 0.2 && src < open(m)) || (sliding(m) && src > 0.2 && src < 13)) continue;
          const a = pt(t0, src), b = pt(t1, src);
          under.quad([a[0] + jx, y, a[2] + jz], [b[0] + jx, y, b[2] + jz], [b[0] + jx, y - 0.55, b[2] + jz], [a[0] + jx, y - 0.55, a[2] + jz], mixed(band[2], "#c4b9bf", 0.25));
        }
      }
      for (let i = 0; i < 34; i++) {
        const t = (i / 34) * 2 * Math.PI, t2 = ((i + 1) / 34) * 2 * Math.PI, far = pick(8.2, 10.4);
        const at = (a, r) => { const [x, z] = xz([C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r]); return [x, SEA + 0.05, z]; };
        soft.tri(at(t, 7.2), at(t2, 7.2), at((t + t2) / 2, far), "#f1e8e8");
      }
      // The lamp on its chain, over the far side of the floor
      const hang = [C[0] + Math.cos(62 * DEG) * 3.4, C[1] + Math.sin(62 * DEG) * 3.4];
      const [hx, hz] = xz(hang), from = pt(62 * DEG, 13, THICK);
      glow.pole(from, [hx, 12, hz], 0.09, "#4a2a24", 0.09, 3).pole([hx, 12, hz], [hx, 8.6, hz], 0.05, "#3a262c", 0.05, 3);
      glow.at({ x: hx, y: 8.6, z: hz }, () => {
        glow.shard(0.85, -1.5, "#ffd45a", "#fff6c8", 6);
        glow.shard(1.1, 0.7, "#3a262c", "#3a262c", 6);
      });
      return [unlit(glow, lit), unlit(under, mirrored, -2), unlit(soft, foamPaint, -1)];
    });

    // The three leaves of wall that slide down into the foot and rise again after
    for (let n = 0; n < 3; n++) {
      const a = LEAVES[n], b = LEAVES[n + 1];
      const leaf = new Sculpt(), warm = new Sculpt(), shadow = new Sculpt();
      const count = 5;
      for (let i = 0; i < count; i++) {
        const t0 = a + ((b - a) * i) / count, t1 = a + ((b - a) * (i + 1)) / count;
        BANDS.filter(([y0, y1]) => y0 >= 0.2 && y1 <= 13).forEach(([y0, y1, colour], k) => {
          slice(leaf, warm, t0, t1, y0, y1, colour, inside[k % 2]);
          const s0 = 2 * SEA - y1, p = pt(t0, y0), q = pt(t1, y0);
          shadow.quad([p[0], s0 + y1 - y0, p[2]], [q[0], s0 + y1 - y0, q[2]], [q[0], s0, q[2]], [p[0], s0, p[2]], mixed(colour, "#c4b9bf", 0.25));
        });
        faced(warm, pt(t0, 13), pt(t1, 13), pt(t1, 13, THICK), pt(t0, 13, THICK), [0, 1, 0], "#c99a7e");
      }
      // Drawn a hair inside the foot's face, so it vanishes into it
      const [cx, cz] = xz(C), tuck = 0.996;
      const front = leaf.mesh(solid), rear = unlit(warm, lit), mirror = unlit(shadow, mirrored, -2);
      owned.push(front.geometry);
      for (const mesh of [front, rear]) {
        mesh.scale.set(tuck, 1, tuck);
        mesh.position.set(cx * (1 - tuck), 0, cz * (1 - tuck));
      }
      group.add(front, rear, mirror);
      parts.push({ from: FROM, to: TO, meshes: [front, rear, mirror] });
      const foot = 2 * SEA - 0.2;
      move(FROM, TO, (beat) => {
        // Down on the beat as the line nears, up again once it has left
        const gone = smooth(clamp01((beat - 57 - n * 0.25) / 0.75)) - smooth(clamp01((beat - 61.5 - n * 0.25) / 0.9));
        front.position.y = rear.position.y = -12.9 * gone;
        front.visible = rear.visible = gone < 0.995;
        const k = 1 - gone;
        mirror.visible = k > 0.02;
        mirror.scale.y = k;
        mirror.position.y = foot * (1 - k);
      });
    }
  }

  // The pale streak off the first ship's side
  part(FROM, 62, () => {
    const soft = new Sculpt();
    for (let v = 13; v < 36; v += 0.8) {
      const u = 346 + Math.sin(v * 0.6) * 0.6 + pick(-0.3, 0.3), w = pick(0.6, 1.4) * (1 - (v - 13) / 28);
      up(soft, [[u - w, v + pick(-0.3, 0.3)], [u - w * 0.2, v - 0.5], [u + w, v + 0.4], [u + w * 0.1, v + 1.3]], SEA + 0.06 + (v % 1.6) * 0.004, "#fbeedd");
    }
    return [unlit(soft, foamPaint, -1)];
  });
  rise(parts.length - 1, FROM, 22);
  for (const [beat, u, v] of [[55.25, 370, -9], [57.25, 379, -9]]) {
    const [x, z] = xz([u, v]);
    powder(beat, x, -1.8, z, "white", 5);
  }

  // Small boats with one tan sail
  [[360, 19, 0.1, 0.62], [419, 1.5 + LEFT, 0.45, 0.85], [434, -3 + LEFT, 0.6, 0.85], [468.5, -5 + LEFT, 0.5, 0.9]].forEach(([u, v, turn, size], i) => {
    const s = new Sculpt(), soft = new Sculpt();
    const hull = [[-5.5, -1.1], [-6, 0], [-5.5, 1.1], [0, 1.8], [3.5, 1.2], [6.5, 0], [3.5, -1.2], [0, -1.8]];
    s.prism(hull.map(([a, c]) => [a * 0.82, c * 0.6]), -0.5, 0.75, { cap: "#c89070", high: "#e0ac88", low: "#a87058", grow: 1.2 });
    s.pole([0.6, 0.7, 0], [0.6, 10, 0], 0.16, "#8a6458", 0.08, 4);
    const sail = [[0.8, 9.6, 0], [-5, 2, 0.5], [4.6, 2, 0.2]];
    s.tri(...sail, "#e8ae90", "#c98c74", "#dea486").tri(sail[0], sail[2], sail[1], "#e8ae90", "#dea486", "#c98c74");
    s.pole([-5, 2, 0.5], [4.6, 2, 0.2], 0.1, "#8a6458", 0.1, 3);
    for (let k = 0; k < 16; k++) {
      const t = (k / 16) * Math.PI * 2, t2 = ((k + 1) / 16) * Math.PI * 2, far = pick(1.1, 1.6);
      const at = (a, r) => [Math.cos(a) * 5.4 * r, 0.06, Math.sin(a) * 1.3 * r];
      soft.tri(at(t2, 1), at(t, 1), at((t + t2) / 2, far), "#f1e8e8");
    }
    const [x, z] = xz([u, v]);
    const heading = -Math.atan2(Math.cos(turn) * R - Math.sin(turn) * R, Math.cos(turn) * R + Math.sin(turn) * R);
    const boat = loose(s, x, SEA + 0.3, z, heading);
    const wash = unlit(soft, foamPaint, -1);
    wash.position.set(x, SEA, z);
    wash.rotation.y = heading;
    boat.scale.setScalar(size);
    wash.scale.setScalar(size);
    group.add(boat, wash);
    parts.push({ from: FROM, to: TO, meshes: [boat, wash] });
    rise(parts.length - 1, FROM + 0.45 + i * 0.15, 15);
    move(FROM, TO, (b, t) => {
      boat.position.y = SEA + 0.3 + Math.sin(t * 1.1 + i * 2) * 0.12;
      boat.rotation.x = Math.sin(t * 0.8 + i) * 0.05;
    });
  });

  // Gulls, white with dark wing tips
  const gull = () => {
    const body = new Sculpt();
    body.shard(0.32, 0.9, "#f4ece8");
    const trunk = new Sculpt();
    trunk.at({ rz: -Math.PI / 2, x: -0.45 }, () => trunk.shard(0.36, 1.4, "#f4ece8", "#d8b8a8"));
    trunk.at({ rz: Math.PI / 2, x: -0.4 }, () => trunk.shard(0.32, 0.9, "#e8dcd8"));
    const mesh = loose(trunk, 0, 0, 0);
    const wings = [1, -1].map((side) => {
      const w = new Sculpt();
      const both = (a, b, c, col) => w.tri(a, b, c, col).tri(a, c, b, col);
      const P = (x, y, z) => [x, y, z * side];
      both(P(0.5, 0, 0.2), P(0.25, 0.25, 1.5), P(-0.45, 0, 0.2), "#f4ece8");
      both(P(-0.45, 0, 0.2), P(0.25, 0.25, 1.5), P(-0.4, 0.22, 1.5), "#e4d6d2");
      both(P(0.25, 0.25, 1.5), P(-0.5, 0.12, 2.9), P(-0.4, 0.22, 1.5), "#3a262c");
      const wing = loose(w, 0, 0.05, 0);
      mesh.add(wing);
      return wing;
    });
    return { mesh, wings };
  };
  GULLS.forEach((flown, n) => {
    // Those flying past the lighthouse move over with the path
    const keys = flown.map(([b, x, y, z]) => (b < 61 ? [b, x, y, z] : [b, x + SHIFT[0], y, z + SHIFT[1]]));
    const { mesh, wings } = gull();
    group.add(mesh);
    parts.push({ from: FROM, to: 78, meshes: [mesh] });
    const slope = (i, k) => (keys[Math.min(keys.length - 1, i + 1)][k] - keys[Math.max(0, i - 1)][k]) / (keys[Math.min(keys.length - 1, i + 1)][0] - keys[Math.max(0, i - 1)][0]);
    move(FROM, 78, (b) => {
      let i = 0;
      while (i < keys.length - 2 && b >= keys[i + 1][0]) i++;
      const A = keys[i], B = keys[i + 1], h = B[0] - A[0], f = Math.max(0, Math.min(1, (b - A[0]) / h));
      const at = [], way = [];
      for (let k = 1; k < 4; k++) {
        const m0 = slope(i, k) * h, m1 = slope(i + 1, k) * h, d = B[k] - A[k];
        const c2 = 3 * d - 2 * m0 - m1, c3 = m0 + m1 - 2 * d;
        at.push(A[k] + f * (m0 + f * (c2 + f * c3)));
        way.push(m0 + f * (2 * c2 + 3 * f * c3));
      }
      // and at first they drop in from high up
      const high = 1 - smooth(clamp01((b - FROM - n * 0.2) / 1.8));
      mesh.position.set(at[0] + high * 25, at[1] + high * high * 70, at[2] + high * 25);
      mesh.rotation.set(0, -Math.atan2(way[2], way[0]), 0);
      // Long glides with a few beats of the wings
      const flap = Math.sin(b * 9 + n * 2) * Math.max(0.12, Math.sin(b * 1.3 + n * 2.1)) * 0.55 + 0.08;
      wings[0].rotation.x = -flap;
      wings[1].rotation.x = flap;
    });
  });

  // The sea: pale and flat, lost in the sky far off, darker up close where the recording has it so
  const sea = new ShaderMaterial({
    uniforms: {
      uNear: { value: new Color("#c4b9bf") }, uFar: { value: new Color("#e6dedd") }, uDark: { value: new Color("#27274a") },
      uSky: { value: new Color("#f9f7f2") }, uLit: { value: new Color("#f9f7f2") }, uDeep: { value: 0 }, uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vAt;
      varying vec4 vClip;
      varying float vAway;
      void main() {
        vec4 at = modelMatrix * vec4(position, 1.0);
        vAt = at.xyz;
        vec4 seen = viewMatrix * at;
        vAway = -seen.z;
        gl_Position = projectionMatrix * seen;
        vClip = gl_Position;
      }`,
    fragmentShader: `
      uniform vec3 uNear, uFar, uDark, uSky, uLit;
      uniform float uDeep, uTime;
      varying vec3 vAt;
      varying vec4 vClip;
      varying float vAway;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p), k = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), k.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), k.x), k.y);
      }
      void main() {
        float soft = noise(vAt.xz * 0.07 + uTime * 0.04) - 0.5 + (noise(vAt.xz * 0.3 - uTime * 0.07) - 0.5) * 0.4;
        float vScreen = vClip.y / vClip.w;
        vec3 c = mix(uNear, uFar, smoothstep(24.0, 64.0, vAway + soft * 14.0));
        float dark = uDeep * smoothstep(0.35, -1.0, vScreen + soft * 0.35);
        c = mix(c, uDark, dark);
        // Dims with the sky as the cave takes over
        c *= min(uSky / uLit, vec3(1.0));
        float gone = smoothstep(46.0, 108.0, vAway);
        c = mix(c, uSky, gone);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  owned.push(sea);
  const water = new Mesh(new PlaneGeometry(520, 520).rotateX(-Math.PI / 2), sea);
  owned.push(water.geometry);
  water.renderOrder = -3;
  water.frustumCulled = false;
  group.add(water);
  parts.push({ from: SEAFROM, to: 84, meshes: [water] });
  move(SEAFROM, 84, (b, t) => {
    water.position.set(world.focus.x, SEA - 34 * drained(b), world.focus.z);
    const u = sea.uniforms;
    u.uDeep.value = along(DEPTH, b);
    u.uTime.value = t;
    u.uSky.value.copy(world.colours.sky);
  });
}
