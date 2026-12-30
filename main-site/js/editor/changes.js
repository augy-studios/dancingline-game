// Edit links: the maker's link and the changes waiting, and someone else's level being changed and sent.

import { clean, tryOut } from "../made/format.js";
import { acceptChange, declineChange, getChange, keptLink, listChanges, openForEdit, sendChange, setEditLink } from "../made/cloud.js";
import { signedIn } from "../session.js";
import { closeModal } from "../ui.js";
import { allLevels, getSong, newKey, saveLevel } from "./library.js";
import { btn, el, note, words } from "./parts.js";
import { sheet, signInBox } from "./sheet.js";
import { keepCopy, keepSong, localCopy, mineRow, named, openMine, refresh, sameSong, songRow, takeVersion } from "./online.js";

let page = null;
export const setPage = (parts) => { page = parts; };

const BEFORE = " (before the change)";
const when = (at) => new Date(at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
const complain = () => el("p", { className: "wrong", role: "alert" });

// A button that needs a second press.
function twice(text, sure, act, options) {
  let asked = false;
  const b = btn(text, () => {
    if (asked) return act(b);
    asked = true;
    b.replaceChildren(sure);
  }, options);
  return b;
}

/* The maker: the edit link, in the share window */

export function linkSection(level, redraw, copy) {
  const wrong = complain();
  const set = async (button, on) => {
    button.disabled = true;
    try {
      const link = await setEditLink(level.id, on);
      await refresh();
      await redraw();
      if (link) await copy(link);
    } catch (err) {
      wrong.textContent = err.message;
      button.disabled = false;
    }
  };
  const link = keptLink(level.id, level.edit);
  const box = el("section", { className: "edit-link" }, el("h3", { textContent: "Edit link" }),
    el("p", { className: "note left warn", textContent: "Anyone who has this link can send changes to this level, so share it with care. Nothing changes until you accept." }));
  if (!level.edit) {
    box.append(btn("Make an edit link", (e) => set(e.currentTarget, true), { ico: "pencil" }));
  } else {
    box.append(...[
      link ? el("p", { className: "link", textContent: link }) : note("The link was made on another device. Replace it to get one here."),
      link && btn("Copy the edit link", () => copy(link), { ico: "copy" }),
      el("div", { className: "ed-row" },
        twice("Replace with a new one", "Really? The old link stops working", (b) => set(b, true), { kind: "btn-small" }),
        twice("Turn it off", "Really turn it off?", (b) => set(b, false), { kind: "btn-small" })),
    ].filter(Boolean));
  }
  box.append(wrong);
  return box;
}

/* The maker: what is waiting */

export async function changesSheet(id, name) {
  const title = `Changes to ${name}`;
  const still = sheet(title, note("Loading"));
  let found;
  try {
    found = await listChanges(id);
  } catch (err) {
    if (still()) sheet(title, note(err.message), btn("Try again", () => changesSheet(id, name)));
    return;
  }
  if (!still()) return;
  const cards = found.changes.map((change) => {
    const wrong = complain();
    const old = change.base_version !== found.version;
    const look = btn("Look at it", async () => {
      look.disabled = true;
      try {
        await lookAt({ id, name, change, version: found.version }, (text) => { wrong.textContent = text; });
      } catch (err) {
        wrong.textContent = err.message || "This change couldn't be opened.";
        look.disabled = false;
      }
    }, { ico: "play", kind: "btn-small" });
    return el("article", { className: "change" }, ...[
      el("strong", { textContent: `From ${change.by || "someone"}` }),
      el("small", { textContent: when(change.at) }),
      change.note && el("p", { className: "said", textContent: change.note }),
      el("ul", {}, ...(change.summary.length ? change.summary : ["No difference from your level now."]).map((line) => el("li", { textContent: line }))),
      old && el("p", { className: "note left warn", textContent: "You have changed the level since they made this. Accepting replaces your newer version with theirs." }),
      wrong,
      el("div", { className: "ed-row" }, look, ...decide({ id, change, version: found.version }, wrong, found.official, () => changesSheet(id, name))),
    ].filter(Boolean));
  });
  sheet(title,
    found.official && note("This level is published now, so it can't be changed."),
    ...(cards.length ? cards : [note("Nothing is waiting.")]));
}

// The Accept and Decline buttons. `after` draws the place they are on again, when it is still there.
function decide({ id, change, version }, wrong, official, after) {
  const fail = (button) => (err) => { wrong.textContent = err.message || "That didn't work. Try again."; button.disabled = false; };
  const old = change.base_version !== version;
  const run = (button) => {
    button.disabled = true;
    accept(id, change, version).catch(fail(button));
  };
  const yes = official ? null : old ? twice("Accept", "Replace my newer version?", run, { kind: "btn-small btn-primary" }) : btn("Accept", (e) => run(e.currentTarget), { kind: "btn-small btn-primary" });
  const no = twice("Decline", "Really decline?", async (button) => {
    button.disabled = true;
    try {
      await declineChange(id, change.id);
      page.toast("Declined");
      await refresh();
      await after();
    } catch (err) {
      fail(button)(err);
    }
  }, { kind: "btn-small" });
  return [yes, no].filter(Boolean);
}

async function accept(id, change, version) {
  const open = page.editorNow();
  if (open) await open.save();
  const made = await acceptChange(id, change.id, version, change.at);
  // Nothing is lost: what was there before stays in the library.
  const local = await localCopy(id);
  let kept = true;
  try {
    if (local) await takeVersion(local, made.data, made.version, BEFORE);
    else await keepCopy({ ...made.previous, name: named(made.previous.name, BEFORE) }, {}, { copied: true });
  } catch (err) {
    console.error(err);
    kept = false;
  }
  closeModal("shareModal");
  if (open && local) await page.edit(local.key);
  else if (open) page.leave();
  else page.drawMine();
  page.toast(kept ? "Accepted. Your link shows the new version" : "Accepted, but this device couldn't keep a copy");
}

// The changed level in the editor's view. Nothing of it is saved.
async function lookAt({ id, name, change, version }, says) {
  says("Getting the level");
  const found = await getChange(id, change.id);
  const local = await localCopy(id);
  const song = local && sameSong(local.data.song, found.data.song) ? await getSong(local.song) : await songRow(found.data, { copied: true });
  const open = page.editorNow();
  if (open) await open.save();
  const back = open ? (open.entry.look ? open.entry.look.back : open.entry.key) : null;
  closeModal("shareModal");
  says("");
  await page.openEditor({ key: "look", shared: null, data: found.data, look: { id, name, change: { ...change, at: found.at }, version, back } }, song);
}

// Out of looking, to what was open before.
export async function stopLooking(entry) {
  closeModal("shareModal");
  if (entry.look.back) await page.edit(entry.look.back);
  else await page.editorNow()?.leave();
}

// Accept or decline, while looking.
export function lookSheet(entry) {
  const { id, change, version } = entry.look;
  const wrong = complain();
  sheet(`${change.by || "Someone"}'s change`,
    note("This is how the level would look. Nothing here is saved."),
    el("ul", { className: "change-list" }, ...change.summary.map((line) => el("li", { textContent: line }))),
    change.base_version !== version && el("p", { className: "note left warn", textContent: "You have changed the level since they made this. Accepting replaces your newer version with theirs." }),
    wrong,
    el("div", { className: "ed-row" }, ...decide({ id, change, version }, wrong, false, () => stopLooking(entry))));
}

/* Someone else's level, opened by its edit link */

export async function openEditLink(id, secret, says) {
  says("Opening the level");
  try {
    const found = await openForEdit(id, secret);
    if (signedIn()) await refresh().catch(() => {});
    const own = found.yours && mineRow(id);
    if (own) {
      page.toast("This is your own level");
      return openMine(own, says);
    }
    const edit = { id, secret, version: found.version, maker: found.maker, loaded: JSON.stringify(clean(found.data)) };
    const had = (await allLevels()).find((l) => l.edit?.id === id);
    let key = had?.key;
    if (had) {
      // A copy nothing was done to follows the shared level. A changed one stays as it is.
      if (had.edit.version !== found.version && JSON.stringify(clean(had.data)) === JSON.stringify(clean(JSON.parse(had.edit.loaded)))) {
        if (!sameSong(had.data.song, found.data.song)) had.song = await keepSong(found.data, { copied: true });
        had.data = clean(found.data);
        had.edit = edit;
      } else had.edit = { ...had.edit, secret, maker: found.maker };
      await saveLevel(had);
    } else {
      key = await keepCopy(found.data, { edit }, { copied: true, step: () => says("Getting the song") });
    }
    says("");
    await page.edit(key);
  } catch (err) {
    says(err.message || "This level couldn't be opened.");
  }
}

// Sends the whole changed level to its maker.
export async function sendSheet(ed, again) {
  const { entry } = ed;
  const { id, secret } = entry.edit;
  const title = "Send your changes";
  if (!signedIn()) {
    sheet(title, ...signInBox("Sending changes needs an account. Your work stays on this device.", again, { share: entry.key }));
    return;
  }
  const still = sheet(title, note("Loading"));
  let found;
  try {
    found = await openForEdit(id, secret);
  } catch (err) {
    if (still()) sheet(title, note(err.message), btn("Try again", () => sendSheet(ed, again)));
    return;
  }
  if (!still()) return;
  if (found.yours) return sheet(title, note("This is your own level. Open it under My shared levels and use Share to update it."));

  const by = entry.edit.maker || "its maker";
  const wrong = complain();
  let text = "";
  const state = found.sent && el("p", { className: "note left sent-state", textContent: {
    waiting: `Your change from ${when(found.sent.at)} is waiting. Sending again replaces it.`,
    accepted: "Your last change was accepted.",
    declined: "Your last change was declined.",
  }[found.sent.status] });
  const send = btn(found.sent?.status === "waiting" ? "Send again" : "Send changes", async () => {
    wrong.textContent = "";
    try {
      tryOut(clean(ed.data));
    } catch (err) {
      wrong.textContent = `${err.message}${err.beat != null ? ` It stops at beat ${Math.round(err.beat * 10) / 10}.` : ""}`;
      return;
    }
    send.disabled = true;
    try {
      await ed.save();
      await sendChange({ id, secret, data: ed.data, version: entry.edit.version, note: text });
      await sendSheet(ed, again);
      page.toast("Sent to the maker");
    } catch (err) {
      if (err.status === 401) return sendSheet(ed, again);
      wrong.textContent = err.message || "Sending didn't work. Try again.";
      send.disabled = false;
    }
  }, { ico: "send", kind: "btn-primary" });

  let behind = found.version !== entry.edit.version;
  // Their version is this copy already, as after accepting it.
  if (behind && JSON.stringify(clean(found.data)) === JSON.stringify(clean(ed.data))) {
    entry.edit = { ...entry.edit, version: found.version, loaded: JSON.stringify(clean(found.data)) };
    await ed.save();
    behind = false;
  }
  const theirs = behind && btn("Get their newer version", async () => {
    theirs.disabled = true;
    try {
      await ed.save();
      // The work so far stays, as a level of its own.
      await saveLevel({ ...entry, key: newKey(), edit: undefined, data: { ...entry.data, name: named(entry.data.name, " (your copy)") } });
      if (!sameSong(entry.data.song, found.data.song)) entry.song = await keepSong(found.data, { copied: true });
      entry.data = clean(found.data);
      entry.edit = { ...entry.edit, version: found.version, loaded: JSON.stringify(entry.data) };
      await saveLevel(entry);
      closeModal("shareModal");
      await page.edit(entry.key);
    } catch (err) {
      wrong.textContent = err.message || "That didn't work. Try again.";
      theirs.disabled = false;
    }
  });
  sheet(title,
    note(`You're editing ${entry.data.name} by ${by}. The shared level stays as it is until ${entry.edit.maker || "the maker"} accepts.`),
    state,
    behind && el("p", { className: "note left warn", textContent: `${entry.edit.maker || "The maker"} has changed the level since you opened it.` }),
    theirs,
    words("Note for the maker", "", 300, (v) => { text = v; }, "What did you change? Not needed"),
    wrong, send);
}
