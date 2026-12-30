// Signing in, shared by the account window and the admin page.

import { ApiError, call } from "./api.js";

const KEY = "dancingline.session", NAME = "dancingline.username"; // as shown, with its number
const TEXTS = {
  offline: "You're offline. Try again when you're connected.",
  timeout: "That took too long. Try again.",
  not_configured: "Accounts aren't set up on this site yet.",
  upstream: "The database didn't answer. Has migration 003 been run?",
};

export const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
export const button = (text, onclick, kind = "") => el("button", { type: "button", className: `btn btn-small ${kind}`, textContent: text, onclick });

let token = null;
try {
  token = localStorage.getItem(KEY);
} catch {
  // Storage is blocked: signed out.
}

function keep(value) {
  token = value;
  try {
    if (value) localStorage.setItem(KEY, value);
    else {
      localStorage.removeItem(KEY);
      localStorage.removeItem(NAME);
    }
  } catch {
    // Signed in for this page view only.
  }
}

export const signedIn = () => Boolean(token);
// Lets a signed-in admin use every uploaded song.
export const authHeader = () => (token ? { Authorization: `Bearer ${token}` } : {});
export const ask = (method, path, body) => call(method, path, body, token);
export const whoAmI = async () => remember((await ask("GET", "/api/auth/me")).user);

// "#12  someone", or the username alone when the account has no number
const label = ({ number, username }) => (number ? `#${number}\u2002${username}` : username);

// Keeps the name, so it can be shown before the server has answered.
function remember(user) {
  try {
    localStorage.setItem(NAME, label(user));
  } catch {
    // It's asked for again next time.
  }
  return user;
}

// Shows who is signed in: the number and username last known at once, then what the server says. Empty when nobody is.
export async function showName(show) {
  if (!token) return show("");
  try {
    show(localStorage.getItem(NAME) ?? "");
  } catch {
    // Storage is blocked.
  }
  try {
    show(label(await whoAmI()));
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      keep(null);
      show("");
    }
  }
}

export async function signOut() {
  const old = token;
  keep(null);
  await call("POST", "/api/auth/logout", {}, old);
}

// What to tell someone about a failed request. `onExpired` runs when the session has ended.
export function explain(err, onExpired) {
  if (err instanceof ApiError && err.status === 401 && token) {
    keep(null);
    onExpired?.();
    return "You were signed out. Sign in again.";
  }
  return err.message || TEXTS[err.code] || "Something went wrong. Try again.";
}

// Asks the browser to save the login. True when it can't be asked, so a page load has to do it.
async function offerToSave(id, password) {
  if (!("PasswordCredential" in window)) return true;
  try {
    const saving = navigator.credentials.store(new PasswordCredential({ id, name: id, password }));
    await Promise.race([saving, new Promise((done) => setTimeout(done, 800))]);
  } catch {
    // Saving passwords is turned off.
  }
  return false;
}

// Fills `body` with the form. `reopen` is a sessionStorage key set before a page load, for whoever shows the result.
export function signInForm(body, { during, say, onUser, reopen, tab = "signin" }) {
  const redraw = (next) => signInForm(body, { during, say, onUser, reopen, tab: next });
  const isNew = tab === "register";
  const tabs = el("div", { className: "mode-toggle" }, ...[["signin", "Sign in"], ["register", "Create account"]].map(([id, text]) => {
    const b = el("button", { type: "button", className: `mode-btn${tab === id ? " active" : ""}`, textContent: text, onclick: () => { say(); redraw(id); } });
    b.setAttribute("aria-pressed", String(tab === id));
    return b;
  }));
  const name = el("input", { className: "field", id: "accountName", name: "username", type: "text", autocomplete: "username", maxLength: 30, required: true, spellcheck: false });
  name.setAttribute("autocapitalize", "none");
  const pass = el("input", { className: "field", id: "accountPassword", type: "password", name: "password", autocomplete: isNew ? "new-password" : "current-password", maxLength: 200, required: true });
  const stay = el("input", { type: "checkbox" });
  const go = el("button", { type: "submit", className: "btn btn-primary", textContent: isNew ? "Create account" : "Sign in" });
  const form = el("form", { className: "account", id: "accountForm", method: "post", action: location.pathname },
    el("label", { className: "stack" }, el("span", { textContent: "Username" }), name),
    el("label", { className: "stack" }, el("span", { textContent: "Password" }), pass));
  if (isNew) form.append(el("p", { className: "note left", textContent: "At least 10 characters. There's no way to reset it yourself, so keep it somewhere safe." }));
  form.append(el("label", { className: "switch" }, el("span", { textContent: "Stay signed in for 30 days" }), stay));
  form.append(go);
  form.onsubmit = (e) => {
    e.preventDefault();
    during(go, async () => {
      // A new account works at once, and is signed in.
      const got = await call("POST", `/api/auth/${isNew ? "register" : "login"}`, { username: name.value, password: pass.value, remember: stay.checked });
      keep(got.token);
      remember(got.user);
      // Safari and Firefox offer to save a password when a page load follows its form.
      if ((await offerToSave(got.user.username, pass.value)) && localStorage.getItem(KEY)) {
        if (reopen) sessionStorage.setItem(reopen, "1");
        location.reload();
        return;
      }
      onUser(got.user);
    });
  };
  body.replaceChildren(tabs, form);
}
