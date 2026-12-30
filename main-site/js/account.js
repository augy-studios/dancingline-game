// The account window: sign in or make an account, and for admins the way to the admin page.
// Playing never needs this, so nothing here loads until it is opened.

import { button, el, explain, signedIn, signInForm, signOut, whoAmI } from "./session.js";
import { closeModal, hydrateIcons, openModal } from "./ui.js";

const REOPEN = "dancingline.reopenAccount";
const $ = (id) => document.getElementById(id);
const say = (text = "") => { $("accountMsg").textContent = text; };

// Runs a request with its button off, and shows what went wrong.
async function during(btn, work) {
  btn.disabled = true;
  say();
  try {
    await work();
  } catch (err) {
    say(explain(err, () => draw(null)));
  }
  btn.disabled = false;
}

function draw(user) {
  const body = $("accountBody");
  if (!user) {
    const about = el("p", { className: "note left", textContent: "An account is for sharing your own levels and songs. Playing needs none." });
    const form = el("div", { className: "account" });
    body.replaceChildren(about, form);
    return signInForm(form, { during, say, onUser: draw, reopen: REOPEN });
  }
  const out = button("Sign out", () => during(out, async () => {
    const done = signOut();
    draw(null);
    await done;
  }));
  body.replaceChildren(...[
    el("div", { className: "account-who" }, el("p", { textContent: `Signed in as ${user.username}` }), out),
    el("a", { className: "btn", href: "/editor", textContent: "Level editor" }),
    user.is_admin && el("a", { className: "btn btn-primary", href: "/admin", textContent: "Admin page" }),
  ].filter(Boolean));
}

export async function openAccount() {
  say();
  openModal("accountModal");
  if (!signedIn()) return draw(null);
  $("accountBody").replaceChildren(el("p", { className: "note left", textContent: "Loading" }));
  try {
    draw(await whoAmI());
  } catch (err) {
    $("accountBody").replaceChildren(button("Try again", () => { closeModal("accountModal"); openAccount(); }));
    say(explain(err, () => draw(null)));
  }
}

hydrateIcons($("accountModal"));
