// What bursts and flies all the way through: dust, splashes, confetti, fireworks and the last show.

import { clamp01, R } from "./kit.js";

const PARTY = ["#ff5a5f", "#ffd23f", "#3ec6c0", "#ffffff", "#8e6cf0", "#ff9a3c"];

export function show(kit) {
  const { level, pick, beside, spot, height, shower, basic, tiles } = kit;
  const END = level.beats + 30;

  // Where each jump comes down
  const landings = [];
  let beat = 0;
  for (const seg of level.def.track) {
    if (seg.jump) landings.push({ at: beat + seg.jump[0] + seg.jump[1] });
    beat += seg.b;
  }
  // And where each piece of path arrives
  const arrivals = (from, to, late) => tiles(from, to).flatMap((t) => {
    const r = level.def.rise?.find((q) => t.beat >= q.from && t.beat < q.to);
    return r ? [{ at: t.beat - r.ahead + r.over * late, x: (t.x0 + t.x1) / 2, z: (t.z0 + t.z1) / 2, y: t.top, w: t.x1 - t.x0, d: t.z1 - t.z0 }] : [];
  });
  for (const l of landings) Object.assign(l, spot(l.at), { y: height(l.at) });

  const lump = (s) => s.rock(() => 0.25, 1, 1, 1, "#ffffff", { detail: 0 });
  const chip = (s) => s.tri([-0.5, 0, -0.3], [0.5, 0, -0.3], [0, 0, 0.5], "#ffffff").tri([0, 0, 0.5], [0.5, 0, -0.3], [-0.5, 0, -0.3], "#ffffff");

  // Rings of dust: after every jump, and under path that drops from the sky. Pink over the pink clouds.
  const ring = (ev, j, t, o) => {
    const u = t / 1.8, a = (j / 14) * 6.283 + ev.at;
    const out = 1 + (1 - (1 - u) ** 3) * (ev.wide ?? 3.4);
    o.x = ev.x + Math.cos(a) * out;
    o.z = ev.z + Math.sin(a) * out;
    o.y = ev.y + 0.1 + u * (0.6 + (j % 3) * 0.35);
    o.sx = o.sy = o.sz = (1 - u) * (0.75 + (j % 4) * 0.12);
    o.ry = a;
  };
  shower(-8, END, { events: [...landings, ...arrivals(40, 88, 0.85).map((e) => ({ ...e, wide: 2.6 }))], n: 14, life: 1.8, live: 5, draw: lump, put: ring, colour: (ev) => (ev.at > 261 && ev.at < 428 ? "#ffc4c0" : "#ffffff"), mat: basic({ color: "#fff1da", transparent: true, opacity: 0.8, depthWrite: false }) });

  // Water thrown up as the piers surface
  shower(-8, 40, {
    events: arrivals(8, 31, 0.3), n: 26, life: 3, live: 4, draw: lump, mat: basic({ color: "#eefcff" }),
    put(ev, j, t, o) {
      const side = j % 4, u = ((j * 0.618) % 1) - 0.5;
      const edge = side < 2 ? [u * ev.w, (side ? 1 : -1) * ev.d / 2] : [(side === 2 ? 1 : -1) * ev.w / 2, u * ev.d];
      const out = 1 + t * 0.35, up = 4 + (j % 5) * 0.8;
      o.x = ev.x + edge[0] * out;
      o.z = ev.z + edge[1] * out;
      o.y = -1.5 + up * t * 0.6 - t * t * 0.9;
      o.sx = o.sz = 0.34 * clamp01(1 - t / 3);
      o.sy = o.sx * 2.2;
    },
  });

  // Puffs where the path comes up out of the cloud
  shower(270, 362, {
    events: arrivals(289, 350, 0.45), n: 12, life: 3.5, live: 5, draw: lump, mat: basic({ color: "#ffbdb0" }),
    put(ev, j, t, o) {
      const u = t / 3.5, a = (j / 12) * 6.283 + ev.at, out = 1.8 + u * 4;
      o.x = ev.x + Math.cos(a) * out;
      o.z = ev.z + Math.sin(a) * out;
      o.y = 14.5 + Math.sin(u * 3.14) * (1.5 + (j % 3));
      o.sx = o.sy = o.sz = (1 - u) * 2.2 * clamp01(t * 2);
    },
  });

  // Where the notes run thickest, light skips off both sides of every corner
  const spray = basic({ color: "#ffffff", fog: false });
  for (const [from, to, tones] of [[-32, 32, ["#ffe27a", "#8ff4ff"]], [208, 222, ["#ffd23f", "#ff6a5a"]], [432, 480, ["#ffe27a", "#ffffff"]]]) {
    shower(from - 1, to + 2, {
      events: level.turns.filter((t) => t.beat >= from && t.beat <= to).map((t, i) => ({ at: t.beat, x: t.x, y: t.y, z: t.z, i })),
      n: 10, life: 1.2, live: 6, draw: lump, mat: spray,
      colour: (ev) => tones[ev.i % 2],
      put(ev, j, t, o) {
        const u = t / 1.2, a = (j / 10) * 6.283 + ev.i;
        const out = 1.9 + u * 2;
        o.x = ev.x + Math.cos(a) * out;
        o.z = ev.z + Math.sin(a) * out;
        o.y = ev.y - 0.2 + Math.sin(u * Math.PI) * (0.9 + (j % 3) * 0.4);
        o.sx = o.sy = o.sz = Math.sin(Math.min(1, u * 4) * 1.5708) * (1 - u) * 0.75;
        o.ry = a;
      },
    });
  }

  // Confetti cannons on the big hits, either side of the way ahead
  const cannons = [];
  for (const at of [0, 32, 48, 64, 96, 128, 144, 192, 208, 224, 256]) {
    for (const side of [-1, 1]) {
      const p = beside(at + 4, side * 5.5, 0);
      cannons.push({ at, x: p.x, z: p.z, y: height(at + 5) - 1, lean: side });
    }
  }
  shower(-8, 270, {
    events: cannons, n: 44, life: 9, live: 6, draw: chip,
    colour: (ev, j) => PARTY[j % PARTY.length],
    put(ev, j, t, o) {
      const a = j * 2.4, spread = 0.3 + (j % 7) * 0.22;
      const slow = 1 - Math.exp(-t * 0.8);
      o.x = ev.x + (Math.cos(a) * spread * 3.5 + ev.lean * R * 3) * slow;
      o.z = ev.z + (Math.sin(a) * spread * 3.5 - ev.lean * R * 3) * slow;
      o.y = ev.y + (7.5 + (j % 5) * 1.5) * slow - Math.max(0, t - 1.5) ** 1.5 * 0.45;
      o.rx = t * (2 + (j % 3)) + j;
      o.ry = a;
      o.rz = t * 1.7 + j;
      o.sx = o.sy = o.sz = 0.66 * clamp01((9 - t) / 2);
    },
  });

  // Fireworks over the cloud: one every other beat, three at once as each phrase turns
  const rockets = [];
  // They die away as the drop goes by; nothing here looks like an end
  for (let at = 288, n = 0; at < 346; at += 2, n++) {
    const big = at % 16 === 0;
    for (let k = 0; k < (big ? 3 : 1); k++) {
      const side = (n + k) % 2 ? 1 : -1, ahead = pick(30, 52);
      const b = Math.min(level.beats, at + 6);
      const p = beside(b, side * pick(6 + k * 8, 20 + k * 8), ahead - 22 + k * 3);
      rockets.push({ at: at - 1, x: p.x, z: p.z, y: height(b) + pick(5, 13), colour: PARTY[(n + k * 2) % PARTY.length], size: big ? 1.35 : 1 });
    }
  }
  const spark = (s) => s.rock(() => 0, 0.5, 0.5, 1.5, "#ffffff", { detail: 0 });
  const glow = basic({ color: "#ffffff", fog: false });
  shower(283, 356, {
    events: rockets, n: 48, life: 6, live: 8, draw: spark, mat: glow,
    colour: (ev, j) => (j % 6 ? ev.colour : "#fff6d8"),
    put(ev, j, t, o) {
      if (t < 1) {
        // Going up
        const u = t - j * 0.012;
        o.x = ev.x;
        o.z = ev.z;
        o.y = ev.y - 14 * (1 - u) ** 2;
        o.rx = 1.5708;
        o.sx = o.sy = 0.45;
        o.sz = j < 14 ? 0.6 : 0;
        return;
      }
      const u = t - 1, slow = (1 - Math.exp(-u * 1.3)) * 7 * ev.size;
      // Spread evenly over a ball
      const h = 1 - (2 * (j + 0.5)) / 48, r = Math.sqrt(1 - h * h), a = j * 2.39996;
      const k = j % 6 ? 1 : 0.55;
      o.x = ev.x + Math.cos(a) * r * slow * k;
      o.z = ev.z + Math.sin(a) * r * slow * k;
      o.y = ev.y + h * slow * k - u * u * 0.16;
      o.ry = 1.5708 - a;
      o.rx = -Math.asin(h);
      o.sx = o.sy = o.sz = ev.size * clamp01((5 - u) / 3);
    },
  });

  // The end: the pyramid glows, with slow rings of light going out from it
  const { x, y, z } = level.pyramid;
  const last = level.beats;
  const CALM = ["#fff0b8", "#cfe0ff", "#ffd47a", "#ffffff"];
  shower(last - 12, END, {
    events: [last - 6, last - 2, last + 2, last + 6].map((at, i) => ({ at, i })),
    n: 64, life: 12, live: 4, draw: spark, mat: glow,
    colour: (ev, j) => CALM[(ev.i + (j >> 4)) % CALM.length],
    put(ev, j, t, o) {
      const a = (j / 64) * 6.283 + ev.i * 0.3 + t * 0.03, out = 4 + (1 - Math.exp(-t * 0.25)) * 18;
      o.x = x + 13 + Math.cos(a) * out;
      o.z = z + 13 + Math.sin(a) * out;
      o.y = y + 5 + (ev.i % 3) * 3 + t * 0.35;
      o.ry = -a;
      o.sx = o.sy = o.sz = clamp01((12 - t) / 5) * clamp01(t) * 0.55;
    },
  });
  const beam = (s) => {
    for (let i = 0; i < 6; i++) {
      const p = (k, r, h) => [Math.cos((k / 6) * 6.283) * r, h, Math.sin((k / 6) * 6.283) * r];
      s.quad(p(i + 1, 0.25, 0), p(i, 0.25, 0), p(i, 1.3, 48), p(i + 1, 1.3, 48), "#8a80a8", "#100a20");
    }
  };
  const light = basic({ vertexColors: true, transparent: true, opacity: 0.45, depthWrite: false, blending: 2, fog: false });
  shower(last - 20, END, {
    events: [[30, -2], [-2, 30], [31, 13], [13, 31], [31, 31]].map(([a, c], i) => ({ at: last - 9 + i * 1.5, x: x + a, z: z + c, i, life: 99 })),
    n: 1, life: 99, live: 5, draw: beam, mat: light,
    put(ev, j, t, o) {
      o.x = ev.x;
      o.z = ev.z;
      o.y = y - 1;
      o.sy = clamp01(t / 6);
      o.rx = Math.sin(t * 0.2 + ev.i) * 0.14;
      o.rz = Math.sin(t * 0.15 + ev.i * 2) * 0.14;
    },
  });
}
