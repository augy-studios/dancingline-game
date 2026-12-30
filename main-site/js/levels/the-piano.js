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
  124: { glide: [0.6, 2.9, 3], gem: 2.05 }, // in the middle of the long fall
  128: { lantern: 0 },
  152.5: { gem: 0, lantern: 1.4 },
};

export default {
  id: "the-piano",
  name: "The Piano",
  blurb: "Along the keys and in among the hammers.",
  difficulty: 2, // easier to play than its taps say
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
  landing: 3.3,
  keys: [[0, at(64)], [at(128), 999]],
  gemShape: "coin",
  markSize: 1.7,
  markTurn: Math.PI,

  // Everything pales once the line is in.
  veil: [[at(156.5), "#fbfde8", 0], [at(161.5), "#fbfde8", 0.9]],
  crownMarks: [null, { at: [329.4, -4.19, 329], turn: Math.PI, size: 1 }, { at: [379.1, -4.19, 392.1], turn: -2.356, size: 1 }],

  scenes: [
    { beat: 0, look: "keyboard" },
    { beat: at(61), look: "hammers", over: 3 },
    { beat: at(128), look: "keyboard", over: 6 },
  ],
  // Which way the camera looks: beat and yaw, measured from the recording
  flight: [
    [-2.16, 45], [0, 45], [64, 45], [65, 45.5], [66, 46.8], [67, 48.5], [68, 50.5], [69, 52.5], [70, 54.2], [71, 55.2],
    [72, 55.8], [76, 55.8], [77, 54.5], [78, 51.8], [79, 48], [80, 43.8], [81, 39.5], [82, 36], [83, 33.8], [84, 33],
    [87, 33], [90, 33.8], [92, 34], [93, 34.5], [94, 36.2], [95, 38.2], [96, 40.8], [97, 43], [98, 45], [99, 46.2],
    [100, 46.8], [101, 46.2], [102, 45.5], [103, 44.2], [104, 42.8], [105, 41.5], [106, 40.2], [107, 39.2], [108, 39],
    [109, 37.5], [110, 33.8], [111, 28], [112, 20.8], [113, 12.5], [114, 3.8], [115, -5.5], [116, -13.8], [117, -21],
    [118, -26.8], [119, -30.8], [120, -32.2], [122, -32.5], [123, -31.8], [124, -28.5], [125, -23.2], [126, -16.2],
    [127, -7.8], [128, 2], [129, 11.8], [130, 21.2], [131, 29], [132, 36.5], [133, 42], [134, 44.4], [135, 45],
  ].map(([beat, yaw]) => [at(beat), yaw, 60, 17.5]),

  song: { src: soundUrl("the-piano") },
};
