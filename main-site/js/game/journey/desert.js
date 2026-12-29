// The Journey: the desert

import * as props from "../props.js";
import { Sculpt } from "../sculpt.js";

const SAND = "#f8b154", MESA = "#fd9d54", MESA_LOW = "#a35a30";

export function desert(kit) {
  const { level, rand, pick, any, centre, beside, part, cut, of, boulder, move, on, loose } = kit;

  /* Desert */

  part(123.5, 178, (s) => {
    // Sand, a little uneven away from the path
    const a = centre(124), step = 7;
    const dune = (x, z) => {
      let far = Infinity;
      for (let b = 120; b < 166; b += 2) {
        const p = centre(b);
        far = Math.min(far, Math.hypot(p.x - x, p.z - z));
      }
      return -1.02 + Math.max(0, far - 9) * 0.09 * (Math.sin(x * 0.07 + 1) + Math.sin(z * 0.09) + 0.5);
    };
    const X0 = a.x - 60, Z0 = a.z - 60, N = 34;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const x = X0 + i * step, z = Z0 + j * step;
        if ((x + z - a.x - a.z) * Math.SQRT1_2 > 40 * level.upb * Math.SQRT1_2) continue;
        const p = (u, w) => [x + u * step, dune(x + u * step, z + w * step), z + w * step];
        s.quad(p(0, 1), p(1, 1), p(1, 0), p(0, 0), SAND);
      }
    }
  });
  part(123.5, 170, (s) => {
    const stand = (b, across, ahead, fn, ry = 0, y = -1) => s.at({ ...beside(b, across, ahead), y, ry }, () => fn(s, rand));
    const gate = on(133.2);
    s.at({ x: gate.x, y: -1, z: gate.z, ry: gate.ry }, () => props.doorway(s));
    stand(128.5, 9, 0, props.rubble, 0.8);
    stand(129.5, 4.6, 5, props.stump, 0.3);
    stand(131.5, 11, 2, props.stump, 1);
    stand(132, -13, 3, props.stump, 0.6);
    stand(134.5, 12, 3, props.rubble, 2);
    stand(136, -12, 4, props.rubble, -0.5);
    stand(139, -13, 3, props.rubble, 0.6);
    stand(135.6, 4.6, 1, (q) => q.at({ s: 1.15 }, () => props.teddy(q, rand)), 2.4, -1);
    [[137.5, 7.5, 0, 5.4], [138.5, -7.5, 2, 6.4], [141, 7, 1, 5.6], [141.6, -7, 1, 6.6], [143, -10, -2, 6], [143.5, 8.5, -1, 5.6],
      [145.5, 8, 2, 6], [146, -8, 2, 6.2], [148.5, 10, 0, 5], [150, -10, 3, 5.2], [142, 15, 4, 6]].forEach(([b, across, ahead, tall]) => stand(b, across, ahead, (q) => props.cactus(q, rand, tall)));
    // Boulders beside the way, then whole mesas
    for (const c of cut(146, 168.6, { size: 6.5, reach: 19, gap: 0.5 })) {
      const off = Math.abs(c.across), late = c.beat > 160;
      if (rand() < (off < 7 ? 0.45 : late ? 0.2 : 0.72)) continue;
      const tall = off < 6 ? pick(0.6, 1.8) : off < 11 ? pick(1.6, 4) : pick(4, 10);
      const tone = any([MESA, "#f79048", "#ffa863"]);
      if (late) s.prism(c.poly, -26, tall - 0.6, { cap: tone, high: "#e08043", low: MESA_LOW, grow: pick(0.68, 0.94), slope: pick(-0.16, 0.16) });
      else boulder(s, c, tall + 0.6, -1, tone, MESA_LOW);
    }
  });
  part(123.5, 150, () => {
    const s = new Sculpt();
    props.balloon(s, rand, "#ff6c43", 9);
    const p = beside(135.6, 5.6, 1.6);
    const mesh = loose(s, p.x, 0, p.z);
    move(123, 150, (b, t) => {
      mesh.rotation.z = Math.sin(t * 0.8) * 0.06;
      mesh.position.y = Math.max(0, b - 138) ** 2 * 0.25;
    });
    return [mesh];
  });
}
