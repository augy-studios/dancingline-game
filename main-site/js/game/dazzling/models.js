// The few borrowed models: a horse, coaster cars and stalls, packed into one small file.
// Positions are 16 bit whole numbers times `s`, with one colour for each triangle.

import { BufferGeometry, Color, Float32BufferAttribute } from "../../../vendor/three.min.js";

const FILE = new URL("../../../models/dazzling/funfair.json", import.meta.url);
let loading = null;

const bytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

function geometry({ s, colours, p, c }) {
  const points = new Int16Array(bytes(p).buffer);
  const shades = colours.map((hex) => new Color(hex).toArray());
  const tint = [];
  for (const i of bytes(c)) tint.push(...shades[i], ...shades[i], ...shades[i]);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(Float32Array.from(points, (v) => v * s), 3));
  geo.setAttribute("color", new Float32BufferAttribute(tint, 3));
  geo.computeVertexNormals();
  return geo;
}

// Resolves to the file, or to nothing if it can't be had. The level plays either way.
function load() {
  loading ??= fetch(FILE)
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error(res.status))))
    .catch((err) => {
      console.warn("models failed to load:", err);
      loading = null;
      return null;
    });
  return loading;
}

export const model = (name) => load().then((file) => (file?.[name] ? geometry(file[name]) : null));
