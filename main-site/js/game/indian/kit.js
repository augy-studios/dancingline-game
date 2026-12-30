// What every section of The Indian Journey builds with. Beats count from the first corner.

import { BoxGeometry, CanvasTexture, Color, Matrix4, MeshLambertMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from "../../../vendor/three.min.js";
import { makeKit } from "../journey/kit.js";
import { slide } from "./festival-plan.js";

export { clamp01, ease, glow, smooth } from "../journey/kit.js";

// Moves everything drawn over with the path
export function slideAll(s) {
  for (let i = 0; i < s.pos.length; i += 3) [s.pos[i], s.pos[i + 2]] = slide(s.pos[i], s.pos[i + 2]);
  return s;
}
// The same kit for a section whose places are written where the path first ran
export function slid(kit) {
  return {
    ...kit,
    raw: kit,
    part: (from, to, draw, o) => kit.part(from, to, (s) => {
      const extra = draw(s);
      slideAll(s);
      return extra;
    }, o),
    // a mesh at the origin has its places in its shape
    loose: (s, x, y, z, ry) => {
      if (x === 0 && z === 0) return kit.loose(slideAll(s), x, y, z, ry);
      const [a, b] = slide(x, z);
      return kit.loose(s, a, y, b, ry);
    },
    cubes: (from, to, spots) => kit.cubes(from, to, spots.map((c) => {
      const [x, z] = slide(c.x, c.z);
      return { ...c, x, z };
    })),
    powder: (beat, x, y, z, ...rest) => {
      const [a, b] = slide(x, z);
      kit.powder(beat, a, y, b, ...rest);
    },
  };
}
export const FIRST = 2.813;
export const PASTELS = ["#e8d070", "#d090c0", "#90b090", "#a0a8b8"];
export const POWDER = { pink: "#ff3ca8", green: "#8dde5f", yellow: "#ffe030", teal: "#5fe0d0", white: "#ffffff", orange: "#ffb830" };

const R = Math.SQRT1_2, FADE = 1.5, PUFFS = 8;

// A soft white blot with a ragged, mottled edge, tinted by each puff
function puffTexture(rand) {
  const size = 128, c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d"), data = g.createImageData(size, size);
  const grid = Array.from({ length: 33 * 33 }, rand);
  const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, at = (p, q) => grid[(q % 33) * 33 + (p % 33)];
    const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = Math.hypot(x - 64, y - 64) / 64;
      const n = noise(x / 16, y / 16) * 0.6 + noise(x / 7, y / 7) * 0.3 + noise(x / 3.5, y / 3.5) * 0.1;
      const a = Math.max(0, Math.min(1, (1 - r - (n - 0.5) * 1.1) * 1.7)) * Math.min(1, (1 - r) * 5);
      data.data.set([255, 255, 255, Math.round(Math.max(0, a) * 255)], (y * size + x) * 4);
    }
  }
  g.putImageData(data, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// Clouds of coloured powder, one mesh each so that it can thin out as a whole.
// `size` is about how far across one is.
function clouds(world, stage, kit) {
  const list = [];
  const puff = (beat, x, y, z, colour, size = 13) => list.push({ beat, x, y, z, colour: POWDER[colour] ?? colour, size });
  const build = () => {
    if (!list.length) return;
    const map = puffTexture(kit.rand), plane = new PlaneGeometry(1, 1);
    const all = list.map((c) => {
      const mat = kit.basic({ map, color: c.colour, transparent: true, depthWrite: false });
      const mesh = world.instanced(plane, mat, PUFFS);
      mesh.visible = false;
      stage.group.add(mesh);
      // one fat puff in the middle and a ring of smaller ones over its edge
      const bits = Array.from({ length: PUFFS }, (_, i) => {
        const t = (i / (PUFFS - 1)) * Math.PI * 2 + kit.pick(-0.3, 0.3), far = i ? kit.pick(0.14, 0.27) : 0;
        return { dx: Math.cos(t) * far, dy: kit.pick(0.02, 0.2), dz: Math.sin(t) * far, k: i ? kit.pick(0.55, 0.75) : 0.95, roll: kit.pick(0, 6.28) };
      });
      return { c, mesh, bits };
    });
    const m = new Matrix4(), at = new Vector3(), size = new Vector3(), turn = new Quaternion(), q = new Quaternion();
    const forward = new Vector3(0, 0, 1);
    kit.move(-Infinity, Infinity, (beat) => {
      for (const { c, mesh, bits } of all) {
        const t = beat - c.beat, left = 1 - Math.max(0, t - 0.25) / FADE;
        mesh.visible = t > 0 && left > 0;
        if (!mesh.visible) continue;
        // it swells out of nothing and thickens as it goes
        const u = Math.min(1, t / 0.45), up = u * u * (3 - 2 * u), grow = (0.05 + 0.95 * up) * (1 + 0.3 * (1 - left)), spread = 0.6 + 0.4 * up + 0.15 * t;
        mesh.material.opacity = 0.55 * Math.min(1, left * 1.3) * up;
        bits.forEach((b, i) => {
          at.set(c.x + b.dx * c.size * spread, c.y + (b.dy + 0.06 * t) * c.size, c.z + b.dz * c.size * spread);
          q.copy(world.camera.quaternion).multiply(turn.setFromAxisAngle(forward, b.roll));
          const s = c.size * b.k * grow;
          mesh.setMatrixAt(i, m.compose(at, q, size.set(s, s, s)));
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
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
