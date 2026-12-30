// Dazzling: a funfair from the last of the sun into the night, set to the song by Kei Morimoto.
// It opens with the song's own first note, and beat 0 is the fifth bar. The line turns on the notes of its
// lead synth, and on its drums only where the lead rests, is too soft or runs too fast to tap.

import { soundUrl } from "../sound-files.js";

const BPM = 138;
const START = -16, END = 302;

// Where the line turns: a string for each bar, a group of four for each beat, an x on each
// sixteenth with a note.
const SCORE = [
  // the road to the fair
  ".... .... x.x. x.x.", "..x. ..x. x.x. x.x.", "x... ..x. x.x. x.x.", "..x. ..x. x.xx xxx.",
  // the gates
  "..x. x.x. ..x. x...", "x.x. ..x. x.x. x.x.", "..x. x.x. x... ..x.", "..x. x.x. .x.. .x.x",
  // the midway
  ".x.x .x.. x.x. x.x.", "..x. ..x. x.x. x.x.", "..x. x.x. ..x. x.x.", "..x. x.x. ..xx x.x.",
  "x.x. x.x. ..x. x...", "x... x.x. x.x. x.x.", ".... x.x. x... ..x.", "..x. x... ..x. x.x.",
  // the drop, over the lake
  "x... .... x.x. x.x.", "..x. ..xx x.x. xx..", "x... ..x. x.x. x.x.", "..x. ..xx xxx. x.x.",
  "..x. x.x. .x.x x...", "x.x. ..x. x.x. x.x.", "..x. x.x. x... .x..", "..x. xxx. xxxx ...x",
  // the lake again
  "x.x. x... .... xxx.", "..x. ..x. x.x. x.x.", "..x. x... ..x. x.x.", "..x. x.x. ..x. xxx.",
  "x.x. x... ..x. x...", "x... x.x. x.x. x.x.", "..x. .... .... .x..", "..x. x... ..x. x.x.",
  // the coaster and into the lantern tunnel
  "x... x... x.x. x.x.", "x... .... x.x. x.x.", "x... .... x.x. x.x.", "x... .... x.x. x.x.",
  "x... .... x.x. x.x.", "x... .... x.x. x.x.", "x... .... x.x. x.x.", "x... .... x.x. x.x.",
  // the lantern tunnel
  "x... .... x.x. x.x.", "x... .... x.x. x.x.", "x... .... x.x. x.x.", "x... .... x.x. x.x.",
  "x... .... x.x. x.x.", "x... .... x.x. x.x.", "x... .... x.x. x.x.", "x... .... x.x. x.x.",
  // up past the great wheel
  "x... .... .x.x .x.x", "x... .... x.x. x.x.", "x... .... x.x. x.x.", "x... .... x.x. x.x.",
  "x... .... x.x. x.x.", "x... .... x.x. x.x.", "x... .... x.x. x.x.", "x... .... x.x. x.x.",
  // the show
  "x... .... ..x. x.x.", "..x. ..xx x.x. xx.x", ".... .... x.x. x.x.", "..x. ..xx x.xx x.x.",
  "..x. x... ..x. xx..", "x.x. ..x. x.x. x.x.", "..x. x.x. x... ..x.", "..x. xx.x xxxx ..x.",
  // the show again
  "x.xx .xx. x.x. x.x.", "..x. ..x. x.x. x.x.", "..x. x.x. ..x. x.x.", "..x. x.x. ..x. xxx.",
  "x.x. x... ..x. x...", "x... x.x. x.x. x.x.", "..x. x.x. x... ..x.", "..x. x... ..x. x.x.",
  // after the fireworks, and into the pyramid
  "x... x... x... ....", "x... .... x... ....", "x... .... x... ....", "x... .... x... ....",
  "x... .... x... ....", "x... .... x... ....", ".... .... .... ....", ".... .... .... ....",
];
const CORNERS = SCORE.flatMap((bar, i) => [...bar.replaceAll(" ", "")].flatMap((c, n) => (c === "x" ? [START + i * 4 + n / 4] : [])));

// Jumps, each from one beat: beats in the air, height gained and how high.
const JUMPS = [
  [49, 0.75, 0, 2.2],
  [81.25, 1, 1, 1.4], [89.25, 1, 0.9, 1.3], [97.25, 1, 0.8, 1.2], [105, 1, -2.7, 0.9],
  [177, 1, 1.4, 1.6], [185, 0.75, 1.4, 1.6], [193, 0.75, 1.4, 1.6], [201, 0.75, 1.4, 1.6],
  [209, 1, -2.9, 1.8], [225.25, 1, -2.7, 1.2], [257.25, 1, 0, 2],
];
const GEMS = [10, 33, 59, 70, 100.5, 134, 166.5, 182.5, 238, 287];
const CROWNS = [94, 153, 217];

// How a piece of path arrives, from `u` = 1 (still away) down to 0 (in place), as
// [dx, dy, dz, rx, ry, rz, size]. One list is filled over and over.
const POSE = [0, 0, 0, 0, 0, 0, 1];
const pose = (dx, dy, dz, rx, ry, rz, size = 1) => {
  POSE[0] = dx;
  POSE[1] = dy;
  POSE[2] = dz;
  POSE[3] = rx;
  POSE[4] = ry;
  POSE[5] = rz;
  POSE[6] = size;
  return POSE;
};
const side = (i) => (i % 2 ? 1 : -1);
const R = Math.SQRT1_2;
// spins up out of the ground like a fairground plate
const plate = (u) => pose(0, -u * 2 + Math.sin(u * Math.PI) * 1.6, 0, 0, u * u * Math.PI * 2, 0, 1 - u * 0.85);
// comes up out of the lake, tipping as it breaks the surface
const surface = (u, i) => pose(0, -u * u * 5 + Math.sin(u * Math.PI) * 0.35, 0, u * 0.7 * side(i), 0, u * 0.5 * side(i + 1));
// swings in from the side like a pirate ship
const swing = (u, i) => {
  const a = u * u * 1.5 * side(i), o = Math.sin(a) * 9 * R;
  return pose(o, (1 - Math.cos(a)) * 9, -o, a * 0.7, 0, a * 0.7, 1 - u * 0.3);
};
// unfolds like paper, turning flat
const fold = (u, i) => pose(0, u * 1.2, 0, i % 2 ? u * 1.57 : 0, 0, i % 2 ? 0 : u * 1.57, 1 - u * 0.6);

const rises = (from, to, how) => ({ from, to, how, ahead: 8, over: 3, depth: 10 });

const within = (list, a, b) => list.filter((v) => v >= a && v < b).map((v) => v - a);
const at = (beat) => ({ beat });

export default {
  id: "dazzling",
  name: "Dazzling",
  blurb: "A funfair into a night of fireworks.",
  seed: 418,
  bpm: BPM,
  speed: 11.5,
  width: 2.9,
  start: START,
  dir: 1,

  track: [START, ...CORNERS].map((from, i, all) => {
    const to = all[i + 1] ?? END;
    const jump = JUMPS.find(([b]) => b > from && b < to);
    return {
      b: to - from,
      gem: within(GEMS, from, to),
      lantern: within(CROWNS, from, to)[0],
      ...(jump && { jump: [jump[0] - from, ...jump.slice(1)] }),
    };
  }),

  // The path arrives just ahead of the line, a different way in each part of the fair.
  rise: [
    rises(12, 48, plate), rises(52, 80, surface), rises(84, 112, swing), rises(114, 142, fold),
    rises(142, 176, plate), rises(178, 208, swing), rises(214, 286, surface),
  ],

  stage: "dazzling",
  ground: -0.65,
  pyramid: "b",
  peak: [32, 27],
  faces: { first: "#ffcf5a", second: "#ff5fa8", foot: "#fff4cf" },
  slabs: [[0, 0.65], [48, 0.4], [144, 0.65], [208, 0.4]],
  water: [
    { y: -0.55, from: 48, to: 144, flood: 3, ebb: 4, swell: 0.8, glint: 0.35 },
    { y: -0.55, from: 208, flood: 3, swell: 0.8, glint: 0.35 },
  ],
  // The paving of the two dry stretches, which ends a fall with a crash.
  bed: [{ y: -0.65, from: 0, to: 48 }, { y: -0.65, from: 144, to: 208 }],
  sun: [-30, 17, 6],
  shade: 0.6,

  scenes: [
    { ...at(START), look: "fairroad" },
    { ...at(-5), look: "fairsun", over: 8 },
    { ...at(14), look: "fairrose", over: 12 },
    { ...at(48), look: "fairlake", over: 1 },
    { ...at(78), look: "fairtwilight", over: 4 },
    { ...at(111), look: "fairtunnel", over: 3 },
    { ...at(143), look: "fairwheel", over: 3 },
    { ...at(208), look: "fairshow", over: 1.5 },
    { ...at(274), look: "fairquiet", over: 14 },
  ],
  // [beat, colour, how much]: a flash on each drop
  veil: [
    [START, "#ffffff", 0], [49.25, "#e8d8ff", 0], [50, "#e8d8ff", 0.35], [50.25, "#e8d8ff", 0.35], [51.25, "#e8d8ff", 0],
    [207.25, "#ffe9c8", 0], [208, "#ffe9c8", 0.35], [208.5, "#ffe9c8", 0.35], [209.25, "#ffe9c8", 0],
  ],
  // beat, yaw, pitch, distance, lead
  flight: [
    [-24, 45, 26, 21, 6], [-16, 45, 29, 19, 5], [-10, 40, 34, 18, 5], [-4, 45, 34, 17, 5], [0, 45, 33, 16, 5], [6, 45, 34, 17, 5], [14, 42, 42, 18, 5], [22, 30, 45, 19, 5], [30, 36, 40, 19, 5],
    [38, 58, 42, 19, 5], [46, 50, 38, 18, 5], [50, 45, 34, 20, 6],
    [58, 62, 37, 20, 6], [68, 58, 40, 20, 5], [78, 40, 45, 20, 5],
    [86, 28, 42, 21, 5], [98, 26, 38, 22, 5], [108, 40, 40, 19, 5],
    [116, 45, 36, 15, 5], [128, 45, 33, 14.5, 5], [140, 45, 36, 15, 5],
    [146, 45, 50, 17, 4], [160, 55, 44, 19, 5], [172, 56, 38, 20, 5],
    [180, 62, 36, 21, 5], [192, 60, 38, 22, 5], [204, 48, 42, 21, 5], [208.5, 45, 40, 21, 5],
    [208.5, 45, 27, 18, 7], [216, 45, 29, 20, 7], [224, 34, 33, 20, 6], [232, 30, 42, 20, 5],
    [240, 52, 36, 21, 6], [248, 60, 31, 21, 6], [256, 45, 34, 22, 6], [264, 45, 38, 22, 5],
    [272, 45, 34, 25, 6], [280, 38, 34, 23, 6],
    [288, 45, 34, 25, 6], [294, 45, 32, 27, 6], [300, 45, 27, 30, 6], [306, 45, 22, 33, 6], [322, 45, 20, 34, 6],
  ],

  song: { src: soundUrl("kei-morimoto-dazzling"), from: 6.977, fade: 6 },
};
