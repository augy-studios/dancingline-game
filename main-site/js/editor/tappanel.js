// The panel for the taps picked on the timeline: what each does, and picking several.

import { FX } from "../made/air.js";
import { btn, el, note, num, row, set, two } from "./parts.js";
import { WHY } from "./uses.js";

const USES = [["turn", "Turn", "The line turns"], ["air", "In the air", "Sets something off"], ["off", "Not used", "Nothing happens"]];
const FX_NAMES = { sparks: "Sparks", ring: "Ring", flash: "Flash" };
const at = (b) => `beat ${Math.round(b * 100) / 100}`;

let from = null, to = null;

export function tapPanel(ed) {
  const taps = ed.picked;
  if (!taps.length) {
    return ed.rows.length ? note("Taps are on the top row of the timeline: a dot turns, a triangle is made in the air, a ring is not used. Tap one to change it.") : null;
  }
  const one = taps.length === 1 ? taps[0] : null;
  const picks = USES.map(([use, text, what]) => {
    const b = btn("", () => ed.setUse(use), { press: taps.every((t) => t.use === use) });
    b.append(el("strong", { textContent: text }), el("small", { textContent: what }));
    return b;
  });
  const [a, b] = [taps[0].beat, taps.at(-1).beat];
  if (from === null || !one) [from, to] = [a, b];
  if (one && (from > one.beat || to < one.beat)) [from, to] = [one.beat, one.beat + 8];
  const parts = [
    set(one ? `Tap at ${at(one.beat)}` : `${taps.length} taps picked`,
      el("div", { className: "uses" }, ...picks),
      one && !one.canTurn && note(WHY.air),
      one && one.use === "off" && one.air && note("It was made in the air. It comes back when the line is in the air here again."),
      one && !one.canAir && one.canTurn && !one.air && note("For In the air, put a jump over this tap first.")),
    one?.use === "air" && sets(ed, one.air),
    set("Pick a stretch",
      two(num("From beat", Math.round(from * 100) / 100, (v) => { from = v; }, { low: ed.data.start }), num("To beat", Math.round(to * 100) / 100, (v) => { to = v; }, { low: ed.data.start })),
      row(btn("Pick its taps", () => ed.pickStretch(from, to)), btn("Pick none", () => { ed.select(); ed.drawPanel(); })),
      note("Or slide along the taps, or turn on Pick several."))];
  return el("div", { className: "stack" }, ...parts.filter(Boolean));
}

// What an air tap sets off
function sets(ed, air) {
  const moves = ed.data.moves.filter((m) => m.tap === air.id);
  const things = new Set(moves.flatMap((m) => m.who)).size;
  return set("It sets off",
    row(...FX.map((k) => btn(FX_NAMES[k], () => ed.setFx(air.id, FX.filter((o) => (o === k) !== air.fx.includes(o))), { press: air.fx.includes(k) }))),
    note(things ? `${things} ${things === 1 ? "thing" : "things"} animated.` : "Nothing is animated yet."),
    row(btn("Animate something", () => ed.animateFor(air.id), { ico: "play", kind: "btn-primary" }),
      moves.length ? btn("Remove animations", () => { ed.change("things", (d) => { d.moves = d.moves.filter((m) => m.tap !== air.id); }); ed.drawPanel(); }, { ico: "trash" }) : null));
}
