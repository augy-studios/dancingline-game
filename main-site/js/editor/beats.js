// Finds the tempo, beats and onsets of a song. Plain functions, so they run in a worker and in Node.

const WINDOW = 1024;
const HOP = 256;
const FINE = 32; // samples per step when timing an attack
const SLOWEST = 80;
const FASTEST = 170;
const PEAKS = 1200;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const tidy = (v) => Math.round(v * 10000) / 10000;
const quantile = (values, q) => {
  if (!values.length) return 0;
  const sorted = Float64Array.from(values).sort();
  return sorted[Math.floor((sorted.length - 1) * q)];
};

function makeFft(n) {
  const rev = new Uint32Array(n), cos = new Float32Array(n / 2), sin = new Float32Array(n / 2);
  const bits = Math.log2(n);
  for (let i = 0; i < n; i++) for (let b = 0; b < bits; b++) rev[i] |= ((i >> b) & 1) << (bits - 1 - b);
  for (let i = 0; i < n / 2; i++) {
    cos[i] = Math.cos((-2 * Math.PI * i) / n);
    sin[i] = Math.sin((-2 * Math.PI * i) / n);
  }
  return (re, im) => {
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) {
        const a = re[i], b = im[i];
        re[i] = re[j]; im[i] = im[j];
        re[j] = a; im[j] = b;
      }
    }
    for (let size = 2; size <= n; size *= 2) {
      const half = size / 2, step = n / size;
      for (let from = 0; from < n; from += size) {
        for (let k = 0; k < half; k++) {
          const i = from + k, j = i + half;
          const c = cos[k * step], s = sin[k * step];
          const x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c;
          re[j] = re[i] - x; im[j] = im[i] - y;
          re[i] += x; im[i] += y;
        }
      }
    }
  };
}

// How much new sound starts in each frame, over all pitches and in the bass alone.
export function onsetEnvelope(samples, rate, onProgress = () => {}) {
  const frames = Math.floor(samples.length / HOP) + 1;
  const fft = makeFft(WINDOW);
  const hann = Float32Array.from({ length: WINDOW }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / WINDOW));
  // Bands that widen with pitch.
  const edges = [1];
  while (edges.at(-1) < WINDOW / 2) edges.push(Math.min(WINDOW / 2, Math.max(edges.at(-1) + 1, Math.round(edges.at(-1) * 1.15))));
  const lowBands = edges.filter((e) => (e * rate) / WINDOW < 160).length;
  const re = new Float32Array(WINDOW), im = new Float32Array(WINDOW);
  const past = [new Float32Array(edges.length), new Float32Array(edges.length)];
  const all = new Float32Array(frames), low = new Float32Array(frames);

  for (let f = 0; f < frames; f++) {
    // Frame f is centred on sample f * HOP.
    const start = f * HOP - WINDOW / 2;
    for (let i = 0; i < WINDOW; i++) re[i] = (samples[start + i] || 0) * hann[i];
    im.fill(0);
    fft(re, im);
    const before = past[f & 1];
    for (let b = 0; b < edges.length - 1; b++) {
      let sum = 0;
      for (let k = edges[b]; k < edges[b + 1]; k++) sum += Math.hypot(re[k], im[k]);
      const level = Math.log1p((20 * sum) / Math.sqrt(edges[b + 1] - edges[b]) / (WINDOW / 8));
      const rise = f < 2 ? 0 : Math.max(0, level - before[b]);
      all[f] += rise;
      if (b < lowBands) low[f] += rise;
      before[b] = level;
    }
    if (!(f % 2000)) onProgress(f / frames);
  }
  return { all, low, fps: rate / HOP };
}

// Loudness in very short steps, with high sounds counted more, to time attacks closely.
function fineEnvelope(samples) {
  const out = new Float32Array(Math.floor(samples.length / FINE));
  let last = 0;
  for (let k = 0; k < out.length; k++) {
    let sum = 0;
    for (let i = k * FINE; i < (k + 1) * FINE; i++) {
      const x = samples[i], d = x - last;
      last = x;
      sum += x * x + 4 * d * d;
    }
    out[k] = Math.sqrt(sum / FINE);
  }
  return out;
}

// The moment a sound starts, near a time given by the spectrogram.
function attack(fine, rate, time) {
  const per = rate / FINE;
  const from = Math.max(1, Math.round((time - 0.025) * per));
  const to = Math.min(fine.length - 3, Math.round((time + 0.045) * per));
  let best = -1, rise = 0;
  for (let k = from; k <= to; k++) {
    const gain = Math.max(fine[k], fine[k + 1]) - Math.max(fine[k - 1], fine[k - 2] || 0);
    if (gain > rise) [best, rise] = [k, gain];
  }
  if (best < 0) return time;
  const floor = Math.min(fine[best - 1], fine[best - 2] || 0);
  const top = Math.max(fine[best], fine[best + 1], fine[best + 2]);
  const line = floor + (top - floor) * 0.25;
  let k = best;
  while (k > from && fine[k - 1] > line) k--;
  while (k < best + 2 && fine[k] < line) k++;
  return (k + 0.3) / per;
}

function pickOnsets(env, fine, rate) {
  const { all, low, fps } = env;
  const reach = Math.round(fps * 0.3), near = Math.max(2, Math.round(fps * 0.04));
  const sums = new Float64Array(all.length + 1);
  for (let i = 0; i < all.length; i++) sums[i + 1] = sums[i] + all[i];
  // What stands out above the sound around it.
  const sharp = Float32Array.from(all, (v, i) => {
    const a = Math.max(0, i - reach), b = Math.min(all.length, i + reach + 1);
    return Math.max(0, v - (sums[b] - sums[a]) / (b - a));
  });
  const floor = quantile(sharp.filter((v) => v > 0), 0.98) * 0.08;
  const found = [];
  for (let i = 1; i < sharp.length - 1; i++) {
    const v = sharp[i];
    if (v <= floor) continue;
    let top = true;
    for (let j = Math.max(0, i - near); j <= Math.min(sharp.length - 1, i + near); j++) {
      if (sharp[j] > v || (sharp[j] === v && j < i)) { top = false; break; }
    }
    if (!top) continue;
    let bass = 0;
    for (let j = i - 2; j <= i + 2; j++) bass = Math.max(bass, low[j] || 0);
    found.push({ time: attack(fine, rate, i / fps), strength: v, low: bass });
  }
  const loud = quantile(found.map((o) => o.strength), 0.95) || 1;
  const deep = quantile(found.map((o) => o.low), 0.95) || 1;
  for (const o of found) {
    o.strength = clamp01(o.strength / loud);
    o.low = clamp01(o.low / deep);
  }
  return { onsets: found, sharp };
}

// The likeliest tempo, roughly, from how well the song repeats itself.
function roughTempo(sharp, fps) {
  const n = sharp.length;
  let mean = 0;
  for (const v of sharp) mean += v;
  mean /= n || 1;
  // A little blur, so beats between two frames still match.
  const env = Float32Array.from(sharp, (v, i) => (v + 0.6 * ((sharp[i - 1] || 0) + (sharp[i + 1] || 0))) / 2.2 - mean);
  const longest = Math.min(n - 1, Math.ceil((fps * 60 * 4.2) / SLOWEST));
  const r = new Float64Array(longest + 2);
  for (let lag = 0; lag <= longest; lag++) {
    let sum = 0;
    for (let i = lag; i < n; i++) sum += env[i] * env[i - lag];
    r[lag] = sum / (n - lag);
  }
  const at = (lag) => {
    const i = Math.floor(lag), k = lag - i;
    return i + 1 > longest ? 0 : (r[i] * (1 - k) + r[i + 1] * k) / (r[0] || 1);
  };
  const scores = [];
  for (let bpm = SLOWEST; bpm <= FASTEST; bpm += 0.25) {
    const lag = (fps * 60) / bpm;
    const score = at(lag) + 0.8 * at(lag * 2) + 0.6 * at(lag * 4);
    const usual = Math.exp(-0.5 * (Math.log2(bpm / 125) / 0.9) ** 2);
    scores.push({ bpm, score: Math.max(0, score) * usual });
  }
  const peaks = scores.filter((s, i) => s.score > 0 && s.score >= (scores[i - 1]?.score ?? 0) && s.score >= (scores[i + 1]?.score ?? 0));
  peaks.sort((a, b) => b.score - a.score);
  return peaks.length ? peaks.slice(0, 3) : [{ bpm: 120, score: 0 }];
}

const weight = (o) => o.strength * o.strength + 0.5 * o.low * o.low;

// How strongly the onsets repeat at one rate, and where in the cycle they fall.
function comb(onsets, hz) {
  let re = 0, im = 0;
  for (const o of onsets) {
    const a = 2 * Math.PI * hz * o.time;
    re += o.w * Math.cos(a);
    im += o.w * Math.sin(a);
  }
  return { size: Math.hypot(re, im), phase: Math.atan2(im, re) / (2 * Math.PI) / hz };
}

// Closest tempo to a rough one that stays in step over the whole song.
function sharpen(onsets, rough, length) {
  const strength = (bpm) => {
    const hz = bpm / 60;
    return comb(onsets, hz).size + comb(onsets, hz * 2).size + 0.5 * comb(onsets, hz * 4).size;
  };
  let best = rough, top = strength(rough);
  let step = 60 / (length * 12), span = rough * 0.02;
  for (let pass = 0; pass < 2; pass++) {
    const centre = best;
    for (let bpm = centre - span; bpm <= centre + span; bpm += step) {
      const s = strength(bpm);
      if (s > top) [best, top] = [bpm, s];
    }
    span = step;
    step /= 10;
  }
  return { bpm: best, size: top };
}

// Where the grid sits, then a straight line fit of beats against time to remove drift.
function fitGrid(onsets, bpm) {
  let step = 15 / bpm; // a quarter of a beat
  let start = comb(onsets, 1 / step).phase;
  for (const reach of [0.045, 0.035, 0.025, 0.02]) {
    let sw = 0, sn = 0, st = 0, snn = 0, snt = 0;
    for (const o of onsets) {
      const n = Math.round((o.time - start) / step);
      const off = o.time - start - n * step;
      if (Math.abs(off) > reach) continue;
      const w = o.w * (1 - (off / reach) ** 2 * 0.8);
      sw += w; sn += w * n; st += w * o.time; snn += w * n * n; snt += w * n * o.time;
    }
    const spread = snn - (sn * sn) / sw;
    if (!(spread > 0)) break;
    const slope = (snt - (sn * st) / sw) / spread;
    if (Math.abs(slope / step - 1) < 0.004) step = slope;
    start = (st - step * sn) / sw;
  }
  const period = step * 4;
  // Which of the four quarters is the beat: the one with the most bass and weight.
  const sums = [0, 0, 0, 0];
  for (const o of onsets) {
    const n = Math.round((o.time - start) / step);
    const off = Math.abs(o.time - start - n * step);
    if (off < 0.03) sums[((n % 4) + 4) % 4] += o.strength * o.strength + 2 * o.low * o.low;
  }
  let offset = (((start + sums.indexOf(Math.max(...sums)) * step) % period) + period) % period;
  if (offset > period - 0.02) offset = Math.max(0, offset - period);
  return { bpm: 60 / period, offset };
}

// Moves onsets that are close to a quarter or a third of a beat exactly onto it.
export function snap(onsets, bpm, offset) {
  const beat = 60 / bpm;
  const out = [];
  for (const o of onsets) {
    const on = [3, 4].map((n) => offset + (Math.round(((o.time - offset) * n) / beat) * beat) / n)
      .reduce((a, b) => (Math.abs(b - o.time) <= Math.abs(a - o.time) ? b : a));
    const time = tidy(Math.max(0, Math.abs(on - o.time) < 0.03 ? on : o.time));
    const last = out.at(-1);
    if (last && time - last.time < 0.001) {
      last.strength = Math.max(last.strength, o.strength);
      last.low = Math.max(last.low, o.low);
    } else out.push({ time, strength: o.strength, low: o.low });
  }
  return out;
}

// Stretches of the song with about the same loudness, cut on bar lines.
function findSections(samples, rate, bpm, offset) {
  const bar = 240 / bpm, duration = samples.length / rate;
  const bars = [];
  for (let from = 0, to = offset > 0.05 ? offset : offset + bar; from < duration; from = to, to += bar) {
    let sum = 0;
    const a = Math.floor(from * rate), b = Math.min(samples.length, Math.floor(to * rate));
    for (let i = a; i < b; i++) sum += samples[i] * samples[i];
    bars.push({ from, to: Math.min(to, duration), energy: Math.sqrt(sum / Math.max(1, b - a)) });
  }
  const loud = quantile(bars.map((b) => b.energy), 0.95) || 1;
  const sections = [];
  bars.forEach((b, i) => {
    const energy = clamp01(b.energy / loud);
    const s = sections.at(-1);
    // A change has to last two bars.
    const next = clamp01((bars[i + 1]?.energy ?? b.energy) / loud);
    const changed = s && s.bars >= 4 && Math.abs(energy - s.energy) > 0.18 && Math.abs(next - s.energy) > 0.18;
    if (!s || changed) sections.push({ from: b.from, to: b.to, energy, bars: 1 });
    else {
      s.energy = (s.energy * s.bars + energy) / (s.bars + 1);
      s.bars += 1;
      s.to = b.to;
    }
  });
  return sections.map((s) => ({ from: tidy(s.from), to: tidy(s.to), energy: tidy(s.energy) }));
}

export function drawPeaks(samples, count = PEAKS) {
  const peaks = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const a = Math.floor((i * samples.length) / count), b = Math.floor(((i + 1) * samples.length) / count);
    for (let j = a; j < b; j++) peaks[i] = Math.max(peaks[i], Math.abs(samples[j]));
  }
  return peaks;
}

// `samples` is one channel. About 22050 samples a second is enough.
export function analyse(samples, rate, onProgress = () => {}) {
  const env = onsetEnvelope(samples, rate, (p) => onProgress(p * 0.7));
  const { onsets, sharp } = pickOnsets(env, fineEnvelope(samples), rate);
  onProgress(0.75);

  let bpm = 120, offset = 0;
  if (onsets.length >= 4) {
    const weighed = onsets.map((o) => ({ ...o, w: weight(o) }));
    const length = samples.length / rate;
    const total = weighed.reduce((t, o) => t + o.w, 0);
    let best = null;
    for (const c of roughTempo(sharp, env.fps)) {
      const fine = sharpen(weighed, c.bpm, length);
      // How well the song repeats counts for most; a tight fit settles close calls.
      const score = c.score * (1 + (0.15 * fine.size) / total);
      if (!best || score > best.score) best = { bpm: fine.bpm, score };
    }
    onProgress(0.9);
    ({ bpm, offset } = fitGrid(weighed, best.bpm));
  }
  bpm = Math.round(bpm * 1000) / 1000;
  offset = tidy(offset);

  const beats = [];
  for (let k = 0; offset + (k * 60) / bpm < samples.length / rate; k++) beats.push(tidy(offset + (k * 60) / bpm));
  const result = {
    bpm, offset, beats,
    onsets: snap(onsets, bpm, offset),
    sections: findSections(samples, rate, bpm, offset),
    peaks: drawPeaks(samples),
  };
  onProgress(1);
  return result;
}
