// Small flat-coloured models from models/skyline/kit.bin, loaded once.
// A file that can't load leaves its places empty.

import { BufferGeometry, Color, Float32BufferAttribute } from "../../../vendor/three.min.js";

let kept = null;

async function read() {
  const res = await fetch(new URL("../../../models/skyline/kit.bin", import.meta.url));
  if (!res.ok) throw new Error(`kit.bin: ${res.status}`);
  const data = await res.arrayBuffer();
  const n = new DataView(data).getUint32(0, true);
  const list = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, n)));
  const c = new Color();
  return new Map(list.map(({ name, tris, scale, at }) => {
    const places = new Int16Array(data, 4 + n + at, tris * 9);
    const paint = new Uint8Array(data, 4 + n + at + tris * 18, tris * 3);
    const pos = Float32Array.from(places, (v) => v * scale);
    const col = new Float32Array(tris * 9);
    for (let i = 0; i < tris; i++) {
      c.setRGB(paint[i * 3] / 255, paint[i * 3 + 1] / 255, paint[i * 3 + 2] / 255, "srgb");
      for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], i * 9 + k * 3);
    }
    return [name, { pos, col }];
  }));
}

export const loadModels = () => (kept ??= read().catch((err) => {
  console.warn("models failed to load:", err);
  kept = null;
  return new Map();
}));

// A model as a new geometry, so a level can throw it away with the rest.
export function geometry({ pos, col }) {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}
