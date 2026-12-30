// The station, beats 117.25 to 125.5. It is cut in and cut out like a film cut.
// Places are (A, U, y): A is screen left, U is screen up, both measured from the world's origin.

import { Group, Mesh } from "../../../vendor/three.min.js";
import { mixed, painted, Sculpt } from "../sculpt.js";
import { STATION } from "../../levels/the-indian-journey-ground.js";

const R = Math.SQRT1_2;
const X = (A, U) => (U + A + STATION) * R, Z = (A, U) => (U - A - STATION) * R;
const P = (A, U, y) => [X(A, U), y, Z(A, U)];
const FROM = 117.25, TO = 125.4995;
// across: the platform's edges and the middle of each track
const LEFT = -51, RIGHT = -77.5, TRACK_L = -43.5, TRACK_R = -83.5;
// the right hand track lies deeper, so more of a train's side shows past the platform
const DECK = 0.2, BED = -3.6, DEEP = -7.5;
// Paler than usual: the platform's light is flat and white
const CUBES = ["#ffff90", "#ffa8ff", "#a8ffc8", "#b4d8ff"];

export function station(kit) {
  const { pick, any, part, move, parts, group, cubes, owned, spot, offPath } = kit;

  // Lit like the rest, then sunk into a near white haze
  const mat = painted();
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace("#include <fog_fragment>",
      "#include <fog_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.975, 0.97, 0.965), 0.97 * smoothstep(42.0, 98.0, vFogDepth));");
  };
  owned.push(mat);

  const add = (meshes, from = FROM, to = TO) => {
    meshes.forEach((m) => group.add(m));
    parts.push({ from, to, meshes });
  };
  const meshOf = (s, shadow = false, receive = true) => {
    const mesh = new Mesh(s.geometry(), mat);
    mesh.castShadow = shadow;
    mesh.receiveShadow = receive;
    return mesh;
  };
  // A block by its spans across, along and up
  const block = (s, a0, a1, u0, u1, y0, y1, cap, side = cap, low = side) =>
    s.prism([[a0, u0], [a1, u0], [a1, u1], [a0, u1]].map(([A, U]) => [X(A, U), Z(A, U)]), y0, y1, { cap, high: side, low });

  ground();
  platform();
  poles();
  trains();
  crates();
  faraway();

  function ground() {
    const s = new Sculpt();
    block(s, RIGHT, 220, 640, 1040, BED - 2, BED, "#a2919e");
    block(s, -220, RIGHT, 640, 1040, DEEP - 2, DEEP, "#a2919e");
    for (const [at, y] of [[TRACK_L, BED], [TRACK_R, DEEP]]) {
      block(s, at - 5.2, at + 5.2, 690, 980, y, y + 0.25, "#9c8a96");
      for (let u = 690; u < 975; u += 3.4) block(s, at - 4.3, at + 4.3, u, u + 1.5, y, y + 0.8, "#e6dfe0", "#a8969e");
      for (const k of [-3.1, 3.1]) block(s, at + k - 0.25, at + k + 0.25, 690, 980, y, y + 1.05, "#b4a2a8", "#7c6872");
    }
    // a kerb far off beside the tracks
    block(s, -122, -120, 640, 1010, DEEP, DEEP + 0.7, "#b9c4bc");
    add([meshOf(s)]);
  }

  function platform() {
    const s = new Sculpt();
    block(s, RIGHT, LEFT, 690, 975, DEEP, DECK, "#d8d8e0", "#8d7b88", "#6e5c6c");
    // pale lips on both edges and a seam near the left one
    for (const a of [LEFT, RIGHT + 0.7]) block(s, a - 0.7, a, 690, 975, DECK, DECK + 0.08, "#f4eeee");
    block(s, LEFT - 2.8, LEFT - 2.55, 690, 975, DECK, DECK + 0.04, "#a89aa2");
    add([meshOf(s)]);
  }

  // Poles every 40 units on the left, with two cross arms and sagging wires
  function poles() {
    const s = new Sculpt(), wires = new Sculpt(), wood = "#4c3540";
    const at = -49.3;
    for (let u = 701; u < 990; u += 40) {
      block(s, at - 0.45, at + 0.45, u - 0.45, u + 0.45, BED, 21, wood, wood, "#6a505a");
      for (const [y, half] of [[20, 3.4], [16.8, 2.6]]) block(s, at - half, at + half, u - 0.3, u + 0.3, y - 0.3, y + 0.3, wood);
      for (const [off, y] of [[-3.1, 20.4], [3.1, 20.4], [2.3, 17.2]]) {
        const hang = (k) => P(at + off, u + 40 * k, y - 3.2 * 4 * k * (1 - k));
        for (let i = 0; i < 8; i++) wires.pole(hang(i / 8), hang((i + 1) / 8), 0.09, "#4c3540", 0.09, 3);
      }
    }
    // lines running low beside the left track
    for (const [A, y] of [[-30, 9], [-27, 12.5]]) {
      for (let u = 690; u < 960; u += 20) {
        wires.pole(P(A, u, y), P(A, u + 10, y - 1.4), 0.08, "#4c3540", 0.08, 3);
        wires.pole(P(A, u + 10, y - 1.4), P(A, u + 20, y), 0.08, "#4c3540", 0.08, 3);
      }
    }
    add([meshOf(s, true, false), meshOf(wires, false, false)]);
  }

  // One carriage, 30 long, its middle at the origin and its length along z
  function carriage(cab) {
    const s = new Sculpt();
    const half = 15, wide = 4.6;
    const box = (x0, x1, z0, z1, y0, y1, cap, side = cap, low = side) => s.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, { cap, high: side, low });
    box(-wide + 0.5, wide - 0.5, -half + 0.6, half - 0.6, BED + 0.9, -1.6, "#4a2c38", "#5a3844", "#3a2430");
    box(-wide, wide, -half, half, -1.6, 0, "#46446a", "#46446a", "#34304e");
    box(-wide, wide, -half, half, 0, 2.6, "#3681ab", "#3a8ab4", "#236c98");
    box(-wide - 0.05, wide + 0.05, -half, half, 2.6, 3.5, "#7c6c82", "#877790", "#5c5478");
    // pale roof with sloped shoulders
    const lid = [[-wide, 3.5], [-wide + 1.1, 4.3], [wide - 1.1, 4.3], [wide, 3.5]];
    lid.slice(1).forEach(([x1, y1], i) => {
      const [x0, y0] = lid[i], c = i === 1 ? "#dcdeea" : "#b0a8ba";
      s.quad([x0, y0, -half], [x0, y0, half], [x1, y1, half], [x1, y1, -half], c);
    });
    for (const z of [-half, half]) s.quad([-wide, 3.5, z], [wide, 3.5, z], [wide - 1.1, 4.3, z], [-wide + 1.1, 4.3, z], "#8a7c90");
    for (const k of [-1, 1]) {
      const x = k * (wide + 0.08);
      const panel = (z0, z1, y0, y1, c) => s.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], c);
      // doors and barred windows
      for (const z of [-8.5, 7]) panel(z - 1.6, z + 1.6, -0.9, 2.5, "#9a8590");
      for (const z of [-2.8, 2]) {
        panel(z - 1.9, z + 1.9, 0.5, 2.3, "#8d7884");
        for (let y = 0.8; y < 2.2; y += 0.5) box(x - 0.08, x + 0.08, z - 1.9, z + 1.9, y, y + 0.16, "#5a6a9a");
      }
    }
    if (cab) {
      const z = -half - 0.1;
      box(-wide, wide, -half - 1.2, -half, -1.6, 3.3, "#8a96b8", "#66769f", "#4c547c");
      box(-wide + 1, wide - 1, -half - 1.3, -half, 3.3, 4.1, "#a8aec8", "#7c86ac");
      for (const [x0, x1] of [[-3.8, -2.2], [-1.6, 1.6], [2.2, 3.8]]) {
        s.quad([x0, 0.8, z - 1.2], [x1, 0.8, z - 1.2], [x1, 2.5, z - 1.2], [x0, 2.5, z - 1.2], "#5c4048");
      }
      box(-3, 3, -half - 1.6, -half, BED + 1, -1.6, "#7a6470", "#6a5460");
    }
    return s.geometry();
  }

  // A low carriage, its roof barely above the platform: mostly its near side shows
  function lowCarriage() {
    const s = new Sculpt(), half = 15, near = -2, far = 3, top = 2.1;
    const box = (x0, x1, z0, z1, y0, y1, cap, side = cap, low = side) => s.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, { cap, high: side, low });
    box(near + 0.5, far, -half + 0.6, half - 0.6, DEEP, -6.6, "#3a2430");
    box(near, far, -half, half, -6.6, -5.4, "#46446a", "#46446a", "#34304e");
    box(near, far, -half, half, -5.4, 0.9, "#1c6f9c", "#2e86b0", "#155c88");
    box(near, far, -half, half, 0.9, 1.6, "#77687e", "#877790", "#6a5c74");
    box(near + 0.6, far, -half, half, 1.6, top, "#d8d8e0", "#b9adb9");
    for (const z of [-9, -1, 8]) {
      box(near - 0.08, near, z - 2.6, z + 2.6, -3.6, -0.4, "#8d7884");
      for (let y = -3.1; y < -0.7; y += 0.8) box(near - 0.14, near, z - 2.6, z + 2.6, y, y + 0.16, "#5a6a9a");
    }
    return s.geometry();
  }

  function trains() {
    const plain = carriage(false), head = carriage(true), low = lowCarriage();
    // the nose is at `nose` U on `beat`, and runs toward the bottom of the screen
    for (const [A, beat, nose, speed, count, wider] of [[TRACK_L, 119.5, 791, 80, 6, 1.12], [TRACK_R, 120.25, 806, 85, 16, 1.25]]) {
      const train = new Group();
      // past its seventh carriage the right train rides low, beside the platform
      const sinks = A === TRACK_R;
      for (let i = 0; i < count; i++) {
        const sunk = sinks && i >= 7;
        const mesh = new Mesh(sunk ? low : i ? plain : head, mat);
        mesh.receiveShadow = false;
        mesh.position.z = 16.2 + i * 31;
        // the others are wider and taller than drawn, standing on the rails
        // low enough that its roof never covers the line before the cut
        if (sunk) mesh.position.set(3.5, -2, mesh.position.z);
        else {
          mesh.scale.set(wider, 1.45, 1);
          mesh.position.y = -BED * 0.45 + 0.4 - (sinks ? 2 : 0);
        }
        train.add(mesh);
      }
      train.rotation.y = Math.PI / 4;
      group.add(train);
      parts.push({ from: 118.5, to: TO, meshes: [train] });
      move(118.5, TO, (b) => {
        const U = nose - speed * (b - beat);
        train.position.set(X(A, U), 0, Z(A, U));
      });
    }
  }

  // Pastel cubes along both sides of the path, thin at first and then crowded
  function crates() {
    const spots = [];
    const put = (A, U) => {
      const x = X(A, U), z = Z(A, U);
      if (offPath(x, z, 116, 128) < 2.6 || A > LEFT - 1.5 || A < RIGHT + 1.5) return;
      if (spots.some((c) => Math.hypot(c.x - x, c.z - z) < 2.4)) return;
      spots.push({ x, y: DECK, z, size: 1.9, ry: pick(-0.15, 0.15) + (any([0, 1]) * Math.PI) / 4, colour: any(CUBES) });
    };
    for (const [A, U] of [[-57.5, 745.3], [-69, 750.5], [-57.6, 756.9], [-55, 759.6], [-70.2, 762.5], [-56, 769]]) put(A, U);
    for (let b = 118.6; b < 128.5; b += 0.2) {
      const p = spot(b), A = (p.x - p.z) * R - STATION, U = (p.x + p.z) * R;
      for (let i = 0; i < 3; i++) put(A + any([-1, 1]) * pick(2.6, 7.5), U + pick(-1.5, 1.5));
    }
    const mesh = cubes(FROM, TO, spots);
    mesh.castShadow = true;
  }

  // Pale shapes far off in the haze: the domed gate with its four towers and a few roofs
  function faraway() {
    const s = new Sculpt();
    const near = "#d8c2b4", dim = "#e6d6cc", low = "#f2ece9";
    const tower = (A, U, top, r) => {
      block(s, A - r, A + r, U - r, U + r, BED, top, near, near, low);
      block(s, A - r * 1.5, A + r * 1.5, U - r * 1.5, U + r * 1.5, top - 1.2, top - 0.5, near);
      s.at({ x: X(A, U), y: top, z: Z(A, U) }, () => {
        s.prism([[-r, 0], [0, -r], [r, 0], [0, r]], 0, 1.1, { cap: near, grow: 1.25 });
        s.at({ y: 1.1 }, () => s.shard(r * 1.2, r * 3, near, dim, 6));
      });
    };
    const gate = (A, U) => s.at({ x: X(A, U), y: BED, z: Z(A, U), s: 1.45 }, () => s.at({ x: -X(A, U), y: -BED, z: -Z(A, U) }, () => {
      block(s, A - 7, A - 2.6, U - 4, U + 4, BED, 9, near, dim, low);
      block(s, A + 2.6, A + 7, U - 4, U + 4, BED, 9, near, dim, low);
      block(s, A - 7.6, A + 7.6, U - 4.6, U + 4.6, 7, 11, near, near);
      block(s, A - 4, A + 4, U - 3, U + 3, 11, 13, dim, near);
      s.at({ x: X(A, U), y: 13, z: Z(A, U) }, () => s.shard(3.2, 5, near, dim, 8));
      for (const [a, u] of [[-7, -4], [7, -4], [-7, 4], [7, 4]]) tower(A + a, U + u, 14, 0.8);
    }));
    gate(-24, 824);
    tower(-17, 801, 9, 1.4);
    tower(-22, 794, 5, 1.2);
    // hipped roofs further along
    for (const [A, U] of [[-52, 884], [-32, 862], [-96, 905]]) {
      block(s, A - 8, A + 8, U - 6, U + 6, BED, 3, dim, dim, low);
      block(s, A - 9, A + 9, U - 7, U + 7, 3, 3.8, near);
      s.at({ x: X(A, U), y: 3.8, z: Z(A, U), ry: Math.PI / 4 }, () => s.prism([[-10, -7], [10, -7], [10, 7], [-10, 7]], 0, 4, { cap: dim, high: near, grow: 0.4 }));
    }
    // unlit, so they stay a soft sand silhouette
    const soft = kit.basic({ vertexColors: true, fog: false, side: 2 });
    for (let i = 0; i < s.col.length; i += 3) {
      const c = mixed([s.col[i], s.col[i + 1], s.col[i + 2]], "#fbf9f7", 0.15);
      [s.col[i], s.col[i + 1], s.col[i + 2]] = c;
    }
    add([new Mesh(s.geometry(), soft)], 119.5, TO);
  }
}
