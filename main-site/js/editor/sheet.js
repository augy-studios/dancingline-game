// The editor page's small window for sharing, reports, accounts and changes, and the sign-in form in it.

import { explain, signInForm } from "../session.js";
import { closeModal, hydrateIcons, openModal } from "../ui.js";
import { el, note } from "./parts.js";

const $ = (id) => document.getElementById(id);

// Fills the window and opens it. Returns a test of whether it still shows this.
export function sheet(title, ...children) {
  const close = el("button", { type: "button", className: "icon-btn small", innerHTML: '<span data-icon="close"></span>', ariaLabel: "Close", onclick: () => closeModal("shareModal") });
  const top = el("div", { className: "modal-head" }, el("h2", { id: "shareTitle", textContent: title }), close);
  $("shareBody").replaceChildren(top, ...children.filter(Boolean));
  hydrateIcons($("shareBody"));
  openModal("shareModal");
  return () => top.isConnected && !$("shareModal").classList.contains("hidden");
}

// Signing in can load the page again. These say where to carry on.
const AGAIN = "dancingline.editorSignedIn", AFTER = "dancingline.editorAfter";

// The form in place. `after` is what to come back to if the page has to reload.
export function signInBox(about, onUser, after = {}) {
  const wrong = el("p", { className: "wrong", role: "alert" });
  const box = el("div", { className: "account" });
  try {
    sessionStorage.setItem(AFTER, JSON.stringify(after));
  } catch {
    // Storage is blocked: a reload starts at the list.
  }
  signInForm(box, {
    onUser, reopen: AGAIN,
    say: (text = "") => { wrong.textContent = text; },
    async during(button, work) {
      button.disabled = true;
      wrong.textContent = "";
      try {
        await work();
      } catch (err) {
        wrong.textContent = explain(err);
      }
      button.disabled = false;
    },
  });
  return [note(about), box, wrong];
}

// What `signInBox` kept, once, after the reload that signing in caused.
export function cameBack() {
  try {
    if (!sessionStorage.getItem(AGAIN)) return null;
    sessionStorage.removeItem(AGAIN);
    return JSON.parse(sessionStorage.getItem(AFTER));
  } catch {
    return null;
  }
}
