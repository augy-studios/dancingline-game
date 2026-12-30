// The town, beats 17 to 52, and the ground breaking apart. Places are world x and z.

import { BufferGeometry, Float32BufferAttribute, Group, Mesh, PlaneGeometry, Vector3 } from "../../../vendor/three.min.js";
import { Sculpt, shade } from "../sculpt.js";
import { apron, bake, EDGE, FARM_Y, lathe, potRows, shaded, TOWN_Y, wall } from "./farm.js";
import { clamp01, ease, glow, slideAll } from "./kit.js";
import { slide } from "./festival-plan.js";

const SAND = "#f1d3b6", CLIFF = "#dca987", DARK = "#3a1c18", WOOD = "#8a4a38";
const BREAK = 49.9, G = TOWN_Y;
// Everything built stands this much taller than first measured, to fill the view as it should
const TALL = 1.4;
// The middle of the breaking ground: where the line leaps off
const MID = [247, 236];

// Walls and roofs of the houses
const MAUVE = ["#c3a0a8", "#c9abb0"], BROWN = ["#b58866", "#c9a080"], GREY = ["#c7aaa0", "#d0b4aa"];
const RED = ["#c14931", "#c94f36"], MAROON = ["#8c3a2c", "#9a4634"], SAGE = ["#8fa392", "#b59a90"], DEEP = ["#8a5844", "#c6a486"];

// A flat roofed box with a raised rim, and dark openings on the two faces the camera sees
function house(s, x0, x1, z0, z1, h, [side, roof], rand, { windows = true, base = G } = {}) {
  h *= TALL;
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, top = base + h;
  s.at({ x, y: base, z }, () => s.box(w, h - 0.7, d, shade(roof, 0.88), side, shade(side, 0.82), true));
  for (const [rx, rz, rw, rd] of [[x0 + 0.35, z, 0.7, d], [x1 - 0.35, z, 0.7, d], [x, z0 + 0.35, w - 1.4, 0.7], [x, z1 - 0.35, w - 1.4, 0.7]]) {
    s.at({ x: rx, y: top - 0.7, z: rz }, () => s.box(rw, 0.7, rd, roof, side, side, true));
  }
  if (!windows) return;
  for (let y = base; y + 3.6 < top; y += 4.6) {
    for (let k = 2; k < w - 2; k += 4.6) {
      const door = y === base && rand() < 0.4;
      s.at({ x: x0 + k + 0.6, y: y + (door ? 0 : 1.4), z: z0 - 0.06 }, () => s.box(1.6, door ? 3 : 1.7, 0.2, DARK, DARK, DARK, true));
    }
    for (let k = 2; k < d - 2; k += 5) {
      s.at({ x: x0 - 0.06, y: y + 1.4, z: z0 + k + 0.6 }, () => s.box(0.2, 1.7, 1.6, DARK, DARK, DARK, true));
    }
  }
}

// A ribbed tin roof sloping down along x, on posts
function tin(s, x0, x1, z0, z1, at, posts = true) {
  const y = G + (at - G) * TALL, rise = 1.8, ribs = Math.round((z1 - z0) / 1.1), dz = (z1 - z0) / ribs;
  for (let i = 0; i < ribs; i++) {
    const a = z0 + i * dz, b = a + dz, c = i % 2 ? "#cbb8b8" : "#dccac6", lift = i % 2 ? 0 : 0.18;
    const jut = i % 5 === 2 ? 0.8 : 0;
    s.quad([x0 - jut, y + lift, b], [x1, y + rise + lift, b], [x1, y + rise + lift, a], [x0 - jut, y + lift, a], c);
    s.quad([x0 - jut, y - 0.25, a], [x1, y + rise - 0.25, a], [x1, y + rise - 0.25, b], [x0 - jut, y - 0.25, b], "#8d6a60");
    s.quad([x0 - jut, y + lift, a], [x0 - jut, y - 0.25, a], [x0 - jut, y - 0.25, b], [x0 - jut, y + lift, b], "#b89488");
  }
  if (posts) for (const x of [x0 + 0.8, x1 - 0.8]) for (const z of [z0 + 0.8, z1 - 0.8]) s.pole([x, G, z], [x, y + (x > x0 + 1 ? rise : 0), z], 0.4, "#8c5240", 0.4, 4);
}

// Steps against a wall, climbing toward +z, with a sloping parapet outside
function stairs(s, x0, x1, z0, z1, top, side, tread) {
  const n = Math.round(((top - G) * TALL) / 1.1), run = (z1 - z0) / n, rise = ((top - G) * TALL) / n;
  for (let i = 0; i < n; i++) {
    s.at({ x: (x0 + x1) / 2, y: G, z: z0 + run * (i + 0.5) }, () => s.box(x1 - x0, rise * (i + 1), run, tread, shade(side, 0.9), shade(side, 0.75), true));
  }
}

// Washing on a line between two leaning pairs of sticks
function laundry(s, rand, ax, az, bx, bz) {
  const high = 5.2, dx = bx - ax, dz = bz - az, long = Math.hypot(dx, dz), ux = dx / long, uz = dz / long;
  for (const [x, z] of [[ax, az], [bx, bz]]) {
    for (const k of [-1, 1]) s.pole([x - uz * k * 1.2, G, z + ux * k * 1.2], [x + uz * k * 0.4, G + high + 1, z - ux * k * 0.4], 0.2, WOOD, 0.14, 4);
  }
  s.pole([ax, G + high, az], [bx, G + high, bz], 0.08, "#5a3428", 0.08, 3);
  const cloths = ["#2c3a5c", "#c89020", "#8fa392", "#e09080", "#7a2c28", "#d8c8c0"];
  const n = Math.floor((long - 1.5) / 1.9);
  for (let i = 0; i < n; i++) {
    const k = 1.2 + i * 1.9, w = 1.2 + rand() * 0.5, drop = 1.5 + rand() * 1.3, c = cloths[(i + Math.floor(rand() * 2)) % cloths.length];
    const a = [ax + ux * k, G + high, az + uz * k], b = [ax + ux * (k + w), G + high, az + uz * (k + w)];
    const sway = (rand() - 0.5) * 0.7, c1 = [b[0] - uz * sway, a[1] - drop, b[2] + ux * sway], d = [a[0] - uz * sway, a[1] - drop, a[2] + ux * sway];
    s.quad(a, b, c1, d, c);
    s.quad(b, a, d, c1, c);
  }
}

// A water drum lying on a roof, with its pipe
function drum(s, x, y, z, colour, k = 1) {
  s.at({ x, y: y + 1.5 * k, z, s: k, ry: 0.5 }, () => {
    s.pole([-2, 0, 0], [2, 0, 0], 1.5, colour, 1.5, 8);
    s.pole([2, 0, 0], [-2, 0, 0], 1.5, colour, 1.5, 8);
    for (const x2 of [-1.2, 1.2]) s.at({ x: x2, y: -1.3 }, () => s.box(0.5, 0.6, 2.6, "#4a2c28"));
    s.pole([-1.6, -1.5, 1.8], [-1.6, 1.9, 1.8], 0.18, DARK);
    s.pole([-1.6, 1.9, 1.8], [0.8, 1.9, 0], 0.18, DARK);
  });
}

// A rough rack of timbers across the edge of the lane
function rack(s, x, z, ry, high) {
  s.at({ x, y: G, z, ry }, () => {
    for (const [a, b] of [[-3, -1.4], [3, -1.4], [-3, 1.4], [3, 1.4]]) s.pole([a, 0, b], [a * 0.9, high, b], 0.25, WOOD, 0.22, 4);
    for (const [k, c] of [[-1.5, "#9a5a46"], [-0.5, "#8a4a38"], [0.6, "#a2604a"], [1.5, "#8a4a38"]]) s.at({ y: high + 0.2 + k * 0.1, z: k, ry: k * 0.05 }, () => s.box(8, 0.4, 0.55, c));
  });
}

// Pastel cubes on the lane, measured one by one
const CUBES = [[104.8,85.1],[105.4,83.1],[97.4,95.9],[97.8,97.8],[100.1,105.8],[99.8,108.5],[101,107.4],[121.2,107.6],[109.2,103.3],[105.3,112.8],[103.3,113],
  [100.9,111.7],[113.4,104.3],[113.2,106.6],[110.5,106.8],[129.6,111.7],[127.8,113.3],[131.4,113.6],[128.6,109.9],[125.5,108.3],[114.9,107.7],[114.2,109],
  [107.7,113.5],[149.5,145.2],[149.1,147.5],[142.8,143.2],[143.7,145.4],[145.8,144.4],[141.8,152.9],[138.5,153.6],[136.7,153.5],[134.6,148.9],[133.8,146.5],
  [154.1,154.1],[156.3,153.8],[150.9,147],[151.4,145.2],[198.9,175.4],[194.1,170.8],[185,174.2],[181.2,172.8],[179.1,172.7],[179.4,170.6],[176.6,169.9],
  [229,225.6],[230.3,203.6],[225,196.3],[178,171.2],[178.6,168.4],[212.3,188],[210.4,187.3],[209.7,185.6],[201.6,189.2],[200.9,187],[199.2,186.7],
  [214.8,192.4],[213.1,190.1],[212.8,192.1]];

// [beat, x, z, colour] of each burst of coloured powder
const BURSTS = [[17.5,130,94,"pink"],[19,110,99,"green"],[20.25,99,112,"white"],[20.75,121,111,"pink"],[21.75,106,118,"green"],[22.25,121,109,"pink"],
  [22.75,122,147,"teal"],[24,143,110,"orange"],[26.25,140,131,"teal"],[26.75,173,123,"pink"],[28,135,151,"yellow"],[28.5,151,146,"pink"],[30,145,154,"green"],
  [30.5,163,142,"yellow"],[32,173,150,"teal"],[32.5,161,185,"pink"],[33.5,194,160,"yellow"],[35,182,171,"pink"],[36.5,184,203,"teal"],[37,216,202,"yellow"],
  [37,180,172,"green"],[42.75,214,198,"green"],[44,223,225,"pink"],[46,235,210,"yellow"],[46.75,240,235,"teal"],[48,238,225,"pink"]];

export function town(kit) {
  // for what already stands on the line, or has been moved by hand
  const raw = kit.raw;
  const { move, loose, rand, world, cubes, powder, basic, group, parts, owned } = kit;
  const part = shaded(kit);

  // The raised ground, its broken edge toward the farm; it lies under the slabs until they part
  kit.part(-Infinity, BREAK + 0.1, (s) => {
    apron(s, EDGE, G, 320, 320, SAND);
    for (let i = 0; i < EDGE.length - 1; i++) {
      const [ax, az] = EDGE[i], [bx, bz] = EDGE[i + 1];
      s.quad([ax, G, az], [bx, G, bz], [bx - 0.8, FARM_Y, bz - 0.8], [ax - 0.8, FARM_Y, az - 0.8], CLIFF, shade(CLIFF, 0.92));
      s.quad([bx, G, bz], [ax, G, az], [ax - 0.8, FARM_Y, az - 0.8], [bx - 0.8, FARM_Y, bz - 0.8], CLIFF);
    }
  });

  // What lies out on the sand goes down with it as it breaks
  const falling = new Group();
  group.add(falling);
  const fall = () => falling.add(...parts.at(-1).meshes);
  move(-Infinity, 52.6, (b) => {
    const u = clamp01((b - 50.3) / 1.3);
    falling.position.y = -u * u * 18;
  });

  // The groove seems to run on over the sand, until the line leaps off it
  shaded(raw)(-Infinity, 52.6, (s) => {
    for (let b = 50.25; b < 57; b += 0.25) {
      const p = kit.spot(b), q = kit.spot(b + 0.25);
      const x0 = Math.min(p.x, q.x), x1 = Math.max(p.x, q.x), z0 = Math.min(p.z, q.z), z1 = Math.max(p.z, q.z);
      s.at({ x: (x0 + x1) / 2, y: G + 0.02, z: (z0 + z1) / 2 }, () => s.box(x1 - x0 + 2.2, 0.06, z1 - z0 + 2.2, "#d29a76"));
      s.at({ x: (x0 + x1) / 2, y: G + 0.06, z: (z0 + z1) / 2 }, () => s.box(x1 - x0 + 0.9, 0.06, z1 - z0 + 0.9, "#b87e62"));
    }
  }, { shadow: false });
  fall();

  // The first block: the house with its tank, the tall brown one, a tin roofed yard
  // there from the start, so the 10% lies on its step
  part(-Infinity, 37, (s) => {
    house(s, 121, 141, 71, 101, 7, MAUVE, rand);
    s.at({ x: 117, y: G, z: 96 }, () => s.box(8, 4.8, 9, "#c9abb0", "#b4949c", "#8a6a70", true));
    s.at({ x: 111, y: G, z: 95 }, () => s.box(4, 2.5, 7, "#c9abb0", "#b4949c", "#8a6a70", true));
    drum(s, 130, 11.1, 75, "#7f9c9c", 1);
    house(s, 107.5, 125.5, 129, 150, 12.8, BROWN, rand);
    stairs(s, 102, 107.5, 129, 148, 15, "#b08468", "#c9a8a0");
    wall(s, [[111, 126], [100.5, 126], [100.5, 153], [110, 153]], G, 3.8, "#b4928c", "#d8b8b0");
    house(s, 147, 157, 108, 127, 5.6, DEEP, rand);
    tin(s, 139, 161, 100, 122, 8);
    wall(s, [[141, 101], [161, 101], [161, 133], [140, 133]], G, 3.5, "#b4928c", "#d8b8b0");
    rack(s, 108.5, 85, 0.1, 2.4);
    laundry(s, rand, 107.5, 118.5, 95, 115);
    laundry(s, rand, 143, 118, 135, 99);
    // Low walls beside the lane
    wall(s, [[126.7, 123.5], [128, 127], [128, 136]], G, 2.7, "#b4928c", "#d8b8b0");
    wall(s, [[139, 120], [139, 134], [144, 143], [155, 143]], G, 2.7, "#b4928c", "#d8b8b0");
    for (const [x, z, ry] of [[128, 131, -1.57], [140, 112, -1.57]]) s.at({ x, y: G + 2.8, z, ry }, () => s.box(3.4, 0.6, 1, "#c65238"));
  });

  // The middle of the town, and further off the far end: drawn once the haze is near them
  part(4, 45, (s) => {
    // the mauve house with the blue drum, and the dark red one
    house(s, 145.5, 163.3, 158.5, 182, 7.8, GREY, rand);
    drum(s, 151, 12.4, 174, "#1d62ac", 1.3);
    house(s, 168, 188, 126, 144.5, 9, MAROON, rand);
    laundry(s, rand, 163.5, 151, 180, 139.5);
    // the bright red roof
    house(s, 173, 188, 145.5, 158, 5.4, RED, rand);
    tin(s, 142, 167, 121, 137, 8, true);
    house(s, 158, 165, 123, 134, 5, MAUVE, rand, { windows: false });
    tin(s, 149, 169, 181, 202, 8);
    house(s, 155, 164, 185, 199, 4.4, DEEP, rand);
    rack(s, 190, 157, 0.7, 3.6);
    wall(s, [[127, 150], [127, 166], [141, 166]], G, 3.5, "#b4928c", "#d8b8b0");
    wall(s, [[189, 160], [196, 166], [196, 173]], G, 3, "#b4928c", "#d8b8b0");
  });

  // The far end of town: these stay until the ground breaks
  part(6, BREAK, (s) => {
    // the sage house with its stair
    house(s, 173, 191.5, 179, 201, 8.8, SAGE, rand);
    house(s, 173, 184, 189, 201, 11.6, SAGE, rand);
    stairs(s, 191.5, 196.5, 182.5, 197, 11, "#696f60", "#b59a90");
    wall(s, [[206.5, 164], [206.5, 172], [200, 172]], G, 3.2, "#b4928c", "#d8b8b0");
    s.at({ x: 206.5, y: G + 3.3, z: 168, ry: -1.57 }, () => s.box(3.4, 0.6, 1, "#c65238"));
    laundry(s, rand, 204, 190.5, 196, 207);
    house(s, 172, 186, 232, 248, 8, MAUVE, rand);
  });
  // The last houses sink with the ground under them
  const sinking = [];
  const ride = (atX, atZ, draw) => part(6, 52.6, () => {
    const s = new Sculpt();
    draw(s);
    bake(slideAll(s));
    const [x, z] = slide(atX, atZ);
    for (let i = 0; i < s.pos.length; i += 3) {
      s.pos[i] -= x;
      s.pos[i + 2] -= z;
    }
    const mesh = raw.loose(s, x, 0, z);
    sinking.push({ mesh, x, z });
    return [mesh];
  });
  ride(218, 171, (s) => {
    tin(s, 205, 232, 160, 181, 8);
    house(s, 219, 229, 165, 178, 5.4, DEEP, rand);
  });
  ride(235, 191, (s) => {
    house(s, 219.5, 250, 180, 201, 14, ["#7a4a38", "#c6a486"], rand);
    stairs(s, 214.5, 219.5, 181, 200, 15, "#5a3328", "#b59a90");
    rack(s, 209.5, 212, 0.75, 4);
  });
  ride(219, 230, (s) => {
    house(s, 207, 233, 221.5, 240, 7.8, MAUVE, rand);
    s.at({ x: 212, y: G, z: 220 }, () => s.box(9, 3.4, 4, "#c3a0a8", "#b4949c", "#8a6a70", true));
    drum(s, 222, 12.4, 231, "#a8dede", 1.35);
  });

  // Clay pots beside the lane
  part(-Infinity, 52.6, (s) => {
    for (const [x, z] of [[115.5, 120], [159, 147.3], [220, 183], [205, 174.5], [204.4, 201.5], [203.6, 177.4], [205.4, 204.8]]) lathe(s, x, G, z, potRows(1.3));
  });
  fall();
  // none left in the line's way: one too near is pushed out to the side
  const aside = ([x, z]) => {
    const [a, b] = slide(x, z);
    let p, far = Infinity;
    for (let t = 17; t < 50; t += 0.05) {
      const q = kit.spot(t), d = Math.hypot(q.x - a, q.z - b);
      if (d < far) [p, far] = [q, d];
    }
    const k = Math.max(1, 2.4 / (far || 0.1));
    return { x: p.x + (a - p.x) * k, z: p.z + (b - p.z) * k };
  };
  raw.cubes(-Infinity, 52.6, CUBES.map((c) => ({ ...aside(c), y: G, size: 1.65, ry: rand() < 0.7 ? 0 : rand() * 2 })));
  fall();
    for (const [beat, x, z, colour] of BURSTS) powder(beat, x, 4.5, z, colour, 16);

  // The sand cracks into slabs that tilt, slide apart and sink into the sea
  const rings = [0, 22, 50, 90, 145, 215], sides = 9;
  const points = rings.map((r, k) => Array.from({ length: sides }, (_, i) => {
    const t = ((i + (k % 2) * 0.4 + (rand() - 0.5) * 0.45) / sides) * Math.PI * 2, far = r * (0.82 + rand() * 0.36);
    return slide(MID[0] + Math.cos(t) * far, MID[1] + Math.sin(t) * far);
  }));
  for (let k = 0; k < rings.length - 1; k++) {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const poly = k ? [points[k][i], points[k][j], points[k + 1][j], points[k + 1][i]] : [slide(...MID), points[1][j], points[1][i]];
      const x = poly.reduce((t, p) => t + p[0], 0) / poly.length, z = poly.reduce((t, p) => t + p[1], 0) / poly.length;
      const local = poly.map(([a, b]) => [a - x, b - z]);
      const dx = x - MID[0], dz = z - MID[1], d = Math.hypot(dx, dz) || 1;
      // Ahead, where the ships lie, goes first; the take-off ground goes last
      const ahead = dz > -3 && Math.abs(dx) < 45;
      const start = ahead ? 50.25 + rand() * 0.2 : d < 30 ? 51.45 + rand() * 0.25 : 50.45 + rand() * 0.5;
      const tilt = (rand() < 0.5 ? -1 : 1) * (0.05 + rand() * (k < 2 ? 0.07 : 0.16));
      const spin = (rand() - 0.5) * 0.25, away = 5 + rand() * 8 + (ahead ? 14 : 0);
      part(BREAK, 52.8, () => {
        const mesh = raw.loose(new Sculpt().prism(local, -1.6, 0, { cap: SAND, high: "#b98564", low: "#8a5a48" }), x, G, z);
        mesh.receiveShadow = true;
        move(BREAK, 52.8, (b) => {
          const gap = ease(b, 50, 50.3), u = clamp01((b - start) / 1.3), slide = gap * 0.9 + away * u * u + (ahead ? u * 12 : u * 3);
          const side = ahead ? Math.sign(dx || 1) : 0;
          // (the wide ones then go on down until their raised edges are under too)
          mesh.position.set(x + (ahead ? side * slide : (dx / d) * slide), G - 0.004 * k - u * u * (ahead ? 13 : 10) - 45 * ease(b, start + 0.9, 52.8), z + (ahead ? slide * 0.15 : (dz / d) * slide));
          mesh.scale.set(1 - 0.012 * gap, 1, 1 - 0.012 * gap);
          mesh.rotation.set((dz / d) * tilt * u * 2.4, spin * u, -(dx / d) * tilt * u * 2.4);
        });
        return [mesh];
      });
    }
  }
  // Hairline cracks run out from where the line will leap, then the slabs part along them
  {
    const edges = [];
    for (let k = 1; k < rings.length - 1; k++) {
      for (let i = 0; i < sides; i++) edges.push([points[k][i], points[k][(i + 1) % sides]], [points[k][i], points[k + 1][i]]);
    }
    for (let i = 0; i < sides; i++) edges.push([slide(...MID), points[1][i]]);
    const [mx, mz] = slide(...MID), bits = [];
    for (const [[ax, az], [bx, bz]] of edges) {
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2), wx = ((az - bz) / Math.hypot(bx - ax, bz - az)) * 0.07, wz = ((bx - ax) / Math.hypot(bx - ax, bz - az)) * 0.07;
      for (let i = 0; i < n; i++) {
        const at = (t) => [ax + (bx - ax) * t, az + (bz - az) * t];
        const [px, pz] = at(i / n), [qx, qz] = at((i + 1) / n), y = G + 0.015;
        bits.push({
          far: Math.hypot((px + qx) / 2 - mx, (pz + qz) / 2 - mz),
          pos: [px - wx, y, pz - wz, qx + wx, y, qz + wz, qx - wx, y, qz - wz, px - wx, y, pz - wz, px + wx, y, pz + wz, qx + wx, y, qz + wz],
        });
      }
    }
    bits.sort((a, b) => a.far - b.far);
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(bits.flatMap((c) => c.pos), 3));
    const mat = basic({ color: "#b98564", transparent: true, depthWrite: false, side: 2 });
    const cracks = new Mesh(geo, mat);
    cracks.frustumCulled = false;
    group.add(cracks);
    owned.push(geo);
    parts.push({ from: 48.5, to: 50.3, meshes: [cracks] });
    move(48.5, 50.3, (b) => {
      const reach = 160 * ease(b, 48.6, 49.95) ** 1.5;
      let n = 0;
      while (n < bits.length && bits[n].far < reach) n++;
      // all of them once the front has passed the last one in sight
      geo.setDrawRange(0, b >= 49.95 ? bits.length * 6 : n * 6);
      mat.opacity = 1 - ease(b, 50.02, 50.2);
    });
  }
  move(-Infinity, 52.6, (b) => {
    for (const { mesh, x, z } of sinking) {
      const u = clamp01((b - 50.5 - Math.hypot(x - MID[0], z - MID[1]) * 0.002) / 1.2);
      mesh.position.y = -u * u * 30;
      mesh.rotation.set(u * 0.25, 0, -u * 0.2);
    }
  });

  // The pale yellow flash over it all
  if (!world.calm) {
    const veil = basic({ map: glow("#fff3a8", "#fffbe0"), transparent: true, depthWrite: false, depthTest: false, opacity: 0 });
    const sheet = new PlaneGeometry(1, 1);
    const flashes = [[0, 0, 2.6], [-0.2, 0.15, 1.3]].map(([ox, oy, k]) => {
      const mesh = new Mesh(sheet, veil);
      mesh.frustumCulled = false;
      mesh.renderOrder = 40;
      group.add(mesh);
      return { mesh, ox, oy, k };
    });
    parts.push({ from: BREAK, to: 52, meshes: flashes.map((f) => f.mesh) });
    const ahead = new Vector3();
    move(BREAK, 52, (b) => {
      const c = world.camera;
      veil.opacity = 0.92 * (b < 50.75 ? ease(b, 49.95, 50.75) : 1 - ease(b, 50.75, 51.75));
      const tall = 2 * 14 * Math.tan((c.fov * Math.PI) / 360), wide = tall * c.aspect;
      c.getWorldDirection(ahead);
      for (const { mesh, ox, oy, k } of flashes) {
        mesh.quaternion.copy(c.quaternion);
        mesh.position.copy(c.position).addScaledVector(ahead, 14);
        mesh.translateX(ox * wide).translateY(oy * tall);
        mesh.scale.set(wide * k, tall * k * 1.3, 1);
      }
    });
  }
}
