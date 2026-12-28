// Rules and timing. Knows nothing about menus; reports through `emit`.

import { compileLevel, DIRS, GRAVITY } from "./level.js";
import { World } from "./world.js";

const STEP = 1 / 120;
const EDGE = 0.15;
const HEAD = 0.3;

export class Game {
  constructor(canvas, audio, emit) {
    this.audio = audio;
    this.emit = emit;
    this.world = new World(canvas);
    this.options = { guides: true, autoplay: false, offset: 0 };
    this.state = "idle";
    this.running = false;
    this.frame = this.frame.bind(this);
  }

  async load(def, lineId) {
    this.level = compileLevel(def);
    this.world.build(this.level, lineId);
    this.toStart();
    const level = this.level;
    const song = await this.audio.prepare(level);
    if (this.level === level) this.song = song;
  }

  show() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  hide() {
    this.running = false;
    this.audio.stop(0.2);
    this.state = "idle";
  }

  /* Runs */

  toStart() {
    this.gemsTaken = new Set();
    this.lit = new Set();
    this.used = new Set();
    this.checkpoint = null;
    this.assisted = this.options.autoplay;
    this.place({ x: 0, y: 0, z: 0, dir: 0, turn: 0, time: 0 });
  }

  toLantern() {
    const c = this.checkpoint;
    if (!c) return this.toStart();
    this.used.add(c.index);
    this.gemsTaken = new Set(c.gems);
    const l = this.level.lanterns[c.index];
    this.assisted = this.assisted || this.options.autoplay;
    this.place({ x: l.x, y: l.y, z: l.z, dir: l.dir, turn: l.segment, time: l.beat * this.level.spb });
  }

  place(p) {
    this.audio.stop(0.1);
    this.player = { ...p, vy: 0, grounded: true, crashed: false };
    this.time = p.time;
    this.tail = 0;
    this.state = "ready";
    this.world.clearTrail();
    this.world.trailTo(p.x, p.y, p.z, 0);
    this.world.snapCamera(p);
    this.emit("ready", this);
  }

  // `when` is the event's own timestamp, so taps land between frames.
  tap(when = performance.now()) {
    if (this.state === "ready") {
      this.state = "playing";
      this.last = performance.now();
      this.audio.unlock();
      this.audio.play(this.song, this.time);
      this.emit("start", this);
      return;
    }
    if (this.state !== "playing" || this.options.autoplay) return;
    this.advance(Math.max(this.last, Math.min(when, performance.now())));
    if (this.state === "playing" && this.player.grounded) this.turn();
  }

  turn() {
    const p = this.player;
    p.dir = 1 - p.dir;
    p.turn += 1;
    this.world.trailBreak();
    this.world.trailTo(p.x, p.y, p.z, 0);
  }

  pause() {
    if (this.state !== "playing") return;
    this.state = "paused";
    this.audio.stop(0.05);
    this.emit("pause", this);
  }

  resume() {
    if (this.state !== "paused") return;
    this.state = "playing";
    this.last = performance.now();
    this.audio.unlock();
    this.audio.play(this.song, this.time);
  }

  /* Time */

  advance(now) {
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt <= 0) return 0;
    if (dt > 0.25) dt = 0.05;
    if (this.state !== "playing") return dt;

    // Follow the song clock gently; jump the song if a stall broke the link.
    const heard = this.audio.time();
    if (heard !== null && heard > 0.05) {
      const drift = heard + this.options.offset - (this.time + dt);
      if (Math.abs(drift) > 0.2) this.audio.play(this.song, this.time + dt);
      else dt = Math.max(dt * 0.5, dt + Math.max(-0.004, Math.min(0.004, drift * 0.1)));
    }

    let left = dt;
    while (left > 1e-6 && this.state === "playing") {
      const h = Math.min(left, STEP);
      this.step(h);
      left -= h;
    }
    return dt;
  }

  step(dt) {
    const p = this.player;
    const { level } = this;
    this.time += dt;
    let dist = level.def.speed * dt;

    if (this.options.autoplay && p.grounded) {
      const seg = level.segments[p.turn];
      const next = level.segments[p.turn + 1];
      if (next) {
        const left = p.dir === 0 ? seg.end.x - p.x : seg.end.z - p.z;
        if (left <= dist) {
          this.move(left);
          dist -= left;
          this.turn();
        }
      }
    }
    this.move(dist);
    this.vertical(dt);
    if (this.state !== "playing") return;
    this.touch();
    if (this.state === "playing" && this.time >= level.duration) this.complete();
  }

  move(dist) {
    const p = this.player;
    p.x += DIRS[p.dir][0] * dist;
    p.z += DIRS[p.dir][1] * dist;
    this.tail += dist;
    if (p.grounded) this.world.trailTo(p.x, p.y, p.z, dist);
  }

  floorAt(p) {
    let top = -Infinity;
    for (const t of this.level.tiles) {
      if (p.x < t.x0 - EDGE || p.x > t.x1 + EDGE || p.z < t.z0 - EDGE || p.z > t.z1 + EDGE) continue;
      if (t.top <= p.y + 0.02 && t.top > top) top = t.top;
    }
    return top;
  }

  vertical(dt) {
    const p = this.player;
    if (p.grounded) {
      if (this.floorAt(p) >= p.y - 0.02) return;
      p.grounded = false;
      p.vy = 0;
      p.from = p.y;
      this.world.trailBreak();
    }
    const before = { x: p.x, z: p.z, y: p.y };
    p.vy -= GRAVITY * dt;
    p.y += p.vy * dt;
    if (p.vy <= 0) {
      const top = this.floorAt(before);
      if (p.y <= top) {
        p.y = top;
        p.vy = 0;
        p.grounded = true;
        this.world.burst(p.x, p.y, p.z, this.world.colours?.path || "#ffffff", 5, 2.4);
        this.world.trailTo(p.x, p.y, p.z, 0);
        return;
      }
    }
    if (p.y < p.from - 3.4) this.die("fall");
  }

  touch() {
    const p = this.player;
    const { level } = this;

    // The front or side of a tile that is higher than the line
    for (const t of level.tiles) {
      if (p.x > t.x0 && p.x < t.x1 && p.z > t.z0 && p.z < t.z1 && p.y < t.top - 0.25) return this.die("crash");
    }
    for (const w of level.walls) {
      if (p.y < w.top && p.y > w.bottom - 1 &&
          p.x > w.x0 - HEAD && p.x < w.x1 + HEAD && p.z > w.z0 - HEAD && p.z < w.z1 + HEAD) return this.die("crash");
    }

    if (p.grounded) {
      for (const pad of level.pads) {
        const along = pad.dir === 0 ? p.x - pad.x : p.z - pad.z;
        const across = pad.dir === 0 ? p.z - pad.z : p.x - pad.x;
        if (pad.dir === p.dir && along >= 0 && along < 0.6 && Math.abs(across) < pad.h + EDGE && Math.abs(p.y - pad.y) < 0.1) {
          p.grounded = false;
          p.vy = pad.vy;
          p.from = p.y;
          this.world.trailBreak();
          this.world.burst(p.x, p.y, p.z, this.world.colours?.b || "#ffffff", 6, 3);
        }
      }
    }

    level.gems.forEach((g, i) => {
      if (this.gemsTaken.has(i) || Math.abs(g.y - p.y) > 1.6) return;
      if (Math.hypot(g.x - p.x, g.z - p.z) > 1.25) return;
      this.gemsTaken.add(i);
      this.audio.gem();
      this.world.burst(g.x, g.y + 0.6, g.z, this.world.colours?.gem || "#ffffff", 8, 4);
      this.emit("gem", this);
    });

    level.lanterns.forEach((l, i) => {
      if (this.lit.has(i) || !p.grounded) return;
      const along = l.dir === 0 ? p.x - l.x : p.z - l.z;
      const across = l.dir === 0 ? p.z - l.z : p.x - l.x;
      if (Math.abs(along) > 0.6 || Math.abs(across) > l.h + EDGE) return;
      this.lit.add(i);
      this.checkpoint = { index: i, gems: new Set(this.gemsTaken) };
      this.audio.lantern();
      this.world.burst(l.x, l.y + 1.4, l.z, this.world.colours?.b || "#ffffff", 14, 5);
      this.emit("lantern", this);
    });
  }

  die(cause) {
    if (this.state !== "playing") return;
    this.state = "dead";
    this.cause = cause;
    this.audio.stop(0.5);
    const p = this.player;
    if (cause === "crash") {
      p.crashed = true;
      this.audio.crash();
      this.world.shake = 1.1;
      this.world.burst(p.x, p.y, p.z, this.world.colours?.line || "#ffffff", 26, 7);
    } else {
      this.audio.fall();
    }
    this.emit("dead", this);
  }

  complete() {
    this.state = "done";
    this.emit("complete", this);
  }

  get progress() {
    if (this.state === "done") return 1;
    return Math.max(0, Math.min(0.99, this.time / this.level.duration));
  }

  get lanternsKept() {
    return [...this.lit].filter((i) => !this.used.has(i)).length;
  }

  frame(now) {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    const wall = Math.min(0.05, Math.max(0, (now - (this.drawn ?? now)) / 1000));
    this.drawn = now;
    this.advance(now);

    // Keep gliding past the finish, and keep falling after a fall
    if (this.state === "done") {
      this.time += wall;
      this.move(this.level.def.speed * wall);
    } else if (this.state === "dead" && !this.player.crashed) {
      const p = this.player;
      p.vy -= GRAVITY * wall;
      p.y += p.vy * wall;
    }

    this.world.update(wall, {
      player: this.player,
      beat: this.time / this.level.spb,
      state: this.state,
      gemsTaken: this.gemsTaken,
      lit: this.lit,
      showGuides: this.options.guides,
    });
    this.emit("frame", this);
  }
}
