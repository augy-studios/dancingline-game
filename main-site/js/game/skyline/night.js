// After the drop: last light with everyone heading home, a fleet of balloons at sunset, lanterns
// at dusk, then the starry night that leads into the pyramid.

import { Color, Mesh } from "../../../vendor/three.min.js";
import { Sculpt, shade } from "../sculpt.js";
import { back, clamp01, ease, flown, heading, R, set } from "./kit.js";
import { glow, skyLayer } from "./sea.js";

// The sky is as far off as can be, behind all the scenery. `BIG` makes up for the distance.
const SEA = 14, FAR = 200, BIG = FAR / 55;
const BAGS = ["#e2453c", "#ffd23a", "#2f9ca8", "#8a4fb0", "#ff8a5c", "#f4c0c8"];

export function night(kit) {
  const { world, level, rand, pick, any, beside, part, loose, move, many, model, free, hides, height, basic, flat, claim, square } = kit;
  const END = level.beats + 40;
  const light = (o) => basic({ vertexColors: true, transparent: true, blending: 2, depthWrite: false, fog: false, ...o });
  const tint = new Color();
  const still = (b) => (world.calm ? 0 : b);
  const dirty = (...meshes) => meshes.forEach((m) => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  // A place beside the way that is off the path and never in front of the line
  const room = (b, side, near, wide, top, span = 7) => {
    for (let far = near; far < near + 16; far += 2) {
      const p = beside(b, side * far, 0);
      if (free(p.x, p.z, wide + 1) && !hides(p.x, p.z, wide, top, b - span, b + span)) return p;
    }
    return null;
  };
  const ball = (s, w, h, colour = "#ffffff") => s.rock(() => 0, w, h, w, colour, { detail: 1 });

  // Airships with their windows lit, flying on ahead of the line, slowly
  const bag = (s, colour, band) => {
    const N = 10, M = 10;
    const at = (i, j) => {
      const u = -1 + (2 * i) / N, r = Math.sqrt(Math.max(0, 1 - u * u)) * 2.3, t = (j / M) * 6.283;
      return [u * 6.4, Math.cos(t) * r, Math.sin(t) * r];
    };
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < M; j++) s.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), i === 2 || i === 7 ? band : j % 2 ? colour : shade(colour, 0.9));
    }
    for (const [y, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const tip = [-7, y * 3, z * 3];
      s.tri([-3.8, y * 1.6, z * 1.6], tip, [-6, y * 0.4, z * 0.4], band).tri([-3.8, y * 1.6, z * 1.6], [-6, y * 0.4, z * 0.4], tip, band);
    }
    s.at({ x: 0.3, y: -2.9 }, () => s.box(4, 1.1, 1.4, "#e8d4c8", "#b08070", "#80506a"));
  };
  const windows = (s) => {
    for (let x = -1.4; x < 1.8; x += 0.8) {
      for (const z of [-0.72, 0.72]) s.quad([x + 0.45, -3.05, z], [x, -3.05, z], [x, -2.6, z], [x + 0.45, -2.6, z], "#ffe39a").quad([x, -3.05, z], [x + 0.45, -3.05, z], [x + 0.45, -2.6, z], [x, -2.6, z], "#ffe39a");
    }
  };
  const lit = basic({ vertexColors: true });
  const airship = (b, side, far, up, colour, band, size, show) => {
    const p = beside(b, side * far, 4), y = height(b) + up;
    const ship = loose(show[0], show[1], p.x, y, p.z, (s) => bag(s, colour, band), { shadow: false });
    ship.add(new Mesh(sculpted(windows), lit));
    ship.scale.setScalar(size);
    const out = beside(b, side * (far + 140), 4);
    move(show[0], show[1], (at) => {
      // Nose along +x, turned to head up the way; in from far off and away again
      const on = (still(at) && at - b) * 0.45;
      const off = 1 - ease(at, show[0], show[0] + 10) + ease(at, show[1] - 8, show[1]);
      ship.position.set(p.x + on * R + (out.x - p.x) * off, y + Math.sin(still(at) * 0.39 + b) * 0.6, p.z + on * R + (out.z - p.z) * off);
      ship.rotation.y = -Math.PI / 4;
    });
  };
  const sculpted = (draw) => {
    const s = new Sculpt();
    draw(s);
    const geo = s.geometry();
    kit.owned.push(geo);
    return geo;
  };
  airship(356, 1, 24, -1, "#fff2dc", "#e2453c", 0.85, [332, 390]);
  airship(368, -1, 23, 2, "#ffd8a8", "#2f9ca8", 0.8, [342, 402]);
  airship(380, 1, 24, -2, "#f4c0c8", "#8a4fb0", 1, [352, 412]);
  airship(424, -1, 23, -2, "#5a5aa0", "#ffc648", 0.85, [396, 456]);
  airship(437, 1, 23, 0, "#4a6a9a", "#ffc648", 0.8, [410, 468]);
  airship(452, -1, 27, -3, "#6a4a8a", "#ffc648", 0.9, [426, 484]);

  // Planes overtaking, on their way home, a trail of puffs behind each
  const planes = [[352, 1, 13, 4], [360, -1, 11, 2], [368, 1, 9, 6], [378, -1, 15, 3]].map(([b, side, far, up]) => (
    { b, p: beside(b, side * far, 0), y: height(b) + up, plane: model(b - 16, b + 18, "plane", 0, -99, 0, 0, 1.25, false) }
  ));
  const trail = many(336, 398, (s) => s.rock(() => 0.3, 1, 1, 1, "#ffffff", { detail: 0 }), planes.length * 14, { mat: basic({ color: "#ffc6ba", transparent: true, opacity: 0.6, depthWrite: false }) });
  move(336, 398, (b) => {
    planes.forEach((q, i) => {
      const on = world.calm ? 0 : flown(b - q.b, 2.4);
      const x = q.p.x + on * R, z = q.p.z + on * R;
      q.plane.position.set(x, q.y, z);
      // Its nose is at -x, so it faces back the way it came from
      q.plane.rotation.set(0, heading(-R, -R), 0);
      for (let j = 0; j < 14; j++) {
        const u = (3 + j * 1.4) * R, seen = b > q.b - 16 && b < q.b + 18;
        set(trail, i * 14 + j, x - u, q.y - 0.3, z - u, j, seen ? 0.7 * (1 - j / 14) : 0);
      }
    });
    dirty(trail);
  });

  // The last towers, fewer and lower until there is only cloud
  part(340, 420, (s) => {
    [[372, 1, 14], [375.5, -1, 17], [380, -1, 12], [384, 1, 20], [391, -1, 19], [398, 1, 16]].forEach(([b, side, far], i) => {
      const w = 4.4 - i * 0.4, top = SEA + 10 - i * 1.3;
      const p = room(b, side, far, w / 2 + 0.5, top + 3);
      if (!p || !claim(square(p.x, p.z, w + 0.6), 2)) return;
      const stone = "#b06a90";
      s.live({ arrive: Math.max(340.2, b - 30), deep: top, hub: [p.x, top, p.z] }, () => {
        s.at({ x: p.x, z: p.z, y: 4 }, () => s.box(w, top - 4, w, stone, stone, shade(stone, 0.7), true));
        s.at({ x: p.x, z: p.z, y: top }, () => s.box(w + 0.6, 0.4, w + 0.6, "#ffc648", "#ffc648", "#ffc648", true));
        s.pole([p.x, top + 0.4, p.z], [p.x, top + 0.4 + w * 0.8, p.z], w * 0.6, any(["#d96c6c", "#4f9a9c", "#8a5c9c"]), 0.05, 6);
      });
    });
  });

  // A fleet of balloons, their burners lighting one after another on the beat
  const fleet = [];
  for (let i = 0; i < 16; i++) {
    const b = 387 + i * 2.2, side = i % 2 ? 1 : -1, size = pick(0.62, 0.92);
    const up = pick(-3, 2.5), p = room(b, side, pick(8, 14), 3 * size, height(b) + up + 6, 6);
    if (p) fleet.push({ x: p.x, z: p.z, y: height(b) + up, b, size, at: i * 0.5, colour: BAGS[i % BAGS.length], k: rand() * 6 });
  }
  const RING = [[0.25, -1], [0.75, -0.55], [1, 0.05], [0.85, 0.6], [0.45, 0.92], [0.02, 1]];
  // The bag, and its light: the same shape a hair bigger, brightest over the burner
  const envelope = (s, grow, tone) => {
    for (let i = 0; i < RING.length - 1; i++) {
      for (let j = 0; j < 10; j++) {
        const at = (k, a) => [Math.cos((a / 10) * 6.283) * RING[k][0] * 3.2 * grow, RING[k][1] * 3.6 * grow, Math.sin((a / 10) * 6.283) * RING[k][0] * 3.2 * grow];
        s.quad(at(i, j + 1), at(i, j), at(i + 1, j), at(i + 1, j + 1), tone(i, j), tone(i + 1, j));
      }
    }
  };
  const bags = many(364, 434, (s) => envelope(s, 1, (i, j) => (j % 2 ? "#ffffff" : "#c8b8c0")), fleet.length);
  const baskets = many(364, 434, (s) => {
    for (const x of [-0.45, 0.45]) for (const z of [-0.45, 0.45]) s.pole([x, -5.2, z], [x * 1.8, -3.3, z * 1.8], 0.04, "#6a4a56", 0.04, 3);
    s.at({ y: -5.5 }, () => s.box(1.2, 0.8, 1.2, "#c98a62", "#a86c52", "#8a5a48"));
  }, fleet.length);
  const flames = many(364, 434, (s) => s.pole([0, 0, 0], [0, 1.5, 0], 0.34, "#ffffff", 0.02, 6), fleet.length, { mat: basic({ color: "#ffe08a" }) });
  const LIT = ["#ffffff", "#f4f4f4", "#d8d8d8", "#b0b0b0", "#8c8c8c", "#767676"];
  const shine = many(364, 434, (s) => envelope(s, 1.02, (i) => LIT[i]), fleet.length, { mat: basic({ color: "#ffffff", vertexColors: true, transparent: true, opacity: 0.65, blending: 2, depthWrite: false, fog: false }) });
  fleet.forEach((f, i) => bags.setColorAt(i, tint.set(f.colour)));
  move(364, 434, (b) => {
    fleet.forEach((f, i) => {
      // Once a bar each, half a beat after the one before; up fast, down gently
      const u = (((b - 388 - f.at) % 4) + 4) % 4;
      const on = b < 388 + f.at ? 0 : world.calm ? 0.45 : ease(u, 0, 0.5) * (1 - ease(u, 0.8, 3));
      // Up out of the cloud as the fleet gathers, and back into it
      const low = Math.max(1 - ease(b, 364.2 + i * 0.3, 372 + i * 0.3), ease(b, 426, 434)) * (f.y - SEA + 18);
      const y = f.y - low + (world.calm ? 0 : (b - f.b) * 0.07 + Math.sin(b * 0.2 + f.k) * 0.3);
      set(bags, i, f.x, y, f.z, f.k, f.size);
      set(baskets, i, f.x, y, f.z, f.k, f.size);
      set(flames, i, f.x, y - 4.9 * f.size, f.z, 0, f.size, f.size * (0.25 + on), f.size);
      set(shine, i, f.x, y, f.z, f.k, f.size);
      shine.setColorAt(i, tint.set("#ff9a40").multiplyScalar(on));
    });
    dirty(bags, baskets, flames, shine);
  });

  // Birds in arrowheads, going home
  const flocks = [[390, 1, 9], [400, -1, 8], [411, 1, 11]].map(([b, side, far]) => ({ b, p: beside(b, side * far, 0), y: height(b) + 1.5 }));
  const BIRDS = 9;
  const wings = many(370, 430, (s) => {
    const p = [[-0.15, 0, 0], [0.25, 0, 0], [-0.2, 0, 1]];
    s.tri(...p, "#4a2448").tri(...[...p].reverse(), "#6a3458");
  }, flocks.length * BIRDS * 2, { mat: flat });
  move(370, 430, (b) => {
    flocks.forEach((f, n) => {
      const on = world.calm ? 0 : flown(b - f.b, 1.1);
      for (let i = 0; i < BIRDS; i++) {
        const k = Math.ceil(i / 2), left = i % 2 ? 1 : -1;
        const x = f.p.x + (on - k * 0.9 + left * k * 0.6) * R, z = f.p.z + (on - k * 0.9 - left * k * 0.6) * R;
        const flap = Math.sin(still(b) * 3.14159 + i * 0.5) * 0.55, j = (n * BIRDS + i) * 2;
        set(wings, j, x, f.y - k * 0.1, z, -Math.PI / 4, 1, 1, 1, -flap);
        set(wings, j + 1, x, f.y - k * 0.1, z, -Math.PI / 4, 1, 1, -1, flap);
      }
    });
    dirty(wings);
  });

  // Paper lanterns coming up out of the cloud as it gets dark
  const lanterns = [];
  for (let i = 0; i < 120; i++) {
    const b = 410 + (i / 120) * 62 + pick(-1, 1), side = i % 2 ? 1 : -1;
    const p = beside(b, side * pick(5.5, 18), pick(-2, 2));
    const top = height(b) + pick(-4, 6);
    if (free(p.x, p.z, 1.5) && !hides(p.x, p.z, 0.6, top, b - 5, b + 5)) lanterns.push({ x: p.x, z: p.z, b, top, size: pick(0.7, 1.15), k: rand() * 6 });
  }
  const paper = many(396, 486, (s) => s.pole([0, -0.5, 0], [0, 0.5, 0], 0.34, "#ffffff", 0.46, 6), lanterns.length, { mat: basic({ color: "#ffb45a" }) });
  const auras = many(396, 486, (s) => ball(s, 1.7, 1.7), lanterns.length, { mat: basic({ color: "#4a2a10", transparent: true, opacity: 0.5, blending: 2, depthWrite: false }) });
  move(396, 486, (b) => {
    lanterns.forEach((l, i) => {
      // Up from the cloud to its own height, then drifting there
      const up = world.calm ? 1 : ease(b, l.b - 16, l.b + 2), seen = b > l.b - 16 && b < l.b + 14;
      const x = l.x + Math.sin(still(b) * 0.2 + l.k) * 0.5, z = l.z + Math.cos(still(b) * 0.17 + l.k) * 0.5;
      const y = SEA - 6 + (l.top - SEA + 6) * up + Math.sin(still(b) * 0.4 + l.k) * 0.25;
      const size = seen ? l.size * ease(b, l.b - 16, l.b - 14) * (1 - ease(b, l.b + 12, l.b + 14)) : 0;
      set(paper, i, x, y, z, l.k, size);
      set(auras, i, x, y, z, 0, size);
    });
    dirty(paper, auras);
  });

  // Towers far out in the night, their windows coming on as the line draws near
  const panes = [];
  const stands = [];
  for (let b = 420, n = 0; b < 472; b += 4, n++) {
    const side = n % 2 ? 1 : -1, w = pick(2.8, 4.4), top = SEA + pick(5, 11);
    const p = room(b, side, pick(11, 20), w / 2 + 0.5, top + 3);
    if (p && claim(square(p.x, p.z, w + 0.6), 2)) stands.push({ ...p, w, top, b });
  }
  for (const [from, to] of [[420, 448], [448, 472]]) {
    part(from - 40, to + 20, (s) => {
      for (const q of stands.filter((t) => t.b >= from && t.b < to)) {
        const stone = "#3c3a70", roof = any(["#5a4a8a", "#2f6a7c", "#6a3f70"]);
        s.live({ arrive: q.b - 30, deep: q.top, hub: [q.x, q.top, q.z] }, () => {
        s.at({ x: q.x, z: q.z, y: 4 }, () => s.box(q.w, q.top - 4, q.w, stone, stone, shade(stone, 0.75), true));
        s.at({ x: q.x, z: q.z, y: q.top }, () => s.box(q.w + 0.5, 0.35, q.w + 0.5, "#b89060", "#b89060", "#b89060", true));
        s.pole([q.x, q.top + 0.3, q.z], [q.x, q.top + 0.3 + q.w * 0.8, q.z], q.w * 0.58, roof, 0.05, 4);
        });
      }
    });
  }
  for (const q of stands) {
    for (let y = q.top - 1.7, f = 0; y > SEA; y -= 1.8, f++) {
      for (const u of [-q.w / 4, q.w / 4]) {
        if (rand() < 0.75) panes.push({ x: q.x + u, z: q.z - q.w / 2 - 0.03, y, ry: 0, at: q.b - 14 + f + rand() * 3 });
        if (rand() < 0.75) panes.push({ x: q.x - q.w / 2 - 0.03, z: q.z + u, y, ry: Math.PI / 2, at: q.b - 14 + f + rand() * 3 });
      }
    }
  }
  const glass = many(380, 492, (s) => s.quad([0.32, 0, 0], [-0.32, 0, 0], [-0.32, 0.8, 0], [0.32, 0.8, 0], "#ffffff"), panes.length, { mat: basic({ color: "#ffd98a", side: 2 }) });
  move(380, 492, (b) => {
    panes.forEach((q, i) => {
      const on = world.calm ? (b > q.at ? 1 : 0) : clamp01(b - q.at);
      set(glass, i, q.x, q.y, q.z, q.ry, on ? back(on) : 0);
    });
    dirty(glass);
  });

  // The sky: everything here rides with the camera
  const { layer, place, camera } = skyLayer(kit, 336, END);
  const at = camera.position.clone();
  const flatMat = (o) => basic({ fog: false, ...o });
  const disc = (s, r, inner, rim, sides = 32) => {
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * 6.283, c = ((i + 1) / sides) * 6.283;
      s.tri([0, 0, 0], [Math.cos(a) * r, Math.sin(a) * r, 0], [Math.cos(c) * r, Math.sin(c) * r, 0], inner, rim, rim);
    }
  };
  const inSky = (from, to, draw, mat) => {
    const mesh = loose(from, to, 0, 0, 0, draw, { shadow: false, mat });
    mesh.frustumCulled = false;
    layer.add(mesh);
    return mesh;
  };
  const skyMany = (from, to, draw, n, mat) => {
    const mesh = many(from, to, draw, n, { mat });
    layer.add(mesh);
    return mesh;
  };

  // The sun sinking into the cloud
  const sunMat = flatMat({ vertexColors: true });
  const sun = inSky(336, 424, (s) => disc(s, 2.9 * BIG, "#fff0b8", "#ffb45a"), sunMat);
  const sunGlow = inSky(336, 424, (s) => glow(s, 8 * BIG, "#a0502c", false, 24), light({ opacity: 0.6 }));
  sun.userData.beam = { colour: [1, 0.72, 0.42] };
  move(336, 424, (b) => {
    const down = ease(b, 352, 416);
    place(0.66, 0.84 - down * 0.36, FAR, at);
    sun.position.copy(at);
    sunGlow.position.copy(place(0.66, 0.84 - down * 0.36, FAR + 0.5, at));
    sunMat.color.setRGB(1, 1 - down * 0.45, 1 - down * 0.6);
    const seen = ease(b, 340, 350) * (1 - ease(b, 408, 420));
    sun.scale.setScalar(seen);
    sunGlow.material.opacity = 0.6 * seen;
  });

  // First stars, then a sky full of them
  const STARS = 110;
  const specks = Array.from({ length: STARS }, (_, i) => ({ u: pick(-1, 1), v: pick(0.3, 0.99), s: BIG * pick(0.08, 0.2) * (i % 11 ? 1 : 1.9), k: rand() * 6.28, on: 414 + (i < 14 ? i * 0.8 : 12 + rand() * 30) }));
  const stars = skyMany(408, END, (s) => glow(s, 1, "#ffffff", false, 4), STARS, flatMat({ color: "#eef2ff", transparent: true, depthWrite: false }));
  move(408, END, (b) => {
    specks.forEach((q, i) => {
      place(q.u, q.v, FAR + 2, at);
      const twinkle = world.calm ? 1 : 1 + Math.sin(b * 0.8 + q.k * 3) * 0.3;
      set(stars, i, at.x, at.y, at.z, 0, q.s * twinkle * ease(b, q.on, q.on + 3));
    });
    dirty(stars);
  });

  // A big moon
  const moonMat = flatMat({ vertexColors: true });
  const moon = inSky(430, END, (s) => {
    disc(s, 2.5 * BIG, "#fffbe8", "#e8e4d8");
    for (const [x, y, r] of [[-0.8, 0.6, 0.55], [0.6, -0.3, 0.75], [0.2, 1.3, 0.3], [-0.5, -1.2, 0.4], [1.3, 0.8, 0.28]]) {
      s.at({ x: x * BIG, y: y * BIG, z: 0.3 }, () => disc(s, r * BIG, "#d8d4d0", "#e4e0d8", 14));
    }
  }, moonMat);
  const moonGlow = inSky(430, END, (s) => glow(s, 6.5 * BIG, "#4a5a98", false, 28), light({ opacity: 0.8 }));
  moon.userData.beam = { colour: [0.6, 0.7, 1], strength: 0.6 };
  move(430, END, (b) => {
    const up = ease(b, 436, 470), in_ = ease(b, 436, 450);
    moon.position.copy(place(0.6, 0.52 + up * 0.22, FAR, at));
    moonGlow.position.copy(place(0.6, 0.52 + up * 0.22, FAR + 0.4, at));
    moon.scale.setScalar(in_);
    moonGlow.material.opacity = 0.8 * in_;
  });

  // Northern lights, two ribbons that move slowly
  const STEPS = 40;
  const ribbons = [[0.72, "#2f9a78", 0], [0.86, "#6a48a8", 2.3]].map(([v, colour, k], n) => {
    const mesh = inSky(440, END, (s) => {
      for (let i = 0; i < STEPS; i++) {
        s.quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], colour, "#000000");
        s.quad([0, -1, 0], [1, -1, 0], [1, 0, 0], [0, 0, 0], "#000000", colour);
      }
    }, light({ opacity: 0, side: 2 }));
    return { mesh, v, k, n };
  });
  move(440, END, (b) => {
    const t = still(b) / 16;
    for (const q of ribbons) {
      const pos = q.mesh.geometry.attributes.position;
      const edge = (i) => {
        const u = -1.15 + (i / STEPS) * 2.3;
        const foot = q.v + Math.sin(u * 2.6 + t * 1.3 + q.k) * 0.07 + Math.sin(u * 6 - t * 2 + q.k) * 0.02;
        const tall = 0.14 + 0.05 * Math.sin(u * 4.5 + t * 2.4 + q.k * 2);
        const d = FAR + 4 + q.n;
        return [place(u, foot, d, at).toArray(), place(u, foot + tall, d, at).toArray(), place(u, foot - 0.05, d, at).toArray()];
      };
      let a = edge(0), n = 0;
      for (let i = 0; i < STEPS; i++) {
        const c = edge(i + 1);
        for (const p of [a[0], c[0], c[1], a[0], c[1], a[1], a[2], c[2], c[0], a[2], c[0], a[0]]) pos.setXYZ(n++, ...p);
        a = c;
      }
      pos.needsUpdate = true;
      q.mesh.material.opacity = 0.5 * ease(b, 446 + q.n * 6, 460 + q.n * 6);
    }
  });

  // Constellations drawing themselves, looking back at the story: a boat, a plane, a bird
  const FIGURES = [
    { from: 448, u: -0.56, v: 0.56, pts: [[-1, 0], [-0.6, -0.45], [0.6, -0.45], [1, 0], [0, 0], [0, 1.2], [0.75, 0.25]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [4, 5], [5, 6], [6, 4]] },
    { from: 456, u: 0.62, v: 0.45, pts: [[1.2, 0.25], [0.2, 0.05], [-1.1, -0.2], [-1.35, 0.4], [-0.35, -0.85], [-0.2, 0.9]], lines: [[0, 1], [1, 2], [2, 3], [1, 4], [4, 0], [1, 5], [5, 0]] },
    { from: 464, u: -0.54, v: 0.82, pts: [[-1.4, 0.5], [-0.7, 0.6], [0, 0], [0.7, 0.6], [1.4, 0.5], [0, -0.35]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [2, 5]] },
  ];
  const WIDE = 3 * BIG;
  const dots = skyMany(444, END, (s) => {
    glow(s, 1, "#ffffff", false, 4);
  }, FIGURES.reduce((n, f) => n + f.pts.length, 0), flatMat({ color: "#fff6c8", transparent: true, depthWrite: false }));
  const strokes = skyMany(444, END, (s) => s.quad([0, -0.5, 0], [1, -0.5, 0], [1, 0.5, 0], [0, 0.5, 0], "#ffffff"), FIGURES.reduce((n, f) => n + f.lines.length, 0), flatMat({ color: "#a8c4ff", transparent: true, opacity: 0.8, depthWrite: false, side: 2 }));
  move(444, END, (b) => {
    let d = 0, l = 0;
    for (const f of FIGURES) {
      place(f.u, f.v, FAR - 1, at);
      const cx = at.x, cy = at.y, z = at.z;
      f.pts.forEach(([x, y], i) => set(dots, d++, cx + x * WIDE, cy + y * WIDE, z, 0, 0.36 * BIG * ease(b, f.from + i * 0.4, f.from + i * 0.4 + 1)));
      f.lines.forEach(([p, q], i) => {
        const [x0, y0] = f.pts[p], [x1, y1] = f.pts[q];
        // One line after another, a bar and a half for each figure
        const grown = world.calm ? (b > f.from + 2 ? 1 : 0) : clamp01((b - f.from - 2 - i * 0.6) / 0.6);
        const long = Math.hypot(x1 - x0, y1 - y0) * WIDE * grown;
        set(strokes, l++, cx + x0 * WIDE, cy + y0 * WIDE, z, 0, long, long ? 0.09 * BIG : 0, 1, 0, Math.atan2(y1 - y0, x1 - x0));
      });
    }
    dirty(dots, strokes);
  });

  // A shooting star at the start of each bar
  const falls = Array.from({ length: 9 }, (_, i) => ({ at: 448 + i * 4, u: (i % 2 ? 1 : -1) * pick(0.15, 0.9), v: pick(0.76, 0.96), way: i % 2 ? -1 : 1 }));
  const streak = skyMany(440, END, (s) => s.tri([0.2, 0, 0], [-5, 0, 0], [0, 0.16, 0], "#ffffff", "#000000", "#ffffff").tri([0.2, 0, 0], [0, -0.16, 0], [-5, 0, 0], "#ffffff", "#ffffff", "#000000"), 1, light({ side: 2 }));
  move(440, END, (b) => {
    const f = falls.findLast((q) => b >= q.at && b < q.at + 1.8);
    if (!f || world.calm) set(streak, 0, 0, 0, -FAR, 0, 0);
    else {
      const t = (b - f.at) / 1.8;
      place(f.u + f.way * t * 0.55, f.v - t * 0.2, FAR - 2, at);
      set(streak, 0, at.x, at.y, at.z, 0, Math.sin(t * Math.PI) * BIG, Math.sin(t * Math.PI) * BIG, 1, 0, f.way > 0 ? -0.35 : Math.PI + 0.35);
    }
    dirty(streak);
  });

  // The pyramid's own light, growing as the line comes home, with lanterns rising round it
  const { x, y, z } = level.pyramid;
  const aura = light({ opacity: 0 });
  const halo = loose(440, END, x + 30, y + 12, z + 30, (s) => glow(s, 34, "#8a6a30", false, 36), { shadow: false, mat: aura });
  halo.rotation.y = -Math.PI * 0.75;
  const RISING = 70;
  const home = Array.from({ length: RISING }, (_, i) => {
    const a = i * 2.39996, r = pick(21, 33);
    return { x: x + 15 + Math.cos(a) * r, z: z + 15 + Math.sin(a) * r, y: y + pick(-9, 3), s: pick(0.6, 1.1), at: 462 + rand() * 24, k: rand() * 6 };
  }).filter((q) => free(q.x, q.z, 2.5));
  const sky = many(456, END, (s) => s.pole([0, -0.5, 0], [0, 0.5, 0], 0.34, "#ffffff", 0.46, 6), home.length, { mat: basic({ color: "#ffd27a" }) });
  move(440, END, (b) => { aura.opacity = 0.35 * ease(b, 452, 470) + 0.55 * ease(b, 478, 490); });
  move(456, END, (b) => {
    home.forEach((q, i) => {
      const t = world.calm ? 8 : Math.max(0, b - q.at);
      set(sky, i, q.x + Math.sin(still(b) * 0.2 + q.k), q.y + t * 0.3, q.z, q.k, q.s * ease(b, q.at, q.at + 3));
    });
    dirty(sky);
  });
}
