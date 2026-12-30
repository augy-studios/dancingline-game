// Skyline: from a fishing harbour at dawn, up through the city to above the clouds.
// Beats count from the first beat of the level, 32 beats into the song.

import { soundUrl } from "../sound-files.js";

const CORNERS = [
  4, 8, 12, 14, 16, 20, 24, 28, 30,
  32, 34, 36, 39, 40, 42, 43, 44, 46, 48, 50, 52, 55, 56, 58, 59, 60, 62,
  64, 66, 68, 71, 72, 74, 76, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 90,
  96, 97, 98, 99.5, 101.5, 102.5, 104, 106, 107.5, 110.5, 112, 113, 114, 115.5, 117.5, 118.5,
  120, 122, 123.5, 126.5, 128, 129, 130, 131.5, 133.5, 134.5, 136, 138, 139.5, 142.5,
  144, 145, 146, 147.5, 149.5, 150.5, 152, 154, 155.5, 158.5,
  160, 164, 168, 172, 176, 178, 180, 182, 184, 188, 190,
  192, 194, 195, 198, 199, 200, 202, 204, 205, 206.5, 208, 210, 211, 214, 215, 216, 218, 220, 221, 222.5,
  224, 226, 228, 230, 231, 232, 234, 235, 236, 238, 240, 242, 244, 246, 247, 248, 250, 251, 252, 254,
  256, 258, 260, 263, 264, 266, 268, 271, 272, 273, 274, 275, 276, 277, 278, 280,
  288, 289, 290, 291.5, 293.5, 294.5, 296, 298, 299.5, 302.5, 304, 305, 306, 307.5, 309.5, 310.5,
  312, 314, 315.5, 318.5, 320, 321, 322, 323.5, 325.5, 326.5, 328, 330, 331.5, 334.5,
  336, 337, 338, 339.5, 341.5, 342.5, 344, 345, 346, 347.5, 349, 352,
];
const END = 358;

// Where each jump starts: beats in the air, how far up, how high
const JUMPS = {
  25: [1.6, 0, 1.6], 36.7: [1.3, 1, 2], 52.7: [1.3, 1, 2], 68.7: [1.4, 1, 2], 76.7: [1.4, 1, 2], 91: [4, 3, 5],
  108: [1.5, 0, 1.8], 124: [1.5, 1, 2.4], 140: [1.5, 0, 1.8], 156: [1.5, 1.5, 2.4],
  165: [1.8, 0.8, 2], 173: [1.8, 0.8, 2], 185: [1.8, 1, 2.2],
  195.5: [1.8, 1.5, 3], 211.5: [1.8, 1.5, 3], 260.7: [1.4, 1.5, 2.4], 268.7: [1.4, 1.5, 2.4], 281.3: [5, 5, 7.5],
  300: [1.5, 0, 1.8], 316: [1.5, 1, 2.4], 332: [1.5, 0, 1.8],
};

const GEMS = [6, 26, 45, 93.5, 109, 141, 174, 212, 283.8, 333];
const CROWNS = [100.5, 191, 287.3];

const within = (list, a, b) => list.filter((v) => v >= a && v < b).map((v) => v - a);

export default {
  id: "skyline",
  name: "Skyline",
  blurb: "From the fishing boats at dawn, up over the roofs to the top of the clouds.",
  difficulty: 4,
  seed: 409,
  bpm: 167,
  speed: 11,
  width: 3,
  dir: 1,

  track: [0, ...CORNERS].map((b, i) => {
    const to = CORNERS[i] ?? END;
    const at = Object.keys(JUMPS).map(Number).find((v) => v >= b && v < to);
    const seg = { b: to - b, gem: within(GEMS, b, to), lantern: within(CROWNS, b, to)[0] };
    if (at !== undefined) seg.jump = [at - b, ...JUMPS[at]];
    return seg;
  }),

  // The path arrives just ahead of the line: out of the water, from the sky, rolling over, out of the cloud
  rise: [
    { from: 8, to: 31, ahead: 5, over: 2, depth: 5 },
    { from: 40, to: 88, ahead: 5, over: 2, depth: -9 },
    { from: 97, to: 158, ahead: 5, over: 2, depth: 4, roll: true },
    { from: 160, to: 191, ahead: 5.2, over: 2.2, depth: -11 },
    { from: 225, to: 255, ahead: 5.2, over: 2.2, depth: 14 },
    { from: 289, to: 350, ahead: 5.5, over: 2.4, depth: 10 },
  ],

  stage: "skyline",
  pyramid: "b",
  peak: [30, 24],
  faces: { first: "#ffe6ae", second: "#e98f6b", foot: "#fff3da" },
  slabs: [[0, 0.5]],
  ground: -34,
  water: { y: -1.5, from: -99, to: 34, swell: 0.6, glint: 0.5 },
  // Falling off above the street ends on its cobbles and steps
  bed: [{ y: -1.1, from: 31, to: 55 }, { y: -0.2, from: 55, to: 70.5 }, { y: 0.8, from: 70.5, to: 78.5 }, { y: 1.6, from: 78.5, to: 90 }],
  veil: [[0, "#ffffff", 0], [282.6, "#fff4f0", 0], [284, "#fff4f0", 0.7], [286.4, "#fff4f0", 0]],
  sun: [22, 24, -14],
  gem: "#ffe93a",

  scenes: [
    { beat: 0, look: "harbourDawn" },
    { beat: 31, look: "oldStreet", over: 2 },
    { beat: 92, look: "rooftops", over: 4 },
    { beat: 158, look: "craneNoon", over: 4 },
    { beat: 192, look: "towers", over: 3 },
    { beat: 224, look: "glassway", over: 3 },
    { beat: 262, look: "cloudMist", over: 8 },
    { beat: 283, look: "aboveClouds", over: 5 },
    { beat: 336, look: "lastLight", over: 8 },
  ],
  // beat, yaw, pitch, distance, lead
  flight: [
    [-8, 45, 46, 17, 3], [8, 45, 46, 17, 3], [16, 36, 42, 17, 3], [26, 52, 44, 18, 3], [32, 45, 52, 16, 2.5],
    [48, 34, 50, 16, 2.5], [64, 52, 48, 16.5, 3], [78, 40, 46, 17, 3], [88, 30, 40, 18, 3.5], [92, 32, 34, 20, 4], [97, 45, 42, 18, 3],
    [112, 58, 40, 18, 3], [128, 34, 42, 18, 3], [144, 56, 40, 18.5, 3], [156, 50, 36, 19, 3], [162, 64, 30, 21, 4], [176, 40, 34, 22, 4],
    [188, 45, 44, 19, 3], [200, 54, 46, 18, 3], [216, 36, 46, 18, 3], [226, 45, 54, 17, 2.5], [240, 28, 52, 17, 2.5], [254, 45, 44, 18, 3],
    [266, 56, 34, 19, 3], [278, 45, 30, 19, 3], [284, 45, 20, 22, 5], [290, 45, 28, 22, 5], [304, 62, 32, 22, 4], [320, 30, 30, 23, 4],
    [334, 52, 32, 22, 4], [344, 45, 28, 22, 5], [350, 45, 22, 24, 5], [358, 45, 17, 27, 5], [370, 45, 12, 30, 5],
  ],

  // `from` is where in the recording the level starts.
  song: { src: soundUrl("kei-morimoto-skyline"), from: 11.53, fade: 5 },
};
