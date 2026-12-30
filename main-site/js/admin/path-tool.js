// Paths: the admin page's list of official levels, and the tool for tapping a new path for part of one.
// Only drafts are changed here. Nothing of a level is.

import { drawPeaks } from "../editor/beats.js";
import { compileLevel } from "../game/level.js";
import { LEVELS } from "../levels/index.js";
import { officialLevels, songUrl } from "../made/cloud.js";
import { clean, toDef } from "../made/format.js";
import { ask, button, el, explain } from "../session.js";
import * as store from "../store.js";
import {
  LEAST, airOf, applyDrafts, beatAt, clearPart, cover, draftAt, limits, percent, scoreOf, tapBeat, turnsSent,
} from "./draft.js";
import { Overview, Strip } from "./path-strip.js";
import { PathView } from "./path-view.js";

const COUNT = 4; // beats of count-in
const AFTER = 4; // beats played on past a section
const KEPT = "dancingline_paths"; // drafts on this device, by level id
const tidy = (n) => Math.round(n * 1000) / 1000;
const quarter = (n) => Math.round(n * 4) / 4;

document.head.appendChild(el("link", { rel: "stylesheet", href: "/css/paths.css" }));

/* Drafts kept on the device */

function allKept() {
  try {
    return JSON.parse(localStorage.getItem(KEPT)) ?? {};
  } catch {
    return {};
  }
}

function keep(id, drafts) {
  const all = allKept();
  if (drafts.length) all[id] = drafts;
  else delete all[id];
  try {
    localStorage.setItem(KEPT, JSON.stringify(all));
  } catch {
    // Storage is full or blocked: the drafts last as long as the page.
  }
}

/* The list */

const partOf = (def, from, to) => `${Math.round(percent(def, from))}% to ${Math.round(percent(def, to))}%`;
const count = (n) => `${n} ${n === 1 ? "turn" : "turns"}`;

async function officialDefs() {
  const made = (await officialLevels()).flatMap((row) => {
    try {
      const data = clean(row.data);
      return [{ ...toDef(data, { id: row.id, src: data.song.id ? songUrl(data.song.id) : null }), made: data }];
    } catch {
      return [];
    }
  });
  return [...LEVELS, ...made];
}

export async function drawPaths(box, { during, say, signedOut }) {
  const defs = await officialDefs();
  let sent = [], trouble = "";
  try {
    ({ paths: sent } = await ask("GET", "/api/admin/levels?paths=1"));
  } catch (err) {
    if (err.status === 401 || err.status === 403) throw err;
    trouble = `${explain(err, signedOut)} You can still tap a path; it stays on this device until it can be sent.`;
  }
  const again = () => drawPaths(box, { during, say, signedOut });
  const open = (def, path) => openTool(def, { path, signedOut, onClose: () => during(null, again) });

  const row = (def, p) => {
    const mark = (text, status) => {
      const b = button(text, () => during(b, async () => {
        await ask("PATCH", "/api/admin/levels?paths=1", { id: p.id, status });
        await again();
      }));
      return b;
    };
    const about = `${count(p.turns.length)}, ${p.taps.length ? "tapped" : "not tapped"}, ${new Date(p.created_at).toLocaleDateString()}${p.by_user ? ` by ${p.by_user}` : ""}`;
    return el("li", { className: `path-sent ${p.status}` },
      el("span", {}, el("b", { textContent: p.status }), ` ${def ? partOf(def, p.from_beat, p.to_beat) : `beats ${p.from_beat} to ${p.to_beat}`}`,
        el("small", { textContent: about }), ...(p.note ? [el("small", { className: "path-note", textContent: `"${p.note}"` })] : [])),
      ...(def ? [button("Open", () => open(def, p))] : []),
      ...(p.status === "new" ? [mark("Mark done", "done"), mark("Drop", "dropped")] : [mark("Back to new", "new")]));
  };

  const kept = allKept();
  const level = (def, id, name) => {
    const drafts = kept[id]?.length ?? 0;
    const here = sent.filter((p) => p.level === id);
    return el("li", { className: "path-level" },
      el("div", { className: "path-head" },
        el("span", {}, name, ...(drafts ? [el("small", { textContent: `${drafts} ${drafts === 1 ? "draft" : "drafts"} on this device, not sent` })] : [])),
        ...(def ? [button(drafts ? "Carry on" : "Tap a new path", () => open(def), "btn-primary")] : [])),
      ...(here.length ? [el("ul", { className: "account-list" }, ...here.map((p) => row(def, p)))] : []));
  };
  const gone = [...new Set(sent.map((p) => p.level))].filter((id) => !defs.some((d) => d.id === id));
  box.replaceChildren(
    el("p", { className: "note left", textContent: "Pick a level, choose a part of it, and tap the path you want for that part. The level itself doesn't change." }),
    ...(trouble ? [el("p", { className: "note left", textContent: trouble })] : []),
    el("ul", { className: "account-list path-list" }, ...defs.map((d) => level(d, d.id, d.name)), ...gone.map((id) => level(null, id, id))),
  );
}

/* The tool */

const HTML = `
  <div class="pt-top">
    <button type="button" class="icon-btn" data-do="close" aria-label="Back to the list" title="Back">&#8592;</button>
    <b data-name></b>
    <span data-status role="status"></span>
  </div>
  <div class="pt-stage" data-stage>
    <canvas data-3d aria-label="The level, with the drafted path"></canvas>
    <p class="pt-count" data-count aria-live="assertive"></p>
    <p class="pt-say" data-say></p>
    <button type="button" class="btn btn-small pt-stop" data-do="stop">Stop</button>
  </div>
  <div class="pt-panel">
    <canvas class="pt-over" data-over aria-label="The whole level. Drag the two handles to pick a part."></canvas>
    <canvas class="pt-time" data-time aria-label="Turns. Tap one to pick it, drag it to move it."></canvas>
    <div class="pt-row pt-range">
      <label>From <input class="field" type="number" inputmode="decimal" min="0" max="100" step="0.5" data-from> %</label>
      <label>To <input class="field" type="number" inputmode="decimal" min="0" max="100" step="0.5" data-to> %</label>
      <span class="pt-here">
        <button type="button" class="btn btn-small" data-do="fromHere">From here</button>
        <button type="button" class="btn btn-small" data-do="toHere">To here</button>
      </span>
    </div>
    <div class="pt-row">
      <button type="button" class="btn btn-primary pt-tap" data-do="tap">Tap this part</button>
      <button type="button" class="btn btn-small" data-do="part">Play part</button>
      <button type="button" class="btn btn-small" data-do="play">Play from here</button>
    </div>
    <div class="pt-row pt-tools">
      <button type="button" class="btn btn-small" data-do="undo">Undo</button>
      <button type="button" class="btn btn-small" data-do="add" aria-label="Add a turn here">Add</button>
      <button type="button" class="btn btn-small" data-do="earlier" aria-label="Move the picked turn earlier">&#9664;</button>
      <button type="button" class="btn btn-small" data-do="later" aria-label="Move the picked turn later">&#9654;</button>
      <button type="button" class="btn btn-small" data-do="remove" aria-label="Delete the picked turn">Delete</button>
      <button type="button" class="btn btn-small" data-do="zoomOut" aria-label="Zoom the timeline out">&#8722;</button>
      <button type="button" class="btn btn-small" data-do="zoomIn" aria-label="Zoom the timeline in">+</button>
    </div>
    <label class="pt-row">Snap to
      <select class="field" data-snap><option value="off">nothing, as tapped</option><option value="beat">the beat</option><option value="melody">the melody</option></select>
    </label>
    <textarea class="field" rows="2" maxlength="500" placeholder="What I want here" aria-label="What I want here" data-note></textarea>
    <p class="note left" data-about></p>
    <div class="pt-row">
      <button type="button" class="btn btn-primary" data-do="send">Send</button>
      <button type="button" class="btn btn-small" data-do="drop">Drop this draft</button>
    </div>
  </div>`;

let tool = null;

function openTool(def, options) {
  tool ??= new PathTool();
  tool.open(def, options);
}

class PathTool {
  constructor() {
    const root = (this.root = el("div", { className: "pathtool", hidden: true, innerHTML: HTML }));
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-label", "Tap a path");
    document.body.append(root);
    const $ = (name) => root.querySelector(`[data-${name}]`);
    this.$ = $;
    this.view = new PathView($("3d"));
    this.strip = new Strip($("time"), (name, a) => this.onStrip(name, a));
    this.over = new Overview($("over"), (name, a) => (name === "edge" ? this.edge(a) : this.scrub(a)));
    this.mode = "idle";
    this.frame = this.frame.bind(this);

    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-do]");
      if (b) this[b.dataset.do]();
    });
    $("stage").addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || e.button > 0) return;
      if (this.mode === "tap") {
        e.preventDefault();
        this.tapped(e.timeStamp);
      } else if (this.mode === "play") this.stop();
    });
    $("from").addEventListener("change", () => this.typed(0));
    $("to").addEventListener("change", () => this.typed(1));
    $("snap").addEventListener("change", () => this.setSnap($("snap").value));
    $("note").addEventListener("input", () => this.note($("note").value));
    document.addEventListener("keydown", (e) => this.key(e));
    document.addEventListener("visibilitychange", () => { if (document.hidden && !this.root.hidden) this.stop(); });
    new ResizeObserver(() => { if (!this.root.hidden && this.level && this.view.fit()) this.dirty = true; }).observe($("stage"));
  }

  async open(def, { path, signedOut, onClose }) {
    Object.assign(this, { def, signedOut, onClose, mode: "idle", ready: false, onsets: null, snapping: "off", picked: null, history: [], noting: false });
    this.root.hidden = false;
    document.body.classList.add("pathtool-open");
    this.$("name").textContent = def.name;
    this.say("");
    this.status("Loading the level and its song");
    const ticket = (this.ticket = (this.ticket ?? 0) + 1);
    this.setMode("idle");
    this.busy(true);
    this.limits = limits(def);
    this.present = scoreOf(def).turns.map((t) => t.b);
    this.air = airOf(def);
    this.drafts = allKept()[def.id] ?? [];
    try {
      this.view.size = "";
      const loading = this.view.load(def);
      this.view.air = this.air;
      await loading;
    } catch (err) {
      console.error(err);
      return this.status("This level couldn't be opened.");
    }
    if (ticket !== this.ticket || this.root.hidden) return;
    this.level = this.view.level;
    this.spb = this.level.spb;
    this.secs = (beat) => (def.song.from ?? 0) + beat * this.spb;
    const song = this.view.song;
    const peaks = song && drawPeaks(song.getChannelData(0), Math.min(12000, Math.ceil(song.duration * 40)));
    this.info = peaks ? { peaks, duration: song.duration } : null;
    this.ready = true;
    this.busy(false);
    this.status(song ? "" : "The song couldn't be loaded, so there is no sound.");

    let range = null;
    if (path) {
      // A sent one opens as a draft of its own, over whatever was there.
      this.remember();
      this.drafts = this.drafts.filter((d) => d.to < path.from_beat || d.from > path.to_beat);
      this.drafts.push({ from: path.from_beat, to: path.to_beat, turns: [...path.turns], taps: [...path.taps], note: path.note, snap: "off" });
      this.drafts.sort((a, b) => a.from - b.from);
      range = [path.from_beat, path.to_beat];
    } else if (this.drafts.length) range = [this.drafts[0].from, this.drafts[0].to];
    range ??= [quarter(beatAt(def, 10)), quarter(beatAt(def, 20))];
    this.section = range;
    this.beat = Math.max(this.level.start, range[0]);
    this.view.fit();
    const wide = this.strip.canvas.clientWidth || 360;
    this.strip.zoom = Math.max(6, Math.min(30, wide / 20));
    this.strip.scroll = this.beat - 2;
    if (this.drafts.some((d) => d.snap === "melody")) await this.findOnsets();
    this.changed(false);
    requestAnimationFrame(this.frame);
  }

  close() {
    this.stop();
    this.ticket += 1;
    this.root.hidden = true;
    this.level = null;
    this.ready = false;
    document.body.classList.remove("pathtool-open");
    this.onClose?.();
  }

  busy(on) {
    for (const b of this.root.querySelectorAll(".pt-panel button, .pt-panel input, .pt-panel select, .pt-panel textarea")) b.disabled = on;
  }

  status(text) { this.$("status").textContent = text; }
  say(text) { this.$("say").textContent = text; }

  /* Drafts */

  get active() { return this.ready ? draftAt(this.drafts, ...this.section) : null; }

  remember() {
    this.history.push(JSON.stringify(this.drafts));
    if (this.history.length > 80) this.history.shift();
  }

  undo() {
    if (this.mode !== "idle" || !this.history.length) return;
    this.drafts = JSON.parse(this.history.pop());
    this.picked = null;
    this.changed();
  }

  // The draft holding a beat, made from the section when there is none yet.
  draftFor(beat) {
    const inside = (d) => beat >= d.from - 1e-3 && beat <= d.to + 1e-3;
    const found = this.drafts.find(inside);
    if (found) return found;
    const [a, b] = this.section;
    if (beat < a - 1e-3 || beat > b + 1e-3) return null;
    return this.grow();
  }

  grow() {
    const fresh = !this.active;
    const { draft, drafts } = cover(this.drafts, ...this.section, this.present);
    if (fresh) draft.snap = this.snapping;
    this.drafts = drafts;
    return draft;
  }

  // Everything that shows the drafts, after any of them changed.
  changed(save = true) {
    if (!this.ready) return;
    if (save) keep(this.def.id, this.drafts);
    let line;
    try {
      line = this.drafts.length ? this.levelWith(this.drafts) : this.level;
    } catch (err) {
      console.error(err);
      this.status("That path can't be built. Press Undo.");
      return;
    }
    this.line = line;
    this.ranges = this.drafts.map((d) => [d.from, d.to]);
    this.view.show(line, this.ranges);
    const turns = line.turns.map((t) => ({ b: t.beat }));
    const marks = scoreOf(this.def).marks.filter((m) => m.kind === "jump" || m.kind === "flip" || m.kind === "glide");
    const start = this.limits.start;
    this.strip.was = this.present;
    this.strip.ranges = this.over.ranges = this.ranges;
    this.strip.set({ song: { from: -this.level.begin, bpm: this.def.bpm }, looks: [], cameras: [], moves: [] }, { start, end: this.limits.end, turns, marks }, this.info);
    this.over.start = start;
    this.over.end = this.limits.end;
    this.drawRange();
    this.drawBar();
    this.dirty = true;
    if (this.mode === "idle") this.view.restart(this.beat);
  }

  levelWith(drafts) {
    return compileLevel(applyDrafts(this.def, drafts, this.onsets ?? []));
  }

  drawBar() {
    const d = this.active, [a, b] = this.section;
    const inside = d && a >= d.from - 1e-3 && b <= d.to + 1e-3;
    this.$("do='tap'").textContent = inside && d.taps.length ? "Tap it again" : "Tap this part";
    if (document.activeElement !== this.$("note")) this.$("note").value = d?.note ?? "";
    this.$("snap").value = d?.snap ?? this.snapping;
    const now = this.present.filter((t) => t >= a - 1e-3 && t <= b + 1e-3).length;
    this.$("about").textContent = d
      ? `Draft of ${partOf(this.def, d.from, d.to)}: ${count(turnsSent(d, this.onsets ?? [], this.spb).length)}.`
      : `Beats ${tidy(a)} to ${tidy(b)}: ${count(now)} now, no draft yet.`;
    this.$("do='send'").textContent = d ? `Send ${partOf(this.def, d.from, d.to)}` : "Send";
    this.$("do='send'").disabled = !d;
    this.$("do='drop'").disabled = !d;
    this.$("do='undo'").disabled = !this.history.length;
    const pickedHere = this.picked !== null;
    for (const name of ["earlier", "later", "remove"]) this.$(`do='${name}'`).disabled = !pickedHere;
  }

  /* The section */

  setSection(a, b) {
    const { start, last } = this.limits;
    a = Math.max(start, Math.min(last - 1, a));
    b = Math.max(a + 1, Math.min(last, b));
    this.section = [tidy(a), tidy(b)];
    this.noting = false;
    this.drawRange();
    this.drawBar();
  }

  drawRange() {
    const [a, b] = this.section;
    this.strip.section = this.over.section = this.section;
    for (const [name, v] of [["from", a], ["to", b]]) {
      if (document.activeElement !== this.$(name)) this.$(name).value = percent(this.def, v).toFixed(1);
    }
    this.strip.draw();
    this.over.beat = this.beat;
    this.over.draw();
  }

  edge({ edge, beat }) {
    if (this.mode !== "idle" || !this.ready) return;
    const [a, b] = this.section, v = quarter(beat);
    if (edge === 0) this.setSection(Math.min(v, b - 1), b);
    else this.setSection(a, Math.max(v, a + 1));
  }

  typed(edge) {
    const part = Number.parseFloat(this.$(edge ? "to" : "from").value);
    if (!this.ready || !Number.isFinite(part)) return this.drawRange();
    const beat = quarter(beatAt(this.def, part));
    const [a, b] = this.section;
    if (edge === 0) this.setSection(beat, Math.max(b, beat + 1));
    else this.setSection(Math.min(a, beat - 1), beat);
  }

  fromHere() { if (this.ready) this.setSection(quarter(this.beat), Math.max(this.section[1], quarter(this.beat) + 1)); }
  toHere() { if (this.ready) this.setSection(Math.min(this.section[0], quarter(this.beat) - 1), quarter(this.beat)); }

  /* Looking and single turns */

  scrub(beat, follow = true) {
    if (!this.ready || this.mode === "tap") return;
    if (this.mode === "play") this.stop();
    this.beat = Math.max(this.limits.start, Math.min(this.limits.end, beat));
    this.view.restart(this.beat);
    this.strip.setBeat(this.beat, follow);
    this.over.beat = this.beat;
    this.over.draw();
    this.dirty = true;
  }

  onStrip(name, a) {
    if (!this.ready || this.mode === "tap") return;
    if (name === "scrub") return this.scrub(a, false);
    if (name === "edge") return this.edge(a);
    if (name === "pick") {
      const draft = this.draftFor(a.b);
      this.picked = draft ? { draft, b: a.b } : null;
      this.dragged = false;
      if (draft) {
        this.strip.picked = a.item;
        this.scrub(a.b, false);
        this.drawBar();
      }
    }
    if (name === "move" && this.picked) {
      if (!this.dragged) this.remember();
      this.dragged = true;
      this.moveTo(a.beat);
    }
  }

  // Moves the picked turn, never past the ones beside it or out of its draft.
  moveTo(beat) {
    const { draft, b } = this.picked;
    const d = this.drafts.find((x) => x.from === draft.from) ?? draft;
    if (!d.turns.length) return;
    const i = d.turns.reduce((best, t, k) => (Math.abs(t - b) < Math.abs(d.turns[best] - b) ? k : best), 0);
    const low = Math.max(d.from, (d.turns[i - 1] ?? -Infinity) + LEAST);
    const high = Math.min(d.to, (d.turns[i + 1] ?? Infinity) - LEAST);
    if (low > high) return;
    d.turns[i] = tidy(Math.max(low, Math.min(high, beat)));
    this.picked = { draft: d, b: d.turns[i] };
    this.changed();
    this.pickAgain();
  }

  pickAgain() {
    if (!this.picked) return;
    const near = this.strip.items.filter((it) => it.kind === "turn")
      .reduce((best, it) => (!best || Math.abs(it.b - this.picked.b) < Math.abs(best.b - this.picked.b) ? it : best), null);
    this.strip.picked = near?.item ?? null;
    this.strip.draw();
  }

  nudge(by) {
    if (!this.picked || this.mode !== "idle") return;
    this.remember();
    this.moveTo(this.picked.b + by);
    this.scrub(this.picked.b, false);
  }

  earlier() { this.nudge(-0.125); }
  later() { this.nudge(0.125); }

  add() {
    if (!this.ready || this.mode !== "idle") return;
    const beat = tidy(this.beat);
    const before = JSON.stringify(this.drafts);
    const d = this.draftFor(beat);
    if (!d) return this.status("Move to a place inside the part first.");
    if (d.turns.some((t) => Math.abs(t - beat) < LEAST) || this.air.some(([a, b]) => beat > a && beat < b)) {
      this.drafts = JSON.parse(before);
      return this.status("A turn can't go there.");
    }
    this.history.push(before);
    d.turns = [...d.turns, beat].sort((a, b) => a - b);
    this.picked = { draft: d, b: beat };
    this.status("");
    this.changed();
    this.pickAgain();
  }

  remove() {
    if (!this.picked || this.mode !== "idle") return;
    this.remember();
    const { draft, b } = this.picked;
    const d = this.drafts.find((x) => x.from === draft.from) ?? draft;
    const i = d.turns.reduce((best, t, k) => (Math.abs(t - b) < Math.abs(d.turns[best] - b) ? k : best), 0);
    d.turns.splice(i, 1);
    this.picked = null;
    this.strip.picked = null;
    this.changed();
  }

  zoomIn() { this.strip.setZoom(this.strip.zoom * 1.4); }
  zoomOut() { this.strip.setZoom(this.strip.zoom / 1.4); }

  note(text) {
    if (!this.ready) return;
    if (!this.noting) this.remember();
    this.noting = true;
    const had = this.active;
    const d = had ?? this.grow();
    d.note = text;
    if (had) keep(this.def.id, this.drafts);
    else this.changed();
    this.$("do='undo'").disabled = false;
  }

  async setSnap(mode) {
    if (!this.ready) return;
    this.snapping = mode;
    if (mode === "melody") await this.findOnsets();
    const d = this.active;
    if (d) {
      this.remember();
      d.snap = this.snapping;
    }
    this.picked = null;
    this.changed();
  }

  // Where the song's notes begin, as beats of the level
  async findOnsets() {
    const song = this.view.song;
    if (this.onsets || !song) return;
    this.status("Finding the melody");
    const full = song.getChannelData(0), every = Math.max(1, Math.round(song.sampleRate / 22050));
    const samples = new Float32Array(Math.floor(full.length / every));
    for (let i = 0; i < samples.length; i++) samples[i] = full[i * every];
    const begin = this.level.begin;
    try {
      this.onsets = await new Promise((done, fail) => {
        const worker = new Worker(new URL("../editor/beat-worker.js", import.meta.url), { type: "module" });
        worker.onmessage = ({ data }) => {
          if (!data.result) return;
          worker.terminate();
          done(data.result.onsets.map((o) => (o.time + begin) / this.spb));
        };
        worker.onerror = (e) => { worker.terminate(); fail(e); };
        worker.postMessage({ samples, rate: song.sampleRate / every }, [samples.buffer]);
      });
      this.status("");
    } catch (err) {
      console.error(err);
      this.snapping = "off";
      this.status("The melody couldn't be found.");
    }
  }

  drop() {
    const d = this.active;
    if (!d || this.mode !== "idle") return;
    this.remember();
    this.drafts = this.drafts.filter((x) => x !== d);
    this.picked = null;
    this.changed();
    this.status("Draft dropped. Undo brings it back.");
  }

  async send() {
    const d = this.active;
    if (!d || this.mode !== "idle") return;
    const btn = this.$("do='send'");
    btn.disabled = true;
    this.status("Sending");
    try {
      await ask("POST", "/api/admin/levels?paths=1", {
        level: this.def.id, from_beat: d.from, to_beat: d.to,
        turns: turnsSent(d, this.onsets ?? [], this.spb),
        taps: [...new Set(d.taps.map(tidy))].sort((a, b) => a - b),
        note: d.note,
      });
      this.drafts = this.drafts.filter((x) => x !== d);
      this.history = [];
      this.picked = null;
      this.changed();
      this.status("Sent. It is in the list on the Paths page.");
    } catch (err) {
      btn.disabled = false;
      if (err.status === 401) {
        this.close();
        this.signedOut?.();
        return;
      }
      this.status(`${explain(err)} The draft is still on this device.`);
    }
  }

  /* Playing and tapping */

  // The player's sync for this level, or the usual one: the line runs this many seconds ahead of the song.
  get offset() {
    return (store.offsetFor?.(this.def.id) ?? store.settings.offset) / 1000;
  }

  setMode(mode) {
    this.mode = mode;
    this.root.classList.toggle("tapping", mode === "tap");
    this.$("do='play'").textContent = mode === "play" ? "Pause" : "Play from here";
    this.$("count").textContent = "";
  }

  begin(mode, from, until) {
    this.view.audio.unlock();
    this.setMode(mode);
    this.status("");
    this.from = from;
    this.until = until;
    this.clock = this.beat = from;
    this.clock *= this.spb;
    this.singing = false;
    this.last = performance.now();
    this.ticked = null;
    this.view.restart(from);
    this.strip.picked = this.picked = null;
  }

  play() {
    if (!this.ready) return;
    if (this.mode === "play") return this.stop();
    const from = this.beat >= this.limits.end - 1 ? this.limits.start : this.beat;
    this.begin("play", from, this.line.beats);
  }

  part() {
    if (!this.ready) return;
    const [a, b] = this.section;
    this.begin("play", Math.max(this.limits.start, a - 2), Math.min(this.line.beats, b + AFTER));
  }

  tap() {
    if (!this.ready) return;
    if (this.mode === "tap") return;
    this.stop();
    document.activeElement?.blur();
    this.remember();
    const [a, b] = this.section;
    const d = this.grow();
    this.was = { turns: [...d.turns], taps: [...d.taps], snap: d.snap };
    d.snap = "off"; // the line turns exactly where tapped
    clearPart(d, a, b, this.secs);
    this.taking = { draft: d, from: a, to: b, taps: 0 };
    this.changed(false);
    this.live(a);
    this.begin("tap", a - COUNT, Math.min(this.line.beats, b + AFTER));
    this.say("Tap at each turn. Space works too.");
    requestAnimationFrame(() => { this.view.fit(); this.dirty = true; });
  }

  // While tapping, the draft is only laid as far as the line has got.
  live(upto) {
    const { from, to } = this.taking;
    this.view.show(this.line, this.ranges, upto >= to ? Infinity : Math.max(from, upto));
  }

  tapped(when) {
    if (this.mode !== "tap") return;
    const { draft, from, to } = this.taking;
    // Up to the very moment of the tap
    const beat = (this.clock + Math.max(0, Math.min(0.05, (when - this.last) / 1000))) / this.spb;
    const at = tapBeat(beat, from, to, draft.turns, this.air);
    if (at === null) {
      if (beat >= from && beat <= to) this.say("The line is in the air there, or has just turned.");
      return;
    }
    draft.turns = [...draft.turns, at].sort((x, y) => x - y);
    draft.taps.push(Math.max(0, tidy(this.secs(beat))));
    this.taking.taps += 1;
    this.line = this.levelWith(this.drafts);
    this.view.line = this.line;
    this.say(count(this.taking.taps));
    this.view.restart(this.from);
    this.view.trail(this.from, Math.max(beat, at));
    this.view.world.snapCamera(this.view.spot(beat));
    this.drawnTo = beat;
    this.live(beat);
  }

  // Ends playing or tapping.
  stop() {
    const { mode } = this;
    if (mode === "idle" || !this.ready) return;
    this.view.stop();
    this.setMode("idle");
    this.say("");
    if (mode === "tap") {
      const { draft, from, to, taps } = this.taking;
      const reached = this.beat;
      this.taking = null;
      if (!taps) {
        this.drafts = JSON.parse(this.history.pop());
        this.status("No taps, so nothing changed.");
      } else {
        // Stopped early: what was there past this point stays.
        if (reached < to) {
          const after = (t) => t > reached + LEAST && t <= to + 1e-3;
          draft.turns = [...draft.turns, ...this.was.turns.filter(after)].sort((x, y) => x - y);
          draft.taps = [...draft.taps, ...this.was.taps.filter((t) => t > this.secs(reached) && t <= this.secs(to + 0.25))].sort((x, y) => x - y);
        }
        draft.snap = this.was.snap;
        this.status(`${count(taps)} tapped.`);
      }
      this.beat = Math.max(this.limits.start, from);
      this.changed();
      this.strip.scroll = from - 2;
    } else {
      this.view.restart(this.beat);
    }
    this.strip.setBeat(this.beat);
    requestAnimationFrame(() => { this.view.fit(); this.dirty = true; });
  }

  frame(now) {
    if (this.root.hidden || !this.ready) return;
    requestAnimationFrame(this.frame);
    const wall = Math.min(0.05, Math.max(0, (now - (this.drawn ?? now)) / 1000));
    this.drawn = now;
    if (this.mode === "idle") {
      if (!this.dirty) return;
      this.dirty = false;
      this.view.draw(this.beat);
      return;
    }
    const step = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const before = this.beat;
    this.clock += step;
    // Follows the song's clock, and starts the song once the line reaches it.
    const offset = this.offset;
    if (!this.singing) this.singing = this.view.play(this.clock / this.spb, offset);
    const heard = this.singing ? this.view.heard(offset) : null;
    if (heard !== null) {
      const drift = heard - this.clock;
      if (Math.abs(drift) > 0.25) this.clock = Math.max(this.clock, heard);
      else this.clock += Math.max(-0.004, Math.min(0.004, drift * 0.1));
    }
    this.beat = this.clock / this.spb;
    if (this.beat >= this.until) return void this.stop();
    this.view.trail(before, this.beat);
    if (this.mode === "tap") this.countIn();
    this.view.draw(this.beat, wall);
    this.strip.setBeat(this.beat);
    this.over.beat = this.beat;
    this.over.draw();
  }

  countIn() {
    const { from, to } = this.taking;
    const left = Math.ceil(from - this.beat);
    const text = this.beat < from && left <= COUNT ? String(left) : this.beat < from + 2 ? "Tap!" : this.beat > to ? "Done" : "";
    this.$("count").textContent = text;
    if (this.beat < from && left !== this.ticked) {
      this.ticked = left;
      this.view.audio.tone(left === 1 ? 1320 : 880, 0.09, 0.25);
    }
    // The draft grows with the line.
    if (this.beat >= from && this.beat - (this.drawnTo ?? 0) > 0.1) {
      this.drawnTo = this.beat;
      this.live(this.beat);
    }
    if (this.beat < from) this.drawnTo = from;
  }

  key(e) {
    if (this.root.hidden || !this.ready) return;
    const key = e.key.toLowerCase();
    if (this.mode === "tap") {
      if (key === " " || key === "enter" || key === "arrowright" || key === "arrowup") {
        e.preventDefault();
        if (!e.repeat) this.tapped(e.timeStamp);
      } else if (key === "escape") this.stop();
      return;
    }
    if (e.target.closest("input, textarea, select")) return;
    if ((e.ctrlKey || e.metaKey) && key === "z") {
      e.preventDefault();
      return this.undo();
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // A focused button takes its own Space and Enter.
    if ((key === " " || key === "enter") && e.target.closest("button")) return;
    if (key === " ") this.play();
    else if (key === "t") this.tap();
    else if (key === "a") this.add();
    else if (key === "delete" || key === "backspace") this.remove();
    else if (key === "arrowleft" || key === "arrowright") {
      const by = key === "arrowleft" ? -1 : 1;
      if (this.picked) this.nudge(by * 0.125);
      else this.scrub(this.beat + by * (e.shiftKey ? 4 : 1));
    } else if (key === "escape") {
      if (this.mode === "play") this.stop();
      else this.close();
    } else return;
    e.preventDefault();
  }
}
