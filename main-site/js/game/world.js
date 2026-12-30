// Everything drawn in 3D: path, scenery, items, the line and the camera.

import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DodecahedronGeometry,
  DynamicDrawUsage, Euler, Float32BufferAttribute, Fog, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, PCFShadowMap, PerspectiveCamera,
  PlaneGeometry, Quaternion, Scene, ShaderChunk, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderer,
} from "../../vendor/three.min.js";
import { crossing, DIRS, EXIT, mulberry32, pointAt } from "./level.js";
import { CROWN_COLOUR, GEM_COLOUR, LOOKS, LOOK_COLOURS } from "./looks.js";
import { lineById } from "./lines.js";
import { Light } from "./light.js";
import { Slither } from "./slither.js";
import { BOX_FILL, boxTexture, crownTexture, textTexture } from "./decals.js";
import { Effects, crownFill } from "./effects.js";
import { AirFx } from "./airfx.js";
import { buildChaos } from "./chaos.js";
import { buildDazzling } from "./dazzling.js";
import { buildFirst } from "./first.js";
import { Haze } from "./haze.js";
import { buildJourney } from "./journey.js";
import { buildMade } from "./made.js";
import { makePieces } from "./pieces.js";
import { Post } from "./post.js";
import { buildRacing } from "./racing.js";
import { buildIndian } from "./indian.js";
import { buildSkyline } from "./skyline.js";
import { buildPiano } from "./piano.js";
import { Water } from "./water.js";

// Contrast a mark needs, and how bright a colour looks
const READABLE = 9, WHITE = new Color("#ffffff");
const bright = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const NO_VEIL = { much: 0 }, GUIDE_INK = new Color();
const FLOOR = -4.5;
const DEEP_FLOOR = -46;
const STAGES = { first: buildFirst, piano: buildPiano, chaos: buildChaos, journey: buildJourney, racing: buildRacing, dazzling: buildDazzling, skyline: buildSkyline, indian: buildIndian };
const TRAIL_MAX = 320;
const STAMP_MAX = 520;
const LATE_MS = 12000; // how long a level waits for its models
const RUN_BEATS = 2; // how far apart the looks at a level are while it gets ready
const OWN = { light: Light, snake: Slither }; // lines that draw themselves
const BIT_MAX = 90;
const GHOST_TRAIL = 36;
// Racers share one path, so the others run beside your line.
const LANES = [0.85, -0.85, 1.2, -1.2, 1.55, -1.55, 1.9];
const AHEAD = 7;
const VIEW = { fov: 36, lead: 5.5 };
const SUN = [-8, 34, 16];
const SHADOW_STEP = 1.25; // the shadow box grows and shrinks by this much at a time
const SHADOW_CASTERS = 90; // how far towards the sun something can stand and still cast into view
const FOG = [14, 62];
const WATER = { deep: "#0b4460", shallow: "#4fc3cf" };
const CORNER_SPIKES = 5;
const OPENS = 4; // seconds before the last corner when the pyramid starts to open
const OPENING = 1.6;
// How far a piece that broke off has turned
const tipped = (fell, i) => fell * (i % 2 ? 0.5 : -0.4);
const SIGN_GAP = 0.45; // between the path and the signs beside it
const CROWN_SIZE = 1.9; // a crown is as easy to read as a number this big
const DIGIT = 0.55; // how tall a percentage's digits are, at size 1
const RISING = 0.6; // seconds a percentage's plate takes to come up
const FAINT = 2.5, CLEAR = 5; // how tall they must be in pixels to start to show, and to show fully
const BOX = 0.62; // half the width of the box at each corner
const TOUCH = BOX + 0.45; // how near the line's middle is when its side touches the box
// `sharp` caps the pixels drawn per screen pixel.
// Where edges are smoothed, a shape's colours are read a little past its edge and can come out below zero.
// The finish keeps such numbers, so they showed as black dots round lights and wakes.
ShaderChunk.colorspace_fragment = "gl_FragColor = linearToOutputTexel(vec4(max(gl_FragColor.rgb, 0.0), clamp(gl_FragColor.a, 0.0, 1.0)));";

const GRAPHICS = {
  ultra: { shadows: true, water: true, sharp: 2 },
  high: { shadows: false, water: true, sharp: 2 },
  low: { shadows: false, water: false, sharp: 1 },
};
// How fast the camera follows the line, per second
const ALONG = 7.5, ACROSS = 1.05;
// Lenses a level can pick. A long lens far away flattens the view: from above for 2D, from a corner for isometric.
const LONG = 5;
const KINDS = { "2d": { yaw: 45, pitch: 90 }, iso: { yaw: 45, pitch: 35.26 } };
const GLASS = 0.3; // how solid the path is while the line hangs under it
const UP = new Vector3(0, 1, 0);
const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const CORNERS = Array.from({ length: 8 }, () => new Vector3()), EDGES = [];
for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) EDGES.push([a, a | bit]);
const sunAway = new Vector3(), sunRight = new Vector3(), sunUp = new Vector3(), cut = new Vector3();

const m4 = new Matrix4();
const quat = new Quaternion();
const euler = new Euler();
const pos = new Vector3();
const scl = new Vector3();

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => v * v * (3 - 2 * v);
const backOut = (v) => 1 + 2.7 * Math.pow(v - 1, 3) + 1.7 * Math.pow(v - 1, 2);

// From and to beats of each part where the line hangs under the path
function glassSpells(level) {
  const out = [];
  for (const p of level.pads) {
    if (!p.flip) continue;
    if (p.up > 0) out.push([p.beat, Infinity]);
    else if (out.length) out.at(-1)[1] = p.beat;
  }
  return out;
}

function place(mesh, i, x, y, z, sx, sy, sz, turn = 0) {
  m4.compose(pos.set(x, y, z), quat.setFromAxisAngle(UP, turn), scl.set(sx, sy, sz));
  mesh.setMatrixAt(i, m4);
}

// Each prop is a stack of parts: [shape, colour slot, y, sx, sy, sz]
const PROPS = {
  tree: { radius: 1.6, parts: [["trunk", "c", 0.8, 0.5, 1.6, 0.5], ["cone", "a", 2.5, 1.5, 2.2, 1.5], ["cone", "a", 3.8, 1.1, 1.8, 1.1]] },
  bush: { radius: 1.2, parts: [["blob", "a", 0.6, 1.1, 0.9, 1.1]] },
  flower: { radius: 0.7, parts: [["trunk", "a", 0.6, 0.14, 1.2, 0.14], ["blob", "b", 1.4, 0.5, 0.4, 0.5]] },
  rock: { radius: 1.2, parts: [["rock", "c", 0.4, 1, 0.8, 1]] },
  lamp: { radius: 0.8, parts: [["trunk", "c", 1.5, 0.18, 3, 0.18], ["gem", "b", 3.4, 0.6, 0.8, 0.6]] },
  float: { radius: 0.8, parts: [["gem", "b", 2.4, 0.5, 0.7, 0.5]] },
  crystal: { radius: 1.3, parts: [["gem", "a", 1.7, 0.8, 2.6, 0.8], ["gem", "b", 0.8, 0.6, 1.4, 0.6]] },
  shard: { radius: 0.9, parts: [["gem", "b", 1.2, 0.5, 1.9, 0.5]] },
  pillar: { radius: 1.1, parts: [["trunk", "c", 1.2, 1.3, 2.4, 1.3], ["trunk", "a", 2.5, 1.6, 0.25, 1.6]] },
};
const SETS = {
  garden: ["tree", "tree", "bush", "flower", "flower", "rock"],
  lanterns: ["lamp", "float", "tree", "rock", "float", "bush"],
  crystals: ["crystal", "shard", "crystal", "pillar", "shard"],
};
const SHAPES = {
  trunk: () => new CylinderGeometry(0.5, 0.5, 1, 7),
  cone: () => new ConeGeometry(1, 1, 7),
  blob: () => new IcosahedronGeometry(1, 1),
  rock: () => new DodecahedronGeometry(1),
  gem: () => new OctahedronGeometry(1),
};

// One straight piece of trail, whatever way it runs.
function bar(mesh, i, x0, z0, x1, z1, y, size, height) {
  const dx = x1 - x0, dz = z1 - z0;
  place(mesh, i, (x0 + x1) / 2, y, (z0 + z1) / 2, Math.hypot(dx, dz) + size, height, size, -Math.atan2(dz, dx));
}

// A camera that follows a flight: [beat, yaw, pitch, dist, lead, tilt], a smooth curve through every point.
// `tilt` is how far down it looks, for a view that isn't aimed at the line.
// Two points on the same beat are a cut.
const FLOWN = ["yaw", "pitch", "dist", "lead", "tilt"];
function fly(points, beat) {
  let i = points.findLastIndex((p) => p[0] <= beat);
  if (i < 0) i = 0;
  const a = points[i], b = points[i + 1] ?? a;
  const step = b[0] - a[0];
  const t = step > 0 ? clamp01((beat - a[0]) / step) : 0;
  const rig = { fov: 80 };
  FLOWN.forEach((key, n) => {
    const at = (p) => p[n + 1] ?? (key === "tilt" ? p[2] : 0);
    const slope = (p, q) => (p && q && q[0] > p[0] ? (at(q) - at(p)) / (q[0] - p[0]) : 0);
    const here = slope(a, b);
    // Never past a point it is heading for.
    const lean = (u, v) => (u * v > 0 ? (2 * u * v) / (u + v) : 0);
    const m0 = lean(slope(points[i - 1], a), here) * step, m1 = lean(here, slope(b, points[i + 2])) * step;
    const t2 = t * t, t3 = t2 * t;
    rig[key] = (2 * t3 - 3 * t2 + 1) * at(a) + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * at(b) + (t3 - t2) * m1;
  });
  return rig;
}

// The middle of the road by beat, for a camera that glides along it and leaves the zigzag to the line.
// Each stretch in `cuts` stands on its own, so it can jump from one to the next.
const EACH = 0.25, WIDTH = 5;
function middle(level, cuts) {
  const out = [];
  for (let b = level.start; b <= level.beats; b += EACH) {
    const from = cuts.findLast((c) => c <= b) ?? level.start, to = cuts.find((c) => c > b) ?? level.beats;
    // A straight line through the beats around it, the nearest counting most
    let n = 0, t = 0, tt = 0, x = 0, z = 0, tx = 0, tz = 0;
    for (let q = Math.max(from, b - 12); q <= Math.min(to, b + 12); q += EACH) {
      const p = pointAt(level, q), d = q - b, w = Math.exp(-((d / WIDTH) ** 2) / 2);
      n += w; t += w * d; tt += w * d * d; x += w * p.x; z += w * p.z; tx += w * d * p.x; tz += w * d * p.z;
    }
    const k = n * tt - t * t;
    out.push({ x: (x * tt - tx * t) / k, z: (z * tt - tz * t) / k });
  }
  return (beat) => {
    const i = Math.max(0, Math.min(out.length - 1.001, (beat - level.start) / EACH)), a = Math.floor(i);
    const cut = cuts.some((c) => c > level.start + a * EACH && c <= level.start + (a + 1) * EACH);
    const p = out[a], q = cut ? p : out[a + 1], f = i - a;
    return { x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f };
  };
}

const SPOT = new Vector3();

export class World {
  constructor(canvas) {
    this.ghosts = new Map();
    this.place = place;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.type = PCFShadowMap;
    this.scene = new Scene();
    this.scene.background = new Color();
    this.scene.fog = new Fog(0xffffff, 40, 90);
    this.camera = new PerspectiveCamera(36, 1, 1, 220);

    this.hemi = new HemisphereLight(0xffffff, 0xffffff, 1.6);
    this.sun = new DirectionalLight(0xffffff, 2.4);
    this.sun.shadow.mapSize.set(2048, 2048);
    this.shadowBox = [0, 0]; // its width and height, fitted to the view each frame
    this.scene.add(this.hemi, this.sun, this.sun.target);

    this.mat = {};
    for (const k of ["ground", "path", "line", "a", "b", "c", "gem"]) {
      this.mat[k] = new MeshLambertMaterial({ flatShading: ["a", "b", "c", "gem"].includes(k) });
    }
    this.mat.pad = new MeshBasicMaterial();
    this.mat.glass = new MeshLambertMaterial({ transparent: true });
    this.ink = new Color();
    this.mat.guide = new MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false });
    this.mat.pyramid = new MeshLambertMaterial({ flatShading: true });
    this.mat.crown = new MeshLambertMaterial({ color: CROWN_COLOUR, emissive: new Color(CROWN_COLOUR).multiplyScalar(0.35) });
    this.mat.bits = new MeshLambertMaterial();

    this.haze = new Haze();
    for (const k of ["path", "pyramid", "ground", "glass"]) this.haze.add(this.mat[k]);
    // Sides sit a hair further back, so they never show through where two tops meet.
    const compile = this.mat.path.onBeforeCompile;
    this.mat.path.onBeforeCompile = (shader) => {
      compile(shader);
      shader.vertexShader = shader.vertexShader.replace("#include <fog_vertex>", "#include <fog_vertex>\ngl_Position.z += 0.0025 * gl_Position.w * step(abs(normal.y), 0.5);");
    };

    this.ground = new Mesh(new PlaneGeometry(400, 400).rotateX(-Math.PI / 2), this.mat.ground);
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.bits = this.instanced(new BoxGeometry(1, 1, 1), this.mat.bits, BIT_MAX);
    this.bitState = [];
    this.bitNext = 0;
    this.scene.add(this.bits);

    this.veil = new Mesh(new PlaneGeometry(9, 9), new MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false }));
    this.veil.renderOrder = 99;
    this.veil.frustumCulled = false;
    this.scene.add(this.veil);

    this.effects = new Effects(this.scene);
    this.airFx = new AirFx(this);
    this.water = new Water(this.scene);
    this.focus = new Vector3();
    this.calm = false;
    this.sharp = 2;
    this.sent = new WeakSet(); // meshes the graphics card has seen
    this.freed = new Map(); // meshes left behind and freed -> the beat they were last seen
    this.lastSeen = new WeakMap();
    this.reused = new WeakSet(); // come back later in the level, so they are kept
    this.releaseWait = 0;
    this.frees = false; // on in the game; the editor's camera can go anywhere
    this.size = [1, 1];
    canvas.addEventListener("webglcontextrestored", () => this.forget());
    this.root = null;
    this.setGraphics("ultra");
  }

  instanced(geo, mat, count) {
    const mesh = new InstancedMesh(geo, mat, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, HIDDEN);
    return mesh;
  }

  // "ultra", "high" or "low", with or without the finish
  setGraphics(level, post = false) {
    const { shadows, water, sharp } = GRAPHICS[level] ?? GRAPHICS.ultra;
    if (post) this.post ??= new Post(this);
    else {
      this.post?.drop();
      this.post = null;
    }
    this.sharp = sharp;
    this.water.simple = !water;
    this.renderer.shadowMap.enabled = shadows;
    this.sun.castShadow = shadows;
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.forget();
  }

  forget() {
    this.sent = new WeakSet();
    for (const o of this.freed?.keys() ?? []) o.layers.enable(0);
    this.freed = new Map();
    this.lastSeen = new WeakMap();
    this.warmFor = null;
  }

  // Fits the sun's shadow box to all the camera sees, out to where the haze hides it.
  // `sx, sy, sz` is where the sun stands from the line.
  fitShadow(sx, sy, sz) {
    const { camera, sun, focus } = this;
    camera.updateMatrixWorld();
    // Past most of the haze nothing shows.
    const { near: haze, far: gone } = this.scene.fog;
    const far = Math.max(camera.near + 1, Math.min(camera.far, haze + (gone - haze) * 0.8));
    const k = (far - camera.near) / (camera.far - camera.near);
    for (let i = 0; i < 4; i++) {
      const x = i & 1 ? 1 : -1, y = i & 2 ? 1 : -1;
      CORNERS[i].set(x, y, -1).unproject(camera);
      CORNERS[i + 4].set(x, y, 1).unproject(camera).sub(CORNERS[i]).multiplyScalar(k).add(CORNERS[i]);
    }
    sunAway.set(sx - 4, sy, sz - 4).normalize();
    sunRight.set(sunAway.z, 0, -sunAway.x).normalize();
    sunUp.crossVectors(sunAway, sunRight);
    // Only the layer that has things in it: from the ground to a way above the line
    const low = this.ground.visible ? Math.min(this.ground.position.y, focus.y - 4) : focus.y - 12, high = focus.y + 14;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity, w0 = Infinity, w1 = -Infinity;
    const take = (p) => {
      const u = p.dot(sunRight), v = p.dot(sunUp), w = p.dot(sunAway);
      u0 = Math.min(u0, u); u1 = Math.max(u1, u);
      v0 = Math.min(v0, v); v1 = Math.max(v1, v);
      w0 = Math.min(w0, w); w1 = Math.max(w1, w);
    };
    for (const p of CORNERS) if (p.y >= low && p.y <= high) take(p);
    for (const [a, b] of EDGES) {
      const p = CORNERS[a], q = CORNERS[b];
      for (const at of [low, high]) if ((p.y - at) * (q.y - at) < 0) take(cut.lerpVectors(p, q, (at - p.y) / (q.y - p.y)));
    }
    if (u0 > u1) CORNERS.forEach(take);
    // Sizes go in steps and the middle moves by whole texels, so shadow edges never crawl.
    const box = this.shadowBox;
    [u1 - u0 + 1, v1 - v0 + 1].forEach((need, i) => {
      if (need > box[i] || need < box[i] / SHADOW_STEP ** 1.5) box[i] = 24 * SHADOW_STEP ** Math.max(0, Math.ceil(Math.log(need / 24) / Math.log(SHADOW_STEP)));
    });
    const [wide, tall] = box;
    const shadow = sun.shadow, size = this.shadowSize();
    if (size !== shadow.mapSize.x) {
      shadow.mapSize.set(size, size);
      shadow.map?.depthTexture?.dispose();
      shadow.map?.dispose();
      shadow.map = null;
    }
    const tx = wide / size, ty = tall / size;
    const u = Math.round((u0 + u1) / 2 / tx) * tx, v = Math.round((v0 + v1) / 2 / ty) * ty;
    const top = w1 + SHADOW_CASTERS;
    sun.position.set(0, 0, 0).addScaledVector(sunRight, u).addScaledVector(sunUp, v).addScaledVector(sunAway, top);
    sun.target.position.copy(sun.position).sub(sunAway);
    const eye = shadow.camera;
    eye.left = -wide / 2;
    eye.right = wide / 2;
    eye.top = tall / 2;
    eye.bottom = -tall / 2;
    eye.near = 1;
    eye.far = top - w0 + 4;
    eye.updateProjectionMatrix();
    shadow.bias = -0.05 / eye.far;
    shadow.normalBias = Math.max(0.03, Math.max(tx, ty) * 1.8);
  }

  // One size for the whole level: making a new map midway would hold up a frame.
  shadowSize() {
    const { post, renderer, camera } = this;
    const fine = renderer.capabilities.maxTextureSize >= 4096 && !post?.narrow && (post || camera.aspect > 1);
    return fine ? 4096 : 2048;
  }

  /* Getting ready */

  // Sends what the level has yet to show to the graphics card, a few milliseconds at a time.
  // Without this, each new section stalls the frame it first appears in.
  warm(budget) {
    if (this.warmFor !== this.root || (this.warmWait -= 1) < 0) {
      this.warmFor = this.root;
      this.warmWait = 60; // scenery can arrive late
      this.cold = [];
      this.scene.traverse((o) => { if (o.isMesh && !this.sent.has(o) && !this.freed.has(o)) this.cold.push(o); });
    }
    if (!this.cold.length) return;
    const end = performance.now() + budget;
    const { renderer, scene, camera, post } = this;
    const target = post && !post.off ? post.targets?.main : null;
    if (post && !post.off && !target) return; // made by the first frame
    const was = [];
    scene.traverse((o) => {
      was.push([o, o.visible]);
      o.visible = !o.isMesh;
    });
    renderer.setRenderTarget(target);
    // One pixel is enough to have it all sent.
    if (target) target.viewport.set(0, 0, 1, 1);
    else renderer.setViewport(0, 0, 1, 1);
    do {
      const some = this.cold.splice(budget > 5 ? -20 : -4), culled = some.map((o) => o.frustumCulled);
      for (const o of some) {
        o.visible = true;
        o.frustumCulled = false;
        this.sent.add(o);
      }
      // A mesh in a mesh needs the outer one shown too.
      for (const o of some) o.traverseAncestors((up) => { up.visible = true; });
      renderer.render(scene, camera);
      // The other material of what changes over midway
      const both = some.filter((o) => o.userData.also);
      if (both.length) {
        const usual = both.map((o) => o.material);
        for (const o of both) o.material = o.userData.also;
        renderer.render(scene, camera);
        both.forEach((o, i) => { o.material = usual[i]; });
      }
      some.forEach((o, i) => { o.frustumCulled = culled[i]; });
      for (const [o] of was) if (o.isMesh) o.visible = false;
    } while (this.cold.length && performance.now() < end);
    for (const [o, on] of was) o.visible = on;
    renderer.setRenderTarget(null);
    if (target) target.viewport.set(0, 0, target.width, target.height);
    else renderer.setViewport(0, 0, ...this.size);
    post?.warm();
  }

  // Gets the whole level onto the graphics card before play, then runs through it once with everything on,
  // so nothing is left to load while the line is moving. `told` hears how far along it is, from 0 to 1.
  // It stops early when the level is no longer `wanted`.
  async prepare(showGuides, told, wanted) {
    const { level } = this, { spb } = level, none = new Set();
    const breathe = () => new Promise((resolve) => setTimeout(resolve));
    await Promise.race([Promise.allSettled([...this.late, document.fonts?.ready]), new Promise((resolve) => setTimeout(resolve, LATE_MS))]);
    const from = level.begin / spb, runs = Math.ceil((level.beats - from) / RUN_BEATS);
    const visit = (beat) => {
      const p = { up: 1, ...pointAt(level, beat), grounded: true, crashed: false };
      this.snapCamera(p);
      this.update(1 / 60, { player: p, beat, state: "loading", ghosts: [], gemsTaken: none, gemsSpent: none, lit: none, used: none, showGuides });
      return p;
    };
    if (!wanted()) return;
    // What only shows once something happens
    const { x, y, z } = visit(from);
    this.effects.puff(x, y, z);
    this.effects.gem(x, y, z);
    this.splash(x, y, z);
    visit(from);
    this.warmWait = 0;
    for (let all = 0; ; ) {
      await breathe();
      if (!wanted()) return;
      this.warm(24);
      all = Math.max(all, this.cold.length);
      if (!this.cold.length) break;
      told(0.6 * (1 - this.cold.length / all));
    }
    for (let i = 1; i <= runs; i++) {
      await breathe();
      if (!wanted()) return;
      visit(Math.min(level.beats, from + i * RUN_BEATS));
      told(0.6 + (0.4 * i) / runs);
    }
    this.effects.clear();
    this.bitState.length = 0;
  }

  // Frees what the line has left behind, once it is further off than the camera can see.
  // The level keeps its shapes, so a restart or a revive can send them again before play goes on.
  release(beat, playing) {
    const { freed, reused } = this;
    let back = 0;
    for (const [o, seen] of freed) {
      // Behind a revive, or shown again somewhere else
      const again = this.near(o);
      if (!again && (playing || seen < beat - 2)) continue;
      if (again && playing) reused.add(o);
      o.layers.enable(0);
      freed.delete(o);
      this.sent.delete(o);
      back++;
    }
    if (back) this.warmFor = null;
    if (!this.frees || !playing || (this.releaseWait -= 1) > 0) return;
    this.releaseWait = 30;
    const { sent, lastSeen } = this, users = new Map(), gone = [];
    this.root.traverse((o) => {
      if (!o.isMesh) return;
      if (!freed.has(o)) users.set(o.geometry, (users.get(o.geometry) ?? 0) + 1);
      if (freed.has(o) || reused.has(o) || !sent.has(o)) return;
      if (this.near(o)) lastSeen.set(o, beat);
      else if (beat - lastSeen.get(o) > 4 && !this.close(o)) gone.push(o);
    });
    for (const o of gone) {
      freed.set(o, lastSeen.get(o));
      o.layers.disable(0);
      const left = users.get(o.geometry) - 1;
      users.set(o.geometry, left);
      if (o.isInstancedMesh) o.dispose();
      if (!left) o.geometry.dispose();
    }
  }

  // Switched on, and not behind the line beyond the haze
  near(o) {
    for (let up = o; up; up = up.parent) if (!up.visible) return false;
    return this.close(o) || SPOT.x + SPOT.z >= this.focus.x + this.focus.z;
  }

  // By distance alone, whichever way the camera looks: it may turn round.
  close(o) {
    if (o.isInstancedMesh || !o.frustumCulled || o.material.fog === false) return o.visible;
    const { geometry, matrixWorld } = o;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const { center, radius } = geometry.boundingSphere;
    const away = SPOT.copy(center).applyMatrix4(matrixWorld).distanceTo(this.camera.position);
    return away - radius * matrixWorld.getMaxScaleOnAxis() < this.scene.fog.far + 12;
  }

  // The colour over the whole picture at a beat, and how thick it is.
  veilAt(beat) {
    const keys = this.level.def.veil;
    const i = keys ? keys.findLastIndex(([at]) => at <= beat) : -1;
    const [at, colour, much] = keys?.[i] ?? [0, "#000000", 0];
    const [to, next, more] = keys?.[i + 1] ?? [at + 1, colour, much];
    const k = clamp01((beat - at) / (to - at));
    return { colour: new Color(colour).lerp(new Color(next), k), much: i >= 0 ? much + (more - much) * k : 0 };
  }

  // Fades, dust and lightning.
  drawVeil(beat) {
    const { colour, much } = this.veilAt(beat);
    const { material } = this.veil;
    material.color.copy(colour);
    material.opacity = much;
    this.veil.visible = much > 0.004;
    this.veil.position.copy(this.camera.position);
    this.veil.quaternion.copy(this.camera.quaternion);
    this.veil.translateZ(-this.camera.near * 1.01);
    this.veil.scale.setScalar(this.camera.near);
  }

  resize(w, h) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.sharp));
    this.renderer.setSize(w, h, false);
    this.size = [w, h];
    this.camera.aspect = w / h;
    // Narrow screens step back so upcoming corners stay in view.
    this.reach = Math.min(1.6, Math.max(1, 0.86 / (w / h)));
    this.camera.updateProjectionMatrix();
  }

  build(level, lineId) {
    if (this.root) this.disposeRoot();
    this.level = level;
    this.late = []; // models still on their way
    this.freed.clear();
    this.air = level.airShown;
    this.root = new Group();
    this.scene.add(this.root);
    this.floor = level.def.floor ?? (level.def.stage ? DEEP_FLOOR : FLOOR);
    this.ground.visible = !level.def.stage || level.def.ground !== undefined;
    this.haze.set(null);
    this.effects.clear();
    this.water.clear();
    this.water.show(false);
    this.water.first(false);
    this.tinted?.mat.dispose();
    const [from, color] = level.def.tint ?? [];
    this.tinted = color ? { from, mat: this.haze.add(new MeshLambertMaterial({ color })) } : null;
    this.road = level.def.road && middle(level, level.def.road);
    this.planSigns();
    this.buildPath();
    this.buildScenery();
    this.buildItems();
    this.buildGuides();
    this.buildMarks();
    this.buildPyramid();
    this.setLine(lineId);
    this.sun.shadow.intensity = level.def.shade ?? 1;
  }

  disposeRoot() {
    this.scene.remove(this.root);
    this.dressing?.dispose();
    this.dressing = null;
    this.root.traverse((o) => {
      o.geometry?.dispose();
      if (o.isInstancedMesh) o.dispose();
      if (o.material?.map) {
        o.material.map.dispose();
        o.material.dispose();
      }
    });
    this.shaded?.dispose();
    this.stage?.dispose();
    this.made?.dispose();
    this.stage = this.made = null;
    this.root = null;
  }

  // How deep a piece of path is: down to the floor, or a slab.
  depthOf(tile) {
    if (tile.under) return tile.top - tile.bottom;
    const slab = this.level.def.slabs?.findLast(([from]) => tile.beat >= from)?.[1];
    return slab ?? tile.top - this.floor;
  }

  buildPath() {
    const { tiles, pads, finish } = this.level;
    const walls = this.level.walls.filter((w) => !w.unseen);
    const box = new BoxGeometry(1, 1, 1);

    // What the path is drawn from: whole tiles, or squares as wide as the path where it falls into place.
    this.laid = [];
    for (const t of tiles) {
      if (this.level.def.bare?.some(([a, b]) => t.beat >= a && t.beat < b)) continue;
      const h = this.depthOf(t), y = t.top - h / 2, w = t.x1 - t.x0, d = t.z1 - t.z0;
      if (!this.riseAt(t.beat)?.squares) {
        this.laid.push({ x: t.x0 + w / 2, y, z: t.z0 + d / 2, w, h, d, beat: t.beat, under: t.under });
        continue;
      }
      // Short stretches still get a whole square, which reaches over the next one.
      const [dx, dz] = DIRS[t.dir], wide = dx ? d : w, long = dx ? w : d;
      const n = Math.max(1, Math.ceil(long / wide - 0.01));
      for (let i = 0; i < n; i++) {
        const o = n > 1 ? (i / (n - 1)) * (long - wide) : 0;
        this.laid.push({ x: t.x0 + wide / 2 + dx * o, y, z: t.z0 + wide / 2 + dz * o, w: wide, h, d: wide, beat: t.beat + o / this.level.upb, under: t.under });
      }
    }
    // Path the line hangs under is drawn apart, as it turns to glass.
    const glassy = this.laid.filter((p) => p.under), solid = this.laid.filter((p) => !p.under);
    const path = this.instanced(box, this.mat.path, Math.max(1, solid.length));
    const glass = this.instanced(box.clone(), this.mat.glass, Math.max(1, glassy.length));
    for (const [mesh, list] of [[path, solid], [glass, glassy]]) {
      list.forEach((p, i) => {
        place(mesh, i, p.x, p.y, p.z, p.w, p.h, p.d);
        Object.assign(p, { mesh, i });
      });
    }
    path.castShadow = path.receiveShadow = glass.receiveShadow = true;
    this.spells = glassSpells(this.level);
    // Another colour from a beat on
    if (this.tinted) {
      const base = new Color((LOOKS[this.level.def.scenes[0].look] ?? this.level.def.scenes[0].look).path), to = this.tinted.mat.color;
      const mix = new Color(to.r / base.r, to.g / base.g, to.b / base.b), plain = new Color(1, 1, 1);
      for (const p of this.laid) p.mesh.setColorAt(p.i, p.beat >= this.tinted.from - 0.01 ? mix : plain);
    }

    const wall = this.instanced(box.clone(), this.mat.c, Math.max(1, walls.length));
    walls.forEach((w, i) => {
      const h = w.top - this.floor;
      place(wall, i, (w.x0 + w.x1) / 2, w.top - h / 2, (w.z0 + w.z1) / 2, w.x1 - w.x0, h, w.z1 - w.z0);
    });
    wall.castShadow = wall.receiveShadow = true;

    const pad = this.instanced(box.clone(), this.mat.pad, Math.max(1, pads.length * 2));
    pads.forEach((p, i) => {
      if (p.edge || this.level.def.pads === false) return;
      const [dx, dz] = DIRS[p.dir];
      const strip = (n, on, long) => place(pad, n, p.x + dx * on, p.y + 0.04 * p.up, p.z + dz * on, dx ? long : p.h * 2 - 0.3, 0.1, dz ? long : p.h * 2 - 0.3);
      // Two stripes for one that turns gravity over
      if (!p.flip) return strip(i, 0.3, 0.7);
      strip(i, -0.75, 0.3);
      strip(pads.length + i, -0.25, 0.3);
    });

    this.root.add(path, glass, wall, pad);
    this.pads = pad;
    this.path = path;
  }

  // Takes one piece of path out of sight, until the level is built again.
  hide(piece) {
    piece.mesh.setMatrixAt(piece.i, HIDDEN);
    piece.mesh.instanceMatrix.needsUpdate = true;
  }

  /* The pyramid every level ends in */

  buildPyramid() {
    const { x, y, z, size: b, tall: top } = this.level.pyramid;
    const { checks: chequer, faces: colours } = this.level.def;
    const checks = chequer && this.chequered(b, top);
    // Its own colours for each side, with the glow of the ground at its foot
    const shaded = this.shaded = colours && this.haze.add(new MeshBasicMaterial({ vertexColors: true }));
    // Cut in two along the line's way in, from its near corner to its far one.
    const near = [0, 0, 0], far = [b, 0, b], tip = [b / 2, top, b / 2];
    this.halves = [-1, 1].map((side) => {
      const out = side < 0 ? [b, 0, 0] : [0, 0, b];
      const faces = [near, out, tip, out, far, tip, far, near, tip];
      if (side < 0) for (let i = 0; i < 9; i += 3) [faces[i], faces[i + 1]] = [faces[i + 1], faces[i]];
      const geo = new BufferGeometry();
      if (shaded) return { mesh: this.shadedHalf(faces, colours, side, shaded), side };
      geo.setAttribute("position", new Float32BufferAttribute(faces.flat(), 3));
      geo.setAttribute("uv", new Float32BufferAttribute([0, 1, 2].flatMap(() => [0, 0, 1, 0, 0.5, 1]), 2));
      geo.computeVertexNormals();
      const mesh = new Mesh(geo, checks ?? this.mat.pyramid);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.position.set(x, y, z);
      this.root.add(mesh);
      return { mesh, side };
    });
  }

  // Half a pyramid, each face in two parts: the glow reaches a third of the way up.
  shadedHalf(faces, colours, side, material) {
    const spots = [], tints = [];
    const main = new Color(side < 0 ? colours.first : colours.second), foot = new Color(colours.foot);
    const put = (list, low) => list.forEach((p) => { spots.push(...p); tints.push(...(low.includes(p) ? foot : main).toArray()); });
    for (let i = 0; i < 9; i += 3) {
      const three = faces.slice(i, i + 3), k = three.findIndex((p) => p[1] > 0);
      const [tip, a, c] = [three[k], three[(k + 1) % 3], three[(k + 2) % 3]];
      const up = (p) => p.map((v, n) => v + (tip[n] - v) * 0.34), a2 = up(a), c2 = up(c);
      put([a, c, c2], [a, c]);
      put([a, c2, a2], [a]);
      put([a2, c2, tip], []);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(spots, 3));
    geo.setAttribute("color", new Float32BufferAttribute(tints, 3));
    geo.computeVertexNormals();
    const mesh = new Mesh(geo, material);
    mesh.castShadow = true;
    const { x, y, z } = this.level.pyramid;
    mesh.position.set(x, y, z);
    this.root.add(mesh);
    return mesh;
  }

  // A black and white pyramid
  chequered(b, top) {
    const n = 10, c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    const rows = Math.round((n * Math.hypot(top, b / 2)) / b);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < rows; j++) {
        g.fillStyle = (i + j) % 2 ? "#f1fbfd" : "#1a4147";
        g.fillRect((i * 256) / n, (j * 256) / rows, 256 / n + 1, 256 / rows + 1);
      }
    }
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    return new MeshLambertMaterial({ map });
  }

  // The halves slide apart when the line comes near.
  movePyramid(beat) {
    const { x, z, slit, beat: corner } = this.level.pyramid;
    const left = (corner - beat) * this.level.spb;
    const doors = this.level.def.doors;
    const k = doors ? (beat - doors[0]) / (doors[1] - doors[0]) : (OPENS - left) / OPENING;
    this.open = smooth(clamp01(k)); // for stages that end in something else
    const open = this.open * slit * Math.SQRT1_2;
    const away = this.stage?.away?.(beat) ?? 0;
    for (const { mesh, side } of this.halves) {
      mesh.position.x = x - side * open + away;
      mesh.position.z = z + side * open + away;
      mesh.position.y = this.level.pyramid.y + (this.stage?.lift?.(beat) ?? 0);
    }
  }

  buildScenery() {
    const { level } = this;
    const { def, tiles } = level;
    const rand = mulberry32(def.seed * 7 + 1);
    this.props = [];
    this.propMesh = {};
    // What a player put in, on its own or on top of a built-in level's scenery
    if (def.made) {
      this.made = buildMade(this);
      this.root.add(this.made.group);
      if (def.stage === "made") return;
    }
    if (def.stage) {
      try {
        this.stage = STAGES[def.stage](this);
        this.root.add(this.stage.group);
        // A player's own changes to the scenery. The editor also needs it to pick pieces.
        const changes = def.made?.pieces;
        if (changes && (this.showAll || changes.length)) {
          this.dressing = makePieces(this, this.stage);
          this.dressing.set(changes, def.made.moves);
        }
      } catch (err) {
        // A player may have changed the path past what the scenery can follow.
        if (!def.made) throw err;
        console.warn("scenery left out:", err);
      }
      return;
    }
    if (!def.scenery) return;

    const peak = level.pyramid;
    const clear = (x, z, r) =>
      !(x > peak.x - 6 && z > peak.z - 6) &&
      tiles.every((t) => x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r) &&
      level.walls.every((t) => x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r) &&
      this.signs.every((t) => x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r) &&
      this.props.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + r - 0.4);

    for (let beat = level.start - 1; beat < level.beats + 7; beat += 0.5) {
      let set = def.scenery[0].set;
      for (const s of def.scenery) if (s.beat <= beat) set = s.set;
      const p = pointAt(level, Math.min(Math.max(beat, level.start), level.beats + 7));
      for (const side of [-1, 1]) {
        for (let n = 0; n < 2; n++) {
          const kind = SETS[set][Math.floor(rand() * SETS[set].length)];
          const away = (3 + rand() * 14) * side;
          const x = p.x + away * 0.7 + (rand() - 0.5) * 4;
          const z = p.z - away * 0.7 + (rand() - 0.5) * 4;
          const size = 0.8 + rand() * 0.7;
          const r = PROPS[kind].radius * size;
          if (!clear(x, z, r + 0.5)) continue;
          this.props.push({ kind, x, z, r, size, turn: rand() * 6.28, beat, shown: 0 });
        }
      }
    }

    const counts = {};
    for (const p of this.props) {
      p.slots = PROPS[p.kind].parts.map(([shape, slot]) => {
        const key = `${shape}|${slot}`;
        const index = counts[key] || 0;
        counts[key] = index + 1;
        return { key, index };
      });
    }
    for (const [key, n] of Object.entries(counts)) {
      const [shape, slot] = key.split("|");
      const mesh = this.instanced(SHAPES[shape](), this.mat[slot], n);
      mesh.castShadow = true;
      this.propMesh[key] = mesh;
      this.root.add(mesh);
    }
    this.props.forEach((p) => this.drawProp(p, 0));
  }

  drawProp(p, grow) {
    PROPS[p.kind].parts.forEach(([, , y, sx, sy, sz], i) => {
      const { key, index } = p.slots[i];
      const k = p.size * grow;
      place(this.propMesh[key], index, p.x, FLOOR + y * k, p.z, sx * k, sy * k, sz * k, p.turn);
    });
  }

  buildItems() {
    const { gems, lanterns } = this.level;
    const gem = this.level.def.gem ?? GEM_COLOUR;
    this.mat.gem.color.set(gem);
    this.mat.gem.emissive.set(gem).multiplyScalar(0.35);
    const stone = this.level.def.gemShape === "coin" ? new CylinderGeometry(0.6, 0.5, 0.45, 6) : new IcosahedronGeometry(0.62, 0);
    this.gems = this.instanced(stone, this.mat.gem, Math.max(1, gems.length));
    this.gems.castShadow = true;
    this.root.add(this.gems);

    const ball = new SphereGeometry(0.13, 10, 8);
    const spike = new ConeGeometry(0.2, 0.62, 4);
    const band = new CylinderGeometry(0.62, 0.52, 0.3, 15, 1);
    this.crowns = lanterns.map((l, n) => {
      const g = new Group();
      const ring = new Mesh(band, this.mat.crown);
      ring.castShadow = true;
      g.add(ring);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const tip = new Mesh(spike, this.mat.crown);
        tip.position.set(Math.cos(a) * 0.58, 0.38, Math.sin(a) * 0.58);
        tip.rotation.set(Math.sin(a) * 0.25, -a, -Math.cos(a) * 0.25);
        const knob = new Mesh(ball, this.mat.crown);
        knob.position.set(Math.cos(a) * 0.68, 0.74, Math.sin(a) * 0.68);
        tip.castShadow = knob.castShadow = true;
        g.add(tip, knob);
      }
      g.position.set(l.x, l.y + 0.7 * l.up, l.z);
      g.userData.beam = { colour: [1, 0.82, 0.3], strength: 0.25 };
      g.scale.y = l.up;
      this.root.add(g);
      return { group: g, ...this.crownMark(this.crownSpots[n]) };
    });
  }

  // A flat picture lying on the path or on a key.
  decal(parent, map, y, w, h, turn, colour, alphaMap = null) {
    const mat = new MeshBasicMaterial({ map, alphaMap, transparent: true, depthWrite: false, color: colour });
    const mesh = new Mesh(new PlaneGeometry(w, h).rotateX(-Math.PI / 2), mat);
    mesh.position.y = y + 0.05;
    mesh.rotation.y = turn;
    parent.add(mesh);
    return mesh;
  }

  // Finds room beside the path for a sign, as near to `beat` as it can.
  // Never on the path, so the line can't cover it.
  roomFor(beat, wide, deep) {
    const { level } = this;
    const { upb } = level;
    const hit = (r, t, gap) => r.x0 < t.x1 + gap && r.x1 > t.x0 - gap && r.z0 < t.z1 + gap && r.z1 > t.z0 - gap;
    const reach = [12, 30, Infinity].find((n) => level.segments.some((s) => Math.abs(s.beat + s.beats / 2 - beat) < n && s.len > wide));
    let best = null;
    for (const s of level.segments) {
      const off = Math.max(s.beat - beat, beat - s.beat - s.beats, 0);
      if (s.dir === EXIT || off > reach || (best && off > best.score)) continue;
      const [dx, dz] = DIRS[s.dir];
      const key = level.keys.find((k) => k.beat === s.beat);
      for (const side of key ? [1] : [-1, 1]) {
        const across = side * (s.h + (key ? 0.3 : SIGN_GAP) + deep / 2);
        for (let along = 0; along <= s.len; along += 0.5) {
          const score = Math.abs(s.beat + along / upb - beat) + (side > 0 ? 0.4 : 0);
          if (best && score >= best.score) continue;
          const x = s.x + dx * along + dz * across, z = s.z + dz * along + dx * across;
          const w = (dx ? wide : deep) / 2, d = (dx ? deep : wide) / 2;
          const r = { x0: x - w, x1: x + w, z0: z - d, z1: z + d };
          if (level.tiles.some((t) => hit(r, t, 0.2)) || this.signs.some((t) => hit(r, t, 0.6))) continue;
          if (!key && level.walls.some((t) => hit(r, t, 0.2))) continue;
          const lie = s.gaps.some(([from, to]) => along > from - 1 && along < to + 1) ? s.heightAt(s.len) : s.heightAt(along);
          best = { ...r, x, z, score, beat: s.beat, y: key ? key.top : level.def.painted ? lie + 0.012 : lie - 0.2, bare: Boolean(key || level.def.painted), turn: dx ? Math.PI : -Math.PI / 2 };
        }
      }
    }
    if (best) this.onKey(best);
    if (best) this.signs.push(best);
    return best;
  }

  // Moves a number painted on a piano key in from its edges, so all of it lies on the key.
  onKey(spot) {
    const { def, keys } = this.level;
    const key = keys.find((k) => spot.x >= k.x0 - 0.1 && spot.x <= k.x1 + 0.1 && spot.z >= k.z0 - 0.1 && spot.z <= k.z1 + 0.1);
    if (!key) return;
    const size = def.markSize ?? 1, along = Math.abs(Math.cos(def.markTurn ?? spot.turn)) > 0.7;
    const wide = 1.12 * size, tall = 0.45 * size;
    for (const [axis, half] of [["x", along ? wide : tall], ["z", along ? tall : wide]]) {
      const low = key[`${axis}0`] + half, high = key[`${axis}1`] - half;
      const by = (low > high ? (low + high) / 2 : Math.min(high, Math.max(low, spot[axis]))) - spot[axis];
      for (const k of [axis, `${axis}0`, `${axis}1`]) spot[k] += by;
    }
  }

  // Every tenth of the level, and a mark for each crown, on plates beside the path.
  planSigns() {
    const { level } = this;
    this.signs = [];
    this.words = []; // numbers a level's own scenery puts up: { mesh, size }
    this.crownSpots = level.lanterns.map((l, i) => this.placed(level.def.crownMarks?.[i]) ?? this.roomFor(l.beat + 2.4 / level.upb, 2.1, 2.1));
    this.markSpots = Array.from({ length: 9 }, (_, i) => this.placed(level.def.marks?.[i + 1]) ?? this.roomFor(level.part((i + 1) / 10), 2.7, 1.35));
  }

  // A mark put beside the road by hand, read from the other side of it.
  placed(mark) {
    if (!mark) return null;
    if (mark.at) {
      const [x, y, z] = mark.at;
      return { ...mark, x, y, z, bare: true, x0: x - 1, x1: x + 1, z0: z - 1, z1: z + 1 };
    }
    const p = this.road(mark.beat), q = this.road(mark.beat + 0.5), len = Math.hypot(q.x - p.x, q.z - p.z);
    const x = p.x + ((q.z - p.z) / len) * mark.across, z = p.z - ((q.x - p.x) / len) * mark.across;
    const turn = Math.atan2(q.x - p.x, q.z - p.z) - Math.PI / 2;
    return { x, z, y: mark.up, size: mark.size, beat: mark.beat, bare: true, turn, x0: x - 1, x1: x + 1, z0: z - 1, z1: z + 1 };
  }

  // A sign's group: the plate, with whatever is drawn on it added later.
  sign(spot) {
    const g = new Group();
    spot.home = new Vector3(spot.x, spot.y, spot.z);
    g.position.copy(spot.home);
    // Lies on whatever it is painted on, tilted or upright
    if (spot.on) g.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...spot.on));
    if (!spot.bare) {
      const deep = this.level.def.stage ? 0.5 : spot.y - this.floor;
      const plate = new Mesh(new BoxGeometry(spot.x1 - spot.x0, deep, spot.z1 - spot.z0), this.tinted?.from <= spot.beat ? this.tinted.mat : this.mat.path);
      plate.position.y = -deep / 2;
      plate.receiveShadow = plate.castShadow = true;
      g.add(plate);
      if (this.level.def.stage) this.hold(spot, g, plate.material);
    }
    this.root.add(g);
    return g;
  }

  // Two short arms hold a plate to the path beside it.
  hold(spot, group, mat) {
    let best = null;
    this.level.tiles.forEach((t) => {
      if (Math.abs(t.top - 0.2 - spot.y) > 0.7) return;
      for (const [axis, side, low, high] of [["x", "z", t.x1 - spot.x0, spot.x1 - t.x0], ["z", "x", t.z1 - spot.z0, spot.z1 - t.z0]]) {
        // How far the two lie side by side, and the gap between them
        const long = Math.min(low, high, spot[`${axis}1`] - spot[`${axis}0`]);
        const after = spot[`${side}0`] - t[`${side}1`], before = t[`${side}0`] - spot[`${side}1`], gap = Math.max(after, before);
        if (long < 0.5 || gap < -0.01 || gap > 0.9 || (best && long <= best.long)) continue;
        const from = Math.max(spot[`${axis}0`], t[`${axis}0`]), to = Math.min(spot[`${axis}1`], t[`${axis}1`]);
        best = { t, axis, side, long, gap, from, to, way: after > before ? -1 : 1 };
      }
    });
    if (!best) return;
    const { t, axis, side, gap, from, to, way } = best;
    const edge = (spot[`${side}1`] - spot[`${side}0`]) / 2, inset = Math.min(0.45, (to - from) / 2);
    for (const at of to - from < 1.4 ? [(from + to) / 2] : [from + inset, to - inset]) {
      const long = gap + 0.3, arm = new Mesh(new BoxGeometry(axis === "x" ? 0.26 : long, 0.22, axis === "x" ? long : 0.26), mat);
      arm.position[axis] = at - spot[axis];
      arm.position[side] = way * (edge + gap / 2);
      arm.position.y = -0.16;
      arm.receiveShadow = arm.castShadow = true;
      group.add(arm);
    }
    const reach = way * (edge + gap), x = axis === "x" ? (from + to) / 2 : spot.x + reach + way * 0.3, z = axis === "z" ? (from + to) / 2 : spot.z + reach + way * 0.3;
    spot.held = { side, reach, piece: this.laid.findIndex((p) => p.beat > t.beat - 0.02 && Math.abs(p.x - x) <= p.w / 2 + 0.05 && Math.abs(p.z - z) <= p.d / 2 + 0.05) };
  }

  // A plate slides out of the side of the path once that has come, and falls with it if it breaks off.
  slideOut(sign, spot, up, beat) {
    const { held, home } = spot;
    if (!held) return;
    sign.scale.setScalar(1);
    sign.scale[held.side] = Math.max(up, 0.001);
    sign.position[held.side] = home[held.side] + held.reach * (1 - up);
    const p = this.laid[held.piece], fell = p ? Math.min(3, this.broken(p.beat, beat)) : 0;
    sign.quaternion.identity();
    if (!fell) return;
    // Turned about the middle of its piece, as that turns
    const tip = tipped(fell, held.piece);
    sign.quaternion.setFromEuler(euler.set(tip, 0, tip * 0.6));
    sign.position.sub(pos.set(p.x, p.y, p.z)).applyQuaternion(sign.quaternion).add(pos.set(p.x - fell * 2.4, p.y - 7 * fell * fell, p.z - fell * 2.4));
    if (fell >= 3) sign.visible = false;
  }

  // How far out a sign is, from 0 to 1. It comes once it can be read and its path is there, and stays.
  comeOut(mark, beat, dt, seen) {
    const { spot } = mark;
    if (beat < mark.beat - 1 && !seen) mark.up = 0;
    mark.beat = beat;
    if (spot.bare || !this.frees) mark.up = 1;
    else if (mark.up || (seen > 0.3 && Math.abs(this.sunk(this.laid[spot.held?.piece]?.beat ?? spot.beat, beat)) < 0.02)) mark.up = Math.min(1, mark.up + dt / RISING);
    return smooth(mark.up);
  }

  // What is painted on scenery that comes later shows only once that is there.
  there(spot, beat) {
    return spot.from === undefined ? 1 : smooth(clamp01(beat - spot.from));
  }

  // Signs move with whatever they lie on.
  signHeight(spot, beat) {
    return spot.y - this.sunk(spot.beat, beat) - (this.stage?.dip?.(spot, beat) ?? 0);
  }

  crownMark(spot) {
    if (!spot) return { at: null };
    const sign = this.sign(spot);
    const make = (filled) => this.decal(sign, crownTexture(filled), filled ? 0 : 0.01, 1.9 * (spot.size ?? 1), 1.9 * (spot.size ?? 1), spot.turn, "#ffffff");
    return { fill: make(true), outline: make(false), sign, spot, at: null, up: 0, beat: 0 };
  }

  takeCrown(i) {
    const c = this.crowns[i];
    c.at = performance.now();
    const p = c.group.position;
    const to = c.spot ?? p;
    this.effects.crown(p.x, p.y, p.z, { x: to.x, y: to.y + 0.3, z: to.z });
  }

  // A crown gone back to is spent, so its mark is only an outline again.
  drawCrowns(lit, used, spin, beat, dt) {
    this.crowns.forEach((c, i) => {
      const got = lit.has(i);
      if (!got) c.at = null;
      c.group.visible = !got;
      c.group.rotation.y = spin * 0.8;
      if (!c.spot) return;
      const y = this.signHeight(c.spot, beat), seen = this.legible(pos.set(c.spot.x, y, c.spot.z), cut.set(...(c.spot.on ?? [0, 1, 0])), CROWN_SIZE * (c.spot.size ?? 1));
      const up = this.comeOut(c, beat, dt, seen), there = this.there(c.spot, beat);
      this.standUp(c, up, y, beat);
      if (there <= 0) c.sign.visible = false;
      const { wash, fill, settle } = got && !used.has(i) ? crownFill(c.at === null ? 9 : (performance.now() - c.at) / 1000) : crownFill(0);
      c.fill.visible = fill > 0;
      c.fill.material.opacity = fill * there;
      c.outline.material.opacity = there;
      c.fill.material.color.set("#fff65a").lerp(new Color("#f3cd45"), settle);
      const ink = this.inkOn(c.spot, c.outline.material.color);
      if (settle < 1) ink.lerp(new Color("#fffbd0"), wash * (1 - settle));
    });
  }

  // The ink for a mark, made darker on something light (or lighter on something dark) until it can be read.
  inkOn(spot, into) {
    const { path, ground } = this.colours;
    const under = bright(spot.bare ? ground : path), ink = bright(into.copy(this.ink));
    if (under > 0.3 && (under + 0.05) / (ink + 0.05) < READABLE) into.multiplyScalar(((under + 0.05) / READABLE - 0.05) / Math.max(ink, 0.001));
    else if (!spot.bare && under < 0.12 && (ink + 0.05) / (under + 0.05) < READABLE) into.lerp(WHITE, 0.8);
    return into;
  }

  // A number too small on screen to read is only a dark smudge, so it fades in as it nears.
  legible(at, up, size) {
    const { camera, renderer } = this;
    const to = at.sub(camera.position);
    const far = Math.max(to.length(), 0.01);
    const tall = (DIGIT * size * Math.abs(to.dot(up)) * camera.projectionMatrix.elements[5] * renderer.domElement.clientHeight) / (2 * far * far);
    const k = Math.min(1, Math.max(0, (tall * Math.min(renderer.getPixelRatio(), 1.5) - FAINT) / (CLEAR - FAINT)));
    return k * k * (3 - 2 * k);
  }

  // Its plate comes up with it, once, and stays. The editor's camera can go anywhere, so there it is always up.
  drawMark(mark, beat, dt) {
    const { mesh, sign, spot, size } = mark;
    const y = this.signHeight(spot, beat);
    const seen = this.legible(pos.set(spot.x, y, spot.z), cut.set(...(spot.on ?? [0, 1, 0])), size);
    const up = this.comeOut(mark, beat, dt, seen);
    this.standUp(mark, up, y, beat);
    this.inkOn(spot, mesh.material.color);
    mesh.material.opacity = 0.9 * seen * up * this.there(spot, beat);
  }

  // Out of the path if that holds it, or else up out of the ground.
  standUp({ sign, spot }, up, y, beat) {
    sign.position.y = y - (spot.held ? 0 : (1 - up) * (spot.y - this.floor + 0.2));
    sign.visible = up > 0;
    this.slideOut(sign, spot, up, beat);
  }

  // How far along the level you are, every tenth.
  buildMarks() {
    this.marks = this.markSpots.flatMap((spot, i) => {
      if (!spot || spot.off) return [];
      const sign = this.sign(spot);
      const size = (spot.size ?? 1) * ((spot.bare && this.level.def.markSize) || 1), turn = this.level.def.markTurn ?? spot.turn;
      return [{ sign, spot, size, up: 0, beat: 0, mesh: this.decal(sign, null, 0, 2.6 * size, 1.3 * size, turn, "#ffffff", textTexture(`${(i + 1) * 10}%`)) }];
    });
  }

  // The guidance line, dashes and dots down the middle, and the guidance box at each corner.
  buildGuides() {
    const { level } = this;
    const bits = [];
    const add = (x, y, z, w, d, beat, turn, up) => bits.push({ x, y, z, w, d, beat, turn, up });
    const THIN = 0.09;
    for (const s of level.segments) {
      const [dx, dz] = DIRS[s.dir];
      const last = s.index === level.segments.length - 1;
      const inGap = (a) => s.gaps.some(([from, to]) => a > from && a < to);
      for (let a = last ? 0.25 : s.index ? BOX + 0.25 : 0.9, dash = true; a < s.len - (s.index >= level.segments.length - 2 ? 0 : BOX + 0.2); dash = !dash) {
        const size = dash ? 0.62 : 0.14;
        const mid = a + size / 2;
        if (!inGap(mid)) {
          add(s.x + dx * mid, s.heightAt(mid), s.z + dz * mid, size, THIN, s.beat + mid / level.upb, -Math.atan2(dz, dx), s.upAt(mid));
        }
        a += size + 0.17;
      }
    }
    bits.sort((a, b) => a.beat - b.beat);
    this.guideBits = bits;
    this.guides = this.instanced(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.mat.guide, Math.max(1, bits.length));
    this.guidesFrom = 0;
    bits.forEach((b, i) => this.drawGuide(b, i));
    this.boxMaps = [boxTexture(), boxTexture(1.45)];
    const ink = new MeshBasicMaterial({ map: this.boxMaps[0], transparent: true, depthWrite: false });
    this.boxes = this.instanced(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ink, Math.max(1, level.turns.length));
    this.boxes.renderOrder = 1;
    this.resetBoxes(-Infinity);
    // The boxes that float where air taps go, in the same ink
    this.airBoxes = this.instanced(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), ink, Math.max(1, level.airTaps.length));
    this.airBoxes.renderOrder = 1;
    this.airBoxes.frustumCulled = false;
    this.airBoxes.setMatrixAt(0, HIDDEN);
    this.root.add(this.guides, this.boxes, this.airBoxes);
  }

  // Gone once tapped or passed
  moveAirBoxes(beat, show) {
    this.airBoxes.visible = show;
    this.airBoxes.renderOrder = this.boxes.renderOrder;
    const size = (BOX * 2) / BOX_FILL;
    this.level.airTaps.forEach((t, i) => {
      const late = this.air.get(t.id);
      const gone = (late !== null && late !== undefined && beat >= t.beat + late - 1e-6) || t.beat + TOUCH / this.level.upb < beat;
      if (gone) this.airBoxes.setMatrixAt(i, HIDDEN);
      else place(this.airBoxes, i, t.x, t.y + 0.05 * t.up, t.z, size, 1, size);
    });
    this.airBoxes.instanceMatrix.needsUpdate = true;
  }

  useAirBox(t) {
    if (this.airBoxes.visible) this.effects.box(t.x, t.up > 0 ? t.y : t.y - 0.11, t.z, BOX);
  }

  // Puts back every box from `beat` on.
  resetBoxes(beat) {
    this.boxesFrom = 0;
    this.boxesUsed = new Set();
    this.boxesReset = beat;
    const size = (BOX * 2) / BOX_FILL;
    this.level.turns.forEach((t, i) => {
      // The final corner turns by itself, so it has no box.
      if (t.beat <= beat || i === this.level.turns.length - 1) this.boxes.setMatrixAt(i, HIDDEN);
      else place(this.boxes, i, t.x, t.y + 0.05 * t.up, t.z, size, 1, size);
    });
    this.boxes.instanceMatrix.needsUpdate = true;
  }

  // A box lights up and goes when the line turns while touching it.
  // It is found by place, as extra taps put the line's own count of turns ahead.
  useBox(p, beat) {
    const { turns, upb } = this.level;
    const far = (t) => Math.max(Math.abs(p.x - t.x), Math.abs(p.z - t.z));
    let i = -1;
    for (let n = 0; n < turns.length - 1; n++) {
      if (this.boxesUsed.has(n) || Math.abs(turns[n].beat - beat) > 4 / upb || far(turns[n]) > TOUCH) continue;
      if (i < 0 || far(turns[n]) < far(turns[i])) i = n;
    }
    if (i < 0) return;
    const t = turns[i];
    this.boxesUsed.add(i);
    this.boxes.setMatrixAt(i, HIDDEN);
    this.boxes.instanceMatrix.needsUpdate = true;
    if (this.boxes.visible) this.effects.box(t.x, t.up > 0 ? t.y : t.y - 0.11, t.z, BOX);
  }

  drawGuide(b, i, k = 1) {
    const sea = this.level.waterAt(b.beat);
    const bold = (sea && !sea.plain) || this.look(b.beat).path.getHSL({}).l > 0.62 ? 2.2 : 1;
    place(this.guides, i, b.x, b.y + 0.045 * b.up, b.z, b.w * k, 1, b.d * bold * k, b.turn);
  }

  // Everything the line has passed is cleared away.
  moveGuides(beat, show) {
    this.guides.visible = show;
    this.boxes.visible = show;
    this.boxes.material.color.copy(this.mat.guide.color);
    this.boxes.material.map = this.boxMaps[this.pale ? 1 : 0];
    this.boxes.material.opacity = this.pale ? 0.95 : 0.75;
    this.mat.guide.opacity = this.pale ? 0.9 : 0.6;
    // Drawn over a fade, light on dark and dark on light, so the way ahead is never lost.
    const veil = this.level.def.veil ? this.veilAt(beat) : NO_VEIL;
    const over = clamp01((veil.much - 0.15) / 0.45);
    if (over > 0) {
      const ink = GUIDE_INK.set(veil.colour.getHSL({}).l < 0.5 ? "#fff3c8" : "#1c1d22");
      for (const m of [this.mat.guide, this.boxes.material]) {
        m.color.lerp(ink, over);
        m.opacity += (0.95 - m.opacity) * over;
      }
    }
    this.guides.renderOrder = over > 0 ? 100 : 0;
    this.boxes.renderOrder = over > 0 ? 101 : 1;
    this.effects.overVeil(over > 0);
    // In the dark they lead the way over path that has yet to appear.
    const shown = (at) => Math.abs(this.sunk(at, beat)) < 0.05 || at < beat + over * 7;
    // One the line went past without turning on goes with the dashes.
    const { turns, upb } = this.level;
    while (this.boxesFrom < turns.length && turns[this.boxesFrom].beat + TOUCH / upb < beat) {
      this.boxes.setMatrixAt(this.boxesFrom++, HIDDEN);
      this.boxes.instanceMatrix.needsUpdate = true;
    }
    const bits = this.guideBits;
    const old = this.guidesFrom;
    while (this.guidesFrom < bits.length && bits[this.guidesFrom].beat < beat) this.guides.setMatrixAt(this.guidesFrom++, HIDDEN);
    while (this.guidesFrom > 0 && bits[this.guidesFrom - 1].beat >= beat) this.drawGuide(bits[--this.guidesFrom], this.guidesFrom);
    if (old !== this.guidesFrom) this.guides.instanceMatrix.needsUpdate = true;
    if (this.level.def.rise) {
      let n = this.guidesFrom;
      while (n < bits.length && shown(bits[n].beat)) n++;
      this.guides.count = Math.max(1, n);
      const hidden = this.level.turns.findIndex((t) => t.beat > beat && !shown(t.beat));
      this.boxes.count = Math.max(1, hidden < 0 ? this.level.turns.length : hidden);
      this.growGuides(beat, over * 7);
    }
  }

  // Guides on path that has just risen grow in, rather than being there all at once.
  growGuides(beat, early) {
    const grown = (at) => {
      const r = this.riseAt(at);
      if (!r || this.calm) return 1;
      const landed = at - r.ahead + (r.over ?? 1) * (1 - Math.cbrt(0.05 / Math.abs(r.depth ?? 30)));
      return clamp01(Math.max(beat - landed, beat + early - at) / 0.6);
    };
    const bits = this.guideBits, { turns } = this.level;
    for (let n = this.guidesFrom; n < bits.length && bits[n].beat < beat + 16; n++) {
      if (this.riseAt(bits[n].beat)) this.drawGuide(bits[n], n, grown(bits[n].beat));
    }
    for (let n = this.boxesFrom; n < turns.length - 1 && turns[n].beat < beat + 16; n++) {
      const t = turns[n];
      if (t.beat <= this.boxesReset || this.boxesUsed.has(n) || !this.riseAt(t.beat)) continue;
      const size = ((BOX * 2) / BOX_FILL) * grown(t.beat);
      place(this.boxes, n, t.x, t.y + 0.05 * t.up, t.z, size, 1, size);
    }
    this.guides.instanceMatrix.needsUpdate = this.boxes.instanceMatrix.needsUpdate = true;
  }

  /* Path that rises into place just ahead of the line */

  riseAt(at) {
    return this.level.def.rise?.find((q) => at >= q.from && at < q.to);
  }

  // How far below its place a piece of path still is, or above it when it falls.
  sunk(at, beat) {
    const r = this.riseAt(at);
    if (!r || this.calm) return 0;
    const k = clamp01((beat + r.ahead - at) / (r.over ?? 1));
    return (r.depth ?? 30) * (1 - k) ** 3;
  }

  // Beats since a piece behind the line broke off
  broken(at, beat) {
    const c = this.level.def.crumble?.find((q) => at >= q.from && at < q.to);
    return c && !this.calm ? Math.max(0, beat - c.when - (at - c.from) * 0.1) : 0;
  }

  // Clear while the line is under the path, and solid again after.
  drawGlass(beat) {
    if (!this.spells.length) return;
    let k = 0;
    for (const [from, to] of this.spells) k = Math.max(k, Math.min(smooth(clamp01(beat - from + 2)), smooth(clamp01((to - beat) * 2 + 1))));
    const { glass, path } = this.mat;
    glass.color.copy(path.color);
    glass.opacity = 1 - (1 - GLASS) * k;
    glass.depthWrite = k === 0;
  }

  raise(beat) {
    if (!this.level.def.rise && !this.level.def.crumble) return;
    const touched = new Set();
    this.laid.forEach((p, i) => {
      const down = this.sunk(p.beat, beat), fell = Math.min(3, this.broken(p.beat, beat));
      if (down === (p.down ?? 0) && fell === (p.fell ?? 0)) return;
      p.down = down;
      p.fell = fell;
      // A level can give a piece its own way in: [dx, dy, dz, rx, ry, rz, size] for how far off it still is.
      const how = down > 0 && this.riseAt(p.beat)?.how;
      if (how) {
        const [dx, dy, dz, rx, ry, rz, k = 1] = how(Math.cbrt(down / (this.riseAt(p.beat).depth ?? 30)), i);
        m4.compose(pos.set(p.x + dx, p.y + dy, p.z + dz), quat.setFromEuler(euler.set(rx, ry, rz)), scl.set(p.w * k, p.h * k, p.d * k));
        p.mesh.setMatrixAt(p.i, m4);
        touched.add(p.mesh);
        return;
      }
      // Squares come from high up ahead, pieces that break off tip over backwards.
      const on = down < 0 ? -down * 0.5 : -fell * 2.4;
      const tip = down < 0 ? down * 0.02 * (i % 2 ? 1 : -1) : tipped(fell, i);
      // Pieces that roll turn over about their length on the way up.
      const r = this.riseAt(p.beat), roll = r?.roll && down > 0 ? Math.cbrt(down / r.depth) * Math.PI : 0, alongX = p.w > p.d;
      m4.compose(
        pos.set(p.x + on, p.y - down - 7 * fell * fell, p.z + on),
        quat.setFromEuler(euler.set(tip + (alongX ? roll : 0), 0, tip * 0.6 + (alongX ? 0 : roll))),
        scl.set(p.w, p.h, p.d).multiplyScalar(fell < 3 ? 1 : 0),
      );
      p.mesh.setMatrixAt(p.i, m4);
      touched.add(p.mesh);
    });
    for (const mesh of touched) mesh.instanceMatrix.needsUpdate = true;
  }

  setLine(id) {
    if (this.lineGroup) {
      this.scene.remove(this.lineGroup);
      this.lineGroup.traverse((o) => o.geometry?.dispose());
      this.own?.dispose();
    }
    const skin = (this.skin = lineById(id));
    this.lineGroup = new Group();
    this.spikes = this.own = null;
    this.yaw = null;
    if (OWN[skin.trail]) {
      this.own = new OWN[skin.trail]();
      this.head = this.own.head;
      this.trail = null;
      this.lineGroup.add(this.head, this.own.rest);
      this.scene.add(this.lineGroup);
      return this.clearTrail();
    }
    this.head = new Mesh(skin.head(), this.mat.line);
    this.head.castShadow = true;
    const stamps = skin.trail === "stamps";
    this.trail = this.instanced(stamps ? skin.stamp() : new BoxGeometry(1, 1, 1), this.mat.line, stamps ? STAMP_MAX : TRAIL_MAX);
    this.trail.castShadow = this.trail.receiveShadow = true;
    this.lineGroup.add(this.head, this.trail);
    if (skin.spike) {
      this.spikes = this.instanced(skin.spike(), this.mat.line, STAMP_MAX);
      this.spikes.castShadow = this.spikes.receiveShadow = true;
      this.lineGroup.add(this.spikes);
    }
    this.scene.add(this.lineGroup);
    this.clearTrail();
  }

  /* Trail */

  clearTrail() {
    this.pieces = 0;
    this.spikeCount = 0;
    this.live = null;
    this.stamps = [];
    this.sinceStamp = 0;
    this.own?.clear();
    for (const mesh of [this.trail, this.spikes]) {
      if (!mesh) continue;
      for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, HIDDEN);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  trailStart(x, y, z) {
    this.live = { i: this.pieces++ % this.trail.count, x, y, z };
  }

  trailBreak() {
    this.live = null;
  }

  // `up` is -1 while the line hangs under the path.
  trailTo(x, y, z, moved, up = 1) {
    const { skin } = this;
    if (this.own) return this.own.lay(x, y + up * skin.lift, z);
    if (skin.trail === "box") {
      if (!this.live) this.trailStart(x, y, z);
      const s = this.live;
      bar(this.trail, s.i, s.x, s.z, x, z, y + (up * skin.height) / 2, skin.size, skin.height);
    } else {
      this.sinceStamp += moved;
      if (this.sinceStamp < skin.every) return;
      this.sinceStamp %= skin.every;
      const n = this.pieces++;
      const size = 1 + ((((n + 1) * 37) % 10) / 10 - 0.5) * skin.wobble;
      this.stamp(this.trail, n, x, y + up * skin.lift, z, size, size, 0, (n + 1) * skin.spin, 0);
      if (this.spikes) this.spike(x, y, z, 0.6 + ((n * 53) % 10) / 11, 0.45, up);
    }
    this.trail.instanceMatrix.needsUpdate = true;
  }

  stamp(mesh, n, x, y, z, wide, tall, rx, ry, rz) {
    this.stamps.push({ mesh, i: n % mesh.count, x, y, z, wide, tall, age: 0, q: new Quaternion().setFromEuler(euler.set(rx, ry, rz)) });
  }

  spike(x, y, z, tall, lean, up) {
    const n = this.spikeCount++;
    const a = n * 2.4;
    this.stamp(this.spikes, n, x + Math.cos(a) * 0.12, y, z + Math.sin(a) * 0.12, 0.75 + tall * 0.3, tall, Math.sin(a) * lean + (up < 0 ? Math.PI : 0), 0, -Math.cos(a) * lean);
  }

  // Taller rocks burst up where the line turns.
  corner(x, y, z, up = 1) {
    if (!this.spikes) return;
    for (let i = 0; i < CORNER_SPIKES; i++) this.spike(x, y, z, 1.75 + ((i * 7) % 5) * 0.16, 0.3, up);
  }

  growStamps(dt) {
    if (!this.stamps.length) return;
    const { life } = this.skin;
    this.stamps = this.stamps.filter((s) => {
      s.age += dt;
      const out = life ? clamp01((life - s.age) / 0.3) : 1;
      const k = (this.calm ? 1 : backOut(clamp01(s.age * 5))) * out;
      m4.compose(pos.set(s.x, s.y, s.z), s.q, scl.set(s.wide * k, s.tall * k, s.wide * k));
      s.mesh.setMatrixAt(s.i, k > 0 ? m4 : HIDDEN);
      return life ? out > 0 : s.age < 0.2;
    });
    this.trail.instanceMatrix.needsUpdate = true;
    if (this.spikes) this.spikes.instanceMatrix.needsUpdate = true;
  }

  /* Other racers */

  addGhost(p) {
    const lanes = [...this.ghosts.values()].map((g) => g.lane);
    const mat = new MeshLambertMaterial({ color: p.colour, transparent: true, opacity: 0.72 });
    const head = new Mesh(new BoxGeometry(0.5, 0.5, 0.5), mat);
    const trail = this.instanced(new BoxGeometry(1, 1, 1), mat, GHOST_TRAIL);
    head.visible = false;
    this.scene.add(head, trail);
    const g = {
      head, trail, mat, colour: p.colour, run: p.run, lane: LANES.find((l) => !lanes.includes(l)) ?? LANES[0],
      pieces: 0, live: null, last: null, on: false,
    };
    this.ghosts.set(p.id, g);
    return g;
  }

  dropGhost(id) {
    const g = this.ghosts.get(id);
    this.ghosts.delete(id);
    this.scene.remove(g.head, g.trail);
    g.head.geometry.dispose();
    g.trail.geometry.dispose();
    g.trail.dispose();
    g.mat.dispose();
  }

  // Lines come and go with the list; a new run starts with a fresh trail.
  moveGhosts(list) {
    for (const id of [...this.ghosts.keys()]) if (!list.some((p) => p.id === id)) this.dropGhost(id);
    for (const p of list) {
      let g = this.ghosts.get(p.id);
      if (g && g.run !== p.run) {
        this.dropGhost(p.id);
        g = null;
      }
      g ??= this.addGhost(p);
      const x = p.x + g.lane, z = p.z - g.lane, y = p.y;
      if (!p.on) {
        // Waiting, paused, fallen or finished. A finished line stays in view.
        if (g.on && p.over && p.time < this.level.duration - 0.1) this.burst(x, y, z, g.colour, 10, 5);
        g.head.visible = g.on && p.over && p.time >= this.level.duration - 0.1 || (g.head.visible && !g.on && p.over);
        g.on = false;
        g.live = null;
        continue;
      }
      g.on = g.head.visible = true;
      g.head.position.set(x, y + 0.25, z);
      if (!p.air) {
        const draw = (s, ex, ez) => bar(g.trail, s.i, s.x, s.z, ex, ez, s.y + 0.13, 0.34, 0.26);
        const start = (sx, sz) => { g.live = { i: g.pieces++ % GHOST_TRAIL, x: sx, y, z: sz }; };
        if (g.live && g.last.dir !== p.dir) {
          // Both ends of the turn are known, so the corner is where they cross.
          const c = crossing(g.last, g.last.dir, { x, z }, p.dir);
          draw(g.live, c.x, c.z);
          start(c.x, c.z);
        } else if (!g.live || Math.abs(g.live.y - y) > 0.05) start(x, z);
        draw(g.live, x, z);
        g.trail.instanceMatrix.needsUpdate = true;
      } else g.live = null;
      g.last = { x, z, dir: p.dir };
    }
  }

  splash(x, y, z) {
    this.water.ring(x, z);
    this.effects.splash(x, y, z);
    this.burst(x, y - 0.2, z, "#eafaff", 22, 5.5);
  }

  /* Small flying cubes */

  burst(x, y, z, colour, count, force) {
    if (this.calm) return;
    const c = new Color(colour);
    for (let n = 0; n < count; n++) {
      const i = this.bitNext++ % BIT_MAX;
      const a = Math.random() * 6.28;
      this.bitState[i] = {
        x, y: y + 0.4, z, age: 0,
        vx: Math.cos(a) * force * (0.4 + Math.random()),
        vy: force * (0.6 + Math.random()),
        vz: Math.sin(a) * force * (0.4 + Math.random()),
        size: 0.16 + Math.random() * 0.026 * force, turn: a, floor: y,
      };
      this.bits.setColorAt(i, c);
    }
    this.bits.instanceColor.needsUpdate = true;
  }

  moveBits(dt) {
    this.bitState.forEach((b, i) => {
      if (!b || b.age > 1.4) return;
      b.age += dt;
      b.vy -= 26 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.y < b.floor + b.size / 2 && b.vy < 0) { b.y = b.floor + b.size / 2; b.vy *= -0.35; b.vx *= 0.7; b.vz *= 0.7; }
      const s = b.size * (1 - clamp01((b.age - 0.9) / 0.5));
      place(this.bits, i, b.x, b.y, b.z, s, s, s, b.turn + b.age * 5);
    });
    this.bits.instanceMatrix.needsUpdate = true;
  }

  /* Per frame */

  look(beat) {
    const { scenes } = this.level.def;
    let i = 0;
    while (i + 1 < scenes.length && scenes[i + 1].beat <= beat) i++;
    const cur = scenes[i];
    // By name, or written out in a level a player made
    const named = (look) => LOOKS[look] ?? look;
    const to = named(cur.look);
    const from = named(scenes[Math.max(0, i - 1)].look);
    const k = cur.over ? smooth(clamp01((beat - cur.beat) / cur.over)) : 1;
    const mix = {};
    for (const key of ["glow", "air", "ink"]) if (to[key]) mix[key] = new Color(from[key] ?? to[key]).lerp(new Color(to[key]), k);
    const guide = to.guide ?? to.ink;
    if (guide) mix.guide = new Color(from.guide ?? from.ink ?? guide).lerp(new Color(guide), k);
    for (const key of LOOK_COLOURS) if (to[key]) mix[key] = new Color(from[key]).lerp(new Color(to[key]), k);
    for (const key of ["deep", "shallow"]) {
      const a = from[key] ?? to[key] ?? WATER[key], b = to[key] ?? a;
      mix[key] = new Color(a).lerp(new Color(b), k);
    }
    const [near, far] = to.fog ?? this.level.def.fog ?? FOG;
    const [near0, far0] = from.fog ?? [near, far];
    mix.fog = [near0 + (near - near0) * k, far0 + (far - far0) * k];
    mix.light = from.light + (to.light - from.light) * k;
    mix.sky2 = from.sky2 + (to.sky2 - from.sky2) * k;
    return mix;
  }

  paint(beat) {
    const c = this.look(beat);
    this.colours = c;
    this.scene.background.copy(c.sky);
    this.scene.fog.color.copy(c.sky);
    for (const k of ["ground", "path", "line", "a", "b", "c"]) this.mat[k].color.copy(c[k]);
    this.mat.pad.color.copy(c.b).multiplyScalar(0.95);
    this.mat.pyramid.color.copy(c[this.level.def.pyramid || "path"]);
    // Light ground and water need stronger markings.
    const light = c.path.getHSL({}).l > 0.62;
    const wet = this.level.waterAt(beat);
    this.pale = light || Boolean(wet && !wet.plain);
    this.ink.set(c.ink ?? this.level.def.ink ?? (light ? "#33291d" : "#ffffff"));
    this.mat.guide.color.copy(c.guide ?? this.ink);
    this.mat.b.emissive.copy(c.b).multiplyScalar(0.25);
    this.sun.color.copy(c.sun);
    this.sun.intensity = c.light;
    this.hemi.color.copy(c.sky).lerp(new Color("#ffffff"), 0.6);
    this.hemi.groundColor.copy(c.ground);
    // A look with its own `air` is lit the same from everywhere but the sun.
    if (c.air) {
      this.hemi.color.copy(c.air);
      this.hemi.groundColor.copy(c.air);
    }
    this.hemi.intensity = c.sky2;
  }

  rig(beat) {
    if (this.level.def.flight) return fly(this.level.def.flight, beat);
    const cams = this.level.def.camera.map((c) => (KINDS[c.kind] ? { ...KINDS[c.kind], ...c, long: 1 } : c));
    let i = 0;
    while (i + 1 < cams.length && cams[i + 1].beat <= beat) i++;
    const to = cams[i];
    const from = cams[Math.max(0, i - 1)];
    const k = to.over ? smooth(clamp01((beat - to.beat) / to.over)) : 1;
    const at = (cam, key) => cam[key] ?? VIEW[key] ?? 0;
    const mix = (key) => at(from, key) + (at(to, key) - at(from, key)) * k;
    // `tilt` is how far down it looks, for a view that isn't aimed at the line.
    const tilt = (cam) => cam.tilt ?? at(cam, "pitch");
    return { yaw: mix("yaw"), pitch: mix("pitch"), dist: mix("dist"), fov: mix("fov"), lead: mix("lead"), long: mix("long"), tilt: tilt(from) + (tilt(to) - tilt(from)) * k };
  }

  snapCamera(p) {
    this.focus.set(p.x, p.y, p.z);
    this.astray = null;
  }

  update(dt, view) {
    const { player, beat, gemsTaken, gemsSpent, showGuides, follow } = view;
    const state = follow ? "playing" : view.state;
    const eye = follow || player;
    this.air = view.air ?? this.level.airShown;
    this.paint(beat);

    // Line head
    const lift = this.skin.headLift ?? this.skin.lift;
    this.head.visible = !player.crashed;
    const up = player.up ?? 1;
    this.head.position.set(player.x, player.y + lift * up, player.z);
    let turn = player.dir === EXIT ? Math.PI / 4 : 0;
    if (this.skin.faces) {
      if (player.dir === 0) turn = Math.PI / 2;
      turn = this.yaw = this.calm || this.yaw === null ? turn : this.yaw + (turn - this.yaw) * (1 - Math.exp(-dt * 22));
      if (up < 0) turn = Math.PI - turn;
    }
    this.head.rotation.set(up < 0 ? Math.PI : 0, turn, 0);
    this.drawGlass(beat);

    const pulse = this.calm ? 0 : Math.pow(1 - (((beat % 1) + 1) % 1), 3);

    // Scenery grows in as the line gets close
    for (const p of this.props) {
      const near = beat + AHEAD - p.beat;
      if (near < 0 && p.shown === 0) continue;
      if (beat - p.beat > 8 && p.shown === 1) continue;
      const g = this.calm ? 1 : clamp01(near / 1.6);
      const past = beat - p.beat > 7;
      this.drawProp(p, backOut(g) * (g === 1 && !past ? 1 + pulse * 0.035 : 1));
      p.shown = past ? 1 : g > 0 ? 0.5 : 0;
    }
    for (const m of Object.values(this.propMesh)) m.instanceMatrix.needsUpdate = true;

    const spin = performance.now() / 700;
    this.level.gems.forEach((g, i) => {
      if (gemsTaken.has(i) || gemsSpent.has(i)) this.gems.setMatrixAt(i, HIDDEN);
      else {
        const s = 1 + pulse * 0.18;
        place(this.gems, i, g.x, g.y + 0.85 * g.up - this.sunk(g.beat, beat), g.z, s, s, s, spin);
      }
    });
    this.gems.instanceMatrix.needsUpdate = true;

    this.moveGuides(beat, Boolean(showGuides));
    this.moveAirBoxes(beat, Boolean(showGuides));
    this.drawCrowns(view.lit, view.used, spin, beat, dt);
    for (const mark of this.marks) this.drawMark(mark, beat, dt);
    for (const { mesh, size } of this.words) {
      const { matrixWorld } = mesh;
      mesh.material.opacity = this.legible(pos.setFromMatrixPosition(matrixWorld), cut.setFromMatrixColumn(matrixWorld, 2).normalize(), size);
    }
    this.stage?.update(beat, this.colours, dt, view);
    this.dressing?.update(beat, this.colours, view);
    this.made?.update(beat, this.colours, dt);
    this.movePyramid(beat);
    this.raise(beat);
    this.growStamps(dt);
    this.moveGhosts(view.ghosts);
    this.moveBits(dt);

    // Camera: slow across the road, quick along it
    const r = this.rig(beat);
    const yaw = (r.yaw * Math.PI) / 180;
    const pitch = (r.pitch * Math.PI) / 180;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (this.road && state !== "dead" && state !== "done") {
      // Along the road, plus however far the line has strayed from its usual way
      const at = this.road(beat), way = pointAt(this.level, Math.min(beat, this.level.beats));
      const dx = eye.x - way.x, dz = eye.z - way.z;
      const s = (this.astray ??= { x: dx, z: dz }), k = 1 - Math.exp(-1.2 * dt);
      s.x += (dx - s.x) * k;
      s.z += (dz - s.z) * k;
      this.focus.set(at.x + s.x, this.focus.y + (eye.y - this.focus.y) * (1 - Math.exp(-3 * dt)), at.z + s.z);
    } else if (state !== "dead" && state !== "done") {
      const dx = eye.x - this.focus.x, dy = eye.y - this.focus.y, dz = eye.z - this.focus.z;
      // The road always runs along x + z, whichever way the camera looks.
      const keep = eye.dir === EXIT ? 0.12 : 1;
      const along = ((dx + dz) / 2) * (1 - Math.exp(-ALONG * dt)) * keep;
      const across = ((dz - dx) / 2) * (1 - Math.exp(-ACROSS * dt)) * keep;
      this.focus.x += along - across;
      this.focus.z += along + across;
      this.focus.y += dy * (1 - Math.exp(-3 * dt));
    }
    this.zoom = (this.zoom ?? 1) + ((state === "done" && !this.stage?.after ? this.level.def.leave ?? 1.35 : 1) - (this.zoom ?? 1)) * (1 - Math.exp(-1.2 * dt));
    // A long lens steps back as far as it takes to keep the line the same size.
    const fov = r.long ? r.fov * (LONG / r.fov) ** r.long : r.fov;
    const half = (deg) => Math.tan((deg * Math.PI) / 360);
    const dist = r.dist * this.reach * this.zoom * (half(r.fov) / half(fov));
    const lead = r.lead * Math.min(1.3, this.reach);
    // Between walls, a camera that stepped back sees nothing from before its usual place.
    const [wallsFrom, wallsTo] = this.level.def.walled ?? [Infinity, -Infinity];
    const inside = beat < wallsTo ? Math.min(1, Math.max(0, (beat - wallsFrom) / 2)) : 0;
    const nearest = r.long ? Math.max(1, dist - 110) : 1 + r.dist * (this.reach - 1) * this.zoom * inside;
    if (Math.abs(this.camera.fov - fov) > 0.01 || Math.abs(this.camera.near - nearest) > 0.01) {
      this.camera.fov = fov;
      this.camera.near = nearest;
      this.camera.far = r.long ? dist + 180 : 220;
      this.camera.updateProjectionMatrix();
    }
    const tx = this.focus.x + fx * lead, tz = this.focus.z + fz * lead;
    this.camera.position.set(
      tx - fx * Math.cos(pitch) * dist,
      this.focus.y + Math.sin(pitch) * dist,
      tz - fz * Math.cos(pitch) * dist
    );
    const tilt = (r.tilt * Math.PI) / 180;
    // Its own up, so it can go over the top and look back.
    this.camera.up.set(fx * Math.sin(tilt), Math.cos(tilt), fz * Math.sin(tilt));
    if (tilt === pitch) this.camera.lookAt(tx, this.focus.y, tz);
    else {
      const { x, y, z } = this.camera.position;
      this.camera.lookAt(x + fx * Math.cos(tilt), y - Math.sin(tilt), z + fz * Math.cos(tilt));
    }
    const over = this.stage?.after?.(state === "done" ? beat : 0, this.camera);
    // The editor's own view, which says how far away it is.
    const away = this.eye?.(this.camera) ?? dist;
    const [near, far] = over?.fog ?? this.colours.fog;
    this.scene.fog.near = away + near;
    this.scene.fog.far = away + far;

    this.ground.position.set(this.focus.x, this.level.def.ground ?? FLOOR, this.focus.z);
    const hazes = this.level.def.haze;
    let haze = hazes?.findLast((q) => q.beat <= beat) ?? null;
    // A glow with `over` moves there from the one before, so nothing under it shows in an instant.
    const was = haze?.over && hazes[hazes.indexOf(haze) - 1];
    if (was && beat < haze.beat + haze.over) {
      const t = (beat - haze.beat) / haze.over, k = t * t * (3 - 2 * t);
      haze = Object.fromEntries(["low", "high", "near", "far"].map((q) => [q, was[q] + (haze[q] - was[q]) * k]));
    }
    this.haze.set(haze, this.focus, this.colours);
    const { sun } = this.level.def;
    const [sx, sy, sz] = (Array.isArray(sun?.[0]) ? sun.findLast(([from]) => beat >= from)?.[1] : sun) || SUN;
    this.fitShadow(sx, sy, sz);

    const sea = this.level.waterAt(beat);
    this.water.show(Boolean(sea) && !sea.hidden);
    if (sea) {
      // Sinks away over its last beats, if the level asks.
      const ebb = sea.ebb ? smooth(clamp01((beat - sea.to) / sea.ebb + 1)) : 0;
      // Comes in from under the line, faster and faster, if the level asks.
      const come = sea.flood ? clamp01((beat - sea.from) / sea.flood) : 1;
      const spring = come < 1 && pointAt(this.level, sea.from);
      this.water.update(dt, {
        y: sea.y - ebb * 0.6, flood: spring && { x: spring.x, z: spring.z, reach: 120 * come ** 1.7 }, focus: this.focus, colours: this.colours, fog: this.scene.fog, calm: this.calm, swell: sea.swell, glint: sea.glint,
        sun: this.sun.position.clone().sub(this.sun.target.position),
      });
    }
    this.stage?.water?.(this.water);

    this.drawVeil(beat);
    this.own?.update(dt, this.camera, this.calm);
    this.effects.calm = this.calm;
    this.effects.update(dt, this.camera);
    this.airFx.update(beat);
    this.release(beat, state === "playing");
    this.draw(dt, state === "playing");
  }

  // Draws the frame, with Ultra's finish when the device keeps up with it.
  draw(dt = 0, playing = false) {
    this.warm(playing ? 3 : 12);
    if (this.post?.render(dt, playing)) return;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
  }
}
