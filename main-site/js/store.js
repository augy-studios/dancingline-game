// Settings and records, kept on this device only.

const KEY = "dancingline";

export const DEFAULTS = {
  line: "cube",
  music: 100,
  sfx: 70,
  effects: true,
  offset: 0,
  guides: null, // until someone chooses, only on levels that teach
  graphics: "ultra",
  post: null, // the finish over the drawn scene
  fps: true,
  live: true,
  name: null,
  autoSubmit: false,
};

function read(name, fallback) {
  try {
    return { ...fallback, ...JSON.parse(localStorage.getItem(`${KEY}.${name}`) || "{}") };
  } catch {
    return { ...fallback };
  }
}

function write(name, value) {
  try {
    localStorage.setItem(`${KEY}.${name}`, JSON.stringify(value));
  } catch {
    // Storage is full or blocked; the game still plays.
  }
}

export const settings = read("settings", DEFAULTS);
delete settings.autoplay;
// The music used to start at 80. Anyone who chose their own level keeps it.
if (!settings.since && settings.music === 80) settings.music = 100;
settings.since = 2;
// The boxes used to have their own switch. Now they come with the line.
if ("boxes" in settings) {
  if (settings.guides) settings.guides = settings.boxes;
  delete settings.boxes;
}
// Shadows used to have their own switch.
if (settings.shadows === false) settings.graphics = "high";
delete settings.shadows;
// The finish used to come with Ultra.
settings.post ??= settings.graphics === "ultra";
if (settings.line === "icicle") settings.line = "stalagmite"; // renamed line
if (settings.line === "beads") settings.line = "slither"; // the line that took its place
settings.name = typeof settings.name === "string" ? settings.name.trim().slice(0, 20) || null : null;
// Adding runs automatically needs a name to add them under.
settings.autoSubmit = Boolean(settings.name) && settings.autoSubmit === true;
// What one level adds to the usual music timing (`offset`, in ms), by level id.
const sync = read("sync", {});
export const levelOffset = (id) => (Number.isFinite(sync[id]) ? sync[id] : null);
export const offsetFor = (id) => settings.offset + (levelOffset(id) ?? 0);
export function setLevelOffset(id, ms) {
  if (ms === null) delete sync[id];
  else sync[id] = ms;
  write("sync", sync);
}

let records = provenRecords();
// Goes up when a level's path is redone and its scores start afresh. What an older path earned is forgotten.
const ROUNDS = { "the-journey": 1, dazzling: 1, skyline: 1, "the-chaos": 1, "the-racing": 1, "the-indian-journey": 1 };
let board = readBoard();

export function saveSettings() {
  write("settings", settings);
}

// A record only counts with the finished run behind it. Older ones had none.
function provenRecords() {
  return Object.fromEntries(Object.entries(read("records", {})).filter(([id, r]) => r?.run?.level === id));
}

export function recordFor(id) {
  return { best: 0, gems: 0, lanterns: 0, ...records[id] };
}

// Returns true when the run beat the saved percentage. `report` is the checked run.
export function saveRun(id, run, report) {
  const old = recordFor(id);
  const better = run.best > old.best || run.gems > old.gems || run.lanterns > old.lanterns;
  if (!better && old.run) return false;
  records[id] = {
    best: Math.max(old.best, run.best),
    gems: Math.max(old.gems, run.gems),
    lanterns: Math.max(old.lanterns, run.lanterns),
    run: report,
    at: Date.now(),
  };
  write("records", records);
  return run.best > old.best;
}

export function clearRecords() {
  records = {};
  write("records", records);
  board = { waiting: {}, sent: {}, rounds: ROUNDS };
  write("board", board);
}

/* Leaderboard: per level, the best run not yet sent and the points already sent */

function readBoard() {
  const saved = read("board", {});
  const out = { waiting: {}, sent: {}, rounds: ROUNDS };
  const old = (level) => (ROUNDS[level] || 0) !== (saved.rounds?.[level] || 0);
  for (const [level, run] of Object.entries(saved.waiting || {})) {
    if (!old(level) && run?.report && Number.isFinite(run.points)) {
      out.waiting[level] = { level, report: run.report, points: run.points, at: run.at };
    }
  }
  for (const [level, points] of Object.entries(saved.sent || {})) {
    if (!old(level) && Number.isFinite(points)) out.sent[level] = points;
  }
  return out;
}

export const waitingRuns = () => Object.values(board.waiting);
export const waitingRun = (level) => board.waiting[level] || null;

// Returns the stored run, or null when something as good is already waiting or sent.
export function keepWaiting(level, report, points) {
  if (!(points > Math.max(board.waiting[level]?.points || 0, board.sent[level] || 0))) return null;
  const run = { level, report, points, at: Date.now() };
  board.waiting[level] = run;
  write("board", board);
  return run;
}

export function markSent(level, points) {
  board.sent[level] = Math.max(points, board.sent[level] || 0);
  if (board.waiting[level]?.points <= points) delete board.waiting[level];
  write("board", board);
}

export function dropWaiting(run) {
  if (board.waiting[run.level] !== run) return;
  delete board.waiting[run.level];
  write("board", board);
}

// What was sent belongs to the old name, so it is forgotten.
export function setName(name) {
  if (name === settings.name) return;
  settings.name = name;
  if (!name) settings.autoSubmit = false;
  saveSettings();
  board.sent = {};
  write("board", board);
}
