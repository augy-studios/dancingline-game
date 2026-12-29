// The harbour at dawn: stone piers, fishing boats, cranes and gulls.

import { mixed, shade } from "../sculpt.js";
import { face, R, set, thump } from "./kit.js";

const WATER = -1.5;
const STONE = ["#9c7a80", "#a6828a", "#927078"];
const WALLS = ["#e8a48a", "#f2cfa4", "#c98d92", "#dfb59a", "#a7b9bd", "#efd9bd"];
const ROOFS = ["#a9505a", "#8d5468", "#5f7f8c", "#b96a4f"];
const BOATS = ["fisher", "row", "sail", "fisher", "tug"];

export function harbour(kit) {
  const { rand, pick, any, beside, part, loose, move, model, many, tiles, free, hides, flat } = kit;
  const END = 44;

  // The piers the path runs on, standing in the water
  part(-99, END, (s) => {
    for (const t of tiles(-9, 32)) {
      const w = t.x1 - t.x0, d = t.z1 - t.z0, x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2;
      s.at({ x, z, y: WATER - 1.6 }, () => s.box(w - 0.08, t.top - 0.5 - WATER + 1.6, d - 0.08, any(STONE), any(STONE), "#4c5f6e", true));
      s.at({ x, z, y: t.top - 0.78 }, () => s.box(w + 0.12, 0.26, d + 0.12, "#e8cbb4", "#d9b5a0", "#d9b5a0", true));
      // Wooden posts at the corners
      for (const [a, b] of [[t.x0, t.z0], [t.x1, t.z0], [t.x0, t.z1], [t.x1, t.z1]]) s.pole([a, WATER - 1, b], [a, t.top - 0.62, b], 0.17, "#6a4a48", 0.17, 5);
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

  // Quays with sheds, crates and lamps down both sides
  const lamps = [];
  part(-99, END, (s) => {
    for (let b = -10; b < 28; b += 3.4) {
      for (const side of [-1, 1]) {
        const p = beside(b, side * pick(15, 17), pick(-1, 1));
        if (!free(p.x, p.z, 6)) continue;
        quay(s, p.x, p.z, pick(6, 8), pick(6, 8), (y) => {
          const tall = pick(2.6, 4.4);
          if (rand() < 0.6 && !hides(p.x, p.z, 3, y + tall + 1.6, b - 8, b + 10)) house(s, p.x + pick(-0.5, 0.5), y, p.z + pick(-0.5, 0.5), pick(3.4, 5), tall, pick(3.4, 4.6), any(WALLS), any(ROOFS));
          else {
            for (let i = 0; i < 7; i++) {
              const k = pick(0.7, 1.1);
              s.at({ x: p.x + pick(-2.2, 2.2), z: p.z + pick(-2.2, 2.2), y, ry: rand() * 3 }, () => s.box(k, k, k, any(["#d8a070", "#c98a62", "#7ea6a0"]), "#a87258", "#a87258", true));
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
          s.pole([lx, WATER - 1, lz], [lx, 1.6, lz], 0.1, "#3d3a52", 0.07, 5);
          lamps.push([lx, 1.85, lz]);
        }
      }
    }
    // Jetties of planks reaching towards the path
    for (const [b, side] of [[5, 1], [13, -1], [21, 1], [29, -1]]) {
      for (let k = 0; k < 6; k++) {
        const p = beside(b + k * 0.06, side * (8 + k * 1.25), k * 0.1);
        if (free(p.x, p.z, 1.6)) s.at({ x: p.x, z: p.z, y: WATER + 0.35, ry: Math.PI / 4 }, () => s.box(1.1, 0.14, 2.2, any(["#b98468", "#a9745c", "#c49272"]), "#8a5c4c", "#8a5c4c", true));
      }
    }
  });
  const bulbs = many(-99, END, (s) => s.rock(() => 0, 0.55, 0.7, 0.55, "#ffdf9a", { detail: 0 }), lamps.length, { mat: kit.basic({ color: "#ffe2a8" }) });
  move(-99, END, (b) => {
    const k = 1 + thump(b, 2) * 0.45;
    lamps.forEach(([x, y, z], i) => set(bulbs, i, x, y, z, 0, k));
    bulbs.instanceMatrix.needsUpdate = true;
  });

  // Boats rocking where there is room
  const boats = [];
  let n = 0;
  for (let b = -5; b < 27; b += 1.9) {
    for (const side of [-1, 1]) {
      const p = beside(b + (side > 0 ? 1 : 0), side * pick(7.5, 10.5), pick(-1, 1));
      if (!free(p.x, p.z, 2.6) || rand() < 0.1 || boats.some(({ boat }) => Math.hypot(boat.position.x - p.x, boat.position.z - p.z) < 5)) continue;
      const name = BOATS[n++ % BOATS.length];
      if (name === "sail" && hides(p.x, p.z, 1.5, 6, b - 8, b + 8)) continue;
      const boat = model(-99, END, name, p.x, WATER - 0.25, p.z, Math.PI / 4 + pick(-0.5, 0.5) + (rand() < 0.5 ? Math.PI : 0), name === "row" ? 1.05 : 1.35);
      boats.push({ boat, phase: rand() * 6, y: boat.position.y });
    }
  }
  const buoys = [];
  for (let b = 2; b < 32; b += 4) {
    const p = beside(b, (b % 8 < 4 ? 1 : -1) * 5.6, 0);
    if (free(p.x, p.z, 1)) buoys.push(model(-99, END, "buoy", p.x, WATER - 0.3, p.z, rand() * 6, 1.1));
  }
  move(-99, END, (b, t) => {
    for (const it of boats) {
      it.boat.position.y = it.y + Math.sin(t * 1.6 + it.phase) * 0.1 - thump(b, 4) * 0.08;
      it.boat.rotation.z = Math.sin(t * 1.2 + it.phase) * 0.05 + thump(b, 2) * 0.035;
    }
    buoys.forEach((m, i) => {
      m.position.y = WATER - 0.3 + thump(b + i * 0.5, 2) * 0.35;
      m.rotation.z = Math.sin(t * 2 + i) * 0.12;
    });
  });

  // Freighters waiting out in the roads
  for (const [b, side, far] of [[14, 1, 34], [6, -1, 31]]) {
    const p = beside(b, side * far, 8);
    model(-99, END, "freighter", p.x, WATER - 0.6, p.z, Math.PI / 4 + side * 0.5, 2.3, false);
  }

  // Dock cranes, their arms swinging over the water
  const jibs = [];
  for (const [b, side, far, turn] of [[2, 1, 21, 2.4], [12, -1, 22, -0.6], [22, 1, 20, 2.2], [31, -1, 21, -0.9]]) {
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
    jibs.push({ arm, turn });
  }
  move(-99, END, (b, t) => {
    jibs.forEach(({ arm, turn }, i) => { arm.rotation.y = turn + Math.sin(t * 0.22 + i * 2) * 0.35 + thump(b, 8) * 0.04; });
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
      s.at({ x: p.x, z: p.z, y: WATER - 1, ry: rand() * 3 }, () => s.rock(rand, pick(10, 16), pick(5, 12), pick(9, 13), mixed("#a9798e", "#c2909a", rand()), { low: "#c9a0a6", rough: 0.4 }));
    }
  }, { shadow: false });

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
