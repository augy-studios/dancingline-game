// Small textures drawn on a canvas: percentages, crowns and glows.

import { CanvasTexture, SRGBColorSpace } from "../../vendor/three.min.js";

const FONT = '500 312px "Quicksand", "Segoe UI Light", "Helvetica Neue", sans-serif';

function drawn(w, h, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), canvas);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// How solid the ink is, white on black: with see-through corners the ink would go black as it shrinks.
export function textTexture(text) {
  const texture = drawn(1024, 512, () => {});
  texture.colorSpace = "";
  texture.anisotropy = 16; // read at a flat angle, far along the path
  const paint = () => {
    const c = texture.image.getContext("2d");
    c.fillStyle = "#000";
    c.fillRect(0, 0, 1024, 512);
    c.font = FONT;
    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(text, 512, 272);
    texture.needsUpdate = true;
  };
  paint();
  // The font may still be on its way.
  document.fonts?.load(FONT, text).then(paint, () => {});
  return texture;
}

const POINTS = [[34, 92], [128, 52], [222, 92]];

function crownPath(c) {
  c.beginPath();
  c.moveTo(56, 196);
  c.lineTo(34, 92);
  c.quadraticCurveTo(86, 150, 128, 52);
  c.quadraticCurveTo(170, 150, 222, 92);
  c.lineTo(200, 196);
  c.closePath();
}

export function crownTexture(filled) {
  return drawn(256, 256, (c) => {
    c.fillStyle = "#fff";
    c.strokeStyle = "#fff";
    c.lineWidth = 5;
    c.lineJoin = "round";
    crownPath(c);
    if (filled) c.fill();
    else c.stroke();
    for (const [x, y] of POINTS) {
      c.beginPath();
      c.arc(x, y - 8, 15, 0, Math.PI * 2);
      if (!filled) {
        c.save();
        c.globalCompositeOperation = "destination-out";
        c.fill();
        c.restore();
        c.stroke();
      } else c.fill();
    }
  });
}

export function glowTexture() {
  return drawn(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.45, "rgba(255,255,246,0.95)");
    g.addColorStop(0.7, "rgba(255,248,190,0.5)");
    g.addColorStop(1, "rgba(255,244,150,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}

// The dashed square drawn at each corner. The outline runs `BOX_FILL` of the way to the edge.
export const BOX_FILL = 0.86;
export function boxTexture(bold = 1) {
  return drawn(128, 128, (c) => {
    const edge = 64 * BOX_FILL;
    c.fillStyle = "#fff";
    const bar = (x, y, w, h) => c.fillRect(64 + x - w / 2, 64 + y - h / 2, w, h);
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) bar(a * edge, b * edge, 15 * bold, 15 * bold);
      for (const k of [-0.42, 0, 0.42]) {
        bar(a * edge, k * edge, 7 * bold, 12 * bold);
        bar(k * edge, a * edge, 12 * bold, 7 * bold);
      }
    }
  });
}

// The square that lights up under a well timed turn.
export function flashTexture() {
  return drawn(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 84);
    g.addColorStop(0, "#f08a1c");
    g.addColorStop(0.35, "#ffd21a");
    g.addColorStop(1, "#fff64a");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
