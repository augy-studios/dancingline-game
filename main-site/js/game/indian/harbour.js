// The harbour, beats 50 to 78: container ships under the path, the lighthouse, boats, gulls and the sea.

import { Color, Mesh, PlaneGeometry, ShaderMaterial } from "../../../vendor/three.min.js";
import { Sculpt, mixed, painted, shade } from "../sculpt.js";
import { FIRST } from "./kit.js";

const R = Math.SQRT1_2;
// Drawn from just before the town's ground breaks until the cave has taken over
const FROM = 50.3, TO = 86;
const SEA = -2.6, DECK = 0.2, PATH = 0.5;

const DECKC = "#5d485b", HULL = "#4e455c", BOWC = "#6e5a7c", LIP = "#8a7090", LOWER = "#84595c", KEEL = "#5c4152";
const RED = "#c14931", RED2 = "#a54b41", PURPLE = "#6e5a7c", SAGE = "#8aa08a", BLUE = "#7a9ab0", PINK = "#e6d8d0", YELLOW = "#f3e476", MAUVE = "#b4a0b0";
const DARKRED = "#8a3029", PLUM = "#564261", SLATE = "#62748a";
const ALL = [RED, RED, RED, RED2, DARKRED, PURPLE, PLUM, SAGE, SAGE, BLUE, SLATE, PINK, MAUVE, YELLOW];
const FREIGHT = [RED, RED, RED, RED, RED2, RED2, DARKRED, DARKRED, DARKRED, PURPLE, PURPLE, PLUM, PLUM, SLATE, SLATE, BLUE, PINK, PINK, MAUVE, SAGE];

// Places here are [u, v]: u runs up the screen's diagonal, v to its left.
const xz = ([u, v]) => [(u + v) * R, (u - v) * R];

// Hull outlines and fittings, measured from the recording. `at` and `turn` set each ship's own axis.
const SHIPS = [
  {
    at: [322, 2.5], turn: 0, colours: ALL, high: 0.55, bow: 390,
    hull: [[322, -6], [386, -6], [392.5, -4.6], [396.5, -2], [398, 2], [396.6, 6.8], [392.5, 9.8], [386, 11], [322, 11]],
    masts: [[356, 4.4], [376, 5.2]], clear: [[339, 348, 4.5, 11]],
  },
  {
    at: [400.5, -28], turn: 0.29, colours: FREIGHT, high: 0.36, bow: 451, haze: [[54, 0.42], [56, 0.2], [58, 0]],
    hull: [[404, -36.5], [448, -23.5], [455, -19], [459, -14], [456.5, -9], [451, -5.5], [397, -20]],
    masts: [[420.5, -23.8], [438, -16]], clear: [[418, 426, -25.5, -20]],
  },
  {
    at: [449.5, -36], turn: 0.54, colours: FREIGHT, high: 0.36, bow: 520, mast: 9,
    hull: [[455.5, -43.5], [498, -24], [506, -18], [511, -11], [508, -4], [499, -1.5], [447, -25.5]],
    masts: [[466.5, -24], [486, -15.5]], clear: [],
  },
  // Moored alongside, further off
  {
    at: [380, 24], turn: -0.12, colours: FREIGHT, high: 0.5, bow: 450, faded: 0.34, haze: [[55, 0.3], [59, 0]],
    hull: [[378, 15], [452, 7.5], [461, 9], [465, 13.5], [462, 19], [454, 23], [381, 31]],
    masts: [[402, 21.5], [438, 17]], clear: [],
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
  const { part, move, loose, pick, rand, any, spot, powder, world, basic, owned, group, parts } = kit;

  // The path, as [u, v], so deck cargo can keep off it
  const path = [];
  for (let b = 49; b < 80; b += 0.05) {
    const p = spot(b);
    path.push([(p.x + p.z) * R, (p.x - p.z) * R]);
  }

  const foamPaint = basic({ vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false });
  // Towards the camera from the line, each time it passes a stretch of path
  const sight = [];
  for (let b = 51.5; b < 76.5; b += 0.25) {
    for (const early of [0, 0.75]) {
      const p = spot(b), r = world.rig(b - early + FIRST);
      const yaw = (r.yaw * Math.PI) / 180, x = -Math.sin(yaw), z = -Math.cos(yaw);
      sight.push({ u: (p.x + p.z) * R, v: (p.x - p.z) * R, du: (x + z) * R, dv: (x - z) * R, rise: Math.tan((r.pitch * Math.PI) / 180) });
    }
  }

  // Reflections lie below the water but are depth tested as if painted on it
  const mirrored = basic({ vertexColors: true, depthWrite: false });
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
  const block = (s, pts, bottom, top, cap, side = cap, low = side) => s.prism(pts.map(xz), bottom, top, { cap, high: side, low });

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

  const ship = (s, under, soft, def) => {
    const { hull, faded = 0 } = def;
    const tone = (c) => (faded ? mixed(c, "#e9e2e4", faded) : c);
    const cos = Math.cos(def.turn), sin = Math.sin(def.turn);
    // Ship places: a along the ship, c to its left
    const local = ([u, v]) => [(u - def.at[0]) * cos + (v - def.at[1]) * sin, -(u - def.at[0]) * sin + (v - def.at[1]) * cos];
    const place = ([a, c]) => [def.at[0] + a * cos - c * sin, def.at[1] + a * sin + c * cos];
    const outline = hull.map(local);
    const mid = [outline.reduce((t, p) => t + p[0], 0) / hull.length, outline.reduce((t, p) => t + p[1], 0) / hull.length];
    const bowA = local([def.bow, def.at[1]])[0];

    up(s, hull, DECK, tone(DECKC));
    // The bare bow, a little paler
    const front = outline.filter((p) => p[0] >= bowA - 1.5);
    up(s, front.map((p) => place([mid[0] + (p[0] - mid[0]) * 0.99, mid[1] + (p[1] - mid[1]) * 0.93])), DECK + 0.02, tone(BOWC));

    const keel = outline.map(([a, c]) => [mid[0] + (a - mid[0]) * 0.955, mid[1] + (c - mid[1]) * 0.8]);
    const wet = [];
    hull.forEach((p, i) => {
      const j = (i + 1) % hull.length, q = hull[j];
      const [x0, z0] = xz(p), [x1, z1] = xz(q);
      const [kx0, kz0] = xz(place(keel[i])), [kx1, kz1] = xz(place(keel[j]));
      const len = Math.hypot(x1 - x0, z1 - z0);
      // Which way is out from the ship
      const [mx, mz] = xz(place(mid));
      let nx = (z1 - z0) / len, nz = -(x1 - x0) / len;
      if (nx * ((x0 + x1) / 2 - mx) + nz * ((z0 + z1) / 2 - mz) < 0) { nx = -nx; nz = -nz; }
      const at = (t, y, o = 0) => [x0 + (x1 - x0) * t + nx * o, y, z0 + (z1 - z0) * t + nz * o];
      wall(s, at(0, DECK), at(1, DECK), at(1, -1.45), at(0, -1.45), tone(HULL));
      wall(s, at(0, -1.45, 0.3), at(1, -1.45, 0.3), at(1, -1.75, 0.3), at(0, -1.75, 0.3), tone(LIP));
      s.quad(at(0, -1.45), at(1, -1.45), at(1, -1.45, 0.3), at(0, -1.45, 0.3), tone(LIP));
      wall(s, at(0, -1.75), at(1, -1.75), [kx1, -3.3, kz1], [kx0, -3.3, kz0], tone(LOWER), tone(KEEL));
      // Boxes showing in the ship's side
      const n = Math.floor(len / 2.7);
      if (n > 1 && Math.max(local(p)[0], local(q)[0]) < bowA + 1) {
        for (let k = 0; k < n; k++) {
          for (const top of [0.05, -0.7]) {
            const c = tone(shade(any(["#7d2a20", "#8c3428", "#4a3c5c", "#24405a", "#3c2c40", "#5a3040"]), pick(0.75, 1.1)));
            wall(s, at((k + 0.04) / n, top, 0.04), at((k + 0.96) / n, top, 0.04), at((k + 0.96) / n, top - 0.68, 0.04), at((k + 0.04) / n, top - 0.68, 0.04), c);
          }
        }
      }
      // The hull's own shape in the water, ragged at the bottom
      const bits = Math.ceil(len / 2.2);
      let deep = pick(1.6, 2.6);
      for (let k = 0; k < bits; k++) {
        const next = pick(1.6, 2.8);
        const a = at(k / bits, SEA - 0.05, 0.15), b = at((k + 1) / bits, SEA - 0.05, 0.15);
        wall(under, a, b, [b[0] + nx * 0.6, SEA - next, b[2] + nz * 0.6], [a[0] + nx * 0.6, SEA - deep, a[2] + nz * 0.6], tone("#8e727e"), tone("#a9979f"));
        deep = next;
      }
      wet.push([x0, z0]);
    });
    foam(soft, hull, place(mid), 1.5);

    // Cargo: rows across the deck, filling each gap right up to the groove
    const route = path.map(local);
    const blocked = [
      ...def.masts.map((m) => { const [a, c] = local(m); return [a - 1.5, a + 1.5, c - 1.5, c + 1.5]; }),
      ...def.clear.map(([u0, u1, v0, v1]) => {
        const p = [[u0, v0], [u1, v0], [u0, v1], [u1, v1]].map(local);
        return [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[1]))];
      }),
    ];
    const sides = (a) => {
      const cs = [];
      outline.forEach((p, i) => {
        const q = outline[(i + 1) % outline.length];
        if ((p[0] - a) * (q[0] - a) <= 0 && p[0] !== q[0]) cs.push(p[1] + ((q[1] - p[1]) * (a - p[0])) / (q[0] - p[0]));
      });
      return cs.length > 1 ? [Math.min(...cs), Math.max(...cs)] : null;
    };
    // How high above the path a box here may stand without hiding the line as it passes
    const room = (corners) => {
      const u = corners.map((p) => p[0]), v = corners.map((p) => p[1]);
      const u0 = Math.min(...u) - 0.3, u1 = Math.max(...u) + 0.3, v0 = Math.min(...v) - 0.3, v1 = Math.max(...v) + 0.3;
      let most = 9;
      for (const q of sight) {
        for (let d = 0.2; d < 9; d += 0.25) {
          const x = q.u + q.du * d, y = q.v + q.dv * d;
          if (x > u0 && x < u1 && y > v0 && y < v1) {
            most = Math.min(most, 0.6 + d * q.rise);
            break;
          }
        }
      }
      return most;
    };
    const box = (a, c, wide, long, y, tall, colour, turn) => {
      const am = a + wide / 2, cm = c + long / 2, k = Math.cos(turn), n = Math.sin(turn);
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
        const da = (i * wide) / 2, dc = (j * long) / 2;
        return place([am + da * k - dc * n, cm + da * n + dc * k]);
      });
      block(s, pts, y, y + tall, tone(colour), tone(shade(colour, 0.95)), tone(shade(colour, 0.75)));
    };
    // One box on the deck, with whatever is stacked on it
    const stack = (a, c, wide, long) => {
      const corners = [[a, c], [a + wide, c], [a + wide, c + long], [a, c + long]].map(place);
      const most = room(corners) - (DECK - PATH);
      const gap = Math.min(9, ...route.filter((p) => p[0] > a - 1 && p[0] < a + wide + 1).map((p) => Math.abs(p[1] - c - long / 2) - long / 2));
      const turn = long > 2.5 ? pick(-0.025, 0.025) : 0;
      const tall = Math.max(0.9, Math.min(pick(1.35, 1.7), most));
      box(a, c, wide, long, DECK, tall, any(def.colours), turn);
      let top = tall;
      const tiers = gap > 1.2 && rand() < def.high ? (gap > 3.5 && rand() < 0.3 ? 2 : 1) : 0;
      for (let t = 0; t < tiers; t++) {
        const h = pick(1.25, 1.55);
        if (top + h > most) break;
        const slip = pick(-0.25, 0.25), short = rand() < 0.3 ? pick(0.4, 1.4) : 0;
        box(a + pick(-0.12, 0.12), c + slip + (rand() < 0.5 ? short : 0), wide - 0.08, Math.max(1.2, long - short), DECK + top + 0.03, h, any(def.colours), turn + pick(-0.03, 0.03));
        top += h + 0.03;
      }
    };
    // Fills one strip across the deck, round the path, the fittings and what already stands there
    const strip = (a, wide, taken) => {
      const s0 = sides(a + 0.01), s1 = sides(a + wide - 0.01);
      if (!s0 || !s1) return;
      let free = [[Math.max(s0[0], s1[0]) + 0.12, Math.min(s0[1], s1[1]) - 0.12]];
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
          let long = Math.min(pick(3.8, 5.2), hi - lo - used);
          if (hi - lo - used - long < 1.1) long = Math.min(5.8, hi - lo - used);
          const c = back ? hi - used - long : lo + used;
          used += long + 0.14;
          const at = a + pick(-0.05, 0.05);
          stack(at, c, wide - (wide > 2 ? 0.28 : 0.14), long);
          taken.push([a, a + wide, c - 0.12, c + long + 0.12]);
        }
      }
    };
    const taken = [];
    const first = Math.min(...outline.map((p) => p[0]));
    for (let a = first + 0.15; a + 2.45 < bowA; a += 2.6) {
      strip(a, 2.55, taken);
      // Half boxes close up the corners of the zigzag
      strip(a, 1.25, taken);
      strip(a + 1.3, 1.25, taken);
    }

    // Masts with yards and stays
    for (const [u, v] of def.masts) {
      const [x, z] = xz([u, v]), [a, c] = local([u, v]);
      const top = DECK + (def.mast ?? 15.5), rope = tone("#94706c"), thin = 0.014;
      s.at({ x, y: DECK, z }, () => s.box(2.2, 0.8, 2.2, tone("#d8c4bc"), tone("#b09088"), tone("#8a6c68"), true));
      s.pole([x, DECK, z], [x, top, z], 0.23, rope, 0.1, 5);
      for (const [y, w] of [[DECK + (top - DECK) * 0.52, 2.4], [DECK + (top - DECK) * 0.8, 1.5]]) {
        const [p, q] = [[a, c - w], [a, c + w]].map((e) => xz(place(e)));
        s.pole([p[0], y, p[1]], [q[0], y, q[1]], 0.08, rope, 0.08, 3);
        for (const e of [p, q]) s.pole([e[0], y, e[1]], [x, top, z], thin, rope, thin, 3);
      }
      for (const [da, dc] of [[9, 0], [-9, 0], [2, 4.5], [2, -4.5], [-2, 4.5], [-2, -4.5]]) {
        const e = xz(place([a + da, c + dc]));
        s.pole([x, top, z], [e[0], DECK + 0.3, e[1]], thin, rope, thin, 3);
      }
    }
  };

  const sky = { value: new Color() };
  SHIPS.forEach((def) => part(FROM, TO, (s) => {
    const under = new Sculpt(), soft = new Sculpt(), extra = [unlit(under, mirrored, -2), unlit(soft, foamPaint, -1)];
    if (!def.haze) {
      ship(s, under, soft, def);
      return extra;
    }
    const far = new Sculpt(), fade = { value: 0 }, mat = painted();
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uSky: sky, uGone: fade });
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uSky;\nuniform float uGone;")
        .replace("#include <fog_fragment>", "#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uSky, uGone);");
    };
    ship(far, under, soft, def);
    const mesh = far.mesh(mat);
    owned.push(mat, mesh.geometry);
    move(FROM, TO, (b) => {
      fade.value = along(def.haze, b);
      sky.value.copy(world.colours.sky).convertLinearToSRGB();
    });
    return [mesh, ...extra];
  }));

  // The lighthouse in the water between the ships
  const LH = xz([399.3, -9]);
  const eight = (r, turn = Math.PI / 8) => Array.from({ length: 8 }, (_, i) => {
    const t = (i / 8) * Math.PI * 2 + turn;
    return [LH[0] + Math.cos(t) * r * 1.1, LH[1] + Math.sin(t) * r * 1.1];
  });
  const R1 = "#8c1206", R2 = "#a82a1a", W = "#e7d1c9";
  // [foot, head, radius at the foot, at the head, colour]
  const TOWER = [
    [-3.4, -1.4, 4.6, 4.5, W], [-1.4, 0.6, 4.5, 4.35, R2], [0.6, 3.4, 4.35, 4.1, W], [3.4, 5.2, 4.1, 3.9, R1], [5.2, 8.2, 3.9, 3.6, W],
    [8.2, 9.7, 3.6, 3.45, R2], [9.7, 10.4, 4, 4, W], [10.4, 12.8, 3.25, 3.25, R1],
  ];
  part(FROM, TO, (s) => {
    for (const [y0, y1, r0, r1, c] of TOWER) s.prism(eight(r0), y0, y1, { cap: c, grow: r1 / r0 });
    s.prism(eight(3.85), 12.8, 16.6, { cap: "#c9aca4", grow: 0.02 });
    for (const turn of [0.5, 0.5 + Math.PI]) {
      s.at({ x: LH[0], y: 6.6, z: LH[1], ry: -turn - Math.PI / 8 }, () => s.at({ x: 3.55, z: 0 }, () => s.box(0.45, 1.6, 1.5, "#24141c")));
    }
    // Its broken reflection, and the foam at its foot
    const under = new Sculpt(), soft = new Sculpt();
    // Deepest first, so the nearer slices lie over them
    for (let y = -20; y <= -3.1; y += 0.55) {
      const src = 2 * SEA - y, band = TOWER.find(([a, b]) => src >= a && src < b);
      const r = (band ? band[2] : src < 16.4 ? (16.6 - src) * 0.9 : 0) * pick(0.9, 1.08);
      if (r <= 0) continue;
      const colour = mixed(band ? band[4] : "#c9aca4", "#c4b9bf", 0.25);
      const jx = pick(-0.25, 0.25), jz = pick(-0.25, 0.25);
      const ring = eight(r).map(([x, z]) => [x + jx, z + jz]);
      ring.forEach(([x, z], i) => {
        const [X, Z] = ring[(i + 1) % 8];
        // Outward faces alone, so the far side never shows through
        under.quad([x, y, z], [X, y, Z], [X, y - 0.55, Z], [x, y - 0.55, z], colour);
      });
    }
    for (let i = 0; i < 26; i++) {
      const t = (i / 26) * Math.PI * 2, t2 = ((i + 1) / 26) * Math.PI * 2, far = pick(4.9, 7);
      const at = (a, r) => [LH[0] + Math.cos(a) * r, SEA + 0.05, LH[1] + Math.sin(a) * r];
      soft.tri(at(t, 4.4), at(t2, 4.4), at((t + t2) / 2, far), "#f1e8e8");
    }
    return [unlit(under, mirrored, -2), unlit(soft, foamPaint, -1)];
  });

  // The pale streak off the first ship's side
  part(FROM, 62, () => {
    const soft = new Sculpt();
    for (let v = 13; v < 36; v += 0.8) {
      const u = 346 + Math.sin(v * 0.6) * 0.6 + pick(-0.3, 0.3), w = pick(0.6, 1.4) * (1 - (v - 13) / 28);
      up(soft, [[u - w, v + pick(-0.3, 0.3)], [u - w * 0.2, v - 0.5], [u + w, v + 0.4], [u + w * 0.1, v + 1.3]], SEA + 0.06 + (v % 1.6) * 0.004, "#fbeedd");
    }
    return [unlit(soft, foamPaint, -1)];
  });
  for (const [beat, u, v] of [[55.25, 370, -9], [57.25, 379, -9]]) {
    const [x, z] = xz([u, v]);
    powder(beat, x, -1.8, z, "white", 5);
  }

  // Small boats with one tan sail
  [[360, 19, 0.1, 0.62], [419, 1.5, 0.45, 0.85], [434, -3, 0.6, 0.85], [468.5, -5, 0.5, 0.9]].forEach(([u, v, turn, size], i) => {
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
  GULLS.forEach((keys, n) => {
    const { mesh, wings } = gull();
    group.add(mesh);
    parts.push({ from: 50.5, to: 78, meshes: [mesh] });
    const slope = (i, k) => (keys[Math.min(keys.length - 1, i + 1)][k] - keys[Math.max(0, i - 1)][k]) / (keys[Math.min(keys.length - 1, i + 1)][0] - keys[Math.max(0, i - 1)][0]);
    move(50.5, 78, (b) => {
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
      mesh.position.set(at[0], at[1], at[2]);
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
  parts.push({ from: FROM, to: 84, meshes: [water] });
  move(FROM, 84, (b, t) => {
    water.position.set(world.focus.x, SEA, world.focus.z);
    const u = sea.uniforms;
    u.uDeep.value = along(DEPTH, b);
    u.uTime.value = t;
    u.uSky.value.copy(world.colours.sky);
  });
}
