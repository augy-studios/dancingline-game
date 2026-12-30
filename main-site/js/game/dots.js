// Round lights facing the camera, all drawn as one mesh: the glow of the lines that shine.

import {
  BufferGeometry, CanvasTexture, DynamicDrawUsage, Float32BufferAttribute, Mesh, MeshBasicMaterial, SRGBColorSpace, Vector3,
} from "../../vendor/three.min.js";

const SQUARE = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const eye = new Vector3(), away = new Vector3();

// Left half: a soft glow. Right half: a disc with a crisp rim.
function picture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const g = canvas.getContext("2d");
  for (const [x, stops] of [
    [64, [[0, 1], [0.35, 0.85], [0.6, 0.42], [0.82, 0.12], [1, 0]]],
    [192, [[0, 1], [0.86, 1], [1, 0]]],
  ]) {
    const fill = g.createRadialGradient(x, 64, 0, x, 64, 60);
    for (const [k, a] of stops) fill.addColorStop(k, `rgba(255,255,255,${a})`);
    g.fillStyle = fill;
    g.fillRect(x - 64, 0, 128, 128);
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  return map;
}

export class Dots {
  constructor(count) {
    this.right = new Vector3();
    this.up = new Vector3();
    const geo = (this.geo = new BufferGeometry());
    for (const [name, size] of [["position", 3], ["color", 4], ["uv", 2]]) {
      geo.setAttribute(name, new Float32BufferAttribute(new Float32Array(count * 4 * size), size).setUsage(DynamicDrawUsage));
    }
    geo.setIndex(Array.from({ length: count }, (_, i) => [0, 1, 2, 0, 2, 3].map((n) => i * 4 + n)).flat());
    this.map = picture();
    this.mesh = new Mesh(geo, new MeshBasicMaterial({ map: this.map, vertexColors: true, transparent: true, depthWrite: false, side: 2 }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }

  begin(camera) {
    this.right.setFromMatrixColumn(camera.matrixWorld, 0);
    this.up.setFromMatrixColumn(camera.matrixWorld, 1);
    eye.setFromMatrixPosition(camera.matrixWorld);
    this.n = 0;
  }

  // Each is brought a little nearer to the camera, so the ground doesn't cut it.
  dot(p, r, colour, alpha, disc = 0) {
    const { right, up } = this;
    const { position, color, uv } = this.geo.attributes, first = this.n++ * 4;
    const far = away.copy(eye).sub(p).length(), k = 0.6 / far, size = r * (1 - k);
    const x = p.x + away.x * k, y = p.y + away.y * k, z = p.z + away.z * k;
    SQUARE.forEach(([a, b], i) => {
      const n = first + i;
      position.setXYZ(n, x + (right.x * a + up.x * b) * size, y + (right.y * a + up.y * b) * size, z + (right.z * a + up.z * b) * size);
      color.setXYZW(n, colour.r, colour.g, colour.b, alpha);
      uv.setXY(n, (disc + 0.5 + a * 0.47) / 2, 0.5 + b * 0.47);
    });
  }

  end() {
    this.geo.setDrawRange(0, this.n * 6);
    for (const name of ["position", "color", "uv"]) this.geo.attributes[name].needsUpdate = true;
  }

  dispose() {
    this.map.dispose();
    this.mesh.material.dispose();
  }
}
