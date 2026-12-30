// The build screen: one level open, its history, its tools, and everything that changes it.

import { sizeOf } from "../game/things.js";
import { icon } from "../icons.js";
import { difficultyOf } from "../game/points.js";
import { clean, LevelError, toDef, tryOut } from "../made/format.js";
import { along, around } from "./gizmo.js";
import { saveLevel, saveSong } from "./library.js";
import { panels, TABS } from "./panels.js";
import { btn, el } from "./parts.js";
import { suggestPath } from "./suggest.js";
import { openTapper } from "./tapper.js";
import { autoTaps } from "../made/taps.js";
import { addMark, addTurn, recordOver, remove, shift, snapped, toScore, toTrack } from "./path.js";
import { Timeline } from "./timeline.js";
import { carry, settle, setUses, tapRows } from "./uses.js";
import { View } from "./view.js";

const $ = (id) => document.getElementById(id);
const KEEP = 80; // steps of undo
const copyOf = (o) => JSON.parse(JSON.stringify(o));
const round = (n, step) => (step ? Math.round(n / step) * step : Math.round(n * 1000) / 1000);

export class Editor {
  constructor({ toast, onLeave, onShare }) {
    Object.assign(this, { toast, onLeave, onShare });
    this.view = new View($("stage"), (name, a, b) => this.heard(name, a, b));
    
    this.time = new Timeline($("time"), (name, a, b) => this.onTime(name, a, b));
    this.tab = "path";
    this.tool = "move";
    this.many = false;
    this.snap = true;
    this.step = 0.5; // beats
    this.playing = { on: false, snap: true, air: 1 };
    this.brush = null;
    this.clip = [];
    this.picks = new Set(); // beats of the picked taps
    this.airFor = null; // the air tap that new animations wait for
    this.rows = [];
    this.build();
    this.listen();
  }

  /* Opening and leaving */

  async open(entry, song) {
    this.entry = entry;
    this.info = song.info;
    this.songRow = song;
    this.data = clean(entry.data);
    this.score = toScore(this.data.track, this.data.dir, this.data.start);
    this.past = [JSON.stringify(this.data)];
    this.now = 0;
    this.item = null;
    this.ids = [];
    this.picks = new Set();
    this.airFor = null;
    this.brush = null;
    this.playing.on = false;
    await this.view.setSong(song.mp3);
    this.view.show();
    this.view.beat = this.data.start;
    this.view.free = false;
    this.view.world.eye = null;
    this.rebuild();
    this.time.scroll = this.data.start - 1;
    this.time.setBeat(this.data.start);
    this.setTab("path");
    this.setTool("move");
    this.drawPlay();
    this.said("");
  }

  async leave() {
    this.view.stop();
    await this.save();
    this.view.hide();
    this.onLeave();
  }

  /* Changing it */

  // `what` is "path", "things", "look" or "none"; changes with the same `tag` in a row undo as one.
  change(what, work, tag = null) {
    const before = this.past[this.now];
    try {
      work?.(this.data);
      if (what === "path") {
        const was = JSON.parse(before), moved = settle(was, this.score, this.data);
        this.data.track = toTrack(this.score);
        // A turn a jump took or gave back shifts the path, and the things along with it.
        if (moved) carry(was, this.data);
      }
      this.data.dir = this.score.dir;
      this.data = clean(this.data);
    } catch (err) {
      this.restore(before);
      if (!(err instanceof LevelError)) console.error(err);
      this.toast(err instanceof LevelError ? err.message : "That can't be done here");
      return false;
    }
    const text = JSON.stringify(this.data);
    if (text === before) return true;
    const soon = tag && tag === this.tag && performance.now() - this.tagged < 1500;
    if (!soon) {
      this.past.length = this.now + 1;
      this.past.push(text);
      if (this.past.length > KEEP) this.past.shift();
      this.now = this.past.length - 1;
    } else this.past[this.now] = text;
    this.tag = tag;
    this.tagged = performance.now();
    this.show(what);
    // The view adds which solid parts go with a piece.
    if (what === "things" && this.data.pieces) this.past[this.now] = JSON.stringify(this.data);
    this.saveSoon();
    return true;
  }

  // Keeps the same objects where it can, so what is selected stays selected.
  show(what) {
    if (what === "path" || what === "taps") this.rebuildSoon();
    else if (what === "things") this.view.sync(this.data);
    else if (what === "look") this.view.restyle(this.data);
    this.view.data = this.data;
    this.rows = tapRows(this.data, this.score, this.songRow.taps, this.info);
    this.time.picks = this.picks;
    this.time.set(this.data, this.score, this.info, this.rows);
    this.time.wrong = this.wrong ?? null;
    this.time.picked = this.found();
    this.time.draw();
    this.drawBar();
    this.panelLevel?.();
  }

  restore(text) {
    this.data = JSON.parse(text);
    this.score = toScore(this.data.track, this.data.dir, this.data.start);
    this.item = null;
    this.ids = this.ids.filter((id) => (typeof id === "string" ? this.data.pieces : this.data.things.some((t) => t.id === id)));
  }

  step_(by) {
    const to = this.now + by;
    if (to < 0 || to >= this.past.length || this.view.mode !== "edit") return;
    this.now = to;
    this.tag = null;
    this.restore(this.past[to]);
    this.rebuild();
    this.drawPanel();
    this.saveSoon();
  }

  undo() { this.step_(-1); }
  redo() { this.step_(1); }

  rebuildSoon() {
    // Built-in scenery takes longer to build, so it waits for a pause.
    if (this.data.base) clearTimeout(this.waiting);
    else if (this.waiting) return;
    this.waiting = setTimeout(() => {
      this.waiting = null;
      this.rebuild();
    }, this.data.base ? 250 : 16);
  }

  rebuild() {
    try {
      this.view.build(this.data);
      this.wrong = null;
    } catch (err) {
      console.error(err);
      this.toast("This part of the path can't be built");
    }
    this.show("none");
    this.select(this.ids, this.item, true);
    clearTimeout(this.checking);
    this.checking = setTimeout(() => this.check(), 700);
  }

  // Lets the line play the path by itself, and says where it can't get past.
  check() {
    if (this.view.mode !== "edit") return;
    this.wrong = null;
    let text = "";
    try {
      tryOut(this.data);
    } catch (err) {
      this.wrong = err.beat ?? null;
      text = err.beat != null ? `Beat ${Math.round(err.beat * 10) / 10}: ${err.message[0].toLowerCase()}${err.message.slice(1)}` : err.message;
    }
    this.problem = text;
    this.time.wrong = this.wrong;
    this.time.draw();
    this.said(text);
  }

  said(text) {
    $("edSaved").textContent = text || this.savedText || "";
    $("edSaved").classList.toggle("wrong", Boolean(text));
  }

  saveSoon() {
    clearTimeout(this.saving);
    this.saving = setTimeout(() => this.save(), 600);
  }

  async save() {
    clearTimeout(this.saving);
    if (!this.entry || this.entry.look) return;
    this.entry.data = copyOf(this.data);
    try {
      await saveLevel(this.entry);
      this.savedText = "Saved on this device";
    } catch (err) {
      console.error(err);
      this.savedText = "Couldn't save: this browser's storage is full or blocked";
    }
    if (!this.problem) this.said("");
  }

  /* Selecting */

  select(ids = [], item = null, keep = false) {
    this.ids = ids;
    this.item = item;
    if (!keep) this.picks.clear();
    this.view.select(ids, item && item.b !== undefined ? item.b : null);
    this.time.picked = this.found();
    this.time.draw();
  }

  // The selected turn, mark, look, camera or move
  found() {
    return this.item;
  }

  // What is picked: things the player added, and scenery pieces in the same shape
  get things() {
    return this.ids.map((id) => this.view.find(id)).filter(Boolean);
  }

  // Only the things the player added
  get added() {
    return this.data.things.filter((t) => this.ids.includes(t.id));
  }

  // Writes a scenery piece's new shape into the list of changes.
  keep(piece, list = this.data.pieces) {
    const change = {
      key: piece.id, at: piece.at.map((n, i) => round(n - piece.home[i], 0)), turn: piece.turn, size: piece.size,
      colour: piece.colour, ...(piece.gone && { gone: true }),
    };
    const i = list.findIndex((c) => c.key === piece.id);
    if (i < 0) list.push(change);
    else list[i] = change;
  }

  // Runs `work` on everything picked.
  edit(work, tag = null) {
    const pieces = this.things.filter((t) => t.piece);
    return this.change("things", (d) => {
      for (const t of d.things) if (this.ids.includes(t.id)) work(t);
      for (const t of pieces) {
        work(t);
        this.keep(t, d.pieces);
      }
    }, tag);
  }

  // Adds moves for what is picked. A scenery piece that moves is listed as changed.
  animate(rows) {
    const pieces = this.things.filter((t) => t.piece);
    return this.change("things", (d) => {
      for (const t of pieces) this.keep(t, d.pieces);
      d.moves.push(...rows);
    });
  }

  // Back to how the level had them: the picked pieces, or all of them
  putBack(all = false) {
    if (all) this.select(this.ids.filter((id) => typeof id !== "string"));
    this.change("things", (d) => { d.pieces = all ? [] : d.pieces.filter((c) => !this.ids.includes(c.key)); });
    this.drawPanel();
  }

  get beat() {
    return snapped(this.view.beat, this.step);
  }

  add(kind) {
    const extra = { jump: { air: 1, dy: 0, high: null }, flip: { air: 1 }, drop: { down: 0.6 }, glide: { air: 1, down: 2 } }[kind] ?? {};
    const item = kind === "turn" ? addTurn(this.score, this.beat) : addMark(this.score, { kind, b: this.beat, ...extra });
    if (!item) return this.toast("There is already one here");
    this.item = item;
    if (this.change("path")) this.drawPanel();
  }

  /* The taps of the tap map */

  get picked() {
    return this.rows.filter((r) => this.picks.has(r.beat));
  }

  pickTap(beat, more = false) {
    const picks = new Set(this.many || more ? this.picks : []);
    if (picks.has(beat) && (this.many || more)) picks.delete(beat);
    else picks.add(beat);
    this.pickTaps([...picks], beat);
  }

  pickTaps(beats, at = null) {
    if (at !== null) {
      this.view.setBeat(at);
      this.time.setBeat(this.view.beat, false);
    }
    this.picks.clear();
    for (const b of beats) this.picks.add(b);
    this.select([], null, true);
    this.setTab("path");
  }

  // The taps between two beats
  pickStretch(from, to) {
    const [a, b] = [Math.min(from, to) - 0.01, Math.max(from, to) + 0.01];
    this.pickTaps(this.rows.filter((r) => r.beat >= a && r.beat <= b).map((r) => r.beat));
  }

  // "turn", "air" or "off", for everything picked
  setUse(use) {
    const { data, refused } = setUses(this.data, this.info, this.songRow.taps, [...this.picks], use);
    if (data !== this.data) {
      this.change("taps", () => {
        this.data = data;
        this.score = toScore(data.track, data.dir, data.start);
        this.item = null;
      });
    }
    if (refused.length) this.toast(refused.length > 1 ? `${refused.length} taps stayed as they were. ${refused[0].why}` : refused[0].why);
    this.drawPanel();
  }

  // Which ready-made effects an air tap sets off
  setFx(id, fx) {
    this.change("taps", (d) => { d.air.find((a) => a.id === id).fx = fx; });
    this.drawPanel();
  }

  animateFor(id) {
    this.airFor = id;
    this.picks.clear();
    this.setTab("moves");
    this.time.draw();
  }

  // Everything that is selected
  drop() {
    if (this.picks.size && !this.ids.length && !this.item) return this.setUse("off");
    if (this.ids.length) {
      const gone = this.ids, pieces = this.things.filter((t) => t.piece);
      this.ids = [];
      this.change("things", (d) => {
        d.things = d.things.filter((t) => !gone.includes(t.id));
        for (const t of pieces) this.keep({ ...t, gone: true }, d.pieces);
      });
    } else if (this.item) {
      const it = this.item;
      this.item = null;
      if (it.b !== undefined) {
        remove(this.score, it);
        this.change("path");
      } else {
        const at = JSON.stringify(it);
        for (const key of ["looks", "cameras", "moves"]) {
          const i = this.data[key].findIndex((o) => JSON.stringify(o) === at);
          if (i < 0) continue;
          if (key !== "moves" && i === 0) return this.toast("The first one stays: every level needs a start");
          this.change(key === "moves" ? "things" : "look", (d) => d[key].splice(i, 1));
          break;
        }
      }
    }
    this.select(this.ids, this.item);
    this.drawPanel();
  }

  nextId() {
    return this.data.things.reduce((most, t) => Math.max(most, t.id), 0) + 1;
  }

  put(kind, at) {
    const thing = { id: this.nextId(), kind, at, turn: [0, this.brushTurn ?? 0, 0], size: [1, 1, 1], colour: null };
    if (this.change("things", (d) => d.things.push(thing))) this.select([thing.id]);
    this.drawPanel();
  }

  copy() {
    if (!this.added.length) return void (this.ids.length && this.toast("Scenery pieces can't be copied"));
    this.clip = copyOf(this.added);
    this.toast(this.clip.length > 1 ? `Copied ${this.clip.length} things` : "Copied");
  }

  // Beside the ones it came from, with their moves
  paste(things = this.clip) {
    if (!things.length) return;
    let id = this.nextId();
    const names = new Map(things.map((t) => [t.id, id++]));
    const twins = copyOf(things).map((t) => ({ ...t, id: names.get(t.id), at: [t.at[0] + 2, t.at[1], t.at[2] + 2] }));
    const moves = this.data.moves.filter((m) => m.who.some((w) => names.has(w)))
      .map((m) => ({ ...copyOf(m), who: m.who.filter((w) => names.has(w)).map((w) => names.get(w)) }));
    if (this.change("things", (d) => { d.things.push(...twins); d.moves.push(...moves); })) this.select(twins.map((t) => t.id));
    this.drawPanel();
  }

  focus() {
    const p = this.view.spot(this.view.beat);
    this.view.setFree(true);
    this.view.goTo(this.view.middle() ?? [p.x, p.y, p.z]);
    this.drawTools();
  }

  /* The path */

  suggested(path) {
    this.score = toScore(path.track, 0);
    this.item = null;
    this.change("path", (d) => {
      delete d.parked;
      Object.assign(d, { start: 0, speed: path.speed, width: path.width, seed: path.seed });
      d.song.bpm = path.bpm;
      d.song.from = path.from;
      d.song.length = this.info.duration;
    });
    this.drawPanel();
  }

  /* The song's tap map */

  async tapMap(auto = false) {
    const row = this.songRow;
    this.view.stop();
    let made = auto ? { taps: autoTaps(this.info), source: "auto" } : null;
    try {
      made ??= await openTapper({ mp3: row.mp3, info: this.info, def: toDef(this.data), taps: row.taps, source: row.tapSource });
      if (!made?.taps.length) return auto && this.toast("No clear notes were found in this song");
      Object.assign(row, { taps: made.taps, tapSource: made.source });
      // While only looking, nothing is kept.
      if (!this.entry.look) await saveSong(row);
    } catch (err) {
      console.error(err);
      return this.toast(err.message || "The tap map couldn't be saved");
    }
    this.drawPanel();
    this.toast(auto ? "An automatic tap map is only a guess. Listen to it" : "Tap map saved");
  }

  pathFromTaps() {
    const { from } = this.data.song;
    try {
      this.suggested(suggestPath(this.info, { difficulty: difficultyOf(toDef(this.data)), from, to: from + (this.score.end * 60) / this.data.song.bpm, taps: this.songRow.taps }));
      this.toast("The path now turns on your taps");
    } catch (err) {
      this.toast(err.message ?? "Couldn't make a path for this part");
    }
  }

  record() {
    this.select();
    const left = (this.info.duration - this.data.song.from) / this.view.level.spb - 2;
    this.view.record({ air: this.playing.air, thick: this.data.thick ?? 1, until: Math.max(this.view.level.beats, left) });
  }

  recorded(made) {
    const step = this.playing.snap ? this.step || 0.25 : 0;
    const at = (b) => Math.max(made.from, snapped(b, step));
    const count = made.turns.length + made.marks.length;
    if (!count || made.to - made.from < 0.5) return;
    recordOver(this.score, made.from, made.to, { turns: made.turns.map(at), marks: made.marks.map((m) => ({ ...m, b: at(m.b) })) });
    const outside = (p) => p.b < made.from || p.b > made.to;
    if (this.change("path", (d) => { if (d.parked) d.parked = d.parked.filter(outside); })) this.toast(`${made.turns.length} turns laid down`);
    this.drawPanel();
  }

  endHere() {
    const end = Math.max(8, this.beat);
    this.score.turns = this.score.turns.filter((t) => t.b < end - 1);
    this.score.marks = this.score.marks.filter((m) => m.b < end - 1);
    this.score.end = end;
    this.item = null;
    this.change("path", (d) => { if (d.parked) d.parked = d.parked.filter((p) => p.b < end - 1); });
    this.drawPanel();
  }

  /* What the view and the timeline say */

  heard(name, a, b) {
    if (name === "beat") this.time.setBeat(a);
    if (name === "mode") {
      this.lift?.();
      document.querySelector(".ed").classList.toggle("busy", a !== "edit");
      this.drawPlay();
      this.drawPads(a);
      requestAnimationFrame(() => this.view.fit());
      if (a === "edit") {
        this.time.setBeat(this.view.beat);
        if (b) this.recorded(b);
        this.check();
      }
    }
    if (name === "dead" || name === "complete") {
      const text = name === "dead" ? `Fell at beat ${Math.round(a.beat * 10) / 10}` : `Finished with ${a.score.gems} gems and ${a.score.crowns} crowns`;
      this.toast(text);
      clearTimeout(this.ending);
      this.ending = setTimeout(() => { if (this.view.mode === "play") this.view.stop(); }, name === "dead" ? 1100 : 3200);
    }
  }

  onTime(name, a, b) {
    if (this.view.mode !== "edit") {
      if (name === "scrub") this.view.stop();
      else return;
    }
    if (name === "scrub") {
      const b = this.snap ? snapped(a, this.step) : a;
      this.view.setBeat(b);
      this.time.setBeat(this.view.beat, false);
      if (this.view.free) {
        const p = this.view.spot(this.view.beat);
        this.view.goTo([p.x, p.y, p.z]);
      }
      this.panelBeat?.(this.view.beat);
    }
    if (name === "stretch") return this.pickStretch(a.from, a.to);
    if (name === "pick" && a.kind === "tap") return this.pickTap(a.b, b);
    if (name === "pick") {
      const { kind, item, b } = a;
      this.view.setBeat(b);
      this.time.setBeat(this.view.beat, false);
      this.select(kind === "move" ? item.who : [], item);
      this.setTab(kind === "look" ? "look" : kind === "camera" ? "camera" : kind === "move" ? "moves" : "path");
    }
    if (name === "move") {
      const { kind, item } = a.it;
      const b = this.snap ? snapped(a.beat, this.step) : a.beat;
      if (kind === "look" || kind === "camera" || kind === "move") {
        if ((kind === "look" && item === this.data.looks[0]) || (kind === "camera" && item === this.data.cameras[0])) return;
        this.setOn(item, "beat", Math.max(kind === "move" ? -16 : 0.1, b), "slide");
        a.it.item = this.item;
      } else {
        shift(this.score, item, b);
        this.view.at = item.b;
        this.change("path", null, "slide");
      }
    }
    if (name === "moved") this.drawPanel();
  }

  // Changes a field of a look, camera point or move, which may put them in another order.
  setOn(item, key, value, tag = key) {
    const kind = ["looks", "cameras", "moves"].find((k) => this.data[k].includes(item));
    if (!kind) return;
    item[key] = value;
    const text = JSON.stringify(item);
    this.change(kind === "moves" ? "things" : "look", null, `${kind}-${tag}`);
    this.item = this.data[kind].find((o) => JSON.stringify(o) === text) ?? this.data[kind].find((o) => o.beat === item.beat) ?? null;
    this.time.picked = this.item;
    this.time.draw();
  }

  /* Screen parts */

  build() {
    $("leaveBtn").onclick = () => this.leave();
    $("undoBtn").onclick = () => this.undo();
    $("redoBtn").onclick = () => this.redo();
    $("shareBtn").onclick = () => { this.view.stop(); this.save(); this.onShare(this); };
    $("tabs").append(...TABS.map(([id, text]) => {
      const b = el("button", { type: "button", className: "mode-btn", textContent: text, onclick: () => this.setTab(id) });
      b.dataset.tab = id;
      return b;
    }));
  }

  round(name, ico, title, onclick, press) {
    const b = el("button", { type: "button", className: "icon-btn", title, onclick, innerHTML: icon(ico) });
    b.setAttribute("aria-label", title);
    b.dataset.tool = name;
    if (press !== undefined) b.setAttribute("aria-pressed", String(press));
    return b;
  }

  setTool(tool) {
    this.tool = tool;
    this.view.tool = tool === "delete" ? "none" : tool;
    if (tool !== "delete") this.view.gizmo.setWay(tool);
    this.view.dirty = true;
    this.drawTools();
  }

  drawTools() {
    const t = (id, ico, title) => this.round(id, ico, title, () => { this.brush = null; this.setTool(id); this.drawPanel(); }, this.tool === id && !this.brush);
    $("tools").replaceChildren(
      t("move", "move", "Move (W)"), t("turn", "turn", "Turn (E)"), t("size", "size", "Size (R)"), t("delete", "trash", "Delete by tapping (X)"),
      this.round("many", "many", "Pick several (Shift)", () => { this.many = !this.many; this.drawTools(); }, this.many),
      this.round("snap", "magnet", "Snap to steps (N)", () => { this.snap = !this.snap; this.drawTools(); }, this.snap),
    );
    $("eyes").replaceChildren(
      this.round("eye", "camera", "See it as the player does (V)", () => { this.view.setFree(!this.view.free); this.drawTools(); }, !this.view.free),
      this.round("focus", "target", "Go to what is selected (F)", () => this.focus()),
      this.round("in", "zoomin", "Closer", () => this.closer(0.8)),
      this.round("out", "zoomout", "Further away", () => this.closer(1.25)),
    );
  }

  closer(k) {
    if (!this.view.free) this.view.setFree(true);
    this.view.zoom(k);
    this.drawTools();
  }

  setTab(tab) {
    this.tab = tab;
    if (tab !== "things") this.brush = null;
    for (const b of $("tabs").children) {
      b.classList.toggle("active", b.dataset.tab === tab);
      b.setAttribute("aria-pressed", String(b.dataset.tab === tab));
    }
    this.drawPanel();
    $("panel").scrollTop = 0;
    this.drawTools();
  }

  drawPanel() {
    this.panelBeat = this.panelThings = this.panelLevel = null;
    const top = $("panel").scrollTop;
    $("panel").replaceChildren(...panels[this.tab](this).filter(Boolean));
    $("panel").scrollTop = top;
  }

  drawBar() {
    $("edName").textContent = this.data.name;
    $("undoBtn").disabled = this.now === 0;
    $("redoBtn").disabled = this.now >= this.past.length - 1;
  }

  drawPlay() {
    const busy = this.view.mode !== "edit";
    const b = (ico, title, work) => this.round(ico, ico, title, work);
    $("playBar").replaceChildren(
      b("start", "Go to the start (Home)", () => this.onTime("scrub", 0)),
      busy ? b("stop", "Stop (Esc)", () => this.view.stop()) : b("play", "Play from here (Enter)", () => this.play()),
      b("notes", "Listen from here (Space)", () => (busy ? this.view.stop() : this.view.listen())),
      b("zoomout", "Show more of the song", () => this.time.setZoom(this.time.zoom / 1.5)),
      b("zoomin", "Show less of the song", () => this.time.setZoom(this.time.zoom * 1.5)),
      b("restart", "Play from the start", () => this.play(this.data.start)),
    );
  }

  play(beat = this.view.beat) {
    clearTimeout(this.ending);
    this.view.play(beat);
    $("stage").focus({ preventScroll: true });
  }

  // The buttons shown while making the path by playing
  drawPads(mode) {
    const box = $("pads"), v = this.view;
    box.hidden = mode !== "record";
    $("hint").classList.toggle("on", mode === "play" && this.view.game.state === "ready");
    $("hint").textContent = "Tap to start, then tap to turn";
    if (mode !== "record") return;
    const pad = (text, work) => {
      const b = btn(text, null);
      b.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); work(); });
      b.addEventListener("click", (e) => { if (e.detail === 0) work(); });
      return b;
    };
    box.replaceChildren(
      pad("Turn", () => v.tap()), pad("Jump", () => v.recorder.jump()), pad("Flip under", () => v.recorder.jump(true)),
      pad("Gem", () => v.recorder.drop("gem")), pad("Crown", () => v.recorder.drop("crown")), pad("Stop", () => v.stop()),
    );
    this.toast("Tap anywhere to turn");
  }

  /* Pointer and keys on the 3D view */

  listen() {
    const stage = $("stage"), v = this.view, fingers = new Map();
    let hold = null, pinch = null;
    const pair = () => {
      const [a, b] = [...fingers.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, gap: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
    };
    stage.addEventListener("contextmenu", (e) => e.preventDefault());
    stage.addEventListener("pointerdown", (e) => {
      if (v.mode === "play" || v.mode === "record") {
        if (e.button) return;
        v.tap(e.timeStamp);
        $("hint").classList.remove("on");
        return;
      }
      if (v.mode === "listen") return void v.stop();
      stage.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) {
        this.letGo(hold);
        hold = null;
        pinch = pair();
        return;
      }
      const grip = e.button === 0 && this.ids.length && this.tool !== "delete" ? v.gizmo.hit(v.aim(e.clientX, e.clientY)) : null;
      hold = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false, pan: e.button > 0 && e.button !== 2 || e.altKey, right: e.button === 2, shift: e.shiftKey };
      if (grip) this.grab(hold, grip.axis, e);
    });
    stage.addEventListener("pointermove", (e) => {
      if (!fingers.has(e.pointerId)) {
        if (v.mode === "edit" && this.ids.length && e.pointerType === "mouse") {
          v.gizmo.light(v.gizmo.hit(v.aim(e.clientX, e.clientY))?.axis ?? null);
          v.dirty = true;
        }
        return;
      }
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && fingers.size === 2) {
        const now = pair();
        this.goFree();
        v.pan(-(now.x - pinch.x), now.y - pinch.y);
        v.zoom(pinch.gap / now.gap);
        pinch = now;
        return;
      }
      if (!hold) return;
      if (hold.axis !== undefined) return this.pull(hold, e);
      if (!hold.moved && Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 6) return;
      hold.moved = true;
      this.goFree();
      const dx = e.clientX - hold.lastX, dy = e.clientY - hold.lastY;
      if (hold.pan || hold.shift) v.pan(-dx, dy);
      else v.orbit(dx, dy);
      hold.lastX = e.clientX;
      hold.lastY = e.clientY;
    });
    const end = (e) => {
      fingers.delete(e.pointerId);
      if (fingers.size < 2) pinch = null;
      const h = hold;
      hold = null;
      if (!h || e.type === "pointercancel") return this.letGo(h);
      if (h.axis !== undefined) this.letGo(h);
      else if (!h.moved && !h.right) this.tapped(e, h.shift);
    };
    stage.addEventListener("pointerup", end);
    stage.addEventListener("pointercancel", end);
    stage.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (v.mode !== "edit") return;
      this.goFree();
      v.zoom(Math.exp(e.deltaY * 0.0011));
    }, { passive: false });
    new ResizeObserver(() => { if (v.on) v.fit(); }).observe(stage.parentElement);
    document.addEventListener("keydown", (e) => this.key(e));
    document.addEventListener("visibilitychange", () => { if (document.hidden && v.on) { v.stop(); this.save(); } });
  }

  goFree() {
    if (this.view.free) return;
    this.view.setFree(true);
    this.drawTools();
  }

  tapped(e, more) {
    const v = this.view;
    const found = v.thingAt(e.clientX, e.clientY);
    if (this.brush) {
      // On top of what is there, or on the ground
      const { ground, water } = this.data;
      const flat = this.brushHeight ?? ground ?? water ?? v.spot(v.beat).y;
      const at = this.brushHeight == null && found ? [...(found.point.toArray?.() ?? found.point)] : v.floorAt(e.clientX, e.clientY, flat);
      if (at) this.put(this.brush, at.map((n, i) => (i === 1 ? round(n, 0) : round(n, this.snap ? 0.5 : 0))));
      return;
    }
    if (found && this.tool === "delete") {
      this.ids = [found.id];
      return this.drop();
    }
    if (found) {
      const has = this.ids.includes(found.id);
      const ids = this.many || more ? (has ? this.ids.filter((id) => id !== found.id) : [...this.ids, found.id]) : [found.id];
      this.select(ids);
      if (this.tab !== "moves") this.setTab("things");
      else this.drawPanel();
      return;
    }
    const beat = v.beatAt(e.clientX, e.clientY);
    if (beat === null) {
      this.select();
      return this.drawPanel();
    }
    const near = [...this.score.turns, ...this.score.marks].map((item) => ({ item, off: Math.abs(item.b - beat) * v.level.upb }))
      .filter((o) => o.off < 1.3).sort((a, b) => a.off - b.off)[0]?.item ?? null;
    if (near && this.tool === "delete") {
      this.item = near;
      this.ids = [];
      return this.drop();
    }
    v.beat = near ? near.b : this.snap ? snapped(beat, this.step) : beat;
    v.dirty = true;
    this.time.setBeat(v.beat);
    this.select([], near);
    this.setTab("path");
  }

  grab(hold, axis, e) {
    const v = this.view, at = v.middle();
    hold.axis = axis;
    hold.at = at;
    hold.was = copyOf(this.things);
    if (!at) return;
    hold.scale = v.gizmo.group.scale.x;
    hold.from = this.tool === "turn" ? around(v.ray.ray, at, axis) : axis < 0 ? 0 : along(v.ray.ray, at, axis);
    hold.y0 = e.clientY;
    v.gizmo.light(axis);
  }

  // Drags a handle: every picked thing follows.
  pull(hold, e) {
    const v = this.view, { axis, at, was } = hold;
    v.aim(e.clientX, e.clientY);
    const lone = was.length === 1;
    for (const w of was) {
      const t = w.piece ? copyOf(w) : this.data.things.find((o) => o.id === w.id);
      if (this.tool === "move") {
        let d = along(v.ray.ray, at, axis) - hold.from;
        if (this.snap) d = lone ? round(w.at[axis] + d, 0.5) - w.at[axis] : round(d, 0.5);
        t.at[axis] = round(w.at[axis] + d, 0);
      } else if (this.tool === "turn") {
        const now = around(v.ray.ray, at, axis);
        if (now === null || hold.from === null) return;
        let d = ((((now - hold.from) % 360) + 540) % 360) - 180;
        if (this.snap) d = round(d, 15);
        t.turn[axis] = round(w.turn[axis] + d, 0);
        if (!lone && axis === 1) {
          const r = (d * Math.PI) / 180, x = w.at[0] - at[0], z = w.at[2] - at[2];
          t.at[0] = round(at[0] + x * Math.cos(r) + z * Math.sin(r), 0);
          t.at[2] = round(at[2] - x * Math.sin(r) + z * Math.cos(r), 0);
        }
      } else {
        const k = axis < 0 ? Math.exp((hold.y0 - e.clientY) / 130) : Math.max(0.05, 1 + (along(v.ray.ray, at, axis) - hold.from) / hold.scale);
        for (const i of axis < 0 ? [0, 1, 2] : [axis]) t.size[i] = Math.max(0.05, Math.min(40, round(w.size[i] * k, this.snap ? 0.1 : 0)));
      }
      if (w.piece) this.keep(t);
      else v.world.made?.place?.(t.id, t);
    }
    if (was.some((w) => w.piece)) v.world.dressing?.set(this.data.pieces, this.data.moves);
    hold.moved = true;
    v.dirty = true;
    this.panelThings?.();
  }

  letGo(hold) {
    if (hold?.axis === undefined) return;
    this.view.gizmo.light(null);
    if (hold.moved) this.change("things");
    this.drawPanel();
  }

  key(e) {
    if (!this.view.on || document.body.classList.contains("modal-open")) return;
    const typing = e.target.closest?.("input:not([type=range]):not([type=checkbox]), select, textarea");
    const v = this.view, key = e.key.toLowerCase(), held = e.ctrlKey || e.metaKey;
    if (v.mode === "record" || v.mode === "play") {
      if (key === "escape") v.stop();
      else if (e.repeat || held) return;
      else if (key === " " || key === "enter" || key === "arrowright") { v.tap(e.timeStamp); $("hint").classList.remove("on"); }
      else if (v.mode === "record" && (key === "j" || key === "arrowup")) v.recorder.jump();
      else if (v.mode === "record" && (key === "u" || key === "arrowdown")) v.recorder.jump(true);
      else if (v.mode === "record" && key === "g") v.recorder.drop("gem");
      else if (v.mode === "record" && key === "c") v.recorder.drop("crown");
      else return;
      return e.preventDefault();
    }
    if (typing) return;
    const go = {
      z: held && (() => (e.shiftKey ? this.redo() : this.undo())), y: held && (() => this.redo()),
      c: held && (() => this.copy()), v: held ? () => this.paste() : () => { v.setFree(!v.free); this.drawTools(); },
      d: held && (() => this.paste(this.added)), a: held && (() => { this.select(this.data.things.map((t) => t.id)); this.setTab("things"); }),
      w: () => this.setTool("move"), e: () => this.setTool("turn"), r: !held && (() => this.setTool("size")), x: () => this.setTool("delete"),
      n: () => { this.snap = !this.snap; this.drawTools(); }, f: !held && (() => this.focus()),
      delete: () => this.drop(), backspace: () => this.drop(), home: () => this.onTime("scrub", 0),
      escape: () => { this.brush = null; v.stop(); this.select(); this.drawPanel(); this.drawTools(); },
      " ": () => (v.mode === "edit" ? v.listen() : v.stop()), enter: () => this.play(),
      arrowleft: () => this.onTime("scrub", v.beat - (this.step || 0.25)), arrowright: () => this.onTime("scrub", v.beat + (this.step || 0.25)),
    }[key];
    // A focused button keeps its own Space and Enter.
    if (!go || ((key === " " || key === "enter") && e.target.closest?.("button, a"))) return;
    e.preventDefault();
    go();
  }

  // Foot of a thing down on the ground, or level with the path
  settle() {
    // Only things the player added
    const flat = this.data.ground ?? this.data.water ?? 0;
    this.change("things", (d) => {
      for (const t of d.things) if (this.ids.includes(t.id)) t.at[1] = flat - (sizeOf(t.kind)?.min[1] ?? 0) * t.size[1];
    });
    this.drawPanel();
  }
}

