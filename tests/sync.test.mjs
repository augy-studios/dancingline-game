// Music sync. Run with: node --test tests/*.test.mjs

import test from "node:test";
import assert from "node:assert/strict";

const saved = {};
globalThis.localStorage = {
  getItem: (k) => saved[k] ?? null,
  setItem: (k, v) => { saved[k] = v; },
};
const store = await import("../main-site/js/store.js");
const sync = await import("../main-site/js/sync.js");
const { Game } = await import("../main-site/js/game/game.js");

const taps = (warm, rest) => [...Array(sync.WARM_UP).fill(warm), ...rest];

test("the delay is the middle tap after the four that find the beat", () => {
  assert.equal(sync.delayFromTaps(taps(300, [40, 35, 45, 41, 39, 900, 38, 42])), 41);
  assert.equal(sync.delayFromTaps(taps(0, [-30, -25, -35, -20, -30, -28, -33, -30])), -30);
  assert.equal(sync.delayFromTaps(taps(0, [40, 40, 40])), null);
  assert.equal(sync.delayFromTaps(taps(0, [-200, 210, -90, 120, 0, 300, -250, 60])), null);
});

test("a tap is measured from the beat that suits the expected delay", () => {
  assert.equal(sync.tapError(3040, 1000), 40);
  assert.equal(sync.tapError(2970, 1000), -30);
  assert.equal(sync.tapError(1450, 400), -150);
  assert.equal(sync.tapError(1450, 400, 200), 250);
});

test("how a delay is said", () => {
  assert.equal(sync.delayText(0), "0 ms");
  assert.equal(sync.delayText(40), "40 ms late");
  assert.equal(sync.delayText(-20), "20 ms early");
});

test("a level keeps its own part, on this device, added to the usual one", () => {
  store.settings.offset = sync.usualOffset(40);
  assert.equal(store.offsetFor("piano"), -40);
  assert.equal(store.levelOffset("piano"), null);
  store.setLevelOffset("piano", sync.extraOffset(60, store.settings.offset));
  assert.equal(store.levelOffset("piano"), -20);
  assert.equal(store.offsetFor("piano"), -60);
  assert.equal(store.offsetFor("chaos"), -40);
  assert.deepEqual(JSON.parse(saved["dancingline.sync"]), { piano: -20 });
  store.settings.offset = sync.usualOffset(100);
  assert.equal(store.offsetFor("piano"), -120);
  store.setLevelOffset("piano", null);
  assert.equal(store.offsetFor("piano"), -100);
  assert.deepEqual(JSON.parse(saved["dancingline.sync"]), {});
});

// The game with a sound system that is `late` seconds later than the browser says.
function play(delay, late, seconds = 6) {
  let now = 0, begun = null, from = 0;
  const audio = {
    delay: () => 0.02,
    unlock() {},
    play(song, offset) { begun = now + Math.max(0, -offset); from = Math.max(0, offset); },
    time: () => (begun === null ? null : now - begun + from - 0.02),
  };
  const g = Object.create(Game.prototype);
  Object.assign(g, {
    audio, song: {}, level: { begin: 0 }, options: { offset: sync.usualOffset(delay) / 1000 },
    state: "ready", carry: 0, time: 0, startTime: 0, leg: { ms: 0 }, emit() {},
    step() { this.time += 1 / 240; },
  });
  let restarts = -1;
  const real = audio.play;
  audio.play = (...args) => { restarts += 1; real(...args); };
  const clock = performance.now.bind(performance);
  performance.now = () => now * 1000;
  g.start();
  for (let i = 0; i < seconds * 60; i++) {
    now += 1 / 60;
    g.advance(now * 1000);
  }
  performance.now = clock;
  return { ahead: g.time + g.carry - (audio.time() - late), restarts };
}

// A measured delay of +L must put the line where the song is really heard, L behind the browser's word.
test("a late delay holds the line back and an early one sends it on", () => {
  for (const ms of [-150, -40, 0, 40, 150, 350]) {
    const { ahead, restarts } = play(ms, ms / 1000);
    assert.ok(Math.abs(ahead) < 0.012, `${ms} ms: ${ahead}`);
    assert.equal(restarts, 0, `${ms} ms restarted the song`);
  }
  assert.ok(play(100, 0).ahead < -0.09);
  assert.ok(play(-100, 0).ahead > 0.09);
});

test("the count falls where the corners do, on a clear stretch of the song", () => {
  assert.ok(Math.abs(sync.beatPhase([2.16, 3.16, 4.16, 5.66, 6.16]) - 0.16) < 1e-9);
  const near = sync.beatPhase([0.99, 2.01, 3, 4]);
  assert.ok(Math.min(near, 1 - near) < 0.02);
  assert.equal(sync.countStep(0.5), 0.5);
  assert.equal(sync.countStep(0.3), 0.6);
  const rate = 8000, step = 0.5, song = new Float32Array(rate * 40);
  for (let i = 0; i < song.length; i++) song[i] = 0.02 * Math.sin(i / 3);
  for (let at = 20.1; at < 30; at += step) song.fill(0.8, Math.round(at * rate), Math.round((at + 0.05) * rate));
  const from = sync.clearStart(song, rate, step, 0.1);
  assert.ok(from >= 18 && from <= 22.5, String(from));
});
