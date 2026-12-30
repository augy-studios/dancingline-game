// Preparing a player's own song, with sounds made in code. Run with: node --test tests/*.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyse } from "../main-site/js/editor/beats.js";
import { MAX_FILE, prepareSong, sniffType } from "../main-site/js/editor/music.js";
import { suggestPath } from "../main-site/js/editor/suggest.js";
import { GAP } from "../main-site/js/made/taps.js";
import { compileLevel, mulberry32 } from "../main-site/js/game/level.js";
import { Run } from "../main-site/js/game/run.js";
import "../main-site/vendor/mp3-encoder/WasmMediaEncoder.min.js";

const RATE = 22050;

// Adds a short hit: a falling tone with a sharp start.
function hit(out, time, hz, loud, length = 0.08, rate = RATE) {
  const from = Math.round(time * rate);
  for (let i = 0; i < length * rate && from + i < out.length; i++) {
    out[from + i] += loud * Math.sin((2 * Math.PI * hz * i) / rate) * Math.exp((-4 * i) / (length * rate)) * Math.min(1, i / 20);
  }
}

function addNoise(out, loud, seed = 3) {
  const rand = mulberry32(seed);
  for (let i = 0; i < out.length; i++) out[i] += (rand() * 2 - 1) * loud;
  return out;
}

function clicks(bpm, offset, seconds = 60, noise = 0.02) {
  const out = new Float32Array(Math.round(seconds * RATE));
  for (let k = 0; offset + (k * 60) / bpm < seconds; k++) hit(out, offset + (k * 60) / bpm, 1000, 0.7);
  return addNoise(out, noise);
}

// Drums, bass and a tune, quiet for a few bars in the middle.
function tune(bpm, offset, seconds = 80) {
  const out = new Float32Array(Math.round(seconds * RATE));
  const beat = 60 / bpm, rand = mulberry32(9);
  const notes = [0, 0.5, 1.5, 2, 3, 3.5];
  for (let k = 0; offset + k * beat < seconds; k++) {
    const t = offset + k * beat, quiet = k >= 64 && k < 96;
    if (!quiet) {
      hit(out, t, 60, 0.8, 0.15);
      if (k % 2) hit(out, t, 2500, 0.3, 0.06);
      hit(out, t + beat / 2, 7000, 0.12, 0.03);
    }
    for (const n of notes) if (Math.floor(n) === k % 4) hit(out, t + (n % 1) * beat, 300 + Math.floor(rand() * 6) * 60, quiet ? 0.1 : 0.25, 0.2);
    if (!quiet && k % 4 === 0) hit(out, t, 110, 0.3, beat * 2);
  }
  return addNoise(out, 0.01);
}

const near = (value, want, within, what) => assert.ok(Math.abs(value - want) <= within, `${what}: ${value}, wanted ${want}`);

for (const [bpm, offset] of [[80, 0.21], [96.5, 0], [102, 0.437], [124.9, 0.08], [135, 0.3], [150, 0.111], [168, 0.25]]) {
  test(`clicks at ${bpm} bpm, starting at ${offset} s`, () => {
    const song = analyse(clicks(bpm, offset), RATE);
    near(song.bpm, bpm, 0.1, "bpm");
    near(song.offset, offset, 0.015, "offset");
    near(song.beats.at(-1), offset + Math.round((song.beats.at(-1) - offset) / (60 / bpm)) * (60 / bpm), 0.02, "last beat");
  });
}

test("a tempo stays exact over a long noisy song", () => {
  const song = analyse(clicks(127.37, 0.05, 420, 0.08), RATE);
  near(song.bpm, 127.37, 0.02, "bpm");
  near(song.offset, 0.05, 0.015, "offset");
});

test("very slow and very fast clicks are counted in the usual range", () => {
  near(analyse(clicks(60, 0.1), RATE).bpm, 120, 0.2, "half");
  near(analyse(clicks(200, 0.1), RATE).bpm, 100, 0.2, "double");
});

const SONG = analyse(tune(112, 0.35), RATE);

test("a tune gives its tempo, onsets, sections and waveform", () => {
  near(SONG.bpm, 112, 0.1, "bpm");
  near(SONG.offset, 0.35, 0.015, "offset");
  assert.ok(SONG.onsets.length > 200);
  for (const o of SONG.onsets) assert.ok(o.strength >= 0 && o.strength <= 1 && o.low >= 0 && o.low <= 1);
  assert.ok(SONG.sections.length >= 3, JSON.stringify(SONG.sections));
  assert.ok(SONG.sections.some((s) => s.energy < 0.45));
  assert.equal(SONG.peaks.length, 1200);
});

test("silence does not break the beat finding", () => {
  const song = analyse(new Float32Array(20 * RATE), RATE);
  assert.equal(song.bpm, 120);
  assert.deepEqual(song.onsets, []);
});

function finish(def, slack = 0, seed = 1) {
  const game = new Run(compileLevel(def));
  game.autoplay = !slack;
  game.state = "playing";
  const rand = mulberry32(seed);
  let miss = null;
  while (game.state === "playing") {
    const p = game.player;
    if (slack && game.level.segments[p.turn + 1]) {
      miss ??= (rand() * 2 - 1) * slack * def.speed;
      if (-game.toCorner() >= miss && p.grounded) {
        game.turn();
        miss = null;
      }
    }
    game.step();
  }
  return game;
}

function checkPath(song, options, closest) {
  const def = suggestPath({ duration: 80, ...song }, options);
  const level = compileLevel(def);
  const game = finish(def);
  const what = JSON.stringify(options);
  assert.equal(game.state, "done", `${what} died at beat ${game.beat.toFixed(2)}`);
  assert.equal(level.gems.length, 10, what);
  assert.equal(game.gemsTaken.size, 10, what);
  assert.equal(level.lanterns.length, 3, what);
  assert.equal(game.lit.size, 3, what);
  const times = level.turns.map((t) => t.beat * level.spb);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= closest - 0.002, `${what} turns ${times[i] - times[i - 1]} s apart`);
  for (const s of level.segments) assert.ok(s.beats > 0, what);
  // Each continue from a crown also reaches the end.
  level.lanterns.forEach((l, index) => {
    const again = new Run(level);
    again.autoplay = true;
    again.lit = new Set([index]);
    again.checkpoint = { index, gems: new Set() };
    again.toLantern();
    again.state = "playing";
    while (again.state === "playing") again.step();
    assert.equal(again.state, "done", `${what} crown ${index}`);
  });
  return { def, level };
}

test("suggested paths compile and finish at every difficulty", () => {
  const counts = [];
  for (const [i, closest] of GAP.entries()) {
    const { def, level } = checkPath(SONG, { difficulty: i + 1, seed: 5 }, closest);
    counts.push(level.turns.length);
    near(level.duration, 80, 0.01, "duration");
    for (let seed = 1; seed <= 10; seed++) assert.equal(finish(def, i < 6 ? 0.06 : 0.045, seed).state, "done", `difficulty ${i + 1} by eye`);
    if (i >= 6) assert.ok(level.pads.length > 0, "jumps");
    else if (i < 3) assert.equal(level.pads.length, 0);
    // Turns are on the beat grid.
    for (const t of level.turns) {
      const step = ((t.beat * level.spb - SONG.offset) * SONG.bpm * 12) / 60;
      assert.ok(Math.abs(step - Math.round(step)) < 0.01);
    }
  }
  assert.ok(counts.length === 10 && counts[0] < counts[4] && counts[4] <= counts[9], String(counts));
});

test("a suggested path can cover part of a song, and the seed fixes it", () => {
  const options = { difficulty: 3, from: 10, to: 40, seed: 2 };
  const { def, level } = checkPath(SONG, options, 0.35);
  assert.equal(def.from, 10);
  near(level.duration, 30, 0.01, "duration");
  assert.deepEqual(suggestPath({ duration: 80, ...SONG }, options), def);
  assert.throws(() => suggestPath({ duration: 80, ...SONG }, { from: 10, to: 15 }), { code: "too-short" });
});

test("repeated bars get the same rhythm", () => {
  const { level } = checkPath(SONG, { difficulty: 3 }, 0.35);
  const beat = 60 / SONG.bpm;
  const bar = (n) => level.turns.map((t) => (t.beat * level.spb - SONG.offset) / beat - n * 4).filter((b) => b >= -0.01 && b < 3.99).map((b) => b.toFixed(2));
  const rhythms = Array.from({ length: 12 }, (_, n) => bar(n + 2).join());
  const often = Math.max(...rhythms.map((r) => rhythms.filter((other) => other === r).length));
  assert.ok(often >= 8, rhythms.join(" | "));
});

test("a song with no notes still gets a path", () => {
  checkPath({ bpm: 120, offset: 0, onsets: [], sections: [] }, { difficulty: 5 }, 0.25);
});

/* prepareSong, with stand-ins for the browser's decoder and workers */

function wav(samples, rate) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return b;
}

// What the stand-in decoder "hears": the last sound put in, or the one the encoder was given.
let heard = null;
const sound = (samples, rate) => ({ sampleRate: rate, numberOfChannels: 1, length: samples.length, duration: samples.length / rate, getChannelData: () => samples });

globalThis.OfflineAudioContext = class {
  async decodeAudioData() {
    if (!heard) throw new Error("EncodingError");
    return heard;
  }
};

const encoded = [];
globalThis.self = { WasmMediaEncoder: globalThis.WasmMediaEncoder };
globalThis.Worker = class {
  constructor(url) {
    this.url = String(url);
  }
  terminate() {
    this.ended = true;
  }
  async postMessage(job) {
    const send = (data) => !this.ended && this.onmessage({ data });
    if (this.url.endsWith("beat-worker.js")) return send({ result: analyse(job.samples, job.rate, (progress) => send({ progress })) });
    globalThis.self.postMessage = send;
    await import("../main-site/js/editor/mp3-worker.js");
    encoded.push(job.bitrate);
    const wasm = readFileSync(new URL("../main-site/vendor/mp3-encoder/mp3.wasm", import.meta.url));
    heard = sound(job.channels[0].slice(), job.rate);
    await globalThis.self.onmessage({ data: { ...job, wasm } });
  }
};

const TUNE = tune(112, 0.35, 20 * 2);
const fails = (promise, code) => assert.rejects(promise, (error) => error.code === code && typeof error.message === "string");
const load = (seconds = 40) => {
  const samples = new Float32Array(Math.round(seconds * 44100));
  for (let i = 0; i < samples.length; i++) samples[i] = TUNE[(i >> 1) % TUNE.length];
  heard = sound(samples, 44100);
  return new Blob([wav(samples.subarray(0, 1000), 44100)]);
};

test("file types are told from their first bytes", () => {
  const bytes = (...parts) => new Uint8Array(Buffer.concat(parts.map((p) => Buffer.from(p))));
  const frame = [0xff, 0xfb, 0x90, 0x00, ...new Array(413).fill(0)];
  assert.equal(sniffType(bytes(frame, frame)), "mp3");
  assert.equal(sniffType(bytes("ID3", [4, 0, 0, 0, 0, 0, 2, 0, 0], frame)), "mp3");
  assert.equal(sniffType(bytes("RIFF....WAVEfmt ")), "wav");
  assert.equal(sniffType(bytes("OggS", [0, 2, 0, 0])), "ogg");
  assert.equal(sniffType(bytes([0, 0, 0, 32], "ftypM4A ")), "m4a");
  assert.equal(sniffType(bytes([0xff, 0xf1, 0x50, 0x80, 0, 0, 0, 0])), "aac");
  assert.equal(sniffType(bytes([0x89], "PNG", [13, 10, 26, 10])), null);
  assert.equal(sniffType(bytes([0xff, 0xfb, 0x90, 0x00], new Array(900).fill(7))), null);
  assert.equal(sniffType(bytes("hello, not music")), null);
});

test("a WAV becomes an MP3 with its beats found", async () => {
  const steps = [];
  const song = await prepareSong(load(), { onStep: (name, done) => steps.push([name, done]) });
  assert.equal(song.mp3.type, "audio/mpeg");
  assert.equal(sniffType(new Uint8Array(await song.mp3.arrayBuffer())), "mp3");
  assert.equal(song.bitrate, 128);
  near(song.mp3.size, 16000 * 40, 2000, "size");
  near(song.bpm, 112, 0.1, "bpm");
  near(song.duration, 40, 0.01, "duration");
  assert.deepEqual([...new Set(steps.map(([name]) => name))], ["read", "decode", "convert", "check", "beats"]);
  for (let i = 1; i < steps.length; i++) assert.ok(steps[i][1] >= steps[i - 1][1]);
  assert.equal(steps.at(-1)[1], 1);
});

test("the bitrate comes down to fit the limit, or a part is cut out", async () => {
  const tight = await prepareSong(load(), { maxBytes: 450_000 });
  assert.equal(tight.bitrate, 80);
  assert.ok(tight.mp3.size <= 450_000);
  const part = await prepareSong(load(), { part: { from: 5, to: 25 } });
  near(part.duration, 20, 0.01, "duration");
  await fails(prepareSong(load(), { maxBytes: 100_000 }), "too-big");
});

test("an MP3 that fits is kept byte for byte", async () => {
  load();
  const frame = [0xff, 0xfb, 0x90, 0x00, ...new Array(413).fill(1)];
  const file = new Blob([new Uint8Array([...frame, ...frame, ...frame])]);
  const before = encoded.length;
  const song = await prepareSong(file);
  assert.equal(encoded.length, before);
  assert.equal(song.bitrate, null);
  assert.deepEqual(new Uint8Array(await song.mp3.arrayBuffer()), new Uint8Array(await file.arrayBuffer()));
});

test("bad songs are refused with a plain error", async () => {
  await fails(prepareSong(new Blob([new Uint8Array(MAX_FILE + 1)])), "too-big");
  await fails(prepareSong(new Blob(["just some words in a file"])), "not-audio");
  await fails(prepareSong(load(14)), "too-short");
  await fails(prepareSong(load(), { part: { from: 0, to: 10 } }), "too-short");
  await fails(prepareSong(load(601)), "too-long");
  const file = load();
  heard = null;
  await fails(prepareSong(file), "cannot-decode");
  await fails(prepareSong(load(), { signal: AbortSignal.abort() }), "cancelled");
  const stop = new AbortController();
  await fails(prepareSong(load(), { signal: stop.signal, onStep: (name) => name === "beats" && stop.abort() }), "cancelled");
});
