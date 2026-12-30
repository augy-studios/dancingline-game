// Players for the empty seats of a race. A bot's whole run is worked out when
// the race loads, by the same rules as everyone else's.

import { Run, TICK } from "../game/run.js";

export const BOT_NAMES = ["Pebble", "Clover", "Biscuit", "Comet", "Maple", "Pixel", "Noodle"];
const STEP = 12; // ticks between two saved positions

const gauss = (random) => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());

export function botRun(level, random = Math.random) {
  const run = new Run(level);
  const { speed } = level.def;
  // Some bots nearly always finish, others miss a corner early. A miss is long enough to leave any path.
  const slip = (0.2 + random() * 3) / level.segments.length;
  const aim = () => (random() < slip ? -0.9 : gauss(random) * 0.022) * speed;
  const at = () => {
    const { x, y, z, dir, grounded } = run.player;
    return { t: run.time, x, y, z, d: dir, s: run.state, air: !grounded, best: run.score.best };
  };
  const path = [];
  let miss = aim();
  run.state = "playing";
  while (run.state === "playing") {
    const left = run.player.grounded ? run.toCorner() : null;
    if (left !== null && left <= miss) {
      run.turn();
      miss = aim();
    }
    if (run.tick % STEP === 0) path.push(at());
    run.step();
  }
  const end = at();
  return { score: run.score, seconds: run.time, at: (t) => (t >= run.time ? end : path[Math.max(0, Math.floor((t - level.begin) / (STEP * TICK)))]) };
}
