// The Journey: the ice and the open sea

import { BufferGeometry, Color, Float32BufferAttribute, IcosahedronGeometry, Mesh, PlaneGeometry } from "../../../vendor/three.min.js";
import * as props from "../props.js";
import { Sculpt } from "../sculpt.js";
import { ease, FIRST, glow } from "./kit.js";
import { BEAR_SPEED, BEAR_TOP, BEAR_WALK, BEARS, shipAt, SHIP_BEATS, SHIP_TURN, SHIPS } from "./shapes-ice.js";

const SNOW = "#f8fdff", GREY = "#a9b0b5", CYAN = "#19b3c9", ICE = "#46cdec";
const WALKERS = 5; // feet per bear and its body
const R = Math.SQRT1_2;
// Where [across, ahead] is in the world
const at = (across, ahead) => ({ x: (ahead + across) * R, z: (ahead - across) * R });
const SIDE = "#989ea3";

// A flat six-armed snowflake
function flake() {
  const pos = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, c = Math.cos(a), n = Math.sin(a);
    const p = (r, w) => pos.push(c * r - n * w, 0, n * r + c * w);
    p(0, 0.05); p(0.5, 0.025); p(0.5, -0.025); p(0, 0.05); p(0.5, -0.025); p(0, -0.05);
    for (const k of [-1, 1]) for (const r of [0.2, 0.33]) { p(r, 0); p(r + 0.14, 0.14 * k); p(r + 0.08, 0); }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  return geo;
}

export function ice(kit) {
  const { world, rand, pick, spot, beside, solid, basic, part, of, move, loose, bob, cloud } = kit;

  /* Ice */

  const floe = (s, poly, top) => {
    s.prism(poly, 0.1, top, { cap: SNOW, high: SIDE, low: "#a9b0b5" });
    // A bright line where it meets the water
    s.prism(poly, -0.5, 0.12, { cap: CYAN, high: "#5fdbe4", low: CYAN, grow: 1.02 });
  };
  // A floe of the open sea: a thick rounded cap of snow
  const snowy = (s, poly, top) => {
    s.prism(poly, -0.5, 0.15, { cap: CYAN, high: "#8ff0f4", low: CYAN, grow: 1.02 });
    const way = [...poly];
    if (way.reduce((t, [x, z], i) => t + x * way[(i + 1) % way.length][1] - way[(i + 1) % way.length][0] * z, 0) > 0) way.reverse();
    const n = way.length, cx = way.reduce((t, p) => t + p[0] / n, 0), cz = way.reduce((t, p) => t + p[1] / n, 0);
    const ring = (k, y) => way.map(([x, z]) => [cx + (x - cx) * k, y, cz + (z - cz) * k]);
    const low = ring(1, 0.15), mid = ring(1, top - 0.45), high = ring(0.86, top);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      s.quad(mid[j], mid[i], low[i], low[j], "#f4fafc", "#cfe4ea");
      s.quad(high[j], high[i], mid[i], mid[j], SNOW, "#f4fafc");
    }
    for (let i = 1; i < n - 1; i++) s.tri(high[0], high[i], high[i + 1], SNOW);
  };

  // What shows below the water. It's laid flat on the sea where the eye would
  // meet it, so it can be drawn over water that nothing shows through.
  const sunk = (from, to, list) => {
    const Y = -0.22;
    const tones = [["#62d8e2", 0.95, Y], ["#1b9db2", 0.8, -3.5], ["#0c5f7c", 0, -9]]
      .map(([c, a, y]) => ({ c: [...new Color(c).toArray(), a], y }));
    const real = [], colours = [];
    for (const { poly, deep = 1 } of list) {
      let way = poly;
      if (way.reduce((t, [x, z], i) => t + x * way[(i + 1) % way.length][1] - way[(i + 1) % way.length][0] * z, 0) > 0) way = [...way].reverse();
      way.forEach((a, i) => {
        const b = way[(i + 1) % way.length];
        for (let k = 0; k < 2; k++) {
          const u = tones[k], d = tones[k + 1], uy = k ? u.y * deep : u.y, dy = d.y * deep;
          for (const [p, y, tone] of [[b, uy, u], [a, uy, u], [a, dy, d], [b, uy, u], [a, dy, d], [b, dy, d]]) {
            real.push(p[0], y, p[1]);
            colours.push(...tone.c);
          }
        }
      });
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(real, 3));
    geo.setAttribute("color", new Float32BufferAttribute(colours, 4));
    const mesh = new Mesh(geo, world.haze.add(basic({ vertexColors: true, transparent: true, depthWrite: false })));
    mesh.frustumCulled = false;
    const flat = geo.attributes.position;
    move(from, to, () => {
      const C = world.camera.position;
      for (let i = 0; i < flat.count; i++) {
        const x = real[i * 3], y = real[i * 3 + 1], z = real[i * 3 + 2];
        const k = (C.y - Y) / (C.y - y);
        flat.array[i * 3] = C.x + (x - C.x) * k;
        flat.array[i * 3 + 1] = Y;
        flat.array[i * 3 + 2] = C.z + (z - C.z) * k;
      }
      flat.needsUpdate = true;
    });
    return mesh;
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

  // Every other beat one floe beside the way comes up from under the water
  const rising = new Map();
  const free = () => of("floe").filter((f) => !rising.has(f) && !f.bear);
  // The first few are where the recording has them
  [[-27, 46], [-39.5, 50], [-26.5, 64], [-34, 67]].forEach(([across, ahead], i) => {
    const p = at(across, ahead), far = (f) => Math.hypot(f.x - p.x, f.z - p.z);
    rising.set(free().sort((u, v) => far(u) - far(v))[0], i * 2);
  });
  for (let b = 8; b <= 44; b += 2) {
    const c = free().filter((f) => f.beat >= b + 3.5 && f.beat <= b + 8 && f.size < 260)
      .sort((u, v) => Math.abs(u.across) - Math.abs(v.across))[0];
    if (c) rising.set(c, b);
  }
  part(-20, 64, (s) => {
    for (const c of of("shore")) {
      s.prism(c.poly, 0.1, c.top, { cap: SNOW, high: c.side > 0 ? SIDE : "#cad1d6", low: c.side > 0 ? "#8a8f93" : "#e4eaec" });
      s.prism(c.poly, -0.5, 0.12, { cap: CYAN, high: "#5fdbe4", low: CYAN });
    }
    for (const c of of("floe")) if (!rising.has(c)) floe(s, c.poly, c.top);
    return [...rising].map(([c, beat]) => {
      const one = new Sculpt();
      floe(one, c.poly, c.top);
      const mesh = one.mesh(solid);
      move(-20, 64, (b) => {
        const up = ease(b, beat - 1, beat + 0.35), settle = ease(b, beat + 0.35, beat + 0.8);
        mesh.position.y = -(c.top + 0.7) * (1 - up) + 0.2 * up * (1 - settle);
      });
      return mesh;
    });
  });
  part(-20, 64, () => {
    const s = new Sculpt();
    for (const c of of("berg")) berg(s, c.poly, c.top, c.grow);
    // The wall ahead, split by a channel
    for (const c of of("wall")) berg(s, c.poly, c.top, c.grow ?? 1.03);
    return [s.mesh(icy, false)];
  });

  // Pale shallows showing green along the left shore
  const shoal = basic({ map: glow("#8fd0ae", "#a6dcc0"), transparent: true, opacity: 0.45, depthWrite: false });
  part(-20, 44, () => [[0, 8, -2, 9], [6, 9, 0, 8], [13, 10, 1, 7], [23, 10, -2, 8], [32, 9, 1, 7]].map(([b, across, ahead, r]) => {
    const mesh = new Mesh(new PlaneGeometry(r * 2.4, r * 2.4).rotateX(-Math.PI / 2), shoal);
    const p = beside(b, across, ahead);
    mesh.position.set(p.x, -0.21, p.z);
    return mesh;
  }));

  // Wheels turning under the water at the start
  const under = basic({ color: "#0f8291", transparent: true, opacity: 0.6, depthWrite: false, side: 2 });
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
  part(-20, 20, () => [[-1.9, 3.7, 2.4, 10], [-6.8, 3, 1.4, 9], [-17.2, 11.5, 5, 14], [-13, 16, 3.2, 11], [-18, 20.5, 3, 10], [-20, 26, 3.2, 10]].map(([across, ahead, r, teeth], i) => {
    const mesh = new Mesh(gear(r, teeth), under);
    const p = at(across, ahead);
    mesh.position.set(p.x, -0.17 + i * 0.004, p.z);
    move(-20, 20, (beat, t) => { mesh.rotation.y = t * 0.5 * (i % 2 ? 1 : -1) * (4 / r); });
    return mesh;
  }));

  // The post the line starts on
  const start = spot(-FIRST);
  const square = (w) => [[-w, -w], [w, -w], [w, w], [-w, w]].map(([x, z]) => [start.x + x, start.z + z]);
  part(-20, 0, (s) => {
    s.prism(square(1.3), -0.3, -0.04, { cap: "#ebf5f7", high: "#c5e4ea", low: "#007084" });
    return [sunk(-20, 0, [{ poly: square(1), deep: 0.5 }])];
  });

  // A polar bear and her cub, walking along the floe
  // They are there as long as the floes are, and stand still before and after.
  part(-20, 64, () => {
    const meshes = [];
    BEARS.forEach(([across, ahead, size, phase, face]) => {
      const bear = [new Sculpt(), ...Array.from({ length: WALKERS - 1 }, () => new Sculpt())];
      props.bearBody(bear[0], rand);
      bear.slice(1).forEach((s) => props.bearLeg(s));
      const made = bear.map((s) => s.mesh(solid));
      meshes.push(...made);
      const p = at(across, ahead);
      const fx = Math.cos(face), fz = -Math.sin(face);
      move(-20, 64, (b, t) => {
        const [start, stop] = BEAR_WALK;
        const gone = (Math.max(start, Math.min(stop, b)) - 24) * BEAR_SPEED;
        const stride = ease(b, start - 1, start + 1) * (1 - ease(b, stop - 1, stop + 1));
        const X = p.x + fx * gone, Z = p.z + fz * gone;
        made[0].position.set(X, BEAR_TOP + Math.sin(t * 2.6 + phase) ** 2 * 0.06 * size * stride, Z);
        made[0].rotation.y = face;
        made[0].scale.setScalar(size);
        [[1.4, 0.7], [1.4, -0.7], [-1.5, 0.7], [-1.5, -0.7]].forEach(([lx, lz], i) => {
          const leg = made[i + 1];
          leg.position.set(X + (fx * lx + fz * lz) * size, BEAR_TOP + 1.5 * size, Z + (fz * lx - fx * lz) * size);
          leg.rotation.order = "YXZ";
          leg.rotation.y = face;
          leg.rotation.z = Math.sin(t * 2.6 + phase + (i % 3 === 0 ? 0 : Math.PI)) * 0.32 * stride;
          leg.scale.setScalar(size);
        });
      });
    });
    return meshes;
  });

  /* Open sea */

  part(36, 122, (s) => {
    // Thick floes on deep blue ice, and pale shallows
    for (const c of of("drift")) snowy(s, c.poly, c.top);
    const shallow = basic({ map: glow("#a9d1ac", "#b9dcb6"), transparent: true, opacity: 0.8, depthWrite: false });
    const meshes = [[86, 13, -4, 11], [95, 14, -2, 13], [76, 18, -8, 9], [103, 15, 0, 9]].map(([b, across, ahead, r]) => {
      const mesh = new Mesh(new PlaneGeometry(r * 3, r * 3).rotateX(-Math.PI / 2), shallow);
      const p = beside(b, across, ahead);
      mesh.position.set(p.x, -0.2, p.z);
      return mesh;
    });
    return [...meshes, sunk(36, 122, of("drift"))];
  });

  // Pale columns of ice far off in the fog, with low rocks before them
  const faint = basic({ vertexColors: true, fog: false });
  part(64, 97, () => {
    const s = new Sculpt();
    const column = (across, ahead, r, tall, cap, high, low) => {
      const p = at(across, ahead);
      s.prism(Array.from({ length: 6 }, (_, i) => [p.x + Math.cos(i * 1.05) * r * pick(0.8, 1.2), p.z + Math.sin(i * 1.05) * r * pick(0.8, 1.2)]), -0.35, tall, { cap, high, low, slope: pick(-0.6, 0.6) });
    };
    for (const [across, ahead, r, tall] of [[112, 418, 8, 40], [99, 432, 6, 52], [88, 415, 5, 26], [78, 445, 9, 46], [66, 462, 7, 34], [104, 405, 4, 18], [47, 470, 6, 22]]) {
      column(across, ahead, r, tall, "#d4eeef", pick(0, 1) < 0.5 ? "#c4dfe5" : "#d0e9ec", "#dcf7f3");
    }
    for (const [across, ahead, r] of [[91, 396, 5], [76, 404, 3], [63, 400, 4], [99, 388, 2.5]]) column(across, ahead, r, pick(1.2, 3), "#7f9ca8", "#5d7d8c", "#6f8f9c");
    return [s.mesh(faint, false)];
  });

  // Two sailing ships making way beside the line
  // They are drawn well before they sail, to be there already when first seen.
  const seen = [-20, SHIP_BEATS[1]];
  SHIPS.forEach((way, i) => part(...seen, () => {
    const s = new Sculpt();
    props.ship(s, rand);
    const [x, z] = shipAt(way, way.there);
    const mesh = loose(s, x, -0.9, z, SHIP_TURN);
    mesh.rotation.order = "YXZ";
    bob(mesh, ...seen, -0.9, i * 2);
    move(...seen, (b) => {
      const [X, Z] = shipAt(way, b);
      mesh.position.x = X;
      mesh.position.z = Z;
    });
    return [mesh];
  }));

  part(64, 80, () => {
    // Head first: body and flukes, then the two long fins
    const body = [[6.4, 0], [6, 0.8], [4, 1.5], [1.5, 1.6], [-2.5, 0.9], [-5, 0.3], [-6.2, 1.4], [-7.6, 2.4], [-6.6, 0], [-7.6, -2.4], [-6.2, -1.4], [-5, -0.3], [-2.5, -0.9], [1.5, -1.6], [4, -1.5], [6, -0.8]];
    const pos = [];
    body.forEach((p, i) => {
      const q = body[(i + 1) % body.length];
      pos.push(0, 0, 0, q[0], 0, q[1], p[0], 0, p[1]);
    });
    for (const k of [-1, 1]) {
      const fin = [[3, 1.4 * k], [0.4, 4.6 * k], [-0.8, 4.8 * k], [1.4, 1.5 * k]];
      for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]]) for (const i of k > 0 ? [a, c, b] : [a, b, c]) pos.push(fin[i][0], 0, fin[i][1]);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
    const mesh = new Mesh(geo, basic({ color: "#35a7b8", transparent: true, opacity: 0.36, depthWrite: false }));
    mesh.renderOrder = 1;
    move(64, 80, (b, t) => {
      const p = at(-33.5 + (b - 66) * 0.5, 232.5 + (b - 66) * 3);
      mesh.position.set(p.x, -0.18, p.z);
      mesh.material.opacity = 0.36 * (1 - ease(b, 77, 80));
      mesh.rotation.y = 0.36 + Math.sin(t * 1.4) * 0.07;
      mesh.scale.set(0.8, 1, 0.75 + Math.sin(t * 1.4) * 0.05);
    });
    return [mesh];
  });

  /* Snow */

  const white = basic({ color: "#ffffff" });
  cloud(-20, 66, new IcosahedronGeometry(0.1, 0), white, 150, [60, 24, 60], (d, t, b) => {
    const k = (0.6 + d.k) * (1 - ease(b, 58, 65));
    return { dx: Math.sin(t * 0.7 + d.i) * 0.8, dy: -t * (1.6 + d.k), dz: t * 0.9, sx: k, sy: k, sz: k };
  });
  // Bigger six-armed flakes among them
  cloud(-20, 66, flake(), basic({ color: "#ffffff", side: 2 }), 18, [44, 13, 44], (d, t, b) => {
    const k = (0.5 + d.k * 0.6) * (1 - ease(b, 58, 65));
    return { dx: Math.sin(t * 0.5 + d.i) * 1.2, dy: -t * (1.1 + d.k * 0.6), dz: t * 0.6, rx: 0.5 + Math.sin(t + d.i) * 0.3, ry: t * 0.4 + d.i, sx: k, sy: k, sz: k };
  });
}
