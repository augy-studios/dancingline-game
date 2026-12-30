// The strip along the bottom: the song's shape, its beats, and everything placed on them.

const ROW = 18;
const TOP = 16; // room for the beat numbers
const COLOURS = { turn: "", gem: "#e2c400", crown: "#e08a00", jump: "#2f9e6a", flip: "#8a5cf0", drop: "#4c8bd0", glide: "#4c8bd0", look: "#d8569a", camera: "#4c8bd0", move: "#6f7d76" };
const LETTERS = { gem: "◆", crown: "♛", jump: "⤒", flip: "⇅", drop: "↧", glide: "⇘", look: "●", camera: "■", move: "▬" };
const NEAR = 11; // pixels a finger may be off
const TAPS = 14; // more room for the top row when it holds taps
const TAP_COLOUR = { turn: "", air: "#c06bff", off: "#8d9994" };

export class Timeline {
  constructor(canvas, emit) {
    Object.assign(this, { canvas, emit, zoom: 26, scroll: 0, beat: 0, items: [], picked: null, picks: new Set(), extra: 0, wrong: null, info: null });
    this.g = canvas.getContext("2d");
    this.touches = new Map();
    canvas.addEventListener("pointerdown", (e) => this.down(e));
    canvas.addEventListener("pointermove", (e) => this.drag(e));
    for (const name of ["pointerup", "pointercancel"]) canvas.addEventListener(name, (e) => this.up(e));
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (e.ctrlKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) this.setZoom(this.zoom * Math.exp(-e.deltaY * 0.0022), e.offsetX);
      else this.scrollBy(e.deltaX);
    }, { passive: false });
    new ResizeObserver(() => this.draw()).observe(canvas);
  }

  // `data` is the level, `score` its path, `info` what is known about the song.
  set(data, score, info, taps = []) {
    if (info !== this.info) this.loudest = info?.peaks?.reduce((a, b) => Math.max(a, b), 0.05) ?? 1;
    Object.assign(this, { data, score, info });
    this.extra = taps.length ? TAPS : 0;
    this.canvas.classList.toggle("taps", taps.length > 0);
    this.items = [
      ...taps.map((r) => ({ kind: "tap", b: r.beat, item: r, row: 0 })),
      ...score.turns.map((t) => ({ kind: "turn", b: t.b, item: t, row: 1 })),
      ...score.marks.map((m) => ({ kind: m.kind, b: m.b, item: m, row: 2 })),
      ...data.looks.map((l) => ({ kind: "look", b: l.beat, item: l, row: 3 })),
      ...data.cameras.map((c) => ({ kind: "camera", b: c.beat, item: c, row: 3 })),
      ...data.moves.map((m) => ({ kind: "move", b: m.beat, item: m, row: 4, long: m.over })),
    ];
    this.draw();
  }

  get wide() { return this.canvas.clientWidth; }
  x(beat) { return (beat - this.scroll) * this.zoom; }
  at(x) { return x / this.zoom + this.scroll; }

  scrollBy(px) {
    this.scroll = Math.max(this.score.start - 2, Math.min(this.score.end + 2 - Math.min(this.score.end, (this.wide * 0.5) / this.zoom), this.scroll + px / this.zoom));
    this.draw();
  }

  setZoom(zoom, x = this.wide / 2) {
    const beat = this.at(x);
    this.zoom = Math.max(1.5, Math.min(160, zoom));
    this.scroll = beat - x / this.zoom;
    this.scrollBy(0);
  }

  setBeat(beat, follow = true) {
    this.beat = beat;
    const x = this.x(beat);
    if (follow && (x < 20 || x > this.wide * 0.8)) this.scroll = beat - (this.wide * 0.25) / this.zoom;
    this.draw();
  }

  // The middle of a row
  middle(row) { return TOP + (row ? this.extra + ROW * (row + 0.5) : (ROW + this.extra) / 2); }

  hit(e) {
    const row = e.offsetY >= TOP && e.offsetY < TOP + ROW + this.extra ? 0 : Math.floor((e.offsetY - TOP - this.extra) / ROW);
    let best = null;
    for (const it of this.items) {
      if (it.row !== row) continue;
      const x = this.x(it.b), off = it.long && e.offsetX >= x && e.offsetX <= this.x(it.b + it.long) ? 0 : Math.abs(x - e.offsetX);
      if (off < NEAR && (!best || off < best.off)) best = { off, it };
    }
    return best?.it ?? null;
  }

  down(e) {
    this.canvas.setPointerCapture(e.pointerId);
    this.touches.set(e.pointerId, e.offsetX);
    if (this.touches.size === 2) {
      const [a, b] = [...this.touches.values()];
      this.pinch = { gap: Math.max(20, Math.abs(a - b)), zoom: this.zoom };
      this.held = null;
      return;
    }
    const it = this.hit(e);
    this.held = it ? { it, from: e.offsetX, moved: false } : { scrub: true };
    if (it) this.emit("pick", it, e.shiftKey);
    else this.emit("scrub", this.at(e.offsetX));
  }

  drag(e) {
    if (!this.touches.has(e.pointerId)) {
      this.canvas.style.cursor = this.hit(e) ? "grab" : "";
      return;
    }
    this.touches.set(e.pointerId, e.offsetX);
    if (this.pinch && this.touches.size === 2) {
      const [a, b] = [...this.touches.values()];
      return this.setZoom((this.pinch.zoom * Math.max(20, Math.abs(a - b))) / this.pinch.gap, (a + b) / 2);
    }
    if (this.held?.scrub) return this.emit("scrub", this.at(e.offsetX));
    // Sliding along from a tap picks the whole stretch.
    if (this.held?.it?.kind === "tap") {
      if (this.held.moved || Math.abs(e.offsetX - this.held.from) > 10) {
        this.held.moved = true;
        this.emit("stretch", { from: this.held.it.b, to: this.at(e.offsetX) });
      }
      return;
    }
    if (this.held && (this.held.moved || Math.abs(e.offsetX - this.held.from) > 4)) {
      this.held.moved = true;
      this.emit("move", { it: this.held.it, beat: this.at(e.offsetX) });
    }
  }

  up(e) {
    this.touches.delete(e.pointerId);
    if (this.touches.size < 2) this.pinch = null;
    if (this.held?.moved) this.emit("moved", this.held.it);
    this.held = null;
  }

  // A dot turns, a triangle is made in the air, an empty ring is not used.
  drawTap(x, y, row, brand, ink) {
    const { g } = this, on = this.picks.has(row.beat);
    if (on) {
      g.fillStyle = "#ffd23a";
      g.beginPath();
      g.arc(x, y, 11, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = g.strokeStyle = on ? "#1c1d22" : TAP_COLOUR[row.use] || brand;
    g.lineWidth = 2;
    g.beginPath();
    if (row.use === "air") {
      g.moveTo(x, y - 8);
      g.lineTo(x + 7.5, y + 5);
      g.lineTo(x - 7.5, y + 5);
      g.closePath();
      g.fill();
    } else if (row.use === "turn") {
      g.arc(x, y, 6, 0, Math.PI * 2);
      g.fill();
    } else {
      g.arc(x, y, 5, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = ink;
  }

  draw() {
    const { canvas, g, info, data, score } = this;
    const dots = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (!data || !w) return;
    if (canvas.width !== Math.round(w * dots) || canvas.height !== Math.round(h * dots)) {
      canvas.width = Math.round(w * dots);
      canvas.height = Math.round(h * dots);
    }
    const css = getComputedStyle(canvas), ink = css.getPropertyValue("--ink"), brand = css.getPropertyValue("--brand-ink"), bad = css.getPropertyValue("--error");
    g.setTransform(dots, 0, 0, dots, 0, 0);
    g.clearRect(0, 0, w, h);
    const spb = 60 / data.song.bpm;

    // The song: how loud it is
    if (info?.peaks) {
      g.globalAlpha = 0.28;
      g.fillStyle = ink;
      const n = info.peaks.length, middle = this.middle(0);
      for (let x = 0; x < w; x += 2) {
        const time = data.song.from + this.at(x) * spb;
        if (time < 0 || time > info.duration) continue;
        const v = info.peaks[Math.min(n - 1, Math.floor((time / info.duration) * n))] / this.loudest * ROW * 0.5;
        g.fillRect(x, middle - v, 1.4, Math.max(1, v * 2));
      }
    }

    // Beats, bars and numbers
    const first = Math.max(score.start, Math.floor(this.scroll)), last = Math.min(score.end, this.at(w));
    const every = [1, 4, 16, 64].find((n) => n * this.zoom >= 34) ?? 256;
    g.font = "10px Quicksand, sans-serif";
    g.textAlign = "left";
    for (let b = first; b <= last; b++) {
      const bar = b % 4 === 0;
      if (!bar && this.zoom < 7) continue;
      if (bar && this.zoom < 2 && b % 16) continue;
      g.globalAlpha = bar ? 0.34 : 0.13;
      g.fillStyle = ink;
      g.fillRect(Math.round(this.x(b)), bar ? 4 : TOP, 1, h);
      if (b % every) continue;
      g.globalAlpha = 0.75;
      g.fillText(String(b), this.x(b) + 3, 11);
    }
    g.globalAlpha = 0.12;
    g.fillRect(this.x(score.end), 0, w, h);
    if (this.scroll < score.start) g.fillRect(0, 0, this.x(score.start), h);

    // What is placed on it
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const it of this.items) {
      const x = this.x(it.b), y = this.middle(it.row);
      if (x < -20 && !(it.long && this.x(it.b + it.long) > 0)) continue;
      if (x > w + 20) continue;
      const on = it.item === this.picked;
      g.globalAlpha = 1;
      g.fillStyle = on ? "#ffd23a" : COLOURS[it.kind] || brand;
      if (it.kind === "tap") this.drawTap(x, y, it.item, brand, ink);
      else if (it.kind === "turn") g.fillRect(x - (on ? 2.5 : 1.5), y - 7, on ? 5 : 3, 14);
      else {
        if (it.long) {
          g.globalAlpha = 0.45;
          g.fillRect(x, y - 4, Math.max(3, it.long * this.zoom), 8);
          g.globalAlpha = 1;
        }
        if (it.item.air) {
          g.globalAlpha = 0.3;
          g.fillRect(x, y - 7, it.item.air * this.zoom, 14);
          g.globalAlpha = 1;
        }
        g.font = "14px sans-serif";
        g.fillText(LETTERS[it.kind], x, y + 1);
      }
    }
    if (this.wrong !== null) {
      g.fillStyle = bad;
      g.globalAlpha = 0.25;
      g.fillRect(this.x(this.wrong) - 6, 0, 12, h);
    }
    g.globalAlpha = 1;
    g.fillStyle = bad;
    const x = this.x(this.beat);
    g.fillRect(x - 1, 0, 2, h);
    g.beginPath();
    g.moveTo(x - 6, 0);
    g.lineTo(x + 6, 0);
    g.lineTo(x, 9);
    g.fill();
  }
}
