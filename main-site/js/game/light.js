// The Light line: a ball of light that runs as a glowing streak and leaves a trail of beads,
// in its own rainbow colours whatever the level's are.

import {
  BufferGeometry, CanvasTexture, Color, DynamicDrawUsage, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector3,
} from "../../vendor/three.min.js";

const MOST = 100; // beads at a time
const EVERY = 0.25; // from one bead to the next
const LIFE = 1.9; // seconds a bead lasts
const GROWS = 0.13; // and takes to reach its full size, so the front is a soft tip
const RAINBOW = 5; // seconds to go once round the colours
const BALL = 0.37, WIDE = 0.4, SMALL = 0.1; // half widths: waiting, just behind the tip and at the tail's end
const GLITTER = 3; // specks at the rim of each bead
const SQUARE = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const right = new Vector3(), up = new Vector3(), eye = new Vector3(), away = new Vector3(), at = new Vector3(), ink = new Color();

// Left half: a soft glow. Right half: a disc with a crisp rim.
function dots() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const g = canvas.getContext("2d");
  for (const [x, stops] of [
    [64, [[0, 1], [0.35, 0.85], [0.6, 0.42], [0.82, 0.12], [1, 0]]],
    [192, [[0, 1], [0.86, 1], [1, 0]]],
  ]) {
    const fill = g.createRadialGradient(x, 64, 0, x, 64, 60);
    for (const [k, a] of stops) fill.addColorStop(k, `rgba(255,255,255,${a})`);
    g.fillStyle = fill;
    g.fillRect(x - 64, 0, 128, 128);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

export class Light {
  constructor() {
    this.head = new Group();
    const count = MOST * (2 + GLITTER) + 6;
    const geo = (this.geo = new BufferGeometry());
    for (const [name, size] of [["position", 3], ["color", 4], ["uv", 2]]) {
      geo.setAttribute(name, new Float32BufferAttribute(new Float32Array(count * 4 * size), size).setUsage(DynamicDrawUsage));
    }
    geo.setIndex(Array.from({ length: count }, (_, i) => [0, 1, 2, 0, 2, 3].map((n) => i * 4 + n)).flat());
    this.map = dots();
    this.glow = new Mesh(geo, new MeshBasicMaterial({ map: this.map, vertexColors: true, transparent: true, depthWrite: false, side: 2 }));
    this.glow.frustumCulled = false;
    this.glow.renderOrder = 5;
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
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    eye.setFromMatrixPosition(camera.matrixWorld);
    this.n = 0;

    // Colour first, then the white-hot middle over it, each from the oldest to the newest
    const size = (b) => Math.min(1, b.age / GROWS) * (SMALL + (WIDE - SMALL) * (1 - Math.min(1, b.age / (LIFE * 0.75))) ** 1.2) * Math.min(1, (LIFE - b.age) / 0.35);
    for (const b of this.beads) {
      const r = size(b), fresh = 1 - b.age / LIFE;
      this.dot(b, r * 1.45, ink.setHSL(b.turn, 1, 0.55), 0.6 + 0.3 * fresh);
      if (b.ball) this.ball(b, BALL * fresh, b.turn);
    }
    for (const b of this.beads) {
      const r = size(b), fresh = Math.max(0, 1 - b.age / (LIFE * 0.6));
      this.dot(b, r * (0.6 + 0.2 * fresh), ink.setHSL(b.turn, 1, 0.68 + 0.24 * fresh), 0.9);
      if (calm || b.ball) continue;
      for (let i = 0; i < GLITTER; i++) {
        // Each speck keeps its place for a moment, then jumps to another
        const s = Math.abs(Math.sin((b.n * 7 + i * 3 + Math.floor(b.age * 14 + i / GLITTER) * 5) * 12.9898) * 43758.5453) % 1, a = s * 44;
        at.set(b.x, b.y, b.z).addScaledVector(right, Math.cos(a) * r * 1.05).addScaledVector(up, Math.sin(a) * r * 1.05);
        this.dot(at, 0.022 + 0.018 * s, ink.setHSL(b.turn, 1, 0.92), 0.9 * Math.min(1, r / 0.2), 1);
      }
    }
    if (this.head.visible) {
      const p = this.head.position;
      if (this.waits) this.ball(p, BALL, this.turn);
      else this.dot(p, 0.16, ink.setHSL(this.turn, 1, 0.8), 0.9);
    }
    this.geo.setDrawRange(0, this.n * 6);
    for (const name of ["position", "color", "uv"]) this.geo.attributes[name].needsUpdate = true;
  }

  ball(p, r, turn) {
    this.dot(p, r * 1.9, ink.setHSL(turn, 1, 0.6), 0.55);
    this.dot(p, r * 1.12, ink.setHSL(turn, 1, 0.72), 1, 1);
    this.dot(p, r, ink.setHSL(turn, 1, 0.97), 1, 1);
  }

  // One round light facing the camera, brought a little nearer to it so the ground doesn't cut it.
  dot(p, r, colour, alpha, disc = 0) {
    const { position, color, uv } = this.geo.attributes, first = this.n++ * 4;
    const far = away.copy(eye).sub(p).length(), k = 0.6 / far, size = r * (1 - k);
    const x = p.x + away.x * k, y = p.y + away.y * k, z = p.z + away.z * k;
    SQUARE.forEach(([a, b], i) => {
      const n = first + i;
      position.setXYZ(n, x + (right.x * a + up.x * b) * size, y + (right.y * a + up.y * b) * size, z + (right.z * a + up.z * b) * size);
      color.setXYZW(n, colour.r, colour.g, colour.b, alpha);
      uv.setXY(n, (disc + 0.5 + a * 0.47) / 2, 0.5 + b * 0.47);
    });
  }

  dispose() {
    this.map.dispose();
    this.glow.material.dispose();
  }
}
