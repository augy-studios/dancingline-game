// The 3D side of the tapping screen: the path that the taps make, drawn the way the path tool draws one.
// With a level it is that level with its new path; a song on its own gets a plain one.

import { airOf, applyDrafts, LEAST, limits, tapBeat } from "../admin/draft.js";
import { PathView } from "../admin/path-view.js";
import { compileLevel } from "../game/level.js";
import { clean, toDef } from "../made/format.js";
import { el } from "../session.js";

const GROW = 0.1; // beats the line runs before more of the path shows
const LOOK_BACK = 24; // beats of trail laid again after a tap
const RUN_IN = 3; // beats on the last straight of a plain level

// A plain level as long as the song. Beat 0 is the start of the file.
function plain({ bpm, seconds }) {
  const beats = Math.max(12, (seconds * bpm) / 60);
  const straights = Array.from({ length: Math.floor((beats - RUN_IN) / 4) }, () => 4);
  return toDef(clean({
    v: 1, name: "Tap map", maker: "", seed: 1, song: { id: null, base: null, bpm, from: 0 },
    speed: 11, width: 2.8, start: 0, dir: 0, thick: 1.2, ground: -7, water: null, track: [...straights, RUN_IN],
    rise: [], looks: [], things: [], moves: [],
    cameras: [{ beat: 0, over: 0, kind: "3d", yaw: 45, pitch: 48, dist: 42, lead: 7 }],
  }));
}

let shared = null; // one picture for every opening, as browsers only allow a few

export class TapView {
  constructor() {
    this.canvas = el("canvas", { ariaHidden: "true" });
    this.path = null;
  }

  // Fills `box` with the picture. Resolves to null where 3D can't be drawn; the taps work without it.
  static async open(box, { def, bpm, seconds }) {
    shared ??= new TapView();
    try {
      box.prepend(shared.canvas);
      await shared.load(def ?? plain({ bpm, seconds }), !def);
      return shared;
    } catch (err) {
      console.error(err);
      shared.canvas.remove();
      shared = null;
      return null;
    }
  }

  async load(def, bare) {
    this.path ??= new PathView(this.canvas);
    Object.assign(this, { def, bare, beat: null, laid: -Infinity, take: null });
    await this.path.load(def, { silent: true });
    this.level = this.path.level;
    if (bare) {
      // The marks of how far along you are stand on the path as it was.
      for (const m of this.path.world.marks) m.mesh.visible = false;
      this.path.world.marks = [];
    }
    this.path.air = this.air = airOf(def);
    this.limits = limits(def);
    this.path.size = "";
    this.path.fit();
  }

  close() {
    this.canvas.remove();
  }

  // Where a second of the song is in the level, kept inside it
  beatOf(time) {
    const beat = (time - (this.def.song.from ?? 0)) / this.level.spb;
    return Math.max(this.limits.start, Math.min(this.limits.end, beat));
  }

  /*
   * Lays the path through `taps`, in seconds of the song. `take` is where a take began, while tapping:
   * from there on only the new taps count, and the path grows with the line.
   */
  lay(taps, take = null) {
    const { start, last } = this.limits;
    const whole = this.bare ? { from: start, to: last } : this.reach(taps, take);
    this.take = take === null ? null : this.beatOf(take);
    let line = this.level;
    if (whole) {
      const turns = [];
      for (const t of taps) {
        const raw = (t - (this.def.song.from ?? 0)) / this.level.spb;
        const at = tapBeat(raw, whole.from, whole.to, turns.slice(-2), this.air);
        if (at !== null) turns.push(at);
      }
      line = compileLevel(applyDrafts(this.def, [{ ...whole, turns, taps: [], snap: "off" }]));
    }
    this.path.line = this.line = line;
    this.ranges = whole ? [[whole.from, whole.to]] : [];
    this.laid = -Infinity;
    if (this.beat === null) return;
    // The picture carries on from where it is: only the trail is laid again.
    const { world } = this.path, eye = world.focus.clone(), now = this.beat;
    const from = Math.max(this.limits.start, now - LOOK_BACK);
    this.path.restart(from);
    if (now > from) this.path.trail(from, now);
    if (take === null) world.snapCamera(this.path.spot(now));
    else world.focus.copy(eye);
  }

  // The part the taps cover. Outside it a level keeps its own turns.
  reach(taps, take) {
    const { last } = this.limits;
    const from = this.beatOf(Math.min(taps[0] ?? Infinity, take ?? Infinity));
    const to = take === null ? Math.min(last, this.beatOf(taps.at(-1) ?? -Infinity)) : last;
    return to - from > LEAST ? { from, to } : null;
  }

  // Draws the line at a second of the song. `wall` is the time since the last picture.
  draw(time, wall = 0) {
    this.path.fit();
    const beat = this.beatOf(time), { path } = this;
    if (this.beat === null || beat < this.beat || beat - this.beat > 2) path.restart(beat);
    else if (beat > this.beat) path.trail(this.beat, beat);
    this.beat = beat;
    const growing = this.take !== null;
    if (this.laid === -Infinity || (growing && beat - this.laid > GROW)) {
      this.laid = beat;
      path.show(this.line, this.ranges, growing ? Math.max(this.take, beat) : Infinity);
      if (this.bare) path.old.count = 0; // no path was there before
    }
    path.draw(beat, wall);
  }
}
