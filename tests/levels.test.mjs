// Plays every level without a browser. Run with: node --test tests/*.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { LEVELS } from "../main-site/js/levels/index.js";
import { compileLevel, mulberry32 } from "../main-site/js/game/level.js";
import { Game } from "../main-site/js/game/game.js";
import { LOOKS } from "../main-site/js/game/looks.js";
import { renderSong } from "../main-site/js/game/song.js";

const site = new URL("../main-site", import.meta.url).pathname;
const quiet = () => new Proxy({}, { get: () => () => null });

function newGame(def) {
  const game = Object.create(Game.prototype);
  Object.assign(game, {
    audio: quiet(), world: quiet(), options: { autoplay: false, offset: 0 }, emit() {}, level: compileLevel(def),
  });
  game.toStart();
  game.tap();
  return game;
}

// Runs the rules with a tap at each time in `taps` (seconds).
function play(game, taps) {
  let next = 0;
  while (game.state === "playing") {
    if (next < taps.length && game.time >= taps[next]) {
      if (game.player.grounded) game.turn();
      next += 1;
    }
    game.step(1 / 240);
  }
  return game;
}

// A player who watches the path: each tap misses its corner by up to `slack` seconds.
function playByEye(game, slack, rand) {
  const { segments, def } = game.level;
  let miss = null;
  while (game.state === "playing") {
    const p = game.player;
    const seg = segments[p.turn];
    if (segments[p.turn + 1]) {
      miss ??= (rand() * 2 - 1) * slack * def.speed;
      const past = p.dir === 0 ? p.x - seg.end.x : p.z - seg.end.z;
      if (past >= miss && p.grounded) {
        game.turn();
        miss = null;
      }
    }
    game.step(1 / 240);
  }
  return game;
}

const perfect = (level, from = -1) => level.turns.filter((t) => t.beat > from).map((t) => t.beat * level.spb);

for (const def of LEVELS) {
  test(`${def.id}: autoplay finishes with everything`, () => {
    const game = newGame(def);
    game.options.autoplay = true;
    play(game, []);
    assert.equal(game.state, "done");
    assert.equal(game.gemsTaken.size, game.level.gems.length);
    assert.equal(game.lit.size, game.level.lanterns.length);
  });

  test(`${def.id}: finishes with taps up to 65 ms off`, () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rand = mulberry32(seed);
      const game = playByEye(newGame(def), 0.065, rand);
      assert.equal(game.state, "done", `seed ${seed} died at beat ${(game.time / game.level.spb).toFixed(2)}`);
    }
  });

  test(`${def.id}: not tapping, or tapping at the wrong time, ends the run`, () => {
    assert.equal(play(newGame(def), []).state, "dead");
    const early = newGame(def);
    assert.equal(play(early, perfect(early.level).map((t) => t - 0.25)).state, "dead");
  });

  test(`${def.id}: every lantern can be continued from`, () => {
    const level = compileLevel(def);
    level.lanterns.forEach((l, index) => {
      const game = newGame(def);
      game.lit = new Set([index]);
      game.checkpoint = { index, gems: new Set() };
      game.toLantern();
      game.tap();
      play(game, perfect(level, l.beat));
      assert.equal(game.state, "done", `lantern ${index}`);
      assert.equal(game.used.size, 1);
    });
  });

  test(`${def.id}: data points at things that exist`, () => {
    for (const s of def.scenes) assert.ok(LOOKS[s.look], s.look);
    assert.ok(existsSync(`${site}/images/levels/${def.id}.webp`), "preview image");
  });

  test(`${def.id}: song renders cleanly`, () => {
    const [left] = renderSong(compileLevel(def));
    let peak = 0;
    for (const v of left) peak = Math.max(peak, Math.abs(v));
    assert.ok(peak > 0.2 && peak <= 1, `peak ${peak}`);
  });
}

test("service worker caches every file it needs, and only takes over when asked", () => {
  const sw = readFileSync(`${site}/sw.js`, "utf8");
  const list = [...sw.match(/ASSETS = \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const url of list) assert.ok(existsSync(site + (url === "/" ? "/index.html" : url)), url);
  for (const def of LEVELS) assert.ok(list.includes(`/js/levels/${def.id}.js`), def.id);
  assert.equal(sw.match(/skipWaiting\(\)/g).length, 1);
});
