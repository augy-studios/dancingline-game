// Turns a built-in level into one a player can change.

import { LEVELS } from "../levels/index.js";
import { LOOKS } from "../game/looks.js";
import { clean, MOST, PLAIN_LOOK } from "../made/format.js";
import { AudioEngine } from "../game/audio.js";

export const builtIn = (id) => LEVELS.find((l) => l.id === id) ?? null;

// It keeps the built-in level's scenery, colours and camera until they are changed.
export function remake(def, { maker = "", length = 0 } = {}) {
  return clean({
    v: 1, name: `My ${def.name.replace(/^The /, "")}`.slice(0, 40), maker, difficulty: def.difficulty, seed: def.seed, base: def.id,
    song: { id: null, base: def.id, bpm: def.bpm, from: def.song.from ?? 0, length },
    speed: def.speed, width: def.width, start: def.start ?? 0, dir: def.dir ?? 0, thick: null, track: def.track,
    rise: [], ground: null, water: null, looks: [], cameras: [], things: [], moves: [],
  });
}

// The built-in colours in the editor's own form, to change from
export function looksOf(def) {
  const line = (look) => LOOKS[look] ?? look;
  return def.scenes.slice(0, MOST.looks).map(({ beat, over = 0, look }) => {
    const l = line(look);
    return { beat, over, ...PLAIN_LOOK, sky: l.sky, ground: l.ground, path: l.path, line: l.line, pads: l.b, sun: l.sun, gem: def.gem ?? PLAIN_LOOK.gem };
  });
}

const WIDE = Math.tan((40 * Math.PI) / 180) / Math.tan((18 * Math.PI) / 180); // a flight's lens against the editor's

// The built-in camera's way as camera points
export function camerasOf(def) {
  const start = def.start ?? 0;
  const rows = def.flight
    ? def.flight.map(([beat, yaw, pitch, dist, lead = 0]) => ({ beat, yaw, pitch, dist: dist * WIDE, lead }))
    : (def.camera ?? [{ beat: start }]).map((c) => ({ ...c, dist: (c.dist ?? 34) * (Math.tan(((c.fov ?? 36) * Math.PI) / 360) / Math.tan((18 * Math.PI) / 180)) }));
  const every = Math.ceil(rows.length / MOST.cameras);
  return rows.filter((r, i) => i % every === 0).map((r, i, all) => {
    // A flight reaches each point at its beat, a camera point sets off at its own.
    const before = def.flight && i ? Math.max(start, all[i - 1].beat) : r.beat;
    const point = { beat: Math.max(start, before), over: def.flight && i ? Math.min(64, Math.max(0, r.beat - before)) : r.over ?? 0, kind: r.kind ?? "3d" };
    for (const [key, low, high] of [["yaw", -720, 720], ["pitch", 5, 90], ["dist", 8, 90], ["lead", -10, 30]]) if (r[key] != null) point[key] = Math.max(low, Math.min(high, r[key]));
    return point;
  }).filter((p, i, all) => !i || p.beat !== all[i - 1].beat);
}

function wav(buffer) {
  const n = buffer.length, out = new DataView(new ArrayBuffer(44 + n * 4));
  const text = (at, s) => [...s].forEach((c, i) => out.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); out.setUint32(4, 36 + n * 4, true); text(8, "WAVEfmt "); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
  out.setUint16(22, 2, true); out.setUint32(24, buffer.sampleRate, true); out.setUint32(28, buffer.sampleRate * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true);
  text(36, "data"); out.setUint32(40, n * 4, true);
  const l = buffer.getChannelData(0), r = buffer.getChannelData(Math.min(1, buffer.numberOfChannels - 1));
  for (let i = 0; i < n; i++) {
    out.setInt16(44 + i * 4, Math.max(-1, Math.min(1, l[i])) * 32767, true);
    out.setInt16(46 + i * 4, Math.max(-1, Math.min(1, r[i])) * 32767, true);
  }
  return new File([out.buffer], "song.wav", { type: "audio/wav" });
}

// The built-in level's song as a file. First Steps makes its own.
export async function songOf(def) {
  if (!def.song.src) return wav(await new AudioEngine().synth(def));
  const res = await fetch(def.song.src).catch(() => null);
  if (!res?.ok) throw new Error(res ? "This level's song isn't on the site yet." : "The song couldn't be loaded. Check your connection.");
  return new File([await res.blob()], "song.mp3", { type: "audio/mpeg" });
}
