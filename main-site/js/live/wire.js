// The messages to everybody on a level. Anybody can send anything, so every
// reader here checks each value, copies the parts it knows by name into a new
// object under full names, and returns null for anything odd. The short keys
// are a contract with devices that may run another version of the site: never
// rename them.
//
// All have v (version), t (kind) and id (who):
//   want                       who is here?
//   here { s, a, n, r, m, b, p, q }  I am: my seat, seconds I have had it, my
//                              name or null, run, state, best, one point and
//                              the number of my last path
//   go { q, r, m, b, w }       my path since the last one: its number (counts
//                              up), run, state, best and 1 to 24 points
//   say { m }                  chat
//   bye                        I am leaving
// A point is [song seconds, x, y, z, direction 0 or 1, 1 in the air or 0].
// here, say and bye also carry u and k, the number and the code that prove they
// come from the owner of the id (live-key.js).

import { LONGEST_MESSAGE, readChatText } from "../chat.js";
import { readDisplayName } from "../display-names.js";
import {
  MESSAGE_WINDOW_MILLISECONDS, PLACE_MOST, POINTS_MOST, RUN_MOST, SEATS, SONG_SECONDS_MOST, STATES,
} from "./limits.js";
import { KEY_LENGTH } from "./live-key.js";
import { EXIT } from "../game/level.js";

const VERSION = 1;
const LARGEST_NUMBER = 1000000000;

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isWhole(value, low, high) {
  return Number.isInteger(value) && value >= low && value <= high;
}

function isLiveId(value) {
  return typeof value === "string" && /^[a-z0-9]{12}$/.test(value);
}

function hasProof(value) {
  return isWhole(value.u, 1, KEY_LENGTH) && typeof value.k === "string" && /^[0-9a-f]{20}$/.test(value.k);
}

// A stranger's name, or null when there is none fit to show.
function readName(value) {
  const { name, problem } = readDisplayName(value);
  return problem === null ? name : null;
}

// Whether somebody sends more than `most` messages within the time. recent is
// the list of when they last did (kept up to date here).
export function isFlooding(recent, now, most) {
  while (recent.length > 0 && now - recent[0] >= MESSAGE_WINDOW_MILLISECONDS) {
    recent.shift();
  }
  if (recent.length >= most) {
    return true;
  }
  recent.push(now);
  return false;
}

// Seconds and places as they go over the wire. Adding 0 turns -0 into 0.
export function roundTime(value) {
  return Math.round(Math.max(0, Math.min(SONG_SECONDS_MOST, value)) * 1000) / 1000 + 0;
}

export function roundPlace(value) {
  return Math.round(Math.max(-PLACE_MOST, Math.min(PLACE_MOST, value)) * 100) / 100 + 0;
}

// One point as { t, x, y, z, d, air }, or null.
function readPoint(row) {
  if (!Array.isArray(row) || row.length !== 6) {
    return null;
  }
  const [t, x, y, z, d, air] = row;
  const isTimeFine = Number.isFinite(t) && t >= 0 && t <= SONG_SECONDS_MOST;
  const isPlaceFine = [x, y, z].every((value) => Number.isFinite(value) && Math.abs(value) <= PLACE_MOST);
  if (!isTimeFine || !isPlaceFine || !isWhole(d, 0, EXIT) || !isWhole(air, 0, 1)) {
    return null;
  }
  return { t, x, y, z, d, air: air === 1 };
}

// Points with times ascending, or null when any is odd.
function readPoints(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > POINTS_MOST) {
    return null;
  }
  const points = [];
  for (const row of value) {
    const point = readPoint(row);
    if (point === null || (points.length > 0 && point.t <= points[points.length - 1].t)) {
      return null;
    }
    points.push(point);
  }
  return points;
}

// Run, state and best, or null.
function readTry(value) {
  if (!isWhole(value.r, 0, RUN_MOST) || !STATES.includes(value.m) || !Number.isFinite(value.b) || value.b < 0 || value.b > 100) {
    return null;
  }
  return { run: value.r, state: value.m, best: value.b };
}

function readHere(value) {
  const attempt = readTry(value);
  const point = readPoint(value.p);
  const isSeatFine = isWhole(value.s, 0, SEATS - 1) && Number.isFinite(value.a) && value.a >= 0 && value.a <= 1000000;
  if (attempt === null || point === null || !isSeatFine || !isWhole(value.q, 0, LARGEST_NUMBER)) {
    return null;
  }
  return {
    kind: "here", id: value.id, seat: value.s, ageSeconds: value.a, name: readName(value.n),
    ...attempt, point, pathNumber: value.q, proofNumber: value.u, proof: value.k,
  };
}

function readGo(value) {
  const attempt = readTry(value);
  const points = readPoints(value.w);
  if (attempt === null || points === null || !isWhole(value.q, 0, LARGEST_NUMBER)) {
    return null;
  }
  return { kind: "go", id: value.id, pathNumber: value.q, ...attempt, points };
}

// Reads a message from the channel: { kind, id } and, by kind,
//   here   seat, ageSeconds, name (or null), run, state, best, point, pathNumber
//   go     pathNumber, run, state, best, points
//   say    text (cleaned and censored)
// and for here, say and bye also proofNumber and proof, which are still to be
// tested (live-key.js); or null for anything that isn't one.
export function readLineMessage(value) {
  if (!isObject(value) || value.v !== VERSION || !isLiveId(value.id)) {
    return null;
  }
  if (value.t === "want") {
    return { kind: "want", id: value.id };
  }
  if (value.t === "go") {
    return readGo(value);
  }
  if (!hasProof(value)) {
    return null;
  }
  if (value.t === "bye") {
    return { kind: "bye", id: value.id, proofNumber: value.u, proof: value.k };
  }
  if (value.t === "here") {
    return readHere(value);
  }
  if (value.t === "say") {
    const text = readChatText(value.m);
    if (text === null) {
      return null;
    }
    return { kind: "say", id: value.id, text, proofNumber: value.u, proof: value.k };
  }
  return null;
}

function writePoint(point) {
  return [roundTime(point.t), roundPlace(point.x), roundPlace(point.y), roundPlace(point.z), point.d, point.air ? 1 : 0];
}

// Writes a message for the channel: the other way round from readLineMessage.
export function writeLineMessage(message) {
  const value = { v: VERSION, t: message.kind, id: message.id };
  if (message.kind === "here" || message.kind === "say" || message.kind === "bye") {
    value.u = message.proofNumber;
    value.k = message.proof;
  }
  if (message.kind === "here" || message.kind === "go") {
    value.q = message.pathNumber;
    value.r = message.run;
    value.m = message.state;
    value.b = message.best;
  }
  if (message.kind === "here") {
    value.s = message.seat;
    value.a = Math.round(message.ageSeconds);
    value.n = message.name;
    value.p = writePoint(message.point);
  }
  if (message.kind === "go") {
    value.w = message.points.map(writePoint);
  }
  if (message.kind === "say") {
    value.m = Array.from(message.text).slice(0, LONGEST_MESSAGE).join("");
  }
  return value;
}
