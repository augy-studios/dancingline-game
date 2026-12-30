// The path tool's two strips: the whole level with the section on it, and a close timeline of turns.

import { Timeline } from "../editor/timeline.js";

const PINK = "#ff1f9c";
const GRAB = 16; // pixels a finger may miss a handle by

function handle(g, x, h, left) {
  g.fillStyle = PINK;
  g.fillRect(x - 1.5, 0, 3, h);
  g.beginPath();
  g.roundRect(left ? x - 11 : x, h - 22, 11, 20, 4);
  g.fill();
}

// Timeline, with a section whose ends can be dragged and only drafted turns to pick.
export class Strip extends Timeline {
  section = [0, 1];
  ranges = [];
  was = []; // the level's own turns, shown faint under the draft's

  drafted(beat) {
    return this.ranges.some(([a, b]) => beat >= a - 1e-3 && beat <= b + 1e-3);
  }

  edge(x) {
    const off = this.section.map((b) => Math.abs(this.x(b) - x));
    const i = off[0] <= off[1] ? 0 : 1;
    return off[i] <= GRAB ? i : null;
  }

  hit(e) {
    const it = super.hit(e);
    return it && it.kind === "turn" && this.drafted(it.b) ? it : null;
  }

  down(e) {
    // Handles are grabbed by their lower half, so turns above can still be picked beside them.
    const i = e.offsetY > this.canvas.clientHeight - 30 ? this.edge(e.offsetX) : null;
    if (i === null || this.touches.size) return super.down(e);
    this.canvas.setPointerCapture(e.pointerId);
    this.touches.set(e.pointerId, e.offsetX);
    this.held = { edge: i };
  }

  drag(e) {
    if (!this.touches.has(e.pointerId) || this.held?.edge === undefined) return super.drag(e);
    this.emit("edge", { edge: this.held.edge, beat: this.at(e.offsetX) });
  }

  draw() {
    super.draw();
    const { g, canvas } = this;
    const h = canvas.clientHeight;
    if (!this.data || !canvas.clientWidth) return;
    g.globalAlpha = 0.12;
    g.fillStyle = PINK;
    const [a, b] = this.section;
    g.fillRect(this.x(a), 0, (b - a) * this.zoom, h);
    g.globalAlpha = 0.9;
    for (const it of this.items) {
      if (it.kind !== "turn" || !this.drafted(it.b)) continue;
      const on = it.item === this.picked;
      g.fillStyle = on ? "#ffd23a" : PINK;
      g.fillRect(this.x(it.b) - (on ? 3 : 2), 34 - 8, on ? 6 : 4, 16);
    }
    g.globalAlpha = 0.4;
    g.fillStyle = getComputedStyle(canvas).getPropertyValue("--ink");
    for (const t of this.was) if (this.drafted(t)) g.fillRect(this.x(t) - 1, 64, 2, 10);
    g.globalAlpha = 1;
    handle(g, this.x(a), h, true);
    handle(g, this.x(b), h, false);
  }
}

// The whole level: drag the two handles for the section, or anywhere else to look there.
export class Overview {
  constructor(canvas, emit) {
    Object.assign(this, { canvas, emit, start: 0, end: 1, section: [0, 1], ranges: [], beat: 0 });
    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      const off = this.section.map((b) => Math.abs(this.x(b) - e.offsetX));
      const i = off[0] < off[1] || (off[0] === off[1] && e.offsetX < this.x(this.section[0])) ? 0 : 1;
      this.held = off[i] <= GRAB ? i : "look";
      this.move(e);
    });
    canvas.addEventListener("pointermove", (e) => { if (this.held !== undefined) this.move(e); });
    for (const name of ["pointerup", "pointercancel"]) canvas.addEventListener(name, () => { this.held = undefined; });
    new ResizeObserver(() => this.draw()).observe(canvas);
  }

  x(beat) { return 12 + ((beat - this.start) / (this.end - this.start)) * (this.canvas.clientWidth - 24); }
  at(x) { return this.start + ((x - 12) / (this.canvas.clientWidth - 24)) * (this.end - this.start); }

  move(e) {
    const beat = Math.max(this.start, Math.min(this.end, this.at(e.offsetX)));
    if (this.held === "look") this.emit("scrub", beat);
    else this.emit("edge", { edge: this.held, beat });
  }

  draw() {
    const { canvas } = this, g = canvas.getContext("2d");
    const dots = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w) return;
    canvas.width = Math.round(w * dots);
    canvas.height = Math.round(h * dots);
    g.setTransform(dots, 0, 0, dots, 0, 0);
    const css = getComputedStyle(canvas), ink = css.getPropertyValue("--ink");
    const bar = (a, b, y, high) => g.fillRect(this.x(a), y, Math.max(2, this.x(b) - this.x(a)), high);
    g.fillStyle = ink;
    g.globalAlpha = 0.18;
    bar(this.start, this.end, 16, 12);
    g.font = "10px Quicksand, sans-serif";
    g.textAlign = "center";
    for (let p = 0; p <= 100; p += w < 500 ? 20 : 10) {
      const x = this.x(this.start + ((this.end - this.start) * p) / 100);
      g.globalAlpha = 0.3;
      g.fillRect(x, 12, 1, 20);
      g.globalAlpha = 0.8;
      g.fillText(`${p}%`, x, h - 3);
    }
    g.fillStyle = PINK;
    g.globalAlpha = 0.3;
    bar(this.section[0], this.section[1], 6, 32);
    g.globalAlpha = 0.95;
    for (const [a, b] of this.ranges) bar(a, b, 18, 8);
    g.fillStyle = css.getPropertyValue("--error");
    g.fillRect(this.x(this.beat) - 1, 2, 2, 38);
    g.globalAlpha = 1;
    handle(g, this.x(this.section[0]), 40, true);
    handle(g, this.x(this.section[1]), 40, false);
  }
}
