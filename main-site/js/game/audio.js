// Music playback, the song clock and small sound effects.

import { EFFECT_FILES, soundUrl } from "../sound-files.js";
import { RATE } from "./song.js";

const LOAD_MS = 20000;

// Crown flourishes in D major: each later one starts higher and climbs further.
const CROWNS = [
  [293.7, 370, 440, 587.3],
  [370, 440, 587.3, 740, 880],
  [440, 587.3, 740, 880, 1174.7, 1480],
];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.songs = new Map();
    this.source = null;
    this.startedAt = 0;
    this.musicVolume = 0.8;
    this.sfxVolume = 0.7;
  }

  // Must first run inside a tap or key press.
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx({ latencyHint: "interactive" });
      this.music = this.ctx.createGain();
      this.sfx = this.ctx.createGain();
      this.music.connect(this.ctx.destination);
      this.sfx.connect(this.ctx.destination);
      this.setVolumes(this.musicVolume, this.sfxVolume);
      this.loadEffects();
    }
    if (this.ctx.state !== "running") this.ctx.resume().catch(() => {});
  }

  setVolumes(music, sfx) {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    if (!this.ctx) return;
    this.music.gain.value = music;
    this.sfx.gain.value = sfx;
  }

  // Levels may name a recorded file; otherwise the song is synthesised.
  prepare(level) {
    const id = level.def.id;
    if (!this.songs.has(id)) {
      const { src } = level.def.song;
      // A recording that won't load or decode gives way to the synthesised song.
      const job = src
        ? this.decode(src).catch((err) => {
          console.info("no recording, using the synth:", err.message);
          return this.synth(level.def);
        })
        : this.synth(level.def);
      this.songs.set(id, job.catch((err) => {
        this.songs.delete(id);
        console.warn("song failed to load:", err);
        return null;
      }));
    }
    return this.songs.get(id);
  }

  synth(def) {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL("./song-worker.js", import.meta.url), { type: "module" });
      worker.onmessage = ({ data }) => {
        worker.terminate();
        const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        const buffer = new Offline(2, 1, RATE).createBuffer(2, data[0].length, RATE);
        data.forEach((channel, i) => buffer.copyToChannel(channel, i));
        resolve(buffer);
      };
      worker.onerror = (e) => {
        worker.terminate();
        reject(new Error(e.message || "song worker failed"));
      };
      worker.postMessage(def);
    });
  }

  async decode(src) {
    const res = await fetch(src, { signal: AbortSignal.timeout(LOAD_MS) });
    if (!res.ok) throw new Error(`${src}: ${res.status}`);
    this.unlock();
    return this.ctx.decodeAudioData(await res.arrayBuffer());
  }

  // Recorded effects, for whichever files the site has. The rest stay synthesised.
  loadEffects() {
    this.effects ??= new Map();
    if (this.asked || !this.ctx) return;
    this.asked = true;
    for (const name of EFFECT_FILES) {
      this.decode(soundUrl(name)).then((buffer) => this.effects.set(name, buffer), () => {});
    }
  }

  recorded(name) {
    const buffer = this.effects?.get(name);
    if (!buffer || !this.live) return false;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.sfx);
    source.start();
    return true;
  }

  play(buffer, offset) {
    this.stop(0);
    if (!this.ctx || !buffer) return;
    const at = this.ctx.currentTime + 0.03;
    const gain = this.ctx.createGain();
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gain).connect(this.music);
    source.start(at, Math.max(0, offset));
    this.source = { source, gain };
    this.startedAt = at - offset;
  }

  stop(fade = 0.4) {
    if (!this.source) return;
    const { source, gain } = this.source;
    const now = this.ctx.currentTime;
    gain.gain.setValueAtTime(1, now);
    gain.gain.linearRampToValueAtTime(0, now + fade);
    source.stop(now + fade + 0.01);
    this.source = null;
  }

  // Song position as heard, or null when nothing is audible.
  time() {
    if (!this.source || this.ctx.state !== "running") return null;
    return this.ctx.currentTime - this.startedAt - (this.ctx.outputLatency || this.ctx.baseLatency || 0);
  }

  blip(freq, dur, type = "sine", peak = 0.3, slide = 1, delay = 0) {
    if (!this.ctx || this.ctx.state !== "running") return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(peak, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + dur);
  }

  get live() {
    return this.ctx?.state === "running";
  }

  // A soft-edged tone for the effects, `delay` seconds from now.
  tone(freq, dur, peak, { type = "sine", slide = 1, delay = 0, attack = 0.004 } = {}) {
    if (!this.live) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide !== 1) o.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // Filtered noise, its filter sweeping from `freq` to `freq * slide`.
  noise(dur, peak, type, freq, { q = 0.7, slide = 1, delay = 0, attack = 0.003 } = {}) {
    if (!this.live) return;
    const ctx = this.ctx;
    if (this.hiss?.sampleRate !== ctx.sampleRate) {
      this.hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = this.hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    source.buffer = this.hiss;
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freq, t);
    filter.frequency.exponentialRampToValueAtTime(freq * slide, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    source.connect(filter).connect(g).connect(this.sfx);
    source.start(t, Math.random() * 0.5);
    source.stop(t + dur + 0.02);
  }

  // Short glassy chime, then a few tiny sparkles
  gem() {
    if (this.recorded("gem")) return;
    this.tone(1760, 0.32, 0.16);
    this.tone(1760 * 2.76, 0.14, 0.05);
    this.tone(1760 * 1.5, 0.22, 0.07, { delay: 0.035 });
    [3520, 4699, 5920, 7040].forEach((f, i) => this.tone(f, 0.16, 0.028 - i * 0.004, { delay: 0.07 + i * 0.045 }));
    this.noise(0.3, 0.02, "highpass", 7000, { delay: 0.03, attack: 0.04 });
  }

  // Warm rising flourish for crown 0, 1 or 2
  crown(n = 0) {
    const tier = Math.max(0, Math.min(2, n | 0));
    if (this.recorded(`crown-${tier + 1}`)) return;
    const notes = CROWNS[tier];
    notes.forEach((f, i) => {
      const delay = i * 0.075;
      const dur = i === notes.length - 1 ? 0.8 + tier * 0.25 : 0.45;
      this.tone(f, dur, 0.11, { type: "triangle", delay, attack: 0.012 });
      this.tone(f * 1.004, dur, 0.05, { delay, attack: 0.02 });
      if (tier > 0) this.tone(f * 2, dur * 0.6, 0.025 * tier, { delay });
    });
    // A held chord under the later ones
    if (tier > 0) {
      const delay = notes.length * 0.075 - 0.05;
      for (const f of notes.slice(0, tier + 1)) this.tone(f / 2, 0.9 + tier * 0.3, 0.045, { delay, attack: 0.08 });
    }
    if (tier === 2) this.noise(0.9, 0.018, "highpass", 6500, { delay: 0.35, attack: 0.15 });
  }

  // A springy lift off a jump pad
  jump() {
    this.tone(300, 0.2, 0.17, { slide: 2.1, attack: 0.006 });
    this.noise(0.16, 0.08, "bandpass", 700, { slide: 3, attack: 0.01 });
  }

  // Soft airy thump
  land() {
    this.noise(0.22, 0.22, "lowpass", 1400, { slide: 0.18, attack: 0.008 });
    this.tone(125, 0.16, 0.2, { slide: 0.5 });
  }

  // A woody knock, then bits falling
  crash() {
    if (this.recorded("crash")) return;
    this.tone(210, 0.14, 0.34, { slide: 0.6, attack: 0.002 });
    this.tone(437, 0.07, 0.14, { type: "triangle", slide: 0.85, attack: 0.001 });
    this.tone(85, 0.36, 0.26, { slide: 0.55 });
    this.noise(0.06, 0.5, "bandpass", 900, { q: 2.5, attack: 0.001 });
    for (let i = 0; i < 10; i++) {
      const delay = 0.08 + i * 0.05 + Math.random() * 0.04;
      this.noise(0.035 + Math.random() * 0.04, 0.3 * (1 - i / 12), "bandpass", 500 + Math.random() * 2400, { q: 5, delay });
    }
  }

  fall() {
    this.tone(520, 0.7, 0.2, { slide: 0.2, attack: 0.02 });
    this.tone(262, 0.7, 0.07, { type: "triangle", slide: 0.2, attack: 0.04 });
  }

  // Into the water: a slap, a deep gulp, then drops
  splash() {
    if (this.recorded("splash")) return;
    this.noise(0.5, 0.42, "lowpass", 3200, { slide: 0.16, attack: 0.006 });
    this.noise(0.9, 0.12, "bandpass", 1500, { q: 0.6, slide: 0.5, delay: 0.08, attack: 0.08 });
    this.tone(190, 0.34, 0.26, { slide: 0.35, delay: 0.03, attack: 0.012 });
    for (let i = 0; i < 7; i++) {
      this.tone(420 + Math.random() * 700, 0.07, 0.05 * (1 - i / 9), { slide: 1.7, delay: 0.24 + i * 0.075 + Math.random() * 0.04 });
    }
  }

  // A crown landing on the finish screen
  chime(n) { this.crown(n); }

  // The gem count on the finish screen, running up and then done
  count(done = false) {
    if (this.recorded(done ? "counted" : "count")) return;
    if (done) this.tone(1175, 0.4, 0.12, { type: "triangle" });
    else for (let i = 0; i < 8; i++) this.tone(880 + i * 40, 0.06, 0.06, { delay: i * 0.09 });
  }

  tick() { this.blip(880, 0.08, "sine", 0.2); }
}
