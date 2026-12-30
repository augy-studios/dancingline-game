// The tapping screen: plays a song and takes a tap on each note wanted. Used by the editor and the admin page.
// openTapper() resolves to { taps, source } when saved, or null.

import { autoTaps, cleanTaps, LEAST_GAP, overdub } from "../made/taps.js";
import { settings } from "../store.js";
import { icon } from "../icons.js";
import { el } from "../session.js";
import { TapView } from "./tap-view.js";

const SPAN = 6; // seconds of the song on screen
const HEAD = 0.35; // where the playhead sits, as a share of the width
const BACK = 5;
const NUDGE = 0.01;
const PICK = 14; // pixels from a mark that pick it up
const PER_SECOND = 100;

const clock = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

function loudness(buffer) {
  const data = buffer.getChannelData(0), size = Math.round(buffer.sampleRate / PER_SECOND);
  const out = new Float32Array(Math.ceil(data.length / size));
  let top = 0;
  for (let i = 0; i < out.length; i++) {
    for (let j = i * size, end = Math.min(data.length, j + size); j < end; j++) out[i] = Math.max(out[i], Math.abs(data[j]));
    top = Math.max(top, out[i]);
  }
  return top ? out.map((v) => v / top) : out;
}

/*
 * mp3      the song, as a Blob
 * info     what prepareSong() found in it
 * def      the level the taps are for, if there is one
 * taps     a tap map to start from, with its source
 * heading  the screen's title
 * save     the words on the button that keeps it
 */
export async function openTapper({ mp3, info, def = null, taps = [], source = "player", heading = "Tap map", save = "Save tap map" }) {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  const ctx = new Context();
  ctx.resume().catch(() => {});
  let buffer;
  try {
    buffer = await ctx.decodeAudioData(await mp3.arrayBuffer());
  } catch (err) {
    ctx.close();
    throw new Error("This browser can't read that music file.", { cause: err });
  }
  const length = buffer.duration, peaks = loudness(buffer);
  const out = ctx.createGain();
  out.gain.value = (settings.music || 100) / 100;
  out.connect(ctx.destination);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const beat = Math.min(0.7, Math.max(0.4, info?.bpm ? 60 / info.bpm : 0.5));

  const start = cleanTaps(taps, length);
  let list = start, from = source, changed = false;
  let mode = "stopped"; // stopped, tapping or listening
  let pos = 0; // where it is, while stopped
  let run = null; // the take while it plays
  let picked = null, drag = null;

  const button = (text, onclick, { ico, kind = "", title } = {}) => {
    const b = el("button", { type: "button", className: `btn btn-small ${kind}`, onclick });
    if (ico) b.append(el("span", { innerHTML: icon(ico) }));
    if (title) { b.title = title; b.setAttribute("aria-label", title); }
    b.append(el("span", { textContent: text }));
    return b;
  };
  const label = (b, text) => { b.lastChild.textContent = text; };
  // A button that asks again before doing something that loses taps.
  const sure = (b, ask, act) => {
    const text = b.lastChild.textContent;
    let armed = null;
    b.onclick = () => {
      if (armed || !ask.when()) {
        clearTimeout(armed);
        armed = null;
        label(b, text);
        return act();
      }
      label(b, ask.text);
      armed = setTimeout(() => { armed = null; label(b, text); }, 3000);
    };
    return b;
  };

  const wave = el("canvas", { className: "tapper-wave", ariaLabel: "The song around this moment, with a mark at each tap" });
  const whole = el("canvas", { className: "tapper-whole", ariaLabel: "The whole song" });
  const time = el("span", {}), count = el("span", {});
  const big = el("strong", {}), small = el("small", {});
  const pad = el("button", { type: "button", className: "tapper-pad" }, big, small);
  const pause = button("Stop", () => stop());
  const stage = el("div", { className: "tapper-stage" }, pad, pause);
  const says = el("p", { className: "note", role: "status" });

  const tapBtn = button("Tap along", () => (mode === "tapping" ? stop() : play("tapping")), { kind: "btn-primary" });
  const listenBtn = button("Listen", () => (mode === "listening" ? stop() : play("listening")), { ico: "play" });
  const backBtn = button(`Back ${BACK} s`, () => jump(now() - BACK));
  const firstBtn = button("Start", () => jump(0), { ico: "restart" });
  const earlier = button("Earlier", () => nudge(-NUDGE));
  const later = button("Later", () => nudge(NUDGE));
  const remove = button("Delete tap", () => drop(), { ico: "trash" });
  const auto = sure(button("Make it for me", () => {}), { when: () => list.length > 0, text: "Replace these?" }, () => {
    stop();
    set(autoTaps(info), "auto");
    says.textContent = "This is only a guess from the sounds in the song. Listen to it and fix what is wrong.";
  });
  const clear = sure(button("Clear all", () => {}, { ico: "trash" }), { when: () => list.length > 0, text: "Really clear?" }, () => {
    stop();
    set([], "player");
  });
  auto.hidden = !info?.onsets?.length;

  let done;
  const result = new Promise((resolve) => { done = resolve; });
  const cancel = sure(button("Cancel", () => {}), { when: () => changed, text: "Lose changes?" }, () => close(null));
  const keep = button(save, () => (list.length ? close({ taps: list, source: from }) : (says.textContent = "Tap at least once first.")), { kind: "btn-primary" });

  const card = el("div", { className: "tapper-card" },
    whole, wave,
    el("p", { className: "tapper-line" }, time, count),
    says,
    el("div", { className: "tapper-row" }, tapBtn, listenBtn, backBtn, firstBtn),
    el("div", { className: "tapper-row" }, earlier, later, remove),
    el("div", { className: "tapper-row" }, auto, clear),
    el("div", { className: "tapper-row end" }, cancel, keep));
  const screen = el("div", { className: "tapper", role: "dialog" }, el("h2", { textContent: heading, id: "tapperTitle" }), stage, card);
  screen.setAttribute("aria-modal", "true");
  screen.setAttribute("aria-labelledby", "tapperTitle");
  const before = document.activeElement;
  document.body.append(screen);
  let view = null, closed = false; // the path in 3D, once it is built

  /* Playing */

  const late = () => ctx.outputLatency || ctx.baseLatency || 0;
  const heard = (at) => at - run.zero - late();
  function now() {
    if (!run) return pos;
    return Math.max(run.from, Math.min(length, heard(ctx.currentTime)));
  }

  function beep(at, high) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = high;
    g.gain.setValueAtTime(0.25, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
    o.connect(g).connect(run.out);
    o.start(at);
    o.stop(at + 0.07);
  }

  function play(kind) {
    halt();
    ctx.resume().catch(() => {});
    if (pos > length - 0.3) pos = 0;
    const gate = ctx.createGain();
    gate.connect(ctx.destination);
    const lead = kind === "tapping" ? beat * 3 : 0.05;
    const t0 = ctx.currentTime + 0.05 + lead;
    const song = ctx.createBufferSource();
    song.buffer = buffer;
    song.connect(out);
    song.start(t0, pos);
    run = { from: pos, zero: t0 - pos, t0, song, out: gate, base: list, fresh: [], next: pos, seen: pos };
    if (kind === "tapping") for (let i = 0; i < 3; i++) beep(t0 - lead + i * beat, i ? 880 : 1320);
    song.onended = () => {
      if (run?.song !== song) return;
      stop();
      pos = length;
      show();
    };
    mode = kind;
    picked = null;
    says.textContent = "";
    screen.classList.toggle("tapping", kind === "tapping");
    lay();
    show();
  }

  function halt() {
    if (!run) return;
    const { song, out: gate } = run;
    run = null;
    song.onended = null;
    try { song.stop(); } catch { /* not started */ }
    gate.disconnect();
  }

  function stop() {
    if (run) pos = now();
    halt();
    mode = "stopped";
    screen.classList.remove("tapping");
    lay();
    show();
  }

  function jump(to) {
    const kind = mode;
    halt();
    pos = Math.max(0, Math.min(length, to));
    if (kind === "stopped") show();
    else play(kind);
  }

  /* Taps */

  function set(next, by) {
    list = next;
    from = by;
    changed = true;
    picked = null;
    lay();
    show();
  }

  function tap(stamp) {
    if (mode === "stopped") return play("tapping");
    if (mode !== "tapping") return;
    // The sync delay comes off each tap. The saved offset is the other way round (game.js).
    const t = heard(ctx.currentTime - (performance.now() - stamp) / 1000) + settings.offset / 1000;
    if (t < run.from - 0.15 || t > length) return;
    const at = Math.max(0, Math.round(t * 1000) / 1000);
    if (run.fresh.some((o) => Math.abs(o - at) < LEAST_GAP)) return;
    run.fresh.push(at);
    set(overdub(run.base, run.fresh), "player");
    flash();
  }

  let flashing = null;
  function flash() {
    if (calm) return;
    clearTimeout(flashing);
    pad.classList.add("hit");
    flashing = setTimeout(() => pad.classList.remove("hit"), 90);
  }

  // Moves the picked tap, without passing its neighbours.
  function moveTo(i, t) {
    const low = i ? list[i - 1] + LEAST_GAP : 0, high = i < list.length - 1 ? list[i + 1] - LEAST_GAP : length;
    const next = [...list];
    next[i] = Math.round(Math.max(low, Math.min(high, t)) * 1000) / 1000;
    set(next, "player");
    picked = i;
    show();
  }
  const nudge = (by) => picked != null && moveTo(picked, list[picked] + by);
  const drop = () => picked != null && set(list.filter((_, i) => i !== picked), "player");

  /* The path */

  // While tapping, the line turns only on the taps of this take: older ones ahead are still to be tapped over.
  function lay() {
    if (!view) return;
    if (mode === "tapping") view.lay([...run.base.filter((t) => t < run.from), ...[...run.fresh].sort((a, b) => a - b)], run.from);
    else view.lay(list);
  }

  // Where the line is: it runs in during the count
  const lineAt = () => (run ? Math.min(length, heard(ctx.currentTime)) : pos);

  /* The pictures */

  const size = (canvas) => {
    const w = canvas.clientWidth, h = canvas.clientHeight, k = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) [canvas.width, canvas.height] = [Math.round(w * k), Math.round(h * k)];
    const g = canvas.getContext("2d");
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, w, h);
    return { g, w, h };
  };
  const style = getComputedStyle(screen);
  const ink = style.getPropertyValue("--ink").trim() || "#121815";
  const brand = style.getPropertyValue("--brand-ink").trim() || "#1f6b3d";
  const warm = style.getPropertyValue("--warn").trim() || "#a24b08";
  const left = () => now() - SPAN * HEAD;
  let stale = true; // the path has to be drawn again, though nothing plays

  function draw() {
    const at = now();
    const { g, w, h } = size(wave);
    const x = (t) => ((t - left()) / SPAN) * w;
    g.fillStyle = ink;
    g.globalAlpha = 0.3;
    for (let px = 0; px < w; px += 2) {
      const t = left() + (px / w) * SPAN;
      if (t < 0 || t > length) continue;
      let v = 0;
      for (let i = Math.floor(t * PER_SECOND), end = i + Math.ceil((SPAN * PER_SECOND * 2) / w); i < end; i++) v = Math.max(v, peaks[i] ?? 0);
      g.fillRect(px, h / 2 - v * h * 0.45, 1.5, Math.max(1, v * h * 0.9));
    }
    g.globalAlpha = 1;
    list.forEach((t, i) => {
      if (t < left() - 0.2 || t > left() + SPAN + 0.2) return;
      g.fillStyle = i === picked ? warm : brand;
      g.fillRect(x(t) - (i === picked ? 2 : 1), 0, i === picked ? 4 : 2, h);
      g.beginPath();
      g.arc(x(t), h - 9, i === picked ? 8 : 5, 0, Math.PI * 2);
      g.fill();
    });
    g.fillStyle = ink;
    g.fillRect(x(at) - 0.5, 0, 1.5, h);

    const all = size(whole);
    all.g.fillStyle = ink;
    all.g.globalAlpha = 0.25;
    for (let px = 0; px < all.w; px += 2) {
      const i = Math.floor((px / all.w) * peaks.length), end = Math.floor(((px + 2) / all.w) * peaks.length);
      let v = 0;
      for (let k = i; k <= end; k++) v = Math.max(v, peaks[k] ?? 0);
      all.g.fillRect(px, all.h / 2 - v * all.h * 0.45, 1.5, Math.max(1, v * all.h * 0.9));
    }
    all.g.globalAlpha = 1;
    all.g.fillStyle = brand;
    for (const t of list) all.g.fillRect((t / length) * all.w, all.h - 7, 1, 7);
    all.g.fillStyle = ink;
    all.g.fillRect((at / length) * all.w - 1, 0, 2, all.h);
    time.textContent = `${clock(at)} of ${clock(length)}`;
  }

  function show() {
    const counting = run && ctx.currentTime < run.t0;
    const [word, more] = mode === "stopped" ? ["Tap here to start", `from ${clock(pos)}`]
      : counting ? [String(Math.max(1, Math.min(3, Math.ceil((run.t0 - ctx.currentTime) / beat)))), "Get ready"]
      : mode === "tapping" ? [run.fresh.length ? "" : "Tap!", run.fresh.length ? `${run.fresh.length} ${run.fresh.length === 1 ? "tap" : "taps"}` : "at each turn, or press Space"] : ["", ""];
    if (big.textContent !== word) big.textContent = word;
    if (small.textContent !== more) small.textContent = more;
    label(tapBtn, mode === "tapping" ? "Pause" : "Tap along");
    label(listenBtn, mode === "listening" ? "Pause" : "Listen");
    count.textContent = `${list.length} ${list.length === 1 ? "tap" : "taps"}`;
    for (const b of [earlier, later, remove]) b.disabled = picked == null;
    draw();
    stale = true;
  }

  let frame = 0, last = performance.now();
  function tick(stamp) {
    frame = requestAnimationFrame(tick);
    const wall = Math.min(0.05, Math.max(0, (stamp - last) / 1000)) || 0;
    last = stamp;
    if (view && (run || stale)) view.draw(lineAt(), run ? wall : 0);
    stale = false;
    if (!run) return;
    if (mode === "listening") {
      // A click at each tap, set a little ahead of time
      for (const t of list) {
        if (t < run.next || t > heard(ctx.currentTime) + late() + 0.2) continue;
        beep(Math.max(ctx.currentTime, run.zero + t), 1500);
        run.next = t + 0.001;
      }
      const at = heard(ctx.currentTime);
      if (list.some((t) => t > run.seen && t <= at)) flash();
      run.seen = Math.max(run.seen, at);
    }
    show();
  }

  /* Fingers, mouse and keys */

  let pressed = -Infinity;
  pad.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (e.button > 0) return;
    pressed = e.timeStamp;
    tap(e.timeStamp);
  });
  // For Enter, and helpers that click without a finger
  pad.addEventListener("click", (e) => { if (e.timeStamp - pressed > 700) tap(e.timeStamp); });

  wave.addEventListener("pointerdown", (e) => {
    const box = wave.getBoundingClientRect(), x = e.clientX - box.left;
    if (mode !== "stopped") stop();
    const t = left() + (x / box.width) * SPAN, reach = (PICK / box.width) * SPAN;
    let best = null;
    list.forEach((o, i) => { if (Math.abs(o - t) <= reach && (best == null || Math.abs(o - t) < Math.abs(list[best] - t))) best = i; });
    picked = best;
    drag = { x: e.clientX, width: box.width, pos, tap: best == null ? null : list[best], moved: false };
    wave.setPointerCapture(e.pointerId);
    show();
  });
  wave.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const by = ((e.clientX - drag.x) / drag.width) * SPAN;
    if (!drag.moved && Math.abs(e.clientX - drag.x) < 4) return;
    drag.moved = true;
    if (drag.tap != null) moveTo(picked, drag.tap + by);
    else {
      pos = Math.max(0, Math.min(length, drag.pos - by));
      show();
    }
  });
  for (const name of ["pointerup", "pointercancel"]) wave.addEventListener(name, () => { drag = null; });

  let scrubbing = false;
  const scrub = (e) => {
    const box = whole.getBoundingClientRect();
    picked = null;
    jump(((e.clientX - box.left) / box.width) * length);
  };
  whole.addEventListener("pointerdown", (e) => { stop(); scrubbing = true; whole.setPointerCapture(e.pointerId); scrub(e); });
  whole.addEventListener("pointermove", (e) => scrubbing && scrub(e));
  for (const name of ["pointerup", "pointercancel"]) whole.addEventListener(name, () => { scrubbing = false; });

  // The page under this screen must not hear any key.
  const keys = (e) => {
    e.stopImmediatePropagation();
    if (e.key === " " || e.code === "Space") {
      e.preventDefault();
      if (e.type === "keydown" && !e.repeat) tap(e.timeStamp);
      return;
    }
    if (e.type !== "keydown") return;
    if (e.key === "Escape") cancel.click();
    else if (e.key === "Delete" || e.key === "Backspace") drop();
    else if (e.key === "ArrowLeft") nudge(-NUDGE);
    else if (e.key === "ArrowRight") nudge(NUDGE);
  };
  window.addEventListener("keydown", keys, true);
  window.addEventListener("keyup", keys, true);
  const away = () => document.hidden && stop();
  document.addEventListener("visibilitychange", away);
  const turned = () => { draw(); stale = true; };
  const watching = new ResizeObserver(turned);
  watching.observe(pad);
  window.addEventListener("resize", turned);

  function close(value) {
    closed = true;
    halt();
    watching.disconnect();
    view?.close();
    cancelAnimationFrame(frame);
    window.removeEventListener("keydown", keys, true);
    window.removeEventListener("keyup", keys, true);
    document.removeEventListener("visibilitychange", away);
    window.removeEventListener("resize", turned);
    ctx.close().catch(() => {});
    screen.remove();
    before?.focus?.();
    done(value);
  }

  show();
  tick(performance.now());
  pad.focus({ preventScroll: true });
  // The song can be tapped at once; the path joins in when it is built.
  setTimeout(async () => {
    const built = await TapView.open(pad, { def, bpm: info?.bpm || 120, seconds: length });
    if (closed) return built?.close();
    view = built;
    screen.classList.toggle("flat", !built);
    lay();
    stale = true;
  }, 50);
  return result;
}
