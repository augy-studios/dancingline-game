// Writes a level's soundtrack straight into sample buffers.
// The lead plays one note per turn, so tapping on the melody is always right.

import { mulberry32 } from "./level.js";

export const RATE = 44100;
const TAIL = 3;
const TAU = Math.PI * 2;
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
};

const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

const WAVES = {
  sine: (p) => Math.sin(TAU * p),
  triangle: (p) => 1 - 4 * Math.abs(p - 0.5),
  pulse: (p) => (Math.sin(TAU * p) + Math.sin(TAU * 3 * p) / 3 + Math.sin(TAU * 5 * p) / 5) * 0.9,
};

// `level` needs def, spb, beats, duration, turns and pads.
export function renderSong(level) {
  const { def, spb, beats } = level;
  const song = def.song;
  const rand = mulberry32(def.seed);
  const scale = SCALES[song.scale];
  const size = Math.ceil((level.duration + TAIL) * RATE);
  const left = new Float32Array(size);
  const right = new Float32Array(size);
  const send = new Float32Array(size);

  const degree = (d) => song.root + 12 * Math.floor(d / 7) + scale[((d % 7) + 7) % 7];
  // Bars and chords are counted from the pickup, if the song has one.
  const pickup = song.pickup || 0;
  const chordAt = (beat) => song.chords[Math.max(0, Math.floor((beat - pickup + 1e-6) / 4)) % song.chords.length];
  const soft = song.voice === "piano";
  const partAt = (beat) => {
    let p = song.parts[0];
    for (const c of song.parts) if (c.beat <= beat) p = c;
    return p;
  };

  // One decaying note. `wet` feeds the echo, `pan` runs from -1 to 1.
  const note = (wave, freq, t, dur, peak, attack = 0.004, wet = 0, pan = 0) => {
    const fn = WAVES[wave];
    const from = Math.floor(t * RATE);
    const n = Math.min(size - from, Math.floor((attack + dur) * RATE));
    const rise = Math.max(1, attack * RATE);
    const fall = Math.exp(-6 / (dur * RATE));
    const gl = peak * (1 - pan * 0.5), gr = peak * (1 + pan * 0.5);
    const inc = freq / RATE;
    let phase = 0, level = 1;
    for (let i = 0; i < n; i++) {
      let a = i < rise ? i / rise : (level *= fall);
      if (n - i < 64) a *= (n - i) / 64;
      const v = fn(phase) * a;
      left[from + i] += v * gl;
      right[from + i] += v * gr;
      if (wet) send[from + i] += v * peak * wet;
      phase += inc;
      if (phase >= 1) phase -= 1;
    }
  };

  // Soft sustained chord note: two detuned voices with fading harmonics
  const pad = (midi, t, dur, peak, pan) => {
    const from = Math.floor(t * RATE);
    const n = Math.min(size - from, Math.floor(dur * 1.12 * RATE));
    const f = hz(midi) / RATE;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const swell = Math.sin(Math.PI * k);
      const a = peak * Math.sqrt(swell);
      const p1 = f * 0.9965 * i * TAU, p2 = f * 1.0035 * i * TAU;
      const h2 = 0.35 * swell, h3 = 0.16 * swell;
      const v1 = Math.sin(p1) + h2 * Math.sin(2 * p1) + h3 * Math.sin(3 * p1);
      const v2 = Math.sin(p2) + h2 * Math.sin(2 * p2) + h3 * Math.sin(3 * p2);
      left[from + i] += a * (v1 * (1 - pan) + v2 * pan);
      right[from + i] += a * (v2 * (1 - pan) + v1 * pan);
    }
  };

  // Filtered noise; higher `bright` keeps only the hiss
  const hit = (t, dur, peak, bright) => {
    const from = Math.floor(t * RATE);
    const n = Math.min(size - from, Math.floor(dur * RATE));
    let low = 0;
    for (let i = 0; i < n; i++) {
      const w = rand() * 2 - 1;
      low += (w - low) * bright;
      const v = (w - low) * peak * Math.exp((-5 * i) / n);
      left[from + i] += v;
      right[from + i] += v;
    }
  };

  const kick = (t) => {
    const from = Math.floor(t * RATE);
    const n = Math.min(size - from, Math.floor(0.28 * RATE));
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const s = i / RATE;
      phase += (44 + 110 * Math.exp(-s * 32)) / RATE;
      const v = Math.sin(TAU * phase) * 0.62 * Math.exp(-s * 13) * Math.min(1, (n - i) / 200);
      left[from + i] += v;
      right[from + i] += v;
    }
  };

  /* Piano. It has its own random stream, so the tune never depends on the backing. */

  const touch = mulberry32(def.seed ^ 0x9a0);
  const strikes = new Map();

  // One key struck once at full strength, mono. `hard` adds upper partials.
  const strike = (midi, hard) => {
    const key = midi * 2 + hard;
    if (strikes.has(key)) return strikes.get(key);
    const f = hz(midi);
    const ring = Math.max(0.35, Math.min(1.8, 1.1 * Math.pow(2, (64 - midi) / 24)));
    const out = new Float32Array(Math.ceil(ring * 4.5 * RATE));
    const shine = hard ? 1 : 0.65;
    [1, 0.46, 0.24, 0.13, 0.07, 0.04, 0.02].forEach((amp, i) => {
      const k = i + 1;
      const partial = f * k * Math.sqrt(1 + 0.0004 * k * k); // stiff strings run sharp
      if (partial > RATE * 0.4) return;
      const tau = (ring / (1 + 0.7 * i)) * RATE;
      const fall = Math.exp(-1 / tau);
      const n = Math.min(out.length, Math.ceil(tau * 7));
      for (const detune of [0.9994, 1.0006]) {
        const w = (TAU * partial * detune) / RATE;
        const turn = 2 * Math.cos(w);
        let a = 0.5 * amp * (i ? shine : 1);
        let now = 0, next = Math.sin(w);
        for (let j = 0; j < n; j++) {
          out[j] += now * a;
          a *= fall;
          const y = turn * next - now;
          now = next;
          next = y;
        }
      }
    });
    // The hammer: a short, dull knock
    let low = 0;
    const knock = Math.floor(0.018 * RATE);
    for (let j = 0; j < knock; j++) {
      low += (touch() * 2 - 1 - low) * (hard ? 0.2 : 0.12);
      out[j] += low * 0.5 * (1 - j / knock) ** 2;
    }
    const rise = Math.floor(0.005 * RATE);
    for (let j = 0; j < rise; j++) out[j] *= j / rise;
    strikes.set(key, out);
    return out;
  };

  // Holds a key for `hold` seconds, then the damper takes 0.25 s.
  const key = (midi, t, hold, vel, wet = 0.12) => {
    const tone = strike(midi, vel > 0.17 ? 1 : 0);
    const from = Math.floor(t * RATE);
    const n = Math.min(size - from, tone.length, Math.floor((hold + 0.25) * RATE));
    const release = Math.min(n, Math.floor(0.25 * RATE));
    const pan = Math.max(-0.5, Math.min(0.5, (midi - 64) / 40));
    const peak = vel * (0.92 + touch() * 0.16);
    const gl = peak * (1 - pan * 0.6), gr = peak * (1 + pan * 0.6);
    for (let i = 0; i < n; i++) {
      let v = tone[i];
      if (n - i <= release) v *= ((n - i - 1) / release) ** 2;
      left[from + i] += v * gl;
      right[from + i] += v * gr;
      send[from + i] += v * peak * wet;
    }
  };

  // Left hand patterns: notes per bar as scale steps above the chord root, an octave down
  const LEFT = { 1: [0, 4], 2: [0, 4, 7, 4], 3: [0, 4, 7, 9, 11, 9, 7, 4] };

  // Backing
  for (let k = 0; pickup + k < beats; k++) {
    const b = pickup + k;
    const t = b * spb;
    const p = partAt(b);
    const c = chordAt(b);
    if (k % 4 === 0 && p.pad) {
      const level = (soft ? 0.022 : 0.05) * p.pad;
      [0, 2, 4].forEach((d, i) => pad(degree(c + d), t, spb * 4, level, 0.25 + i * 0.25));
    }
    if (soft) {
      // No drums: just the left hand, held to the end of the bar like a pedal
      const notes = LEFT[p.left];
      if (!notes) continue;
      const each = 4 / notes.length;
      notes.forEach((d, i) => {
        const at = i * each - (k % 4);
        if (at < 0 || at >= 1 || b + at >= beats) return;
        const vel = (i === 0 ? 0.13 : 0.085) * (p.left === 1 ? 1.1 : 1);
        key(degree(c + d) - 12, (b + at) * spb, (4 - i * each) * spb, vel);
      });
      continue;
    }
    if (p.kick && (p.kick === 2 || k % 2 === 0)) kick(t);
    if (p.snare && k % 2 === 1) {
      hit(t, 0.17, 0.2 * p.snare, 0.25);
      note("triangle", 190, t, 0.09, 0.14 * p.snare, 0.001);
    }
    if (p.hat) {
      hit(t + spb / 2, 0.06, 0.1 * p.hat, 0.7);
      if (p.hat > 1) for (const q of [0.25, 0.75]) hit(t + spb * q, 0.035, 0.07, 0.8);
    }
    if (p.bass) {
      const root = degree(c) - 12;
      note("triangle", hz(root), t, spb * 0.8, 0.3 * p.bass, 0.006);
      if (k % 4 === 3) note("triangle", hz(root + 7), t + spb / 2, spb * 0.45, 0.24 * p.bass, 0.006);
    }
    if (p.arp) {
      for (let q = 0; q < 4; q++) {
        const d = [0, 2, 4, 7][(b * 4 + q) % 4];
        note("sine", hz(degree(c + d) + 12), t + (q * spb) / 4, 0.16, 0.05 * p.arp, 0.003, 0.7, q % 2 ? 0.7 : -0.7);
      }
    }
  }

  // The tune's shape over 16 beats, in half-beat slots: it climbs, then settles.
  // Every phrase reuses it and the chords bend it, so it comes round like a tune.
  const shape = () => {
    let d = 0;
    return Array.from({ length: 32 }, (_, i) => {
      d += [-1, 0, 1, 1, 2, -2][Math.floor(touch() * 6)] * (i < 18 ? 1 : -1);
      d = Math.max(-2, Math.min(5, d));
      return d;
    });
  };

  const pianoLead = () => {
    const contour = shape();
    const beatsOf = level.turns.map((t) => t.beat);
    let last = 9;
    beatsOf.forEach((b, i) => {
      const k = b - pickup;
      const c = chordAt(b);
      const gap = (beatsOf[i + 1] ?? beats) - b;
      const onBeat = Math.abs(k - Math.round(k)) < 0.01;
      const breath = gap >= 2; // the end of a phrase
      const inChord = (d) => (breath ? [0, 2] : [0, 2, 4]).includes((((d - c) % 7) + 7) % 7);
      let d = 8 + contour[((Math.round(k * 2) % 32) + 32) % 32];
      d = Math.max(last - (onBeat ? 4 : 2), Math.min(last + (onBeat ? 4 : 2), d));
      // Off the beat, never sit on the same note twice
      if (!onBeat && d === last) d += d > 9 ? -1 : 1;
      if (onBeat || breath) {
        const way = d >= last ? 1 : -1;
        const near = [0, way, -way, 2 * way, -2 * way, 3 * way, -3 * way].map((n) => d + n).filter(inChord);
        d = near.find((n) => n !== last) ?? near[0];
      }
      last = d;
      const accent = onBeat && Math.round(k) % 4 === 0 ? 0.035 : onBeat ? 0.01 : -0.02;
      const vel = 0.2 + accent - (breath ? 0.02 : 0);
      key(degree(d) + 12, b * spb, gap * spb + (breath ? 0.3 : 0.55), vel, 0.22);
    });
  };

  // Lead: a gentle walk that lands on chord notes on strong beats
  let step = 7;
  const lead = [0, ...level.turns.map((t) => t.beat)];
  if (soft) pianoLead();
  else lead.forEach((b, i) => {
    const c = chordAt(b);
    step += [-2, -1, 1, 2, 1, -1][Math.floor(rand() * 6)];
    step = Math.max(4, Math.min(13, step));
    let d = step;
    if (b % 1 === 0) {
      while (![0, 2, 4].includes((((d - c) % 7) + 7) % 7)) d += 1;
    }
    const f = hz(degree(d) + 12);
    const peak = i === 0 ? 0.2 : 0.26;
    note("triangle", f, b * spb, 0.75, peak, 0.004, 0.9);
    note("sine", f * 2, b * spb, 0.4, peak * 0.4, 0.003, 0.5);
    note("pulse", f, b * spb, 0.1, peak * 0.2, 0.002);
  });

  for (const p of level.pads) {
    note("sine", hz(degree(chordAt(p.beat)) + 24), p.beat * spb, 0.5, 0.09, 0.1, 1);
  }

  // Closing chord on the finish line
  if (soft) {
    [-7, 0, 4, 9, 14].forEach((d, i) => key(degree(d), beats * spb + i * 0.045, TAIL - 0.5, i ? 0.13 : 0.16, 0.2));
  } else {
    [0, 2, 4, 7].forEach((d, i) => note("triangle", hz(degree(d) + 12), beats * spb + i * 0.02, 2.6, 0.13, 0.01, 0.5));
  }

  // Ping-pong echo, then a soft limit
  const gap = Math.floor(spb * 0.75 * RATE);
  const tapL = new Float32Array(gap), tapR = new Float32Array(gap);
  for (let i = 0; i < size; i++) {
    const j = i % gap;
    const el = tapL[j], er = tapR[j];
    tapL[j] = send[i] + er * 0.34;
    tapR[j] = el * 0.9;
    left[i] = Math.tanh((left[i] + el * 0.26) * 1.15) * 0.82;
    right[i] = Math.tanh((right[i] + er * 0.26) * 1.15) * 0.82;
  }
  return [left, right];
}
