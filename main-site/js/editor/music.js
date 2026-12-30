// Gets a player's own song ready for the editor: checks it, makes it an MP3 and finds its beats.

export const MAX_FILE = 10 * 1024 * 1024;
export const MAX_MP3 = 5 * 1024 * 1024; // the most a player may upload
export const MIN_SECONDS = 15;
export const MAX_SECONDS = 600;
const RATE = 44100;
const BITRATES = [128, 112, 96, 80, 64, 56, 48];

const MESSAGES = {
  "too-big": "That file is too big.",
  "not-audio": "That file is not a music file.",
  "cannot-decode": "This browser can't read that music file.",
  "too-short": "The song has to be at least 15 seconds long.",
  "too-long": "The song can be 10 minutes long at most.",
  cancelled: "Cancelled.",
  failed: "Something went wrong while preparing the song.",
};

const problem = (code, message = MESSAGES[code]) => ({ code, message });

const text = (bytes, at, length) => String.fromCharCode(...bytes.subarray(at, at + length));

// Length of an MP3 frame starting here, or 0 if there is none.
function frameLength(b, i) {
  if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) return 0;
  const version = (b[i + 1] >> 3) & 3, layer = (b[i + 1] >> 1) & 3;
  const index = b[i + 2] >> 4, rateIndex = (b[i + 2] >> 2) & 3;
  if (version === 1 || layer !== 1 || index === 0 || index === 15 || rateIndex === 3) return 0;
  const one = version === 3;
  const kbps = (one ? [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320] : [8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160])[index - 1];
  const rate = [44100, 48000, 32000][rateIndex] / (one ? 1 : version === 2 ? 2 : 4);
  return Math.floor(((one ? 144 : 72) * kbps * 1000) / rate) + ((b[i + 2] >> 1) & 1);
}

// The kind of file, from its first bytes. `bytes` is the whole file or its start.
export function sniffType(bytes) {
  if (text(bytes, 0, 4) === "RIFF" && text(bytes, 8, 4) === "WAVE") return "wav";
  if (text(bytes, 0, 4) === "OggS") return "ogg";
  if (text(bytes, 4, 4) === "ftyp") return "m4a";
  if (text(bytes, 0, 4) === "fLaC") return "flac";
  if (text(bytes, 0, 4) === "FORM" && text(bytes, 8, 3) === "AIF") return "aiff";
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) return "webm";

  let at = 0;
  const tagged = text(bytes, 0, 3) === "ID3";
  if (tagged) at = 10 + ((bytes[6] & 127) << 21 | (bytes[7] & 127) << 14 | (bytes[8] & 127) << 7 | (bytes[9] & 127));
  // A tag with a big cover picture can push the sound past what was read.
  if (tagged && at >= bytes.length - 4) return "mp3";
  while (at < bytes.length - 4 && bytes[at] === 0) at++;
  if (text(bytes, at, 4) === "fLaC") return "flac";
  if (bytes[at] === 0xff && (bytes[at + 1] & 0xf6) === 0xf0) return "aac";
  const length = frameLength(bytes, at);
  if (length && (tagged || at + length + 4 > bytes.length || frameLength(bytes, at + length))) return "mp3";
  return tagged ? "mp3" : null;
}

function check(signal) {
  if (signal?.aborted) throw problem("cancelled");
}

// Stops waiting as soon as the player cancels.
function unlessCancelled(promise, signal) {
  if (!signal) return promise;
  return new Promise((resolve, reject) => {
    const stop = () => reject(problem("cancelled"));
    if (signal.aborted) return stop();
    signal.addEventListener("abort", stop, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", stop));
  });
}

// Sends one job to a worker and ends it when done or cancelled.
function inWorker(worker, job, transfer, signal, onProgress) {
  const done = new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => {
      if (data.progress != null) onProgress(data.progress);
      else if (data.error) reject(problem("failed"));
      else resolve(data.result);
    };
    worker.onerror = () => reject(problem("failed"));
    worker.postMessage(job, transfer);
  });
  return unlessCancelled(done, signal).finally(() => worker.terminate());
}

// The length the browser reads from the file's header, to turn down hours of sound before decoding it.
function headerSeconds(file) {
  if (typeof Audio !== "function") return Promise.resolve(0);
  return new Promise((resolve) => {
    const audio = new Audio(), url = URL.createObjectURL(file);
    const done = (seconds) => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      audio.removeAttribute("src");
      resolve(Number.isFinite(seconds) ? seconds : 0);
    };
    const timer = setTimeout(done, 3000, 0);
    audio.onloadedmetadata = () => done(audio.duration);
    audio.onerror = () => done(0);
    audio.preload = "metadata";
    audio.src = url;
  });
}

async function decode(buffer, signal) {
  const context = new OfflineAudioContext(2, 1, RATE);
  let sound;
  try {
    sound = await unlessCancelled(context.decodeAudioData(buffer), signal);
  } catch (error) {
    throw error?.code === "cancelled" ? error : problem("cannot-decode");
  }
  if (!sound?.length) throw problem("cannot-decode");
  return sound;
}

// One channel at half the rate, which is enough for finding beats.
function forAnalysis(sound) {
  const channels = Array.from({ length: sound.numberOfChannels }, (_, i) => sound.getChannelData(i));
  const out = new Float32Array(sound.length >> 1);
  for (const c of channels) {
    for (let i = 0; i < out.length; i++) out[i] += (c[2 * i] + c[2 * i + 1]) / 2 / channels.length;
  }
  return { samples: out, rate: sound.sampleRate / 2 };
}

async function encode(sound, from, to, maxBytes, signal, onProgress) {
  const seconds = to - from;
  // A little spare for the padding at both ends.
  let choice = BITRATES.findIndex((kbps) => (kbps * 1000 / 8) * (seconds + 0.2) <= maxBytes);
  if (choice < 0) throw problem("too-big", "That part of the song is too long for the upload limit. Pick a shorter part.");
  const channels = Array.from({ length: Math.min(2, sound.numberOfChannels) }, (_, i) =>
    sound.getChannelData(i).slice(Math.round(from * sound.sampleRate), Math.round(to * sound.sampleRate)));
  const worker = new Worker(new URL("./mp3-worker.js", import.meta.url), { type: "module" });
  const bitrate = BITRATES[choice];
  const parts = await inWorker(worker, { channels, rate: sound.sampleRate, bitrate }, channels.map((c) => c.buffer), signal, onProgress);
  const mp3 = new Blob(parts, { type: "audio/mpeg" });
  if (mp3.size > maxBytes) throw problem("too-big");
  return { mp3, bitrate };
}

/*
 * file      a File or Blob, up to 10 MB
 * onStep    (step, done) with done from 0 to 1 over the whole job; steps are read, decode, convert, check and beats
 * signal    an AbortSignal that cancels
 * maxBytes  the most the MP3 may weigh
 * part      { from, to } in seconds, to keep only that much of the song
 *
 * Throws { code, message }. Codes: too-big, not-audio, cannot-decode, too-short, too-long, cancelled, failed.
 */
export async function prepareSong(file, { onStep = () => {}, signal, maxBytes = MAX_MP3, part } = {}) {
  try {
    check(signal);
    if (file.size > MAX_FILE) throw problem("too-big", "Pick a music file of 10 MB or less.");
    onStep("read", 0);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffType(bytes);
    if (!type) throw problem("not-audio");
    check(signal);
    if (!part && (await headerSeconds(file)) > MAX_SECONDS * 1.5) throw problem("too-long");

    onStep("decode", 0.05);
    let sound = await decode(bytes.slice().buffer, signal);
    const from = Math.max(0, part?.from ?? 0), to = Math.min(sound.duration, part?.to ?? sound.duration);
    if (!(to - from >= MIN_SECONDS)) throw problem("too-short");
    if (to - from > MAX_SECONDS + 0.5) throw problem("too-long");

    let mp3 = new Blob([bytes], { type: "audio/mpeg" }), bitrate = null;
    const cut = from > 0.01 || to < sound.duration - 0.01;
    if (type !== "mp3" || cut || mp3.size > maxBytes) {
      onStep("convert", 0.15);
      ({ mp3, bitrate } = await encode(sound, from, to, maxBytes, signal, (p) => onStep("convert", 0.15 + 0.45 * p)));
      // Beats are found in the MP3 as it will play, since encoding shifts the sound a little.
      onStep("check", 0.6);
      sound = null;
      sound = await decode(await mp3.arrayBuffer(), signal);
    }

    onStep("beats", 0.65);
    check(signal);
    const { samples, rate } = forAnalysis(sound);
    const worker = new Worker(new URL("./beat-worker.js", import.meta.url), { type: "module" });
    const found = await inWorker(worker, { samples, rate }, [samples.buffer], signal, (p) => onStep("beats", 0.65 + 0.35 * p));
    onStep("beats", 1);
    return { mp3, duration: sound.duration, bitrate, ...found };
  } catch (error) {
    if (signal?.aborted) throw problem("cancelled");
    if (MESSAGES[error?.code]) throw error;
    console.error(error);
    throw problem("failed");
  }
}
