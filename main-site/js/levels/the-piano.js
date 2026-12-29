// The Piano. Corners were timed from a recording of the official level.
// The first corner is 2.16 beats in, so every beat below is counted from the start.

import { soundUrl } from "../sound-files.js";

const START = 2.16;
const at = (beat) => beat + START;

// Beats where the line turns, counted from the first corner.
const phrase = [0, 1, 2, 3, 4, 5.5, 6, 6.5, 7, 7.5, 8, 9.5, 10, 11.5, 12];
const from = (beat, list) => list.map((b) => beat + b);
const CORNERS = [
  ...from(0, phrase), ...from(16, phrase), ...from(32, phrase),
  ...from(48, [0, 1, 2, 3, 4, 5.5, 6, 6.5, 7, 7.5, 8, 10.5, 11, 11.5, 12]),
  ...from(64, [0, 1, 2, 3, 4, 5.5, 6, 6.5, 7, 7.5, 8, 9.5, 10, 10.5, 11, 11.5, 12]),
  ...from(80, phrase),
  ...from(94, [0, 1, 2, 3, 4, 5, 5.5, 6, 7.5, 8, 8.5, 9, 9.5, 10, 11.5, 12, 13.5, 14, 16, 17]),
  ...from(112, [0, 1, 2, 3, 4, 5.5, 6, 6.5, 7, 7.5, 8, 10.5, 11, 11.5, 12]),
  ...from(128, phrase),
  ...from(144, [0, 1, 2, 3, 4, 5.5, 6, 6.5, 7, 7.5, 8, 8.5]),
];
const END = 154.7;

const EXTRAS = {
  6.5: { gem: 0 }, 22.5: { gem: 0 }, 38.5: { gem: 0 }, 54.5: { gem: 0 },
  60: { lantern: 0 },
  76: { gem: 0 },
  92: { gem: 0, glide: [0.5, 1.1, 3] },
  106: { gem: 0 }, 120: { gem: 0 },
  124: { glide: [0.6, 2.7, 3] },
  128: { lantern: 0 }, 129: { gem: 0 },
  152.5: { gem: 0, lantern: 1.4 },
};

export default {
  id: "the-piano",
  name: "The Piano",
  blurb: "Along the keys and in among the hammers.",
  difficulty: 3,
  seed: 88,
  bpm: 124.9,
  speed: 10.4,
  width: 3.2,
  dir: 1,

  track: [START, ...CORNERS.map((b, i) => ({ b: (CORNERS[i + 1] ?? END) - b, ...EXTRAS[b] }))],

  stage: "piano",
  pyramid: "a",
  fog: [-14, 32],
  rise: [{ from: at(66), to: at(124), ahead: 3, over: 1.2, depth: 26 }],
  sun: [22, 30, -16],
  keys: [[0, at(64)], [at(128), 999]],

  scenes: [
    { beat: 0, look: "keyboard" },
    { beat: at(61), look: "hammers", over: 3 },
    { beat: at(128), look: "keyboard", over: 6 },
  ],
  camera: [
    { beat: 0, yaw: 45, pitch: 56, dist: 24, fov: 58, lead: 0 },
    { beat: at(62), yaw: 45, pitch: 60, dist: 24, fov: 58, lead: 0, over: 4 },
    { beat: at(82), yaw: 38, pitch: 58, dist: 24, fov: 58, lead: 0, over: 6 },
    { beat: at(94), yaw: 45, pitch: 58, dist: 24, fov: 58, lead: 0, over: 5 },
    { beat: at(107), yaw: 0, pitch: 50, dist: 25, fov: 58, lead: 0, over: 10 },
    { beat: at(117), yaw: -30, pitch: 48, dist: 26, fov: 58, lead: 0, over: 4 },
    { beat: at(124), yaw: -12, pitch: 52, dist: 25, fov: 58, lead: 0, over: 3 },
    { beat: at(128.4), yaw: 45, pitch: 56, dist: 24, fov: 58, lead: 0, over: 3.6 },
  ],

  // Without the recording, an original tune in the same time as the corners.
  song: {
    src: soundUrl("the-piano"),
    voice: "piano",
    pickup: START,
    root: 50,
    scale: "major",
    chords: [0, 4, 5, 2, 3, 0, 1, 4],
    parts: [
      { beat: 0, left: 1 },
      { beat: 32, left: 2 },
      { beat: 64, left: 3, pad: 0.7 },
      { beat: 112, left: 3, pad: 1 },
      { beat: 128, left: 2 },
      { beat: 144, left: 1 },
    ],
  },
};
