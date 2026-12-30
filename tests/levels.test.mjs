// Plays every level without a browser. Run with: node --test tests/*.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { LEVELS } from "../main-site/js/levels/index.js";
import { blocked, covers } from "../main-site/js/game/ground.js";
import { plain } from "../main-site/js/game/audio.js";
import { compileLevel, DIRS, mulberry32, pointAt } from "../main-site/js/game/level.js";
import { Run, TICK } from "../main-site/js/game/run.js";
import { checkRun } from "../main-site/js/game/check-run.js";
import { LOOKS } from "../main-site/js/game/looks.js";
import { renderSong } from "../main-site/js/game/song.js";
import { SOUND_FILES, soundUrl } from "../main-site/js/sound-files.js";

const site = new URL("../main-site", import.meta.url).pathname;

function newGame(def) {
  const game = new Run(compileLevel(def));
  game.state = "playing";
  return game;
}

function step(game) {
  game.step();
  game.leg.ms += TICK * 1000;
}

// Runs the rules with a tap at each time in `taps` (seconds).
function play(game, taps) {
  let next = 0;
  while (game.state === "playing") {
    if (next < taps.length && game.time >= taps[next]) {
      game.turn();
      next += 1;
    }
    step(game);
  }
  return game;
}

// A player who watches the path: each tap misses its corner by up to `slack` seconds.
function playByEye(game, slack, rand, until = () => false) {
  const { segments, def } = game.level;
  let miss = null;
  while (game.state === "playing" && !until()) {
    const p = game.player;
    if (segments[p.turn + 1]) {
      miss ??= (rand() * 2 - 1) * slack * def.speed;
      if (-game.toCorner() >= miss && p.grounded) {
        game.turn();
        miss = null;
      }
    }
    step(game);
  }
  return game;
}

const perfect = (level, from = -Infinity) => level.turns.filter((t) => t.beat > from).map((t) => t.beat * level.spb);

for (const def of LEVELS) {
  test(`${def.id}: autoplay finishes with everything`, () => {
    const game = newGame(def);
    game.setAutoplay(true);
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

  test(`${def.id}: the final turn into the pyramid needs no tap`, () => {
    const game = newGame(def);
    const taps = perfect(game.level).slice(0, -1);
    assert.equal(play(game, taps).state, "done");
    assert.equal(game.leg.taps.length, taps.length);
    // A tap out of habit at that corner changes nothing.
    const extra = newGame(def);
    assert.equal(play(extra, [...taps, perfect(extra.level).at(-1) - 0.1]).state, "done");
    assert.deepEqual(extra.report(), game.report());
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
      game.state = "playing";
      play(game, perfect(level, l.beat));
      assert.equal(game.state, "done", `lantern ${index}`);
      assert.equal(game.used.size, 1);
    });
  });

  test(`${def.id}: data points at things that exist`, () => {
    for (const s of def.scenes) assert.ok(LOOKS[s.look], s.look);
    assert.ok(existsSync(`${site}/images/levels/${def.id}.webp`), "preview image");
  });

  if (def.song.src) {
    test(`${def.id}: plays its recording and nothing else`, () => {
      // besides the recording, only where to start in it and how long to fade out
      assert.deepEqual(Object.keys(def.song).filter((k) => !["from", "fade"].includes(k)), ["src"]);
      assert.ok(SOUND_FILES.some((name) => soundUrl(name) === def.song.src));
    });
    continue;
  }

  test(`${def.id}: song renders cleanly`, () => {
    const [left] = renderSong(compileLevel(def));
    let peak = 0;
    for (const v of left) peak = Math.max(peak, Math.abs(v));
    assert.ok(peak > 0.2 && peak <= 1, `peak ${peak}`);
  });
}

const def = LEVELS[1];
const level = compileLevel(def);
const human = (seed = 1) => playByEye(newGame(def), 0.05, mulberry32(seed));

test("anti-cheat: honest runs pass with the same score", () => {
  for (let seed = 1; seed <= 20; seed++) {
    const game = human(seed);
    const check = checkRun(level, JSON.parse(JSON.stringify(game.report())));
    assert.deepEqual(check, { ok: true, reason: null, score: game.score }, `seed ${seed}`);
  }
  const short = play(newGame(def), [2.02, 2.97]);
  assert.deepEqual(checkRun(level, short.report()).score, short.score);
});

test("anti-cheat: an honest revive passes, a made-up one doesn't", () => {
  const game = newGame(def);
  playByEye(game, 0.05, mulberry32(4), () => game.checkpoint);
  play(game, []);
  assert.equal(game.state, "dead");
  assert.equal(game.checkpoint.index, 0);
  game.toLantern();
  game.state = "playing";
  playByEye(game, 0.05, mulberry32(5));
  const check = checkRun(level, game.report());
  assert.deepEqual(check.score, game.score);
  assert.equal(check.score.lanterns, 2);

  const forged = game.report();
  forged.legs[1].from = 2;
  assert.equal(checkRun(level, forged).reason, "revive");
  assert.equal(checkRun(level, { ...forged, legs: [forged.legs[1]] }).reason, "start");
});

test("anti-cheat: autoplay for any part of a session blocks that session only", () => {
  const game = newGame(def);
  for (let i = 0; i < 900; i++) step(game);
  game.setAutoplay(true);
  for (let i = 0; i < 60; i++) step(game);
  game.setAutoplay(false);
  play(game, []);
  assert.equal(checkRun(level, game.report()).reason, "autoplay");
  if (game.checkpoint) game.toLantern();
  assert.ok(game.flags.has("autoplay"));

  game.toStart();
  game.state = "playing";
  playByEye(game, 0.05, mulberry32(3));
  assert.equal(checkRun(level, game.report()).ok, true);
});

test("anti-cheat: hiding the autoplay flag is still caught", () => {
  const game = newGame(def);
  game.setAutoplay(true);
  play(game, []);
  assert.equal(checkRun(level, { ...game.report(), flags: [] }).reason, "robot");
});

test("anti-cheat: edited, sped-up and broken reports are refused", () => {
  const good = human().report();
  const edit = (fn) => { const r = structuredClone(good); fn(r); return checkRun(level, r).reason; };
  assert.equal(edit((r) => { r.legs[0].ms /= 2; }), "speed");
  assert.equal(edit((r) => { r.legs[0].ms *= 2; }), "speed");
  assert.equal(edit((r) => { r.legs[0].taps.push(1); }), "taps");
  assert.equal(edit((r) => { r.legs[0].taps[3] = -5; }), "taps");
  assert.equal(edit((r) => { r.flags = ["input"]; }), "input");
  assert.equal(edit((r) => { r.level = "other"; }), "malformed");
  assert.equal(checkRun(level, null).reason, "malformed");
});

test("service worker caches every file it needs, and only takes over when asked", () => {
  const sw = readFileSync(`${site}/sw.js`, "utf8");
  const list = [...sw.match(/ASSETS = \[([\s\S]*?)\]/)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  for (const url of list) assert.ok(existsSync(site + (url === "/" ? "/index.html" : ["/admin", "/editor"].includes(url) ? `${url}.html` : url)), url);
  for (const def of LEVELS) assert.ok(list.includes(`/js/levels/${def.id}.js`), def.id);
  assert.equal(sw.match(/skipWaiting\(\)/g).length, 1);
});

test("the last corner leads into the pyramid, and missing the one before it ends the run", () => {
  for (const def of LEVELS) {
    const level = compileLevel(def);
    const last = level.segments.at(-1);
    assert.deepEqual(DIRS[last.dir].map((v) => +v.toFixed(3)), [0.707, 0.707]);
    assert.ok(level.pyramid.slit * 2 > (def.track.at(-1).w ?? def.width), "the gap is wider than the path");

    const taps = perfect(level);
    // On open ground there is more than one way in.
    if (!level.openAt(last.beat)) assert.equal(play(newGame(def), taps.slice(0, -2)).state, "dead", def.id);

    // Taps inside the pyramid change nothing and aren't logged.
    const done = play(newGame(def), [...taps, level.duration - 0.2]);
    assert.equal(done.state, "done");
    assert.equal(done.report().legs[0].taps.length, taps.length - 1);
  }
});

test("a glide leaves the edge gently and lands on time", () => {
  const def = { ...LEVELS[0], track: [2, { b: 6, glide: [1, 3, 3] }, 2, 4] };
  const level = compileLevel(def);
  const events = [];
  const game = newGame(def);
  game.fx = (name) => { if (name === "air" || name === "land") events.push([name, game.time / level.spb]); };
  play(game, perfect(level));
  assert.equal(game.state, "done");
  assert.deepEqual(events.map(([name]) => name), ["air", "land"]);
  assert.ok(Math.abs(events[0][1] - 3) < 0.15 && Math.abs(events[1][1] - 6) < 0.15, String(events));
  assert.ok(Math.abs(game.player.y + 3) < 0.01);
});

test("falling into water is its own ending", () => {
  const water = { y: -1, from: 0, to: 6 };
  const wet = play(newGame({ ...LEVELS[0], water }), []);
  const dry = play(newGame({ ...LEVELS[0], water: { ...water, to: 1 } }), []);
  assert.deepEqual([wet.cause, dry.cause], ["water", "fall"]);
  assert.ok(wet.time < dry.time);
});

test("going back to a crown uses it up, with the gems before it, as often as needed", () => {
  const run = new Run(level);
  run.autoplay = true;
  const until = (stop) => {
    run.state = "playing";
    while (run.state === "playing" && !stop()) run.step();
  };
  until(() => run.lit.size === 2);
  const before = run.gemsTaken.size;
  assert.ok(before > 0);
  for (let go = 0; go < 2; go++) {
    until(() => run.gemsTaken.size > (go ? 0 : before));
    run.toLantern();
    assert.equal(run.score.gems, 0);
    assert.equal(run.score.lanterns, 1);
    assert.equal(run.lit.size, 2);
  }
  until(() => false);
  assert.equal(run.state, "done");
  assert.equal(run.score.gems, level.gems.length - before);
  assert.equal(run.score.lanterns, level.lanterns.length - 1);
});

test("on open ground only solid things stop the line, and it may take its own way", () => {
  const racing = LEVELS.find((d) => d.id === "the-racing");
  const level = compileLevel(racing);
  // Leaving out two corners in a row skips a bend. The line carries on beside the path.
  const taps = perfect(level);
  const at = taps.findIndex((t) => t / level.spb > 72);
  const game = newGame(racing);
  let next = 0;
  const cut = [...taps.slice(0, at), ...taps.slice(at + 2)];
  while (game.state === "playing" && game.beat < taps[at + 1] / level.spb + 0.05) {
    if (game.time >= cut[next]) { game.turn(); next += 1; }
    step(game);
  }
  assert.equal(game.state, "playing");
  const off = (p, a) => Math.hypot(p.x - a.x, p.z - a.z);
  assert.ok(off(game.player, pointAt(level, game.beat)) > racing.width / 2, "it has left the path");

  // Every death on open ground is against something that is there to see.
  for (const def of LEVELS.filter((d) => d.open)) {
    const map = compileLevel(def);
    for (let seed = 1; seed <= 60; seed++) {
      const rand = mulberry32(seed), run = newGame(def), all = perfect(map);
      const skip = Math.floor(rand() * all.length * 0.5);
      play(run, all.filter((_, i) => i !== skip && i !== skip + 1 + Math.floor(rand() * 3)));
      if (run.state !== "dead" || !map.openAt(run.beat)) continue;
      const { x, z } = run.player;
      assert.equal(run.cause, "crash");
      const seen = map.grounds.some((g) => run.beat >= g.from && run.beat < g.to && covers(g, x, z));
      assert.ok(blocked(map, run.beat, x, z) || seen || run.atPyramid(), `${def.id} ${seed}`);
    }
  }
});

test("solid things never touch the path itself", () => {
  for (const def of LEVELS.filter((d) => d.open)) {
    const level = compileLevel(def);
    for (let b = 0; b < level.segments.at(-1).beat; b += 0.05) {
      if (!level.openAt(b)) continue;
      const p = pointAt(level, b);
      for (const [dx, dz] of [[0, 0], [0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]]) assert.ok(!blocked(level, b, p.x + dx, p.z + dz), `${def.id} beat ${b}`);
    }
  }
});

test("every level can be handed to the worker that makes songs", () => {
  for (const def of LEVELS.filter((d) => !d.song?.src)) assert.doesNotThrow(() => structuredClone(plain(def)), def.id);
});

test("each long jump has a gem in the middle of the flight", () => {
  for (const level of LEVELS.map((def) => compileLevel(def))) {
    for (const s of level.segments) {
      for (const [a, b] of s.gaps) {
        const from = s.beat + a / level.upb, to = s.beat + b / level.upb;
        if (to - from < 2.8) continue;
        const gem = level.gems.find((g) => g.beat > from && g.beat < to);
        assert.ok(gem?.flying && Math.abs(gem.beat - (from + to) / 2) < 0.1, `${level.def.id} at ${from}`);
      }
    }
  }
});
