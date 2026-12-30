// The Journey: the desert

import { Matrix4, Mesh, PlaneGeometry, Quaternion, Vector3 } from "../../../vendor/three.min.js";
import { area } from "../ground.js";
import * as props from "../props.js";
import { mixed, rgb, Sculpt, shade } from "../sculpt.js";
import { ease, glow } from "./kit.js";
import { BALLS, BANK, CACTI, desertRocks, duneAt, duneFoot, DUNES, SAND_LOW, WALL } from "./shapes-ice.js";

const SAND = "#ffc05c", RIDGE = "#ffcc70", LEE = "#efb055";
const MESA = "#ffa45c", MESA_SHADE = "#e08a50", MESA_LOW = "#c87442";
const STONE = "#d9bc8e", STONE_SIDE = "#bd9f79", STONE_LOW = "#927653", IRON = "#473b33";
const R = Math.SQRT1_2;
const SUN = new Vector3(23, 26, -13).normalize().toArray();

export function desert(kit) {
  const { rand, centre, beside, part, move, loose, parts, group, world, level, solid, basic, rising, piece } = kit;

  const spot3 = (b, across, ahead, y) => {
    const p = beside(b, across, ahead);
    return [p.x, y, p.z];
  };
  const groundAt = (across) => {
    if (across >= BANK[0][0] || across <= BANK[BANK.length - 1][0]) return -1.02;
    const i = BANK.findIndex(([a]) => a <= across);
    const [a, y] = BANK[i - 1], [c, z] = BANK[i];
    return y + ((z - y) * (a - across)) / (a - c);
  };
  // A triangle facing up, whichever way round it was given
  const up = (s, a, b, c, ca, cb = ca, cc = ca) => {
    const flip = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0;
    if (flip) s.tri(a, c, b, ca, cc, cb);
    else s.tri(a, b, c, ca, cb, cc);
  };
  const sheet = (s, a, b, c, d, colour, far = colour) => {
    up(s, a, b, c, colour, colour, far);
    up(s, a, c, d, colour, far, far);
  };

  const flat = (p) => p.map((v) => [v[0], v[2]]);
  // A flat rock: a faceted top, a sharp chamfer and sides down to its foot.
  const slab = (s, top, foot, { colour = MESA, edge = 0.4, flare = 0.5 } = {}) => {
    if (top.length < 3) return;
    if (area(flat(top)) > 0) top = [...top].reverse();
    const n = top.length;
    const mid = [0, 1, 2].map((k) => top.reduce((t, p) => t + p[k], 0) / n);
    const ring = (out, y) => top.map((p) => {
      const d = Math.hypot(p[0] - mid[0], p[2] - mid[2]) || 1;
      return [p[0] + ((p[0] - mid[0]) / d) * out, y(p), p[2] + ((p[2] - mid[2]) / d) * out];
    });
    const lip = ring(edge, (p) => p[1] - edge * 1.1), base = ring(edge + flare, () => foot);
    const peak = [mid[0], mid[1] + edge * 0.35, mid[2]];
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      s.tri(peak, top[i], top[j], shade(colour, 0.97 + rand() * 0.05));
      // Sides turned away from the sun are a shade darker.
      const x = top[j][2] - top[i][2], z = top[i][0] - top[j][0];
      const out = (x * (top[i][0] - mid[0]) + z * (top[i][2] - mid[2])) < 0 ? -1 : 1;
      const away = (out * (x * SUN[0] + z * SUN[2])) / (Math.hypot(x, z) || 1) < 0.1;
      s.quad(top[j], top[i], lip[i], lip[j], away ? MESA_SHADE : colour);
      s.quad(lip[j], lip[i], base[i], base[j], away ? MESA_SHADE : colour, away ? MESA_LOW : MESA_SHADE);
    }
  };

  /* Sand */

  // The sand falls away into the canyon
  const sand = (draw) => part(123.5, 172.5, () => {
    const s = new Sculpt();
    draw(s);
    const mesh = s.mesh(solid);
    move(123.5, 172.5, (b) => { mesh.position.y = -45 * ease(b, 168.4, 172.4); });
    return [mesh];
  });
  sand((s) => {
    const a = centre(124), end = centre(167), drop = centre(160.5), step = 7;
    const X0 = a.x - 60, Z0 = a.z - 60, N = 34;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const x = X0 + i * step, z = Z0 + j * step;
        if ((x + z - end.x - end.z) * R > 0) continue;
        // Nothing right of the path where the chasm begins
        const mx = x + step / 2 - drop.x, mz = z + step / 2 - drop.z;
        if ((mx + mz) * R > 0 && (mx - mz) * R < 2) continue;
        const p = (u, w) => [x + u * step, SAND_LOW, z + w * step];
        s.quad(p(0, 1), p(1, 1), p(1, 0), p(0, 0), SAND);
      }
    }
  });
  sand((s) => {
    const colours = [SAND, RIDGE, RIDGE, LEE];
    for (let b = 124; b < 163; b++) {
      BANK.slice(1).forEach(([a, y], i) => {
        if (b >= 160 && i > 1) return;
        const [c, z] = BANK[i];
        sheet(s, spot3(b, c, 0, z), spot3(b + 1, c, 0, z), spot3(b + 1, a, 0, y), spot3(b, a, 0, y), colours[i], i === 3 ? LEE : colours[i]);
      });
    }
    // Big dunes with sharp crests: lit beyond, shaded this side
    for (const crest of DUNES) {
      const at = crest.map(([b, across, ahead, h]) => {
        const c = duneAt(across, ahead, h);
        return spot3(b, c.across, c.ahead, c.y);
      });
      const skirt = (p, k) => [p[0] + k * R, SAND_LOW, p[2] + k * R];
      for (let i = 1; i < at.length; i++) {
        const a = at[i - 1], c = at[i];
        sheet(s, a, c, skirt(c, duneFoot(c[1])[0]), skirt(a, duneFoot(a[1])[0]), mixed(LEE, SAND, 0.1), mixed(LEE, SAND, 0.7));
        sheet(s, a, c, skirt(c, duneFoot(c[1])[1]), skirt(a, duneFoot(a[1])[1]), mixed(RIDGE, SAND, 0.6), SAND);
      }
    }
  });

  /* Rock */

  part(123.5, 176, () => {
    const s = new Sculpt(), list = [];
    for (const r of desertRocks(level)) {
      const deep = Math.max(...r.top.map((p) => p[1])) - SAND_LOW + 1.5;
      piece(s, list, () => slab(s, r.top, r.foot, r), r.come, deep, r.go, 45, 2.5);
    }
    const mesh = s.mesh(solid);
    rising(mesh, list, 123.5, 176);
    return [mesh];
  });

  /* The ruins */

  part(123.5, 146, (s) => {
    const stand = (b, across, ahead, ry, fn, y = groundAt(across)) => s.at({ ...beside(b, across, ahead), y, ry }, () => fn());
    const DIAG = -Math.PI / 4; // along the way ahead
    const eight = (r) => Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * 6.2832) * r, Math.sin((i / 8) * 6.2832) * r]);
    const pedestal = () => {
      s.box(2.7, 0.6, 2.7, STONE, STONE_SIDE, STONE_LOW, true);
      s.at({ y: 0.6 }, () => s.box(2.2, 0.35, 2.2, STONE, STONE_SIDE, STONE_LOW, true));
      s.prism(eight(0.9), 0.9, 2, { cap: STONE, high: STONE_SIDE, low: STONE_LOW, grow: 0.85 });
      s.at({ y: 2.25 }, () => s.rock(rand, 1.7, 1.2, 1.7, STONE, { rough: 0.08, low: STONE_LOW, detail: 0 }));
    };
    stand(132, -6.3, 0.8, 0.3, pedestal);
    stand(131, 7.3, -1.2, 0.5, pedestal);
    stand(128, 2.6, 0.5, 0.2, pedestal);
    const coffin = (long) => {
      const h = long / 2;
      s.prism([[-h, -0.8], [-h * 0.45, -1.7], [h, -0.9], [h, 0.9], [-h * 0.45, 1.7], [-h, 0.8]], 0, 1.3, { cap: STONE, high: STONE_SIDE, low: STONE_LOW });
      s.pole([-h * 0.75, 1.5, 0], [h * 0.95, 1.5, 0], 0.16, IRON);
      s.at({ x: -h * 0.4, y: 1.45 }, () => s.box(0.35, 0.25, 1.9, IRON));
    };
    stand(127.6, 4.8, 1.8, DIAG, () => coffin(11));
    // Slab with a raised cross
    stand(134.6, -5.6, 2, DIAG - 0.35, () => s.at({ y: 0.5, rx: 0.14 }, () => {
      s.prism([[-4, -1], [1, -1.7], [4, -0.5], [4, 0.5], [1, 1.7], [-4, 1]], -0.3, 0.35, { cap: "#c6a87f", high: "#a8896a", low: "#785f49" });
      s.at({ y: 0.6 }, () => s.box(3, 0.5, 0.7, "#f0ddc0", "#decfba"));
      s.at({ x: 0.5, y: 0.6 }, () => s.box(0.7, 0.5, 2.4, "#f0ddc0", "#decfba"));
    }));
    // Post with two rungs under a lid
    const foot = spot3(134, 8, -1.4, -1.1), head = spot3(135, 6, 0, 1.9);
    s.pole(foot, head, 0.28, IRON, 0.28, 4);
    for (const k of [0.4, 0.68]) {
      const p = foot.map((v, i) => v + (head[i] - v) * k);
      s.pole([p[0] - 0.8 * R, p[1], p[2] + 0.8 * R], [p[0] + 0.8 * R, p[1], p[2] - 0.8 * R], 0.17, IRON, 0.17, 4);
    }
    stand(135, 6, 0, DIAG + 0.25, () => s.prism([[-2.3, -1.6], [2.3, -1.1], [2.3, 1.1], [-2.3, 1.6]], 0, 0.7, { cap: "#c6a87f", high: "#a8896a", low: "#785f49" }), 1.8);
    // Fallen markers, floating just above the sand
    const chunk = (at, w) => s.at({ x: at[0], y: at[1], z: at[2], ry: DIAG + 0.3 }, () => s.rock(rand, w, 1.5, w * 0.75, "#dcb27a", { rough: 0.3, low: "#8d6b3c", detail: 0 }));
    for (const [a, b] of [[spot3(138, -5.6, 0, 0.3), spot3(139, -11.5, -1.5, 0.3)], [spot3(143, -8, 2, 0.1), spot3(144, -13.5, 0.5, 0.1)]]) {
      const past = a.map((v, i) => v + (b[i] - v) * 1.35);
      chunk(a, 3.4);
      chunk(b, 3.8);
      s.pole(a, past, 0.17, IRON, 0.12, 4);
    }
    // Stones by the far bend
    stand(136.5, -11, 6, 1, pedestal);
    stand(136, 3.2, -1.7, 2.4, () => s.at({ s: 0.9 }, () => props.teddy(s, rand)));
  });

  /* The tomb wall the line runs through */

  part(123.5, 140, (s) => {
    const x = 311.3 - 308.9 + kit.spot(132).x, mid = kit.spot(132).z;
    // A block across the way, its outline given as [z from the line, height]
    const block = (outline, deep = 2.1) => {
      const front = outline.map(([z, y]) => [x, y * 0.76, mid + z]);
      const back = front.map(([X, y, z]) => [X + deep, y, z]);
      for (let i = 1; i < front.length - 1; i++) {
        s.tri(front[0], front[i + 1], front[i], "#f0d3a0");
        s.tri(back[0], back[i], back[i + 1], "#f0d3a0");
      }
      front.forEach((a, i) => {
        const j = (i + 1) % front.length;
        s.quad(a, front[j], back[j], back[i], "#e1b479", "#d0a56c");
      });
    };
    // Outlines go anticlockwise seen from the front, z to the right being further left on screen.
    block([[-2.7, -1.1], [-6, -1.1], [-6.1, 6.6], [-5.2, 8], [-2.7, 8.4]].reverse());
    block([[2.6, -1.1], [4.3, -1.1], [4.4, 6.9], [3.6, 8.3], [2.6, 8.4]]);
    block([[-2.7, 6.2], [2.6, 6.2], [2.6, 8.4], [-2.7, 8.4]]);
    for (const z of [-1.7, 1.6]) s.pole([x + 1, 2.9, mid + z], [x + 1, 4.8, mid + z], 0.17, IRON, 0.17, 4);
    s.pole([x + 1, 3.7, mid - 2.7], [x + 1, 3.7, mid + 2.6], 0.17, IRON, 0.17, 4);
  });

  /* Cacti, sprouting one at a time */

  {
    const shapes = [0, 1].map(() => {
      const s = new Sculpt();
      props.cactus(s, rand, 6);
      const g = s.geometry(), col = g.attributes.color;
      for (let i = 0; i < col.array.length; i++) col.array[i] = Math.min(1, col.array[i] * [1.2, 1.32, 1][i % 3]);
      return g;
    });
    const meshes = shapes.map((g, k) => world.instanced(g, solid, Math.ceil(CACTI.length / 2)));
    const cacti = CACTI.map(([b, across, ahead, tall, la, lh, born], i) => {
      const at = new Vector3(...spot3(b, across, ahead, groundAt(across) - 0.1));
      const dir = new Vector3((lh + la) * R, 1, (lh - la) * R).normalize();
      const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir)
        .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), rand() * 6.28));
      return { at, turn, born, k: -1, size: tall / 7.4, mesh: meshes[i % 2], n: i >> 1 };
    });
    const m = new Matrix4(), size = new Vector3();
    meshes.forEach((mesh) => {
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    });
    parts.push({ from: 134, to: 153, meshes });
    move(134, 153, (b) => {
      for (const c of cacti) {
        const t = b - c.born;
        const k = ease(t, 0, 0.9);
        if (k === c.k) continue;
        c.k = k;
        c.mesh.setMatrixAt(c.n, m.compose(c.at, c.turn, size.setScalar(k * c.size)));
        c.mesh.instanceMatrix.needsUpdate = true;
      }
    });
  }
  part(136.4, 153, () => {
    const s = new Sculpt(), list = [];
    BALLS.forEach(([b, across, ahead, wide], i) => {
      piece(s, list, () => s.at({ ...beside(b, across, ahead), y: groundAt(across) + wide * 0.4 }, () => s.rock(rand, wide, wide, wide, "#b4bd3e", { rough: 0.06, low: "#5c6a26" })),
        136.4 + i * 0.35, wide * 1.6 + 0.6, Infinity, 0, 1.5);
    });
    const mesh = s.mesh(solid);
    rising(mesh, list, 136.4, 153);
    return [mesh];
  });

  /* The red balloon */

  part(123.5, 141.5, () => {
    const s = new Sculpt();
    s.at({ y: 1.3, s: 0.75 }, () => props.balloon(s, rand, "#ff7050", 3.1));
    const mesh = loose(s, 0, 0, 0);
    // [beat, across, height of its middle]
    const KEYS = [[128, 5, 0.5], [132, 3.8, 1.2], [134, 2.7, 2.8], [135.5, 2.1, 6.3], [136, 1.7, 7.6], [137.2, 0.3, 10.2], [138.5, -0.5, 17], [141.5, -1.7, 42]];
    const c = centre(136);
    move(123.5, 141.5, (b, t) => {
      let i = 1;
      while (i < KEYS.length - 1 && KEYS[i][0] < b) i++;
      const [f, a, y] = KEYS[i - 1], [g, d, z] = KEYS[i];
      const k = Math.max(0, Math.min(1, (b - f) / (g - f))), across = a + (d - a) * k;
      mesh.position.set(c.x + across * R, y + (z - y) * k - 4.7, c.z - across * R);
      mesh.rotation.z = Math.sin(t * 0.8) * 0.04;
    });
    return [mesh];
  });

  /* Dust blowing across as the desert appears */

  part(124, 131.5, () => {
    const mat = basic({ map: glow("#ffdca4", "#ffe2b0"), transparent: true, opacity: 0, depthWrite: false });
    const card = new PlaneGeometry(1, 0.7);
    const puffs = [[128.5, 7, 0, 3, 11], [129, -3, 2, 4, 13], [130, 3, 1, 6, 12], [131, -8, 3, 3, 14], [131.5, 9, 0, 5, 12], [129.5, 0, 4, 7, 10]].map(([b, across, ahead, y, wide], i) => {
      const mesh = new Mesh(card, mat);
      return { mesh, at: beside(b, across, ahead), y, wide, i };
    });
    move(124, 131.5, (b) => {
      const k = Math.max(0, (b - 124.6) / 6.4);
      mat.opacity = 1 - ease(b, 127.5, 131);
      for (const p of puffs) {
        p.mesh.position.set(p.at.x - k * 6 * R, p.y + k * 2, p.at.z + k * 6 * R);
        p.mesh.scale.setScalar(p.wide * (1.3 + k));
        p.mesh.quaternion.copy(world.camera.quaternion);
      }
    });
    return puffs.map((p) => p.mesh);
  });

  /* The fallen "A", grey far off and navy close to */

  part(149.4, 164.8, () => {
    const s = new Sculpt();
    // Its shape, one unit tall from the feet to the peak, seen from the front
    const plate = (outline, deep = 0.22) => {
      const front = outline.map(([x, y]) => [x, y, deep]), back = outline.map(([x, y]) => [x + 0.06, y + 0.05, -deep]);
      for (let i = 1; i < front.length - 1; i++) s.tri(front[0], front[i], front[i + 1], "#ffffff");
      front.forEach((p, i) => {
        const j = (i + 1) % front.length;
        s.quad(front[j], p, back[i], back[j], "#c4c4c4");
      });
    };
    plate([[-1.02, -1], [-0.66, -1], [0, -0.27], [0.02, 0.02], [-0.16, 0.01]]);
    plate([[0, -0.27], [0.46, -0.93], [0.88, -1.02], [0.02, 0.02]], 0.18);
    plate([[-0.5, -0.45], [-0.33, -0.2], [-0.19, -0.19], [-0.38, -0.42]], 0.3);
    plate([[-0.2, -0.12], [-0.08, 0.1], [0.1, 0.08], [-0.02, -0.14]], 0.3);
    plate([[-0.62, -0.95], [-0.42, -0.72], [-0.2, -0.94], [-0.36, -1]], 0.34);
    const mesh = s.mesh(solid, false);
    const col = mesh.geometry.attributes.color;
    const base = col.array.slice();
    const grey = rgb("#9a8468"), navy = rgb("#5c68a0");
    // Where its peak shows in the recording, and how tall it looks: [beat, x, y, height] on a 960 by 540 view
    const KEYS = [[149.4, 565, -130, 42], [151, 570, -8, 46], [152, 575, 10, 60], [154, 581, 12, 80], [157, 612, 28, 108], [160, 614, 98, 128], [162, 620, 238, 108], [163.6, 660, 500, 105], [164.8, 690, 820, 105]];
    const spot = new Vector3();
    let was = -1;
    move(149.4, 164.8, (b) => {
      let i = 1;
      while (i < KEYS.length - 1 && KEYS[i][0] < b) i++;
      const p = KEYS[i - 1], q = KEYS[i], k = Math.max(0, Math.min(1, (b - p[0]) / (q[0] - p[0])));
      const x = p[1] + (q[1] - p[1]) * k, y = p[2] + (q[2] - p[2]) * k, tall = p[3] + (q[3] - p[3]) * k;
      const cam = world.camera, f = 270 * cam.projectionMatrix.elements[5];
      // As far off as puts its feet on the sand
      spot.set((x - 480) / f, (270 - y - tall) / f, -1).applyQuaternion(cam.quaternion);
      const far = spot.y < -0.02 ? Math.min(45, Math.max(14, (-1.2 - cam.position.y) / spot.y)) : 45;
      const near = Math.min(far, 45 - 32 * ease(b, 156, 160));
      mesh.position.set((x - 480) / f, (270 - y) / f, -1).multiplyScalar(near).applyQuaternion(cam.quaternion).add(cam.position);
      mesh.quaternion.copy(cam.quaternion);
      mesh.scale.setScalar((tall / f) * near);
      const n = Math.round(ease(b, 157.5, 161.5) * 40) / 40;
      if (n === was) return;
      was = n;
      for (let v = 0; v < col.array.length; v++) col.array[v] = base[v] * (grey[v % 3] + (navy[v % 3] - grey[v % 3]) * n);
      col.needsUpdate = true;
    });
    return [mesh];
  });

  /* The navy wall the desert ends in */

  part(143.5, 174.5, () => {
    const s = new Sculpt();
    const TONES = ["#5a66a0", "#535e8e", "#48527e", "#475280", "#424c76"];
    const list = [];
    WALL.forEach(([b, deep, tone, outline], n) => {
      const from = s.pos.length;
      const front = outline.map(([across, y]) => spot3(Math.floor(b), across, (b % 1) * level.upb, y));
      const back = front.map(([x, y, z]) => [x + deep * R, y, z + deep * R]);
      const mid = [0, 1, 2].map((k) => front.reduce((t, p) => t + p[k], 0) / front.length);
      // A blunt point on the face that looks back at the camera
      const tip = [mid[0] - 1.2 * R, mid[1], mid[2] - 1.2 * R];
      // Wound so the face looks back down the way.
      const turn = outline.reduce((t, [a, y], i) => {
        const [c, z] = outline[(i + 1) % outline.length];
        return t + (a * z - c * y);
      }, 0) < 0;
      const tri = (p, q, r, colour) => (turn ? s.tri(p, q, r, colour) : s.tri(p, r, q, colour));
      front.forEach((p, i) => {
        const j = (i + 1) % front.length;
        tri(tip, p, front[j], shade(TONES[tone], 0.92 + (i % 3) * 0.09));
        tri(p, back[i], back[j], TONES[tone]);
        tri(p, back[j], front[j], TONES[tone]);
      });
      list.push([from, s.pos.length, 144 + (n % 5) * 0.6, 27, 170 + (n % 4) * 0.2, 80, 2.6]);
    });
    // Lost in a sandy haze until it is near
    const mesh = s.mesh(solid, false);
    const col = mesh.geometry.attributes.color;
    const base = col.array.slice(), dust = rgb("#8a7658");
    let was = -1;
    rising(mesh, list, 143.5, 174.5);
    move(143.5, 174.5, (b) => {
      const n = Math.round((1 - ease(b, 158, 165)) * 30) / 30;
      if (n === was) return;
      was = n;
      for (let v = 0; v < col.array.length; v++) col.array[v] = base[v] + (dust[v % 3] - base[v]) * n * 0.7;
      col.needsUpdate = true;
    });
    return [mesh];
  });
}
