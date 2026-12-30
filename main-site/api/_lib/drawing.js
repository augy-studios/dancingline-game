// Draws a player's level as a PNG with no canvas: just enough of one for js/made/picture.js.

import { deflateSync } from "node:zlib";
import { compileLevel } from "../../js/game/level.js";
import { HEIGHT, paint } from "../../js/made/picture.js";

const WIDE = 1200, TALL = 630; // what a link's preview shows
const FINE = 2; // drawn this many times bigger, for smooth edges

// "#rrggbb", "#rrggbbaa", "rgb(...)" or "rgba(...)" as four numbers
export function colour(text) {
  if (text[0] === "#") {
    const [r, g, b, a = 255] = text.slice(1).match(/../g).map((h) => parseInt(h, 16));
    return [r, g, b, a / 255];
  }
  const [r, g, b, a = 1] = text.match(/[\d.]+/g).map(Number);
  return [r, g, b, a];
}

class Gradient {
  constructor(place) {
    this.place = place;
    this.stops = [];
  }
  addColorStop(at, text) {
    this.stops.push([at, colour(text)]);
  }
  at(x, y, out) {
    const { stops } = this, t = this.place(x, y);
    let i = 1;
    while (i < stops.length - 1 && t > stops[i][0]) i++;
    const [from, a] = stops[i - 1], [to, b] = stops[i], k = Math.max(0, Math.min(1, (t - from) / (to - from || 1)));
    for (let c = 0; c < 4; c++) out[c] = a[c] + (b[c] - a[c]) * k;
  }
}

export class Canvas {
  constructor(width, height, unit) {
    Object.assign(this, { width, height, unit, fillStyle: "#000000", strokeStyle: "#000000", lineWidth: 1, paths: [] });
    this.pixels = new Uint8ClampedArray(width * height * 3);
    this.mask = new Uint8Array(width * height);
  }
  createLinearGradient(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, all = dx * dx + dy * dy;
    return new Gradient((x, y) => ((x - x0) * dx + (y - y0) * dy) / all);
  }
  createRadialGradient(x0, y0, r0, x1, y1, r1) {
    return new Gradient((x, y) => (Math.hypot(x - x1, y - y1) - r0) / (r1 - r0));
  }
  beginPath() { this.paths = []; }
  moveTo(x, y) { this.paths.push([[x, y]]); }
  lineTo(x, y) { this.paths.at(-1).push([x, y]); }
  closePath() {}
  fillRect(x, y, w, h) { this.cover([[[x, y], [x + w, y], [x + w, y + h], [x, y + h]]], this.fillStyle); }
  fill() { this.cover(this.paths, this.fillStyle); }

  stroke() {
    const half = this.lineWidth / 2, shapes = [];
    for (const all of this.paths) {
      const line = all.filter((p, i) => !i || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-6);
      let before = null;
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const side = [(-(b[1] - a[1]) / long) * half, ((b[0] - a[0]) / long) * half];
        const off = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
        shapes.push([off(a, side, 1), off(b, side, 1), off(b, side, -1), off(a, side, -1)]);
        if (before) {
          // The corner's point, out to where the edges meet
          const k = Math.sign(before[0] * side[1] - before[1] * side[0]) > 0 ? -1 : 1;
          const sum = [before[0] + side[0], before[1] + side[1]], size = sum[0] ** 2 + sum[1] ** 2;
          if (size > half * half * 0.4) shapes.push([a, off(a, before, k), off(a, sum, (k * 2 * half * half) / size), off(a, side, k)]);
        }
        before = side;
      }
    }
    this.cover(shapes, this.strokeStyle);
  }

  // Marks every shape first, then colours what is marked once, so see-through overlaps don't darken.
  cover(shapes, style) {
    const { width, height, unit, mask, pixels } = this;
    let top = height, bottom = -1, left = width, right = -1;
    for (const shape of shapes) {
      const points = shape.map(([x, y]) => [x * unit, y * unit]);
      const y0 = Math.max(0, Math.ceil(Math.min(...points.map((p) => p[1])) - 0.5)), y1 = Math.min(height - 1, Math.floor(Math.max(...points.map((p) => p[1])) - 0.5));
      for (let y = y0; y <= y1; y++) {
        const cuts = [], at = y + 0.5;
        points.forEach(([ax, ay], i) => {
          const [bx, by] = points[(i + 1) % points.length];
          if (ay <= at !== by <= at) cuts.push(ax + ((at - ay) / (by - ay)) * (bx - ax));
        });
        cuts.sort((a, b) => a - b);
        for (let i = 0; i + 1 < cuts.length; i += 2) {
          const x0 = Math.max(0, Math.ceil(cuts[i] - 0.5)), x1 = Math.min(width - 1, Math.ceil(cuts[i + 1] - 0.5) - 1);
          if (x1 < x0) continue;
          mask.fill(1, y * width + x0, y * width + x1 + 1);
          left = Math.min(left, x0);
          right = Math.max(right, x1);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
      }
    }
    const plain = typeof style === "string", c = plain ? colour(style) : [0, 0, 0, 0];
    for (let y = top; y <= bottom; y++) {
      for (let x = left, n = y * width + left; x <= right; x++, n++) {
        if (!mask[n]) continue;
        mask[n] = 0;
        if (!plain) style.at((x + 0.5) / unit, (y + 0.5) / unit, c);
        for (let i = 0; i < 3; i++) pixels[n * 3 + i] += (c[i] - pixels[n * 3 + i]) * c[3];
      }
    }
  }

  // The picture as a PNG, `fine` times smaller
  png(fine = 1) {
    const w = this.width / fine, h = this.height / fine, rows = Buffer.alloc((w * 3 + 1) * h);
    for (let y = 0, out = 0; y < h; y++) {
      rows[out++] = 0;
      for (let x = 0; x < w; x++) {
        for (let c = 0; c < 3; c++) {
          let sum = 0;
          for (let j = 0; j < fine; j++) for (let i = 0; i < fine; i++) sum += this.pixels[((y * fine + j) * this.width + x * fine + i) * 3 + c];
          rows[out++] = Math.round(sum / (fine * fine));
        }
      }
    }
    const head = Buffer.alloc(13);
    head.writeUInt32BE(w, 0);
    head.writeUInt32BE(h, 4);
    head.set([8, 2, 0, 0, 0], 8);
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(rows)), chunk("IEND", Buffer.alloc(0))]);
  }
}

const TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function chunk(name, data) {
  const body = Buffer.concat([Buffer.from(name, "latin1"), data]), out = Buffer.alloc(body.length + 8);
  let crc = 0xffffffff;
  for (const byte of body) crc = TABLE[(crc ^ byte) & 255] ^ (crc >>> 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4);
  return out;
}

export function drawLevel(def) {
  const unit = TALL / HEIGHT, g = new Canvas(WIDE * FINE, TALL * FINE, unit * FINE);
  paint(g, compileLevel(def), WIDE / unit);
  return g.png(FINE);
}
