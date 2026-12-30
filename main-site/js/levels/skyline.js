// Skyline: from a fishing harbour at dawn, up through the city to above the clouds.
// Beats count from the first beat of the level, 32 beats into the song.

import { soundUrl } from "../sound-files.js";
import grounds from "./skyline-ground.js";

// Mostly on the notes of the lead melody, sixteen beats to a row
const CORNERS = [
  2, 2.5, 3.5, 4, 5.5, 8, 10, 11.5, 12, 13.5,
  16, 18, 19.5, 20, 21.5, 24, 27, 28, 29.5, 30, 31,
  32, 32.5, 33.5, 34, 35, 36, 38.5, 39, 40, 41.5, 42, 43, 44, 44.5, 45.5, 46.5, 47,
  48, 49.5, 50, 51, 52, 54.5, 55.5, 56, 57.5, 58, 59, 60, 60.5, 61.5, 62.5, 63,
  64, 64.5, 66, 67, 68, 70.5, 71.5, 72, 73.5, 74, 75, 76, 78.5, 79,
  80, 81, 82, 83, 84, 84.5, 85.5, 86, 87, 87.5, 89, 89.5, 90.5,
  96, 96.5, 98, 99, 100, 101.5, 102.5, 103, 104, 105.5, 106, 107, 110.5, 111,
  112, 113, 114, 115, 116, 117.5, 118.5, 119.5, 121, 122, 123, 126, 127,
  128, 129, 130, 131, 132, 132.5, 133.5, 134.5, 135.5, 137, 137.5, 139, 142.5,
  144, 145, 146, 147, 148, 149, 149.5, 151, 151.5, 153, 153.5, 154.5, 155.5, 158, 159,
  160, 160.5, 161.5, 168, 169, 170, 171.5, 172,
  176, 177, 178, 180, 182, 184, 188, 190,
  192, 194, 195, 198, 199, 200, 201, 202.5, 203.5, 204.5, 206, 207,
  208, 209, 210.5, 214, 215, 216, 217, 218.5, 219.5, 220.5, 222, 223,
  224, 226, 227, 228, 229.5, 230.5, 231.5, 232, 233.5, 234, 235, 236, 236.5, 237.5, 238.5, 239,
  240, 241.5, 242, 243, 244, 245.5, 246.5, 247.5, 248, 249.5, 250, 251, 252, 252.5, 253.5, 254.5, 255,
  256.5, 257, 258, 259, 260, 262.5, 263.5, 264, 265.5, 266, 267, 268, 270.5, 271,
  272, 273.5, 274, 275, 276, 276.5, 277.5, 278, 279, 279.5, 281,
  288, 288.5, 290, 291, 292, 293.5, 294.5, 295, 296, 297.5, 298, 299, 302.5, 303,
  304, 305, 306, 307, 308, 309.5, 310.5, 311.5, 313, 314, 315, 318, 319,
  320, 321, 322, 323, 324, 324.5, 325.5, 326.5, 327.5, 329, 329.5, 331, 334.5,
  336, 337, 338, 339, 340, 341, 341.5, 343, 343.5, 345, 345.5, 346.5, 347.5, 350, 351,
  352,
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
const CROWNS = [100.75, 191, 287.3];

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
  grounds,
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
