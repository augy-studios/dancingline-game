// The story of the night: a red balloon slips off its post as the gates open and leads the line
// through the fair. Its glow is all that shows when the power goes, and at the end it joins the others.

import {
  CylinderGeometry, IcosahedronGeometry, Matrix4, Mesh, OctahedronGeometry, PlaneGeometry, Quaternion, Vector3,
} from "../../../vendor/three.min.js";
import { Sculpt } from "../sculpt.js";
import { COLOURS, put, R } from "./kit.js";
import { ease } from "./anim.js";

// [beat, the beat of path it is over, across, height above the path]
const WAY = [
  [0, 8, 5.2, 2.8], [6, 8, 5.2, 2.8], [10, 12.5, 3.5, 5], [16, 19, -4, 4.5], [24, 27, 4, 3.8], [32, 35, -4, 4.4], [40, 43, 3.5, 4],
  // over the lake: a leap with the drop, then low over the water
  [47, 49.5, 2.5, 3.5], [50, 53, 2.5, 7], [54, 56.5, 4.5, 2], [60, 62.5, -4.5, 2.6], [68, 70.5, 4.5, 3.2], [76, 78.5, -4, 2.8],
  // tossed up by the trains, through both loops
  [83, 86, 3, 4.5], [89, 93, 0.5, 8], [94, 96.5, -4, 5], [100, 102.5, 4, 4.5], [105, 108.5, 0, 8], [110, 112.5, -3, 4.5],
  // among the lanterns, and down low as the lights go
  [118, 120.5, 2.8, 3.8], [126, 128.5, -2.8, 3.6], [134, 136.5, 2.6, 3.8], [141, 143, -2, 2.8], [145, 147, 2, 2.8],
  // relighting the way up past the great wheel
  [152, 154.5, -3.5, 3.6], [160, 162.5, 4, 4], [168, 170.5, -4, 4.5], [176, 179, 4.5, 5], [184, 186.5, 5.5, 6.5], [192, 194.5, 5.5, 8],
  [200, 202.5, -3.5, 5.5], [207, 209, -2, 4.5],
  // the show
  [210, 213, -3, 7], [218, 220.5, 4.5, 5], [226, 228.5, -4.5, 6], [234, 236.5, 4, 4.5], [242, 244.5, -4, 6], [250, 252.5, 4.5, 5],
  [258, 260.5, -3.5, 5.5], [265, 268, 3, 6], [272, 273.5, 2.6, 6], [280, 272.5, 2.4, 7.5], [296, 272, 2, 9], [340, 272, 2, 13],
];

// Smooth through the keys, at rest where two of them match.
function along(beat, k) {
  let i = 0;
  while (i + 2 < WAY.length && WAY[i + 1][0] <= beat) i++;
  const a = WAY[i], b = WAY[i + 1], span = b[0] - a[0];
  const u = Math.max(0, Math.min(1, (beat - a[0]) / span));
  const slope = (j) => {
    const p = WAY[j - 1], c = WAY[j], n = WAY[j + 1];
    return !p || !n || p[k] === c[k] || c[k] === n[k] ? 0 : (n[k] - p[k]) / (n[0] - p[0]);
  };
  const u2 = u * u, u3 = u2 * u;
  return a[k] * (2 * u3 - 3 * u2 + 1) + b[k] * (3 * u2 - 2 * u3) + span * (slope(i) * (u3 - 2 * u2 + u) + slope(i + 1) * (u3 - u2));
}

export function balloon(kit) {
  const { world, own, part, move, level, centre, line, draw, cloth, solid } = kit;
  const skin = own(solid.clone());
  skin.vertexColors = false;
  skin.color.set("#ff2f45");
  skin.emissive.set("#7a0c1c");
  const ball = new Mesh(new IcosahedronGeometry(1, 2), skin);
  const knot = new Mesh(new OctahedronGeometry(0.22), skin);
  knot.position.y = -1.02;
  ball.add(knot);
  ball.castShadow = true;

  const SEGMENTS = 5;
  const cord = world.instanced(new CylinderGeometry(0.035, 0.035, 1, 4), kit.bulbMat, SEGMENTS);
  for (let i = 0; i < SEGMENTS; i++) cord.setColorAt(i, kit.colour.set("#f0d8e0"));

  // Its own glow, drawn after the veil so it stays in the dark.
  const glowMat = own(kit.haloMat.clone());
  const glow = new Mesh(new PlaneGeometry(2, 2), glowMat);
  glow.renderOrder = 100;
  part(-99, level.beats + 99, [ball, cord, glow]);

  // Where it is at a beat
  const where = (beat, out) => {
    const at = along(beat, 1), across = along(beat, 2), high = along(beat, 3);
    let x = 0, y = 0, z = 0;
    for (let o = -2; o <= 2; o++) {
      const p = centre(at + o * 0.75);
      x += p.x / 5;
      z += p.z / 5;
      y += line(Math.min(level.beats, Math.max(0, at + o * 1.5))).y / 5;
    }
    return out.set(x + across * R, y + high, z - across * R);
  };

  // The post it starts tied to
  const post = where(0, new Vector3());
  draw(-20, 40, (s) => s.pole([post.x, -0.65, post.z], [post.x, 0.6, post.z], 0.16, "#f4d58a", 0.12, 6), cloth);

  const here = new Vector3(), before = new Vector3(), top = new Vector3(), end = new Vector3(), dir = new Vector3();
  const UP = new Vector3(0, 1, 0), turn = new Quaternion(), mid = new Vector3(), size = new Vector3();
  const matrix = new Matrix4();
  move(-99, level.beats + 99, (beat, t) => {
    where(beat, here);
    where(beat - 0.6, before);
    const still = world.calm ? 0 : 1;
    const loose = ease(beat, 6, 3);
    here.x += Math.sin(t * 0.8) * 0.3 * still;
    here.y += Math.sin(t * 1.25) * 0.22 * still;
    ball.position.copy(here);
    ball.scale.set(0.82, 0.98, 0.82);
    // leans a little the way it is going
    const lean = (v) => Math.max(-0.25, Math.min(0.25, v * 0.04));
    ball.rotation.set(lean(here.z - before.z) * loose, 0, -lean(here.x - before.x) * loose);
    // The string trails behind once it is free.
    top.copy(here);
    top.y -= 1.1;
    for (let i = 0; i < SEGMENTS; i++) {
      const k = (i + 1) / SEGMENTS;
      end.set(
        here.x - (here.x - before.x) * k * k * 0.45 * loose + Math.sin(t * 1.6 - i * 0.8) * 0.12 * k * still,
        here.y - 1.1 - k * 2.3,
        here.z - (here.z - before.z) * k * k * 0.45 * loose
      );
      if (loose < 1) end.lerp(mid.set(post.x, 0.6, post.z).lerp(here, 1 - k), 1 - loose);
      dir.subVectors(end, top);
      const long = dir.length();
      turn.setFromUnitVectors(UP, dir.divideScalar(long || 1));
      cord.setMatrixAt(i, matrix.compose(mid.addVectors(top, end).multiplyScalar(0.5), turn, size.set(1, long, 1)));
      top.copy(end);
    }
    cord.instanceMatrix.needsUpdate = true;
    // Brightest in the dark of the power cut
    const dark = ease(beat, 140, 3) * (1 - ease(beat, 150, 8));
    const night = ease(beat, 40, 80);
    // just in front of the balloon, so its middle glows too
    glow.position.copy(here).lerp(world.camera.position, 1.1 / here.distanceTo(world.camera.position));
    glow.quaternion.copy(world.camera.quaternion);
    glow.scale.setScalar(2 + night * 0.8 + dark * 1.2);
    glowMat.color.set("#ff3a4a").multiplyScalar(0.16 + night * 0.22 + dark * 0.5);
  });

  others(kit);
}

// Balloons of every colour come up from the foot of the pyramid and wait there for the red one.
function others(kit) {
  const { world, own, move, part, level, solid, rand } = kit;
  const { x, z } = level.pyramid;
  const skin = own(solid.clone());
  skin.vertexColors = false;
  skin.emissive.set("#3a1830");
  const spots = Array.from({ length: 18 }, (_, i) => {
    const side = i % 2 ? 1 : -1, across = side * (3.2 + (i % 5) * 1.5 + rand()), ahead = -1 + (i % 4) * 1.6;
    return { x: x + (ahead + across) * R, z: z + (ahead - across) * R, high: 3.5 + (i % 6) * 1.5 + rand(), up: 258 + i * 0.7 };
  });
  const balls = world.instanced(new IcosahedronGeometry(1, 1), skin, spots.length);
  const cords = world.instanced(new CylinderGeometry(0.03, 0.03, 2, 3), kit.bulbMat, spots.length);
  spots.forEach((p, i) => {
    balls.setColorAt(i, kit.colour.set(COLOURS[i % COLOURS.length]));
    cords.setColorAt(i, kit.colour.set("#c9a8c8"));
  });
  part(254, level.beats + 99, [balls, cords]);
  const base = level.pyramid.y;
  move(254, level.beats + 99, (beat, t) => {
    const lift = Math.max(0, beat - 280);
    spots.forEach((p, i) => {
      const k = world.calm ? Number(beat > p.up) : ease(beat, p.up, 8);
      const sway = world.calm ? 0 : Math.sin(t * 0.8 + i * 1.7) * 0.25;
      const y = base - 2 + (p.high + 2) * k + lift * 0.12 * (1 + (i % 3) * 0.3);
      const s = k ? 0.66 : 0;
      put(balls, i, p.x + sway, y, p.z - sway, s, s * 1.2, s);
      put(cords, i, p.x + sway, y - 1.8, p.z - sway, k ? 1 : 0);
    });
    balls.instanceMatrix.needsUpdate = cords.instanceMatrix.needsUpdate = true;
  });
}
