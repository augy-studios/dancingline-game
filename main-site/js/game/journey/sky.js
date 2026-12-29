// The Journey: the garden in the sky

import { Color, Mesh, PlaneGeometry } from "../../../vendor/three.min.js";
import * as props from "../props.js";
import { Sculpt } from "../sculpt.js";
import { ease, FIRST, glow } from "./kit.js";

const GRASS = "#cdee84", CLIFF = "#8d9793", PALE = "#a6b0ac";

export function sky(kit) {
  const { world, level, rand, pick, any, centre, beside, group, solid, flat, basic, part, parts, cut, of, move, on, loose, cloud } = kit;

  /* The garden in the sky */

  part(200, 226, (s) => {
    const g = level.segments.find((q) => Math.abs(q.beat - FIRST - 209.5) < 0.01);
    const p = { x: g.x, z: g.z };
    s.at({ x: p.x, y: -0.12, z: p.z, ry: g.dir === 0 ? 0 : -Math.PI / 2 }, () => props.ladder(s, g.len, 3.2, true));
    // Ropes that hold it
    for (const [x, z, y] of [[-60, 40, -3], [-60, 44, -6], [-58, 48, -9]]) s.pole([p.x + 6, -0.2, p.z], [p.x + x, y, p.z + z], 0.07, "#8f8579", 0.07, 3);
  });
  part(196, 236, () => {
    const s = new Sculpt();
    props.airship(s, rand);
    const p = beside(213.5, -19, 9);
    const mesh = loose(s, p.x, 5, p.z, Math.PI / 4 + 2.4);
    mesh.rotation.order = "YXZ";
    move(196, 236, (b, t) => {
      mesh.position.y = 5 + Math.sin(t * 0.7) * 0.5 + Math.max(0, b - 214) * 0.12;
      mesh.rotation.z = Math.sin(t * 0.5) * 0.02;
    });
    return [mesh];
  });

  // Rocks that hold the path up, on either side of it
  part(204, 300, (s) => {
    for (const [from, to] of [[218, 234.5], [256.5, 268.5]]) {
      for (const c of cut(from, to, { size: 4.6, reach: 7.4, gap: 0.05 })) {
        if (rand() < 0.25) continue;
        const off = Math.abs(c.across);
        s.prism(c.poly, -pick(7, 14), off < 4.5 ? pick(-0.5, -0.1) : pick(-1.8, 0.9), { cap: rand() < 0.35 ? GRASS : any(["#9aa39f", PALE]), high: "#8a938f", low: "#a8aaa4", grow: pick(0.7, 0.98), slope: pick(-0.16, 0.16) });
      }
    }
    // The lawn: one long strip that takes the whole zigzag
    const a = centre(234.2), b = centre(256.2);
    const lawn = (p, k) => [p.x + k * 5.9 * Math.SQRT1_2, p.z - k * 5.9 * Math.SQRT1_2];
    s.prism([lawn(a, 1), lawn(b, 1), lawn(b, -1), lawn(a, -1)], -1.7, -0.28, { cap: GRASS, high: "#98b551", low: "#7d8a63" });
    s.prism([lawn(a, 0.86), lawn(b, 0.86), lawn(b, -0.86), lawn(a, -0.86)], -5, -1.7, { cap: CLIFF, high: CLIFF, low: PALE, grow: 1 });
    // The ground the pyramid stands on
    const { x, z, size } = level.pyramid, mid = size / 2;
    s.at({ x: x + mid, y: -0.12, z: z + mid }, () => props.island(s, rand, size * 1.75, 24, GRASS, CLIFF, "#b98c80"));
  });

  const cliffs = (s, from, to) => {
    for (let b = from; b < to; b += 7) {
      for (const side of [-1, 1]) {
        for (const [near, top] of [[46, -10], [72, -7]]) {
          const p = beside(b, side * (near + pick(0, 6)), pick(-6, 6));
          const w = pick(24, 34), d = pick(22, 34);
          const poly = Array.from({ length: 6 }, (_, i) => {
            const t = (i / 6) * 6.283 + 0.4, r = 0.8 + rand() * 0.35;
            return [p.x + (Math.cos(t) * w * r) / 1.6, p.z + (Math.sin(t) * d * r) / 1.6];
          });
          s.prism(poly, -60, top + pick(-2, 2), { cap: GRASS, high: "#99a29d", low: PALE, grow: 1 });
          if (rand() < 0.6) {
            const q = beside(b + 2, side * (near - pick(5, 9)), pick(-4, 4));
            s.at({ x: q.x, y: top - pick(3, 9), z: q.z, ry: Math.PI / 4 }, () => s.box(pick(4, 9), 0.9, pick(3, 6), GRASS, "#99a29d", PALE));
          }
        }
      }
    }
  };
  part(196, 252, (s) => cliffs(s, 214, 247), { shadow: false });
  part(222, 400, (s) => {
    cliffs(s, 249, 292);
    const { x, z } = level.pyramid;
    for (const [across, ahead, w, h] of [[-46, 74, 46, 46], [38, 86, 52, 40], [-4, 110, 60, 60], [80, 70, 50, 34], [-92, 66, 60, 40]]) {
      s.at({ x: x + (ahead + across) * 0.7, y: -10, z: z + (ahead - across) * 0.7 }, () => s.rock(rand, w, h * 1.5, w, "#b4bfbc", { low: "#cfdad8", rough: 0.35 }));
    }
  }, { shadow: false });
  part(204, 262, (s) => {
    // Small islands ahead of the garden, and the lower one with its own bridge
    for (const [b, across, ahead, y, w] of [[224, 9, 34, 5, 7], [226, -4, 40, 7, 5], [230, 3, 44, 9, 5], [236, 20, 10, 3, 7], [228, 16, 20, 1, 8]]) {
      s.at({ ...beside(b, across + 9, ahead), y, ry: rand() * 6 }, () => props.island(s, rand, w, w * 1.5, "#d3e07c", "#c8a494", "#e07a5a"));
    }
    const low = beside(247, -20, 0), far = beside(228, -19, 0);
    s.at({ x: low.x, y: -7, z: low.z }, () => props.island(s, rand, 19, 9, "#cdeb93", PALE, "#b8c4c0"));
    s.at({ x: far.x, y: -7.4, z: far.z, ry: -Math.atan2(low.z - far.z, low.x - far.x) }, () => props.ladder(s, Math.hypot(low.x - far.x, low.z - far.z) - 8, 3, true));
  }, { shadow: false });

  // Daisies, never on the path
  {
    const s = new Sculpt();
    props.daisy(s);
    const spots = [];
    const free = (x, z, r) => level.tiles.every((t) => x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r);
    for (let i = 0; i < 260 && spots.length < 62; i++) {
      const p = beside(pick(234.6, 256), pick(-5, 5));
      if (free(p.x, p.z, 0.55) && spots.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 1.7)) spots.push({ ...p, y: -0.3 });
    }
    const { x, z, size } = level.pyramid;
    for (let i = 0; i < 26; i++) {
      const across = pick(-13, 13);
      spots.push({ x: x + (across - 3) * 0.7 + pick(-1, 2), y: -0.15, z: z + (-across - 3) * 0.7 + pick(-1, 2), far: size });
    }
    const mesh = world.instanced(s.geometry(), flat, spots.length);
    spots.forEach((p, i) => {
      const k = pick(0.85, 1.35);
      world.place(mesh, i, p.x, p.y, p.z, k, 1, k, rand() * 6.28);
    });
    mesh.castShadow = true;
    group.add(mesh);
    parts.push({ from: 214, to: 400, meshes: [mesh] });
  }

  // The low sun
  const sun = new Mesh(new PlaneGeometry(150, 150), basic({ map: glow("#ffb48c"), transparent: true, opacity: 0.95, depthWrite: false, fog: false }));
  sun.renderOrder = 2;
  group.add(sun);
  parts.push({ from: 205, to: 270, meshes: [sun] });
  move(205, 270, (b) => {
    const p = beside(b, 26 + ease(b, 222, 262) * 34, 84);
    sun.position.set(p.x, 14, p.z);
    sun.quaternion.copy(world.camera.quaternion);
    sun.material.opacity = 0.95 * ease(b, 206, 213) * (1 - ease(b, 262, 270));
  });

  /* Butterflies */

  const wings = new Sculpt();
  for (const k of [-1, 1]) {
    const w = (a, b, c) => (k > 0 ? wings.tri(a, b, c, "#ffffff") : wings.tri(a, c, b, "#ffffff"));
    w([0, 0, 0], [k * 0.75, 0, -0.65], [k * 0.7, 0, 0.12]);
    w([0, 0, 0], [k * 0.7, 0, 0.12], [k * 0.45, 0, 0.62]);
  }
  const flutter = cloud(234, 400, wings.geometry(), basic({ color: "#ffffff" }), 110, [58, 17, 58], (d, t, b) => {
    const k = (0.4 + d.k * 0.6) * ease(b, 235, 239);
    const flap = Math.abs(Math.sin(t * (9 + d.k * 4) + d.i));
    return {
      dx: Math.sin(t * 0.8 + d.i) * 2.5, dy: Math.sin(t * 1.3 + d.i * 2) * 1.4 + t * 0.3, dz: Math.cos(t * 0.7 + d.i * 3) * 2.5,
      rx: 0.7, ry: d.i + t * (d.k - 0.5) * 1.4, rz: 0.2, sx: k * (0.25 + flap * 0.75), sy: k, sz: k,
    };
  });
  const tint = new Color();
  for (let i = 0; i < 110; i++) flutter.setColorAt(i, tint.set(any(["#f3981c", "#f3981c", "#ea5148", "#f7dd8c", "#ffffff", "#ffffff"])));

  // Balloons let go when the line is inside.
  const end = level.pyramid;
  const party = new Sculpt();
  props.balloon(party, rand, "#ffffff", 2.4);
  const bunch = world.instanced(party.geometry(), solid, 30);
  for (let i = 0; i < 30; i++) bunch.setColorAt(i, tint.set(i === 4 ? "#ee4438" : any(["#f3e2a0", "#efd58c", "#f7ebbd"])));
  group.add(bunch);
  parts.push({ from: 272, to: 400, meshes: [bunch] });

  let rising = 0, last = 0;
  move(272, 400, (b, t) => {
    const dt = Math.max(0, t - last);
    last = t;
    rising = b > 274.6 ? rising + dt : 0;
    if (rising) {
      for (let i = 0; i < 30; i++) {
        const y = (rising - (i % 10) * 0.22) * (3.6 + (i % 4) * 0.5);
        const wide = Math.max(0, y) * 0.16;
        const k = y > 0 ? 1 : 0;
        world.place(bunch, i, end.x + end.size / 2 + Math.cos(i * 2.4) * wide, end.tall * 0.5 + y, end.z + end.size / 2 + Math.sin(i * 2.4) * wide, k, k, k);
      }
      bunch.instanceMatrix.needsUpdate = true;
    }
  });
}
