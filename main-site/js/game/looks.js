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
    sky: "#fcfce4", ground: "#fce6bc", path: "#f9deb8", line: "#d89e58",
    a: "#ffffff", b: "#f7e27a", c: "#6d4c36", sun: "#fff8e8", light: 1.9, sky2: 1.9,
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
    sky: "#4cefff", ground: "#339652", path: "#4a6e72", line: "#eaa748", ink: "#16262a", air: "#e4fbff", fog: [6, 85],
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
    sky: "#4cefff", ground: "#356b71", path: "#356b71", line: "#e2ae52", ink: "#10252a", air: "#e4fbff", fog: [25, 130],
    a: "#e53238", b: "#ffffff", c: "#4e5a5c", sun: "#ffffff", light: 2.0, sky2: 1.45,
  },
  bleached: {
    sky: "#58f6ff", ground: "#f6ffda", path: "#f6ffda", line: "#fbe48a", ink: "#17444a", air: "#ffffff", fog: [35, 130],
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

export const LOOK_COLOURS = ["sky", "ground", "path", "line", "a", "b", "c", "sun"];
