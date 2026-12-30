// The stepwell, beats 149 to 188, and the second line that runs beside.

import {
  BoxGeometry, BufferGeometry, CanvasTexture, Float32BufferAttribute, Matrix4, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, Quaternion, SRGBColorSpace, Vector3,
} from "../../../vendor/three.min.js";
import { Haze } from "../haze.js";
import { rgb } from "../sculpt.js";
import { FIRST, PASTELS } from "./kit.js";

const R = Math.SQRT1_2;
// A place as the inventory has it: `a` to screen left, `t` up the screen
const at = (a, t, y) => [(a + t) * R, y, (t - a) * R];
const CREAM = "#e2d3b2", PALE = "#f3ecd9", RIM = "#c3ae8c", DARK = "#745c50", LIT = "#d9c8a7";
const TOP = 0.2, DEPTH = -26, LATTICE = -15;

/* The second line */

// How far left of the true path it lies, by beat
const OFF = [[149.5, -5.6], [151, -5.8], [153, -5], [155, -4], [156.5, -3], [157.5, -1.6], [159, 0], [161, 0.3], [163, 1.2],
  [165, 2], [167, 3.5], [168, 4.4], [170, 5], [175, 5.5], [177, 5], [179, 3.6], [181, 3], [219.5, 3]];
const offset = (b) => {
  const i = Math.max(1, OFF.findIndex(([x]) => x >= b));
  const [x0, y0] = OFF[i - 1], [x1, y1] = OFF[i] ?? OFF[i - 1];
  return y0 + (y1 - y0) * Math.max(0, Math.min(1, (b - x0) / (x1 - x0 || 1)));
};
// Where the two would meet it runs underneath, so the true line always passes over.
const dip = (off) => (Math.abs(off) < 2.85 ? -Math.min(1.5, 0.25 + (2.85 - Math.abs(off)) * 1.3) : 0);

// Its corners are the true path's, at the same beats, pushed to the side.
export function secondLine(kit, from, to) {
  const { world, level, group, parts, owned } = kit;
  const beats = [from, to, ...level.turns.map((t) => t.beat - FIRST).filter((b) => b > from && b < to)];
  for (let b = from + 0.25; b < to; b += 0.25) beats.push(b);
  beats.sort((a, b) => a - b);
  const top = kit.spot(from + 4).y;
  const points = beats.filter((b, i) => !i || b - beats[i - 1] > 0.01).map((b) => {
    const p = kit.spot(b), off = offset(b);
    return { b, x: p.x + off * R, z: p.z - off * R, y: top + dip(off) };
  });
  const salmon = world.haze.add(new MeshLambertMaterial({ color: "#fca38a" }));
  owned.push(salmon);
  const box = new BoxGeometry(1, 1, 1);
  const groove = world.instanced(box, world.mat.path, points.length - 1);
  const line = world.instanced(box.clone(), salmon, points.length - 1);
  const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), pos = new Vector3(), size = new Vector3();
  const tilt = new Quaternion(), side = new Vector3(0, 0, 1);
  // A bar from p towards a point, sloping if the two differ in height
  const lay = (mesh, i, p, x, z, y1, lift, wide, high) => {
    const dx = x - p.x, dz = z - p.z, flat = Math.hypot(dx, dz), rise = y1 - p.y;
    q.setFromAxisAngle(up, -Math.atan2(dz, dx)).multiply(tilt.setFromAxisAngle(side, Math.atan2(rise, flat)));
    mesh.setMatrixAt(i, m.compose(pos.set((p.x + x) / 2, (p.y + y1) / 2 + lift, (p.z + z) / 2), q, size.set(flat + wide, high, wide)));
  };
  points.slice(1).forEach((b, i) => {
    const a = points[i];
    // A shallow slab over the stepwell, as deep as the true path in the garden
    const deep = a.b < 188 ? 1.6 : a.y - world.floor;
    lay(groove, i, a, b.x, b.z, b.y, -deep / 2, 2, deep);
  });
  groove.castShadow = groove.receiveShadow = line.castShadow = true;
  group.add(groove, line);
  parts.push({ from: from - 10, to: Infinity, meshes: [groove, line] });
  // The salmon line is drawn as far as the player has come.
  const none = new Matrix4().makeScale(0, 0, 0);
  let drawn = -1;
  kit.move(from - 10, Infinity, (beat) => {
    const head = Math.min(beat, to);
    if (head === drawn) return;
    drawn = head;
    points.slice(1).forEach((b, i) => {
      const a = points[i], k = Math.min(1, (head - a.b) / (b.b - a.b));
      // It starts just past the end of the road.
      if (k <= 0 || a.b < from + 0.4) return line.setMatrixAt(i, none);
      lay(line, i, a, a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, a.y + (b.y - a.y) * k, 0.45, 0.9, 0.9);
    });
    line.instanceMatrix.needsUpdate = true;
  });
  groove.instanceMatrix.needsUpdate = true;
}

/* Walls */

// Rows of waves made of little flat blocks: along, up, along, down
const PERIOD = 8, PAIR = 4;
function lattice(ground, step, under) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = ground;
  g.fillRect(0, 0, 256, 128);
  const rise = [1, 1, 1, 1, 0.5, 0, -0.5, -1, -1, -1, -1, -1, -0.5, 0, 0.5, 1];
  // Two waves to a tile, each the other upside down, so they never touch
  [32, 96].forEach((middle, row) => rise.forEach((h, i) => {
    const x = i * 16, y = middle - 8 - (row ? -h : h) * 18;
    g.fillStyle = under;
    g.fillRect(x, y + 14, 15, 8);
    g.fillStyle = step;
    g.fillRect(x, y, 15, 15);
  }));
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = 1000;
  t.anisotropy = 8;
  return t;
}

// Flat triangles with colours and places on a texture
function sheet() {
  const pos = [], col = [], uv = [];
  const tri = (p, c, u = [[0, 0], [0, 0], [0, 0]]) => {
    for (let i = 0; i < 3; i++) {
      pos.push(...p[i]);
      col.push(...rgb(Array.isArray(c) ? c[i] : c));
      uv.push(...u[i]);
    }
  };
  // Corners round the edge
  const quad = (p, c, u) => {
    const cs = Array.isArray(c) ? c : [c, c, c, c], us = u ?? [[0, 0], [0, 0], [0, 0], [0, 0]];
    tri([p[0], p[1], p[2]], [cs[0], cs[1], cs[2]], [us[0], us[1], us[2]]);
    tri([p[0], p[2], p[3]], [cs[0], cs[2], cs[3]], [us[0], us[2], us[3]]);
  };
  const mesh = (mat) => {
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
    geo.setAttribute("color", new Float32BufferAttribute(col, 3));
    geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
    return new Mesh(geo, mat);
  };
  return { tri, quad, mesh, pos };
}

// Blocks beside the gap: [beat range end, from t, to t, inner edge, outer edge, top, lean], edges as `a`
const BLOCKS = [
  [978, 1000, -68, -35, -3, 8],
  [1008, 1031, -76, -38, 1.5, 7],
  [1036, 1066, -91, -52, 5, 6],
  [1072, 1093, -101, -68, TOP, 8],
  [1098, 1117, -106, -76, TOP, 9],
  [979, 1001, -98, -122, TOP, 5],
  [1010, 1027, -103, -130, TOP, 6],
  [1036, 1061, -122, -150, TOP, 7],
  [1065, 1079, -124, -150, -1, 6],
  [1085, 1107, -148, -176, TOP, 9],
];
// The long walls of the last stretch: [t, a at the rim], left and right
const LEFT = [[1121, -101], [1140, -102], [1160, -103], [1178, -104], [1194, -106]];
const RIGHT = [[1112, -156], [1140, -155], [1160, -153], [1178, -151], [1194, -149]];

export function stepwell(kit) {
  const { world, basic, group, parts, owned } = kit;
  const white = { sky: world.scene.background.clone().set("#fbfaf8"), glow: world.scene.background.clone().set("#fbfaf8") };
  // White haze that swallows whatever is low
  const mist = (low, high) => {
    const h = new Haze();
    h.set({ low, high, near: 1e5, far: 2e5 }, { x: 0, z: 0 }, white);
    const skins = {
      plain: h.add(basic({ vertexColors: true, side: 2 })),
      lit: h.add(basic({ vertexColors: true, side: 2, map: lattice(LIT, "#efe2c2", "#9b846a") })),
      shade: h.add(basic({ vertexColors: true, side: 2, map: lattice(DARK, "#e0cfae", "#4f3c38") })),
    };
    owned.push(skins.lit.map, skins.shade.map);
    return skins;
  };
  const deep = mist(-20, -5), gorge = mist(-27, -11);
  const show = (from, to, skins, draw) => {
    const s = { plain: sheet(), lit: sheet(), shade: sheet() };
    draw(s);
    const meshes = Object.keys(s).filter((k) => s[k].pos.length).map((k) => s[k].mesh(skins[k]));
    meshes.forEach((m) => group.add(m));
    parts.push({ from, to, meshes });
  };

  // A wall face from a top edge p-q down to r-s, with the lattice on its upper part
  const face = (s, p, q, r, u, start = 0) => {
    const nx = (q[2] - p[2]), nz = -(q[0] - p[0]);
    // Which way it faces, told by a point behind it
    const out = (nx * (r[0] - p[0]) + nz * (r[2] - p[2])) >= 0 ? 1 : -1;
    const lit = (nx * out * 0.93 - nz * out * 0.37) / (Math.hypot(nx, nz) || 1) > 0.1;
    const long = Math.hypot(q[0] - p[0], q[2] - p[2]);
    const down = (from, to, y) => {
      const k = (from[1] - y) / (from[1] - to[1]);
      return [from[0] + (to[0] - from[0]) * k, y, from[2] + (to[2] - from[2]) * k];
    };
    const m = down(p, r, LATTICE), n = down(q, u, LATTICE);
    const slope = Math.hypot(r[0] - p[0], r[1] - p[1], r[2] - p[2]) * (p[1] - LATTICE) / (p[1] - r[1]);
    const V = (d) => 1 - (d - 1) / PAIR, u0 = start / PERIOD, u1 = (start + long) / PERIOD;
    const tone = lit ? "#ffffff" : "#f4f0ee";
    s[lit ? "lit" : "shade"].quad([p, q, n, m], tone, [[u0, V(0)], [u1, V(0)], [u1, V(slope)], [u0, V(slope)]]);
    s.plain.quad([m, n, u, r], lit ? LIT : DARK);
    // A bright edge along the top
    const lip = (v) => [v[0], v[1] + 0.03, v[2]];
    s.plain.quad([lip(p), lip(q), lip(down(q, u, q[1] - 0.45)), lip(down(p, r, p[1] - 0.45))], lit ? PALE : RIM);
  };

  // The blocks of the first stretch. Their faces lean out towards the gap and towards the camera.
  BLOCKS.forEach(([t0, t1, inner, outer, top, lean], i) => {
    const left = outer > inner, side = left ? 1 : -1;
    const mid = (t0 + t1) / 2;
    // Outline as [a, t]: near inner, far inner, far outer, near outer. The road side of the right ones is cut at the city.
    const edge = (a, t) => (!left && (a + t) * R < 629 ? 629 / R - t : a);
    const ring = [[edge(inner + side * 1.5, t0), t0], [edge(inner, t1), t1], [edge(outer, t1 + 3), t1 + 3], [edge(outer, t0 + 2), t0 + 2]];
    const foot = [[-side * lean, -lean * 0.5], [-side * lean, lean * 0.3], [side, lean * 0.3], [side, -lean * 0.5]];
    const high = ring.map(([a, t]) => at(a, t, top));
    const low = ring.map(([a, t], k) => at(edge(a + foot[k][0], t + foot[k][1]), t + foot[k][1], DEPTH));
    show(i === 0 || i === 5 ? 143 : 147, (mid - 960) / 6.4 + 156, deep, (s) => {
      s.plain.quad(high, [CREAM, CREAM, PALE, PALE]);
      for (const [a, b] of [[0, 1], [3, 0], [1, 2], [2, 3]]) face(s, high[a], high[b], low[a], low[b], (i * 13) % 9);
    });
  });

  // The long walls, sloping down to the water, with flat tops out to the white
  for (const [rim, side] of [[LEFT, 1], [RIGHT, -1]]) {
    let along = 0;
    show(161, 191, gorge, (s) => {
      for (let i = 0; i < rim.length - 1; i++) {
        const [t0, a0] = rim[i], [t1, a1] = rim[i + 1];
        const p = at(a0, t0, TOP), q = at(a1, t1, TOP);
        const r = at(a0 - side * 17, t0, DEPTH), u = at(a1 - side * 17, t1, DEPTH);
        face(s, p, q, r, u, along);
        along += t1 - t0;
        const o0 = -128 + side * 46, o1 = o0;
        s.plain.quad([p, q, at(o1, t1, TOP), at(o0, t0, TOP)], [CREAM, CREAM, "#eae0c6", "#eae0c6"]);
      }
      // The near end of the wall
      const [t, a] = rim[0];
      face(s, at(a, t, TOP), at(-128 + side * 46, t, TOP), at(a - side * 17, t - 8, DEPTH), at(-128 + side * 46, t - 8, DEPTH));
    });
  }

  // The gateway's crossbar, the deck the path crosses, and the stepped bridge under it
  show(163, 193, gorge, (s) => {
    const slab = (ring, y, colour) => {
      const p = ring.map(([a, t]) => at(a, t, y));
      for (let i = 1; i < p.length - 1; i++) s.plain.tri([p[0], p[i], p[i + 1]], colour);
    };
    for (const [a0, a1] of [[-64, -106], [-149, -192]]) {
      slab([[a0, 1186], [a1, 1186], [a1, 1197], [a0, 1197]], TOP + 0.04, CREAM);
      s.plain.quad([at(a0, 1186, TOP), at(a1, 1186, TOP), at(a1, 1186, -5), at(a0, 1186, -5)], [RIM, RIM, DARK, DARK]);
    }
    const deck = [[-105, 1194], [-149, 1194], [-151, 1199], [-139, 1216], [-117, 1216], [-103, 1199]];
    slab(deck, TOP + 0.06, CREAM);
    deck.forEach(([a, t], i) => {
      const [b, u] = deck[(i + 1) % deck.length];
      s.plain.quad([at(a, t, TOP), at(b, u, TOP), at(b, u, -3.4), at(a, t, -3.4)], i ? RIM : "#8a7262");
    });
    // A shaded border round the deck
    slab([[-105, 1194], [-149, 1194], [-148, 1195.6], [-106, 1195.6]], TOP + 0.09, RIM);
    slab([[-105, 1194], [-103, 1199], [-117, 1216], [-119, 1215], [-106, 1199]], TOP + 0.09, RIM);
    const block = (a, t, wide, long, y, tall) => {
      const ring = [[a - wide / 2, t], [a + wide / 2, t], [a + wide / 2, t + long], [a - wide / 2, t + long]];
      slab(ring, y, CREAM);
      for (const [i, j, c] of [[0, 1, RIM], [1, 2, DARK], [3, 0, LIT]]) {
        s.plain.quad([at(...ring[i], y), at(...ring[j], y), at(...ring[j], y - tall), at(...ring[i], y - tall)], c);
      }
    };
    for (const k of [-1, 1]) {
      block(-127 + k * 17, 1188, 9, 7, -4, 14);
      block(-127 + k * 11, 1189, 5, 6, -7, 9);
      block(-127 + k * 6.5, 1190, 4, 5, -9.5, 7);
    }
    block(-127, 1191, 9, 4, -11, 2.5);
    block(-127, 1203, 30, 5, -6, 4);
    block(-127, 1180, 7, 4, -15, 6);
  });

  // The pool far below: teal by the road, white between the blocks, grey between the walls
  show(143, 190, { plain: basic({ vertexColors: true, side: 2 }) }, (s) => {
    const bands = [[955, "#6d9294"], [985, "#7f9d9e"], [1003, "#c8d2cf"], [1022, "#fafaf8"], [1100, "#fafaf8"], [1130, "#d5d9d4"], [1165, "#c2cbc8"], [1190, "#9db2b0"], [1225, "#8aa3a6"]];
    const centre = (t) => (t < 1000 ? -82 : t < 1100 ? -82 - (t - 1000) * 0.45 : -128);
    const half = (t) => (t > 1100 ? 16 : t < 1000 ? 45 : 30);
    for (let i = 0; i < bands.length - 1; i++) {
      const [t0, c0] = bands[i], [t1, c1] = bands[i + 1];
      for (let j = 0; j < 4; j++) {
        const u = t0 + ((t1 - t0) * j) / 4, v = t0 + ((t1 - t0) * (j + 1)) / 4;
        const mix = (k) => rgb(c0).map((n, m) => n + (rgb(c1)[m] - n) * k);
        // A ragged pale edge
        const w = half(u) + ((j * 7 + i * 3) % 5) * 0.5, z = half(v) + (((j + 1) * 7 + i * 3) % 5) * 0.5;
        s.plain.quad([at(centre(u) - w, u, -20.5), at(centre(u) + w, u, -20.5), at(centre(v) + z, v, -20.5), at(centre(v) - z, v, -20.5)],
          [mix(j / 4), mix(j / 4), mix((j + 1) / 4), mix((j + 1) / 4)]);
      }
    }
  });

  // Pastel cubes on the deck
  kit.cubes(163, 193, [[-119, 1199, 0], [-122, 1198, 1], [-118.5, 1203, 3], [-137, 1199, 1], [-139, 1204, 2], [-120, 1208, 2], [-136, 1210, 0]]
    .map(([a, t, c]) => {
      const [x, y, z] = at(a, t, TOP + 0.05);
      return { x, y, z, size: 1.8, colour: PASTELS[c] };
    }));

  // The wire cube with a red heart, floating right of the line
  {
    const wire = new BoxGeometry(1, 1, 1);
    const skin = basic({ color: "#f4f2f4" }), edge = basic({ color: "#7a6a72" }), red = new MeshBasicMaterial({ color: "#c81e24" });
    owned.push(red);
    const frame = world.instanced(wire, skin, 12), shadow = world.instanced(wire.clone(), edge, 4), heart = world.instanced(wire.clone(), red, 3);
    const m = new Matrix4(), turn = new Matrix4(), none = new Quaternion(), pos = new Vector3(), size = new Vector3();
    const put = (mesh, i, x, y, z, w, h, d, base) => mesh.setMatrixAt(i, m.compose(pos.set(x, y, z).multiplyScalar(0.7), none, size.set(w, h, d).multiplyScalar(0.7)).premultiply(base));
    const p = kit.place(152.6, -3.4, 0);
    const meshes = [frame, shadow, heart];
    meshes.forEach((mesh) => group.add(mesh));
    parts.push({ from: 147, to: 158, meshes });
    kit.move(147, 158, (beat, seconds) => {
      const spin = world.calm ? 0.8 : beat * 1.6;
      turn.makeRotationY(spin).setPosition(p.x, p.y + 1.8 + Math.sin(seconds * 2) * 0.2, p.z);
      let i = 0;
      for (const u of [-1, 1]) {
        for (const v of [-1, 1]) {
          put(frame, i++, 0, u, v, 2.2, 0.18, 0.18, turn);
          put(frame, i++, u, 0, v, 0.18, 2.2, 0.18, turn);
          put(frame, i++, u, v, 0, 0.18, 0.18, 2.2, turn);
        }
      }
      put(heart, 0, -0.3, 0.2, 0, 0.6, 0.6, 0.5, turn);
      put(heart, 1, 0.3, 0.2, 0, 0.6, 0.6, 0.5, turn);
      put(heart, 2, 0, -0.2, 0, 0.7, 0.6, 0.5, turn);
      turn.makeRotationY(spin).setPosition(p.x + 0.9, p.y - 0.3, p.z - 1.1);
      put(shadow, 0, 0, -0.1, -1, 2, 0.02, 0.2, turn);
      put(shadow, 1, 0, -0.1, 1, 2, 0.02, 0.2, turn);
      put(shadow, 2, -1, -0.1, 0, 0.2, 0.02, 2, turn);
      put(shadow, 3, 1, -0.1, 0, 0.2, 0.02, 2, turn);
      meshes.forEach((mesh) => (mesh.instanceMatrix.needsUpdate = true));
    });
  }

  secondLine(kit, 149.5, 219.5);
}
