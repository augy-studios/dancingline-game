// Runs the beat finding off the main thread.

import { analyse } from "./beats.js";

self.onmessage = ({ data }) => {
  const result = analyse(data.samples, data.rate, (progress) => self.postMessage({ progress }));
  self.postMessage({ result }, [result.peaks.buffer]);
};
