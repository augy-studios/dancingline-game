// Builds songs off the main thread so loading never freezes the page.

import { compileLevel } from "./level.js";
import { renderSong } from "./song.js";

self.onmessage = ({ data }) => {
  const channels = renderSong(compileLevel(data));
  self.postMessage(channels, channels.map((c) => c.buffer));
};
