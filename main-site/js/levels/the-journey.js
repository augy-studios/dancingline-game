// The Journey. Corners were timed from a recording of the official level.
// The first corner is at 5.17 seconds, so every beat below is counted from there.

import { soundUrl } from "../sound-files.js";

const START = 11.6325;
const at = (beat) => beat + START;

const CORNERS = [
  0, 2, 4, 6, 8, 16, 18, 20, 22, 24, 32, 34, 36, 38, 40, 43, 43.5, 44, 47, 48, 51, 51.5, 52, 55, 56,
  58, 60, 62, 64, 66, 68, 72, 73, 80, 82, 84, 87, 87.5, 88, 96,
  98, 100, 101, 102, 103, 104, 106, 108, 110, 112, 114, 118,
  128, 130, 132, 135, 136.5, 137, 137.5, 138, 138.5, 139, 140.5, 141, 141.5, 142, 142.5, 143, 144, 146, 148,
  151, 152, 153, 153.5, 154, 154.5, 155, 156.5, 157, 157.5, 158, 158.5, 159, 160, 162, 164, 166, 168,
  169, 170, 171, 173, 174, 175, 177, 178, 179, 181, 182.5, 183.5, 184.5, 186.5, 188.5, 190.5, 192.5, 194.5, 196.5,
  198.75, 200, 201.25, 203.5, 205.5, 208.5, 209.5, 218, 220, 222, 225.5, 226, 226.5, 227.5, 228.25, 228.75, 229.25, 229.75,
  231.25, 231.75, 232.25, 232.75, 233.25, 233.75, 235, 237, 239, 241, 243, 245, 247, 249, 251, 253, 255,
  257.25, 258.25, 259.75, 260.75, 261.75, 262.75, 264, 266.25, 267.75, 268.25, 269.25,
];
const END = 275.5;

const GEMS = [8, 34, 53.5, 75.5, 108, 135, 168, 198.5, 222, 268.25];
const CROWNS = [91.25, 148.5, 219];

const within = (list, a, b) => list.filter((v) => v >= a && v < b).map((v) => v - a);

export default {
  id: "the-journey",
  name: "The Journey",
  blurb: "From the ice, over the sea and the sand, up to a garden in the sky.",
  difficulty: 4,
  seed: 137,
  bpm: 135,
  speed: 10,
  width: 3,
  dir: 1,

  track: [START, ...CORNERS.map((b, i) => {
    const to = CORNERS[i + 1] ?? END;
    return { b: to - b, gem: within(GEMS, b, to), lantern: within(CROWNS, b, to)[0] };
  })],

  stage: "journey",
  pyramid: "b",
  peak: [24, 17],
  // The line runs on the water itself, then along a bridge.
  bare: [[0, at(126)], [at(209.4), at(217.4)]],
  slabs: [[0, 0.5], [at(126), 1.2], [at(163), 1.6], [at(217), 1]],
  // Ice and rock on both sides of the channel
  rails: [[0, at(65)], [at(96), at(112)]],
  railGap: 0.3,
  water: [
    { y: -0.35, from: -99, to: at(110), swell: 0.7 },
    { y: -0.35, from: at(110), to: at(124), swell: 1.7 },
  ],
  bed: [{ y: -1, from: at(124), to: at(163) }],
  haze: [
    { beat: at(124), low: -90, high: -60, near: 60, far: 120 },
    { beat: at(163), low: -34, high: -7, near: 40, far: 120 },
    { beat: at(200), low: -30, high: -10, near: 60, far: 170 },
  ],
  sun: [-10, 26, -6],

  scenes: [
    { beat: 0, look: "arctic" },
    { beat: at(62), look: "opensea", over: 4 },
    { beat: at(93), look: "reef", over: 5 },
    { beat: at(110), look: "storm", over: 4 },
    { beat: at(124), look: "ruins" },
    { beat: at(135.2), look: "dunes", over: 0.8 },
    { beat: at(162), look: "canyon", over: 8 },
    { beat: at(209), look: "sky", over: 4 },
  ],
  // [beat, colour, how much]: lightning, the dark between sea and desert, then dust
  veil: [
    [0, "#ffffff", 0], [at(114.9), "#ffffff", 0], [at(115), "#ffffff", 0.75], [at(115.8), "#ffffff", 0],
    [at(117.9), "#ffffff", 0], [at(118), "#ffffff", 0.6], [at(118.5), "#202428", 0.2], [at(121.8), "#050506", 1],
    [at(124.6), "#050506", 1], [at(126.6), "#f4a83e", 0.9], [at(129), "#fdb94c", 0.42], [at(131.4), "#fdb94c", 0.06],
    [at(133.4), "#fdb94c", 0.2], [at(134.7), "#fbc268", 0.6], [at(136.6), "#fdb94c", 0],
  ],
  camera: [
    { beat: 0, yaw: 45, pitch: 44, dist: 25, fov: 58, lead: 0 },
    { beat: at(-6), yaw: 46, pitch: 39, dist: 32, fov: 58, lead: 1, over: 7 },
    { beat: at(12), yaw: 34, pitch: 36, dist: 32, fov: 58, lead: 1, over: 6 },
    { beat: at(21), yaw: 47, pitch: 38, dist: 31, fov: 58, lead: 1, over: 6 },
    { beat: at(56), yaw: 55, pitch: 38, dist: 25, fov: 58, lead: 1, over: 5 },
    { beat: at(63), yaw: 70, pitch: 13, dist: 25, fov: 58, lead: 1, over: 4 },
    { beat: at(77), yaw: 62, pitch: 27, dist: 31, fov: 58, lead: 2, over: 6 },
    { beat: at(94), yaw: 45, pitch: 50, dist: 24, fov: 58, lead: 1, over: 5 },
    { beat: at(112), yaw: 50, pitch: 18, dist: 30, fov: 58, lead: 2, over: 4 },
    { beat: at(124), yaw: 45, pitch: 35, dist: 31, fov: 58, lead: 1 },
    { beat: at(134), yaw: 47, pitch: 36, dist: 24, fov: 58, lead: 1, over: 4 },
    { beat: at(158), yaw: 53, pitch: 27, dist: 21, fov: 58, lead: 2, over: 6 },
    { beat: at(170), yaw: 70, pitch: 33, dist: 27, fov: 58, lead: 1, over: 5 },
    { beat: at(176), yaw: 128, pitch: 48, dist: 26, fov: 58, lead: 0, over: 3.5 },
    { beat: at(180), yaw: 90, pitch: 22, dist: 40, fov: 58, lead: 1, over: 3.5 },
    { beat: at(196), yaw: 48, pitch: 44, dist: 20, fov: 58, lead: 1, over: 5 },
    { beat: at(204), yaw: 50, pitch: 22, dist: 50, fov: 58, lead: 3, over: 7 },
    { beat: at(217), yaw: 45, pitch: 31, dist: 29, fov: 58, lead: 2, over: 6 },
    { beat: at(256), yaw: 45, pitch: 29, dist: 42, fov: 58, lead: 4, over: 12 },
  ],

  song: { src: soundUrl("the-journey") },
};
