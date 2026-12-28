// Settings and records, kept on this device only.

const KEY = "dancingline";

export const DEFAULTS = {
  line: "cube",
  music: 80,
  sfx: 70,
  offset: 0,
  guides: true,
  shadows: true,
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
let records = read("records", {});

export function saveSettings() {
  write("settings", settings);
}

export function recordFor(id) {
  return { best: 0, gems: 0, lanterns: 0, ...records[id] };
}

// Returns true when the run beat the saved percentage.
export function saveRun(id, run) {
  const old = recordFor(id);
  records[id] = {
    best: Math.max(old.best, run.best),
    gems: Math.max(old.gems, run.gems),
    lanterns: Math.max(old.lanterns, run.lanterns),
  };
  write("records", records);
  return run.best > old.best;
}

export function clearRecords() {
  records = {};
  write("records", records);
}
