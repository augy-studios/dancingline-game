// Loading songs over bad connections. Run with: node --test tests/*.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import { AudioEngine } from "../main-site/js/game/audio.js";

const level = (id) => ({ def: { id, song: { src: `/api/audio?file=${id}` } } });
const settle = async () => { for (let i = 0; i < 30; i++) await new Promise((go) => setImmediate(go)); };

// An engine whose fetches are played out by hand. An unpacked song is its number of bytes.
function engine(t) {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  t.mock.method(console, "warn", () => {});
  const asked = [];
  t.mock.method(globalThis, "fetch", (src, { signal }) => new Promise((resolve, reject) => {
    let out;
    const body = new ReadableStream({ start: (c) => { out = c; } });
    signal.addEventListener("abort", () => { reject(signal.reason); try { out.error(signal.reason); } catch { /* over already */ } });
    asked.push({
      src, signal,
      open: (status = 200) => resolve(new Response(status === 200 ? body : null, { status })),
      send: (n) => out.enqueue(new Uint8Array(n)),
      end: () => out.close(),
      drop: () => out.error(new TypeError("network error")),
    });
  }));
  const audio = new AudioEngine();
  audio.loadEffects = () => {};
  audio.ctx = { state: "running", decodeAudioData: async (data) => ({ bytes: data.byteLength }) };
  const pass = async (seconds) => { for (let i = 0; i < seconds; i++) { t.mock.timers.tick(1000); await settle(); } };
  return { audio, asked, pass };
}

test("a slow song is waited for, however long it takes", async (t) => {
  const { audio, asked, pass } = engine(t);
  const song = audio.prepare(level("a"));
  asked[0].open();
  for (let i = 0; i < 10; i++) {
    await pass(20);
    asked[0].send(1000);
    await settle();
  }
  asked[0].end();
  assert.deepEqual(await song, { bytes: 10000 });
  assert.equal(asked.length, 1);
});

test("a song that stalls or is cut off is asked for again", async (t) => {
  const { audio, asked, pass } = engine(t);
  const song = audio.prepare(level("a"));
  asked[0].open();
  asked[0].send(10);
  await pass(33);
  assert.ok(asked[0].signal.aborted);
  asked[1].open();
  asked[1].send(10);
  await settle();
  asked[1].drop();
  await settle();
  await pass(2);
  asked[2].open();
  asked[2].send(50);
  asked[2].end();
  assert.deepEqual(await song, { bytes: 50 });
});

test("after three tries the level is silent, and opening it again starts over", async (t) => {
  const { audio, asked, pass } = engine(t);
  const song = audio.prepare(level("a"));
  for (let i = 0; i < 3; i++) {
    asked[i].open(502);
    await settle();
    await pass(2);
  }
  assert.equal(await song, null);
  assert.equal(asked.length, 3);
  audio.prepare(level("a"));
  assert.equal(asked.length, 4);
});

test("a song that isn't there is asked for once", async (t) => {
  const { audio, asked, pass } = engine(t);
  const song = audio.prepare(level("a"));
  asked[0].open(404);
  await settle();
  await pass(5);
  assert.equal(await song, null);
  assert.equal(asked.length, 1);
});

test("only the newest level's song is kept", async (t) => {
  const { audio, asked } = engine(t);
  const first = audio.prepare(level("a"));
  const same = audio.prepare(level("a"));
  assert.equal(asked.length, 1);
  const second = audio.prepare(level("b"));
  assert.ok(asked[0].signal.aborted);
  assert.deepEqual([await first, await same], [null, null]);
  asked[1].open();
  asked[1].send(7);
  asked[1].end();
  assert.deepEqual(await second, { bytes: 7 });
  assert.equal(audio.held.id, "b");
  assert.equal(asked.length, 2);
});
