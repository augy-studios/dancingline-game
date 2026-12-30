// The Journey: the crystal canyon and the pillars

import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, PlaneGeometry, SRGBColorSpace } from "../../../vendor/three.min.js";
import { mixed, painted, Sculpt } from "../sculpt.js";
import { ease, glow } from "./kit.js";
import { canyonShapes, P, SPAN } from "./shapes.js";

// Places below are [ahead, across, height]: along the road, left of it, and up
const R = Math.SQRT1_2;
const SKY = "#e0fdfa";
const TONE = { R: "#e93350", K: "#d65a88", P: "#9e6786", W: "#542f4c", C: "#a32c4c", N: "#2b3049", M: "#464f79", D: "#332a48", U: "#5c2e4b", H: "#565d7c", J: "#7c87a0", S: "#cfe9ea" };
const CAP = ["#5f6aa0", "#5a649a", "#646fa6"], SIDE = "#545d8c", DEEP = "#343b62";


// A rock from the ring round its top, down to `bottom`
function lump(s, ring, bottom, cap, high = SIDE, low = DEEP, foot = ring) {
  const turn = ring.reduce((t, [a, c], i) => {
    const [A, C] = ring[(i + 1) % ring.length];
    return t + a * C - A * c;
  }, 0);
  const up = ring.map(([a, c, y]) => P(a, c, y)), down = foot.map(([a, c]) => P(a, c, bottom));
  if (turn < 0) [up, down].forEach((l) => l.reverse());
  const n = up.length;
  for (let i = 1; i < n - 1; i++) s.tri(up[0], up[i], up[i + 1], cap);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    s.quad(up[j], up[i], down[i], down[j], high, low);
  }
}

// Flat faces that keep their own colours: one letter for each corner
function faces(s, list) {
  for (const [tones, at] of list) {
    for (let i = 1; i < at.length - 1; i++) s.tri(at[0], at[i], at[i + 1], TONE[tones[0]], TONE[tones[i]], TONE[tones[i + 1]]);
  }
}

// A long many-sided crystal hanging point down
function crystal(s, rand, tip, base, r) {
  const T = P(...tip), B = P(...base);
  const axis = [0, 1, 2].map((i) => B[i] - T[i]);
  const len = Math.hypot(...axis);
  const u = [axis[2], 0, -axis[0]], ul = Math.hypot(u[0], u[2]) || 1;
  u[0] /= ul; u[2] /= ul;
  const v = [(axis[1] * u[2]) / len, (axis[2] * u[0] - axis[0] * u[2]) / len, (-axis[1] * u[0]) / len];
  const ring = (k, wide) => Array.from({ length: 6 }, (_, i) => {
    const t = (i / 6) * Math.PI * 2, w = r * wide * (0.75 + rand() * 0.45), h = k + (rand() - 0.5) * 0.08;
    return T.map((p, j) => p + axis[j] * h + (u[j] * Math.cos(t) + v[j] * Math.sin(t)) * w);
  });
  const low = ring(0.34, 0.66), top = ring(1, 1.1);
  const tones = ["#33233f", "#482746", "#382542", "#572b49", "#2f213b", "#632d4b"];
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6, c = tones[i];
    s.tri(T, low[j], low[i], i === 1 ? "#fe2f4b" : i % 2 ? "#7a2a4a" : "#502a49", c, c);
    s.quad(low[i], low[j], top[j], top[i], c, "#33243f");
  }
}

// A leaning column in stepped lengths, going white towards the bottom
function column(s, { pale, lengths }) {
  const fade = (colour, h) => mixed(colour, SKY, Math.min(1, pale + Math.max(0, -h - 6) / 24));
  for (const { high, low, ring } of lengths) {
    const up = ring(high).map(([x, z]) => P(x, z, high)), under = ring(low).map(([x, z]) => P(x, z, low));
    s.quad(up[0], up[1], up[2], up[3], fade("#59649a", high));
    ["#464f79", "#59649a", "#343b62", "#2f3555"].forEach((tone, i) => {
      const j = (i + 1) % 4;
      s.quad(up[j], up[i], under[i], under[j], fade(tone, high), fade(tone, low));
    });
  }
}

// Blocks falling past the camera, traced on a 384 by 216 view: [beat, x, y, width]
const BLOCKS = [
  [[177.62, 262, -45, 55], [177.85, 255, -5, 68], [178, 247, 50, 60], [178.1, 231, 108, 44], [178.2, 221, 133, 33], [178.3, 208, 145, 23], [178.42, 201, 158, 0]],
  [[177.76, 340, -40, 60], [177.9, 322, 30, 85], [178, 262, 188, 96], [178.1, 219, 203, 44], [178.2, 205, 208, 30], [178.34, 196, 214, 0]],
  [[177.66, 240, -20, 26], [177.8, 227, 76, 28], [177.9, 218, 98, 22], [178, 208, 122, 17], [178.14, 198, 142, 0]],
  [[178.32, 362, 40, 26], [178.45, 320, 100, 34], [178.6, 302, 130, 32], [178.7, 272, 157, 20], [178.82, 252, 176, 12], [178.92, 244, 184, 0]],
  [[178.76, 338, -70, 100], [178.9, 322, 58, 115], [179, 273, 126, 90], [179.1, 242, 152, 64], [179.2, 220, 171, 44], [179.3, 210, 188, 30], [179.44, 203, 200, 0]],
  [[178.8, 400, -20, 60], [178.95, 366, 100, 76], [179.1, 318, 142, 50], [179.2, 296, 164, 28], [179.34, 284, 180, 0]],
];
const TAN = Math.tan((40 * Math.PI) / 180), DEEP_IN = 13; // the recording's view, and how far in front they fall
// The light shafts: top, then bottom
const BEAMS = [
  [583.7, -7.7, 15.7, 587.4, -3.9, 4.1], [584.7, -9.7, 15.7, 586.8, -5.3, 2.6], [586.5, -13.4, 15.7, 587.9, -11.3, 0.4], [587.6, -15.7, 15.7, 590.5, -14.8, 1.5], [588.6, -17.8, 15.7, 594.3, -16.1, 5.2],
  [580.3, -6.1, 10.6, 584.6, -14.2, -10.6], [582.3, -5.5, 11.1, 580.2, -6.4, -4], [597.7, -5.2, 11.1, 599.8, -4.6, -2.8], [605.2, -5.1, 11.1, 602.6, -7.4, -5.2], [612.1, -5, 11.1, 607.9, -15.9, -12.4], [619.2, -8.5, 8, 611.2, -18.7, -14.8],
];
// Hanging crystals: tip, far end, half width
const CRYSTALS = [
  [[592.7, -10.4, 3.5], [589, -6.4, 29], 3.2], [[592, -13.4, 5.2], [588.8, 1.5, 29], 3.8], [[598.7, -15.9, 9], [593.8, -15.1, 33], 3.4],
  [[589, -3.2, 8.2], [580, 13, 27], 7], [[595.4, -13.4, 8], [615, -8.3, 21], 1.3], [[596, -5, 12], [588, 12, 32], 7],
  [[603, -2, 10], [597, 9, 30], 3.6], [[585, 6, 12], [577, 20, 28], 5.5], [[612, 2, 12], [610, 12, 30], 4],
];

export function canyon(kit) {
  const { world, level, rand, pick, any, basic, part, move, reach, rising, piece } = kit;
  const flat = basic({ vertexColors: true, side: 2 });
  // Pieces come up out of the haze, each some beats before the line draws level with it (and by `last`), and may sink again.
  const raise = (from, to, items, { make = (s) => s.mesh(kit.solid), lead = 10, last, go = Infinity } = {}) => part(from, to, () => {
    const s = new Sculpt(), list = [];
    for (const { at: [x, , z], top = 0, draw, come, rise } of items) {
      const due = come ?? Math.max(from, Math.min(reach(x, z) - lead, last)) + ((((x * 0.37 + z * 0.61) % 1) + 1) % 1) * 0.5;
      piece(s, list, () => draw(s), due, rise ?? top + 45, go, 70, go < Infinity ? 2.5 : 2);
    }
    const mesh = make(s);
    rising(mesh, list, from, to);
    return [mesh];
  });
  const middle = (list) => [0, 1, 2].map((i) => list.reduce((t, p) => t + p[i], 0) / list.length);
  const rock = (ring, draw) => ({ at: middle(ring.map(([a, c, y]) => P(a, c, y))), top: Math.max(...ring.map((p) => p[2])), draw });
  const cube = (b, draw) => ({ at: [b.x, b.y, b.z], top: b.y + b.h / 2, draw });
  const post = (c) => {
    const { high, ring } = c.lengths[0], [x, z] = ring(high)[0];
    return { at: P(x, z, 0), top: high, draw: (s) => column(s, c) };
  };
  const unlit = (s) => new Mesh(s.geometry(), flat);
  const shapes = canyonShapes(level);

  // The canyon: fused slabs with glowing cracks, and the crystals over them. All of it is at rest once the rules count it as ground.
  raise(162, SPAN.floor[1], shapes.floor.map(({ ring, bottom, foot, red }) => rock(ring, (s) => (
    lump(s, ring, bottom, any(CAP), red ? "#a32c4c" : SIDE, red ? "#6e3a4d" : DEEP, foot)))), { last: 165 });
  // The glowing veins come up with the floor, and the crystals down from above
  raise(162, SPAN.floor[1], [
    ...[...shapes.glow, ...shapes.leftwall, ...shapes.haze].map((face) => ({ at: middle(face[1]), top: Math.max(...face[1].map((p) => p[1])), draw: (s) => faces(s, [face]) })),
    ...CRYSTALS.map(([tip, base, r], i) => ({ at: P(...tip), come: 167.6 + (i % 4) * 0.3, rise: -45, draw: (s) => crystal(s, rand, tip, base, r * 1.15) })),
  ], { make: unlit, last: 165 });

  // The way crosses on beams, each corner on a ragged leg
  const block = (s, b, cap, side, low) => s.at({ x: b.x, y: b.y, z: b.z, ry: b.ry }, () => s.box(b.w, b.h, b.d, cap, side, low));
  raise(170, SPAN.beams[1], shapes.beams.map((b) => cube(b, (s) => {
    if (b.leg) block(s, b, SIDE, "#464f79", mixed(DEEP, SKY, Math.max(0, -(b.y - b.h / 2) - 14) / 18));
    else block(s, b, "#59649a", SIDE, DEEP);
  })), { last: 176.5 });
  raise(170, SPAN.beams[1], shapes.columns.map(post), { make: unlit, last: 176.5 });

  // Columns that sink away once they are passed
  for (const [end, list] of [[SPAN.passed[1], shapes.passed], [197.2, shapes.stacks]]) {
    raise(174, end + 2.8, list.map(post), { make: unlit, last: 179, go: end });
  }

  // The cliff on the right of the chasm, which melts into the haze once it is passed
  const thin = world.haze.add(painted({ transparent: true }));
  kit.owned.push(thin);
  let wall;
  raise(174, SPAN.cliff[1], shapes.cliff.map(({ ring, bottom, foot }) => rock(ring, (s) => lump(s, ring, bottom, any(CAP), "#4a5380", "#343b62", foot))), {
    last: 178.5,
    make: (s) => {
      wall = s.mesh(kit.solid);
      wall.userData.also = thin;
      return wall;
    },
  });
  move(...SPAN.cliff, (b) => {
    const gone = ease(b, SPAN.cliff[1] - 2.5, SPAN.cliff[1]);
    thin.opacity = 1 - gone;
    wall.material = gone ? thin : kit.solid;
  });

  // The great rock that carries the path to the rope bridge
  raise(180, SPAN.great[1] + 2.8, [
    ...shapes.great.map(({ ring, bottom, foot, inner, lumpy, wall }) => rock(ring, (s) => {
      if (lumpy) lump(s, ring, bottom, any(CAP), "#4a5380", "#2f3555", foot);
      else if (wall) lump(s, ring, bottom, CAP[0], "#47507c", "#3a4268", foot);
      else lump(s, ring, bottom, inner ? CAP[0] : any(CAP));
    })),
    ...shapes.chunks.map((b) => cube(b, (s) => block(s, b, any(CAP), SIDE, DEEP))),
  ], { last: 186, go: SPAN.great[1] });

  // Raised rock at the far end of the canyon
  raise(171, SPAN.raised[1], shapes.raised.map(({ ring, bottom }) => rock(ring, (s) => lump(s, ring, bottom, any(CAP)))), { last: 173.5 });

  // Blocks breaking off and falling into the chasm, close to the camera
  for (const [n, list] of BLOCKS.entries()) {
    // Each drops in from above the screen, and shrinks away over a little longer
    const last = list[list.length - 1];
    const keys = [[list[0][0] - 0.35, list[0][1], -110, list[0][3]], ...list.slice(0, -1), [last[0] + 0.3, last[1], last[2] + 12, 0]];
    const from = keys[0][0], to = keys[keys.length - 1][0];
    let mesh;
    part(from, to, () => {
      const box = new Sculpt();
      box.box(1, 1, 1, "#464f79", "#343b62", "#2a2f47");
      mesh = unlit(box);
      mesh.frustumCulled = false;
      return [mesh];
    });
    move(from, to, (b) => {
      let i = 1;
      while (i < keys.length - 1 && keys[i][0] < b) i++;
      const p = keys[i - 1], q = keys[i], k = Math.max(0, Math.min(1, (b - p[0]) / (q[0] - p[0])));
      const at = (j) => p[j] + (q[j] - p[j]) * k;
      const cam = world.camera, tall = Math.max(1, 1 / (cam.projectionMatrix.elements[5] * TAN)); // phones see further up and down
      mesh.position.set((at(1) / 192 - 1) * TAN * (16 / 9) * DEEP_IN, (1 - at(2) / 108) * TAN * tall * DEEP_IN, -DEEP_IN).applyMatrix4(cam.matrixWorld);
      mesh.scale.setScalar(((at(3) / 108) * TAN * DEEP_IN) / 1.25);
      mesh.rotation.set((b - from) * 1.6 + n, 0.5 + (b - from) * 1.1, 0.15);
    });
  }

  // A puff of dust as the canyon comes out of the fog
  const dust = basic({ map: glow("#8d7a66", "#6f5f55"), transparent: true, depthWrite: false, opacity: 0 });
  const puff = [];
  part(168.6, 171.4, () => {
    for (const [a, c, y, w] of [[585.6, 33, 3, 30], [583, 29, 6, 17], [589, 36, 0, 20]]) {
      const mesh = new Mesh(new PlaneGeometry(w, w * 0.8), dust);
      mesh.position.set(...P(a, c, y));
      mesh.rotation.order = "YXZ";
      mesh.rotation.set(-0.55, -Math.PI * 0.75, 0);
      puff.push(mesh);
    }
    return puff;
  });
  move(168.6, 171.4, (b) => {
    dust.opacity = Math.max(0, Math.min(1, (b - 169.1) / 0.35, (171.4 - b) / 1.2)) * 0.8;
    const grow = 0.6 + Math.max(0, b - 169.1) * 0.22;
    for (const m of puff) m.scale.setScalar(grow);
  });

  // Thin shafts of light from above, sliding slowly
  const shaft = document.createElement("canvas");
  shaft.width = 32; shaft.height = 4;
  const g = shaft.getContext("2d"), fill = g.createLinearGradient(0, 0, 32, 0);
  fill.addColorStop(0, "#d8c2a800"); fill.addColorStop(0.5, "#d8c2a8"); fill.addColorStop(1, "#d8c2a800");
  g.fillStyle = fill;
  g.fillRect(0, 0, 32, 4);
  const light = new CanvasTexture(shaft);
  light.colorSpace = SRGBColorSpace;
  const beam = basic({ map: light, transparent: true, opacity: 0, depthWrite: false, side: 2 });
  const fans = [];
  part(174.3, 186.5, () => {
    for (let n = 0; n < 2; n++) {
      const geo = new BufferGeometry(), pos = [], uv = [];
      BEAMS.forEach((q, i) => {
        if (i % 2 !== n) return;
        const top = P(...q), foot = P(q[3], q[4], q[5]);
        // Stretched past both ends, and as wide as seen from behind
        const at = (k, side) => top.map((v, j) => v + (foot[j] - v) * k + [R, 0, -R][j] * side * (0.55 + k * 0.45 + (i % 3) * 0.3));
        const corners = [[at(-0.6, -1), 0], [at(-0.6, 1), 1], [at(1.25, 1), 1], [at(1.25, -1), 0]];
        for (const k of [0, 1, 2, 0, 2, 3]) {
          pos.push(...corners[k][0]);
          uv.push(corners[k][1], 0.5);
        }
      });
      geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
      fans.push(new Mesh(geo, beam));
    }
    return fans;
  });
  move(174.3, 186.5, (b, t) => {
    beam.opacity = 0.42 * Math.max(0, Math.min(1, (b - 174.3) / 1.5, (186.5 - b) / 1.5));
    fans.forEach((m, i) => m.position.set(Math.sin(t * 0.35 + i * 3) * 0.9 * R, 0, -Math.sin(t * 0.35 + i * 3) * 0.9 * R));
  });
}
