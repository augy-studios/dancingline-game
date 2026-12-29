// The account window: sign in, and for admins the way to the admin page.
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
  if (!user) return signInForm(body, { during, say, onUser: draw, reopen: REOPEN });
  const out = button("Sign out", () => during(out, async () => {
    const done = signOut();
    draw(null);
    await done;
  }));
  body.replaceChildren(
    el("div", { className: "account-who" }, el("p", { textContent: `Signed in as ${user.username}` }), out),
    user.is_admin
      ? el("a", { className: "btn btn-primary", href: "/admin", textContent: "Admin page" })
      : el("p", { className: "note left", textContent: "Your account is approved. An admin can give it more to do." })
  );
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
