// Runs a session on screen: song clock, input, sound and drawing.

import { compileLevel, GRAVITY } from "./level.js";
import { Run, TICK } from "./run.js";
import { GEM_COLOUR } from "./looks.js";
import { World } from "./world.js";

// A race starts without whoever takes over 20 seconds (LOAD_MS in race.js), so a racer's song gets less than that.
const RACE_SONG_MS = 15000;

export class Game extends Run {
  constructor(canvas, audio, emit) {
    super();
    this.audio = audio;
    this.emit = emit;
    this.world = new World(canvas);
    this.world.frees = true;
    this.options = { guides: false, offset: 0 };
    this.running = false;
    this.carry = 0;
    this.race = null;
    this.tries = 0;
    this.company = null; // whoever else is on the level: a race, or people playing now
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

  // The same behind a loading screen, with all of the level ready to draw. `told` hears how far along
  // it is, from 0 to 1, and what is being done. Resolves to false if the player left meanwhile.
  async getReady(def, lineId, told) {
    const level = (this.level = this.loading = compileLevel(def));
    const wanted = () => this.level === level && this.running;
    const done = { music: 0, world: 0 };
    const late = this.race && new Promise((resolve) => setTimeout(resolve, RACE_SONG_MS, null));
    let step = "build";
    const say = () => told(0.3 * done.music + 0.7 * done.world, step);
    const music = this.audio.prepare(level, (share) => { done.music = share; if (wanted()) say(); });
    say();
    // The loading screen shows before the long work starts.
    await new Promise((resolve) => setTimeout(resolve, 50));
    if (!wanted()) return false;
    this.world.build(level, lineId);
    this.toStart();
    done.world = 0.15;
    step = "shine";
    say();
    await this.world.prepare(this.options.guides, (share) => { done.world = 0.15 + 0.85 * share; say(); }, wanted);
    if (!wanted()) return false;
    done.world = 1;
    step = "music";
    say();
    const song = await (late ? Promise.race([music, late]) : music);
    if (!wanted()) return false;
    told(1, step);
    this.song = song;
    this.loading = null;
    this.toStart();
    return true;
  }

  show() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  hide() {
    this.running = false;
    this.loading = null;
    this.audio.stop(0.2);
    this.state = "idle";
  }

  /* Sound and visuals for what the rules report */

  // `dist` is how far the line moved, or which crown was taken.
  fx(name, p, dist) {
    const { world, audio } = this;
    const colour = (k) => world.colours?.[k] || "#ffffff";
    switch (name) {
      case "place":
        audio.stop(0.1);
        this.carry = 0;
        this.tries += 1;
        this.out = this.watching = false;
        world.clearTrail();
        world.trailTo(p.x, p.y, p.z, 0, p.up);
        world.snapCamera(p);
        world.resetBoxes(this.legs.at(-1).from < 0 ? -Infinity : this.startTime / this.level.spb);
        this.emit("ready", this);
        break;
      case "move":
        // a step up or down starts a new bar of trail
        if (p.grounded && world.live && Math.abs(world.live.y - p.y) > 0.01) world.trailBreak();
        if (p.grounded || world.skin.floats) world.trailTo(p.x, p.y, p.z, dist, p.up);
        break;
      case "turn":
        world.corner(p.x, p.y, p.z, p.up);
        world.useBox(p, this.beat);
        world.trailBreak();
        world.trailTo(p.x, p.y, p.z, 0, p.up);
        break;
      case "air":
        world.trailBreak();
        break;
      case "airTap":
        world.useAirBox(dist);
        break;
      case "land":
        audio.land();
        world.effects.puff(p.x, p.up > 0 ? p.y : p.y - 0.6, p.z);
        world.trailTo(p.x, p.y, p.z, 0, p.up);
        break;
      case "jump":
        audio.jump();
        world.trailBreak();
        world.burst(p.x, p.y, p.z, colour("b"), 6, 3);
        break;
      case "gem":
        world.effects.gem(p.x, p.y + 0.85 * p.up, p.z);
        world.burst(p.x, p.y + 0.5 * p.up, p.z, this.level.def.gem ?? GEM_COLOUR, 9, 3.2);
        this.emit("gem", this);
        break;
      case "lantern":
        world.takeCrown(dist);
        this.emit("lantern", this);
        break;
      case "dead":
        audio.stop(0.5);
        if (this.cause === "water") audio.splash();
        else audio.crash();
        world.own?.die?.();
        if (p.crashed) {
          if (!world.own?.die) world.burst(p.x, p.y, p.z, world.own?.colour ?? colour("line"), 26, 7);
        } else if (this.cause === "water") {
          world.splash(p.x, p.y, p.z);
        }
        this.emit("dead", this);
        break;
      case "complete":
        this.emit("complete", this);
        break;
    }
  }

  /* Input */

  start() {
    if (this.state !== "ready") return;
    this.state = "playing";
    this.last = performance.now();
    this.audio.unlock();
    // With the line set to run behind the song, it waits for it at the very start, so none of the song is lost.
    if (this.song && this.startTime === this.level.begin) this.carry = Math.min(0, this.options.offset);
    this.sing(this.time + this.carry);
    this.emit("start", this);
  }

  // `when` is the event's own timestamp, so taps land between frames.
  tap(when = performance.now(), trusted = true) {
    if (!trusted) this.flags.add("input");
    if (this.state === "ready") return this.start();
    if (this.state !== "playing" || this.autoplay) return;
    this.advance(Math.max(this.last, Math.min(when, performance.now())));
    if (this.state === "playing") this.press();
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
    this.sing(this.time);
  }

  // Leaves the line to run on with no more taps, so the log still replays.
  abandon() {
    while (this.state === "playing") {
      this.step();
      this.leg.ms += TICK * 1000;
    }
  }

  // What other players need to draw this line.
  position() {
    const { x, y, z, dir, grounded } = this.player;
    return { run: this.tries, t: this.time, x, y, z, d: dir, s: this.state, air: !grounded, best: this.score.best };
  }

  // Plays the song to suit the line at a time in the level. The song's first sound is the level's first beat.
  // The line runs `offset` seconds ahead of the song, or behind it when below zero.
  sing(time) {
    this.audio.play(this.song, time - this.options.offset - this.level.begin);
  }

  /* Time */

  advance(now) {
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt <= 0 || this.state !== "playing") return;
    if (dt > 0.25) dt = 0.05;
    this.leg.ms += dt * 1000;

    // Follow the song clock gently; jump the song if a stall broke the link.
    const played = this.audio.time();
    if (played !== null && played > 0.05) {
      const heard = played + this.level.begin;
      const shown = this.time + this.carry + dt;
      const drift = heard + this.options.offset - shown;
      // A restarted song is behind by the output delay, so that much more is let pass.
      if (Math.abs(drift) > 0.2 + (this.audio.delay?.() ?? 0)) this.sing(shown);
      else dt = Math.max(dt * 0.5, dt + Math.max(-0.004, Math.min(0.004, drift * 0.1)));
    }

    this.carry += dt;
    while (this.carry >= TICK && this.state === "playing") {
      this.carry -= TICK;
      this.step();
    }
  }

  get progress() {
    if (this.state === "done") return 1;
    return Math.max(0, Math.min(0.99, (this.time - this.level.begin) / this.level.length));
  }

  frame(now) {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    if (this.loading) {
      this.last = now;
      return;
    }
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
    this.draw(wall);
    this.emit("frame", this);
  }

  draw(wall) {
    // Show the part-tick since the last step, so motion stays even.
    const extra = this.state === "playing" ? Math.max(0, this.carry) : 0;
    this.company?.move?.(this.position());
    const ghosts = this.company?.ghosts(this.level.def.speed) ?? [];
    // Once out of a race, watch whoever is furthest ahead.
    const lead = this.race && this.out ? ghosts.filter((g) => g.on).sort((a, b) => b.time - a.time)[0] : null;
    if (lead && !this.watching) this.sing(lead.time);
    if (!lead && this.watching) this.audio.stop(0.8);
    this.watching = Boolean(lead);
    const p = this.player;
    const ahead = this.level.def.speed * extra;
    this.world.update(wall, {
      player: { ...p, x: p.x + (p.dir === 0 ? ahead : 0), z: p.z + (p.dir === 1 ? ahead : 0) },
      beat: (lead ? lead.time : this.time + extra) / this.level.spb,
      ghosts,
      follow: lead,
      state: this.state,
      gemsTaken: this.gemsTaken,
      gemsSpent: this.spent,
      lit: this.lit,
      used: this.used,
      air: this.air,
      showGuides: this.options.guides,
    });
  }
}
