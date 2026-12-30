// A built-in level's scenery as separate pieces a player can change.
// The stage still draws and animates everything; a change is laid on top of what it did.

import { Color, Euler, Float32BufferAttribute, Group, Matrix4, Quaternion, Vector3 } from "../../vendor/three.min.js";

const DEG = Math.PI / 180;
const CLUMP = 9; // widest thing put together from touching parts
const WHOLE = 30; // widest thing that moves as one
const WIDEST = 60; // wider than this is sky, sea or ground, and can't be picked
const REACH = 24; // wider than this takes nothing along with it
const NEAR = 0.08; // parts this close count as touching
const TINY = 1e-9; // shrunk to nothing
const GIVE = 16; // extra room round the shapes that move in the shader

const m4 = new Matrix4(), edit = new Matrix4(), local = new Matrix4(), back = new Matrix4(), now = new Matrix4();
const v = new Vector3(), a = new Vector3(), p = new Vector3(), s = new Vector3(), q = new Quaternion(), e = new Euler(0, 0, 0, "YXZ");
const paint = new Color();

const hash = (text) => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
};
const light = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const emptyBox = () => [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
function grow(box, x, y, z) {
  if (x < box[0]) box[0] = x;
  if (y < box[1]) box[1] = y;
  if (z < box[2]) box[2] = z;
  if (x > box[3]) box[3] = x;
  if (y > box[4]) box[4] = y;
  if (z > box[5]) box[5] = z;
}
const corner = (box, i) => [box[i & 1 ? 3 : 0], box[i & 2 ? 4 : 1], box[i & 4 ? 5 : 2]];
function growBy(box, by, matrix) {
  if (by[0] > by[3]) return;
  for (let i = 0; i < 8; i++) {
    v.fromArray(corner(by, i)).applyMatrix4(matrix);
    grow(box, v.x, v.y, v.z);
  }
}
const wide = (b) => Math.max(b[3] - b[0], b[5] - b[2]);
const size = (b) => Math.max(wide(b), b[4] - b[1]);
const middle = (b) => [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
const flat = (b) => wide(b) > 6 && b[4] - b[1] < 0.2 * wide(b);

// The box of a geometry's own points
const shapes = new WeakMap();
function shapeOf(geo) {
  let box = shapes.get(geo);
  if (box) return box;
  box = emptyBox();
  const at = geo.attributes.position;
  for (let i = 0; i < at.count; i++) grow(box, at.getX(i), at.getY(i), at.getZ(i));
  shapes.set(geo, box);
  return box;
}

// What a shape is, wherever it is put
function markOf(geo) {
  const at = geo.attributes.position, n = at.count;
  let text = String(n);
  for (let i = 0; i < n; i += Math.max(1, Math.floor(n / 12))) text += `,${Math.round(at.getX(i) * 100)},${Math.round(at.getY(i) * 100)},${Math.round(at.getZ(i) * 100)}`;
  return hash(text);
}

// Glows, shadows drawn as pictures and other things with no body
const soft = (m) => Boolean(m && (m.blending === 2 || !m.depthWrite || !m.depthTest || m.isShaderMaterial));
const shown = (node, top) => {
  for (let n = node; n && n !== top; n = n.parent) if (!n.visible) return false;
  return true;
};

// The triangles of a mesh in groups that share corners, then touching groups put together
function partsOf(geo) {
  const at = geo.attributes.position, index = geo.index;
  const corners = index ? index.count : at.count, tris = corners / 3;
  const vertex = index ? (i) => index.getX(i) : (i) => i;
  const up = new Int32Array(tris).map((_, i) => i);
  const root = (i) => {
    while (up[i] !== i) i = up[i] = up[up[i]];
    return i;
  };
  const seen = new Map();
  for (let i = 0; i < corners; i++) {
    const n = vertex(i), x = Math.round(at.getX(n) * 500), y = Math.round(at.getY(n) * 500), z = Math.round(at.getZ(n) * 500);
    let row = seen.get(x);
    if (!row) seen.set(x, (row = new Map()));
    const key = y * 67108864 + z, t = (i / 3) | 0, other = row.get(key);
    if (other === undefined) row.set(key, t);
    else up[root(t)] = root(other);
  }
  const found = new Map();
  for (let t = 0; t < tris; t++) {
    const r = root(t);
    let part = found.get(r);
    if (!part) found.set(r, (part = { tris: [], box: emptyBox() }));
    part.tris.push(t);
    for (let k = 0; k < 3; k++) {
      const n = vertex(t * 3 + k);
      grow(part.box, at.getX(n), at.getY(n), at.getZ(n));
    }
  }
  return clump([...found.values()]);
}

function clump(parts) {
  const volume = (b) => (b[3] - b[0] + 0.1) * (b[4] - b[1] + 0.1) * (b[5] - b[2] + 0.1);
  parts.sort((x, y) => volume(y.box) - volume(x.box));
  // Groups already made, found by the squares of the ground they cover
  const cells = new Map(), done = [];
  const cover = (b, fn) => {
    for (let x = Math.floor((b[0] - NEAR) / 4); x <= Math.floor((b[3] + NEAR) / 4); x++) {
      for (let z = Math.floor((b[2] - NEAR) / 4); z <= Math.floor((b[5] + NEAR) / 4); z++) fn(x * 100003 + z);
    }
  };
  const put = (g) => wide(g.box) <= WIDEST && cover(g.box, (key) => {
    const list = cells.get(key) ?? cells.set(key, new Set()).get(key);
    list.add(g);
  });
  const touches = (x, y) => [0, 1, 2].every((i) => x[i] - NEAR <= y[i + 3] && y[i] - NEAR <= x[i + 3]);
  for (const part of parts) {
    let home = null;
    if (wide(part.box) <= CLUMP && !flat(part.box)) {
      cover(part.box, (key) => {
        if (home) return;
        for (const g of cells.get(key) ?? []) {
          if (flat(g.box) || !touches(g.box, part.box)) continue;
          const c = middle(part.box), inside = [0, 1, 2].every((i) => c[i] >= g.box[i] - NEAR && c[i] <= g.box[i + 3] + NEAR);
          const both = [...g.box];
          grow(both, part.box[0], part.box[1], part.box[2]);
          grow(both, part.box[3], part.box[4], part.box[5]);
          if ((inside && size(part.box) < 0.5 * size(g.box)) || (wide(both) <= CLUMP && both[4] - both[1] <= 2.5 * CLUMP)) {
            home = g;
            g.box = both;
            return;
          }
        }
      });
    }
    if (home) {
      for (const t of part.tris) home.tris.push(t);
      put(home);
    } else {
      done.push(part);
      put(part);
    }
  }
  return done;
}

export function makePieces(world, stage) {
  const top = stage.group;
  const all = new Map(); // key -> piece
  const nodes = new Map(); // mesh or group -> what was found out about it
  const targets = []; // meshes a tap can hit
  const taken = new Map(); // how often each mark has come up
  const changed = new Map(); // key -> its change
  const holders = new Map(); // node -> the group put round it
  const geos = new Map(), mats = new Map(); // mesh -> what it had before
  let live = []; // [{ key, main, list }] for every change that fits a piece
  let owner = new Map(); // piece -> the key that moves it
  let count = -1;
  const times = { split: 0 };

  const named = (mark) => {
    const n = taken.get(mark) ?? 0;
    taken.set(mark, n + 1);
    return n ? `${mark}${n.toString(36)}x` : mark;
  };
  // Pieces by the square of ground their middle is over, to find neighbours quickly
  const near = new Map();
  const square = (x, z) => Math.floor(x / 8) * 100003 + Math.floor(z / 8);
  const add = (piece) => {
    all.set(piece.key, piece);
    const at = square(piece.at[0], piece.at[2]);
    if (!near.has(at)) near.set(at, []);
    near.get(at).push(piece);
  };

  /* Splitting */

  // Runs the stage through the level, to see where everything rests and what moves.
  function watch(fresh, view, colours) {
    const { level, calm } = world;
    world.calm = false;
    const step = Math.max(3, (level.beats - level.start) / 56);
    for (let beat = level.start; beat <= level.beats + 1; beat += step) {
      stage.update(beat, colours, 0, { ...view, beat });
      top.updateMatrixWorld(true);
      for (const node of fresh) {
        const info = nodes.get(node);
        if (!shown(node, top)) continue;
        info.seen++;
        const world_ = node.matrixWorld.elements;
        if (Math.abs(node.matrixWorld.determinant()) < TINY) {
          // Not grown yet, or gone again
          info.moving = true;
          continue;
        }
        if (!info.rest) info.rest = node.matrixWorld.clone();
        else if (!info.moving) info.moving = info.rest.elements.some((n, i) => Math.abs(n - world_[i]) > 1e-4);
        const version = node.geometry?.attributes.position.version;
        if (info.version === undefined) info.version = version;
        else if (info.version !== version) info.morphs = true;
        if (!node.isInstancedMesh) continue;
        const list = node.instanceMatrix.array;
        for (let i = 0; i < node.instanceMatrix.count; i++) {
          const o = i * 16;
          // The three scales, squared and multiplied
          const x = list[o] * list[o] + list[o + 1] * list[o + 1] + list[o + 2] * list[o + 2];
          if (x === 0) continue;
          const big = x * (list[o + 4] * list[o + 4] + list[o + 5] * list[o + 5] + list[o + 6] * list[o + 6])
            * (list[o + 8] * list[o + 8] + list[o + 9] * list[o + 9] + list[o + 10] * list[o + 10]);
          if (big < 1e-12) continue;
          info.on[i]++;
          if (big <= info.big[i] * 1.002) continue;
          info.big[i] = big;
          now.fromArray(list, o).premultiply(node.matrixWorld).toArray(info.at, o);
        }
      }
    }
    world.calm = calm;
  }

  // The box round a node and all in it, as it rests
  function boxOf(node) {
    const box = emptyBox();
    node.traverse((o) => {
      const info = nodes.get(o);
      if (!info?.rest || !o.geometry) return;
      if (!o.isInstancedMesh) return growBy(box, shapeOf(o.geometry), info.rest);
      for (let i = 0; i < o.instanceMatrix.count; i++) if (info.big[i]) growBy(box, shapeOf(o.geometry), now.fromArray(info.at, i * 16));
    });
    return box;
  }

  function take(node) {
    const info = nodes.get(node);
    if (node !== top && info) {
      if (info.moving || info.morphs) {
        const box = boxOf(node);
        if (box[0] <= box[3] && size(box) <= WHOLE) return whole(node, box);
        if (info.morphs) return;
      }
      if (node.isInstancedMesh) return instances(node, info);
      if (node.isMesh) return merged(node, info);
    }
    for (const child of [...node.children]) take(child);
  }

  function whole(node, box) {
    const meshes = [];
    node.traverse((o) => { if (o.geometry && nodes.has(o)) meshes.push(o); });
    if (!meshes.length || nodes.get(node).taken || !nodes.get(node).rest) return;
    for (const o of [node, ...meshes]) if (nodes.has(o)) nodes.get(o).taken = true;
    const solid = meshes.filter((m) => !soft(m.material));
    const piece = {
      key: `${named(hash(meshes.map((m) => markOf(m.geometry)).join()))}.w`,
      node, meshes, box, at: middle(box), soft: !solid.length, pick: solid.length > 0 && wide(box) <= WIDEST,
    };
    // Its own middle, to follow it about
    v.fromArray(piece.at).applyMatrix4(m4.copy(nodes.get(node).rest).invert());
    piece.own = v.toArray();
    add(piece);
    for (const mesh of solid) {
      mesh.userData.piece = piece;
      targets.push(mesh);
    }
  }

  function instances(mesh, info) {
    if (info.taken || !info.rest) return;
    info.taken = true;
    const mark = named(markOf(mesh.geometry)), shape = shapeOf(mesh.geometry), ghost = soft(mesh.material), list = [];
    for (let i = 0; i < mesh.instanceMatrix.count; i++) {
      // Sparks and confetti are only there for a moment.
      if (!info.big[i] || info.on[i] < info.seen * 0.2) continue;
      const box = emptyBox();
      growBy(box, shape, now.fromArray(info.at, i * 16));
      v.fromArray(middle(shape)).applyMatrix4(now);
      const piece = { key: `${mark}.i${i.toString(36)}`, mesh, i, box, at: v.toArray(), own: middle(shape), soft: ghost, pick: !ghost && wide(box) <= WIDEST };
      add(piece);
      list[i] = piece;
    }
    if (!ghost) {
      mesh.userData.pieces = list;
      targets.push(mesh);
    }
  }

  function merged(mesh, info) {
    if (info.taken || !info.rest) return;
    info.taken = true;
    const geo = mesh.geometry, ghost = soft(mesh.material), owners = [];
    const parts = geo.attributes.position.count > 3 ? partsOf(geo) : [];
    for (const part of parts) {
      const box = emptyBox();
      growBy(box, part.box, info.rest);
      const c = middle(part.box).map((n) => Math.round(n * 20));
      const piece = {
        key: `${named(hash(`${c},${part.tris.length}`))}.c`, mesh, tris: part.tris, box, at: middle(box),
        soft: ghost, pick: !ghost && wide(box) <= WIDEST, rest: info.rest, alone: parts.length === 1,
      };
      add(piece);
      for (const t of part.tris) owners[t] = piece;
    }
    if (!ghost) {
      mesh.userData.owners = owners;
      targets.push(mesh);
    }
  }

  // Splits whatever the stage has that isn't split yet. Borrowed models turn up later.
  function split(view, colours) {
    const fresh = [];
    top.traverse((o) => {
      if (o === top || nodes.has(o) || o.userData.holder) return;
      const n = o.isInstancedMesh ? o.instanceMatrix.count : 0;
      nodes.set(o, { seen: 0, on: n ? new Uint16Array(n) : null, big: n ? new Float64Array(n) : null, at: n ? new Float32Array(n * 16) : null });
      fresh.push(o);
    });
    if (!fresh.length) return;
    const started = performance.now();
    restore();
    watch(fresh, view, colours);
    times.watch = (times.watch ?? 0) + performance.now() - started;
    for (const node of fresh) {
      // Inside something already taken as one
      for (let n = node.parent; n && n !== top; n = n.parent) if (holders.has(n) || nodes.get(n)?.taken) nodes.get(node).taken = nodes.get(node).done = true;
    }
    take(top);
    link();
    times.split += performance.now() - started;
  }

  /* Changes */

  // Small things on or in a piece go along with it.
  function followers(main) {
    const box = main.box, list = [];
    if (wide(box) > REACH || flat(box) || main.soft) return list;
    const give = Math.max(0.35, size(box) * 0.08), most = size(box) * 0.6;
    for (let x = Math.floor((box[0] - give) / 8); x <= Math.floor((box[3] + give) / 8); x++) {
      for (let z = Math.floor((box[2] - give) / 8); z <= Math.floor((box[5] + give) / 8); z++) {
        for (const it of near.get(x * 100003 + z) ?? []) {
          if (it === main || changed.has(it.key) || owner.has(it) || (!it.soft && size(it.box) > most)) continue;
          if (it.at.every((n, i) => n >= box[i] - give && n <= box[i + 3] + give)) list.push(it);
        }
      }
    }
    return list;
  }

  function link() {
    live = [];
    owner = new Map();
    for (const [key, change] of changed) {
      const main = all.get(key);
      if (main) live.push({ key, main, change });
    }
    for (const it of live) {
      it.list = [it.main, ...followers(it.main)];
      for (const piece of it.list) owner.set(piece, it.key);
    }
  }

  // How far a piece's own animation has carried it from where it rests
  function drift(main, out) {
    out.set(0, 0, 0);
    if (main.node) {
      const holder = holders.get(main.node);
      const outer = holder ? holder.parent : main.node.parent;
      outer.updateWorldMatrix(true, false);
      main.node.updateMatrix();
      v.fromArray(main.own).applyMatrix4(m4.multiplyMatrices(outer.matrixWorld, main.node.matrix));
      out.copy(v).sub(s.fromArray(main.at));
    } else if (main.i !== undefined) {
      const state = main.state;
      const list = state && equal(main.mesh.instanceMatrix.array, main.i * 16, state.wrote) ? state.base : main.mesh.instanceMatrix.array;
      const o = list === state?.base ? 0 : main.i * 16;
      now.fromArray(list, o);
      const el = now.elements;
      if (Math.hypot(el[0], el[1], el[2]) < 1e-4) return out;
      main.mesh.updateWorldMatrix(true, false);
      v.fromArray(main.own).applyMatrix4(now).applyMatrix4(main.mesh.matrixWorld);
      out.copy(v).sub(s.fromArray(main.at));
    }
    return out;
  }

  // The change as one matrix, about where the piece is now
  function matrixOf(main, change, out) {
    drift(main, a).add(p.fromArray(main.at));
    q.setFromEuler(e.set(change.turn[0] * DEG, change.turn[1] * DEG, change.turn[2] * DEG));
    s.fromArray(change.size);
    if (change.gone) s.set(0, 0, 0);
    out.compose(p.fromArray(change.at).add(a), q, s);
    return out.multiply(m4.makeTranslation(-a.x, -a.y, -a.z));
  }

  const equal = (list, from, wrote) => {
    for (let i = 0; i < wrote.length; i++) if (list[from + i] !== wrote[i]) return false;
    return true;
  };

  // A colour keeps the light and dark the piece had.
  const tinted = (to, l, usual) => {
    const k = Math.max(0.35, Math.min(1.8, l / Math.max(usual, 0.02)));
    return [to.r * k, to.g * k, to.b * k];
  };

  function ownColour(mesh) {
    if (geos.has(mesh)) return;
    geos.set(mesh, mesh.geometry);
    const geo = mesh.geometry.clone();
    mesh.geometry = geo;
  }

  // Moves the points of one part of a merged shape.
  function reshape(piece, change, matrix) {
    const { mesh } = piece;
    ownColour(mesh);
    const geo = mesh.geometry, { position, normal, color, anim, hub } = geo.attributes;
    if (!piece.points) {
      const set = new Set();
      for (const t of piece.tris) for (let k = 0; k < 3; k++) set.add(geo.index ? geo.index.getX(t * 3 + k) : t * 3 + k);
      piece.points = [...set];
    }
    const was = geos.get(mesh).attributes;
    local.copy(piece.rest).invert().multiply(matrix).multiply(piece.rest);
    const to = change.colour && paint.set(change.colour);
    let usual = 0;
    if (to && color) {
      for (const n of piece.points) usual += light(was.color.getX(n), was.color.getY(n), was.color.getZ(n));
      usual /= piece.points.length;
    }
    for (const n of piece.points) {
      v.fromBufferAttribute(was.position, n).applyMatrix4(local);
      position.setXYZ(n, v.x, v.y, v.z);
      if (normal && !change.gone) {
        v.fromBufferAttribute(was.normal, n).divide(s.fromArray(change.size));
        v.applyQuaternion(q.setFromEuler(e.set(change.turn[0] * DEG, change.turn[1] * DEG, change.turn[2] * DEG))).normalize();
        normal.setXYZ(n, v.x, v.y, v.z);
      }
      // Where a shape in the shader grows or twists from goes with it.
      const kind = anim ? anim.getZ(n) : 0;
      if (hub && ((kind > 0.5 && kind < 2.5) || (kind > 4.5 && kind < 5.5))) {
        v.fromBufferAttribute(was.hub, n).applyMatrix4(local);
        hub.setXYZ(n, v.x, v.y, v.z);
      }
      if (to && color) color.setXYZ(n, ...tinted(to, light(was.color.getX(n), was.color.getY(n), was.color.getZ(n)), usual));
    }
    for (const it of [position, normal, color, hub]) if (it) it.needsUpdate = true;
    if (to && !color && piece.alone) recolour(mesh, change.colour);
    shapes.delete(geo);
    geo.computeBoundingSphere();
    if (anim) geo.boundingSphere.radius += GIVE;
  }

  // For shapes with one plain colour
  function recolour(mesh, colour) {
    if (!mats.has(mesh)) {
      const mat = mesh.material, mine = mat.clone();
      mine.onBeforeCompile = mat.onBeforeCompile;
      mine.customProgramCacheKey = mat.customProgramCacheKey;
      mats.set(mesh, mat);
      mesh.material = mine;
    }
    mesh.material.color.set(colour);
  }

  function writeInstance(piece, change, matrix) {
    const { mesh, i } = piece;
    const list = mesh.instanceMatrix.array, o = i * 16;
    const state = (piece.state ??= { base: new Float32Array(16), wrote: new Float32Array(16), fresh: true });
    // Only take the stage's matrix if it isn't the one written here last.
    if (state.fresh || !equal(list, o, state.wrote)) state.base.set(list.subarray(o, o + 16));
    mesh.updateWorldMatrix(true, false);
    now.fromArray(state.base).premultiply(mesh.matrixWorld);
    if (piece.soft) {
      // A glow keeps facing the camera: only its place and size change.
      now.decompose(p, q, s);
      p.applyMatrix4(matrix);
      s.multiply(a.fromArray(change.gone ? [0, 0, 0] : change.size));
      now.compose(p, q, s);
    } else now.premultiply(matrix);
    now.premultiply(back.copy(mesh.matrixWorld).invert());
    const el = now.elements;
    state.fresh = false;
    if (!equal(list, o, state.wrote) || el.some((n, k) => Math.fround(n) !== state.wrote[k])) {
      now.toArray(list, o);
      state.wrote.set(list.subarray(o, o + 16));
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (change.colour) tintInstance(piece, change.colour);
  }

  function tintInstance(piece, colour) {
    const { mesh, i } = piece;
    if (!mesh.instanceColor) {
      for (let n = 0; n < mesh.instanceMatrix.count; n++) mesh.setColorAt(n, paint.setRGB(1, 1, 1));
      mesh.userData.plain = true;
    }
    const list = mesh.instanceColor.array, o = i * 3;
    const state = (piece.tint ??= { base: new Float32Array(3), wrote: new Float32Array(3), fresh: true });
    if (state.fresh || !equal(list, o, state.wrote)) state.base.set(list.subarray(o, o + 3));
    if (state.fresh) state.usual = light(...state.base);
    state.fresh = false;
    const to = paint.set(colour);
    // Its own painted colours are multiplied in, so they are divided out here.
    const own = usualColour(mesh);
    const k = Math.max(0, Math.min(1.8, light(...state.base) / Math.max(state.usual, 0.02)));
    list[o] = Math.min(8, to.r / Math.max(own[0], 0.04)) * k;
    list[o + 1] = Math.min(8, to.g / Math.max(own[1], 0.04)) * k;
    list[o + 2] = Math.min(8, to.b / Math.max(own[2], 0.04)) * k;
    state.wrote.set(list.subarray(o, o + 3));
    mesh.instanceColor.needsUpdate = true;
  }

  // The colour a whole shape has on the whole
  function usualColour(mesh, only = null) {
    const color = mesh.material.vertexColors && (geos.get(mesh) ?? mesh.geometry).attributes.color;
    if (!color) return mesh.material.color ? (mats.get(mesh) ?? mesh.material).color.toArray() : [1, 1, 1];
    const sum = [0, 0, 0], index = mesh.geometry.index;
    const n = only ? only.length * 3 : color.count;
    for (let i = 0; i < n; i++) {
      let at = only ? only[(i / 3) | 0] * 3 + (i % 3) : i;
      if (only && index) at = index.getX(at);
      sum[0] += color.getX(at);
      sum[1] += color.getY(at);
      sum[2] += color.getZ(at);
    }
    return sum.map((x) => x / Math.max(1, n));
  }

  function hold(node) {
    let holder = holders.get(node);
    if (holder) return holder;
    holder = new Group();
    holder.userData.holder = true;
    holder.matrixAutoUpdate = false;
    node.parent.add(holder);
    holder.add(node);
    holders.set(node, holder);
    return holder;
  }

  function moveWhole(piece, change, matrix) {
    const holder = hold(piece.node);
    holder.visible = !change.gone;
    holder.parent.updateWorldMatrix(true, false);
    if (!change.gone && Math.abs(holder.parent.matrixWorld.determinant()) > TINY) {
      holder.matrix.copy(holder.parent.matrixWorld).invert().multiply(matrix).multiply(holder.parent.matrixWorld);
      holder.matrixWorldNeedsUpdate = true;
    }
    if (!change.colour || piece.painted === change.colour) return;
    piece.painted = change.colour;
    for (const mesh of piece.meshes) {
      if (soft(mesh.material)) continue;
      const color = mesh.material.vertexColors && mesh.geometry.attributes.color;
      if (!color) {
        recolour(mesh, change.colour);
        continue;
      }
      ownColour(mesh);
      const to = paint.set(change.colour), was = geos.get(mesh).attributes.color, mine = mesh.geometry.attributes.color;
      const usual = light(...usualColour(mesh));
      for (let n = 0; n < mine.count; n++) mine.setXYZ(n, ...tinted(to, light(was.getX(n), was.getY(n), was.getZ(n)), usual));
      mine.needsUpdate = true;
    }
  }

  // Everything moved by vertices, or once
  function lay() {
    for (const it of live) {
      for (const piece of it.list) {
        if (piece.tris) reshape(piece, it.change, matrixOf(it.main, it.change, edit));
      }
    }
  }

  // Everything that has to keep up with the stage
  function keepUp() {
    for (const it of live) {
      matrixOf(it.main, it.change, edit);
      // The main one last, as the rest go by where it is.
      for (let n = it.list.length - 1; n >= 0; n--) {
        const piece = it.list[n];
        if (piece.node) moveWhole(piece, it.change, edit);
        else if (piece.i !== undefined) writeInstance(piece, it.change, edit);
      }
    }
  }

  // Puts everything back as the stage made it.
  function restore() {
    for (const piece of all.values()) {
      const { state, tint, mesh, i } = piece;
      if (state && !state.fresh && equal(mesh.instanceMatrix.array, i * 16, state.wrote)) {
        mesh.instanceMatrix.array.set(state.base, i * 16);
        mesh.instanceMatrix.needsUpdate = true;
      }
      if (tint && !tint.fresh && mesh.instanceColor && equal(mesh.instanceColor.array, i * 3, tint.wrote)) {
        mesh.instanceColor.array.set(tint.base, i * 3);
        mesh.instanceColor.needsUpdate = true;
      }
      if (state) state.fresh = true;
      if (tint) tint.fresh = true;
      piece.painted = null;
    }
    for (const holder of holders.values()) {
      holder.matrix.identity();
      holder.matrixWorldNeedsUpdate = true;
      holder.visible = true;
    }
    for (const [mesh, geo] of geos) {
      mesh.geometry.dispose();
      mesh.geometry = geo;
    }
    geos.clear();
    for (const [mesh, mat] of mats) {
      mesh.material.dispose();
      mesh.material = mat;
    }
    mats.clear();
  }

  function set(list) {
    restore();
    changed.clear();
    for (const change of list ?? []) changed.set(change.key, change);
    link();
    lay();
    keepUp();
  }

  /* What the editor asks */

  return {
    times,
    get size() {
      let n = 0;
      for (const it of all.values()) if (it.pick) n++;
      return n;
    },
    keys: () => [...all.keys()],
    info: (key) => all.get(key),

    // After the stage has drawn each frame
    update(beat, colours, view) {
      let n = 0;
      top.traverse(() => n++);
      n -= holders.size;
      if (n !== count) {
        count = n;
        split(view, colours);
        // Back to the beat being shown
        stage.update(beat, colours, 0, view);
        lay();
      }
      keepUp();
    },

    set,

    pick(raycaster) {
      let best = null;
      for (const mesh of targets) {
        if (!shown(mesh, top)) continue;
        mesh.updateWorldMatrix(true, false);
        if (mesh.isInstancedMesh) mesh.boundingSphere = null;
        for (const hit of raycaster.intersectObject(mesh, false)) {
          if (best && hit.distance >= best.distance) break;
          const piece = mesh.userData.piece ?? (mesh.isInstancedMesh ? mesh.userData.pieces?.[hit.instanceId] : mesh.userData.owners?.[hit.faceIndex]);
          if (!piece?.pick) continue;
          best = { id: owner.get(piece) ?? piece.key, point: hit.point, distance: hit.distance };
          break;
        }
      }
      return best;
    },

    // A piece in the same shape as a thing the player added
    thing(key) {
      const main = all.get(key);
      if (!main) return null;
      const change = changed.get(key) ?? { at: [0, 0, 0], turn: [0, 0, 0], size: [1, 1, 1], colour: null };
      drift(main, a).add(p.fromArray(main.at));
      const at = [0, 1, 2].map((i) => Math.round((a.getComponent(i) + change.at[i]) * 1000) / 1000);
      let usual = [1, 1, 1];
      const mesh = main.mesh ?? main.meshes[0];
      usual = usualColour(mesh, main.tris ?? null);
      return {
        id: key, piece: true, at, home: at.map((n, i) => n - change.at[i]), turn: [...change.turn], size: [...change.size],
        colour: change.colour, gone: Boolean(change.gone), shade: `#${paint.setRGB(...usual.map((n) => Math.min(1, n))).getHexString()}`,
      };
    },

    // The corners of its box as it stands: bit 1 is x, bit 2 is y, bit 4 is z.
    box(key) {
      const main = all.get(key), change = changed.get(key);
      if (!main || change?.gone) return null;
      drift(main, a);
      const moved = a.clone();
      if (change) matrixOf(main, change, edit);
      return Array.from({ length: 8 }, (_, i) => {
        v.fromArray(corner(main.box, i)).add(moved);
        if (change) v.applyMatrix4(edit);
        return v.toArray();
      });
    },

    // Before the level frees what its meshes hold
    dispose: restore,
  };
}
