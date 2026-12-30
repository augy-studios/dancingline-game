// Buildings and stonework that move in the vertex shader, so they cost nothing each frame and
// always look the same at the same beat.

import { ShaderMaterial } from "../../../vendor/three.min.js";
import { painted, Sculpt } from "../sculpt.js";

// What a piece does on arriving
export const GROW = 1, DROP = 2, TWIN = 3, TWIST = 5, SLIDE = 6;

const HEAD = `
  uniform float uBeat, uCalm;
  attribute vec4 anim; // when, over, kind, amount
  attribute vec3 hub;
  attribute vec2 fx; // slow glide, travelling hop
  attribute vec4 go; // comes up at, from how deep, sinks at, how deep
  vec3 living(vec3 p) {
    float deep = 0.0;
    if (go.y != 0.0) {
      float k = clamp((uBeat - go.x) / 3.0, 0.0, 1.0);
      if (k <= 0.0) return hub;
      deep += go.y * (1.0 - k * k * (3.0 - 2.0 * k));
    }
    if (go.w != 0.0) {
      float k = clamp((uBeat - go.z) / 3.0, 0.0, 1.0);
      if (k >= 1.0) return hub;
      deep += go.w * k * k;
    }
    p.y -= deep;
    if (uCalm > 0.5) return p;
    float kind = anim.z, over = max(anim.y, 0.01), since = uBeat - anim.x;
    float k = clamp(since / over, 0.0, 1.0);
    if (kind > 0.5 && kind < 1.5) {
      if (k <= 0.0) return hub;
      float c = k - 1.0;
      p.y = hub.y - deep + (p.y - hub.y + deep) * (1.0 + 2.7 * c * c * c + 1.7 * c * c);
      p.xz = hub.xz + (p.xz - hub.xz) * min(1.0, 0.5 + k);
    } else if (kind > 1.5 && kind < 2.5) {
      if (k <= 0.0) return hub;
      // Down from above with a small settle, up from below smoothly
      if (anim.w < 0.0) p.y += anim.w * (1.0 - k) * (1.0 - k) * (1.0 - k);
      else p.y += k < 0.7 ? anim.w * (1.0 - k * k / 0.49) : anim.w * 0.06 * sin((k - 0.7) / 0.3 * 3.14159);
    } else if (kind > 2.5 && kind < 3.5) {
      float r = 1.0 - k, down = anim.w * r * r * r;
      p.y -= down;
      if (down < 0.0) p.xz -= vec2(down * 0.5);
    } else if (kind > 4.5) {
      float ramp = over * 0.35;
      float e = smoothstep(0.0, ramp, since) * (1.0 - smoothstep(over - ramp, over, since));
      if (kind < 5.5) {
        float a = anim.w * e * max(0.0, p.y - hub.y), c = cos(a), s = sin(a);
        vec2 q = p.xz - hub.xz;
        p.xz = hub.xz + vec2(q.x * c - q.y * s, q.x * s + q.y * c);
      } else p.xz += hub.xz * anim.w * e;
    }
    // Down and back over eight beats, neighbours a little out of step, never above where it was built
    if (fx.x != 0.0) p.y -= min(abs(fx.x) * 0.35, 1.0) * (0.5 - 0.5 * cos((uBeat / 8.0 + (hub.x - hub.z) * 0.02 + step(fx.x, 0.0) * 0.25) * 6.28318));
    if (fx.y != 0.0) {
      float ph = fract((uBeat - (p.x + p.z) * 0.045) / 4.0) * 4.0;
      if (ph < 0.9) p.y += fx.y * sin(ph / 0.9 * 3.14159);
    }
    return p;
  }
`;

// The painted material with the movement added, and its partner for shadows
export function liveMaterial(haze, o, uniforms = { uBeat: { value: 0 }, uCalm: { value: 0 } }) {
  const mat = haze.add(painted(o));
  const hazed = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\n" + HEAD)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = living(transformed);");
    hazed?.(shader, renderer);
  };
  mat.customProgramCacheKey = () => "skyline-live";
  const depth = new ShaderMaterial({
    uniforms,
    vertexShader: HEAD + "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(living(position), 1.0); }",
    fragmentShader: "#include <packing>\nvoid main() { gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }",
  });
  return { mat, depth, uniforms };
}

// A Sculpt which remembers how each part of it moves
export class Living extends Sculpt {
  constructor() {
    super();
    this.spans = [];
  }

  // `hub` is where it grows from or turns about, or the way it slides.
  // `arrive` and `leave` bring it up from `deep` below and take it down `sink`, three beats each.
  live({ kind = 0, when = 0, over = 1, amt = 0, hub = [0, 0, 0], glide = 0, hop = 0, arrive = 0, deep = 0, leave = 0, sink = 0 }, fn) {
    const from = this.pos.length / 3;
    fn(this);
    this.spans.push({ from, to: this.pos.length / 3, anim: [when, over, kind, amt], hub, fx: [glide, hop], go: [arrive, deep, leave, sink] });
    return this;
  }

  geometry() {
    const geo = super.geometry();
    const n = this.pos.length / 3;
    const anim = new Float32Array(n * 4), hub = new Float32Array(n * 3), fx = new Float32Array(n * 2), done = new Uint8Array(n);
    const go = new Float32Array(n * 4);
    // Coming and going reaches the pieces inside, unless they have their own
    for (const s of this.spans) {
      if (!s.go[1] && !s.go[3]) continue;
      for (let i = s.from; i < s.to; i++) if (!go[i * 4 + 1] && !go[i * 4 + 3]) go.set(s.go, i * 4);
    }
    // Inner spans were recorded first, and win
    for (const s of this.spans) {
      for (let i = s.from; i < s.to; i++) {
        if (done[i]) continue;
        done[i] = 1;
        anim.set(s.anim, i * 4);
        hub.set(s.hub, i * 3);
        fx.set(s.fx, i * 2);
      }
    }
    for (const [name, data, size] of [["anim", anim, 4], ["hub", hub, 3], ["fx", fx, 2], ["go", go, 4]]) {
      geo.setAttribute(name, new geo.attributes.position.constructor(data, size));
    }
    geo.computeBoundingSphere();
    geo.boundingSphere.radius += 16;
    return geo;
  }
}
