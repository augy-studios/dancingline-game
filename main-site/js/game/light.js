// The Light line: a ball of light that runs as a glowing streak and leaves a trail of beads,
// in its own rainbow colours whatever the level's are.

import { Color, Group, Vector3 } from "../../vendor/three.min.js";
import { Dots } from "./dots.js";

const MOST = 100; // beads at a time
const EVERY = 0.25; // from one bead to the next
const LIFE = 1.9; // seconds a bead lasts
const GROWS = 0.13; // and takes to reach its full size, so the front is a soft tip
const RAINBOW = 5; // seconds to go once round the colours
const BALL = 0.37, WIDE = 0.4, SMALL = 0.1; // half widths: waiting, just behind the tip and at the tail's end
const GLITTER = 3; // specks at the rim of each bead
const at = new Vector3(), ink = new Color();

export class Light {
  constructor() {
    this.head = new Group();
    this.dots = new Dots(MOST * (2 + GLITTER) + 6);
    this.rest = this.dots.mesh;
    this.turn = 0.33; // green
    this.clear();
  }

  get colour() {
    return new Color().setHSL(this.turn, 1, 0.6);
  }

  clear() {
    this.beads = [];
    this.last = null;
    this.waits = true;
    this.count = 0;
  }

  // Lays beads all the way from the last one, evenly spaced. The ball itself stays behind as the first.
  lay(x, y, z) {
    if (!this.last) this.last = { x, y, z };
    const { last } = this, dx = x - last.x, dy = y - last.y, dz = z - last.z, far = Math.hypot(dx, dy, dz);
    if (this.waits && far > 0) {
      this.waits = false;
      this.beads.push({ ...last, turn: this.turn, age: 0, n: 0, ball: true });
    }
    for (let d = EVERY; d <= far; d += EVERY) {
      const k = d / far;
      this.beads.push({ x: last.x + dx * k, y: last.y + dy * k, z: last.z + dz * k, turn: this.turn, age: 0, n: ++this.count });
    }
    const k = far ? (Math.floor(far / EVERY) * EVERY) / far : 0;
    this.last = { x: last.x + dx * k, y: last.y + dy * k, z: last.z + dz * k };
    if (this.beads.length > MOST) this.beads.splice(0, this.beads.length - MOST);
  }

  update(dt, camera, calm) {
    this.turn = (this.turn + dt / RAINBOW) % 1;
    for (const b of this.beads) b.age += dt;
    this.beads = this.beads.filter((b) => b.age < LIFE);
    const { dots } = this;
    dots.begin(camera);

    // Colour first, then the white-hot middle over it, each from the oldest to the newest
    const size = (b) => Math.min(1, b.age / GROWS) * (SMALL + (WIDE - SMALL) * (1 - Math.min(1, b.age / (LIFE * 0.75))) ** 1.2) * Math.min(1, (LIFE - b.age) / 0.35);
    for (const b of this.beads) {
      const r = size(b), fresh = 1 - b.age / LIFE;
      dots.dot(b, r * 1.45, ink.setHSL(b.turn, 1, 0.55), 0.6 + 0.3 * fresh);
      if (b.ball) this.ball(b, BALL * fresh, b.turn);
    }
    for (const b of this.beads) {
      const r = size(b), fresh = Math.max(0, 1 - b.age / (LIFE * 0.6));
      dots.dot(b, r * (0.6 + 0.2 * fresh), ink.setHSL(b.turn, 1, 0.68 + 0.24 * fresh), 0.9);
      if (calm || b.ball) continue;
      for (let i = 0; i < GLITTER; i++) {
        // Each speck keeps its place for a moment, then jumps to another
        const s = Math.abs(Math.sin((b.n * 7 + i * 3 + Math.floor(b.age * 14 + i / GLITTER) * 5) * 12.9898) * 43758.5453) % 1, a = s * 44;
        at.set(b.x, b.y, b.z).addScaledVector(dots.right, Math.cos(a) * r * 1.05).addScaledVector(dots.up, Math.sin(a) * r * 1.05);
        dots.dot(at, 0.022 + 0.018 * s, ink.setHSL(b.turn, 1, 0.92), 0.9 * Math.min(1, r / 0.2), 1);
      }
    }
    if (this.head.visible) {
      const p = this.head.position;
      if (this.waits) this.ball(p, BALL, this.turn);
      else dots.dot(p, 0.16, ink.setHSL(this.turn, 1, 0.8), 0.9);
    }
    dots.end();
  }

  ball(p, r, turn) {
    const { dots } = this;
    dots.dot(p, r * 1.9, ink.setHSL(turn, 1, 0.6), 0.55);
    dots.dot(p, r * 1.12, ink.setHSL(turn, 1, 0.72), 1, 1);
    dots.dot(p, r, ink.setHSL(turn, 1, 0.97), 1, 1);
  }

  dispose() {
    this.dots.dispose();
  }
}
