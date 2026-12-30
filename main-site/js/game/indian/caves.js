// The rocks and caves, beats 75 to 117.
// All light is painted into the colours, so everything here is unlit.
// Places are (A, U, y): A is screen left, U is screen up, both measured from the world's origin.

import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Matrix4, Mesh, PlaneGeometry, Quaternion, Vector3 } from "../../../vendor/three.min.js";
import { mixed, Sculpt } from "../sculpt.js";
import { drift } from "./festival-plan.js";
import { clamp01, ease, glow, smooth, FIRST } from "./kit.js";

const R = Math.SQRT1_2;
// A is measured where the path first ran, and all of the cave moves over with it
const X = (A, U) => (U + A + drift(U)) * R, Z = (A, U) => (U - A - drift(U)) * R;
const P = (A, U, y) => [X(A, U), y, Z(A, U)];
const faceTo = (dA, dU) => Math.atan2(dU + dA, dU - dA);
const lerp = (a, b, k) => a + (b - a) * k;
// Reads a table of [U, value, ...] rows at U
const along = (table, u, col = 1) => {
  if (u <= table[0][0]) return table[0][col];
  for (let i = 1; i < table.length; i++) {
    const a = table[i - 1], b = table[i];
    if (u <= b[0]) return lerp(a[col], b[col], (u - a[0]) / (b[0] - a[0]));
  }
  return table[table.length - 1][col];
};

// The middle of the zigzag
const MIDDLE = [[476, -23], [495, -27], [515, -36], [535, -37], [548, -46], [565, -51], [585, -54], [599, -41], [612, -38], [637, -33],
  [672, -65], [690, -72], [706, -60], [720, -63], [770, -63]];
const mid = (u) => along(MIDDLE, u);
// Walls: [U, how far left of the middle, how far right]
const WIDE = [[548, 11, 27], [562, 12, 24], [578, 15, 17], [600, 15, 17], [612, 13, 21], [630, 11, 22], [650, 9.5, 21], [674, 10, 20],
  [694, 17, 18], [722, 15, 16], [742, 13, 15], [766, 14, 17]];

// How deep the ledge drops: [offset from the middle, height], right side (negative) to left
const FLOORS = [
  [548, [[-27, 7], [-18, 4.5], [-10, 1.6], [-4.6, 0.2], [4.6, 0.2], [6.5, -9], [12, -12]]],
  [578, [[-18, 9], [-12, 3], [-8, 1], [-4.6, 0.2], [4.6, 0.2], [6.5, -8], [15, -11]]],
  [612, [[-21, -16], [-9, -13], [-7, -1.5], [-4.6, 0.2], [4.6, 0.2], [8, 0], [13, 1]]],
  [690, [[-20, -18], [-9, -16], [-6.5, -2.5], [-4.6, 0.2], [4.6, 0.2], [7, -3], [13, -17]]],
  [724, [[-16, 3], [-10, 0.6], [-7, 0.2], [-4.6, 0.2], [4.6, 0.2], [8, 0.2], [14, 2]]],
];

// Light by place: [U, dark, middle, lit, light from A, light from U, light from y, glow from below]
const LIGHT = [
  [556, "#181028", "#363264", "#565c98", -0.3, -0.5, 0.8, 0],
  [574, "#120c26", "#222c66", "#34559e", 0.2, -0.5, 0.75, 0],
  [592, "#150c1e", "#242c66", "#2a55ac", 0.8, -0.45, 0.3, 0],
  [606, "#150c1e", "#263274", "#2c58b0", 0.8, -0.45, 0.3, 0],
  [616, "#140a18", "#421228", "#8c1c20", -0.2, -0.6, 0.2, 0.6],
  [628, "#1b0810", "#7c160c", "#e42c08", -0.55, -0.75, 0.05, 1],
  [672, "#1b0810", "#7c160c", "#ee3008", -0.55, -0.75, 0.05, 1],
  [700, "#17070b", "#4c100e", "#97300f", -0.3, -0.7, 0.5, 0.35],
  [736, "#180a0e", "#38141a", "#742c1e", -0.2, -0.7, 0.55, 0],
  [749, "#20111a", "#3e1e2c", "#664050", -0.1, -0.3, 0.8, 0],
  [762, "#221724", "#3f2e48", "#64547a", -0.3, 0.4, 0.8, 0],
];
const tone = (u, col) => {
  let i = 1;
  while (i < LIGHT.length - 1 && u > LIGHT[i][0]) i++;
  const a = LIGHT[i - 1], b = LIGHT[i], t = clamp01((u - a[0]) / (b[0] - a[0]));
  if (col >= 4) return lerp(a[col], b[col], t);
  return mixed(a[col], b[col], t);
};

// Each triangle's own facing, turned toward the camera
function facing(pos, i) {
  const ax = pos[i], ay = pos[i + 1], az = pos[i + 2];
  const u = [pos[i + 3] - ax, pos[i + 4] - ay, pos[i + 5] - az], v = [pos[i + 6] - ax, pos[i + 7] - ay, pos[i + 8] - az];
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const len = Math.hypot(...n) || 1;
  const cx = (ax + pos[i + 3] + pos[i + 6]) / 3, cy = (ay + pos[i + 4] + pos[i + 7]) / 3, cz = (az + pos[i + 5] + pos[i + 8]) / 3;
  const U = (cx + cz) * R, A = (cx - cz) * R - drift(U);
  let nA = ((n[0] - n[2]) * R) / len, nU = ((n[0] + n[2]) * R) / len, ny = n[1] / len;
  const toA = mid(U) - A, toU = -30, toY = 25 - cy;
  if (nA * toA + nU * toU + ny * toY < 0) [nA, nU, ny] = [-nA, -nU, -ny];
  return { A, U, y: cy, nA, nU, ny };
}
const jitterOf = (A, U, y) => {
  const v = Math.sin(A * 12.9898 + U * 78.233 + y * 37.719) * 43758.5453;
  return v - Math.floor(v);
};

// Paints the cave's light over everything drawn so far. `boost` lifts one kind of thing.
function bake(s, from = 0, boost = 1) {
  for (let i = from; i < s.pos.length; i += 9) {
    const f = facing(s.pos, i);
    const L = [tone(f.U, 4), tone(f.U, 5), tone(f.U, 6)], glowing = tone(f.U, 7);
    const len = Math.hypot(...L) || 1;
    const lit = Math.max(0, (f.nA * L[0] + f.nU * L[1] + f.ny * L[2]) / len);
    for (let c = 0; c < 3; c++) {
      const j = i + c * 3, y = s.pos[j + 1], A = (s.pos[j] - s.pos[j + 2]) * R;
      let k = 0.08 + 0.78 * lit + (jitterOf(f.A, f.U, f.y) - 0.5) * (f.U > 690 ? 0.14 : 0.22);
      if (glowing) {
        // red light from low on the right
        const low = clamp01(1 - (y + 2) / 30), right = clamp01((mid(f.U) - A + 14) / 24);
        k += glowing * (low * 0.45 + right * 0.2 - 0.3);
      } else k += clamp01(y / 34) * 0.3 - 0.08;
      // the heights and depths fade to black
      const gone = clamp01((y - 28) / 18) * 0.85 + (glowing > 0.5 ? 0 : clamp01((-y - 4) / 14) * 0.8);
      // the far side of the light stays dim
      if (boost === 1) {
        if (glowing > 0.5 && f.nA > 0.25) k *= 0.3;
        else if (f.U > 684 && f.U <= 728) k *= f.A > mid(f.U) + 7.5 && glowing < 0.5 ? 0.22 : 0.62;
        else if (f.U > 728 && f.nA < -0.35) k *= 0.35;
        else if (f.U < 612 && f.nA < -0.35 && f.A > mid(f.U) + 8) k *= 0.45;
      }
      k = clamp01(k * boost);
      const colour = k < 0.5 ? mixed(tone(f.U, 1), tone(f.U, 2), k * 2) : mixed(tone(f.U, 2), tone(f.U, 3), k * 2 - 1);
      const out = mixed(colour, "#08050c", clamp01(gone));
      s.col[j] = out[0];
      s.col[j + 1] = out[1];
      s.col[j + 2] = out[2];
    }
  }
}

// The pale rock mass at the mouth: corners as [A, U, y], then its faces with their colour in the dark
const MASS = {
  d0: [-29.8, 550.3, 1.5], d1: [-39.7, 550.9, 0.3], d2: [-36.9, 542.4, -0.3], d3: [-33.5, 534.5, -0.3], d4: [-29.1, 539.4, -0.8], e0: [-45.4, 509.5, 0], e1: [-74.7, 525, 0],
  e2: [-84.5, 528.2, 0], l0: [20.6, 573.8, 3], l1: [52.1, 590.9, 0], l10: [1.3, 531.6, -4], l2: [17, 545.5, -3.5], l3: [-1.4, 543.7, 1.5], l4: [-8.7, 534.1, -2], l5: [-23.4, 532.1, -3],
  l6: [-27.1, 536.2, -0.5], l7: [-26.4, 544, 1], l8: [-17.8, 546.7, 3.5], l9: [-15.2, 526.6, -4], m0: [-56.2, 544.1, 0.1], m1: [-63.8, 553.2, 2.6], m2: [-82.2, 559.7, 4.5],
  m3: [-62.6, 541.9, 0.1], m4: [-65.3, 560.7, 3.5], m5: [-105.3, 566.8, 8], m6: [-110.6, 556.6, 3.5], m7: [-89.5, 538.2, 0.3], m8: [-58.3, 555.4, 1.5], m9: [-52.5, 554.7, 0.3],
  n0: [-35.2, 519.3, 0], n1: [-36.6, 527.2, 0], n10: [-50.3, 519.3, 0], n11: [-43.5, 524.2, 0.9], n2: [-40.3, 531.8, 0], n3: [-36.7, 535.5, 0], n4: [-46.2, 540.7, 0], n5: [-56.4, 544.5, 0.1],
  n6: [-59.7, 539.1, 0], n7: [-88, 538, 0], n8: [-71.7, 525.5, 1.6], n9: [-65.1, 519.3, 0], p0: [-63.4, 563.7, 9.1], p1: [-67.7, 564.7, 22.2], p2: [-76.6, 566.7, 31.6], p3: [-93.8, 568.8, 23.4],
  p4: [-100.8, 566.8, 12.6], p5: [-63, 564.7, 56], p6: [-92, 568, 58], s0: [-63.4, 543, -0.6], t0: [-23.5, 546.7, 23.2], t1: [-26.1, 547.7, 32.1], t2: [-31.8, 545, 31.2],
  t3: [-29.9, 544, 22.5], t4: [-35.1, 554.3, 34.2], t5: [-33.1, 553.3, 22.1], t6: [-26.1, 547.7, 56], t7: [-31.8, 545, 56], t8: [-35.1, 554.3, 56], w0: [-27.1, 525.2, -4],
  w1: [-33.3, 528.2, -1.5],
};
const MASS_FACES = (
  "n0,n1,n11,#615b7f;n1,n2,n11,#615b7f;n2,n3,n4,#5f597d;n2,n4,n11,#625b80;n4,n5,n6,#5e5a81;n4,n6,n11,#625c81;n6,n7,n8,#635b7b;n6,n8,n11,#595475;n11,n8,n9,#5a5274;n11,n9,n10,#5a5274;" +
  "n11,n10,n0,#5f597b;n6,s0,n7,#0e0811;n6,n5,s0,#443955;m0,m1,m2,#6f719a;m0,m2,m3,#73749d;m0,m8,m1,#696b95;m8,m4,m1,#5f5779;m1,m4,m2,#605b7e;m9,m8,m0,#372a3d;m9,m0,n5,#585071;" +
  "m3,m2,m7,#483e5c;m2,m6,m7,#4b405d;m2,m5,m6,#4c4260;m3,m7,s0,#483e5c;m4,p0,m2,#493d5a;p0,p1,m2,#4c4360;p1,p2,m2,#3f344f;m2,p2,p4,#40334e;p2,p3,p4,#322232;m2,p4,m5,#3e314c;" +
  "p4,m6,m5,#4b3e59;p3,m6,p4,#2b181a;l0,l1,l3,#44344b;l1,l2,l3,#42334a;l0,l3,l8,#483b56;l3,l7,l8,#493e5a;l3,l4,l6,#4d4361;l3,l6,l7,#4c4564;l2,l4,l3,#3e3149;l4,l5,l6,#4f4664;" +
  "l2,l10,l4,#302741;l4,l10,l9,#282545;l4,l9,l5,#483b58;l8,l7,t3,#382b40;l8,t3,t0,#3b2e47;t0,t3,t2,#3a3048;t0,t2,t1,#3a3048;l7,d0,t5,#1d0c13;l7,t5,t3,#160a13;t3,t5,t4,#3a3048;" +
  "t3,t4,t2,#3a3048;l7,d0,d4,#413247;d0,d1,d2,#0f060d;d0,d2,d4,#0a0309;d4,d2,d3,#090309;l7,d4,l6,#372a3f;l6,d4,d3,#372a3f;l6,d3,w1,#2e1e2f;l6,w1,l5,#231521;l5,w1,w0,#2d2031;" +
  "d3,n3,w1,#524869;w1,n3,n1,#281b2e;w1,n1,w0,#362639;w0,n1,n0,#42354a;t1,t2,t7,#3a3048;t1,t7,t6,#3a3048;t2,t4,t8,#3a3048;t2,t8,t7,#3a3048;p1,p2,p6,#4c4360;p1,p6,p5,#4c4360;p2,p3,p6,#453a56;" +
  "n0,e0,n10,#5f597b;n10,e0,e1,#5a5274;n10,e1,n9,#554d70;n9,e1,e2,#5a5274;n9,e2,n8,#554d70;n8,e2,n7,#5e5678"
).split(";").filter(Boolean).map((f) => f.split(","));
// Its outline at the water, right side first: skirts and the foam edge follow it
const SHORE = ["m5", "m7", "n7", "e2", "e1", "e0", "n0", "w0", "l9", "l10", "l2", "l1"];
// [beat, red, green, blue]: washed out by the bright air while far off, dimmed again deep inside
const WASH = [[72, 3.4, 3.5, 2.3], [78, 3, 3.1, 2.1], [80, 2, 2.05, 1.6], [81, 1.45, 1.45, 1.28], [82, 1.12, 1.12, 1.08], [83, 1, 1, 1], [84, 0.9, 0.92, 1], [86, 0.62, 0.68, 0.92], [90, 0.4, 0.46, 0.75]];
// [beat, haze all over, more haze higher up, foam left]
const MIST = [[72, 0.66, 0.9, 1], [78, 0.48, 0.9, 1], [80, 0.22, 0.8, 0.85], [82, 0.02, 0.3, 0.6], [83, 0, 0.1, 0.4], [86, 0, 0, 0]];

// A block on an outline of [A, U] points
const block = (s, poly, bottom, top, grow = 1, colour = "#888888", slope = 0) =>
  s.prism(poly.map(([A, U]) => [X(A, U), Z(A, U)]), bottom, top, { cap: colour, grow, slope });

// A faceted sheet through a grid of points
function sheet(s, grid, rand, colour = "#888888") {
  for (let i = 0; i + 1 < grid.length; i++) {
    for (let j = 0; j + 1 < grid[i].length; j++) {
      const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
      if (rand() < 0.5) s.tri(a, b, c, colour).tri(a, c, d, colour);
      else s.tri(a, b, d, colour).tri(b, c, d, colour);
    }
  }
}

// A seated figure with a pointed crown, facing its own +z, 10 high
function statue(s, rand) {
  const c = "#999999";
  const oct = (w, d) => [[-w, -d * 0.5], [-w * 0.5, -d], [w * 0.5, -d], [w, -d * 0.5], [w, d * 0.5], [w * 0.5, d], [-w * 0.5, d], [-w, d * 0.5]];
  s.prism(oct(3.4, 2.2), 0, 0.7, { cap: c, grow: 0.95 });
  // crossed legs
  s.at({ y: 1.4, z: 0.7 }, () => s.rock(rand, 6.6, 1.8, 3.2, c, { rough: 0.2 }));
  s.at({ x: -2, y: 1.6, z: 0.9, rz: 0.2 }, () => s.rock(rand, 2.8, 1.7, 2.6, c));
  s.at({ x: 2, y: 1.6, z: 0.9, rz: -0.2 }, () => s.rock(rand, 2.8, 1.7, 2.6, c));
  // body and shoulders
  s.prism(oct(1.3, 0.9), 2, 3.6, { cap: c, grow: 1.1 });
  s.prism(oct(1.45, 1), 3.6, 5.4, { cap: c, grow: 1.45 });
  s.prism(oct(2.1, 1.25), 5.4, 6, { cap: c, grow: 0.55 });
  for (const k of [-1, 1]) {
    s.pole([k * 1.9, 5.4, 0], [k * 2.6, 3.4, 0.4], 0.6, c, 0.45);
    s.pole([k * 2.6, 3.4, 0.4], [k * 0.5, 2.5, 1.9], 0.45, c, 0.35);
  }
  s.at({ y: 2.6, z: 1.9 }, () => s.rock(rand, 1.6, 0.8, 1.2, c));
  // head and crown
  s.prism(oct(0.55, 0.5), 5.9, 6.4, { cap: c });
  s.at({ y: 7.1 }, () => s.rock(rand, 2, 1.9, 1.8, c, { rough: 0.12 }));
  s.prism(oct(1.3, 1.2), 7.7, 8.1, { cap: c });
  s.prism(oct(0.85, 0.8), 8.1, 9.4, { cap: c, grow: 0.85 });
  s.prism(oct(1.05, 1), 9.4, 9.7, { cap: c });
  s.shard(0.75, 1.2, c);
  s.at({ y: 9.7 }, () => s.shard(0.8, 2.4, c, c, 6));
}

// A white wire cube with a red heart, spinning above (x, y, z). The stepwell and garden use it too.
export function heartCube(kit, from, to, x, y, z) {
  const { basic, group, parts, move } = kit;
  const edges = new Sculpt(), h = 0.85, t = 0.07;
  for (const a of [-h, h]) {
    for (const b of [-h, h]) {
      edges.at({ y: a, z: b }, () => edges.box(2 * h + 2 * t, 2 * t, 2 * t, "#ffffff", "#e8e4e4", "#d8d0d4"));
      edges.at({ x: a, z: b }, () => edges.box(2 * t, 2 * h, 2 * t, "#ffffff", "#e8e4e4", "#d8d0d4"));
      edges.at({ x: a, y: b }, () => edges.box(2 * t, 2 * t, 2 * h, "#ffffff", "#e8e4e4", "#d8d0d4"));
    }
  }
  const heart = new Sculpt();
  const rim = [[0, 0.22], [0.2, 0.46], [0.45, 0.46], [0.62, 0.2], [0.52, -0.08], [0, -0.58], [-0.52, -0.08], [-0.62, 0.2], [-0.45, 0.46], [-0.2, 0.46]];
  rim.forEach((a, i) => {
    const b = rim[(i + 1) % rim.length];
    heart.tri([0, 0, 0.28], [a[0], a[1], 0], [b[0], b[1], 0], i % 2 ? "#e0202c" : "#f0343c");
    heart.tri([0, 0, -0.28], [b[0], b[1], 0], [a[0], a[1], 0], i % 2 ? "#a80c1c" : "#c41424");
  });
  const mat = basic({ vertexColors: true, side: 2 });
  const cube = new Mesh(edges.geometry(), mat), core = new Mesh(heart.geometry(), mat);
  const shadow = new Mesh(new PlaneGeometry(2.2, 2.2), basic({ color: "#140818", transparent: true, opacity: 0.35, depthWrite: false }));
  shadow.rotation.set(-Math.PI / 2, 0, 0.6);
  shadow.position.set(x + 0.7, y + 0.06, z - 0.2);
  cube.position.set(x, y + 1.7, z);
  core.position.copy(cube.position);
  group.add(cube, core, shadow);
  parts.push({ from, to, meshes: [cube, core, shadow] });
  move(from, to, (beat) => {
    // it swells into being and dwindles away
    const size = ease(beat, from, from + 1) * (1 - ease(beat, to - 0.8, to));
    cube.rotation.set(0, beat * 1.3, 0);
    cube.scale.setScalar(size);
    core.rotation.y = beat * -1.9;
    core.scale.setScalar(size * (1 + 0.12 * Math.max(0, Math.cos(beat * Math.PI * 2))));
    shadow.scale.setScalar(size);
  });
}

export function caves(kit) {
  const { rand, pick, part, move, parts, group, basic, offPath, world, spot, place } = kit;
  const flat = basic({ vertexColors: true, side: 2, fog: false }), bright = basic({ vertexColors: true, side: 2 });
  // What lies far ahead of the line sinks into the dark (or, seen from outside, into pale light)
  const veil = { veilSpan: { value: new Vector3(900, 901, 0) }, veilColour: { value: new Color() }, redLit: { value: 1 } };
  flat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, veil);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vDeep;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvec4 deep = modelMatrix * vec4(transformed, 1.0);\nvDeep = (deep.x + deep.z) * 0.7071;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vDeep;\nuniform vec3 veilSpan, veilColour;\nuniform float redLit;")
      .replace("#include <fog_fragment>", "#include <fog_fragment>\ngl_FragColor.rgb *= mix(1.0, redLit, smoothstep(608.0, 626.0, vDeep) * (1.0 - smoothstep(686.0, 702.0, vDeep)));\ngl_FragColor.rgb = mix(gl_FragColor.rgb, veilColour, smoothstep(veilSpan.x, veilSpan.y, vDeep));");
  };
  const add = (from, to, ...meshes) => {
    meshes.forEach((m) => group.add(m));
    parts.push({ from, to, meshes });
  };
  const meshOf = (s, mat = flat) => new Mesh(s.geometry(), mat);
  // Far enough from the line for something of this radius
  const clear = (A, U, r) => offPath(X(A, U), Z(A, U), 76, 118) > r + 1.3;

  greyRocks();
  walls();
  statues();
  redShards();
  crystals();
  boulders();
  smoke();
  tumbling();
  bats();
  // [beat, how far ahead the dark starts, where it is total]
  const AHEAD = [[83, 34, 64], [88, 32, 56], [91, 32, 60], [93, 34, 96], [98, 40, 90], [101, 34, 70], [104, 24, 52], [108, 17, 40], [111, 25, 52], [112.5, 55, 92], [113.5, 90, 120]];
  const black = new Color("#08050c");
  move(64, 117.25, (beat) => {
    const p = spot(beat), head = (p.x + p.z) * R, inside = ease(beat, 78.5, 83);
    // the shader writes screen colours, so these are turned to sRGB
    veil.veilColour.value.copy(beat < 84 ? world.look(beat + FIRST).sky : black).convertLinearToSRGB();
    veil.redLit.value = lerp(0.12, 1, ease(beat, 91, 98));
    veil.veilSpan.value.set(lerp(536, head + along(AHEAD, beat, 1), inside), lerp(566, head + along(AHEAD, beat, 2), inside), 0);
  });
  const h = place(80, -2.6, -12.5);
  heartCube(kit, 66, 84.8, h.x, 0.2, h.z);

  // The pale mass and the tall mouth, seen from the harbour. They darken as the cave takes them.
  function greyRocks() {
    const s = new Sculpt();
    const at = (n, y = MASS[n][2]) => P(MASS[n][0], MASS[n][1], y);
    for (const [a, b, c, colour] of MASS_FACES) s.tri(at(a), at(b), at(c), colour);
    for (let i = 0; i + 1 < SHORE.length; i++) {
      const a = SHORE[i], b = SHORE[i + 1], colour = i % 2 ? "#261828" : "#35243a";
      s.tri(at(a), at(b), at(b, -12), colour).tri(at(a), at(b, -12), at(a, -12), colour);
    }
    // stepping rocks under the line before the mass begins
    for (const [u0, u1, a] of [[506.5, 512.6, -35], [516, 521, -36]]) {
      const out = [[a - 4.6, u0 + 0.4], [a + 3.6, u0], [a + 5, (u0 + u1) / 2], [a + 3.6, u1], [a - 4, u1 - 0.3], [a - 5.6, (u0 + u1) / 2]];
      block(s, out, -5, 0.14, 1.04, "#5e5678");
      block(s, out.map(([A, U]) => [a + (A - a) * 0.7, U]), -12, -5, 1.4, "#35243a");
    }
    // a lone rock far right, passed by the last ship
    s.at({ x: X(-72, 486), y: -2, z: Z(-72, 486), ry: 2 }, () => s.rock(rand, 14, 9, 11, "#4c4260", { rough: 0.35 }));

    hazePath(64, 82, 518, 600, 4, 22, (m, beat) => {
      m.color.copy(world.look(beat + FIRST).sky);
      m.opacity = 0.7 * (1 - ease(beat, 80, 82));
    });
    hazePath(104, 112.5, 700, 760, 11, 30, (m, beat) => {
      m.color.set("#0a0406");
      m.opacity = ease(beat, 104, 105.5) * (1 - ease(beat, 110, 112.5));
    });

    // ragged pale water round the foot
    const foam = new Sculpt();
    const shore = SHORE.map((n) => [MASS[n][0], MASS[n][1]]);
    const mA = shore.reduce((t, q) => t + q[0], 0) / shore.length, mU = shore.reduce((t, q) => t + q[1], 0) / shore.length;
    const ring = [];
    for (let i = 0; i + 1 < shore.length; i++) {
      for (let k = 0; k < 6; k++) {
        const t = k / 6, A = lerp(shore[i][0], shore[i + 1][0], t), U = lerp(shore[i][1], shore[i + 1][1], t);
        const d = Math.hypot(A - mA, U - mU), oA = (A - mA) / d, oU = (U - mU) / d, far = k % 2 ? pick(2.6, 6.5) : pick(0.8, 2.6);
        ring.push([P(A - oA, U - oU, -2.52), P(A + oA * far, U + oU * far, -2.52), P(A + oA * far * 0.45, U + oU * far * 0.45, -2.5)]);
      }
    }
    for (let i = 0; i + 1 < ring.length; i++) {
      const [a, b, c] = ring[i], [d, e, f] = ring[i + 1];
      foam.tri(a, c, f, "#ffffff").tri(a, f, d, "#ffffff").tri(c, b, e, "#d9ced6").tri(c, e, f, "#d9ced6");
    }

    const mat = basic({ vertexColors: true, side: 2 });
    const mist = { value: new Vector3() }, hook = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      hook.call(mat, shader, renderer);
      shader.uniforms.mist = mist;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying float vHigh;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvHigh = (modelMatrix * vec4(transformed, 1.0)).y;");
      // the fog colour is the sky's, so the haze follows the sky from cream to brown
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vHigh;\nuniform vec3 mist;")
        .replace("#include <fog_fragment>", "#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(mist.x + mist.y * smoothstep(3.0, 30.0, vHigh), 0.0, 1.0));");
    };
    const froth = basic({ vertexColors: true, side: 2, transparent: true, depthWrite: false });
    const edge = meshOf(foam, froth);
    add(64, 92, meshOf(s, mat));
    add(64, 86, edge);
    move(64, 92, (beat) => {
      mat.color.setRGB(along(WASH, beat, 1), along(WASH, beat, 2), along(WASH, beat, 3));
      mist.value.set(along(MIST, beat, 1), along(MIST, beat, 2), 0);
      froth.opacity = 0.4 * along(MIST, beat, 3);
      froth.color.setScalar(lerp(1, 0.3, ease(beat, 79.5, 83.5)));
    });
  }

  // A film over the path far ahead of the line: sky, so it doesn't show as a black zigzag from the
  // harbour, and black, so it ends in the dark past the statues
  function hazePath(from, to, u0, u1, near, far, paint) {
    const pos = [];
    for (const t of world.level.tiles) {
      const U = (t.x0 + t.x1 + t.z0 + t.z1) * R * 0.5;
      if (U < u0 || U > u1) continue;
      const y = t.top + 0.03;
      pos.push(t.x0, y, t.z0, t.x0, y, t.z1, t.x1, y, t.z1, t.x0, y, t.z0, t.x1, y, t.z1, t.x1, y, t.z0);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
    const mat = basic({ color: "#ffffff", side: 2, transparent: true, depthWrite: false, fog: false });
    const head = { value: 0 }, hook = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      hook.call(mat, shader, renderer);
      shader.uniforms.head = head;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying float vAlong;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvec4 spot = modelMatrix * vec4(transformed, 1.0);\nvAlong = (spot.x + spot.z) * 0.7071;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vAlong;\nuniform float head;")
        .replace("#include <fog_fragment>", `#include <fog_fragment>\ngl_FragColor.a *= smoothstep(head + ${near}.0, head + ${far}.0, vAlong);`);
    };
    // each pair of distances is its own shader
    mat.customProgramCacheKey = () => `film ${near} ${far}`;
    add(from, to, new Mesh(geo, mat));
    move(from, to, (beat) => {
      const p = spot(beat);
      head.value = (p.x + p.z) * R;
      paint(mat, beat);
    });
  }

  function walls() {
    const s = new Sculpt();
    const heights = [-22, -8, 2, 10, 20, 32, 48], lean = [-1, -0.5, 0, 1.2, 3.5, 7, 13];
    for (const side of [1, -1]) {
      const rows = [];
      for (let u = side > 0 ? 556 : 562, i = 0; u < 772; u += u < 608 ? pick(11, 15) : pick(5.5, 8.5), i++) {
        // big smooth faces through the blue cave, broken ones after it
        const even = u < 608 ? 0.2 : 1;
        const w = along(WIDE, u, side > 0 ? 1 : 2) + (i % 2 ? 1.4 : -0.8) * even;
        rows.push(heights.map((y, j) => {
          const U = u + (j > 1 ? pick(-2.6, 2.6) * even : 0), rough = (u > 690 ? 0.45 : 0.8) * even;
          return P(mid(U) + side * (w + lean[j] + (j > 1 ? pick(-1.5, 2.2) * rough : 0)), U, y + (j > 1 && j < 6 ? pick(-2.5, 2.5) * rough : 0));
        }));
      }
      sheet(s, rows, rand);
    }
    const sides = s.pos.length;
    // ribs that stick out of the walls: [U, side, width, out]
    for (const [U, side, wide, out] of [[566, 1, 7, 4], [602, 1, 6, 3], [614, -1, 8, 6], [627, 1, 5, 2.5], [662, -1, 7, 3], [686, 1, 6, 4], [696, -1, 8, 3], [720, 1, 7, 3], [745, -1, 8, 3], [752, 1, 7, 3]]) {
      const w = along(WIDE, U, side > 0 ? 1 : 2), at = (uu, deep) => [mid(uu) + side * (w - deep), uu];
      const poly = [at(U - wide / 2, -2), at(U - wide / 5, out * 0.7), at(U + wide / 4, out * 0.6), at(U + wide / 2, -2)];
      block(s, poly, -20, 40, 0.8);
    }
    // the floor: a ledge under the line
    let rows = [];
    const flush = () => {
      if (rows.length > 1) sheet(s, rows, rand);
      rows = [];
    };
    for (let u = 554; u <= 768; u += 4.6) {
      const deep = FLOORS.reduce((best, f) => (f[0] <= u ? f : best), FLOORS[0]);
      const next = FLOORS[Math.min(FLOORS.length - 1, FLOORS.indexOf(deep) + 1)];
      const t = next === deep ? 0 : smooth(clamp01((u - (next[0] - 14)) / 14));
      // the gap the line jumps over
      const gap = u > 585 && u < 598;
      const row = deep[1].map(([off, y], j) => {
        const o = lerp(off, next[1][j][0], t), core = Math.abs(o) < 5;
        const height = core ? (gap ? -9 : 0.16) : lerp(y, next[1][j][1], t) + pick(-0.9, 0.5);
        const U = u + pick(-1.4, 1.4);
        return P(mid(U) + o + (core ? 0 : pick(-1, 1)), U, height);
      });
      rows.push(row);
    }
    flush();
    // the dark six-sided block by the mouth, left of the line
    block(s, [[-40, 541], [-36.5, 546], [-36, 556], [-40, 560], [-43, 552]], -12, -0.6, 0.8);
    // rough blocks sticking out of the drops
    for (let u = 612; u < 766; u += pick(5, 8)) {
      for (const side of [1, -1]) {
        const A = mid(u) + side * pick(7.5, 11), y = u > 726 ? -0.4 : pick(-9, -3), r = pick(1.6, 3.4);
        if (clear(A, u, r)) s.at({ x: X(A, u), y, z: Z(A, u), ry: rand() * 6 }, () => s.rock(rand, r * 2, r * 1.5, r * 2.2, "#888888", { rough: 0.45 }));
      }
    }
    bake(s);
    blueWalls(s, sides);
    add(64, 117.25, meshOf(s));
    // pale sky at the far mouth of the tunnel
    const sky = new BufferGeometry(), pos = [], col = [];
    const tri = (pts) => pts.forEach(([A, U, y, colour]) => {
      pos.push(...P(A, U, y));
      col.push(...mixed(colour, colour, 0));
    });
    const lo = "#8f7c92", hi = "#e2d6d4";
    const quad = (a, b, c, d) => (tri([a, b, c]), tri([a, c, d]));
    quad([-73, 800, -40, lo], [-53, 800, -40, lo], [-46, 800, -4, lo], [-80, 800, -4, lo]);
    quad([-80, 800, -4, lo], [-46, 800, -4, lo], [-36, 800, 14, hi], [-92, 800, 14, hi]);
    quad([-92, 800, 14, hi], [-36, 800, 14, hi], [-8, 800, 70, hi], [-120, 800, 70, hi]);
    sky.setAttribute("position", new Float32BufferAttribute(pos, 3));
    sky.setAttribute("color", new Float32BufferAttribute(col, 3));
    const mat = basic({ vertexColors: true, side: 2, fog: false, transparent: true });
    const door = new Mesh(sky, mat);
    add(112, 117.25, door);
    move(112, 117.25, (beat) => (mat.opacity = ease(beat, 112.2, 115.5)));
  }

  function statues() {
    const s = new Sculpt(), niche = new Sculpt();
    // a dark pointed niche behind a statue, facing the way the statue does
    const recess = (A, U, y, ry, w, h, peak = 0) => niche.at({ x: X(A, U), y, z: Z(A, U), ry }, () => {
      // round-shouldered in the blue cave; tall and sharp, with a lopsided peak, in the red
      const out = peak
        ? [[-w, -0.8], [w * 0.85, -0.8], [w * 1.08, h * 0.86], [w * peak, h * 1.12], [-w * 0.92, h * 0.74]]
        : [[-w, -0.8], [w, -0.8], [w * 0.8, h * 0.7], [0, h], [-w * 0.8, h * 0.7]];
      for (let i = 1; i < out.length - 1; i++) niche.tri([...out[0], -2.6], [...out[i], -2.6], [...out[i + 1], -2.6], "#0d0610");
      out.forEach(([px, py], i) => {
        const [qx, qy] = out[(i + 1) % out.length];
        niche.quad([px, py, -2.6], [qx, qy, -2.6], [qx * 1.12, qy * 1.04, 1.4], [px * 1.12, py * 1.04, 1.4], "#140914");
      });
    });
    const sit = (A, U, y, ry, size) => s.at({ x: X(A, U), y, z: Z(A, U), ry, s: size }, () => statue(s, rand));
    // blue cave: two in the right wall
    for (const [U, off, y, size] of [[586, 13, 5.5, 1], [601, 13, 3.5, 1.3]]) {
      const A = mid(U) - off, ry = faceTo(1, -0.6);
      recess(A - 0.4, U, y, ry, 4.6 * size, 14 * size);
      sit(A + 1, U - 0.6, y, ry, size);
    }
    // red cave: along the slanting wall on the left
    for (const [U, y, size] of [[642, 3.5, 1.15], [655.5, -1, 1.85], [671, 0.5, 1]]) {
      const A = mid(U) + 7.6, ry = faceTo(-0.75, -0.65);
      recess(A + 0.9, U + 0.8, y, ry, Math.min(6.4, 4.3 * size), Math.min(29, 21 * size), size > 1.5 ? -0.3 : 0.35);
      sit(A - 0.5, U - 0.4, y, ry, size);
    }
    // on plinths beside the line: the 50% one, then one across from it
    const plinth = (A, U, top, r) => block(s, [[A - r, U - r * 0.5], [A - r * 0.3, U - r], [A + r * 0.8, U - r * 0.8], [A + r, U + r * 0.5], [A, U + r], [A - r * 0.9, U + r * 0.7]], -20, top, 0.9);
    // the near one stands right at the line's edge; its front face carries the 50% (the level's marks)
    block(s, [[-68.2, 697], [-71, 695.4], [-76.5, 697], [-79, 702], [-74, 707], [-69, 704]], -20, 1.6, 0.94);
    sit(-72.8, 702.4, 1.6, faceTo(0.5, -1), 1.3);
    plinth(-51.8, 714.5, 1.8, 4.2);
    sit(-51.8, 715, 1.8, faceTo(-0.6, -1), 1.5);
    bake(s, 0, 1.12);
    add(66, 117.25, meshOf(s));
    add(68, 117.25, meshOf(niche));
  }

  // Cyan spikes high on the walls, with their own light round them
  function crystals() {
    // [A from the middle, U, foot, length, thick, lean toward the middle, seen from, to]
    const list = [[10.5, 577, 16, 22, 1.1, 0.05, 82, 89.5], [8.5, 584, 26, 12, 0.8, 0, 82, 90], [17, 606, 10, 30, 1.1, -0.12, 85, 95], [-20, 640, 14, 18, 1, -0.2, 93, 100]];
    for (const [off, U, foot, long, thick, lean, from, to] of list) {
      const s = new Sculpt();
      const A = mid(U) + off, low = U === 606;
      const tip = [A - Math.sign(off) * lean * long, U, foot];
      const ring = Array.from({ length: 4 }, (_, i) => [A + Math.cos((i / 4) * 6.283) * thick, U + Math.sin((i / 4) * 6.283) * thick, foot + long * 0.78]);
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % 4], c = i % 2 ? "#3fbaf7" : "#2a86e8";
        s.tri(P(...tip), P(...p), P(...q), low ? "#7fdcff" : "#9ae6ff", c, c);
        s.tri(P(A, U, foot + long), P(...q), P(...p), "#1c4ca8", c, c);
      });
      const spike = meshOf(s, bright), [shine] = glows([[A, U - 2, foot + long * 0.45, long * 0.75]], "#1d6cf0", 0.4);
      const root = new Vector3(X(A, U), foot + long, Z(A, U));
      spike.geometry.translate(-root.x, -root.y, -root.z);
      spike.position.copy(root);
      add(from - 1, to, spike, shine);
      move(from - 1, to, (beat) => {
        const k = ease(beat, from - 1, from + 0.6) * (1 - ease(beat, to - 1.5, to));
        spike.scale.set(0.3 + 0.7 * k, Math.max(0.001, k), 0.3 + 0.7 * k);
        shine.material.opacity = 0.4 * k;
      });
    }
  }

  // Soft light: cards facing the camera's way
  function glows(list, colour, opacity) {
    const mat = basic({ map: glow(colour, colour), transparent: true, depthWrite: false, opacity, blending: 2 });
    return list.map(([A, U, y, size]) => {
      const card = new Mesh(new PlaneGeometry(size, size), mat);
      card.position.set(X(A, U), y, Z(A, U));
      card.rotation.order = "YXZ";
      card.rotation.set(-0.6, -Math.PI * 0.75, 0);
      return card;
    });
  }

  // Sharp blades between the red niches, and big slanted wedges low on the left
  function redShards() {
    const s = new Sculpt();
    for (const [U, off, foot] of [[635.5, 7, 1], [648, 6.2, 0.2], [664, 6.2, 0.4], [677, 6.8, 1]]) {
      const A = mid(U) + off, tip = P(A, U, foot);
      const top = [P(A + 1.8, U - 2.6, 44), P(A - 1.4, U - 0.4, 44), P(A + 1.6, U + 2.4, 44)];
      s.tri(tip, top[0], top[1], "#a81e08").tri(tip, top[1], top[2], "#56100a").tri(tip, top[2], top[0], "#240a10");
    }
    // [tip, then three corners of the foot], each as [A, U, y]
    for (const [tip, a, b, c] of [
      [[-31, 630, 6], [-27, 621, -5], [-22, 628, -4], [-29, 633, -3]],
      [[-27.5, 625, 3.2], [-20, 619, -4], [-15, 627, -3], [-24, 630, -5]],
      [[-31, 641, 4], [-26, 630, -4], [-19, 638, -3], [-28, 645, -5]],
      [[-45, 662, 3.5], [-26, 650, -3], [-37, 647, -5], [-33, 664, -5]],
      [[-27, 641, 7], [-23, 630, -3], [-17, 636, -2], [-28, 635, -4]],
      [[-31, 627, 2], [-27, 617, -5], [-21, 624, -4], [-30, 629, -5]],
      [[-36, 668, 1.5], [-20, 660, 2.5], [-25, 670, -5], [-28, 657, -5]],
    ]) {
      const T = P(...tip), [p, q, r] = [P(...a), P(...b), P(...c)];
      s.tri(T, p, q, "#1c0c1e").tri(T, q, r, "#8a180c").tri(T, r, p, "#d42a06").tri(p, q, r, "#160814");
    }
    add(83, 117.25, meshOf(s));
  }

  // The blue cave's walls in soft gradients: crystal blue on the right, navy to maroon on the left
  function blueWalls(s, to) {
    for (let i = 0; i < to; i += 9) {
      const f = facing(s.pos, i);
      const here = smooth(clamp01((f.U - 558) / 14)) * (1 - smooth(clamp01((f.U - 606) / 10)));
      if (!here) continue;
      const right = f.A < mid(f.U), turn = clamp01(-f.nU) - 0.3;
      for (let j = i; j < i + 9; j += 3) {
        const y = s.pos[j + 1];
        let colour = right
          ? mixed("#181c4a", "#2854a6", smooth(clamp01((y + 6) / 16)))
          : mixed("#2a0e1e", "#161440", smooth(clamp01((y - 2) / 18)));
        if (right) colour = mixed(colour, turn > 0 ? "#3a70c4" : "#1c2a68", Math.abs(turn) * 0.9);
        else colour = mixed(colour, "#0c0814", clamp01(turn * 0.8));
        colour = mixed(colour, "#08050c", clamp01((y - 24) / 20) * 0.85 + clamp01((-y - 6) / 14) * 0.8);
        for (let c = 0; c < 3; c++) s.col[j + c] = lerp(s.col[j + c], colour[c], here);
      }
    }
  }

  // Dark rocks along the groove, and the cones of the narrow ledge
  function boulders() {
    const s = new Sculpt(), c = "#888888";
    const lump = (A, U, y, w, tall, d) => clear(A, U, Math.max(w, d) / 2) && s.at({ x: X(A, U), y, z: Z(A, U), ry: rand() * 6 }, () => s.rock(rand, w, tall, d, c, { rough: 0.3 }));
    // a sharp slanted wedge, its point thrown away from the line
    const wedge = (A, U, side, r, tall) => {
      if (!clear(A, U, r * 0.8)) return;
      const tip = P(A + side * r * 0.9, U + r * pick(0.4, 1.2), tall);
      const foot = [P(A - r * 0.8, U - r, -1), P(A + r, U - r * 0.3, -1), P(A - r * 0.2, U + r * 0.9, -1)];
      foot.forEach((q, i) => s.tri(tip, q, foot[(i + 1) % 3], c));
    };
    // the clump the line runs into before the gap
    for (const [off, U, r] of [[7, 586, 4], [9, 592, 4.5], [-7, 590, 3.4], [-8.5, 600, 3], [8, 606, 3.4], [-7.5, 578, 2.4], [-9, 608, 4.6], [9.5, 611, 4.2], [-11, 615, 4], [6.5, 570, 2.6], [8.5, 599, 3]]) {
      if (U > 600) wedge(mid(U) + off, U, Math.sign(off), r, r * 1.7);
      else lump(mid(U) + off, U, 0.8, r * 2, r * 1.9, r * 1.8);
    }
    for (let u = 608; u < 640; u += pick(3.5, 5)) {
      for (const side of [1, -1]) wedge(mid(u) + side * pick(5.5, 8), u, side, pick(1.4, 2.6), pick(2.5, 6.5));
    }
    const cone = (A, U, r, tall, turn) => clear(A, U, r * 0.8) && s.at({ x: X(A, U), y: 0, z: Z(A, U), ry: turn }, () => {
      const n = 6, ring = (k, y) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 6.283) * r * k * (i % 2 ? 1 : 0.86), y, Math.sin((i / n) * 6.283) * r * k]);
      const a = ring(1, 0), b = ring(0.72, tall * 0.42), top = [pick(-0.5, 0.5), tall, pick(-0.5, 0.5)];
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        s.quad(a[i], a[j], b[j], b[i], c);
        s.tri(b[i], b[j], top, c);
      }
    });
    // placed pairs close by the ledge, then a scatter behind
    for (let b = 110.6; b < 118.4; b += 0.62) {
      const p = spot(b), U = (p.x + p.z) * R, A = (p.x - p.z) * R - drift(U);
      const side = Math.round(b / 0.62) % 2 ? 1 : -1, r = pick(1.8, 3.9);
      cone(A + side * (r + pick(1.4, 2.6)), U + pick(-1, 1), r, r * pick(1.2, 1.7), rand() * 6);
    }
    for (let u = 724; u < 766; u += pick(3, 4.5)) {
      const side = rand() < 0.5 ? 1 : -1, r = pick(1.5, 3.4);
      cone(mid(u) + side * pick(7, 11), u, r, r * pick(1.1, 2), rand() * 6);
    }
    cone(-61, 772, 2, 11, 0.4);
    lump(-70, 768, 1, 9, 7, 8);
    lump(-55, 770, 1, 10, 6, 8);
    bake(s, 0, 0.72);
    // the clump by the gap stays dark against the blue
    for (let i = 0; i < s.pos.length; i += 3) if ((s.pos[i] + s.pos[i + 2]) * R < 618) for (let c = 0; c < 3; c++) s.col[i + c] *= 0.5;
    add(68, 117.25, meshOf(s));

    // small stones hanging in the mouth light
    const stones = [[-72, 752, 12, 1.6], [-52, 748, 16, 1.2], [-69, 738, 9, 1.1], [-56, 759, 7, 1.4], [-75, 760, 4, 1], [-54, 736, 5, 0.9]];
    stones.forEach(([A, U, y, r], i) => {
      const one = new Sculpt();
      one.rock(rand, r * 2.4, r * 1.7, r * 2, c, { rough: 0.35 });
      for (let k = 0; k < one.pos.length; k += 9) {
        const col = mixed("#1c0e18", "#5c3a44", jitterOf(k, i, 1));
        for (let v = 0; v < 9; v++) one.col[k + v] = col[v % 3];
      }
      const mesh = meshOf(one);
      mesh.position.set(X(A, U), y, Z(A, U));
      add(108, 117.25, mesh);
      move(108, 117.25, (beat, t) => {
        mesh.position.y = y + Math.sin(beat * 1.1 + i * 2) * 0.6 + Math.sin(t * 0.8 + i) * 0.2;
        mesh.scale.setScalar(ease(beat, 108 + i * 0.15, 109.4 + i * 0.15));
        mesh.rotation.set(beat * 0.3 + i, beat * 0.22, i);
      });
    });
  }

  // Red smoke from below on the right, warm dust from the mouth, and embers
  function smoke() {
    // a drift makes the puffs stream back along the path, fading in and out at the ends of their run
    const bank = (from, to, colour, opacity, list, fade, drift = 0, over = false) => {
      const mat = basic({ map: glow(colour, colour), transparent: true, depthWrite: false, depthTest: !over, opacity });
      const mesh = world.instanced(new PlaneGeometry(1, 1), mat, list.length);
      mesh.frustumCulled = false;
      add(from, to, mesh);
      const m = new Matrix4(), at = new Vector3(), size = new Vector3();
      move(from, to, (beat, t) => {
        list.forEach(([A, U, y, wide], i) => {
          const sway = Math.sin(beat * 0.45 + i * 2.1), lift = (((beat * 0.12 + i * 0.37) % 1) + 1) % 1;
          const run = (((beat * 0.22 + i * 0.29) % 1) + 1) % 1, u = U + drift * (0.5 - run);
          at.set(X(A + sway * 1.6, u), y + lift * 3 - 1, Z(A + sway * 1.6, u));
          const k = wide * (0.8 + 0.35 * Math.sin(Math.PI * lift) + 0.06 * Math.sin(t + i)) * (drift ? Math.min(1, 4 * run, 4 - 4 * run) : 1);
          mesh.setMatrixAt(i, m.compose(at, world.camera.quaternion, size.set(k * (drift ? 1.15 : 1), k * (drift ? 0.85 : 0.8), k)));
        });
        mesh.instanceMatrix.needsUpdate = true;
        mat.opacity = opacity * fade(beat);
      });
    };
    const red = [], low = [];
    for (let u = 614; u < 698; u += 2.6) {
      red.push([mid(u) - pick(6, 11), u, pick(-5, -1.5), pick(7, 11)]);
      low.push([mid(u) - pick(5, 10), u + 2, pick(-10, -6), pick(10, 15)]);
    }
    bank(88, 114, "#ff2a06", 0.45, red, (b) => ease(b, 90, 95) * (1 - ease(b, 108, 114) * 0.75), 14);
    bank(88, 114, "#ff4c10", 0.55, low, (b) => ease(b, 90, 95) * (1 - ease(b, 106, 112)), 10);
    // a thin bank out by the camera, drawn over the right wall, so it shows at lower right
    const near = [];
    for (let u = 634; u < 694; u += 1.8) near.push([mid(u) - pick(12, 19), u, pick(-3, 6), pick(13, 19)]);
    bank(94, 110, "#f02c0a", 0.17, near, (b) => ease(b, 95, 98) * (1 - ease(b, 105, 110)), 12, true);
    const dust = [];
    for (let u = 736; u < 786; u += 3.4) dust.push([mid(u) + pick(-12, 9), u, pick(1, 9), pick(9, 17)]);
    bank(108, 117.25, "#a87858", 0.3, dust, (b) => ease(b, 109, 112.5) * (1 - ease(b, 115, 117.2) * 0.85));

    // sparks and black flecks adrift
    const bits = [];
    for (let i = 0; i < 46; i++) bits.push({ U: pick(588, 690), off: pick(-14, 9), y: pick(-6, 16), dark: i % 3 === 0, k: rand() });
    const spark = world.instanced(new BoxGeometry(1, 1, 1), basic({ color: "#ff6a20" }), bits.length);
    const fleck = world.instanced(new BoxGeometry(1, 1, 1), basic({ color: "#12080e" }), bits.length);
    spark.frustumCulled = fleck.frustumCulled = false;
    add(84, 108, spark, fleck);
    const m = new Matrix4(), q = new Quaternion(), at = new Vector3(), size = new Vector3(), axis = new Vector3(1, 1, 0).normalize();
    move(84, 108, (beat, t) => {
      bits.forEach((b, i) => {
        const y = ((((b.y + beat * (0.3 + b.k * 0.5) + 6) % 24) + 24) % 24) - 6;
        at.set(X(mid(b.U) + b.off + Math.sin(beat * 0.7 + i) * 1.2, b.U), y, Z(mid(b.U) + b.off, b.U));
        q.setFromAxisAngle(axis, beat * (1 + b.k) + i);
        const lit = !b.dark && b.U > 615;
        size.setScalar(lit ? 0.12 + b.k * 0.14 : 0);
        spark.setMatrixAt(i, m.compose(at, q, size));
        size.setScalar(b.dark ? 0.25 + b.k * 0.45 : 0);
        fleck.setMatrixAt(i, m.compose(at, q, size));
      });
      spark.instanceMatrix.needsUpdate = fleck.instanceMatrix.needsUpdate = true;
    });
  }

  // Loose rocks: dark ones tumble down and hang over the gap, orange ones bob to the right
  function tumbling() {
    const rock = (i, A, U, y, w, tall, d, colours, box) => {
      const s = new Sculpt();
      if (box) s.box(w, tall, d, "#888888");
      else {
        const poly = Array.from({ length: 5 }, (_, i) => {
          const a = (i / 5) * 6.283, r = pick(0.3, 0.75);
          return [Math.cos(a) * w * r, Math.sin(a) * d * r];
        });
        s.prism(poly, -tall / 2, tall / 2, { cap: "#888888", grow: 0.7 });
      }
      for (let k = 0; k < s.pos.length; k += 9) {
        const n = facing(s.pos.map((v, j) => v + [X(A, U), y, Z(A, U)][j % 3]), k);
        const lit = clamp01(-0.7 * n.nA - 0.3 * n.nU + 0.65 * n.ny + (jitterOf(k, i, 2) - 0.5) * 0.4);
        const col = lit < 0.5 ? mixed(colours[0], colours[1], lit * 2) : mixed(colours[1], colours[2], lit * 2 - 1);
        for (let v = 0; v < 9; v++) s.col[k + v] = col[v % 3];
      }
      const mesh = meshOf(s);
      add(86, 110, mesh);
      return mesh;
    };
    const blue = ["#120a18", "#231c3e", "#3c3a68"], slab = ["#1c0c16", "#3a2034", "#5c3448"], fire = ["#c61a07", "#f4581a", "#ffb23c"];
    // [off the middle, U, y, size, flat]
    const dark = [[6.5, 610, 4, 2.2], [-6.5, 614, 2.5, 2], [8.5, 617, 7, 1.6], [-8, 621, 6, 2.6], [7, 624, 3, 2.4], [-6.5, 628, 5.5, 1.5], [9, 631, 9, 2],
      [-9, 634, 2, 1.8], [7.5, 636, 5, 1.3], [-7, 608, 8, 1.2], [10, 612, 11, 4.5, 1], [9.5, 627, 1, 3.6, 1]];
    dark.forEach(([off, U, y, r, wide], i) => {
      const A = mid(U) + off;
      const mesh = wide ? rock(i, A, U, y, r * 2, r * 0.45, r * 1.5, slab, false) : rock(i, A, U, y, r * 1.6, r * 0.6, r * 1.2, i % 3 ? blue : slab, false);
      move(86, 110, (beat, t) => {
        // shaken loose, falls, then hangs and turns
        const fall = ease(beat, 92.6 + (i % 4) * 0.25, 94.6 + (i % 5) * 0.3), turn = Math.max(0, beat - 93);
        mesh.position.set(X(A, U), y + (1 - fall) * 5 + fall * Math.sin(beat * 0.8 + i * 1.7) * 0.55 + Math.sin(t * 0.7 + i) * 0.12, Z(A, U));
        const spin = fall * turn * 0.16 + fall * 1.3;
        mesh.rotation.set(wide ? spin * 0.2 : spin * (i % 2 ? 1 : -1), i + spin * 0.6, wide ? 0.15 + spin * 0.1 : spin * 0.5);
      });
    });
    const orange = [[-9, 628, 1.5, 1.7], [-11.5, 632, 3.5, 1.5], [-9.5, 635, 0, 2], [-12, 638, 1.5, 1.6], [-8.5, 641, 3, 1.1], [-13, 629, -1, 1.3], [-10, 646, -0.5, 1.2]];
    orange.forEach(([off, U, y, r], i) => {
      const A = mid(U) + off;
      const mesh = rock(20 + i, A, U, y, r * 1.7, r * 2, r * 1.6, fire, true);
      move(86, 110, (beat, t) => {
        const up = ease(beat, 94.5 + (i % 3) * 0.4, 96.5 + (i % 3) * 0.4);
        mesh.position.set(X(A, U), y - (1 - up) * 9 + up * Math.sin(beat * Math.PI * 0.5 + i * 1.9) * 0.8 + Math.sin(t + i) * 0.1, Z(A, U));
        mesh.rotation.set(0.3 + i * 0.5 + beat * 0.07, i + beat * 0.11, 0.2 + i * 0.3);
      });
    });
  }

  // A flock pours out of the dark and past the camera
  function bats() {
    const geo = new BufferGeometry(), v = [];
    for (const k of [-1, 1]) {
      v.push(0, 0, 0.35, k * 0.8, 0.45, 0.25, k * 0.55, 0.15, -0.35);
      v.push(k * 0.8, 0.45, 0.25, k * 1.6, 0.8, -0.1, k * 0.9, 0.3, -0.45);
      v.push(k * 0.8, 0.45, 0.25, k * 0.9, 0.3, -0.45, k * 0.55, 0.15, -0.35);
      v.push(0, 0, 0.35, k * 0.55, 0.15, -0.35, 0, 0, -0.4);
    }
    geo.setAttribute("position", new Float32BufferAttribute(v, 3));
    const count = 30;
    const mesh = world.instanced(geo, basic({ color: "#1d0c12", side: 2 }), count);
    mesh.frustumCulled = false;
    add(83, 86, mesh);
    const flock = Array.from({ length: count }, (_, i) => ({
      start: 83 + (i / count) * 0.9, off: pick(-18, 18), y: pick(8, 24), sway: rand() * 6, size: pick(0.7, 1.2), long: pick(1.5, 2),
    }));
    const m = new Matrix4(), q = new Quaternion(), at = new Vector3(), size = new Vector3(), up = new Vector3(0, 1, 0);
    const tilt = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.9); // backs toward the camera
    move(83, 86, (beat) => {
      flock.forEach((b, i) => {
        const t = (beat - b.start) / b.long;
        const U = 592 - t * 64, A = mid(585) + b.off * (0.35 + t) + Math.sin(beat * 4 + b.sway) * 1.2;
        const flap = Math.sin(beat * 17 + b.sway * 3);
        at.set(X(A, U), lerp(15, 9 + b.y * 0.6, clamp01(t)) + flap * 0.25 + Math.sin(b.sway) * 2.5, Z(A, U));
        const s = t <= 0 || t >= 1 ? 0 : b.size * (0.9 + t * 0.3);
        mesh.setMatrixAt(i, m.compose(at, q.setFromAxisAngle(up, faceTo(b.off * 0.01, -1)).multiply(tilt), size.set(s, s * (flap < 0 ? -0.45 : 0.45) * (1 + 1.6 * Math.abs(flap)), s)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  }
}
