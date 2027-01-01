// Music playback, the song clock and small sound effects.

import { EFFECT_FILES, soundUrl } from "../sound-files.js";
import { RATE } from "./song.js";

// A slow download may take as long as it needs. It only ends when nothing has come in for this many seconds.
const QUIET = 30;
const TRIES = 3;
const REST_MS = 1500; // before another try
const TYPICAL_SONG = 3e6; // bytes, when the server does not say
const TAIL = 1.5; // seconds of a cut song after the last beat

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// A level without its functions
export const plain = (def) => Object.fromEntries(Object.entries(def).filter(([, v]) => typeof v !== "function"));

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.held = null; // the one song kept: { id, stop, job, told }
    this.effects = new Map();
    this.source = null;
    this.startedAt = 0;
    this.musicVolume = 1;
    this.sfxVolume = this.alwaysVolume = 0.7;
  }

  // Must first run inside a tap or key press.
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx({ latencyHint: "interactive" });
      this.music = this.ctx.createGain();
      this.sfx = this.ctx.createGain();
      this.always = this.ctx.createGain();
      this.music.connect(this.ctx.destination);
      this.sfx.connect(this.ctx.destination);
      this.always.connect(this.ctx.destination);
      this.setVolumes(this.musicVolume, this.sfxVolume, this.alwaysVolume);
    }
    if (this.ctx.state !== "running") this.ctx.resume().catch(() => {});
  }

  // The line dying and the finish screen's crowns have their own volume: they play even with sound effects off.
  setVolumes(music, sfx, always = sfx) {
    this.musicVolume = music;
    this.sfxVolume = sfx;
    this.alwaysVolume = always;
    if (!this.ctx) return;
    this.music.gain.value = music;
    this.sfx.gain.value = sfx;
    this.always.gain.value = always;
  }

  // The level's own recording, or for our own levels a synthesised song.
  // A recording is never replaced: if it can't load, the level is silent and says so.
  // `told` hears how much of it is here, from 0 to 1.
  // Only this level's song is kept: unpacked, a long one takes some 90 MB, and a phone can't hold them all.
  prepare(level, told = () => {}) {
    this.loadEffects();
    const id = level.def.id;
    if (this.held?.id !== id) {
      this.held?.stop.abort();
      const held = (this.held = { id, stop: new AbortController() });
      const { src } = level.def.song;
      const job = src ? this.fetchSong(src, held.stop.signal, (share) => held.told(share)).then((buffer) => this.cut(buffer, level)) : this.synth(level.def);
      held.job = job.catch((err) => {
        if (this.held === held) this.held = null;
        if (!held.stop.signal.aborted) console.warn("song failed to load:", err);
        return null;
      });
    }
    this.held.told = told; // whoever asked last
    return this.held.job.finally(() => told(1));
  }

  // Tries again after a lost connection, unless the song isn't there at all or another level was opened.
  async fetchSong(src, signal, told) {
    for (let left = TRIES - 1; ; left--) {
      try {
        const buffer = await this.decode(src, told, signal);
        signal.throwIfAborted();
        return buffer;
      } catch (err) {
        if (!left || err.missing || signal.aborted) throw err;
      }
      await sleep(REST_MS);
      signal.throwIfAborted();
    }
  }

  // A level's beat 0 is `from` seconds into its recording, which may `fade` out as it ends.
  cut(buffer, level) {
    const { from = 0, fade = 0 } = level.def.song;
    if (!from && !fade) return buffer;
    const rate = buffer.sampleRate;
    const start = Math.max(0, Math.round((from + level.begin) * rate));
    const length = Math.min(buffer.length - start, Math.ceil((level.length + Math.max(TAIL, fade - 1)) * rate));
    const out = this.ctx.createBuffer(buffer.numberOfChannels, length, rate);
    const tail = Math.min(length, Math.round(fade * rate)), rise = start ? Math.round(0.01 * rate) : 0;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
      const data = out.getChannelData(c);
      data.set(buffer.getChannelData(c).subarray(start, start + length));
      for (let i = 0; i < rise; i++) data[i] *= i / rise;
      for (let i = 0; i < tail; i++) data[length - 1 - i] *= i / tail;
    }
    return out;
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
      // Functions can't be sent to a worker, and the song needs none of them.
      worker.postMessage(plain(def));
    });
  }

  async decode(src, told, signal) {
    const data = await this.download(src, told, signal);
    this.unlock();
    return this.ctx.decodeAudioData(data);
  }

  // Unpacking the song takes a while too, so the last tenth is left for it.
  async download(src, told = () => {}, signal) {
    const stop = new AbortController(), parts = [];
    const leave = () => stop.abort(signal.reason);
    signal?.addEventListener("abort", leave);
    // Counted in ticks, so the time a slow phone is busy building the level isn't held against the download.
    let got = 0, quiet = 0;
    const timer = setInterval(() => { if (++quiet >= QUIET) stop.abort(new Error(`${src}: stalled`)); }, 1000);
    try {
      signal?.throwIfAborted();
      const res = await fetch(src, { signal: stop.signal });
      if (!res.ok) throw Object.assign(new Error(`${src}: ${res.status}`), { missing: res.status < 500 });
      const size = Number(res.headers.get("content-length")) || TYPICAL_SONG;
      for (const reader = res.body.getReader(); ; ) {
        const { done, value } = await reader.read();
        if (done) break;
        quiet = 0;
        parts.push(value);
        got += value.length;
        told(0.9 * Math.min(1, got / size));
      }
      return await new Blob(parts).arrayBuffer();
    } finally {
      clearInterval(timer);
      signal?.removeEventListener("abort", leave);
    }
  }

  // Recorded effects. Any the site doesn't have yet are asked for again when a level opens.
  loadEffects() {
    for (const name of EFFECT_FILES) {
      if (this.effects.has(name)) continue;
      this.effects.set(name, null);
      this.decode(soundUrl(name)).then(
        (buffer) => this.effects.set(name, buffer),
        () => this.effects.delete(name)
      );
    }
  }

  // Like the songs, these are never replaced by a made-up sound.
  recorded(name, out = this.sfx) {
    const buffer = this.effects.get(name);
    if (!buffer || !this.live) return;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(out);
    source.start();
  }

  // `offset` is where in the song to begin. Below zero, the song waits that long first.
  play(buffer, offset) {
    this.stop(0);
    if (!this.ctx || !buffer) return;
    const at = this.ctx.currentTime + 0.03;
    const gain = this.ctx.createGain();
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(gain).connect(this.music);
    source.start(at + Math.max(0, -offset), Math.max(0, offset));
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

  // Seconds from a sound being played to it being heard, as far as the browser knows.
  delay() {
    return this.ctx?.outputLatency || this.ctx?.baseLatency || 0;
  }

  // Song position as heard, or null when nothing is audible.
  time() {
    if (!this.source || this.ctx.state !== "running") return null;
    return this.ctx.currentTime - this.startedAt - this.delay();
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

  // The finish screen opening with 1, 2 or 3 crowns kept
  crowns(n) {
    if (n) this.recorded(`crown-${Math.min(3, n)}`, this.always);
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

  crash() { this.recorded("crash", this.always); }

  splash() { this.recorded("splash", this.always); }

  tick() { this.blip(880, 0.08, "sine", 0.2); }
}
