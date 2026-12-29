// Scenery for The Journey: ice, open sea, black rocks, desert, a crystal canyon and a garden in the sky.

import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, Euler, Float32BufferAttribute, Group, IcosahedronGeometry,
  Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3,
} from "../../vendor/three.min.js";
import { DIRS, mulberry32 } from "./level.js";
import * as props from "./props.js";
import { around, painted, pieces, Sculpt, shade, shrink } from "./sculpt.js";

const FIRST = 11.6325;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => v * v * (3 - 2 * v);
const ease = (t, a, b) => smooth(clamp01((t - a) / (b - a)));

const SNOW = "#f8fdff", GREY = "#a9b0b5", CYAN = "#19b3c9", ICE = "#46cdec";
const SLATE = "#4b5e71", DARK = "#232c37";
const SAND = "#f8b154", MESA = "#fd9d54", MESA_LOW = "#a35a30";
const NAVY = "#5c679c", NAVY_LOW = "#343b62", CRIMSON = "#ff2e51", PLUM = "#6e3a4d";
const GRASS = "#cdee84", CLIFF = "#8d9793", PALE = "#a6b0ac";

const WALKERS = 5; // feet per bear and its body

function glow(colour, middle = "#ffffff") {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fill.addColorStop(0, middle);
  fill.addColorStop(0.18, colour);
  fill.addColorStop(0.5, `${colour}66`);
  fill.addColorStop(1, `${colour}00`);
  g.fillStyle = fill;
  g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function buildJourney(world) {
  const { level } = world;
  const rand = mulberry32(level.def.seed);
  const pick = (a, b) => a + rand() * (b - a);
  const any = (list) => list[Math.floor(rand() * list.length)];
  const { spot, centre, beside } = around(level, FIRST);
  const group = new Group();
  const solid = world.haze.add(painted());
  const flat = world.haze.add(painted({ emissive: "#000000" }));
  const owned = [solid, flat];
  const basic = (o) => {
    const m = new MeshBasicMaterial(o);
    owned.push(m);
    return m;
  };

  // Parts of the level, each drawn only around its own beats.
  const parts = [];
  const part = (from, to, draw, { shadow = true } = {}) => {
    const s = new Sculpt();
    const extra = draw(s) ?? [];
    const meshes = [...(s.pos.length ? [s.mesh(solid, shadow)] : []), ...extra];
    meshes.forEach((m) => group.add(m));
    parts.push({ from, to, meshes });
  };
  // The end beats also catch everything beyond them, so those pieces are dropped.
  const cut = (from, to, o) => pieces(level, { first: FIRST, from, to, size: 9, reach: 26, gap: 0.6, rand, ...o })
    .filter((c) => c.beat > from && c.beat < to);
  // A boulder that fits where a piece of ground was cut
  const boulder = (s, c, tall, y, colour, low, wide = 1) => {
    const w = Math.sqrt(c.size) * wide;
    s.at({ x: c.x, y, z: c.z, ry: rand() * 6 }, () => s.rock(rand, w * pick(1, 1.25), tall * 2, w * pick(0.9, 1.1), colour, { low, rough: 0.34 }));
  };
  // Whether something this wide and tall would stand between the camera and the line
  const hides = (x, z, wide, tall, from, to) => {
    for (let b = from; b < to; b += 0.5) {
      const p = spot(b), r = world.rig(b + FIRST);
      const yaw = (r.yaw * Math.PI) / 180, pitch = (r.pitch * Math.PI) / 180;
      const cx = -Math.sin(yaw) * Math.cos(pitch) * r.dist, cz = -Math.cos(yaw) * Math.cos(pitch) * r.dist;
      for (let k = 0.1; k < 1.05; k += 0.1) {
        if (Math.sin(pitch) * r.dist * k < tall && Math.hypot(p.x + cx * k - x, p.z + cz * k - z) < wide) return true;
      }
    }
    return false;
  };
  const movers = []; // { from, to, move(beat, seconds) }
  const move = (from, to, fn) => movers.push({ from, to, move: fn });
  const on = (beat) => {
    const p = spot(beat);
    return { ...p, ry: p.dir === 0 ? 0 : -Math.PI / 2 };
  };
  const loose = (s, x, y, z, ry = 0) => {
    const mesh = s.mesh(solid);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    return mesh;
  };

  /* Ice */

  const floe = (s, poly, top, deep = false) => {
    s.prism(poly, 0.1, top, { cap: SNOW, high: GREY, low: "#9fc3cc" });
    // A bright line where it meets the water
    s.prism(poly, -0.5, 0.12, { cap: CYAN, high: "#5fdbe4", low: deep ? "#1893a5" : CYAN, grow: 1.02 });
  };
  // Ice glows, so each side keeps its own tone instead of the light's
  const icy = world.haze.add(basic({ vertexColors: true }));
  const berg = (s, poly, top, grow = 1.12) => {
    const from = s.pos.length;
    s.prism(poly, -0.6, top, { cap: "#fbfeff", high: "#eceff1", low: "#12b4de", grow });
    const sides = (s.pos.length - from) / 9;
    for (let i = poly.length - 2, k = 1; i < sides; i++) {
      if ((i - poly.length) % 2 === 0) k = pick(0.8, 1.04);
      for (let j = 0; j < 9; j++) s.col[from + i * 9 + j] *= k;
    }
    s.prism(poly, -0.5, 0.1, { cap: ICE, high: "#7eebfa", low: CYAN, grow: 1.02 });
  };

  part(-20, 68, (s) => {
    for (const c of cut(-13, 58, { size: 10.5, reach: 62, gap: 0 })) {
      // One white shore either side, and loose floes between
      if (Math.abs(c.across) > 16) {
        s.prism(c.poly, -0.6, 3, { cap: SNOW, high: "#f0f5f7", low: c.across > 0 ? "#8a8f93" : "#dbe3e6" });
      } else {
        const poly = shrink(c.poly, pick(0.2, 0.7));
        if (poly.length > 2) floe(s, poly, pick(0.75, 1.05));
      }
    }
  });
  part(-20, 70, () => {
    const s = new Sculpt(), low = new Sculpt();
    const block = (beat, across, ahead, w, d, tall, turn) => {
      const p = beside(beat, across, ahead);
      const poly = Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * 6.283, r = 0.85 + rand() * 0.25;
        const x = Math.cos(a) * w * 0.5 * r, z = Math.sin(a) * d * 0.5 * r;
        return [p.x + x * Math.cos(turn) - z * Math.sin(turn), p.z + x * Math.sin(turn) + z * Math.cos(turn)];
      });
      berg(s, poly, tall);
    };
    block(3, 17, 1, 17, 14, 8.5, 0.4);
    block(19, -18, 2, 19, 14, 9, 1);
    block(38, 24, 4, 14, 12, 6, 0.2);
    block(47, -25, 2, 15, 12, 7, 0.9);
    // The wall ahead, split by a channel
    for (const c of cut(56.5, 66, { size: 11, reach: 30, gap: 0 })) {
      if (c.beat < 59.5 || c.beat > 65.4) continue;
      const tall = pick(9, 13), wide = Math.sqrt(c.size) * 0.85;
      if (hides(c.x, c.z, wide, tall, 60, 74)) floe(low, c.poly, 0.9);
      else berg(s, c.poly, tall, pick(0.97, 1.05));
    }
    return [s.mesh(icy, false), low.mesh(solid)];
  });

  // Wheels turning under the water at the start
  const under = basic({ color: "#1c8f9e", transparent: true, opacity: 0.45, depthWrite: false });
  const gear = (r, teeth) => {
    const pos = [];
    const ring = (a, r0, r1, wide) => {
      const p = (k, q) => [Math.cos(k) * q, 0, Math.sin(k) * q];
      const [A, B, C, D] = [p(a, r0), p(a + wide, r0), p(a + wide, r1), p(a, r1)];
      pos.push(...A, ...C, ...B, ...A, ...D, ...C);
    };
    for (let i = 0; i < teeth * 2; i++) ring((i / teeth) * Math.PI, r * 0.68, r * (i % 2 ? 0.86 : 1), Math.PI / teeth + 0.002);
    for (let i = 0; i < 24; i++) ring((i / 12) * Math.PI, 0, r * 0.2, Math.PI / 12 + 0.002);
    for (let i = 0; i < 6; i++) ring((i / 3) * Math.PI - 0.07, r * 0.15, r * 0.7, 0.14);
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
    return geo;
  };
  part(-20, 16, () => [[-9, 4, 0, 4.6, 12], [-9, -4, -4, 3.4, 10], [-5, 5, 2, 3, 9], [-3, -5, 0, 4, 11], [1, 3, -3, 3.4, 10], [5, -6, 0, 3, 9]].map(([b, across, ahead, r, teeth], i) => {
    const mesh = new Mesh(gear(r, teeth), under);
    const p = beside(b, across, ahead);
    mesh.position.set(p.x, -0.06 + i * 0.004, p.z);
    move(-20, 16, (beat, t) => { mesh.rotation.y = t * 0.5 * (i % 2 ? 1 : -1) * (4 / r); });
    return mesh;
  }));

  // A polar bear and her cub, walking along the floe
  part(8, 52, () => {
    const meshes = [];
    [[29, 10.5, 3, 1.25, 0], [29.5, -7.4, 4, 0.62, 1.2]].forEach(([beat, across, ahead, size, phase]) => {
      const bear = [new Sculpt(), ...Array.from({ length: WALKERS - 1 }, () => new Sculpt())];
      props.bearBody(bear[0], rand);
      bear.slice(1).forEach((s) => props.bearLeg(s));
      const made = bear.map((s) => s.mesh(solid));
      meshes.push(...made);
      const p = beside(beat, across, ahead);
      const face = -Math.PI / 4 - Math.PI / 2 + (size < 1 ? 2.5 : -0.35);
      const fx = Math.cos(face), fz = -Math.sin(face);
      move(8, 52, (b, t) => {
        const gone = (b - beat) * 0.16 * size;
        const X = p.x + fx * gone, Z = p.z + fz * gone;
        made[0].position.set(X, 0.95 + Math.abs(Math.sin(t * 2.6 + phase)) * 0.08 * size, Z);
        made[0].rotation.y = face;
        made[0].scale.setScalar(size);
        [[1.4, 0.7], [1.4, -0.7], [-1.5, 0.7], [-1.5, -0.7]].forEach(([lx, lz], i) => {
          const leg = made[i + 1];
          leg.position.set(X + (fx * lx + fz * lz) * size, 0.95 + 1.5 * size, Z + (fz * lx - fx * lz) * size);
          leg.rotation.order = "YXZ";
          leg.rotation.y = face;
          leg.rotation.z = Math.sin(t * 2.6 + phase + (i % 3 === 0 ? 0 : Math.PI)) * 0.32;
          leg.scale.setScalar(size);
        });
      });
    });
    return meshes;
  });

  /* Open sea */

  part(52, 108, (s) => {
    // Loose floes at the corners, and pale shallows
    for (const c of cut(66, 95, { size: 7.5, reach: 13, gap: 1.2 })) {
      if (rand() < 0.36 && Math.abs(c.beat - 91) > 3) floe(s, c.poly, pick(0.8, 1.7), true);
    }
    const shallow = basic({ map: glow("#a9d1ac", "#b9dcb6"), transparent: true, opacity: 0.8, depthWrite: false });
    return [[86, 13, -4, 11], [95, 14, -2, 13], [76, 18, -8, 9], [103, 15, 0, 9]].map(([b, across, ahead, r]) => {
      const mesh = new Mesh(new PlaneGeometry(r * 3, r * 3).rotateX(-Math.PI / 2), shallow);
      const p = beside(b, across, ahead);
      mesh.position.set(p.x, -0.2, p.z);
      return mesh;
    });
  });

  const bob = (mesh, from, to, y, phase, far = 1) => move(from, to, (b, t) => {
    mesh.position.y = y + Math.sin(t * 0.9 + phase) * 0.22 * far;
    mesh.rotation.x = Math.sin(t * 0.7 + phase) * 0.035 * far;
    mesh.rotation.z = Math.cos(t * 0.55 + phase) * 0.025 * far;
  });
  [[79.5, -16, 1, 0.35], [92.5, -14, 0, 0.3]].forEach(([beat, across, ahead, turn], i) => part(56, 104, () => {
    const s = new Sculpt();
    props.ship(s, rand);
    const p = beside(beat, across, ahead);
    const mesh = loose(s, p.x, -0.9, p.z, Math.PI / 4 + turn + Math.PI);
    mesh.rotation.order = "YXZ";
    bob(mesh, 56, 104, -0.9, i * 2);
    return [mesh];
  }));

  // A whale passing underneath
  part(60, 84, () => {
    const pos = [];
    const body = [[5.6, 0], [4.4, 1.1], [1.5, 1.55], [-2.5, 0.8], [-5, 0.25], [-6.8, 1.9], [-6.1, 0], [-6.8, -1.9], [-5, -0.25], [-2.5, -0.8], [1.5, -1.55], [4.4, -1.1]];
    body.forEach((p, i) => {
      const q = body[(i + 1) % body.length];
      pos.push(0, 0, 0, q[0], 0, q[1], p[0], 0, p[1]);
    });
    for (const k of [-1, 1]) pos.push(...(k > 0 ? [2.4, 0, 1.3, -0.6, 0, 3.9, 0.8, 0, 1.3] : [2.4, 0, -1.3, 0.8, 0, -1.3, -0.6, 0, -3.9]));
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
    const mesh = new Mesh(geo, basic({ color: "#2b93a3", transparent: true, opacity: 0.4, depthWrite: false }));
    move(60, 84, (b, t) => {
      const p = beside(68.5, -7 + (b - 68) * 0.9, -5 + (b - 68) * 1.2);
      mesh.position.set(p.x, -0.08, p.z);
      mesh.rotation.y = -0.15 + Math.sin(t * 1.4) * 0.07;
      mesh.scale.set(1.3, 1, 1.3 + Math.sin(t * 1.4) * 0.08);
    });
    return [mesh];
  });

  /* Black rocks and the storm */

  const slab = (s, poly, top, o = {}) => {
    s.prism(poly, -0.6, top, { cap: any([SLATE, "#465869", "#526679"]), high: shade(SLATE, 0.62), low: DARK, ...o });
    s.prism(poly, -0.6, -0.02, { cap: "#b9f1ee", high: "#b9f1ee", low: "#7fc6cc", grow: 1.025 });
  };
  part(80, 112.5, (s) => {
    // Spikes that lean out over the way
    for (const [b, across, long, tall] of [[106.5, -12, 13, 5], [109.5, 12, 12, 5]]) {
      const p = beside(b, across, 0), q = beside(b, across - Math.sign(across) * long, 5);
      for (let i = 0; i < 4; i++) s.pole([p.x + i, 0, p.z + i * 0.6], [q.x + i * 0.9, tall + i * 0.7, q.z - i], 1.7 - i * 0.2, i % 2 ? "#3d4c5c" : SLATE, 0.2, 4);
    }
  });
  part(80, 126, (s) => {
    for (const c of cut(97, 122, { size: 7.5, reach: 27, gap: 1 })) {
      const off = Math.abs(c.across), storm = c.beat > 111.5;
      if (off > 9 && !storm && c.beat > 98) slab(s, c.poly, pick(4, 13) * (off > 15 ? 1.3 : 0.8), { grow: pick(0.75, 0.95), slope: pick(-0.12, 0.12) });
      else if (rand() < (storm ? 0.42 : 0.92)) slab(s, c.poly, pick(0.7, 1.7), { slope: pick(-0.05, 0.05) });
    }
    for (const [b, across, w, tall] of [[131, 34, 40, 6], [128, -22, 46, 8], [138, 6, 34, 6]]) {
      const p = beside(118, 0), d = b - 118;
      s.at({ x: p.x + d * 3.6 + across * 0.7, y: -1, z: p.z + d * 3.6 - across * 0.7, ry: Math.PI / 4 }, () => s.rock(rand, 14, tall * 2, w, "#ffffff", { low: "#5fc6d6", rough: 0.35 }));
    }
    return [[119.5, 7, 6, 0.4], [118, -12, 4, 2.4]].map(([b, across, ahead, turn], i) => {
      const w = new Sculpt();
      props.wreck(w, rand);
      const p = beside(b, across, ahead);
      const mesh = loose(w, p.x, -1.4, p.z, turn);
      mesh.rotation.order = "YXZ";
      bob(mesh, 100, 126, -1.4, i * 3, 2);
      return mesh;
    });
  });

  /* Desert */

  part(123.5, 178, (s) => {
    // Sand, a little uneven away from the path
    const a = centre(124), step = 7;
    const dune = (x, z) => {
      let far = Infinity;
      for (let b = 120; b < 166; b += 2) {
        const p = centre(b);
        far = Math.min(far, Math.hypot(p.x - x, p.z - z));
      }
      return -1.02 + Math.max(0, far - 9) * 0.09 * (Math.sin(x * 0.07 + 1) + Math.sin(z * 0.09) + 0.5);
    };
    const X0 = a.x - 60, Z0 = a.z - 60, N = 34;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const x = X0 + i * step, z = Z0 + j * step;
        if ((x + z - a.x - a.z) * Math.SQRT1_2 > 40 * level.upb * Math.SQRT1_2) continue;
        const p = (u, w) => [x + u * step, dune(x + u * step, z + w * step), z + w * step];
        s.quad(p(0, 1), p(1, 1), p(1, 0), p(0, 0), SAND);
      }
    }
  });
  part(123.5, 170, (s) => {
    const stand = (b, across, ahead, fn, ry = 0, y = -1) => s.at({ ...beside(b, across, ahead), y, ry }, () => fn(s, rand));
    const gate = on(133.2);
    s.at({ x: gate.x, y: -1, z: gate.z, ry: gate.ry }, () => props.doorway(s));
    stand(128.5, 9, 0, props.rubble, 0.8);
    stand(129.5, 4.6, 5, props.stump, 0.3);
    stand(131.5, 11, 2, props.stump, 1);
    stand(132, -13, 3, props.stump, 0.6);
    stand(134.5, 12, 3, props.rubble, 2);
    stand(136, -12, 4, props.rubble, -0.5);
    stand(139, -13, 3, props.rubble, 0.6);
    stand(135.6, 4.6, 1, (q) => q.at({ s: 1.15 }, () => props.teddy(q, rand)), 2.4, -1);
    [[137.5, 7.5, 0, 5.4], [138.5, -7.5, 2, 6.4], [141, 7, 1, 5.6], [141.6, -7, 1, 6.6], [143, -10, -2, 6], [143.5, 8.5, -1, 5.6],
      [145.5, 8, 2, 6], [146, -8, 2, 6.2], [148.5, 10, 0, 5], [150, -10, 3, 5.2], [142, 15, 4, 6]].forEach(([b, across, ahead, tall]) => stand(b, across, ahead, (q) => props.cactus(q, rand, tall)));
    // Boulders beside the way, then whole mesas
    for (const c of cut(146, 168.6, { size: 6.5, reach: 19, gap: 0.5 })) {
      const off = Math.abs(c.across), late = c.beat > 160;
      if (rand() < (off < 7 ? 0.45 : late ? 0.2 : 0.72)) continue;
      const tall = off < 6 ? pick(0.6, 1.8) : off < 11 ? pick(1.6, 4) : pick(4, 10);
      const tone = any([MESA, "#f79048", "#ffa863"]);
      if (late) s.prism(c.poly, -26, tall - 0.6, { cap: tone, high: "#e08043", low: MESA_LOW, grow: pick(0.68, 0.94), slope: pick(-0.16, 0.16) });
      else boulder(s, c, tall + 0.6, -1, tone, MESA_LOW);
    }
  });
  part(123.5, 150, () => {
    const s = new Sculpt();
    props.balloon(s, rand, "#ff6c43", 9);
    const p = beside(135.6, 5.6, 1.6);
    const mesh = loose(s, p.x, 0, p.z);
    move(123, 150, (b, t) => {
      mesh.rotation.z = Math.sin(t * 0.8) * 0.06;
      mesh.position.y = Math.max(0, b - 138) ** 2 * 0.25;
    });
    return [mesh];
  });

  /* Crystal canyon and pillars */

  part(150, 216, (s) => {
    for (const c of cut(167.8, 184, { size: 6.5, reach: 15, gap: 0.8 })) {
      const off = Math.abs(c.across);
      // Low on the side the camera looks from
      const top = off < 7 ? pick(-1.4, 0.5) : pick(-3, off > 13 ? 6 : 2);
      const red = rand() < 0.42 && off < 17;
      s.prism(c.poly, -34, top, { cap: any([NAVY, "#535e8e", "#6b79a2"]), high: red ? any([CRIMSON, "#c23558"]) : NAVY, low: red ? PLUM : NAVY_LOW, grow: pick(0.72, 1), slope: pick(-0.1, 0.1) });
    }
    // Huge crystals hanging over the pit
    for (const [b, across, ahead, r, h, lean] of [[176, 15, 13, 6, 36, 0.12], [178, 4, 22, 7, 40, -0.05], [180, -14, 17, 5, 32, -0.12], [173, 22, 16, 7, 42, 0.1], [183, 15, 22, 6, 34, 0]]) {
      s.at({ ...beside(b, across, ahead), y: 40, rz: Math.PI + lean, ry: rand() * 6 }, () => s.shard(r * 1.25, h, "#33243f", any(["#a32c4c", "#7c2f4c"]), 5));
    }
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      s.at({ ...beside(pick(170, 184), side * pick(6.5, 17), pick(-2, 6)), y: pick(-5, -2), rz: pick(-0.6, 0.6), rx: pick(-0.6, 0.6) }, () => s.shard(pick(0.7, 1.7), pick(3, 7), PLUM, CRIMSON, 5));
    }
  });
  part(168, 218, (s) => {
    // The way crosses from pillar to pillar.
    for (const g of level.segments) {
      const b = g.beat - FIRST;
      if (b < 182 || b > 199) continue;
      s.at({ x: g.x, y: -1.4, z: g.z, ry: pick(-0.1, 0.1) }, () => s.box(pick(4, 5), 2.2, pick(4, 5), NAVY, NAVY, NAVY_LOW));
      s.at({ x: g.x, y: -22, z: g.z }, () => s.box(3, 40, 3, NAVY, NAVY, NAVY_LOW));
    }
    const clear = (x, z, r) => level.tiles.every((t) => x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r);
    for (let i = 0; i < 34; i++) {
      const p = centre(pick(181, 203));
      const x = p.x + pick(-14, 52), z = p.z + pick(-36, 34);
      const w = pick(2.2, 4);
      if (!clear(x, z, w + 1.6)) continue;
      const ahead = x - p.x;
      s.at({ x, y: -36, z, rx: pick(-0.09, 0.09), rz: pick(-0.09, 0.09), ry: pick(0, 1.5) }, () => s.box(w, 36 + (ahead > 6 ? pick(-6, 9) : pick(-16, -4)), w, NAVY, NAVY, NAVY_LOW, true));
    }
    // The great rock the pillars lead to
    for (const c of cut(199.4, 209.4, { size: 8, reach: 17, gap: 0.1 })) {
      const right = c.across < 0;
      const top = Math.abs(c.across) < 7 ? pick(-0.7, 0.2) : right ? pick(0, 5) : pick(-7, 3);
      s.prism(c.poly, -34, top, { cap: any([NAVY, "#59649a", "#535e8e"]), high: NAVY, low: NAVY_LOW, grow: pick(0.85, 1), slope: pick(-0.06, 0.06) });
    }
  });
  // Light from below
  part(168, 192, () => {
    const beam = basic({ color: "#ffd9a8", transparent: true, opacity: 0.13, depthWrite: false });
    return [[174, 8, 6, 0.3], [178, -7, 5, -0.35], [180, 9, 3, 0.45], [182, -10, 9, -0.2]].map(([b, across, ahead, lean]) => {
      const mesh = new Mesh(new BoxGeometry(1.6, 60, 1.6), beam);
      const p = beside(b, across, ahead);
      mesh.position.set(p.x, 6, p.z);
      mesh.rotation.set(lean, 0.6, lean);
      return mesh;
    });
  });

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

  /* Snow, rain and butterflies: a cloud that stays around the line */

  const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), at = new Vector3(), size = new Vector3();
  const wrap = (v, w) => ((((v + w / 2) % w) + w) % w) - w / 2;
  const cloud = (from, to, geo, mat, count, box, put) => {
    const mesh = world.instanced(geo, mat, count);
    const bits = Array.from({ length: count }, (_, i) => ({ x: pick(0, box[0]), y: pick(0, box[1]), z: pick(0, box[2]), k: rand(), i }));
    group.add(mesh);
    parts.push({ from, to, meshes: [mesh] });
    move(from, to, (b, t) => {
      const f = world.focus;
      for (const d of bits) {
        const p = put(d, t, b);
        at.set(f.x + wrap(d.x + p.dx - f.x, box[0]), f.y - 3 + ((((d.y + p.dy) % box[1]) + box[1]) % box[1]), f.z + wrap(d.z + p.dz - f.z, box[2]));
        m4.compose(at, q.setFromEuler(e.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)), size.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1));
        mesh.setMatrixAt(d.i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
    return mesh;
  };
  const white = basic({ color: "#ffffff" });
  cloud(-20, 66, new IcosahedronGeometry(0.1, 0), white, 150, [60, 24, 60], (d, t, b) => {
    const k = (0.6 + d.k) * (1 - ease(b, 58, 65));
    return { dx: Math.sin(t * 0.7 + d.i) * 0.8, dy: -t * (1.6 + d.k), dz: t * 0.9, sx: k, sy: k, sz: k };
  });
  cloud(109, 124, new BoxGeometry(0.045, 2.3, 0.045), basic({ color: "#dcebee", transparent: true, opacity: 0.55 }), 260, [64, 34, 64], (d, t, b) => (
    { dx: t * 7, dy: -t * (34 + d.k * 8), dz: 0, rz: 0.2, sy: ease(b, 109.5, 112) }
  ));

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
  let rising = 0;

  let seconds = 0;
  return {
    group,
    update(beat, colours, dt = 0) {
      const b = beat - FIRST;
      if (!world.calm) seconds += dt;
      for (const p of parts) {
        const seen = b > p.from && b < p.to;
        for (const mesh of p.meshes) mesh.visible = seen;
      }
      for (const it of movers) if (b > it.from && b < it.to) it.move(b, seconds);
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
    },
    dispose() {
      owned.forEach((m) => { m.map?.dispose(); m.dispose(); });
    },
  };
}
