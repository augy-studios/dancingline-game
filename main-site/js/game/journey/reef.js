// The Journey: black rocks and the storm

import { BoxGeometry } from "../../../vendor/three.min.js";
import { area } from "../ground.js";
import { Sculpt, painted, shade } from "../sculpt.js";
import { clamp01, ease } from "./kit.js";

const SLATE = "#4b5e71", DARK = "#232c37", R = Math.SQRT1_2;
const RIM = "#b9fcfd", PLANKS = ["#d9bf9c", "#c3a88a", "#b0926f", "#e3ccab"], TAR = "#3b2f20";

// A flat ring round an outline, at the water
function rim(s, poly, wide, y) {
  const p = area(poly) > 0 ? [...poly].reverse() : poly, n = p.length;
  const out = p.map((v, i) => {
    const [a, b] = [p[(i + n - 1) % n], p[(i + 1) % n]];
    const unit = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
    const m = unit(a[1] - v[1], v[0] - a[0]), o = unit(v[1] - b[1], b[0] - v[0]);
    const k = wide / Math.max(0.4, 1 + m[0] * o[0] + m[1] * o[1]);
    return [v[0] + (m[0] + o[0]) * k, v[1] + (m[1] + o[1]) * k];
  });
  p.forEach((v, i) => {
    const j = (i + 1) % n;
    s.quad([v[0], y, v[1]], [p[j][0], y, p[j][1]], [out[j][0], y, out[j][1]], [out[i][0], y, out[i][1]], RIM);
  });
}

// A long flat timber or stone from one point to another, `tip` narrows its far end
function beam(s, a, b, wide, thick, colour, under = colour, tip = 1) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
  let side = [-d[2], 0, d[0]];
  const k = Math.hypot(...side) || 1;
  side = side.map((v) => v / k);
  const up = [side[1] * d[2] - side[2] * d[1], side[2] * d[0] - side[0] * d[2], side[0] * d[1] - side[1] * d[0]].map((v) => v / l);
  const at = (p, i, j, w) => p.map((v, n) => v + side[n] * i * wide * 0.5 * w + up[n] * j * thick * 0.5 * w);
  const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const A = ring.map(([i, j]) => at(a, i, j, 1)), B = ring.map(([i, j]) => at(b, i, j, tip));
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    s.quad(A[j], A[i], B[i], B[j], i === 2 ? colour : under);
  }
  s.quad(A[0], A[1], A[2], A[3], under).quad(B[3], B[2], B[1], B[0], under);
}

// A plank broken to a point
function plank(s, a, b, wide, colour) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const mid = a.map((v, i) => v + d[i] * 0.72);
  const under = shade(colour, 0.7);
  beam(s, a, mid, wide, 0.3, colour, under);
  beam(s, mid, b, wide, 0.3, colour, under, 0.05);
}

export function reef(kit) {
  const { rand, pick, any, beside, basic, part, of, bob, cloud, move, group, parts, solid, owned, reach, rising, piece } = kit;

  /* Black rocks and the storm */

  const foam = basic({ vertexColors: true, side: 2 });
  const slate = () => ({ cap: any([SLATE, "#465869", "#526679"]), high: shade(SLATE, 0.62), low: DARK });

  // Far off they are pale in the mist, and darken as the line comes near.
  const mist = { uPale: { value: 0 } }, stone = painted();
  stone.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, mist);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uPale;")
      .replace("#include <fog_fragment>", "gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.83, 0.92, 0.92), uPale);\n#include <fog_fragment>");
  };
  owned.push(stone);
  move(80, 126, (b) => { mist.uPale.value = 0.88 * (1 - clamp01((b - 88) / 7)); });
  {
    const s = new Sculpt(), edge = new Sculpt(), up = [], foamUp = [];
    const surface = (c, draw, drawEdge) => {
      // Deep enough to be hidden under the sea bed of low graphics
      const come = Math.max(80, reach(c.x, c.z) - 9) + rand() * 0.8, deep = c.top + 5;
      piece(s, up, draw, come, deep, Infinity, 0, 2.5);
      piece(edge, foamUp, drawEdge, come, deep, Infinity, 0, 2.5);
    };
    for (const c of of("rock")) surface(c, () => {
      if (c.crown) s.prism(c.poly, -0.6, c.top, { cap: "#51667a", high: "#3b4a5a", low: DARK, grow: 0.8 });
      else if (c.beat > 115.5) s.prism(c.poly, -0.6, c.top, { ...slate(), grow: pick(0.7, 0.9), slope: pick(-0.2, 0.2) });
      else s.prism(c.poly, -0.6, c.top, slate());
    }, () => rim(edge, c.poly, 0.24, 0.12));
    // Tall slabs, leaning away from the way
    for (const c of of("crag")) surface(c, () => {
      const out = Math.sign(c.across) * pick(0.05, 0.3) * c.top, along = pick(-0.2, 0.2) * c.top;
      const poly = area(c.poly) > 0 ? [...c.poly].reverse() : c.poly;
      const narrow = pick(0.7, 0.95), slope = pick(-0.45, 0.45);
      const up = poly.map(([x, z]) => {
        const X = (x - c.x) * narrow, Z = (z - c.z) * narrow;
        return [c.x + X + (out + along) * R, c.top + slope * X, c.z + Z + (along - out) * R];
      });
      const cap = any(["#55697c", "#4b5e71", "#5d7286"]);
      for (let i = 1; i < up.length - 1; i++) s.tri(up[0], up[i], up[i + 1], cap);
      poly.forEach(([x, z], i) => {
        const j = (i + 1) % poly.length;
        s.quad(up[j], up[i], [x, -0.6, z], [poly[j][0], -0.6, poly[j][1]], "#3e4f62", DARK);
      });
    }, () => rim(edge, c.poly, 0.26, 0.12));
    const meshes = [s.mesh(stone), edge.mesh(foam, false)];
    group.add(...meshes);
    parts.push({ from: 80, to: 126, meshes });
    rising(meshes[0], up, 80, 126);
    rising(meshes[1], foamUp, 80, 126);
  }

  // Long pointed spars of rock crossing high over the way. Each turns see-through while the line is under it.
  [
    [[105.8, 7, 1.5, 4.5], [103, -9, 0, 4], 2, 104.4, 106.1],
    [[103.5, 10, 0, 3], [107.3, -9, -1, 7], 2, 105.5, 107.2],
    [[111.5, -10, 1, 6], [110, 8, 2, 8], 1, 111.3, 113],
  ].forEach(([from, to, n, under, past]) => {
    const s = new Sculpt();
    const p = beside(from[0], from[1], from[2]), q = beside(to[0], to[1], to[2]);
    for (let i = 0; i < n; i++) {
      // A tip at each end and a four sided waist, thickest a third of the way along
      const o = i * 1.9, wide = i ? 0.7 : 1.5;
      const a = [p.x + o * R, from[3], p.z + o * R], b = [q.x + o * R, to[3] - i * 0.6, q.z + o * R];
      const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, sx = -(b[2] - a[2]) / long, sz = (b[0] - a[0]) / long;
      const waist = [0.35, 0.72].map((t, k) => {
        const [x, y, z] = a.map((v, j) => v + (b[j] - v) * t), w = wide * (k ? 0.75 : 1);
        return [[x + sx * w, y, z + sz * w], [x, y + w * 0.55, z], [x - sx * w, y, z - sz * w], [x, y - w * 0.55, z]];
      });
      const tone = ["#4a5d6e", "#3f5162", "#27323f", "#2f3c4a"];
      for (let j = 0; j < 4; j++) {
        const k = (j + 1) % 4;
        s.tri(a, waist[0][k], waist[0][j], tone[j]).tri(b, waist[1][j], waist[1][k], tone[j]);
        s.quad(waist[0][j], waist[0][k], waist[1][k], waist[1][j], tone[j]);
      }
    }
    const glass = basic({ vertexColors: true, transparent: true });
    const mesh = s.mesh(glass, false);
    group.add(mesh);
    parts.push({ from: under - 4, to: 122, meshes: [mesh] });
    const long = Math.hypot(p.x - q.x, p.z - q.z) || 1;
    move(under - 4, 122, (b) => {
      const far = 45 * (1 - ease(b, under - 4, under - 1.2));
      mesh.position.set(((p.x - q.x) / long) * far, far * 0.15, ((p.z - q.z) / long) * far);
      glass.opacity = 1 - 0.75 * ease(b, under - 0.4, under) * (1 - ease(b, past, past + 0.4));
    });
  });

  /* The broken ship: a fan of planks, and the mast with its yard */

  const wrecks = (w) => {
    for (let i = 0; i < 10; i++) {
      const k = i / 9 - 0.5, x = k * 6.5 + pick(-0.3, 0.3), up = pick(2.4, 5) * (1 - Math.abs(k) * 0.6);
      plank(w, [x * 0.5, -0.5, -2], [x * 1.1, up, pick(1.5, 3)], pick(0.7, 1.15), any(PLANKS));
    }
    for (let i = 0; i < 4; i++) beam(w, [pick(-3, 0), 0.3, pick(-1.5, 1)], [pick(0, 3), pick(0.5, 1.4), pick(-1, 1.5)], 0.3, 0.25, TAR);
  };
  const mast = (w) => {
    for (let i = 0; i < 6; i++) {
      plank(w, [-2.6 + i * 0.2, -0.6, -1.2 + i * 0.45], [1.2 + pick(0, 1.6), 2.2 + pick(0, 1.6), -1.6 + i * 0.55], pick(0.5, 0.8), any(PLANKS));
    }
    beam(w, [-1.6, 0, 0], [1.8, 5, 0], 0.4, 0.4, "#8a6c4c", "#5a4430");
    beam(w, [-1.2, 3.8, 0.3], [2.4, 2.4, -0.3], 0.28, 0.28, "#a88a68", "#6a5238");
  };
  // Its pieces face the camera, `x` of each running to the right on screen
  const FACE = (-3 * Math.PI) / 4;
  [[wrecks, 290.3, 284, 0], [mast, 308.6, 291, 3]].forEach(([draw, x, z, phase]) => {
    const w = new Sculpt();
    draw(w);
    // Unlit, so the pale timber still shows under the storm
    const mesh = w.mesh(foam, false);
    mesh.position.set(x, 0.9, z);
    mesh.rotation.set(0, FACE, 0, "YXZ");
    group.add(mesh);
    parts.push({ from: 106, to: 126, meshes: [mesh] });
    bob(mesh, 106, 126, 0.9, phase, 2.2);
    move(106, 126, (b) => { mesh.position.y -= 10 * (1 - ease(b, 106, 109)); });
  });
  part(106, 126, () => {
    const s = new Sculpt();
    beam(s, [308, 0.25, 287], [306.2, 0.45, 293.5], 0.35, 0.3, TAR);
    const mesh = s.mesh(solid);
    move(106, 126, (b) => { mesh.position.y = -5 * (1 - ease(b, 106, 108)); });
    return [mesh];
  });

  /* Breaking waves: a long curled ridge, a white cap over a see-through face */

  const sea = basic({ vertexColors: true, transparent: true, opacity: 0.8, side: 2, depthWrite: false });
  // across the wave: [towards the camera, height]
  const BACK = [[-3.4, -0.3], [-1.9, 0.55], [-0.5, 0.95]], CAP = [[-0.5, 0.95], [0.6, 1], [1.5, 0.82], [1.7, 0.6]], FRONT = [[1.7, 0.6], [0.8, 0.5], [0.9, 0.22], [2, -0.1]];
  const wave = (long, high) => {
    const body = new Sculpt(), cap = new Sculpt(), N = 12;
    const rise = Array.from({ length: N + 1 }, (_, i) => Math.sin(Math.PI * (0.04 + 0.92 * (i / N))) ** 0.6 * pick(0.82, 1.15));
    const at = (i, [z, y]) => [(i / N - 0.5) * long, y * high * rise[i], z * rise[i] + Math.sin(i * 1.7) * 0.25];
    const strip = (s, line, colours) => {
      for (let i = 0; i < N; i++) {
        for (let k = 0; k < line.length - 1; k++) s.quad(at(i, line[k]), at(i + 1, line[k]), at(i + 1, line[k + 1]), at(i, line[k + 1]), colours[k], colours[k + 1]);
      }
    };
    strip(body, BACK, ["#2f7f93", "#4fb4c6", "#a6e6ee"]);
    strip(body, FRONT, ["#bdf0f4", "#58c2d2", "#35899c", "#2a6d80"]);
    strip(cap, CAP, ["#cfe9ee", "#ffffff", "#f1fbfc", "#d4f1f4"]);
    // Ragged white water hanging from the lip and flying off one end
    for (let i = 0; i < 26; i++) {
      const end = i < 12, x = end ? long * pick(0.36, 0.56) : long * pick(-0.45, 0.45);
      const y = high * (end ? pick(0.1, 1.15) : pick(0.45, 0.7)), z = end ? pick(-1, 2) : pick(1.4, 2), r = pick(0.2, end ? 0.75 : 0.45);
      cap.tri([x - r, y, z], [x + r, y + pick(-r, r), z], [x + pick(-r, r), y + pick(0.5, 1.6) * r * (end ? 1 : -2), z + 0.2], "#e9f4f6");
    }
    return [body.mesh(sea, false), cap.mesh(foam, false)];
  };
  // From one end to the other, on the water
  [[312.6, 280.5, 306.6, 297.5, 5.4, 0], [297.5, 301, 285, 311.5, 4.2, 2.2], [322, 296, 313, 313, 3.2, 4.1]].forEach(([x0, z0, x1, z1, high, phase], i) => {
    const meshes = wave(Math.hypot(x1 - x0, z1 - z0), high);
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, turn = Math.atan2(z0 - z1, x1 - x0);
    // The face has to look back towards the camera
    const ry = Math.sin(turn) + Math.cos(turn) > 0 ? turn + Math.PI : turn;
    meshes.forEach((m) => {
      m.position.set(x, 0, z);
      m.rotation.set(0, ry, 0, "YXZ");
      group.add(m);
    });
    parts.push({ from: 106, to: 126, meshes });
    move(106, 126, (b, t) => {
      const roll = Math.sin(t * 2.2 + phase), under = (1 - ease(b, 106 + i * 0.5, 108.5 + i * 0.5)) * (high * 1.3 + 4);
      for (const m of meshes) {
        m.position.set(x + Math.sin(ry) * roll * 0.7, roll * 0.25 - under, z + Math.cos(ry) * roll * 0.7);
        m.rotation.x = roll * 0.12;
        m.scale.y = 0.9 + 0.2 * Math.sin(t * 1.6 + phase * 2);
      }
    });
  });

  /* Splashes: jagged bursts against the rocks and off the waves */

  const burst = (x, y, z, from, size) => {
    const s = new Sculpt();
    for (let i = 0; i < 16; i++) {
      const a = pick(0, 6.283), far = pick(0.2, 1), r = pick(0.16, 0.34);
      const foot = [Math.cos(a) * far, 0, Math.sin(a) * far], head = [foot[0] * 1.7, pick(0.4, 1.3) * (1.2 - far * 0.6), foot[2] * 1.7];
      s.tri([foot[0] - r, 0, foot[2]], [foot[0] + r, 0, foot[2]], head, "#a9dcea", "#a9dcea", "#ffffff");
      s.tri([foot[0], 0, foot[2] - r], [foot[0], 0, foot[2] + r], head, "#a9dcea", "#a9dcea", "#ffffff");
    }
    const mesh = s.mesh(foam, false);
    mesh.position.set(x, y, z);
    mesh.visible = false;
    group.add(mesh);
    parts.push({ from: from - 1, to: from + 2.5, meshes: [mesh] });
    move(from - 1, from + 2.5, (b) => {
      const k = (b - from) / 1.4;
      mesh.visible = k > 0 && k < 1;
      const grow = size * (0.5 + 0.5 * k) * ease(k, 0, 0.2) * (1 - ease(k, 0.75, 1));
      mesh.scale.set(grow, size * Math.sin(Math.PI * Math.max(0, Math.min(1, k))), grow);
    });
  };
  const near = of("rock").filter((c) => c.beat > 113.5 && c.beat < 121 && Math.abs(c.across) > 3.5 && Math.abs(c.across) < 11);
  near.filter((_, i) => i % Math.max(1, Math.floor(near.length / 10)) === 0).forEach((c, i) => {
    burst(c.x, 0, c.z, (i % 2 ? 118.7 : 115.7) + (i % 3) * 0.15, pick(1.2, 1.8));
  });
  burst(309, 1.5, 285, 116.7, 3);
  burst(307, 1.5, 295, 118.7, 3.4);
  burst(293, 1, 305, 118.8, 2.6);

  // Iced rocks tumbling in the swell, off to the right
  [[115, -17, 2], [117, -21, 5], [118, -15, 9]].forEach(([b, across, ahead], i) => {
    const s = new Sculpt();
    s.rock(rand, pick(2.4, 3.4), pick(2.2, 3), pick(2.4, 3.2), "#cfe8ee", { low: "#3a5468", rough: 0.35 });
    const p = beside(b, across, ahead), mesh = s.mesh(solid, false);
    mesh.position.set(p.x, 0.4, p.z);
    group.add(mesh);
    parts.push({ from: 108, to: 126, meshes: [mesh] });
    move(108, 126, (at, t) => {
      mesh.position.y = 0.4 + Math.sin(t * 1.8 + i * 2) * 0.6 - 8 * (1 - ease(at, 108 + i * 0.3, 110.5 + i * 0.3));
      mesh.rotation.set(t * 0.8 + i, i, t * 0.5);
    });
  });

  cloud(112, 124.5, new BoxGeometry(0.045, 2.3, 0.045), basic({ color: "#dcebee", transparent: true, opacity: 0.55 }), 320, [64, 34, 64], (d, t, b) => (
    { dx: t * 7, dy: -t * (34 + d.k * 8), dz: 0, rz: 0.2, sy: ease(b, 112.3, 113.8) }
  ));
}
