// Turns decoded sound into an MP3 off the main thread.

import "../../vendor/mp3-encoder/WasmMediaEncoder.min.js";

const WASM = new URL("../../vendor/mp3-encoder/mp3.wasm", import.meta.url).href;

self.onmessage = async ({ data }) => {
  try {
    const { channels, rate, bitrate, wasm = WASM } = data;
    const encoder = await self.WasmMediaEncoder.createEncoder("audio/mpeg", wasm);
    encoder.configure({ sampleRate: rate, channels: channels.length, bitrate });
    const parts = [];
    const length = channels[0].length;
    for (let i = 0; i < length; i += rate) {
      // The encoder reuses its buffer, so each piece is copied.
      parts.push(encoder.encode(channels.map((c) => c.subarray(i, i + rate))).slice());
      self.postMessage({ progress: Math.min(1, (i + rate) / length) });
    }
    parts.push(encoder.finalize().slice());
    self.postMessage({ result: parts }, parts.map((p) => p.buffer));
  } catch (error) {
    self.postMessage({ error: String(error?.message ?? error) });
  }
};
