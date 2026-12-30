// The finish Ultra graphics adds over the drawn scene: bloom, shade in corners, sunbeams and a light grade.
// The scene is drawn into a target which holds the same colours the canvas would, so with every
// effect off the picture is the same as drawing straight to the screen.

import {
  BufferGeometry, DepthTexture, Float32BufferAttribute, HalfFloatType, Mesh, OrthographicCamera,
  ShaderMaterial, SRGBColorSpace, Vector3, WebGLRenderTarget,
} from "../../vendor/three.min.js";

const STRENGTH = { bloom: 0.55, shade: 0.42, beams: 0.45 };
const BEAMS = 2; // lights that cast rays at once
// What is given up, one at a time, on a device that can't keep up
const STEPS = ["", "wide shadows", "shade", "beams", "bloom", "all"];
const WINDOW = 3; // seconds of play measured before judging
const SLOW = 1 / 45; // a frame slower than this on average is too slow

let step = 0; // kept from one level to the next

const VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const COMMON = `
  varying vec2 vUv;
  float peak(vec3 c) { return max(c.r, max(c.g, c.b)); }
  float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
`;

// Half the size, four smooth taps
const DOWN = `
  uniform sampler2D source;
  uniform vec2 texel;
  void main() {
    vec3 c = texture2D(source, vUv + texel * vec2(-1.0, -1.0)).rgb + texture2D(source, vUv + texel * vec2(1.0, -1.0)).rgb
      + texture2D(source, vUv + texel * vec2(-1.0, 1.0)).rgb + texture2D(source, vUv + texel).rgb;
    gl_FragColor = vec4(min(c * 0.25, vec3(1.5)), 1.0);
  }
`;

// What glows: bright, and brighter than what is around it, so a pale sky never does.
const BRIGHT = `
  uniform sampler2D source, around;
  void main() {
    vec3 c = min(texture2D(source, vUv).rgb, vec3(1.3));
    float light = mix(luma(c), peak(c), 0.55);
    float stands = light - luma(min(texture2D(around, vUv).rgb, vec3(1.0)));
    gl_FragColor = vec4(c * smoothstep(0.74, 0.98, light) * smoothstep(0.12, 0.45, stands), 1.0);
  }
`;

const BLUR = `
  uniform sampler2D source;
  uniform vec2 texel;
  void main() {
    vec3 c = texture2D(source, vUv).rgb * 4.0;
    c += (texture2D(source, vUv + vec2(texel.x, 0.0)).rgb + texture2D(source, vUv - vec2(texel.x, 0.0)).rgb
      + texture2D(source, vUv + vec2(0.0, texel.y)).rgb + texture2D(source, vUv - vec2(0.0, texel.y)).rgb) * 2.0;
    c += texture2D(source, vUv + texel).rgb + texture2D(source, vUv - texel).rgb
      + texture2D(source, vUv + vec2(texel.x, -texel.y)).rgb + texture2D(source, vUv + vec2(-texel.x, texel.y)).rgb;
    gl_FragColor = vec4(c / 16.0, 1.0);
  }
`;

// How shut in each spot is, from the depth alone. Distance from the eye is rebuilt from it.
const SHADE = `
  uniform sampler2D depth;
  uniform vec2 texel, full, clip, half_, fog;
  // Read at the middle of a full size pixel, or flat ground comes out striped
  vec3 spot(vec2 uv) {
    uv = (floor(uv * full) + 0.5) / full;
    float z = clip.x * clip.y / (clip.y - texture2D(depth, uv).x * (clip.y - clip.x));
    return vec3((uv * 2.0 - 1.0) * half_ * z, -z);
  }
  void main() {
    vec3 p = spot(vUv);
    float z = -p.z;
    // Nothing there, or lost in the haze
    float seen = 1.0 - smoothstep(fog.x, mix(fog.x, fog.y, 0.7), z);
    if (texture2D(depth, vUv).x >= 0.99999 || seen <= 0.0) { gl_FragColor = vec4(0.0, z, 0.0, 1.0); return; }
    // The flatter of the two neighbours each way, so edges don't tilt it
    vec3 r = spot(vUv + vec2(texel.x, 0.0)) - p, l = p - spot(vUv - vec2(texel.x, 0.0));
    vec3 u = spot(vUv + vec2(0.0, texel.y)) - p, d = p - spot(vUv - vec2(0.0, texel.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
    float reach = 0.9;
    float size = min(reach / (2.0 * half_.y * z), 0.08); // of the screen's height
    float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
    float shut = 0.0;
    for (int i = 0; i < 10; i++) {
      float a = turn + float(i) * 2.39996, k = size * (float(i) + 0.7) / 10.0;
      vec3 v = spot(vUv + vec2(cos(a) * half_.y / half_.x, sin(a)) * k) - p;
      float far = length(v) + 0.0001;
      shut += max(dot(v, n) / far - 0.12, 0.0) * (1.0 - smoothstep(reach, reach * 2.2, far));
    }
    gl_FragColor = vec4(min(shut / 10.0 * 2.2, 1.0) * seen, z, 0.0, 1.0);
  }
`;

// Smooths the shade without carrying it over an edge
const EVEN = `
  uniform sampler2D source;
  uniform vec2 texel;
  void main() {
    vec2 here = texture2D(source, vUv).rg;
    float sum = 0.0, much = 0.0;
    for (int x = -2; x <= 2; x++) {
      for (int y = -2; y <= 2; y++) {
        vec2 q = texture2D(source, vUv + texel * vec2(float(x), float(y))).rg;
        float w = 1.0 / (1.0 + abs(q.g - here.g) * 6.0);
        sum += q.r * w;
        much += w;
      }
    }
    gl_FragColor = vec4(sum / much, here.g, 0.0, 1.0);
  }
`;

// Rays: how much open sky or light lies between each spot and the source
const RAYS = `
  uniform sampler2D glow, depth;
  uniform vec3 spot[${BEAMS}], tone[${BEAMS}]; // spot: x, y on screen and how strong
  uniform float aspect;
  void main() {
    vec3 sum = vec3(0.0);
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    for (int n = 0; n < ${BEAMS}; n++) {
      if (spot[n].z <= 0.0) continue;
      vec2 to = spot[n].xy - vUv;
      float range = length(to * vec2(aspect, 1.0));
      if (range > 1.1) continue;
      float got = 0.0;
      for (int i = 0; i < 24; i++) {
        vec2 q = vUv + to * (float(i) + jitter) / 24.0;
        float near = 1.0 - smoothstep(0.01, 0.34, length((spot[n].xy - q) * vec2(aspect, 1.0)));
        if (near <= 0.0) continue;
        float open = 1.0;
        if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) {
          open = max(step(0.99999, texture2D(depth, q).x), peak(texture2D(glow, q).rgb));
        }
        got += open * near;
      }
      // Soft spokes that stay put around the source
      float a = atan(to.y, to.x * aspect);
      float spokes = 0.5 + 0.32 * sin(a * 11.0 + 1.3) + 0.18 * sin(a * 23.0 + 4.1);
      sum += tone[n] * (got / 24.0) * spokes * spot[n].z * (1.0 - smoothstep(0.25, 0.9, range));
    }
    gl_FragColor = vec4(min(sum, vec3(1.0)), 1.0);
  }
`;

const FINISH = `
  uniform sampler2D source, glowA, glowB, glowC, shade, rays;
  uniform float bloom, shading, beams, grade, aspect, veil;
  uniform vec2 head;
  void main() {
    vec4 drawn = clamp(texture2D(source, vUv), 0.0, 1.0);
    vec3 c = drawn.rgb;
    // Less of everything added right where the line is
    float clear = smoothstep(0.04, 0.2, length((vUv - head) * vec2(aspect, 1.0)));
    float open = 1.0 - veil;
    if (shading > 0.0) {
      // Pale things keep nearly all their light.
      c *= 1.0 - texture2D(shade, vUv).r * shading * open * (1.0 - 0.5 * smoothstep(0.75, 1.0, luma(c)));
    }
    if (bloom > 0.0) {
      vec3 g = texture2D(glowA, vUv).rgb * 0.55 + texture2D(glowB, vUv).rgb * 0.6 + texture2D(glowC, vUv).rgb * 0.7;
      // Screened on, so it can't pass white
      c += min(g * bloom * open * mix(0.5, 1.0, clear), vec3(1.0)) * (1.0 - c);
    }
    if (beams > 0.0) {
      vec3 g = texture2D(rays, vUv).rgb;
      c += min(g * beams * open * mix(0.2, 1.0, clear), vec3(1.0)) * (1.0 - c);
    }
    if (grade > 0.0) {
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.1 * grade);
      c = clamp(mix(vec3(luma(c)), c, 1.0 + 0.07 * grade), 0.0, 1.0);
      float edge = smoothstep(0.45, 0.85, length(vUv - 0.5));
      c *= 1.0 - edge * 0.11 * grade * (1.0 - 0.65 * smoothstep(0.55, 1.0, luma(c)));
    }
    // The ink of the percentages leaves a hole in the alpha, and stays as it was drawn.
    gl_FragColor = vec4(mix(drawn.rgb, c, drawn.a), 1.0);
  }
`;

// Blends as usual, but takes what it covers out of the alpha. The numbers are three.js's own.
const CUT = { blending: 5, blendEquation: 100, blendSrc: 204, blendDst: 205, blendSrcAlpha: 200, blendDstAlpha: 205 };

const pass = (fragment, uniforms) => new ShaderMaterial({
  uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])),
  vertexShader: VERTEX,
  fragmentShader: COMMON + fragment,
  depthTest: false,
  depthWrite: false,
});

const at = new Vector3();

export class Post {
  constructor(world) {
    this.world = world;
    const triangle = new BufferGeometry();
    triangle.setAttribute("position", new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad = new Mesh(triangle);
    this.quad.frustumCulled = false;
    this.eye = new OrthographicCamera();
    const texel = () => [0, 0];
    this.passes = {
      down: pass(DOWN, { source: null, texel: texel() }),
      bright: pass(BRIGHT, { source: null, around: null }),
      blur: pass(BLUR, { source: null, texel: texel() }),
      shade: pass(SHADE, { depth: null, texel: texel(), full: [1, 1], clip: [1, 100], half_: [1, 1], fog: [50, 100] }),
      even: pass(EVEN, { source: null, texel: texel() }),
      rays: pass(RAYS, { glow: null, depth: null, spot: Array.from({ length: BEAMS }, () => new Vector3()), tone: Array.from({ length: BEAMS }, () => new Vector3()), aspect: 1 }),
      finish: pass(FINISH, { source: null, glowA: null, glowB: null, glowC: null, shade: null, rays: null, bloom: 0, shading: 0, beams: 0, grade: 1, aspect: 1, veil: 0, head: [0.5, 0.5] }),
    };
    this.targets = null;
    this.warmed = false;
    this.broken = false;
    this.lights = new Map(); // what casts rays, and how far each has faded in
    this.seen = null; // the level's scenery the lights were gathered from
    this.clock = { last: 0, total: 0, frames: 0, wait: 2 };
    this.strength = { ...STRENGTH, grade: 1 };
    // Targets die with the context and are made again.
    world.renderer.domElement.addEventListener("webglcontextrestored", () => { this.targets = this.warmed = null; });
  }

  // The device has had to give up the whole finish.
  get off() { return this.broken || step >= STEPS.indexOf("all"); }
  get narrow() { return step >= STEPS.indexOf("wide shadows"); }
  has(what) { return step < STEPS.indexOf(what); }

  make(w, h) {
    const { renderer } = this.world;
    // Without half floats the smoothed edges can't be kept, so such a device draws straight.
    if (!renderer.extensions.has("EXT_color_buffer_float") && !renderer.extensions.has("EXT_color_buffer_half_float")) throw new Error("no half float targets");
    const target = (opts) => new WebGLRenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType, ...opts });
    const main = target({ depthBuffer: true, samples: Math.min(4, renderer.capabilities.maxSamples), depthTexture: new DepthTexture(1, 1) });
    // Shaders write it as they write the canvas, so blending comes out the same.
    main.isXRRenderTarget = true;
    main.texture.colorSpace = SRGBColorSpace;
    const t = { main };
    for (const name of ["half", "quarter", "eighth", "small", "glowA", "spareA", "glowB", "spareB", "glowC", "spareC", "shade", "even", "rays", "spareRays"]) t[name] = target();
    this.targets = t;
    this.size(w, h);
    renderer.setRenderTarget(main);
    const gl = renderer.getContext();
    const whole = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    renderer.setRenderTarget(null);
    if (!whole && !gl.isContextLost()) throw new Error("targets not supported");
  }

  size(w, h) {
    const t = this.targets;
    this.width = w;
    this.height = h;
    const set = (names, k) => { for (const n of names) t[n].setSize(Math.max(1, Math.round(w / k)), Math.max(1, Math.round(h / k))); };
    set(["main"], 1);
    set(["half", "shade", "even"], 2);
    set(["quarter", "glowA", "spareA", "rays", "spareRays"], 4);
    set(["eighth", "glowB", "spareB"], 8);
    set(["small", "glowC", "spareC"], 16);
  }

  drop() {
    for (const t of Object.values(this.targets ?? {})) {
      t.depthTexture?.dispose();
      t.dispose();
    }
    this.targets = null;
  }

  run(name, to, values) {
    const material = this.passes[name];
    for (const [k, v] of Object.entries(values)) material.uniforms[k].value = v;
    this.quad.material = material;
    this.world.renderer.setRenderTarget(to);
    this.world.renderer.render(this.quad, this.eye);
    return to?.texture;
  }

  // Times frames of play, and gives one thing up if they are too slow.
  watch(playing) {
    const c = this.clock, now = performance.now() / 1000, gap = now - c.last;
    c.last = now;
    // Pauses and hidden tabs don't count.
    if (!playing || gap <= 0 || gap > 0.25) return;
    if (c.wait > 0) { c.wait -= gap; return; }
    c.total += gap;
    c.frames++;
    if (c.total < WINDOW) return;
    if (c.total / c.frames > SLOW && step < STEPS.indexOf("all")) {
      step++;
      c.wait = 1.5;
      if (this.off) this.drop();
    }
    c.total = c.frames = 0;
  }

  // Meshes marked `userData.beam` cast rays while they are on screen or just off it.
  aim(dt) {
    const { world } = this;
    if (this.seen !== world.root) {
      this.seen = world.root;
      this.lights.clear();
      this.found = 0;
    }
    // Scenery can arrive late, so look again now and then.
    if (world.root && (this.found -= 1) < 0) {
      this.found = 90;
      world.root.traverse((o) => { if (o.userData.beam && !this.lights.has(o)) this.lights.set(o, { on: 0, x: 0, y: 0 }); });
    }
    const { camera } = world;
    for (const [o, light] of this.lights) {
      const beam = o.userData.beam;
      let want = beam.strength ?? 1;
      for (let p = o; p && want; p = p.parent) if (!p.visible) want = 0;
      if (want && o.material?.transparent) want *= o.material.opacity;
      if (want) {
        want *= Math.min(1, Math.abs(o.scale.x));
        let x, y;
        if (beam.at) [x, y] = beam.at(camera);
        else {
          o.getWorldPosition(at).applyMatrix4(camera.matrixWorldInverse);
          if (at.z > -camera.near) want = 0;
          at.applyMatrix4(camera.projectionMatrix);
          x = at.x;
          y = at.y;
        }
        // Fades as it leaves the view
        const out = Math.max(Math.abs(x), Math.abs(y));
        want *= 1 - Math.min(1, Math.max(0, (out - 1) / 0.5));
        if (want > 0) {
          light.x = x * 0.5 + 0.5;
          light.y = y * 0.5 + 0.5;
        }
      }
      light.on += (want - light.on) * (dt > 0 ? 1 - Math.exp(-4 * dt) : 1);
    }
    const { spot, tone } = this.passes.rays.uniforms;
    const best = [...this.lights].filter(([, l]) => l.on > 0.01).sort((a, b) => b[1].on - a[1].on);
    for (let i = 0; i < BEAMS; i++) {
      const [o, light] = best[i] ?? [];
      spot.value[i].set(light?.x ?? 0, light?.y ?? 0, light?.on ?? 0);
      if (o) tone.value[i].set(...o.userData.beam.colour);
    }
    return best.length > 0;
  }

  // The rays are first needed midway through a level, so their shader is made ready before.
  warm() {
    if (this.warmed || this.off || !this.targets || !this.has("beams")) return;
    this.warmed = true;
    const t = this.targets;
    this.run("rays", t.spareRays, { glow: t.glowA.texture, depth: t.main.depthTexture });
  }

  // Draws the scene with the finish. False if it has to be drawn straight.
  render(dt, playing) {
    if (this.off) return false;
    const { renderer, scene, camera } = this.world;
    const gl = renderer.getContext();
    if (gl.isContextLost()) return false;
    const { width: w, height: h } = renderer.domElement;
    try {
      const fresh = !this.targets;
      if (fresh) gl.getError(); // only errors from here on count
      if (fresh) this.make(w, h);
      else if (w !== this.width || h !== this.height) this.size(w, h);
      const t = this.targets;
      // Only here: on the canvas itself such a hole would show the page.
      const inks = [...(this.world.marks ?? []), ...(this.world.words ?? [])].map((m) => m.mesh.material);
      for (const ink of inks) Object.assign(ink, CUT);
      renderer.setRenderTarget(t.main);
      renderer.render(scene, camera);
      for (const ink of inks) ink.blending = 1;

      const texel = (target) => [1 / target.width, 1 / target.height];
      const bloom = this.has("bloom") && this.strength.bloom > 0;
      if (bloom) {
        let from = t.main;
        for (const to of [t.half, t.quarter, t.eighth, t.small]) {
          this.run("down", to, { source: from.texture, texel: texel(from).map((v) => v * 0.5) });
          from = to;
        }
        const soften = (made, spare) => this.run("blur", made, { source: spare.texture, texel: texel(spare).map((v) => v * 1.5) });
        this.run("bright", t.spareA, { source: t.quarter.texture, around: t.small.texture });
        soften(t.glowA, t.spareA);
        this.run("down", t.spareB, { source: t.glowA.texture, texel: texel(t.glowA).map((v) => v * 0.5) });
        soften(t.glowB, t.spareB);
        this.run("down", t.spareC, { source: t.glowB.texture, texel: texel(t.glowB).map((v) => v * 0.5) });
        soften(t.glowC, t.spareC);
      }

      const shade = this.has("shade") && this.strength.shade > 0;
      const fog = scene.fog;
      if (shade) {
        const tall = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom;
        this.run("shade", t.even, { depth: t.main.depthTexture, texel: texel(t.even), full: [w, h], clip: [camera.near, camera.far], half_: [tall * camera.aspect, tall], fog: [fog.near, fog.far] });
        this.run("even", t.shade, { source: t.even.texture, texel: texel(t.even) });
      }

      // Rays read the glow, so they go before the bloom does.
      const beams = bloom && this.has("beams") && this.strength.beams > 0 && this.aim(dt);
      if (beams) {
        this.run("rays", t.spareRays, { glow: t.glowA.texture, depth: t.main.depthTexture, aspect: camera.aspect });
        this.run("blur", t.rays, { source: t.spareRays.texture, texel: texel(t.spareRays) });
      }

      at.copy(this.world.head.position).project(camera);
      const { veil } = this.world;
      this.run("finish", null, {
        source: t.main.texture, glowA: t.glowA.texture, glowB: t.glowB.texture, glowC: t.glowC.texture, shade: t.shade.texture, rays: t.rays.texture,
        bloom: bloom ? this.strength.bloom : 0, shading: shade ? this.strength.shade : 0, beams: beams ? this.strength.beams : 0, grade: this.strength.grade,
        aspect: camera.aspect, veil: veil.visible ? veil.material.opacity : 0, head: [at.x * 0.5 + 0.5, at.y * 0.5 + 0.5],
      });
      // Some drivers only complain once they have drawn.
      if (fresh && gl.getError() && !gl.isContextLost()) throw new Error("targets failed to draw");
      this.watch(playing);
      return true;
    } catch (err) {
      console.warn("post-processing off:", err.message);
      this.broken = true;
      renderer.setRenderTarget(null);
      this.drop();
      return false;
    }
  }
}
