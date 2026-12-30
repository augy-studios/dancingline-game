// The 3D side of the editor: the level as it stands, free or game camera, picking, playing and recording.

import { ConeGeometry, LineBasicMaterial, LineSegments, BufferGeometry, Float32BufferAttribute, Mesh, MeshBasicMaterial, Raycaster } from "../../vendor/three.min.js";
import { AudioEngine } from "../game/audio.js";
import { Game } from "../game/game.js";
import { compileLevel, pointAt } from "../game/level.js";
import { toDef } from "../made/format.js";
import { settings } from "../store.js";
import { Gizmo } from "./gizmo.js";
import { Recorder } from "./recorder.js";

const NONE = new Set();
const EDGES = [0, 1, 1, 3, 3, 2, 2, 0, 4, 5, 5, 7, 7, 6, 6, 4, 0, 4, 1, 5, 2, 6, 3, 7];
const FOV = 45;

// The whole song stays in memory, and the level starts `from` seconds into it.
class SongPlayer extends AudioEngine {
  constructor() {
    super();
    this.from = 0;
    this.song = null;
  }
  prepare() {
    this.loadEffects();
    return Promise.resolve(this.song);
  }
  play(buffer, at) {
    super.play(buffer, at + this.from);
  }
  time() {
    const t = super.time();
    return t === null ? null : t - this.from;
  }
}

export class View {
  constructor(canvas, emit) {
    this.canvas = canvas;
    this.emit = emit;
    this.audio = new SongPlayer();
    this.game = new Game(canvas, this.audio, (name, g) => this.heard(name, g));
    this.world = this.game.world;
    this.world.still = this.world.showAll = true;
    this.mode = "edit"; // edit, listen, play or record
    this.beat = 0;
    this.free = false;
    this.eye = { at: [0, 0, 0], yaw: 45, pitch: 42, dist: 34 };
    this.line = "cube";
    this.ray = new Raycaster();
    this.gizmo = new Gizmo(this.world.scene);
    this.outline = new LineSegments(new BufferGeometry(), new LineBasicMaterial({ color: "#ffd23a", depthTest: false, transparent: true, fog: false }));
    this.outline.frustumCulled = false;
    this.outline.renderOrder = 59;
    this.pointer = new Mesh(new ConeGeometry(0.42, 0.95, 4).rotateX(Math.PI), new MeshBasicMaterial({ color: "#ffd23a", depthTest: false, transparent: true, fog: false }));
    this.pointer.renderOrder = 59;
    this.world.scene.add(this.outline, this.pointer);
    this.picked = [];
    this.dirty = true;
    this.frame = this.frame.bind(this);
    this.on = false;
  }

  /* The level */

  async setSong(mp3) {
    this.audio.unlock();
    this.audio.song = mp3 ? await this.audio.ctx.decodeAudioData(await mp3.arrayBuffer()) : null;
  }

  // Builds the level anew. Throws when the path can't be built.
  build(data) {
    const level = compileLevel(toDef(data));
    this.data = data;
    this.level = level;
    this.audio.from = data.song.from + level.begin;
    this.world.build(level, this.line);
    this.game.level = level;
    this.game.song = this.audio.song;
    this.snap();
    this.dirty = true;
    // Scenery pieces are only known once a frame has been drawn.
    if (this.world.dressing && this.on) this.draw(0);
    this.hold();
  }

  // Works out which solid parts go with the changed scenery pieces.
  hold() {
    if (!this.on) return;
    this.world.dressing?.hold(this.data.pieces);
    this.level.refit();
  }

  // Things and moves only, which is much quicker
  sync(data) {
    this.data = data;
    this.world.made?.sync?.(data);
    this.level.def.made = data;
    this.world.dressing?.set(data.pieces, data.moves);
    this.hold();
    this.dirty = true;
  }

  // Colours and cameras only
  restyle(data) {
    const { scenes, camera, gem, flight, road, tint } = toDef(data);
    Object.assign(this.level.def, { scenes, camera, gem, flight, road, tint, made: data });
    if (!road) this.world.road = null;
    this.data = data;
    this.dirty = true;
  }

  /* Showing it */

  show() {
    if (this.on) return;
    this.on = true;
    this.fit();
    requestAnimationFrame(this.frame);
  }

  hide() {
    this.stop();
    this.on = false;
  }

  fit() {
    const box = this.canvas.parentElement.getBoundingClientRect();
    if (!box.width || !box.height) return;
    this.world.resize(box.width, box.height);
    this.dirty = true;
  }

  setBeat(beat) {
    this.beat = Math.max(this.level.start, Math.min(this.level.beats, beat));
    this.snap();
    this.dirty = true;
  }

  // The ideal line at a beat
  spot(beat) {
    const p = pointAt(this.level, beat);
    const seg = this.level.segments.findLast((s) => s.beat <= beat) ?? this.level.segments[0];
    const a = (beat - seg.beat) * this.level.upb;
    return { ...p, y: seg.heightAt(a), up: seg.upAt(a), turn: seg.index, grounded: true, crashed: false };
  }

  snap() {
    if (this.free) return;
    this.world.snapCamera(this.spot(this.beat));
  }

  setFree(on) {
    if (on && !this.free) {
      // Starts from where the game's camera is, so the picture doesn't jump.
      const r = this.world.rig(this.beat), p = this.spot(this.beat);
      Object.assign(this.eye, { at: [p.x, p.y, p.z], yaw: r.yaw, pitch: Math.min(88, r.pitch), dist: r.dist * this.world.reach * 0.85 });
    }
    this.free = on;
    this.world.eye = on ? (camera) => this.look(camera) : null;
    this.snap();
    this.dirty = true;
  }

  look(camera) {
    const { at, yaw, pitch, dist } = this.eye;
    const y = (yaw * Math.PI) / 180, p = (pitch * Math.PI) / 180;
    camera.up.set(0, 1, 0);
    camera.position.set(at[0] - Math.sin(y) * Math.cos(p) * dist, at[1] + Math.sin(p) * dist, at[2] - Math.cos(y) * Math.cos(p) * dist);
    camera.lookAt(...at);
    Object.assign(camera, { fov: FOV, near: 0.5, far: 900 });
    camera.updateProjectionMatrix();
    this.world.focus.set(...at);
    return dist + 60;
  }

  frame(now) {
    if (!this.on) return;
    requestAnimationFrame(this.frame);
    const wall = Math.min(0.05, Math.max(0, (now - (this.last ?? now)) / 1000));
    this.last = now;
    if (this.mode === "play") return; // the game draws itself
    let player = null;
    if (this.mode === "listen" || this.mode === "record") {
      const played = this.audio.time(), heard = played === null ? null : played + this.level.begin;
      this.clock += wall;
      if (heard !== null && heard > this.since) this.clock += Math.abs(heard - this.clock) > 0.12 ? heard - this.clock : (heard - this.clock) * 0.1;
      this.beat = this.clock / this.level.spb;
      if (this.recorder) {
        this.recorder.moveTo(this.clock);
        player = this.recorder.player;
      }
      if (this.beat >= (this.recorder ? this.until : this.level.beats)) return void this.stop();
      this.emit("beat", this.beat);
    } else if (!this.dirty) return;
    this.dirty = false;
    this.draw(wall, player);
  }

  draw(wall, player = null) {
    const { world } = this;
    const moving = this.mode !== "edit";
    world.still = this.mode === "edit" && this.picked.length > 0;
    this.mark(moving);
    world.update(moving ? wall : 0, {
      player: player ?? this.spot(this.beat), beat: this.beat, state: "playing",
      gemsTaken: NONE, gemsSpent: NONE, lit: NONE, used: NONE, showGuides: this.mode !== "record", ghosts: [],
    });
  }

  /* What is selected */

  // `picked` is a list of thing ids, `beat` a place on the path or null.
  select(picked, beat = null) {
    this.picked = picked;
    this.at = beat;
    this.dirty = true;
  }

  // A picked thing, or a scenery piece in the same shape
  find(id) {
    return typeof id === "string" ? this.world.dressing?.thing(id) ?? null : this.data.things.find((t) => t.id === id) ?? null;
  }

  middle() {
    const all = this.picked.map((id) => this.find(id)).filter((t) => t && !t.gone);
    return all.length ? [0, 1, 2].map((i) => all.reduce((sum, t) => sum + t.at[i], 0) / all.length) : null;
  }

  mark(moving) {
    const boxes = moving ? [] : this.picked.map((id) => (typeof id === "string" ? this.world.dressing?.box(id) : this.world.made?.box?.(id))).filter(Boolean);
    this.outline.visible = boxes.length > 0;
    if (boxes.length) {
      this.outline.geometry.dispose();
      this.outline.geometry = new BufferGeometry();
      this.outline.geometry.setAttribute("position", new Float32BufferAttribute(boxes.flatMap((b) => EDGES.flatMap((i) => b[i])), 3));
    }
    this.pointer.visible = !moving && this.at !== null && this.at !== undefined;
    if (this.pointer.visible) {
      const p = this.spot(this.at);
      this.pointer.position.set(p.x, p.y + 1.9, p.z);
    }
    this.gizmo.put(moving || this.tool === "none" ? null : this.middle(), this.world.camera);
  }

  /* Pointing at things */

  aim(x, y) {
    const box = this.canvas.getBoundingClientRect();
    const { camera } = this.world;
    camera.updateMatrixWorld();
    this.ray.setFromCamera({ x: ((x - box.left) / box.width) * 2 - 1, y: 1 - ((y - box.top) / box.height) * 2 }, camera);
    this.ray.far = 900;
    return this.ray;
  }

  // The nearest thing or scenery piece under the pointer, or null. A thing wins a tie.
  thingAt(x, y) {
    const ray = this.aim(x, y);
    const thing = this.world.made?.pick?.(ray) ?? null;
    const piece = this.world.dressing?.pick(ray) ?? null;
    if (!piece) return thing;
    if (thing && thing.point.distanceTo(ray.ray.origin) <= piece.distance + 0.05) return thing;
    // The path in front of the scenery is still picked as path.
    const path = this.pathAt(x, y);
    return path && path.t < piece.distance - 0.05 ? thing : piece;
  }

  // The beat of the path under the pointer, or null
  beatAt(x, y) {
    return this.pathAt(x, y)?.beat ?? null;
  }

  pathAt(x, y) {
    const { origin: o, direction: d } = this.aim(x, y).ray;
    let best = null;
    for (const s of this.level.segments.slice(0, -1)) {
      for (let i = 0; i <= 1; i++) {
        const h = s.heightAt(i * s.len), t = (h - o.y) / d.y;
        if (!(t > 0) || (best && t > best.t)) continue;
        const px = o.x + d.x * t - s.x, pz = o.z + d.z * t - s.z;
        const [a, across] = s.dir === 0 ? [px, pz] : [pz, px];
        if (a >= -s.h && a <= s.len && Math.abs(across) <= s.h + 0.3) best = { t, beat: s.beat + Math.max(0, a) / this.level.upb };
      }
    }
    return best;
  }

  // Where the pointer meets a flat height
  floorAt(x, y, height) {
    const { origin: o, direction: d } = this.aim(x, y).ray;
    const t = (height - o.y) / d.y;
    return t > 0 && t < 600 ? [o.x + d.x * t, height, o.z + d.z * t] : null;
  }

  pan(dx, dy) {
    const { eye } = this, k = (eye.dist * 1.7 * Math.tan((FOV * Math.PI) / 360)) / this.canvas.clientHeight;
    const y = (eye.yaw * Math.PI) / 180, s = Math.max(0.35, Math.sin((eye.pitch * Math.PI) / 180));
    eye.at[0] += Math.cos(y) * dx * k + (Math.sin(y) * dy * k) / s;
    eye.at[2] += -Math.sin(y) * dx * k + (Math.cos(y) * dy * k) / s;
    this.dirty = true;
  }

  orbit(dx, dy) {
    this.eye.yaw -= dx * 0.35;
    this.eye.pitch = Math.max(4, Math.min(89, this.eye.pitch + dy * 0.3));
    this.dirty = true;
  }

  zoom(k) {
    this.eye.dist = Math.max(5, Math.min(220, this.eye.dist * k));
    this.dirty = true;
  }

  // Looks at a place without turning
  goTo(at) {
    this.eye.at = [...at];
    this.dirty = true;
  }

  /* Playing */

  listen() {
    this.begin("listen");
  }

  begin(mode) {
    this.stop();
    this.audio.unlock();
    if (this.beat >= this.level.beats - 1) this.setBeat(this.level.start);
    this.mode = mode;
    this.clock = this.since = this.beat * this.level.spb;
    if (!this.free) this.snap();
    this.world.clearTrail();
    this.audio.play(this.audio.song, this.clock - this.level.begin);
    this.emit("mode", mode);
  }

  record({ until, ...options }) {
    this.begin("record");
    // Playing always looks through the game's camera.
    this.wasFree = this.free;
    this.setFree(false);
    this.recorder = new Recorder(this.world, this.level, this.beat, options);
    this.until = until;
  }

  // Tries the level out from a beat, with the real rules.
  play(beat = this.level.start) {
    this.stop();
    const { game } = this;
    this.audio.unlock();
    this.wasFree = this.free;
    this.setFree(false);
    this.mode = "play";
    this.world.still = this.world.showAll = false;
    this.outline.visible = this.pointer.visible = false;
    this.gizmo.put(null);
    game.graphics ??= "ultra";
    game.options.offset = settings.offset / 1000;
    game.toStart();
    if (beat > this.level.start) {
      // On a straight, never halfway through a jump
      const seg = this.level.segments.slice(0, -1).findLast((s) => s.beat <= beat) ?? this.level.segments[0];
      const a = (beat - seg.beat) * this.level.upb;
      const from = seg.gaps.some(([x, y]) => a > x - 0.2 && a < y + 0.6) ? seg.beat : beat;
      const p = this.spot(from);
      game.player = { ...p, vy: 0 };
      game.startTime = game.time = from * this.level.spb;
      // Air taps before here count as made on time.
      game.air = new Map(this.level.airTaps.map((t) => [t.id, t.beat < from ? 0 : null]));
      for (let i = 0; i < this.level.gems.length; i++) if (this.level.gems[i].beat < from) game.spent.add(i);
      this.world.clearTrail();
      this.world.trailTo(p.x, p.y, p.z, 0, p.up);
      this.world.snapCamera(p);
      this.world.resetBoxes(from);
    }
    game.running = false;
    game.show();
    this.emit("mode", "play");
  }

  heard(name, g) {
    if (this.mode !== "play") return;
    if (name === "frame" && g.state === "playing") this.emit("beat", g.beat);
    if (name === "dead" || name === "complete") this.emit(name, { beat: g.beat, score: g.score, cause: g.cause });
  }

  tap(when = performance.now()) {
    if (this.mode === "play") return this.game.tap(when);
    if (this.mode !== "record") return undefined;
    // Up to the very moment of the tap
    this.recorder.moveTo(this.clock + Math.max(0, Math.min(0.05, (when - this.last) / 1000)));
    return this.recorder.turn();
  }

  // Ends whatever is running. Gives back what was recorded: { from, to, turns, marks }.
  stop() {
    const { mode, recorder } = this;
    if (mode === "edit") return null;
    this.mode = "edit";
    this.audio.stop(0.1);
    let made = null;
    if (mode === "play") {
      this.game.running = false;
      this.game.state = "idle";
      this.beat = Math.min(this.level.beats, this.game.beat || 0);
    }
    if (recorder) {
      made = { from: recorder.from, to: recorder.beat, turns: recorder.turns, marks: recorder.marks };
      recorder.end();
      this.recorder = null;
    }
    this.world.clearTrail();
    this.world.showAll = true;
    this.game.toStart();
    this.game.state = "idle";
    if (this.wasFree) this.setFree(true);
    this.wasFree = false;
    this.snap();
    this.dirty = true;
    this.emit("mode", "edit", made);
    return made;
  }
}

