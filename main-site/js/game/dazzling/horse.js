// Bones for the runaway horse: legs that gallop, a neck that nods and a tail that streams.
// The model faces +z and stands on y = 0.

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const between = (a, b, v) => { const k = clamp01((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const wrap = (v) => v - Math.floor(v);

// Each leg: which side, front or back, and when in the stride its hoof lands
const LEGS = [
  { side: 1, front: false, lands: 0 }, { side: -1, front: false, lands: 0.12 },
  { side: 1, front: true, lands: 0.4 }, { side: -1, front: true, lands: 0.54 },
];
const JOINTS = {
  front: { hip: [0.86, 0.36], knee: [0.43, 0.36], foot: [0.12, 0.36] },
  back: { hip: [0.96, -0.62], knee: [0.52, -0.82], foot: [0.14, -0.84] },
};
const DOWN = 0.32; // how much of the stride a hoof stays on the ground

// Angles of a leg at a point in its stride: forward swing, fold at the knee, fold at the hoof
function step(u, front) {
  const reach = front ? 0.72 : 0.62, push = front ? 0.62 : 0.78;
  if (u < DOWN) return [reach - (u / DOWN) * (reach + push), 0, 0.1];
  const k = (u - DOWN) / (1 - DOWN), lift = Math.sin(Math.PI * Math.min(1, k * 1.15));
  return [-push + (reach + push) * between(0.08, 0.95, k), -(front ? 1.75 : 1) * lift ** 1.3, -0.9 * lift];
}

// Works on the borrowed geometry. Returns pose(stride, leap): `stride` counts strides, `leap` is 0 to 1 while it flies.
export function rig(geo) {
  const place = geo.attributes.position, rest = Float32Array.from(place.array), n = place.count;
  const colour = geo.attributes.color.array;
  const leg = new Int8Array(n).fill(-1), hipAt = new Float32Array(n), kneeAt = new Float32Array(n), footAt = new Float32Array(n);
  const tail = new Float32Array(n), neck = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = rest[i * 3], y = rest[i * 3 + 1], z = rest[i * 3 + 2], gold = colour[i * 3 + 2] < 0.3;
    if (gold && z < -0.7 && y > 0.3) { tail[i] = between(-0.78, -0.98, z) || 0.001; continue; }
    neck[i] = between(0.3, 0.75, z) * between(0.85, 1.15, y);
    const front = z > -0.1, at = JOINTS[front ? "front" : "back"];
    if (y > at.hip[0] || Math.abs(x) < 0.1 || (y > 0.6 && (front ? z < 0.1 : z > -0.42))) continue;
    leg[i] = (front ? 2 : 0) + (x > 0 ? 0 : 1);
    hipAt[i] = between(at.hip[0], front ? 0.64 : 0.7, y);
    kneeAt[i] = between(at.knee[0] + 0.06, at.knee[0] - 0.06, y);
    footAt[i] = between(at.foot[0] + 0.03, at.foot[0] - 0.03, y);
  }
  const p = [0, 0];
  // Turns p about a joint, forward for a positive angle
  const turn = ([jy, jz], a) => {
    const y = p[0] - jy, z = p[1] - jz, c = Math.cos(a), s = Math.sin(a);
    p[0] = jy + y * c + z * s;
    p[1] = jz + z * c - y * s;
  };
  return (stride, leap = 0) => {
    // In the air it stretches out, then tucks its front legs to land
    const fly = Math.sin(clamp01(leap) * Math.PI);
    const pose = LEGS.map((l) => {
      const run = step(wrap(stride - l.lands), l.front);
      const air = l.front ? [0.95 - leap * 0.5, -1.5 * (1 - leap), -0.5] : [-0.95 + leap * 0.8, -0.35, -0.5];
      return run.map((v, i) => v + (air[i] - v) * between(0, 0.5, fly));
    });
    const nod = 0.13 * Math.sin((stride - 0.1) * Math.PI * 2);
    for (let i = 0; i < n; i++) {
      p[0] = rest[i * 3 + 1];
      p[1] = rest[i * 3 + 2];
      if (leg[i] >= 0) {
        const l = LEGS[leg[i]], at = JOINTS[l.front ? "front" : "back"], [swing, knee, foot] = pose[leg[i]];
        turn(at.foot, foot * footAt[i]);
        turn(at.knee, knee * kneeAt[i]);
        turn(at.hip, swing * hipAt[i]);
      } else if (tail[i]) {
        const far = tail[i] * (1.35 - p[0]);
        turn([1.22, -0.76], -0.85 * tail[i] - far * 0.35 + 0.28 * Math.sin(stride * Math.PI * 2 - far * 2.5) * tail[i]);
      } else if (neck[i]) turn([1, 0.5], nod * neck[i]);
      place.array[i * 3 + 1] = p[0];
      place.array[i * 3 + 2] = p[1];
    }
    place.needsUpdate = true;
    geo.computeVertexNormals();
  };
}
