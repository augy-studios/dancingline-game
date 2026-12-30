// The card picture of a made level: its own colours and path, seen from above at 45 degrees.

export const WIDTH = 640;
export const HEIGHT = 480;
const SCALE = 15; // pixels to a unit
const TURN = Math.SQRT1_2;
const TILT = 0.72; // how much the ground is foreshortened
const LIFT = 0.7; // screen height of one unit up
const DEEP = 2.2; // how far down the sides of the path are drawn

const flat = (x, y, z) => [(x - z) * TURN * SCALE, -((x + z) * TURN * TILT + y * LIFT) * SCALE];

// The line from the start up to `far` units along, as [x, y, z] points.
function lineTo(level, far) {
  const points = [];
  let gone = 0;
  for (const s of level.segments) {
    const dx = s.dir === 2 ? TURN : s.dir === 0 ? 1 : 0;
    const dz = s.dir === 2 ? TURN : s.dir === 1 ? 1 : 0;
    const most = Math.min(s.len, far - gone);
    for (let a = 0; ; a = Math.min(most, a + 1)) {
      points.push([s.x + dx * a, s.heightAt(a), s.z + dz * a]);
      if (a >= most) break;
    }
    gone += s.len;
    if (gone >= far) break;
  }
  return points;
}

// The colours a level starts with. One that keeps a built-in level's scenery and colours has none.
export const firstLook = (def) => def.made?.looks[0] ?? null;
// The picture file for a built-in level, or for one that still looks like it. Null when it has to be drawn.
export const pictureFile = (def) => (firstLook(def) ? null : def.made?.base ?? def.id);

// Everything to draw, in picture pixels. No canvas needed, so it can be tested.
export function plan(level, wide = WIDTH) {
  const { made } = level.def;
  const line = lineTo(level, 30);
  const head = line.at(-1);
  // The start sits low in the picture, so the path leads up and away.
  const { x, y, z } = level.segments[0];
  const from = flat(x, y, z), to = flat(...head);
  const cx = wide / 2 - (from[0] + to[0]) / 2;
  const cy = HEIGHT * 0.66 - (from[1] + to[1]) / 2;
  const at = (x, y, z) => {
    const [u, v] = flat(x, y, z);
    return [u + cx, v + cy];
  };
  const lookAt = (beat) => made.looks.findLast((l) => l.beat <= beat) ?? made.looks[0];
  const seen = (corners) => corners.some(([u]) => u > -60 && u < wide + 60) &&
    corners.some(([, v]) => v < HEIGHT + 60) && corners.some(([, v]) => v > -60);

  const tiles = level.tiles
    .map((t) => ({
      t,
      top: [at(t.x0, t.top, t.z0), at(t.x1, t.top, t.z0), at(t.x1, t.top, t.z1), at(t.x0, t.top, t.z1)],
      look: lookAt(t.beat),
    }))
    .filter((tile) => seen(tile.top))
    // Far ones first
    .sort((a, b) => (b.t.x0 + b.t.z0) - (a.t.x0 + a.t.z0) || a.t.top - b.t.top);

  return {
    look: lookAt(0),
    tiles,
    line: line.map(([x, y, z]) => at(x, y + 0.5, z)),
    shadow: line.map(([x, y, z]) => at(x + 0.35, y, z - 0.15)),
    head: [head, at],
    gems: level.gems.map((g) => ({ p: at(g.x, g.y + 1, g.z), look: lookAt(g.beat) })).filter((g) => seen([g.p])),
  };
}

const shade = (hex, by) => `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * by)).join(",")})`;

function shape(g, points, fill) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

function stroke(g, points, colour, width) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = colour;
  g.lineWidth = width;
  g.stroke();
}

export function paint(g, level, wide = WIDTH) {
  const p = plan(level, wide);
  const sky = g.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, p.look.sky);
  sky.addColorStop(0.45, p.look.sky);
  sky.addColorStop(1, p.look.ground);
  g.fillStyle = sky;
  g.fillRect(0, 0, wide, HEIGHT);

  // Soft light from the sun
  const glow = g.createRadialGradient(wide * 0.78, HEIGHT * 0.1, 0, wide * 0.78, HEIGHT * 0.1, wide * 0.6);
  glow.addColorStop(0, p.look.sun + "cc");
  glow.addColorStop(1, p.look.sun + "00");
  g.fillStyle = glow;
  g.fillRect(0, 0, wide, HEIGHT);

  const down = DEEP * LIFT * SCALE;
  const drop = ([x, y]) => [x, y + down];
  for (const { top, look } of p.tiles) {
    const [near, right, , left] = top;
    shape(g, [left, near, drop(near), drop(left)], shade(look.path, 0.55));
    shape(g, [near, right, drop(right), drop(near)], shade(look.path, 0.72));
    shape(g, top, look.path);
  }

  g.lineJoin = "miter";
  g.lineCap = "butt";
  stroke(g, p.shadow, "rgba(0,0,0,0.18)", SCALE * 0.9);
  const under = p.line.map(([x, y]) => [x, y + SCALE * 0.35]);
  stroke(g, under, shade(p.look.line, 0.65), SCALE * 0.9);
  stroke(g, p.line, p.look.line, SCALE * 0.9);

  // The head of the line, a little cube
  const [[x, y, z], at] = p.head;
  const h = 0.75, up = y + 1.3;
  const top = [at(x - h, up, z - h), at(x + h, up, z - h), at(x + h, up, z + h), at(x - h, up, z + h)];
  const foot = (dx, dz) => at(x + dx, y, z + dz);
  shape(g, [top[3], top[0], foot(-h, -h), foot(-h, h)], shade(p.look.line, 0.6));
  shape(g, [top[0], top[1], foot(h, -h), foot(-h, -h)], shade(p.look.line, 0.8));
  shape(g, top, p.look.line);

  for (const { p: [u, v], look } of p.gems) {
    shape(g, [[u, v - 11], [u + 8, v], [u, v + 11], [u - 8, v]], look.gem);
    shape(g, [[u, v - 11], [u + 8, v], [u, v]], "rgba(255,255,255,0.45)");
  }
}

const drawn = new Map(); // "id:version" -> data address

export const cached = (def) => drawn.get(`${def.id}:${def.version}`) ?? null;

export function pictureOf(level) {
  const { def } = level;
  const key = `${def.id}:${def.version}`;
  if (!drawn.has(key)) {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    paint(canvas.getContext("2d"), level);
    drawn.set(key, canvas.toDataURL());
  }
  return drawn.get(key);
}
