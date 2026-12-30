// The sea, from Augy Studios' Stack: Gerstner waves with ripples on top, sky
// mirrored towards the horizon, sun glint and foam.

import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Vector3, Vector4 } from "../../vendor/three.min.js";

const RINGS = 4;
const WIDE = 300;
const ROUND = WIDE * 0.72; // how far the round sheets of low graphics reach

// A flat round sheet
function disc(radius, sides = 72) {
  const at = [];
  for (let i = 0; i < sides; i++) {
    const [a, b] = [i, i + 1].map((n) => (n / sides) * Math.PI * 2);
    at.push(0, 0, 0, Math.sin(a) * radius, 0, Math.cos(a) * radius, Math.sin(b) * radius, 0, Math.cos(b) * radius);
  }
  return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(at, 3));
}

// Each wave moves the surface in circles, so crests are sharp and troughs broad.
const WAVES = `
  const float STEEP = 0.5;
  void gerstner(vec2 p, vec2 dir, float len, float amp, float t, inout vec3 disp, inout vec3 nrm) {
    float k = 6.2831853 / len;
    float w = sqrt(9.8 * k) * 0.6;
    vec2 d = normalize(dir);
    float f = k * dot(d, p) - w * t;
    float q = STEEP / (k * amp * 3.0);
    float s = sin(f), c = cos(f);
    disp.xz += q * amp * d * c;
    disp.y += amp * s;
    nrm.xz -= d * (k * amp * c);
    nrm.y -= q * k * amp * s;
  }
  vec3 swell(vec2 p, float t, out vec3 nrm) {
    vec3 disp = vec3(0.0);
    nrm = vec3(0.0, 1.0, 0.0);
    gerstner(p, vec2(1.0, 0.35), 7.5, 0.045 * uSwell, t, disp, nrm);
    gerstner(p, vec2(0.55, -0.85), 4.9, 0.028 * uSwell, t, disp, nrm);
    gerstner(p, vec2(-0.3, 1.0), 3.6, 0.018 * uSwell, t, disp, nrm);
    return disp;
  }
`;

const VERTEX = `
  uniform float uTime, uScale, uSwell;
  varying vec3 vWorld;
  varying vec2 vFlat;
  varying float vHeight;
  ${WAVES}
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec3 n;
    vFlat = world.xz / uScale;
    vec3 disp = swell(vFlat, uTime, n);
    vHeight = disp.y / uSwell;
    world.xyz += disp * uScale;
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const FRAGMENT = `
  uniform float uTime, uScale, uSwell, uGlint, uNear, uFar;
  uniform vec3 uDeep, uShallow, uHorizon, uTop, uFoam, uSun;
  uniform vec4 uRings[${RINGS}];
  uniform vec3 uFlood; // where it comes in from, and how far it has come; below zero once it is all there
  varying vec3 vWorld;
  varying vec2 vFlat;
  varying float vHeight;
  ${WAVES}
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  // Ripples too fine for the mesh, faded out before they get too small to draw.
  void chop(vec2 p, vec2 dir, float len, float t, float dist, inout vec3 nrm) {
    float k = 6.2831853 / len;
    float w = sqrt(9.8 * k) * 0.6;
    vec2 d = normalize(dir);
    float bend = (noise(p * 0.55 / len) - 0.5) * 5.0;
    nrm.xz -= d * cos(k * dot(d, p) - w * t + bend) * 0.055 * min(1.0, uSwell / 1.6) * (1.0 - smoothstep(len * 12.0, len * 40.0, dist));
  }
  void main() {
    vec2 p = vFlat;
    // Coming in, its edge runs ahead in tongues with foam on them.
    float inside = 9.0;
    if (uFlood.z >= 0.0) {
      inside = uFlood.z - length(vWorld.xz - uFlood.xy) - noise(vWorld.xz * 0.35) * 3.0 - noise(vWorld.xz * 1.3) * 0.8;
      if (inside < 0.0) discard;
    }
    float dist = length(cameraPosition - vWorld);
    vec3 n;
    swell(p, uTime, n);
    float near = dist / uScale;
    chop(p, vec2(0.8, 0.6), 1.7, uTime, near, n);
    chop(p, vec2(-0.6, 0.9), 1.1, uTime, near, n);
    chop(p, vec2(0.95, -0.3), 0.73, uTime, near, n);
    chop(p, vec2(-0.2, -1.0), 0.47, uTime, near, n);
    chop(p, vec2(0.4, 0.9), 0.31, uTime, near, n);

    // Rings and white water where something went in
    float churn = 0.0;
    for (int i = 0; i < ${RINGS}; i++) {
      vec4 ring = uRings[i];
      if (ring.z < 0.0) continue;
      vec2 d = p - ring.xy;
      float r = length(d) + 0.0001;
      float front = 0.12 + ring.z * 0.9;
      float env = exp(-pow((r - front) * 5.0, 2.0)) * ring.w * exp(-ring.z * 1.2);
      n.xz += (d / r) * sin((r - front) * 30.0) * env * 0.5;
      churn += ring.w * exp(-ring.z * 3.0) * (1.0 - smoothstep(0.05, 0.3 + ring.z * 0.4, r));
    }
    n = normalize(n);
    float grain = noise(p * 7.0 + vec2(uTime * 0.3, 0.0)) * 0.6 + noise(p * 19.0 - vec2(0.0, uTime * 0.5)) * 0.4;

    // Its own colour looking down, more and more the sky towards the horizon
    vec3 v = normalize(cameraPosition - vWorld);
    float fresnel = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
    vec3 sky = mix(uHorizon, uTop, smoothstep(0.0, 0.6, reflect(-v, n).y));
    vec3 body = mix(uDeep, uShallow, 0.12 + 0.3 * noise(p * 0.16 + 3.0));
    body += uShallow * 0.12 * clamp(vHeight / 0.04, 0.0, 1.0);
    // Seen from above, ripples show as lit and shaded sides.
    body *= 1.0 + clamp(dot(n.xz, normalize(uSun.xz)) * 1.5, -0.35, 0.6);
    vec3 c = mix(body, sky, fresnel);

    float nh = max(dot(n, normalize(uSun + v)), 0.0);
    c += uGlint * (pow(nh, 900.0) * 2.2 + pow(nh, 80.0) * 0.12);

    float foam = smoothstep(0.045, 0.07, vHeight) * smoothstep(0.62, 0.8, grain) * 0.8;
    foam = clamp(max(foam, clamp(churn, 0.0, 1.0) * smoothstep(0.2, 0.5, grain)), 0.0, 1.0);
    foam = max(foam, (1.0 - smoothstep(0.25, 2.6, inside)) * smoothstep(0.15, 0.5, grain + 0.35 * (1.0 - smoothstep(0.0, 0.9, inside))));
    c = mix(c, uFoam, foam * 0.75);
    c = mix(c, uHorizon, smoothstep(uNear, uFar, dist));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }
`;

export class Water {
  constructor(scene) {
    this.uniforms = {
      uTime: { value: 0 }, uScale: { value: 2.4 }, uSwell: { value: 1.6 }, uGlint: { value: 1 },
      uNear: { value: 30 }, uFar: { value: 90 },
      uDeep: { value: new Color() }, uShallow: { value: new Color() }, uHorizon: { value: new Color() },
      uTop: { value: new Color() }, uFoam: { value: new Color("#ffffff") }, uSun: { value: new Vector3(0, 1, 0) },
      uRings: { value: Array.from({ length: RINGS }, () => new Vector4(0, 0, -1, 0)) },
      uFlood: { value: new Vector3(0, 0, -1) },
    };
    this.mesh = new Mesh(
      new PlaneGeometry(WIDE, WIDE, 150, 150).rotateX(-Math.PI / 2),
      new ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT })
    );
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    // For low graphics: a see-through sheet over a dark bed
    const sheet = (o) => new Mesh(disc(ROUND), new MeshBasicMaterial(o));
    this.plain = sheet({ transparent: true, opacity: 0.6, depthWrite: false });
    this.bed = sheet({});
    this.simple = false;
    this.next = 0;
    scene.add(this.mesh, this.plain, this.bed);
    this.show(false);
  }

  // Drawn before everything else, so what hangs in the sky can come after it and before the scenery
  first(on) {
    this.mesh.renderOrder = this.bed.renderOrder = on ? -3 : 0;
    this.bed.material.depthWrite = !on;
  }

  show(on) {
    this.mesh.visible = on && !this.simple;
    this.plain.visible = this.bed.visible = on && this.simple;
  }

  clear() {
    for (const r of this.uniforms.uRings.value) r.z = -1;
  }

  // Something fell in here.
  ring(x, z, force = 1) {
    const k = this.uniforms.uScale.value;
    this.uniforms.uRings.value[this.next++ % RINGS].set(x / k, z / k, 0, force);
  }

  // `flood` is `{ x, z, reach }` while it is still coming in.
  update(dt, { y, flood, focus, colours, sun, fog, calm, swell = 1.6, glint = 1 }) {
    if (this.simple) {
      const from = flood ?? focus, size = flood ? Math.max(0.001, flood.reach / ROUND) : 1;
      this.plain.position.set(from.x, y, from.z);
      this.bed.position.set(from.x, y - 2.6, from.z);
      for (const sheet of [this.plain, this.bed]) sheet.scale.set(size, 1, size);
      this.plain.material.color.copy(colours.shallow);
      this.bed.material.color.copy(colours.deep);
      return;
    }
    const u = this.uniforms;
    u.uSwell.value = swell;
    u.uGlint.value = glint;
    if (flood) u.uFlood.value.set(flood.x, flood.z, flood.reach);
    else u.uFlood.value.z = -1;
    u.uTime.value += calm ? dt * 0.3 : dt;
    for (const r of u.uRings.value) if (r.z >= 0) r.z = r.z > 6 ? -1 : r.z + dt;
    // Whole steps, so the mesh never slides under the waves.
    const step = WIDE / 150;
    this.mesh.position.set(Math.round(focus.x / step) * step, y, Math.round(focus.z / step) * step);
    u.uDeep.value.copy(colours.deep);
    u.uShallow.value.copy(colours.shallow);
    u.uHorizon.value.copy(colours.sky);
    u.uTop.value.copy(colours.sky).lerp(colours.shallow, 0.35);
    u.uSun.value.copy(sun).normalize();
    u.uNear.value = fog.near;
    u.uFar.value = fog.far;
  }
}
