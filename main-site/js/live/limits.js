// The numbers of the live company that more than one file uses. Times are in
// the unit their name says, places in world units.

export const SEATS = 8;
export const COPIES_MOST = 30;
export const LISTEN_MILLISECONDS = 900;
export const FIRST_GO_MILLISECONDS = 500;
export const GO_LEAST_GAP_MILLISECONDS = 1000;
export const HERE_ANSWER_GAP_MILLISECONDS = 1000;
export const HERE_STILL_MILLISECONDS = 50000;
export const WANT_AGAIN_MILLISECONDS = 15000;
export const GONE_MILLISECONDS = 150000;
export const LIVE_MESSAGES_MOST = 12;
export const MESSAGE_WINDOW_MILLISECONDS = 5000;
// Milliseconds between two "go" messages while playing: from this many others on.
export const GAPS = [
  { others: 1, milliseconds: 1000 },
  { others: 2, milliseconds: 1500 },
  { others: 4, milliseconds: 2500 },
];

/* A line's path */

export const POINTS_MOST = 24;
// Points kept for one person: a few messages' worth.
export const POINTS_KEPT = 120;
export const PLACE_MOST = 100000;
export const SONG_SECONDS_MOST = 3600;
export const RUN_MOST = 1000000000;
export const STATES = ["ready", "playing", "dead", "done"];

/* Playing the others back */

export const DELAY_MILLISECONDS = 350;
export const GLIDE_ON_MILLISECONDS = 600;
export const SLOWEST_PLAY = 0.85;
export const CATCH_UP_SCALE = 1.3;
// Further off than this it skips instead of playing faster or slower.
export const SKIP_SECONDS = 1.5;

// Milliseconds between two "go" messages with this many others in the copy.
// Alone nothing is sent at all, which is Infinity.
export function goGapFor(othersCount) {
  let milliseconds = Infinity;
  for (const step of GAPS) {
    if (othersCount >= step.others) {
      milliseconds = step.milliseconds;
    }
  }
  return milliseconds;
}
