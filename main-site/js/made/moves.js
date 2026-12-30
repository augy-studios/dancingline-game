// Where a thing is at a beat: its own pose plus every move that names it. No three.js.

const bounce = (v) => {
  const n = 7.5625, d = 2.75;
  if (v < 1 / d) return n * v * v;
  if (v < 2 / d) return n * (v -= 1.5 / d) * v + 0.75;
  if (v < 2.5 / d) return n * (v -= 2.25 / d) * v + 0.9375;
  return n * (v -= 2.625 / d) * v + 0.984375;
};

export const EASE = {
  straight: (v) => v,
  smooth: (v) => v * v * (3 - 2 * v),
  bounce,
  spring: (v) => (v >= 1 ? 1 : 1 - Math.exp(-4 * v) * Math.cos(2.5 * Math.PI * v)),
};

// How far a move has gone at a beat: 0 not at all, 1 all the way, more for one that keeps adding.
export function progress(move, beat) {
  let t = beat - move.beat;
  if (!(t >= 0)) return 0;
  const every = move.every > 0 ? move.every : 0;
  // A repeat starts again before a longer move could end, so it is made to fit.
  const over = every ? Math.min(move.over, every) : move.over;
  let done = 0;
  if (every) {
    done = Math.floor(t / every);
    t -= done * every;
  }
  const p = over > 0 ? Math.min(1, t / over) : 1;
  const ease = EASE[move.ease] ?? EASE.smooth;
  // There and back takes `over` in all.
  if (move.back) return p >= 1 ? 0 : p < 0.5 ? ease(p * 2) : 1 - ease(p * 2 - 1);
  return done + ease(p);
}

export const EARLY = -16; // put away from before the level starts

// A move with `tap` waits for that air tap. `air` maps each live air tap to null, or to the beats after its time it was made.
const held = new WeakMap();
export function gated(moves, air) {
  if (!moves.some((m) => m.tap)) return moves;
  let known = held.get(moves);
  if (!known || known.air !== air) {
    const list = moves.flatMap((m) => {
      if (!m.tap) return [m];
      if (!air?.has(m.tap)) return [];
      // What puts a thing away beforehand doesn't wait.
      if (m.beat <= EARLY && !m.over) return [m];
      const late = air.get(m.tap);
      return late === null ? [] : [{ ...m, beat: m.beat + late }];
    });
    held.set(moves, known = { air, list });
  }
  return known.list;
}

// `thing` is { id, at, turn, size }, turns in degrees. Pass `out` to have it filled in again.
export function poseAt(thing, moves, beat, out = { at: [0, 0, 0], turn: [0, 0, 0], size: [1, 1, 1] }) {
  for (let i = 0; i < 3; i++) {
    out.at[i] = thing.at[i];
    out.turn[i] = thing.turn[i];
    out.size[i] = thing.size[i];
  }
  for (const move of moves) {
    if (!move.who.includes(thing.id)) continue;
    const k = progress(move, beat);
    if (!k) continue;
    const grow = Math.max(0, 1 + (move.size - 1) * k);
    for (let i = 0; i < 3; i++) {
      out.at[i] += move.at[i] * k;
      out.turn[i] += move.turn[i] * k;
      out.size[i] *= grow;
    }
  }
  return out;
}

// The beat from which nothing moves any more. Infinity if a move repeats.
export function lastsUntil(moves) {
  return moves.reduce((end, m) => Math.max(end, m.every > 0 ? Infinity : m.beat + m.over), 0);
}

/* Ready-made animations */

// make({ things, beat, over, level }) gives the moves for the picked things. `over` is how long one go takes.
// For those that repeat, it is the beats between one time and the next.

const HALF = Math.SQRT1_2;
const LEFT = [HALF, 0, -HALF], RIGHT = [-HALF, 0, HALF]; // of the screen, at the usual angle
const SPREAD = 8; // the most beats from the first thing of a group to the last

const tidy = (n) => Math.round(n * 1000) / 1000;
const within = (n, most) => Math.max(-most, Math.min(most, tidy(n)));

function row(who, beat, over, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, ease = "smooth", every = 0, back = false } = {}) {
  return {
    who, beat: tidy(Math.max(EARLY, Math.min(5000, beat))), over: tidy(Math.max(0, Math.min(256, over))),
    at: at.map((n) => within(n, 500)), turn: turn.map((n) => within(n, 7200)), size, ease, every: tidy(Math.min(256, every)), back,
  };
}

// Rows that differ only in who they move become one.
function joined(rows) {
  const all = new Map();
  for (const { who, ...rest } of rows) {
    const key = JSON.stringify(rest);
    if (all.has(key)) all.get(key).who.push(...who);
    else all.set(key, { who: [...who], ...rest });
  }
  return [...all.values()];
}

const minus = (v) => v.map((n) => -n);
const times = (v, k) => v.map((n) => n * k);
const ids = (things) => things.map((t) => t.id);
// Scenery pieces have names in place of numbers.
const seedOf = (id) => (typeof id === "number" ? id : [...id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 9973, 7));
// Out of sight until `beat`
const hidden = (who, beat) => [row(who, EARLY, 0, { size: 0.01 }), row(who, beat, 0, { size: 100 })];
// Starts off `at`, turned by `turn`, and comes to its own place.
const from = (who, beat, over, { at = [0, 0, 0], turn = [0, 0, 0], ease = "smooth" }) => [
  ...hidden(who, beat),
  row(who, EARLY, 0, { at, turn }),
  row(who, beat, over, { at: minus(at), turn: minus(turn), ease }),
];
const grown = (who, beat, over, ease = "smooth") => [row(who, EARLY, 0, { size: 0.01 }), row(who, beat, over, { size: 100, ease })];
const gone = (who, beat, over = 0.25) => row(who, beat, over, { size: 0.01 });

// A move's offset that tips a thing over towards a way on the ground, whatever way it faces.
function tipped(thing, [x, z], angle) {
  const h = (thing.turn[1] * Math.PI) / 180;
  const lx = x * Math.cos(h) - z * Math.sin(h), lz = x * Math.sin(h) + z * Math.cos(h);
  return [angle * lz, 0, -angle * lx];
}

const ahead = (t) => (t.at[0] + t.at[2]) * HALF;
// Each with the beats it waits, further along the way waiting longer. `step` is the wait per unit.
function inTurn(things, step, most = SPREAD) {
  const first = Math.min(...things.map(ahead)), long = Math.max(...things.map(ahead)) - first;
  const k = long * step > most ? most / long : step;
  return things.map((t) => [t, Math.round((ahead(t) - first) * k * 8) / 8]);
}
// Each with the beats it waits, one after another in order.
function oneByOne(things, step, key = ahead) {
  const k = Math.min(step, SPREAD / Math.max(1, things.length - 1));
  return [...things].sort((a, b) => key(a) - key(b)).map((t, i) => [t, i * k]);
}
// How far each is from the middle of them all
function fromMiddle(things) {
  const mid = [0, 2].map((i) => things.reduce((sum, t) => sum + t.at[i], 0) / things.length);
  return things.map((t, i) => {
    let x = t.at[0] - mid[0], z = t.at[2] - mid[1];
    // One in the very middle still has to go some way.
    if (Math.hypot(x, z) < 0.5) [x, z] = [Math.cos(i * 2.4), Math.sin(i * 2.4)];
    return [t, x, z];
  });
}

export const PRESET_GROUPS = ["Arrive", "Leave", "On the beat", "Keep moving", "Together"];
export const PRESETS = [];

const preset = (group, id, name, make) => PRESETS.push({
  id, name, group,
  make: ({ things, beat = 0, over, level }) => (things?.length ? joined(make(things, beat, over > 0 ? over : null, level)) : []),
});
// The same moves for every picked thing
const each = (group, id, name, long, make) => preset(group, id, name, (things, beat, over) => make(ids(things), beat, over ?? long));

each("Arrive", "grow-in", "Grow in", 2, (who, beat, over) => grown(who, beat, over));
each("Arrive", "pop-in", "Pop in", 1, (who, beat, over) => grown(who, beat, over, "spring"));
each("Arrive", "drop-in", "Drop in and bounce", 2, (who, beat, over) => from(who, beat, over, { at: [0, 24, 0], ease: "bounce" }));
each("Arrive", "rise-in", "Rise from below", 3, (who, beat, over) => from(who, beat, over, { at: [0, -16, 0] }));
each("Arrive", "fly-left", "Fly in from the left", 3, (who, beat, over) => from(who, beat, over, { at: times(LEFT, 45), turn: [0, -180, 0] }));
each("Arrive", "fly-right", "Fly in from the right", 3, (who, beat, over) => from(who, beat, over, { at: times(RIGHT, 45), turn: [0, 180, 0] }));
each("Arrive", "fly-sky", "Fly in from the sky", 4, (who, beat, over) => from(who, beat, over, { at: [18, 35, 18], turn: [0, 360, 0], ease: "spring" }));
each("Arrive", "unfold", "Unfold", 2, (who, beat, over) => from(who, beat, over, { turn: [90, 0, 0], ease: "spring" }));
each("Arrive", "spin-in", "Spin in", 2, (who, beat, over) => [...grown(who, beat, over), ...from(who, beat, over, { turn: [0, -720, 0] }).slice(2)]);
each("Arrive", "corkscrew", "Corkscrew in", 4, (who, beat, over) => from(who, beat, over, { at: [0, 30, 0], turn: [0, -1080, 0] }));

each("Leave", "shrink-away", "Shrink away", 2, (who, beat, over) => [gone(who, beat, over)]);
each("Leave", "fall-over", "Fall over", 2, (who, beat, over) => [row(who, beat, over, { turn: [90, 0, 0], ease: "bounce" }), gone(who, beat + over + 1, 0.5)]);
each("Leave", "blow-away", "Blow away", 3, (who, beat, over) => [
  row(who, beat, over, { at: [RIGHT[0] * 40, 14, RIGHT[2] * 40], turn: [220, 540, 160] }), gone(who, beat + over * 0.75, over / 4),
]);
each("Leave", "sink", "Sink", 3, (who, beat, over) => [row(who, beat, over, { at: [0, -14, 0], turn: [8, 25, 12] }), gone(who, beat + over, 0)]);
each("Leave", "shoot-up", "Shoot up", 2, (who, beat, over) => [
  row(who, beat, over / 4, { at: [0, -0.6, 0], size: 0.85, back: true }),
  row(who, beat + over / 4, over, { at: [0, 60, 0], turn: [0, 720, 0] }), gone(who, beat + over, over / 4),
]);
each("Leave", "spin-away", "Spin away", 2, (who, beat, over) => [row(who, beat, over, { turn: [0, 1080, 0] }), gone(who, beat, over)]);

// Repeats of `over` beats, each there and back
const pulse = (id, name, long, part, change) => each("On the beat", id, name, long, (who, beat, over) => [
  row(who, beat, over * part, { every: over, back: true, ...change }),
]);
// There and back one way, then the other
const rock = (who, beat, over, change, other) => [
  row(who, beat, over, { every: over * 2, back: true, ...change }),
  row(who, beat + over, over, { every: over * 2, back: true, ...other }),
];
pulse("pulse", "Pulse", 1, 0.5, { size: 1.18 });
pulse("hop", "Hop", 1, 0.7, { at: [0, 1.4, 0] });
pulse("nod", "Nod", 2, 0.5, { turn: [-16, 0, 0] });
pulse("stomp", "Stomp", 4, 0.2, { size: 1.4, ease: "straight" });
pulse("flip-hop", "Jump and turn", 2, 0.6, { at: [0, 2.6, 0], turn: [0, 90, 0] });
each("On the beat", "twist", "Twist", 1, (who, beat, over) => rock(who, beat, over, { turn: [0, 30, 0] }, { turn: [0, -30, 0] }));
each("On the beat", "sway", "Sway", 2, (who, beat, over) => rock(who, beat, over, { turn: [0, 0, 13] }, { turn: [0, 0, -13] }));
each("On the beat", "side-step", "Side step", 1, (who, beat, over) => rock(who, beat, over, { at: times(LEFT, 1.2) }, { at: times(RIGHT, 1.2) }));
each("On the beat", "quarter-turns", "Quarter turns", 1, (who, beat, over) => [row(who, beat, over * 0.5, { every: over, turn: [0, 90, 0] })]);

const spin = (id, name, long, turn) => each("Keep moving", id, name, long, (who, beat, over) => [row(who, beat, over, { turn, every: over, ease: "straight" })]);
spin("spin-slow", "Spin slowly", 16, [0, 360, 0]);
spin("spin-fast", "Spin fast", 2, [0, 360, 0]);
spin("wheel", "Turn like a wheel", 8, [0, 0, 360]);
each("Keep moving", "bob", "Bob", 4, (who, beat, over) => [row(who, beat, over, { at: [0, 0.9, 0], every: over, back: true })]);
each("Keep moving", "float", "Float about", 8, (who, beat, over) => [
  ...rock(who, beat, over / 2, { turn: [0, 0, 6] }, { turn: [0, 0, -6] }),
  row(who, beat, over, { at: [0, 1.2, 0], every: over, back: true }),
]);
each("Keep moving", "swing", "Swing", 2, (who, beat, over) => rock(who, beat, over, { turn: [0, 0, 28] }, { turn: [0, 0, -28] }));
// Each side of a square adds on every time, and the side across from it takes it off again.
each("Keep moving", "orbit", "Orbit in steps", 1, (who, beat, over) => [[5, 0], [0, 5], [-5, 0], [0, -5]].map(([x, z], i) => (
  row(who, beat + i * over, over, { at: [x, 0, z], every: over * 4 })
)));
each("Keep moving", "drift", "Drift", 16, (who, beat, over) => [row(who, beat, over, { at: times(RIGHT, 6), every: over, back: true })]);
each("Keep moving", "patrol", "Patrol back and forth", 4, (who, beat, over) => [
  row(who, beat, over, { at: [7, 0, 0], every: over * 2, ease: "straight" }),
  row(who, beat + over, over, { at: [-7, 0, 0], every: over * 2, ease: "straight" }),
  // Round it goes at each end.
  row(who, beat + over, 0.25, { turn: [0, 180, 0], every: over * 2 }),
  row(who, beat + over * 2, 0.25, { turn: [0, -180, 0], every: over * 2 }),
]);

const together = (id, name, make) => preset("Together", id, name, make);

together("wave", "Wave", (things, beat, over) => inTurn(things, 0.12).flatMap(([t, wait]) => [
  row([t.id], beat + wait, over ?? 1, { at: [0, 2.5, 0], size: 1.15, back: true }),
]));
together("mexican-wave", "Mexican wave on every bar", (things, beat, over) => {
  const bar = over ?? 4;
  return inTurn(things, 0.12, bar * 0.75).map(([t, wait]) => row([t.id], beat + wait, bar / 4, { at: [0, 2.5, 0], every: bar, back: true }));
});
together("domino", "Domino fall", (things, beat, over) => {
  // Along whichever way the row mostly runs
  const span = (i) => Math.max(...things.map((t) => t.at[i])) - Math.min(...things.map((t) => t.at[i]));
  const axis = span(0) >= span(2) ? 0 : 2;
  return oneByOne(things, (over ?? 1) * 0.4, (t) => t.at[axis]).map(([t, wait]) => (
    row([t.id], beat + wait, over ?? 1, { turn: tipped(t, axis ? [0, 1] : [1, 0], 82), ease: "bounce" })
  ));
});
together("build-up", "Build up one by one", (things, beat, over) => oneByOne(things, over ?? 1).flatMap(([t, wait]) => grown([t.id], beat + wait, over ?? 1, "spring")));
together("rain-down", "Rain down", (things, beat, over) => oneByOne(things, 0.5, (t) => (seedOf(t.id) * 0.618) % 1).flatMap(([t, wait]) => (
  from([t.id], beat + wait, over ?? 2, { at: [0, 26, 0], turn: [0, 180, 0], ease: "bounce" })
)));
together("gather", "Gather together", (things, beat, over) => fromMiddle(things).flatMap(([t, x, z]) => {
  const k = 30 / Math.hypot(x, z);
  return from([t.id], beat, over ?? 4, { at: [x * k, 10, z * k], turn: [0, 360, 0] });
}));
together("burst", "Burst apart", (things, beat, over) => fromMiddle(things).flatMap(([t, x, z], i) => {
  const long = over ?? 3, k = 30 / Math.hypot(x, z), way = i % 2 ? 1 : -1;
  return [
    row([t.id], beat, long, { at: [x * k, 0, z * k], turn: [360 * way, 540, 180 * way], ease: "straight" }),
    // Up, then down past where it started
    row([t.id], beat, long * 0.6, { at: [0, 16, 0] }),
    row([t.id], beat + long * 0.6, long * 0.4, { at: [0, -22, 0] }),
    gone([t.id], beat + long * 0.7, long * 0.3),
  ];
}));
together("spiral-in", "Spiral in", (things, beat, over) => fromMiddle(things).flatMap(([t, x, z], i) => {
  const long = over ?? 4, k = 24 / Math.hypot(x, z), wait = Math.min(0.25, SPREAD / things.length) * i;
  // Across and along at different paces, so it curves in.
  return [
    ...hidden([t.id], beat + wait),
    row([t.id], EARLY, 0, { at: [x * k, 14, z * k], turn: [0, -720, 0] }),
    row([t.id], beat + wait, long, { at: [-x * k, 0, 0], turn: [0, 720, 0] }),
    row([t.id], beat + wait, long * 0.7, { at: [0, -14, -z * k] }),
  ];
}));
together("ripple-pulse", "Ripple", (things, beat, over) => {
  const long = over ?? 2;
  return inTurn(things, 0.1, long * 0.75).map(([t, wait]) => row([t.id], beat + wait, long / 2, { size: 1.3, every: long, back: true }));
});
