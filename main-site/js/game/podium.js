// The prize giving after The Racing: a cup on a podium, a crowd taking pictures, and confetti.
// It stands high above the level, so nothing else is in view.

import { BoxGeometry, CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry } from "../../vendor/three.min.js";
import { trophy } from "./circuit.js";
import { mulberry32 } from "./level.js";
import { painted, Sculpt, shade } from "./sculpt.js";

const UP = 900;
const ADD = 2; // three.js AdditiveBlending
const BITS = 90, FLASHES = 9;
const PAPER = ["#2fe08a", "#36c6e8", "#7a5cf0", "#e84a5c", "#e8c23a", "#3aa0f0", "#5af05a", "#c83ae0"];

function starTexture() {
  const el = document.createElement("canvas");
  el.width = el.height = 128;
  const g = el.getContext("2d");
  const fill = g.createRadialGradient(64, 64, 0, 64, 64, 30);
  fill.addColorStop(0, "#ffffff");
  fill.addColorStop(0.35, "#ffffffd0");
  fill.addColorStop(1, "#ffffff00");
  g.fillStyle = fill;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = "#ffffff";
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2, r = i % 2 ? 34 : 62;
    g.beginPath();
    g.moveTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    g.lineTo(64 + Math.cos(a + 1.57) * 4, 64 + Math.sin(a + 1.57) * 4);
    g.lineTo(64 + Math.cos(a - 1.57) * 4, 64 + Math.sin(a - 1.57) * 4);
    g.fill();
  }
  return new CanvasTexture(el);
}

export function buildPodium(world) {
  const rand = mulberry32(258), pick = (a, b) => a + rand() * (b - a);
  const group = new Group();
  group.position.y = UP;
  group.visible = false;
  const s = new Sculpt();
  // Floor, back wall, podium and rope
  s.quad([-90, 0, 24], [90, 0, 24], [90, 0, -14], [-90, 0, -14], "#c4141a", "#8f3a40");
  s.quad([-120, 0, -14], [120, 0, -14], [120, 70, -14], [-120, 70, -14], "#8aa5af", "#7f929b");
  const round = (x, r, tall, colour) => {
    s.pole([x, 0, -5], [x, tall, -5], r, shade(colour, 0.8), r, 28);
    s.pole([x, tall, -5], [x, tall + 0.35, -5], r + 0.25, colour, r + 0.25, 28);
  };
  round(-6.8, 2.7, 0.7, "#9fd3dc");
  round(6.8, 2.7, 0.7, "#9fd3dc");
  round(0, 5, 1.5, "#a8dbe4");
  s.at({ x: 1.6, y: 1.85, z: -5 }, () => {
    s.box(1.3, 0.8, 1.3, "#2c5a6c");
    s.at({ y: 0.8, s: 1.9 }, () => trophy(s));
  });
  for (const [x, y, c] of [[-1.2, 1.85, "#9a7a4a"], [-6.8, 1.05, "#4f8a6c"], [6.8, 1.05, "#7a4ad0"]]) s.at({ x, y, z: -4.6 }, () => s.box(0.9, 0.8, 0.9, c));
  const posts = [[-9.4, 2.6], [-3.6, 1.4], [3.6, 1.4], [9.4, 2.6]];
  posts.forEach(([x, z], i) => {
    s.pole([x, 0, z], [x, 1.5, z], 0.16, "#22282c", 0.12, 6);
    const next = posts[i + 1];
    if (!next) return;
    let last = [x, 1.35, z];
    for (let k = 1; k <= 8; k++) {
      const t = k / 8, p = [x + (next[0] - x) * t, 1.35 - Math.sin(t * Math.PI) * 0.5, z + (next[1] - z) * t];
      s.pole(last, p, 0.09, "#4c6a3a", 0.09, 4);
      last = p;
    }
  });
  const crowd = [];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * (2.7 + row * 0.12), z = 4.2 + row * 2.9 - Math.abs(i - 3) * 0.12;
      s.at({ x, z, ry: -x * 0.035 + pick(-0.05, 0.05) }, () => s.box(1.7, 1.8, 1.6, "#cfe0e2", "#b3c6c9", "#8fa3a7"));
      crowd.push([x, 1.9, z]);
    }
  }
  const mat = painted({ side: 2, fog: false });
  const set = s.mesh(mat, false);
  set.frustumCulled = false;
  group.add(set);

  const star = starTexture(), square = new PlaneGeometry(1, 1);
  const flashes = Array.from({ length: FLASHES }, (_, i) => {
    const mesh = new Mesh(square, new MeshBasicMaterial({ map: star, transparent: true, depthTest: false, depthWrite: false, fog: false, blending: ADD, color: i % 3 ? "#ffffff" : "#ffb0b4" }));
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, every: pick(1.1, 2.3), from: pick(0, 1.4), seen: -1 };
  });
  const paper = world.instanced(new BoxGeometry(0.56, 0.34, 0.03), new MeshBasicMaterial({ fog: false }), BITS);
  const bits = Array.from({ length: BITS }, (_, i) => {
    paper.setColorAt(i, new Color(PAPER[i % PAPER.length]));
    const a = rand() * 6.283;
    return { vx: Math.cos(a) * pick(0.6, 4), vz: Math.sin(a) * pick(0.4, 2), up: pick(9, 17), slow: pick(1, 1.9), spin: pick(2, 6), at: rand() * 6 };
  });
  paper.frustumCulled = false;
  group.add(paper);

  const EVERY = 5.2;
  return {
    group,
    // `t`: seconds since it started. Looks at the podium itself.
    show(t, camera, calm) {
      group.visible = t >= 0;
      if (t < 0) return false;
      camera.position.set(0, UP + 9, 20);
      camera.up.set(0, 1, 0);
      camera.lookAt(0, UP + 9 - Math.tan(0.09) * 20, 0);
      const k = calm ? 2 : t % EVERY;
      bits.forEach((b, i) => {
        // Shot up, then it flutters down
        const rise = Math.min(k, 0.55) / 0.55, y = 2.5 + b.up * (1 - (1 - rise) ** 2) - Math.max(0, k - 0.55) ** 1.25 * b.slow * 1.9;
        const x = b.vx * (1 - Math.exp(-k * 1.6)) * 1.7 + Math.sin(k * 2 + b.at) * 0.4;
        const z = -5 + b.vz * (1 - Math.exp(-k * 1.6)) * 1.7, s = y > 0.2 ? 1 : 0.0001;
        world.place(paper, i, x, y, z, s, s * Math.max(0.15, Math.abs(Math.cos(k * b.spin + b.at))), s, k * b.spin * 0.6 + b.at);
      });
      paper.instanceMatrix.needsUpdate = true;
      flashes.forEach((f, i) => {
        const at = t - f.from, n = Math.floor(at / f.every), age = at - n * f.every;
        f.mesh.visible = !calm && at >= 0 && age < 0.22;
        if (!f.mesh.visible) return;
        if (n !== f.seen) {
          f.seen = n;
          const [x, y, z] = crowd[(n * 7 + i * 5) % crowd.length];
          f.mesh.position.set(x, y, z + 0.9);
          f.size = 2.4 + ((n * 13 + i * 7) % 5) * 0.7;
        }
        f.mesh.quaternion.copy(camera.quaternion);
        f.mesh.scale.setScalar(f.size * (age < 0.05 ? age / 0.05 : 1));
        f.mesh.material.opacity = 1 - Math.max(0, age - 0.08) / 0.14;
      });
      return true;
    },
    dispose() {
      star.dispose();
      mat.dispose();
      paper.material.dispose();
      flashes.forEach((f) => f.mesh.material.dispose());
    },
  };
}
