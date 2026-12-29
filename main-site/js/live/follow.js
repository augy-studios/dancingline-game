// A line over a few messages. The teller turns this player's position, frame by
// frame, into the points where something changed. The track plays somebody
// else's points back a little late, along the two headings.
//
// Pure: no page and no connection, so it is tested in Node.

import { crossing, DIRS, EXIT, GRAVITY } from "../game/level.js";
import {
  CATCH_UP_SCALE, FIRST_GO_MILLISECONDS, GLIDE_ON_MILLISECONDS, GO_LEAST_GAP_MILLISECONDS, PLACE_MOST, POINTS_KEPT, POINTS_MOST,
  RUN_MOST, SKIP_SECONDS, SLOWEST_PLAY, SONG_SECONDS_MOST,
} from "./limits.js";
import { roundTime } from "./wire.js";

// Without a new position for this long the page has stopped drawing.
const FRAMES_STOPPED_MILLISECONDS = 1500;
// A longer time in the air than this is a gap in what arrived, not one jump.
const JUMP_SECONDS_MOST = 1.5;
const STILL_POINT = { t: 0, x: 0, y: 0, z: 0, d: 0, air: false };

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

// The page's position, made safe to send, or null when it makes no sense.
export function readPosition(value) {
  if (value === null || typeof value !== "object" || ![value.t, value.x, value.y, value.z].every(Number.isFinite)) {
    return null;
  }
  const place = (number) => clamp(number, -PLACE_MOST, PLACE_MOST);
  let state = value.s;
  if (state !== "playing" && state !== "dead" && state !== "done") {
    // Paused and idle stand still, like ready.
    state = "ready";
  }
  return {
    run: Number.isInteger(value.run) ? clamp(value.run, 0, RUN_MOST) : 0,
    state,
    best: Number.isFinite(value.best) ? Math.floor(clamp(value.best, 0, 100)) : 0,
    point: { t: clamp(value.t, 0, SONG_SECONDS_MOST), x: place(value.x), y: place(value.y), z: place(value.z), d: value.d === 1 || value.d === EXIT ? value.d : 0, air: value.air === true },
  };
}

// Where a turn between two positions was: where the old heading and the new one
// cross.
function cornerBetween(from, to, speed) {
  const { x, z } = crossing(from, from.d, to, to.d);
  const along = Math.hypot(x - from.x, z - from.z);
  const t = clamp(from.t + along / speed, from.t, to.t);
  return { t, x, y: to.y, z, d: to.d, air: to.air };
}

// options:
//   now()         the time in milliseconds
//   getSpeed()    units a second on this level
//   getGap()      milliseconds between two messages, or Infinity when nobody
//                 needs them
//   send({ run, state, best, points })
export function createTeller({ now, getSpeed, getGap, send }) {
  // The last position, frozen once a try is over.
  let spot = null;
  let spotAt = 0;
  let points = [];
  let dueAt = null;
  let timer = null;
  let lastSentAt = -Infinity;

  function drop() {
    clearTimeout(timer);
    timer = null;
    dueAt = null;
    points = [];
  }

  // Sends at this time, but never sooner than a second after the last.
  function schedule(at) {
    dueAt = Math.max(at, lastSentAt + GO_LEAST_GAP_MILLISECONDS);
    clearTimeout(timer);
    timer = setTimeout(tell, Math.max(0, dueAt - now()));
  }

  function add(point) {
    // Times must rise, also after rounding.
    while (points.length > 0 && roundTime(points[points.length - 1].t) >= roundTime(point.t)) {
      points.pop();
    }
    points.push(point);
    // Past the cap the newest are kept.
    if (points.length > POINTS_MOST) {
      points.shift();
    }
  }

  function tell() {
    timer = null;
    const gap = getGap();
    if (gap === Infinity || spot === null) {
      drop();
      return;
    }
    // A timer can come a little early.
    if (now() < dueAt) {
      schedule(dueAt);
      return;
    }
    const isMoving = spot.state === "playing" && now() - spotAt < FRAMES_STOPPED_MILLISECONDS;
    add(spot.point);
    const message = { run: spot.run, state: spot.state, best: spot.best, points };
    drop();
    lastSentAt = now();
    send(message);
    // Sending can end in the connection being dropped.
    if (isMoving && getGap() !== Infinity) {
      schedule(now() + gap);
    }
  }

  return {
    // Every frame.
    move(position) {
      const next = readPosition(position);
      if (next === null) {
        return;
      }
      const before = spot;
      const isNewTry = before === null || before.run !== next.run || (next.state === "playing" && next.point.t < before.point.t);
      const isNewState = !isNewTry && before.state !== next.state;
      // After the end, falling or gliding on is nobody's news.
      if (!isNewTry && !isNewState && (next.state === "dead" || next.state === "done")) {
        spotAt = now();
        return;
      }
      spot = next;
      spotAt = now();
      if (getGap() === Infinity) {
        drop();
        return;
      }
      if (isNewTry) {
        points = [];
        add(next.point);
      } else if (before.state === "playing") {
        if (next.point.d !== before.point.d) {
          add(cornerBetween(before.point, next.point, getSpeed()));
        }
        // Leaving or touching the ground: the frame on each side.
        if (next.point.air !== before.point.air) {
          add(before.point);
          add(next.point);
        }
        if (isNewState) {
          add(next.point);
        }
      } else if (isNewState) {
        add(next.point);
      }
      if (next.state === "playing") {
        if (dueAt === null) {
          schedule(now() + FIRST_GO_MILLISECONDS);
        }
      } else if (isNewState || (isNewTry && before !== null)) {
        // Stopped or set back: told at once, or as soon as it is allowed.
        schedule(Math.min(dueAt ?? now(), now()));
      }
    },
    // How things are now, for "here": { run, state, best, point }.
    current() {
      if (spot === null) {
        return { run: 0, state: "ready", best: 0, point: STILL_POINT };
      }
      return spot;
    },
    // The connection is gone: what was not sent is dropped. lastSentAt stays, so
    // that coming back is no way round the limit.
    reset: drop,
    // Another level: the old position means nothing there.
    forget() {
      drop();
      spot = null;
    },
  };
}

/* Somebody else ------------------------------------------------------- */

// The place between two points at a song time: first along the earlier heading,
// then along the other one. In the air the height follows gravity.
function between(from, to, time) {
  const seconds = to.t - from.t;
  const share = clamp((time - from.t) / seconds, 0, 1);
  const first = from.d === 0 ? "x" : "z";
  const second = from.d === 0 ? "z" : "x";
  const firstLength = Math.abs(to[first] - from[first]);
  const length = firstLength + Math.abs(to[second] - from[second]);
  const gone = share * length;
  const place = { x: from.x, y: from.y + (to.y - from.y) * share, z: from.z, dir: from.d, air: from.air };
  if (from.d === EXIT) {
    place.x += (to.x - from.x) * share;
    place.z += (to.z - from.z) * share;
  } else if (gone <= firstLength || length === firstLength) {
    place[first] = from[first] + Math.sign(to[first] - from[first]) * Math.min(gone, firstLength);
  } else {
    place[first] = to[first];
    place[second] = from[second] + Math.sign(to[second] - from[second]) * (gone - firstLength);
    place.dir = 1 - from.d;
  }
  if (from.air && seconds <= JUMP_SECONDS_MOST) {
    place.y += (GRAVITY * seconds * seconds * share * (1 - share)) / 2;
  }
  return place;
}

// One person's tries, played back: { take(message, now), at(now, delay, speed),
// latest() }. A message is { run, state, best, points }.
export function createTrack() {
  // The try being played, and the one that waits for it to end.
  let playing = null;
  let waiting = null;

  function newTry(message) {
    return { run: message.run, state: message.state, points: [], clock: null, head: null, seenAt: 0 };
  }

  function addTo(attempt, message, now) {
    const first = message.points[0];
    const points = attempt.points;
    while (points.length > 0 && points[points.length - 1].t >= first.t) {
      points.pop();
    }
    points.push(...message.points);
    points.splice(0, points.length - POINTS_KEPT);
    attempt.state = message.state;
    // Only a playing line says how song time goes with the clock here.
    if (message.state === "playing") {
      attempt.clock = { t: points[points.length - 1].t, at: now };
    }
  }

  function isOver(attempt) {
    return attempt.state === "dead" || attempt.state === "done";
  }

  function hasPlayedOut() {
    return playing.head === null || playing.head >= playing.points[playing.points.length - 1].t;
  }

  function take(message, now) {
    if (waiting !== null && waiting.run === message.run) {
      addTo(waiting, message, now);
      return;
    }
    if (playing === null || playing.run !== message.run) {
      const attempt = newTry(message);
      addTo(attempt, message, now);
      // A try that just ended is shown to its end first.
      if (playing !== null && isOver(playing) && playing.clock !== null && !hasPlayedOut()) {
        waiting = attempt;
      } else {
        playing = attempt;
        waiting = null;
      }
      return;
    }
    addTo(playing, message, now);
  }

  // Moves the playhead towards `delay` seconds behind them.
  function play(attempt, now, delay) {
    // Without a clock they have not been seen playing: nothing to play.
    if (attempt.clock === null) {
      return;
    }
    const target = attempt.clock.t + (now - attempt.clock.at) / 1000 - delay;
    const passed = Math.max(0, (now - attempt.seenAt) / 1000);
    attempt.seenAt = now;
    if (attempt.head === null || Math.abs(target - attempt.head) > SKIP_SECONDS + passed) {
      attempt.head = target;
      return;
    }
    attempt.head += passed * clamp(1 + target - attempt.head, SLOWEST_PLAY, CATCH_UP_SCALE);
  }

  // { run, on, dir, air, time, x, y, z } for this frame, or null.
  function at(now, delay, speed) {
    if (playing === null) {
      return null;
    }
    play(playing, now, delay);
    if (waiting !== null && hasPlayedOut()) {
      playing = waiting;
      waiting = null;
      play(playing, now, delay);
    }
    const { points, state, run } = playing;
    const first = points[0];
    const last = points[points.length - 1];
    const head = playing.head ?? last.t;
    const started = head >= first.t - 0.001;
    if (head >= last.t) {
      const on = state === "playing";
      const glide = on ? Math.min(head - last.t, GLIDE_ON_MILLISECONDS / 1000) : 0;
      const [dx, dz] = DIRS[last.d];
      return { run, on, over: isOver(playing), dir: last.d, air: last.air, time: last.t + glide, x: last.x + dx * speed * glide, y: last.y, z: last.z + dz * speed * glide };
    }
    if (!started) {
      return { run, on: false, over: false, dir: first.d, air: first.air, time: first.t, x: first.x, y: first.y, z: first.z };
    }
    let index = 0;
    while (index < points.length - 2 && points[index + 1].t <= head) {
      index += 1;
    }
    return { run, on: true, over: false, time: head, ...between(points[index], points[index + 1], head) };
  }

  // The newest song time known.
  function latest() {
    const attempt = waiting ?? playing;
    return attempt === null ? 0 : attempt.points[attempt.points.length - 1].t;
  }

  return { take, at, latest };
}
