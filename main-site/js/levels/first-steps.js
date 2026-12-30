// A short, slow introduction: wide path, one jump, one lantern.
// A duckling wakes at dawn and walks with the line to its family by the pyramid.

import { grounds, water } from "./first-steps-ground.js";

export default {
  id: "first-steps",
  name: "First Steps",
  blurb: "A tutorial level.",
  difficulty: 1,
  seed: 11,
  bpm: 100,
  speed: 10,
  width: 3.4,
  teaches: true,

  track: [
    4, 4,
    2, 2, { b: 4, gem: 2 },
    2, 2, 2, 2,
    { b: 4, lantern: 2 }, 2, 2,
    { b: 4, jump: [1, 1], gem: 1.5 }, 2, 2,
    1, 1, 2, { b: 4, gem: 2 },
  ],

  hints: [
    { beat: 0, until: 7, text: "Tap to turn at each corner" },
    { beat: 8, until: 15, text: "Every note of the tune is a turn" },
    { beat: 24, until: 27, text: "Collecting crowns saves your checkpoint" },
    { beat: 32, until: 35, text: "Orange pads make you jump" },
  ],

  scenes: [
    { beat: 0, look: "meadowDawn" },
    { beat: 1, look: "meadowDay", over: 13 },
    { beat: 32, look: "meadowGold", over: 6 },
  ],
  stage: "first",
  grounds,
  water,
  camera: [
    { beat: 0, yaw: 45, pitch: 50, dist: 37 },
    { beat: 30, yaw: 40, pitch: 44, dist: 39, over: 8 },
  ],

  song: {
    root: 48,
    scale: "major",
    chords: [0, 4, 5, 3],
    parts: [
      { beat: 0, pad: 1 },
      { beat: 8, pad: 1, bass: 0.8, hat: 1 },
      { beat: 24, pad: 1, bass: 1, hat: 1, kick: 1 },
      { beat: 40, pad: 1, bass: 1, hat: 1, kick: 2, arp: 1 },
    ],
  },
};
