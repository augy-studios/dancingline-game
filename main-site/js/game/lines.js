// The playable lines. `trail` is "box" for one solid tail,
// or "stamps" for a row of repeated shapes.

import { BoxGeometry, ConeGeometry, OctahedronGeometry, SphereGeometry } from "../../vendor/three.min.js";

export const LINES = [
  {
    id: "cube", name: "Cube", note: "The classic solid tail",
    trail: "box", size: 0.9, height: 0.9,
    head: () => new BoxGeometry(0.9, 0.9, 0.9), lift: 0.45,
  },
  {
    id: "icicle", name: "Icicle", note: "Leaves a row of spikes",
    trail: "stamps", every: 0.72, lift: 0.75, spin: 0.7, wobble: 0.4,
    head: () => new OctahedronGeometry(0.62), headLift: 0.62,
    stamp: () => new ConeGeometry(0.42, 1.5, 5),
  },
  {
    id: "beads", name: "Beads", note: "A string of round beads",
    trail: "stamps", every: 0.86, lift: 0.4, spin: 0, wobble: 0,
    head: () => new SphereGeometry(0.52, 16, 12), headLift: 0.52,
    stamp: () => new SphereGeometry(0.4, 12, 9),
  },
  {
    id: "ribbon", name: "Ribbon", note: "Thin, flat and quick to read",
    trail: "box", size: 0.55, height: 0.14,
    head: () => new BoxGeometry(0.7, 0.7, 0.7), lift: 0.35,
  },
];

export const lineById = (id) => LINES.find((l) => l.id === id) || LINES[0];
