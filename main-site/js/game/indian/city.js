// The city, beats 125.5 to 150, cut in all at once: a traveller arrives as the sun sinks,
// and from the bus stops on the street turns into a festival. Places are (a, t) as in festival.js.

import {
  BufferGeometry, CanvasTexture, Float32BufferAttribute, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace,
} from "../../../vendor/three.min.js";
import { HOUSES, PILLARS, POLES, SHELTERS, STALLS, street } from "../../levels/the-indian-journey-ground.js";
import { painted, Sculpt } from "../sculpt.js";
import {
  blend, block, BRIGHT, clamp01, crowd, ease, elephants, floats, joint, lanterns, P, people, smooth, spring, stand, umbrellas,
} from "./festival.js";
import { glow } from "./kit.js";

const R = Math.SQRT1_2, TAU = Math.PI * 2;
const CUT = 125.4995, GONE = 165;
// Ground is painted over this stretch of the world: x from, z from, width, depth
const X0 = 420, Z0 = 520, WIDE = 300, LONG = 320, SCALE = 6;
// The street ends at the stepwell: this side of x, and short of this much up the screen
const EDGE_X = 625.6, EDGE_T = 969;
// Half the road's width, how far out the floats go, and the cross streets
const HALF = 13.6, OUT = 10.6;
const LEFT = 1, RIGHT = -1;
// A place beside the middle of the street: `side` is 1 to screen left, -1 to the right
const beside = (side, off, t) => street(t) + side * off;
const LANES = [838, 872, 905, 938];
// Where the line is level with a place up the street
const beatAt = (t) => 134 + (t - 870.7) / 6.4;
const WALLS = ["#e8957a", "#f0c474", "#d9809c", "#6fc0b4", "#f2dcc0", "#b08cc4", "#e0a060"];

// A canvas as a texture
const texture = (w, h, draw) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

// The street, its pavements and cross streets, painted flat
function ground() {
  return texture(WIDE * SCALE, LONG * SCALE, (g) => {
    const X = (x) => (x - X0) * SCALE, Z = (z) => (z - Z0) * SCALE;
    const slant = (a0, a1, t0, t1, c) => {
      g.beginPath();
      [[a0, t0], [a1, t0], [a1, t1], [a0, t1]].forEach(([a, t], i) => {
        const [x, , z] = P(a, t);
        if (i) g.lineTo(X(x), Z(z));
        else g.moveTo(X(x), Z(z));
      });
      g.fillStyle = c;
      g.fill();
    };
    g.fillStyle = "#e6bfa4";
    g.fillRect(0, 0, WIDE * SCALE, LONG * SCALE);
    // paving squares beyond the houses
    for (let t = 740; t < EDGE_T; t += 6) {
      for (let a = -150 + ((t / 6) % 2) * 6; a < 0; a += 12) slant(a, a + 6, t, t + 6, "#dfb59c");
    }
    for (const t of LANES) {
      slant(-160, 0, t - 3, t + 3, "#c79a9c");
      for (let a = -158; a < -2; a += 5) slant(a, a + 2.4, t - 0.25, t + 0.25, "#fbeede");
    }
    // a band that follows the street's bends, between two offsets from its middle
    const along = (from, to, t0, t1, c) => {
      g.beginPath();
      const ts = [];
      for (let t = t0; t < t1; t += 3) ts.push(t);
      ts.push(t1);
      const way = [...ts.map((t) => [street(t) + from, t]), ...ts.reverse().map((t) => [street(t) + to, t])];
      way.forEach(([a, t], i) => {
        const [x, , z] = P(a, t);
        if (i) g.lineTo(X(x), Z(z));
        else g.moveTo(X(x), Z(z));
      });
      g.fillStyle = c;
      g.fill();
    };
    // pavements, then the road with a kerb of marigold and magenta
    along(-HALF - 4.4, HALF + 4.4, 700, EDGE_T, "#f3dcc4");
    along(-HALF, HALF, 700, EDGE_T, "#c9969c");
    for (let t = 700, i = 0; t < EDGE_T - 2; t += 2, i++) {
      for (const a of [HALF - 0.9, -HALF - 0.1]) along(a, a + 1, t, t + 2, i % 2 ? "#e23c8a" : "#ffae2b");
    }
    for (let t = 702; t < EDGE_T - 4; t += 7) {
      for (const a of [-7, 7]) along(a - 0.22, a + 0.22, t, t + 3.2, "#f6e4d8");
    }
    // crossings where the side streets meet the road
    for (const t of LANES) {
      for (const at of [t - 5, t + 3.4]) {
        for (let a = -HALF + 1.5; a < HALF - 2; a += 2.6) along(a, a + 1.3, at, at + 1.8, "#f8ecdf");
      }
    }
    along(-HALF, HALF, EDGE_T - 1.6, EDGE_T - 0.4, "#f8ecdf");
  });
}

// Triangles for the flat ground and the drop at its end
function skin() {
  const pos = [], col = [], uv = [];
  const tri = (p, c, u) => {
    for (let i = 0; i < 3; i++) {
      pos.push(...p[i]);
      col.push(...c[i]);
      uv.push(...u[i]);
    }
  };
  const mesh = (mat) => {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new Float32BufferAttribute(col, 3));
    geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    return new Mesh(geo, mat);
  };
  return { tri, mesh };
}

// A house with a raised rim, shop doors, a cornice and sometimes a little dome on the roof
function house(s, [a0, a1, t0, t1, h, side, near], i) {
  const wall = WALLS[(i * 3) % WALLS.length], trim = i % 2 ? "#fff2dc" : "#ffe0b0";
  const prism = (x0, x1, z0, z1, y0, y1, cap, side = cap) => s.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([a, t]) => {
    const [x, , z] = P(a, t);
    return [x, z];
  }), y0, y1, { cap, high: side, low: side });
  prism(a0, a1, t0, t1, 0, h, wall);
  for (const [x0, x1, z0, z1] of [[a0, a0 + 0.7, t0, t1], [a1 - 0.7, a1, t0, t1], [a0, a1, t0, t0 + 0.7], [a0, a1, t1 - 0.7, t1]]) {
    prism(x0, x1, z0, z1, h, h + 0.6, trim);
  }
  prism(a0 - 0.25, a1 + 0.25, t0 - 0.25, t1 + 0.25, 3.3, 3.65, trim);
  if (near) {
    // dark doorways along the road side
    const face = side > 0 ? a0 : a1, out = -side * 0.14;
    for (let t = t0 + 0.9; t + 1.9 < t1; t += 2.7) {
      prism(face + out - 0.05, face + out + 0.05, t, t + 1.9, 0.2, 2.5, "#4a2c48");
      prism(face + out - 0.05, face + out + 0.05, t + 0.35, t + 1.55, 2.5, 2.95, "#4a2c48");
    }
  }
  if (i % 3 !== 1) {
    const [x, , z] = P((a0 + a1) / 2, (t0 + t1) / 2);
    s.at({ x, y: h, z }, () => {
      const ring = (r) => Array.from({ length: 8 }, (_, k) => [Math.cos((k / 8) * TAU) * r, Math.sin((k / 8) * TAU) * r]);
      for (let k = 0; k < 4; k++) {
        const u = (k / 4) * TAU + Math.PI / 4;
        s.at({ x: Math.cos(u) * 1.7, z: Math.sin(u) * 1.7 }, () => s.box(0.3, 2, 0.3, trim, trim, trim, true));
      }
      s.prism(ring(2.4), 2, 2.4, { cap: trim });
      s.prism(ring(1.9), 2.4, 3.6, { cap: "#27c4b8", grow: 0.72 });
      s.prism(ring(1.37), 3.6, 4.6, { cap: "#27c4b8", grow: 0.15 });
      s.at({ y: 4.6 }, () => s.shard(0.25, 1.2, "#ffd27a"));
    });
  }
}

export function city(kit) {
  const { world, basic, group, parts, owned } = kit;
  const add = (...meshes) => {
    meshes.forEach((m) => group.add(m));
    parts.push({ from: CUT, to: GONE, meshes });
  };
  const put = (m) => add(m);
  const move = (fn) => kit.move(CUT, GONE, fn);
  const mat = painted();
  owned.push(mat);
  const bright = basic({ vertexColors: true, side: 2 });
  const white = basic({ color: "#ffffff", side: 2 });
  const M = new Matrix4(), N = new Matrix4();

  floor();
  town();
  windows();
  awnings();
  strings();
  folk();
  parade();
  rangoli();
  sky();
  wheel();
  traffic();
  air();

  function floor() {
    const map = ground();
    const flat = new MeshLambertMaterial({ map, vertexColors: true, side: 2 });
    owned.push(flat);
    const land = skin(), one = [1, 1, 1];
    for (const ring of [
      [[X0, Z0], [X0 + WIDE, Z0], [X0 + WIDE, EDGE_T / R - X0 - WIDE], [EDGE_T / R - Z0 - LONG, Z0 + LONG], [X0, Z0 + LONG]],
      [[EDGE_T / R - Z0 - LONG, Z0 + LONG], [EDGE_X, EDGE_T / R - EDGE_X], [EDGE_X, Z0 + LONG]],
    ]) {
      for (let i = 1; i < ring.length - 1; i++) {
        const p = [ring[0], ring[i], ring[i + 1]];
        if (area(p) > 0) p.reverse();
        land.tri(p.map(([x, z]) => [x, 0.2, z]), [one, one, one], p.map(([x, z]) => [(x - X0) / WIDE, 1 - (z - Z0) / LONG]));
      }
    }
    add(Object.assign(land.mesh(flat), { receiveShadow: true }));
    // the drop at the stepwell's edge, fading to white far down
    const s = new Sculpt();
    const drop = ([x, z], [X, Z], c) => {
      s.quad([x, 0.2, z], [X, 0.2, Z], [X, -7, Z], [x, -7, z], c, "#8c7f8a");
      s.quad([x, -7, z], [X, -7, Z], [X, -24, Z], [x, -24, z], "#8c7f8a", "#fbfaf8");
    };
    drop([EDGE_X, EDGE_T / R - EDGE_X], [EDGE_X, Z0 + LONG], "#b9aeb8");
    drop([X0 + WIDE, EDGE_T / R - X0 - WIDE], [EDGE_X, EDGE_T / R - EDGE_X], "#a69da7");
    add(new Mesh(s.geometry(), bright));
  }

  // Which way round a triangle goes on the ground
  function area(p) {
    return p.reduce((n, [x, z], i) => n + x * p[(i + 1) % 3][1] - p[(i + 1) % 3][0] * z, 0);
  }

  // Houses, bus shelters, market stalls, lamp posts and the two gate pillars
  function town() {
    const near = new Sculpt(), far = new Sculpt();
    HOUSES.forEach((h, i) => house(h[6] ? near : far, h, i));
    const solid = (s, shadow) => {
      const m = new Mesh(s.geometry(), mat);
      m.castShadow = shadow;
      m.receiveShadow = true;
      add(m);
    };
    solid(near, true);
    solid(far, true);

    const s = new Sculpt();
    const on = (a, t, fn) => {
      const [x, , z] = P(a, t);
      s.at({ x, y: 0.2, z, ry: Math.PI / 4 }, fn);
    };
    for (const [a, t] of SHELTERS) {
      on(a, t, () => {
        for (const z of [-2.6, 2.6]) block(s, -0.15, 0.15, 0, 3, z - 0.15, z + 0.15, "#f4ecd8");
        block(s, -1.5, 1.5, 3, 3.25, -3.2, 3.2, "#27c4b8", "#1c9890");
        block(s, -1.55, 1.55, 3.25, 3.4, -3.3, 3.3, "#ffd27a");
        block(s, -0.5, 0.3, 0.7, 0.95, -2.2, 2.2, "#a0603c");
        for (const z of [-1.8, 1.8]) block(s, -0.3, 0.1, 0, 0.7, z - 0.1, z + 0.1, "#5a3a3c");
        block(s, -0.1, 0.1, 3.4, 4.3, -0.9, 0.9, "#ffae2b");
      });
    }
    // flower stalls on the pavement as the traveller arrives
    STALLS.forEach(([a, t], i) => {
      on(a, t, () => {
        block(s, -1.1, 1.1, 0, 1.1, -2, 2, "#c88a58", "#8a5a3c");
        for (let z = -1.5; z < 2; z += 1) {
          for (const x of [-0.5, 0.5]) s.at({ x, y: 1.1, z }, () => s.shard(0.55, 0.65, (z + x * 2) % 2 ? "#ffae2b" : "#e23c8a", "#ffd27a", 6));
        }
        for (const z of [-2, 2]) block(s, -0.1, 0.1, 0, 3.1, z - 0.1, z + 0.1, "#f4ecd8");
        for (let k = 0; k < 6; k++) {
          const z = -2.3 + (k * 4.6) / 6;
          s.quad([-1.5, 3, z], [1.5, 3, z], [1.5, 3, z + 4.6 / 6], [-1.5, 3, z + 4.6 / 6], BRIGHT[(i + (k % 2) * 3) % BRIGHT.length]);
        }
      });
    });
    for (const [a, t] of POLES) {
      on(a, t, () => {
        block(s, -0.14, 0.14, 0, 7.6, -0.14, 0.14, "#7a3c64");
        s.at({ y: 7.6 }, () => s.shard(0.35, 0.8, "#ffd27a"));
      });
    }
    for (const [a, t] of PILLARS) {
      on(a, t, () => {
        block(s, -0.8, 0.8, 0, 1.2, -0.8, 0.8, "#fff2dc", "#e8c8a0");
        block(s, -0.55, 0.55, 1.2, 9.5, -0.55, 0.55, "#e23c8a");
        for (let y = 2.4; y < 9; y += 1.7) block(s, -0.7, 0.7, y, y + 0.45, -0.7, 0.7, "#ffae2b");
        s.at({ y: 9.5 }, () => s.shard(0.95, 2.2, "#27c4b8", "#ffd27a", 8));
      });
    }
    solid(s, true);

    // the gate's flags unfurl as the parade begins
    const flags = new Sculpt();
    for (let k = 0; k < 5; k++) {
      flags.quad([0, -k * 1.15, 0], [0, -k * 1.15, 1.8 - k * 0.12], [0, -k * 1.15 - 1, 1.8 - k * 0.12], [0, -k * 1.15 - 1, 0], BRIGHT[k % 4]);
    }
    const cloth = crowd(kit, put, flags.geometry(), bright, PILLARS.length, { shadow: false });
    move((beat) => {
      PILLARS.forEach(([a, t], i) => {
        const k = Math.max(0, spring(beat, 133 + i * 0.5, 1));
        stand(M, a, t - 0.7, 9, Math.PI + Math.sin(beat * Math.PI * 0.5 + i) * 0.25, 1, k, k);
        cloth.setMatrixAt(i, M);
      });
      cloth.instanceMatrix.needsUpdate = true;
    });
  }

  // Windows light up one by one as dusk falls
  function windows() {
    const list = [];
    HOUSES.forEach(([a0, a1, t0, t1, h, side], i) => {
      const left = side > 0, face = left ? a0 - 0.08 : a1 + 0.08, turn = left ? -Math.PI / 2 : Math.PI / 2;
      for (let y = 5, floorN = 0; y < h - 0.8; y += 2.5, floorN++) {
        const add1 = (a, t, turned, k) => list.push({ a, t, y, turn: turned, lit: Math.min(148, Math.max(130, beatAt(t) - 5)) + ((i * 7 + floorN * 3 + k * 5) % 9) * 0.45 });
        for (let t = t0 + 1.7, k = 0; t + 1 < t1; t += 2.6, k++) add1(face, t, turn, k);
        for (let a = a0 + 2, k = 0; a < a1 - 1; a += 3.2, k++) add1(a, t0 - 0.08, Math.PI, k + 2);
      }
    });
    const pane = new Sculpt();
    const ring = [[-0.62, -0.8], [0.62, -0.8], [0.62, 0.35], [0, 0.95], [-0.62, 0.35]];
    for (let i = 1; i < ring.length - 1; i++) pane.tri(...[ring[0], ring[i], ring[i + 1]].map(([x, y]) => [x, y, 0]), "#ffffff");
    const mesh = crowd(kit, put, pane.geometry(), bright, list.length, { shadow: false, colours: () => "#4c3464" });
    list.forEach((w, i) => mesh.setMatrixAt(i, stand(M, w.a, w.t, w.y, w.turn, 1)));
    move((beat) => {
      list.forEach((w, i) => blend(mesh, i, "#4c3464", "#ffd27a", ease(beat, w.lit, w.lit + 0.6)));
      mesh.instanceColor.needsUpdate = true;
    });
  }

  // Striped awnings roll out over the shop doors, on the beat
  function awnings() {
    const list = HOUSES.map(([a0, a1, t0, t1, , side, near], i) => {
      const left = side > 0;
      return near && {
        a: left ? a0 : a1, t: (t0 + t1) / 2, turn: left ? -Math.PI / 2 : Math.PI / 2, wide: t1 - t0 - 0.8,
        on: Math.round(beatAt((t0 + t1) / 2) - 4.5), kind: i % 3,
      };
    }).filter(Boolean);
    const paint = ["#e23c8a", "#27c4b8", "#ff9020"];
    paint.forEach((c, kind) => {
      // one unit wide and one deep, sloping down and out, with a scalloped edge
      const s = new Sculpt(), n = 8;
      for (let i = 0; i < n; i++) {
        const x0 = i / n - 0.5, x1 = x0 + 1 / n, col = i % 2 ? "#fff4e0" : c;
        s.quad([x0, 3.15, 0], [x1, 3.15, 0], [x1, 2.45, 1], [x0, 2.45, 1], col);
        s.tri([x0, 2.45, 1], [x1, 2.45, 1], [x0 + 0.5 / n, 2, 1.04], col);
      }
      const these = list.filter((w) => w.kind === kind);
      const mesh = crowd(kit, put, s.geometry(), bright, these.length, { shadow: false });
      move((beat) => {
        these.forEach((w, i) => {
          const k = Math.max(0.04, spring(beat, w.on, 0.8)) * (1 + 0.04 * Math.sin(beat * TAU));
          mesh.setMatrixAt(i, stand(M, w.a, w.t, 0.2, w.turn, w.wide, 1, 2.4 * k));
        });
        mesh.instanceMatrix.needsUpdate = true;
      });
    });
  }

  // Lantern strings from post to post, and bunting that drops open above and behind them
  function strings() {
    const wire = new Sculpt(), list = [], flags = [];
    for (const side of [LEFT, RIGHT]) {
      const row = POLES.filter((p) => p[2] === side);
      for (let i = 0; i + 1 < row.length; i++) {
        const [a0, t0] = row[i], [a1, t1] = row[i + 1];
        const hang = (k, high, sag) => P(a0 + (a1 - a0) * k, t0 + (t1 - t0) * k, high - sag * 4 * k * (1 - k));
        for (let n = 0; n < 4; n++) {
          wire.pole(hang(n / 4, 6.6, 1), hang((n + 1) / 4, 6.6, 1), 0.05, "#5a2c4c", 0.05, 3);
          wire.pole(hang(n / 4, 7.6, 0.5), hang((n + 1) / 4, 7.6, 0.5), 0.05, "#5a2c4c", 0.05, 3);
        }
        for (let n = 1; n < 4; n++) {
          const k = n / 4, t = t0 + (t1 - t0) * k;
          list.push({ a: a0 + (a1 - a0) * k, t, y: 6.6 - 4 * k * (1 - k) - 0.6, lit: beatAt(t) - 4.5 });
        }
        for (let n = 0; n < 8; n++) {
          const k = (n + 0.5) / 8, t = t0 + (t1 - t0) * k;
          flags.push({ a: a0 + (a1 - a0) * k, t, y: 7.6 - 2 * k * (1 - k), turn: 0, open: beatAt(t) - 6, i: n });
        }
        // and one short run back to the house fronts
        const out = side * 3.7;
        wire.pole(P(a0, t0, 7.5), P(a0 + out, t0 + 1, 6.6), 0.05, "#5a2c4c", 0.05, 3);
        for (let n = 1; n < 4; n++) {
          flags.push({ a: a0 + (out * n) / 4, t: t0 + n / 4, y: 7.5 - (0.9 * n) / 4, turn: Math.PI / 2, open: beatAt(t0) - 6 + n * 0.2, i: n });
        }
      }
    }
    add(new Mesh(wire.geometry(), bright));
    const flag = new Sculpt();
    flag.tri([0, 0, -0.55], [0, 0, 0.55], [0, -1.15, 0], "#ffffff");
    const bunting = crowd(kit, put, flag.geometry(), bright, flags.length, { shadow: false, colours: (i) => BRIGHT[i % 4] });
    move((beat) => {
      flags.forEach((f, i) => {
        const k = Math.max(0, spring(beat, f.open, 0.8));
        const wave = Math.sin(beat * Math.PI - f.i * 0.6) * 0.3;
        stand(N, f.a, f.t, f.y, f.turn);
        bunting.setMatrixAt(i, joint(M, N, 0, 0, 0, 0, 0, wave, k > 0 ? 1 : 0, k));
      });
      bunting.instanceMatrix.needsUpdate = true;
    });
    const map = glow("#ffb45a");
    const halo = basic({ map, transparent: true, depthWrite: false, blending: 2, opacity: 0.55 });
    owned.push(map);
    move(lanterns(kit, put, white, list, halo));
  }

  // People at the stops, on the balconies and along the parade
  function folk() {
    const list = [], shades = [];
    for (const [a, t, side] of SHELTERS) {
      for (let k = 0; k < 3; k++) list.push({ a: a - side * 0.3 + (k % 2) * 0.5, t: t - 1.8 + k * 1.8, turn: -side * Math.PI / 2, role: k === 1 ? "wave" : "wait" });
    }
    // balconies, on the house fronts
    const rail = new Sculpt();
    HOUSES.forEach(([a0, a1, t0, t1, h, side, near], i) => {
      const left = side > 0;
      if (!near || i % 3 !== 1 || h < 6) return;
      const face = left ? a0 : a1, out = left ? -1 : 1, mid = (t0 + t1) / 2, turn = left ? -Math.PI / 2 : Math.PI / 2;
      const [x, , z] = P(face, mid);
      rail.at({ x, y: 4.2, z, ry: Math.PI / 4 + turn }, () => {
        block(rail, -2.4, 2.4, -0.3, 0, 0, 1.5, "#fff2dc", "#e0c0a0");
        for (let dx = -2.3; dx <= 2.35; dx += 0.66) block(rail, dx - 0.07, dx + 0.07, 0, 0.9, 1.36, 1.46, "#7a3c64");
        block(rail, -2.4, 2.4, 0.9, 1.08, 1.3, 1.5, "#ffae2b");
      });
      for (const dt of [-1.2, 1.2]) list.push({ a: face + out * 0.8, t: mid + dt, y: 4.2, turn, role: (i + dt > 0 ? i : i + 1) % 2 ? "wave" : "wait", size: 1 });
    });
    add(Object.assign(new Mesh(rail.geometry(), mat), { receiveShadow: true }));
    // drummers in rows of three, striking on the beat
    [[LEFT, 880], [RIGHT, 871], [RIGHT, 899], [RIGHT, 924], [LEFT, 940.5], [LEFT, 960]].forEach(([side, t]) => {
      for (let k = -1; k <= 1; k++) list.push({ a: beside(side, OUT, t) + k * 1.9, t, turn: Math.PI, role: "drum", beat: beatAt(t) - 5 + k * 0.25, colour: "#e23c8a" });
    });
    // rings of dancers under umbrellas that open in turn
    [[LEFT, 872], [LEFT, 884.5], [RIGHT, 895], [RIGHT, 918.5], [LEFT, 935]].forEach(([side, t], g) => {
      const a = beside(side, OUT - 0.4, t);
      [[0, -2.2], [1.9, 0], [-1.9, 0], [0, 2.2]].forEach(([da, dt], k) => {
        const who = { a: a + da, t: t + dt, turn: Math.PI, role: "dance", beat: beatAt(t) - 5.5 + k * 0.25 };
        list.push(who);
        shades.push({ a: who.a, t: who.t, open: Math.round((beatAt(t) - 4) * 2) / 2 + k * 0.25 + (g % 2) * 0.25 });
      });
    });
    move(people(kit, put, mat, list));
    move(umbrellas(kit, put, mat, shades));
  }

  // Elephants walk down the street, and the buses at the stops turn into floats
  function parade() {
    move(elephants(kit, put, mat, [[RIGHT, 883], [LEFT, 908.5], [RIGHT, 947.5]].map(([side, t]) => {
      const meet = beatAt(t) - 3;
      const pose = (beat) => {
        // A few slow paces towards the line, then it stands and greets.
        const gone = Math.max(0, Math.min(10, beat - meet + 6)) * 0.6, now = t + 3 - gone;
        return { a: beside(side, OUT, now), t: now, turn: Math.PI, gone };
      };
      return { greet: meet, size: 1.3, pose };
    })));
    move(floats(kit, put, mat, [[LEFT, 892, 134.5], [RIGHT, 904, 136.25], [LEFT, 920, 137.75], [RIGHT, 930, 139.75], [LEFT, 947, 141.75], [RIGHT, 961, 143.5]]
      .map(([side, t, open]) => ({
        open,
        pose: (beat) => {
          // It drives the last little way to its stop, then opens up.
          const coming = Math.min(5, 965 - t) * (1 - ease(beat, open - 5, open - 0.5));
          const now = t + coming;
          return { a: beside(side, OUT, now), t: now, turn: Math.PI, gone: -coming };
        },
      }))));
  }

  // Patterns of petals that draw themselves on the road as the line comes by
  function rangoli() {
    const list = [];
    [822, 830, 862, 878, 888, 900, 915, 928, 942, 955].forEach((t, i) => {
      // on whichever side the line leaves room
      const a = [8, -8, 9.5, -9.5].map((off) => street(t) + (i % 2 ? -off : off)).find((c) => {
        const [x, , z] = P(c, t);
        return kit.offPath(x, z, 115, 150) > 4.4;
      });
      if (a === undefined) return;
      const from = beatAt(t) - 3;
      list.push({ a, t, y: 0.24, turn: 0, size: 1.6, from, c: "#ffd27a" });
      [[1.1, 8, "#e23c8a"], [2.1, 12, "#27c4b8"], [3.1, 18, "#ffae2b"]].forEach(([r, n, c], ring) => {
        for (let k = 0; k < n; k++) {
          const u = (k / n) * TAU;
          list.push({ a: a + Math.sin(u) * r, t: t + Math.cos(u) * r, y: 0.23, turn: u, size: 1, from: from + 0.5 + ring * 0.9 + (k / n) * 0.9, c });
        }
      });
    });
    const petal = new Sculpt();
    petal.quad([0, 0, -0.55], [-0.36, 0, 0], [0, 0, 0.55], [0.36, 0, 0], "#ffffff");
    const mesh = crowd(kit, put, petal.geometry(), bright, list.length, { shadow: false, colours: (i) => list[i].c });
    move((beat) => {
      list.forEach((p, i) => mesh.setMatrixAt(i, stand(M, p.a, p.t, p.y, p.turn, p.size * Math.max(0, spring(beat, p.from, 0.7)))));
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  // Kites rising over the pavements, paper birds taking off and lanterns floating up
  function sky() {
    const kite = new Sculpt();
    kite.tri([0, 0, 1.3], [-1, 0, 0.2], [0, 0.25, 0.2], "#ffffff");
    kite.tri([0, 0, 1.3], [0, 0.25, 0.2], [1, 0, 0.2], "#c8c0c8");
    kite.tri([-1, 0, 0.2], [0, 0, -1.3], [0, 0.25, 0.2], "#c8c0c8");
    kite.tri([0, 0.25, 0.2], [0, 0, -1.3], [1, 0, 0.2], "#ffffff");
    const kites = [[858, 15], [876, 17], [897, 18], [910, 15], [920, 16], [934, 19], [944, 17], [958, 16], [966, 21]]
      .map(([t, y], i) => ({ a: beside(i % 2 ? RIGHT : LEFT, 18 + (i % 3) * 2, t), t, y, up: beatAt(t) - 8 + (i % 3) * 0.5 }));
    const bow = new Sculpt();
    bow.tri([-0.35, 0, 0.18], [0, 0, 0], [-0.35, 0, -0.18], "#ffffff");
    bow.tri([0.35, 0, -0.18], [0, 0, 0], [0.35, 0, 0.18], "#ffffff");
    const wings = crowd(kit, put, kite.geometry(), bright, kites.length, { shadow: false, colours: (i) => BRIGHT[i % BRIGHT.length] });
    const tails = crowd(kit, put, bow.geometry(), bright, kites.length * 6, { shadow: false, colours: (i) => BRIGHT[(i + 2) % 4] });
    move((beat) => {
      kites.forEach((k, i) => {
        const rise = ease(beat, k.up, k.up + 3);
        const a = k.a + Math.sin(beat * 0.9 + i * 2) * 1.4, y = 5 + (k.y - 5) * rise + Math.sin(beat * 1.4 + i) * 0.7;
        stand(N, a, k.t, y, Math.sin(beat * 0.7 + i) * 0.3, rise > 0 ? 1.15 : 0);
        wings.setMatrixAt(i, joint(M, N, 0, 0, 0, -0.75, 0, Math.sin(beat * 1.1 + i) * 0.2));
        for (let n = 0; n < 6; n++) {
          tails.setMatrixAt(i * 6 + n, joint(M, N, Math.sin(beat * 3 - n * 0.9 + i) * 0.12 * (n + 1), -0.95 - n * 0.55, -0.9 - n * 0.3, -0.75, 0, 0));
        }
      });
      wings.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = true;
    });

    const body = new Sculpt(), wing = new Sculpt();
    body.tri([0, 0, 0.8], [-0.14, 0, -0.6], [0.14, 0, -0.6], "#fff6e8");
    body.tri([0, 0, 0.8], [0.14, 0, -0.6], [0, -0.22, -0.2], "#e8d8c8");
    wing.tri([0, 0, 0.35], [1.25, 0, -0.45], [0, 0, -0.35], "#ffffff");
    const n = 18;
    const bodies = crowd(kit, put, body.geometry(), bright, n, { shadow: false });
    const flaps = crowd(kit, put, wing.geometry(), bright, n * 2, { shadow: false });
    const birds = Array.from({ length: n }, (_, i) => ({
      left: i % 2 === 0, t: (i < 10 ? 896 : 936) + (i % 5) * 2.2, go: (i < 10 ? 135.5 : 140.5) + (i % 5) * 0.2,
    }));
    move((beat) => {
      birds.forEach((b, i) => {
        const k = beat - b.go, side = b.left ? 1 : -1;
        // They leave the roofs, climbing outward and up the street.
        const a = beside(side, 22, b.t) + side * Math.max(0, k) * 1.7;
        const y = 11 + Math.max(0, k) * 2.1 + Math.sin(beat * 2 + i) * 0.4 * clamp01(k);
        stand(N, a, b.t + Math.max(0, k) * 3, y, side * 0.45, k > 0 && k < 12 ? 1.1 * ease(k, 0, 0.6) : 0);
        bodies.setMatrixAt(i, N);
        const beatUp = Math.sin(beat * TAU * 1.5 + i) * 0.75;
        flaps.setMatrixAt(i * 2, joint(M, N, 0, 0, 0, 0, 0, beatUp));
        flaps.setMatrixAt(i * 2 + 1, joint(M, N, 0, 0, 0, 0, 0, Math.PI - beatUp));
      });
      bodies.instanceMatrix.needsUpdate = flaps.instanceMatrix.needsUpdate = true;
    });

    const lamp = new Sculpt();
    lamp.prism([[-0.55, -0.55], [0.55, -0.55], [0.55, 0.55], [-0.55, 0.55]], 0, 1.4, { cap: "#fff0b0", high: "#ffb850", low: "#ff7a50", grow: 1.35 });
    const rising = Array.from({ length: 22 }, (_, i) => ({
      a: beside(i % 2 ? LEFT : RIGHT, 27 + ((i * 7) % 11), 872 + i * 4.3), t: 872 + i * 4.3, go: 139 + (i % 11) * 0.75,
    }));
    const paper = crowd(kit, put, lamp.geometry(), bright, rising.length, { shadow: false });
    move((beat) => {
      rising.forEach((l, i) => {
        const k = beat - l.go;
        stand(M, l.a + Math.sin(beat * 0.6 + i) * 1.2, l.t, 6 + Math.max(0, k) * 1.5, i, ease(k, 0, 1) * 1.2);
        paper.setMatrixAt(i, M);
      });
      paper.instanceMatrix.needsUpdate = true;
    });
  }

  // A great wheel at the end of the street, lit as evening comes
  function wheel() {
    const A = beside(LEFT, 27, 965), T = 965, HIGH = 19, BIG = 14, n = 10;
    const frame = new Sculpt();
    for (const dt of [-1.6, 1.6]) {
      for (const da of [-8, 8]) frame.pole(P(A + da, T + dt, 0), P(A, T + dt, HIGH), 0.45, "#7a3c64");
    }
    frame.pole(P(A, T - 2, HIGH), P(A, T + 2, HIGH), 0.8, "#ffd27a");
    add(new Mesh(frame.geometry(), mat));
    const rim = new Sculpt();
    for (let i = 0; i < 20; i++) {
      const p = (k, r, z) => [Math.cos((k / 20) * TAU) * r, Math.sin((k / 20) * TAU) * r, z];
      for (const z of [-1, 1]) {
        rim.pole(p(i, BIG, z), p(i + 1, BIG, z), 0.24, "#e23c8a", 0.24, 4);
        if (i % 2 === 0) rim.pole([0, 0, z], p(i, BIG, z), 0.14, "#27c4b8", 0.14, 3);
      }
    }
    const turning = new Mesh(rim.geometry(), bright);
    turning.position.set(...P(A, T, HIGH));
    turning.rotation.set(0, Math.PI / 4, 0, "YXZ");
    add(turning);
    const car = new Sculpt();
    block(car, -1.1, 1.1, -2.4, -0.9, -0.8, 0.8, "#ffffff", "#ffffff", "#c0b0c0");
    car.prism([[-1.4, -1], [1.4, -1], [1.4, 1], [-1.4, 1]], -0.7, -0.2, { cap: "#ffd27a", grow: 0.5 });
    block(car, -0.08, 0.08, -0.9, 0, -0.08, 0.08, "#ffd27a");
    const cars = crowd(kit, put, car.geometry(), bright, n, { shadow: false, colours: (i) => BRIGHT[i % BRIGHT.length] });
    const bulbs = crowd(kit, put, new PlaneGeometry(0.9, 0.9), white, 20, { shadow: false, colours: () => "#8a5878" });
    move((beat) => {
      const angle = beat * 0.12;
      turning.rotation.z = angle;
      for (let i = 0; i < n; i++) {
        const u = angle + (i / n) * TAU;
        cars.setMatrixAt(i, stand(M, A + Math.cos(u) * BIG, T, HIGH + Math.sin(u) * BIG, 0, 1));
      }
      for (let i = 0; i < 20; i++) {
        const u = angle + (i / 20) * TAU;
        bulbs.setMatrixAt(i, stand(M, A + Math.cos(u) * BIG, T - 1.4, HIGH + Math.sin(u) * BIG, Math.PI, 1));
        blend(bulbs, i, "#8a5878", "#fff0b0", ease(beat, 137 + i * 0.25, 137.5 + i * 0.25) * (world.calm ? 1 : 0.75 + 0.25 * Math.cos(beat * TAU + i * Math.PI)));
      }
      cars.instanceMatrix.needsUpdate = bulbs.instanceMatrix.needsUpdate = true;
      bulbs.instanceColor.needsUpdate = true;
    });
  }

  // A few yellow taxis while the street is still an everyday one
  function traffic() {
    const s = new Sculpt();
    block(s, -1.35, 1.35, 0.3, 1.25, -2.4, 2.4, "#ffc418", "#e8a80c");
    block(s, -1.25, 1.25, 1.25, 2.05, -1.5, 1.1, "#ffd840", "#3a3460");
    block(s, -0.45, 0.45, 2.05, 2.35, -0.6, 0.2, "#fff6dc");
    for (const x of [-1.45, 1.05]) for (const z of [-1.9, 0.9]) block(s, x, x + 0.4, 0, 0.75, z, z + 1, "#2a1c30");
    const runs = [[RIGHT, 838, 126], [RIGHT, 884, 128], [LEFT, 902, 129.5], [RIGHT, 872, 131.5]];
    const cabs = crowd(kit, put, s.geometry(), mat, runs.length);
    move((beat) => {
      runs.forEach(([side, t, mid], i) => {
        const k = beat - mid;
        // Each one drives by, and is gone before the parade.
        const size = beat < 133 ? smooth(clamp01((6 - Math.abs(k)) / 1.5)) : 0;
        cabs.setMatrixAt(i, stand(M, beside(side, OUT, t - k * 6), t - k * 6, 0.2, Math.PI, size));
      });
      cabs.instanceMatrix.needsUpdate = true;
    });
  }

  // Marigold petals in the air from the bus stops on, and colour thrown up on strong notes
  function air() {
    const petal = new Sculpt();
    petal.quad([0, 0, -0.32], [-0.2, 0, 0], [0, 0, 0.32], [0.2, 0, 0], "#ffffff");
    const geo = petal.geometry();
    ["#ffae2b", "#e23c8a"].forEach((c, n) => {
      kit.cloud(134, 154, geo, basic({ color: c, side: 2 }), n ? 45 : 90, [44, 20, 44], (d, seconds, beat) => ({
        dx: Math.sin(beat * 0.8 + d.k * 20) * 1.2, dy: -beat * (1.4 + d.k), dz: Math.cos(beat * 0.6 + d.k * 31) * 1.2,
        rx: beat * 2 + d.i, rz: beat * 1.4 + d.k * 6,
        // each grows in, and later thins away
        sx: ease(beat, 134 + d.k * 2, 135 + d.k * 2) * (1 - ease(beat, 151 + d.k * 2, 152 + d.k * 2)),
        sz: ease(beat, 134 + d.k * 2, 135 + d.k * 2) * (1 - ease(beat, 151 + d.k * 2, 152 + d.k * 2)),
      }));
    });
    const throws = [[134.5, -1, 886, "pink"], [136.25, -1, 896, "yellow"], [137.75, 1, 906, "teal"], [139.75, -1, 918, "pink"],
      [141.75, 1, 928, "orange"], [143.5, -1, 940, "green"], [144.75, 1, 950, "yellow"], [146, -1, 956, "teal"],
      [147.25, 1, 960, "pink"], [148.75, -1, 964, "orange"]];
    for (const [beat, side, t, c] of throws) {
      const [x, , z] = P(beside(side, 13, t), t);
      kit.powder(beat, x, 3, z, c, 9);
    }
  }
}
