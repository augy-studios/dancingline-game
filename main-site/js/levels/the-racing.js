// The Racing. Corners were timed from a recording of the official level.
// The first corner is 2 beats into the song, so every beat below is counted from there.

import { soundUrl } from "../sound-files.js";

const START = 2;
const at = (beat) => beat + START;

const CORNERS = [
  0, 1, 1.5, 1.75, 3, 4, 4.75, 6.5, 7, 7.25,
  8, 9, 9.5, 9.75, 11, 12, 12.75, 14.5, 15, 15.25,
  16, 17, 17.5, 17.75, 19, 20, 20.75, 22.5, 23, 23.25,
  24, 25, 25.5, 25.75, 27, 28, 28.75, 30, 30.75, 31.5,
  32, 33, 33.5, 33.75, 35, 36, 36.75, 38, 38.75, 39.25, 39.5,
  40, 41, 41.5, 41.75, 43, 44, 44.75, 46, 46.75, 47.25, 47.5,
  48, 49, 49.5, 49.75, 51, 52, 52.75, 54, 54.75, 55.25, 55.5,
  56, 57, 57.5, 57.75, 59, 60, 60.75, 62, 62.25, 62.75, 63.25, 63.5,
  64, 66, 66.25, 66.75, 67.5, 68, 70.5, 71,
  72, 74, 74.25, 74.75, 75.5, 76, 78.5, 79,
  80, 82, 82.25, 82.75, 83.5, 84, 86.5, 87,
  88, 90, 90.25, 90.75, 91.5, 92, 94, 94.25, 94.75, 95.25, 95.5,
  96, 97.75, 98.25, 99, 99.5, 100, 101.75, 102.5, 103,
  104, 105.75, 106.25, 107, 107.5, 108, 109.75, 110.5, 111,
  112, 113.75, 114.25, 115, 115.5, 116, 117.75, 118.5, 119,
  120, 121.75, 122.25, 123, 123.5, 124, 126, 126.25, 126.75,
  128, 129, 129.5, 129.75, 132, 133, 133.75, 134.25, 134.75, 135.25, 135.5,
  136, 137, 137.5, 137.75, 140, 141, 142, 142.5, 142.75, 143.25, 143.5,
  144, 145, 145.5, 145.75, 148, 148.5, 149, 149.75, 150.25, 150.75, 151.25, 151.5,
  152, 153, 153.5, 153.75, 156, 156.5, 157, 158, 158.25, 158.75, 159.25, 159.5,
  160, 161, 161.5, 161.75, 164, 164.75, 165, 165.75, 166.25, 166.75, 167.25, 167.5,
  168, 169, 169.5, 170, 172, 172.75, 173, 174, 174.5, 174.75, 175.25, 175.5,
  176, 177, 177.5, 177.75, 180, 180.5, 181, 181.5, 182.25, 182.75, 183.25, 183.5,
  184, 185, 185.5, 185.75, 187, 188, 189, 190, 190.25, 190.75, 191.25, 191.5,
  192, 192.5, 193, 193.25, 193.75, 194.25, 195, 195.5, 196.5, 197, 197.25, 197.75, 198.5, 199,
  200.5, 201, 201.25, 201.75, 202.25, 203, 203.5, 204.5, 205, 205.25, 205.75, 206.5, 207,
  208.5, 209, 209.25, 209.75, 210.25, 211, 211.5, 212.5, 213, 213.25, 213.75, 214.5, 215,
  216.5, 217, 217.25, 217.75, 218.25, 219, 219.5, 220.5, 221, 221.25, 221.75, 222.5, 223,
  224.5, 225, 225.25, 225.75, 226.25, 227, 227.5, 228.5, 229, 229.5, 229.75, 230.5, 231,
  232.5, 233, 233.25, 233.75, 234.25, 235, 235.5, 236.5, 237, 237.25, 237.75, 238.5, 239,
  240.5, 241, 241.25, 241.75, 242.25, 243, 243.5, 244.5, 245, 245.25, 245.75, 246.5, 247,
  248.5, 249, 249.25, 249.75, 250.25, 251, 251.5, 253.25, 254, 254.25, 254.75, 255.25, 255.5,
];
const END = 256;

const GEMS = [22.5, 49, 73.5, 101.75, 126, 152, 177, 203, 229, 252.5];
const CROWNS = [96.5, 112, 169.5];

const within = (list, a, b) => list.filter((v) => v >= a && v < b).map((v) => v - a);

export default {
  id: "the-racing",
  name: "The Racing",
  blurb: "Flat out, from the desert road to the finish line.",
  difficulty: 5,
  seed: 110,
  bpm: 110,
  speed: 10,
  width: 2.2,
  dir: 1,

  track: [START, ...CORNERS.map((b, i) => {
    const to = CORNERS[i + 1] ?? END;
    return { b: to - b, gem: within(GEMS, b, to), lantern: within(CROWNS, b, to)[0] };
  })],

  stage: "racing",
  gem: "#ee1c24",
  peak: [26, 23],
  checks: true,
  // The line drives on the road itself, free to go anywhere until it hits something.
  bare: [[0, 999]],
  open: [[0, 999]],
  slabs: [[0, 0.3]],
  ground: -0.06,
  sun: [-9, 24, 4],

  scenes: [
    { beat: 0, look: "highway" },
    { beat: at(32), look: "paddock" },
    { beat: at(64), look: "meadowtrack" },
    { beat: at(96), look: "stadium" },
    { beat: at(128), look: "dunewood" },
    { beat: at(144), look: "formula" },
    { beat: at(160), look: "mountain" },
    { beat: at(176), look: "bleached" },
    { beat: at(192), look: "raceday" },
    { beat: at(195.5), look: "racenight", over: 1 }, { beat: at(203.5), look: "raceday", over: 1 },
    { beat: at(207.5), look: "racenight", over: 1 }, { beat: at(215.5), look: "raceday", over: 1 },
    { beat: at(223.5), look: "racenight", over: 1 }, { beat: at(231.5), look: "raceday", over: 1 },
    { beat: at(243.5), look: "racenight", over: 1 }, { beat: at(251.5), look: "raceday", over: 1 },
  ],
  // A low, wide view from behind, then from the side, from the front and back again
  camera: [
    { beat: 0, yaw: 48, pitch: 22, dist: 12.4, tilt: 4.5, fov: 88, lead: 0 },
    { beat: at(32), yaw: 45, pitch: 24, dist: 11, tilt: 5, fov: 88, lead: 0 },
    { beat: at(34.5), yaw: 135, pitch: 48, dist: 14.5, tilt: 23, fov: 88, lead: 0, over: 3 },
    { beat: at(62), yaw: 233, pitch: 27, dist: 19, tilt: -1, fov: 88, lead: 0, over: 2 },
    { beat: at(94.5), yaw: 405, pitch: 25, dist: 9.4, tilt: 1, fov: 88, lead: 0, over: 2.6 },
    { beat: at(128), yaw: 377, pitch: 24, dist: 8.6, tilt: 2, fov: 88, lead: 0 },
    { beat: at(144), yaw: 377, pitch: 23, dist: 10, tilt: 2, fov: 88, lead: 0 },
    { beat: at(160), yaw: 375, pitch: 24, dist: 8.6, tilt: 3, fov: 88, lead: 0 },
    { beat: at(176), yaw: 398, pitch: 30, dist: 9.5, tilt: 7, fov: 88, lead: 0 },
    { beat: at(192), yaw: 405, pitch: 27, dist: 12, tilt: 5.5, fov: 88, lead: 0 },
  ],

  song: { src: soundUrl("the-racing") },
};
