// Set pieces of the midway: the gates, confetti, strongman bells, teacups, a runaway horse and a cannon.

import { Color, Group } from "../../../vendor/three.min.js";
import { Sculpt } from "../sculpt.js";
import { COLOURS, put, R, risen } from "./kit.js";
import { ease, pop, ramp, spray, thump } from "./anim.js";
import { rig } from "./horse.js";

const CONFETTI = ["#ffd27a", "#ff5f8f", "#63e0ff", "#b98cff", "#8dff9c", "#ffffff"];

// Two iron gates hung on the towers, swinging open ahead as the music starts.
function doors(kit) {
  const { beside, part, move, cloth, world } = kit;
  const leaves = [1, -1].map((side) => {
    const s = new Sculpt();
    // Built from the hinge out along x.
    for (let i = 0; i < 9; i++) {
      const x = 1.6 + i, tall = 2 + Math.sin(((i + 0.5) / 9) * Math.PI * 0.5) * 2;
      s.pole([x, -0.4, 0], [x, tall, 0], 0.09, i % 2 ? "#ffd27a" : "#e8a84a", 0.09, 4);
      s.at({ x, y: tall + 0.15 }, () => s.shard(0.2, 0.45, "#ff5f8f", "#fff0dc", 4));
    }
    for (const y of [0.1, 1.7]) s.pole([1.3, y, 0], [9.9, y, 0], 0.13, "#8a3f8f", 0.13, 4);
    const hinge = new Group();
    hinge.add(s.mesh(cloth, false));
    const at = beside(7, side * 10.5);
    hinge.position.set(at.x, -0.2, at.z);
    part(-20, 14, [hinge]);
    return { hinge, side };
  });
  move(-20, 14, (beat) => {
    const k = world.calm ? 1 : pop(beat, 0.05, 2.2);
    for (const { hinge, side } of leaves) hinge.rotation.y = side > 0 ? (5 * Math.PI) / 4 + k * 1.75 : Math.PI / 4 - k * 1.75;
  });
}

function confetti(kit) {
  const { beside, level } = kit;
  const events = [];
  const fire = (beat, at, across, y, more = {}) => {
    const p = beside(at, across);
    events.push({ beat, x: p.x, y, z: p.z, colour: CONFETTI, speed: 4, up: 9, fall: 7, size: 0.22, ...more });
  };
  for (const beat of [0.3, 1, 2]) for (const across of [8.6, -8.6]) fire(beat, 7.5, across, 7);
  for (const [beat, across] of [[32, 7], [36, -7], [40, 7], [44, -7], [46, 7], [47, -7]]) fire(beat, beat + 4, across, 0);
  // The pyramid: a shower from all round it that goes on after the line is in.
  const { x, y, z, size } = level.pyramid;
  for (let i = 0; i < 70; i++) {
    const beat = 270 + i * 0.75, a = i * 2.4;
    events.push({ beat, x: x + size / 2 + Math.cos(a) * size * 0.75, y: y + 1, z: z + size / 2 + Math.sin(a) * size * 0.75, colour: CONFETTI, speed: 3, up: 16, fall: 8, size: 0.34 });
  }
  spray(kit, events, { per: 28, life: 2 });
}

// A strongman tower: the hammer comes down on the beat, the weight flies up and rings the bell.
function strongmen(kit, spots) {
  const { world, part, move, draw, cloth, lit, bulbMat, room } = kit;
  const at = spots.map(([hit, across]) => ({ hit, p: room(hit + 5, across, 1.6, 0) })).filter((q) => q.p);
  // Each tower comes up out of the ground well ahead and goes back down behind the line.
  for (const a of at) a.r = { on: a.hit - 14, off: a.hit + 7.5, over: 2.5, depth: 14 };
  draw(spots[0][0] - 16, spots.at(-1)[0] + 10, (s) => {
    for (const { p, r } of at) {
      kit.up(s, r, () => s.at({ x: p.x, y: -0.65, z: p.z, ry: Math.PI / 4 }, () => {
        s.box(3, 0.6, 2.2, "#8a3f8f", "#5a2a68", "#4a2058", true);
        for (let i = 0; i < 10; i++) s.at({ y: 1.1 + i * 0.95 }, () => s.box(1 - i * 0.04, 0.95, 0.35, ["#ff4f6d", "#fff0dc", "#ffd27a"][i % 3]));
        for (const x of [-0.75, 0.75]) s.pole([x, 0.5, 0.25], [x, 10.6, 0.25], 0.09, "#f4d58a", 0.09, 4);
      }));
    }
  }, cloth, false);
  const weight = new Sculpt();
  weight.at({ y: 0 }, () => weight.box(1.4, 0.6, 0.7, "#ffffff", "#d8d0ff"));
  const bell = new Sculpt();
  bell.shard(0.1, 0.1, "#ffd27a");
  for (let i = 0; i < 8; i++) {
    const p = (k, r, y) => [Math.cos((k / 8) * Math.PI * 2) * r, y, Math.sin((k / 8) * Math.PI * 2) * r];
    bell.quad(p(i + 1, 1.15, -1.3), p(i, 1.15, -1.3), p(i, 0.7, -0.35), p(i + 1, 0.7, -0.35), "#ffd27a", "#ffe9a8");
    bell.tri(p(i + 1, 0.7, -0.35), p(i, 0.7, -0.35), [0, 0.1, 0], "#ffe9a8");
  }
  const hammer = new Sculpt();
  hammer.pole([0, 0, 0], [0, 2.4, 0], 0.14, "#b98a5a", 0.14, 4);
  hammer.at({ y: 2.6 }, () => hammer.box(1.5, 0.8, 0.8, "#ff5f8f", "#c84070"));
  const pucks = world.instanced(weight.geometry(), bulbMat, at.length);
  const bells = world.instanced(bell.geometry(), cloth, at.length);
  const mauls = world.instanced(hammer.geometry(), cloth, at.length);
  part(spots[0][0] - 16, spots.at(-1)[0] + 10, [pucks, bells, mauls]);
  move(spots[0][0] - 16, spots.at(-1)[0] + 10, (b) => {
    at.forEach(({ p, hit, r }, i) => {
      const t = world.calm ? -9 : b - hit, low = -(1 - risen(b, r)) * r.depth;
      // up in a third of a beat or so, then sliding back down
      const high = t < 0 ? 0 : t < 0.8 ? 1 - (1 - t / 0.8) ** 2 : Math.max(0, 1 - (t - 1.6) / 3);
      const rung = t > 0.8 ? Math.sin((t - 0.8) * 3) * 0.5 * Math.max(0, 1 - (t - 0.8) / 4) : 0;
      put(pucks, i, p.x - 0.35, 0.2 + high * 9.4 + low, p.z - 0.35, 1 + rung * 0.2, 1, 1, Math.PI / 4);
      put(bells, i, p.x, 11.2 + low, p.z, 1 + Math.abs(rung) * 0.25, undefined, undefined, Math.PI / 4, 0, rung * 0.7);
      // lifted over the beat before, then down hard
      const swing = t < -1 ? 0.6 : t < -0.15 ? 0.6 - (t + 1) * 1.1 : t < 0 ? -0.34 + (t + 0.15) * 12 : 1.45;
      put(mauls, i, p.x - 2.4 * R - 0.6, -0.1 + low, p.z + 2.4 * R - 0.6, 1, 1, 1, Math.PI / 4, 0, -swing);
    });
    pucks.instanceMatrix.needsUpdate = bells.instanceMatrix.needsUpdate = mauls.instanceMatrix.needsUpdate = true;
  });
  spray(kit, at.map(({ p, hit }) => ({ beat: hit + 0.8, x: p.x, y: 11, z: p.z, colour: ["#ffd27a", "#ffffff", "#ff5f8f"], speed: 9, up: 6, fall: 10, size: 0.3 })), { per: 26, life: 0.9 });
}

// A teacup ride: the floor goes round, and each cup spins faster still.
function teacups(kit, beat, across, from, to) {
  const { world, part, move, cloth, room } = kit;
  const at = room(beat, across, 5.6, 0);
  if (!at) return;
  const floor = new Sculpt();
  for (let i = 0; i < 16; i++) {
    const p = (k, r, y) => [Math.cos((k / 16) * Math.PI * 2) * r, y, Math.sin((k / 16) * Math.PI * 2) * r];
    floor.tri([0, 0.35, 0], p(i + 1, 5, 0.35), p(i, 5, 0.35), i % 2 ? "#ff8ab0" : "#fff0dc");
    floor.quad(p(i, 5, 0.35), p(i + 1, 5, 0.35), p(i + 1, 5, 0), p(i, 5, 0), "#f4d58a");
  }
  floor.pole([0, 0.3, 0], [0, 2, 0], 0.5, "#8a5ad8", 0.3, 8);
  floor.at({ y: 2 }, () => floor.shard(0.9, 1.4, "#ffd27a", "#fff0dc", 6));
  const disc = floor.mesh(cloth, false);
  disc.position.set(at.x, -0.65, at.z);
  const cup = new Sculpt();
  for (let i = 0; i < 10; i++) {
    const p = (k, r, y) => [Math.cos((k / 10) * Math.PI * 2) * r, y, Math.sin((k / 10) * Math.PI * 2) * r];
    const c = i % 2 ? "#ffffff" : "#b9a8ff";
    cup.quad(p(i + 1, 1.25, 1.2), p(i, 1.25, 1.2), p(i, 0.7, 0), p(i + 1, 0.7, 0), c);
    cup.quad(p(i, 1.25, 1.2), p(i + 1, 1.25, 1.2), p(i + 1, 1.05, 1.1), p(i, 1.05, 1.1), "#f4d58a");
    cup.tri([0, 0.8, 0], p(i + 1, 1.05, 1.1), p(i, 1.05, 1.1), "#7a4a58");
  }
  for (let i = 0; i < 5; i++) {
    const p = (k) => [1.15 + Math.sin((k / 5) * Math.PI) * 0.7, 1.05 - (k / 5) * 0.8, 0];
    cup.pole(p(i), p(i + 1), 0.12, "#ffd27a", 0.12, 4);
  }
  const cups = world.instanced(cup.geometry(), cloth, 5);
  const c = new Color();
  for (let i = 0; i < 5; i++) cups.setColorAt(i, c.set(["#ff9ac0", "#9ae8ff", "#ffe39a", "#c8a8ff", "#a8ffb8"][i]));
  part(from, to, [disc, cups]);
  move(from, to, (b) => {
    // the ones by the lake spin away at the drop
    const out = ease(b, beat > 48 ? to - 2 : Math.min(47, to - 2), 1.5);
    const k = (world.calm ? ease(b, beat - 9, 1.6) : pop(b, beat - 9, 1.6)) * (1 - out);
    const step = world.calm ? 0 : b;
    disc.rotation.y = step * 0.5 + out * 9;
    disc.scale.setScalar(k);
    for (let i = 0; i < 5; i++) {
      const a = -step * 0.5 + (i / 5) * Math.PI * 2;
      put(cups, i, at.x + Math.cos(a) * 3.3 * k, -0.3, at.z + Math.sin(a) * 3.3 * k, k, k, k, step * (i % 2 ? 2.2 : -1.7), world.calm ? 0 : thump((b + i) / 2) * 0.08);
    }
    cups.instanceMatrix.needsUpdate = true;
  });
}

// One horse slips off the carousel, gallops along beside the line and leaps into the lake.
function runaway(kit) {
  const { world, borrow, move, centre, cloth, beside, level } = kit;
  const LEAVE = 28, LEAP = 46.5, DOWN = 50.5;
  const home = beside(27, 9.5);
  const way = [];
  for (let b = LEAVE; b <= DOWN + 3; b += 0.5) way.push(centre(b));
  const road = (b, across, out) => {
    const k = Math.min(way.length - 2, Math.max(0, (b - LEAVE) * 2)), i = Math.floor(k), f = k - i;
    out.x = way[i].x + (way[i + 1].x - way[i].x) * f + across * R;
    out.z = way[i].z + (way[i + 1].z - way[i].z) * f - across * R;
    return out;
  };
  let horse = null, gait = null;
  borrow("horse", 20, DOWN + 0.3, 1, (mesh) => {
    horse = mesh;
    gait = rig(mesh.geometry);
    mesh.setColorAt(0, new Color("#ffe39a"));
  }, cloth);
  const p = { x: 0, z: 0 };
  move(20, DOWN + 0.3, (b) => {
    if (!horse) return;
    if (world.calm || b < LEAVE) {
      put(horse, 0, 0, -99, 0, 0);
    } else {
      const out = ease(b, LEAVE, 3);
      // One full gallop stride a beat, its front hooves landing on it
      const stride = b + 0.5, swing = Math.sin((stride - 0.05) * Math.PI * 2);
      const leap = ramp(b, LEAP, DOWN - LEAP);
      road(b + 0.6 + out * 0.6, 5.6 + leap * 3.5, p);
      const x = home.x + (p.x - home.x) * out, z = home.z + (p.z - home.z) * out;
      const y = -0.6 + 0.22 * (1 + Math.cos((stride - 0.86) * Math.PI * 2)) * (1 - leap) + Math.sin(leap * Math.PI) * 5 - leap * leap * 3;
      const tip = leap > 0 ? (leap - 0.4) * 1.6 : swing * 0.1;
      gait(stride, leap);
      put(horse, 0, x, y, z, 1.5, 1.5, 1.5, Math.PI / 4, tip);
    }
    horse.instanceMatrix.needsUpdate = true;
  });
  const dust = [];
  for (let b = LEAVE + 3; b < LEAP; b++) {
    const q = road(b + 1.2, 5.6, {});
    dust.push({ beat: b, x: q.x, y: 0.1, z: q.z, colour: ["#ffd8b0", "#ffb0c8"], speed: 2.5, up: 3, fall: 6, size: 0.22 });
  }
  const end = road(DOWN + 1.2, 9.1, {});
  dust.push({ beat: DOWN, x: end.x, y: -0.3, z: end.z, colour: ["#ffffff", "#aee4ff"], speed: 7, up: 13, fall: 18, size: 0.4 });
  spray(kit, dust, { per: 14, life: 0.9 });
  move(DOWN - 1, DOWN + 1, (b) => { if (b >= DOWN && b < DOWN + 0.1 && level.waterAt(b)) world.water.ring(end.x, end.z, 2); });
}

// A cannon that fires a flier clean over the path, with a trail of stars.
function cannon(kit, beat, across, from, to) {
  const { world, part, move, cloth, beside, line } = kit;
  const at = beside(beat + 7, across), end = beside(beat + 12, -across);
  const gun = new Sculpt();
  gun.pole([0, 0, 0], [0, 3.4, 0], 1, "#8a5ad8", 0.75, 10);
  gun.pole([0, 3.2, 0], [0, 3.7, 0], 0.95, "#ffd27a", 0.95, 10);
  gun.pole([0, 0.9, 0], [0, 1.3, 0], 1.08, "#ffd27a", 1.08, 10);
  const barrel = gun.mesh(cloth, false);
  const stand = new Sculpt();
  for (const z of [-1.25, 1.25]) stand.pole([0, 0.2, z * 0.8], [0, 0.2, z], 1.1, "#ff5f8f", 1.1, 10);
  stand.at({ y: -0.6 }, () => stand.box(3.4, 0.5, 3, "#5a3f7a", "#3d2a58"));
  const cart = stand.mesh(cloth, false);
  const man = new Sculpt();
  man.at({ y: 0 }, () => man.box(0.8, 1.1, 0.5, "#ff5f8f"));
  man.at({ y: 0.95 }, () => man.box(0.6, 0.6, 0.6, "#ffe0c0"));
  for (const x of [-0.75, 0.75]) man.pole([0, 0.35, 0], [x * 1.5, 0.9, 0], 0.16, "#ffd27a", 0.16, 4);
  for (const x of [-0.3, 0.3]) man.pole([x, -0.5, 0], [x * 1.8, -1.4, 0], 0.18, "#63e0ff", 0.18, 4);
  man.tri([-0.4, 0.5, -0.3], [-0.9, -1.2, -0.9], [0.9, -1.2, -0.9], "#b98cff").tri([-0.4, 0.5, -0.3], [0.9, -1.2, -0.9], [0.4, 0.5, -0.3], "#b98cff");
  const flier = man.mesh(cloth, false);
  cart.position.set(at.x, -0.1, at.z);
  barrel.position.set(at.x, 0.2, at.z);
  // the barrel leans over towards where the flier is going
  const ry = Math.atan2(at.z - end.z, end.x - at.x);
  barrel.rotation.order = "YXZ";
  barrel.rotation.y = ry;
  part(from, to, [cart, barrel, flier]);
  const FLY = 3.5, HIGH = 11;
  const rise = { on: from, off: to - 2.5, over: 2, depth: 7 };
  const where = (k, out) => {
    out.x = at.x + (end.x - at.x) * k;
    out.z = at.z + (end.z - at.z) * k;
    out.y = 2.5 * (1 - k) - 1.2 * k + 4 * k * (1 - k) * HIGH;
    return out;
  };
  const p = {};
  move(from, to, (b) => {
    const k = (b - beat) / FLY;
    const kick = b >= beat ? Math.max(0, 1 - (b - beat) * 2) : 0;
    const low = -(1 - risen(b, rise)) * rise.depth;
    cart.position.y = -0.1 + low;
    barrel.position.y = 0.2 + low;
    barrel.rotation.z = -0.7 + (world.calm ? 0 : kick * 0.35);
    barrel.scale.set(1 + kick * 0.35, 1 - kick * 0.2 + ease(b, beat - 1, 1) * (b < beat ? -0.15 : 0), 1 + kick * 0.35);
    flier.visible = !world.calm && k > 0 && k < 1;
    if (!flier.visible) return;
    where(k, p);
    flier.position.set(p.x, p.y, p.z);
    flier.rotation.set(k * 7, Math.PI / 4, k * 3);
  });
  const smoke = [{ beat, x: at.x, y: 3, z: at.z, colour: ["#fff0dc", "#ffd27a", "#ff8a6a"], speed: 6, up: 9, fall: 8, size: 0.6 }];
  for (let i = 1; i < 14; i++) {
    const q = where(i / 14, {});
    smoke.push({ beat: beat + (i / 14) * FLY, ...q, colour: COLOURS, speed: 1.6, up: 1, fall: 5, size: 0.28 });
  }
  const land = where(1, {});
  smoke.push({ beat: beat + FLY, x: land.x, y: -0.3, z: land.z, colour: ["#ffffff", "#aee4ff"], speed: 8, up: 14, fall: 18, size: 0.45 });
  spray(kit, smoke, { per: 16, life: 0.9 });
}

export function fair(kit) {
  doors(kit);
  confetti(kit);
  strongmen(kit, [[12, 8.5], [20, -8.5], [30, 8.5]]);
  strongmen(kit, [[154, 9], [162, -9]]);
  teacups(kit, 19, -12, 2, 44);
  teacups(kit, 37, 13, 18, 56);
  teacups(kit, 158, 16, 122, 184);
  runaway(kit);
  cannon(kit, 49, -12, 36, 62);
  cannon(kit, 208, 13, 196, 226);
  cannon(kit, 241, -13, 230, 258);
}
