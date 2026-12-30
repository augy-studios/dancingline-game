// The climb over the water: wooden trestles under the path, two coaster tracks and a train that races past.

import { Matrix4, Quaternion, Vector3 } from "../../../vendor/three.min.js";
import { COLOURS, come, R, risen, sunk } from "./kit.js";
import { ease } from "./anim.js";
import { floating, shore } from "./lake.js";

const FROM = 80, TO = 112;

// Posts and cross braces under a raised stretch of path, down to the water or the ground.
export function trestle(kit, s, from, to, foot = -2, up) {
  const { line, level } = kit;
  let last = null;
  for (let b = from; b <= to; b += 0.75) {
    const p = line(b);
    const inGap = level.segments.some((g) => g.gaps.some(([a, c]) => b >= g.beat + a / level.upb - 0.2 && b <= g.beat + c / level.upb + 0.2));
    if (p.y < 0.7 || inGap) {
      last = null;
      continue;
    }
    // Under the far edges only, so nothing comes up through the path.
    const pair = [[p.x - 0.9 * R, p.z + 0.9 * R], [p.x + 0.9 * R, p.z - 0.9 * R]];
    const top = p.y - 0.45;
    // each pair of posts comes and goes on its own
    kit.up(s, up?.(b), () => {
    for (const [x, z] of pair) s.pole([x, foot, z], [x, top, z], 0.09, "#8a5478", 0.09, 4);
    s.pole([pair[0][0], top - 0.2, pair[0][1]], [pair[1][0], top - 0.2, pair[1][1]], 0.07, "#a3668c", 0.07, 3);
    if (last) {
      for (let i = 0; i < 2; i++) {
        const [x, z] = pair[i], [X, Z, Y] = last.pair[i].concat(last.top);
        if (Math.hypot(X - x, Z - z) < 5) s.pole([x, foot + 0.5, z], [X, Y, Z], 0.05, "#70406a", 0.05, 3);
      }
    }
    });
    last = { pair, top };
  }
}

// A length of a loop, drawn out from its lower end: up both sides to the top, and back again.
function hoopPiece(point, a, b, on, off) {
  const low = Math.cos(a) > Math.cos(b) ? a : b, high = (1 - Math.cos((a + b) / 2)) / 2;
  return { from: point(low), on: on + high * 3, off: off + (1 - high) * 3, over: 0.8 };
}

// A great loop standing to one side, with cars going round it, over once a bar.
function loop(kit, beat, across, radius, tone) {
  const { draw, borrow, move, cloth, centre } = kit;
  const at = centre(beat), o = across * R;
  const x = at.x + o, z = at.z - o, y = radius - 0.4;
  const point = (a, side = 0, r = radius) => {
    const along = Math.sin(a) * r;
    return [x + (along + side + (a / (Math.PI * 2) - 0.5) * 2.4) * R, y - Math.cos(a) * r, z + (along - side - (a / (Math.PI * 2) - 0.5) * 2.4) * R];
  };
  const lamps = [];
  const on = beat - 18, off = beat + 8;
  draw(on, off + 8, (s) => {
    for (const side of [-2.4, 2.4]) {
      kit.up(s, { on, off: off + 3, over: 2 }, () => s.pole([x + side * R, -2, z - side * R], [x, y, z], 0.22, "#8d6aa8", 0.16, 5));
    }
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2, b = ((i + 1) / 28) * Math.PI * 2;
      const r = hoopPiece(point, a, b, on + 0.5, off);
      kit.up(s, r, () => {
        for (const side of [-0.55, 0.55]) s.pole(point(a, side), point(b, side), 0.15, tone, 0.15, 4);
        s.pole(point(a, -0.55), point(a, 0.55), 0.08, "#f4d58a", 0.08, 3);
      });
      const l = point(a, 0, radius + 0.45);
      lamps.push({ x: l[0], y: l[1], z: l[2], colour: COLOURS[i % 3], size: 0.2, r });
    }
  }, cloth, false);
  kit.bulbs(on, off + 8, lamps);
  const m4 = new Matrix4(), q = new Quaternion(), pos = new Vector3(), size = new Vector3(1.6, 1.6, 1.6);
  const side = new Vector3(R, 0, -R), up = new Vector3(), back = new Vector3();
  let cars = null;
  borrow("car", FROM - 8, TO + 4, 3, (m) => { cars = m; }, cloth);
  move(FROM - 8, TO + 4, (b) => {
    if (!cars) return;
    for (let i = 0; i < 3; i++) {
      const a = (b / 4) * Math.PI * 2 - i * (2.3 / radius);
      const p = point(a);
      // the cars come once the loop is whole
      const grown = ease(b, on + 4, 1.5) * (1 - ease(b, off - 1.5, 1.5));
      size.setScalar(1.6 * grown);
      // up is towards the middle of the loop
      back.set(-Math.cos(a) * R, -Math.sin(a), -Math.cos(a) * R);
      up.crossVectors(back, side);
      q.setFromRotationMatrix(m4.makeBasis(side, up, back));
      pos.set(p[0], p[1], p[2]).addScaledVector(up, 0.12);
      cars.setMatrixAt(i, m4.compose(pos, q, size));
    }
    cars.instanceMatrix.needsUpdate = true;
  });
}

// A loop thrown right over the path: the train comes up out of the lake, over the top and down again.
// `hit` is the beat its front crosses above the way.
function overLoop(kit, beat, hit, tone) {
  const { draw, borrow, move, cloth, line, world } = kit;
  const p = line(beat), RADIUS = 9.5, mid = p.y + 1;
  // `a` runs from the bottom, `side` widens it into two rails
  const point = (a, side = 0, out = []) => {
    const across = Math.sin(a) * RADIUS * R, deep = side + (a / (Math.PI * 2) - 0.5) * 4;
    out[0] = p.x + across + deep * R;
    out[1] = mid - Math.cos(a) * RADIUS;
    out[2] = p.z - across + deep * R;
    return out;
  };
  const lamps = [];
  const on = hit - 14, off = hit + 7;
  draw(on, off + 6, (s) => {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2, b = ((i + 1) / 40) * Math.PI * 2;
      const r = hoopPiece(point, a, b, on + 0.5, off);
      kit.up(s, r, () => {
        for (const side of [-0.7, 0.7]) s.pole(point(a, side), point(b, side), 0.17, tone, 0.17, 4);
        if (i % 2 === 0) s.pole(point(a, -0.7), point(a, 0.7), 0.09, "#f4d58a", 0.09, 3);
      });
      const l = point(a, 0.9);
      lamps.push({ x: l[0], y: l[1], z: l[2], colour: COLOURS[i % 3], size: 0.24, n: i, wake: hit - 6 + i / 8, r });
    }
    for (const a of [-1.9, 1.9]) {
      const q = point(a);
      kit.up(s, { on, off: off + 3, over: 2 }, () => s.pole([q[0], -3, q[2]], q, 0.3, "#8d6aa8", 0.2, 5));
    }
  }, cloth, false);
  kit.bulbs(on, off + 6, lamps);
  const m4 = new Matrix4(), q = new Quaternion(), pos = new Vector3(), size = new Vector3(1.9, 1.9, 1.9);
  const side = new Vector3(), up = new Vector3(), back = new Vector3();
  let cars = null;
  const car = [];
  borrow("car", hit - 8, hit + 7, 6, (m) => { cars = m; }, cloth);
  move(hit - 8, hit + 7, (b) => {
    if (!cars) return;
    size.setScalar(1.9 * ease(b, hit - 8, 2) * (1 - ease(b, off - 2, 2)));
    for (let i = 0; i < cars.count; i++) {
      // slow at the top, quick at the bottom
      const t = (world.calm ? 0 : b - hit) * 0.95;
      const a = Math.PI + t + Math.sin(t) * 0.22 - i * 0.3;
      point(a, 0, car);
      up.set(-Math.sin(a) * R, Math.cos(a), Math.sin(a) * R);
      back.set(-Math.cos(a) * R, -Math.sin(a), Math.cos(a) * R);
      side.crossVectors(up, back);
      q.setFromRotationMatrix(m4.makeBasis(side, up, back));
      pos.set(car[0], car[1], car[2]).addScaledVector(up, 0.15);
      cars.setMatrixAt(i, m4.compose(pos, q, size));
    }
    cars.instanceMatrix.needsUpdate = true;
  });
}

export function coaster(kit) {
  const { draw, move, borrow, cloth, centre, clear } = kit;

  // The middle of the way, smoothed, by distance up the screen from the start of the ride.
  const way = [];
  for (let b = FROM - 24; b <= TO + 26; b += 1) {
    const p = centre(b);
    way.push({ d: (p.x + p.z) * R, o: (p.x - p.z) * R });
  }
  // The beat the line is level with a distance, and the wave that builds the ride ahead of it.
  const beatAt = (d) => {
    const i = Math.max(0, way.findLastIndex((w) => w.d <= d));
    const a = way[i], b = way[i + 1] ?? a, k = b.d > a.d ? (d - a.d) / (b.d - a.d) : d - a.d;
    return FROM - 24 + i + k;
  };
  const wave = (d) => {
    const beat = beatAt(d);
    return { on: Math.max(FROM - 14 + Math.max(0, beat - (FROM - 18)) * 0.25, beat - 14), off: Math.min(beat + 9, TO + 2 + Math.max(0, beat - TO) * 0.1), over: 2.5 };
  };
  const offAt = (d) => {
    const i = Math.max(0, way.findLastIndex((w) => w.d <= d));
    const a = way[i], b = way[i + 1] ?? a, k = b.d > a.d ? Math.max(0, Math.min(1, (d - a.d) / (b.d - a.d))) : 0;
    return a.o + (b.o - a.o) * k;
  };
  const start = way[0].d, end = way.at(-1).d;
  const zero = (centre(FROM).x + centre(FROM).z) * R;
  // A track: how far to the side, and how high at each distance.
  const track = (across, height) => (d, out = []) => {
    const o = offAt(d) + across, y = height(d - zero);
    out[0] = (d + o) * R;
    out[1] = y;
    out[2] = (d - o) * R;
    return out;
  };
  const high = track(8.5, (d) => 3.2 + Math.sin(d * 0.11) * 2.4 + Math.sin(d * 0.053 + 1) * 1.2);
  const low = track(-10, (d) => 0.9 + Math.max(0, Math.sin(d * 0.085 + 2)) * 2.6);

  const lamps = [], posts = [];
  draw(FROM - 14, TO + 6, (s) => {
    for (const [curve, tone] of [[high, "#ff5f8f"], [low, "#42c6d8"]]) {
      let last = null;
      for (let d = start, n = 0; d < end; d += 1.6, n++) {
        const p = curve(d), q = curve(d + 0.2);
        const len = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1;
        const sx = (q[2] - p[2]) / len * 0.6, sz = -(q[0] - p[0]) / len * 0.6;
        const rails = [[p[0] + sx, p[1], p[2] + sz], [p[0] - sx, p[1], p[2] - sz]];
        const r = wave(d);
        kit.up(s, r, () => {
          if (last) for (let i = 0; i < 2; i++) s.pole(last[i], rails[i], 0.13, tone, 0.13, 4);
          s.pole([rails[0][0], rails[0][1] - 0.1, rails[0][2]], [rails[1][0], rails[1][1] - 0.1, rails[1][2]], 0.08, "#f4d58a", 0.08, 3);
          if (n % 3 === 0 && clear(p[0], p[2], 0.5)) {
            s.pole([p[0], -2, p[2]], [p[0], p[1] - 0.15, p[2]], 0.14, "#8d6aa8", 0.11, 4);
            if (p[1] > 2) s.pole([p[0] - sx * 2.5, -2, p[2] - sz * 2.5], [p[0], p[1] * 0.6, p[2]], 0.07, "#7a5a96", 0.07, 3);
          }
        });
        if (n % 2 === 0) lamps.push({ x: rails[1][0], y: p[1] + 0.12, z: rails[1][2], colour: COLOURS[curve === high ? 0 : 2], wake: FROM + (d - zero) / kit.level.upb / 1.41 - 4, r });
        if (n % 9 === 0) posts.push({ x: p[0], z: p[2], colour: COLOURS[curve === high ? 0 : 2], long: p[1] * 2 + 4, wide: 1.6, strength: 0.4, r });
        last = rails;
      }
    }
    trestle(kit, s, FROM, TO + 3, -2, come(FROM - 14, TO + 8, { lead: 13, after: 8 }));
  }, cloth, false);
  kit.bulbs(FROM - 14, TO + 6, lamps);
  kit.shine(FROM - 14, TO + 6, posts);

  // Two trains: each sweeps past the line once every two bars.
  const m4 = new Matrix4(), q = new Quaternion(), pos = new Vector3(), size = new Vector3(1.9, 1.9, 1.9);
  const ahead = new Vector3(), side = new Vector3(), up = new Vector3(), UP = new Vector3(0, 1, 0);
  const a = [], b = [];
  const ride = (curve, mesh, first, d, beat, rel) => {
    for (let i = 0; i < mesh.count; i++) {
      const at = d - (first + i) * 2.65;
      curve(at - 0.5, a);
      curve(at + 0.5, b);
      // The model's nose points along -z.
      ahead.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize();
      side.crossVectors(UP, ahead).normalize();
      up.crossVectors(ahead, side);
      q.setFromRotationMatrix(m4.makeBasis(side, up, ahead));
      curve(at, a);
      // only where the track is up, and not at once at either end of its sweep
      const r = wave(at), k = risen(beat, r), r0 = rel - (first + i) * 2.65;
      const there = k * ease(r0, -44, 8) * (1 - ease(r0, 48, 10)) * ease(beat, FROM - 8, 2) * (1 - ease(beat, TO + 2, 2));
      pos.set(a[0], a[1] + 0.15 - (1 - k) * (a[1] + 4), a[2]);
      size.setScalar(1.9 * Math.min(1, there));
      mesh.setMatrixAt(i, m4.compose(pos, q, size));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  const here = (beat) => {
    const p = centre(beat);
    return (p.x + p.z) * R;
  };
  const paintwork = kit.own(cloth.clone());
  paintwork.emissive.set("#6a3858");
  for (const [curve, phase, dir, count] of [[high, 0, 1, 5], [low, 6, 1, 3]]) {
    let front = null, cars = null;
    borrow("front", FROM - 8, TO + 4, 1, (m) => { front = m; }, paintwork);
    borrow("car", FROM - 8, TO + 4, count, (m) => { cars = m; }, paintwork);
    const beam = [{ x: 0, y: -50, z: 0, colour: "#ffe9b0", size: 2.6, strength: 0.7 }];
    kit.halos(FROM - 8, TO + 4, beam);
    move(FROM - 8, TO + 4, (beat) => {
      const k = (((beat - phase) % 8) + 8) % 8 / 8;
      // In from behind the camera and away ahead
      const rel = (-34 + k * 92) * dir, d = here(beat) + rel;
      if (front) ride(curve, front, 0, d, beat, rel);
      if (cars) ride(curve, cars, 1, d, beat, rel);
      curve(d + 1, a);
      const lit = risen(beat, wave(d)) * ease(rel, -44, 8) * (1 - ease(rel, 48, 10)) * ease(beat, FROM - 8, 2) * (1 - ease(beat, TO + 2, 2));
      Object.assign(beam[0], { x: a[0], y: a[1] + 0.5, z: a[2], size: 2.6 * lit });
    });
  }

  overLoop(kit, 93, 88, "#ffd27a");
  overLoop(kit, 109, 104, "#ff5f8f");
  loop(kit, 92, -18, 5.5, "#ffb347");
  loop(kit, 104, 17, 6.5, "#b98cff");
  floating(kit, FROM - 6, TO + 8, 30, 13, 30);
  const far = [];
  draw(FROM - 12, TO + 8, (s) => shore(kit, s, FROM - 4, TO + 24, far, come(FROM - 12, TO + 8, { lead: 17, after: 12 })), cloth, false);
  kit.bulbs(FROM - 12, TO + 8, far);
  kit.halos(FROM - 14, TO + 6, [84, 92, 100, 108].map((beat, i) => {
    const p = centre(beat);
    const d = (p.x + p.z) * R, at = high(d);
    return { x: at[0], y: at[1], z: at[2], colour: COLOURS[i % 3], size: 3, strength: 0.3, r: wave(d) };
  }));
}
