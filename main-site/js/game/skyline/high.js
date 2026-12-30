// Up high: the crane and its cradles, the tops of the towers, then the glass bridge over the railway.

import { shade } from "../sculpt.js";
import { block, glaze, puff } from "./blocks.js";
import { back, clamp01, color, ease, face, heading, R, set, sunk, swing, thump } from "./kit.js";
import { DROP, GROW, SLIDE, TWIST } from "./live.js";

const BASE = -34;
const GLASS = ["#4f86b4", "#5fa3b8", "#6c7fb0", "#3f6f98"];
const TRIM = ["#e8f4f8", "#ffe4b8", "#d8e2f0"];
const YELLOW = "#ffb81f", DARK = "#2e3658", ORANGE = "#f2782f";

// A lattice girder from a to b, `tall` deep
function girder(s, a, b, tall, r, colour, step = 2.2) {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / step));
  const at = (i, down) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n - down, a[2] + ((b[2] - a[2]) * i) / n];
  s.pole(at(0, 0), at(n, 0), r, colour, r, 4).pole(at(0, tall), at(n, tall), r, colour, r, 4);
  for (let i = 0; i <= n; i++) {
    s.pole(at(i, 0), at(i, tall), r * 0.7, colour, r * 0.7, 3);
    if (i < n) s.pole(at(i, i % 2 ? 0 : tall), at(i + 1, i % 2 ? tall : 0), r * 0.7, colour, r * 0.7, 3);
  }
}

// An upright lattice mast
function mast(s, x, z, low, top, wide, colour) {
  const c = [[-wide, -wide], [wide, -wide], [wide, wide], [-wide, wide]];
  for (const [a, b] of c) s.pole([x + a, low, z + b], [x + a, top, z + b], 0.14, colour, 0.14, 4);
  for (let y = low, k = 0; y < top - 2; y += 2.4, k++) {
    for (let i = 0; i < 4; i++) {
      const [a, b] = c[i], [d, e] = c[(i + 1) % 4];
      s.pole([x + a, y, z + b], [x + d, y + 2.4, z + e], 0.07, colour, 0.07, 3);
      s.pole([x + a, y + 2.4, z + b], [x + d, y + 2.4, z + e], 0.07, colour, 0.07, 3);
    }
  }
}

// A glass tower: walls, window bands and a roof with something on it
function tower(s, x, z, w, d, top, colour, trim, rand) {
  const poly = [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
  block(s, poly, BASE, top, colour, shade(colour, 1.25), 0.4);
  for (let y = top - 1.2; y > top - 24; y -= 2.6) {
    face(s, "z", z - d / 2 - 0.03, x - w / 2, x + w / 2, y, y + 0.22, trim);
    face(s, "x", x - w / 2 - 0.03, z - d / 2, z + d / 2, y, y + 0.22, trim);
  }
  for (let u = -w / 2 + 1.4; u < w / 2 - 0.6; u += 1.4) face(s, "z", z - d / 2 - 0.04, x + u, x + u + 0.1, top - 24, top, shade(colour, 0.7));
  if (rand() < 0.5) {
    s.at({ x, y: top, z }, () => s.box(w * 0.55, 1.2, d * 0.55, shade(colour, 1.3), trim, trim, true));
    s.pole([x, top + 1.2, z], [x, top + 4.5, z], 0.16, "#e8eef4", 0.03, 5);
  }
}

export function crane(kit) {
  const { world, level, rand, pick, any, beside, part, loose, move, many, shower, twin, basic, tiles, free, hides, height, spot, flat, square, facing, claim, plots } = kit;
  const show = [126, 214];

  // The railway and the masts take their places first, and the towers go up around them
  for (const line of railway(kit)) plots.push(line.way[1] > 0 ? facing(line.x, line.z, DECK, line.half * 2) : facing(line.x, line.z, line.half * 2, DECK));
  { const p = spot(241); plots.push(facing(p.x, p.z, 90, 7.4)); }
  const GANTRIES = [[166, 1], [174, -1], [186, 1]], SLEWING = [[163, -24, 6, 7, 0.6], [178, 25, 4, 9, 3.6], [196, -26, 8, 6, -0.4], [150, 30, 6, 4, 2.2]], RISING = [[170, -12], [184, 12]];
  for (const [at] of GANTRIES) {
    const along = level.segments.findLast((q) => q.beat <= at).dir === 0, p = spot(at);
    for (const u of [-11, 11]) plots.push(square(p.x + (along ? 0 : u), p.z + (along ? u : 0), 2.6));
  }
  for (const [b, a, ahead] of SLEWING) { const p = beside(b, a, ahead); plots.push(square(p.x, p.z, 2)); }
  const half = RISING.map(([b, a]) => {
    const p = [0, 2, 4, 6].map((far) => beside(b, a + Math.sign(a) * far, 3)).find((q) => claim(square(q.x, q.z, 5.2), 1.5));
    return [b, p];
  }).filter(([, p]) => p);

  // The path rides the jib: girders under every stretch of it
  part(show[0], show[1], (s) => {
    for (const t of tiles(159, 192)) {
      const along = t.dir === 0;
      const y = t.top - 0.55;
      s.live({ arrive: t.beat - 31, deep: t.top - BASE, hub: [t.x0, t.top, t.z0] }, () => s.live(twin(t), () => {
      for (const k of [0.06, 0.94]) {
        const a = along ? [t.x0, y, t.z0 + (t.z1 - t.z0) * k] : [t.x0 + (t.x1 - t.x0) * k, y, t.z0];
        const b = along ? [t.x1, y, a[2]] : [a[0], y, t.z1];
        girder(s, a, b, 1.7, 0.14, YELLOW, 1.9);
      }
      for (let u = 0.5; u < (along ? t.x1 - t.x0 : t.z1 - t.z0); u += 3) {
        const a = along ? [t.x0 + u, y - 1.7, t.z0] : [t.x0, y - 1.7, t.z0 + u];
        const b = along ? [t.x0 + u, y - 1.7, t.z1] : [t.x1, y - 1.7, t.z0 + u];
        s.pole(a, b, 0.09, DARK, 0.09, 3);
      }
      }));
    }
    // Masts holding it up, with their cabs
    for (const b of [162.3, 170.5, 180.5, 189]) {
      const p = spot(b), y = height(b);
      s.live({ arrive: b - 30, deep: y - BASE, hub: [p.x, y, p.z] }, () => {
        mast(s, p.x, p.z, BASE, y - 2.4, 1, YELLOW);
        s.at({ x: p.x, y: y - 3, z: p.z }, () => s.box(2.8, 0.7, 2.8, DARK, DARK, DARK));
        s.at({ x: p.x - 1.6, y: y - 4.4, z: p.z - 1.6 }, () => s.box(1.7, 1.5, 1.7, "#f4f6fb", "#c4d4e4", "#98aac4"));
        face(s, "z", p.z - 2.47, p.x - 2.3, p.x - 0.9, y - 4.5, y - 3.9, "#3f5f88");
      });
    }
  }, { shadow: false });

  // Cradles slung under the landings, painted to be seen
  part(show[0], show[1], (s) => {
    for (const from of [165, 173, 185]) {
      const t = tiles(from, from + 3.5).find((q) => q.beat > from + 0.8);
      if (!t) continue;
      const y = t.top - 0.55, out = 0.45;
      s.live(twin(t), () => {
      for (const [a, b] of [[[t.x0 - out, t.z0 - out], [t.x1 + out, t.z0 - out]], [[t.x0 - out, t.z0 - out], [t.x0 - out, t.z1 + out]], [[t.x1 + out, t.z0 - out], [t.x1 + out, t.z1 + out]], [[t.x0 - out, t.z1 + out], [t.x1 + out, t.z1 + out]]]) {
        for (const h of [0, -0.9]) s.pole([a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.12, ORANGE, 0.12, 4);
      }
      for (const [x, z] of [[t.x1 + out, t.z1 + out], [t.x0 - out, t.z1 + out], [t.x1 + out, t.z0 - out]]) {
        s.pole([x, y - 0.9, z], [x, y, z], 0.14, ORANGE, 0.14, 4);
        s.pole([x, y, z], [x + 0.5, y + 11, z + 0.5], 0.035, DARK, 0.035, 3);
      }
      });
    }
  }, { shadow: false });

  // The three long straights: lamps running ahead of the line on every half beat
  const marks = [];
  for (const [from, to] of [[162, 167.75], [171.75, 175.5], [183, 187.75]]) {
    for (const t of tiles(159, 192)) {
      const along = t.dir === 0, len = along ? t.x1 - t.x0 : t.z1 - t.z0;
      const r = level.def.rise.find((q) => t.beat >= q.from && t.beat < q.to);
      for (let u = 0.6; u < len; u += level.upb / 2) {
        const b = t.beat + u / level.upb;
        if (b < from || b > to) continue;
        for (const k of [0, 1]) {
          const x = along ? t.x0 + u : k ? t.x1 + 0.5 : t.x0 - 0.5;
          const z = along ? (k ? t.z1 + 0.5 : t.z0 - 0.5) : t.z0 + u;
          marks.push({ x, y: t.top - 0.3, z, b, t, r });
        }
      }
    }
  }
  const lamps = many(show[0], show[1], (s) => s.rock(() => 0, 0.9, 1, 0.9, "#ffffff", { detail: 0 }), marks.length, { mat: basic({ color: "#ffffff" }) });
  move(show[0], show[1], (b) => {
    marks.forEach((m, i) => {
      // Each rides down with its piece of path
      const down = world.calm || !m.r ? 0 : m.r.depth * (1 - clamp01((b - (m.t.beat - m.r.ahead)) / m.r.over)) ** 3;
      const on = world.calm ? 1 : clamp01((b - m.b + 2) * 2);
      const jump = world.calm ? 0 : Math.sin(clamp01((b - m.b + 0.5) / 1) * Math.PI);
      lamps.setColorAt(i, color(on > 0.5 ? "#ff6a2c" : "#c8d4f0"));
      set(lamps, i, m.x - down * 0.5, m.y - down + jump * 0.6, m.z - down * 0.5, 0, 0.8 + jump * 0.6);
    });
    lamps.instanceMatrix.needsUpdate = true;
    if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  });

  // Under each of their leaps a gantry comes up out of the city and runs its loads through the gap
  for (const [at, side] of GANTRIES) {
    const seg = level.segments.findLast((q) => q.beat <= at), p = spot(at), y = height(at - 1) - 6.5;
    // Across the path
    const way = seg.dir === 0 ? [0, side] : [side, 0];
    const gantry = loose(at - 14, at + 10, p.x, y, p.z, (s) => {
      s.at({ ry: -Math.atan2(way[1], way[0]) }, () => {
        for (const z of [-1, 1]) girder(s, [-15, 0, z], [15, 0, z], 1.4, 0.13, YELLOW, 2.4);
        for (const x of [-11, 11]) {
          mast(s, x, 0, -45, -1.4, 0.8, YELLOW);
          s.at({ x, y: -1.9 }, () => s.box(2.4, 0.5, 2.8, DARK, DARK, DARK));
        }
      });
    });
    const loads = [["#e2584a", "#b9483c"], ["#2fb8b0", "#24807c"], ["#8e6cf0", "#6a4cc0"]].map(([top, low]) => (
      loose(at - 14, at + 10, p.x, y, p.z, (s) => {
        s.at({ ry: -Math.atan2(way[1], way[0]) }, () => {
          s.at({ y: 0.2 }, () => s.box(4.2, 2.1, 2.1, top, low));
          for (let x = -1.6; x < 2; x += 0.8) s.at({ x, y: 0.2 }, () => s.box(0.14, 2.14, 2.16, low, low));
        });
      })
    ));
    move(at - 14, at + 10, (b) => {
      // Deep under the streets until it is wanted
      // and back down once it has been passed
      const down = 90 * Math.max(1 - ease(b, at - 11, at - 5), ease(b, at + 5, at + 10));
      gantry.position.y = y - down;
      gantry.visible = down < 89.9;
      loads.forEach((load) => { load.visible = down < 89.9; });
      // One load through the gap on the beat, the others a beat either side, stepping along
      const step = world.calm ? 0 : Math.floor(b) + ease(b - Math.floor(b), 0, 0.6);
      loads.forEach((load, i) => {
        const u = (Math.max(-1.5, Math.min(1.5, step - at - 0.6)) + 1 - i) * 5;
        load.position.set(p.x + way[0] * u, y - down, p.z + way[1] * u);
      });
    });
  }

  // Cables and hooks letting each piece of path down into its place
  const lifted = tiles(160, 191).map((t) => ({ t, r: level.def.rise.find((q) => t.beat >= q.from && t.beat < q.to) })).filter((l) => l.r);
  const cables = many(150, 200, (s) => s.pole([0, 0, 0], [0, 1, 0], 0.045, DARK, 0.045, 3), lifted.length * 2, { mat: flat });
  const hooks = many(150, 200, (s) => {
    s.box(0.5, 0.7, 0.5, YELLOW, "#d99212");
    s.pole([0, -0.3, 0], [0, -0.75, 0], 0.1, DARK, 0.04, 4);
  }, lifted.length * 2, { mat: flat });
  move(150, 200, (b) => {
    let n = 0;
    for (const { t, r } of lifted) {
      const since = b - (t.beat - r.ahead), k = clamp01(since / r.over);
      if (world.calm || since < -3 || since > r.over + 2) continue;
      const down = r.depth * (1 - k) ** 3;
      // Once it is set down the hooks let go and fly back up
      const gone = Math.max(0, since - r.over) ** 2 * 18;
      const x = (t.x0 + t.x1) / 2 - down * 0.5, z = (t.z0 + t.z1) / 2 - down * 0.5;
      const along = t.x1 - t.x0 > t.z1 - t.z0, half = Math.max(t.x1 - t.x0, t.z1 - t.z0) * 0.34;
      for (const end of [-1, 1]) {
        const ex = x + (along ? end * half : 0), ez = z + (along ? 0 : end * half), y = t.top - down + gone + 0.3;
        set(cables, n, ex, y, ez, 0, 1, 12, 1);
        set(hooks, n++, ex, y, ez);
      }
    }
    cables.count = hooks.count = n;
    cables.instanceMatrix.needsUpdate = hooks.instanceMatrix.needsUpdate = true;
  });

  // Towers that wring themselves round and back on the phrases
  part(146, 206, (s) => {
    for (const [at, side] of [[168, -1], [176, 1], [184, -1]]) {
      let p = null;
      for (const far of [10, 12, 14, 16]) {
        const q = beside(at + 6, side * far, 0);
        // Room to turn
        if (free(q.x, q.z, 4.2) && claim(Array.from({ length: 8 }, (_, i) => [q.x + Math.cos(i * 0.7854) * 3.9, q.z + Math.sin(i * 0.7854) * 3.9]))) { p = q; break; }
      }
      if (!p) continue;
      let top = height(at) + 8;
      while (hides(p.x, p.z, 3.2, top + 1, at - 10, at + 10)) top -= 1.5;
      const hub = [p.x, top - 18, p.z], colour = any(GLASS);
      s.live({ arrive: Math.max(146.2, at - 18), deep: top - BASE + 2, hub }, () => {
      for (const [when, amt] of [[at - 6, 0.14 * side]]) {
        s.live({ kind: TWIST, when, over: 10, amt, hub }, () => {
          for (let y = top - 1.5, f = 0; y > top - 19; y -= 1.5, f++) {
            s.at({ x: p.x, y, z: p.z }, () => s.box(5, 1.2, 5, shade(colour, 1.35), colour, shade(colour, 0.8), true));
            s.at({ x: p.x, y: y + 1.2, z: p.z }, () => s.box(5.3, 0.3, 5.3, f % 2 ? "#ffd9a0" : "#eef7fa", "#dceaf0", "#c4d8e0", true));
          }
        });
      }
      s.at({ x: p.x, y: BASE, z: p.z }, () => s.box(5, top - 19 - BASE, 5, shade(colour, 0.8), shade(colour, 0.75), shade(colour, 0.5), true));
      });
    }
  });

  // Glass towers around, and a building still going up
  const towers = [];
  part(142, 204, (s) => {
    for (let b = 156; b < 196; b += 2.3) {
      for (const side of [-1, 1]) {
        const p = beside(b + (side > 0 ? 2 : 0), side * pick(16, 23), pick(-2, 2));
        const w = pick(5, 7), d = pick(5, 7), y = height(b);
        if (!free(p.x, p.z, 6) || !claim(square(p.x, p.z, w, d), 2)) continue;
        let top = y + pick(-3, 9);
        while (hides(p.x, p.z, Math.max(w, d) / 2, top + 5, b - 10, b + 10)) top -= 2;
        const colour = any(GLASS);
        const at = Math.max(142.2, b - 18 + (side > 0 ? 1.5 : 0)), deep = top - BASE + 6;
        s.live({ arrive: at, deep, hub: [p.x, top, p.z] }, () => tower(s, p.x, p.z, w, d, top, colour, any(TRIM), rand));
        towers.push({ x: p.x, z: p.z, w, d, top, b, y, at, deep });
      }
    }
    for (const [b, p] of half) {
      const y = height(b);
      s.live({ arrive: b - 20, deep: y - BASE + 3, hub: [p.x, y, p.z] }, () => {
      for (let f = -5; f < 1; f++) {
        const h = y + f * 3;
        s.at({ x: p.x, y: h, z: p.z }, () => s.box(5, 0.25, 5, "#c8cbd8", "#9aa0b4"));
        if (f < 0) for (const [i, j] of [[-2.3, -2.3], [2.3, -2.3], [2.3, 2.3], [-2.3, 2.3]]) s.pole([p.x + i, h, p.z + j], [p.x + i, h + 3, p.z + j], 0.17, "#d8604e", 0.17, 4);
      }
      s.at({ x: p.x, y: BASE, z: p.z }, () => s.box(5, y - 15 - BASE, 5, "#9aa0b4", "#7f8aa8", "#63708c", true));
      });
    }
  });

  // Window cleaners swinging on the towers
  const cradles = towers.filter((t, i) => t.top > t.y - 1 && i % 2 === 0).map((t, i) => {
    const mesh = loose(142, 204, t.x, t.top + 0.2, t.z - t.d / 2 - 0.7, (s) => {
      for (const x of [-1.2, 1.2]) s.pole([x, 0, 0], [x, -4.6, 0], 0.035, DARK, 0.035, 3);
      s.at({ y: -5.4 }, () => s.box(2.8, 0.2, 0.9, ORANGE, shade(ORANGE, 0.8)));
      for (const z of [-0.45, 0.45]) s.pole([-1.4, -4.6, z], [1.4, -4.6, z], 0.06, ORANGE, 0.06, 4);
      for (const x of [-1.4, 1.4]) s.pole([x, -5.4, -0.45], [x, -4.6, -0.45], 0.06, ORANGE, 0.06, 4);
      s.at({ y: -4.8 }, () => s.box(0.5, 0.9, 0.35, "#2f8f9a", "#24707c"));
      s.at({ y: -4.1 }, () => s.rock(() => 0.1, 0.5, 0.5, 0.5, "#f2c49a", { detail: 0 }));
      s.at({ y: -3.86 }, () => s.box(0.45, 0.18, 0.45, "#ffd23a"));
    }, { shadow: false });
    return { mesh, k: i, t };
  });
  move(142, 204, (b, t) => {
    for (const c of cradles) {
      c.mesh.position.y = c.t.top + 0.2 - sunk(b, c.t.at, c.t.deep);
      c.mesh.visible = b > c.t.at;
      c.mesh.rotation.z = world.calm ? 0 : Math.sin((b / 4 + c.k * 0.37) * Math.PI) * 0.5 + Math.sin(t * 2 + c.k) * 0.02;
    }
  });

  // More cranes, slewing over the roofs
  const jibs = [];
  for (const [b, a, ahead, up, turn] of SLEWING) {
    const p = beside(b, a, ahead), y = height(b) + up;
    const at = Math.max(120.2, b - 26), deep = y - BASE + 8;
    part(120, 216, (s) => s.live({ arrive: at, deep, hub: [p.x, y, p.z] }, () => mast(s, p.x, p.z, BASE, y, 0.8, b % 2 ? "#e8604a" : YELLOW)), { shadow: false });
    const arm = loose(120, 216, p.x, y, p.z, (s) => {
      girder(s, [-5, 1.4, 0], [15, 1.4, 0], 1.3, 0.12, b % 2 ? "#e8604a" : YELLOW, 2.2);
      s.at({ x: -4.4, y: 0.4 }, () => s.box(2.2, 1.4, 1.6, DARK, shade(DARK, 0.8)));
      s.at({ x: 0.9, y: -0.2, z: -0.8 }, () => s.box(1.4, 1.2, 1, "#f4f6fb", "#9ab0cc"));
      s.pole([0, 1.4, 0], [0, 4.6, 0], 0.16, DARK, 0.1, 4);
      for (const x of [-5, 14]) s.pole([0, 4.6, 0], [x, 1.4, 0], 0.045, DARK, 0.045, 3);
      s.pole([11, 0.1, 0], [11, -6, 0], 0.04, DARK, 0.04, 3);
      s.at({ x: 11, y: -6.5 }, () => s.box(2.4, 1, 1.4, any(["#3f8f9a", "#d8604e"]), "#7a6470"));
    }, { shadow: false });
    jibs.push({ arm, turn, k: jibs.length, y, at, deep });
  }
  move(120, 216, (b, t) => {
    for (const j of jibs) {
      j.arm.position.y = j.y - sunk(b, j.at, j.deep);
      j.arm.visible = b > j.at;
      // Round by a notch every bar
      const notch = Math.floor(b / 4) + ease(b / 4 - Math.floor(b / 4), 0, 0.35);
      j.arm.rotation.y = j.turn + (world.calm ? 0 : Math.sin(notch * 1.3 + j.k * 2) * 0.8 + Math.sin(t * 0.25 + j.k) * 0.05);
    }
  });

  // Big white clouds standing far off
  part(134, 232, (s) => {
    for (let b = 150; b < 240; b += 9) {
      for (const side of [-1, 1]) {
        const p = beside(b, side * pick(44, 60), pick(0, 20));
        const y = height(b) + pick(-8, 3);
        s.live({ arrive: Math.max(134.2, b - 26), deep: 60, hub: [p.x, y, p.z] }, () => s.at({ x: p.x, y, z: p.z, s: pick(4, 7), ry: rand() * 6 }, () => puff(s, rand, "#ffffff", "#b4cfec")));
      }
    }
  }, { shadow: false, mat: kit.living({ emissive: "#3a2c30" }) });
}

export function towers(kit) {
  const { world, level, rand, pick, any, beside, part, loose, move, many, shower, basic, tiles, free, hides, height, split, flat, solidTop, claim, facing, later } = kit;
  const FROM = 190, TO = 224;
  const show = [156, 244];

  const beacons = [];
  later(() => part(show[0], show[1], (s) => {
    for (const c of split(FROM + 2, TO, { size: 12, reach: 31, gap: 4 })) {
      const near = c.far < 9, y = height(c.beat);
      const wide = Math.sqrt(c.size) / 2;
      let top = y - (near ? pick(4, 6.5) : pick(-4, 9));
      while (top > y - 4 && hides(c.x, c.z, wide, top + 4, c.beat - 10, c.beat + 10)) top -= 2;
      const colour = any(GLASS), trim = any(TRIM);
      const x = c.x, z = c.z, kind = wide < 2.6 ? 1 : rand();
      // They rise ahead of the line, then glide gently up and down
      const lively = kind >= 0.25 && !(kind >= 0.25 && kind < 0.55);
      const glide = lively ? (near ? 2 : pick(3, 5)) * (rand() < 0.5 ? 1 : -1) : 0, when = Math.floor((c.beat - 10) * 2) / 2;
      solidTop(c.poly, top + 0.05 - Math.min(Math.abs(glide) * 0.35, 1) / 2, when + 2.2, show[1]);
      s.live({ arrive: when - 1, deep: top - BASE + 6, hub: [x, top, z], glide }, () => {
      block(s, c.poly, BASE, top, colour, shade(colour, 1.3), 0.5);
      glaze(s, c.poly, top, 9, trim, { gap: 2.4, tall: 0.22, first: 1 });
      if (kind < 0.25) {
        // A place for a helicopter
        s.pole([x, top, z], [x, top + 0.2, z], 2.2, "#d8e0e8", 2.2, 16);
        s.pole([x, top + 0.2, z], [x, top + 0.23, z], 1.8, "#e8704a", 1.8, 16);
        for (const [dx, w, d] of [[-0.55, 0.3, 1.8], [0.55, 0.3, 1.8], [0, 1.1, 0.3]]) s.at({ x: x + dx, y: top + 0.28, z }, () => s.box(w, 0.04, d, "#ffffff"));
      } else if (kind < 0.55) {
        s.at({ x, y: top, z }, () => s.box(wide * 0.9, 1.4, wide * 0.9, shade(colour, 1.4), trim, trim, true));
        s.pole([x, top + 1.4, z], [x, top + 3.2, z], 0.12, "#eef2f6", 0.04, 5);
        if (top + 3.4 < y + 6) beacons.push([x, top + 3.3, z, when + 2]);
      } else if (kind < 0.75) {
        s.at({ x, y: top, z }, () => s.box(wide * 1.3, 0.35, wide, "#eef4f6", "#d8e2e8", "#d8e2e8", true));
        s.at({ x, y: top + 0.36, z }, () => s.box(wide * 1.05, 0.04, wide * 0.75, "#46d2e0", "#46d2e0", "#46d2e0", true));
      } else if (kind < 1) {
        for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.at({ x: x + i * pick(0.8, 1.1), y: top, z: z + j * pick(0.8, 1.1) }, () => s.box(pick(0.8, 1.4), pick(0.5, 1), pick(0.8, 1.4), "#dfe6ee", "#aab8cc", "#8a9ab4", true));
      }
      });
    }
    // The walls under the path
    for (const t of tiles(FROM, 223)) {
      const w = t.x1 - t.x0, d = t.z1 - t.z0, x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2;
      s.live({ arrive: t.beat - 28, deep: t.top - BASE, hub: [x, t.top, z] }, () => {
      s.at({ x, z, y: t.top - 8 }, () => s.box(w - 0.1, 7.5, d - 0.1, "#6fa6cc", "#4f86b4", "#2e4a70", true));
      for (const h of [0.82, 3.2, 5.6]) s.at({ x, z, y: t.top - h }, () => s.box(w + 0.1, 0.22, d + 0.1, "#eef7fa", "#dceaf0", "#dceaf0", true));
      s.at({ x, z, y: t.top - 26 }, () => s.box(Math.min(w, 2.2), 18, Math.min(d, 2.2), "#3f6390", "#3f6390", "#2e4a70", true));
      });
    }
  }));
  // Towers that slide open in two as the line leaps past
  part(172, 236, (s) => {
    for (const [at, side] of [[196.5, 1], [212.5, -1], [204, 1], [219, -1]]) {
      let p = null;
      for (const far of [9, 11, 13, 15]) {
        const q = beside(at + 3, side * far, 0);
        // Room to open
        if (free(q.x, q.z, 4) && claim(facing(q.x, q.z, 9.4, 4.2), 1)) { p = q; break; }
      }
      if (!p) continue;
      let top = height(at) + 5;
      while (hides(p.x, p.z, 3.4, top + 2, at - 9, at + 8)) top -= 1.5;
      const colour = any(GLASS);
      s.live({ arrive: Math.max(172.2, at - 16), deep: top - BASE + 2, hub: [p.x, top, p.z] }, () => {
      for (const half of [-1, 1]) {
        s.live({ kind: SLIDE, when: at - 3.5, over: 9, amt: 2, hub: [half * R, 0, -half * R] }, () => {
          s.at({ x: p.x + half * 1.3 * R, y: BASE, z: p.z - half * 1.3 * R, ry: Math.PI / 4 }, () => {
            s.box(2.6, top - BASE, 4, shade(colour, 1.3), colour, shade(colour, 0.6), true);
            for (let y = top - BASE - 1.2; y > top - BASE - 20; y -= 2.4) s.at({ y }, () => s.box(2.7, 0.25, 4.1, "#eef7fa", "#dceaf0", "#dceaf0"));
          });
        });
      }
      // The light inside
      s.at({ x: p.x, y: BASE, z: p.z }, () => s.box(0.8, top - 1 - BASE, 0.8, "#ffe27a", "#ffd25a", "#ff9a3c", true));
      });
    }
  });

  // Helicopters lifting off as the drums come back
  for (const [at, side, far] of [[192, -1, 11], [200, 1, 13], [208, -1, 12], [216, 1, 10]]) {
    const p = beside(at + 8, side * far, 0), y = height(at) - 3;
    const body = loose(at - 8, at + 22, p.x, y, p.z, (s) => {
      s.at({ y: 1 }, () => s.rock(() => 0.1, 3, 1.7, 1.7, "#ff7a4a", { low: "#c24a3a" }));
      s.at({ x: 0.9, y: 1.2 }, () => s.rock(() => 0.1, 1.5, 1.1, 1.4, "#cfeaff", { low: "#6f9ac0", detail: 0 }));
      s.pole([-1.2, 1.1, 0], [-3.4, 1.5, 0], 0.22, "#ff7a4a", 0.1, 5);
      s.at({ x: -3.4, y: 1.7 }, () => s.box(0.3, 0.9, 0.08, "#ffffff"));
      for (const z of [-0.6, 0.6]) s.pole([-1, 0.1, z], [1.2, 0.1, z], 0.08, "#2e3658", 0.08, 4);
      s.pole([0, 1.8, 0], [0, 2.2, 0], 0.1, "#2e3658", 0.1, 5);
    }, { mat: kit.solid });
    const blades = loose(at - 8, at + 22, 0, 0, 0, (s) => {
      for (const ry of [0, Math.PI / 2]) s.at({ ry }, () => s.box(5.6, 0.05, 0.26, "#2e3658"));
    }, { shadow: false });
    body.add(blades);
    blades.position.set(0, 2.25, 0);
    move(at - 8, at + 22, (b, t) => {
      const up = world.calm ? 0 : ease(b, at, at + 8);
      body.visible = b > at - 8;
      // Up from between the towers, and later away into the sky
      const off = ease(b, at + 10, at + 22) * 45 - sunk(b, at - 8, 50, 4);
      body.position.set(p.x + up * side * 3, y + up * 7 + off + swing(b, 6, at / 7) * 0.3, p.z - up * side * 3 + up * up * 6);
      // Turns to face the way it flies as it gets going, banking into the turn
      let turn = heading(side * 3, -side * 3 + up * 12) + Math.PI / 4;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn)) * ease(up, 0, 0.35);
      body.rotation.set(side * Math.sin(up * Math.PI) * 0.2, -Math.PI / 4 + turn, -up * 0.2, "YXZ");
      blades.rotation.y = t * (6 + up * 14);
    });
  }

  later(() => {
  const lamp = many(show[0], show[1], (s) => s.rock(() => 0, 0.7, 0.7, 0.7, "#ffffff", { detail: 0 }), beacons.length, { mat: kit.basic({ color: "#ff5a3c" }) });
  move(show[0], show[1], (b) => {
    beacons.forEach(([x, y, z, at], i) => set(lamp, i, x, y, z, 0, (0.6 + thump(b + i, 2) * 0.9) * ease(b, at, at + 1)));
    lamp.instanceMatrix.needsUpdate = true;
  });
  });
}

// The two railway lines, where they stand and where their piers go
const DECK = 6.4, TRACK = 1.6;
function railway(kit) {
  const a = kit.spot(222), c = kit.spot(262), mid = { x: (a.x + c.x) / 2, z: (a.z + c.z) / 2 };
  const lines = [
    { x: mid.x + 13, z: mid.z - 13, way: [R, R], half: 80 },
    { x: mid.x - 9, z: mid.z - 9, way: [R, -R], half: 60 },
  ];
  // Where the lower line passes under the upper one, its piers stand either side of the tracks
  const under = (lines[1].x - lines[0].x) * R + (lines[1].z - lines[0].z) * R;
  lines[0].piers = [];
  for (let u = 4.8; u < 160; u += 9) for (const x of [under - u, under + u]) if (Math.abs(x) < 78) lines[0].piers.push(x);
  lines[1].piers = Array.from({ length: 13 }, (_, i) => -56 + i * 9);
  return lines;
}

export function bridge(kit) {
  const { world, level, rand, pick, any, beside, part, move, many, shower, twin, living, basic, tiles, free, hides, height, spot, model, flat, facing, claim, plots, square } = kit;
  const show = [196, 280];
  const RAILWAY = 1;

  // Steel under the walkway and panes of glass hanging from it
  const glass = living({ transparent: true, opacity: 0.42, depthWrite: false, emissive: "#173c44" });
  part(show[0], show[1], (s) => {
    for (const t of tiles(223, 256)) {
      const along = t.dir === 0, len = along ? t.x1 - t.x0 : t.z1 - t.z0;
      const pane = (a, b) => s.quad(a, b, [b[0], b[1] - 2.2, b[2]], [a[0], a[1] - 2.2, a[2]], "#aef0ee", "#58b8c8").quad(b, a, [a[0], a[1] - 2.2, a[2]], [b[0], b[1] - 2.2, b[2]], "#aef0ee", "#58b8c8");
      s.live(twin(t), () => {
        for (let u = 0; u < len - 0.1; u += 2) {
          const v = Math.min(len, u + 1.85);
          if (along) pane([t.x0 + u, t.top - 0.55, t.z0 + 0.04], [t.x0 + v, t.top - 0.55, t.z0 + 0.04]);
          else pane([t.x0 + 0.04, t.top - 0.55, t.z0 + u], [t.x0 + 0.04, t.top - 0.55, t.z0 + v]);
        }
      });
    }
  }, { shadow: false, mat: glass });
  part(show[0], show[1], (s) => {
    for (const t of tiles(223, 256)) {
      const along = t.dir === 0;
      for (const k of [0.04, 0.96]) {
        const a = along ? [t.x0, t.top - 0.6, t.z0 + (t.z1 - t.z0) * k] : [t.x0 + (t.x1 - t.x0) * k, t.top - 0.6, t.z0];
        const b = along ? [t.x1, t.top - 0.6, a[2]] : [a[0], t.top - 0.6, t.z1];
        s.live(twin(t), () => girder(s, a, b, 2.1, 0.11, "#f2f8fa", 2));
      }
    }
    // Great piers with arches spread either side
    for (let b = 226; b < 256; b += 8.5) {
      const p = spot(b), y = height(b) - 2.6;
      s.live({ arrive: Math.max(196.2, b - 16), deep: y - BASE + 1, hub: [p.x, y, p.z] }, () => {
      s.at({ x: p.x, y: BASE, z: p.z }, () => s.box(1.6, y - BASE, 1.6, "#dfeaee", "#c4d6dc", "#8aa4ae", true));
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        for (let i = 0; i < 4; i++) {
          const at = (k) => [p.x + dx * k * 2, y - 7 * (1 - Math.sin((k / 4) * Math.PI * 0.5)), p.z + dz * k * 2];
          s.pole(at(i), at(i + 1), 0.2, "#e8f2f4", 0.2, 4);
        }
      }
      });
    }
  });

  // The railway far below, on its own arches, one line along the way and one across.
  // Each has two tracks, one for each way.
  const LINES = railway(kit);
  part(show[0], show[1], (s) => {
    LINES.forEach((line, n) => {
      const y = RAILWAY - n * 5, ry = -Math.atan2(line.way[1], line.way[0]);
      s.live({ arrive: 196.2 + n, deep: 45, hub: [line.x, y, line.z] }, () => s.at({ x: line.x, y: y - 0.6, z: line.z, ry }, () => {
        s.box(line.half * 2, 0.6, DECK, "#d9d2c4", "#b9b0a4", "#9a928a");
        for (const way of [-TRACK, TRACK]) {
          for (const z of [way - 0.55, way + 0.55]) s.at({ y: 0.36, z }, () => s.box(line.half * 2, 0.12, 0.16, "#5a5668"));
          for (let u = -line.half; u < line.half; u += 1.6) s.at({ x: u, y: 0.3, z: way }, () => s.box(0.4, 0.08, 2, "#8a6a58"));
        }
        for (const u of line.piers) s.at({ x: u, y: BASE - y }, () => s.box(1.4, y - 0.9 - BASE, 4.6, "#c9c2b8", "#b4aca4", "#7f8490", true));
      }));
    });
    // Towers either side of the crossing
    for (let b = 222; b < 262; b += 2.1) {
      for (const side of [-1, 1]) {
        const p = beside(b, side * pick(19, 30), pick(-3, 3));
        const w = pick(5, 7.5), d = pick(5, 7.5), y = height(b);
        if (!free(p.x, p.z, 7) || !claim(square(p.x, p.z, w, d), 2.5)) continue;
        let top = y + pick(-8, 6);
        while (hides(p.x, p.z, w / 2, top + 5, b - 10, b + 10)) top -= 2;
        s.live({ arrive: Math.max(196.5, b - 24), deep: top - BASE + 6, glide: pick(2, 5) * (rand() < 0.5 ? 1 : -1), hub: [p.x, top, p.z] }, () => tower(s, p.x, p.z, w, d, top, any(GLASS), any(TRIM), rand));
      }
    }
  });
  const trains = [];
  LINES.forEach((line, n) => {
    for (let k = 0; k < 2; k++) {
      const cars = [0, 1, 2, 3, 4].map((i) => model(show[0], show[1], i === 0 || i === 4 ? "trainHead" : "trainCar", 0, -99, 0, 0, 1.7, false));
      trains.push({ cars, line, at: 196.2 + n, y: RAILWAY - n * 5 + 0.1, offset: k * line.half + n * 23, dir: (n + k) % 2 ? -1 : 1 });
    }
  });
  move(show[0], show[1], (b) => {
    for (const t of trains) {
      const { line } = t, span = line.half * 2;
      // They run by the beat, so they cross under the line in time with it
      const head = ((((t.offset + b * 2.6) % span) + span) % span) - line.half;
      t.cars.forEach((car, i) => {
        let u = head - i * 4.7;
        if (u < -line.half) u += span;
        u *= t.dir;
        car.visible = b > t.at;
        // Each way has its own track
        const off = TRACK * t.dir;
        car.position.set(line.x + line.way[0] * u - line.way[1] * off, t.y - sunk(b, t.at, 45), line.z + line.way[1] * u + line.way[0] * off);
        car.rotation.y = Math.atan2(line.way[0] * t.dir, line.way[1] * t.dir) + (i === 4 ? Math.PI : 0);
      });
    }
  });

  // Lanterns along the walkway that light and spring up as the line passes them
  const posts = [];
  for (const t of tiles(223, 256)) {
    const along = t.dir === 0, len = along ? t.x1 - t.x0 : t.z1 - t.z0;
    for (let u = 0.7; u < len; u += 2.6) {
      for (const k of [-0.35, 1]) {
        // Just off each edge
        const x = along ? t.x0 + u : k < 0 ? t.x0 - 0.35 : t.x1 + 0.35;
        const z = along ? (k < 0 ? t.z0 - 0.35 : t.z1 + 0.35) : t.z0 + u;
        if (free(x, z, 0.2)) posts.push({ x, y: t.top - 0.7, z, b: t.beat + u / level.upb });
      }
    }
  }
  const lanterns = many(show[0], show[1], (s) => s.rock(() => 0, 0.4, 0.55, 0.4, "#ffffff", { detail: 0 }), posts.length, { mat: basic({ color: "#ffffff" }) });
  const GLOW = ["#ff7a9a", "#ffd45e", "#5fe0d0", "#b79cff"];
  move(show[0], show[1], (b) => {
    let n = 0;
    for (const p of posts) {
      if (p.b - b > 7 || b - p.b > 9) continue;
      const on = world.calm ? 1 : b - p.b + 1.5;
      const jump = on > 0 ? Math.max(0, 1 - on / 2) : 0;
      lanterns.setColorAt(n, color(on > 0 ? GLOW[Math.floor(p.b / 2) & 3] : "#8fa8b4"));
      set(lanterns, n++, p.x, p.y + jump * 1.6 + thump(b - p.b * 0.25, 2) * 0.25, p.z, 0, (0.8 + jump * 0.8) * clamp01(7 - (p.b - b)) * clamp01(9 - (b - p.b)));
    }
    lanterns.count = n;
    lanterns.instanceMatrix.needsUpdate = true;
    if (lanterns.instanceColor) lanterns.instanceColor.needsUpdate = true;
  });

  // An express bursting through a great paper poster under the bridge
  const HIT = 240;
  const at = spot(HIT + 1), way = [R, -R];
  const low = height(HIT) - 6.5;
  const express = [0, 1, 2, 3, 4, 5].map((i) => model(HIT - 12, HIT + 12, i === 0 || i === 5 ? "trainHead" : "trainCar", 0, -99, 0, 0, 1.7, false));
  const wallAt = -9;
  part(HIT - 16, HIT + 12, (s) => {
    // Its own line, and the frame of the poster
    s.live({ arrive: HIT - 15.8, deep: low - BASE + 8, hub: [at.x, low, at.z] }, () => s.at({ x: at.x, y: low - 0.7, z: at.z, ry: Math.PI / 4 }, () => {
      s.box(90, 0.6, 3.4, "#d9d2c4", "#b9b0a4", "#9a928a");
      for (const z of [-0.55, 0.55]) s.at({ y: 0.36, z }, () => s.box(90, 0.12, 0.16, "#5a5668"));
      // Either side of the railway it passes over
      for (let u = -35.9; u < 45; u += 10) s.at({ x: u, y: BASE - low + 0.7 }, () => s.box(1.4, low - 1.6 - BASE, 2.2, "#c9c2b8", "#b4aca4", "#7f8490", true));
      for (const z of [-3.4, 3.4]) s.at({ x: wallAt, z, y: -2 }, () => s.box(0.5, 7, 0.5, "#e2584a", "#b9483c", "#8a3a3a", true));
      s.at({ x: wallAt, y: 5.2 }, () => s.box(0.5, 0.5, 7.3, "#e2584a", "#b9483c"));
    }));
  });
  const paper = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) paper.push({ i, j, k: rand(), up: pick(0.5, 1.6) });
  const sheets = many(HIT - 16, HIT + 12, (s) => s.quad([0, -0.5, 0.55], [0, -0.5, -0.55], [0, 0.5, -0.55], [0, 0.5, 0.55], "#ffffff").quad([0, -0.5, -0.55], [0, -0.5, 0.55], [0, 0.5, 0.55], [0, 0.5, -0.55], "#dddddd"), paper.length, { mat: flat });
  paper.forEach((q, n) => sheets.setColorAt(n, color(Math.abs(q.i - 2.5) + Math.abs(q.j - 2) < 2.2 ? "#ffd45e" : (q.i + q.j) % 2 ? "#3f86b8" : "#fff4e0")));
  move(HIT - 16, HIT + 12, (b) => {
    // The nose meets the poster on the beat
    const head = wallAt + (b - HIT) * 4.2;
    express.forEach((car, i) => {
      const u = head - i * 4.7;
      car.visible = !world.calm && u > -45 && u < 45;
      car.position.set(at.x + way[0] * u, low + 0.1, at.z + way[1] * u);
      car.rotation.y = Math.atan2(way[0], way[1]) + (i === 5 ? Math.PI : 0);
    });
    const t = world.calm ? 0 : Math.max(0, b - HIT);
    paper.forEach((q, n) => {
      const out = q.j - 2, rise = q.i - 2.5;
      const fly = t * (2.2 + q.k * 3);
      // Each scrap is thrown ahead and outwards, turning, then falls
      const u = wallAt + fly, v = out * 1.12 + out * t * (0.8 + q.k), y = low - 1.5 + q.i * 1.12 + rise * t * 0.7 + q.up * t - t * t * 0.45;
      set(sheets, n, at.x + way[0] * u + R * v, y - sunk(b, HIT - 15.8, low - BASE + 8), at.z + way[1] * u + R * v, Math.PI / 4 + t * q.k * 5, b > HIT - 15.8 ? 1 : 0, 1, 1, t * (q.k * 6 - 3), t * (3 - q.up * 3));
    });
    sheets.instanceMatrix.needsUpdate = true;
  });
}
