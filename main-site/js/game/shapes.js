import { BufferGeometry, Color, Float32BufferAttribute } from "../../vendor/three.min.js";

// Several smooth shapes as one, each in its own colour.
export function painted(...parts) {
  const all = new BufferGeometry(), position = [], normal = [], color = [];
  for (const [shape, hex] of parts) {
    const g = shape.index ? shape.toNonIndexed() : shape, c = new Color(hex);
    position.push(...g.attributes.position.array);
    normal.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) color.push(c.r, c.g, c.b);
  }
  for (const [name, points] of Object.entries({ position, normal, color })) all.setAttribute(name, new Float32BufferAttribute(points, 3));
  return all;
}
