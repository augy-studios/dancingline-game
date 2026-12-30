// The playable lines. `trail` is "box" for one solid tail, "stamps" for a row of repeated shapes,
// or "light" for the ball of light in light.js. `life` is how many seconds a shape lasts,
// and `floats` keeps the trail going through the air. `body` gives a line colours of its own, one shape
// after another, in place of the level's, and `faces` turns its head the way it's going.

import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DodecahedronGeometry, Float32BufferAttribute, SphereGeometry,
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

// Several smooth shapes as one, each in its own colour.
function painted(...parts) {
  const all = new BufferGeometry(), position = [], normal = [], color = [];
  for (const [shape, hex] of parts) {
    const g = shape.toNonIndexed(), c = new Color(hex);
    position.push(...g.attributes.position.array);
    normal.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) color.push(c.r, c.g, c.b);
  }
  for (const [name, points] of Object.entries({ position, normal, color })) all.setAttribute(name, new Float32BufferAttribute(points, 3));
  return all;
}

const ball = (r, x, y, z) => new SphereGeometry(r, 16, 12).translate(x, y, z);

export const LINES = [
  {
    id: "cube", name: "Cube",
    trail: "box", size: 0.9, height: 0.9,
    head: () => new BoxGeometry(0.9, 0.9, 0.9), lift: 0.45,
  },
  {
    id: "stalagmite", name: "Stalagmite",
    trail: "stamps", every: 0.42, lift: 0.2, spin: 1.3, wobble: 0.5, life: 0.95, floats: true,
    head: () => faceted(
      new DodecahedronGeometry(0.4).scale(1, 0.8, 1), stalagmite(0.18).scale(1, 1.45, 1).rotateZ(0.06).translate(0, 0.05, 0)
    ), headLift: 0.3,
    stamp: () => new DodecahedronGeometry(0.33).scale(1, 0.85, 1),
    spike: () => stalagmite(0.15),
  },
  {
    id: "slither", name: "Slither",
    trail: "stamps", every: 0.42, lift: 0.42, spin: 0, wobble: 0, faces: true,
    body: ["#3f68d6", "#33bb2b", "#d93640"],
    head: () => painted(
      [ball(0.55, 0, 0, 0), "#3f68d6"],
      [ball(0.23, -0.25, 0.36, 0.2), "#ffffff"], [ball(0.23, 0.25, 0.36, 0.2), "#ffffff"],
      [ball(0.14, -0.25, 0.47, 0.32), "#0b0b10"], [ball(0.14, 0.25, 0.47, 0.32), "#0b0b10"]
    ), headLift: 0.55,
    stamp: () => new SphereGeometry(0.42, 14, 10),
  },
  {
    id: "ribbon", name: "Ribbon",
    trail: "box", size: 0.55, height: 0.14,
    head: () => new BoxGeometry(0.7, 0.7, 0.7), lift: 0.35,
  },
  { id: "light", name: "Light", trail: "light", lift: 0.36, floats: true },
];

export const lineById = (id) => LINES.find((l) => l.id === id) || LINES[0];
