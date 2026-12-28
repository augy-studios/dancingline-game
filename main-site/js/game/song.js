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
  const chordAt = (beat) => song.chords[Math.floor(beat / 4) % song.chords.length];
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

  // Backing
  for (let b = 0; b < beats; b++) {
    const t = b * spb;
    const p = partAt(b);
    const c = chordAt(b);
    if (b % 4 === 0 && p.pad) {
      [0, 2, 4].forEach((d, i) => pad(degree(c + d), t, spb * 4, 0.05 * p.pad, 0.25 + i * 0.25));
    }
    if (p.kick && (p.kick === 2 || b % 2 === 0)) kick(t);
    if (p.snare && b % 2 === 1) {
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
      if (b % 4 === 3) note("triangle", hz(root + 7), t + spb / 2, spb * 0.45, 0.24 * p.bass, 0.006);
    }
    if (p.arp) {
      for (let q = 0; q < 4; q++) {
        const d = [0, 2, 4, 7][(b * 4 + q) % 4];
        note("sine", hz(degree(c + d) + 12), t + (q * spb) / 4, 0.16, 0.05 * p.arp, 0.003, 0.7, q % 2 ? 0.7 : -0.7);
      }
    }
  }

  // Lead: a gentle walk that lands on chord notes on strong beats
  let step = 7;
  const lead = [0, ...level.turns.map((t) => t.beat)];
  lead.forEach((b, i) => {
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
  [0, 2, 4, 7].forEach((d, i) => note("triangle", hz(degree(d) + 12), beats * spb + i * 0.02, 2.6, 0.13, 0.01, 0.5));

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
