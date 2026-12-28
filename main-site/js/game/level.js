// Turns a short level definition into tiles, items and turn times.

export const GRAVITY = 48;
export const DIRS = [[1, 0], [0, 1]];

const LEAD_IN = 7;
const LEAD_OUT = 46;
const PAD_LIP = 0.7;
const LANDING_LIP = 1;

const asSegment = (s) => (typeof s === "number" ? { b: s } : s);

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function compileLevel(def) {
  const spb = 60 / def.bpm;
  const upb = def.speed * spb;
  const raw = def.track.map(asSegment);
  const half = (i) => (raw[Math.max(0, Math.min(i, raw.length - 1))].w || def.width) / 2;

  const out = {
    def, spb, upb,
    segments: [], tiles: [], walls: [], pads: [], gems: [], lanterns: [], turns: [],
  };

  let x = 0, y = 0, z = 0, beat = 0, dir = 0;

  raw.forEach((s, i) => {
    const [dx, dz] = DIRS[dir];
    const len = s.b * upb;
    const h = half(i);
    const last = i === raw.length - 1;
    const at = (a) => ({ x: x + dx * a, z: z + dz * a });

    const seg = { index: i, dir, beat, beats: s.b, x, y, z, h, len };
    out.segments.push(seg);
    if (i > 0) out.turns.push({ beat, x, y, z });

    // Every segment owns its starting corner, so tiles never overlap.
    let from = i === 0 ? -LEAD_IN : -half(i - 1);
    const to = last ? len + LEAD_OUT : len - half(i + 1);
    const startY = y;
    let topY = y;
    const heights = [];

    const addTile = (a, b) => {
      const p = at(a), q = at(b);
      out.tiles.push({
        x0: Math.min(p.x, q.x) - dz * h, x1: Math.max(p.x, q.x) + dz * h,
        z0: Math.min(p.z, q.z) - dx * h, z1: Math.max(p.z, q.z) + dx * h,
        top: topY, beat: beat + Math.max(0, a) / upb,
      });
    };

    const features = [];
    if (s.jump) features.push({ kind: "jump", at: s.jump[0], air: s.jump[1], dy: s.jump[2] || 0 });
    if (s.drop) features.push({ kind: "drop", at: s.drop[0], dy: -s.drop[1] });
    features.sort((a, b) => a.at - b.at);

    for (const f of features) {
      const a = f.at * upb;
      if (f.kind === "jump") {
        const land = (f.at + f.air) * upb;
        const T = f.air * spb;
        const vy = f.dy / T + (GRAVITY * T) / 2;
        addTile(from, a + PAD_LIP);
        out.pads.push({ ...at(a), y: topY, dir, h, vy, beat: beat + f.at });
        heights.push({ a, land, y: topY, vy, dy: f.dy });
        from = land - LANDING_LIP;
      } else {
        addTile(from, a);
        heights.push({ a, land: a, y: topY, vy: 0, dy: f.dy });
        from = a;
      }
      topY += f.dy;
    }
    addTile(from, to);

    // Height of the ideal line, including the arc of a jump.
    const heightAt = (a) => {
      let hy = startY;
      for (const f of heights) {
        if (a >= f.land) hy = f.y + f.dy;
        else if (a > f.a) {
          const t = (a - f.a) / def.speed;
          return f.y + f.vy * t - (GRAVITY * t * t) / 2;
        }
      }
      return hy;
    };

    for (const g of [].concat(s.gem ?? [])) {
      out.gems.push({ ...at(g * upb), y: heightAt(g * upb), beat: beat + g });
    }
    if (s.lantern != null) {
      const a = s.lantern * upb;
      out.lanterns.push({ ...at(a), y: heightAt(a), dir, h, beat: beat + s.lantern, segment: i });
    }
    if (s.wall && !last) {
      const inner = len + half(i + 1);
      const p = at(inner), q = at(inner + 1.1);
      out.walls.push({
        x0: Math.min(p.x, q.x) - dz * h, x1: Math.max(p.x, q.x) + dz * h,
        z0: Math.min(p.z, q.z) - dx * h, z1: Math.max(p.z, q.z) + dx * h,
        bottom: topY, top: topY + 1.3, beat: beat + s.b,
      });
    }

    x += dx * len;
    z += dz * len;
    y = topY;
    beat += s.b;
    seg.end = { x, y, z };
    dir = 1 - dir;
  });

  out.beats = beat;
  out.duration = beat * spb;
  out.finish = { x, y, z, dir: 1 - dir, h: half(raw.length - 1) };
  return out;
}

// Ideal position at a beat, used by scenery and previews.
export function pointAt(level, beat) {
  const segs = level.segments;
  let s = segs[0];
  for (const c of segs) {
    if (c.beat > beat) break;
    s = c;
  }
  const a = (beat - s.beat) * level.upb;
  const [dx, dz] = DIRS[s.dir];
  return { x: s.x + dx * a, y: s.y, z: s.z + dz * a, dir: s.dir };
}
