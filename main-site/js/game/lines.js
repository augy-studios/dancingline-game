// The playable lines. `trail` is "box" for one solid tail,
// or "stamps" for a row of repeated shapes. `life` is how many seconds a shape lasts,
// and `floats` keeps the trail going through the air.

import { BoxGeometry, ConeGeometry, DodecahedronGeometry, SphereGeometry } from "../../vendor/three.min.js";

export const LINES = [
  {
    id: "cube", name: "Cube", note: "The classic solid tail",
    trail: "box", size: 0.9, height: 0.9,
    head: () => new BoxGeometry(0.9, 0.9, 0.9), lift: 0.45,
  },
  {
    id: "stalagmite", name: "Stalagmite", note: "Rock spikes that sink away",
    trail: "stamps", every: 0.42, lift: 0.2, spin: 1.3, wobble: 0.5, life: 0.95, floats: true,
    head: () => new DodecahedronGeometry(0.36), headLift: 0.3,
    stamp: () => new DodecahedronGeometry(0.33).scale(1, 0.85, 1),
    spike: () => new ConeGeometry(0.21, 1, 5).translate(0, 0.5, 0),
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
