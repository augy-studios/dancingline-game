// The quiet stretch: a tunnel of curved ribs hung with lanterns, mirrors standing in still water
// along both sides and paper lanterns rising.

import { BoxGeometry, Color, CylinderGeometry, OctahedronGeometry } from "../../../vendor/three.min.js";
import { put, R } from "./kit.js";
import { floating } from "./lake.js";

const FROM = 110, TO = 146;
const TONES = ["#ffb45e", "#ff6f9e", "#63e0ff", "#b98cff"];

export function tunnel(kit) {
  const { world, centre, line, draw, part, move, pick, cloth, lit, bulbMat, level } = kit;
  const hung = [], glows = [], under = [], panes = [];

  draw(FROM - 4, TO + 2, (s) => {
    // Ribs rise from the water and curl in, open along the top so the line stays in sight.
    for (let beat = 114, n = 0; beat <= 144; beat += 2, n++) {
      const p = centre(beat);
      for (const side of [-1, 1]) {
        const at = (across, y) => [p.x + side * across * R, y, p.z - side * across * R];
        const bend = [at(8.2, -2), at(8, 3), at(7.2, 5.4), at(5.8, 7), at(4.3, 7.6)];
        for (let i = 0; i < bend.length - 1; i++) s.pole(bend[i], bend[i + 1], 0.2 - i * 0.03, "#4a3478", 0.17 - i * 0.03, 5);
        const colour = TONES[n % 4];
        for (const [across, y, drop] of [[4.3, 7.6, 0.9], [7.6, 4.4, 0.7]]) {
          const top = at(across, y);
          const end = [top[0] - (across > 5 ? side * 0.5 * R : 0), y - drop, top[2] + (across > 5 ? side * 0.5 * R : 0)];
          s.pole(top, end, 0.025, "#8d7ab8", 0.025, 3);
          hung.push({ x: end[0], y: end[1] - 0.35, z: end[2], colour, beat, side });
        }
        under.push({ x: p.x + side * 6.6 * R, z: p.z - side * 6.6 * R, colour, long: 7, wide: 1.6, wake: beat });
      }
    }
    // Tall mirrors in gilt frames, turned a little in towards the path
    for (let beat = 115; beat <= 143; beat += 4) {
      const p = centre(beat);
      for (const side of [-1, 1]) {
        const x = p.x + side * 11.5 * R, z = p.z - side * 11.5 * R;
        const ry = -Math.PI / 4 - side * 0.35;
        s.at({ x, z, y: -0.8, ry }, () => {
          s.at({ y: 3.2 }, () => {
            for (const zz of [-1.75, 1.75]) s.at({ z: zz }, () => s.box(0.3, 6.4, 0.22, "#d8b25e", "#b08a48"));
            for (const yy of [-3.2, 3.2]) s.at({ y: yy }, () => s.box(0.34, 0.3, 3.8, "#f4d58a", "#b08a48"));
          });
          s.at({ y: 6.9 }, () => s.shard(0.6, 0.9, "#d8b25e", "#f4d58a", 4));
        });
        panes.push({ x, z, ry, beat, side });
      }
    }
  }, cloth, false);

  // The glass: a faint sheet with bars of light sliding across it on the beat
  const glass = world.instanced(new BoxGeometry(0.06, 6.1, 3.3), kit.own(kit.haloMat.clone()), panes.length);
  glass.material.map = null;
  glass.material.opacity = 1;
  const c = new Color();
  panes.forEach((m, i) => {
    put(glass, i, m.x, 2.4, m.z, 1, 1, 1, m.ry);
    glass.setColorAt(i, c.set("#1a1c48"));
  });
  const glints = world.instanced(new BoxGeometry(0.08, 5.6, 0.22), glass.material, panes.length * 2);
  for (let i = 0; i < glints.count; i++) glints.setColorAt(i, c.set("#4a5cc8"));
  part(FROM - 4, TO + 2, [glass, glints]);
  move(FROM - 4, TO + 2, (b) => {
    panes.forEach((m, i) => {
      for (let k = 0; k < 2; k++) {
        const o = ((((b / 4 + i * 0.13 + k * 0.16) % 1) + 1) % 1) * 3 - 1.5;
        put(glints, i * 2 + k, m.x + Math.sin(m.ry) * o, 2.4, m.z + Math.cos(m.ry) * o, 1, 1, k ? 0.4 : 1, m.ry);
      }
    });
    glints.instanceMatrix.needsUpdate = true;
  });

  // Lanterns that flare on the beat, one after another down the tunnel
  const bodies = world.instanced(new CylinderGeometry(0.34, 0.26, 0.62, 8), bulbMat, hung.length);
  const caps = world.instanced(new OctahedronGeometry(0.2), bulbMat, hung.length);
  hung.forEach((h, i) => {
    put(bodies, i, h.x, h.y, h.z, 1);
    put(caps, i, h.x, h.y - 0.45, h.z, 1);
    caps.setColorAt(i, c.set("#ffe0a0"));
    bodies.setColorAt(i, c.set(h.colour));
  });
  part(FROM - 4, TO + 2, [bodies, caps]);
  let shown = NaN;
  move(FROM - 4, TO + 2, (b) => {
    const step = Math.floor(b);
    if (step === shown) return;
    shown = step;
    hung.forEach((h, i) => {
      const on = b >= h.beat - 7;
      const k = !on ? 0.12 : (((h.beat / 2 - step) % 4) + 4) % 4 === 0 ? 1.25 : 0.72;
      bodies.setColorAt(i, c.set(h.colour).multiplyScalar(k));
    });
    bodies.instanceColor.needsUpdate = true;
  });
  kit.halos(FROM - 4, TO + 2, hung.map((h) => ({ x: h.x, y: h.y, z: h.z, colour: h.colour, size: 1.5, strength: 0.42, wake: h.beat - 5 })));
  kit.shine(FROM - 4, TO + 2, under);
  floating(kit, FROM, TO, 26, 13, 24);

  // Sky lanterns going up all around
  const N = 70;
  const sky = world.instanced(new CylinderGeometry(0.3, 0.22, 0.6, 6), bulbMat, N);
  const bits = Array.from({ length: N }, (_, i) => {
    const p = kit.beside(pick(FROM, TO + 8), (i % 2 ? 1 : -1) * pick(12, 34), pick(-6, 6));
    return { ...p, y: pick(0, 24), v: pick(0.5, 1.1) };
  });
  for (let i = 0; i < N; i++) sky.setColorAt(i, c.set(i % 3 ? "#ffa24e" : "#ffd58a"));
  part(FROM - 2, TO, [sky]);
  move(FROM - 2, TO, (b, t) => {
    bits.forEach((p, i) => put(sky, i, p.x + Math.sin(t * 0.5 + i) * 0.4, ((p.y + t * p.v) % 24) + 0.5, p.z, 1));
    sky.instanceMatrix.needsUpdate = true;
  });
}
