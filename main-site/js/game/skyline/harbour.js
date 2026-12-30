// The harbour at dawn: stone piers, fishing boats, cranes and gulls.

import { mixed, shade } from "../sculpt.js";
import { back, clamp01, ease, face, R, set, thump } from "./kit.js";
import { DROP, GROW } from "./live.js";

const WATER = -1.5;
const STONE = ["#9c7a80", "#a6828a", "#927078"];
const WALLS = ["#e8a48a", "#f2cfa4", "#c98d92", "#dfb59a", "#a7b9bd", "#efd9bd"];
const ROOFS = ["#a9505a", "#8d5468", "#5f7f8c", "#b96a4f"];
const BOATS = ["fisher", "row", "sail", "fisher", "tug"];

export function harbour(kit) {
  const { world, level, rand, pick, any, beside, part, loose, move, model, many, shower, twin, tiles, free, hides, flat, facing, claim, plots, square } = kit;
  const END = 44;

  // The piers the path runs on, standing in the water
  part(-99, END, (s) => {
    for (const t of tiles(-9, 32)) {
      const w = t.x1 - t.x0, d = t.z1 - t.z0, x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2;
      s.live(twin(t), () => {
      s.at({ x, z, y: WATER - 1.6 }, () => s.box(w - 0.08, t.top - 0.5 - WATER + 1.6, d - 0.08, any(STONE), any(STONE), "#4c5f6e", true));
      s.at({ x, z, y: t.top - 0.78 }, () => s.box(w + 0.12, 0.26, d + 0.12, "#e8cbb4", "#d9b5a0", "#d9b5a0", true));
      // Wooden posts at the corners
      for (const [a, b] of [[t.x0, t.z0], [t.x1, t.z0], [t.x0, t.z1], [t.x1, t.z1]]) s.pole([a, WATER - 1, b], [a, t.top - 0.62, b], 0.17, "#6a4a48", 0.17, 5);
      });
    }
  });

  // A quay block with things on it
  const quay = (s, x, z, w, d, stuff) => {
    s.at({ x, z, y: WATER - 2 }, () => s.box(w, 2.7, d, "#8f7288", "#7d627a", "#46556a", true));
    const y = WATER + 0.7;
    s.at({ x, z, y }, () => s.box(w + 0.2, 0.18, d + 0.2, "#b28f9a", "#a07f8c", "#a07f8c", true));
    stuff(y + 0.18);
  };
  const house = (s, x, y, z, w, tall, d, wall, roof) => {
    s.at({ x, z, y }, () => s.box(w, tall, d, wall, wall, shade(wall, 0.82), true));
    const top = y + tall, up = top + Math.min(w, d) * 0.34, o = 0.25;
    s.quad([x - w / 2 - o, top, z - d / 2 - o], [x - w / 2 - o, up, z], [x + w / 2 + o, up, z], [x + w / 2 + o, top, z - d / 2 - o], roof);
    s.quad([x + w / 2 + o, top, z + d / 2 + o], [x + w / 2 + o, up, z], [x - w / 2 - o, up, z], [x - w / 2 - o, top, z + d / 2 + o], shade(roof, 0.8));
    s.tri([x - w / 2, top, z - d / 2], [x - w / 2, top, z + d / 2], [x - w / 2, up, z], shade(wall, 0.9));
    for (let yy = y + 0.8; yy < top - 0.9; yy += 1.7) {
      for (let u = -w / 2 + 0.6; u < w / 2 - 0.8; u += 1.3) face(s, "z", z - d / 2 - 0.02, x + u, x + u + 0.6, yy, yy + 0.85, rand() < 0.3 ? "#ffe0a0" : "#4f5f7a");
      for (let u = -d / 2 + 0.6; u < d / 2 - 0.8; u += 1.3) face(s, "x", x - w / 2 - 0.02, z + u, z + u + 0.6, yy, yy + 0.85, rand() < 0.3 ? "#ffe0a0" : "#465470");
    }
    s.at({ x: x + w * 0.22, y: up - 0.8, z: z + d * 0.18 }, () => s.box(0.45, 1.1, 0.45, "#7d4a52", "#8f5a5c", "#8f5a5c", true));
  };

  // These stand where they have to, and the quays fill in around them
  const CRANES = [[2, 1, 21, 2.4], [12, -1, 22, -0.6], [22, 1, 20, 2.2], [31, -1, 21, -0.9]], BRIDGES = [[15, 1], [23, -1]];
  for (const [b, side, far] of CRANES) { const p = beside(b, side * far, 3); plots.push(square(p.x, p.z, 5.2)); }
  for (const [at, side] of BRIDGES) { const p = beside(at, side * 13.5, 1); plots.push(facing(p.x, p.z, 3, 16)); }
  { const p = beside(20, 26, 6); plots.push(square(p.x, p.z, 9, 8)); }

  // Speedboats keep a lane of water to themselves, on whichever line clears the path
  const runs = [[3, 1], [7, -1], [20, 1]].flatMap(([at, side]) => {
    for (const far of [8, 8.6, 9.2, 9.8]) {
      const from = beside(at - 3, side * far, -4), to = beside(at + 8, side * far, 6), dx = to.x - from.x, dz = to.z - from.z, long = Math.hypot(dx, dz);
      if (Array.from({ length: 41 }, (_, i) => i / 40).some((u) => !free(from.x + dx * u, from.z + dz * u, 2.6))) continue;
      const nx = (-dz / long) * 2.4, nz = (dx / long) * 2.4, ex = (dx / long) * 2.6, ez = (dz / long) * 2.6;
      if (!claim([[from.x + nx - ex, from.z + nz - ez], [to.x + nx + ex, to.z + nz + ez], [to.x - nx + ex, to.z - nz + ez], [from.x - nx - ex, from.z - nz - ez]], 0.5)) continue;
      return [{ at, side, from, to }];
    }
    return [];
  });

  // Quays with sheds, crates and lamps down both sides
  const lamps = [];
  // Whatever stands on a quay lands on it just ahead of the line
  const lands = (s, b, x, y, z, wait, fn) => (b < 8 ? fn() : s.live({ kind: DROP, when: b - 8 + wait, over: 2, amt: -9, hub: [x, y, z] }, fn));
  part(-99, END, (s) => {
    for (let b = -10; b < 26; b += 0.6) {
      for (const side of [-1, 1]) {
        const p = beside(b, side * pick(15, 19), pick(-1, 1)), wide = pick(6, 8), deep = pick(6, 8);
        if (!free(p.x, p.z, 6) || !claim(square(p.x, p.z, wide + 0.2, deep + 0.2), 1.3)) continue;
        quay(s, p.x, p.z, wide, deep, (y) => {
          const tall = pick(2.6, 4.4);
          if (rand() < 0.6 && !hides(p.x, p.z, 3, y + tall + 1.6, b - 8, b + 10)) lands(s, b, p.x, y, p.z, side * 0.5, () => house(s, p.x + side * pick(0.3, 0.7), y, p.z - side * pick(0.3, 0.7), pick(3.4, 4.3), tall, pick(3.4, 4.3), any(WALLS), any(ROOFS)));
          else {
            for (let i = 0; i < 7; i++) {
              const k = pick(0.7, 1.1);
              const cx = p.x + pick(-2.2, 2.2), cz = p.z + pick(-2.2, 2.2);
              lands(s, b, cx, y, cz, i * 0.5, () => s.at({ x: cx, z: cz, y, ry: rand() * 3 }, () => s.box(k, k, k, any(["#d8a070", "#c98a62", "#7ea6a0"]), "#a87258", "#a87258", true)));
            }
            for (let i = 0; i < 4; i++) {
              const bx = p.x + pick(-2.5, 2.5), bz = p.z + pick(-2.5, 2.5);
              s.pole([bx, y, bz], [bx, y + 0.9, bz], 0.36, any(["#8a5a48", "#3f7f82"]), 0.36, 8);
            }
          }
        });
        // A lamp post on the near corner
        const lx = p.x - side * 3.6 * R, lz = p.z + side * 3.6 * R;
        if (free(lx, lz, 2) && lamps.length < 24) {
          s.live(b < 8 ? {} : { kind: GROW, when: b - 7, over: 1.5, hub: [lx, WATER, lz] }, () => s.pole([lx, WATER - 1, lz], [lx, 1.6, lz], 0.1, "#3d3a52", 0.07, 5));
          lamps.push([lx, 1.85, lz, b]);
        }
      }
    }
    // Jetties of planks reaching towards the path
    for (const [near, side] of [[5, 1], [13, -1], [21, 1], [29, -1]]) {
      const b = [0, 1, -1, 2, -2, 3, -3, 4, 5, 6].map((o) => near + o).find((at) => { const p = beside(at + 0.15, side * 11.1, 0.25); return at < 30 && claim(facing(p.x, p.z, 8.4, 2.6), 0.3); });
      if (b === undefined) continue;
      for (let k = 0; k < 6; k++) {
        const p = beside(b + k * 0.06, side * (8 + k * 1.25), k * 0.1);
        if (free(p.x, p.z, 1.6)) s.at({ x: p.x, z: p.z, y: WATER + 0.35, ry: Math.PI / 4 }, () => s.box(1.1, 0.14, 2.2, any(["#b98468", "#a9745c", "#c49272"]), "#8a5c4c", "#8a5c4c", true));
      }
    }
  });
  const bulbs = many(-99, END, (s) => s.rock(() => 0, 0.55, 0.7, 0.55, "#ffdf9a", { detail: 0 }), lamps.length, { mat: kit.basic({ color: "#ffe2a8" }) });
  move(-99, END, (b) => {
    lamps.forEach(([x, y, z, at], i) => {
      // Each comes on with a pop as the line reaches it
      const on = b - at + 4.5 - i % 2 * 0.5;
      const k = on < 0 ? 0.001 : on < 1 ? back(on) * 1.7 - on * 0.7 : 1 + thump(b, 2) * 0.45;
      set(bulbs, i, x, y, z, 0, k);
    });
    bulbs.instanceMatrix.needsUpdate = true;
  });

  // Boats rocking where there is room
  const boats = [];
  let n = 0;
  for (let b = -5; b < 27; b += 0.7) {
    for (const side of [-1, 1]) {
      const p = beside(b + (side > 0 ? 1 : 0), side * pick(7.5, 10.5), pick(-1, 1));
      if (!free(p.x, p.z, 2.6) || rand() < 0.1 || boats.some(({ boat }) => Math.hypot(boat.position.x - p.x, boat.position.z - p.z) < 5)) continue;
      const name = BOATS[n++ % BOATS.length];
      if (name === "sail" && hides(p.x, p.z, 1.5, 6, b - 8, b + 8)) continue;
      if (!claim(square(p.x, p.z, 3.4), 0.3)) continue;
      const boat = model(-99, END, name, p.x, WATER - 0.25, p.z, Math.PI / 4 + pick(-0.5, 0.5) + (rand() < 0.5 ? Math.PI : 0), name === "row" ? 1.05 : 1.35);
      boats.push({ boat, phase: rand() * 6, y: boat.position.y });
    }
  }
  const buoys = [];
  for (let b = 2; b < 32; b += 4) {
    const p = beside(b, (b % 8 < 4 ? 1 : -1) * 5.6, 0);
    if (free(p.x, p.z, 1) && claim(square(p.x, p.z, 1.1), 0.3)) buoys.push(model(-99, END, "buoy", p.x, WATER - 0.3, p.z, rand() * 6, 1.1));
  }
  move(-99, END, (b, t) => {
    for (const it of boats) {
      it.boat.position.y = it.y + Math.sin(t * 1.6 + it.phase) * 0.1 - thump(b, 4) * 0.08;
      it.boat.rotation.z = Math.sin(t * 1.2 + it.phase) * 0.05 + thump(b, 2) * 0.12 * (it.phase > 3 ? 1 : -1);
      it.boat.rotation.x = thump(b + 1, 4) * 0.09;
    }
    buoys.forEach((m, i) => {
      m.position.y = WATER - 0.3 + thump(b + i * 0.5, 2) * 0.35;
      m.rotation.z = Math.sin(t * 2 + i) * 0.12;
    });
  });

  // Freighters waiting out in the roads
  for (const [b, side, far] of [[14, 1, 34], [6, -1, 31]]) {
    const p = beside(b, side * far, 8);
    const ship = model(-99, END, "freighter", p.x, WATER - 0.6, p.z, Math.PI / 4 + side * 0.5, 2.3, false);
    move(-99, END, (b) => {
      const gone = world.calm ? 0 : (b - b % 1 + ease(b % 1, 0, 0.5)) * 0.22;
      ship.position.set(p.x + Math.sin(ship.rotation.y) * gone, WATER - 0.6 + thump(b, 4) * 0.2, p.z + Math.cos(ship.rotation.y) * gone);
    });
  }

  // Dock cranes, their arms swinging over the water
  const jibs = [];
  for (const [b, side, far, turn] of CRANES) {
    const p = beside(b, side * far, 3);
    const red = "#d8604e";
    part(-99, END, (s) => {
      quay(s, p.x, p.z, 5, 5, (y) => {
        for (const [a, c] of [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]]) s.pole([p.x + a, y, p.z + c], [p.x + a * 0.4, 8, p.z + c * 0.4], 0.22, red, 0.16, 5);
        for (let h = 2; h < 8; h += 2) {
          const k = 1.4 - (h / 8) * 0.85;
          for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.pole([p.x + a * k, h, p.z + c * k], [p.x - c * k, h + 0.4, p.z + a * k], 0.09, red, 0.09, 4);
        }
      });
    });
    const arm = loose(-99, END, p.x, 8, p.z, (s) => {
      s.at({ y: 0.7 }, () => s.box(2.2, 1.5, 1.8, "#f3d7b0", "#e0b894"));
      for (const z of [-0.45, 0.45]) {
        s.pole([0, 1.2, z], [10, 3.6, z * 0.4], 0.14, red, 0.1, 4);
        s.pole([0, 0, z], [10, 3.4, z * 0.4], 0.14, red, 0.1, 4);
        for (let i = 1; i < 9; i += 2) s.pole([i, i * 0.34, z * (1 - i * 0.06)], [i + 1, 1.2 + (i + 1) * 0.24, z * (1 - i * 0.06)], 0.07, red, 0.07, 3);
      }
      s.pole([0, 1.2, 0], [-3.4, 1.2, 0], 0.3, red, 0.3, 4);
      s.at({ x: -3.4, y: 1 }, () => s.box(1.6, 1.3, 1.6, "#6b5a6e", "#54465a"));
      s.pole([9.8, 3.4, 0], [9.8, -1.6, 0], 0.04, "#4a4458", 0.04, 3);
      s.at({ x: 9.8, y: -2.2 }, () => s.box(1.3, 0.9, 1.3, any(["#3f8f8a", "#d9a03f"]), "#8a6a5a"));
    });
    // A load going up and down on its hook
    const load = loose(-99, END, 0, 0, 0, (s) => {
      s.pole([0, 0.5, 0], [0, 12, 0], 0.04, "#4a4458", 0.04, 3);
      s.box(2.2, 1.1, 1.2, any(["#3f8f8a", "#d9a03f", "#e2584a"]), "#8a6a5a");
    });
    arm.add(load);
    jibs.push({ arm, turn, load, k: jibs.length });
  }
  move(-99, END, (b, t) => {
    jibs.forEach(({ arm, turn, load, k }) => {
      // Swung round a quarter every four beats, the load let down on the third
      const bar = Math.floor(b / 4) + k, into = ease(b / 4 + k - bar, 0, 0.45);
      arm.rotation.y = world.calm ? turn : turn + ((((bar % 2) + 2) % 2) ? 1 - into : into) * 1.1 - 0.55;
      const u = b / 4 + k - Math.floor(b / 4 + k);
      load.position.set(9.8, -2.4 - (world.calm ? 0 : ease(u, 0.45, 0.75) - ease(u, 0.85, 1)) * 6, 0);
      load.rotation.y = Math.sin(t * 0.8 + k) * 0.3;
    });
  });

  // A lighthouse on its rock, turning its lamp
  {
    const p = beside(20, 26, 6);
    part(-99, END, (s) => {
      s.at({ x: p.x, z: p.z, y: WATER }, () => s.rock(rand, 9, 2.6, 8, "#8d7390", { low: "#55586e" }));
      for (let i = 0; i < 5; i++) s.pole([p.x, WATER + 0.6 + i * 1.7, p.z], [p.x, WATER + 2.3 + i * 1.7, p.z], 1.35 - i * 0.14, i % 2 ? "#d8504a" : "#fff0e0", 1.21 - i * 0.14, 10);
      s.pole([p.x, 8.3, p.z], [p.x, 9.7, p.z], 0.62, "#ffd98a", 0.62, 8);
      s.pole([p.x, 9.7, p.z], [p.x, 10.8, p.z], 1, "#8a3f4c", 0.05, 10);
    });
    const beam = loose(-99, END, p.x, 9, p.z, (s) => {
      for (const d of [-1, 1]) s.quad([0, 0.4, 0], [d * 13, 1.5, 0], [d * 13, -1.5, 0], [0, -0.4, 0], "#fff0c0").quad([0, -0.4, 0], [d * 13, -1.5, 0], [d * 13, 1.5, 0], [0, 0.4, 0], "#fff0c0");
    }, { shadow: false, mat: kit.basic({ color: "#ffedb8", transparent: true, opacity: 0.22, depthWrite: false, blending: 2 }) });
    move(-99, END, (b, t) => { beam.rotation.y = t * 0.9; });
  }

  // The sun coming up behind the far shore, and the hills of the town
  part(-99, 40, (s) => {
    for (let i = 0; i < 26; i++) {
      const p = beside(40 + pick(0, 14), (i - 13) * 6.5 + pick(-2, 2), 26);
      // They go back under as the town comes up
      s.live({ leave: 18 + (i % 5), sink: 14, hub: [p.x, WATER - 8, p.z] }, () => s.at({ x: p.x, z: p.z, y: WATER - 1, ry: rand() * 3 }, () => s.rock(rand, pick(10, 16), pick(5, 12), pick(9, 13), mixed("#a9798e", "#c2909a", rand()), { low: "#c9a0a6", rough: 0.4 })));
    }
  }, { shadow: false });

  // The sun coming up out of the sea
  const sunrise = loose(-99, 40, 0, 0, 0, (s) => {
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * 6.283, c = ((i + 1) / 32) * 6.283;
      s.tri([0, 0, 0], [Math.cos(c) * 11, Math.sin(c) * 11, 0], [Math.cos(a) * 11, Math.sin(a) * 11, 0], "#ffffff");
      if (i % 2) s.tri([Math.cos(a) * 13, Math.sin(a) * 13, 0], [Math.cos(c) * 13, Math.sin(c) * 13, 0], [Math.cos((a + c) / 2) * 19, Math.sin((a + c) / 2) * 19, 0], "#ffffff");
    }
  }, { shadow: false, mat: kit.basic({ color: "#ffe6a8", fog: false }) });
  sunrise.userData.beam = { colour: [1, 0.86, 0.55] };
  move(-99, 40, (b) => {
    const f = world.focus;
    sunrise.position.set(f.x + 92, f.y - 27 + ease(b, -4, 30) * 17 - ease(b, 32, 38) * 30, f.z + 92);
    sunrise.rotation.set(0, -Math.PI * 0.75, 0);
    sunrise.scale.setScalar(0.8 + thump(b, 4) * 0.04);
  });

  // A lifting bridge each side, going up as the line reaches it
  for (const [at, side] of BRIDGES) {
    const p = beside(at, side * 13.5, 1);
    const leaves = [-1, 1].map((end) => {
      const x = p.x + end * 6.4 * R, z = p.z + end * 6.4 * R;
      if (!free(x, z, 1.5)) return null;
      part(-99, END, (s) => s.at({ x, z, y: WATER - 1.5 }, () => s.box(2.6, 2.6, 2.6, "#c9a0a8", "#a07f8c", "#7d627a", true)));
      const holder = loose(-99, END, x, WATER + 1.1, z, (s) => {
        s.at({ x: 3 }, () => s.box(6, 0.4, 2.4, "#e8604a", "#b9483c"));
        for (const w of [-1.1, 1.1]) {
          s.pole([0, 0.2, w], [5.8, 0.2, w], 0.08, "#ffd9b0", 0.08, 4);
          s.pole([0, 2.4, w], [5.8, 0.2, w], 0.05, "#5a3f52", 0.05, 3);
          s.pole([0, 0, w], [0, 2.6, w], 0.2, "#7d4a5a", 0.16, 5);
        }
      });
      holder.rotation.order = "YXZ";
      holder.rotation.y = -Math.PI / 4 + (end > 0 ? Math.PI : 0);
      return holder;
    });
    move(-99, END, (b) => {
      const up = back(clamp01((b - at + 5) / 2.5)) * 1.15 - ease(b, at + 5, at + 8) * 1.15 + thump(b, 1) * 0.04;
      for (const leaf of leaves) if (leaf) leaf.rotation.z = up;
    });
  }

  // Fish leaping beside the way, every other beat
  const leaps = [];
  for (let at = 3, n = 0; at < 30; at += 1, n++) {
    const p = beside(at + 3.5, (n % 2 ? 1 : -1) * pick(4.5, 8), pick(-1, 1));
    if (free(p.x, p.z, 1.4)) leaps.push({ at, x: p.x, z: p.z, way: n % 4 < 2 ? 1 : -1 });
  }
  const fish = (s) => {
    s.rock(() => 0.1, 1.3, 0.55, 0.35, "#ffb15c", { low: "#fff0d8", detail: 0 });
    s.tri([-0.55, 0, 0], [-1.05, 0.35, 0], [-1.05, -0.35, 0], "#f2763f").tri([-1.05, -0.35, 0], [-1.05, 0.35, 0], [-0.55, 0, 0], "#f2763f");
  };
  shower(-8, 34, {
    events: leaps, n: 1, life: 2.4, live: 6, draw: fish,
    put(ev, j, t, o) {
      const u = t / 2.4;
      o.x = ev.x + (u - 0.5) * 3 * R * ev.way;
      o.z = ev.z - (u - 0.5) * 3 * R * ev.way;
      o.y = WATER - 0.5 + Math.sin(u * Math.PI) * 3.4;
      o.ry = ev.way > 0 ? Math.PI / 4 : -Math.PI * 0.75;
      o.rz = Math.cos(u * Math.PI) * 1.2;
      o.sx = o.sy = o.sz = 1.1;
    },
  });
  const ringOfFoam = (s) => {
    for (let i = 0; i < 10; i++) {
      const at = (k, r) => [Math.cos((k / 10) * 6.283) * r, 0, Math.sin((k / 10) * 6.283) * r];
      s.quad(at(i, 1), at(i + 1, 1), at(i + 1, 0.72), at(i, 0.72), "#ffffff");
    }
  };
  shower(-8, 36, {
    events: leaps.flatMap((l) => [{ ...l, at: l.at, off: -1.5 }, { ...l, at: l.at + 2.3, off: 1.5 }]), n: 1, life: 2, live: 10, draw: ringOfFoam, mat: kit.basic({ color: "#e8fbff", transparent: true, opacity: 0.7, depthWrite: false }),
    put(ev, j, t, o) {
      o.x = ev.x + ev.off * R * ev.way;
      o.z = ev.z - ev.off * R * ev.way;
      o.y = WATER + 0.12;
      o.sx = o.sz = 0.3 + t * 0.9 * (1 - t / 4);
      o.sy = 1;
      if (t > 1.6) o.sx = o.sz = o.sx * (2 - t) / 0.4;
    },
  });

  // Speedboats that wait at one end of their lane, tear past with their wakes and stop at the other
  const along = (r, u, o) => {
    const weave = Math.sin(u * 14) * 1.2;
    o.x = r.from.x + (r.to.x - r.from.x) * u + weave * R;
    o.z = r.from.z + (r.to.z - r.from.z) * u - weave * R;
  };
  const spot = { x: 0, z: 0 }, next = { x: 0, z: 0 };
  const run = (r, b) => world.calm ? 0 : ease(b, r.at - 6, r.at + 8);
  runs.forEach((r, i) => {
    const boat = model(-99, END, i % 2 ? "tug" : "fisher", 0, -99, 0, 0, 1.3);
    move(-99, END, (b) => {
      const u = run(r, b);
      along(r, u, spot);
      along(r, u + 0.02, next);
      boat.position.set(spot.x, WATER - 0.15 + thump(b, 1) * 0.18, spot.z);
      boat.rotation.set(-0.08, Math.atan2(next.x - spot.x, next.z - spot.z), Math.sin(u * 14) * 0.25);
    });
  });
  const wake = many(-99, END, (s) => s.quad([-0.5, 0, -0.5], [-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], "#ffffff"), runs.length * 32, { mat: kit.basic({ color: "#e4f8ff", transparent: true, opacity: 0.55, depthWrite: false }) });
  move(-99, END, (b) => {
    let n = 0;
    for (const r of runs) {
      for (let j = 0; j < 32; j++) {
        const back = Math.floor(j / 2), u = run(r, b - 0.17 - back * 0.17);
        // As long as the boat is quick
        const quick = clamp01((run(r, b) - u) / (0.007 * (back + 1)));
        if (!quick) continue;
        along(r, u, spot);
        const out = (j % 2 ? 1 : -1) * (0.4 + back * 0.17);
        set(wake, n++, spot.x + out * R, WATER + 0.1, spot.z - out * R, back, (1.1 - back * 0.055) * quick);
      }
    }
    wake.count = n;
    wake.instanceMatrix.needsUpdate = true;
  });

  // Gulls startled up off the water as the line sets out
  const startled = Array.from({ length: 36 }, (_, i) => {
    const p = beside(3 + (i % 6) * 1.3, (i % 2 ? 1 : -1) * pick(3.5, 7), pick(-1, 1));
    return { x: p.x, z: p.z, at: (i % 6) * 0.6 - 0.5 + rand() * 0.4, away: (i % 2 ? 1 : -1) * pick(1, 3), up: pick(1.2, 2.2), k: rand() * 6 };
  });
  const burst = many(-99, 36, (s) => {
    s.tri([-0.3, 0, 0], [0.35, 0, 0], [0, 0.05, 0.9], "#fff6ee").tri([0, 0.05, 0.9], [0.35, 0, 0], [-0.3, 0, 0], "#d8cbd2");
  }, startled.length * 2, { mat: flat });
  move(-99, 36, (b) => {
    let n = 0;
    for (const g of startled) {
      const u = b - g.at;
      if (u > 14 || world.calm) continue;
      const t = Math.max(0, u), flap = t ? Math.sin(t * 7 + g.k) * 0.8 : 1.4;
      const x = g.x + (g.away * R + 0.5) * t, z = g.z + (-g.away * R + 0.5) * t, y = WATER + 0.35 + Math.min(8, t * g.up);
      set(burst, n++, x, y, z, -Math.atan2(-g.away, g.away), 0.9, 0.9, t ? 0.9 : 0.25, -flap);
      set(burst, n++, x, y, z, -Math.atan2(-g.away, g.away), 0.9, 0.9, t ? -0.9 : -0.25, flap);
    }
    burst.count = n;
    burst.instanceMatrix.needsUpdate = true;
  });

  // Gulls wheeling
  const wing = (s) => {
    s.quad([-0.14, 0, 0], [0.22, 0, 0], [0.02, 0, 0.95], [-0.2, 0, 0.9], "#fff6ee");
    s.quad([-0.2, 0, 0.9], [0.02, 0, 0.95], [0.22, 0, 0], [-0.14, 0, 0], "#d8cbd2");
    s.quad([-0.19, 0.003, 0.7], [0.07, 0.003, 0.72], [0.02, 0.003, 0.95], [-0.2, 0.003, 0.9], "#5a5068");
  };
  const GULLS = 14;
  const wings = many(-99, 44, wing, GULLS * 2, { mat: flat });
  const flock = Array.from({ length: GULLS }, (_, i) => {
    const p = beside(3 + i * 2.3, pick(-13, 13), 0);
    return { x: p.x, z: p.z, y: pick(3.5, 7.5), r: pick(2, 4.5), k: rand() * 6.28, speed: pick(0.5, 0.9) * (i % 2 ? 1 : -1) };
  });
  move(-99, 44, (b, t) => {
    flock.forEach((g, i) => {
      const a = g.k + t * g.speed;
      const x = g.x + Math.cos(a) * g.r, z = g.z + Math.sin(a) * g.r;
      const head = -a - (g.speed > 0 ? Math.PI / 2 : -Math.PI / 2);
      const flap = Math.sin(t * 7 + g.k) * 0.55;
      set(wings, i * 2, x, g.y, z, head, 1, 1, 1, -flap);
      set(wings, i * 2 + 1, x, g.y, z, head, 1, 1, -1, flap);
    });
    wings.instanceMatrix.needsUpdate = true;
  });
}
