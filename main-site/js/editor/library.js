// The player's own levels and songs, kept on this device in IndexedDB.
//
// levels: { key, data, song, shared, at }   song: key into songs, shared: id of its link or null
// songs:  { key, name, mp3, info }          info: what prepareSong() found, without the file
//   and, when there are any: taps and tapSource (its tap map), picked (another player's song),
//   sent (the server's id once shared), share ({ open, title, artist }), sentTaps

const NAME = "dancingline-levels";

let opening = null;
function open() {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("levels", { keyPath: "key" });
      req.result.createObjectStore("songs", { keyPath: "key" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((err) => {
    opening = null;
    throw err;
  });
  return opening;
}

async function run(store, mode, work) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const change = db.transaction(store, mode);
    const req = work(change.objectStore(store));
    change.oncomplete = () => resolve(req.result);
    change.onerror = change.onabort = () => reject(change.error);
  });
}

export const newKey = () => crypto.randomUUID();
export const getLevel = (key) => run("levels", "readonly", (s) => s.get(key));
export const getSong = (key) => run("songs", "readonly", (s) => s.get(key));
export const saveSong = (song) => run("songs", "readwrite", (s) => s.put(song));

export async function allLevels() {
  return (await run("levels", "readonly", (s) => s.getAll())).sort((a, b) => b.at - a.at);
}

export function saveLevel(level) {
  level.at = Date.now();
  // Asks the browser not to clear it when space runs low.
  navigator.storage?.persist?.().catch(() => {});
  return run("levels", "readwrite", (s) => s.put(level));
}

// Takes out a level, and its song when no other level plays it.
export async function deleteLevel(key) {
  const level = await getLevel(key);
  await run("levels", "readwrite", (s) => s.delete(key));
  if (level && !(await allLevels()).some((l) => l.song === level.song)) await run("songs", "readwrite", (s) => s.delete(level.song));
}
