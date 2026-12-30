// The stepwell on festival night, beats 149 to 188: water that rises step by step, lamps in
// every niche, lotus and candles on the air and water, stairs that slide out and peacocks.

import { Group,
  BoxGeometry, BufferGeometry, CanvasTexture, Color, Euler, Float32BufferAttribute, Matrix4, Mesh, MeshBasicMaterial,
  OctahedronGeometry, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3,
} from "../../../vendor/three.min.js";
import { Haze } from "../haze.js";
import { rgb, Sculpt } from "../sculpt.js";
import { at, BLOCKS, drift, LEFT, RIGHT, peacocks, road, treads } from "./festival-plan.js";
import { clamp01, ease, glow } from "./kit.js";

const R = Math.SQRT1_2;
const TOP = 0.2, DEPTH = -26, LATTICE = -15;
const STONE = "#a48aa6", PALE = "#c4a7b4", RIM = "#8a6c8c", DARK = "#4c3a62", GOLD = "#ffbe4a", ROSE = "#e23c8a";
const DEEP = "#0e2b40";
const xyz = (a, t, y) => { const [x, z] = at(a, t); return [x, y, z]; };

// How high the water stands: up one step on each beat
export function water(beat) {
  const n = Math.max(0, Math.min(26, beat - 150)), whole = Math.floor(n);
  return -21 + (15 * (whole + ease(n - whole, 0, 0.6))) / 26;
}

/* Walls */

// One niche with its frame, a gold course over it and little diamonds between
function carving(stone, course, gem) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = stone;
  g.fillRect(0, 0, 128, 128);
  const arch = (half, top, foot, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    g.moveTo(64 - half, foot);
    g.lineTo(64 - half, top + half * 0.9);
    g.quadraticCurveTo(64 - half, top + half * 0.35, 64, top);
    g.quadraticCurveTo(64 + half, top + half * 0.35, 64 + half, top + half * 0.9);
    g.lineTo(64 + half, foot);
    g.fill();
  };
  arch(36, 22, 104, course);
  arch(29, 32, 104, "#2a1b40");
  g.fillStyle = course;
  g.fillRect(18, 104, 92, 8);
  g.fillRect(0, 6, 128, 5);
  g.fillStyle = gem;
  for (const y of [34, 62, 90]) {
    for (const x of [0, 128]) {
      g.beginPath();
      g.moveTo(x, y - 12);
      g.lineTo(x + 10, y);
      g.lineTo(x, y + 12);
      g.lineTo(x - 10, y);
      g.fill();
    }
  }
  // a saw tooth course at the foot of the storey
  for (let x = 0; x < 128; x += 16) {
    g.beginPath();
    g.moveTo(x, 118);
    g.lineTo(x + 8, 127);
    g.lineTo(x + 16, 118);
    g.fill();
  }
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

// A shape for instancing, from flat triangles
function shape(draw) {
  const s = new Sculpt();
  draw(s);
  return s.geometry();
}

export function stepwell(kit) {
  const { world, basic, group, parts, owned, move, spot, rand, pick } = kit;
  const way = road(spot);
  const m4 = new Matrix4(), m5 = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), size = new Vector3(), tint = new Color();
  // Sets instance `i` at a place, turned and sized
  const put = (mesh, i, x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) =>
    mesh.setMatrixAt(i, m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz, "YXZ")), size.set(sx, sy, sz)));
  const hide = (mesh, i) => mesh.setMatrixAt(i, m4.makeScale(0, 0, 0));
  const many = (geo, mat, count, from = 143, to = 193) => {
    const mesh = world.instanced(geo, mat, count);
    group.add(mesh);
    parts.push({ from, to, meshes: [mesh] });
    return mesh;
  };
  const changed = (mesh) => {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  };

  // Deep blue haze that swallows whatever is low
  const dusk = { sky: new Color(DEEP), glow: new Color(DEEP) };
  const mist = (low, high) => {
    const h = new Haze();
    h.set({ low, high, near: 1e5, far: 2e5 }, { x: 0, z: 0 }, dusk);
    const skins = {
      plain: h.add(basic({ vertexColors: true, side: 2 })),
      lit: h.add(basic({ vertexColors: true, side: 2, map: carving("#94708e", "#e2a878", "#27c4b8") })),
      shade: h.add(basic({ vertexColors: true, side: 2, map: carving("#5a4570", "#b07a78", "#2a8f98") })),
    };
    owned.push(skins.lit.map, skins.shade.map);
    return skins;
  };
  const deep = mist(-22, -8), gorge = mist(-27, -12);
  // Stone comes up out of the water: `from` is when it starts to rise
  const show = (from, to, skins, draw) => {
    const lift = new Group();
    group.add(lift);
    risen = from + 1.4;
    move(-Infinity, Infinity, (beat) => { lift.position.y = -30 * (1 - ease(beat, from, from + 1.8)); });
    const s = { plain: sheet(), lit: sheet(), shade: sheet() };
    draw(s);
    const meshes = Object.keys(s).filter((k) => s[k].pos.length).map((k) => s[k].mesh(skins[k]));
    meshes.forEach((m) => lift.add(m));
    parts.push({ from, to, meshes });
  };

  // Every lamp: its place, and the beat the line comes by
  const lamps = [];
  // when the stone that the next lamps stand on has come up
  let risen = 0;
  const lamp = (x, y, z, row, out) => {
    const t = (x + z) * R;
    lamps.push({ x, y, z, row, out, t, beat: way.beatAt(t), risen });
  };

  // A wall face from a top edge p-q down to r-u, with niches on its upper part
  const face = (s, p, q2, r, u, start = 0, niches = true) => {
    const nx = q2[2] - p[2], nz = -(q2[0] - p[0]);
    // Which way it faces, told by a point behind it
    const out = nx * (r[0] - p[0]) + nz * (r[2] - p[2]) >= 0 ? 1 : -1;
    const len = Math.hypot(nx, nz) || 1;
    const lit = (nx * out * 0.93 - nz * out * 0.37) / len > 0.1;
    const long = Math.hypot(q2[0] - p[0], q2[2] - p[2]);
    const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    const down = (a, b, y) => mix(a, b, (a[1] - y) / (a[1] - b[1]));
    const m = down(p, r, LATTICE), n = down(q2, u, LATTICE);
    const slope = Math.hypot(r[0] - p[0], r[1] - p[1], r[2] - p[2]) * (p[1] - LATTICE) / (p[1] - r[1]);
    const u0 = start / 4, u1 = (start + long) / 4, V = (d) => 1 - d / 4;
    s[lit ? "lit" : "shade"].quad([p, q2, n, m], lit ? "#ffffff" : "#e8e4f2", [[u0, V(0)], [u1, V(0)], [u1, V(slope)], [u0, V(slope)]]);
    s.plain.quad([m, n, u, r], lit ? "#6a5078" : "#3a2c52");
    // A gold edge along the top
    const lip = (w) => [w[0], w[1] + 0.03, w[2]];
    s.plain.quad([lip(p), lip(q2), lip(down(q2, u, q2[1] - 0.4)), lip(down(p, r, p[1] - 0.4))], lit ? GOLD : "#c98a4e");
    if (!niches) return;
    for (let row = 0; row < 3; row++) {
      const d = row * 4 + 2.75;
      if (d > slope - 0.5) break;
      for (let at_ = 4 - (start % 4) - 2; at_ < long - 0.8; at_ += 4) {
        if (at_ < 0.8) continue;
        const k = at_ / long, spot_ = mix(mix(p, q2, k), mix(m, n, k), d / slope);
        lamp(spot_[0] + (nx / len) * out * 0.35, spot_[1], spot_[2] + (nz / len) * out * 0.35, row, [(nx / len) * out, (nz / len) * out]);
      }
    }
  };

  // The blocks of the first stretch. Their faces lean out towards the gap and towards the camera.
  BLOCKS.forEach(([t0, t1, inner, outer, top, lean], i) => {
    const left = outer > inner, side = left ? 1 : -1;
    const mid = (t0 + t1) / 2;
    // The road side of the right ones is cut at the city.
    const edge = (a, t) => (!left && (a + t) * R < 629 ? 629 / R - t : a);
    const ring = [[edge(inner + side * 1.5, t0), t0], [edge(inner, t1), t1], [edge(outer, t1 + 3), t1 + 3], [edge(outer, t0 + 2), t0 + 2]];
    const foot = [[-side * lean, -lean * 0.5], [-side * lean, lean * 0.3], [side, lean * 0.3], [side, -lean * 0.5]];
    const high = ring.map(([a, t]) => xyz(a, t, top));
    const low = ring.map(([a, t], k) => xyz(edge(a + foot[k][0], t + foot[k][1]), t + foot[k][1], DEPTH));
    // the two by the city first, then the others one after another
    const start = i === 0 || i === 5 ? 143.5 : 143.9 + i * 0.25;
    show(start, (mid - 960) / 6.4 + 158, deep, (s) => {
      s.plain.quad(high, [STONE, STONE, PALE, PALE]);
      // a band of rose and gold inlaid near the gap
      const band = (from, to, colour) => {
        const p = (k, far) => [high[k][0] + (high[far][0] - high[k][0]) * from, top + 0.02, high[k][2] + (high[far][2] - high[k][2]) * from];
        const o = (k, far) => [high[k][0] + (high[far][0] - high[k][0]) * to, top + 0.02, high[k][2] + (high[far][2] - high[k][2]) * to];
        s.plain.quad([p(0, 3), p(1, 2), o(1, 2), o(0, 3)], colour);
      };
      band(0.05, 0.08, ROSE);
      band(0.11, 0.125, GOLD);
      for (const [a, b] of [[0, 1], [3, 0], [1, 2], [2, 3]]) face(s, high[a], high[b], low[a], low[b], (i * 13) % 4);
    });
    // flower patterns inlaid on the top
    show(start, (mid - 960) / 6.4 + 158, deep, (s) => {
      for (const [u, w] of [[0.25, 0.3], [0.7, 0.26], [0.45, 0.55]]) {
        const near_ = [0, 2].map((k) => high[0][k] + (high[1][k] - high[0][k]) * u), far = [0, 2].map((k) => high[3][k] + (high[2][k] - high[3][k]) * u);
        const x = near_[0] + (far[0] - near_[0]) * w, z = near_[1] + (far[1] - near_[1]) * w;
        [[2.2, ROSE], [1.6, GOLD], [1, "#27c4b8"], [0.45, "#ffd27a"]].forEach(([r, colour], n) => {
          const p = (k) => [x + Math.cos(k * 0.628) * r * (k % 2 ? 0.75 : 1), top + 0.03 + n * 0.01, z + Math.sin(k * 0.628) * r * (k % 2 ? 0.75 : 1)];
          for (let k = 0; k < 10; k++) s.plain.tri([[x, top + 0.03 + n * 0.01, z], p(k + 1), p(k)], colour);
        });
      }
    });
    // little lamps along the edge by the gap
    for (let k = 0.08; k < 1; k += 0.19) {
      const p = high[0], p1 = high[1], o = high[3];
      lamp(p[0] + (p1[0] - p[0]) * k + (o[0] - p[0]) * 0.025, top + 0.25, p[2] + (p1[2] - p[2]) * k + (o[2] - p[2]) * 0.025, -1);
    }
  });

  // The long walls, sloping down to the water, with flat tops out to the dusk
  for (const [rim, side] of [[LEFT, 1], [RIGHT, -1]]) {
    let along = 0;
    show(159.3 + side * 0.2, 197, gorge, (s) => {
      for (let i = 0; i < rim.length - 1; i++) {
        const [t0, a0] = rim[i], [t1, a1] = rim[i + 1];
        const p = xyz(a0, t0, TOP), q2 = xyz(a1, t1, TOP);
        const r = xyz(a0 - side * 17, t0, DEPTH), u = xyz(a1 - side * 17, t1, DEPTH);
        face(s, p, q2, r, u, along);
        along += t1 - t0;
        const far = -128 + side * 46;
        s.plain.quad([p, q2, xyz(far, t1, TOP), xyz(far, t0, TOP)], [STONE, STONE, "#6e567e", "#6e567e"]);
        s.plain.quad([xyz(a0 + side * 3, t0, TOP + 0.02), xyz(a1 + side * 3, t1, TOP + 0.02), xyz(a1 + side * 3.5, t1, TOP + 0.02), xyz(a0 + side * 3.5, t0, TOP + 0.02)], GOLD);
        for (let k = 0.15; k < 1; k += 0.3) lamp(...xyz(a0 + (a1 - a0) * k + side * 0.7, t0 + (t1 - t0) * k, 0.45), -1);
      }
      // The near end of the wall
      const [t, a] = rim[0];
      face(s, xyz(a, t, TOP), xyz(-128 + side * 46, t, TOP), xyz(a - side * 17, t - 8, DEPTH), xyz(-128 + side * 46, t - 8, DEPTH), 0, false);
    });
  }

  // The gateway's crossbar, the deck the path crosses, and the stepped bridge under it
  // the gateway and all on it moved over with the path
  const over = drift(1195);
  show(161, 198, gorge, (s) => {
    const to = (a, t, y) => xyz(a + over, t, y);
    const slab = (ring, y, colour) => {
      const p = ring.map(([a, t]) => to(a, t, y));
      for (let i = 1; i < p.length - 1; i++) s.plain.tri([p[0], p[i], p[i + 1]], colour);
    };
    for (const [a0, a1] of [[-64, -106], [-149, -192]]) {
      slab([[a0, 1186], [a1, 1186], [a1, 1197], [a0, 1197]], TOP + 0.04, STONE);
      slab([[a0, 1187], [a1, 1187], [a1, 1187.7], [a0, 1187.7]], TOP + 0.06, GOLD);
      s.plain.quad([to(a0, 1186, TOP), to(a1, 1186, TOP), to(a1, 1186, -5), to(a0, 1186, -5)], [RIM, RIM, DARK, DARK]);
    }
    const deck = [[-105, 1194], [-149, 1194], [-151, 1199], [-139, 1216], [-117, 1216], [-103, 1199]];
    slab(deck, TOP + 0.06, STONE);
    deck.forEach(([a, t], i) => {
      const [b, u] = deck[(i + 1) % deck.length];
      s.plain.quad([to(a, t, TOP), to(b, u, TOP), to(b, u, -3.4), to(a, t, -3.4)], i ? RIM : DARK);
    });
    slab([[-105, 1194], [-149, 1194], [-148, 1195.2], [-106, 1195.2]], TOP + 0.09, GOLD);
    slab([[-105, 1194], [-103, 1199], [-117, 1216], [-117.8, 1215.2], [-104.6, 1199]], TOP + 0.09, GOLD);
    // flowers laid out on the deck in rings
    for (const [a, t] of [[-112, 1201], [-141, 1202], [-134, 1211]]) {
      for (const [r, colour, y] of [[2.6, ROSE, 0.1], [1.9, "#ffae2b", 0.11], [1.2, "#27c4b8", 0.12], [0.55, "#ffd27a", 0.13]]) {
        slab(Array.from({ length: 10 }, (_, i) => [a + Math.cos(i * 0.628) * r * (i % 2 ? 0.8 : 1), t + Math.sin(i * 0.628) * r * (i % 2 ? 0.8 : 1)]), TOP + y, colour);
      }
    }
    const block = (a, t, wide, long, y, tall) => {
      const ring = [[a - wide / 2, t], [a + wide / 2, t], [a + wide / 2, t + long], [a - wide / 2, t + long]];
      slab(ring, y, STONE);
      for (const [i, j, c] of [[0, 1, RIM], [1, 2, DARK], [3, 0, PALE]]) {
        s.plain.quad([to(...ring[i], y), to(...ring[j], y), to(...ring[j], y - tall), to(...ring[i], y - tall)], c);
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
  risen = 163;
  for (const [a, t] of [[-105.8, 1195], [-148.2, 1195], [-149.8, 1199], [-104.2, 1199], [-118, 1214.8], [-138.5, 1214.8], [-112, 1201], [-141, 1202], [-134, 1211]]) {
    lamp(...xyz(a + over, t, 0.55), -1);
  }

  /* The water, and what floats on it */

  const ripples = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#14486a";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 80; i++) {
      g.fillStyle = ["#1a5575", "#11405f", "#20607c", "#2a5080", "#4a5080"][i % 5];
      g.beginPath();
      g.ellipse(rand() * 256, rand() * 256, 6 + rand() * 20, 1 + rand() * 1.5, 0.78, 0, Math.PI * 2);
      g.fill();
    }
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = 1000;
    return t;
  })();
  ripples.repeat.set(16, 15);
  const pool = sheet();
  pool.quad([xyz(60, 950, 0), xyz(-310, 950, 0), xyz(-310, 1420, 0), xyz(60, 1420, 0)], "#ffffff", [[0, 0], [1, 0], [1, 1], [0, 1]]);
  const skin2 = basic({ map: ripples, vertexColors: true, side: 2, transparent: true });
  const surface = pool.mesh(skin2);
  surface.renderOrder = -1;
  owned.push(ripples);
  group.add(surface);
  parts.push({ from: 142.8, to: 197, meshes: [surface] });
  move(142.8, 197, (beat, seconds) => {
    // it wells up out of the dusk
    skin2.opacity = ease(beat, 142.8, 144.2);
    surface.position.y = water(beat);
    ripples.offset.set(seconds * 0.012, seconds * 0.008);
  });

  const soft = glow("#ffa540", "#fff0c0");
  const light = basic({ map: soft, color: "#ffffff", transparent: true, depthWrite: false, blending: 2, opacity: 0.55 });
  const mirror = basic({ map: soft, transparent: true, depthWrite: false, blending: 2, opacity: 0.5 });
  owned.push(soft);
  const flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

  // Lamps in the niches and along the edges, lit in waves ahead of the line
  const flame = shape((s) => {
    const p = [[0, 0.62, 0], [0.2, 0.18, 0], [0, 0.18, 0.2], [-0.2, 0.18, 0], [0, 0.18, -0.2], [0, 0, 0]];
    for (let i = 1; i <= 4; i++) {
      const a = p[i], b = p[(i % 4) + 1];
      s.tri(p[0], b, a, "#fff6d0", "#ffb43a", "#ffb43a").tri(p[5], a, b, "#ff7a2a", "#ffb43a", "#ffb43a");
    }
  });
  const flames = many(flame, basic({ vertexColors: true }), lamps.length, 143, 198);
  const halos = many(flat, light, lamps.length, 143, 198);
  const glints = many(flat, mirror, lamps.length, 143, 197);
  move(143, 198, (beat) => {
    const level = water(beat);
    lamps.forEach((l, i) => {
      // lit from the top row down, a little before the line arrives
      const on = ease(beat, l.beat - 7 + l.row * 0.7, l.beat - 6 + l.row * 0.7) * ease(beat, l.risen, l.risen + 0.8);
      if (on <= 0 || l.y < level + 0.2 || Math.abs(l.beat - beat) > 22) {
        hide(flames, i);
        hide(halos, i);
        hide(glints, i);
        return;
      }
      // a wave of brightness runs on up the well with the beat
      const wave = world.calm ? 1 : 1 + 0.22 * Math.sin((beat - l.t / 26) * Math.PI);
      const s = on * wave * (l.row < 0 ? 0.85 : 1.25);
      put(flames, i, l.x, l.y - 0.25, l.z, s);
      put(halos, i, l.x, l.y - 0.2, l.z, 2.4 * s, 1, 2.4 * s);
      if (l.out && l.y - level < 7) put(glints, i, l.x + l.out[0] * 1.6, level + 0.04, l.z + l.out[1] * 1.6, 1.1 * s, 1, (5 + Math.sin(beat * 2 + i) * 0.5) * s, Math.PI / 4);
      else hide(glints, i);
    });
    [flames, halos, glints].forEach(changed);
  });

  // Whether a place is over one of the blocks, and how high its top is
  const under = (a, t) => {
    let top = -Infinity;
    for (const [t0, t1, inner, outer, y] of BLOCKS) {
      if (t > t0 - 1 && t < t1 + 4 && a > Math.min(inner, outer) - 2 && a < Math.max(inner, outer) + 2) top = Math.max(top, y);
    }
    return top;
  };

  // A river of candles on the air: three strands that part between the line's corners and meet at each one
  const corners = world.level.turns.map((t) => t.beat - 2.813).filter((b) => b > 143);
  const parting = (s) => {
    const i = Math.max(1, corners.findIndex((c) => c > s));
    const a = corners[i - 1], b = corners[i] ?? a + 1;
    return Math.sin(Math.PI * clamp01((s - a) / (b - a))) * Math.min(2.6, 1.3 * (b - a));
  };
  const COUNT = 300, SPAN = 22, DS = SPAN / COUNT;
  const bowl = shape((s) => {
    s.prism(Array.from({ length: 6 }, (_, i) => [Math.cos(i * 1.047) * 0.24, Math.sin(i * 1.047) * 0.24]), -0.24, 0, { cap: "#8a3a3a", high: "#d8704a", low: "#7a3044", grow: 1.7 });
  });
  const bowls = many(bowl, basic({ vertexColors: true }), COUNT, 148, 221);
  const wicks = many(flame, basic({ vertexColors: true }), COUNT, 148, 221);
  const shine = many(flat, light, COUNT, 148, 221);
  const scatter = Array.from({ length: 97 }, () => [rand(), rand(), rand()]);
  move(148, 221, (beat) => {
    const drift = beat * 0.55, first = Math.ceil((beat - 7 - drift) / DS);
    for (let i = 0; i < COUNT; i++) {
      const k = first + i, s = k * DS + drift;
      const [p, o, n] = scatter[((k % 97) + 97) % 97];
      const show = ease(s, beat - 7, beat - 5) * ease(beat + 15 - s, 0, 2.5) * ease(s, 150.6, 152) * ease((beat - 148) * 9 - (s - 150.6), 0, 4);
      if (show <= 0 || s > 218) {
        hide(bowls, i);
        hide(wicks, i);
        hide(shine, i);
        continue;
      }
      const t = way.tAt(s) + (p - 0.5) * 1.4, strand = (((k % 3) + 3) % 3) - 1;
      let a = way.smoothA(t, 9) + 8 + 1.6 * Math.sin(s * 0.55) + strand * (0.7 + parting(s)) + (o - 0.5) * 1.3;
      let y = Math.max(-2.6, under(a, t) + 0.8) + Math.sin(s * 2.1 + beat * 1.6 + n * 6) * 0.22 + (n - 0.5) * 0.5;
      // In the garden they come down and float on the channel, either side of the line.
      const land = ease(s, 184, 189);
      if (land > 0) {
        const afloat = way.pathA(t) + (strand > 0 ? -1 : 1) * (2.3 + o * 2.2);
        a += (afloat - a) * land;
        y += (0.1 - y) * land;
      }
      const [x, z] = at(a, t);
      put(bowls, i, x, y, z, show);
      put(wicks, i, x, y, z, show * 1.15);
      put(shine, i, x, y - 0.3, z, 1.5 * show, 1, 1.5 * show);
    }
    [bowls, wicks, shine].forEach(changed);
  });

  // Lotus on the water, opening as the line passes
  const petal = shape((s) => {
    s.tri([0, 0, 0], [0.55, 0.05, 0.3], [1, 0, 0], "#fff0f6", "#ffd0e4", "#ff8ac0");
    s.tri([0, 0, 0], [1, 0, 0], [0.55, 0.05, -0.3], "#fff0f6", "#ff8ac0", "#ffd0e4");
  });
  const pad = shape((s) => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 10) * 6.283, b = ((i + 1) / 10) * 6.283;
      s.tri([0, 0, 0], [Math.cos(b), 0, Math.sin(b)], [Math.cos(a), 0, Math.sin(a)], "#3f9a70", "#57a85a", "#57a85a");
    }
  });
  const flowers = [];
  for (let t = 978; t < 1184; t += 4.2) {
    for (const side of [-1, 1]) {
      const a = way.pathA(t) + side * pick(4, 13), y = under(a, t);
      if (y > -30) continue;
      flowers.push({ a, t: t + pick(-1.5, 1.5), turn: rand() * 6, r: pick(1.1, 1.8), beat: way.beatAt(t), pink: rand() });
    }
  }
  const PETALS = 13;
  const petals = many(petal, basic({ vertexColors: true, side: 2 }), flowers.length * PETALS, 146, 197);
  const pads = many(pad, basic({ vertexColors: true, side: 2 }), flowers.length, 146, 197);
  const hearts = many(new OctahedronGeometry(0.28), basic({ color: "#ffd04a" }), flowers.length, 146, 197);
  flowers.forEach((f, n) => {
    for (let i = 0; i < PETALS; i++) petals.setColorAt(n * PETALS + i, tint.set(f.pink < 0.6 ? "#ffffff" : f.pink < 0.8 ? "#ffd27a" : "#c8b0ff"));
  });
  move(146, 197, (beat) => {
    const level = water(beat);
    flowers.forEach((f, n) => {
      const [x, z] = at(f.a, f.t), open = ease(beat, f.beat - 2.5, f.beat - 0.5);
      const y = level + 0.12 + Math.sin(beat * 1.5 + n) * 0.05;
      // they spread on the water as it settles
      const grown = ease(beat, 146 + (n % 5) * 0.2, 147.6 + (n % 5) * 0.2), r = f.r * grown;
      put(pads, n, x + 0.5, level + 0.06, z, r * 1.25, 1, r * 1.25, f.turn);
      put(hearts, n, x, y + 0.3, z, open * grown);
      for (let i = 0; i < PETALS; i++) {
        const outer = i < 8, turn = f.turn + (outer ? i / 8 : (i - 8) / 5 + 0.08) * Math.PI * 2;
        const tilt = outer ? 1.42 - open * 1.2 : 1.5 - open * 0.7;
        put(petals, n * PETALS + i, x, y, z, r * (outer ? 1 : 0.7), 1, r * (outer ? 1 : 0.7), turn, 0, tilt);
      }
    });
    [petals, pads, hearts].forEach(changed);
  });

  // Stairs that slide out of the walls, down to under the path
  const steps = treads(spot);
  const tread = shape((s) => {
    const ring = [[-1.4, -1.6], [1.4, -1.6], [1.4, 1.6], [-1.4, 1.6]];
    s.prism(ring, -0.55, 0, { cap: PALE, high: RIM, low: DARK });
    s.prism([[-1.4, -1.6], [-1.15, -1.6], [-1.15, 1.6], [-1.4, 1.6]], 0, 0.03, { cap: GOLD, high: GOLD, low: GOLD });
  });
  const stairs = many(tread, basic({ vertexColors: true, side: 2 }), steps.length, 160, 197);
  move(160, 197, (beat) => {
    steps.forEach((s, i) => {
      const k = ease(beat, s.out - 0.8, s.out);
      if (k <= 0) return hide(stairs, i);
      // out of the wall's face
      const [x, z] = at(s.a + s.side * (1 - k) * 9, s.t);
      put(stairs, i, x, s.y, z, s.side, 1, 1, Math.PI / 4);
    });
    changed(stairs);
  });

  // Peacocks that walk up to the edge and fan their tails
  const birds = peacocks(spot);
  const body = shape((s) => {
    s.at({ y: 1.45 }, () => s.rock(rand, 1.15, 1.1, 1.9, "#2a6ad0", { low: "#1c3a90", rough: 0.12 }));
    s.pole([0, 1.6, 0.55], [0, 2.7, 0.95], 0.3, "#1f8fd0", 0.16, 5);
    s.pole([0, 2.7, 0.95], [0, 2.95, 1.1], 0.24, "#27c4b8", 0.2, 5);
    s.pole([0, 2.9, 1.15], [0, 2.8, 1.62], 0.09, "#ffd27a", 0.02, 4);
    for (const x of [-0.25, 0, 0.25]) {
      s.pole([0, 3.05, 0.95], [x, 3.55, 0.85], 0.03, "#27c4b8", 0.03, 3);
      s.at({ x, y: 3.6, z: 0.85 }, () => s.box(0.16, 0.16, 0.16, "#ffae2b"));
    }
  });
  const leg = shape((s) => {
    s.pole([0, 0, 0], [0, -1.05, 0], 0.1, "#c89060", 0.07, 4);
    s.pole([0, -1.02, 0], [0, -1.05, 0.34], 0.07, "#c89060", 0.04, 3);
  });
  const feather = shape((s) => {
    s.quad([-0.07, 0, 0], [0.07, 0, 0], [0.36, 2.5, 0], [-0.36, 2.5, 0], "#1f8a60", "#3fc080");
    s.tri([-0.36, 2.5, 0], [0.36, 2.5, 0], [0, 3.55, 0], "#3fc080", "#3fc080", "#8ae0a0");
    for (const [r, y, c, z] of [[0.4, 2.75, "#ffae2b", 0.02], [0.27, 2.75, "#27c4b8", 0.04], [0.14, 2.72, "#203080", 0.06]]) {
      s.quad([0, y - r, z], [r, y, z], [0, y + r * 1.2, z], [-r, y, z], c);
    }
  });
  const FEATHERS = 13;
  const skin = basic({ vertexColors: true, side: 2 });
  const bodies = many(body, skin, birds.length, 146, 198);
  const legs = many(leg, skin, birds.length * 2, 146, 198);
  const tails = many(feather, skin, birds.length * FEATHERS, 146, 198);
  const whole = new Matrix4(), one = new Matrix4(), scale = 1.5;
  const piece = (mesh, i, x, y, z, rx, rz, sx = 1, sy = 1) => {
    one.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, 0, rz, "XYZ")), size.set(sx, sy, 1));
    mesh.setMatrixAt(i, m5.multiplyMatrices(whole, one));
  };
  move(146, 198, (beat) => {
    birds.forEach((b, n) => {
      const come = ease(beat, b.beat - 5, b.beat - 3), far = (1 - come) * 4;
      const fan = ease(beat, b.beat - 2.6, b.beat - 1.2);
      const [x, z] = at(b.a + b.side * far, b.t);
      // faces the gap while walking, then turns a little to the camera
      const ry = Math.atan2(-b.side * R - R * fan, b.side * R - R * fan);
      const step = come > 0 && come < 1 ? Math.sin(far * 4) : 0;
      const show = beat > b.beat - 6 ? ease(beat, b.beat - 6, b.beat - 5) : 0;
      whole.compose(v.set(x, b.y, z), q.setFromEuler(e.set(0, ry, 0)), size.setScalar(scale * show));
      piece(bodies, n, 0, Math.abs(step) * 0.08, 0, 0, 0);
      for (const k of [-1, 1]) piece(legs, n * 2 + (k + 1) / 2, k * 0.28, 1.05, 0, step * k * 0.55, 0);
      const breathe = Math.sin(beat * Math.PI + n) * 0.02;
      for (let i = 0; i < FEATHERS; i++) {
        const u = i / (FEATHERS - 1) - 0.5;
        // trailing flat behind, then up and open
        piece(tails, n * FEATHERS + i, 0, 1.55, -0.6 - Math.abs(u) * 0.05, (-1.72 + (1.55 + breathe) * fan), -u * (0.35 + 2.75 * fan), 0.55 + 0.45 * fan, 0.8 + 0.2 * fan);
      }
    });
    [bodies, legs, tails].forEach(changed);
  });
}
