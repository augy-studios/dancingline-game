// The things a player can put in a level, each drawn into a Sculpt on its own origin.
// Its foot is at y = 0 and its front faces -z. `colour` is the part a player can change.

import { airship, balloon, bearBody, bearLeg, cactus, daisy, doorway, hull, island, ladder, rubble, ship, stump, teddy, wreck } from "./props.js";
import { arch, barn, car, drum, gantry, horns, palm, pine, stand, tower, trophy } from "./circuit.js";
import { swan, tent } from "./dazzling/gear.js";
import { tower as stripedTower } from "./dazzling/gate.js";
import { puff } from "./skyline/blocks.js";
import { mulberry32 } from "./level.js";
import { mixed, rgb, Sculpt, shade } from "./sculpt.js";

export const GROUPS = ["Shapes", "Nature", "Town", "Racing", "Fair", "Sea and ice", "Desert", "Music", "Sky", "Signs and lights"];

export const THINGS = {};
const add = (group, kind, name, colour, draw, more) => { THINGS[kind] = { name, group, colour, ...more, draw }; };
const glow = { glow: true };
const both = { both: true }; // some borrowed faces point inwards, so each is made from both sides

const WHITE = "#fdf8ee", DARK = "#2e2a36", WOOD = "#a97a52", STEEL = "#8e989e", GOLD = "#f4c648";
const TAU = Math.PI * 2;

const light = (c, k = 0.3) => mixed(c, "#ffffff", k);
const pick = (rand, list) => list[Math.floor(rand() * list.length)];

// A box standing on the spot given.
const put = (s, x, y, z, w, h, d, colour, ry = 0) => s.at({ x, y, z, ry }, () => s.box(w, h, d, colour, shade(colour, 0.92), shade(colour, 0.8), true));
// Flat faces seen from both sides.
const sheet = (s, a, b, c, d, colour) => s.quad(a, b, c, d, colour).quad(d, c, b, a, shade(colour, 0.88));
const tri = (s, a, b, c, colour) => s.tri(a, b, c, colour).tri(c, b, a, shade(colour, 0.88));

// Rings of [radius, height, colour] turned about the upright axis, from the bottom up.
function lathe(s, rows, n = 12, x = 0, z = 0) {
  const at = ([r, y], i) => [x + Math.cos((i / n) * TAU) * r, y, z - Math.sin((i / n) * TAU) * r];
  for (let k = 0; k + 1 < rows.length; k++) {
    const a = rows[k], b = rows[k + 1], colour = b[2] ?? a[2];
    for (let i = 0; i < n; i++) {
      if (a[0]) s.tri(at(a, i), at(a, i + 1), at(b, i + 1), colour);
      if (b[0]) s.tri(at(a, i), at(b, i + 1), at(b, i), colour);
    }
  }
  return s;
}
const orb = (s, x, y, z, r, colour, n = 12, low = shade(colour, 0.8)) => {
  const last = n > 8 ? 8 : 4;
  const rows = Array.from({ length: last + 1 }, (_, i) => {
    const t = (i / last) * Math.PI - Math.PI / 2;
    return [i % last ? Math.cos(t) * r : 0, y + Math.sin(t) * r, i * 2 <= last ? low : colour];
  });
  return lathe(s, rows, n, x, z);
};

// A flat shape in the x-y plane given thickness. The outline runs anticlockwise about `mid`.
function cut(s, outline, deep, face, side = shade(face, 0.75), mid = [0, 0]) {
  const d = deep / 2;
  outline.forEach(([x, y], i) => {
    const [X, Y] = outline[(i + 1) % outline.length];
    s.tri([mid[0], mid[1], -d], [X, Y, -d], [x, y, -d], face);
    s.tri([mid[0], mid[1], d], [x, y, d], [X, Y, d], face);
    s.quad([x, y, -d], [X, Y, -d], [X, Y, d], [x, y, d], side);
  });
  return s;
}
const starShape = (R, r, n, y) => Array.from({ length: n * 2 }, (_, i) => {
  const a = Math.PI / 2 + (i / (n * 2)) * TAU, k = i % 2 ? r : R;
  return [Math.cos(a) * k, y + Math.sin(a) * k];
});

// A tube bent round a circle in the x-y plane, from angle `from` to `to`.
function hoop(s, R, r, y, colour, { from = 0, to = TAU, n = 24, m = 8, z = 0 } = {}) {
  const at = (u, v) => {
    const a = from + ((to - from) * u) / n, b = (v / m) * TAU;
    return [(R + Math.cos(b) * r) * Math.cos(a), y + (R + Math.cos(b) * r) * Math.sin(a), z + Math.sin(b) * r];
  };
  for (let u = 0; u < n; u++) {
    for (let v = 0; v < m; v++) s.quad(at(u, v), at(u + 1, v), at(u + 1, v + 1), at(u, v + 1), colour);
  }
  return s;
}

// Draws something made elsewhere, turning its own colours (the first is the main one) into the player's.
function dyed(s, sources, colour, fn) {
  const from = s.col.length;
  fn();
  const want = rgb(colour);
  const lum = (c) => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1 + 1e-4;
  const tone = (c) => { const t = c[0] + c[1] + c[2] + 1e-4; return [c[0] / t, c[1] / t]; };
  const list = sources.map((c) => ({ tone: tone(rgb(c)), lum: lum(rgb(c)) }));
  const main = list[0].lum;
  for (let i = from; i < s.col.length; i += 3) {
    const c = [s.col[i], s.col[i + 1], s.col[i + 2]], t = tone(c), l = lum(c);
    if (!list.some((q) => Math.abs(q.tone[0] - t[0]) + Math.abs(q.tone[1] - t[1]) < 0.035 && l > q.lum * 0.55 && l < q.lum * 1.6)) continue;
    const k = Math.min(1.25, l / main);
    for (let j = 0; j < 3; j++) s.col[i + j] = Math.min(1, want[j] * k);
  }
  return s;
}

/* Shapes */

add("Shapes", "block", "Block", "#e8785a", (s, rand, c) => put(s, 0, 0, 0, 2, 2, 2, c));
add("Shapes", "slab", "Slab", "#8fb7d9", (s, rand, c) => put(s, 0, 0, 0, 4, 0.5, 4, c));
add("Shapes", "beam", "Beam", "#d9a35f", (s, rand, c) => put(s, 0, 0, 0, 6, 0.7, 0.7, c));
add("Shapes", "pillar", "Pillar", "#efe2c4", (s, rand, c) => {
  put(s, 0, 0, 0, 1.6, 0.4, 1.6, c);
  lathe(s, [[0.55, 0.4, c], [0.45, 4.6, c]], 12);
  put(s, 0, 4.6, 0, 1.5, 0.45, 1.5, c);
});
add("Shapes", "post", "Round post", "#7fc4a8", (s, rand, c) => lathe(s, [[0.5, 0, c], [0.5, 4, c], [0, 4, light(c)]], 14));
add("Shapes", "ramp", "Ramp", "#f2b84b", (s, rand, c) => {
  const x = 2, z = 1.3, h = 1.8;
  s.quad([-x, 0, -z], [-x, 0, z], [x, h, z], [x, h, -z], c);
  s.quad([x, h, -z], [x, h, z], [x, 0, z], [x, 0, -z], shade(c, 0.75));
  s.tri([-x, 0, -z], [x, h, -z], [x, 0, -z], shade(c, 0.85)).tri([-x, 0, z], [x, 0, z], [x, h, z], shade(c, 0.85));
});
add("Shapes", "stairs", "Stairs", "#c9a0d8", (s, rand, c) => {
  for (let i = 0; i < 5; i++) put(s, -1.6 + i * 0.8, 0, 0, 0.8, 0.45 * (i + 1), 2.4, i % 2 ? c : light(c, 0.15));
});
add("Shapes", "ball", "Ball", "#e9536b", (s, rand, c) => orb(s, 0, 1.2, 0, 1.2, c, 16));
add("Shapes", "dome", "Dome", "#5fb3c4", (s, rand, c) => {
  lathe(s, [0, 1, 2, 3, 4].map((i) => [i < 4 ? Math.cos((i / 4) * 1.5708) * 2 : 0, Math.sin((i / 4) * 1.5708) * 1.8, c]), 16);
});
add("Shapes", "cone", "Cone", "#ff8f4a", (s, rand, c) => lathe(s, [[1.3, 0, c], [0, 3, c]], 16));
add("Shapes", "pyramid", "Pyramid", "#f0cf6a", (s, rand, c) => {
  const p = [[-1.8, 0, -1.8], [1.8, 0, -1.8], [1.8, 0, 1.8], [-1.8, 0, 1.8]], tip = [0, 2.8, 0];
  p.forEach((a, i) => s.tri(p[(i + 1) % 4], a, tip, shade(c, [0.85, 0.75, 1, 1.1][i])));
});
add("Shapes", "prism", "Roof shape", "#d8605a", (s, rand, c) => cut(s, [[-1.5, 0], [1.5, 0], [0, 1.9]], 3, c, shade(c, 0.85), [0, 0.6]));
add("Shapes", "hexagon", "Hexagon tile", "#77c58a", (s, rand, c) => lathe(s, [[1.8, 0, shade(c, 0.75)], [1.8, 0.4, shade(c, 0.8)], [1.55, 0.55, light(c, 0.2)], [0, 0.55, c]], 6));
add("Shapes", "ring", "Ring", "#ffd166", (s, rand, c) => hoop(s, 2, 0.35, 2.35, c, { n: 28 }));
add("Shapes", "arch", "Arch", "#e9d3ae", (s, rand, c) => {
  for (const x of [-2.3, 2.3]) put(s, x, 0, 0, 0.9, 2.4, 1.1, c);
  const n = 10, at = (i, r, z) => [Math.cos((i / n) * Math.PI) * r, 2.4 + Math.sin((i / n) * Math.PI) * r, z];
  for (let i = 0; i < n; i++) {
    const t = i % 2 ? c : shade(c, 0.9);
    s.quad(at(i + 1, 1.85, -0.55), at(i + 1, 2.75, -0.55), at(i, 2.75, -0.55), at(i, 1.85, -0.55), t);
    s.quad(at(i + 1, 2.75, 0.55), at(i + 1, 1.85, 0.55), at(i, 1.85, 0.55), at(i, 2.75, 0.55), t);
    s.quad(at(i + 1, 2.75, -0.55), at(i + 1, 2.75, 0.55), at(i, 2.75, 0.55), at(i, 2.75, -0.55), light(t, 0.15));
    s.quad(at(i + 1, 1.85, 0.55), at(i + 1, 1.85, -0.55), at(i, 1.85, -0.55), at(i, 1.85, 0.55), shade(t, 0.7));
  }
});
add("Shapes", "crystal", "Crystal", "#7ad8f0", (s, rand, c) => s.shard(0.8, 3.2, c, light(c, 0.7), 6), glow);
add("Shapes", "crystals", "Crystal cluster", "#c58cf2", (s, rand, c) => {
  s.shard(0.65, 3.4, c, light(c, 0.7), 6);
  for (const [x, z, h, lean] of [[1, 0.2, 1.9, 0.3], [-0.9, -0.3, 2.3, -0.28], [0.1, -1, 1.4, 0.05], [-0.3, 0.9, 1.2, -0.1]]) s.at({ x, z, ry: rand() }, () => s.shard(0.42, h, shade(c, 0.85), light(c, 0.6), 5, lean));
}, glow);
add("Shapes", "heart", "Heart", "#ff5f7e", (s, rand, c) => {
  const outline = Array.from({ length: 24 }, (_, i) => {
    const t = -(i / 24) * TAU;
    return [1.32 * Math.sin(t) ** 3, 1.35 + (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.08];
  });
  cut(s, outline, 0.8, c, shade(c, 0.75), [0, 1.4]);
});

/* Nature */

add("Nature", "tree", "Tree", "#6cbf5a", (s, rand, c) => {
  s.pole([0, 0, 0], [0, 2.4, 0], 0.38, "#8a5f42", 0.24, 7);
  const low = shade(c, 0.55);
  for (const [x, y, z, k] of [[0, 3.7, 0, 3.2], [1.1, 3, 0.3, 2], [-1, 3.1, -0.4, 2.1], [0.1, 4.8, 0.2, 2.1]]) s.at({ x, y, z }, () => s.rock(rand, k, k * 0.85, k, c, { low, rough: 0.14 }));
});
add("Nature", "blossom-tree", "Blossom tree", "#ff9ec4", (s, rand, c) => {
  s.pole([0, 0, 0], [0.2, 2, 0], 0.34, "#6f4a46", 0.22, 6);
  for (const [x, y, z] of [[1.4, 3.4, 0.2], [-1.3, 3.1, -0.3], [0.1, 4.1, 0.6]]) {
    s.pole([0.2, 1.9, 0], [x * 0.7, y - 0.4, z * 0.7], 0.18, "#6f4a46", 0.1, 5);
    s.at({ x, y, z }, () => s.rock(rand, 2.4, 1.6, 2.4, light(c, 0.2), { low: shade(c, 0.75), rough: 0.2 }));
  }
  for (let i = 0; i < 14; i++) s.at({ x: (rand() - 0.5) * 4.6, z: (rand() - 0.5) * 4, ry: rand() * 3 }, () => s.box(0.22, 0.05, 0.16, light(c, 0.35)));
});
add("Nature", "pine", "Pine tree", "#2f8a68", (s, rand, c) => pine(s, 6, c));
add("Nature", "palm", "Palm tree", "#6fae8c", (s, rand, c) => dyed(s, ["#6fae8c", "#5a9a80", "#4d8f78"], c, () => palm(s, rand, 5.5)));
add("Nature", "bush", "Bush", "#58a855", (s, rand, c) => {
  for (const [x, z, k] of [[0, 0, 2], [0.9, 0.3, 1.4], [-0.85, -0.2, 1.5]]) s.at({ x, y: k * 0.34, z }, () => s.rock(rand, k, k * 0.85, k, c, { low: shade(c, 0.55), rough: 0.2, cut: -k * 0.34 }));
  for (let i = 0; i < 9; i++) orb(s, (rand() - 0.5) * 2.4, 0.9 + rand() * 0.5, -0.4 - rand() * 0.5, 0.09, "#e8556a", 5);
});
add("Nature", "tulip", "Tulips", "#ff5a6e", (s, rand, c) => {
  for (const [x, z, h] of [[0, 0, 1.6], [0.8, 0.45, 1.2], [-0.7, 0.3, 1.3], [0.2, -0.75, 1.1]]) {
    s.pole([x, 0, z], [x, h, z], 0.06, "#3f8f4a", 0.05, 4);
    lathe(s, [[0, h - 0.1, c], [0.3, h + 0.15, c], [0.36, h + 0.45, c], [0, h + 0.55, light(c, 0.35)]], 6, x, z);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU, p = (k, r, y) => [x + Math.cos(a + k) * r, y, z + Math.sin(a + k) * r];
      tri(s, p(-0.5, 0.32, h + 0.45), p(0.5, 0.32, h + 0.45), p(0, 0.3, h + 0.75), light(c, 0.2));
    }
    tri(s, [x, 0.1, z], [x + 0.55, h * 0.55, z - 0.15], [x + 0.12, h * 0.4, z], "#55a85a");
  }
});
add("Nature", "daisy", "Daisy", "#ffffff", (s, rand, c) => {
  s.pole([0, 0, 0], [0, 0.8, 0], 0.09, "#4f9a4a", 0.09, 5);
  s.at({ y: 0.7, s: 1.3 }, () => dyed(s, ["#ffffff", "#f4f4ee"], c, () => daisy(s)));
  for (const k of [-1, 1]) tri(s, [0, 0.1, 0], [k * 0.9, 0.3, 0.35], [k * 0.8, 0.3, -0.35], "#63ad52");
});
add("Nature", "grass", "Grass tuft", "#7fc455", (s, rand, c) => {
  for (let i = 0; i < 16; i++) {
    const x = (rand() - 0.5) * 1.3, z = (rand() - 0.5) * 1.3, h = 0.7 + rand() * 0.8;
    tri(s, [x - 0.14, 0, z], [x + 0.14, 0, z], [x * 1.5, h, z * 1.5], i % 3 ? c : light(c, 0.25));
  }
});
add("Nature", "mushroom", "Mushroom", "#e0483f", (s, rand, c) => {
  lathe(s, [[0.55, 0, WHITE], [0.4, 0.7, "#f2e6cf"], [0.36, 1.5, "#f2e6cf"]], 9);
  lathe(s, [[0, 1.35, "#e8d8bc"], [1.5, 1.35, "#e8d8bc"], [1.4, 1.75, c], [0.85, 2.35, c], [0, 2.6, c]], 12);
  for (const [a, r, y] of [[0.3, 1.05, 2.17], [1.8, 0.55, 2.47], [3.3, 1.1, 2.13], [4.5, 0.6, 2.45], [5.4, 1.15, 2.08]]) orb(s, Math.cos(a) * r, y, Math.sin(a) * r, 0.19, WHITE, 6);
});
add("Nature", "rock", "Rock", "#9aa2ab", (s, rand, c) => s.at({ y: 0.7 }, () => s.rock(rand, 2.6, 2, 2.2, c, { low: shade(c, 0.55), rough: 0.35, cut: -0.7 })));
add("Nature", "boulders", "Boulders", "#8f8a94", (s, rand, c) => {
  for (const [x, z, w, h] of [[0, 0.3, 3, 3], [1.9, -0.4, 2, 1.7], [-1.6, -0.7, 1.7, 1.2], [-0.3, -1.4, 1, 0.8]]) s.at({ x, y: h * 0.32, z, ry: rand() * 3 }, () => s.rock(rand, w, h, w * 0.85, c, { low: shade(c, 0.5), rough: 0.34, cut: -h * 0.32 }));
});
add("Nature", "log", "Log", "#96663f", (s, rand, c) => {
  s.pole([-2, 0.55, 0], [2, 0.55, 0], 0.55, c, 0.55, 9);
  for (const k of [-1, 1]) {
    s.pole([k * 2, 0.55, 0], [k * 2.03, 0.55, 0], 0.55, shade(c, 0.6), 0.55, 9);
    s.pole([k * 2.03, 0.55, 0], [k * 2.05, 0.55, 0], 0.4, "#e3bd85", 0.4, 9);
    s.pole([k * 2.05, 0.55, 0], [k * 2.06, 0.55, 0], 0.18, "#c29560", 0.18, 9);
  }
  s.pole([0.5, 0.8, 0], [1.1, 1.7, -0.3], 0.16, c, 0.1, 5);
});
add("Nature", "lily-pad", "Lily pad", "#4fae66", (s, rand, c) => {
  const n = 14, at = (i, r, y) => [Math.cos((i / n) * 5.8) * r, y, -Math.sin((i / n) * 5.8) * r];
  for (let i = 0; i < n; i++) {
    s.tri([0, 0.16, 0], at(i, 1.6, 0.14), at(i + 1, 1.6, 0.14), i % 2 ? c : light(c, 0.12));
    s.quad(at(i, 1.6, 0.14), at(i, 1.5, 0), at(i + 1, 1.5, 0), at(i + 1, 1.6, 0.14), shade(c, 0.7));
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, p = (k, r, y) => [0.3 + Math.cos(a + k) * r, y, 0.2 + Math.sin(a + k) * r];
    tri(s, p(-0.4, 0.2, 0.2), p(0.4, 0.2, 0.2), p(0, 0.75, 0.6), i % 2 ? "#ffb3d1" : "#ffd3e4");
  }
  orb(s, 0.3, 0.35, 0.2, 0.18, GOLD, 6);
});

/* Town */

function cottage(s, c, w, tall, d, roof) {
  put(s, 0, 0, 0, w, tall, d, c);
  const up = tall + d * 0.42, o = 0.3, x = w / 2 + o, z = d / 2 + o;
  s.quad([-x, tall - 0.1, -z], [-x, up, 0], [x, up, 0], [x, tall - 0.1, -z], roof);
  s.quad([x, tall - 0.1, z], [x, up, 0], [-x, up, 0], [-x, tall - 0.1, z], shade(roof, 0.82));
  for (const k of [-1, 1]) tri(s, [(k * w) / 2, tall, -d / 2], [(k * w) / 2, tall, d / 2], [(k * w) / 2, up - 0.12, 0], shade(c, 0.9));
  put(s, w * 0.24, tall + 0.2, d * 0.18, 0.5, up - tall + 0.3, 0.5, "#9a5a50");
  const front = (x0, y0, ww, h, colour, out = 0.03) => put(s, x0, y0, -d / 2 - out, ww, h, 0.08, colour);
  const side = (z0, y0, ww, h, colour, out = 0.03) => put(s, -w / 2 - out, y0, z0, 0.08, h, ww, colour);
  front(0, 0, 0.9, 1.5, "#7a4a3c");
  for (let y = 0.6; y < tall - 1; y += 1.6) {
    for (const k of [-1, 1]) {
      front(k * w * 0.31, y, 0.85, 0.9, WHITE);
      front(k * w * 0.31, y + 0.1, 0.65, 0.7, "#4f6488", 0.05);
      side(k * d * 0.24, y, 0.8, 0.9, WHITE);
      side(k * d * 0.24, y + 0.1, 0.6, 0.7, "#44597a", 0.05);
    }
    if (y > 1) front(0, y, 0.7, 0.9, "#ffd98c");
  }
}
add("Town", "house", "House", "#f3d9a4", (s, rand, c) => cottage(s, c, 4.2, 2.8, 3.6, "#c4574a"));
add("Town", "tall-house", "Tall house", "#e99a86", (s, rand, c) => cottage(s, c, 3.4, 6, 3.4, "#5f7f98"));
add("Town", "barn", "Barn", "#c9584a", (s, rand, c) => {
  s.at({ ry: Math.PI }, () => barn(s, 5, 3, 4.6, c, "#6b5a66"));
  put(s, 0, 0, -2.36, 2.4, 2.2, 0.08, WHITE);
  put(s, 0, 0, -2.4, 2.1, 2.05, 0.08, shade(c, 0.65));
  for (const k of [-1, 1]) s.pole([-1 * k, 0.05, -2.47], [k, 2.05, -2.47], 0.07, WHITE, 0.07, 4);
  put(s, 0, 3.3, -2.34, 0.9, 0.8, 0.08, WHITE);
}, both);
add("Town", "office", "Office tower", "#8f9a9d", (s, rand, c) => s.at({ s: 0.6 }, () => dyed(s, ["#8f9a9d", "#aab4b6"], c, () => tower(s, 4))));
add("Town", "clock-tower", "Clock tower", "#e6c99a", (s, rand, c) => {
  put(s, 0, 0, 0, 2.6, 0.5, 2.6, shade(c, 0.8));
  put(s, 0, 0.5, 0, 2.1, 6, 2.1, c);
  put(s, 0, 6.5, 0, 2.5, 0.3, 2.5, light(c));
  put(s, 0, 6.8, 0, 2.1, 1.7, 2.1, c);
  s.at({ ry: Math.PI / 4 }, () => lathe(s, [[1.75, 8.5, "#a9505a"], [0, 10.8, "#a9505a"]], 4));
  for (const ry of [0, Math.PI / 2]) {
    s.at({ ry, y: 7.65 }, () => {
      s.pole([0, 0, -1], [0, 0, -1.1], 0.75, WHITE, 0.75, 14);
      put(s, 0, 0, -1.13, 0.11, 0.55, 0.05, DARK);
      put(s, 0.2, -0.05, -1.13, 0.45, 0.11, 0.05, DARK);
    });
  }
  put(s, 0, 0.5, -1.08, 0.8, 1.3, 0.1, "#7a4a3c");
  for (const y of [2.6, 4.4]) put(s, 0, y, -1.07, 0.5, 0.9, 0.08, "#4f6488");
});
add("Town", "windmill", "Windmill", "#f1e4cc", (s, rand, c) => {
  lathe(s, [[1.7, 0, c], [1.1, 4.6, c]], 9);
  lathe(s, [[1.35, 4.6, "#b0584c"], [0, 6, "#b0584c"]], 9);
  put(s, 0, 0, -1.64, 0.8, 1.3, 0.2, "#7a4a3c");
  for (let i = 0; i < 4; i++) {
    s.at({ y: 4.5, z: -1.65, rz: (i / 4) * TAU + 0.6 }, () => {
      put(s, 0, 0.2, 0, 0.14, 3.4, 0.1, "#7d5a42");
      sheet(s, [0.1, 1, 0], [0.9, 1, 0], [0.9, 3.5, 0], [0.1, 3.5, 0], WHITE);
      for (let y = 1.5; y < 3.5; y += 0.6) put(s, 0.5, y, -0.03, 0.8, 0.07, 0.04, "#b9a58c");
    });
  }
  orb(s, 0, 4.5, -1.75, 0.25, DARK, 8);
});
add("Town", "stall", "Market stall", "#e2584a", (s, rand, c) => {
  put(s, 0, 0, 0, 2.8, 1, 1.4, WOOD);
  for (const x of [-1.35, 1.35]) for (const z of [-0.65, 0.65]) s.pole([x, 1, z], [x, z > 0 ? 2.9 : 2.5, z], 0.07, "#6a4a40", 0.07, 4);
  for (let i = 0; i < 7; i++) {
    const x = -1.6 + i * 0.457, t = i % 2 ? WHITE : c;
    sheet(s, [x, 2.45, -1.05], [x + 0.457, 2.45, -1.05], [x + 0.457, 3, 0.8], [x, 3, 0.8], t);
    tri(s, [x, 2.45, -1.05], [x + 0.457, 2.45, -1.05], [x + 0.228, 2.15, -1.05], t);
  }
  for (let i = 0; i < 14; i++) orb(s, -1.15 + (i % 7) * 0.38, 1.17, -0.35 + Math.floor(i / 7) * 0.45, 0.18, pick(rand, ["#f5a33f", "#8fbf4a", "#e2584a", "#f5d33f"]), 6);
});
add("Town", "bench", "Bench", "#c98a56", (s, rand, c) => {
  for (const x of [-1, 1]) {
    put(s, x, 0, 0, 0.18, 0.55, 0.8, DARK);
    put(s, x, 0.5, 0.36, 0.18, 1, 0.14, DARK);
  }
  for (const z of [-0.25, 0.05]) put(s, 0, 0.55, z, 2.5, 0.12, 0.27, c);
  for (const y of [0.9, 1.25]) put(s, 0, y, 0.36, 2.5, 0.26, 0.1, c);
});
add("Town", "fence", "Fence", "#f4efe2", (s, rand, c) => {
  for (let i = 0; i < 7; i++) {
    const x = -1.8 + i * 0.6;
    cut(s, [[x - 0.16, 0], [x + 0.16, 0], [x + 0.16, 1.15], [x, 1.4], [x - 0.16, 1.15]], 0.12, c, shade(c, 0.8), [x, 0.7]);
  }
  for (const y of [0.35, 0.9]) put(s, 0, y, 0.1, 4, 0.16, 0.08, shade(c, 0.85));
});
add("Town", "fountain", "Fountain", "#d9d3c8", (s, rand, c) => {
  lathe(s, [[2.1, 0, c], [2.25, 0.7, c], [1.95, 0.7, light(c)], [1.85, 0.45, shade(c, 0.8)]], 14);
  lathe(s, [[1.85, 0.48, "#57c4dc"], [0, 0.5, "#7ad8ea"]], 14);
  lathe(s, [[0.35, 0.4, c], [0.22, 1.7, c], [0.9, 1.95, c], [0.95, 2.15, light(c)], [0, 2.1, "#7ad8ea"]], 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, p = (r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    const way = [p(0.1, 2.1), p(0.55, 2.95), p(1.05, 2.75), p(1.4, 0.55)];
    for (let k = 0; k < 3; k++) s.pole(way[k], way[k + 1], 0.07, "#c4f2fa", 0.07, 4);
  }
});
add("Town", "well", "Well", "#b8a9a0", (s, rand, c) => {
  lathe(s, [[1.2, 0, shade(c, 0.85)], [1.2, 1, c], [0.9, 1, light(c, 0.2)], [0.85, 0.5, shade(c, 0.6)]], 10);
  lathe(s, [[0.86, 0.55, "#2f5a72"], [0, 0.55, "#2f5a72"]], 10);
  for (const x of [-1.05, 1.05]) put(s, x, 0.9, 0, 0.18, 1.8, 0.18, "#7a5440");
  s.pole([-1.1, 2.2, 0], [1.1, 2.2, 0], 0.09, "#7a5440", 0.09, 6);
  s.pole([0, 2.2, 0], [0, 1.5, 0], 0.03, DARK, 0.03, 3);
  put(s, 0, 1.15, 0, 0.45, 0.4, 0.45, WOOD);
  s.at({ y: 2.6 }, () => cut(s, [[-1.6, 0], [1.6, 0], [0, 0.95]], 1.9, "#a9505a", "#c4574a", [0, 0.3]));
});
add("Town", "crate", "Crate", "#d6a368", (s, rand, c) => {
  put(s, 0, 0.06, 0, 1.56, 1.48, 1.56, c);
  const edge = shade(c, 0.62);
  for (const x of [-0.74, 0.74]) for (const z of [-0.74, 0.74]) put(s, x, 0, z, 0.2, 1.6, 0.2, edge);
  for (const y of [0, 1.4]) {
    for (const k of [-0.74, 0.74]) {
      put(s, 0, y, k, 1.5, 0.2, 0.19, edge);
      put(s, k, y, 0, 0.19, 0.2, 1.5, edge);
    }
  }
  s.pole([-0.65, 0.15, -0.8], [0.65, 1.45, -0.8], 0.09, edge, 0.09, 4).pole([-0.8, 0.15, 0.65], [-0.8, 1.45, -0.65], 0.09, edge, 0.09, 4);
});
add("Town", "barrel", "Barrel", "#b5764a", (s, rand, c) => {
  lathe(s, [[0.62, 0, c], [0.8, 0.5, c], [0.8, 1.2, light(c, 0.1)], [0.62, 1.7, c], [0, 1.7, shade(c, 0.7)]], 12);
  for (const [y, r] of [[0.2, 0.7], [0.55, 0.81], [1.12, 0.81], [1.46, 0.7]]) lathe(s, [[r, y, DARK], [r + 0.015, y + 0.12, DARK]], 12);
});
add("Town", "umbrella", "Umbrella table", "#f5a33f", (s, rand, c) => {
  s.pole([0, 0, 0], [0, 2.7, 0], 0.07, STEEL, 0.07, 5);
  lathe(s, [[0.75, 1, WHITE], [0.75, 1.12, WHITE], [0, 1.12, WHITE]], 10);
  const n = 8, p = (i, r, y) => [Math.cos((i / n) * TAU) * r, y, -Math.sin((i / n) * TAU) * r];
  for (let i = 0; i < n; i++) tri(s, p(i, 1.9, 2.4), p(i + 1, 1.9, 2.4), [0, 3.1, 0], i % 2 ? WHITE : c);
  orb(s, 0, 3.15, 0, 0.12, c, 6);
});
add("Town", "bridge", "Rope bridge", "#a98064", (s, rand, c) => s.at({ x: -3.4 }, () => ladder(s, 6.8, 2.8, { plank: c })));

/* Racing */

const motor = (kind, name, body, colour, stripe) => add("Racing", kind, name, colour, (s, rand, c) => s.at({ s: 0.72 }, () => car(s, body, c, stripe)), both);
motor("race-car", "Race car", "sport", "#e2453c", "#fdf8ee");
motor("rally-car", "Rally car", "rally", "#2f86d0", "#f5d33f");
motor("formula-car", "Formula car", "formula", "#f2a12c", "#fdf8ee");
motor("jeep", "Jeep", "jeep", "#6f9a58", null);
add("Racing", "grandstand", "Grandstand", "#8b9498", (s, rand, c) => s.at({ s: 0.75 }, () => s.at({ x: -2.6, z: 4.5 }, () => dyed(s, ["#8b9498"], c, () => stand(s, rand, 9, { rows: 5 })))), both);
add("Racing", "start-arch", "Race arch", "#5f767b", (s, rand, c) => dyed(s, ["#5f767b", "#5a7075", "#6c8388"], c, () => s.at({ z: -0.8 }, () => arch(s, 4.6, 4.6))), both);
add("Racing", "gantry", "Sign bridge", "#7c8248", (s, rand, c) => s.at({ s: 0.6 }, () => dyed(s, ["#7c8248", "#66713f", "#59633a"], c, () => gantry(s, 8))));
add("Racing", "tyres", "Tyre stack", "#2b2f36", (s, rand, c) => {
  for (const [x, z, n] of [[-0.95, 0, 3], [0.45, 0.2, 4], [1.6, -0.4, 2]]) {
    for (let i = 0; i < n; i++) {
      const y = i * 0.46, t = i === n - 1 ? "#e9edf0" : c;
      lathe(s, [[0.4, y, shade(c, 0.7)], [0.68, y + 0.08, t], [0.68, y + 0.36, t], [0.4, y + 0.44, light(t, 0.08)], [0.33, y + 0.3, "#111317"]], 11, x, z);
    }
  }
});
add("Racing", "traffic-cone", "Traffic cone", "#ff7a2e", (s, rand, c) => {
  put(s, 0, 0, 0, 1.2, 0.14, 1.2, shade(c, 0.6));
  lathe(s, [[0.45, 0.14, c], [0.34, 0.55, c], [0.25, 0.92, WHITE], [0.14, 1.3, c], [0.09, 1.5, c], [0, 1.5, c]], 10);
});
add("Racing", "barrier", "Arrow barrier", "#d8453c", (s, rand, c) => {
  put(s, 0, 0, 0, 4.2, 1.2, 0.4, c);
  for (let i = 0; i < 3; i++) {
    const x = -1.5 + i * 1.35;
    for (const [y0, y1, a, b] of [[0.15, 0.6, 0, 0.45], [0.6, 1.05, 0.45, 0]]) sheet(s, [x + a, y0, -0.22], [x + a + 0.5, y0, -0.22], [x + b + 0.5, y1, -0.22], [x + b, y1, -0.22], WHITE);
  }
});
add("Racing", "checker-flag", "Chequered flag", "#2e2a36", (s, rand, c) => {
  s.pole([-1.3, 0, 0], [-1.3, 4.2, 0], 0.09, STEEL, 0.07, 6);
  orb(s, -1.3, 4.28, 0, 0.15, GOLD, 8);
  const n = 6, at = (i, j) => [-1.24 + i * 0.45, 2.3 + j * 0.45 + Math.sin(i * 1.1) * 0.14, Math.sin(i * 1.4) * 0.22];
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) sheet(s, at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), (i + j) % 2 ? c : WHITE);
});
add("Racing", "trophy", "Trophy", "#f2c440", (s, rand, c) => {
  put(s, 0, 0, 0, 1.5, 0.5, 1.5, "#5a4a52");
  s.at({ y: 0.45 }, () => trophy(s, c));
});
add("Racing", "oil-drum", "Oil drum", "#40464b", (s, rand, c) => s.at({ s: 0.65 }, () => dyed(s, ["#40464b"], c, () => drum(s))));
add("Racing", "pit-building", "Pit garages", "#d5dbdc", (s, rand, c) => {
  put(s, 0, 0, 0.3, 8.4, 2.6, 3, c);
  put(s, 0, 2.6, 0.1, 9, 0.3, 3.8, "#e2453c");
  put(s, 0, 2.9, 0.6, 6, 1.3, 2.4, c);
  put(s, 0, 3.15, -0.63, 5.6, 0.75, 0.1, "#2c5a78");
  put(s, 0, 4.2, 0.6, 6.5, 0.2, 2.9, STEEL);
  for (const [i, x] of [-2.7, 0, 2.7].entries()) {
    put(s, x, 0, -1.22, 2.3, 2.1, 0.08, DARK);
    put(s, x, 2.15, -1.25, 2.3, 0.3, 0.08, ["#f5d33f", "#3f8fd2", "#2f9b5a"][i]);
  }
});
add("Racing", "billboard", "Billboard", "#38a0b8", (s, rand, c) => {
  for (const x of [-1.8, 1.8]) put(s, x, 0, 0.1, 0.24, 2.4, 0.24, STEEL);
  put(s, 0, 2, 0, 5.6, 3, 0.3, DARK);
  put(s, 0, 2.18, -0.16, 5.2, 2.64, 0.08, c);
  orb(s, -1.4, 3.9, -0.25, 0.55, "#ffd34a", 10);
  s.at({ z: -0.24 }, () => cut(s, [[-2.4, 2.4], [1.2, 2.4], [-0.5, 3.6]], 0.06, "#4fae66", "#4fae66", [-0.6, 2.7]));
  for (const [y, w] of [[4, 1.8], [3.45, 1.4], [2.9, 1.6]]) put(s, 1.3, y, -0.24, w, 0.3, 0.06, WHITE);
});

/* Fair */

add("Fair", "tent", "Tent", "#ff4f6d", (s, rand, c) => dyed(s, ["#ff4f6d"], c, () => {
  tent(s, 0, 0, 2.2, 0, 0);
  put(s, 0, 0, -2.16, 1, 1.4, 0.1, "#5a2f48");
}));
add("Fair", "striped-tower", "Striped tower", "#ff4f6d", (s, rand, c) => s.at({ s: 0.85, y: 0.55 }, () => dyed(s, ["#ff4f6d"], c, () => stripedTower(s, 0, 0, 5.6))));
add("Fair", "carousel", "Carousel", "#ff5f8f", (s, rand, c) => {
  lathe(s, [[3.2, 0, "#f4d58a"], [3.2, 0.4, "#8a3f8f"], [0, 0.45, "#c97a86"]], 16);
  lathe(s, [[0.4, 0.4, "#f4d58a"], [0.35, 4, "#f4d58a"]], 8);
  const n = 16, p = (i, r, y) => [Math.cos((i / n) * TAU) * r, y, -Math.sin((i / n) * TAU) * r];
  for (let i = 0; i < n; i++) {
    tri(s, p(i, 3.6, 4), p(i + 1, 3.6, 4), [0, 5.7, 0], i % 2 ? c : WHITE);
    sheet(s, p(i, 3.6, 3.6), p(i + 1, 3.6, 3.6), p(i + 1, 3.6, 4), p(i, 3.6, 4), i % 2 ? "#f4d58a" : "#8a3f8f");
  }
  s.pole([0, 5.6, 0], [0, 6.6, 0], 0.08, "#f4d58a", 0.05, 4);
  orb(s, 0, 6.6, 0, 0.18, c, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU, x = Math.cos(a) * 2.45, z = Math.sin(a) * 2.45, y = i % 2 ? 1.6 : 1.1;
    const horse = [WHITE, "#b9ecff", "#ffe39a"][i % 3];
    s.pole([x, 0.4, z], [x, 3.9, z], 0.05, "#f4d58a", 0.05, 4);
    s.at({ x, y, z, ry: -a - Math.PI / 2 }, () => {
      put(s, 0, 0, 0, 1.1, 0.5, 0.42, horse);
      s.pole([0.4, 0.4, 0], [0.75, 0.95, 0], 0.18, horse, 0.14, 5);
      put(s, 0.85, 0.85, 0, 0.55, 0.3, 0.3, horse);
      put(s, 0, 0.45, 0, 0.45, 0.14, 0.46, c);
      for (const lx of [-0.4, 0.4]) s.pole([lx, 0.1, 0], [lx * 1.5, -0.45, 0], 0.1, horse, 0.07, 4);
    });
  }
});
add("Fair", "ferris-wheel", "Ferris wheel", "#8d7ac8", (s, rand, c) => {
  const R = 4.4, y = 5.6, N = 8;
  for (const z of [-0.9, 0.9]) for (const x of [-2.4, 2.4]) s.pole([x, 0, z * 1.5], [0, y, z], 0.24, shade(c, 0.7), 0.16, 5);
  s.pole([0, y, -1.1], [0, y, 1.1], 0.45, GOLD, 0.45, 8);
  for (const z of [-0.5, 0.5]) {
    hoop(s, R, 0.13, y, c, { z, n: 32, m: 4 });
    for (let i = 0; i < N; i++) s.pole([0, y, z], [Math.cos((i / N) * TAU) * R, y + Math.sin((i / N) * TAU) * R, z], 0.08, light(c, 0.35), 0.08, 3);
  }
  for (let i = 0; i < N; i++) {
    const x = Math.cos((i / N) * TAU) * R, h = y + Math.sin((i / N) * TAU) * R;
    const t = ["#ff5f8f", "#63e0ff", "#ffd27a", "#8dff9c"][i % 4];
    s.pole([x, h, 0], [x, h - 0.4, 0], 0.05, GOLD, 0.05, 3);
    put(s, x, h - 1.15, 0, 1.05, 0.7, 0.9, t);
    put(s, x, h - 0.45, 0, 1.25, 0.14, 1.1, shade(t, 0.75));
  }
});
add("Fair", "balloons", "Balloon bunch", "#ff5f8f", (s, rand, c) => {
  put(s, 0, 0, 0, 0.4, 0.3, 0.4, DARK);
  const tones = [c, "#63e0ff", "#ffd27a", "#8dff9c", "#b98cff"];
  [[0, 4.4, 0], [0.9, 3.6, 0.2], [-0.85, 3.8, -0.1], [0.2, 3.3, -0.8], [-0.2, 3.5, 0.8], [0.5, 4.6, -0.5], [-0.5, 4.7, 0.4]].forEach(([x, y, z], i) => {
    const t = tones[i % 5];
    s.pole([0, 0.3, 0], [x, y - 0.6, z], 0.025, WHITE, 0.025, 3);
    s.at({ x, y, z }, () => s.rock(rand, 1.05, 1.3, 1.05, t, { rough: 0.02, low: shade(t, 0.7), detail: 1 }));
  });
});
add("Fair", "teddy", "Teddy bear", "#e2d3b6", (s, rand, c) => s.at({ ry: Math.PI / 2 }, () => dyed(s, ["#e2d3b6", "#a98f6b"], c, () => teddy(s, rand))));
add("Fair", "swan-boat", "Swan boat", "#fbf3ff", (s, rand, c) => dyed(s, ["#fbf3ff", "#cdb8e4"], c, () => swan(s)));
add("Fair", "bunting", "Bunting", "#ffd27a", (s, rand, c) => {
  for (const x of [-3, 3]) {
    s.pole([x, 0, 0], [x, 3.6, 0], 0.11, "#6a4a7a", 0.08, 6);
    orb(s, x, 3.7, 0, 0.17, c, 8);
  }
  const at = (k) => [6 * k - 3, 3.5 - 3.2 * k * (1 - k), 0], shades = [c, "#ff4f6d", "#5fd0e8", "#fbf3ff"];
  for (let i = 0; i < 9; i++) {
    const p = at(i / 9), q = at((i + 0.8) / 9), m = at((i + 0.4) / 9), tip = [m[0], m[1] - 0.6, 0];
    s.tri(p, tip, q, shades[i % 4]).tri(q, tip, p, shades[i % 4]);
    s.pole(p, at((i + 1) / 9), 0.025, "#2b1d3c", 0.025, 3);
  }
});
add("Fair", "ticket-booth", "Ticket booth", "#5ab0c8", (s, rand, c) => {
  put(s, 0, 0, 0, 2, 2.4, 1.8, c);
  put(s, 0, 1, -0.93, 1.3, 1, 0.08, "#33405c");
  put(s, 0, 0.92, -1.05, 1.6, 0.14, 0.35, WHITE);
  const p = (k, r, y) => [Math.cos((k / 12) * TAU) * r, y, -Math.sin((k / 12) * TAU) * r];
  for (let i = 0; i < 12; i++) tri(s, p(i, 1.5, 2.4), p(i + 1, 1.5, 2.4), [0, 3.5, 0], i % 2 ? WHITE : "#ff4f6d");
  orb(s, 0, 3.6, 0, 0.2, GOLD, 6);
});

/* Sea and ice */

const PLANKS = ["#c9a27c", "#b98f69", "#d6b48e", "#a98260", "#dcb98f", "#cfa97f"];
add("Sea and ice", "ship", "Sailing ship", "#e4ddd3", (s, rand, c) => s.at({ s: 0.48, x: -1 }, () => dyed(s, ["#e4ddd3", "#d8cfc4", "#c9bdb0", "#bfb3aa", "#cfc9cc"], c, () => ship(s, rand))));
add("Sea and ice", "boat", "Rowing boat", "#c9a27c", (s, rand, c) => dyed(s, PLANKS, c, () => {
  hull(s, rand, { long: 4.6, wide: 2, tall: 0.9 });
  s.pole([0.2, 0.7, -1.8], [-0.2, 0.8, 1.8], 0.06, "#e8d2a8", 0.06, 4);
}));
add("Sea and ice", "wreck", "Wreck", "#c9a27c", (s, rand, c) => s.at({ s: 0.45, rz: 0.12 }, () => dyed(s, PLANKS, c, () => wreck(s, rand))));
add("Sea and ice", "lighthouse", "Lighthouse", "#e2504a", (s, rand, c) => {
  s.at({ y: 0.3 }, () => s.rock(rand, 4.6, 1.6, 4.2, "#8d8496", { low: "#55586e", cut: -0.3 }));
  const r = (i) => 1.4 - i * 0.13;
  for (let i = 0; i < 5; i++) lathe(s, [[r(i), 0.7 + i * 1.3], [r(i + 1), 2 + i * 1.3, i % 2 ? WHITE : c]], 12);
  lathe(s, [[1.1, 7.2, DARK], [1.1, 7.4, DARK], [0, 7.4, DARK]], 12);
  lathe(s, [[0.6, 7.4, "#ffe38a"], [0.6, 8.5, "#fff2b0"]], 10);
  lathe(s, [[0.95, 8.5, c], [0, 9.6, c]], 12);
});
add("Sea and ice", "buoy", "Buoy", "#e2504a", (s, rand, c) => {
  lathe(s, [[0.55, 0, DARK], [1.05, 0.4, c], [1.05, 0.75, WHITE], [0.55, 1.05, c], [0, 1.05, c]], 12);
  for (let i = 0; i < 3; i++) s.pole([Math.cos((i / 3) * TAU) * 0.45, 1, Math.sin((i / 3) * TAU) * 0.45], [0, 2.2, 0], 0.07, c, 0.07, 4);
  orb(s, 0, 2.35, 0, 0.25, "#ffd966", 8);
});
add("Sea and ice", "anchor", "Anchor", "#56606e", (s, rand, c) => {
  s.pole([0, 0.3, 0], [0, 3.1, 0], 0.18, c, 0.18, 6);
  hoop(s, 0.36, 0.12, 3.45, c, { n: 14, m: 6 });
  put(s, 0, 2.55, 0, 1.6, 0.24, 0.24, c);
  hoop(s, 1.3, 0.18, 1.5, c, { from: Math.PI * 1.08, to: Math.PI * 1.92, n: 12, m: 6 });
  for (const k of [-1, 1]) tri(s, [k * 1.55, 1.55, 0], [k * 0.95, 0.95, 0], [k * 1.65, 0.7, 0], light(c, 0.15));
});
add("Sea and ice", "iceberg", "Iceberg", "#eaf8fc", (s, rand, c) => {
  const blue = mixed(c, "#12b4de", 0.55);
  lathe(s, [[2.5, 0, "#12b4de"], [2.6, 0.45, blue], [0, 0.45, blue]], 7);
  for (const [x, z, r, h, lean] of [[-0.3, 0.2, 1.9, 3.8, 0.12], [1.2, -0.3, 1.2, 2.3, 0.2], [-1.3, -0.6, 0.95, 1.6, -0.2]]) s.at({ x, z, y: 0.3, ry: rand() * 0.6 }, () => s.shard(r, h, mixed(c, blue, 0.35), c, 6, lean));
});
add("Sea and ice", "ice-floe", "Ice floe", "#f4fbfd", (s, rand, c) => {
  const poly = Array.from({ length: 8 }, (_, i) => {
    const r = 2 + rand() * 0.6;
    return [Math.cos((i / 8) * TAU) * r, Math.sin((i / 8) * TAU) * r];
  });
  s.prism(poly, 0, 0.2, { cap: "#3fdcf0", high: "#8ff0f4", low: "#12b4de", grow: 1.02 });
  s.prism(poly, 0.2, 0.7, { cap: c, high: mixed(c, "#8fcfe0", 0.5), low: mixed(c, "#8fcfe0", 0.7), grow: 0.9 });
});
add("Sea and ice", "polar-bear", "Polar bear", "#ffffff", (s, rand, c) => s.at({ s: 0.62 }, () => dyed(s, ["#ffffff", "#c3c9cc", "#dfe4e6", "#eef2f3", "#e3e8ea", "#b9c0c4"], c, () => {
  bearBody(s, rand);
  for (const [x, z] of [[1.4, 0.7], [1.4, -0.7], [-1.5, 0.7], [-1.5, -0.7]]) s.at({ x, y: 1.5, z }, () => bearLeg(s));
})));
add("Sea and ice", "penguin", "Penguin", "#35405c", (s, rand, c) => {
  lathe(s, [[0.4, 0.1, c], [0.72, 0.6, c], [0.66, 1.3, c], [0.42, 1.8, c], [0.46, 2.15, c], [0.3, 2.5, c], [0, 2.6, c]], 12);
  s.at({ z: -0.28, sz: 0.75 }, () => lathe(s, [[0.3, 0.25, WHITE], [0.56, 0.7, WHITE], [0.5, 1.3, WHITE], [0.2, 1.75, WHITE], [0, 1.78, WHITE]], 10));
  for (const k of [-1, 1]) {
    tri(s, [k * 0.55, 1.6, 0], [k * 1.05, 0.7, -0.15], [k * 0.6, 0.8, 0.1], c);
    orb(s, k * 0.17, 2.22, -0.4, 0.09, WHITE, 6);
    orb(s, k * 0.17, 2.22, -0.48, 0.045, DARK, 5);
    put(s, k * 0.28, 0, -0.3, 0.38, 0.14, 0.62, "#ff9f3a");
  }
  s.pole([0, 2.05, -0.42], [0, 1.98, -0.9], 0.14, "#ff9f3a", 0.01, 5);
});
add("Sea and ice", "snowman", "Snowman", "#e2584a", (s, rand, c) => {
  orb(s, 0, 0.85, 0, 0.95, WHITE, 12, "#dbe7ee");
  orb(s, 0, 2.1, 0, 0.65, WHITE, 12, "#dbe7ee");
  orb(s, 0, 3, 0, 0.48, WHITE, 12, "#dbe7ee");
  lathe(s, [[0.55, 2.55, c], [0.55, 2.75, c], [0, 2.78, c]], 10);
  put(s, 0.25, 1.9, -0.62, 0.3, 0.75, 0.12, c);
  lathe(s, [[0.55, 3.35, DARK], [0.55, 3.45, DARK], [0.36, 3.46, DARK], [0.36, 4.05, DARK], [0, 4.05, DARK]], 10);
  s.pole([0, 3, -0.45], [0, 2.95, -0.95], 0.1, "#ff9f3a", 0.01, 6);
  for (const k of [-1, 1]) {
    orb(s, k * 0.17, 3.16, -0.43, 0.07, DARK, 5);
    s.pole([k * 0.55, 2.2, 0], [k * 1.45, 2.8, -0.1], 0.07, "#7a5440", 0.05, 4);
  }
  for (const y of [1.95, 2.28]) orb(s, 0, y, -0.65, 0.08, DARK, 5);
});
add("Sea and ice", "whale", "Whale", "#4a86b8", (s, rand, c) => {
  s.at({ y: 1.25, rz: -Math.PI / 2 }, () => lathe(s, [[0, -2.4, c], [0.85, -1.6, c], [1.3, 0, c], [1.2, 1.4, c], [0.75, 2.2, c], [0, 2.55, c]], 12));
  s.at({ y: 0.72 }, () => s.rock(rand, 4, 1.4, 2.3, light(c, 0.65), { rough: 0.04 }));
  s.pole([-2.1, 1.25, 0], [-3.4, 2.1, 0], 0.42, c, 0.16, 6);
  for (const k of [-1, 1]) {
    tri(s, [-3.2, 2, 0], [-4.3, 2.35, k * 1.3], [-3.6, 2.45, 0], c);
    tri(s, [0.6, 0.8, k * 1.05], [-0.6, 0.35, k * 2.2], [-0.2, 0.9, k * 1], shade(c, 0.85));
    orb(s, 1.75, 1.4, k * 0.98, 0.14, DARK, 6);
  }
  for (const [x, y, z] of [[1, 2.9, 0], [1.3, 3.3, 0.35], [0.7, 3.3, -0.35], [1, 3.65, 0]]) orb(s, x, y, z, 0.2, "#c8f2fc", 6);
  s.pole([1, 2.4, 0], [1, 3.2, 0], 0.1, "#c8f2fc", 0.1, 5);
});
add("Sea and ice", "fish", "Fish", "#ff9a3c", (s, rand, c) => {
  s.at({ y: 1.3, sz: 0.5 }, () => s.at({ rz: -Math.PI / 2 }, () => lathe(s, [[0, -1.2, c], [0.45, -0.8, c], [0.9, 0.1, WHITE], [0.85, 0.5, c], [0.5, 1.2, c], [0, 1.55, c]], 12)));
  tri(s, [-1, 1.3, 0], [-2, 2.2, 0], [-2, 0.4, 0], shade(c, 0.85));
  tri(s, [0.5, 2.05, 0], [-0.7, 2.6, 0], [-0.5, 1.8, 0], light(c, 0.2));
  for (const k of [-1, 1]) {
    orb(s, 0.95, 1.55, k * 0.3, 0.17, WHITE, 8);
    orb(s, 1.01, 1.55, k * 0.44, 0.09, DARK, 6);
    tri(s, [0.25, 1.1, k * 0.45], [-0.5, 0.65, k * 0.9], [-0.3, 1.2, k * 0.45], light(c, 0.2));
  }
});
add("Sea and ice", "coral", "Coral", "#ff6f7d", (s, rand, c) => {
  s.at({ y: 0.15 }, () => s.rock(rand, 2.4, 0.7, 2, "#8d8496", { low: "#55586e", cut: -0.15 }));
  const branch = (from, dx, dz, h, r, deep) => {
    const to = [from[0] + dx, from[1] + h, from[2] + dz];
    s.pole(from, to, r, c, r * 0.75, 5);
    orb(s, ...to, r * 0.95, light(c, 0.3), 5);
    if (!deep) return;
    for (const k of [-1, 1]) branch(to, k * (0.35 + rand() * 0.3), (rand() - 0.5) * 0.7, h * 0.75, r * 0.72, deep - 1);
  };
  branch([0, 0.2, 0], 0, 0, 1.2, 0.3, 2);
  branch([0.6, 0.2, 0.3], 0.5, 0.2, 0.8, 0.2, 1);
  branch([-0.6, 0.2, -0.2], -0.5, -0.1, 0.7, 0.18, 1);
});
add("Sea and ice", "wave", "Wave", "#2f9ec4", (s, rand, c) => s.at({ ry: Math.PI }, () => {
  cut(s, [[-2.2, 0], [1.6, 0], [0.85, 0.6], [0.75, 1.35], [-1, 0.5]], 1.8, c, shade(c, 0.8), [0, 0.3]);
  cut(s, [[0.75, 1.35], [1.15, 1.55], [1.45, 1.3], [1.85, 1.45], [1.5, 1.95], [0.75, 2], [0, 1.4], [-1, 0.5]], 1.8, light(c, 0.15), shade(c, 0.85), [0.7, 1.55]);
  for (const [x, y, r] of [[0.3, 1.75, 0.22], [0.9, 2.05, 0.3], [1.55, 1.95, 0.25], [1.85, 1.5, 0.2]]) for (const z of [-0.6, 0, 0.6]) orb(s, x, y, z, r * (0.8 + rand() * 0.4), WHITE, 6);
}));

/* Desert */

add("Desert", "cactus", "Cactus", "#6fa846", (s, rand, c) => cactus(s, rand, 4.6, c));
add("Desert", "barrel-cactus", "Barrel cactus", "#5f9e58", (s, rand, c) => {
  for (const [x, z, k] of [[0, 0, 1], [1.25, 0.4, 0.6], [-1.05, -0.4, 0.5]]) {
    s.at({ x, z, s: k }, () => {
      for (let i = 0; i < 9; i++) s.at({ ry: (i / 9) * TAU }, () => s.at({ x: 0.45, y: 0.9 }, () => s.rock(rand, 0.8, 1.9, 0.62, i % 2 ? c : light(c, 0.18), { low: shade(c, 0.6), rough: 0.06, detail: 0 })));
      for (let i = 0; i < 6; i++) orb(s, Math.cos((i / 6) * TAU) * 0.28, 1.85, Math.sin((i / 6) * TAU) * 0.28, 0.17, "#ff6fa0", 5);
      orb(s, 0, 1.95, 0, 0.2, GOLD, 6);
    });
  }
});
add("Desert", "mesa", "Mesa", "#e0804a", (s, rand, c) => {
  const ring = (r) => Array.from({ length: 8 }, (_, i) => {
    const k = r * (0.85 + rand() * 0.28);
    return [Math.cos((i / 8) * TAU) * k, Math.sin((i / 8) * TAU) * k];
  });
  s.prism(ring(3.4), 0, 1.5, { cap: shade(c, 0.95), high: shade(c, 0.85), low: shade(c, 0.65), grow: 0.82 });
  const top = ring(2.4);
  s.prism(top, 1.5, 3.6, { cap: c, high: c, low: shade(c, 0.75), grow: 0.9 });
  s.prism(top.map(([x, z]) => [x * 0.93, z * 0.93]), 3.6, 4.2, { cap: light(c, 0.35), high: light(c, 0.2), low: shade(c, 0.9), grow: 0.94 });
});
const STONES = ["#dccaa4", "#c9b48c", "#bda780", "#c4af88", "#9c8662", "#cdb890"];
add("Desert", "stone-door", "Stone doorway", "#dccaa4", (s, rand, c) => s.at({ s: 0.75, ry: Math.PI / 2 }, () => dyed(s, STONES, c, () => doorway(s))));
add("Desert", "rubble", "Fallen pillar", "#dccaa4", (s, rand, c) => s.at({ s: 0.8 }, () => dyed(s, STONES, c, () => rubble(s, rand))));
add("Desert", "pedestal", "Stone stump", "#dccaa4", (s, rand, c) => s.at({ s: 0.8 }, () => dyed(s, STONES, c, () => stump(s, rand))));
add("Desert", "obelisk", "Obelisk", "#e3b978", (s, rand, c) => {
  put(s, 0, 0, 0, 2, 0.4, 2, shade(c, 0.8));
  put(s, 0, 0.4, 0, 1.5, 0.35, 1.5, shade(c, 0.9));
  s.at({ ry: Math.PI / 4 }, () => {
    lathe(s, [[0.75, 0.75, c], [0.5, 5.2, c]], 4);
    lathe(s, [[0.55, 5.2, GOLD], [0, 6.2, GOLD]], 4);
  });
});
add("Desert", "skull", "Cattle skull", "#f1e6cc", (s, rand, c) => {
  cut(s, [[-0.3, 0.1], [0.3, 0.1], [0.45, 0.9], [0.85, 1.7], [0.55, 2.1], [-0.55, 2.1], [-0.85, 1.7], [-0.45, 0.9]], 0.6, c, shade(c, 0.75), [0, 1.2]);
  for (const k of [-1, 1]) {
    s.pole([k * 0.55, 1.85, 0], [k * 1.55, 2.05, 0], 0.22, shade(c, 0.9), 0.15, 6);
    s.pole([k * 1.55, 2.05, 0], [k * 1.95, 2.9, -0.2], 0.15, "#c9b08a", 0.01, 6);
    orb(s, k * 0.38, 1.45, -0.28, 0.2, "#4a3c34", 8);
    orb(s, k * 0.12, 0.45, -0.3, 0.08, "#4a3c34", 6);
  }
});
add("Desert", "tumbleweed", "Tumbleweed", "#c49a5c", (s, rand, c) => {
  for (let i = 0; i < 11; i++) {
    s.at({ y: 1, rx: rand() * 3.14, ry: rand() * 3.14 }, () => hoop(s, 0.65 + rand() * 0.35, 0.045, 0, i % 2 ? c : shade(c, 0.75), { n: 11, m: 3 }));
  }
});
add("Desert", "dune", "Sand dune", "#f0c678", (s, rand, c) => {
  const crest = [[-4, 0, 0.6], [-2.2, 1.1, -0.1], [0, 1.8, -0.4], [2.1, 1.2, 0], [4, 0, 0.7]];
  for (let i = 0; i + 1 < crest.length; i++) {
    const a = crest[i], b = crest[i + 1], foot = (p, k) => [p[0], 0, p[2] + k * (0.5 + p[1])];
    s.quad(foot(a, 1.1), foot(b, 1.1), b, a, c);
    s.quad(foot(b, -0.9), foot(a, -0.9), a, b, shade(c, 0.78));
  }
});

/* Music */

add("Music", "piano-key", "White key", "#ffffff", (s, rand, c) => {
  put(s, 0, 0, 0, 1.5, 0.55, 6, c);
  put(s, 0, 0.1, -3.03, 1.4, 0.3, 0.06, shade(c, 0.6));
});
add("Music", "black-key", "Black key", "#2f2d36", (s, rand, c) => {
  s.prism([[-0.5, -1.9], [0.5, -1.9], [0.5, 1.9], [-0.5, 1.9]], 0, 0.9, { cap: light(c, 0.2), high: c, low: shade(c, 0.6), grow: 0.82 });
});
add("Music", "keyboard", "Piano keys", "#ffffff", (s, rand, c) => {
  put(s, 0, 0, 0, 7.3, 0.3, 3.6, "#4a3a40");
  for (let i = 0; i < 7; i++) put(s, -3 + i, 0.3, -0.1, 0.92, 0.35, 3.2, c);
  for (const i of [0, 1, 3, 4, 5]) put(s, -2.5 + i, 0.65, 0.55, 0.58, 0.35, 1.9, "#2f2d36");
  put(s, 0, 0.3, 1.75, 7.3, 0.6, 0.3, "#4a3a40");
});
add("Music", "piano", "Grand piano", "#36303c", (s, rand, c) => {
  const body = [[-1.7, -1.3], [1.7, -1.3], [1.7, 0.2], [1.2, 1.2], [0.2, 1.7], [-0.3, 2.6], [-1.7, 2.6]];
  s.prism(body, 1.2, 2, { cap: light(c, 0.15), high: c, low: shade(c, 0.7) });
  for (const [x, z] of [[-1.4, -0.9], [1.4, -0.9], [-1.1, 2.2]]) s.pole([x, 0, z], [x, 1.2, z], 0.1, c, 0.18, 6);
  put(s, 0, 1.5, -1.6, 3.2, 0.2, 0.65, WHITE);
  for (let i = 0; i < 10; i++) if (i % 7 !== 2) put(s, -1.35 + i * 0.3, 1.7, -1.48, 0.16, 0.08, 0.4, DARK);
  // The lid held open
  const lid = body.map(([x, z]) => [x, 2.05 + (1.7 - x) * 0.5, z]);
  for (let i = 1; i < lid.length - 1; i++) tri(s, lid[0], lid[i + 1], lid[i], light(c, 0.25));
  s.pole([-0.9, 2, 0.6], [-0.9, 3.3, 0.6], 0.05, GOLD, 0.05, 4);
});
add("Music", "hammer", "Piano hammer", "#f4f1e8", (s, rand, c) => {
  s.pole([0, 0, 0], [0, 3, 0], 0.18, "#e8cfa4", 0.18, 6);
  put(s, 0, 0, 0, 0.8, 0.5, 0.8, "#b98a5c");
  cut(s, [[1.7, 3.3], [1.45, 3.9], [0.6, 4.25], [-0.6, 4.1], [-0.6, 2.9], [0.6, 2.75], [1.45, 2.95]], 0.9, c, shade(c, 0.85), [0.3, 3.5]);
  put(s, -0.45, 3.3, 0, 1.6, 0.4, 0.96, WOOD);
});
// The round part of a note
const head = (s, x, y, c) => {
  const outline = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * TAU, u = Math.cos(a) * 0.72, v = Math.sin(a) * 0.5;
    return [x + u * 0.92 - v * 0.38, y + u * 0.38 + v * 0.92];
  });
  cut(s, outline, 0.6, c, shade(c, 0.75), [x, y]);
};
add("Music", "note", "Music note", "#7a5cf0", (s, rand, c) => {
  head(s, -0.35, 0.6, c);
  put(s, 0.22, 0.6, 0, 0.22, 2.8, 0.3, c);
  cut(s, [[0.3, 2.4], [1.15, 1.7], [1.05, 2.5], [0.3, 3.4]], 0.3, c, shade(c, 0.75), [0.7, 2.5]);
}, glow);
add("Music", "double-note", "Joined notes", "#ff5f9a", (s, rand, c) => {
  head(s, -1.15, 0.6, c);
  head(s, 0.85, 0.9, c);
  put(s, -0.56, 0.6, 0, 0.22, 2.5, 0.3, c);
  put(s, 1.44, 0.9, 0, 0.22, 2.5, 0.3, c);
  cut(s, [[-0.67, 2.65], [1.55, 2.95], [1.55, 3.5], [-0.67, 3.2]], 0.34, c, shade(c, 0.75), [0.45, 3.1]);
}, glow);
add("Music", "drum", "Drum", "#e2453c", (s, rand, c) => {
  lathe(s, [[1.35, 0.15, c], [1.35, 1.6, c]], 16);
  for (const y of [0.05, 1.55]) lathe(s, [[1.45, y, STEEL], [1.45, y + 0.2, light(STEEL)], [1.3, y + 0.2, STEEL]], 16);
  lathe(s, [[1.32, 1.72, WHITE], [0, 1.74, WHITE]], 16);
  const p = (i, y) => [Math.cos((i / 16) * TAU) * 1.38, y, Math.sin((i / 16) * TAU) * 1.38];
  for (let i = 0; i < 16; i += 2) s.pole(p(i, 0.2), p(i + 1, 1.55), 0.045, GOLD, 0.045, 3).pole(p(i + 1, 1.55), p(i + 2, 0.2), 0.045, GOLD, 0.045, 3);
  for (const k of [-1, 1]) {
    s.pole([k * -0.7, 1.82, 0.5], [k * 0.7, 2, -0.6], 0.07, "#e8cfa4", 0.07, 5);
    orb(s, k * 0.7, 2.02, -0.6, 0.14, "#e8cfa4", 6);
  }
});
add("Music", "cymbal", "Cymbal", "#f0c244", (s, rand, c) => {
  for (let i = 0; i < 3; i++) s.pole([Math.cos((i / 3) * TAU) * 0.9, 0, Math.sin((i / 3) * TAU) * 0.9], [0, 0.7, 0], 0.07, STEEL, 0.07, 4);
  s.pole([0, 0.6, 0], [0, 2.7, 0], 0.07, STEEL, 0.07, 5);
  s.at({ y: 2.6, rx: -0.22 }, () => {
    lathe(s, [[1.5, -0.05, shade(c, 0.8)], [1.1, 0.08, c], [0.75, 0.13, light(c, 0.25)], [0.45, 0.18, c], [0.3, 0.38, c], [0, 0.42, light(c, 0.3)]], 18);
    lathe(s, [[0, -0.07, shade(c, 0.7)], [1.5, -0.05, shade(c, 0.7)]], 18);
  });
});
add("Music", "speaker", "Loudspeaker", "#4a4458", (s, rand, c) => {
  put(s, 0, 0, 0, 2, 3.2, 1.5, c);
  for (const [y, r] of [[0.95, 0.7], [2.35, 0.45]]) {
    s.pole([0, y, -0.74], [0, y, -0.83], r, "#c9ced6", r, 14);
    s.pole([0, y, -0.83], [0, y, -0.86], r * 0.78, "#2a2733", r * 0.78, 14);
    s.pole([0, y, -0.86], [0, y, -0.95], r * 0.3, "#8a8f9c", r * 0.16, 10);
  }
});
add("Music", "guitar", "Guitar", "#e07a3a", (s, rand, c) => {
  const body = [[0, 0.1], [0.75, 0.3], [1.05, 0.95], [0.6, 1.6], [0.75, 2.1], [0.4, 2.55], [-0.4, 2.55], [-0.75, 2.1], [-0.6, 1.6], [-1.05, 0.95], [-0.75, 0.3]];
  cut(s, body, 0.55, c, shade(c, 0.65), [0, 1.3]);
  s.pole([0, 1.55, -0.29], [0, 1.55, -0.31], 0.33, "#3a2a2a", 0.33, 14);
  put(s, 0, 0.7, -0.3, 0.7, 0.14, 0.08, "#4a3028");
  put(s, 0, 2.5, -0.1, 0.3, 1.9, 0.2, "#6a4434");
  put(s, 0, 4.35, -0.1, 0.55, 0.65, 0.2, c);
  for (const x of [-0.08, 0, 0.08]) put(s, x, 0.75, -0.33, 0.022, 3.6, 0.022, WHITE);
  for (const k of [-1, 1]) for (const y of [4.5, 4.75]) orb(s, k * 0.36, y, -0.1, 0.09, STEEL, 5);
});
add("Music", "trumpet", "Trumpet", "#f2c440", (s, rand, c) => {
  const y = 1.5;
  s.pole([-1.9, y, 0], [1, y, 0], 0.13, c, 0.13, 8);
  s.pole([1, y, 0], [1.6, y, 0], 0.13, c, 0.35, 10);
  s.pole([1.6, y, 0], [2.1, y, 0], 0.35, light(c, 0.2), 0.9, 14);
  s.pole([2.1, y, 0], [2.12, y, 0], 0.72, shade(c, 0.45), 0.72, 14);
  s.pole([-2.15, y, 0], [-1.9, y, 0], 0.24, light(c), 0.13, 8);
  for (const x of [-1.1, 0.6]) s.pole([x, y, 0], [x, y - 0.65, 0], 0.1, c, 0.1, 6);
  s.pole([-1.15, y - 0.65, 0], [0.65, y - 0.65, 0], 0.11, c, 0.11, 8);
  for (const x of [-0.55, -0.15, 0.25]) {
    s.pole([x, y - 0.65, 0], [x, y + 0.45, 0], 0.15, shade(c, 0.9), 0.15, 8);
    s.pole([x, y + 0.45, 0], [x, y + 0.75, 0], 0.05, STEEL, 0.05, 5);
    orb(s, x, y + 0.78, 0, 0.11, WHITE, 6);
  }
  put(s, -0.2, 0, 0, 1, 0.25, 0.7, "#5a4a52");
  s.pole([-0.2, 0.2, 0], [-0.2, 0.9, 0], 0.08, "#5a4a52", 0.08, 5);
});

/* Sky */

add("Sky", "cloud", "Cloud", "#ffffff", (s, rand, c) => s.at({ y: 1.3, s: 2 }, () => puff(s, rand, c, mixed(c, "#a9a4d8", 0.4))));
add("Sky", "hot-air-balloon", "Hot air balloon", "#ff6c43", (s, rand, c) => {
  put(s, 0, 0, 0, 1.3, 0.9, 1.3, WOOD);
  put(s, 0, 0.9, 0, 1.45, 0.16, 1.45, shade(WOOD, 0.7));
  for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) s.pole([x, 1, z], [x * 1.6, 2.7, z * 1.6], 0.04, DARK, 0.04, 3);
  const rows = [[0.9, 2.5], [2.2, 3.8], [2.75, 5.2], [2.4, 6.6], [1.4, 7.5], [0, 7.8]];
  const n = 12, at = ([r, y], i) => [Math.cos((i / n) * TAU) * r, y, -Math.sin((i / n) * TAU) * r];
  for (let k = 0; k + 1 < rows.length; k++) {
    for (let i = 0; i < n; i++) s.quad(at(rows[k], i), at(rows[k], i + 1), at(rows[k + 1], i + 1), at(rows[k + 1], i), i % 2 ? c : light(c, 0.75));
  }
  lathe(s, [[0.9, 2.3, shade(c, 0.6)], [0.9, 2.5, shade(c, 0.6)]], 12);
});
add("Sky", "balloon", "Balloon", "#ff6c43", (s, rand, c) => balloon(s, rand, c, 2.2));
add("Sky", "airship", "Airship", "#96887a", (s, rand, c) => s.at({ s: 0.4 }, () => dyed(s, ["#96887a", "#665448"], c, () => airship(s, rand))));
add("Sky", "island", "Floating island", "#a8d86a", (s, rand, c) => {
  island(s, rand, 6.5, 4.2, c);
  s.at({ x: 0.8, z: 0.6 }, () => pine(s, 3, shade(c, 0.6)));
  s.at({ x: -1.4, y: 0.3, z: -0.4 }, () => s.rock(rand, 1.2, 0.8, 1, "#aab2b4", { low: "#77817f" }));
});
add("Sky", "moon", "Moon", "#ffe9a8", (s, rand, c) => {
  const n = 16, d = 0.35, p = (i, k) => {
    const a = Math.PI * 0.5 + (i / n) * Math.PI;
    return [Math.cos(a) * 2 * k + 0.6, 2 + Math.sin(a) * 2];
  };
  for (let i = 0; i < n; i++) {
    const o = p(i, 1), O = p(i + 1, 1), q = p(i, 0.38), Q = p(i + 1, 0.38);
    s.quad([...o, -d], [...q, -d], [...Q, -d], [...O, -d], c).quad([...O, d], [...Q, d], [...q, d], [...o, d], c);
    s.quad([...o, -d], [...O, -d], [...O, d], [...o, d], shade(c, 0.8));
    s.quad([...Q, -d], [...q, -d], [...q, d], [...Q, d], shade(c, 0.8));
  }
}, glow);
add("Sky", "star", "Star", "#ffd83a", (s, rand, c) => cut(s, starShape(2, 0.9, 5, 2), 0.7, c, shade(c, 0.75), [0, 2]), glow);
add("Sky", "sparkle", "Sparkle", "#fff2b0", (s, rand, c) => {
  cut(s, starShape(1.5, 0.3, 4, 1.5), 0.24, c, c, [0, 1.5]);
  s.at({ ry: Math.PI / 2 }, () => cut(s, starShape(1.5, 0.3, 4, 1.5), 0.24, light(c), light(c), [0, 1.5]));
}, glow);
add("Sky", "planet", "Ringed planet", "#e8915a", (s, rand, c) => {
  const rows = Array.from({ length: 11 }, (_, i) => {
    const t = (i / 10) * Math.PI - Math.PI / 2;
    return [i % 10 ? Math.cos(t) * 1.7 : 0, 2.2 + Math.sin(t) * 1.7, i % 3 ? c : light(c, 0.4)];
  });
  lathe(s, rows, 16);
  s.at({ y: 2.2, rx: -0.35, rz: 0.2 }, () => {
    const n = 28, p = (i, r) => [Math.cos((i / n) * TAU) * r, 0, -Math.sin((i / n) * TAU) * r];
    for (let i = 0; i < n; i++) {
      sheet(s, p(i, 2.2), p(i, 2.7), p(i + 1, 2.7), p(i + 1, 2.2), "#f4dca0");
      sheet(s, p(i, 2.8), p(i, 3.1), p(i + 1, 3.1), p(i + 1, 2.8), "#c9a8e0");
    }
  });
});
add("Sky", "sun", "Sun", "#ffc233", (s, rand, c) => s.at({ y: 2.6 }, () => {
  s.pole([0, 0, -0.35], [0, 0, 0.35], 1.4, shade(c, 0.85), 1.4, 20);
  s.pole([0, 0, -0.35], [0, 0, -0.45], 1.15, light(c, 0.35), 1.15, 20);
  for (let i = 0; i < 10; i++) s.at({ rz: (i / 10) * TAU }, () => cut(s, [[-0.32, 1.65], [0.32, 1.65], [0, 2.6]], 0.3, c, shade(c, 0.8), [0, 1.9]));
}), glow);
add("Sky", "kite", "Kite", "#ff5f6e", (s, rand, c) => {
  const top = [0.2, 6.2, 0], left = [-1.2, 4.7, 0], right = [1.5, 4.5, 0], low = [-0.1, 2.9, 0], mid = [0.1, 4.6, -0.2];
  tri(s, top, left, mid, c);
  tri(s, top, mid, right, light(c, 0.55));
  tri(s, mid, left, low, light(c, 0.55));
  tri(s, mid, low, right, c);
  s.pole(low, [-0.9, 0, 0.3], 0.035, WHITE, 0.035, 3);
  for (let i = 1; i < 5; i++) {
    const x = -0.1 + Math.sin(i * 1.7) * 0.5, y = 2.9 - i * 0.5;
    for (const k of [-1, 1]) tri(s, [x, y, 0], [x + k * 0.42, y + 0.22, 0], [x + k * 0.42, y - 0.22, 0], i % 2 ? c : "#ffd27a");
  }
  put(s, -0.9, 0, 0.3, 0.3, 0.25, 0.3, WOOD);
});
add("Sky", "bird", "Bird", "#fdf6ee", (s, rand, c) => {
  s.at({ y: 1, rz: -Math.PI / 2 }, () => lathe(s, [[0, -0.8, c], [0.3, -0.3, c], [0.36, 0.3, c], [0.22, 0.65, c], [0, 0.8, c]], 8));
  orb(s, 0.75, 1.2, 0, 0.3, c, 8);
  s.pole([0.95, 1.2, 0], [1.35, 1.12, 0], 0.11, "#ff9f3a", 0.01, 5);
  tri(s, [-0.6, 1, 0], [-1.3, 1.2, 0.4], [-1.3, 1.2, -0.4], shade(c, 0.85));
  for (const k of [-1, 1]) {
    tri(s, [0.35, 1.2, k * 0.25], [-0.45, 1.2, k * 0.25], [-0.2, 2, k * 1.3], c);
    tri(s, [0.35, 1.2, k * 0.25], [-0.2, 2, k * 1.3], [-0.35, 1.9, k * 2.1], shade(c, 0.75));
    orb(s, 0.9, 1.3, k * 0.23, 0.07, DARK, 5);
  }
});

/* Signs and lights */

add("Signs and lights", "arrow-sign", "Arrow sign", "#2f8f6a", (s, rand, c) => {
  for (const x of [-0.8, 0.8]) s.pole([x, 0, 0.1], [x, 1.9, 0.1], 0.11, STEEL, 0.11, 6);
  put(s, 0, 1.6, 0, 3.4, 1.8, 0.18, c);
  s.at({ y: 2.5, z: -0.12 }, () => cut(s, [[-1.2, -0.22], [0.3, -0.22], [0.3, -0.62], [1.25, 0], [0.3, 0.62], [0.3, 0.22], [-1.2, 0.22]], 0.08, WHITE, WHITE, [0.3, 0]));
});
add("Signs and lights", "signpost", "Signpost", "#c98a56", (s, rand, c) => {
  s.pole([0, 0, 0], [0, 3.6, 0], 0.16, "#7a5440", 0.14, 6);
  for (const [y, ry, k] of [[2.9, 0, 1], [2.15, -0.5, -1], [1.4, 0.3, 1]]) {
    s.at({ y, ry }, () => {
      const board = [[-0.2, -0.3], [1.35, -0.3], [1.75, 0], [1.35, 0.3], [-0.2, 0.3]].map(([x, v]) => [x * k, v]);
      if (k < 0) board.reverse();
      cut(s, board, 0.42, k < 0 ? light(c, 0.25) : c, shade(c, 0.7), [k * 0.6, 0]);
      put(s, k * 0.65, -0.05, -0.23, 0.9, 0.1, 0.04, "#6a4434");
    });
  }
});
add("Signs and lights", "flag", "Flag", "#e2453c", (s, rand, c) => {
  s.pole([0, 0, 0], [0, 4.4, 0], 0.09, STEEL, 0.07, 6);
  orb(s, 0, 4.48, 0, 0.16, GOLD, 8);
  const at = (i, k) => [0.08 + i * 0.5, 4.3 - k * (1.5 - i * 0.09) - i * 0.06, Math.sin(i * 1.3) * 0.25];
  for (let i = 0; i < 5; i++) sheet(s, at(i, 0), at(i, 1), at(i + 1, 1), at(i + 1, 0), i % 2 ? shade(c, 0.85) : c);
});
add("Signs and lights", "banner", "Banner", "#7a5cf0", (s, rand, c) => {
  s.pole([0, 0, 0], [0, 4.6, 0], 0.1, "#4a4458", 0.08, 6);
  s.pole([0, 4.4, 0], [1.6, 4.4, 0], 0.07, "#4a4458", 0.07, 5);
  orb(s, 0, 4.7, 0, 0.16, GOLD, 8);
  cut(s, [[0.2, 1.6], [0.85, 2.1], [1.5, 1.6], [1.5, 4.35], [0.2, 4.35]], 0.07, c, c, [0.85, 3]);
  cut(s, starShape(0.45, 0.2, 5, 3.3).map(([x, y]) => [x + 0.85, y]), 0.18, GOLD, GOLD, [0.85, 3.3]);
});
add("Signs and lights", "lamp-post", "Lamp post", "#ffdf8a", (s, rand, c) => {
  lathe(s, [[0.45, 0, DARK], [0.3, 0.35, DARK], [0.11, 0.55, DARK], [0.09, 3.9, DARK]], 8);
  lathe(s, [[0.22, 3.85, DARK], [0.35, 4, DARK]], 8);
  lathe(s, [[0.35, 4, c], [0.52, 4.75, light(c, 0.4)]], 8);
  lathe(s, [[0.72, 4.75, DARK], [0, 5.25, DARK]], 8);
}, glow);
add("Signs and lights", "lantern", "Paper lantern", "#ff5f4a", (s, rand, c) => {
  s.pole([0, 0, 0], [0, 3.7, 0], 0.08, "#4a3440", 0.07, 5);
  s.pole([0, 3.6, 0], [1, 3.6, 0], 0.06, "#4a3440", 0.06, 4);
  s.pole([1, 3.6, 0], [1, 3.2, 0], 0.025, "#4a3440", 0.025, 3);
  lathe(s, [[0.3, 1.8, GOLD], [0.34, 2, GOLD], [0.66, 2.25, c], [0.75, 2.6, light(c, 0.3)], [0.66, 2.95, c], [0.34, 3.2, c], [0.3, 3.3, GOLD], [0, 3.32, GOLD]], 12, 1, 0);
  s.pole([1, 1.8, 0], [1, 1.35, 0], 0.07, GOLD, 0.11, 5);
}, glow);
add("Signs and lights", "torch", "Torch", "#ff8a2a", (s, rand, c) => {
  lathe(s, [[0.35, 0, "#5a4a52"], [0.15, 0.25, "#5a4a52"], [0.13, 1.9, "#7a5440"], [0.42, 2.35, "#5a4a52"], [0, 2.3, DARK]], 8);
  lathe(s, [[0.3, 2.35, c], [0.45, 2.75, c], [0.15, 3.4, light(c, 0.2)], [0, 3.75, light(c, 0.3)]], 7);
  lathe(s, [[0.2, 2.6, "#ffe14a"], [0.25, 2.9, "#ffe14a"], [0, 3.35, "#fff2a0"]], 5, 0, -0.3);
}, glow);
add("Signs and lights", "campfire", "Campfire", "#ff8a2a", (s, rand, c) => {
  for (let i = 0; i < 9; i++) s.at({ x: Math.cos((i / 9) * TAU) * 1.2, y: 0.18, z: Math.sin((i / 9) * TAU) * 1.2, ry: i }, () => s.rock(rand, 0.6, 0.45, 0.55, "#77737c", { low: "#4a4650", detail: 0 }));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    s.pole([Math.cos(a) * 1, 0.15, Math.sin(a) * 1], [-Math.cos(a) * 0.2, 0.9, -Math.sin(a) * 0.2], 0.16, "#6a4434", 0.13, 5);
  }
  for (const [x, z, h, w] of [[0, 0, 2.3, 0.6], [0.4, -0.2, 1.4, 0.36], [-0.42, 0.1, 1.6, 0.38], [0.05, 0.4, 1.2, 0.3]]) {
    lathe(s, [[w * 0.6, 0.35, c], [w, 0.8, c], [0, h, "#ffd23a"]], 6, x, z);
  }
  lathe(s, [[0.2, 0.6, "#ffe14a"], [0.28, 0.9, "#ffe14a"], [0, 1.5, "#fff2a0"]], 5, 0, -0.5);
}, glow);
add("Signs and lights", "light-ball", "Light orb", "#8fe8ff", (s, rand, c) => {
  lathe(s, [[0.6, 0, DARK], [0.35, 0.35, DARK], [0.14, 0.45, DARK], [0.14, 1, DARK]], 10);
  orb(s, 0, 1.8, 0, 0.85, c, 14, shade(c, 0.85));
}, glow);
add("Signs and lights", "light-cube", "Light cube", "#ff6fd0", (s, rand, c) => {
  put(s, 0, 0.12, 0, 1.3, 1.3, 1.3, c);
  for (const x of [-0.68, 0.68]) for (const z of [-0.68, 0.68]) put(s, x, 0.05, z, 0.14, 1.44, 0.14, DARK);
  for (const y of [0, 1.42]) {
    for (const k of [-0.68, 0.68]) {
      put(s, 0, y, k, 1.5, 0.14, 0.14, DARK);
      put(s, k, y, 0, 0.14, 0.14, 1.22, DARK);
    }
  }
}, glow);
add("Signs and lights", "neon-ring", "Neon ring", "#4ae8ff", (s, rand, c) => {
  hoop(s, 2.2, 0.16, 2.55, c, { n: 32, m: 6 });
  hoop(s, 1.75, 0.09, 2.55, light(c, 0.5), { n: 28, m: 5 });
  put(s, 0, 0, 0, 1.4, 0.25, 0.7, DARK);
}, glow);
add("Signs and lights", "neon-bar", "Neon bar", "#ff4fc8", (s, rand, c) => {
  put(s, 0, 0, 0, 0.8, 0.25, 0.8, DARK);
  s.pole([0, 0.2, 0], [0, 4, 0], 0.2, c, 0.2, 8);
  orb(s, 0, 4, 0, 0.2, light(c, 0.4), 8);
}, glow);
add("Signs and lights", "neon-arrow", "Neon arrow", "#b6ff4a", (s, rand, c) => {
  const p = [[-2, 1.35], [0.3, 1.35], [0.3, 0.5], [2, 1.9], [0.3, 3.3], [0.3, 2.45], [-2, 2.45]];
  p.forEach(([x, y], i) => {
    const [X, Y] = p[(i + 1) % p.length];
    s.pole([x, y, 0], [X, Y, 0], 0.16, c, 0.16, 6);
    orb(s, x, y, 0, 0.17, c, 6);
  });
  put(s, -0.8, 0, 0, 0.2, 1.3, 0.2, DARK);
}, glow);
add("Signs and lights", "horns", "Horn speakers", "#d5742a", (s, rand, c) => dyed(s, ["#d5742a", "#8a4a1c"], c, () => horns(s, 3.6)));
add("Signs and lights", "string-lights", "String lights", "#ffd27a", (s, rand, c) => {
  for (const x of [-3, 3]) s.pole([x, 0, 0], [x, 3.4, 0], 0.1, "#4a3440", 0.07, 5);
  const at = (k) => [-3 + 6 * k, 3.35 - 3.6 * k * (1 - k), 0];
  for (let i = 0; i < 10; i++) s.pole(at(i / 10), at((i + 1) / 10), 0.03, DARK, 0.03, 3);
  for (let i = 1; i < 10; i++) {
    const [x, y] = at(i / 10);
    orb(s, x, y - 0.24, 0, 0.19, i % 2 ? c : light(c, 0.55), 7);
  }
}, glow);

/* Geometry */

const cache = new Map();
const KEEP = 400; // colours a player tries are dropped, oldest first
const sizes = new Map();

// A kind's mesh data in a colour, or null if there is no such kind.
export function geometryOf(kind, colour) {
  if (!Object.hasOwn(THINGS, kind)) return null;
  const thing = THINGS[kind];
  const tone = colour ?? thing.colour;
  const key = `${kind}|${tone}`;
  if (cache.has(key)) return cache.get(key);
  // The same shape whatever the colour
  let seed = 7;
  for (const c of kind) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  const s = new Sculpt();
  thing.draw(s, mulberry32(seed), tone);
  // Its foot goes on the ground.
  let low = Infinity;
  for (let i = 1; i < s.pos.length; i += 3) low = Math.min(low, s.pos[i]);
  for (let i = 1; i < s.pos.length; i += 3) s.pos[i] -= low;
  if (thing.both) {
    const n = s.pos.length;
    for (let i = 0; i < n; i += 9) {
      for (const k of [0, 6, 3]) {
        s.pos.push(s.pos[i + k], s.pos[i + k + 1], s.pos[i + k + 2]);
        s.col.push(s.col[i + k], s.col[i + k + 1], s.col[i + k + 2]);
      }
    }
  }
  const geo = s.geometry();
  geo.computeBoundingBox();
  cache.set(key, geo);
  if (cache.size > KEEP) {
    const [old, dropped] = cache.entries().next().value;
    cache.delete(old);
    dropped.dispose();
  }
  return geo;
}

export function sizeOf(kind) {
  if (!sizes.has(kind)) {
    const geo = geometryOf(kind);
    if (!geo) return null;
    const { min, max } = geo.boundingBox;
    sizes.set(kind, { min: [min.x, min.y, min.z], max: [max.x, max.y, max.z] });
  }
  return sizes.get(kind);
}
