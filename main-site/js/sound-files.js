// Recorded sounds the private bucket may hold, each as "<name>.mp3".
// Shared by the game and api/audio.js.

export const EFFECT_FILES = ["gem", "crown-1", "crown-2", "crown-3", "crash", "splash", "count", "counted"];
export const SOUND_FILES = [...EFFECT_FILES, "the-piano", "the-chaos", "the-journey", "the-racing", "the-indian-journey"];

export const soundUrl = (name) => `/api/audio?file=${name}`;
