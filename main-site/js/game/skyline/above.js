// Into the cloud and out over it: tower tops in a sea of cloud, airships, kites and planes.

import { Color } from "../../../vendor/three.min.js";
import { mulberry32 } from "../level.js";
import { painted, shade } from "../sculpt.js";
import { puff } from "./blocks.js";
import { back, clamp01, ease, flown, heading, R, set, sunk, swing } from "./kit.js";

const SEA = 14;
// Where the level once ended. What was built to it stays as it was; the night is in night.js.
const OLD = 358;
const STONE = ["#c98d9c", "#b87f9a", "#d29a98"];
const GOLD = "#ffc648", DOME = ["#d96c6c", "#4f9a9c", "#8a5c9c", "#e89a4f"];
const KITES = ["#e2453c", "#ffd23a", "#2f9ca8", "#8a4fb0", "#ff8a5c"];

export function above(kit) {
  const { world, level, rand, pick, any, beside, part, loose, move, many, model, shower, twin, tiles, free, hides, height, spot, flat, claim, square } = kit;
  const END = level.beats + 30;
  const soft = kit.world.haze.add(painted({ emissive: "#4c3452" }));
  kit.owned.push(soft);
  // The cloud turns blue as night falls
  const blue = new Color("#8894e6"), glowDay = new Color("#4c3452"), glowNight = new Color("#161c4a");
  move(-99, END, (b) => {
    const night = ease(b, 396, 448);
    soft.color.setRGB(1, 1, 1).lerp(blue, night);
    soft.emissive.copy(glowDay).lerp(glowNight, night);
  });
  const tints = new Map();
  const tint = (c) => tints.get(c) ?? tints.set(c, new Color(c)).get(c);

  // A tapering white tower under the path, down into the cloud
  const column = (s, t, foot, stone, band, from) => {
    const w = t.x1 - t.x0, d = t.z1 - t.z0, x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2;
    // Under path that drops from the sky, the tower still comes up out of the cloud to meet it
    const how = twin(t);
    if (how.amt < 0) how.amt = -how.amt;
    s.live({ arrive: Math.max(from + 0.2, t.beat - 30), deep: t.top - (foot < 0 ? foot - 2 : 8), hub: [x, foot, z] }, () => s.live(how, () => {
    s.at({ x, z, y: t.top - 0.78 }, () => s.box(w + 0.14, 0.26, d + 0.14, band, band, band, true));
    s.at({ x, z, y: t.top - 3.2 }, () => s.box(w - 0.1, 2.7, d - 0.1, stone, stone, shade(stone, 0.8), true));
    s.at({ x, z, y: t.top - 3.5 }, () => s.box(w + 0.1, 0.3, d + 0.1, band, band, band, true));
    const nx = Math.min(w, 2.4), nz = Math.min(d, 2.4);
    s.at({ x, z, y: foot }, () => s.box(nx, t.top - 3.5 - foot, nz, shade(stone, 0.9), shade(stone, 0.86), shade(stone, 0.6), true));
    }));
  };
  part(228, 306, (s) => { for (const t of tiles(256, 288)) column(s, t, -34, "#e8e4f2", "#ffffff", 228); });
  part(254, 350, (s) => { for (const t of tiles(288, 320)) column(s, t, 4, "#9a5f8a", GOLD, 254); });
  part(286, 402, (s) => { for (const t of tiles(320, 352)) column(s, t, 4, "#8a5084", GOLD, 286); });
  part(312, 418, (s) => { for (const t of tiles(352, 384)) column(s, t, 4, "#8a5084", GOLD, 312); });
  for (let from = 384; from < level.pyramid.beat; from += 32) {
    part(from - 40, from + 62, (s) => { for (const t of tiles(from, from + 32)) column(s, t, 4, from < 416 ? "#77488a" : "#4a3f7a", GOLD, from - 40); });
  }

  // Cloud all round the way up
  const rising = [];
  for (let b = 254; b < 290; b += 0.75) {
    for (const side of [-1, 1]) {
      const thick = ease(b, 262, 282);
      const p = beside(b + pick(-1, 1), side * pick(8, 30 - thick * 12), pick(-4, 4));
      const s = pick(1.6, 3.6);
      const y = height(b) + pick(-11, -3) + thick * pick(0, 4);
      if (free(p.x, p.z, s * 1.2) && !hides(p.x, p.z, s, y + s * 0.7, b - 6, b + 6)) rising.push({ x: p.x, y, z: p.z, s, k: rand() * 6, b, side });
    }
  }
  const climb = many(228, 308, (s) => {
    s.rock(rand, 2, 1.3, 2, "#ffffff", { low: "#c9c2e4", rough: 0.16 });
    s.at({ x: 0.7, z: 0.25 }, () => s.rock(rand, 1.3, 0.95, 1.3, "#ffffff", { low: "#c9c2e4", rough: 0.18, detail: 0 }));
  }, rising.length, { mat: soft });
  // White in the mist, and as pink as the rest before the sea of cloud comes up
  const white = new Color("#ffffff"), pink = new Color("#ffc9c4"), now = new Color();
  let blush = -1;
  rising.forEach((c, i) => climb.setColorAt(i, white));
  move(228, 308, (b, t) => {
    const k = ease(b, 256.5, 262.5);
    if (k !== blush) {
      blush = k;
      now.copy(white).lerp(pink, k);
      rising.forEach((c, i) => climb.setColorAt(i, now));
      climb.instanceColor.needsUpdate = true;
    }
    rising.forEach((c, i) => {
      // Crowding the way, then swept apart as the line comes through
      const open = world.calm ? 1 : back(clamp01((b - c.b + 6) / 2.5));
      const off = c.side * (open * 9 - 6);
      const k = c.s * ease(b, 228.2 + (i % 8) * 0.4, 231.2 + (i % 8) * 0.4);
      set(climb, i, c.x + off * R + Math.sin(t * 0.3 + c.k) * 0.8, c.y - 40 * ease(b, 299, 306) + swing(b, 8, c.k / 6.28) * 0.6 + (1 - clamp01(open)) * 2, c.z - off * R - Math.sin(t * 0.3 + c.k) * 0.8, c.k + off * 0.2, k, k * 0.8, k);
    });
    climb.instanceMatrix.needsUpdate = true;
  });

  // The sea of cloud, rolling slowly
  const sea = [];
  // (the old end lay six beats past its last corner, on the slant: x + z ran further there)
  const a = spot(276), z = spot(OLD - 6), past = 6 * level.upb;
  for (let d = (a.x + a.z) * R - 30; d < (z.x + z.z) * R + past + 190; d += 10) {
    for (let c = -110; c <= 110; c += 10) {
      // Placed along the whole zigzag, ahead and across
      const u = d + pick(-3, 3), v = c + pick(-3, 3);
      sea.push({ x: (u + v) * R, z: (u - v) * R, u, v, s: pick(5, 7.6), k: rand() * 6.28, y: SEA + pick(-1.6, 0.6) + (Math.abs(v) > 40 ? pick(-0.5, 2.5) : 0) });
    }
  }
  // And on under the evening and the night
  const more = mulberry32(level.def.seed + 977), span = (lo, hi) => lo + more() * (hi - lo);
  const far = spot(level.beats);
  for (let d = sea.at(-1).u + 10; d < (far.x + far.z) * R + 200; d += 10) {
    for (let c = -110; c <= 110; c += 10) {
      const u = d + span(-3, 3), v = c + span(-3, 3);
      sea.push({ x: (u + v) * R, z: (u - v) * R, u, v, s: span(5, 7.6), k: more() * 6.28, y: SEA + span(-1.6, 0.6) + (Math.abs(v) > 40 ? span(-0.5, 2.5) : 0) });
    }
  }
  const NEAR = 220;
  const waves = many(262, END, (s) => {
    s.rock(() => 0.4, 2.15, 1.35, 2.15, "#ffd9d4", { low: "#b97aa6", rough: 0.08 });
    s.at({ x: 0.75, z: 0.2 }, () => s.rock(() => 0.4, 1.2, 0.95, 1.2, "#ffd9d4", { low: "#b97aa6", rough: 0.1, detail: 0 }));
  }, NEAR, { mat: soft });
  let from = -1;
  move(262, END, (b) => {
    // It lies low while the line climbs, then fills out below it
    const rise = -7 * (1 - ease(b, 272, 290));
    const f = kit.world.focus, here = (f.x + f.z) * R;
    // Those around the line, plus a slow swell
    if (from < 0 || sea[from]?.u < here - 46) from = Math.max(0, sea.findIndex((c) => c.u > here - 38));
    else if (from > 0 && sea[from - 1].u > here - 30) from = 0;
    let n = 0;
    for (let i = from; i < sea.length && n < NEAR; i++) {
      const c = sea[i];
      if (Math.abs(c.v) > 92 && c.u < here + 30) continue;
      // A long slow swell, neighbours a little out of step
      const lift = swing(b, 10, c.u * 0.022 + c.k * 0.04) * 0.8;
      const well = 45 * (1 - ease(b, 262 + (i % 9) * 0.3, 265 + (i % 9) * 0.3)), in_ = clamp01((here + 56 - c.u) / 16);
      const size = c.s * in_;
      set(waves, n++, c.x, c.y + lift + rise - well - (1 - in_) * 5, c.z, c.k, size, size * 0.42, size);
    }
    for (; n < NEAR; n++) set(waves, n, 0, -99, 0, 0, 0);
    waves.instanceMatrix.needsUpdate = true;
  });
  const under = loose(268, END, 0, SEA - 3, 0, (s) => s.quad([-260, 0, -260], [-260, 0, 260], [260, 0, 260], [260, 0, -260], "#cf8aa8"), { shadow: false, mat: soft });
  move(268, END, (b) => { under.position.set(kit.world.focus.x, SEA - 2 - 7 * (1 - ease(b, 272, 290)) - 55 * (1 - ease(b, 268, 276)), kit.world.focus.z); });

  // Other towers standing up out of the cloud
  const flags = [];
  const crowns = (from, to, show) => part(show[0], show[1], (s) => {
    for (let b = from; b < to; b += 4.4) {
      for (const side of [-1, 1]) {
        const p = beside(b + (side > 0 ? 2.2 : 0), side * pick(12, 34), pick(-3, 3));
        const w = pick(2.6, 5);
        if (!free(p.x, p.z, w + 2) || !claim(square(p.x, p.z, w + 0.6), 2)) continue;
        let top = SEA + pick(3, 13);
        while (top > SEA + 1 && hides(p.x, p.z, w / 2 + 0.5, top + 5, b - 9, b + 9)) top -= 1.5;
        if (top <= SEA + 1) continue;
        const stone = any(STONE), roof = any(DOME);
        const rise = { arrive: Math.floor((b - 12 + (side > 0 ? 0.5 : 0)) * 2) / 2, deep: b < 292 ? top - SEA + 44 : top - SEA + 12, hub: [p.x, top, p.z] };
        s.live(rise, () => {
        s.at({ x: p.x, z: p.z, y: 4 }, () => s.box(w, top - 4, w, stone, stone, shade(stone, 0.7), true));
        s.at({ x: p.x, z: p.z, y: top }, () => s.box(w + 0.6, 0.4, w + 0.6, GOLD, GOLD, GOLD, true));
        for (let y = top - 1.8; y > SEA - 1; y -= 2) {
          for (const u of [-w / 4, w / 4]) {
            s.quad([p.x + u + 0.35, y, p.z - w / 2 - 0.02], [p.x + u - 0.35, y, p.z - w / 2 - 0.02], [p.x + u - 0.35, y + 0.9, p.z - w / 2 - 0.02], [p.x + u + 0.35, y + 0.9, p.z - w / 2 - 0.02], "#7a5a86");
            s.quad([p.x - w / 2 - 0.02, y, p.z + u - 0.35], [p.x - w / 2 - 0.02, y, p.z + u + 0.35], [p.x - w / 2 - 0.02, y + 0.9, p.z + u + 0.35], [p.x - w / 2 - 0.02, y + 0.9, p.z + u - 0.35], "#66487a");
          }
        }
        const kind = rand();
        if (kind < 0.4) {
          // A dome
          for (let i = 0; i < 4; i++) {
            const at = (k) => [(w / 2) * Math.cos((k / 4) * 1.45), top + 0.4 + (w / 2) * Math.sin((k / 4) * 1.45)];
            const [r0, y0] = at(i), [r1, y1] = at(i + 1);
            s.pole([p.x, y0, p.z], [p.x, y1, p.z], r0, roof, r1, 10);
          }
          s.pole([p.x, top + 0.4 + w / 2 - 0.1, p.z], [p.x, top + 1.8 + w / 2, p.z], 0.1, GOLD, 0.02, 5);
        } else if (kind < 0.75) {
          s.pole([p.x, top + 0.4, p.z], [p.x, top + 0.4 + w * 0.9, p.z], w * 0.62, roof, 0.05, 4);
        } else {
          s.at({ x: p.x, z: p.z, y: top + 0.4 }, () => s.box(w * 0.6, 1.4, w * 0.6, stone, stone, stone, true));
          s.pole([p.x, top + 1.8, p.z], [p.x, top + 4.4, p.z], 0.07, "#6a4a66", 0.04, 4);
          flags.push({ x: p.x, y: top + 4.2, z: p.z, colour: any(KITES), k: rand(), b: rise.arrive + 1 });
        }
        });
      }
    }
  });
  crowns(280, 320, [250, 340]);
  crowns(320, OLD + 22, [288, 402]);
  const banners = many(250, 402, (s) => {
    s.tri([0, 0, 0], [1.9, -0.35, 0], [0, -0.8, 0], "#ffffff").tri([1.9, -0.35, 0], [0, 0, 0], [0, -0.8, 0], "#eeeeee");
  }, flags.length, { mat: flat });
  flags.forEach((f, i) => banners.setColorAt(i, tint(f.colour)));
  move(250, 402, (b, t) => {
    flags.forEach((f, i) => set(banners, i, f.x, f.y, f.z, -0.4 + Math.sin(t * 2.2 + f.k * 6) * 0.3, world.calm || b > f.b + 2 ? 1 : 0, 1, 1));
    banners.instanceMatrix.needsUpdate = true;
  });

  // Airships: a striped bag, a cabin and two turning screws
  const envelope = (s, colour, band) => {
    const N = 14, M = 12;
    const at = (i, j) => {
      const u = -1 + (2 * i) / N, r = Math.sqrt(Math.max(0, 1 - u * u)) * 2.5 * (u < 0 ? 1 + u * 0.15 : 1);
      const t = (j / M) * 6.283;
      return [u * 7, Math.cos(t) * r, Math.sin(t) * r];
    };
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < M; j++) s.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), i === 3 || i === 10 ? band : j % 2 ? colour : shade(colour, 0.93));
    }
    for (const [ry, rz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const tip = [-7.6, rz * 3.4, ry * 3.4];
      s.tri([-4.4, rz * 1.6, ry * 1.6], tip, [-6.6, rz * 0.5, ry * 0.5], band).tri([-4.4, rz * 1.6, ry * 1.6], [-6.6, rz * 0.5, ry * 0.5], tip, band);
    }
    s.at({ x: 0.4, y: -3.2 }, () => s.box(4.4, 1.2, 1.5, "#fff0d6", "#c98a62", "#8a5a58"));
    for (let x = -1.2; x < 2.2; x += 0.8) s.quad([x + 0.4, -3.2, -0.77], [x, -3.2, -0.77], [x, -2.8, -0.77], [x + 0.4, -2.8, -0.77], "#5a4470");
    for (const x of [-1.2, 1.8]) for (const z of [-0.6, 0.6]) s.pole([x, -2.7, z], [x, -2.2, z * 1.4], 0.07, "#6a4a56", 0.07, 4);
  };
  const ships = [];
  for (const [b, across, up, colour, band, size, turn, show] of [
    [297, 23, 1, "#fff2dc", "#e2453c", 1.15, 0.35, [246, 330]],
    [316, -22, 3.5, "#ffd8a8", "#2f9ca8", 1, 1.25, [280, 344]],
    [338, 24, -0.5, "#f4c0c8", "#8a4fb0", 1.25, 0.6, [300, 396]],
    [362, -27, 6, "#fff2dc", "#ffb020", 1.3, 1.1, [320, 396]],
    [330, -48, 9, "#e8d4f0", "#e2453c", 1.4, 0.4, [270, 396]],
  ]) {
    const p = beside(b, across, 3), y = height(Math.min(b, OLD)) + up;
    const ship = loose(show[0], show[1], p.x, y, p.z, (s) => envelope(s, colour, band));
    ship.scale.setScalar(size);
    ship.rotation.y = -Math.PI / 4 + turn * Math.sign(across);
    const screws = [-1.1, 1.1].map((z) => {
      const screw = loose(show[0], show[1], 0, 0, 0, (s) => {
        for (const rx of [0, Math.PI / 2]) s.at({ rx }, () => s.box(0.1, 1.7, 0.2, "#6a4a56"));
      }, { shadow: false });
      ship.add(screw);
      screw.position.set(-1.9, -3.2, z);
      return screw;
    });
    const out = beside(b, across + Math.sign(across) * 140, 3);
    ships.push({ ship, screws, y, x: p.x, z: p.z, ox: out.x - p.x, oz: out.z - p.z, k: ships.length, show });
  }
  move(246, 396, (b, t) => {
    for (const s of ships) {
      if (b < s.show[0] || b > s.show[1]) continue;
      // A barrel roll as each phrase turns, one ship after another
      const spin = world.calm ? 0 : ease((((b - 304 - s.k * 2) % 16) + 16) % 16, 0, 3);
      s.ship.rotation.x = b > 303 ? spin * Math.PI * 2 : 0;
      const far = 1 - ease(b, s.show[0], s.show[0] + 10) + ease(b, s.show[1] - 8, s.show[1]);
      s.ship.position.set(s.x + s.ox * far, s.y + swing(b, 12, s.k * 0.23) * 0.8, s.z + s.oz * far);
      s.ship.rotation.z = Math.sin(t * 0.4 + s.k) * 0.02;
      s.screws.forEach((screw) => { screw.rotation.x = t * 11; });
    }
  });

  // Kites on long strings, dipping on the beat
  const kites = [];
  for (let b = 294, n = 0; b < OLD + 8; b += 5.2, n++) {
    const side = n % 2 ? 1 : -1;
    const p = beside(b, side * pick(8.5, 14), pick(-2, 2));
    const y = height(Math.min(b, OLD)) + pick(1.5, 4.5);
    if (hides(p.x, p.z, 1.6, y + 1.8, b - 6, b + 5) || !free(p.x, p.z, 2)) continue;
    kites.push({ x: p.x, y, z: p.z, colour: KITES[n % KITES.length], side, k: rand() * 6, size: pick(1, 1.5) });
  }
  const sails = many(262, 402, (s) => {
    const p = [[0, 1.5, 0], [1, 0.2, 0], [0, -1.3, 0], [-1, 0.2, 0]];
    s.tri(p[0], p[3], p[1], "#ffffff").tri(p[1], p[3], p[2], "#d8d8d8").tri(p[0], p[1], p[3], "#ffffff").tri(p[1], p[2], p[3], "#d8d8d8");
    s.pole([0, 1.5, 0], [0, -1.3, 0], 0.04, "#8a6a58", 0.04, 3).pole([-1, 0.2, 0], [1, 0.2, 0], 0.04, "#8a6a58", 0.04, 3);
  }, kites.length, { mat: flat });
  const tails = many(262, 402, (s) => {
    s.tri([-0.3, 0.14, 0], [0, 0, 0], [-0.3, -0.14, 0], "#ffffff").tri([0.3, -0.14, 0], [0, 0, 0], [0.3, 0.14, 0], "#ffffff");
    s.tri([-0.3, -0.14, 0], [0, 0, 0], [-0.3, 0.14, 0], "#ffffff").tri([0.3, 0.14, 0], [0, 0, 0], [0.3, -0.14, 0], "#ffffff");
  }, kites.length * 7, { mat: flat });
  const strings = many(262, 402, (s) => s.pole([0, 0, 0], [0, -1, 0], 0.025, "#7a4a68", 0.025, 3), kites.length);
  kites.forEach((k, i) => {
    sails.setColorAt(i, tint(k.colour));
    for (let j = 0; j < 7; j++) tails.setColorAt(i * 7 + j, tint(j % 2 ? "#ffffff" : k.colour));
  });
  move(262, 402, (b, t) => {
    kites.forEach((k, i) => {
      const dip = 0.5 + swing(b, 4, i * 0.3) * 0.5;
      const x = k.x + Math.sin(t * 0.9 + k.k) * 0.9, y = k.y + Math.sin(t * 1.3 + k.k) * 0.4 + dip * 0.7, z = k.z + Math.cos(t * 0.8 + k.k) * 0.6;
      const lean = Math.sin(t * 1.1 + k.k) * 0.25 + dip * 0.25 * k.side;
      const loop = world.calm ? 0 : ease((((b - k.k * 2) % 8) + 8) % 8, 0, 2) * Math.PI * 2;
      const out = ease(b, 262 + i * 0.4, 265 + i * 0.4);
      set(sails, i, x + Math.sin(loop) * 1.8 * k.side, y + (1 - Math.cos(loop)) * 1.8, z - Math.sin(loop) * 1.8 * k.side, -Math.PI / 4, k.size * out, k.size * out, k.size * out, -0.3, lean + loop * k.side);
      for (let j = 0; j < 7; j++) {
        const u = j + 1;
        set(tails, i * 7 + j, x + Math.sin(t * 3 - u * 0.8 + k.k) * u * 0.09 + u * 0.18 * k.side, y - 1.4 * k.size - u * 0.42, z - u * 0.14, -Math.PI / 4, 0.8 * out, 0.8 * out, 0.8 * out, 0, Math.sin(t * 3 - u + k.k) * 0.6);
      }
      // Down into the cloud
      set(strings, i, x, y - 0.4, z, 0, out, (y - SEA) * out, out);
    });
    sails.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = strings.instanceMatrix.needsUpdate = true;
  });

  // Hot air balloons far off
  const balloons = [];
  for (const [b, across, up, colour, band] of [[300, -34, 6, "#e2453c", "#ffd23a"], [322, 40, 9, "#2f9ca8", "#fff2dc"], [344, -44, 3, "#8a4fb0", "#ff8a5c"], [368, 30, 9, "#ffb020", "#e2453c"], [372, -16, 14, "#e2453c", "#fff2dc"]]) {
    const p = beside(b, across, 10), y = height(Math.min(b, OLD)) + up;
    const mesh = loose(262, 402, p.x, y, p.z, (s) => {
      const RING = [[0.25, -1], [0.75, -0.55], [1, 0.05], [0.85, 0.6], [0.45, 0.92], [0.02, 1]];
      for (let i = 0; i < RING.length - 1; i++) {
        for (let j = 0; j < 10; j++) {
          const at = (k, a) => [Math.cos((a / 10) * 6.283) * RING[k][0] * 3.4, RING[k][1] * 3.8, Math.sin((a / 10) * 6.283) * RING[k][0] * 3.4];
          s.quad(at(i, j + 1), at(i, j), at(i + 1, j), at(i + 1, j + 1), j % 2 ? colour : band);
        }
      }
      for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) s.pole([x, -5.3, z], [x * 1.8, -3.5, z * 1.8], 0.04, "#6a4a56", 0.04, 3);
      s.at({ y: -5.7 }, () => s.box(1.2, 0.8, 1.2, "#c98a62", "#a86c52", "#8a5a48"));
    }, { shadow: false });
    balloons.push({ mesh, y, k: balloons.length });
  }
  move(262, 402, (b) => {
    for (const q of balloons) {
      q.mesh.position.y = q.y + swing(b, 16, q.k * 0.27) * 1.2 - sunk(b, 262.5 + q.k * 1.5, q.y + 20, 8);
    }
  });

  // Planes crossing ahead on the phrases, leaving a trail of puffs
  const planes = [[292, 1, 7], [308, -1, 9], [324, 1, 5], [342, -1, 8]].map(([b, side, up]) => {
    const mid = beside(b + 8, 0, 10);
    return { b, side, mid, y: height(b) + up, plane: model(b - 12, b + 14, "plane", 0, -99, 0, 0, 1.5, false) };
  });
  const smoke = many(262, 372, (s) => s.rock(() => 0.3, 1, 1, 1, "#ffffff", { detail: 0 }), planes.length * 20, { mat: kit.basic({ color: "#ffc6ba", transparent: true, opacity: 0.8, depthWrite: false }) });
  move(262, 372, (b) => {
    planes.forEach((p, i) => {
      // Across the view (to the left is +x, -z), weaving a little ahead and back
      const at = (u) => {
        const ahead = Math.sin(u / 12) * 4;
        return [p.mid.x + (u + ahead) * R, p.mid.z - (u - ahead) * R];
      };
      const along = flown(b - p.b, 3.2) * p.side;
      const [x, z] = at(along), [nx, nz] = at(along + p.side * 0.5);
      p.plane.position.set(x, p.y + swing(b, 8, i * 0.3) * 0.3, z);
      // Nose first (it's at the model's -x end), the inner wing dipped in the curves
      p.plane.rotation.set(world.calm ? 0 : Math.sin(along / 12) * -0.35 * p.side, heading(x - nx, z - nz), 0, "YXZ");
      for (let j = 0; j < 20; j++) {
        const u = along - p.side * (3.5 + j * 1.5);
        const seen = b > p.b - 12 && b < p.b + 16;
        const [sx, sz] = at(u);
        set(smoke, i * 20 + j, sx, p.y - 0.3, sz, j, seen ? clamp01(1 - j / 20) * 0.75 : 0);
      }
    });
    smoke.instanceMatrix.needsUpdate = true;
  });

  // Flocks passing under the line
  const BIRDS = 24;
  const gulls = many(262, 384, (s) => {
    const p = [[-0.1, 0, 0], [0.2, 0, 0], [-0.15, 0, 0.8]];
    s.tri(...p, "#ffffff").tri(...[...p].reverse(), "#f0d8e0");
  }, BIRDS * 2, { mat: flat });
  const birds = Array.from({ length: BIRDS }, (_, i) => {
    const g = Math.floor(i / 8), lead = beside(302 + g * 17, (g % 2 ? -1 : 1) * 11, 4), k = i % 8;
    return { x: lead.x - Math.ceil(k / 2) * 0.9 - (k % 2 ? 0 : 0.3), z: lead.z - Math.ceil(k / 2) * 0.9 - (k % 2) * 0.9 + (k % 2 ? 0 : 0.9), y: height(302 + g * 17) - 3 + g, b: 302 + g * 17, k: i * 0.7 };
  });
  move(262, 384, (b, t) => {
    birds.forEach((d, i) => {
      const u = (b - d.b) * 0.8, x = d.x + u * R, z = d.z + u * R, flap = Math.sin(t * 8 + d.k) * 0.5;
      const y = d.y - sunk(b, 262.5, 40, 6);
      set(gulls, i * 2, x, y, z, -Math.PI / 4, 1, 1, 1, -flap);
      set(gulls, i * 2 + 1, x, y, z, -Math.PI / 4, 1, 1, -1, flap);
    });
    gulls.instanceMatrix.needsUpdate = true;
  });

  // Great whales leaping out of the cloud beside the way
  const breaches = [[292, 1], [304, -1], [320, 1], [336, -1]].map(([at, side]) => {
    let p = beside(at + 7, side * 17, 0);
    for (const far of [15, 18, 21, 25]) {
      p = beside(at + 7, side * far, 0);
      if (free(p.x, p.z, 7)) break;
    }
    return { at, side, x: p.x, z: p.z };
  });
  for (const w of breaches) {
    const whale = loose(w.at - 6, w.at + 8, w.x, -99, w.z, (s) => {
      s.rock(() => 0.2, 11, 4.6, 4.4, "#7f8fd0", { low: "#f4e4f0" });
      s.at({ x: -6, y: 0.4 }, () => s.rock(() => 0.2, 5, 2, 2, "#7f8fd0", { low: "#e8d4ea" }));
      for (const z of [-1, 1]) {
        s.tri([-7.8, 0.5, 0], [-10.6, 0.9, z * 3.2], [-9.6, 0.5, 0], "#6676b8").tri([-9.6, 0.5, 0], [-10.6, 0.9, z * 3.2], [-7.8, 0.5, 0], "#6676b8");
        s.tri([1.6, -1, z * 1.9], [-0.8, -2.2, z * 4.6], [-0.4, -1.1, z * 1.8], "#6676b8").tri([-0.4, -1.1, z * 1.8], [-0.8, -2.2, z * 4.6], [1.6, -1, z * 1.9], "#6676b8");
        s.at({ x: 3.6, y: 0.4, z: z * 1.75 }, () => s.rock(() => 0, 0.55, 0.55, 0.4, "#2a2448", { detail: 0 }));
      }
    }, { shadow: false, mat: flat });
    whale.rotation.order = "YXZ";
    whale.scale.setScalar(1.3);
    move(w.at - 6, w.at + 8, (b) => {
      // Up out of the sea on the beat, over in an arc and back under
      const u = (b - w.at + 1) / 8;
      whale.visible = !world.calm && u > 0 && u < 1;
      whale.position.set(w.x + (u - 0.5) * 13 * R, SEA - 14 + Math.sin(u * Math.PI) * 21, w.z - (u - 0.5) * 13 * R);
      whale.rotation.set((u - 0.5) * 0.9 * w.side, Math.PI / 4, Math.cos(u * Math.PI) * 0.95);
    });
  }
  shower(286, 348, {
    events: breaches.flatMap((w) => [{ ...w, at: w.at - 0.6, off: -5.5 }, { ...w, at: w.at + 5.6, off: 5.5 }]), n: 22, life: 3.4, live: 4, mat: soft,
    draw: (s) => s.rock(() => 0.3, 1, 1, 1, "#ffe4e0", { low: "#d8a8c4", detail: 0 }),
    put(ev, j, t, o) {
      const u = t / 3.4, a = (j / 22) * 6.283, out = 1 + (j % 3) + u * 4;
      o.x = ev.x + ev.off * R + Math.cos(a) * out;
      o.z = ev.z - ev.off * R + Math.sin(a) * out;
      o.y = SEA + Math.sin(u * Math.PI) * (2 + (j % 4) * 1.3);
      o.sx = o.sy = o.sz = (1 - u) * (1.2 + (j % 3) * 0.5);
    },
  });

  // The sun going down behind it all
  const sun = loose(286, 396, 0, 0, 0, (s) => {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * 6.283, c = ((i + 1) / 40) * 6.283;
      s.tri([0, 0, 0], [Math.cos(c) * 13, Math.sin(c) * 13, 0], [Math.cos(a) * 13, Math.sin(a) * 13, 0], "#ffffff");
    }
  }, { shadow: false, mat: kit.basic({ color: "#fff0b8", fog: false }) });
  sun.userData.beam = { colour: [1, 0.93, 0.7] };
  move(286, 396, (b) => {
    const f = kit.world.focus;
    sun.position.set(f.x + 150 * R - 26 * R, f.y - 24 - 30 * ease(b, 356, 392), f.z + 150 * R + 26 * R);
    sun.rotation.y = -Math.PI * 0.75;
  });

  // The highest roof, under the pyramid
  const { x: px, y: py, z: pz } = level.pyramid;
  part(430, END, (s) => {
    const square = (from, to, y, h, colour, side) => {
      const poly = [[px - from, pz - from], [px + to, pz - from], [px + to, pz + to], [px - from, pz + to]];
      s.prism(poly, y - h, y, { cap: colour, high: side, low: shade(side, 0.7) });
    };
    square(-0.2, 31, py - 0.55, 0.5, GOLD, GOLD);
    square(-1, 30, py - 1.05, 3, "#f4d9c0", "#efc6b0");
    square(-3, 28, py - 4.05, 3, "#efc6b0", "#e2a8a0");
    square(-6, 25, py - 7.05, 40, "#e2b4bc", "#c98ca0");
    for (const [a, b] of [[30, 1], [1, 30], [30, 30]]) {
      s.pole([px + a, py - 0.6, pz + b], [px + a, py + 7, pz + b], 0.16, GOLD, 0.1, 5);
      s.tri([px + a, py + 7, pz + b], [px + a + 2.6, py + 6.4, pz + b - 1], [px + a, py + 5.6, pz + b], "#e2453c").tri([px + a, py + 7, pz + b], [px + a, py + 5.6, pz + b], [px + a + 2.6, py + 6.4, pz + b - 1], "#e2453c");
    }
  });
}
