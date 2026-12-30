// What each tab of the editor shows. Every panel is built from the level as it is now.

import { GROUPS, THINGS } from "../game/things.js";
import { PRESET_GROUPS, PRESETS } from "../made/moves.js";
import { difficultyOf, pathWidth, tapsPerSecond } from "../game/points.js";
import { MOST, toDef } from "../made/format.js";
import { PALETTES } from "./palettes.js";
import { btn, colour, el, note, num, pick, picture, row, set, slide, three, tick, two, words, xyz } from "./parts.js";
import { shift } from "./path.js";
import { tapPanel } from "./tappanel.js";
import { builtIn, camerasOf, looksOf } from "./remake.js";
import { suggestPath } from "./suggest.js";

export const TABS = [["path", "Path"], ["things", "Things"], ["moves", "Animate"], ["look", "Colours"], ["camera", "Camera"], ["level", "Level"]];

const NAMES = { turn: "Turn", gem: "Gem", crown: "Crown", jump: "Jump", flip: "Reverse gravity", drop: "Step down", glide: "Slope" };
const VIEW_NAMES = { "3d": "3D", "2d": "2D, from above", iso: "Isometric" };
const EASE_NAMES = [["smooth", "Smooth"], ["straight", "Steady"], ["bounce", "Bounce"], ["spring", "Spring"]];
const at = (b) => `beat ${Math.round(b * 100) / 100}`;

// Colours and pictures move with the sliders, so the panel isn't drawn again on every change.
let group = GROUPS[0], presetGroup = PRESET_GROUPS[0], presetLong = 0, level = 5;

/* Path */

function chosen(ed) {
  const it = ed.item;
  if (!it || it.b === undefined) return null;
  const turn = ed.score.turns.includes(it);
  const kind = turn ? "turn" : it.kind;
  const change = (key, v) => { it[key] = v; ed.change("path", null, `${kind}-${key}`); };
  return set(NAMES[kind],
    two(
      num("Beat", it.b, (v) => { shift(ed.score, it, v); ed.view.at = it.b; ed.change("path", null, "beat"); }, { low: ed.data.start, step: ed.step || 0.05 }),
      turn && num("Path width after it", it.wide ?? ed.data.width, (v) => change("wide", v === ed.data.width ? null : v), { low: 1.2, high: 9, step: 0.1 }),
      (kind === "jump" || kind === "flip") && num("Beats in the air", it.air, (v) => change("air", v), { low: 0.2, high: 8, step: 0.25 }),
      kind === "jump" && num("Lands higher or lower", it.dy ?? 0, (v) => change("dy", v), { low: -12, high: 12, step: 0.5 }),
      kind === "jump" && num("Extra height (0: none)", it.high ?? 0, (v) => change("high", v || null), { low: 0, high: 14, step: 0.5 }),
      kind === "glide" && num("Beats it lasts", it.air, (v) => change("air", v), { low: 0.2, high: 16, step: 0.25 }),
      kind === "glide" && num("How far down", it.down, (v) => change("down", v), { low: -12, high: 12, step: 0.5 }),
      kind === "drop" && num("How far down", it.down, (v) => change("down", v), { low: 0.1, high: 3, step: 0.1 }),
    ),
    turn && tick("Wall to stop a missed turn", it.wall, (on) => change("wall", on)),
    kind === "flip" && note("The line jumps to the other side of the path. While it runs underneath, the path is thin and clear as glass."),
    row(btn("Delete", () => ed.drop(), { ico: "trash" })));
}

function path(ed) {
  const p = ed.playing;
  const add = (kind, ico) => btn(NAMES[kind], () => ed.add(kind), { ico });
  const here = el("h3");
  const show = (b) => { here.textContent = `Add at ${at(b)}`; };
  show(ed.beat);
  ed.panelBeat = () => show(ed.beat);
  const again = (seed) => {
    try {
      ed.suggested(suggestPath(ed.info, { difficulty: level, from: ed.data.song.from, to: ed.data.song.from + (ed.score.end * 60) / ed.data.song.bpm, seed, taps: ed.songRow.taps }));
    } catch (err) {
      ed.toast(err.message ?? "Couldn't make a path for this part");
    }
  };
  return [
    tapPanel(ed),
    chosen(ed),
    el("div", { className: "set" }, here,
      two(add("turn", "turn"), add("jump", "jump"), add("flip", "flip"), add("gem", "gem"), add("crown", "crown"), add("drop", "road"), add("glide", "slope")),
      pick("Snap to", ed.step, [[1, "Whole beats"], [0.5, "Halves"], [0.3333333, "Thirds"], [0.25, "Quarters"], [0.125, "Eighths"], [0, "Nothing"]], (v) => {
        ed.step = Number(v);
        show(ed.beat);
      })),
    set("",
      tick("Make the path by playing", p.on, (on) => { p.on = on; ed.drawPanel(); }, "Play as the line, and the path appears under it"),
      p.on && tick("Move turns onto the beat", p.snap, (on) => { p.snap = on; }, "Uses the steps chosen above"),
      p.on && num("Jumps last (beats)", p.air, (v) => { p.air = v; }, { low: 0.25, high: 8, step: 0.25 }),
      p.on && btn(ed.beat > 0 ? `Play from ${at(ed.view.beat)}` : "Play from the start", () => ed.record(), { ico: "play", kind: "btn-primary" }),
      p.on && note("Tap to turn. Keys: Space turns, J jumps, U flips under, G drops a gem, C a crown, Esc stops. Only the part you play is replaced.")),
    set("Suggest a path from the music",
      slide("Difficulty", level, 1, 10, 1, (v) => { level = v; }),
      note("How close together the turns are: 1 is the easiest and 10 the hardest."),
      row(btn("Use it", () => again(1)), btn("Try another", () => again(1 + Math.floor(Math.random() * 1e6)))),
      note(ed.songRow.taps ? "Turns follow your tap map. This replaces the whole path, and Undo brings the old one back." : "This replaces the whole path. Undo brings the old one back.")),
    comingIn(ed),
    btn(`End the level at ${at(Math.max(8, ed.beat))}`, () => ed.endHere(), { ico: "flag" }),
  ];
}

function comingIn(ed) {
  const rows = ed.data.rise.map((r, i) => {
    const change = (key, v) => ed.change("path", (d) => { d.rise[i][key] = v; }, `rise-${i}-${key}`);
    return el("div", { className: "stack" }, three(
      num("From beat", r.from, (v) => change("from", v), { low: ed.data.start }), num("To beat", r.to, (v) => change("to", v), { low: ed.data.start }),
      pick("It", r.way, [["up", "rises"], ["down", "drops in"]], (v) => change("way", v)),
    ), btn("Remove", () => { ed.change("path", (d) => d.rise.splice(i, 1)); ed.drawPanel(); }, { ico: "trash" }));
  });
  return set("Path that comes in piece by piece", ...rows, btn("Add a part", () => {
    const from = Math.floor(ed.view.beat);
    if (ed.change("path", (d) => d.rise.push({ from, to: Math.min(ed.score.end, from + 16), way: "up" }))) ed.drawPanel();
  }, { ico: "plus" }));
}

/* Things */

function things(ed) {
  const all = ed.things, one = all[0];
  const scenery = all.filter((t) => t.piece);
  const tile = (kind) => {
    const box = el("button", { type: "button", className: "kind", onclick: () => {
      if (all.length && ed.swapping && !scenery.length) {
        ed.swapping = false;
        ed.change("things", (d) => { for (const t of d.things) if (ed.ids.includes(t.id)) t.kind = kind; });
      } else {
        ed.brush = ed.brush === kind ? null : kind;
        if (ed.brush) { ed.select(); ed.toast("Tap in the level to place it"); }
      }
      ed.drawTools();
      ed.drawPanel();
    } });
    box.setAttribute("aria-pressed", String(ed.brush === kind));
    const img = el("img", { alt: "", width: 56, height: 56 });
    box.append(img, THINGS[kind].name);
    pictureSoon(img, kind);
    return box;
  };
  const groups = el("div", { className: "chips" }, ...GROUPS.map((g) => btn(g, () => { group = g; ed.drawPanel(); }, { press: g === group })));
  const kinds = Object.keys(THINGS).filter((k) => THINGS[k].group === group);
  const picked = one && (() => {
    const same = (key) => all.every((t) => t[key] === one[key]);
    const put = (what, tag, work) => ed.edit(work, `${what}-${tag}`);
    // With several picked, the boxes show the first, and the rest move along with it.
    const by = (key, i, v) => {
      const d = v - ed.things[0][key][i];
      put(key, i, (t) => { t[key][i] += d; });
    };
    const place = xyz(one.at, (i, v) => by("at", i, v), { step: 0.5 }), turn = xyz(one.turn, (i, v) => by("turn", i, v), { step: 15 });
    const size = xyz(one.size, (i, v) => put("size", i, (t) => { t.size[i] = v; }), { low: 0.05, high: 40, step: 0.1 });
    ed.panelThings = () => { const t = ed.things[0]; if (t) { place.show(t.at); turn.show(t.turn); size.show(t.size); } };
    const title = all.length > 1 ? `${all.length} things` : one.piece ? "Scenery piece" : THINGS[one.kind]?.name ?? one.kind;
    const shape = [
      note("Place"), place, note("Turned (degrees)"), turn, note("Size"), size,
      two(colour("Colour", one.colour ?? one.shade ?? THINGS[one.kind]?.colour ?? "#ffffff", (v) => put("colour", 0, (t) => { t.colour = v; })),
        btn("Own colour", () => { put("plain", 0, (t) => { t.colour = null; }); ed.drawPanel(); }, { off: same("colour") && one.colour === null })),
    ];
    if (scenery.length) {
      const def = builtIn(ed.data.base);
      return set(title, ...shape,
        (def?.solids || def?.grounds) && note("If the line can stand on it or bump into it, that moves with it."),
        row(btn("Animate", () => ed.setTab("moves"), { ico: "play", kind: "btn-primary" }), btn("Put it back as it was", () => ed.putBack())),
        row(btn("Delete", () => ed.drop(), { ico: "trash" })));
    }
    return set(title, ...shape,
      row(btn("Double", () => ed.paste(ed.things), { ico: "copy" }), btn("Copy", () => ed.copy()), btn("Paste", () => ed.paste(), { off: !ed.clip.length })),
      row(btn("Onto the ground", () => ed.settle()), btn("Swap for another", () => { ed.swapping = true; ed.toast("Pick what it should become"); })),
      row(btn("Animate", () => ed.setTab("moves"), { ico: "play", kind: "btn-primary" }), btn("Delete", () => ed.drop(), { ico: "trash" })));
  })();
  return [
    picked,
    !one && ed.data.pieces ? sceneryNote(ed) : null,
    ed.brush && set(`Placing: ${THINGS[ed.brush].name}`,
      two(num("Height", ed.brushHeight ?? ed.data.ground ?? ed.data.water ?? 0, (v) => { ed.brushHeight = v; }, { step: 0.5 }),
        num("Turned", ed.brushTurn ?? 0, (v) => { ed.brushTurn = v; }, { step: 15 })),
      row(btn("On top of what I tap", () => { ed.brushHeight = null; ed.drawPanel(); }, { press: ed.brushHeight == null }), btn("Done", () => { ed.brush = null; ed.drawPanel(); ed.drawTools(); }))),
    groups,
    el("div", { className: "kinds" }, ...kinds.map(tile)),
    !one && ed.clip.length ? btn("Paste", () => ed.paste()) : null,
    note(`${ed.data.things.length} of ${MOST.things} things used.`),
  ];
}

// What has been done to the scenery, with a way back
function sceneryNote(ed) {
  const n = ed.data.pieces.length;
  return set("Scenery",
    note(n ? `${n} ${n === 1 ? "piece" : "pieces"} changed. Tap the scenery to change more.` : "Tap anything in the scenery to move, turn, size, colour or delete it."),
    n ? btn("Put all scenery back", () => ed.putBack(true)) : null);
}

const queue = [];
function pictureSoon(img, kind) {
  queue.push([img, kind]);
  if (queue.length === 1) requestAnimationFrame(next);
}
// A few a frame, so opening a group never stalls
function next() {
  const until = performance.now() + 10;
  while (queue.length && performance.now() < until) {
    const [img, kind] = queue.shift();
    if (img.isConnected) img.src = picture(kind);
  }
  if (queue.length) requestAnimationFrame(next);
}

/* Animations */

function moves(ed) {
  const { data } = ed;
  const { ids } = ed;
  const mine = data.moves.filter((m) => m.who.some((id) => ids.includes(id)));
  const move = data.moves.includes(ed.item) ? ed.item : null;
  const tap = data.air?.find((a) => a.id === ed.airFor) ?? null;
  if (!tap) ed.airFor = null;
  const beat = () => tap?.beat ?? ed.beat;
  const waits = tap ? { tap: tap.id } : {};
  const banner = tap && set(`For the air tap at ${at(tap.beat)}`,
    note("Tap a thing, then choose how it moves. It waits until the player makes this tap."),
    btn("Done", () => { ed.airFor = null; ed.pickTaps([tap.beat], tap.beat); }, { kind: "btn-primary" }));
  const say = (m) => {
    const parts = [m.at.some(Boolean) && "moves", m.turn.some(Boolean) && "turns", m.size !== 1 && (m.size > 1 ? "grows" : "shrinks")].filter(Boolean);
    return `${parts.join(", ") || "waits"}${m.every ? `, every ${m.every}` : ""}${m.tap ? ", on a tap" : ""}`;
  };
  const list = (rows) => el("div", { className: "listed" }, ...rows.map((m) => {
    const b = el("button", { type: "button", onclick: () => {
      ed.view.setBeat(m.beat);
      ed.time.setBeat(ed.view.beat);
      ed.select(m.who, m);
      ed.drawPanel();
    } }, el("span", { textContent: say(m) }), el("span", { textContent: at(m.beat) }));
    b.setAttribute("aria-pressed", String(m === move));
    return b;
  }));
  const here = el("h3");
  const show = () => { here.textContent = tap ? "Add to the tap" : `Add at ${at(ed.beat)}`; };
  show();
  ed.panelBeat = show;
  const add = (preset) => {
    const rows = preset.make({ things: ed.things, beat: beat(), over: presetLong || undefined, level: { bpm: data.song.bpm } }).map((r) => ({ ...r, ...waits }));
    if (ed.animate(rows)) {
      ed.select(ids);
      ed.drawPanel();
      ed.view.setBeat(beat() - 1);
      ed.view.listen();
    }
  };
  const editor = move && (() => {
    const change = (key, v) => ed.setOn(ed.item, key, v);
    const part = (key) => xyz(move[key], (i, v) => { const now = [...ed.item[key]]; now[i] = v; change(key, now); }, { step: key === "at" ? 0.5 : 15 });
    return set("This move",
      two(num("Starts at beat", move.beat, (v) => change("beat", v), { low: -16, step: ed.step || 0.05 }), num("Lasts (beats)", move.over, (v) => change("over", v), { low: 0, high: 256, step: 0.25 })),
      note("Goes by"), part("at"), note("Turns by (degrees)"), part("turn"),
      two(num("Grows to (1: stays)", move.size, (v) => change("size", v), { low: 0.01, high: 100, step: 0.1 }), pick("Pace", move.ease, EASE_NAMES, (v) => change("ease", v)),
        num("Again every (0: once)", move.every, (v) => change("every", v), { low: 0, high: 256 })),
      tick("There and back", move.back, (on) => change("back", on)),
      row(btn("Watch it", () => { ed.view.setBeat(move.beat - 1); ed.view.listen(); }, { ico: "play" }), btn("Delete", () => ed.drop(), { ico: "trash" })));
  })();
  if (!ids.length) {
    return [
      banner,
      note("Tap a thing in the level to animate it. To pick several, turn on Pick several or hold Shift."),
      data.moves.length ? set("All moves", list(data.moves)) : null,
    ];
  }
  return [
    banner,
    editor,
    el("div", { className: "set" }, here,
      el("div", { className: "chips" }, ...PRESET_GROUPS.map((g) => btn(g, () => { presetGroup = g; ed.drawPanel(); }, { press: g === presetGroup }))),
      two(...PRESETS.filter((p) => p.group === presetGroup).map((p) => btn(p.name, () => add(p)))),
      num("Lasts (beats, 0: its own)", presetLong, (v) => { presetLong = v; }, { low: 0, high: 256, step: 0.5 }),
      btn("A move of my own", () => {
        const m = { who: [...ids], beat: beat(), over: 2, at: [0, 3, 0], turn: [0, 0, 0], size: 1, ease: "smooth", every: 0, back: true, ...waits };
        if (!ed.animate([m])) return;
        const text = JSON.stringify(m);
        ed.select(ids, ed.data.moves.findLast((o) => JSON.stringify(o) === text) ?? null);
        ed.drawPanel();
      }, { ico: "plus" })),
    mine.length ? set(ids.length > 1 ? "Their moves" : "Its moves", list(mine), btn("Delete all of these", () => {
      const gone = new Set(ids);
      ed.item = null;
      ed.change("things", (d) => { for (const m of d.moves) m.who = m.who.filter((id) => !gone.has(id)); });
      ed.drawPanel();
    }, { ico: "trash" })) : null,
  ];
}

/* Colours */

function look(ed) {
  const { data } = ed;
  const start = builtIn(data.base);
  if (!data.looks.length) {
    return [set(`The colours of ${start.name}`, note("They stay as they are until you change them."),
      btn("Change the colours", () => { ed.change("path", (d) => { d.looks = looksOf(start); }); ed.select(); ed.drawPanel(); }, { ico: "pencil" }))];
  }
  const now = data.looks.includes(ed.item) ? ed.item : data.looks.findLast((l) => l.beat <= ed.view.beat + 1e-6) ?? data.looks[0];
  if (ed.item !== now) ed.select([], now);
  const change = (key, v) => ed.setOn(ed.item, key, v);
  const paint = (key, label) => colour(label, now[key], (v) => change(key, v));
  const add = () => {
    const l = { ...now, beat: Math.max(1, ed.beat), over: 4 };
    if (data.looks.some((o) => Math.abs(o.beat - l.beat) < 0.05)) return ed.toast("There is already a change here");
    if (ed.change("look", (d) => d.looks.push(l))) {
      ed.item = ed.data.looks.find((o) => o.beat === l.beat);
      ed.drawPanel();
    }
  };
  const flat = (key, label, start) => el("div", { className: "stack" },
    tick(label, data[key] !== null, (on) => { ed.change("path", (d) => { d[key] = on ? start : null; }); ed.drawPanel(); }),
    data[key] !== null ? num("Its height", data[key], (v) => ed.change("path", (d) => { d[key] = v; }, key), { low: -60, high: -0.6, step: 0.5 }) : null);
  const row1 = flat("ground", "Ground", -4.5), row2 = flat("water", "Water", -4);
  return [
    set("Ready-made colours", el("div", { className: "looks" }, ...PALETTES.map((p) => {
      const { name, ...colours } = p;
      const b = el("button", { type: "button", onclick: () => {
        const it = ed.item;
        Object.assign(it, colours);
        ed.setOn(it, "sky", colours.sky, "palette");
        ed.drawPanel();
      } }, el("i"), name);
      b.firstChild.style.background = `linear-gradient(90deg, ${p.sky} 0 34%, ${p.ground} 0 58%, ${p.path} 0 80%, ${p.line} 0)`;
      return b;
    }))),
    set(now === data.looks[0] ? "Colours from the start" : `Colours from ${at(now.beat)}`,
      three(paint("sky", "Sky"), paint("ground", "Ground"), paint("path", "Path"), paint("line", "Line"), paint("pads", "Jump pads"), paint("sun", "Sunlight"), now === data.looks[0] && paint("gem", "Gems")),
      now !== data.looks[0] && two(num("Starts at beat", now.beat, (v) => change("beat", v), { low: data.start + 0.1 }), num("Fades in over", now.over, (v) => change("over", v), { low: 0, high: 64 })),
      row(btn("Change colours here", add, { ico: "plus" }), now !== data.looks[0] && btn("Delete", () => ed.drop(), { ico: "trash" }))),
    start ? btn(`Back to the colours of ${start.name}`, () => { ed.item = null; ed.change("path", (d) => { d.looks = []; }); ed.drawPanel(); }) : set("Below the path", row1, row2),
  ];
}

/* Camera */

function camera(ed) {
  const { data } = ed;
  const start = builtIn(data.base);
  if (!data.cameras.length) {
    return [set(`The camera of ${start.name}`, note("It stays as it is until you change it."),
      btn("Change it from here on", () => { ed.change("path", (d) => { d.cameras = camerasOf(start); }); ed.select(); ed.drawPanel(); }, { ico: "camera" }),
      btn("Start with a plain camera", () => { ed.change("path", (d) => { d.cameras = [{ beat: 0, over: 0, kind: "3d", yaw: 45, pitch: 48, dist: 42, lead: 7 }]; }); ed.select(); ed.drawPanel(); }))];
  }
  const now = data.cameras.includes(ed.item) ? ed.item : data.cameras.findLast((c) => c.beat <= ed.view.beat + 1e-6) ?? data.cameras[0];
  if (ed.item !== now) ed.select([], now);
  const watch = () => { if (ed.view.free) { ed.view.setFree(false); ed.drawTools(); } ed.view.snap(); ed.view.dirty = true; };
  const change = (key, v) => { ed.setOn(ed.item, key, v); watch(); };
  const first = now === data.cameras[0];
  const add = (from = now) => {
    const c = { ...from, beat: Math.max(1, ed.beat), over: 4 };
    if (data.cameras.some((o) => Math.abs(o.beat - c.beat) < 0.05)) return ed.toast("There is already a camera change here");
    if (ed.change("look", (d) => d.cameras.push(c))) {
      ed.item = ed.data.cameras.find((o) => o.beat === c.beat);
      watch();
      ed.drawPanel();
    }
  };
  return [
    set(first ? "Camera from the start" : `Camera from ${at(now.beat)}`,
      el("div", { className: "stack" }, ...Object.entries(VIEW_NAMES).map(([kind, text]) => btn(text, () => { change("kind", kind); ed.drawPanel(); }, { press: now.kind === kind }))),
      now.kind === "3d" && slide("Around", now.yaw, -180, 180, 1, (v) => change("yaw", v), (v) => `${v}°`),
      now.kind === "3d" && slide("Tilt", now.pitch, 5, 90, 1, (v) => change("pitch", v), (v) => `${v}°`),
      now.kind !== "3d" && slide("Around", now.yaw, -180, 180, 45, (v) => change("yaw", v), (v) => `${v}°`),
      slide("Distance", now.dist, 8, 90, 1, (v) => change("dist", v)),
      slide("Looks ahead", now.lead, -10, 30, 0.5, (v) => change("lead", v)),
      !first && two(num("Starts at beat", now.beat, (v) => change("beat", v), { low: data.start + 0.1 }), num("Glides over (beats)", now.over, (v) => change("over", v), { low: 0, high: 64 })),
      row(btn("New camera here", () => add(), { ico: "plus" }), !first && btn("Delete", () => ed.drop(), { ico: "trash" })),
      ed.view.free && now.kind === "3d" && btn("Use the angle I see now", () => {
        const { yaw, pitch, dist } = ed.view.eye;
        const it = ed.item;
        Object.assign(it, { yaw: ((((yaw + 180) % 360) + 360) % 360) - 180, pitch });
        ed.setOn(it, "dist", Math.max(8, Math.min(90, dist * 1.15)), "angle");
        watch();
        ed.drawPanel();
      }, { ico: "camera" })),
    note("A longer glide looks smoother. 0 beats is a straight cut, best on a strong beat."),
    start ? btn(`Back to the camera of ${start.name}`, () => { ed.item = null; ed.change("path", (d) => { d.cameras = []; }); ed.drawPanel(); }) : null,
  ];
}

/* Level */

const SCENERY = [
  ["keep", "Keep it as it is", "The level's own scenery, unchanged."],
  ["pieces", "Edit its pieces", "Tap anything in it to move, turn, size, colour or delete it."],
  ["out", "Leave it out", "Only the path, the colours and the camera stay, for a world of your own."],
];

function scenery(ed, from, way) {
  ed.select();
  ed.change("path", (d) => {
    d.base = way === "out" ? null : from.id;
    if (way === "pieces") d.pieces ??= [];
    else delete d.pieces;
    if (way !== "out") return;
    if (!d.looks.length) d.looks = looksOf(from);
    if (!d.cameras.length) d.cameras = camerasOf(from);
    d.thick ??= 1.2;
    d.ground ??= -7;
  });
  ed.drawPanel();
}

function whole(ed) {
  const { data, info } = ed;
  const change = (what, key, v, tag = key) => ed.change(what, (d) => { d[key] = v; }, tag);
  const start = builtIn(data.base), from = builtIn(data.song.base);
  const song = (key, v) => ed.change("path", (d) => { d.song[key] = v; }, key);
  const now = !start ? "out" : data.pieces ? "pieces" : "keep";
  // Follows the path, so it is worked out again after every change
  const difficulty = note("");
  const rate = () => {
    const def = toDef(ed.data);
    difficulty.textContent = `Difficulty ${difficultyOf(def)} of 10 (${tapsPerSecond(def).toFixed(1)} taps a second, path ${pathWidth(def).toFixed(1)} wide)`;
  };
  rate();
  ed.panelLevel = rate;
  return [
    set("Name", words("Level name", data.name, 40, (v) => { if (v.trim()) change("none", "name", v); }), words("Made by", data.maker, 20, (v) => { ed.keepMaker?.(v); change("none", "maker", v); }, "Your name, if you like"),
      difficulty),
    from && set(`Made from ${from.name}`,
      el("div", { className: "stack" }, ...SCENERY.map(([way, text]) => btn(text, () => scenery(ed, from, way), { press: way === now }))),
      note(SCENERY.find(([way]) => way === now)[2]),
      data.pieces?.length ? note("Choosing another way drops your changes to the scenery. Undo brings them back.") : null,
      data.pieces?.length ? btn("Put all scenery back", () => ed.putBack(true)) : null,
      start && note("The scenery was made for the original path. Where you change the path a lot, it may no longer fit.")),
    set("The line and its path",
      two(num("Speed", data.speed, (v) => change("path", "speed", v), { low: 5, high: 22, step: 0.5 }), num("Path width", data.width, (v) => change("path", "width", v), { low: 1.2, high: 9, step: 0.1 })),
      !start && tick("Path floats", data.thick !== null, (on) => { change("path", "thick", on ? 1 : null); ed.drawPanel(); }, "Off: it reaches down to the ground"),
      !start && data.thick !== null && num("How thick", data.thick, (v) => change("path", "thick", v), { low: 0.3, high: 30, step: 0.1 }),
      pick("Starts off to the", ed.score.dir, [[0, "Right"], [1, "Left"]], (v) => { ed.score.dir = Number(v); ed.change("path"); }),
      note("Speed changes how far apart turns are, so things you placed may need moving.")),
    set("The song",
      two(num("Beats a minute", data.song.bpm, (v) => song("bpm", v), { low: 30, high: 320, step: 0.1 }), num("Starts at (seconds)", data.song.from, (v) => song("from", v), { low: 0, high: Math.max(0, info.duration - 8), step: 0.01 })),
      row(btn("Half as many", () => { song("bpm", data.song.bpm / 2); ed.drawPanel(); }, { off: data.song.bpm < 60 }), btn("Twice as many", () => { song("bpm", data.song.bpm * 2); ed.drawPanel(); }, { off: data.song.bpm > 160 })),
      note(`Found ${Math.round(info.bpm * 10) / 10} beats a minute. Listen with the note button: the lines on the timeline should fall on the beat.`)),
    tapSet(ed),
    set("How it holds up", ed.problem ? el("p", { className: "wrong", textContent: ed.problem }) : note("The line can get through from start to pyramid."),
      note(`${ed.score.turns.length} turns, ${ed.score.marks.filter((m) => m.kind === "gem").length} gems, ${ed.score.marks.filter((m) => m.kind === "crown").length} crowns, ${Math.round(((ed.score.end - ed.score.start) * 60) / data.song.bpm)} seconds.`)),
    keys(),
  ];
}

function tapSet(ed) {
  const taps = ed.songRow.taps;
  return set("Tap map",
    note(taps ? `${taps.length} ${taps.length === 1 ? "tap" : "taps"}${ed.songRow.tapSource === "auto" ? ", made automatically" : ""}.` : "Tap along to the song, and the path can turn on your taps."),
    row(btn(taps ? "Change it" : "Tap it now", () => ed.tapMap(), { ico: "pencil" }), !taps && btn("Make it for me", () => ed.tapMap(true))),
    taps && btn("Make the path from it", () => ed.pathFromTaps()));
}

function keys() {
  const all = [["Drag", "look around"], ["Shift and drag, or two fingers", "slide the view"], ["Wheel, or pinch", "closer or further"], ["W, E, R", "move, turn, size"], ["X", "delete by tapping"], ["F", "go to what is selected"], ["V", "the player's view"], ["N", "snap on or off"], ["Space", "listen"], ["Enter", "play from here"], ["Ctrl+Z, Ctrl+Y", "undo, redo"], ["Ctrl+C, V, D, A", "copy, paste, double, all"]];
  return set("Keys and fingers", ...all.map(([k, what]) => el("p", { className: "note" }, el("b", { textContent: k }), `: ${what}`)));
}

export const panels = { path, things, moves, look, camera, level: whole };
