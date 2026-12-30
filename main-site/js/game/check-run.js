// Simple anti-cheat: replays a session from its taps and works out the score itself.
// Has no browser code, so a server can run exactly the same check.

import { Run, TICK } from "./run.js";

const MAX_LEGS = 500;
const ROBOT_STREAK = 16;

const fail = (reason) => ({ ok: false, reason, score: null });
const wholeNumber = (n) => Number.isSafeInteger(n) && n >= 0;

// `level` comes from compileLevel(), `report` from Run.report().
export function checkRun(level, report) {
  if (!report || report.level !== level.def.id || !Array.isArray(report.legs) || !Array.isArray(report.flags)) return fail("malformed");
  if (report.flags.includes("autoplay")) return fail("autoplay");
  if (report.flags.length) return fail("input");
  if (!report.legs.length || report.legs.length > MAX_LEGS) return fail("malformed");

  const run = new Run(level);
  let streak = 0;

  for (const [i, leg] of report.legs.entries()) {
    if (!leg || !Array.isArray(leg.taps) || leg.taps.length > level.turns.length * 2 + level.airTaps.length + 10) return fail("malformed");

    // A session starts at the start; each revive uses the lantern last lit.
    if (i === 0) {
      if (leg.from !== -1) return fail("start");
    } else {
      if (run.state !== "dead" || !run.checkpoint || run.checkpoint.index !== leg.from) return fail("revive");
      run.toLantern();
    }

    run.state = "playing";
    let next = 0;
    while (run.state === "playing") {
      while (next < leg.taps.length && leg.taps[next] === run.tick) {
        // Landing within a tick of corner after corner isn't human.
        const left = run.toCorner();
        const exact = left !== null && Math.abs(left) <= level.def.speed * TICK * 1.01;
        streak = exact ? streak + 1 : 0;
        if (streak >= ROBOT_STREAK) return fail("robot");
        if (!wholeNumber(leg.taps[next])) return fail("taps");
        // In the air, only an air tap in reach may have been kept.
        if (run.player.grounded) run.turn();
        else if (!run.airTap()) return fail("taps");
        next += 1;
      }
      run.step();
    }
    if (next !== leg.taps.length) return fail("taps");

    // Slowed-down or sped-up play. The slack covers dropped frames.
    const played = run.tick * TICK * 1000;
    if (!wholeNumber(leg.ms) || leg.ms < played * 0.85 - 1500 || leg.ms > played * 1.15 + 1500) return fail("speed");
  }

  return { ok: true, reason: null, score: run.score };
}
