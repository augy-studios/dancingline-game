// The ready-made effects an air tap can set off: sparks, a ring and a flash of colour.
// Each is drawn from the beat alone, so replays and jumps in time look right.

import { BoxGeometry, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from "../../vendor/three.min.js";

const LIFE = { sparks: 0.8, ring: 0.6, flash: 0.45 }; // seconds
const COLOUR = { sparks: "#ffd23a", ring: "#ffffff", flash: "#ffe58a" };
const BITS = { sparks: 28, ring: 40 };

const m4 = new Matrix4(), quat = new Quaternion(), pos = new Vector3(), scl = new Vector3();
const UP = new Vector3(0, 1, 0);

export class AirFx {
  constructor(world) {
    this.world = world;
    const look = (kind) => new MeshBasicMaterial({ color: COLOUR[kind], transparent: true, depthWrite: false, fog: false });
    for (const kind of ["sparks", "ring"]) {
      const mesh = (this[kind] = world.instanced(new BoxGeometry(1, 1, 1), look(kind), BITS[kind]));
      mesh.frustumCulled = false;
      mesh.visible = false;
      world.scene.add(mesh);
    }
    this.flash = new Mesh(new PlaneGeometry(9, 9), look("flash"));
    this.flash.material.depthTest = false;
    this.flash.renderOrder = 103;
    this.flash.frustumCulled = false;
    this.flash.visible = false;
    world.scene.add(this.flash);
  }

  // The latest tap still showing this effect, and how far through it is
  latest(kind, beat) {
    const { level, air } = this.world;
    let found = null;
    for (const t of level.airTaps) {
      const late = air.get(t.id);
      if (late === null || late === undefined || !t.fx.includes(kind)) continue;
      const k = ((beat - t.beat - late) * level.spb) / LIFE[kind];
      if (k > 0 && k < 1) found = { t, k };
    }
    return found;
  }

  put(mesh, i, x, y, z, size, turn) {
    mesh.setMatrixAt(i, m4.compose(pos.set(x, y, z), quat.setFromAxisAngle(UP, turn), scl.setScalar(size)));
  }

  update(beat) {
    const { calm, camera } = this.world;
    for (const kind of ["sparks", "ring"]) {
      const on = !(calm && kind === "sparks") && this.latest(kind, beat);
      const mesh = this[kind];
      mesh.visible = Boolean(on);
      if (!on) continue;
      const { t, k } = on, out = 1 - (1 - k) * (1 - k), y = t.y + 0.4 * t.up;
      for (let i = 0; i < BITS[kind]; i++) {
        const a = (i / BITS[kind]) * Math.PI * 2;
        if (kind === "ring") {
          const r = calm ? 2.2 : 0.7 + out * 4;
          this.put(mesh, i, t.x + Math.cos(a) * r, y, t.z + Math.sin(a) * r, 0.32 * (1 - k * 0.6), -a);
        } else {
          // Three heights of spray, each a little slower than the last
          const tier = i % 3, r = out * (3.6 - tier * 0.8);
          const rise = (1.5 + tier * 1.8) * k - 4 * k * k;
          this.put(mesh, i, t.x + Math.cos(a) * r, y + rise * t.up, t.z + Math.sin(a) * r, 0.34 * (1 - k), a + k * 5);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.material.opacity = Math.min(1, (1 - k) * 2);
    }
    const flash = !calm && this.latest("flash", beat);
    this.flash.visible = Boolean(flash);
    if (!flash) return;
    this.flash.material.opacity = 0.5 * (1 - flash.k) ** 2;
    this.flash.position.copy(camera.position);
    this.flash.quaternion.copy(camera.quaternion);
    this.flash.translateZ(-camera.near * 1.01);
    this.flash.scale.setScalar(camera.near);
  }
}
