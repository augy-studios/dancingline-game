// The old town: a narrow street of shutters, signs and washing, then stairs up through it.

import { Color } from "../../../vendor/three.min.js";
import { shade } from "../sculpt.js";
import { clamp01, ease, face, set, thump } from "./kit.js";

const WALLS = ["#f0b48a", "#f6d9a2", "#e58f78", "#f3e3c6", "#d98a86", "#9fc0b8", "#e9a35f"];
const ROOFS = ["#b9533f", "#a9474c", "#c46a42", "#6b7f92"];
const SHUTTERS = ["#2f7f84", "#346b9a", "#4d8a5c", "#8d4a6a"];
const CLOTH = ["#f6f1ea", "#e2584a", "#3f86b8", "#f5c33f", "#57a88a", "#e98fa0"];
const FROM = 30, TO = 92;

// Height of the street at a beat: cobbles first, then terraces climbing with the path
export const streetAt = (b) => (b < 55 ? -1.1 : b < 70.5 ? -0.2 : b < 78.5 ? 0.8 : 1.6);

export function street(kit) {
  const { rand, pick, any, beside, part, move, many, tiles, free, hides, flat } = kit;
  const shown = [20, TO + 16];

  // Cobbles, in bands that step up with the town
  const cobbles = (from, to, list) => part(list[0], list[1], (s) => {
    for (let b = from; b < to; b += 2) {
      const y = streetAt(b + 1), next = Math.min(to, b + 2);
      const poly = [[b, -34], [b, 34], [next, 34], [next, -34]].map(([at, a]) => { const p = beside(at, a, 0); return [p.x, p.z]; });
      s.prism(poly, y - 3, y, { cap: (b / 2) % 2 ? "#a97a72" : "#a0726c", high: "#8a5a52", low: "#6a4a4e" });
      for (let i = 0; i < 9; i++) {
        const p = beside(b + pick(0, 2), pick(-9, 9), 0);
        if (free(p.x, p.z, 1)) s.at({ x: p.x, z: p.z, y: y + 0.01 }, () => s.box(pick(0.5, 1), 0.04, pick(0.5, 1), any(["#bd8f82", "#93665f", "#c49a8a"]), "#93665f", "#93665f", true));
      }
    }
  });
  cobbles(30, 62, [14, 74]);
  cobbles(62, TO, [34, TO + 14]);

  // The path's own stonework down to the street
  part(20, TO + 14, (s) => {
    for (const t of tiles(31, 90)) {
      const low = streetAt(t.beat) - 0.3, w = t.x1 - t.x0, d = t.z1 - t.z0, x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2;
      s.at({ x, z, y: low }, () => s.box(w - 0.1, t.top - 0.5 - low, d - 0.1, "#e9c6a4", "#d39b80", "#9c675d", true));
      s.at({ x, z, y: t.top - 0.74 }, () => s.box(w + 0.1, 0.22, d + 0.1, "#fbe3c0", "#f0d0ac", "#f0d0ac", true));
    }
  });

  const shutters = [];
  const signs = [];
  const window = (s, way, depth, u, y, b, colour, near) => {
    face(s, way, depth, u - 0.34, u + 0.34, y, y + 1, rand() < 0.2 ? "#ffd98c" : "#3f4a6b");
    face(s, way, depth - 0.01, u - 0.44, u + 0.44, y - 0.14, y, "#fff0d8");
    const at = depth - 0.05;
    if (!near) return face(s, way, at, u - 0.66, u - 0.36, y, y + 1, colour), face(s, way, at, u + 0.36, u + 0.66, y, y + 1, colour);
    if (way === "z") shutters.push({ x: u - 0.34, z: at, y, b, colour, side: 1, turn: 0 }, { x: u + 0.34, z: at, y, b, colour, side: -1, turn: 0 });
    else shutters.push({ x: at, z: u + 0.34, y, b, colour, side: 1, turn: Math.PI / 2 }, { x: at, z: u - 0.34, y, b, colour, side: -1, turn: Math.PI / 2 });
  };

  const house = (s, x, z, low, w, tall, d, b, near) => {
    const wall = any(WALLS), trim = any(SHUTTERS), top = low + tall;
    s.at({ x, z, y: low }, () => s.box(w, tall, d, shade(wall, 0.9), wall, shade(wall, 0.78), true));
    s.at({ x, z, y: top - 0.25 }, () => s.box(w + 0.3, 0.25, d + 0.3, "#f8e3c4", "#e9cfae", "#e9cfae", true));
    const roof = any(ROOFS);
    if (rand() < 0.65) {
      const up = top + Math.min(w, d) * 0.36, o = 0.3;
      s.quad([x - w / 2 - o, top, z - d / 2 - o], [x - w / 2 - o, up, z], [x + w / 2 + o, up, z], [x + w / 2 + o, top, z - d / 2 - o], roof);
      s.quad([x + w / 2 + o, top, z + d / 2 + o], [x + w / 2 + o, up, z], [x - w / 2 - o, up, z], [x - w / 2 - o, top, z + d / 2 + o], shade(roof, 0.82));
      s.tri([x - w / 2 - o, top, z - d / 2], [x - w / 2 - o, top, z + d / 2], [x - w / 2, up, z], shade(wall, 0.92));
      s.tri([x + w / 2 + o, top, z + d / 2], [x + w / 2 + o, top, z - d / 2], [x + w / 2, up, z], shade(wall, 0.92));
      s.at({ x: x + w * 0.2, y: top + 0.3, z: z + d * 0.22 }, () => s.box(0.5, 1.4, 0.5, "#8a4f48", "#a5625a", "#a5625a", true));
    } else {
      s.at({ x, z, y: top }, () => s.box(w - 0.5, 0.3, d - 0.5, roof, roof, roof, true));
      s.at({ x: x + pick(-1, 1), y: top + 0.3, z: z + pick(-1, 1) }, () => s.box(1, 0.7, 0.8, "#d8c9bc", "#b9a89e", "#b9a89e", true));
    }
    const floors = Math.floor((tall - 2.2) / 1.7);
    for (let f = 0; f < floors; f++) {
      const y = low + 2.4 + f * 1.7;
      for (let u = -w / 2 + 1; u <= w / 2 - 0.9; u += 1.5) window(s, "z", z - d / 2 - 0.02, x + u, y, b, trim, near);
      for (let u = -d / 2 + 1; u <= d / 2 - 0.9; u += 1.5) window(s, "x", x - w / 2 - 0.02, z + u, y, b, trim, near);
    }
    // Door, awning and a sign that swings
    face(s, "z", z - d / 2 - 0.02, x - 0.5, x + 0.5, low, low + 1.6, shade(trim, 0.7));
    face(s, "x", x - w / 2 - 0.02, z - d * 0.3, z + d * 0.3, low + 0.3, low + 1.5, "#5a4a63");
    if (near && rand() < 0.7) {
      const cloth = any(["#e2584a", "#3f86b8", "#f5c33f", "#3f9f86"]);
      const n = Math.max(3, Math.round(d / 0.7));
      for (let i = 0; i < n; i++) {
        const a = z - d * 0.42 + (i / n) * d * 0.84, c = a + (d * 0.84) / n;
        const colour = i % 2 ? "#fbf0e0" : cloth;
        s.quad([x - w / 2 - 1.2, low + 1.65, a], [x - w / 2 - 1.2, low + 1.65, c], [x - w / 2, low + 2.2, c], [x - w / 2, low + 2.2, a], colour);
        s.tri([x - w / 2 - 1.2, low + 1.65, a], [x - w / 2 - 1.2, low + 1.4, (a + c) / 2], [x - w / 2 - 1.2, low + 1.65, c], colour);
      }
    }
    if (near && rand() < 0.6) {
      const sx = x - w / 2 + 0.5;
      s.pole([sx, low + 3.4, z - d / 2], [sx, low + 3.4, z - d / 2 - 1], 0.05, "#4a3a4a", 0.05, 4);
      signs.push({ x: sx, y: low + 3.4, z: z - d / 2 - 0.6, k: rand(), colour: any(["#ffd36e", "#f6f1ea", "#7fc4bc"]) });
    }
  };

  // Two rows of houses each side: the near ones as low as the camera needs
  const rows = (from, to, visible) => part(visible[0], visible[1], (s) => {
    for (const [off, gap, most] of [[10.2, 2.7, 8], [17.5, 3.6, 12]]) {
      for (let b = from; b < to; b += gap) {
        for (const side of [-1, 1]) {
          const p = beside(b + (side > 0 ? gap / 2 : 0), side * (off + pick(-0.4, 1.4)), pick(-0.6, 0.6));
          const w = pick(3.6, 5), d = pick(3.6, 5), low = streetAt(b) - 0.2;
          if (!free(p.x, p.z, Math.max(w, d) / 2 + 2)) continue;
          let tall = pick(most * 0.6, most);
          while (tall > 2.4 && hides(p.x, p.z, Math.max(w, d) / 2, low + tall + 1.6, b - 9, b + 9)) tall -= 1;
          if (tall > 2.4) house(s, p.x, p.z, low, w, tall, d, b, off < 12);
        }
      }
    }
  });
  rows(29, 62, [12, 74]);
  rows(62, 88, [36, TO + 14]);

  // Barrows, pots, crates and umbrellas along the pavements
  const umbrellas = [];
  part(shown[0], shown[1], (s) => {
    for (let b = 32; b < 86; b += 1.7) {
      const side = rand() < 0.5 ? -1 : 1, p = beside(b, side * pick(5.4, 7), pick(-0.5, 0.5));
      if (!free(p.x, p.z, 1.5)) continue;
      const y = streetAt(b), kind = rand();
      if (kind < 0.3) {
        s.pole([p.x, y, p.z], [p.x, y + 0.6, p.z], 0.32, "#c0664a", 0.46, 8);
        s.at({ x: p.x, y: y + 0.95, z: p.z }, () => s.rock(rand, 1.2, 1, 1.2, any(["#5fae72", "#4f9a7c"]), { detail: 0 }));
      } else if (kind < 0.55) {
        for (let i = 0; i < 3; i++) s.at({ x: p.x + pick(-0.6, 0.6), z: p.z + pick(-0.6, 0.6), y, ry: rand() * 3 }, () => s.box(0.7, 0.65, 0.7, "#d9a86e", "#b9845a", "#9d6c4e", true));
      } else if (kind < 0.8) {
        s.at({ x: p.x, z: p.z, y }, () => s.box(1.7, 0.8, 1.1, "#8a5a48", "#a8745a", "#7d5346", true));
        for (let i = 0; i < 9; i++) s.at({ x: p.x + pick(-0.7, 0.7), z: p.z + pick(-0.4, 0.4), y: y + 0.95 }, () => s.rock(rand, 0.32, 0.32, 0.32, any(["#e2584a", "#f5a33f", "#8fbf4a", "#f5d33f"]), { detail: 0 }));
        if (!hides(p.x, p.z, 1.3, y + 2.6, b - 6, b + 6)) {
          s.pole([p.x, y, p.z + 0.5], [p.x, y + 2.2, p.z + 0.5], 0.06, "#5a4550", 0.06, 4);
          umbrellas.push({ x: p.x, y: y + 2.2, z: p.z + 0.5, colour: any(["#e2584a", "#2f8f9a", "#f5b33f"]), k: umbrellas.length });
        }
      } else {
        for (const k of [-0.5, 0.5]) s.pole([p.x + k, y, p.z], [p.x + k, y + 0.5, p.z], 0.12, "#4a4058", 0.12, 5);
        s.at({ x: p.x, z: p.z, y: y + 0.5 }, () => s.box(1.6, 0.16, 0.6, "#c98a62", "#a87258", "#a87258", true));
      }
    }
  });
  const shades = many(shown[0], shown[1], (s) => {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283, c = ((i + 1) / 8) * 6.283;
      s.tri([Math.cos(a) * 1.5, -0.25, Math.sin(a) * 1.5], [0, 0.4, 0], [Math.cos(c) * 1.5, -0.25, Math.sin(c) * 1.5], i % 2 ? "#ffffff" : "#c4c4c4");
    }
  }, umbrellas.length, { mat: flat });
  umbrellas.forEach((u, i) => shades.setColorAt(i, color(u.colour)));
  move(shown[0], shown[1], (b) => {
    umbrellas.forEach((u, i) => {
      const k = thump(b + u.k, 2);
      set(shades, i, u.x, u.y + k * 0.3, u.z, u.k + Math.floor(b / 2) * 0.4, 1 + k * 0.18, 1 - k * 0.25);
    });
    shades.instanceMatrix.needsUpdate = true;
  });

  // Washing strung from poles, well clear of the path
  const clothes = [];
  part(shown[0], shown[1], (s) => {
    for (let b = 34; b < 84; b += 6.5) {
      const side = (b / 6.5) % 2 < 1 ? 1 : -1;
      const a = beside(b, side * 7.4, -2.6), c = beside(b, side * 7.4, 2.6);
      const y = streetAt(b) + 3.6;
      if (!free(a.x, a.z, 2.2) || !free(c.x, c.z, 2.2) || hides((a.x + c.x) / 2, (a.z + c.z) / 2, 2.8, y, b - 6, b + 6)) continue;
      for (const p of [a, c]) s.pole([p.x, streetAt(b), p.z], [p.x, y + 0.15, p.z], 0.08, "#6a4a52", 0.06, 5);
      s.pole([a.x, y, a.z], [c.x, y, c.z], 0.025, "#4a3a4a", 0.025, 3);
      for (let i = 1; i <= 5; i++) {
        const k = i / 6;
        clothes.push({ x: a.x + (c.x - a.x) * k, y, z: a.z + (c.z - a.z) * k, ry: -Math.atan2(c.z - a.z, c.x - a.x), colour: any(CLOTH), k: i + b, w: pick(0.55, 0.85), h: pick(0.7, 1.2) });
      }
    }
  });
  const washing = many(shown[0], shown[1], (s) => {
    const p = [[-0.5, 0, 0], [0.5, 0, 0], [0.42, -1, 0], [-0.42, -1, 0]];
    s.quad(...p, "#ffffff", "#e8e0e4").quad(...[...p].reverse(), "#e8e0e4", "#ffffff");
  }, clothes.length, { mat: flat });
  clothes.forEach((c, i) => washing.setColorAt(i, color(c.colour)));
  move(shown[0], shown[1], (b, t) => {
    clothes.forEach((c, i) => set(washing, i, c.x, c.y, c.z, c.ry, c.w, c.h, 1, Math.sin(t * 2 + c.k) * 0.18 + thump(b + (c.k % 2) * 0.5) * 0.55));
    washing.instanceMatrix.needsUpdate = true;
  });

  // Signs that swing and shutters that bang open as the line comes by
  const boards = many(shown[0], shown[1], (s) => {
    s.at({ y: -0.55 }, () => s.box(0.14, 0.75, 0.9, "#ffffff", "#e6e6e6"));
    s.at({ x: -0.075, y: -0.55 }, () => s.box(0.02, 0.4, 0.5, "#705a68"));
    for (const z of [-0.3, 0.3]) s.pole([0, 0, z], [0, -0.2, z], 0.02, "#555555", 0.02, 3);
  }, signs.length, { mat: flat });
  signs.forEach((c, i) => boards.setColorAt(i, color(c.colour)));
  move(shown[0], shown[1], (b) => {
    signs.forEach((c, i) => set(boards, i, c.x, c.y, c.z, Math.PI / 2, 1, 1, 1, 0, Math.sin((b + c.k * 2) * Math.PI) * 0.45));
    boards.instanceMatrix.needsUpdate = true;
  });
  const leaf = (dir) => (s) => {
    s.at({ x: dir * 0.17, y: 0.5 }, () => s.box(0.34, 1, 0.07, "#ffffff", "#dddddd"));
    const face = [[dir * 0.05, 0.45, -0.05], [dir * 0.29, 0.45, -0.05], [dir * 0.29, 0.55, -0.05], [dir * 0.05, 0.55, -0.05]];
    s.quad(...(dir > 0 ? [...face].reverse() : face), "#a8a8a8");
  };
  for (const [a, b] of [[29, 62], [62, 90]]) {
    for (const dir of [1, -1]) {
      const list = shutters.filter((w) => w.side === dir && w.b >= a && w.b < b);
      const range = a < 60 ? [12, 74] : [36, TO + 14];
      const mesh = many(range[0], range[1], leaf(dir), list.length, { mat: flat });
      list.forEach((w, i) => mesh.setColorAt(i, color(w.colour)));
      move(range[0], range[1], (beat) => {
        list.forEach((w, i) => {
          // Open as the line comes near, then clapping on the beat
          const near = ease(beat, w.b - 7, w.b - 5.5);
          const clap = thump(beat + (Math.round(w.y) % 2), 2);
          const open = clamp01(near - clap * 0.55) * 2.75;
          set(mesh, i, w.x, w.y, w.z, w.turn + open * dir, 1);
        });
        mesh.instanceMatrix.needsUpdate = true;
      });
    }
  }

  // Strings of little flags over the far side of the climb
  const flags = [];
  part(52, TO + 14, (s) => {
    for (let b = 66; b < 90; b += 4) {
      for (const side of [-1, 1]) {
        const a = beside(b - 1.6, side * 7.8, 0), c = beside(b + 1.6, side * 8.2, 0), y = streetAt(b) + 4.4;
        if (!free(a.x, a.z, 2) || !free(c.x, c.z, 2) || hides((a.x + c.x) / 2, (a.z + c.z) / 2, 2.6, y, b - 6, b + 6)) continue;
        for (const p of [a, c]) s.pole([p.x, streetAt(b), p.z], [p.x, y, p.z], 0.07, "#6a4a52", 0.05, 4);
        s.pole([a.x, y, a.z], [c.x, y, c.z], 0.02, "#4a3a4a", 0.02, 3);
        for (let i = 1; i < 9; i++) flags.push({ x: a.x + (c.x - a.x) * (i / 9), y: y - Math.sin((i / 9) * Math.PI) * 0.3, z: a.z + (c.z - a.z) * (i / 9), ry: -Math.atan2(c.z - a.z, c.x - a.x), k: i, colour: CLOTH[1 + (i % 5)] });
      }
    }
  });
  const pennants = many(52, TO + 14, (s) => {
    s.tri([-0.22, 0, 0], [0.22, 0, 0], [0, -0.5, 0], "#ffffff").tri([0.22, 0, 0], [-0.22, 0, 0], [0, -0.5, 0], "#eeeeee");
  }, flags.length, { mat: flat });
  flags.forEach((c, i) => pennants.setColorAt(i, color(c.colour)));
  move(52, TO + 14, (b) => {
    flags.forEach((c, i) => set(pennants, i, c.x, c.y, c.z, c.ry, 1, 1, 1, thump(b - c.k * 0.12) * 0.9));
    pennants.instanceMatrix.needsUpdate = true;
  });
}

const kept = new Map();
function color(hex) {
  if (!kept.has(hex)) kept.set(hex, new Color(hex));
  return kept.get(hex);
}
