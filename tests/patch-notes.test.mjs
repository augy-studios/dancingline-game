// The patch notes: PATCHNOTES.md, the Patch notes page's data made from it,
// that the version in sw.js has its entry, and that sw.js fetches the data
// from the network first.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  DATE_IN_TEXT, NOTES_DATA, NOTES_SOURCE, newestSmallVersions, parsePatchNotes, patchNotesData, shownVersions,
} from "../scripts/build-patch-notes.mjs";

const read = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
const notes = parsePatchNotes(read(NOTES_SOURCE));
const versions = notes.days.flatMap((day) => day.versions);
const data = read(NOTES_DATA);
const worker = read(new URL("../main-site/sw.js", import.meta.url));

// A small set of notes that reads well, to break one line of at a time.
const GOOD = [
  "# Patch notes", "What's new.", "", "## 2 March 2026", "", "### v17", "- **Skins:** one more.", "- Tidier.",
  "", "## 1 March 2026", "", "### v15", "- First.", "", "### Before v15", "- The start.", "",
];

function refused(index, line, pattern) {
  const lines = [...GOOD];
  lines[index] = line;
  assert.throws(() => parsePatchNotes(lines.join("\n")), pattern);
}

test("good notes are read, with Windows line ends too", () => {
  const [first, second] = parsePatchNotes(GOOD.join("\r\n")).days;
  assert.deepEqual(first.versions[0].changes, [[{ text: "Skins:", isBold: true }, { text: " one more." }], [{ text: "Tidier." }]]);
  assert.equal(second.versions[1].number, 0);
});

test("what the page can't show is refused, with its line", () => {
  refused(0, "# Notes", /line 1: the first line/);
  refused(3, "## 31 February 2026", /line 4: .* is not a date/);
  refused(3, "## 1 March 2026", /line 10: .* must be earlier/);
  refused(5, "### v15", /line 12: v15 must be lower/);
  refused(5, "### 17", /line 6: "17" is not a version/);
  refused(5, "### v17 (tiny)", /line 6: .* is not a version/);
  refused(12, "- Behind the scenes: tidying.", /line 12: v15 has nothing for players/);
  refused(7, "- Fixed on 1 March.", /line 8: .*no dates/);
  refused(12, "", /line 12: v15 has no changes/);
  refused(7, "  - Nested.", /line 8: no lists inside a list/);
  refused(7, "- A `word`.", /line 8: .*code/);
  refused(7, "- See https://example.com", /line 8: .*links/);
  refused(7, "- **Half bold.", /line 8: .*bold/);
  refused(7, "- One \u2014 two.", /line 8: .*em dash/);
  refused(7, "- See GitHub.", /line 8: .*GitHub/);
  refused(7, "- Made in 4b0c53b.", /line 8: .*hashes/);
  refused(7, "- Autoplay is faster.", /line 8: .*hidden/);
  refused(7, "- A jump of 3 beats.", /line 8: .*beats/);
  refused(7, "Loose words.", /line 8: "Loose words\."/);
});

test("small versions and lines not for players stay off the page", () => {
  const lines = [...GOOD];
  lines[5] = "### v18 (small)\n- Tiny secret words.\n\n### v17";
  lines[12] = "- First.\n- Behind the scenes: tidying.\n- **Admin:** a new list.";
  const parsed = parsePatchNotes(lines.join("\n"));
  assert.deepEqual(newestSmallVersions(parsed), [18]);
  assert.deepEqual(shownVersions(parsed)[1], { number: 15, name: "v15", changes: [[{ text: "First." }]] });
  assert.doesNotMatch(patchNotesData(parsed), /secret|tidying|new list|March|2026/);
});

test("patch-notes.json is up to date and holds no date", () => {
  assert.ok(data === patchNotesData(notes), "run node scripts/build-patch-notes.mjs");
  assert.doesNotMatch(data, DATE_IN_TEXT);
});

test("the version in sw.js is the newest entry", () => {
  const number = Number(/^const VERSION = "dancingline-v(\d+)";/m.exec(worker)[1]);
  assert.equal(versions[0].number, number, `add v${number} to PATCHNOTES.md, then run node scripts/build-patch-notes.mjs`);
});

test("sw.js fetches the notes from the network first, and keeps a copy", () => {
  assert.match(worker, /^ {2}"\/patch-notes\.json",$/m);
  assert.match(worker, /url\.pathname === PATCH_NOTES_FILE\) \{\n\s+event\.respondWith\(patchNotes\(event\)\)/);
  assert.match(worker, /async function patchNotes\(event\) \{[\s\S]*?const fromNetwork = fetch\([\s\S]*?cache\.match\(PATCH_NOTES_FILE\)/);
  const hosting = JSON.parse(read(new URL("../main-site/vercel.json", import.meta.url)));
  const rule = hosting.headers.find((entry) => entry.source === "/patch-notes.json");
  assert.deepEqual(rule.headers, [{ key: "Cache-Control", value: "no-cache" }]);
});
