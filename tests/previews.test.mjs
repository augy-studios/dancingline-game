// The previews of shared links, with a small stand-in for Supabase.
// Run with: node --test tests/previews.test.mjs

import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import page from "../main-site/api/page.js";
import { LEVELS } from "../main-site/js/levels/index.js";
import { clean, PLAIN_LOOK } from "../main-site/js/made/format.js";

const site = new URL("../main-site", import.meta.url).pathname;
const look = { ...PLAIN_LOOK, beat: 0, over: 0, sky: "#123456", path: "#ff0000" };
const data = (more) => clean({
  v: 1, name: `Hill "run" <b>`, maker: "Ann", song: { id: null, bpm: 120, from: 0, length: 60 },
  speed: 11, width: 2.7, thick: 1, track: [4, 2, 4, 2, 4, 2, 4], looks: [look], ...more,
});
let rows, asked, down;

test.beforeEach((t) => {
  process.env.SUPABASE_URL = "http://db.invalid";
  process.env.SUPABASE_SERVICE_KEY = "test-key";
  t.mock.method(console, "error", () => {});
  rows = { abcdefg: { id: "abcdefg", data: data(), maker: "Ann", version: 4, official: false } };
  asked = [];
  down = false;
  globalThis.fetch = async (address) => {
    asked.push(String(address));
    if (down) throw new TypeError("down");
    const id = new URL(address).searchParams.get("id")?.replace("eq.", "");
    return new Response(JSON.stringify(rows[id] ? [rows[id]] : []));
  };
});

async function get(query, method = "GET") {
  const out = { headers: {} };
  await page({ method, query, headers: {} }, {
    setHeader(name, value) { out.headers[name] = value; },
    status(code) { out.status = code; return this; },
    send(body) { out.body = body; return this; },
    json(body) { out.body = body; return this; },
  });
  return out;
}
const tag = (html, name) => {
  const all = [...html.matchAll(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`, "g"))];
  assert.ok(all.length <= 1, `${name} is there ${all.length} times`);
  return all[0]?.[1];
};
const rest = (html) => html.slice(html.indexOf("<body"));
const file = (name) => readFileSync(`${site}/${name}.html`, "utf8");

test("a level link shows the level's name, maker and own colour, on the editor's page", async () => {
  const { status, body } = await get({ link: "level", level: "abcdefg" });
  assert.equal(status, 200);
  assert.equal(tag(body, "og:title"), "Hill &#34;run&#34; &#60;b&#62;");
  assert.match(tag(body, "og:description"), /^A level by Ann\. Difficulty \d+ of 10, \d:\d\d long\./);
  assert.equal(tag(body, "theme-color"), "#123456");
  assert.equal(tag(body, "og:url"), "https://dlf.uwuapps.org/l/abcdefg");
  assert.equal(tag(body, "og:image"), "https://dlf.uwuapps.org/api/page?picture=abcdefg&#38;v=4");
  assert.equal(tag(body, "twitter:card"), "summary_large_image");
  assert.equal(tag(body, "robots"), "noindex");
  assert.equal(body.match(/<title>/g).length, 1);
  assert.equal(rest(body), rest(file("editor")));
  assert.ok(!asked.some((a) => a.includes("dancingline_open_level")), "a preview counted as opening the level");
});

test("a shared run says how far it got, for a player's level and a built-in one", async () => {
  const made = (await get({ link: "play", level: "abcdefg", reached: "57" })).body;
  assert.match(tag(made, "og:title"), /^I reached 57% on Hill/);
  assert.equal(rest(made), rest(file("index")));
  assert.match(tag((await get({ link: "play", level: "skyline", reached: "100" })).body, "og:title"), /^I finished Skyline$/);
  for (const bad of [undefined, "0", "-3", "abc", "1e2", "<b>"]) assert.equal(tag((await get({ link: "play", level: "skyline", reached: bad })).body, "og:title"), "Skyline");
});

test("every built-in level has a preview picture and a colour", async () => {
  for (const { id } of LEVELS) {
    const { body } = await get({ link: "play", level: id });
    assert.equal(tag(body, "og:image"), `https://dlf.uwuapps.org/images/previews/${id}.jpg`);
    assert.ok(existsSync(`${site}/images/previews/${id}.jpg`), id);
    assert.match(tag(body, "theme-color"), /^#[0-9a-f]{6}$/);
  }
  assert.equal(asked.length, 0);
});

test("edit and race links have their own, and an edit link's page is never kept with its secret", async () => {
  const edit = (await get({ link: "edit", level: "abcdefg" })).body;
  assert.match(tag(edit, "og:title"), /^Help make Hill/);
  assert.equal(tag(edit, "og:url"), "https://dlf.uwuapps.org/edit/abcdefg");
  const race = (await get({ link: "join", id: "bcd-234" })).body;
  assert.match(tag(race, "og:description"), /BCD234/);
  assert.equal(rest(race), rest(file("index")));
  assert.ok(!(await get({ link: "join", id: `"><script>` })).body.includes(`"><script>"`));
});

test("a level that's gone, a bad link or a database that's down still opens the page as it is", async () => {
  assert.equal((await get({ link: "level", level: "zzzzzzz" })).body, file("editor"));
  assert.equal((await get({ link: "play", level: "../../x" })).body, file("index"));
  assert.equal((await get({ link: "constructor" })).body, file("index"));
  rows.abcdefg.data = { v: 99 };
  assert.equal((await get({ link: "level", level: "abcdefg" })).body, file("editor"));
  down = true;
  assert.equal((await get({ link: "edit", level: "abcdefg" })).body, file("editor"));
  delete process.env.SUPABASE_URL;
  assert.equal((await get({ link: "level", level: "abcdefg" })).body, file("editor"));
  assert.equal((await get({}, "POST")).status, 405);
});

test("a player's level is drawn as a PNG in its own colours", async () => {
  const { status, headers, body } = await get({ picture: "abcdefg" });
  assert.equal(status, 200);
  assert.equal(headers["Content-Type"], "image/png");
  assert.equal(body.readUInt32BE(16), 1200);
  assert.equal(body.readUInt32BE(20), 630);
  const at = body.indexOf("IDAT"), pixels = inflateSync(body.subarray(at + 4, at + 4 + body.readUInt32BE(at - 4)));
  assert.equal(pixels.length, (1200 * 3 + 1) * 630);
  assert.deepEqual([...pixels.subarray(1, 4)], [0x12, 0x34, 0x56]);
  let red = 0;
  for (let y = 0; y < 630; y++) for (let x = 0; x < 1200; x++) {
    const i = y * 3601 + 1 + x * 3;
    if (pixels[i] === 255 && !pixels[i + 1] && !pixels[i + 2]) red++;
  }
  assert.ok(red > 20000, `only ${red} pixels of path`);
  assert.equal((await get({ picture: "zzzzzzz" })).status, 404);
});
