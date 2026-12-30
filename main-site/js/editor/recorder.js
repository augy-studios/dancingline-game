// Making a path by playing: the line runs with no path, and one appears under it.

import { BoxGeometry, Group } from "../../vendor/three.min.js";
import { GRAVITY } from "../game/level.js";

const MOST = 500;
const THIN = 0.5;

export class Recorder {
  // Starts on `level` at a beat. `air` is how long jumps last, in beats.
  constructor(world, level, beat, { air = 1, thick = 1 } = {}) {
    Object.assign(this, { world, level, from: beat, air, thick, time: beat * level.spb });
    this.turns = [];
    this.marks = [];
    let seg = level.segments[0];
    for (const s of level.segments.slice(0, -1)) if (s.beat <= beat + 1e-6) seg = s;
    const a = (beat - seg.beat) * level.upb;
    this.dir = seg.dir;
    this.up = seg.upAt(a);
    this.base = seg.heightAt(a);
    this.y = this.base;
    this.x = seg.x + (seg.dir ? 0 : a);
    this.z = seg.z + (seg.dir ? a : 0);
    this.half = level.def.width / 2;
    this.leap = null;

    // What was there from here on is out of sight until the recording ends.
    this.mesh = world.instanced(new BoxGeometry(1, 1, 1), world.mat.path, MOST);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    world.root.add(this.mesh);
    this.hidden = [];
    for (const p of world.laid) if (p.beat > seg.beat - 0.01) world.hide(p);
    // Moved to a group that isn't drawn, as the world shows and hides them itself.
    this.away = new Group();
    for (const o of [world.gems, world.pads, ...world.halves.map((h) => h.mesh), ...world.marks.flatMap((m) => [m.sign, m.mesh]), ...world.crowns.map((c) => c.group)]) {
      if (!o?.parent) continue;
      this.hidden.push([o, o.parent]);
      this.away.add(o);
    }
    this.pieces = 0;
    this.corner(seg.x, seg.z);
  }

  get beat() {
    return this.time / this.level.spb;
  }

  corner(x, z) {
    this.start = { x, z, i: this.pieces++ % MOST };
  }

  lay() {
    const { start: s, half: h, up } = this;
    const x0 = Math.min(s.x, this.x) - h, x1 = Math.max(s.x, this.x) + h, z0 = Math.min(s.z, this.z) - h, z1 = Math.max(s.z, this.z) + h;
    const deep = up < 0 ? THIN : this.thick;
    // A little lower at each corner, so two tops never flicker through each other
    const top = (up < 0 ? this.base + THIN : this.base) - (s.i % 2) * 0.004;
    this.world.place(this.mesh, s.i, (x0 + x1) / 2, top - deep / 2, (z0 + z1) / 2, x1 - x0, deep, z1 - z0);
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  // Up to a moment of the song, in seconds from beat 0
  moveTo(time) {
    if (time <= this.time) return;
    const far = (time - this.time) * this.level.def.speed;
    this.time = time;
    if (this.dir) this.z += far;
    else this.x += far;
    if (this.leap) {
      const { at, vy, g, long, from } = this.leap;
      const t = time - at;
      if (t < long) this.y = from + vy * t - (g * t * t) / 2;
      else {
        this.y = this.base;
        this.leap = null;
        this.corner(this.x, this.z);
        this.world.trailBreak();
      }
    }
    if (!this.leap) {
      this.lay();
      this.world.trailTo(this.x, this.y, this.z, far, this.up);
    }
  }

  turn() {
    if (this.leap) return false;
    this.turns.push(this.beat);
    this.lay();
    this.dir = 1 - this.dir;
    this.corner(this.x, this.z);
    this.world.corner(this.x, this.y, this.z, this.up);
    this.world.trailBreak();
    return true;
  }

  // Up and down again, or through to the other side of the path
  jump(flip = false) {
    if (this.leap) return false;
    const long = this.air * this.level.spb, dy = flip ? -THIN * this.up : 0;
    const g = GRAVITY * this.up * (flip ? -1 : 1);
    this.leap = { at: this.time, vy: dy / long + (g * long) / 2, g, long, from: this.y };
    this.marks.push(flip ? { kind: "flip", b: this.beat, air: this.air } : { kind: "jump", b: this.beat, air: this.air, dy: 0, high: null });
    this.base += dy;
    if (flip) this.up = -this.up;
    this.world.trailBreak();
    return true;
  }

  drop(kind) {
    this.marks.push({ kind, b: this.beat });
    return true;
  }

  get player() {
    const { x, y, z, dir, up } = this;
    return { x, y, z, dir, up, grounded: !this.leap, crashed: false };
  }

  end() {
    this.world.root.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.dispose();
    for (const [o, parent] of this.hidden) parent.add(o);
  }
}
