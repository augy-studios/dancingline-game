// Scenery for The Racing: a desert road, a run past a race track, and one circuit after another.
// Each scene has its own road, set along the line's way through it, and is only drawn in its own beats.

import {
  CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3,
} from "../../vendor/three.min.js";
import { ROADS } from "./ground.js";
import { mulberry32, pointAt } from "./level.js";
import { painted, Sculpt, shade } from "./sculpt.js";
import * as c from "./circuit.js";
import { cactus } from "./props.js";

const FIRST = 2;
const R = Math.SQRT1_2;
const BOTH = 2; // draw both sides of a face
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => v * v * (3 - 2 * v);

// How far the road curves away ahead, by beat: positive is right
const BENDS = [
  [0, 0], [95.99, 0], [96, 0.025], [127.99, 0.025], [128, 0], [159.99, 0], [160, -0.013], [175.99, -0.013], [176, 0],
  [200, 0], [200.8, 0.03], [203.6, 0.03], [204.3, 0], [212, 0], [212.8, 0.03], [215.6, 0.03], [216.3, 0], [224, 0], [224.8, 0.03],
  [227.6, 0.03], [228.3, 0], [236, 0], [236.8, 0.03], [239.6, 0.03], [240.3, 0], [248, 0], [248.8, 0.03], [251.6, 0.03], [252.3, 0],
];
// Sun by beat: [from, to, right, up, core colour, size]
const SUNS = [
  [-9, 34.5, 19, 21, "#8ffaff", 170], [63, 95, -12, 15.5, "#8ffaff", 170], [144, 160, 25, 14.5, "#8ffaff", 170],
  [176, 192, 6, 24, "#c9ffff", 200], [192, 400, -4, 16, "#8ffaff", 170],
];
const DUSK = [[196, 204], [208, 216], [224, 232], [244, 252]];

function picture(w, h, draw) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d"));
  const t = new CanvasTexture(el);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function buildRacing(world) {
  const { level } = world;
  const rand = mulberry32(level.def.seed);
  const pick = (a, b) => a + rand() * (b - a);
  const any = (list) => list[Math.floor(rand() * list.length)];
  const group = new Group();
  const owned = [];
  const keep = (m) => {
    owned.push(m);
    return m;
  };
  // The pyramid waits in the distance, then rushes into place.
  const away = (b) => (b < 255.35 ? 400 : 110 * (1 - smooth(clamp01((b - 255.35) / 0.6))));
  const basic = (o) => keep(new MeshBasicMaterial({ side: BOTH, ...o }));

  // Everything ahead of the line follows the road's curve.
  const curve = { uBend: { value: 0 }, uFrom: { value: new Vector3() }, uWay: { value: new Vector3(0, 0, 1) } };
  const bent = (mat) => {
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, curve);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uBend;\nuniform vec3 uFrom, uWay;")
        .replace("#include <project_vertex>", `
          vec4 mvPosition = modelMatrix * vec4(transformed, 1.0);
          float ahead = max(0.0, dot(mvPosition.xyz - uFrom, uWay) - 9.0);
          mvPosition.xyz += vec3(-uWay.z, 0.0, uWay.x) * uBend * ahead * ahead;
          mvPosition = viewMatrix * mvPosition;
          gl_Position = projectionMatrix * mvPosition;`);
    };
    mat.customProgramCacheKey = () => "bent";
    return keep(mat);
  };
  const solid = bent(painted({ side: BOTH }));

  /* Scenes */

  // Each has a straight road of its own. On it +x is right and -z ahead.
  const { roads, cars } = level.solids;
  const scenes = [];
  const scene = (n, to, build) => {
    const [from] = ROADS[n], { way, step, at, x: x0, z: z0 } = roads[n];
    const holder = new Group();
    holder.position.set(x0, 0, z0);
    holder.rotation.y = Math.atan2(-way.x, -way.z);
    group.add(holder);
    const s = new Sculpt();
    const it = {
      from, to, way, holder, s, step, z: at, road: roads[n],
      // Puts something beside the road: `x` to the right, at a beat
      put: (beat, x, fn, { y = 0, ry = 0, flip = false, k: scale = 1 } = {}) => s.at({ x, y, z: it.z(beat), ry, sx: flip ? -scale : scale, sy: scale, sz: scale }, () => fn(s)),
      strip: (x0, x1, y, colour, a = from - 14, b = to + 48, target = s) => {
        for (let q = a; q < b; q += 4) target.quad([x0, y, it.z(q)], [x1, y, it.z(q)], [x1, y, it.z(Math.min(b, q + 4))], [x0, y, it.z(Math.min(b, q + 4))], colour);
      },
      add: (mesh) => {
        holder.add(mesh);
        return mesh;
      },
      far: new Group(),
    };
    group.add(it.far);
    it.far.rotation.y = holder.rotation.y;
    it.of = (kind) => level.solids.filter((q) => q.road === n && q.kind === kind);
    build(it);
    const mesh = s.mesh(solid);
    mesh.frustumCulled = false;
    holder.add(mesh);
    scenes.push(it);
    return it;
  };
  const kerbs = (it, x, colours, { wide = 1.7, each = 1.1, a = it.from - 12, b = it.to + 44, y = 0.06 } = {}) => {
    let n = 0;
    for (let q = a; q < b; q += each, n++) {
      const [z0, z1] = [it.z(q), it.z(q + each)], t = colours[n % 2], [x0, x1] = [x, x + Math.sign(x) * wide];
      it.s.quad([x0, 0, z0], [x1, y + 0.14, z0], [x1, y + 0.14, z1], [x0, 0, z1], t);
      it.s.quad([x1, y + 0.14, z0], [x1, -0.05, z0], [x1, -0.05, z1], [x1, y + 0.14, z1], shade(t, 0.8));
    }
  };
  // Thin dark lines on both edges of the path, cut in the ground
  const trench = (it, colour) => {
    const tiles = level.tiles.filter((t) => t.beat - FIRST >= it.from - 3 && t.beat - FIRST < it.to + 6);
    const inside = (x, z) => level.tiles.some((t) => x > t.x0 + 0.01 && x < t.x1 - 0.01 && z > t.z0 + 0.01 && z < t.z1 - 0.01);
    const w = 0.3, y = 0.012;
    for (const t of tiles) {
      for (const [ax, az, bx, bz, ox, oz] of [[t.x0, t.z0, t.x1, t.z0, 0, -w], [t.x0, t.z1, t.x1, t.z1, 0, w], [t.x0, t.z0, t.x0, t.z1, -w, 0], [t.x1, t.z0, t.x1, t.z1, w, 0]]) {
        const long = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(long / 0.5));
        for (let i = 0; i < n; i++) {
          const p = (k) => [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n];
          const [mx, mz] = p(i + 0.5);
          if (inside(mx + ox * 0.6, mz + oz * 0.6)) continue;
          const [a, b] = [p(i), p(i + 1)];
          const q = [a, b, [b[0] + ox, b[1] + oz], [a[0] + ox, a[1] + oz]].map(([x, z]) => it.road.into(x, z)).map(([x, z]) => [x, y, z]);
          it.s.quad(...q, colour);
        }
      }
    }
  };
  // A crooked crack across the ground
  const crack = (it, beat, x, turns, colour, w = 0.16) => {
    let p = [x, it.z(beat)];
    for (const [dx, dz] of turns) {
      const q = [p[0] + dx, p[1] - dz], len = Math.hypot(dx, dz), nx = (dz / len) * w, nz = (dx / len) * w;
      it.s.quad([p[0] - nx, 0.008, p[1] - nz], [p[0] + nx, 0.008, p[1] + nz], [q[0] + nx, 0.008, q[1] + nz], [q[0] - nx, 0.008, q[1] - nz], colour);
      p = q;
    }
  };
  const movers = []; // [from, to, move(beat, seconds), meshes]

  /* Scenery that rushes by */

  // Between two beats a set holds still beside the line, then the next one sweeps it away.
  const plain = keep(painted({ side: BOTH }));
  const glide = (table, t) => {
    let i = 0;
    while (i + 1 < table.length && table[i + 1][0] <= t) i++;
    const [a, x] = table[i], [b, y] = table[i + 1] ?? table[i];
    return b > a ? x + (y - x) * clamp01((t - a) / (b - a)) : x;
  };
  const COME = [[-1.1, 170], [-0.6, 95], [-0.2, 58], [0, 38], [0.3, 17], [0.6, 6], [0.9, 1.5], [1.2, 0]];
  const GO = [[-0.35, 0], [0, -20], [0.25, -52], [0.6, -120]];
  const rush = (it, from, to, where, build) => {
    const s = new Sculpt();
    build(s);
    const mesh = it.add(s.mesh(plain));
    mesh.frustumCulled = false;
    movers.push([from, to, (b) => {
      const p = pointAt(level, Math.max(0, Math.min(level.beats, b + FIRST)));
      mesh.position.z = it.road.into(p.x, p.z)[1] - where(b);
    }, [mesh]]);
  };
  const phrase = (it, from, to, build) => rush(it, from - 1.1, to + 0.6, (b) => glide(COME, b - from) + glide(GO, b - to) - Math.max(0, b - from - 1) * 0.35, build);
  // Things that come up from the distance and shoot past at one beat
  const PASS = [[-5, 175], [-4, 134], [-3, 114], [-2, 92], [-1.5, 78], [-1, 60], [-0.5, 38], [0, 19], [0.45, -6], [1, -46]];
  const ARCH = [[-3, 190], [-2, 150], [-1.35, 108], [-0.45, 17], [0, -11], [0.2, -30]];

  /* Cars */

  for (const it of cars) {
    const s = new Sculpt();
    c.car(s, it.kind, it.colour, it.stripe);
    const mesh = s.mesh(solid);
    mesh.frustumCulled = false;
    mesh.scale.setScalar(1.06);
    group.add(mesh);
    movers.push([it.from - FIRST, it.to - FIRST, (b) => {
      const p = it.at(b + FIRST), [x, z] = p.road.out(p.x, p.z);
      mesh.position.set(x, 0.02, z);
      mesh.rotation.y = Math.atan2(-p.road.way.x, -p.road.way.z) + p.turn;
    }, [mesh]]);
  }
  const park = (it, beat, x, kind, colour, stripe, ry) => it.put(beat, x, (s) => c.car(s, kind, colour, stripe), { ry, k: 1.06 });


  /* 0 to 32: car park and desert road */

  scene(0, 32, (it) => {
    const { s } = it, ROAD = "#30484a";
    it.strip(-19, 19, -0.02, ROAD);
    // Bays at the start
    for (const x of [-21, -14.5, -8, -1.5, 5, 11.5]) s.at({ x, y: 0.01, z: it.z(-4) }, () => s.box(0.55, 0.02, 24, "#e3e7e6"));
    for (const b of [-7.2, -1.4]) s.at({ x: -5, y: 0.012, z: it.z(b) }, () => s.box(33, 0.02, 0.5, "#e3e7e6"));
    park(it, -1.4, -9, "sport", "#c50bc8", "#7a0a80", 2.2);
    // A car that pulls out just before the first corner
    rush(it, -9, 1.5, (b) => -4.4 - Math.max(0, b + 1.9) ** 2 * 3.4, (q) => q.at({ x: 4.4, ry: Math.PI - 0.55 }, () => c.car(q, "sport", "#12d412", "#e9ffe9")));
    // Side roads
    for (const b of [10.5, 18.5, 26.5]) {
      s.at({ y: -0.03, z: it.z(b) }, () => s.box(300, 0.02, 12, ROAD));
    }
    for (const b of [8, 16.6, 24.7, 33]) rush(it, b - 4, b + 0.5, (now) => glide([[-4, 170], [-3.2, 120], [-2, 82], [-1.2, 50], [-0.7, 18], [0, -11], [0.4, -34]], now - b), (q) => q.at({ s: 1.12 }, () => c.gantry(q, 15.4)));
    for (let b = 9; b < 42; b += 3.1) s.at({ x: -2.5, y: 0.01, z: it.z(b) }, () => s.box(0.45, 0.02, 3.2, "#dfe5e4"));
    // Pale flat rocks and cacti by turns
    for (const q of it.of("stone")) s.at({ x: q.lx, y: -1, z: q.lz }, () => s.rock(rand, q.w, q.tall, q.d, any(["#b9bdb9", "#a4a9a6", "#cfd2cd"]), { rough: 0.4, low: "#8f9490" }));
    for (const q of it.of("cactus")) s.at({ x: q.lx, z: q.lz, s: 1.25 }, () => cactus(s, rand, q.tall, "#2f6b4c"));
    skyline(it);
  });

  function skyline(it, x = 0, k = 1, colour = "#3fc6cd") {
    const mat = basic({ color: colour, fog: false });
    const s = new Sculpt();
    for (const [at, w, h] of [[-78, 60, 13], [-62, 34, 22], [-42, 26, 27], [-24, 26, 20], [-11, 10, 38], [-11, 4, 56], [4, 24, 18], [20, 16, 32], [36, 26, 25], [58, 34, 22], [82, 40, 12]]) {
      s.at({ x: at * 1.05, y: -3 }, () => s.box(w, h + 3, 1, "#ffffff", undefined, undefined, true));
    }
    const mesh = new Mesh(s.geometry(), mat);
    mesh.position.set(x, 0, -196);
    mesh.scale.setScalar(k);
    it.far.add(mesh);
  }
  function mountains(it, list, colour) {
    const mat = basic({ color: colour, fog: false, transparent: true, opacity: 0.42, depthWrite: false });
    list.forEach(([x, w, h, z = -190]) => {
      const s = new Sculpt();
      s.tri([-w / 2, -2, 0], [w / 2, -2, 0], [0, h, 0], "#ffffff");
      const mesh = new Mesh(s.geometry(), mat);
      mesh.position.set(x, 0, z);
      it.far.add(mesh);
    });
  }

  /* 32 to 64: a corridor of cubes beside a race track */

  scene(1, 64, (it) => {
    const { s } = it, OLIVE = "#a0a858", LOW = "#878f4c", ROAD = "#2f4649", TRACK = "#2f5a62";
    const a = 18, b = 84;
    const long = (x0, y0, x1, y1, colour) => {
      for (let q = a; q < b; q += 4) s.quad([x0, y0, it.z(q)], [x1, y1, it.z(q)], [x1, y1, it.z(q + 4)], [x0, y0, it.z(q + 4)], colour);
    };
    it.strip(-7, 7, -0.03, ROAD, a, b);
    // Banks either side
    long(-6.4, 0, -6.7, 1.1, LOW);
    long(-6.7, 1.1, -9.4, 1.3, OLIVE);
    long(-9.4, 1.3, -12.4, 1.9, "#969e52");
    long(-12.4, 1.9, -13, 0, LOW);
    long(6.4, 0, 6.7, 1.1, "#5d6338");
    long(6.7, 1.1, 12, 1.6, OLIVE);
    long(12, 1.6, 12.4, 0, "#4e532c");
    it.strip(12.4, 19, -0.02, ROAD, a, b);
    long(19, 0, 34, 9, "#5d6334");
    // Cubes everywhere but on the path
    for (const { lx, lz, size, turn } of it.of("cube")) {
      s.at({ x: lx, y: size * 0.45, z: lz, ry: turn, rx: pick(-0.2, 0.2), rz: pick(-0.2, 0.2) }, () => s.box(size, size, size, "#eceeef", "#cfd2d4", "#bfc3c6"));
    }
    // The track beyond the fence, with its bend
    const G = 0.02;
    it.strip(-32, -17, G, TRACK, a, b);
    for (const x of [-17.2, -32]) it.strip(x, x + 0.4, G + 0.02, "#e6eeee", a, b);
    it.strip(-58, -48, G, TRACK, a, b);
    for (const x of [-48, -58]) it.strip(x, x + 0.5, G + 0.02, "#e6eeee", a, b);
    for (let q = 20; q < 84; q += 16) {
      s.at({ x: -24.5, y: G + 0.03, z: it.z(q) }, () => s.box(15, 0.02, 0.9, "#dfe9ea"));
      for (const x of [-21, -28]) for (let i = 1; i < 5; i++) s.at({ x: x + (i % 2) * 2, y: G + 0.03, z: it.z(q + i * 1.3) }, () => s.box(2.6, 0.02, 0.25, "#dfe9ea"));
    }
    for (let i = 0; i < 40; i++) s.at({ x: -44 - 5 * Math.sin(i * 0.12), z: it.z(28 + i * 1.3) }, () => s.box(1, 1.8, 5, i % 2 ? "#a8343a" : "#e6ecec", undefined, undefined, true));
    for (let i = 0; i < 40; i++) s.at({ x: -pick(36, 43), z: it.z(pick(22, 82)) }, () => s.rock(rand, 2, pick(3, 5.4), 2, "#1f5a56"));
    // Horns on poles
    for (let q = 22; q < 84; q += 6.4) {
      s.at({ x: -14.6, z: it.z(q), ry: Math.PI / 2, rz: 0 }, () => s.at({ rx: pick(-0.05, 0.05) }, () => c.horns(s, 13.5)));
      s.at({ x: -36, z: it.z(q + 2.6), ry: Math.PI / 2 }, () => c.horns(s, 13));
    }
    // The fence
    for (let q = 18; q < 84; q += 1.55) {
      const z = it.z(q);
      s.pole([-14, 0, z], [-14, 4.2, z], 0.13, "#2a3236", 0.13, 4);
      s.pole([-14, 4.2, z], [-12.6, 5.4, z], 0.15, "#1d2427", 0.15, 4);
    }
    const net = picture(64, 64, (g) => {
      g.strokeStyle = "#dff4f4";
      g.lineWidth = 3;
      g.beginPath();
      for (const [x, y, X, Y] of [[0, 32, 32, 0], [32, 0, 64, 32], [64, 32, 32, 64], [32, 64, 0, 32]]) {
        g.moveTo(x, y);
        g.lineTo(X, Y);
      }
      g.stroke();
    });
    net.wrapS = net.wrapT = 1000;
    const len = it.z(18) - it.z(84);
    net.repeat.set(len / 0.8, 5);
    const mesh = it.add(new Mesh(new PlaneGeometry(len, 4.2), basic({ map: net, transparent: true, opacity: 0.75, depthWrite: false })));
    mesh.position.set(-14, 2.1, it.z(51));
    mesh.rotation.y = Math.PI / 2;
    // Cars on the track
    [["#1ba035", 38, 24], ["#b8262c", 41, 21], ["#8a22a8", 46, 27], ["#2048c0", 48, 21], ["#1ba035", 51, 26]].forEach(([colour, beat, x], i) => {
      const q = new Sculpt();
      c.car(q, "sport", colour, null);
      const m = it.add(q.mesh(solid));
      m.frustumCulled = false;
      movers.push([32, 64, (now) => m.position.set(-x, 0.05, it.z(beat + (now - beat) * (i % 2 ? 1.5 : 0.45))), [m]]);
    });
    // Far side: hazy blocks, seen when the camera looks across
    const wall = new Mesh((() => {
      const q = new Sculpt();
      for (const [x, w, h] of [[-120, 70, 14], [-62, 40, 26], [-20, 30, 18], [8, 14, 26], [40, 60, 30], [100, 50, 14]]) q.at({ z: x, y: -2 }, () => q.box(1, h, w, "#ffffff", undefined, undefined, true));
      return q.geometry();
    })(), basic({ color: "#3fd0d2", fog: false }));
    wall.position.x = -150;
    it.far.add(wall);
  });

  /* 64 to 96: looking back along the green circuit */

  scene(2, 96, (it) => {
    const { s } = it, ROAD = "#31494c";
    it.strip(-11, 11, -0.02, ROAD, 20, 106);
    for (const x of [-11, 11]) kerbs(it, x, ["#c80a0e", "#e4e6e6"], { a: 20, b: 106 });
    // The camera looks back here, so things rush away from it. `eye` is how far ahead of the line it is.
    const eye = 17;
    for (let b = 68; b < 98; b += 4) {
      rush(it, b - 5, b + 1, (now) => eye - glide(PASS, now - b) - 5, (q) => {
        q.at({ x: 14, z: 0, s: 1.7, sz: -1.7 }, () => c.shell(q, rand, 10.5));
        q.at({ x: -14, z: 0, s: 1.7, sx: -1.7, sz: -1.7 }, () => c.shell(q, rand, 10.5));
      });
      for (const [late, near] of [[1.5, 20], [2.5, 17]]) {
        rush(it, b + late - 5, b + late + 1, (now) => eye - glide(PASS, now - b - late) - 5, (q) => {
          for (const k of [-1, 1]) {
            q.at({ x: k * (near + 6), y: 2 }, () => q.rock(rand, 5.4, 10, 5, "#2f5058", { low: "#20383f" }));
            q.at({ x: k * near, y: 1, z: -2 }, () => q.rock(rand, 5, 4, 4, "#35565e", { low: "#223a42" }));
          }
        });
      }
    }
    trench(it, "#0c1214");
    for (let b = 58; b < 100; b += 2.6) {
      const k = rand() < 0.5 ? -1 : 1;
      crack(it, b, k * 1.5, [[k * 1.6, pick(-0.8, 0.8)], [k * pick(1.5, 3), pick(-1, 1)], [k * pick(1.4, 2.6), pick(0.4, 2)], [k * pick(1, 2), pick(-0.8, 0.8)]], "#0c1214");
    }
    // Hazy ranges, behind the camera's back everywhere else
    mountains(it, [[-60, 90, 34, 190], [-10, 100, 46, 190], [36, 80, 34, 190], [84, 100, 26, 190]], "#3a8fa4");
  });

  /* 96 to 128: the misty stadium */

  scene(3, 128, (it) => {
    const { s } = it;
    it.strip(-11, 11, -0.02, "#4a6e72", 82, 172);
    for (const x of [-11, 11]) kerbs(it, x, ["#66343a", "#f2f8f8"], { a: 82, b: 172, each: 1.3 });
    for (const [x, sx] of [[-17, -1.2], [74, 1.2]]) s.at({ x, z: it.z(82), sx, sy: 1.15 }, () => {
      c.stand(s, rand, 340, { rows: 11, step: 1.2, rise: 0.78, base: 1.2, grey: "#7fa0a4", cap: false });
      c.roof(s, 340, [[13.5, 9], [13, 13], [9, 16.4], [2, 18.6], [-5, 19.6]], "#7c9a9e", 34, [0.6, 18.4]);
    });
    for (let b = 98; b < 170; b += 7) {
      it.put(b, 15, () => c.drum(s), { k: 0.85 });
      it.put(b + 3.6, -14.6, () => c.horns(s, 12), { ry: 0.3 });
      it.put(b + 5, 14.6, () => c.horns(s, 12), { ry: -0.3 });
    }
    // Finish line
    for (let i = 0; i < 22; i++) for (let j = 0; j < 2; j++) s.at({ x: -10.5 + i, y: 0.01, z: it.z(127.6) - j }, () => s.box(1, 0.01, 1, (i + j) % 2 ? "#eef6f6" : "#203034"));
  });

  /* 128 to 144: sand, rain and a pine wood */

  scene(4, 144, (it) => {
    const { s } = it, a = 118, b = 196;
    const long = (x0, y0, x1, y1, colour) => {
      for (let q = a; q < b; q += 6) s.quad([x0, y0, it.z(q)], [x1, y1, it.z(q)], [x1, y1, it.z(q + 6)], [x0, y0, it.z(q + 6)], colour);
    };
    long(9.6, 0.5, 9.6, 1.4, "#8d8f9c");
    long(9.6, 1.4, 9.9, 1.45, "#dcdde2");
    for (let q = a; q < b; q += 1.6) s.at({ x: 9.7, z: it.z(q) }, () => s.box(0.2, 1, 0.2, "#6d6f7a", undefined, undefined, true));
    long(9.8, 0, 14, 0.2, "#3f8f2b");
    long(14, 0.2, 17, 2.4, "#2f7a24");
    long(17, 2.4, 60, 3, "#48a72d");
    for (let i = 0; i < 320; i++) {
      const row = i % 4;
      s.at({ x: 25 + row * 3.6 + pick(-1, 1), y: 0.6, z: it.z(118 + (i / 320) * 76), ry: rand() * 6 }, () => c.pine(s, pick(12, 16) + row * 2.4, any(["#1b5a4c", "#174e44", "#206654"])));
    }
    trench(it, "#070b0b");
    for (let q = 124; q < 150; q += 2.4) {
      const k = rand() < 0.5 ? -1 : 1;
      crack(it, q, k * 1.4, [[k * pick(4, 7), pick(-1.5, 1.5)], [k * 1.6, pick(1, 3)], [k * pick(1, 3), 0.6]], "#0c1212", 0.12);
    }
    const wet = basic({ color: "#6fc3d2", transparent: true, opacity: 0.55, depthWrite: false });
    for (const [q, x, w] of [[129, 6, 5], [133.4, 6, 3.4], [138, -2, 5], [142.6, 4, 3], [147, -5, 4]]) {
      const p = new Sculpt();
      const edge = Array.from({ length: 11 }, (_, i) => {
        const t = (i / 11) * 6.283, r = w * (0.75 + rand() * 0.35);
        return [Math.cos(t) * r, 0, Math.sin(t) * r * 0.7];
      });
      edge.forEach((e, i) => p.tri([0, 0, 0], e, edge[(i + 1) % 11], "#ffffff"));
      const m = it.add(new Mesh(p.geometry(), wet));
      m.position.set(x, 0.015, it.z(q));
    }
    // Rain that stays round the line
    const drop = new Sculpt();
    drop.at({ rz: 0.24 }, () => drop.box(0.05, 1.5, 0.05, "#ffffff"));
    const rain = world.instanced(drop.geometry(), basic({ color: "#ffffff" }), 170);
    const bits = Array.from({ length: 170 }, () => [pick(0, 60), pick(0, 26), pick(0, 60), rand()]);
    group.add(rain);
    const wrap = (v) => ((((v + 30) % 60) + 60) % 60) - 30;
    movers.push([128, 144, (now, t) => {
      const f = world.focus;
      bits.forEach(([x, y, z, k], i) => world.place(rain, i, f.x + wrap(x + t * 5 - f.x), ((((y - t * (30 + k * 9)) % 26) + 26) % 26) - 0.5, f.z + wrap(z - f.z), 1, 1, 1));
      rain.instanceMatrix.needsUpdate = true;
    }, [rain]]);
  });

  /* 144 to 160: the formula circuit */

  scene(5, 160, (it) => {
    const { s } = it, ROAD = "#31504f", K = ["#c51a1e", "#dfe6e6"];
    it.strip(-13, 9, -0.02, ROAD);
    kerbs(it, 9, K, { wide: 1.3, each: 1.3 });
    // A second piece of track, curling away
    rush(it, 144, 160, () => 0, (q) => {
      let last = null;
      for (let i = 0; i < 60; i++) {
        const t = i / 59, z = -(2 + i * 1.9 - Math.max(0, t - 0.75) ** 2 * 420), x = 13 + 6 * (1 - Math.sin(Math.min(1, t * 1.4) * Math.PI * 0.5)) + Math.max(0, t - 0.55) ** 2 * 620;
        if (last) {
          q.quad([last[0], 0.01, last[1]], [last[0] + 11, 0.01, last[1]], [x + 11, 0.01, z], [x, 0.01, z], ROAD);
          for (const o of [-1, 11]) q.quad([last[0] + o, 0.05, last[1]], [last[0] + o + 1, 0.05, last[1]], [x + o + 1, 0.05, z], [x + o, 0.05, z], ["#6e2026", "#eef4f4"][Math.floor(i / 2) % 2]);
        }
        last = [x, z];
      }
    });
    // The stand on the horizon
    const mesh = new Mesh((() => {
      const q = new Sculpt();
      q.box(190, 15, 1, "#ffffff", undefined, undefined, true);
      q.at({ y: 21 }, () => q.box(204, 1.4, 1, "#d8d8d8", undefined, undefined, true));
      for (let i = 0; i < 17; i++) q.at({ x: -96 + i * 12, y: 15 }, () => q.box(1, 6, 1, "#d8d8d8", undefined, undefined, true));
      return q.geometry();
    })(), basic({ color: "#46bcc2", fog: false }));
    mesh.position.set(78, -1, -190);
    mesh.scale.set(1.5, 1.5, 1);
    it.far.add(mesh);
  });

  /* 160 to 176: a mountain bend */

  scene(6, 176, (it) => {
    const { s } = it;
    const line = (x) => Array.from({ length: 14 }, (_, i) => [x, it.z(152 + i * 3.6)]);
    c.chevrons(s, line(12.5), 0, 4.6, 5.6);
    c.chevrons(s, line(27), 10, 3.6, 5);
    for (let b = 155; b < 200; b += 2.6) s.at({ x: 5.4, y: 0.01, z: it.z(b) }, () => s.box(0.5, 0.02, 6, "#e9f6f6"));
    // Peaks that stay in the distance, with roads wound round them
    const q = new Sculpt();
    const peak = (x, z, w, h, colour, low) => {
      q.at({ x, z, y: -4 }, () => {
        const n = 11, rings = 6, at = [];
        for (let i = 0; i <= rings; i++) {
          at.push(Array.from({ length: n }, (_, j) => {
            const t = i / rings, r = (w / 2) * (1 - t) ** 0.75 * pick(0.82, 1.12) + (i === rings ? w * 0.06 : 0);
            return [Math.cos((j / n) * 6.283) * r, h * t * pick(0.96, 1.04), Math.sin((j / n) * 6.283) * r];
          }));
        }
        for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) q.quad(at[i][j], at[i][(j + 1) % n], at[i + 1][(j + 1) % n], at[i + 1][j], shade(i < 2 ? low : colour, pick(0.9, 1.08)));
        for (let j = 1; j < n - 1; j++) q.tri(at[rings][0], at[rings][j], at[rings][j + 1], colour);
        for (const t of [0.3, 0.52, 0.86]) {
          const r = (w / 2) * (1 - t) ** 0.75 * 1.12;
          for (let j = 0; j < 40; j++) {
            const p = (k, up) => [Math.cos((k / 40) * 6.283) * r, h * t + up + k * 0.05, Math.sin((k / 40) * 6.283) * r];
            q.quad(p(j, 0), p(j + 1, 0), p(j + 1.4, 2.4), p(j + 0.4, 2.4), j % 2 ? "#9fb9bb" : "#4c5a5e");
          }
        }
      });
    };
    peak(-10, -100, 104, 66, "#57d694", "#3fb48a");
    peak(38, -150, 84, 52, "#4ccf9a", "#3aa58c");
    peak(82, -165, 60, 52, "#4cc6a4", "#36949a");
    peak(122, -150, 70, 66, "#3f9fa4", "#317f8c");
    peak(158, -130, 70, 58, "#2f7f88", "#2a6c78");
    peak(20, -96, 46, 24, "#2f7f7c", "#2a6c70");
    const mesh = q.mesh(keep(painted({ side: BOTH, fog: false, emissive: "#125f66" })), false);
    mesh.frustumCulled = false;
    it.far.add(mesh);
  });

  /* 176 to 192: white desert */

  scene(7, 192, (it) => {
    const { s } = it, LOW = "#b7d8b9";
    trench(it, "#2f6a70");
    for (let q = 172; q < 200; q += 3) {
      const k = rand() < 0.5 ? -1 : 1;
      crack(it, q, k * 1.4, [[k * pick(2, 4), -pick(1, 2)], [k * pick(2, 4), pick(1, 3)], [k * pick(4, 8), pick(-1, 0)]], "#3a7378", 0.14);
    }
    // Banks in layers
    for (const q of it.of("sand")) {
      const poly = q.poly.map(([x, z]) => it.road.into(x, z));
      s.prism(poly, -0.2, 0.9 + q.layer * 1.9, { cap: "#fbffe8", high: "#d9efd0", low: LOW, grow: 0.96 });
    }
    for (const [b, x] of [[182, -17], [189, -14], [191.4, 18], [197, 16], [196, -20]]) it.put(b, x, () => c.palm(s, rand, 9), { y: 2 });
    for (let b = 190; b < 200; b += 2) for (const k of [-1, 1]) it.put(b, k * 9.5, () => c.flag(s, 9, b < 195 ? "#4ee08a" : "#3f9fe0"));
    it.put(203, 0, () => c.arch(s, 14, 12));
  });

  /* 192 to the end: the race itself */

  scene(8, 400, (it) => {
    const { s } = it, end = 284;
    it.strip(-11.5, 11.5, -0.02, "#5b7f83", 180, end);
    for (const x of [-11.5, 11.5]) kerbs(it, x, ["#ea3238", "#f0f8f8"], { a: 180, b: end, each: 1.15, wide: 2.1 });
    // `ahead` counts from the line, as seen while the set holds still.
    const kit = (q) => {
      const at = (ahead, x, fn, { k = 1.7, ry = 0, flip = false, y = 0 } = {}) => q.at({ x, y, z: -ahead, ry, sx: flip ? -k : k, sy: k, sz: k }, () => fn(q));
      return {
        at,
        left: (ahead, x, fn, o) => at(ahead, -x, fn, { ...o, flip: true }),
        rock: (ahead, x) => q.at({ x, y: 2.4, z: -ahead }, () => q.rock(rand, pick(6, 8), pick(9, 11), 7, "#2d5058", { low: "#223e46" })),
        horn: (ahead, x) => at(ahead, x, () => c.horns(q, 12), { ry: x > 0 ? -0.3 : 0.3, k: 1.25 }),
        purple: (ahead, x) => at(ahead, x, () => c.flag(q, 15, "#5a2a86", true)),
        blue: (ahead, x) => at(ahead, x, () => c.flag(q, 15, "#1f62b4")),
        // Four vaulted stands round the outside of a bend
        vaults: (ahead) => [[-24, 0], [2, 13], [28, 27], [56, 42]].forEach(([x, z], i) => at(ahead + z, x - 4, () => c.vault(q, rand), { ry: 2.55 - i * 0.1, k: 2 })),
      };
    };
    phrase(it, 192, 200, (q) => {
      const { at, left, rock, horn, purple } = kit(q);
      left(28, 19, () => c.stand(q, rand, 34, { rows: 9 }));
      left(92, 19, () => c.stand(q, rand, 20, { rows: 9 }));
      at(58, 54, () => c.barn(q, 27, 8, 22, "#93a0a2", "#2f8f94"));
      purple(52, -44);
      at(80, -40, () => c.flag(q, 12, "#c42a44"));
      horn(44, 21);
      horn(76, 21);
      for (let i = 0; i < 4; i++) rock(48 + i * 9, 24);
    });
    phrase(it, 200, 204, (q) => {
      const { left, rock, vaults, purple, blue } = kit(q);
      left(2, 18, () => c.stand(q, rand, 13, { rows: 8 }));
      vaults(52);
      purple(48, -30);
      blue(52, -8);
      for (const [z, x] of [[14, 30], [30, 32], [46, 36]]) rock(z, x);
    });
    phrase(it, 204, 212, (q) => {
      const { at, left, rock, horn } = kit(q);
      left(30, 21, () => c.pits(q, 28));
      at(26, 21, () => c.stand(q, rand, 38, { rows: 9 }));
      rock(16, -42);
      rock(20, -32);
      horn(36, 19);
      horn(60, -19);
      horn(84, 19);
    });
    phrase(it, 212, 216, (q) => {
      const { vaults, purple, blue } = kit(q);
      vaults(38);
      purple(34, -20);
      blue(38, 2);
    });
    phrase(it, 216, 224, (q) => {
      const { at, horn } = kit(q);
      for (let i = 0; i < 18; i++) at(pick(76, 104), (i % 3 ? -1 : 1) * pick(22, 62), () => c.pine(q, pick(8, 12), "#2a6a5e"), { k: 1.5 });
      for (let i = 0; i < 7; i++) q.at({ x: 24 + (i % 4) * 4, z: -(58 + (i % 3) * 5) }, () => q.box(3, 3, 3, any(["#8a2cc0", "#b43ce0", "#e6e0ee"]), undefined, undefined, true));
      horn(42, -20);
      horn(64, 22);
      at(70, 34, () => { q.pole([0, 0, 0], [0, 12, 0], 0.3, "#5e7f84"); q.at({ y: 12 }, () => q.box(6, 2.4, 1, "#3f6a70")); });
    });
    phrase(it, 224, 228, (q) => {
      const { at, vaults, purple, blue } = kit(q);
      at(16, -29, () => c.pine(q, 13, "#2a5f56"));
      vaults(42);
      blue(38, -14);
      purple(42, 10);
    });
    phrase(it, 228, 236, (q) => {
      const { at, left } = kit(q);
      left(28, 20, () => c.pits(q, 24));
      at(104, -52, () => c.barn(q, 26, 9, 22, "#93a0a2", "#2f8f94"));
      at(42, 24, () => c.pits(q, 11, { wall: "#b9c0c0", red: true }));
      at(110, -12, () => c.tower(q, 4));
    });
    phrase(it, 236, 240, (q) => {
      const { at, left } = kit(q);
      at(13, -39, () => c.tower(q, 6));
      left(52, 26, () => c.billboard(q));
      at(84, -22, () => c.barn(q, 20, 6, 14, "#93a0a2", "#2f8f94"));
      at(72, 24, () => c.canopy(q));
    });
    phrase(it, 240, 248, (q) => {
      const { at, left, horn } = kit(q);
      left(-8, 18, () => {
        c.stand(q, rand, 74, { rows: 9 });
        c.roof(q, 74, [[10.4, 7], [10, 12], [5, 14.6], [-2.5, 16]], "#6f8488", 9, [0.6, 15]);
      }, { k: 1.55 });
      at(40, 27, () => c.billboard(q));
      horn(36, 21);
    });
    phrase(it, 248, 252, (q) => {
      const { at, left } = kit(q);
      left(80, 30, () => c.canopy(q));
      at(84, -4, () => c.pits(q, 9), { ry: 1.57, k: 1.2 });
      at(60, 62, () => c.stand(q, rand, 14, { rows: 6 }));
    });
    // Full stands on both sides up to the finish
    phrase(it, 252, 400, (q) => {
      const { at, left } = kit(q);
      left(14, 18, () => c.stand(q, rand, 66, { rows: 9 }));
      at(4, 18, () => c.stand(q, rand, 72, { rows: 9 }));
    });
    [["#5a2a86", true], ["#1f62b4", false], ["#3aa54e", false], ["#c8a23a", false]].forEach(([colour, round], i) => {
      rush(it, 251.5, 255.95, (b) => 40 + i * 24 - Math.max(0, b - 253) * 34, (q) => {
        for (const k of [-1, 1]) q.at({ x: k * 23 }, () => c.flag(q, 24, colour, round));
      });
    });
    // Arches that shoot past overhead
    for (const b of [195.4, 199, 206.9, 211.4, 219.4, 222.9, 230.9, 235.4, 243.4, 246.9, 254.8]) {
      rush(it, b - 3, b + 0.2, (now) => glide(ARCH, now - b), (q) => c.arch(q, 16, 13));
    }
    // Flags behind the pyramid
    const peak = level.pyramid, local = -((peak.x + peak.size / 2 - it.holder.position.x) * it.way.x + (peak.z + peak.size / 2 - it.holder.position.z) * it.way.z);
    {
      const q = new Sculpt();
      [[-21, "#1f62b4", 0, 17], [-16, "#5a2a86", 1, 21], [-9, "#3aa54e", 0, 29], [9, "#8a8a3a", 0, 30], [15, "#8a6a3a", 0, 22], [21, "#1f62b4", 0, 17]].forEach(([x, colour, round, tall], i) => q.at({ x, z: local - 13 - (i % 2) * 3 }, () => c.flag(q, tall, colour, Boolean(round))));
      const mesh = it.add(q.mesh(plain));
      mesh.frustumCulled = false;
      movers.push([254, 400, (b) => { mesh.position.z = -away(b) * Math.SQRT2; }, [mesh]]);
    }
    mountains(it, [[-96, 170, 52], [10, 240, 44], [112, 170, 60]], "#6c8f9c");
  });

  /* The sun */

  const flare = keep(new MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, map: picture(256, 256, (g) => {
    const fill = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    [[0, "#ffffff"], [0.17, "#ffffff"], [0.23, "#ffffffcc"], [0.34, "#e8ffff80"], [0.66, "#d8ffff30"], [1, "#d8ffff00"]].forEach(([k, v]) => fill.addColorStop(k, v));
    g.fillStyle = fill;
    g.fillRect(0, 0, 256, 256);
  }) }));
  const sun = new Mesh(new PlaneGeometry(1, 1), flare);
  sun.frustumCulled = false;
  sun.renderOrder = -1;
  group.add(sun);

  let seconds = 0;
  const night = (b) => DUSK.reduce((t, [a, z]) => Math.max(t, clamp01((b - a + 0.5)) * clamp01(z + 0.5 - b)), 0);
  return {
    group,
    away: (beat) => away(beat - FIRST),
    update(beat, colours, dt = 0) {
      const b = beat - FIRST;
      if (!world.calm) seconds += dt;
      const now = scenes.find((s) => b < s.to) ?? scenes.at(-1);
      for (const s of scenes) s.holder.visible = s.far.visible = s === now;
      now.far.position.set(world.focus.x, 0, world.focus.z);
      for (const [from, to, move, meshes] of movers) {
        const on = b >= from && b < to;
        meshes.forEach((m) => { m.visible = on; });
        if (on) move(b, seconds, now);
      }
      let i = 0;
      while (i + 1 < BENDS.length && BENDS[i + 1][0] <= b) i++;
      const [a, from] = BENDS[i], [z, to] = BENDS[Math.min(i + 1, BENDS.length - 1)];
      curve.uBend.value = from + (to - from) * (z > a ? smooth(clamp01((b - a) / (z - a))) : 0);
      curve.uFrom.value.copy(world.focus);
      curve.uWay.value.set(now.way.x, 0, now.way.z);

      const s = SUNS.find(([f, t]) => b >= f && b < t);
      sun.visible = Boolean(s);
      if (s) {
        const dark = b > 192 ? night(b) : 0;
        const turn = Math.atan2(now.way.x, now.way.z) - ((s[2] + (b >= 63 && b < 95 ? 180 : 0)) * Math.PI) / 180;
        const up = (s[3] * Math.PI) / 180, { position } = world.camera;
        sun.position.set(position.x + Math.sin(turn) * Math.cos(up) * 185, position.y + Math.sin(up) * 185, position.z + Math.cos(turn) * Math.cos(up) * 185);
        sun.quaternion.copy(world.camera.quaternion);
        sun.scale.setScalar(s[5] * (1 - 0.72 * dark));
        flare.color.set("#ffffff").lerp(colours.sky, dark * 0.35);
      }
    },
    dispose() {
      owned.forEach((m) => { m.map?.dispose(); m.dispose(); });
    },
  };
}
