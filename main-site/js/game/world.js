// Everything drawn in 3D: path, scenery, items, the line and the camera.

import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DodecahedronGeometry,
  DynamicDrawUsage, Fog, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, PCFShadowMap, PerspectiveCamera,
  PlaneGeometry, Quaternion, RingGeometry, Scene, TorusGeometry, Vector3, WebGLRenderer,
} from "../../vendor/three.min.js";
import { DIRS, mulberry32, pointAt } from "./level.js";
import { LOOKS, LOOK_COLOURS } from "./looks.js";
import { lineById } from "./lines.js";

const FLOOR = -4.5;
const TRAIL_MAX = 320;
const STAMP_MAX = 520;
const BIT_MAX = 90;
const GHOST_TRAIL = 36;
// Racers share one path, so the others run beside your line.
const LANES = [0.85, -0.85, 1.2, -1.2, 1.55, -1.55, 1.9];
const AHEAD = 7;
const UP = new Vector3(0, 1, 0);
const HIDDEN = new Matrix4().makeScale(0, 0, 0);

const m4 = new Matrix4();
const quat = new Quaternion();
const pos = new Vector3();
const scl = new Vector3();

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => v * v * (3 - 2 * v);
const backOut = (v) => 1 + 2.7 * Math.pow(v - 1, 3) + 1.7 * Math.pow(v - 1, 2);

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

export class World {
  constructor(canvas) {
    this.ghosts = new Map();
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.type = PCFShadowMap;
    this.scene = new Scene();
    this.scene.background = new Color();
    this.scene.fog = new Fog(0xffffff, 40, 90);
    this.camera = new PerspectiveCamera(36, 1, 1, 220);

    this.hemi = new HemisphereLight(0xffffff, 0xffffff, 1.6);
    this.sun = new DirectionalLight(0xffffff, 2.4);
    this.sun.shadow.mapSize.set(1024, 1024);
    const s = this.sun.shadow.camera;
    s.left = s.bottom = -30;
    s.right = s.top = 30;
    s.near = 1;
    s.far = 90;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.hemi, this.sun, this.sun.target);

    this.mat = {};
    for (const k of ["ground", "path", "line", "a", "b", "c", "gem"]) {
      this.mat[k] = new MeshLambertMaterial({ flatShading: ["a", "b", "c", "gem"].includes(k) });
    }
    this.mat.pad = new MeshBasicMaterial();
    this.mat.guide = new MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false });
    this.mat.flame = new MeshBasicMaterial();
    this.mat.bits = new MeshLambertMaterial();

    this.ground = new Mesh(new PlaneGeometry(400, 400).rotateX(-Math.PI / 2), this.mat.ground);
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.bits = this.instanced(new BoxGeometry(1, 1, 1), this.mat.bits, BIT_MAX);
    this.bitState = [];
    this.bitNext = 0;
    this.scene.add(this.bits);

    this.focus = new Vector3();
    this.shake = 0;
    this.calm = false;
    this.root = null;
    this.setShadows(true);
  }

  instanced(geo, mat, count) {
    const mesh = new InstancedMesh(geo, mat, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) mesh.setMatrixAt(i, HIDDEN);
    return mesh;
  }

  setShadows(on) {
    this.renderer.shadowMap.enabled = on;
    this.sun.castShadow = on;
    for (const m of Object.values(this.mat)) m.needsUpdate = true;
  }

  resize(w, h) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Narrow screens step back so upcoming corners stay in view.
    this.reach = Math.min(1.6, Math.max(1, 0.86 / (w / h)));
    this.camera.updateProjectionMatrix();
  }

  build(level, lineId) {
    if (this.root) this.disposeRoot();
    this.level = level;
    this.root = new Group();
    this.scene.add(this.root);
    this.buildPath();
    this.buildScenery();
    this.buildItems();
    this.setLine(lineId);
  }

  disposeRoot() {
    this.scene.remove(this.root);
    this.root.traverse((o) => {
      o.geometry?.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    this.root = null;
  }

  buildPath() {
    const { tiles, walls, pads, turns, finish } = this.level;
    const box = new BoxGeometry(1, 1, 1);

    const path = this.instanced(box, this.mat.path, tiles.length);
    tiles.forEach((t, i) => {
      const h = t.top - FLOOR;
      place(path, i, (t.x0 + t.x1) / 2, t.top - h / 2, (t.z0 + t.z1) / 2, t.x1 - t.x0, h, t.z1 - t.z0);
    });
    path.castShadow = path.receiveShadow = true;

    const wall = this.instanced(box.clone(), this.mat.c, Math.max(1, walls.length));
    walls.forEach((w, i) => {
      const h = w.top - FLOOR;
      place(wall, i, (w.x0 + w.x1) / 2, w.top - h / 2, (w.z0 + w.z1) / 2, w.x1 - w.x0, h, w.z1 - w.z0);
    });
    wall.castShadow = wall.receiveShadow = true;

    const pad = this.instanced(box.clone(), this.mat.pad, Math.max(1, pads.length));
    pads.forEach((p, i) => {
      const [dx, dz] = DIRS[p.dir];
      place(pad, i, p.x + dx * 0.3, p.y + 0.04, p.z + dz * 0.3, dx ? 0.7 : p.h * 2 - 0.3, 0.1, dz ? 0.7 : p.h * 2 - 0.3);
    });

    this.guides = this.instanced(new RingGeometry(0.5, 0.72, 24).rotateX(-Math.PI / 2), this.mat.guide, Math.max(1, turns.length));

    // Finish arch
    const [dx, dz] = DIRS[finish.dir];
    const arch = new Group();
    const post = new BoxGeometry(0.5, 4.2, 0.5);
    for (const side of [-1, 1]) {
      const p = new Mesh(post, this.mat.c);
      p.position.set(dz * side * (finish.h + 0.4), 2.1 + finish.y, dx * side * (finish.h + 0.4));
      p.castShadow = true;
      arch.add(p);
    }
    const w = finish.h * 2 + 1.6;
    const beam = new Mesh(new BoxGeometry(dz ? w : 0.6, 0.5, dx ? w : 0.6), this.mat.b);
    beam.position.y = 4.3 + finish.y;
    beam.castShadow = true;
    arch.add(beam);
    arch.position.set(finish.x, 0, finish.z);

    this.root.add(path, wall, pad, this.guides, arch);
  }

  buildScenery() {
    const { level } = this;
    const { def, tiles } = level;
    const rand = mulberry32(def.seed * 7 + 1);
    this.props = [];

    const clear = (x, z, r) =>
      tiles.every((t) => x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r) &&
      level.walls.every((t) => x < t.x0 - r || x > t.x1 + r || z < t.z0 - r || z > t.z1 + r) &&
      this.props.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + r - 0.4);

    for (let beat = -1; beat < level.beats + 7; beat += 0.5) {
      let set = def.scenery[0].set;
      for (const s of def.scenery) if (s.beat <= beat) set = s.set;
      const p = pointAt(level, Math.min(Math.max(beat, 0), level.beats + 7));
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
    this.propMesh = {};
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
    this.gems = this.instanced(new OctahedronGeometry(0.5), this.mat.gem, Math.max(1, gems.length));
    this.gems.castShadow = true;
    this.root.add(this.gems);

    this.lanterns = lanterns.map((l) => {
      const g = new Group();
      const [dx, dz] = DIRS[l.dir];
      const post = new CylinderGeometry(0.12, 0.16, 2.6, 6);
      const flames = [];
      for (const side of [-1, 1]) {
        const p = new Mesh(post, this.mat.c);
        p.position.set(dz * side * (l.h + 0.1), 1.3, dx * side * (l.h + 0.1));
        p.castShadow = true;
        const f = new Mesh(new OctahedronGeometry(0.42), this.mat.b);
        f.position.set(p.position.x, 2.9, p.position.z);
        g.add(p, f);
        flames.push(f);
      }
      const ring = new Mesh(new TorusGeometry(0.75, 0.09, 6, 28).rotateX(-Math.PI / 2), this.mat.b);
      ring.position.y = 0.08;
      g.add(ring);
      g.position.set(l.x, l.y, l.z);
      this.root.add(g);
      return { group: g, flames, ring };
    });
  }

  setLine(id) {
    if (this.lineGroup) {
      this.scene.remove(this.lineGroup);
      this.lineGroup.traverse((o) => o.geometry?.dispose());
    }
    const skin = (this.skin = lineById(id));
    this.lineGroup = new Group();
    this.head = new Mesh(skin.head(), this.mat.line);
    this.head.castShadow = true;
    const stamps = skin.trail === "stamps";
    this.trail = this.instanced(stamps ? skin.stamp() : new BoxGeometry(1, 1, 1), this.mat.line, stamps ? STAMP_MAX : TRAIL_MAX);
    this.trail.castShadow = this.trail.receiveShadow = true;
    this.lineGroup.add(this.head, this.trail);
    this.scene.add(this.lineGroup);
    this.clearTrail();
  }

  /* Trail */

  clearTrail() {
    this.pieces = 0;
    this.live = null;
    this.stamps = [];
    this.sinceStamp = 0;
    for (let i = 0; i < this.trail.count; i++) this.trail.setMatrixAt(i, HIDDEN);
    this.trail.instanceMatrix.needsUpdate = true;
  }

  trailStart(x, y, z) {
    this.live = { i: this.pieces++ % this.trail.count, x, y, z };
  }

  trailBreak() {
    this.live = null;
  }

  trailTo(x, y, z, moved) {
    const { skin } = this;
    if (skin.trail === "box") {
      if (!this.live) this.trailStart(x, y, z);
      const s = this.live;
      place(
        this.trail, s.i, (s.x + x) / 2, y + skin.height / 2, (s.z + z) / 2,
        Math.abs(x - s.x) + skin.size, skin.height, Math.abs(z - s.z) + skin.size
      );
    } else {
      this.sinceStamp += moved;
      if (this.sinceStamp < skin.every) return;
      this.sinceStamp %= skin.every;
      const i = this.pieces++ % this.trail.count;
      const n = this.pieces;
      this.stamps.push({
        i, x, y, z, age: 0,
        turn: n * skin.spin,
        size: 1 + (((n * 37) % 10) / 10 - 0.5) * skin.wobble,
      });
    }
    this.trail.instanceMatrix.needsUpdate = true;
  }

  growStamps(dt) {
    if (!this.stamps.length) return;
    for (const s of this.stamps) {
      s.age = Math.min(1, s.age + dt * 5);
      const k = (this.calm ? 1 : backOut(s.age)) * s.size;
      place(this.trail, s.i, s.x, s.y + this.skin.lift * k, s.z, k, k, k, s.turn);
    }
    this.stamps = this.stamps.filter((s) => s.age < 1);
    this.trail.instanceMatrix.needsUpdate = true;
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
        const draw = (s, ex, ez) => place(
          g.trail, s.i, (s.x + ex) / 2, s.y + 0.13, (s.z + ez) / 2,
          Math.abs(ex - s.x) + 0.34, 0.26, Math.abs(ez - s.z) + 0.34
        );
        const start = (sx, sz) => { g.live = { i: g.pieces++ % GHOST_TRAIL, x: sx, y, z: sz }; };
        if (g.live && g.last.dir !== p.dir) {
          // Both ends of the turn are known, so the corner is where they cross.
          const cx = p.dir === 1 ? x : g.last.x, cz = p.dir === 1 ? g.last.z : z;
          draw(g.live, cx, cz);
          start(cx, cz);
        } else if (!g.live || Math.abs(g.live.y - y) > 0.05) start(x, z);
        draw(g.live, x, z);
        g.trail.instanceMatrix.needsUpdate = true;
      } else g.live = null;
      g.last = { x, z, dir: p.dir };
    }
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
    const to = LOOKS[cur.look];
    const from = LOOKS[scenes[Math.max(0, i - 1)].look];
    const k = cur.over ? smooth(clamp01((beat - cur.beat) / cur.over)) : 1;
    const mix = {};
    for (const key of LOOK_COLOURS) mix[key] = new Color(from[key]).lerp(new Color(to[key]), k);
    mix.light = from.light + (to.light - from.light) * k;
    mix.sky2 = from.sky2 + (to.sky2 - from.sky2) * k;
    return mix;
  }

  paint(beat) {
    const c = this.look(beat);
    this.colours = c;
    this.scene.background.copy(c.sky);
    this.scene.fog.color.copy(c.sky);
    for (const k of ["ground", "path", "line", "a", "b", "c", "gem"]) this.mat[k].color.copy(c[k]);
    this.mat.pad.color.copy(c.b).multiplyScalar(0.95);
    this.mat.guide.color.copy(c.line);
    this.mat.b.emissive.copy(c.b).multiplyScalar(0.25);
    this.mat.gem.emissive.copy(c.gem).multiplyScalar(0.35);
    this.sun.color.copy(c.sun);
    this.sun.intensity = c.light;
    this.hemi.color.copy(c.sky).lerp(new Color("#ffffff"), 0.6);
    this.hemi.groundColor.copy(c.ground);
    this.hemi.intensity = c.sky2;
  }

  rig(beat) {
    const cams = this.level.def.camera;
    let i = 0;
    while (i + 1 < cams.length && cams[i + 1].beat <= beat) i++;
    const to = cams[i];
    const from = cams[Math.max(0, i - 1)];
    const k = to.over ? smooth(clamp01((beat - to.beat) / to.over)) : 1;
    const mix = (key) => from[key] + (to[key] - from[key]) * k;
    return { yaw: mix("yaw"), pitch: mix("pitch"), dist: mix("dist") };
  }

  snapCamera(p) {
    this.focus.set(p.x, p.y, p.z);
  }

  update(dt, view) {
    const { player, beat, gemsTaken, showGuides, follow } = view;
    const state = follow ? "playing" : view.state;
    const eye = follow || player;
    this.paint(beat);

    // Line head
    const lift = this.skin.headLift ?? this.skin.lift;
    this.head.visible = !player.crashed;
    this.head.position.set(player.x, player.y + lift, player.z);
    if (this.skin.trail === "stamps") this.head.rotation.y += dt * 3;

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
      if (gemsTaken.has(i)) this.gems.setMatrixAt(i, HIDDEN);
      else {
        const s = 1 + pulse * 0.18;
        place(this.gems, i, g.x, g.y + 0.95, g.z, s * 0.85, s * 1.15, s * 0.85, spin);
      }
    });
    this.gems.instanceMatrix.needsUpdate = true;

    this.level.turns.forEach((t, i) => {
      if (!showGuides || (follow ? t.beat < beat : i < player.turn) || t.beat > beat + 8) this.guides.setMatrixAt(i, HIDDEN);
      else {
        const s = 1 + 0.7 * clamp01((t.beat - beat) / 2);
        place(this.guides, i, t.x, t.y + 0.05, t.z, s, 1, s);
      }
    });
    this.guides.instanceMatrix.needsUpdate = true;

    this.lanterns.forEach((l, i) => {
      const lit = view.lit.has(i);
      l.flames.forEach((f) => {
        f.scale.setScalar(lit ? 1.35 + pulse * 0.2 : 0.55);
        f.rotation.y = spin;
      });
      l.ring.visible = !lit;
    });

    this.growStamps(dt);
    this.moveGhosts(view.ghosts);
    this.moveBits(dt);

    // Camera: slow sideways, quick forwards
    const r = this.rig(beat);
    const yaw = (r.yaw * Math.PI) / 180;
    const pitch = (r.pitch * Math.PI) / 180;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    if (state !== "dead" && state !== "done") {
      const dx = eye.x - this.focus.x, dy = eye.y - this.focus.y, dz = eye.z - this.focus.z;
      const ahead = (dx * fx + dz * fz) * (1 - Math.exp(-6 * dt));
      const side = (dz * fx - dx * fz) * (1 - Math.exp(-1.6 * dt));
      this.focus.x += fx * ahead - fz * side;
      this.focus.z += fz * ahead + fx * side;
      this.focus.y += dy * (1 - Math.exp(-3 * dt));
    }
    this.zoom = (this.zoom ?? 1) + ((state === "done" ? 1.35 : 1) - (this.zoom ?? 1)) * (1 - Math.exp(-1.2 * dt));
    const dist = r.dist * this.reach * this.zoom;
    const lead = 5.5 * Math.min(1.3, this.reach);
    const tx = this.focus.x + fx * lead, tz = this.focus.z + fz * lead;
    this.camera.position.set(
      tx - fx * Math.cos(pitch) * dist,
      this.focus.y + Math.sin(pitch) * dist,
      tz - fz * Math.cos(pitch) * dist
    );
    if (this.shake > 0 && !this.calm) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 2);
    }
    this.camera.lookAt(tx, this.focus.y, tz);
    this.scene.fog.near = dist + 14;
    this.scene.fog.far = dist + 62;

    this.ground.position.set(this.focus.x, FLOOR, this.focus.z);
    this.sun.position.set(this.focus.x - 8, this.focus.y + 34, this.focus.z + 16);
    this.sun.target.position.set(this.focus.x + 4, this.focus.y, this.focus.z + 4);

    this.renderer.render(this.scene, this.camera);
  }
}
