// Scene palettes. Levels refer to these by name.
// Keep `line` and `path` far apart in brightness so the line always reads.

// Gems and crowns look the same on every level.
export const GEM_COLOUR = "#f7f02a";
export const CROWN_COLOUR = "#f0e02c";

export const LOOKS = {
  meadow: {
    sky: "#cdeee4", ground: "#9fd8bd", path: "#fbfff6", line: "#2b6b58",
    a: "#5fb58c", b: "#f6c56b", c: "#8a6a52", sun: "#fff6df", light: 2.5, sky2: 1.7,
  },
  peach: {
    sky: "#ffd9bd", ground: "#f3b595", path: "#fffaf0", line: "#a03e4f",
    a: "#e58a74", b: "#ffe08c", c: "#8f5a52", sun: "#ffe9cf", light: 2.4, sky2: 1.6,
  },
  garden: {
    sky: "#c4e8f4", ground: "#86cdb4", path: "#fffdf2", line: "#d8503f",
    a: "#3f9d78", b: "#ffd166", c: "#7d5f4c", sun: "#fff4d8", light: 2.5, sky2: 1.7,
  },
  dusk: {
    sky: "#f4b39c", ground: "#a86a8c", path: "#fff0de", line: "#3a2a66",
    a: "#7d4273", b: "#ffd27a", c: "#5a3357", sun: "#ffe6cf", light: 2.3, sky2: 1.4,
  },
  night: {
    sky: "#1d2350", ground: "#262d66", path: "#6f7fd0", line: "#ffe27a",
    a: "#59d6e6", b: "#c08bff", c: "#3a438c", sun: "#c9d6ff", light: 2.1, sky2: 1.5,
  },
  dawn: {
    sky: "#f9dfe4", ground: "#c9b6dd", path: "#ffffff", line: "#d8503f",
    a: "#8d8fc9", b: "#ffc98a", c: "#7b6a93", sun: "#fff0dd", light: 2.4, sky2: 1.7,
  },
  keyboard: {
    sky: "#fcfce4", ground: "#fce6bc", path: "#fce3bc", line: "#d89e58",
    a: "#ffffff", b: "#f7e27a", c: "#6d4c36", sun: "#fffdf8", light: 1.9, sky2: 1.9,
  },
  hammers: {
    sky: "#fdfee6", ground: "#fdfee6", path: "#f9deb8", line: "#d89e58",
    a: "#ffffff", b: "#f7e27a", c: "#6d4c36", sun: "#fff8e8", light: 1.9, sky2: 1.9,
  },
};

Object.assign(LOOKS, {
  // The Chaos: everything sinks into a yellow glow. `glow` is its colour near the line.
  golden: {
    sky: "#6c4600", ground: "#dcc02a", path: "#e2b24a", line: "#4c0606", glow: "#e4ca28", air: "#ffffff",
    a: "#d8752c", b: "#e2b24a", c: "#8a4a1e", sun: "#ffffff", light: 3.08, sky2: 0.74,
  },
  walled: {
    sky: "#6b3a16", ground: "#dcc02a", path: "#e2b24a", line: "#4c0606", glow: "#e4ca28", air: "#ffffff",
    a: "#d8752c", b: "#e2b24a", c: "#8a4a1e", sun: "#ffffff", light: 3.08, sky2: 0.74,
  },
  cliffs: {
    sky: "#6c4600", ground: "#dcb02a", path: "#e2b24a", line: "#4c0606", glow: "#e4b42c", air: "#ffffff",
    a: "#d8752c", b: "#e2b24a", c: "#8a4a1e", sun: "#ffffff", light: 3.08, sky2: 0.74,
  },
});

Object.assign(LOOKS, {
  // The Journey. `fog` is where the haze starts and ends, `ink` colours signs and guidance, `guide` guidance alone.
  arctic: {
    sky: "#e0fdfa", ground: "#f3fcff", path: "#f3fcff", line: "#c4eef6", ink: "#6fbccb", guide: "#ffffff", air: "#eef6ff", fog: [16, 95],
    a: "#40d5f8", b: "#ffffff", c: "#a5abaf", sun: "#fffaf2", light: 2.1, sky2: 1.55, deep: "#001d30", shallow: "#04506a",
  },
  opensea: {
    sky: "#e0fdfa", ground: "#f3fcff", path: "#f3fcff", line: "#c4eef6", ink: "#6fbccb", guide: "#ffffff", air: "#eef6ff", fog: [40, 150],
    a: "#40d5f8", b: "#ffffff", c: "#a5abaf", sun: "#fffaf2", light: 2.1, sky2: 1.55, deep: "#001f34", shallow: "#0c5a72",
  },
  reef: {
    sky: "#cfe6e6", ground: "#455869", path: "#51667a", line: "#c4eef6", ink: "#6fbccb", guide: "#ffffff", air: "#dfeeff", fog: [20, 90],
    a: "#56828f", b: "#ffffff", c: "#202933", sun: "#fffaf2", light: 1.9, sky2: 1.2, deep: "#00202f", shallow: "#0b5468",
  },
  storm: {
    sky: "#a5b9b8", ground: "#415465", path: "#4c6072", line: "#b4dbe2", ink: "#6fbccb", guide: "#ffffff", air: "#d5e2e8", fog: [30, 130],
    a: "#56828f", b: "#ffffff", c: "#202933", sun: "#e8f2f4", light: 1.8, sky2: 1.25, deep: "#02283a", shallow: "#1f6074",
  },
  ruins: {
    sky: "#fdb94c", ground: "#fdb94c", path: "#fdc461", line: "#b7dcd8", ink: "#7a4a1a", air: "#ffe6c4", fog: [0, 62],
    a: "#a4a73b", b: "#ffffff", c: "#cab994", sun: "#fff3da", light: 2.45, sky2: 1.35, glow: "#fdb94c",
  },
  dunes: {
    sky: "#fdb94c", ground: "#fdb94c", path: "#fdc461", line: "#e23c0c", ink: "#7a4a1a", air: "#ffe6c4", fog: [10, 95],
    a: "#a4a73b", b: "#ffffff", c: "#cab994", sun: "#fff3da", light: 2.45, sky2: 1.35, glow: "#fdb94c",
  },
  canyon: {
    sky: "#e0fdfa", ground: "#535e8e", path: "#5e699b", line: "#e23c0c", ink: "#232a4c", air: "#d3dcff", fog: [20, 110],
    a: "#ff2e51", b: "#ffffff", c: "#42496e", sun: "#fff6ee", light: 1.9, sky2: 1.15, glow: "#d8f4f2",
  },
  sky: {
    sky: "#e0fdfa", ground: "#ccec91", path: "#d3f27a", line: "#e23c0c", ink: "#4c5a4a", air: "#eefaf4", fog: [30, 170],
    a: "#d0f06c", b: "#ffffff", c: "#8f9994", sun: "#fff8ec", light: 2.25, sky2: 1.6, glow: "#d6e8e6",
  },
});

Object.assign(LOOKS, {
  // The Racing
  highway: {
    sky: "#4cefff", ground: "#9aa55c", path: "#30484a", line: "#fe9f2a", ink: "#0c1416", air: "#ffffff", fog: [80, 185],
    a: "#e53238", b: "#ffffff", c: "#4e5a5c", sun: "#ffffff", light: 2.0, sky2: 1.45,
  },
  paddock: {
    sky: "#4cefff", ground: "#47b045", path: "#2f4649", line: "#fd9827", ink: "#0c1416", air: "#ffffff", fog: [50, 175],
    a: "#e53238", b: "#ffffff", c: "#4e5a5c", sun: "#ffffff", light: 2.0, sky2: 1.45,
  },
  meadowtrack: {
    sky: "#4cefff", ground: "#4bb02a", path: "#31494c", line: "#fe9a26", ink: "#0c1416", air: "#ffffff", fog: [50, 165],
    a: "#e53238", b: "#ffffff", c: "#4e5a5c", sun: "#ffffff", light: 2.0, sky2: 1.45,
  },
  stadium: {
    sky: "#4cefff", ground: "#339652", path: "#4a6e72", line: "#eaa748", ink: "#16262a", air: "#e4fbff", fog: [0, 74],
    a: "#e53238", b: "#ffffff", c: "#4e5a5c", sun: "#ffffff", light: 2.0, sky2: 1.45,
  },
  dunewood: {
    sky: "#4cefff", ground: "#e6e488", path: "#e6e488", line: "#fe9929", ink: "#14181a", air: "#ffffff", fog: [22, 105],
    a: "#e53238", b: "#ffffff", c: "#4e5a5c", sun: "#ffffff", light: 2.0, sky2: 1.45,
  },
  formula: {
    sky: "#4cefff", ground: "#4ab846", path: "#31504f", line: "#fb9a2a", ink: "#0c1416", air: "#ffffff", fog: [50, 165],
    a: "#e53238", b: "#ffffff", c: "#4e5a5c", sun: "#ffffff", light: 2.0, sky2: 1.45,
  },
  mountain: {
    sky: "#4cefff", ground: "#356b71", path: "#356b71", line: "#e2ae52", ink: "#10252a", air: "#e4fbff", fog: [12, 112],
    a: "#e53238", b: "#ffffff", c: "#4e5a5c", sun: "#ffffff", light: 2.0, sky2: 1.45,
  },
  bleached: {
    sky: "#58f6ff", ground: "#f6ffda", path: "#f6ffda", line: "#fbe48a", ink: "#17444a", air: "#ffffff", fog: [8, 108],
    a: "#e53238", b: "#ffffff", c: "#4e5a5c", sun: "#ffffff", light: 1.7, sky2: 1.75,
  },
  raceday: {
    sky: "#4cefff", ground: "#4bbc55", path: "#5b7f83", line: "#e8b356", ink: "#142226", air: "#f0ffff", fog: [35, 150],
    a: "#e53238", b: "#ffffff", c: "#4e5a5c", sun: "#ffffff", light: 2.0, sky2: 1.45,
  },
  racenight: {
    sky: "#486fa9", ground: "#479a55", path: "#4a5a70", line: "#d09a50", ink: "#10161f", air: "#a9b4d4", fog: [30, 140],
    a: "#e53238", b: "#ffffff", c: "#4e5a5c", sun: "#cfc4d6", light: 1.35, sky2: 1.35,
  },
});

Object.assign(LOOKS, {
  // Skyline, from dawn at the harbour to the evening above the clouds
  preDawn: {
    sky: "#1b2450", ground: "#1c2348", path: "#c3cbee", line: "#141a40", ink: "#232c5c", fog: [16, 76], air: "#8290cc",
    a: "#2f6f8a", b: "#ffcf6e", c: "#3a3560", sun: "#aebcf0", light: 1.3, sky2: 1.35, deep: "#081432", shallow: "#1c3a68",
  },
  harbourDawn: {
    sky: "#ffc7ae", ground: "#8d7390", path: "#fff5e4", line: "#1d3b66", ink: "#6a3d4e", fog: [14, 80],
    a: "#2f8f8a", b: "#ffcf6e", c: "#9a5b57", sun: "#ffd2a6", light: 2.3, sky2: 1.45, deep: "#1f4f6e", shallow: "#73b4b8",
  },
  oldStreet: {
    sky: "#ffdcae", ground: "#b8866a", path: "#fff7e8", line: "#23457a", ink: "#6e3b2b", fog: [16, 72],
    a: "#d9694a", b: "#ffd36e", c: "#8a5a44", sun: "#ffe4bd", light: 2.35, sky2: 1.45,
  },
  rooftops: {
    sky: "#9fdcf2", ground: "#7ea8bd", path: "#fffdf4", line: "#d23a34", ink: "#24485c", fog: [24, 95],
    a: "#3f9f86", b: "#ffc53d", c: "#b35e45", sun: "#fff6e2", light: 2.5, sky2: 1.55,
  },
  craneNoon: {
    sky: "#62b4ee", ground: "#4f86b4", path: "#fffbe8", line: "#1f2760", ink: "#1d2f55", fog: [34, 130],
    a: "#ffb020", b: "#ffd23a", c: "#33456e", sun: "#fff8e8", light: 2.5, sky2: 1.5,
  },
  towers: {
    sky: "#a8d4ee", ground: "#5d7ea6", path: "#ffffff", line: "#e2512f", ink: "#203b5c", fog: [30, 115],
    a: "#3d6f9e", b: "#ffc53d", c: "#2e4a70", sun: "#fff4e0", light: 2.3, sky2: 1.5,
  },
  glassway: {
    sky: "#c2eaee", ground: "#4d7f8e", path: "#f4ffff", line: "#e2512f", ink: "#17474f", fog: [32, 120],
    a: "#2fa7b0", b: "#ffd166", c: "#2b5560", sun: "#fbfff4", light: 2.3, sky2: 1.55,
  },
  cloudMist: {
    sky: "#e9e6f6", ground: "#b9b4d6", path: "#ffffff", line: "#5b3d9a", ink: "#4a3f72", fog: [6, 52],
    a: "#8f8ac2", b: "#ffd9a0", c: "#77709e", sun: "#fff4ea", light: 2.0, sky2: 1.85,
  },
  aboveClouds: {
    sky: "#ffc47c", ground: "#f0a08a", path: "#fffdf2", line: "#6e1d58", ink: "#7a3550", air: "#f8d8d4", fog: [40, 165],
    a: "#d96c6c", b: "#ffd45e", c: "#8d4a6a", sun: "#ffe4b4", light: 2.6, sky2: 1.55,
  },
  lastLight: {
    sky: "#ff9f7e", ground: "#c9718c", path: "#fffaee", line: "#4d1658", ink: "#5e2348", air: "#e4bcd0", fog: [44, 170],
    a: "#a8507a", b: "#ffd062", c: "#66356a", sun: "#ffd29c", light: 2.5, sky2: 1.55,
  },
  sunsetFleet: {
    sky: "#e5708a", ground: "#8d4f7e", path: "#fff2e6", line: "#38104c", ink: "#4a184a", air: "#d8a6c6", fog: [34, 135],
    a: "#8a3f74", b: "#ffc85a", c: "#4c2860", sun: "#ffb286", light: 2.2, sky2: 1.55,
  },
  duskTurn: {
    sky: "#3b3478", ground: "#40427e", path: "#e8e4ff", line: "#2a0c46", ink: "#2c1c5a", air: "#a6a4e4", fog: [26, 100],
    a: "#59508e", b: "#ffcf6a", c: "#2c2860", sun: "#c4b4ff", light: 1.6, sky2: 1.7,
  },
  starNight: {
    sky: "#0d1236", ground: "#1d2552", path: "#cfd8ff", line: "#22084a", ink: "#20185a", air: "#8494d8", fog: [24, 92],
    a: "#37408a", b: "#ffd47a", c: "#1c2050", sun: "#c2d0ff", light: 1.75, sky2: 1.85,
  },

  // Dazzling: from the last of the sun to the fireworks
  fairroad: {
    sky: "#ffcf92", ground: "#a4ae58", path: "#fff4dd", line: "#e01f5f", ink: "#fff4dd", guide: "#8a2f5c", fog: [26, 105],
    a: "#ff5d73", b: "#ffd27a", c: "#6d4038", sun: "#ffdca0", light: 2.4, sky2: 1.55, air: "#ffe6c0",
  },
  fairsun: {
    sky: "#ff8f86", ground: "#9a5f86", path: "#fff2dc", line: "#e01f5f", ink: "#fff2dc", guide: "#8a2f5c", fog: [22, 95],
    a: "#ff5d73", b: "#ffd27a", c: "#5a3566", sun: "#ffc79a", light: 2.3, sky2: 1.5, air: "#ffd9d0",
  },
  fairrose: {
    sky: "#b8558f", ground: "#6c4078", path: "#ffeedd", line: "#e01f5f", ink: "#ffeedd", guide: "#7a2a5c", fog: [20, 85],
    a: "#ff5d73", b: "#ffd27a", c: "#47295c", sun: "#ffb6a0", light: 2.0, sky2: 1.5, air: "#ecc4e4",
  },
  fairlake: {
    sky: "#43307e", ground: "#342a66", path: "#f6eaff", line: "#f0286e", ink: "#e9dcff", guide: "#4a2a80", air: "#ded4ff", fog: [22, 90],
    a: "#59d6e6", b: "#ffd27a", c: "#2b2058", sun: "#ffc2d8", light: 1.7, sky2: 1.75, deep: "#0b0b34", shallow: "#2b2470",
  },
  fairtwilight: {
    sky: "#27205e", ground: "#282257", path: "#f2e8ff", line: "#f0286e", ink: "#e9dcff", guide: "#4a2a80", air: "#d6ceff", fog: [22, 90],
    a: "#59d6e6", b: "#ffd27a", c: "#231c4e", sun: "#d8c8ff", light: 1.6, sky2: 1.8, deep: "#07082a", shallow: "#1f2064",
  },
  fairtunnel: {
    sky: "#120b30", ground: "#1b1442", path: "#ecdfff", line: "#f0286e", ink: "#e9dcff", guide: "#4a2a80", air: "#cfc2ff", fog: [14, 62],
    a: "#59d6e6", b: "#ffb45e", c: "#1b1440", sun: "#cdbcff", light: 1.4, sky2: 1.75, deep: "#05041a", shallow: "#161048",
  },
  fairwheel: {
    sky: "#0f1640", ground: "#252a5e", path: "#eee8ff", line: "#f0286e", ink: "#e9dcff", guide: "#4a2a80", air: "#d2d8ff", fog: [26, 105],
    a: "#59d6e6", b: "#ffd27a", c: "#1a2050", sun: "#c9d2ff", light: 1.7, sky2: 1.75,
  },
  fairshow: {
    sky: "#090a26", ground: "#181a44", path: "#f4ecff", line: "#f0286e", ink: "#f4ecff", guide: "#4a2a80", air: "#dcd6ff", fog: [30, 120],
    a: "#59d6e6", b: "#ffd27a", c: "#171440", sun: "#d6ccff", light: 1.6, sky2: 1.85, deep: "#04051a", shallow: "#14164a",
  },
  fairquiet: {
    sky: "#090a26", ground: "#181a44", path: "#f4ecff", line: "#f0286e", ink: "#f4ecff", guide: "#4a2a80", air: "#dcd6ff", fog: [30, 120],
    a: "#59d6e6", b: "#ffd27a", c: "#171440", sun: "#d6ccff", light: 1.6, sky2: 1.85, deep: "#04051a", shallow: "#14164a",
  },

  // The Indian Journey
  farm: {
    sky: "#fdf6ee", ground: "#f2c69c", path: "#b97f5f", line: "#6a3020", ink: "#3a2a30", air: "#f4e6d0", fog: [10, 56],
    a: "#6a3020", b: "#ffffff", c: "#7a4a34", sun: "#ffe9cf", light: 2.2, sky2: 1.4,
  },
  village: {
    sky: "#eacfb6", ground: "#efc8a0", path: "#b47d60", line: "#6a3020", ink: "#3a2a30", air: "#eacfb6", fog: [10, 60],
    a: "#6a3020", b: "#ffffff", c: "#7a4a34", sun: "#ffe6c8", light: 2.2, sky2: 1.4,
  },
  harbour: {
    sky: "#f9f7f2", ground: "#cfc3c8", path: "#4a3850", line: "#c07448", ink: "#3a2a30", air: "#f9f7f2", fog: [28, 122], deep: "#8d7f92", shallow: "#cfc6d0",
    a: "#c07448", b: "#ffffff", c: "#54405c", sun: "#fff4ea", light: 2.2, sky2: 1.4,
  },
  cavedusk: {
    sky: "#b89e99", ground: "#8a7488", path: "#5e4c68", line: "#c07448", ink: "#3a2a30", air: "#b8a4a8", fog: [29, 135],
    a: "#c07448", b: "#ffffff", c: "#48365a", sun: "#f0dcd8", light: 2.2, sky2: 1.4,
  },
  cavemouth: {
    sky: "#5e4242", ground: "#4a3c58", path: "#54466c", line: "#c07a4c", ink: "#e8e0f0", air: "#40323c", fog: [30, 145],
    a: "#c07a4c", b: "#ffffff", c: "#332a52", sun: "#c0b4e0", light: 2.2, sky2: 1.4,
  },
  bluecave: {
    sky: "#08050c", ground: "#2b2e5e", path: "#4a4c78", line: "#c08050", ink: "#e8e0f0", air: "#0a0812", fog: [30, 150],
    a: "#c08050", b: "#ffffff", c: "#232748", sun: "#9fb4ff", light: 2.2, sky2: 1.4,
  },
  redcave: {
    sky: "#1b070f", ground: "#6f1a16", path: "#4c2634", line: "#e2603a", ink: "#e8e0f0", air: "#2a0a10", fog: [30, 150],
    a: "#e2603a", b: "#ffffff", c: "#3a1620", sun: "#ff9a70", light: 2.2, sky2: 1.4,
  },
  embers: {
    sky: "#160a0c", ground: "#7a3326", path: "#c07a68", line: "#4a2018", ink: "#e8e0f0", air: "#2c100e", fog: [30, 150],
    a: "#4a2018", b: "#ffffff", c: "#4a1e18", sun: "#ffb090", light: 2.2, sky2: 1.4,
  },
  station: {
    sky: "#f0ece9", ground: "#dcd4d5", path: "#cfc6c8", line: "#b0764e", ink: "#3a2a30", air: "#f0ece9", fog: [30, 150],
    a: "#b0764e", b: "#ffffff", c: "#8a7882", sun: "#fff4ee", light: 2.2, sky2: 1.4,
  },
  city: {
    sky: "#ffd9b8", ground: "#e8b896", path: "#4a2c50", line: "#ffd23c", ink: "#3a2440", guide: "#ffe9b0", air: "#f8e8de", fog: [20, 120],
    a: "#ffae2b", b: "#ffffff", c: "#6a4a6a", sun: "#ffe0b8", light: 2.2, sky2: 1.4,
  },
  festive: {
    sky: "#ffbd96", ground: "#e0a88e", path: "#45264e", line: "#ffd23c", ink: "#3a2440", guide: "#ffe9b0", air: "#f6d6ca", fog: [20, 120],
    a: "#ffae2b", b: "#ffffff", c: "#6a4a6a", sun: "#ffc48c", light: 2.3, sky2: 1.35,
  },
  festplum: {
    sky: "#8d5290", ground: "#9a6a8e", path: "#331c48", line: "#ffd23c", ink: "#fff0e0", guide: "#fff0c8", air: "#c9a0c8", fog: [20, 120],
    a: "#ffae2b", b: "#ffffff", c: "#4a2c60", sun: "#ffa878", light: 2.0, sky2: 1.35,
  },
  stepwell: {
    sky: "#1d4a68", ground: "#4a4470", path: "#ecd3ae", line: "#e0207a", ink: "#ffffff", guide: "#6a1f4a", air: "#8c92c4", fog: [24, 130], deep: "#0e2b40", shallow: "#27708a",
    a: "#e0207a", b: "#ffffff", c: "#4c3a62", sun: "#ffcf9a", light: 2, sky2: 1.7,
  },
  palace: {
    sky: "#171c48", ground: "#3d5274", path: "#e8c894", line: "#e0207a", ink: "#ffffff", guide: "#6a1f4a", air: "#8a86c4", fog: [30, 150],
    a: "#e0207a", b: "#ffffff", c: "#4a3a66", sun: "#ffd9a0", light: 2, sky2: 1.8,
  },
});

export const LOOK_COLOURS = ["sky", "ground", "path", "line", "a", "b", "c", "sun"];

// First Steps: dawn over the meadow, then morning and a warm end. `deep` and `shallow` colour its pond.
Object.assign(LOOKS, {
  meadowDawn: {
    sky: "#d6c2dc", ground: "#8fb6a8", path: "#f4e9ee", line: "#2b5a52",
    a: "#5fa58c", b: "#f6b56b", c: "#8a6a52", sun: "#ffbf94", light: 1.7, sky2: 1.25, deep: "#1c3554", shallow: "#8f86b4",
  },
  meadowDay: {
    sky: "#cdeee4", ground: "#9fd8bd", path: "#fbfff6", line: "#2b6b58",
    a: "#5fb58c", b: "#f6c56b", c: "#8a6a52", sun: "#fff6df", light: 2.5, sky2: 1.7, deep: "#0f5470", shallow: "#62c4cf",
  },
  meadowGold: {
    sky: "#ffe2bd", ground: "#c9d89a", path: "#fffaf0", line: "#2f6350",
    a: "#e5a674", b: "#f6b552", c: "#8f5a52", sun: "#ffe2b4", light: 2.5, sky2: 1.6, deep: "#1d5668", shallow: "#8cc6bc",
  },
});
