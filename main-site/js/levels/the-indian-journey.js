// The Indian Journey. Corners were timed from a recording of the official level.
// The first corner is at 2.11 seconds, so every beat below is counted from there.

import { soundUrl } from "../sound-files.js";
import grounds, { SHIFT } from "./the-indian-journey-ground.js";

const START = 2.813;
const at = (beat) => beat + START;
// A spot set down past the lighthouse, moved over with the rest of the level
const past = ({ at: [x, y, z], ...mark }) => ({ ...mark, at: [x + SHIFT[0], y, z + SHIFT[1]] });

const CORNERS = [
  -0.08, 0.27, 0.56, 1.4, 2, 4.07, 4.32, 4.55, 5, 5.52, 6.47, 7.05, 7.79, 8.14, 8.43, 9.35, 10.03, 13.25, 14.25,
  15.25, 16.25, 17, 17.75, 18, 19.5, 20, 21, 21.75, 22, 23.5, 24, 24.75, 25.75, 26, 27.5, 28, 29, 29.75, 30, 31.5, 32,
  33, 33.5, 33.875, 34, 34.5, 35, 35.375, 35.5, 36, 36.5, 36.875, 37, 37.5, 38, 38.375, 38.5, 39, 39.5, 40, 40.5, 41,
  41.875, 42.25, 43.5, 44, 45, 45.75, 46, 47.5, 48, 49, 49.75, 50, 51.75, 52.25, 53.25, 53.75, 54.25, 54.75, 55.25,
  55.75, 56.25, 57.25, 57.875, 58, 59.75, 60.25, 61.75, 62.25, 62.75, 63.25, 63.75, 64.25, 64.75, 65.25, 66, 66.25, 67.75, 68.25,
  69.25, 70, 70.25, 71.75, 72.25, 73.25, 74, 74.25, 75.75, 76.25, 77.75, 78.25, 78.75, 79.25, 79.75, 80.25, 80.75,
  81.25, 83.25, 83.5, 84, 84.5, 85.25, 85.5, 86, 86.5, 87.25, 87.5, 88, 88.5, 89, 91.25, 91.5, 92, 92.5, 93.25, 93.5,
  94, 94.5, 95.25, 95.5, 96, 96.5, 97.25, 102.75, 103, 103.75, 104, 104.75, 105, 105.5, 108, 108.75, 109.25, 110,
  110.25, 110.5, 110.75, 111.25, 111.5, 111.75, 112.25, 112.5, 113.25, 114.25, 115.25, 116.25, 117.25, 118, 118.25,
  119, 119.75, 120.25, 121.25, 122, 122.25, 123.75, 124.25, 125.5, 126, 126.25, 127.75, 128.25, 129.25, 130, 130.25,
  131.75, 132.25, 133.25, 134.5, 136.25, 136.75, 137.5, 137.75, 138.25, 139.75, 140.25, 140.75, 141.25, 141.75, 142,
  142.25, 142.75, 143.25, 143.5, 144, 144.5, 144.75, 145.25, 146, 146.5, 146.75, 147.25, 148, 148.5, 148.75, 150.5,
  151, 151.25, 152.5, 153, 153.25, 153.75, 154, 155, 155.25, 158.5, 158.75, 159.25, 160.75, 161.25, 162, 162.75,
  163.25, 166.25, 166.75, 168.25, 168.75, 170.25, 171, 171.75, 172.25, 173.25, 174, 174.25, 175.75, 176.25, 177.25,
  178, 178.25, 179.5, 180, 181, 181.25, 182.25, 182.5, 183, 184.25, 185.5, 186, 186.25, 187.75, 188.25, 189.5, 190,
  190.5, 190.75, 191.25, 192, 192.5, 192.75, 193.25, 194, 194.25, 195.75, 196.25, 197.25, 198.25, 199, 199.5, 200.5,
  201.25, 202, 202.25, 203.75, 204.25, 205.25, 205.5, 206, 207.25, 207.5, 208.25, 208.75, 210, 210.25, 210.5, 210.75,
  212, 212.25, 212.75, 213, 213.5, 214, 215.25, 216.25,
];
const END = 219.5;

const GEMS = [10.5, 50.5, 60.4, 74, 128, 149.4, 166, 183, 198.6, 215];
const CROWNS = [43.25, 127.5, 187];

// Where the line leaves the ground: take off, landing, height gained, height of the leap
const JUMPS = [
  [50.25, 51.5, -2], [58.65, 59.35, 0, 2.3], [60.55, 61.35, 0, 2.4], [66.6, 67.5, 0, 3], [74.35, 75.5, 0, 3], [76.6, 77.6, 0, 3],
  [89.6, 91.1, 0, 3], [117.5, 117.9, 0], [149.45, 150.3, 0],
];

// Small steps the line drives up through the straw, from the farm to the town's ground
const STEP_UP = 0.125;
const STEPS = [13.25, 14.25, 15.25].flatMap((b) => [0.1, 0.3, 0.5, 0.7].map((k) => b + k))
  .concat([16.25, 17].flatMap((b) => [0.1, 0.25, 0.4, 0.55].map((k) => b + k)));

const within = (list, a, b) => list.filter((v) => v >= a && v < b).map((v) => v - a);

const corners = [-START, ...CORNERS, END];
const track = corners.slice(0, -1).map((a, i) => {
  const b = corners[i + 1];
  const jump = JUMPS.find(([from]) => from >= a && from < b);
  const steps = within(STEPS, a, b);
  return {
    b: b - a,
    ...(steps.length && { drop: steps.map((at) => [at, -STEP_UP]) }),
    gem: within(GEMS, a, b),
    lantern: within(CROWNS, a, b)[0],
    ...(jump && { jump: [jump[0] - a, jump[1] - jump[0], jump[2], jump[3]] }),
  };
});

export default {
  id: "the-indian-journey",
  name: "The Indian Journey",
  blurb: "Past farms and ships, through glowing caves and busy streets, to a white palace.",
  difficulty: 5,
  seed: 80,
  bpm: 80,
  speed: 12,
  width: 2,
  dir: 1,
  track,
  stage: "indian",
  // low over the farm, high from the harbour on, low again while the city's festival starts
  sun: [[-99, [20, 26, -7]], [at(50.7), [-8, 34, 16]], [at(125.5), [-18, 24, 6]], [at(149.5), [-8, 34, 16]]],
  doors: [at(217.6), at(220.8)], // the palace doors
  // Percentages set on scenery instead of beside the path
  marks: {
    1: { at: [116.5, 7.05, 96], turn: -Math.PI * 0.75, size: 5.5 }, // the step of the first house
    4: past({ at: [347.4, 0.42, 413], turn: -Math.PI * 0.75, size: 2.4 }), // the pale rock at the cave mouth
    5: past({ at: [443.36, 1.64, 543.2], turn: -2.6, size: 1.3 }), // the big statue's plinth
    6: past({ at: [543.6, 0.3, 652], turn: -1.57, size: 2.4, beat: at(130) }), // the street as the festival begins
    7: past({ at: [632.4, 0.3, 726], turn: -3.15, size: 3, beat: at(149) }),
    9: past({ at: [786, 0.14, 977.3], turn: Math.PI * 1.25, size: 2.2 }), // the garden terrace
  },
  crownMarks: { 1: past({ at: [533.4, 0.3, 640.4], turn: 3.14, size: 0.9, beat: at(127.5) }) }, // the city street
  slabs: [[at(149.8), 1.6], [at(188), null]], // thin over the stepwell

  // The harbour's sea, on past its last deck, and the channel in the garden. The stages draw both.
  water: [
    { y: -2.6, from: at(51), to: at(77.6), swell: 0.2, glint: 0.1, hidden: true },
    { y: -2.6, from: at(77.6), to: at(82), hidden: true, plain: true },
    { y: -0.1, from: at(186), hidden: true, plain: true },
  ],
  grounds,
  // the garden draws the way into the palace itself, so there is no apron under it
  apron: false,
  walled: [at(98), at(117.25)], // the red cave

  scenes: [
    { beat: 0, look: "farm" },
    { beat: at(17), look: "village", over: 3 },
    { beat: at(49.8), look: "harbour", over: 1.5 },
    { beat: at(80), look: "cavedusk", over: 1 },
    { beat: at(81), look: "cavemouth", over: 1.2 },
    { beat: at(82.2), look: "bluecave", over: 1.2 },
    { beat: at(91), look: "redcave", over: 5 },
    { beat: at(105), look: "embers", over: 6 },
    { beat: at(117.25), look: "station", over: 0 },
    { beat: at(125.5), look: "city", over: 0 },
    { beat: at(133), look: "festive", over: 4 },
    { beat: at(142), look: "festplum", over: 7 },
    { beat: at(149.5), look: "stepwell", over: 3 },
    { beat: at(183), look: "palace", over: 5 },
  ],
  // How the camera moves: beat, yaw, pitch, distance and how far it looks ahead.
  flight: [
    [-2.82, 50, 50, 28], [0, 50, 50, 28], [2, 50, 50, 28], [4, 50, 50, 28], [6, 50, 50, 28], [8, 50, 50, 29], [10, 48, 51, 29],
    [12, 46.5, 52, 29], [14, 45.5, 54, 30], [16, 45.4, 57, 18.2, -0.5, 54], [17, 45, 57, 20], [18, 45.5, 61, 54],
    [20, 46, 66, 55], [22, 44.5, 71, 49], [24, 43.7, 72.7, 55.4], [25, 42, 79, 48], [25.5, 43, 79, 33], [26, 43, 79, 32],
    [28, 46, 74, 31], [30, 43, 73, 28], [32, 40, 68, 27], [34, 41, 52, 27], [34.5, 42, 48, 43], [35.5, 43, 42, 42],
    [36, 46.4, 46.6, 35.7], [37, 45, 42, 25], [37.5, 46, 43, 39], [38.25, 47, 44, 39], [39, 48, 46, 23], [40, 50, 48, 22],
    [42, 51, 60, 26], [44, 46.5, 75, 32.5], [46, 45, 76, 32], [48, 46, 79, 36], [49, 42.1111, 70.6667, 30.8889],
    [49.8, 43, 68, 30], [51, 47, 40, 17], [52, 49, 34, 14], [54, 56, 31, 17], [56, 66, 30, 21], [58, 85, 30, 27],
    [60, 112, 33, 34], [62, 142, 39, 37], [64, 165, 46, 37], [66, 159, 43, 35], [68, 148, 41, 33, 2], [70, 118, 40, 36, 0],
    [72, 86, 39, 38, -1], [74, 62, 32, 37], [76, 46, 26, 35], [78, 46, 28, 34], [80, 46, 30, 33], [82, 45, 33, 35],
    [84, 45, 36, 38], [86, 44, 42, 38], [89, 44, 31, 34], [92, 52, 23, 36], [94, 58, 24, 39], [96, 60, 30, 41], [98, 54, 40, 43],
    [100, 44, 36, 40], [101.5, 46, 36, 33], [103, 55, 30, 28], [104, 60, 24, 24], [106, 62, 32, 28], [108, 57, 34, 28],
    [110, 50, 35, 27], [112, 45, 35, 25], [114, 48, 32, 23], [116, 46, 34, 21], [117.25, 45, 35, 22], [117.25, 47, 45, 34],
    [118, 54, 50, 46], [119.5, 69, 66, 46], [121, 90, 57, 46], [123, 107, 47, 45], [124, 108, 44, 46], [124.875, 108, 43, 46],
    // one cut into the city, then a calm ride up the street
    [125.5, 108, 43, 46], [125.5, 45, 52, 30, 8], [128.5, 46, 52, 30, 8], [131.5, 45, 48, 29, 8], [134.5, 45, 43, 29, 9],
    [137.5, 49, 45, 29, 9], [141, 43, 46, 29, 9], [144.5, 41, 47, 29, 9], [147, 45, 54, 28, 8], [149, 45, 66, 22, 8],
    [150.5, 45, 68, 20], [153, 46, 58, 25], [156, 48, 52, 29], [160, 50, 50, 31], [165, 46, 52, 31],
    [170, 40, 48, 32], [175, 42, 50, 31], [180, 48, 52, 33], [186, 46, 48, 32], [191, 45, 52, 32],
    [196, 49, 46, 33], [201, 43, 36, 34], [206, 46, 30, 36], [210, 48, 29, 38], [214, 46, 29, 36],
    [219, 45, 30, 32], [222, 45, 26, 32],
  ].map(([beat, ...view]) => [at(beat), ...view]),

  song: { src: soundUrl("the-indian-journey") },
};
