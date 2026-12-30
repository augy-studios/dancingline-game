// A short plain summary of what a sent change would alter, for the maker.

// The database doesn't keep the order of keys, so compare with them sorted.
export function stable(value) {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (!value || typeof value !== "object") return JSON.stringify(value) ?? "null";
  return `{${Object.keys(value).filter((k) => value[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${stable(value[k])}`).join(",")}}`;
}

const differs = (a, b, ...keys) => keys.some((k) => stable(a?.[k] ?? null) !== stable(b?.[k] ?? null));
const some = (n, word) => `${n} ${word}`;
const counts = (what, added, removed, changed) => {
  const parts = [changed && some(changed, "changed"), added && some(added, "added"), removed && some(removed, "removed")].filter(Boolean);
  return parts.length ? `${what}: ${parts.join(", ")}` : null;
};

// How many entries of each list the other one doesn't have, keeping their order.
function unmatched(a, b) {
  let above = new Array(b.length + 1).fill(0);
  for (const x of a) {
    const line = [0];
    for (let j = 0; j < b.length; j++) line.push(x === b[j] ? above[j] + 1 : Math.max(line[j], above[j + 1]));
    above = line;
  }
  return [a.length - above[b.length], b.length - above[b.length]];
}

function paired(what, gone, came) {
  const changed = Math.min(gone, came);
  return counts(what, came - changed, gone - changed, changed);
}

// Things and scenery pieces, matched by number or name.
function byId(what, a = [], b = [], key) {
  const old = new Map(a.map((t) => [t[key], stable(t)]));
  let added = 0, changed = 0;
  for (const t of b) {
    if (!old.has(t[key])) added++;
    else if (old.get(t[key]) !== stable(t)) changed++;
    old.delete(t[key]);
  }
  return counts(what, added, old.size, changed);
}

const ON_PATH = [["jump", "jumps"], ["gem", "gems"], ["lantern", "crowns"], ["flip", "reverse gravity"], ["glide", "glides"], ["drop", "drops"], ["w", "widths"], ["wall", "walls"]];
const KNOWN = ["v", "name", "maker", "difficulty", "seed", "start", "song", "speed", "width", "dir", "thick", "track", "rise", "ground", "water", "base", "pieces", "looks", "cameras", "things", "moves"];

// Lines that say how `next` differs from `old`.
export function summary(old, next) {
  const lines = [];
  if (differs(old, next, "name")) lines.push(`Name: "${old.name}" becomes "${next.name}"`);
  const [a, b] = [old.track ?? [], next.track ?? []];
  const lengths = (track) => track.map((s) => s.b ?? s);
  lines.push(paired("Path turns", ...unmatched(lengths(a), lengths(b))));
  const extras = ON_PATH.filter(([k]) => stable(a.map((s) => s[k]).filter((v) => v != null)) !== stable(b.map((s) => s[k]).filter((v) => v != null)));
  if (extras.length) lines.push(`On the path: ${extras.map(([, word]) => word).join(", ")} changed`);
  lines.push(byId("Things", old.things, next.things, "id"));
  lines.push(byId("Scenery pieces", old.pieces, next.pieces, "key"));
  if (differs(old, next, "base") || Boolean(old.pieces) !== Boolean(next.pieces)) lines.push("The scenery changed");
  lines.push(paired("Animations", ...unmatched((old.moves ?? []).map(stable), (next.moves ?? []).map(stable))));
  if (differs(old, next, "looks")) lines.push("Colours changed");
  if (differs(old, next, "cameras")) lines.push("Camera changed");
  if (differs(old.song, next.song, "id", "base")) lines.push("The song changed");
  else if (differs(old.song, next.song, "bpm", "from", "length")) lines.push("The song's tempo or start changed");
  if (differs(old, next, "speed", "width", "thick", "dir", "start")) lines.push("Speed, path size or opening changed");
  if (differs(old, next, "difficulty")) lines.push(`Difficulty: ${old.difficulty} becomes ${next.difficulty}`);
  if (differs(old, next, "ground", "water")) lines.push("Ground or water changed");
  if (differs(old, next, "rise")) lines.push("Parts that come in changed");
  const rest = [...new Set([...Object.keys(old), ...Object.keys(next)])].filter((k) => !KNOWN.includes(k));
  if (differs(old, next, "seed", ...rest)) lines.push("Other settings changed");
  return lines.filter(Boolean);
}
