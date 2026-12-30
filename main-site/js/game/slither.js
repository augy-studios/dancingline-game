// The Slither line: a snake that keeps its own length. Its body is dragged along behind the head,
// so it rounds the corners, and dying turns it into glowing pellets from the head down.

import {
  Color, DynamicDrawUsage, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, SphereGeometry, Vector3,
} from "../../vendor/three.min.js";
import { Dots } from "./dots.js";
import { painted } from "./shapes.js";

const BLUE = "#3f68d6", BODY = ["#d93640", "#33bb2b", BLUE];
const PIECES = 15, GAP = 0.52, THICK = 0.43; // the body's balls, from one to the next, and their size
const GONE = 0.15; // seconds for the body to vanish, from the head to the tail
const PELLETS = 6; // for each ball
const GLOWS = ["#ffff5e", "#ffff5e", "#ffd9ff", "#e2ffe0", "#fff27a", "#ffffff"];
const m4 = new Matrix4(), at = new Vector3(), ink = new Color(), white = new Color("#ffffff");
const chance = (n) => Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1;
const ball = (r, x, y, z) => new SphereGeometry(r, 16, 12).translate(x, y, z);

export class Slither {
  constructor() {
    this.skins = [new MeshLambertMaterial({ vertexColors: true }), new MeshLambertMaterial({ flatShading: true })];
    this.head = new Mesh(painted(
      [new IcosahedronGeometry(0.54, 2), BLUE],
      [ball(0.23, -0.25, 0.36, 0.2), "#ffffff"], [ball(0.23, 0.25, 0.36, 0.2), "#ffffff"],
      [ball(0.14, -0.25, 0.47, 0.32), "#0b0b10"], [ball(0.14, 0.25, 0.47, 0.32), "#0b0b10"]
    ), this.skins[0]);
    this.body = new InstancedMesh(new IcosahedronGeometry(THICK, 1), this.skins[1], PIECES);
    this.body.instanceMatrix.setUsage(DynamicDrawUsage);
    this.body.frustumCulled = false;
    for (let i = 0; i < PIECES; i++) this.body.setColorAt(i, ink.set(BODY[i % BODY.length]));
    this.head.castShadow = this.body.castShadow = this.body.receiveShadow = true;
    this.dots = new Dots((PIECES + 1) * PELLETS * 2);
    this.rest = new Group().add(this.body, this.dots.mesh);
    this.clear();
  }

  clear() {
    this.spine = null; // the head's place, then each ball's
    this.dead = null; // seconds since it died
  }

  die() {
    this.dead ??= 0;
  }

  // The head goes there, and every ball is dragged after the one in front, all in small steps.
  lay(x, y, z) {
    if (this.dead !== null) return;
    this.spine ??= Array.from({ length: PIECES + 1 }, () => ({ x, y, z }));
    const [head] = this.spine, from = { ...head };
    const steps = Math.max(1, Math.ceil(Math.hypot(x - from.x, y - from.y, z - from.z) / 0.1));
    for (let s = 1; s <= steps; s++) {
      const k = s / steps;
      head.x = from.x + (x - from.x) * k;
      head.y = from.y + (y - from.y) * k;
      head.z = from.z + (z - from.z) * k;
      for (let i = 1; i <= PIECES; i++) {
        const a = this.spine[i - 1], b = this.spine[i];
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, far = Math.hypot(dx, dy, dz);
        if (far <= GAP) break; // still folded up behind the head
        b.x = a.x + (dx * GAP) / far;
        b.y = a.y + (dy * GAP) / far;
        b.z = a.z + (dz * GAP) / far;
      }
    }
  }

  update(dt, camera, calm) {
    const { spine, dots } = this;
    if (this.dead !== null) {
      this.dead += dt;
      this.head.visible = false;
    }
    for (let i = 0; i < PIECES; i++) {
      const p = spine?.[i + 1], shown = p && (this.dead === null || this.dead < ((i + 1) / PIECES) * GONE);
      this.body.setMatrixAt(i, shown ? m4.makeTranslation(p.x, p.y, p.z) : m4.makeScale(0, 0, 0));
    }
    this.body.instanceMatrix.needsUpdate = true;

    dots.begin(camera);
    if (this.dead !== null && spine) {
      // All the colours first, then the white-hot middles over them
      for (const core of [false, true]) {
        spine.forEach((p, i) => {
          const age = this.dead - (i / PIECES) * GONE;
          if (age <= 0) return;
          const shrink = 1 - 0.62 * Math.min(1, Math.max(0, age - 0.5) / 2.2);
          for (let j = 0; j < PELLETS; j++) {
            const n = i * PELLETS + j + 1, a = chance(n) * 6.28, wander = calm ? 0 : Math.min(1, age / 3) * 0.16;
            const out = Math.sqrt(chance(n + 0.37)) * 0.5 + wander, bob = calm ? 0 : Math.sin(age * 2.4 + n) * 0.05;
            const r = (0.15 + 0.1 * chance(n + 0.71)) * shrink * Math.min(1, age / 0.16 + 0.25);
            at.set(p.x + Math.cos(a) * out, p.y - 0.12 + bob + 0.2 * chance(n + 0.53), p.z + Math.sin(a) * out);
            ink.set(GLOWS[j]);
            if (core) dots.dot(at, r * 0.85, ink.lerp(white, 0.55), 0.95 * Math.min(1, age / 0.2), 1);
            else dots.dot(at, r * 2, ink, 0.6 * Math.min(1, age / 0.2));
          }
        });
      }
    }
    dots.end();
  }

  dispose() {
    this.dots.dispose();
    this.body.dispose();
    for (const m of this.skins) m.dispose();
  }
}
