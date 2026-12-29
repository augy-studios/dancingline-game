// The Journey: the crystal canyon and the pillars

import { BoxGeometry, Mesh } from "../../../vendor/three.min.js";
import { FIRST } from "./kit.js";

const NAVY = "#5c679c", NAVY_LOW = "#343b62", CRIMSON = "#ff2e51", PLUM = "#6e3a4d";

export function canyon(kit) {
  const { level, rand, pick, any, centre, beside, basic, part, cut, of, on } = kit;

  /* Crystal canyon and pillars */

  part(150, 216, (s) => {
    for (const c of cut(167.8, 184, { size: 6.5, reach: 15, gap: 0.8 })) {
      const off = Math.abs(c.across);
      // Low on the side the camera looks from
      const top = off < 7 ? pick(-1.4, 0.5) : pick(-3, off > 13 ? 6 : 2);
      const red = rand() < 0.42 && off < 17;
      s.prism(c.poly, -34, top, { cap: any([NAVY, "#535e8e", "#6b79a2"]), high: red ? any([CRIMSON, "#c23558"]) : NAVY, low: red ? PLUM : NAVY_LOW, grow: pick(0.72, 1), slope: pick(-0.1, 0.1) });
    }
    // Huge crystals hanging over the pit
    for (const [b, across, ahead, r, h, lean] of [[176, 15, 13, 6, 36, 0.12], [178, 4, 22, 7, 40, -0.05], [173, 22, 16, 7, 42, 0.1], [181, 27, 14, 6, 34, 0]]) {
      s.at({ ...beside(b, across, ahead), y: 40, rz: Math.PI + lean, ry: rand() * 6 }, () => s.shard(r * 1.25, h, "#33243f", any(["#a32c4c", "#7c2f4c"]), 5));
    }
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1;
      s.at({ ...beside(pick(170, 184), side * pick(6.5, 17), pick(-2, 6)), y: pick(-5, -2), rz: pick(-0.6, 0.6), rx: pick(-0.6, 0.6) }, () => s.shard(pick(0.7, 1.7), pick(3, 7), PLUM, CRIMSON, 5));
    }
  });
  part(168, 218, (s) => {
    // The way crosses from pillar to pillar.
    for (const g of level.segments) {
      const b = g.beat - FIRST;
      if (b < 182 || b > 199) continue;
      s.at({ x: g.x, y: -1.4, z: g.z, ry: pick(-0.1, 0.1) }, () => s.box(pick(4, 5), 2.2, pick(4, 5), NAVY, NAVY, NAVY_LOW));
      s.at({ x: g.x, y: -22, z: g.z }, () => s.box(3, 40, 3, NAVY, NAVY, NAVY_LOW));
    }
    const clear = (x, z, r) => level.tiles.every((t) => x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r);
    for (let i = 0; i < 34; i++) {
      const p = centre(pick(181, 203));
      const x = p.x + pick(-14, 52), z = p.z + pick(-36, 34);
      const w = pick(2.2, 4);
      if (!clear(x, z, w + 1.6)) continue;
      const ahead = x - p.x;
      s.at({ x, y: -36, z, rx: pick(-0.09, 0.09), rz: pick(-0.09, 0.09), ry: pick(0, 1.5) }, () => s.box(w, 36 + (ahead > 6 ? pick(-6, 9) : pick(-16, -4)), w, NAVY, NAVY, NAVY_LOW, true));
    }
    // The great rock the pillars lead to
    for (const c of cut(199.4, 209.4, { size: 8, reach: 17, gap: 0.1 })) {
      const right = c.across < 0;
      const top = Math.abs(c.across) < 7 ? pick(-0.7, 0.2) : right ? pick(0, 5) : pick(-7, 3);
      s.prism(c.poly, -34, top, { cap: any([NAVY, "#59649a", "#535e8e"]), high: NAVY, low: NAVY_LOW, grow: pick(0.85, 1), slope: pick(-0.06, 0.06) });
    }
  });
  // Light from below
  part(168, 192, () => {
    const beam = basic({ color: "#ffd9a8", transparent: true, opacity: 0.13, depthWrite: false });
    return [[174, 8, 6, 0.3], [178, -7, 5, -0.35], [180, 9, 3, 0.45], [182, -10, 9, -0.2]].map(([b, across, ahead, lean]) => {
      const mesh = new Mesh(new BoxGeometry(1.6, 60, 1.6), beam);
      const p = beside(b, across, ahead);
      mesh.position.set(p.x, 6, p.z);
      mesh.rotation.set(lean, 0.6, lean);
      return mesh;
    });
  });
}
