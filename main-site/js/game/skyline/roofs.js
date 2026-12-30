// The rooftops: water tanks, gardens, washing and pigeons, with the city far below.

import { mulberry32 } from "../level.js";
import { block, glaze, within } from "./blocks.js";
import { back, clamp01, color, ease, heading, R, set, sunk, thump } from "./kit.js";
import { DROP, GROW } from "./live.js";

const BASE = -34;
const WALLS = ["#d98a6c", "#e8b98a", "#c97468", "#efd5ae", "#9db0bb", "#d6a07a"];
const ROOFS = ["#8fa4ad", "#b9736a", "#c7a37e", "#7f93a6", "#a9b9a5"];

export function roofs(kit) {
  const { world, level, rand, pick, any, beside, part, loose, move, many, model, shower, twin, tiles, free, hides, height, split, flat, solidTop, square, facing, claim, plots, later } = kit;
  const FROM = 88, TO = 160;

  // Blocks of flats around the path, lower than it
  // Windows are flat on their walls, so they go in a mesh of their own that casts no shadow
  const lane = (blocks, show) => { const panes = []; part(show[0], show[1], (s) => {
    for (const c of blocks) {
      const near = c.far < 8;
      const y = height(c.beat);
      let top = y - (near ? pick(3.9, 5) : pick(3, 9));
      if (!near && rand() < 0.3) top = y + pick(-1, 3);
      const wide = Math.sqrt(c.size) / 2;
      while (top > y - 4 && hides(c.x, c.z, wide, top + 1.5, c.beat - 10, c.beat + 10)) top -= 1.5;
      const wall = any(WALLS), roof = any(ROOFS);
      // It rises out of the city just ahead, then glides gently up and down
      // Once well behind the line it sinks back into the city
      const rise = { arrive: Math.floor((c.beat - 11 + (c.x > c.z ? 0.5 : 0)) * 2) / 2, deep: top - BASE + 6, leave: c.beat + 9, sink: top - BASE + 6, hub: [c.x, top, c.z], glide: (near ? 1 : pick(1.6, 2.8)) * (rand() < 0.5 ? 1 : -1) };
      // Halfway down its glide
      solidTop(c.poly, top + 0.05 - Math.min(Math.abs(rise.glide) * 0.35, 1) / 2, rise.arrive + 3, rise.leave);
      s.live(rise, () => {
      block(s, c.poly, BASE, top, wall, roof);
      const light = mulberry32(Math.floor(rand() * 1e9));
      panes.push((w) => w.live(rise, () => glaze(w, c.poly, top, near ? 5 : 4, "#5d7590", { lit: "#ffe9b0", rand: light })));
      // Something on the roof
      const inside = (x, z, r) => [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => within(c.poly, x + a, z + b));
      const x = c.x, z = c.z, room = top < y - 2.6;
      if (inside(x, z, 1.3)) {
      const kind = rand();
      if (kind < 0.24) {
        // A water tank on legs
        const tall = hides(x, z, 1.3, top + 3.6, c.beat - 8, c.beat + 8) ? 0.45 : 1.1;
        if (top + tall + 2.3 < y - 0.3 || (c.far > 9 && !hides(x, z, 1.3, top + tall + 2.4, c.beat - 8, c.beat + 8))) {
          solidTop(square(x, z, 2.2), top + tall + 1.6, rise.arrive + 3, rise.leave, top + tall);
          s.live(rise, () => {
          for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) s.pole([x + a, top, z + b], [x + a * 0.8, top + tall, z + b * 0.8], 0.09, "#5a4a52", 0.09, 4);
          s.pole([x, top + tall, z], [x, top + tall + 1.6, z], 1.15, "#b98258", 1.1, 10);
          for (const h of [0.3, 1.2]) s.pole([x, top + tall + h, z], [x, top + tall + h + 0.12, z], 1.2, "#5a4a52", 1.2, 10);
          s.pole([x, top + tall + 1.6, z], [x, top + tall + 2.3, z], 1.25, "#7a8c94", 0.05, 10);
          });
        }
      } else if (kind < 0.5 && room) {
        // A garden in boxes
        for (let i = 0; i < 5; i++) {
          const gx = x + pick(-1.6, 1.6), gz = z + pick(-1.6, 1.6);
          if (!inside(gx, gz, 0.6)) continue;
          s.at({ x: gx, z: gz, y: top }, () => s.box(1.1, 0.35, 0.7, "#7a5248", "#b0765a", "#b0765a", true));
          for (let k = -1; k <= 1; k++) s.at({ x: gx + k * 0.32, y: top + 0.55, z: gz }, () => s.rock(rand, 0.5, pick(0.4, 0.8), 0.5, any(["#4fa46a", "#72bd62", "#3f8f7a"]), { detail: 0 }));
          if (rand() < 0.5) s.at({ x: gx + pick(-0.3, 0.3), y: top + 0.95, z: gz }, () => s.rock(rand, 0.25, 0.25, 0.25, any(["#ff8a9a", "#ffd45e", "#ffffff"]), { detail: 0 }));
        }
      } else if (kind < 0.7) {
        for (let i = -1; i <= 1; i++) {
          if (!inside(x + i * 1.1, z, 0.6)) continue;
          s.at({ x: x + i * 1.1, z, y: top + 0.45, rx: -0.45 }, () => s.box(0.95, 0.08, 1.5, "#2f4f80", "#c8d4da", "#c8d4da"));
          s.pole([x + i * 1.1, top, z + 0.3], [x + i * 1.1, top + 0.55, z + 0.3], 0.05, "#c8d4da", 0.05, 3);
        }
      } else {
        for (let i = 0; i < 3; i++) {
          const gx = x + pick(-1.4, 1.4), gz = z + pick(-1.4, 1.4);
          if (!inside(gx, gz, 0.6)) continue;
          s.at({ x: gx, z: gz, y: top }, () => s.box(0.9, 0.55, 0.8, "#dfe4e2", "#b6c0c2", "#9aa6aa", true));
          s.pole([gx, top + 0.55, gz], [gx, top + 0.62, gz], 0.28, "#5a6a72", 0.28, 8);
        }
        if (c.far > 8 && rand() < 0.5 && !hides(x, z, 0.3, top + 4, c.beat - 8, c.beat + 8)) {
          s.pole([x, top, z], [x, top + 3.6, z], 0.07, "#4a4a5a", 0.03, 4);
          for (const h of [2.4, 3, 3.5]) s.pole([x - 0.55, top + h, z + 0.3], [x + 0.55, top + h, z - 0.3], 0.025, "#4a4a5a", 0.025, 3);
        }
      }
      }
      });
    }
  });
  part(show[0], show[1], (s) => panes.forEach((draw) => draw(s)), { shadow: false });
  };
  // One plan for all of them, streets between, drawn a stretch at a time
  later(() => {
    const blocks = split(92, 162, { size: 10.5, reach: 31, gap: 2.8 });
    for (const [a, b] of [[92, 110], [110, 128], [128, 144], [144, 162]]) lane(blocks.filter((c) => c.beat >= a && c.beat < b), [a - 11.5, b + 12]);
  });

  // The path's own walls
  const skirt = (from, to, show) => part(show[0], show[1], (s) => {
    for (const t of tiles(from, to)) {
      const w = t.x1 - t.x0, d = t.z1 - t.z0, x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2;
      const low = t.top - 7;
      // The wall comes up first, and the path rolls over onto it
      const up = { arrive: t.beat - 8, deep: t.top - BASE + 2, hub: [x, low, z] };
      s.live(up, () => {
        s.at({ x, z, y: low }, () => s.box(w - 0.1, 6.5, d - 0.1, "#efd5ae", "#c9705a", "#8f4f4c", true));
        s.at({ x, z, y: low - 12 }, () => s.box(Math.min(w, 2), 12, Math.min(d, 2), "#8f4f4c", "#8f4f4c", "#6c4650", true));
      });
      if (t.beat < 97) s.live(up, () => s.at({ x, z, y: t.top - 0.78 }, () => s.box(w + 0.14, 0.26, d + 0.14, "#fff0d6", "#f2d9b8", "#f2d9b8", true)));
    }
  });
  for (const [a, b] of [[90, 110], [110, 128], [128, 144], [144, 160]]) skirt(a, b, [a - 10, b + 26]);

  // The cranes that swing the wrecking balls stand clear of everything
  const BALLS = [[140, 1, 1.1], [156.75, -1, 2.3]].map(([at, side, low]) => {
    const seg = level.segments.findLast((q) => q.beat <= at + 0.75), across = seg.dir === 0 ? [0, 1] : [1, 0], p = kit.spot(at + 0.75);
    plots.push(square(p.x + across[0] * side * 14, p.z + across[1] * side * 14, 2));
    return [at, side, low];
  });

  // Signboards flipping over tile by tile, a new picture each bar. One is pixel art, and says 67.
  const SHOW = [["#ff6b5e", "#ffd45e"], ["#2fb8b0", "#fff4e0"], ["#8e6cf0", "#ffb0c8"], ["#ff9a3c", "#3f86b8"]];
  const PIXELS = [["#2a2350", "#ffd45e"], ["#d8433f", "#fff4e0"], ["#1f7f8a", "#fff4e0"], ["#5a3fb8", "#7ff0c8"]];
  const SIXTY_SEVEN = [".........", ".###.###.", ".#.....#.", ".###...#.", ".#.#...#.", ".###...#.", "........."];
  const plain = { cols: 5, rows: 3, step: 1.12, tones: SHOW, on: (c, r) => Math.abs(c - 2) + r === 1 || (c === 2 && r === 2) };
  // Columns count from the right on screen, rows from the bottom
  const pixels = { cols: 9, rows: 7, step: 0.74, tones: PIXELS, on: (c, r) => SIXTY_SEVEN[6 - r][8 - c] === "#" };
  const boards = [];
  part(70, TO + 16, (s) => {
    for (let b = 102, n = 0; b < 158; b += 8, n++) {
      const kind = n === 1 ? pixels : plain, wide = kind.cols * kind.step + 0.3, tall = kind.rows * kind.step + 0.6;
      let p = null, y = 0;
      for (const [off, down] of [[8, 0], [10, 0], [12, 0], [9, 1.5], [11, 1.5], [14, 0], [13, 1.5], [15, 3]]) {
        const q = beside(b + 1, (n % 2 ? -1 : 1) * off, 1);
        y = height(b) - 0.6 - down;
        if (free(q.x, q.z, 3) && !hides(q.x, q.z, wide / 2, y + tall, b - 8, b + 5) && claim(facing(q.x, q.z, wide, 1.2), 0.8)) { p = q; break; }
      }
      if (!p) continue;
      const at = Math.max(70.2, b - 22), deep = y - BASE + 5, leg = wide * 0.35;
      s.live({ arrive: at, deep, hub: [p.x, y, p.z] }, () => {
        for (const u of [-leg, leg]) s.pole([p.x + u * R, BASE, p.z - u * R], [p.x + u * R, y, p.z - u * R], 0.16, "#5a4a5e", 0.16, 5);
      });
      boards.push({ ...p, y, b, at, deep, kind });
    }
  });
  const flip = many(70, TO + 16, (s) => s.box(0.946, 0.946, 0.125, "#ffffff"), boards.reduce((n, p) => n + p.kind.cols * p.kind.rows, 0), { mat: flat });
  move(70, TO + 16, (b) => {
    let n = 0;
    for (const p of boards) {
      const { cols, rows, step, tones, on } = p.kind;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const turn = b / 4 - (c + r) * (0.42 / (cols + rows - 2)), k = world.calm ? 0 : ease(turn - Math.floor(turn), 0, 0.18);
          const which = (world.calm ? 0 : Math.floor(turn) + (k > 0.5 ? 1 : 0)) & 3;
          const u = (c - (cols - 1) / 2) * step, size = b > p.at ? step : 0;
          flip.setColorAt(n, color(tones[which][on(c, r) ? 1 : 0]));
          set(flip, n++, p.x + u * R, p.y - sunk(b, p.at, p.deep) + r * step + 0.6, p.z - u * R, Math.PI / 4, size, size, size, k * Math.PI);
        }
      }
    }
    flip.instanceMatrix.needsUpdate = true;
    if (flip.instanceColor) flip.instanceColor.needsUpdate = true;
  });

  // Pigeons on chimney stacks, up and away as the line comes near
  const flocks = [];
  part(60, TO + 16, (s) => {
    for (let b = 98, n = 0; b < 158; b += 4.3, n++) {
      let p = null;
      const side = n % 2 ? 1 : -1;
      for (const off of [4.6, 5.6, 6.6, 7.6]) {
        const q = beside(b, side * off, 0.5);
        if (free(q.x, q.z, 1.7) && claim(square(q.x, q.z, 2.5), 0.8)) { p = q; break; }
      }
      if (!p) continue;
      const y = height(b) - 1.3;
      if (hides(p.x, p.z, 1.2, y + 0.7, b - 6, b + 4)) continue;
      const at = Math.max(60.2, b - 22), deep = y - BASE + 2;
      s.live({ arrive: at, deep, hub: [p.x, y, p.z] }, () => {
        s.at({ x: p.x, z: p.z, y: y - 7 }, () => s.box(2.2, 6.8, 2.2, "#c9705a", "#b05e54", "#7d4650", true));
        s.at({ x: p.x, z: p.z, y: BASE }, () => s.box(1, y - 7 - BASE, 1, "#7d4650", "#7d4650", "#6c4650", true));
        s.at({ x: p.x, z: p.z, y: y - 0.2 }, () => s.box(2.5, 0.2, 2.5, "#e8c9a8", "#d9b496", "#d9b496", true));
      });
      solidTop(square(p.x, p.z, 2.5), y, at + 3, TO + 16);
      flocks.push({ x: p.x, y, z: p.z, b, side, at, deep });
    }
  });
  const birds = flocks.flatMap((f) => Array.from({ length: 8 }, (_, i) => ({
    f, x: ((i % 4) - 1.5) * 0.55 + pick(-0.15, 0.15), z: (Math.floor(i / 4) - 1) * 0.55 + pick(-0.15, 0.15),
    turn: pick(0, 6.28), k: rand(), away: pick(0.9, 2), on: pick(-0.3, 0.7), up: pick(1.2, 3), speed: pick(9, 14),
  })));
  const body = many(60, TO + 16, (s) => {
    s.at({ y: 0.22 }, () => s.rock(() => 0.3, 0.55, 0.34, 0.3, "#9aa3bb", { low: "#6d7390", detail: 0 }));
    s.at({ x: 0.25, y: 0.42 }, () => s.rock(() => 0.3, 0.22, 0.22, 0.2, "#6f6a92", { detail: 0 }));
    s.pole([0.34, 0.42, 0], [0.46, 0.39, 0], 0.035, "#f2b05a", 0.005, 3);
    s.tri([-0.2, 0.24, -0.09], [-0.46, 0.28, 0], [-0.2, 0.24, 0.09], "#59607a");
    for (const z of [-0.07, 0.07]) s.pole([0, 0, z], [0, 0.12, z], 0.022, "#d86a5a", 0.022, 3);
  }, birds.length, { mat: flat });
  const wings = many(60, TO + 16, (s) => {
    const p = [[-0.18, 0, 0], [0.16, 0, 0], [0.02, 0, 0.62], [-0.2, 0, 0.55]];
    s.quad(...p, "#dfe3ee").quad(...[...p].reverse(), "#8f95ad");
  }, birds.length * 2, { mat: flat });
  move(60, TO + 16, (b) => {
    birds.forEach((d, i) => {
      // Beats since the line startled it
      const t = Math.max(0, b - (d.f.b - 4 + d.k * 0.8));
      const sec = t * level.spb;
      if (t > 14 || b <= d.f.at) {
        set(body, i, 0, -99, 0, 0, 0);
        set(wings, i * 2, 0, -99, 0, 0, 0);
        set(wings, i * 2 + 1, 0, -99, 0, 0, 0);
        return;
      }
      // Off to their own side, away from the path
      const out = sec * d.speed;
      const dx = (d.on + d.f.side * d.away) * R, dz = (d.on - d.f.side * d.away) * R;
      const x = d.f.x + d.x + dx * out, z = d.f.z + d.z + dz * out;
      const y = d.f.y - sunk(b, d.f.at, d.f.deep) + (t ? Math.min(1, sec * 3) * d.up * Math.min(sec, 1.4) : Math.max(0, thump(b + d.k * 2, 2) - 0.7) * 0.5);
      const ry = t ? -Math.atan2(dz, dx) : d.turn + Math.floor((b + d.k * 4) / 4) * 1.3;
      set(body, i, x, y, z, ry, 1);
      const flap = t ? Math.sin(sec * 24 + d.k * 6) * 0.9 : 1.45;
      const open = t ? 1 : 0.3;
      set(wings, i * 2, x, y + 0.3, z, ry, 1, 1, open, -flap * (t ? 1 : 0.2));
      set(wings, i * 2 + 1, x, y + 0.3, z, ry, 1, 1, -open, flap * (t ? 1 : 0.2));
    });
    body.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
  });

  // Vents turning on the near roofs, and steam on the beat
  const fans = [];
  part(60, TO + 16, (s) => {
    for (let b = 100; b < 158; b += 6.1) {
      const p = beside(b, (Math.round(b) % 2 ? 1 : -1) * 7, -1.5);
      const y = height(b) - 2.3;
      if (!free(p.x, p.z, 1.4) || hides(p.x, p.z, 1, y + 1, b - 5, b + 5) || !claim(square(p.x, p.z, 2), 0.8)) continue;
      const at = Math.max(60.2, b - 22), deep = y - BASE + 2;
      s.live({ arrive: at, deep, hub: [p.x, y, p.z] }, () => {
        s.pole([p.x, y - 8, p.z], [p.x, y, p.z], 0.75, "#9fb0b8", 0.75, 10);
        s.pole([p.x, y, p.z], [p.x, y + 0.25, p.z], 0.95, "#c9d6da", 0.95, 10);
      });
      fans.push({ x: p.x, y: y + 0.45, z: p.z, b, at, deep });
    }
  });
  const blades = many(60, TO + 16, (s) => {
    for (let i = 0; i < 4; i++) s.at({ ry: (i * Math.PI) / 2 }, () => s.at({ x: 0.42, rx: 0.4 }, () => s.box(0.75, 0.05, 0.3, "#4f6470")));
    s.pole([0, -0.2, 0], [0, 0.2, 0], 0.16, "#3a4a58", 0.16, 6);
  }, fans.length, { mat: flat });
  const steam = many(60, TO + 16, (s) => s.rock(() => 0.2, 1, 1, 1, "#ffffff", { detail: 0 }), fans.length * 3, {
    mat: kit.basic({ color: "#ffffff", transparent: true, opacity: 0.5, depthWrite: false }),
  });
  move(60, TO + 16, (b, t) => {
    fans.forEach((f, i) => {
      const low = sunk(b, f.at, f.deep), size = b > f.at ? 1 : 0;
      set(blades, i, f.x, f.y - low, f.z, t * 5 + i, size);
      for (let k = 0; k < 3; k++) {
        const u = ((((b + i) / 4 + k / 3) % 1) + 1) % 1;
        set(steam, i * 3 + k, f.x - u * 0.8, f.y - low + 0.3 + u * 2.6, f.z + u * 0.8, k, (clamp01(u * 5) * (1 - u) * 1.5 + 0.01) * size);
      }
    });
    blades.instanceMatrix.needsUpdate = steam.instanceMatrix.needsUpdate = true;
  });

  // A wrecking ball swings through the gap while the line is in the air over it
  for (const [at, side, low] of BALLS) {
    const hit = at + 0.75, seg = level.segments.findLast((q) => q.beat <= hit);
    const along = seg.dir === 0 ? [1, 0] : [0, 1], across = [along[1], along[0]];
    const p = kit.spot(hit), LONG = 21, y = height(at - 0.1) - low + LONG;
    // Let down from the sky well ahead, and lifted away again once the ball has gone
    const deep = -90;
    const swing = loose(at - 16, at + 6, p.x, y, p.z, (s) => {
      s.pole([0, 0, 0], [0, -LONG, 0], 0.07, "#2e2a3a", 0.07, 4);
      s.at({ y: -LONG }, () => s.rock(() => 0.1, 3, 3, 3, "#4a4560", { low: "#25222f" }));
    }, { mat: kit.solid });
    // The crane holding it
    const ox = across[0] * side * 14, oz = across[1] * side * 14;
    part(at - 16, at + 6, (s) => {
      s.live({ arrive: at - 15.8, deep, leave: at + 2, sink: -90, hub: [p.x + ox, y, p.z + oz] }, () => {
      for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.pole([p.x + ox + a * 0.7, BASE, p.z + oz + c * 0.7], [p.x + ox, y + 1.6, p.z + oz], 0.2, "#ffb81f", 0.14, 4);
      s.pole([p.x + ox * 1.3, y + 1, p.z + oz * 1.3], [p.x, y + 0.3, p.z], 0.28, "#ffb81f", 0.2, 4);
      });
    });
    move(at - 16, at + 6, (b) => {
      // Lowest, and in the gap, on the beat in the middle of the jump
      const a = world.calm ? side * 0.5 : side * -0.5 * Math.sin(((clamp01((b - hit + 4) / 8) - 0.5) * Math.PI));
      swing.rotation.set(across[1] * -a, 0, across[0] * a);
      // Then the cable pays out and it drops away
      swing.position.y = y - sunk(b, at - 15.8, deep) - (world.calm ? 0 : Math.max(0, b - hit - 0.1) ** 2 * 12);
      swing.visible = b > at - 15.8;
    });
  }

  // Planes threading the roofs under the line
  for (const [at, side] of [[112, 1], [132, -1]]) {
    const mid = beside(at + 2.5, 0, 0), y = height(at + 2) - 2.4;
    const plane = model(at - 10, at + 10, "plane", 0, -99, 0, 0, 1.3, false);
    move(at - 10, at + 10, (b) => {
      const u = (b - at - 0.5) * 7 * side;
      plane.visible = !world.calm;
      plane.position.set(mid.x + u * R, y + Math.sin(u * 0.12) * 0.6, mid.z - u * R);
      // Nose first (it's at the model's -x end), with a barrel roll on the way past
      plane.rotation.set(ease(b, at - 2, at + 2) * Math.PI * 2 * side, heading(-side, side), 0, "YXZ");
    });
    const trail = many(at - 10, at + 10, (s) => s.rock(() => 0.2, 1, 1, 1, "#ffffff", { detail: 0 }), 24, { mat: kit.basic({ color: "#fff2e4", transparent: true, opacity: 0.75, depthWrite: false }) });
    move(at - 10, at + 10, (b) => {
      let n = 0;
      for (let j = 0; j < 24; j++) {
        const u = (b - at - 0.5) * 7 * side - side * (2.5 + j * 1.3);
        if (world.calm) continue;
        set(trail, n++, mid.x + u * R, y + Math.sin(u * 0.12) * 0.6, mid.z - u * R, j, 1 - j / 26);
      }
      trail.count = n;
      trail.instanceMatrix.needsUpdate = true;
    });
  }

  // The streets a long way down, with their cars, for everything this high
  const lines = [];
  const END = 280;
  later(() => part(58, END, (s) => {
    const a = kit.spot(80), c = kit.spot(270);
    for (let x = a.x - 110; x < c.x + 120; x += 34) {
      s.at({ x, z: (a.z + c.z) / 2, y: BASE + 0.05 }, () => s.box(5, 0.05, c.z - a.z + 230, "#41586e"));
      lines.push({ x, z: null, from: a.z - 80, to: c.z + 100 });
    }
    for (let z = a.z - 110; z < c.z + 120; z += 34) {
      s.at({ x: (a.x + c.x) / 2, z, y: BASE + 0.08 }, () => s.box(c.x - a.x + 230, 0.05, 5, "#41586e"));
      lines.push({ x: null, z, from: a.x - 80, to: c.x + 100 });
    }
    // Low roofs and parks between them
    for (let x = a.x - 93; x < c.x + 100; x += 34) {
      for (let z = a.z - 93; z < c.z + 100; z += 34) {
        for (let i = 0; i < 9; i++) {
          const gx = x + pick(-10, 10), gz = z + pick(-10, 10), tall = pick(1.5, 8), park = rand() < 0.18, w = park ? 9 : pick(4, 9), d = park ? 9 : pick(4, 9);
          if (!free(gx, gz, 8) || !claim(square(gx, gz, w, d), 1.5)) continue;
          if (park) s.at({ x: gx, z: gz, y: BASE }, () => s.box(9, 0.3, 9, "#6fb07e", "#569a70", "#569a70", true));
          else s.at({ x: gx, z: gz, y: BASE }, () => s.box(w, tall, d, any(["#c9b8b0", "#b9c4cc", "#d9bfa8", "#a9b4c4"]), "#7f8ea4", "#63748c", true));
        }
      }
    }
  }, { shadow: false }));
  const CARS = 150;
  const cars = many(58, END, (s) => {
    s.at({ y: 0.5 }, () => s.box(2.6, 0.8, 1.3, "#ffffff", "#dddddd"));
    s.at({ x: -0.2, y: 1.1 }, () => s.box(1.3, 0.5, 1.2, "#b8c4d0", "#6a7890"));
  }, CARS, { mat: flat });
  const paint = ["#e2584a", "#ffd45e", "#ffffff", "#3f86b8", "#49a67c"].map((c) => color(c));
  const traffic = Array.from({ length: CARS }, (_, i) => ({ k: rand(), lane: rand(), speed: pick(4, 10), side: i % 2 ? 1 : -1 }));
  traffic.forEach((c, i) => cars.setColorAt(i, paint[i % paint.length]));
  move(58, END, (b, t) => {
    const f = kit.world.focus;
    // Only the roads near the line have traffic drawn
    const nearX = lines.filter((l) => l.z === null && Math.abs(l.x - f.x - 20) < 75), nearZ = lines.filter((l) => l.x === null && Math.abs(l.z - f.z - 20) < 75);
    traffic.forEach((c, i) => {
      const along = i % 4 < 2;
      const list = along ? nearX : nearZ;
      const line = list[Math.floor(c.lane * list.length)];
      if (!line) return set(cars, i, 0, -99, 0, 0, 0);
      const span = 160, mid = (along ? f.z : f.x) + 20;
      const at = mid + ((((c.k * span + t * c.speed * c.side - mid) % span) + span) % span) - span / 2;
      if (along) set(cars, i, line.x + c.side * 1.2, BASE + 0.1, at, c.side > 0 ? -Math.PI / 2 : Math.PI / 2, 1);
      else set(cars, i, at, BASE + 0.13, line.z + c.side * 1.2, c.side > 0 ? 0 : Math.PI, 1);
    });
    cars.instanceMatrix.needsUpdate = true;
  });
}
