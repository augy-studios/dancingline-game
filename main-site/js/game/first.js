// Scenery for First Steps: a meadow in a pond at dawn. A duckling wakes as the line
// starts, shows it the gem, the crown and the jump, and walks it home to its family.

import { Group, Mesh, PlaneGeometry } from "../../vendor/three.min.js";
import { meadow, minus, off, SIDE } from "../levels/first-steps-ground.js";
import { mulberry32, pointAt } from "./level.js";
import { painted, Sculpt } from "./sculpt.js";

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ease = (t, a, b) => { const k = clamp01((t - a) / (b - a)); return k * k * (3 - 2 * k); };
// Up and down again between two moments, starting and landing softly
const arc = (t, a, b) => (t > a && t < b ? Math.sin(((t - a) / (b - a)) * Math.PI) ** 2 : 0);

const BANK = ["#9a7550", "#73563d"];
const LEAVES = [["#4fae7d", "#76c790"], ["#f4a9bd", "#ffd0da"], ["#86bf5c", "#b5d97a"]];
const CAPS = ["#e2604f", "#f0914a", "#c9608f"];
const PETALS = ["#ffffff", "#ffb3c7", "#ffd66b", "#c6b4f5", "#ff9d7a"];
const CLOSED = 1.4, OPEN = 0.22; // how far a petal stands up
const LEGS = 0.18; // how much its legs lift it
const PACE = 1.5; // times each foot steps in a beat, however fast it goes
const SMOOTH = 1.1; // beats either way over which its way is evened out
const LOOKS = [-0.88, -0.66, -0.44, -0.22, 0, 0.22, 0.44, 0.66, 0.88].map((k) => [k * SMOOTH, 0.5 + 0.5 * Math.cos(k * Math.PI)]);
const LOOKS_SUM = LOOKS.reduce((sum, [, much]) => sum + much, 0);
const WATER_WIDE = 150, WATER_CUTS = 52;

// A round soft shape
const blob = (s, rand, x, y, z, w, h, d, colour, low = colour, detail = 1) =>
  s.at({ x, y, z }, () => s.rock(rand, w, h, d, colour, { rough: 0.07, low, detail }));

// The parts of a duck, facing +x, standing on y = 0. A duckling and its mother differ in colour and size.
function duck(mat, rand, { coat, low, bill = "#f59a2e", cheek }) {
  const part = (draw, x = 0, y = 0, z = 0) => {
    const s = new Sculpt();
    draw(s);
    const m = s.mesh(mat);
    m.position.set(x, y, z);
    return m;
  };
  const group = new Group(), body = new Group();
  body.add(part((s) => {
    blob(s, rand, -0.08, 0.6, 0, 1.15, 0.85, 0.9, coat, low);
    s.pole([-0.5, 0.65, 0], [-0.82, 0.95, 0], 0.2, coat, 0.04);
  }));
  const face = (shut) => (s) => {
    blob(s, rand, 0.06, 0.28, 0, 0.72, 0.66, 0.68, coat, low);
    s.pole([0.34, 0.24, 0], [0.66, 0.2, 0], 0.15, bill, 0.07, 6);
    for (const side of [-1, 1]) {
      s.at({ x: 0.3, y: 0.38, z: side * 0.25 }, () => s.box(0.1, shut ? 0.03 : 0.13, 0.09, "#2a2430"));
      if (cheek) s.at({ x: 0.27, y: 0.22, z: side * 0.29 }, () => s.box(0.13, 0.08, 0.06, cheek));
    }
    s.pole([-0.02, 0.56, 0], [-0.14, 0.76, 0], 0.07, coat, 0.01, 4);
  };
  const head = new Group();
  const awake = part(face(false)), asleep = part(face(true));
  head.add(awake, asleep);
  head.position.set(0.34, 0.86, 0);
  const wings = [-1, 1].map((side) => {
    const w = part((s) => blob(s, rand, -0.26, -0.16, side * 0.05, 0.7, 0.44, 0.18, low, low), 0.08, 0.84, side * 0.43);
    w.userData.side = side;
    return w;
  });
  const feet = [-1, 1].map((side) => part((s) => {
    s.pole([0, 0.5, 0], [0, 0.04, 0], 0.08, bill);
    s.at({ x: 0.16, y: 0.04 }, () => s.box(0.52, 0.08, 0.36, bill));
  }, 0, 0, side * 0.32));
  body.position.y = LEGS;
  body.add(head, ...wings);
  group.add(body, ...feet);
  return { group, body, head, awake, asleep, wings, feet };
}

export function buildFirst(world) {
  const { level } = world;
  const { grass, streams, plants } = meadow(level);
  const rand = mulberry32(level.def.seed + 77);
  const pick = (a, b) => a + rand() * (b - a);
  const group = new Group();
  const mat = world.haze.add(painted()), glow = painted({ emissive: "#554a3a" });
  const still = (draw, shadow = false) => {
    const s = new Sculpt();
    draw(s);
    if (!s.pos.length) return;
    const m = s.mesh(mat, shadow);
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const copies = (draw, count, shadow = false, material = mat) => {
    const s = new Sculpt();
    draw(s);
    const m = world.instanced(s.geometry(), material, Math.max(1, count));
    m.castShadow = m.receiveShadow = shadow;
    group.add(m);
    return m;
  };
  const put = (m, i, x, y, z, ry, s) => world.place(m, i, x, y, z, s, s, s, ry);

  const sea = level.waterAt(0)?.y ?? -1.25;
  const height = (x, z) => {
    let top = -Infinity;
    for (const r of grass) if (off(r, x, z) <= 0 && r.top > top) top = r.top;
    for (const t of level.tiles) if (x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1 && t.top > top) top = t.top;
    return top;
  };

  // The grass, with earth banks down into the water
  still((s) => {
    // Cut where they overlap, so no two tops lie on each other.
    const laid = [];
    for (const r of grass) laid.push(...laid.reduce((left, d) => (d.top === r.top ? left.flatMap((p) => minus(p, d)) : left), [r]));
    for (const r of laid) {
      s.prism([[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]], sea - 0.6, r.top, { cap: "#93cf9f", high: BANK[0], low: BANK[1] });
    }
  });

  // A mark that would hang over a stream goes back onto the grass before it.
  for (const m of [...world.markSpots, ...world.crownSpots]) {
    const s = m && !m.on && streams.find((t) => off(t, m.x, m.z) < 1.5);
    if (!s) continue;
    const [axis, side] = s.dir ? ["z", "x"] : ["x", "z"];
    const move = (k, by) => [k, `${k}0`, `${k}1`].forEach((key) => { m[key] += by; });
    move(axis, s[`${axis}0`] - 2.5 - m[axis]);
    // and to the side the duckling isn't on
    const mid = (s[`${side}0`] + s[`${side}1`]) / 2;
    if ((m[side] - mid) * (s.dir ? 1 : -1) > 0) move(side, 2 * (mid - m[side]));
  }
  const clear = (x, z, r) => level.tiles.every((t) => off(t, x, z) > r) && world.signs.every((t) => off(t, x, z) > r);

  // Spots on the grass along the path, each with the beat the line passes it
  const along = (every, near, far, fn) => {
    for (const s of level.segments) {
      if (s.dir > 1) continue;
      for (let a = pick(0, every); a < s.len; a += every * pick(0.7, 1.3)) {
        const across = (rand() < 0.5 ? -1 : 1) * (s.h + pick(near, far));
        const x = s.x + (s.dir ? across : a), z = s.z + (s.dir ? a : across);
        fn(x, z, s.beat + a / level.upb);
      }
    }
  };

  // Tufts of grass
  still((s) => along(1.1, 0.3, 3.3, (x, z) => {
    const y = height(x, z);
    if (y === -Infinity || !clear(x, z, 0.2)) return;
    const colour = rand() < 0.5 ? "#6fbb83" : "#aede9c";
    for (let k = 0; k < 3; k++) {
      const a = pick(0, 6.3), dx = Math.cos(a) * 0.14, dz = Math.sin(a) * 0.14;
      s.tri([x + dx - dz * 0.4, y, z + dz + dx * 0.4], [x + dx + dz * 0.4, y, z + dz - dx * 0.4], [x + dx * 2, y + pick(0.2, 0.4), z + dz * 2], colour);
      s.tri([x + dx + dz * 0.4, y, z + dz - dx * 0.4], [x + dx - dz * 0.4, y, z + dz + dx * 0.4], [x + dx * 2, y + 0.3, z + dz * 2], colour);
    }
  }));

  // Lily pads on the water around
  still((s) => along(3.4, 4.6, 8, (x, z) => {
    if (grass.some((r) => off(r, x, z) < 0.9) || !clear(x, z, 1)) return;
    const r = pick(0.45, 0.8), a = pick(0, 6.3), y = sea + 0.14;
    for (let k = 0; k < 7; k++) {
      const p = (n) => [x + Math.cos(a + n * 0.82) * r, y, z + Math.sin(a + n * 0.82) * r];
      s.tri([x, y, z], p(k + 1), p(k), "#4f9c63", "#69b574", "#69b574");
    }
    if (rand() < 0.3) s.at({ x, y: y + 0.12, z }, () => s.shard(0.22, 0.34, "#ffd0dc", "#fff2f4"));
  }));

  // Flowers, shut until the line comes by
  const flowers = [];
  along(1.5, 0.35, 2.6, (x, z, beat) => {
    const y = height(x, z);
    if (y === -Infinity || !clear(x, z, 0.35) || plants.some((p) => Math.hypot(p.x - x, p.z - z) < 0.9)) return;
    flowers.push({ x, y, z, beat, tall: pick(0.22, 0.42), size: pick(0.85, 1.2), turn: pick(0, 6.3), colour: PETALS[Math.floor(rand() * PETALS.length)], shown: -1 });
  });
  still((s) => {
    for (const f of flowers) {
      s.pole([f.x, f.y, f.z], [f.x, f.y + f.tall, f.z], 0.035, "#4f9c63", 0.03, 3);
      s.at({ x: f.x, y: f.y + f.tall + 0.03, z: f.z }, () => s.shard(0.1 * f.size, 0.12, "#f4a62a", "#ffd23c"));
    }
  });
  // One petal, lying along +x from the middle of its flower, seen from both sides
  const petals = copies((s) => {
    const a = [0.04, 0, 0], b = [0.26, 0, 0.14], c = [0.46, 0, 0], d = [0.26, 0, -0.14];
    s.quad(a, b, c, d, "#ffffff").quad(d, c, b, a, "#e8e2e6");
  }, flowers.length * 6);
  const petal = petals.matrixWorld.clone(), lift = petals.matrixWorld.clone(), stretch = petals.matrixWorld.clone();
  const paint = world.mat.bits.color.clone();
  flowers.forEach((f, i) => {
    for (let k = 0; k < 6; k++) petals.setColorAt(i * 6 + k, paint.set(f.colour));
  });
  const bloom = (f, i, open) => {
    for (let k = 0; k < 6; k++) {
      petal.makeRotationY(f.turn + (k * Math.PI) / 3);
      petal.multiply(lift.makeRotationZ(CLOSED + (OPEN - CLOSED) * open));
      petal.multiply(stretch.makeScale(f.size * (0.6 + 0.4 * open), 1, f.size * (0.55 + 0.45 * open)));
      petal.setPosition(f.x, f.y + f.tall, f.z);
      petals.setMatrixAt(i * 6 + k, petal);
    }
  };

  // Trees and mushrooms, which grow up as the line comes by
  const kinds = [];
  for (const kind of ["tree", "mushroom"]) {
    for (let tint = 0; tint < 3; tint++) {
      const list = plants.filter((p) => p.kind === kind && p.tint === tint);
      const mesh = copies((s) => {
        const r = mulberry32(tint * 9 + 3);
        if (kind === "tree") {
          const [low, top] = LEAVES[tint];
          s.pole([0, -0.1, 0], [0, 1.6, 0], 0.24, "#8a6a52", 0.15, 6);
          blob(s, r, 0, 2.05, 0, 1.9, 1.5, 1.9, top, low, 0);
          blob(s, r, 0.5, 1.65, 0.25, 1.1, 0.9, 1.1, top, low, 0);
          blob(s, r, -0.2, 2.75, -0.15, 1.15, 1, 1.15, top, low, 0);
        } else {
          s.pole([0, -0.1, 0], [0, 0.65, 0], 0.27, "#f7ead6", 0.2, 7);
          const ring = (k, w, y) => [Math.cos((k / 9) * Math.PI * 2) * w, y, Math.sin((k / 9) * Math.PI * 2) * w];
          for (let k = 0; k < 9; k++) {
            s.quad(ring(k + 1, 0.72, 0.58), ring(k, 0.72, 0.58), ring(k, 0.45, 0.95), ring(k + 1, 0.45, 0.95), CAPS[tint]);
            s.tri(ring(k + 1, 0.45, 0.95), ring(k, 0.45, 0.95), [0, 1.08, 0], CAPS[tint]);
            s.tri(ring(k, 0.72, 0.58), ring(k + 1, 0.72, 0.58), [0, 0.6, 0], "#e9d3b8");
          }
          for (const [a, w, y] of [[0.4, 0.3, 1.02], [2.6, 0.55, 0.85], [4.5, 0.5, 0.89], [5.6, 0.2, 1.06]]) {
            s.at({ x: Math.cos(a) * w, y, z: Math.sin(a) * w }, () => s.shard(0.11, 0.09, "#fff6e8"));
          }
        }
      }, list.length, true);
      kinds.push({ mesh, list });
    }
  }

  // The duckling's way: it waits by each new thing until the line reaches it.
  const { upb, pyramid } = level;
  const d = level.def.width / 2 + SIDE;
  const spot = (u) => {
    const p = pointAt(level, Math.max(0, u));
    // Before the start it is on the first straight, behind.
    const back = Math.min(0, u) * upb, [dx, dz] = [[1, 0], [0, 1], [Math.SQRT1_2, Math.SQRT1_2]][level.segments[0].dir];
    return [p.x + d + dx * back, p.z - d + dz * back];
  };
  const sights = [
    level.gems[0] && { at: level.gems[0], kind: "gem" },
    level.lanterns[0] && { at: level.lanterns[0], kind: "crown" },
    level.pads.find((p) => !p.edge && !p.flip) && { at: level.pads.find((p) => !p.edge && !p.flip), kind: "pad" },
  ].filter(Boolean).sort((a, b) => a.at.beat - b.at.beat);
  const home = pyramid.beat - 1.5;
  // [beat, how far along the path]
  const way = [[0, -0.4], [1.2, -0.4], [3.4, 4.1], [4.6, 4.3]];
  const add = (b, u) => {
    const [b0, u0] = way.at(-1);
    if (b > b0 + 0.3 && b < home - 0.5) way.push([b, Math.max(u0, u)]);
  };
  for (const s of sights) {
    const { beat, x, z } = s.at, dir = pointAt(level, beat).dir;
    // Just short of the stream, or right beside the thing
    const short = s.kind === "pad" ? 1.3 : 0;
    s.u = beat + ((dir === 0 ? -d - short : d - short)) / upb;
    add(beat - 2.8, s.u);
    add(beat - 0.1, s.u);
    if (s.kind === "pad") add(beat + 1.4, beat + 1.9);
    else add(beat + 1.2, s.u);
    add(beat + 3, beat + 3.6);
  }
  while (way.at(-1)[0] > home - 1.5) way.pop();
  way.push([home, Math.max(way.at(-1)[1], pyramid.beat)], [level.beats + 8, Math.max(way.at(-1)[1], pyramid.beat)]);
  // A smooth curve through the points, which never goes back
  const lean = (u, v) => (u * v > 0 ? (2 * u * v) / (u + v) : 0);
  const slope = (p, q) => (p && q ? (q[1] - p[1]) / (q[0] - p[0]) : 0);
  const reached = (b) => {
    let i = way.findLastIndex((p) => p[0] <= b);
    if (i < 0) return way[0][1];
    const p = way[i], q = way[i + 1];
    if (!q) return p[1];
    const step = q[0] - p[0], t = (b - p[0]) / step, t2 = t * t, t3 = t2 * t, here = slope(p, q);
    const m0 = lean(slope(way[i - 1], p), here) * step, m1 = lean(here, slope(q, way[i + 2])) * step;
    return (2 * t3 - 3 * t2 + 1) * p[1] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * q[1] + (t3 - t2) * m1;
  };

  // Its way with the corners rounded and the rushes evened out, so it never jerks
  const evenly = (beat) => {
    let u = 0, x = 0, z = 0;
    for (const [by, much] of LOOKS) {
      const at = reached(beat + by), [sx, sz] = spot(at), k = much / LOOKS_SUM;
      u += at * k;
      x += sx * k;
      z += sz * k;
    }
    return [u, x, z];
  };

  // Home: a spot by the pyramid, on the duckling's side of the way in
  const [hx, hz] = [pyramid.x + 3.7, pyramid.z - 4.3];
  const gold = { coat: "#ffd83d", low: "#f2a922", cheek: "#ff9b7a" };
  const duckling = duck(mat, mulberry32(3), gold);
  duckling.group.scale.setScalar(1.28);
  group.add(duckling.group);
  const family = [
    { ...duck(mat, mulberry32(4), { coat: "#fffaf0", low: "#d9cdbd" }), x: hx + 1.9, z: hz - 1.7, size: 1.8 },
    { ...duck(mat, mulberry32(5), gold), x: hx + 3.4, z: hz - 2.6, size: 0.85 },
    { ...duck(mat, mulberry32(6), { coat: "#ffe88a", low: "#e6b83a", cheek: "#ff9b7a" }), x: hx - 1, z: hz - 3, size: 0.8 },
  ];
  for (const f of family) {
    f.group.scale.setScalar(f.size);
    f.group.position.set(f.x, height(f.x, f.z), f.z);
    group.add(f.group);
  }

  // The nest it wakes in
  const [nx, nz] = spot(way[0][1]);
  still((s) => {
    const r = mulberry32(12);
    for (let k = 0; k < 26; k++) {
      const a = (k / 26) * Math.PI * 2, b = a + 0.7 + r() * 0.5, w = 0.8 + r() * 0.2, y = height(nx, nz) + 0.06 + r() * 0.16;
      s.pole([nx + Math.cos(a) * w, y, nz + Math.sin(a) * w], [nx + Math.cos(b) * w, y + (r() - 0.5) * 0.12, nz + Math.sin(b) * w], 0.055, k % 2 ? "#c9a25c" : "#a9813f", 0.03, 3);
    }
  });

  // Hearts over the family when it is home
  const hearts = copies((s) => {
    const p = [[0, -0.3], [0.3, 0.05], [0.24, 0.24], [0.1, 0.26], [0, 0.14], [-0.1, 0.26], [-0.24, 0.24], [-0.3, 0.05]];
    for (let k = 1; k < p.length - 1; k++) {
      const at = ([x, y]) => [x * 0.7, y, -x * 0.7];
      s.tri(at(p[0]), at(p[k]), at(p[k + 1]), "#ff6f91");
      s.tri(at(p[0]), at(p[k + 1]), at(p[k]), "#ff6f91");
    }
  }, 9, false, glow);

  // The pond, on a coarser mesh than the sea's
  const pond = new Mesh(new PlaneGeometry(WATER_WIDE, WATER_WIDE, WATER_CUTS, WATER_CUTS).rotateX(-Math.PI / 2), world.water.mesh.material);
  pond.frustumCulled = false;
  group.add(pond);

  let yaw = null, seconds = 0, push = [0, 0], ground = null;
  const turnTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
  // Which way to turn to look from one spot to another; a duck faces +x.
  const facing = (x, z, tx, tz) => Math.atan2(-(tz - z), tx - x);

  function walk(beat, dt, player) {
    const calm = world.calm;
    let [u, x, z] = evenly(beat);
    const [soon, sx, sz] = evenly(beat + 0.25), [before] = evenly(beat - 0.25);
    const going = clamp01((soon - before) / 0.5);
    // The last few steps lead off the path's line to the family.
    const near = ease(u, pyramid.beat - 3.5, pyramid.beat);
    x += (hx - x) * near;
    z += (hz - z) * near;
    // Off the path the line may come by; it steps aside.
    const dx = x - (player?.x ?? 1e9), dz = z - (player?.z ?? 1e9), far = Math.hypot(dx, dz);
    const aside = far < 2 ? (2 - far) / Math.max(0.2, far) : 0;
    const k = 1 - Math.exp(-6 * dt);
    push[0] += (dx * aside - push[0] || 0) * k;
    push[1] += (dz * aside - push[1] || 0) * k;
    x += push[0];
    z += push[1];

    let y = height(x, z);
    if (y === -Infinity) y = grass[0]?.top ?? 0;
    ground = ground === null ? y : ground + (y - ground) * (1 - Math.exp(-9 * dt));
    y = ground;
    // Trots along in time with the music, and leaps the stream
    const phase = (((beat * PACE) % 1) + 1) % 1;
    let hop = 0;
    let leap = 0;
    for (const s of streams) {
      const [at, a, b] = s.dir === 0 ? [x, s.x0, s.x1] : [z, s.z0, s.z1];
      if (off(s, x, z) < 2.7) leap = Math.max(leap, arc(at, a - 2.6, b + 2.6));
    }
    hop = leap * 1.9;
    // A happy jump when the line takes the thing it showed
    for (const s of sights) if (s.kind !== "pad" && !calm) hop += 0.6 * arc(beat, s.at.beat - 0.3, s.at.beat + 1.3);

    const wake = ease(beat, 0.2, 1.1);
    const arrived = ease(beat, home - 0.4, home + 0.4);
    if (!calm && arrived > 0) hop += 0.2 * arc((beat - home) % 2, 0, 2) * arrived;

    // Faces where it is going, or what it is showing
    const [tx, tz] = [sx, sz];
    let look = facing(x, z, hx + (tx - hx) * (1 - near) + 0.001, hz + (tz - hz) * (1 - near));
    const shown = sights.find((s) => beat > s.at.beat - 3.2 && beat < s.at.beat + 1.4);
    // How much it is showing it off, eased in and out
    const showing = shown ? ease(beat, shown.at.beat - 3.2, shown.at.beat - 2.6) * (1 - ease(beat, shown.at.beat + 0.8, shown.at.beat + 1.4)) : 0;
    if (shown) look = turnTo(look, facing(x, z, shown.at.x, shown.at.z), 1 - going);
    if (beat >= home - 0.5) look = turnTo(look, facing(x, z, family[0].x, family[0].z), arrived);
    if (beat < 1) look = -2.2;
    yaw = yaw === null ? look : turnTo(yaw, look, 1 - Math.exp(-5 * dt));

    const { group: g, body, head, wings, feet, awake, asleep } = duckling;
    g.position.set(x, y + hop, z);
    g.rotation.y = yaw;
    const breathe = calm ? 0 : Math.sin(seconds * 2.4) * (1 - wake);
    body.position.y = LEGS * wake - 0.26 * (1 - wake);
    body.scale.set(1, 1 + 0.05 * breathe, 1);
    head.position.set(0.34 - 0.06 * (1 - wake), 0.86 - 0.3 * (1 - wake), 0);
    // Nods slowly while it waits, to say "look here"
    const still = wake * (1 - going) * (1 - arrived);
    head.rotation.z = -0.5 * (1 - wake) - (calm ? 0 : 0.2 * showing * still * (0.5 - 0.5 * Math.cos(beat * Math.PI)));
    awake.visible = wake > 0.5;
    asleep.visible = !awake.visible;
    const stretched = arc(beat, 0.7, 1.9);
    const flap = calm ? 0 : Math.max(stretched, clamp01(hop * 1.4), still * 0.3 * showing, arrived * 0.5);
    const beatWing = 0.5 - 0.5 * Math.cos(beat * Math.PI);
    for (const w of wings) w.rotation.x = -w.userData.side * flap * (0.25 + 0.95 * beatWing);
    // Each foot is planted and pushed back, then lifted and swung ahead. In the air they paddle.
    const run = calm ? 0 : going * (1 - clamp01(hop * 5)), fly = calm ? 0 : clamp01(hop * 3);
    feet.forEach((f, i) => {
      const k = (phase + i * 0.5) % 1, planted = k < 0.45;
      const swing = planted ? 1 - (k / 0.45) * 2 : -Math.cos(((k - 0.45) / 0.55) * Math.PI);
      const lift = planted ? 0 : Math.sin(((k - 0.45) / 0.55) * Math.PI);
      const paddle = Math.sin(seconds * 9 + i * Math.PI);
      // The feet come out from under it as it wakes.
      f.visible = wake > 0;
      f.scale.setScalar(Math.max(wake, 0.001));
      f.position.x = run * swing * 0.36 + fly * (-0.28 + 0.16 * paddle);
      f.position.y = run * lift * 0.2 + fly * 0.06;
      f.rotation.z = run * (lift * -0.9 + (planted ? 0 : 0.35 * swing)) + fly * (-0.8 + 0.5 * paddle);
    });
    // Sways only a little from foot to foot, leaning into the run; the head stays still
    const side = Math.sin((phase + 0.02) * Math.PI * 2);
    body.rotation.x = run * 0.05 * side;
    body.rotation.z = run * -0.12 + fly * 0.18;
    body.position.y += run * 0.03 * (0.5 - 0.5 * Math.cos(phase * Math.PI * 4));
    body.position.z = run * 0.02 * side;
    head.rotation.x = -body.rotation.x;

    family.forEach((f, i) => {
      const jump = calm ? 0 : 0.2 * arc((beat - home - i * 0.5) % 2, 0, 2) * arrived;
      f.group.position.y = height(f.x, f.z) + jump;
      f.group.rotation.y = facing(f.x, f.z, x, z);
      f.head.rotation.z = calm ? 0 : 0.1 * Math.sin(beat * Math.PI + i * 2);
      f.awake.visible = true;
      f.asleep.visible = false;
      for (const w of f.wings) w.rotation.x = -w.userData.side * (calm ? 0 : arrived * (0.2 + 0.7 * beatWing));
    });

    for (let i = 0; i < 9; i++) {
      const t = (beat - home - i * 0.45) / 3;
      const s = t > 0 && t < 1 && !calm ? ease(t, 0, 0.2) * (1 - ease(t, 0.7, 1)) : 0;
      put(hearts, i, hx + 0.4 + Math.sin(i * 2.4) * 1.6, 1.6 + t * 3, hz - 0.2 + Math.cos(i * 2.4) * 1.6, 0, s * 1.1);
    }
    hearts.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    update(beat, colours, dt = 0, view) {
      if (!world.calm) seconds += dt;
      walk(beat, dt, view?.player);
      let changed = false;
      flowers.forEach((f, i) => {
        const open = ease(beat, f.beat - 1.2, f.beat + 0.8);
        if (Math.abs(open - f.shown) < 0.002) return;
        bloom(f, i, open);
        f.shown = open;
        changed = true;
      });
      if (changed) petals.instanceMatrix.needsUpdate = true;
      for (const { mesh, list } of kinds) {
        list.forEach((p, i) => {
          // A sprout, then up to full size before the line is level with it
          const grow = 0.12 + 0.88 * ease(beat, p.beat - 2.4, p.beat - 0.4);
          put(mesh, i, p.x, p.y, p.z, p.turn, p.size * grow);
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    water(water) {
      pond.visible = water.mesh.visible;
      water.mesh.visible = false;
      const step = WATER_WIDE / WATER_CUTS, at = water.mesh.position;
      pond.position.set(Math.round(at.x / step) * step, at.y, Math.round(at.z / step) * step);
    },
    dispose() {
      mat.dispose();
      glow.dispose();
    },
  };
}
