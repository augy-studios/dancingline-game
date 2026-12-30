// Air taps: taps made while the line is off the ground, each setting something off. No three.js.

export const WINDOW = 0.2; // seconds a tap may be early or late
export const FX = ["sparks", "ring", "flash"];
const AFTER = 0.08; // seconds clear of the take-off
const BEFORE = 0.05; // and of the landing

// Whether a beat is well inside a flight that takes off on beat `b` and lasts `air` beats
export const inFlight = (beat, b, air, spb) => beat > b + AFTER / spb && beat < b + air - BEFORE / spb;

// The air taps of a level that fall in a flight, with the place of each on the line's way.
export function airTapsOf(taps, level) {
  const out = [];
  for (const tap of taps ?? []) {
    const s = level.segments.findLast((o) => o.beat <= tap.beat);
    if (!s) continue;
    const a = (tap.beat - s.beat) * level.upb;
    if (!s.gaps.some(([from, to]) => inFlight(tap.beat, s.beat + from / level.upb, (to - from) / level.upb, level.spb))) continue;
    const dx = s.dir === 1 ? 0 : 1, dz = s.dir === 0 ? 0 : 1;
    out.push({ id: tap.id, beat: tap.beat, fx: tap.fx ?? [], x: s.x + dx * a, y: s.heightAt(a), z: s.z + dz * a, up: s.upAt(a) });
  }
  return out.sort((a, b) => a.beat - b.beat);
}
