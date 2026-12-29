// The Journey: the ice and the open sea

import { BufferGeometry, Float32BufferAttribute, IcosahedronGeometry, Mesh, PlaneGeometry } from "../../../vendor/three.min.js";
import * as props from "../props.js";
import { Sculpt } from "../sculpt.js";
import { ease, glow } from "./kit.js";

const SNOW = "#f8fdff", GREY = "#a9b0b5", CYAN = "#19b3c9", ICE = "#46cdec";
const WALKERS = 5; // feet per bear and its body

export function ice(kit) {
  const { world, rand, pick, beside, solid, basic, part, of, hides, move, loose, bob, cloud } = kit;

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
    // One white shore either side, and loose floes between
    for (const c of of("shore")) s.prism(c.poly, -0.6, c.top, { cap: SNOW, high: "#f0f5f7", low: c.across > 0 ? "#8a8f93" : "#dbe3e6" });
    for (const c of of("floe")) floe(s, c.poly, c.top);
  });
  part(-20, 70, () => {
    const s = new Sculpt(), low = new Sculpt();
    for (const c of of("berg")) berg(s, c.poly, c.top);
    // The wall ahead, split by a channel
    for (const c of of("wall")) {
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
    for (const c of of("drift")) floe(s, c.poly, c.top, true);
    const shallow = basic({ map: glow("#a9d1ac", "#b9dcb6"), transparent: true, opacity: 0.8, depthWrite: false });
    return [[86, 13, -4, 11], [95, 14, -2, 13], [76, 18, -8, 9], [103, 15, 0, 9]].map(([b, across, ahead, r]) => {
      const mesh = new Mesh(new PlaneGeometry(r * 3, r * 3).rotateX(-Math.PI / 2), shallow);
      const p = beside(b, across, ahead);
      mesh.position.set(p.x, -0.2, p.z);
      return mesh;
    });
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

  /* Snow */

  const white = basic({ color: "#ffffff" });
  cloud(-20, 66, new IcosahedronGeometry(0.1, 0), white, 150, [60, 24, 60], (d, t, b) => {
    const k = (0.6 + d.k) * (1 - ease(b, 58, 65));
    return { dx: Math.sin(t * 0.7 + d.i) * 0.8, dy: -t * (1.6 + d.k), dz: t * 0.9, sx: k, sy: k, sz: k };
  });
}
