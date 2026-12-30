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
import { textTexture } from "./decals.js";
import { buildPodium } from "./podium.js";

const FIRST = 2;
const R = Math.SQRT1_2;
const BOTH = 2; // draw both sides of a face
// Seats as they look through the mist
const PALE = ["#e4ea8c", "#8ccdea", "#86cf9c", "#d6eee6", "#b9e0a4", "#f0f4dc", "#78bcc8", "#5fa9b4"];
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
  [-9, 34.5, 19, 21, "#8ffaff", 170], [64, 95, -12, 15.5, "#8ffaff", 170], [144, 160, 25, 14.5, "#8ffaff", 170],
  [176, 192, 6, 24, "#c9ffff", 200], [192, 400, -4, 16, "#8ffaff", 170],
];
const DUSK = [[195.7, 204.4], [207.3, 215.4], [223.3, 231.4], [243.8, 255.7]];
// Beats of every eight when the loudspeakers and flags hop
const HOPS = [0, 1, 1.5, 1.75, 3, 4, 4.75, 6, 6.75, 7.25, 7.5];
// Beats when the pit buildings swell
const SWELLS = [228.6, 228.95, 229.3, 229.75, 230.5, 231, 232.5, 233.25, 233.75, 234.25];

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
  // The pyramid waits far out in the haze, then rushes into place.
  const away = (b) => 400 * (1 - smooth(clamp01((b - 254.6) / 1.4)));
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

  // Things that hop to the music stretch their poles; buildings swell upwards.
  const beats = { uHop: { value: 0 }, uSwell: { value: 0 } };
  const lively = (line) => {
    const mat = painted({ side: BOTH });
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, beats);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uHop, uSwell;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${line}`);
    };
    mat.customProgramCacheKey = () => line;
    return keep(mat);
  };
  const hopping = lively("transformed.y += uHop * step(2.0, position.y);");
  const swelling = lively("transformed.y *= 1.0 + uSwell;");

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
  const trench = (it, colour, w = 0.3) => {
    const tiles = level.tiles.filter((t) => t.beat - FIRST >= it.from - 3 && t.beat - FIRST < it.to + 6);
    const inside = (x, z) => level.tiles.some((t) => x > t.x0 + 0.01 && x < t.x1 - 0.01 && z > t.z0 + 0.01 && z < t.z1 - 0.01);
    const y = 0.012;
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
  const GO = [[-0.35, 0], [0, -20], [0.25, -52], [0.6, -120], [0.9, -210]];
  // How far a set has come up out of the ground
  const risen = (b, from) => Math.max(0.001, smooth(clamp01((b - from) / 0.7)));
  const rush = (it, from, to, where, build) => {
    const sets = [new Sculpt(), new Sculpt(), new Sculpt()];
    build(...sets);
    const meshes = sets.flatMap((s, i) => (s.pos.length ? [it.add(s.mesh([plain, hopping, swelling][i]))] : []));
    for (const m of meshes) m.frustumCulled = false;
    movers.push([from, to, (b) => {
      const p = pointAt(level, Math.max(0, Math.min(level.beats, b + FIRST)));
      for (const m of meshes) {
        m.position.z = it.road.into(p.x, p.z)[1] - where(b);
        m.scale.y = risen(b, from);
      }
    }, meshes]);
  };
  const phrase = (it, from, to, build) => rush(it, from - 1.1, to + 0.9, (b) => glide(COME, b - from) + glide(GO, b - to) - Math.max(0, b - from - 1) * 0.35, build);
  // Things that come up from the distance and shoot past at one beat
  const PASS = [[-5, 175], [-4, 134], [-3, 114], [-2, 92], [-1.5, 78], [-1, 60], [-0.5, 38], [0, 19], [0.45, -6], [1, -46]];
  const ARCH = [[-3, 230], [-2.5, 190], [-1.25, 97], [-0.65, 30], [-0.25, 8], [-0.05, -5], [0.12, -25], [0.35, -60]];
  const WALL = [[-4.5, 200], [-3.4, 135], [-1.9, 55], [-0.9, 0], [-0.4, -36], [0.3, -110]];
  const PLANT = [[-4.5, 170], [-4, 133], [-2.9, 56], [-0.4, 3], [0.2, -45]];
  const FLAGS = [[-4, 150], [-2, 72], [-1, 27], [-0.3, -5], [0.3, -30]];
  const PALMS = [[-5, 100], [-2, 40], [-1, 14], [0, -8], [0.5, -26]];

  /* How far along, painted on the scenery */

  const word = (text, w) => {
    const mat = basic({ alphaMap: keep(textTexture(text)), color: "#1c3940", transparent: true, depthWrite: false });
    const mesh = new Mesh(new PlaneGeometry(w, w / 2), mat);
    world.words.push({ mesh, size: w / 2.6 });
    return mesh;
  };
  // Flat on the ground beside the road, where no car goes over it.
  const paint = (it, text, beat, x, w, turn = 0) => {
    const mesh = it.add(word(text, w));
    bent(mesh.material);
    mesh.rotation.set(-Math.PI / 2, 0, turn);
    mesh.position.set(x, 0.05, it.z(beat));
    return mesh;
  };
  // White and drawn out along the road, as road markings are, to be read from a low car's height
  const LONG = 2.1;
  const roadside = (it, text, beat, x = 18) => {
    const mesh = paint(it, text, beat, x, 10);
    mesh.scale.y = LONG;
    mesh.material.color.set("#f2f8f8");
    world.words.at(-1).size *= LONG;
  };

  /* Cars */

  for (const [n, it] of cars.entries()) {
    const s = new Sculpt();
    c.car(s, it.kind, it.colour, it.stripe);
    const mesh = s.mesh(solid);
    mesh.frustumCulled = false;
    mesh.scale.setScalar(1.3);
    mesh.userData.solid = `c${n}`; // what the rules call it
    group.add(mesh);
    // One that joins its road partway drives in out of the haze first.
    const from = it.from - FIRST, early = Math.max(from - 2.5, ROADS.findLast(([a]) => from >= a)[0]);
    movers.push([early, it.to - FIRST, (b) => {
      const p = it.at(b + FIRST), far = 90 * (Math.max(0, from - b) / 2.5) ** 2, [x, z] = p.road.out(p.x, p.z - far);
      mesh.position.set(x, 0.02, z);
      mesh.rotation.y = Math.atan2(-p.road.way.x, -p.road.way.z) + p.turn;
    }, [mesh]]);
  }
  const park = (it, beat, x, kind, colour, stripe, ry) => it.put(beat, x, (s) => c.car(s, kind, colour, stripe), { ry, k: 1.3 });


  /* 0 to 32: car park and desert road */

  scene(0, 32, (it) => {
    const { s } = it, ROAD = "#30484a";
    it.strip(-19, 19, -0.02, ROAD);
    // Bays at the start
    for (const x of [-21, -14.5, -8, -1.5, 5, 11.5]) s.at({ x, y: 0.01, z: it.z(-1.6) }, () => s.box(0.55, 0.02, 17, "#e3e7e6"));
    for (const b of [-2.6, 0.5]) s.at({ x: -5, y: 0.012, z: it.z(b) }, () => s.box(33, 0.02, 0.5, "#e3e7e6"));
    park(it, 0.1, -12, "sport", "#c50bc8", "#7a0a80", 2.2);
    // A car that pulls out just before the first corner
    rush(it, -9, 1.5, (b) => -4.4 - Math.max(0, b + 1.9) ** 2 * 1.5, (q) => q.at({ x: 6, ry: Math.PI - 1.15 }, () => c.car(q, "sport", "#12d412", "#e9ffe9")));
    // Sign bridges, each over a crossing
    for (const b of [8.4, 16.4, 24.4]) {
      rush(it, b - 4, b + 0.5, (now) => glide([[-4, 170], [-3.2, 120], [-2, 82], [-0.9, 28], [-0.1, -6], [0.4, -34]], now - b), (q) => {
        q.at({ s: 1.12 }, () => c.gantry(q, 15.4));
        q.at({ y: -0.03, z: -8 }, () => q.box(400, 0.02, 11, ROAD));
      });
      if (b !== 24.4) continue;
      const sign = it.add(word("10%", 7));
      sign.position.set(-7.8, 12.7, 0);
      movers.push([b - 4, b + 0.5, (now) => {
        const p = pointAt(level, now + FIRST);
        sign.position.z = it.road.into(p.x, p.z)[1] - glide([[-4, 170], [-3.2, 120], [-2, 82], [-0.9, 28], [-0.1, -6], [0.4, -34]], now - b) + 0.6;
        sign.scale.y = risen(now, b - 4);
        sign.position.y = 12.7 * sign.scale.y;
      }, [sign]]);
    }
    for (let b = 5; b < 42; b += 3.1) s.at({ x: -5.5, y: 0.01, z: it.z(b) }, () => s.box(0.45, 0.02, 3.2, "#dfe5e4"));
    // Long walls of pale rock on one side, then the other
    for (let n = 0; n < 6; n++) {
      const b = 7.4 + n * 4, k = n % 2 ? 1 : -1;
      rush(it, b - 4.5, b + 0.3, (now) => glide(WALL, now - b), (q) => {
        for (let i = 0; i < 9; i++) {
          const w = pick(13, 18), x = k * pick(33, 37), z = -i * 8.4, tall = pick(8, 10.5) - Math.abs(i - 3) * 0.55;
          q.at({ x, z, ry: pick(-0.12, 0.12) }, () => {
            const low = [[-w / 2, 6], [w / 2, 6], [w / 2, -6], [-w / 2, -6]].map(([a, c2]) => [a * pick(0.95, 1.1), c2 * pick(0.95, 1.1)]);
            q.prism(low, -0.5, tall, { cap: "#e3e6e4", high: any(["#aab0b0", "#c3c8c7", "#b4baba"]), low: "#8b9394", grow: pick(0.72, 0.86) });
            if (i % 2) q.at({ x: -k * w * 0.42, z: 2 }, () => q.prism(low.map(([a, c2]) => [a * 0.42, c2 * 0.7]), -0.5, tall * pick(0.45, 0.65), { cap: "#d9dddb", high: "#b7bdbc", low: "#8f9797", grow: 0.8 }));
          });
        }
        // A prickly pear with red flowers where it ends
        q.at({ x: k * 22.5, z: -72 }, () => {
          for (const [x, y, w2, h] of [[0, 0, 1.2, 1.9], [-1, 1.5, 1, 1.5], [0.9, 1.6, 1.1, 1.6], [0.2, 2.8, 0.9, 1.3]]) {
            q.pole([x, y, 0], [x, y + h, 0], w2 * 0.4, "#2f6b4c", w2 * 0.62, 6);
            q.at({ x, y: y + h }, () => q.box(0.4, 0.4, 0.4, "#d8343a"));
          }
        });
      });
      const t = 5.9 + n * 4;
      for (const side of [-1, 1]) {
        rush(it, t - 4.5, t + 0.2, (now) => glide(PLANT, now - t), (q) => {
          q.at({ x: side * pick(23, 25), z: pick(-3, 3) }, () => {
            q.at({ s: 1.3 }, () => cactus(q, rand, pick(6, 7.5), "#1f4a3a"));
            // A dry bush at its foot
            if (side === (n % 2 ? -1 : 1)) for (let i = 0; i < 16; i++) {
              const a = rand() * 6.28, l = pick(1.4, 2.4);
              q.pole([-1.6, 0, 0.6], [-1.6 + Math.cos(a) * l, pick(0.6, 2.4), 0.6 + Math.sin(a) * l], 0.07, "#a99a72", 0.03, 3);
            }
          });
        });
      }
    }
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
    long(5.4, 0, 5.7, 1.1, "#5d6338");
    long(5.7, 1.1, 12, 1.6, OLIVE);
    long(12, 1.6, 12.4, 0, "#4e532c");
    it.strip(12.4, 19, -0.02, ROAD, a, b);
    long(19, 0, 34, 9, "#5d6334");
    // Cubes everywhere but on the path
    for (const { lx, lz, size, turn } of it.of("cube")) {
      s.at({ x: lx, y: size * 0.45, z: lz, ry: turn, rx: pick(-0.2, 0.2), rz: pick(-0.2, 0.2) }, () => s.box(size, size, size, "#eceeef", "#cfd2d4", "#bfc3c6"));
    }
    // Everything beyond the bank drifts by at about half speed.
    const slow = new Sculpt(), poles = new Sculpt(), drift = (now) => -(now - 46) * it.step * 0.43;
    const G = 0.02, KERB = ["#a8343a", "#e6ecec"];
    const spot = (x, ahead) => [x, it.z(46) - ahead];
    const ribbon = (pts, wide, y, colour, edge) => {
      const side = pts.map(([x, z], i) => {
        const [a, b2] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]], l = Math.hypot(b2[0] - a[0], b2[1] - a[1]) || 1;
        return [-(b2[1] - a[1]) / l, (b2[0] - a[0]) / l].map((v) => (v * wide) / 2);
      });
      for (let i = 0; i + 1 < pts.length; i++) {
        const p = (j, k, o = 0) => [pts[j][0] + side[j][0] * k * (1 + (o * 2) / wide), pts[j][1] + side[j][1] * k * (1 + (o * 2) / wide)];
        const face = (k, a0, K, b0, h, h2, col) => {
          const [m, n, o, q] = [p(i, k, a0), p(i + 1, k, a0), p(i + 1, K, b0), p(i, K, b0)];
          slow.quad([m[0], h, m[1]], [n[0], h, n[1]], [o[0], h2, o[1]], [q[0], h2, q[1]], col);
        };
        face(-1, 0, 1, 0, y, y, colour);
        for (const k of [-1, 1]) face(k, -0.4, k, 0, y + 0.02, y + 0.02, "#e6eeee");
        if (edge?.(i)) face(edge(i), 0, edge(i), 1.3, y + 0.03, y + 0.9, KERB[Math.floor(i / 2) % 2]);
      }
    };
    ribbon(Array.from({ length: 60 }, (_, i) => spot(-24.6, -150 + i * 5)), 15, G, TRACK);
    // The bend: out of the straight, along the back and round again
    const bend = [[-52, -150], [-52, -40], [-54, -12], [-60, 8], [-64, 26], [-60, 44], [-50, 60], [-42, 82], [-44, 110], [-60, 140]];
    const curveOf = (list, n) => Array.from({ length: n + 1 }, (_, i) => {
      const t = (i / n) * (list.length - 1), k = Math.min(list.length - 2, Math.floor(t)), f = t - k;
      const [a, b2, c2, d] = [-1, 0, 1, 2].map((o) => list[Math.max(0, Math.min(list.length - 1, k + o))]);
      return spot(...[0, 1].map((m) => 0.5 * (2 * b2[m] + (c2[m] - a[m]) * f + (2 * a[m] - 5 * b2[m] + 4 * c2[m] - d[m]) * f * f + (3 * b2[m] - a[m] - 3 * c2[m] + d[m]) * f ** 3)));
    });
    ribbon(curveOf(bend, 90), 11, G, TRACK, (i) => (i > 42 && i < 74 ? 1 : 0));
    ribbon(curveOf([[-90, -120], [-84, -30], [-96, 20], [-90, 70], [-104, 130]], 50), 8, G, TRACK);
    for (let q = -60; q < 90; q += 30) {
      slow.at({ x: -24.5, y: G + 0.03, z: it.z(46) - q }, () => slow.box(15, 0.02, 0.9, "#dfe9ea"));
      for (const x of [-20.5, -28.5]) for (let i = 1; i < 6; i++) {
        slow.at({ x: x + (i % 2) * 2, y: G + 0.03, z: it.z(46) - q - i * 4.4 }, () => {
          slow.box(0.25, 0.02, 2, "#dfe9ea");
          for (const o of [-1, 1]) slow.at({ x: 0.8, z: o }, () => slow.box(1.6, 0.02, 0.25, "#dfe9ea"));
        });
      }
    }
    for (let i = 0; i < 26; i++) slow.at({ x: -pick(39, 46), z: it.z(46) - pick(-60, 60) }, () => slow.rock(rand, 2, pick(3, 5.4), 2, "#1f5a56"));
    for (const q of [-30, 6, 74]) slow.at({ x: -36, z: it.z(46) - q }, () => c.drum(slow));
    // Loudspeakers on poles
    for (let q = -78; q < 130; q += 35) {
      poles.at({ x: -16, z: it.z(46) - q, ry: Math.PI / 2, rx: 0 }, () => poles.at({ s: 1.15 }, () => c.horns(poles, 13)));
      poles.at({ x: -46, z: it.z(46) - q - 16, ry: Math.PI / 2 }, () => c.horns(poles, 13));
    }
    // The fence
    for (let q = -90; q < 120; q += 13) {
      const z = it.z(46) - q;
      slow.pole([-14, 0, z], [-14, 4.2, z], 0.16, "#2a3236", 0.16, 4);
      slow.pole([-14, 4.2, z], [-12.6, 5.6, z], 0.18, "#1d2427", 0.18, 4);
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
    net.repeat.set(220 / 0.8, 5);
    const mesh = it.add(new Mesh(new PlaneGeometry(220, 4.2), basic({ map: net, transparent: true, opacity: 0.75, depthWrite: false })));
    mesh.rotation.y = Math.PI / 2;
    mesh.position.set(-14, 2.1, 0);
    const far = it.add(slow.mesh(plain)), horns = it.add(poles.mesh(hopping));
    far.frustumCulled = horns.frustumCulled = false;
    movers.push([31, 65, (now) => {
      far.position.z = horns.position.z = drift(now);
      mesh.position.z = it.z(46) - 15 + drift(now);
    }, [far, horns, mesh]]);
    // One car at a time comes the other way
    for (const [from, colour, lane] of [[34.6, "#b8262c", 0], [38, "#b9c23a", 1], [39.25, "#1ba035", 1], [39.85, "#b8262c", 0], [47.1, "#8a22a8", 1], [47.75, "#2048c0", 0], [51.6, "#1ba035", 1], [52.4, "#7fb4c8", 0], [56.6, "#1ba035", 1], [57.3, "#b8262c", 0], [61.6, "#2048c0", 0], [62.4, "#8a22a8", 1]]) {
      const q = new Sculpt();
      c.car(q, "sport", colour, null);
      const m = it.add(q.mesh(solid));
      m.frustumCulled = false;
      m.scale.setScalar(1.7);
      m.rotation.y = Math.PI;
      movers.push([from - 1.2, from + 2.6, (now) => m.position.set(lane ? -28.6 : -21, 0.05, it.z(now) - 34 + (now - from) * 62), [m]]);
    }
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
    for (const x of [-11, 11]) kerbs(it, x, ["#c80a0e", "#e4e6e6"], { a: 20, b: 106, each: 2.6 });
    // The camera looks back here, so things rush away from it. `eye` is how far ahead of the line it is.
    const eye = 17;
    for (const t of [67.8, 74.2]) {
      const mesh = it.add(word("30%", 16));
      mesh.rotation.set(-Math.PI / 2, 0, Math.PI);
      movers.push([t - 3, t + 1, (now) => {
        const p = pointAt(level, now + FIRST);
        mesh.position.set(-19, 0.05, it.road.into(p.x, p.z)[1] - eye + glide(PASS, now - t) + 5);
      }, [mesh]]);
    }
    for (let b = 68; b < 98; b += 4) {
      rush(it, b - 5, b + 1, (now) => eye - glide(PASS, now - b) - 5, (q) => {
        q.at({ x: 14, z: 0, s: 1.7, sz: -1.7 }, () => c.shell(q, rand, 10.5));
        q.at({ x: -14, z: 0, s: 1.7, sx: -1.7, sz: -1.7 }, () => c.shell(q, rand, 10.5));
        // Their shadow on the road
        q.quad([-10.9, 0.008, 2], [10.9, 0.008, 2], [10.9, 0.008, 19], [-10.9, 0.008, 19], "#22363a");
      });
      for (const [late, near] of [[1, 20], [2, 17]]) {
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
    roadside(it, "40%", 100.7, 21.5);
    roadside(it, "50%", 127.2, 24.5);
    for (const x of [-11, 11]) kerbs(it, x, ["#66343a", "#f2f8f8"], { a: 82, b: 172, each: 2.6 });
    for (const [x, sx] of [[-17, -1.2], [74, 1.2]]) s.at({ x, z: it.z(82), sx, sy: 1.15 }, () => {
      c.stand(s, rand, 340, { rows: 11, step: 1.2, rise: 0.78, base: 1.2, grey: "#86b4b8", cap: false, seats: PALE });
      c.roof(s, 340, [[13.5, 9], [13, 13], [9, 16.4], [2, 18.6], [-5, 19.6]], "#7fc0c6", 34, [0.6, 18.4]);
    });
    // An island of grass inside the bend
    for (let i = 0; i < 26; i++) {
      const p = (k, w) => [30 + Math.cos((k / 26) * 6.283) * w, it.z(110) + Math.sin((k / 26) * 6.283) * w * 2.2], [a, b2, d, e] = [p(i, 13), p(i + 1, 13), p(i + 1, 14.6), p(i, 14.6)];
      s.quad([a[0], 0.02, a[1]], [b2[0], 0.02, b2[1]], [d[0], 0.3, d[1]], [e[0], 0.3, e[1]], i % 2 ? "#f2f8f8" : "#66343a");
    }
    const speakers = new Sculpt();
    for (let b = 99; b < 150; b += 7.5) for (const k of [-1, 1]) speakers.at({ x: k * 15.4, z: it.z(b + k * 1.8), ry: -k * 0.3, s: 0.9 }, () => c.horns(speakers, 13));
    const high = it.add(speakers.mesh(hopping));
    high.frustumCulled = false;
    for (let b = 98; b < 170; b += 7) {
      it.put(b, 15, () => c.drum(s), { k: 0.85 });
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
    long(9.8, 0, 14, 0.2, "#4aa534");
    long(14, 0.2, 17, 2.4, "#3c952c");
    long(17, 2.4, 60, 3, "#4cac30");
    for (let i = 0; i < 320; i++) {
      const row = i % 4;
      s.at({ x: 25 + row * 3.6 + pick(-1, 1), y: 0.6, z: it.z(118 + (i / 320) * 76), ry: rand() * 6 }, () => c.pine(s, pick(12, 16) + row * 2.4, any(["#1d6a5e", "#196156", "#237668"])));
    }
    trench(it, "#070b0b", 0.5);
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
    kerbs(it, 9, K, { wide: 1.3, each: 2.6 });
    // A board that comes up fast on the right
    const post = new Sculpt();
    post.at({ x: 17 }, () => post.box(11.5, 7, 0.5, "#7d8e90", "#6b7a7c", "#66747a", true));
    const board = it.add(post.mesh(plain)), says = it.add(word("60%", 12));
    says.position.set(17, 3.5, 0);
    movers.push([149, 152.2, (b) => {
      const p = pointAt(level, b + FIRST), z = it.road.into(p.x, p.z)[1] - glide([[149, 150], [149.75, 66], [150.25, 36], [151, 9], [151.5, -6], [152, -24]], b);
      board.position.z = z;
      says.position.z = z + 0.3;
      board.scale.y = says.scale.y = risen(b, 149);
      says.position.y = 3.5 * says.scale.y;
    }, [board, says]]);
    rush(it, 153, 160, (b) => 34 - (b - 155.8) * 11 + 130 * (Math.max(0, 155 - b) / 2) ** 2, (q) => q.at({ x: 27, s: 1.3 }, () => c.car(q, "formula", "#26343a", "#a82428")));
    // A second piece of track, coming in from the right and curling away
    rush(it, 144, 160, () => 0, (q) => {
      const pts = Array.from({ length: 70 }, (_, i) => {
        const t = i / 69, at = [[70, 6], [44, 20], [28, 40], [22, 66], [24, 100], [40, 134], [84, 156], [150, 160]];
        const k = Math.min(at.length - 2, Math.floor(t * (at.length - 1))), f = smooth(t * (at.length - 1) - k) * 0.4 + (t * (at.length - 1) - k) * 0.6;
        return [at[k][0] + (at[k + 1][0] - at[k][0]) * f, -(at[k][1] + (at[k + 1][1] - at[k][1]) * f)];
      });
      const edge = (i, o) => {
        const [a, b2] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]], l = Math.hypot(b2[0] - a[0], b2[1] - a[1]);
        return [pts[i][0] - ((b2[1] - a[1]) / l) * o, pts[i][1] + ((b2[0] - a[0]) / l) * o];
      };
      const strip = (i, o, O, y, colour) => {
        const [a, b2, d, e] = [edge(i, o), edge(i + 1, o), edge(i + 1, O), edge(i, O)];
        q.quad([a[0], y, a[1]], [b2[0], y, b2[1]], [d[0], y, d[1]], [e[0], y, e[1]], colour);
      };
      for (let i = 0; i + 1 < pts.length; i++) {
        strip(i, -6, 6, 0.01, ROAD);
        for (const k of [-1, 1]) strip(i, k * 6, k * 7.2, 0.05, i % 2 ? "#6e2026" : "#eef4f4");
      }
    });
    // The stand on the horizon
    const mesh = new Mesh((() => {
      const q = new Sculpt();
      q.box(190, 15, 1, "#ffffff", undefined, undefined, true);
      q.at({ y: 21 }, () => q.box(204, 1.4, 1, "#d8d8d8", undefined, undefined, true));
      for (let i = 0; i < 17; i++) q.at({ x: -96 + i * 12, y: 15 }, () => q.box(1, 6, 1, "#d8d8d8", undefined, undefined, true));
      return q.geometry();
    })(), basic({ color: "#49cfd6", fog: false }));
    mesh.position.set(150, -1, -190);
    mesh.scale.set(2.7, 0.95, 1);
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
            const t = i / rings, r = (w / 2) * (1 - t) ** 0.55 * pick(0.88, 1.08) + (i === rings ? w * 0.06 : 0);
            return [Math.cos((j / n) * 6.283) * r, h * t * pick(0.96, 1.04), Math.sin((j / n) * 6.283) * r];
          }));
        }
        for (let i = 0; i < rings; i++) for (let j = 0; j < n; j++) q.quad(at[i][j], at[i][(j + 1) % n], at[i + 1][(j + 1) % n], at[i + 1][j], shade(i < 2 ? low : colour, pick(0.9, 1.08)));
        for (let j = 1; j < n - 1; j++) q.tri(at[rings][0], at[rings][j], at[rings][j + 1], colour);
        for (const t of [0.26, 0.46, 0.74]) {
          const r = (w / 2) * (1 - t) ** 0.55 * 1.0;
          for (let j = 0; j < 64; j++) {
            const p = (k, up) => [Math.cos((k / 64) * 6.283) * r, h * t + up + k * 0.05, Math.sin((k / 64) * 6.283) * r];
            q.quad(p(j, 0), p(j + 1, 0), p(j + 1.4, 1.7), p(j + 0.4, 1.7), j % 2 ? "#9fb9bb" : "#4c5a5e");
          }
        }
      });
    };
    peak(-14, -112, 112, 96, "#57d694", "#3fb48a");
    peak(34, -160, 90, 74, "#4ccf9a", "#3aa58c");
    peak(78, -170, 74, 78, "#4cc6a4", "#36949a");
    peak(118, -150, 84, 88, "#3f9fa4", "#317f8c");
    peak(158, -130, 70, 58, "#2f7f88", "#2a6c78");
    peak(20, -96, 46, 24, "#2f7f7c", "#2a6c70");
    const mesh = q.mesh(keep(painted({ side: BOTH, fog: false, emissive: "#125f66" })), false);
    mesh.frustumCulled = false;
    it.far.add(mesh);
  });

  /* 176 to 192: white desert */

  scene(7, 192, (it) => {
    const { s } = it, LOW = "#b7d8b9";
    trench(it, "#2f6a70", 0.55);
    paint(it, "70%", 177.2, 6.5, 9);
    for (let q = 172; q < 200; q += 3) {
      const k = rand() < 0.5 ? -1 : 1;
      crack(it, q, k * 1.4, [[k * pick(2, 4), -pick(1, 2)], [k * pick(2, 4), pick(1, 3)], [k * pick(4, 8), pick(-1, 0)]], "#3a7378", 0.14);
    }
    // Banks in layers
    for (const q of it.of("sand")) {
      const poly = q.poly.map(([x, z]) => it.road.into(x, z));
      s.prism(poly, -0.2, 1 + q.layer * 2.6, { cap: "#fbffe8", high: "#d9efd0", low: LOW, grow: 0.96 });
    }
    // Palms, feather flags in pairs and a chequered arch go by
    for (const [b, k] of [[180.2, 1], [181.95, 1], [182.95, -1], [184.45, -1], [186.45, 1], [188.2, 1], [188.95, -1], [190.45, -1]]) {
      rush(it, b - 5, b + 0.5, (now) => glide(PALMS, now - b), (q) => {
        for (let i = 0; i < 3; i++) q.at({ x: k * (17 + i * 2.6), y: 1.2, z: -i * 4, s: 1.35, ry: i * 2 }, () => c.palm(q, rand, 8 + i));
      });
    }
    [185.6, 187.3, 190.1, 190.8, 191.5, 191.9, 192.2].forEach((b, i) => {
      rush(it, b - 4, b + 0.3, (now) => glide(FLAGS, now - b), (q, hop) => {
        for (const k of [-1, 1]) hop.at({ x: k * 9.5 }, () => c.flag(hop, 10.5, i % 2 ? "#3f9fe0" : "#4ee08a"));
      });
    });
    rush(it, 188.5, 192, (now) => glide([[188.5, 190], [190, 104], [191.5, 34], [192, 12]], now), (q) => {
      const n = 26;
      for (let i = 0; i <= n; i++) for (let j = 0; j < 2; j++) {
        const t = (i / n) * Math.PI, w = 9.4 + j * 1.2, low = i < 6 || i > n - 6;
        q.at({ x: Math.cos(t) * w, y: Math.sin(t) * w, rz: t }, () => q.box(1.25, 1.25, 1.2, (i + j) % 2 ? (low ? "#eef7f2" : "#d5d84a") : (low ? "#23434a" : "#4d8f74")));
      }
    });
  });

  /* 192 to the end: the race itself */

  scene(8, 400, (it) => {
    const { s } = it, end = 284;
    it.strip(-11.5, 11.5, -0.02, "#5b7f83", 180, end);
    roadside(it, "80%", 204.4);
    roadside(it, "90%", 230.2);
    for (const x of [-11.5, 11.5]) kerbs(it, x, ["#ea3238", "#f0f8f8"], { a: 180, b: end, each: 2.3, wide: 2.1 });
    // `ahead` counts from the line, as seen while the set holds still.
    const kit = (q, hop, swell) => {
      const at = (ahead, x, fn, { k = 1.7, ry = 0, flip = false, y = 0 } = {}) => q.at({ x, y, z: -ahead, ry, sx: flip ? -k : k, sy: k, sz: k }, () => fn(q));
      const hops = (ahead, x, fn, k, ry = 0) => hop.at({ x, z: -ahead, s: k, ry }, fn);
      return {
        at,
        // A pit building that swells to the music
        pit: (ahead, x, long, o) => swell.at({ x, z: -ahead, s: 1.7, sx: x < 0 ? -1.7 : 1.7 }, () => c.pits(swell, long, o)),
        left: (ahead, x, fn, o) => at(ahead, -x, fn, { ...o, flip: true }),
        rock: (ahead, x) => q.at({ x, y: 2.4, z: -ahead }, () => q.rock(rand, pick(6, 8), pick(9, 11), 7, "#2d5058", { low: "#223e46" })),
        horn: (ahead, x) => hops(ahead, x, () => c.horns(hop, 12), 1.25, x > 0 ? -0.3 : 0.3),
        purple: (ahead, x) => hops(ahead, x, () => c.flag(hop, 15, "#5a2a86", true), 1.7),
        blue: (ahead, x) => hops(ahead, x, () => c.flag(hop, 15, "#1f62b4"), 1.7),
        // Four vaulted stands round the outside of a bend
        vaults: (ahead) => [[-24, 0], [2, 13], [28, 27], [56, 42]].forEach(([x, z], i) => at(ahead + z, x - 4, () => c.vault(q, rand), { ry: 2.55 - i * 0.1, k: 2 })),
      };
    };
    phrase(it, 192, 200, (q, hop, swell) => {
      const { at, left, rock, horn, purple } = kit(q, hop, swell);
      left(28, 19, () => c.stand(q, rand, 34, { rows: 9 }));
      left(92, 19, () => c.stand(q, rand, 20, { rows: 9 }));
      at(58, 54, () => c.barn(q, 27, 8, 22, "#54858a", "#2f8f94"));
      purple(52, -44);
      at(80, -40, () => c.flag(q, 12, "#c42a44"));
      horn(44, 21);
      horn(76, 21);
      for (let i = 0; i < 4; i++) rock(48 + i * 9, 24);
    });
    phrase(it, 200, 204, (q, hop, swell) => {
      const { left, rock, vaults, purple, blue } = kit(q, hop, swell);
      left(2, 18, () => c.stand(q, rand, 13, { rows: 8 }));
      vaults(52);
      purple(48, -30);
      blue(52, -8);
      for (const [z, x] of [[14, 30], [30, 32], [46, 36]]) rock(z, x);
    });
    phrase(it, 204, 212, (q, hop, swell) => {
      const { at, left, rock, horn } = kit(q, hop, swell);
      left(30, 21, () => c.pits(q, 28));
      at(26, 21, () => c.stand(q, rand, 38, { rows: 9 }));
      rock(16, -42);
      rock(20, -32);
      horn(36, 19);
      horn(60, -19);
      horn(84, 19);
    });
    phrase(it, 212, 216, (q, hop, swell) => {
      const { vaults, purple, blue } = kit(q, hop, swell);
      vaults(38);
      purple(34, -20);
      blue(38, 2);
    });
    phrase(it, 216, 224, (q, hop, swell) => {
      const { at, horn } = kit(q, hop, swell);
      for (let i = 0; i < 18; i++) at(pick(76, 104), (i % 3 ? -1 : 1) * pick(22, 62), () => c.pine(q, pick(8, 12), "#2a6a5e"), { k: 1.5 });
      for (let i = 0; i < 7; i++) q.at({ x: 24 + (i % 4) * 4, z: -(58 + (i % 3) * 5) }, () => q.box(3, 3, 3, any(["#8a2cc0", "#b43ce0", "#e6e0ee"]), undefined, undefined, true));
      horn(42, -20);
      horn(64, 22);
      at(70, 34, () => { q.pole([0, 0, 0], [0, 12, 0], 0.3, "#5e7f84"); q.at({ y: 12 }, () => q.box(6, 2.4, 1, "#3f6a70")); });
    });
    phrase(it, 224, 228, (q, hop, swell) => {
      const { at, vaults, purple, blue } = kit(q, hop, swell);
      at(16, -29, () => c.pine(q, 13, "#2a5f56"));
      vaults(42);
      blue(38, -14);
      purple(42, 10);
    });
    phrase(it, 228, 236, (q, hop, swell) => {
      const { at, pit } = kit(q, hop, swell);
      pit(28, -20, 24);
      at(104, -52, () => c.barn(q, 26, 9, 22, "#54858a", "#2f8f94"));
      pit(42, 24, 11, { wall: "#b9c0c0", red: true });
      at(110, -12, () => c.tower(q, 4));
    });
    phrase(it, 236, 240, (q, hop, swell) => {
      const { at, left } = kit(q, hop, swell);
      at(13, -39, () => c.tower(q, 6));
      left(52, 26, () => c.billboard(q));
      at(84, -22, () => c.barn(q, 20, 6, 14, "#54858a", "#2f8f94"));
      at(72, 24, () => c.canopy(q));
    });
    phrase(it, 240, 248, (q, hop, swell) => {
      const { at, left, horn } = kit(q, hop, swell);
      left(-8, 18, () => {
        c.stand(q, rand, 74, { rows: 9 });
        c.roof(q, 74, [[10.4, 7], [10, 12], [5, 14.6], [-2.5, 16]], "#6f8488", 9, [0.6, 15]);
      }, { k: 1.55 });
      at(40, 27, () => c.billboard(q));
      horn(36, 21);
    });
    phrase(it, 248, 252, (q, hop, swell) => {
      const { at, left } = kit(q, hop, swell);
      left(80, 30, () => c.canopy(q));
      at(84, -4, () => c.pits(q, 9), { ry: 1.57, k: 1.2 });
      at(60, 62, () => c.stand(q, rand, 14, { rows: 6 }));
    });
    // Full stands on both sides up to the finish
    phrase(it, 252, 400, (q, hop, swell) => {
      const { at, left } = kit(q, hop, swell);
      left(-14, 18, () => c.stand(q, rand, 100, { rows: 9 }));
      at(-14, 18, () => c.stand(q, rand, 100, { rows: 9 }));
    });
    [["#5a2a86", true], ["#1f62b4", false], ["#3aa54e", false], ["#c8a23a", false]].forEach(([colour, round], i) => {
      rush(it, 251.5, 255.95, (b) => 40 + i * 24 - Math.max(0, b - 253) * 52, (q) => {
        for (const k of [-1, 1]) q.at({ x: k * 23 }, () => c.flag(q, 24, colour, round));
      });
    });
    // Arches that shoot past overhead
    for (const b of [195.25, 198.75, 206.75, 211.25, 219.25, 222.75, 230.75, 235.25, 243.25, 246.75, 254.5]) {
      rush(it, b - 3, b + 0.35, (now) => glide(ARCH, now - b), (q) => {
        c.arch(q, 16.5, 11.6);
        for (const [z0, z1] of [[-13, -14], [-15, -19], [-20, -21]]) q.quad([-15.5, 0.012, z0], [15.5, 0.012, z0], [15.5, 0.012, z1], [-15.5, 0.012, z1], "#46656a");
      });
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
  sun.userData.beam = { colour: [1, 1, 0.95] }; // Ultra's sunbeams
  group.add(sun);

  // A white light leaves each gem taken and floats off.
  const glow = basic({ map: flare.map, blending: 2 });
  const lights = level.gems.map(() => {
    const mesh = new Mesh(new PlaneGeometry(1, 1), glow);
    mesh.frustumCulled = false;
    mesh.visible = false;
    group.add(mesh);
    return mesh;
  });
  const aside = new Vector3(), ahead = new Vector3(), home = new Vector3();
  const float = (beat, taken) => lights.forEach((mesh, i) => {
    const g = level.gems[i], t = beat - g.beat;
    mesh.visible = t > 0.3 && t < 6 && (!taken || taken.has(i));
    if (!mesh.visible) return;
    const { camera } = world;
    aside.setFromMatrixColumn(camera.matrixWorld, 0);
    ahead.setFromMatrixColumn(camera.matrixWorld, 2).negate().setY(0).normalize();
    home.copy(world.focus).addScaledVector(aside, -5 - t * 1.6 - Math.sin(t * 2.2)).addScaledVector(ahead, 3 + t * 2);
    home.y += 1.5 + t * 1.5;
    mesh.position.set(g.x, g.y + 2.6, g.z).lerp(home, smooth(clamp01(t / 0.9)));
    mesh.quaternion.copy(camera.quaternion);
    mesh.scale.setScalar(1.9 * smooth(clamp01((t - 0.3) / 0.4)) * (1 - smooth(clamp01((t - 4) / 2))));
  });

  const podium = buildPodium(world);
  group.add(podium.group);

  let seconds = 0;
  const night = (b) => DUSK.reduce((t, [a, z]) => Math.max(t, smooth(clamp01((b - a) / 0.6)) * smooth(clamp01((z + 0.6 - b) / 0.8))), 0);
  return {
    group,
    away: (beat) => away(beat - FIRST),
    // Once the line is in the pyramid, the prize giving
    after: (beat, camera) => podium.show((beat - FIRST - 258.2) * level.spb, camera, world.calm),
    update(beat, colours, dt = 0, view) {
      float(beat, view?.gemsTaken);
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

      const hop = HOPS.reduce((t, h) => {
        const d = ((((b - h + 0.2) % 8) + 8) % 8) - 0.2;
        return Math.max(t, d < 0 ? smooth(1 + d / 0.2) : 1 - smooth(clamp01(d / 0.3)));
      }, 0);
      beats.uHop.value = world.calm ? 0 : hop * 2.4;
      beats.uSwell.value = world.calm ? 0 : 0.36 * Math.max(0, ...SWELLS.map((h) => 1 - smooth(clamp01(Math.abs(b - h) / 0.2))));

      const s = SUNS.find(([f, t]) => b >= f && b < t);
      sun.visible = Boolean(s);
      if (s) {
        const dark = b > 192 ? night(b) : 0;
        const turn = Math.atan2(now.way.x, now.way.z) - ((s[2] + (b >= 63 && b < 95 ? 180 : 0)) * Math.PI) / 180;
        const up = (s[3] * Math.PI) / 180, { position } = world.camera;
        sun.position.set(position.x + Math.sin(turn) * Math.cos(up) * 185, position.y + Math.sin(up) * 185, position.z + Math.cos(turn) * Math.cos(up) * 185);
        sun.quaternion.copy(world.camera.quaternion);
        // It grows after a cut, shrinks before it goes, and is gone while it is dusk.
        const born = [64, 144, 176].reduce((t, a) => (b >= a && b < a + 1 ? smooth(b - a) : t), 1);
        const left = s[1] === 34.5 || s[1] === 95 ? smooth(clamp01(s[1] - b)) : 1;
        sun.scale.setScalar(Math.max(0.001, s[5] * (1 - dark) * (0.1 + 0.9 * born) * left));
        flare.color.set("#ffffff").lerp(colours.sky, dark * 0.35);
      }
    },
    dispose() {
      podium.dispose();
      owned.forEach((m) => { m.map?.dispose(); m.dispose(); });
    },
  };
}
