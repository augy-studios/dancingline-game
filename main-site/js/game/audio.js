// Music playback, the song clock and small sound effects.

import { RATE } from "./song.js";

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
      const job = level.def.song.src ? this.decode(level.def.song.src) : this.synth(level.def);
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
    const res = await fetch(src);
    if (!res.ok) throw new Error(`${src}: ${res.status}`);
    this.unlock();
    return this.ctx.decodeAudioData(await res.arrayBuffer());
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

  gem() { this.blip(1320, 0.16, "sine", 0.22); this.blip(1980, 0.28, "sine", 0.18, 1, 0.06); }
  lantern() { [660, 880, 1320].forEach((f, i) => this.blip(f, 0.5, "sine", 0.2, 1, i * 0.08)); }
  crash() { this.blip(190, 0.35, "square", 0.25, 0.25); this.blip(90, 0.5, "triangle", 0.5, 0.4); }
  fall() { this.blip(520, 0.6, "sine", 0.25, 0.2); }
  tick() { this.blip(880, 0.08, "sine", 0.2); }
}
