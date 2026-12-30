// The rules of one game session, with no drawing or sound.
// Runs on a fixed tick, so the same taps always give the same result.

import { WINDOW } from "../made/air.js";
import { blocked, covers } from "./ground.js";
import { DIRS, EXIT, GRAVITY } from "./level.js";

export const TICK = 1 / 240;
const EDGE = 0.15;
const HEAD = 0.3;
const STEP = 0.25; // how high a bump in the scenery the line can run up

const within = (dx, dz, r) => dx * dx + dz * dz <= r * r;

export class Run {
  constructor(level) {
    this.autoplay = false;
    this.state = "idle";
    if (level) {
      this.level = level;
      this.toStart();
    }
  }

  // Overridden by Game for sound and visuals.
  fx() {}

  /* Session: one go at a level, including any revives */

  toStart() {
    this.gemsTaken = new Set();
    this.lit = new Set();
    this.used = new Set();
    this.spent = new Set();
    this.checkpoint = null;
    // Replaced, never changed, so whoever draws can tell
    this.air = this.level.airStart;
    this.flags = new Set(this.autoplay ? ["autoplay"] : []);
    this.legs = [];
    this.place(-1);
  }

  toLantern() {
    const c = this.checkpoint;
    if (!c) return this.toStart();
    // Going back costs that crown and every gem picked up before it.
    this.used.add(c.index);
    this.spent = new Set(c.gems);
    this.gemsTaken = new Set();
    this.air = c.air;
    this.place(c.index);
  }

  place(from) {
    const l = this.level.lanterns[from], first = this.level.segments[0];
    const at = l
      ? { x: l.x, y: l.y, z: l.z, up: l.up, dir: l.dir, turn: l.segment }
      : { x: first.x, y: first.y, z: first.z, up: 1, dir: first.dir, turn: 0 };
    this.player = { ...at, vy: 0, grounded: true, crashed: false };
    this.startTime = l ? l.beat * this.level.spb : this.level.begin;
    this.time = this.startTime;
    this.tick = 0;
    this.leg = { from, taps: [], ms: 0 };
    this.legs.push(this.leg);
    this.state = "ready";
    this.fx("place", this.player);
  }

  setAutoplay(on) {
    this.autoplay = on;
    if (on) this.flags?.add("autoplay");
  }

  // Everything needed to replay and check this session.
  report() {
    return {
      level: this.level.def.id,
      flags: [...this.flags],
      legs: this.legs.map((l) => ({ from: l.from, taps: [...l.taps], ms: Math.round(l.ms) })),
    };
  }

  get score() {
    const done = this.state === "done";
    return {
      best: done ? 100 : Math.floor(Math.min(0.99, Math.max(0, this.time - this.level.begin) / this.level.length) * 100),
      gems: this.gemsTaken.size,
      lanterns: [...this.lit].filter((i) => !this.used.has(i)).length,
    };
  }

  /* Movement */

  // Signed distance left to the next corner, or null on the last straight.
  toCorner() {
    const p = this.player;
    const { segments } = this.level;
    if (!segments[p.turn + 1]) return null;
    const { end } = segments[p.turn];
    return p.dir === 0 ? end.x - p.x : end.z - p.z;
  }

  // Distance left to the final corner while on the straight that leads to it, or null.
  toExit() {
    const p = this.player;
    const last = this.level.segments.at(-2);
    if (p.dir !== last.dir) return null;
    const { end, len, h } = last;
    const [left, off] = p.dir === 0 ? [end.x - p.x, end.z - p.z] : [end.z - p.z, end.x - p.x];
    return left < Math.max(len - h, len * 0.85) && Math.abs(off) <= h + EDGE ? left : null;
  }

  // On open ground any way in counts: how far across the way into the pyramid the line is, or null.
  toAxis() {
    const p = this.player, { segments } = this.level, last = segments.at(-1);
    if (p.dir === EXIT || !this.level.openAt(this.beat)) return null;
    const along = (p.x - last.x + p.z - last.z) * Math.SQRT1_2;
    return along > -1.2 && along < this.level.pyramid.size * 0.7 ? (p.x - last.x - p.z + last.z) * Math.SQRT1_2 : null;
  }

  get beat() {
    return this.time / this.level.spb;
  }

  // Taps do nothing once the last tapped turn is made.
  turn() {
    const p = this.player;
    if (!p.grounded || p.dir === EXIT || this.toExit() !== null) return;
    this.leg.taps.push(this.tick);
    p.turn += 1;
    p.dir = 1 - p.dir;
    this.fx("turn", p);
  }

  // A tap: a turn on the ground, or an air tap in the air
  press() {
    if (this.player.grounded) this.turn();
    else this.airTap();
  }

  // Sets off the nearest air tap in reach. False when there is none.
  airTap() {
    const { level, time } = this;
    let best = null;
    for (const t of level.airTaps) {
      const off = Math.abs(t.beat * level.spb - time);
      if (off <= WINDOW + 1e-9 && this.air.get(t.id) === null && (!best || off < best.off)) best = { t, off };
    }
    if (!best || this.player.grounded) return false;
    this.leg.taps.push(this.tick);
    this.air = new Map(this.air).set(best.t.id, this.beat - best.t.beat);
    this.fx("airTap", this.player, best.t);
    return true;
  }

  // At the final corner the line turns into the pyramid by itself.
  slant() {
    const p = this.player;
    p.turn = this.level.segments.length - 1;
    p.dir = EXIT;
    this.fx("turn", p);
  }

  step() {
    const p = this.player;
    const dist = this.level.def.speed * TICK;
    if (p.grounded) {
      const exit = this.toExit();
      const axis = this.toAxis();
      const left = this.toCorner();
      if (exit !== null && exit <= dist / 2) this.slant();
      else if (axis !== null && Math.abs(axis) <= dist / 2) this.slant();
      else if (this.autoplay && left !== null && left <= dist / 2) this.turn();
    } else if (this.autoplay) {
      const due = this.level.airTaps.find((t) => this.air.get(t.id) === null && Math.abs(t.beat * this.level.spb - this.time) <= TICK / 2);
      if (due) this.airTap();
    }
    this.tick += 1;
    this.time = this.startTime + this.tick * TICK;
    this.move(dist);
    this.vertical();
    if (this.state !== "playing") return;
    this.touch();
    if (this.state === "playing" && this.time >= this.level.duration) {
      if (this.player.dir === EXIT) {
        this.state = "done";
        this.fx("complete");
      } else if (!this.level.openAt(this.beat) || this.time > this.level.duration + 3) this.die("fall");
    }
  }

  move(dist) {
    const p = this.player;
    p.x += DIRS[p.dir][0] * dist;
    p.z += DIRS[p.dir][1] * dist;
    this.fx("move", p, dist);
  }

  floorAt(p) {
    let top = this.level.openAt(this.beat) && p.y > -0.02 ? 0 : -Infinity;
    for (const t of this.level.tiles) {
      if (p.x < t.x0 - EDGE || p.x > t.x1 + EDGE || p.z < t.z0 - EDGE || p.z > t.z1 + EDGE) continue;
      // a path that steps up a little is run up
      if (t.top <= p.y + (t.step && p.grounded ? STEP : 0.02) && t.top > top) top = t.top;
    }
    if (top >= p.y - 0.02) return top;
    const { beat } = this;
    for (const it of this.level.tops) {
      if (beat < it.from || beat >= it.to) continue;
      const g = it.now ? it.now(beat, this.air) : it;
      if (g && g.top <= p.y + STEP && g.top > top && covers(g, p.x, p.z)) top = g.top;
    }
    return top;
  }

  onTile(p) {
    return this.level.tiles.some((t) => Math.abs(t.top - p.y) < 0.03 && p.x >= t.x0 - EDGE && p.x <= t.x1 + EDGE && p.z >= t.z0 - EDGE && p.z <= t.z1 + EDGE);
  }

  // The underside the line hangs from
  roofAt(p) {
    let low = Infinity;
    for (const t of this.level.tiles) {
      if (!t.under || p.x < t.x0 - EDGE || p.x > t.x1 + EDGE || p.z < t.z0 - EDGE || p.z > t.z1 + EDGE) continue;
      if (t.bottom >= p.y - (t.step && p.grounded ? STEP : 0.02) && t.bottom < low) low = t.bottom;
    }
    return low;
  }

  // `p.up` is -1 while gravity pulls the line up against the underside of the path.
  held(p) {
    return p.up > 0 ? this.floorAt(p) >= p.y - 0.02 : this.roofAt(p) <= p.y + 0.02;
  }

  vertical() {
    const p = this.player;
    if (p.grounded) {
      if (this.held(p)) {
        p.y = p.up > 0 ? Math.max(p.y, this.floorAt(p)) : Math.min(p.y, this.roofAt(p));
        return;
      }
      p.grounded = false;
      p.vy = 0;
      p.g = this.level.pads.find((pad) => pad.edge && pad.dir === p.dir && Math.hypot(pad.x - p.x, pad.z - p.z) < pad.h + 0.6)?.g;
      p.from = p.y;
      this.fx("air", p);
    }
    const before = { x: p.x, z: p.z, y: p.y };
    p.vy -= (p.g ?? GRAVITY * p.up) * TICK;
    p.y += p.vy * TICK;
    if (p.vy * p.up <= 0) {
      const top = p.up > 0 ? this.floorAt(before) : this.roofAt(before);
      if (p.up > 0 ? p.y <= top : p.y >= top) {
        p.y = top;
        p.vy = 0;
        p.g = undefined;
        p.grounded = true;
        this.fx("land", p);
        return;
      }
    }
    const sea = this.level.waterAt(this.time / this.level.spb);
    const bed = this.level.bedAt(this.time / this.level.spb);
    if (sea && p.y < sea.y) this.die("water");
    else if (bed && p.y < bed.y) this.die("crash");
    else if ((p.from - p.y) * p.up > 3.4) this.die("fall");
  }

  touch() {
    const p = this.player;
    const { level } = this;

    // The front or side of a tile that is higher than the line
    for (const t of level.tiles) {
      if (p.x > t.x0 && p.x < t.x1 && p.z > t.z0 && p.z < t.z1 && p.y < t.top - 0.25 * p.up && p.y > t.bottom + (t.under ? 0.05 + 0.2 * (p.up < 0) : 0) && this.beat >= t.ready) return this.die("crash");
    }
    // The side of scenery, when the line is up against it and not on a path that runs through
    if (level.tops.length && !(p.grounded && this.onTile(p))) {
      const { beat } = this;
      for (const it of level.tops) {
        if (beat < it.from || beat >= it.to) continue;
        const g = it.now ? it.now(beat, this.air) : it;
        if (g && p.y < g.top - STEP && p.y > g.bottom && covers(g, p.x, p.z)) return this.die("crash");
      }
    }
    for (const w of level.walls) {
      if (p.y < w.top && p.y > w.bottom - 1 &&
          p.x > w.x0 - HEAD && p.x < w.x1 + HEAD && p.z > w.z0 - HEAD && p.z < w.z1 + HEAD) return this.die("crash");
    }

    if (level.openAt(this.beat) && p.dir !== EXIT && (blocked(level, this.beat, p.x, p.z, this.air) || this.atPyramid())) return this.die("crash");

    if (p.grounded) {
      for (const pad of level.pads) {
        const along = pad.dir === 0 ? p.x - pad.x : p.z - pad.z;
        const across = pad.dir === 0 ? p.z - pad.z : p.x - pad.x;
        if (!pad.edge && pad.up === p.up && pad.dir === p.dir && along >= 0 && along < 0.6 && Math.abs(across) < pad.h + EDGE && Math.abs(p.y - pad.y) < 0.1) {
          p.grounded = false;
          p.vy = pad.vy;
          p.g = pad.g;
          p.from = p.y;
          if (pad.flip) p.up = -p.up;
          this.fx("jump", p);
        }
      }
    }

    level.gems.forEach((g, i) => {
      if (this.gemsTaken.has(i) || this.spent.has(i) || Math.abs(g.y - p.y) > 1.6 || !within(g.x - p.x, g.z - p.z, 1.25)) return;
      this.gemsTaken.add(i);
      this.fx("gem", g);
    });

    level.lanterns.forEach((l, i) => {
      if (this.lit.has(i) || !p.grounded) return;
      const [dx, dz] = DIRS[l.dir];
      const along = (p.x - l.x) * dx + (p.z - l.z) * dz;
      const across = (p.x - l.x) * dz - (p.z - l.z) * dx;
      if (Math.abs(along) > 0.6 || Math.abs(across) > l.h + EDGE) return;
      this.lit.add(i);
      this.checkpoint = { index: i, gems: new Set([...this.spent, ...this.gemsTaken]), air: this.air };
      this.fx("lantern", l, i);
    });
  }

  // Against the pyramid instead of in at its door
  atPyramid() {
    const { x, z, size } = this.level.pyramid, p = this.player;
    return p.x > x && p.x < x + size && p.z > z && p.z < z + size;
  }

  die(cause) {
    if (this.state !== "playing") return;
    this.state = "dead";
    this.cause = cause;
    this.player.crashed = cause === "crash";
    this.fx("dead", this.player);
  }
}
