// Ready-made colours for a level, a starting point to change from.

const look = (name, sky, ground, path, line, pads, sun, gem = "#f7f02a") => ({ name, sky, ground, path, line, pads, sun, gem });

export const PALETTES = [
  look("Meadow", "#c4e8f4", "#86cdb4", "#fffdf2", "#d8503f", "#ffd166", "#fff4d8"),
  look("Dawn", "#f8c9b4", "#d58f8a", "#fff3e4", "#7a3b69", "#ffd9a0", "#ffd6a8"),
  look("Noon desert", "#f6dfae", "#d9a55f", "#fff6df", "#b5452c", "#6ec1b4", "#fff0c4"),
  look("Deep sea", "#1f5f86", "#123f5e", "#d8f4f2", "#ff7a59", "#5fd3c8", "#bfeaff"),
  look("Night city", "#1b2145", "#131733", "#cfd6ff", "#ff5c8a", "#6f7bff", "#a9b7ff", "#8ef6ff"),
  look("Candy", "#ffd3e6", "#f79cc2", "#ffffff", "#7a5cf0", "#ffe07a", "#fff0f6"),
  look("Snow", "#dfeaf3", "#b9cddd", "#ffffff", "#2f6fb0", "#9fd0ea", "#ffffff"),
  look("Lava", "#3a1518", "#5e1d16", "#ffd9b8", "#ffb12e", "#ff5a2a", "#ffb48a"),
  look("Forest", "#b9d9a8", "#4f7f4f", "#f4efd2", "#c9512f", "#e3c04f", "#fff6cc"),
  look("Paper", "#f3eee2", "#dcd3bf", "#fffefa", "#2b2b2b", "#e1574c", "#fff8ea", "#e1574c"),
  look("Dusk", "#6d5a94", "#43386b", "#f5e6ff", "#ffb347", "#f07ba8", "#ffc9a8"),
  look("Mint", "#cdf5e4", "#74cfae", "#fbfffd", "#22615a", "#ffc38a", "#f4fff0"),
];
