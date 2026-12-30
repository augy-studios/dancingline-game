// Over it all: the glow along the horizon, the setting sun, then stars and a moon.

import {
  CanvasTexture, Color, CylinderGeometry, Mesh, MeshBasicMaterial, OctahedronGeometry, PlaneGeometry, SRGBColorSpace,
} from "../../../vendor/three.min.js";
import { clamp01, COLOURS, put, smooth } from "./kit.js";
import { thump } from "./anim.js";

// [beat, colour of the glow along the horizon]
const BAND = [[-16, "#ffe6a8"], [0, "#ffc06a"], [20, "#ff8a7a"], [50, "#a86ac8"], [80, "#5c48a8"], [115, "#3a2a70"], [145, "#38408c"], [208, "#3a2a74"]];

function gradient(stops) {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 128;
  const g = c.getContext("2d");
  const fill = g.createLinearGradient(0, 128, 0, 0);
  for (const [at, a] of stops) fill.addColorStop(at, `rgba(255,255,255,${a})`);
  g.fillStyle = fill;
  g.fillRect(0, 0, 4, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const disc = (soft) => {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const fill = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fill.addColorStop(0, "rgba(255,255,255,1)");
  fill.addColorStop(soft, "rgba(255,255,255,1)");
  fill.addColorStop(soft + 0.04, "rgba(255,255,255,0.4)");
  fill.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = fill;
  g.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
};

export function sky(kit) {
  const { world, own, move, part, rand, pick, level } = kit;
  const flat = (o) => own(new MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, ...o }));

  const bandMat = flat({ map: gradient([[0, 1], [0.3, 0.85], [0.6, 0.3], [1, 0]]), side: 1 });
  const band = new Mesh(new CylinderGeometry(140, 140, 34, 32, 1, true), bandMat);
  band.renderOrder = -2;
  const sunMat = flat({ map: disc(0.34), color: "#ffe2a0" });
  const sun = new Mesh(new PlaneGeometry(30, 30), sunMat);
  const moonMat = flat({ map: disc(0.42), color: "#eef0ff" });
  const moon = new Mesh(new PlaneGeometry(13, 13), moonMat);
  sun.renderOrder = moon.renderOrder = -1;
  sun.userData.beam = { colour: [1, 0.8, 0.5] };
  moon.userData.beam = { colour: [0.6, 0.68, 1], strength: 0.6 };
  const STARS = 220;
  const starMat = flat({ color: "#ffffff" });
  const stars = world.instanced(new OctahedronGeometry(1), starMat, STARS);
  for (let i = 0; i < STARS; i++) {
    // A dome ahead, low enough to be in view.
    const a = pick(-1.5, 1.5) + Math.PI / 4, up = pick(1, 45);
    put(stars, i, Math.sin(a) * 130, up, Math.cos(a) * 130, pick(0.16, 0.42) * (rand() > 0.93 ? 2 : 1));
  }
  part(-99, level.beats + 99, [band, sun, moon, stars]);

  const c = new Color(), d = new Color();
  move(-99, level.beats + 99, (beat) => {
    const f = world.focus;
    const i = Math.max(0, BAND.findLastIndex(([at]) => at <= beat));
    const [at, colour] = BAND[i], [next, other] = BAND[i + 1] ?? BAND[i];
    bandMat.color.copy(c.set(colour)).lerp(d.set(other), next > at ? clamp01((beat - at) / (next - at)) : 0);
    // the glow swells with each beat, and turns to a new colour every bar once the show is on
    if (!world.calm && beat > 48) {
      if (beat > 208) bandMat.color.lerp(d.set(COLOURS[Math.floor(beat / 4) % 5]), 0.28 * Math.sin((Math.PI * (beat % 4)) / 4));
      bandMat.color.multiplyScalar(1 + thump(beat) * 0.2);
    }
    band.position.set(f.x, f.y + 6, f.z);
    // The sun goes down ahead and to the left over the first bars.
    const down = smooth(clamp01(beat / 56));
    sun.position.set(f.x + 62 + down * 4, f.y + 9 - down * 15 + Math.max(0, -beat) * 0.35, f.z + 100);
    sun.lookAt(world.camera.position);
    sunMat.color.set("#ffe2a0").lerp(d.set("#ff5f6a"), down);
    sun.visible = beat < 58;
    // the moon comes up slowly
    const moonrise = smooth(clamp01((beat - 112) / 10));
    moon.visible = beat > 112;
    moonMat.opacity = moonrise;
    moon.position.set(f.x + 112, f.y + 3 + moonrise * 14, f.z + 62);
    moon.lookAt(world.camera.position);
    stars.position.set(f.x, f.y - 6, f.z);
    starMat.opacity = clamp01((beat - 40) / 70);
    stars.visible = beat > 40;
  });
}
