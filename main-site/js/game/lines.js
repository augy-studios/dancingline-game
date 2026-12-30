// The playable lines. `trail` is "box" for one solid tail, "stamps" for a row of repeated shapes,
// or "light" for the ball of light in light.js. `life` is how many seconds a shape lasts,
// and `floats` keeps the trail going through the air.

import {
  BoxGeometry, BufferGeometry, CylinderGeometry, DodecahedronGeometry, Float32BufferAttribute, SphereGeometry,
} from "../../vendor/three.min.js";

// A stalagmite one unit tall: a fluted shaft, fullest a third of the way up, drawn to a point.
function stalagmite(wide) {
  const shaft = new CylinderGeometry(1, 1, 1, 7, 6).translate(0, 0.5, 0);
  const p = shaft.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const r = wide * (y < 0.35 ? 0.72 + 0.8 * y : 1 - ((y - 0.35) / 0.65) ** 1.7 * 0.94);
    p.setX(i, p.getX(i) * r);
    p.setZ(i, p.getZ(i) * r);
  }
  return faceted(shaft);
}

// Several shapes as one, each face flat.
function faceted(...shapes) {
  const points = shapes.flatMap((g) => [...(g.index ? g.toNonIndexed() : g).attributes.position.array]);
  const all = new BufferGeometry();
  all.setAttribute("position", new Float32BufferAttribute(points, 3));
  all.computeVertexNormals();
  return all;
}

export const LINES = [
  {
    id: "cube", name: "Cube", note: "The classic",
    trail: "box", size: 0.9, height: 0.9,
    head: () => new BoxGeometry(0.9, 0.9, 0.9), lift: 0.45,
  },
  {
    id: "stalagmite", name: "Stalagmite", note: "Rocky spikes",
    trail: "stamps", every: 0.42, lift: 0.2, spin: 1.3, wobble: 0.5, life: 0.95, floats: true,
    head: () => faceted(
      new DodecahedronGeometry(0.4).scale(1, 0.8, 1), stalagmite(0.18).scale(1, 1.45, 1).rotateZ(0.06).translate(0, 0.05, 0)
    ), headLift: 0.3,
    stamp: () => new DodecahedronGeometry(0.33).scale(1, 0.85, 1),
    spike: () => stalagmite(0.15),
  },
  {
    id: "beads", name: "Beads", note: "Round beads",
    trail: "stamps", every: 0.86, lift: 0.4, spin: 0, wobble: 0,
    head: () => new SphereGeometry(0.52, 16, 12), headLift: 0.52,
    stamp: () => new SphereGeometry(0.4, 12, 9),
  },
  {
    id: "ribbon", name: "Ribbon", note: "Thin and flat",
    trail: "box", size: 0.55, height: 0.14,
    head: () => new BoxGeometry(0.7, 0.7, 0.7), lift: 0.35,
  },
  { id: "light", name: "Light", note: "Rainbow glow", trail: "light", lift: 0.36, floats: true },
];

export const lineById = (id) => LINES.find((l) => l.id === id) || LINES[0];
