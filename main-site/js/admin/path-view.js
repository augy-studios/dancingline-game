// The 3D side of the path tool: the level as it is, the drafted path over it, and the song.

import { BoxGeometry, MeshBasicMaterial } from "../../vendor/three.min.js";
import { AudioEngine } from "../game/audio.js";
import { compileLevel, pointAt } from "../game/level.js";
import { World } from "../game/world.js";
import { settings } from "../store.js";
import { airborne, ribbon } from "./draft.js";

const MOST = 6000;
const NONE = new Set();
const DRAFT = "#ff1f9c", MOVED = "#ff8fcf";

export class PathView {
  constructor(canvas) {
    this.canvas = canvas;
    const world = (this.world = new World(canvas));
    this.audio = new AudioEngine();
    this.audio.setVolumes(settings.music / 100, settings.sfx / 100);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    world.calm = calm.matches;
    calm.addEventListener("change", () => { world.calm = calm.matches; });
    const flat = (color, opacity, more) => new MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, fog: false, ...more });
    const layer = (material, order) => {
      const mesh = world.instanced(new BoxGeometry(1, 1, 1), material, MOST);
      mesh.count = 0;
      mesh.renderOrder = order;
      world.scene.add(mesh);
      return mesh;
    };
    this.old = layer(flat("#ffffff", 0.3, { fog: true }), 50);
    this.moved = layer(flat(MOVED, 0.45), 51);
    this.bright = layer(flat(DRAFT, 0.7), 52);
    // A second, weaker pass shows the draft through anything in front of it.
    this.through = layer(flat(DRAFT, 0.2, { depthTest: false }), 53);
    this.dots = layer(flat("#ffffff", 0.95, { depthTest: false }), 54);
    this.hidden = [];
    // Path that comes in as the line gets near is put back every frame, so it is taken out again.
    const raise = world.raise.bind(world);
    world.raise = (beat) => {
      raise(beat);
      for (const p of this.hidden) world.hide(p);
    };
    this.size = "";
  }

  // Builds the level as it is now and gets its song, unless something else plays that.
  // Call from a tap, so sound is allowed.
  async load(def, { silent = false } = {}) {
    if (!silent) this.audio.unlock();
    this.def = def;
    this.hidden = [];
    const level = (this.level = compileLevel(def));
    this.world.build(level, settings.line);
    this.world.setGraphics(settings.graphics, settings.post);
    this.air = [];
    this.show(level, []);
    this.song = silent ? null : await this.audio.prepare(level);
  }

  fit() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    const size = `${Math.round(box.width)}x${Math.round(box.height)}`;
    if (!box.width || !box.height || size === this.size) return false;
    this.size = size;
    this.world.resize(box.width, box.height);
    return true;
  }

  place(mesh, list) {
    mesh.count = Math.min(MOST, list.length);
    for (let i = 0; i < mesh.count; i++) this.world.place(mesh, i, ...list[i]);
    mesh.instanceMatrix.needsUpdate = true;
  }

  // `line` is the level with the drafts in, `ranges` their [from, to]. `upto` cuts it where the line has got to.
  show(line, ranges, upto = Infinity) {
    const { world } = this;
    this.line = line;
    for (const p of this.hidden) world.place(p.mesh, p.i, p.x, p.y, p.z, p.w, p.h, p.d), (p.mesh.instanceMatrix.needsUpdate = true);
    const first = ranges.length ? Math.min(...ranges.map(([a]) => a)) : Infinity;
    this.hidden = world.laid.filter((p) => p.beat >= first - 0.01);
    for (const p of this.hidden) world.hide(p);
    // The present path, faint: a thin top and a little of its side
    this.place(this.old, this.hidden.map((p) => [p.x, p.y + (p.under ? -p.h / 2 : p.h / 2) - 0.2, p.z, p.w, 0.36, p.d]));

    const bright = [], moved = [], dots = [];
    const slab = (list, p, high, lift) => list.push([p.x, p.y + lift, p.z, p.w, high, p.d]);
    let done = first;
    for (const [from, to] of ranges) {
      for (const p of ribbon(line, done, Math.min(from, upto))) slab(moved, p, 0.08, 0.05);
      for (const p of ribbon(line, from, Math.min(to, upto))) slab(bright, p, 0.12, 0.08);
      for (const t of line.turns) {
        if (t.beat >= from - 1e-3 && t.beat <= Math.min(to, upto) + 1e-3) dots.push([t.x, this.spot(t.beat, line).y + 0.2, t.z, 0.34, 0.12, 0.34]);
      }
      done = to;
    }
    if (ranges.length) for (const p of ribbon(line, done, Math.min(line.beats, upto))) slab(moved, p, 0.08, 0.05);
    this.place(this.bright, bright);
    this.place(this.through, bright);
    this.place(this.moved, moved);
    this.place(this.dots, dots);
  }

  // Where the drafted line is at a beat
  spot(beat, line = this.line) {
    const p = pointAt(line, beat);
    const seg = line.segments.findLast((s) => s.beat <= beat) ?? line.segments[0];
    const a = (beat - seg.beat) * line.upb;
    return { x: p.x, y: seg.heightAt(a), z: p.z, dir: p.dir, up: seg.upAt(a), grounded: !airborne(this.air, beat), crashed: false };
  }

  // Lays the trail from one beat to a later one, corner by corner.
  trail(from, to) {
    const { world, line } = this;
    let last = from;
    const reach = (beat, corner) => {
      const p = this.spot(beat);
      if (p.grounded || world.skin.floats) world.trailTo(p.x, p.y, p.z, (beat - last) * line.upb, p.up);
      else world.trailBreak();
      if (corner) {
        world.corner(p.x, p.y, p.z, p.up);
        world.trailBreak();
        world.trailTo(p.x, p.y, p.z, 0, p.up);
      }
      last = beat;
    };
    for (const t of line.turns) if (t.beat > from && t.beat <= to) reach(t.beat, true);
    // Longer stretches are walked, so stamped lines and jumps come out whole.
    while (to - last > 0.25) reach(last + 0.25);
    reach(to);
  }

  restart(beat) {
    this.world.clearTrail();
    this.world.snapCamera(this.spot(beat));
    const p = this.spot(beat);
    if (p.grounded) this.world.trailTo(p.x, p.y, p.z, 0, p.up);
  }

  draw(beat, wall = 0) {
    this.world.update(wall, {
      player: this.spot(beat), beat, state: "playing", gemsTaken: NONE, gemsSpent: NONE, lit: NONE, used: NONE, showGuides: false, ghosts: [],
    });
  }

  // Plays the song from the sound that belongs to `beat`, if it has begun by then.
  play(beat, offset) {
    const at = beat * this.level.spb - offset - this.level.begin;
    if (at < 0) return false;
    this.audio.play(this.song, at);
    return true;
  }

  // Where the heard song puts the line, in seconds of the level, or null
  heard(offset) {
    const t = this.audio.time();
    return t === null || t <= 0.05 ? null : t + this.level.begin + offset;
  }

  stop() {
    this.audio.stop(0.1);
  }
}
