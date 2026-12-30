// Music sync by tapping: a count plays, the player taps along and the delay sets itself.
// A delay is how late the taps come, in ms. The saved offset is the other way round (game.js).

import { levelOffset, offsetFor, saveSettings, setLevelOffset, settings } from "./store.js";

export const TAPS = 12;
export const WARM_UP = 4; // the first taps only find the beat
const SPREAD = 180; // ms the middle half of the taps may cover
export const LEAST = -200;
export const MOST = 400;
const EXTRA = 200; // how far one level may differ by hand
const CLICK_SECONDS = 1;
const LOOP_BEATS = 16;
const DOTS = 8;
const DOT_REACH = 250;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v))) || 0;

export function delayText(ms) {
  if (!ms) return "0 ms";
  return ms < 0 ? `${-ms} ms early` : `${ms} ms late`;
}

// The delay from a whole go of taps: the middle one after the warm-up, or null if too few or too scattered.
export function delayFromTaps(errors) {
  const kept = errors.slice(WARM_UP).sort((a, b) => a - b);
  if (kept.length < TAPS - WARM_UP) return null;
  const quarter = Math.floor(kept.length / 4);
  if (kept[kept.length - 1 - quarter] - kept[quarter] > SPREAD) return null;
  return clamp(kept[Math.floor(kept.length / 2)], LEAST, MOST);
}

// How far a tap is from its beat. The beat picked is the one that suits a delay near `near`.
export function tapError(time, step, near = 0) {
  const off = time - near;
  return off - Math.round(off / step) * step + near;
}

// Saved offsets from a measured delay. A level keeps only what it adds to the usual offset, `usual`.
export const usualOffset = (delay) => -clamp(delay, LEAST, MOST) || 0;
export const extraOffset = (delay, usual) => -clamp(delay + usual, -MOST, MOST) || 0;

// Fast songs are counted on every other beat.
export const countStep = (spb) => (spb < 0.4 ? spb * 2 : spb);

// Where in a beat the corners mostly fall: the recording's beat against the level's.
export function beatPhase(beats) {
  const parts = beats.map((b) => b - Math.floor(b));
  const apart = (a, b) => a - b - Math.round(a - b);
  let best = 0, near = [];
  for (const p of parts) {
    const close = parts.filter((q) => Math.abs(apart(q, p)) < 0.05);
    if (close.length > near.length) [best, near] = [p, close];
  }
  const mean = best + near.reduce((sum, q) => sum + apart(q, best), 0) / (near.length || 1);
  return mean - Math.floor(mean);
}

// The stretch of a song whose hits land most clearly on the count: the time of its first beat.
export function clearStart(samples, rate, step, first, beats = LOOP_BEATS) {
  const frame = Math.round(rate / 100);
  const loud = new Float32Array(Math.floor(samples.length / frame));
  for (let i = 0; i < loud.length; i++) {
    let sum = 0;
    for (let j = i * frame; j < (i + 1) * frame; j++) sum += samples[j] * samples[j];
    loud[i] = Math.sqrt(sum / frame);
  }
  const hit = loud.map((v, i) => Math.max(0, v - (loud[i - 1] ?? 0)));
  const average = loud.reduce((a, b) => a + b, 0) / (loud.length || 1);
  const perSecond = rate / frame;
  let best = first, score = 0;
  for (let from = first; from + beats * step <= samples.length / rate; from += 4 * step) {
    let on = 0, all = 0, level = 0;
    const lo = Math.round(from * perSecond), hi = Math.round((from + beats * step) * perSecond);
    for (let i = lo; i < hi && i < hit.length; i++) {
      all += hit[i];
      level += loud[i];
    }
    if (level / (hi - lo) < average * 0.6) continue; // too quiet to tap to
    for (let k = 0; k < beats; k++) {
      const at = Math.round((from + k * step) * perSecond);
      on += Math.max(...hit.subarray(Math.max(0, at - 4), at + 5), 0);
    }
    const s = on / (all / (hi - lo) + 1e-6);
    if (s > score) [best, score] = [from, s];
  }
  return best;
}

/* The card */

const slider = (id, label, lo, hi) => `<label class="slider"><span>${label}</span><output for="${id}" data-out></output>
  <input type="range" id="${id}" min="${lo}" max="${hi}" step="5" data-slide></label>`;

const html = (own) => `
  <p class="sync-head"><span>${own ? "On this level" : "Delay"}</span><b data-total></b></p>
  ${own ? '<p class="sync-parts" data-parts></p>' : ""}
  <p class="sync-text" data-text role="status"></p>
  <div class="sync-play" data-play hidden>
    <div class="sync-beat" data-beat aria-hidden="true"><i></i><i></i><i></i><i></i></div>
    <div class="sync-dots" data-dots aria-hidden="true"></div>
    <button type="button" class="sync-tap" data-tap><b data-say></b><span data-left></span></button>
  </div>
  <div class="sync-row">
    <button type="button" class="btn btn-small btn-primary" data-go ${own ? "data-autofocus" : ""}>Tap along</button>
    <button type="button" class="btn btn-small" data-try aria-pressed="false">Try it out</button>
  </div>
  ${own ? slider("syncExtra", "Extra for this level", -EXTRA, EXTRA) : slider("syncUsual", "Set it by hand", LEAST, MOST)}
  <button type="button" class="btn btn-small sync-reset" data-reset>${own ? "Use the usual sync" : "Reset"}</button>`;

// Puts a card into `host`: the usual sync, or with `own` one level's. open() takes that level.
export function createSync(host, { audio, own = false, onChange = () => {} }) {
  const card = document.createElement("section");
  card.className = "sync";
  card.setAttribute("aria-label", own ? "Sync this level" : "Sync");
  card.innerHTML = html(own);
  host.append(card);
  const find = (name) => card.querySelector(`[data-${name}]`);
  const tapButton = find("tap"), slide = find("slide"), text = find("text"), play = find("play");
  let target = null; // { id, level, song }
  let run = null; // the count while it plays
  let errors = [];
  let pressed = -Infinity;

  // The delay in use, and the part that is this level's alone.
  const usual = () => -settings.offset || 0;
  const extra = () => -(levelOffset(target?.id) ?? 0) || 0;
  const total = () => (own ? -offsetFor(target?.id) || 0 : usual());

  const intro = () => (own && target?.song && audio.musicVolume > 0
    ? "Tap along to the beat of this song."
    : "Tap along to the clicks.");

  function show() {
    find("total").textContent = delayText(total());
    if (own) {
      find("parts").textContent = levelOffset(target?.id) === null
        ? `Using the usual sync, ${delayText(usual())}.`
        : `Usual ${delayText(usual())}, this level ${delayText(extra())}.`;
    }
    const v = own ? extra() : usual();
    slide.value = v;
    slide.setAttribute("aria-valuetext", delayText(v));
    find("out").textContent = delayText(v);
    find("reset").disabled = own ? levelOffset(target?.id) === null : !usual();
    find("try").setAttribute("aria-pressed", String(run?.mode === "try"));
  }

  function drawDots() {
    const shift = run?.mode === "try" ? total() : 0;
    find("dots").innerHTML = errors.slice(-DOTS).map((e, i, shown) => {
      const at = 50 + Math.max(-1, Math.min(1, (e - shift) / DOT_REACH)) * 48;
      return `<i${i === shown.length - 1 ? ' class="new"' : ""} style="left:${at}%"></i>`;
    }).join("");
    find("say").textContent = run ? "Tap on every beat" : "Done";
    find("left").textContent = run?.mode === "tap" ? `${TAPS - errors.length} to go` : "Early is left, late is right";
  }

  function save(delay) {
    if (own) setLevelOffset(target.id, extraOffset(delay, settings.offset));
    else {
      settings.offset = usualOffset(delay);
      saveSettings();
    }
    show();
    onChange();
  }

  /* The count */

  // The audio clock's time as it stood at `when`, a time on the page's clock.
  const clockAt = (when) => (when - run.base[run.base.length >> 1]) / 1000;
  function readClock() {
    run.reads.push(performance.now() - audio.ctx.currentTime * 1000);
    if (run.reads.length > 40) run.reads.shift();
    run.base = [...run.reads].sort((a, b) => a - b);
  }
  // Seconds of the count that are being heard at `when`, as the game's own clock hears.
  const heardAt = (when) => clockAt(when) - audio.delay() - run.t0;

  function click(at, strong) {
    const o = audio.ctx.createOscillator();
    const g = audio.ctx.createGain();
    o.frequency.value = strong ? 1320 : 880;
    g.gain.setValueAtTime(0.3, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.08);
    o.connect(g).connect(run.out);
    o.start(at);
    o.stop(at + 0.09);
  }

  // The level's song on a loop, from a stretch with a clear beat. False without one.
  function sing() {
    const { level, song } = target ?? {};
    if (!own || !song || !(audio.musicVolume > 0)) return false;
    const step = run.step;
    const beat = beatPhase(level.turns.map((t) => t.beat)) * level.spb - level.begin;
    const first = beat - Math.floor(beat / step) * step;
    const beats = Math.min(LOOP_BEATS, Math.floor((song.duration - first) / step));
    if (beats < 1) return false;
    target.from ??= clearStart(song.getChannelData(0), song.sampleRate, step, first, beats);
    const source = audio.ctx.createBufferSource();
    source.buffer = song;
    source.loop = true;
    source.loopStart = target.from;
    source.loopEnd = target.from + beats * step;
    run.out.gain.value = audio.musicVolume;
    source.connect(run.out);
    source.start(run.t0, target.from);
    run.source = source;
    return true;
  }

  function schedule() {
    // Closed with its window, or the page put away
    if (document.hidden || card.closest(".modal-backdrop.hidden")) return stop();
    readClock();
    if (run.source) return;
    const now = audio.ctx.currentTime;
    while (run.t0 + run.next * run.step < now + 0.2) {
      const at = run.t0 + run.next * run.step;
      if (at >= now) click(at, run.next % 4 === 3);
      run.next += 1;
    }
  }

  function pulse() {
    if (!run) return;
    run.frame = requestAnimationFrame(pulse);
    // Lit when the line would reach the beat with the delay as it stands.
    const k = Math.floor((heardAt(performance.now()) - total() / 1000) / run.step);
    [...find("beat").children].forEach((el, i) => el.classList.toggle("on", k >= 0 && k % 4 === i));
  }

  function start(mode) {
    stop();
    audio.unlock();
    if (!audio.ctx) {
      text.textContent = "This browser can't play the count. Set it by hand.";
      return;
    }
    const out = audio.ctx.createGain();
    out.connect(audio.ctx.destination);
    const step = own ? countStep(target.level.spb) : CLICK_SECONDS;
    run = { mode, out, step, t0: audio.ctx.currentTime + 0.6, next: 0, reads: [] };
    errors = [];
    readClock();
    const song = sing();
    run.timer = setInterval(schedule, 25);
    pulse();
    play.hidden = false;
    text.textContent = mode === "try"
      ? "Tap away. The dots should sit round the middle."
      : `Tap ${TAPS} times, right on the ${song ? "beat" : "click"}. The first ${WARM_UP} are to warm up.`;
    drawDots();
    show();
    tapButton.focus({ preventScroll: true });
    tapButton.scrollIntoView({ block: "nearest" });
  }

  function stop() {
    if (!run) return;
    clearInterval(run.timer);
    cancelAnimationFrame(run.frame);
    run.source?.stop();
    run.out.disconnect();
    run = null;
    drawDots();
    show();
  }

  function finish() {
    const delay = delayFromTaps(errors);
    stop();
    if (delay === null) {
      text.textContent = "Those taps were all over the place. Have another go?";
    } else {
      save(delay);
      text.textContent = `Got it: ${delayText(delay)}. Try it out, or tap again.`;
    }
    find("go").textContent = "Tap again";
  }

  function tap(when) {
    if (!run) return;
    readClock();
    const heard = heardAt(when);
    if (heard < -run.step / 2) return; // before the count
    errors.push(tapError(heard * 1000, run.step * 1000, own ? total() : 0));
    drawDots();
    if (run.mode === "tap" && errors.length === TAPS) finish();
  }

  tapButton.addEventListener("pointerdown", (e) => {
    if (e.button > 0) return;
    pressed = e.timeStamp;
    tap(e.timeStamp);
  });
  tapButton.addEventListener("keydown", (e) => {
    if (e.key !== " " && e.key !== "Enter") return;
    e.preventDefault();
    e.stopPropagation();
    pressed = e.timeStamp;
    if (!e.repeat) tap(e.timeStamp);
  });
  // For helpers that click without a finger or a key
  tapButton.addEventListener("click", (e) => { if (e.timeStamp - pressed > 700) tap(e.timeStamp); });
  find("go").addEventListener("click", () => start("tap"));
  find("try").addEventListener("click", () => {
    if (run?.mode !== "try") return start("try");
    stop();
    play.hidden = true;
    text.textContent = intro();
  });
  slide.addEventListener("input", () => {
    const v = Number(slide.value);
    save(own ? v + usual() : v);
    if (!run) text.textContent = intro();
    drawDots();
  });
  find("reset").addEventListener("click", () => {
    if (own) setLevelOffset(target.id, null);
    else {
      settings.offset = 0;
      saveSettings();
    }
    show();
    onChange();
    text.textContent = own ? "Back to the usual sync." : "Reset.";
    find("go").focus({ preventScroll: true });
  });

  // Called each time the card's window opens.
  function open(next = null) {
    stop();
    target = next;
    errors = [];
    play.hidden = true;
    find("go").textContent = "Tap along";
    text.textContent = intro();
    show();
  }

  if (!own) open();
  return { open, stop };
}
