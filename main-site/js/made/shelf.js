// The levels the home page can open: the built-in ones, then ones players made. They have a tab each.
// Built-in levels keep their index. Made ones are added after them and never move.

import { compileLevel } from "../game/level.js";
import { tapsPerSecond } from "../game/points.js";
import { songUrl } from "./cloud.js";
import { clean, toDef } from "./format.js";

export function createShelf(builtIn) {
  const all = [...builtIn];
  const compiled = builtIn.map((def) => compileLevel(def));
  let official = []; // ids, oldest official first

  const find = (id) => all.findIndex((def) => def.id === id);

  // `row` is what the server sends. Returns its index, or -1 when it can't be read.
  function put(row, isOfficial = row.official) {
    let def, level;
    try {
      const data = clean(row.data);
      def = toDef(data, { id: row.id, src: data.song.id ? songUrl(data.song.id) : null });
      def.official = Boolean(isOfficial);
      def.version = row.version;
      level = compileLevel(def);
    } catch (err) {
      console.warn("a level couldn't be read:", err);
      return -1;
    }
    let i = find(def.id);
    if (i >= 0 && !all[i].made) return -1;
    if (i < 0) i = all.length;
    all[i] = def;
    compiled[i] = level;
    if (!def.official) official = official.filter((id) => id !== def.id);
    return i;
  }

  // The whole official list. Returns true when the home page has to be drawn again.
  function setOfficial(rows) {
    const before = mark();
    const ids = [];
    for (const row of rows) if (put(row, true) >= 0) ids.push(row.id);
    for (const id of official) if (!ids.includes(id)) all[find(id)].official = false;
    official = ids;
    return mark() !== before;
  }

  const mark = () => official.map((id) => `${id}:${all[find(id)].version}`).join();
  const tabOf = (i) => (i < builtIn.length ? "site" : "community");
  // A tab's levels, easiest first
  const order = (tab = "site") => (tab === "site" ? [...builtIn.keys()] : official.map(find)).sort((a, b) => tapsPerSecond(all[a]) - tapsPerSecond(all[b]));

  // The level after this one on its tab, or null.
  function next(i) {
    const list = order(tabOf(i));
    const at = list.indexOf(i);
    return at < 0 ? null : list[at + 1] ?? null;
  }

  return { all, compiled, put, setOfficial, order, next, find, tabOf };
}

// Only official made levels count on the leaderboard.
export const onBoard = (def) => !def.made || def.official === true;
