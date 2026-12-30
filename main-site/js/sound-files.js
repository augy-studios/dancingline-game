// Recorded sounds the private bucket may hold, each as "<name>.mp3".
// Shared by the game and api/audio.js.

export const EFFECT_FILES = ["crown-1", "crown-2", "crown-3", "crash", "splash"];
export const SOUND_FILES = [...EFFECT_FILES, "the-piano", "the-chaos", "the-journey", "the-racing", "the-indian-journey", "kei-morimoto-dazzling", "kei-morimoto-skyline"];

// Every other track in the bucket can be picked for a new level. "made-<id>" files are players' own songs,
// which only api/levels.js may send.
export const isTrackName = (name) => typeof name === "string" && name.length <= 60 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) &&
  !name.startsWith("made-") && !EFFECT_FILES.includes(name);
export const isUnused = (name) => isTrackName(name) && !SOUND_FILES.includes(name);
// "dl-the-alley" becomes "The Alley".
export const trackTitle = (name) => name.replace(/^dl-/, "").replace(/(^|-)(\w)/g, (_, dash, c) => (dash ? " " : "") + c.toUpperCase());

export const soundUrl = (name) => `/api/audio?file=${name}`;
