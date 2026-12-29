// The Journey: black rocks and the storm

import { BoxGeometry } from "../../../vendor/three.min.js";
import * as props from "../props.js";
import { Sculpt, shade } from "../sculpt.js";
import { ease } from "./kit.js";

const SLATE = "#4b5e71", DARK = "#232c37";

export function reef(kit) {
  const { rand, pick, any, beside, basic, part, of, loose, bob, cloud } = kit;

  /* Black rocks and the storm */

  const slab = (s, poly, top, o = {}) => {
    s.prism(poly, -0.6, top, { cap: any([SLATE, "#465869", "#526679"]), high: shade(SLATE, 0.62), low: DARK, ...o });
    s.prism(poly, -0.6, -0.02, { cap: "#b9f1ee", high: "#b9f1ee", low: "#7fc6cc", grow: 1.025 });
  };
  part(80, 112.5, (s) => {
    // Spikes that lean out over the way
    for (const [b, across, long, tall] of [[106.5, -12, 13, 5], [109.5, 12, 12, 5]]) {
      const p = beside(b, across, 0), q = beside(b, across - Math.sign(across) * long, 5);
      for (let i = 0; i < 4; i++) s.pole([p.x + i, 0, p.z + i * 0.6], [q.x + i * 0.9, tall + i * 0.7, q.z - i], 1.7 - i * 0.2, i % 2 ? "#3d4c5c" : SLATE, 0.2, 4);
    }
  });
  part(80, 126, (s) => {
    for (const c of of("crag")) slab(s, c.poly, c.top, { grow: pick(0.75, 0.95), slope: pick(-0.12, 0.12) });
    for (const c of of("rock")) slab(s, c.poly, c.top, { slope: pick(-0.05, 0.05) });
    for (const [b, across, w, tall] of [[131, 34, 40, 6], [128, -22, 46, 8], [138, 6, 34, 6]]) {
      const p = beside(118, 0), d = b - 118;
      s.at({ x: p.x + d * 3.6 + across * 0.7, y: -1, z: p.z + d * 3.6 - across * 0.7, ry: Math.PI / 4 }, () => s.rock(rand, 14, tall * 2, w, "#ffffff", { low: "#5fc6d6", rough: 0.35 }));
    }
    return [[119.5, 7, 6, 0.4], [118, -12, 4, 2.4]].map(([b, across, ahead, turn], i) => {
      const w = new Sculpt();
      props.wreck(w, rand);
      const p = beside(b, across, ahead);
      const mesh = loose(w, p.x, -1.4, p.z, turn);
      mesh.rotation.order = "YXZ";
      bob(mesh, 100, 126, -1.4, i * 3, 2);
      return mesh;
    });
  });

  cloud(109, 124, new BoxGeometry(0.045, 2.3, 0.045), basic({ color: "#dcebee", transparent: true, opacity: 0.55 }), 260, [64, 34, 64], (d, t, b) => (
    { dx: t * 7, dy: -t * (34 + d.k * 8), dz: 0, rz: 0.2, sy: ease(b, 109.5, 112) }
  ));
}
