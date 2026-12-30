// The coloured handles that move, turn and size what is selected, one for each of X, Y and Z.

import { ConeGeometry, CylinderGeometry, BoxGeometry, Group, Mesh, MeshBasicMaterial, TorusGeometry, Vector3 } from "../../vendor/three.min.js";

const COLOURS = ["#ef4a4a", "#46b946", "#3f7cf0"];
const HOT = "#ffd23a";
const AXES = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
const REACH = 0.14; // of the distance to the camera

// Turns a shape that points up so it points along an axis.
function point(geo, axis) {
  if (axis === 0) geo.rotateZ(-Math.PI / 2);
  if (axis === 2) geo.rotateX(Math.PI / 2);
  return geo;
}

export class Gizmo {
  constructor(scene) {
    this.group = new Group();
    this.group.visible = false;
    this.way = "move";
    this.parts = { move: [], turn: [], size: [] };
    const make = (way, axis, look, grip) => {
      const mat = (o) => new MeshBasicMaterial({ color: axis < 0 ? "#ffffff" : COLOURS[axis], depthTest: false, depthWrite: false, transparent: true, fog: false, ...o });
      const seen = look.map((geo) => new Mesh(geo, mat()));
      // A wider shape that isn't drawn, so fingers can catch it
      const hold = new Mesh(grip, mat({ opacity: 0 }));
      for (const m of [...seen, hold]) { m.renderOrder = 60; m.frustumCulled = false; this.group.add(m); }
      this.parts[way].push({ axis, seen, hold });
    };
    for (const a of [0, 1, 2]) {
      const rod = () => point(new CylinderGeometry(0.018, 0.018, 0.8, 6).translate(0, 0.4, 0), a);
      const grip = () => point(new CylinderGeometry(0.13, 0.13, 1.05, 6).translate(0, 0.6, 0), a);
      make("move", a, [rod(), point(new ConeGeometry(0.075, 0.24, 12).translate(0, 0.9, 0), a)], grip());
      make("size", a, [rod(), point(new BoxGeometry(0.14, 0.14, 0.14).translate(0, 0.85, 0), a)], grip());
      const ring = (r) => {
        const geo = new TorusGeometry(0.85, r, 6, 48);
        if (a === 0) geo.rotateY(Math.PI / 2);
        if (a === 1) geo.rotateX(Math.PI / 2);
        return geo;
      };
      make("turn", a, [ring(0.016)], ring(0.1));
    }
    make("size", -1, [new BoxGeometry(0.2, 0.2, 0.2)], new BoxGeometry(0.34, 0.34, 0.34));
    scene.add(this.group);
    this.setWay("move");
  }

  setWay(way) {
    this.way = way;
    for (const [key, parts] of Object.entries(this.parts)) for (const p of parts) for (const m of [...p.seen, p.hold]) m.visible = key === way;
  }

  // At a place in the level, or null to hide it. It keeps the same size on screen.
  put(at, camera) {
    this.group.visible = Boolean(at);
    if (!at) return;
    this.group.position.set(...at);
    const far = camera.position.distanceTo(this.group.position) * Math.tan((camera.fov * Math.PI) / 360) * 2;
    this.group.scale.setScalar(Math.max(0.2, far * REACH));
    this.group.updateMatrixWorld(true);
  }

  // Which handle is under the pointer: { axis } or null
  hit(ray) {
    if (!this.group.visible) return null;
    const parts = this.parts[this.way];
    const found = ray.intersectObjects(parts.map((p) => p.hold), false)[0];
    return found ? { axis: parts.find((p) => p.hold === found.object).axis } : null;
  }

  light(axis) {
    for (const parts of Object.values(this.parts)) {
      for (const p of parts) for (const m of p.seen) m.material.color.set(p.axis === axis ? HOT : p.axis < 0 ? "#ffffff" : COLOURS[p.axis]);
    }
  }
}

// How far along an axis through `at` the pointer's ray passes closest.
export function along(ray, at, axis) {
  const a = AXES[axis], { origin: o, direction: d } = ray;
  const w = [at[0] - o.x, at[1] - o.y, at[2] - o.z];
  const b = a.x * d.x + a.y * d.y + a.z * d.z;
  const aw = a.x * w[0] + a.y * w[1] + a.z * w[2], dw = d.x * w[0] + d.y * w[1] + d.z * w[2];
  const n = 1 - b * b;
  return n < 1e-4 ? 0 : (b * dw - aw) / n;
}

// Where the ray meets the flat plane through `at` that an axis stands on, or null.
export function onPlane(ray, at, axis) {
  const key = ["x", "y", "z"][axis];
  const { origin: o, direction: d } = ray;
  const t = (at[axis] - o[key]) / d[key];
  return Number.isFinite(t) && t > 0 ? [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t] : null;
}

// The angle, in degrees, of the pointer around an axis through `at`.
export function around(ray, at, axis) {
  const p = onPlane(ray, at, axis);
  if (!p) return null;
  const [u, v] = [[1, 2], [2, 0], [0, 1]][axis];
  return (Math.atan2(p[v] - at[v], p[u] - at[u]) * 180) / Math.PI;
}
