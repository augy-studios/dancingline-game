// The small form parts the editor's panels are made of, and the pictures of things.

import { Color, DirectionalLight, HemisphereLight, Mesh, MeshLambertMaterial, PerspectiveCamera, Scene, WebGLRenderer } from "../../vendor/three.min.js";
import { geometryOf, sizeOf } from "../game/things.js";
import { icon } from "../icons.js";
import { el } from "../session.js";

export { el };

// `press` true or false makes it a switch.
export function btn(text, onclick, { ico, kind = "", press, title, off } = {}) {
  const b = el("button", { type: "button", className: `btn ${kind}`, onclick, disabled: Boolean(off) });
  if (ico) b.append(el("span", { innerHTML: icon(ico) }));
  if (text) b.append(text);
  if (title) { b.title = title; if (!text) b.setAttribute("aria-label", title); }
  if (press !== undefined) b.setAttribute("aria-pressed", String(press));
  return b;
}

export const row = (...children) => el("div", { className: "ed-row" }, ...children.filter(Boolean));
export const two = (...children) => el("div", { className: "two" }, ...children.filter(Boolean));
export const three = (...children) => el("div", { className: "three" }, ...children.filter(Boolean));
export const note = (text) => el("p", { className: "note", textContent: text });
export function set(title, ...children) {
  return el("div", { className: "set" }, ...(title ? [el("h3", { textContent: title })] : []), ...children.filter(Boolean));
}

const shown = (n) => String(Math.round(n * 1000) / 1000);

// A number box. `onchange` gets the number, held between low and high.
export function num(label, value, onchange, { low = -Infinity, high = Infinity, step = 1, kind = "", hint = "" } = {}) {
  const input = el("input", { type: "number", value: shown(value), step: "any", inputMode: "decimal" });
  const take = (n, coming) => {
    if (!Number.isFinite(n)) return;
    const v = Math.max(low, Math.min(high, n));
    if (!coming || v !== n) input.value = shown(v);
    onchange(v);
  };
  input.addEventListener("change", () => (input.value === "" ? (input.value = shown(value)) : take(Number(input.value))));
  input.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    take(Number(input.value) + (e.key === "ArrowUp" ? 1 : -1) * step * (e.shiftKey ? 10 : 1));
  });
  const box = el("label", { className: `fld ${kind}` }, label, input);
  if (hint) box.title = hint;
  box.show = (v) => { if (document.activeElement !== input) input.value = shown(v); };
  return box;
}

export function xyz(value, onchange, options = {}) {
  const boxes = ["X", "Y", "Z"].map((name, i) => num(name, value[i], (v) => onchange(i, v), { ...options, kind: name.toLowerCase() }));
  const all = three(...boxes);
  all.show = (v) => boxes.forEach((b, i) => b.show(v[i]));
  return all;
}

export function pick(label, value, options, onchange) {
  const select = el("select", { onchange: () => onchange(select.value) },
    ...options.map(([v, text]) => el("option", { value: v, textContent: text, selected: String(v) === String(value) })));
  return el("label", { className: "fld" }, label, select);
}

export function colour(label, value, onchange) {
  const input = el("input", { type: "color", value });
  input.addEventListener("input", () => onchange(input.value));
  return el("label", { className: "fld" }, label, input);
}

export function words(label, value, most, onchange, placeholder = "") {
  const input = el("input", { type: "text", value, maxLength: most, placeholder, autocomplete: "off" });
  input.addEventListener("input", () => onchange(input.value));
  return el("label", { className: "fld" }, label, input);
}

export function tick(label, on, onchange, small = "") {
  const input = el("input", { type: "checkbox", checked: on });
  input.setAttribute("role", "switch");
  input.addEventListener("change", () => onchange(input.checked));
  return el("label", { className: "switch" }, el("span", {}, label, ...(small ? [el("small", { textContent: small })] : [])), input);
}

export function slide(label, value, low, high, step, onchange, say = String) {
  const out = el("output", { textContent: say(value) });
  const input = el("input", { type: "range", min: low, max: high, step, value });
  input.addEventListener("input", () => { out.textContent = say(Number(input.value)); onchange(Number(input.value)); });
  return el("label", { className: "slider" }, el("span", { textContent: label }), out, input);
}

/* Pictures of things, drawn once each when first shown */

const SIDE = 112;
const pictures = new Map();
let studio = null;

function draw(kind) {
  studio ??= (() => {
    const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.setSize(SIDE, SIDE, false);
    const scene = new Scene(), sun = new DirectionalLight("#fff4d8", 2.6);
    sun.position.set(-3, 6, -4);
    const camera = new PerspectiveCamera(24, 1, 0.1, 4000);
    const mesh = new Mesh(undefined, new MeshLambertMaterial({ vertexColors: true, color: new Color("#ffffff"), side: 2 }));
    scene.add(new HemisphereLight("#ffffff", "#98a8b8", 1.9), sun, mesh);
    return { renderer, scene, camera, mesh };
  })();
  const { renderer, scene, camera, mesh } = studio;
  const geo = geometryOf(kind, null);
  if (!geo) return "";
  const { min, max } = sizeOf(kind);
  const mid = [0, 1, 2].map((i) => (min[i] + max[i]) / 2);
  const far = (Math.hypot(...[0, 1, 2].map((i) => max[i] - min[i])) || 1) * 2.35;
  mesh.geometry = geo;
  camera.position.set(mid[0] - far * 0.58, mid[1] + far * 0.52, mid[2] - far * 0.63);
  camera.lookAt(...mid);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL("image/png");
}

export function picture(kind) {
  if (!pictures.has(kind)) pictures.set(kind, draw(kind));
  return pictures.get(kind);
}
