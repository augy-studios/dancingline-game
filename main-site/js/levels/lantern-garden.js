// The first full level: garden at noon, dusk with jumps, then crystals at night.

export default {
  id: "lantern-garden",
  name: "Lantern Garden",
  blurb: "From a noon garden to a crystal night.",
  difficulty: 3,
  seed: 2024,
  bpm: 120,
  speed: 12,
  width: 2.7,

  track: [
    // Intro, beats 0 to 16
    4, 2, 2,
    { b: 2, gem: 1 }, 2, 2, 2,

    // Garden, 16 to 48
    1, 1, 2,
    1, 1, { b: 2, gem: 1 },
    1, 1, { b: 2, wall: true },
    { b: 4, lantern: 2 },
    1, 1, 1, { b: 1, gem: 0.5 },
    { b: 2, gem: 1 }, 1, 1,
    1, 1, 1, 1,
    1, 1, { b: 2, wall: true },

    // Dusk, 48 to 96
    { b: 3, jump: [1, 1] }, 1,
    1, 1, 2,
    { b: 3, jump: [1, 1], gem: 1.5 }, 1,
    { b: 4, lantern: 2 },
    0.5, 0.5, 1, 2,
    1, 1, 0.5, 0.5, 1,
    { b: 3, drop: [1, 1.5] }, 1,
    1, 1, { b: 2, gem: 1 },
    { b: 3, jump: [1, 1, 1.5], gem: 1.5 }, 1,
    1, 1, 0.5, 0.5, 1,
    0.5, 0.5, 1, 1, 1,
    { b: 4, lantern: 2 },

    // Crystals, 96 to 120
    1, 0.5, 0.5, 1, 1,
    0.5, 0.5, 0.5, 0.5, { b: 2, wall: true },
    1, 0.5, 0.5, { b: 2, gem: 1 },
    0.5, 0.5, 1, 0.5, 0.5, 1,
    0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 1,
    1, 1, { b: 2, gem: 1 },

    // Outro, 120 to 128
    2, 2, { b: 4, gem: 1 },
  ],

  scenes: [
    { beat: 0, look: "garden" },
    { beat: 47, look: "dusk", over: 4 },
    { beat: 94, look: "night", over: 3 },
    { beat: 120, look: "dawn", over: 5 },
  ],
  scenery: [
    { beat: 0, set: "garden" },
    { beat: 48, set: "lanterns" },
    { beat: 95, set: "crystals" },
    { beat: 121, set: "garden" },
  ],
  camera: [
    { beat: 0, yaw: 45, pitch: 50, dist: 34 },
    { beat: 32, yaw: 38, pitch: 46, dist: 34, over: 6 },
    { beat: 48, yaw: 52, pitch: 42, dist: 36, over: 6 },
    { beat: 80, yaw: 45, pitch: 52, dist: 38, over: 6 },
    { beat: 96, yaw: 45, pitch: 58, dist: 34, over: 3 },
    { beat: 120, yaw: 45, pitch: 38, dist: 42, over: 7 },
  ],

  song: {
    root: 50,
    scale: "major",
    chords: [0, 4, 5, 3],
    parts: [
      { beat: 0, pad: 1 },
      { beat: 8, pad: 1, bass: 0.7 },
      { beat: 16, pad: 1, bass: 1, hat: 1, kick: 1 },
      { beat: 32, pad: 1, bass: 1, hat: 1, kick: 2, snare: 1 },
      { beat: 48, pad: 1.2, bass: 1, hat: 1, kick: 1, arp: 1 },
      { beat: 64, pad: 1, bass: 1, hat: 2, kick: 2, snare: 1, arp: 1 },
      { beat: 92, pad: 1.2, arp: 1 },
      { beat: 96, pad: 1, bass: 1.1, hat: 2, kick: 2, snare: 1.2, arp: 1.4 },
      { beat: 120, pad: 1.3, arp: 1 },
    ],
  },
};
