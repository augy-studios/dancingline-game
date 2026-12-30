// The quiet opening: out on the dark sea before dawn, boats with lit lamps coming home,
// a lighthouse, sleeping gulls, and the sun coming up as the drums come in.

import { Group } from "../../../vendor/three.min.js";
import { shade } from "../sculpt.js";
import { around } from "../ground.js";
import { clamp01, ease, R, set } from "./kit.js";

const WATER = -1.5, FIRST = -32;
const STONE = ["#9c7a80", "#a6828a", "#927078"];

// A group that rides with the camera, for things in the sky
export function skyLayer(kit, from, to) {
  const layer = new Group(), camera = kit.world.camera;
  layer.updateMatrixWorld = function () {
    this.position.copy(camera.position);
    this.quaternion.copy(camera.quaternion);
    Group.prototype.updateMatrixWorld.call(this, true);
  };
  kit.add(from, to, layer);
  // Puts something at a spot on the screen (-1 to 1 each way), `d` away
  const place = (u, v, d, out) => {
    const tall = Math.tan((camera.fov * Math.PI) / 360);
    return out.set(u * tall * camera.aspect * d, v * tall * d, -d);
  };
  return { layer, place, camera };
}

// Things in the sky show over the sea, where the haze has all but hidden it, and behind everything else.
// The water is drawn first, then these, then the scenery over them. With the simple water of low
// graphics they come last instead, and the depth of the scenery hides them.
const AWAY = 200;
function behind(world, mats) {
  const { water } = world;
  water.first(true);
  for (const m of mats) m.transparent = m.depthTest = water.simple;
}

// A soft glow, flat on the ground or facing +z. Black at the rim, so it fades when added.
export function glow(s, r, colour, flat = true, sides = 12) {
  const at = (i, k) => {
    const a = (i / sides) * 6.283, x = Math.cos(a) * r * k, y = Math.sin(a) * r * k;
    return flat ? [x, 0, -y] : [x, y, 0];
  };
  for (let i = 0; i < sides; i++) s.tri([0, 0, 0], at(i, 1), at(i + 1, 1), colour, "#000000", "#000000");
}

export function sea(kit) {
  const { world, level, rand, pick, part, loose, move, many, model, shower, twin, tiles, flat } = kit;
  const { spot, beside } = around(level, 0, -Infinity);
  const light = (o) => kit.basic({ vertexColors: true, transparent: true, blending: 2, depthWrite: false, ...o });
  const UNTIL = 14;
  // Time that stands still for reduced motion
  const gone = (b) => (world.calm ? 0 : Math.max(0, b - FIRST));

  // Whether something would stand between the camera and the line, or on the path
  const clear = (x, z, r) => level.tiles.every((t) => t.beat > 16 || x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r);
  const hides = (x, z, wide, top, from, to) => {
    for (let b = Math.max(level.start, from); b < to; b += 0.5) {
      const p = spot(b), r = world.rig(b), tall = top - p.y;
      if (tall < 0.2) continue;
      const yaw = (r.yaw * Math.PI) / 180, pitch = (r.pitch * Math.PI) / 180;
      const cx = -Math.sin(yaw) * Math.cos(pitch) * r.dist, cz = -Math.cos(yaw) * Math.cos(pitch) * r.dist;
      for (let k = 0.04; k < 1.05; k += 0.06) {
        if (Math.sin(pitch) * r.dist * k < tall && Math.hypot(p.x + cx * k - x, p.z + cz * k - z) < wide + 1) return true;
      }
    }
    return false;
  };

  // The same piers as the harbour's, further out
  part(-99, UNTIL, (s) => {
    for (const t of tiles(-40, -9)) {
      const w = t.x1 - t.x0, d = t.z1 - t.z0, x = (t.x0 + t.x1) / 2, z = (t.z0 + t.z1) / 2;
      s.live(twin(t), () => {
        const stone = STONE[Math.floor(rand() * 3)];
        s.at({ x, z, y: WATER - 1.6 }, () => s.box(w - 0.08, t.top - 0.5 - WATER + 1.6, d - 0.08, stone, stone, "#4c5f6e", true));
        s.at({ x, z, y: t.top - 0.78 }, () => s.box(w + 0.12, 0.26, d + 0.12, "#e8cbb4", "#d9b5a0", "#d9b5a0", true));
        for (const [a, b] of [[t.x0, t.z0], [t.x1, t.z0], [t.x0, t.z1], [t.x1, t.z1]]) s.pole([a, WATER - 1, b], [a, t.top - 0.62, b], 0.17, "#6a4a48", 0.17, 5);
      });
    }
  });

  // Water thrown up as they surface
  const surfacing = tiles(-24, -1).map((t) => {
    const r = level.def.rise?.find((q) => t.beat >= q.from && t.beat < q.to);
    return r && { at: t.beat - r.ahead + r.over * 0.3, x: (t.x0 + t.x1) / 2, z: (t.z0 + t.z1) / 2, w: t.x1 - t.x0, d: t.z1 - t.z0 };
  }).filter(Boolean);
  shower(-99, UNTIL, {
    events: surfacing, n: 12, life: 2.4, live: 5, mat: kit.basic({ color: "#9fbede" }),
    draw: (s) => s.rock(() => 0.25, 1, 1, 1, "#ffffff", { detail: 0 }),
    put(ev, j, t, o) {
      const side = j % 4, u = ((j * 0.618) % 1) - 0.5;
      const edge = side < 2 ? [u * ev.w, (side ? 1 : -1) * ev.d / 2] : [(side === 2 ? 1 : -1) * ev.w / 2, u * ev.d];
      const out = 1 + t * 0.35, up = 3 + (j % 5) * 0.6;
      o.x = ev.x + edge[0] * out;
      o.z = ev.z + edge[1] * out;
      o.y = WATER + up * t * 0.6 - t * t * 0.9;
      o.sx = o.sz = 0.24 * clamp01(1 - t / 2.4);
      o.sy = o.sx * 2.2;
    },
  });

  // Fishing boats coming home, a lamp at each masthead and its light on the water
  const fleet = [];
  [[-28, 1, 6.6, "fisher"], [-26, -1, 8, "row"], [-22.5, 1, 9, "sail"], [-19.5, -1, 6.8, "fisher"], [-16, 1, 6.4, "row"],
    [-14, -1, 9.5, "tug"], [-10.5, 1, 8.4, "fisher"], [-9.5, -1, 7.4, "sail"], [-30, -1, 11, "tug"], [-21, 1, 14, "fisher"]].forEach(([b, side, far, name], i) => {
    let across = far, p = beside(b, side * across);
    const open = (x) => [0, 2.5, 5].every((a) => { const q = beside(b, side * x, a); return clear(q.x, q.z, 1.8); });
    while (!open(across) && across < 20) across += 0.8;
    p = beside(b, side * across);
    const tall = name === "sail" ? 4.6 : 2.6;
    if (hides(p.x, p.z, 1.4, tall, b - 8, b + 8)) return;
    const boat = model(-99, UNTIL, name, p.x, WATER - 0.25, p.z, Math.PI / 4 + pick(-0.15, 0.15), name === "row" ? 1.05 : 1.3);
    fleet.push({ boat, x: p.x, z: p.z, lamp: name === "row" ? 1.3 : tall, speed: 0.1 + (i % 3) * 0.04, k: rand() * 6 });
  });
  const lamps = many(-99, UNTIL, (s) => s.rock(() => 0, 0.42, 0.52, 0.42, "#ffffff", { detail: 0 }), fleet.length, { mat: kit.basic({ color: "#ffd27a" }) });
  const posts = many(-99, UNTIL, (s) => s.pole([0, -1.6, 0], [0, -0.2, 0], 0.05, "#4a3a4e", 0.04, 4), fleet.length);
  const pools = many(-99, UNTIL, (s) => glow(s, 1, "#ffc466"), fleet.length * 2, { mat: light({ opacity: 0.75 }) });
  const wakes = many(-99, UNTIL, (s) => s.quad([-0.5, 0, -0.5], [-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], "#ffffff"), fleet.length * 8, { mat: kit.basic({ color: "#8fb0d8", transparent: true, opacity: 0.35, depthWrite: false }) });
  move(-99, UNTIL, (b, t) => {
    // The lamps are put out, smoothly, once the day is here
    const lit = 1 - ease(b, 4, 12);
    fleet.forEach((f, i) => {
      const run = gone(b) * f.speed * R, x = f.x + run, z = f.z + run, bob = Math.sin(t * 1.3 + f.k) * 0.07;
      f.boat.position.set(x, WATER - 0.25 + bob, z);
      f.boat.rotation.z = Math.sin(t * 1.1 + f.k) * 0.04;
      set(lamps, i, x, WATER + f.lamp + bob, z, 0, lit);
      set(posts, i, x, WATER + f.lamp + bob, z);
      set(pools, i * 2, x, WATER + 0.14, z, 0, 2.2 * lit);
      // The lamp's long reflection, towards the camera
      set(pools, i * 2 + 1, x - 2.4, WATER + 0.13, z - 2.4, -Math.PI / 4, 0.55 * lit * (1 + Math.sin(t * 2 + f.k) * 0.1), 1, 2.6 * lit);
      for (let j = 0; j < 8; j++) {
        const back = 1.6 + Math.floor(j / 2) * 0.8, out = (j % 2 ? 1 : -1) * (0.35 + Math.floor(j / 2) * 0.22);
        set(wakes, i * 8 + j, x - back * R + out * R, WATER + 0.1, z - back * R - out * R, Math.PI / 4, 0.16, 1, 0.9 - Math.floor(j / 2) * 0.18);
      }
    });
    for (const m of [lamps, posts, pools, wakes]) m.instanceMatrix.needsUpdate = true;
  });

  // Buoys with little lights, some with a gull asleep on top
  const buoys = [];
  [[-29, 1], [-25, -1], [-20.5, 1], [-17.5, -1], [-13, 1], [-7.5, -1], [-4, 1]].forEach(([b, side], i) => {
    let far = 4.6, p = beside(b, side * far);
    while (!clear(p.x, p.z, 0.8) && far < 12) p = beside(b, side * (far += 0.6));
    buoys.push({ x: p.x, z: p.z, b, side, gull: i % 3 !== 2, wake: -8 + i * 0.9, k: i * 1.7 });
  });
  part(-99, UNTIL, (s) => {
    for (const q of buoys) {
      s.pole([q.x, WATER - 0.6, q.z], [q.x, WATER + 0.6, q.z], 0.62, "#c9504a", 0.46, 9);
      s.pole([q.x, WATER + 0.6, q.z], [q.x, WATER + 0.76, q.z], 0.5, "#f2e2d0", 0.5, 9);
      s.pole([q.x + 0.36, WATER + 0.7, q.z - 0.36], [q.x + 0.36, WATER + 1.45, q.z - 0.36], 0.05, "#4a3a4e", 0.05, 4);
    }
  }, { shadow: false });
  const buoyLamps = many(-99, UNTIL, (s) => s.rock(() => 0, 0.28, 0.3, 0.28, "#ffffff", { detail: 0 }), buoys.length, { mat: kit.basic({ color: "#9dffd8" }) });
  const buoyPools = many(-99, UNTIL, (s) => glow(s, 1, "#4fd9b4"), buoys.length, { mat: light({ opacity: 0.6 }) });
  const sleepers = buoys.filter((q) => q.gull);
  const bodies = many(-99, UNTIL, (s) => {
    s.rock(() => 0.1, 0.8, 0.42, 0.46, "#f4f4fa", { low: "#c8ccdc", detail: 0 });
    s.tri([-0.3, 0.06, 0.1], [-0.68, 0.1, 0], [-0.3, 0.06, -0.1], "#6a6a80").tri([-0.3, 0.06, -0.1], [-0.68, 0.1, 0], [-0.3, 0.06, 0.1], "#6a6a80");
  }, sleepers.length, { mat: flat });
  const heads = many(-99, UNTIL, (s) => {
    s.rock(() => 0, 0.28, 0.28, 0.28, "#ffffff", { detail: 0 });
    s.pole([0.1, -0.02, 0], [0.34, -0.06, 0], 0.05, "#f2a93a", 0.01, 4);
  }, sleepers.length, { mat: flat });
  const wings = many(-99, UNTIL, (s) => {
    s.tri([-0.24, 0, 0], [0.22, 0, 0], [-0.1, 0, 0.9], "#e8e8f2").tri([-0.1, 0, 0.9], [0.22, 0, 0], [-0.24, 0, 0], "#c4c8da");
  }, sleepers.length * 2, { mat: flat });
  move(-99, UNTIL, (b, t) => {
    buoys.forEach((q, i) => {
      const bob = Math.sin(t * 1.5 + q.k) * 0.05;
      // A slow glow, once a bar
      const k = 0.85 + (world.calm ? 0 : Math.sin((b / 4 + i * 0.3) * 6.283) * 0.15);
      set(buoyLamps, i, q.x + 0.36, WATER + 1.55 + bob, q.z - 0.36, 0, k * (1 - ease(b, 4, 12)));
      set(buoyPools, i, q.x, WATER + 0.12, q.z, 0, 2 * k * (1 - ease(b, -2, 8)));
    });
    sleepers.forEach((q, i) => {
      const u = world.calm ? 0 : b - q.wake;
      // Head up, a stretch, then away over two beats and on
      const up = ease(u, 0, 1), open = ease(u, 0.6, 1.6), fly = Math.max(0, u - 1.8);
      const way = 0.6 + (i % 2) * 0.5;
      const x = q.x + fly * way * R + fly * fly * 0.05, z = q.z + fly * way * R - (q.side * fly * 0.3);
      const y = WATER + 0.98 + Math.min(7, fly * fly * 0.35 + fly * 0.2) + (fly ? 0 : Math.sin(t * 1.1 + q.k) * 0.015);
      const ry = -Math.PI / 4 + (1 - ease(fly, 0, 1)) * q.side * 0.9;
      const hx = Math.cos(ry), hz = -Math.sin(ry);
      set(bodies, i, x, y + 0.08, z, ry, u > 16 ? 0 : 1.75);
      set(heads, i, x + hx * (0.15 + up * 0.45), y + 0.26 + up * 0.34, z + hz * (0.15 + up * 0.45), ry + (1 - up) * 2.6, u > 16 ? 0 : 1.65);
      const flap = fly ? Math.sin(fly * 4.2) * 0.65 : -open * 0.9;
      const span = u > 16 ? 0 : 0.35 + open * 1.25;
      set(wings, i * 2, x, y + 0.1, z, ry, 1, 1, span, -flap);
      set(wings, i * 2 + 1, x, y + 0.1, z, ry, 1, 1, -span, flap);
    });
    for (const m of [buoyLamps, buoyPools, bodies, heads, wings]) m.instanceMatrix.needsUpdate = true;
  });

  // A lighthouse on its rock, its beam going round once in sixteen beats
  {
    let far = 9, p = beside(-17, far);
    for (const [b, a] of [[-17, 9], [-17, -9], [-13, 10], [-13, -10], [-19, 12], [-19, -12], [-15, 15]]) {
      p = beside(b, a);
      far = a;
      if (clear(p.x, p.z, 4) && !hides(p.x, p.z, 2.4, 8, b - 10, b + 8)) break;
    }
    part(-99, UNTIL, (s) => {
      s.at({ x: p.x, z: p.z, y: WATER }, () => s.rock(rand, 5.6, 1.8, 5, "#6d5a7c", { low: "#38415c" }));
      for (let i = 0; i < 4; i++) s.pole([p.x, WATER + 0.4 + i * 1.4, p.z], [p.x, WATER + 1.8 + i * 1.4, p.z], 0.95 - i * 0.11, i % 2 ? "#c2484a" : "#f0e2e0", 0.84 - i * 0.11, 10);
      s.pole([p.x, 4.5, p.z], [p.x, 4.7, p.z], 0.82, "#3d3a52", 0.82, 10);
      s.pole([p.x, 5.6, p.z], [p.x, 6.5, p.z], 0.78, "#8a3f4c", 0.05, 10);
    });
    const lamp = loose(-99, UNTIL, p.x, 5.15, p.z, (s) => s.pole([0, -0.45, 0], [0, 0.45, 0], 0.46, "#ffffff", 0.46, 8), { shadow: false, mat: kit.basic({ color: "#ffe6a0" }) });
    lamp.userData.beam = { colour: [1, 0.85, 0.5], strength: 0.6 };
    const beam = loose(-99, UNTIL, p.x, 5.15, p.z, (s) => {
      for (const [a, c] of [[0.9, 0], [0, 0.9]]) s.quad([0, c / 4, a / 4], [13, c, a], [13, -c, -a], [0, -c / 4, -a / 4], "#8a7a50", "#000000");
    }, { shadow: false, mat: light({ opacity: 0.8, side: 2 }) });
    const around8 = loose(-99, UNTIL, p.x, WATER + 0.2, p.z, (s) => glow(s, 5, "#6a5a38"), { shadow: false, mat: light({}) });
    move(-99, UNTIL, (b) => {
      beam.rotation.y = world.calm ? 2.4 : (b / 16) * Math.PI * 2;
      beam.material.opacity = 0.8 * (1 - ease(b, -4, 6));
      around8.material.opacity = 1 - ease(b, -6, 4);
    });
  }

  // Mist lying on the water, drifting, gone by the time the sun is up
  const wisps = Array.from({ length: 34 }, () => {
    const b = pick(-32, 4), side = rand() < 0.5 ? -1 : 1, p = beside(b, side * pick(3, 15), pick(-3, 3));
    return { x: p.x, z: p.z, r: pick(2, 4.5), k: rand() * 6.28 };
  });
  const mistMat = light({ opacity: 0.16 });
  const mist = many(-99, UNTIL, (s) => glow(s, 1, "#aebfe8", true, 9), wisps.length, { mat: mistMat });
  move(-99, UNTIL, (b, t) => {
    wisps.forEach((w, i) => {
      const slide = Math.sin(t * 0.12 + w.k) * 1.6;
      set(mist, i, w.x + slide, WATER + 0.25 + (i % 5) * 0.03, w.z - slide, -Math.PI / 4, w.r * 2, 1, w.r * 0.32);
    });
    mistMat.opacity = 0.1 * (1 - ease(b, -6, 6));
    mist.instanceMatrix.needsUpdate = true;
  });

  // Stars fading out of the sky, high on either side
  {
    const { layer, place, camera } = skyLayer(kit, -99, 0);
    const starMat = kit.basic({ color: "#e8eeff", blending: 5, fog: false, depthWrite: false });
    const stars = many(-99, 0, (s) => glow(s, 1, "#ffffff", false, 4), 46, { mat: starMat });
    layer.add(stars);
    stars.renderOrder = -2;
    const at = Array.from({ length: 46 }, (_, i) => ({ u: (i % 2 ? 1 : -1) * pick(0.25, 1), v: pick(0.5, 0.98), s: pick(0.7, 1.6), k: rand() * 6.28 }));
    const v = camera.position.clone();
    move(-99, 0, (b, t) => {
      behind(world, [starMat]);
      at.forEach((q, i) => {
        place(q.u, q.v, AWAY, v);
        const k = q.s * (1 + Math.sin(t * 1.4 + q.k) * 0.25) * (1 - ease(b, -20 + (i % 7), -9 + (i % 5)));
        set(stars, i, v.x, v.y, v.z, 0, k);
      });
      stars.instanceMatrix.needsUpdate = true;
    });
  }

  // The sun coming up into the morning sky, and its road of light on the water
  const sky = skyLayer(kit, -99, 12);
  const over = (o) => kit.basic({ vertexColors: true, fog: false, blending: 5, opacity: 0, depthWrite: false, ...o });
  const sunMat = over(), haloMat = over({ blending: 2 });
  const halo = loose(-99, 12, 0, 0, 0, (s) => glow(s, 21, "#a0481c", false, 24), { shadow: false, mat: haloMat });
  const sun = loose(-99, 12, 0, 0, 0, (s) => {
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * 6.283, c = ((i + 1) / 36) * 6.283;
      s.tri([0, 0, 0], [Math.cos(a) * 7.2, Math.sin(a) * 7.2, 0], [Math.cos(c) * 7.2, Math.sin(c) * 7.2, 0], "#fff0b0", "#ff9050", "#ff9050");
    }
  }, { shadow: false, mat: sunMat });
  for (const m of [halo, sun]) {
    m.frustumCulled = false;
    sky.layer.add(m);
  }
  halo.renderOrder = -2;
  sun.renderOrder = -1;
  sun.userData.beam = { colour: [1, 0.72, 0.42] };
  const ROAD = 44;
  const roadMat = kit.basic({ color: "#ffd089", transparent: true, opacity: 0.7, blending: 2, depthWrite: false });
  const road = many(-99, 12, (s) => s.quad([-0.5, 0, -0.5], [-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 0, -0.5], "#ffffff"), ROAD, { mat: roadMat });
  const dash = Array.from({ length: ROAD }, (_, i) => ({ d: 6 + (i / ROAD) * 22, o: pick(-1, 1), w: pick(0.5, 1.6), k: rand() * 6.28 }));
  move(12, 13, () => world.water.first(false));
  move(-99, 12, (b, t) => {
    const f = world.focus, up = ease(b, -10, 0.5);
    sky.place(0.56, 0.68 + up * 0.18, AWAY, sun.position);
    halo.position.copy(sun.position);
    behind(world, [sunMat, haloMat]);
    const seen = ease(b, -10, -4) * (1 - ease(b, 3, 8));
    sunMat.opacity = seen;
    haloMat.opacity = seen * 0.8;
    sun.userData.beam.strength = seen;
    sun.visible = halo.visible = seen > 0.01;
    // The road runs out towards it, a little to the right of the way ahead
    const x = f.x + 14, z = f.z + 24;
    roadMat.opacity = 0.65 * ease(b, -10, -1) * (1 - ease(b, 3, 10));
    dash.forEach((q, i) => {
      const reach = ease(b, -11 + (1 - q.d / 28) * 7, -8 + (1 - q.d / 28) * 7);
      const sway = q.o * (0.5 + q.d * 0.09) + Math.sin(t * 1.3 + q.k) * 0.25;
      set(road, i, x - q.d * R + sway * R, WATER + 0.16, z - q.d * R - sway * R, Math.PI / 4, q.w * reach, 1, 0.12 * reach);
    });
    road.instanceMatrix.needsUpdate = true;
  });
}
