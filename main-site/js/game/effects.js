// Short light effects: pickup shimmer, landing puffs and turn flashes.
// Timings were measured from the official game.

import { Mesh, MeshBasicMaterial, PlaneGeometry } from "../../vendor/three.min.js";
import { BOX_FILL, boxTexture, flashTexture, glowTexture } from "./decals.js";

const GLOWS = 40;
const FLASHES = 6;
const FLASH_LIFE = 0.5;
const BOX_LIFE = 0.42;
const CROWN_FLIGHT = 0.45;

const ease = (k) => 1 - (1 - k) * (1 - k);

export class Effects {
  constructor(scene) {
    this.calm = false;
    const pool = (n, map, geo) => Array.from({ length: n }, () => {
      const mesh = new Mesh(geo, new MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false }));
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { mesh, live: null };
    });
    this.glows = pool(GLOWS, glowTexture(), new PlaneGeometry(2, 2));
    this.flashes = pool(FLASHES, flashTexture(), new PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
    this.frames = pool(FLASHES, boxTexture(), new PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
    this.nextGlow = 0;
    this.nextFlash = 0;
  }

  clear() {
    for (const g of [...this.glows, ...this.flashes, ...this.frames]) {
      g.live = null;
      g.mesh.visible = false;
    }
  }

  // Grows from `from` to `to`, holds, then fades. `move` is a speed or a place to fly to.
  glow(x, y, z, o) {
    const g = this.glows[this.nextGlow++ % GLOWS];
    g.live = { x, y, z, age: 0, from: 0.2, to: 1, grow: 0.3, life: 0.5, delay: 0, vx: 0, vy: 0, vz: 0, ...o };
  }

  gem(x, y, z) {
    if (this.calm) return this.glow(x, y, z, { from: 0.9, to: 1, life: 0.3 });
    this.glow(x, y, z, { from: 0.35, to: 1.75, grow: 0.33, life: 0.48 });
    this.glow(x, y, z, { from: 0.1, to: 0.32, grow: 0.4, life: 0.95, vx: 1.1, vy: 0.5, vz: -0.9 });
  }

  // The light swells, then flies to the crown drawn beside the path.
  crown(x, y, z, target) {
    if (this.calm) return this.glow(x, y, z, { from: 1.2, to: 1.3, life: 0.4 });
    this.glow(x, y, z, { from: 0.4, to: 1.8, grow: 0.2, life: 0.4 });
    this.glow(x, y, z, { from: 0.7, to: 2.2, grow: CROWN_FLIGHT, life: 0.62, target });
  }

  puff(x, y, z) {
    if (this.calm) return;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 6.28 + Math.random() * 0.4;
      const v = 2.6 + Math.random() * 3;
      const size = 0.35 + Math.random() * 0.5;
      this.glow(x + Math.cos(a) * 0.5, y + 0.3, z + Math.sin(a) * 0.5, {
        from: size, to: size * 0.35, grow: 0.7, life: 0.5 + Math.random() * 0.35,
        vx: Math.cos(a) * v, vy: 0.8 * Math.random(), vz: Math.sin(a) * v, drag: 4,
      });
    }
  }

  // A burst of white spray, thrown up and out
  splash(x, y, z) {
    if (this.calm) return this.glow(x, y, z, { from: 0.8, to: 1.6, life: 0.5 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.28 + Math.random() * 0.3;
      const v = 1.6 + Math.random() * 2.4;
      const size = 0.3 + Math.random() * 0.45;
      this.glow(x, y + 0.1, z, {
        from: size * 0.5, to: size, grow: 0.25, life: 0.55 + Math.random() * 0.35, fall: 14,
        vx: Math.cos(a) * v, vy: 3.5 + Math.random() * 3.5, vz: Math.sin(a) * v,
      });
    }
    this.glow(x, y + 0.4, z, { from: 0.6, to: 2.2, grow: 0.25, life: 0.45 });
  }

  // A used guidance box: it fills with light while its outline pinches in, then springs open and fades.
  box(x, y, z, colour, half) {
    const i = this.nextFlash++ % FLASHES;
    for (const f of [this.flashes[i], this.frames[i]]) {
      f.live = { age: 0, half };
      f.mesh.position.set(x, y + 0.055, z);
    }
    this.frames[i].mesh.material.color.copy(colour);
  }

  update(dt, camera) {
    for (const g of this.glows) {
      const s = g.live;
      if (!s) continue;
      s.age += dt;
      if (s.age >= s.life) {
        g.live = null;
        g.mesh.visible = false;
        continue;
      }
      const drag = s.drag ? Math.exp(-s.drag * dt) : 1;
      s.vx *= drag;
      s.vz *= drag;
      if (s.fall) s.vy -= s.fall * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const k = ease(Math.min(1, s.age / s.grow));
      let { x, y, z } = s;
      if (s.target) {
        const f = Math.min(1, s.age / CROWN_FLIGHT) ** 1.6;
        x += (s.target.x - x) * f;
        y += (s.target.y - y) * f;
        z += (s.target.z - z) * f;
      }
      const left = 1 - s.age / s.life;
      g.mesh.visible = true;
      g.mesh.position.set(x, y, z);
      g.mesh.quaternion.copy(camera.quaternion);
      g.mesh.scale.setScalar(s.from + (s.to - s.from) * k);
      g.mesh.material.opacity = Math.min(1, left * 3);
    }
    for (const f of this.flashes) {
      if (!f.live) continue;
      f.live.age += dt;
      const k = f.live.age / FLASH_LIFE;
      f.mesh.visible = k < 1;
      if (k >= 1) { f.live = null; continue; }
      f.mesh.scale.setScalar(f.live.half * (this.calm ? 1 : 0.5 + 1.9 * ease(k)));
      f.mesh.material.opacity = 0.95 * (1 - k) ** 1.5;
    }
    for (const f of this.frames) {
      if (!f.live) continue;
      f.live.age += dt;
      const k = f.live.age / BOX_LIFE;
      f.mesh.visible = k < 1;
      if (k >= 1) { f.live = null; continue; }
      const size = k < 0.25 ? 1 - 0.25 * ease(k / 0.25) : 0.75 + 1.15 * ease((k - 0.25) / 0.75);
      f.mesh.scale.setScalar((f.live.half / BOX_FILL) * (this.calm ? 1 : size));
      f.mesh.material.opacity = k < 0.25 ? 1 : 1 - (k - 0.25) / 0.75;
    }
  }
}

// How far the crown beside the path has filled in, `t` seconds after its pickup.
// `wash` whitens the outline, `fill` brings the colour, `settle` turns it to gold.
export function crownFill(t) {
  const part = (from, to) => Math.max(0, Math.min(1, (t - from) / (to - from)));
  return { wash: part(0.42, 0.6), fill: part(0.62, 0.9), settle: part(0.9, 1.15) };
}
