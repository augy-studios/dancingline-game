// What every section of The Indian Journey builds with. Beats count from the first corner.

import { BoxGeometry, Color, Matrix4, MeshLambertMaterial, PlaneGeometry, Quaternion, Vector3 } from "../../../vendor/three.min.js";
import { glow, makeKit } from "../journey/kit.js";

export { clamp01, ease, glow, smooth } from "../journey/kit.js";
export const FIRST = 2.813;
export const PASTELS = ["#e8d070", "#d090c0", "#90b090", "#a0a8b8"];
export const POWDER = { pink: "#ff3ca8", green: "#8dde5f", yellow: "#ffe030", teal: "#5fe0d0", white: "#ffffff", orange: "#ffb830" };

const R = Math.SQRT1_2, FADE = 1.5, PUFFS = 5;

// Clouds of coloured powder. All of them share one mesh.
function clouds(world, stage, kit) {
  const list = [];
  const puff = (beat, x, y, z, colour, size = 13) => list.push({ beat, x, y, z, colour: POWDER[colour] ?? colour, size });
  const build = () => {
    if (!list.length) return;
    const mat = kit.basic({ map: glow("#ffffff"), transparent: true, depthWrite: false, opacity: 0.55 });
    const mesh = world.instanced(new PlaneGeometry(1, 1), mat, list.length * PUFFS);
    mesh.frustumCulled = false;
    const m = new Matrix4(), at = new Vector3(), size = new Vector3(), none = new Quaternion(), tint = new Color();
    const bits = list.flatMap((c) => Array.from({ length: PUFFS }, () => ({ c, dx: kit.pick(-0.3, 0.3), dy: kit.pick(0, 0.35), dz: kit.pick(-0.3, 0.3), k: kit.pick(0.55, 0.95) })));
    bits.forEach((b, i) => mesh.setColorAt(i, tint.set(b.c.colour)));
    stage.group.add(mesh);
    kit.move(-Infinity, Infinity, (beat) => {
      bits.forEach((b, i) => {
        const t = beat - b.c.beat, up = Math.min(1, Math.max(0, t) / 0.25), left = 1 - Math.max(0, t - 0.25) / FADE;
        const s = t <= 0 || left <= 0 ? 0 : b.c.size * b.k * (0.4 + 0.6 * up) * (0.75 + 0.25 * left) * Math.min(1, left * 1.6);
        at.set(b.c.x + b.dx * b.c.size, b.c.y + (b.dy + 0.06 * Math.max(0, t)) * b.c.size, b.c.z + b.dz * b.c.size);
        mesh.setMatrixAt(i, m.compose(at, s ? world.camera.quaternion : none, size.set(s, s, s)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    });
  };
  return { puff, build };
}

export function indianKit(world, stage, salt) {
  const kit = makeKit(world, stage, salt, FIRST);
  // A place measured from where the line is at a beat: `across` to the left on screen, `ahead` up the screen.
  const place = (beat, across, ahead) => {
    const p = kit.spot(beat);
    return { x: p.x + (ahead + across) * R, y: p.y, z: p.z + (ahead - across) * R };
  };
  // How far a point is from the path between two beats
  const offPath = (x, z, from, to) => {
    let far = Infinity;
    for (let b = from; b <= to; b += 0.1) {
      const p = kit.spot(b);
      far = Math.min(far, Math.hypot(p.x - x, p.z - z));
    }
    return far;
  };
  // Little pastel cubes lying on the ground. `spots` are { x, y, z, size, ry, colour }.
  const cubes = (from, to, spots) => {
    const mat = new MeshLambertMaterial();
    stage.owned.push(world.haze.add(mat));
    const mesh = world.instanced(new BoxGeometry(1, 1, 1), mat, spots.length);
    const m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), at = new Vector3(), size = new Vector3(), tint = new Color();
    spots.forEach((c, i) => {
      const s = c.size ?? 1.5;
      mesh.setMatrixAt(i, m.compose(at.set(c.x, c.y + s / 2, c.z), q.setFromAxisAngle(up, c.ry ?? kit.rand() * 6), size.set(s, s, s)));
      mesh.setColorAt(i, tint.set(c.colour ?? kit.any(PASTELS)));
    });
    mesh.castShadow = mesh.receiveShadow = true;
    kit.group.add(mesh);
    kit.parts.push({ from, to, meshes: [mesh] });
    return mesh;
  };
  return { ...kit, place, offPath, cubes, powder: clouds(world, stage, kit) };
}
