// A glow that things sink into: the lower they are, the more of it covers them.
// It is bright around the line and fades to the sky's colour far away.

import { Color, Vector3 } from "../../vendor/three.min.js";

export class Haze {
  constructor() {
    this.uniforms = {
      hazeOn: { value: 0 },
      hazeSpan: { value: new Vector3(-10, 0, 0) }, // height where the glow covers all, and where it starts
      hazeReach: { value: new Vector3(10, 60, 0) }, // distance where it is brightest, and where it is gone
      hazeAt: { value: new Vector3() },
      hazeNear: { value: new Color() },
      hazeFar: { value: new Color() },
    };
  }

  add(material) {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vHaze;")
        .replace("#include <project_vertex>", `#include <project_vertex>
          vec4 hazeSpot = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            hazeSpot = instanceMatrix * hazeSpot;
          #endif
          vHaze = (modelMatrix * hazeSpot).xyz;`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>
          varying vec3 vHaze;
          uniform float hazeOn;
          uniform vec3 hazeSpan, hazeReach, hazeAt, hazeNear, hazeFar;`)
        .replace("#include <fog_fragment>", `
          vec3 hazeGlow = mix(hazeNear, hazeFar, smoothstep(hazeReach.x, hazeReach.y, distance(vHaze.xz, hazeAt.xy)));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, hazeGlow, hazeOn * (1.0 - smoothstep(hazeSpan.x, hazeSpan.y, vHaze.y)));
          #include <fog_fragment>`);
    };
    return material;
  }

  // `what` is { low, high, near, far }, or null for none.
  set(what, at, colours) {
    const u = this.uniforms;
    u.hazeOn.value = what ? 1 : 0;
    if (!what) return;
    u.hazeSpan.value.set(what.low, what.high, 0);
    u.hazeReach.value.set(what.near, what.far, 0);
    u.hazeAt.value.set(at.x, at.z, 0);
    u.hazeNear.value.copy(colours.glow ?? colours.sky).convertLinearToSRGB();
    u.hazeFar.value.copy(colours.sky).convertLinearToSRGB();
  }
}
