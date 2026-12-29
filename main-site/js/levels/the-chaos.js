// The Chaos. Corners were timed from a recording of the official level.
// The first corner is 1.625 beats in, so every beat below is counted from there.

import { soundUrl } from "../sound-files.js";

const START = 1.625;
const at = (beat) => beat + START;
const from = (beat, list) => list.map((b) => beat + b);

const slow = [0, 1.5, 3, 4.5, 5, 5.5];
const quick = [0, 0.75, 1, 1.25, 1.5, 2.25, 2.5, 2.75, 3, 3.75, 4, 4.25, 4.5, 5, 5.5];
const zigzag = [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5];
const CORNERS = [
  ...[0, 6, 12, 18].flatMap((b) => from(b, slow)),
  ...[24, 30, 36].flatMap((b) => from(b, quick)),
  ...from(42, [0, 0.75, 1, 1.25, 1.5, 2.25, 2.625, 3, 3.75, 4.5]),
  ...from(48, [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 3, 3.75, 4, 4.25, 4.5, 5, 5.5]),
  ...from(54, [0, 0.5, 1, 1.5, 5.25, 5.75]),
  ...from(60, [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75]),
  67.75, 69, 70.5,
  ...[72, 78, 84, 90].flatMap((b) => from(b, quick)),
  ...from(96, zigzag), 100.5, 102.25, 106.75,
  ...from(108, zigzag), 112, 114, 115.5, 117, 117.75, 118.5, 119.25,
  ...from(120, zigzag), 123.5, 124.25, 124.75, 126, 127.5, 129, 130.5,
  ...from(132, zigzag), 135.5, 136.25, 136.75, 138, 139.5, 141, 141.75, 142.5, 143.25,
  ...[144, 150, 156, 162, 168, 174].flatMap((b) => from(b, quick)),
  180, 180.5,
];
const END = 185;

const GEMS = [12, 25.4, 34.4, 48.6, 61.4, 79.4, 109.4, 133.4, 162, 179.7];
const CROWNS = [66.7, 100.95, 181.4];
// From, to and how high
const JUMPS = [[56.9, 58.9, 4], [62.6, 66.1, 5], [99.2, 100.05, 1.6], [104, 105.15, 2], [107.05, 107.75, 1.2], [110.8, 111.7, 1.8]];
const BARS = { 100.5: [2.6, 0], 102.25: [0, 1.2], 112: [3, 0] };

const within = (list, a, b) => list.filter((v) => v >= a && v < b).map((v) => v - a);

export default {
  id: "the-chaos",
  name: "The Chaos",
  blurb: "Blocks, beams and cliffs, all of them on the move.",
  difficulty: 5,
  seed: 91,
  bpm: 102,
  speed: 10,
  width: 3.2,
  dir: 1,

  track: [START, ...CORNERS.map((b, i) => {
    const to = CORNERS[i + 1] ?? END;
    const jump = JUMPS.find(([j]) => j >= b && j < to);
    return {
      b: to - b,
      w: b >= 78 ? 2.2 : undefined,
      gem: within(GEMS, b, to),
      lantern: within(CROWNS, b, to)[0],
      jump: jump && [jump[0] - b, jump[1] - jump[0], 0, jump[2]],
      over: BARS[b],
    };
  })],

  stage: "chaos",
  pads: false,
  ground: -34,
  ink: "#3b2a16",
  pyramid: "a",
  slabs: [[0, 0.5], [at(66), 1.6], [at(114.5), null]],
  rails: [[at(67), at(77.4)]],
  rise: [
    { from: at(2), to: at(67), ahead: 3.2, over: 2.2, depth: -34 },
    { from: at(67), to: at(78), ahead: 1.6, over: 0.6, depth: 1 },
    { from: at(78), to: at(115), ahead: 7, over: 3, depth: 18 },
  ],
  fog: [4, 78],
  sun: [4, 34, -8],
  haze: [
    { beat: 0, low: -12, high: 0.5, near: 8, far: 60 },
    { beat: at(77), low: -28, high: -3, near: 22, far: 74 },
    { beat: at(114), low: -34, high: -10, near: 24, far: 78 },
  ],

  scenes: [
    { beat: 0, look: "golden" },
    { beat: at(44), look: "walled", over: 8 },
    { beat: at(75), look: "golden", over: 3 },
    { beat: at(113), look: "cliffs", over: 3 },
  ],
  camera: [
    { beat: 0, yaw: 45, pitch: 40, dist: 26, fov: 58, lead: 3 },
    { beat: at(10), yaw: 45, pitch: 72, dist: 27, fov: 58, lead: 1, over: 9 },
    { beat: at(40), yaw: 45, pitch: 54, dist: 27, fov: 58, lead: 1, over: 8 },
    { beat: at(48), yaw: 73, pitch: 58, dist: 29, fov: 58, lead: 2, over: 8 },
    { beat: at(65), yaw: 64, pitch: 66, dist: 18, fov: 58, lead: 1, over: 4 },
    { beat: at(71), yaw: 50, pitch: 52, dist: 19, fov: 58, lead: 1, over: 6 },
    { beat: at(78), yaw: 45, pitch: 54, dist: 28, fov: 58, lead: 1, over: 8 },
    { beat: at(114), yaw: 45, pitch: 60, dist: 28, fov: 58, lead: 1, over: 4 },
    { beat: at(133), yaw: -45, pitch: 54, dist: 28, fov: 58, lead: 0, over: 10.5 },
    { beat: at(143.5), yaw: -135, pitch: 56, dist: 29, fov: 58, lead: 0, over: 6.5 },
    { beat: at(159), yaw: -225, pitch: 52, dist: 29, fov: 58, lead: 0, over: 7 },
    { beat: at(166), yaw: -315, pitch: 62, dist: 30, fov: 58, lead: 0, over: 10 },
  ],

  song: { src: soundUrl("the-chaos") },
};
