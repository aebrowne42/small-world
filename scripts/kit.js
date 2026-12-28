// A box of building blocks: walls, roofs, windows and doors are put together into one shape. All sizes are in metres, and the front looks toward +z.
import * as THREE from 'three';
import { GLASS, PLAIN, SHINGLES } from './surface.js';
import { Standing } from './view.js';
import { METRE } from './world.js';

/** What something is made of: a surface, and either a colour of its own or one of the three paints that every copy brings (1, 2 or 3). */
export const stuff = (kind, color = '#ffffff', paint = 0) => ({ kind, color, paint });
export const TRIM = stuff(PLAIN, '#cfccc4');

const v = new THREE.Vector3(), hue = new THREE.Color();

export class Kit {
  constructor() { this.points = []; this.uvs = []; this.colors = []; this.looks = []; this.place = new THREE.Matrix4(); this.count = 0; this.limb = 0; }

  /** Everything that `build` adds is turned (degrees) and moved. */
  at(x, y, z, turn, build) {
    const before = this.place.clone();
    this.place.multiply(new THREE.Matrix4().makeRotationY(turn * Math.PI / 180).setPosition(x, y, z));
    build(this);
    this.place = before;
    return this;
  }
  /** A flat side with three or four corners, counter-clockwise when you look at it. `uvs` are metres on the surface. */
  side(corners, uvs, made, extra = this.limb) {
    hue.set(made.color);
    const c = made.size ? [made.size[0] / 10, made.size[1] / 10, made.bars ?? 0] : [hue.r, hue.g, hue.b];
    for (const n of corners.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      v.fromArray(corners[n]).applyMatrix4(this.place);
      this.points.push(v.x, v.y, v.z); this.uvs.push(...uvs[n]); this.colors.push(...c); this.looks.push(made.kind, made.paint, extra);
    }
    return this;
  }
  /** A box. x, y, z is the middle of its underside. `top` makes it narrower at the top: [width, depth]. */
  box(w, h, d, x, y, z, made, { top = null, lid = made, open = false } = {}) {
    const a = w / 2, b = d / 2, [e, f] = top ? [top[0] / 2, top[1] / 2] : [a, b], shift = top?.[2] ?? 0, up = y + h;
    const low = [[x - a, y, z + b], [x + a, y, z + b], [x + a, y, z - b], [x - a, y, z - b]], high = [[x - e, up, z + f + shift], [x + e, up, z + f + shift], [x + e, up, z - f + shift], [x - e, up, z - f + shift]];
    for (let n = 0; n < 4; n++) {
      const m = (n + 1) % 4, long = n % 2 ? d : w, from = n % 2 ? z : x;
      this.side([low[n], low[m], high[m], high[n]], [[from - long / 2, y], [from + long / 2, y], [from + long / 2, up], [from - long / 2, up]], made);
    }
    if (!open) this.side(high, high.map((p) => [p[0], -p[2]]), lid);
    return this;
  }
  /** A skin around rings of points, such as the body of a car. The first ring is in front (-z). The points go from the left over the top to the right. `made(ring, side)` says what it is made of. */
  loft(rings, made, ends = null) {
    const flat = (list) => list.map((p) => [p[0] + p[2], p[1]]);
    for (let r = 0; r + 1 < rings.length; r++) for (let k = 0; k + 1 < rings[r].length; k++) { const c = [rings[r][k], rings[r + 1][k], rings[r + 1][k + 1], rings[r][k + 1]]; this.side(c, flat(c), made(r, k)); }
    if (ends) for (const ring of [rings[0], [...rings.at(-1)].reverse()]) for (let k = 1; k + 1 < ring.length; k++) { const c = [ring[0], ring[k], ring[k + 1]]; this.side(c, flat(c), ends); }
    return this;
  }
  /** Something round that stands upright, such as an arm: rings from the bottom to the top, each [height, half width, half depth, x, z]. */
  tube(rings, made, sides = 8) {
    const spot = ([y, rx, rz = rx, x = 0, z = 0], k) => { const t = k / sides * Math.PI * 2; return [x + Math.sin(t) * rx, y, z + Math.cos(t) * rz]; };
    for (let k = 0; k < sides; k++) {
      for (let r = 0; r + 1 < rings.length; r++) this.side([spot(rings[r], k), spot(rings[r], k + 1), spot(rings[r + 1], k + 1), spot(rings[r + 1], k)], [[0, 0], [1, 0], [1, 1], [0, 1]], made);
      const top = rings.at(-1); this.side([spot(top, k), spot(top, k + 1), [top[3] ?? 0, top[0], top[4] ?? 0]], [[0, 0], [1, 0], [0, 1]], made);
    }
    return this;
  }
  /** A wheel at the side of a car. */
  wheel(x, z, r = 0.33, wide = 0.22) {
    const out = Math.sign(x), tyre = stuff(PLAIN, '#17181a'), rim = stuff(PLAIN, '#7d8184'), on = (k, far, big = r) => { const t = k / 12 * Math.PI * 2 * -out; return [x + far * out, r + Math.cos(t) * big, z + Math.sin(t) * big]; }, uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (let k = 0; k < 12; k++) {
      this.side([on(k, 0), on(k + 1, 0), on(k + 1, -wide), on(k, -wide)], uv, tyre).side([on(k + 1, 0), on(k, 0), on(k, 0.005, r * 0.6), on(k + 1, 0.005, r * 0.6)], uv, tyre).side([on(k + 1, 0.005, r * 0.6), on(k, 0.005, r * 0.6), [x + out * 0.02, r, z]], uv, rim);
    }
    return this;
  }
  /** Something flat on the ground, such as a path. */
  slab(w, d, x, z, made, high = 0.05) { return this.box(w, high, d, x, 0, z, made); }

  /** A roof with two slopes. The ridge runs along x. `wall` fills the triangles below it. */
  gable(w, d, x, y, z, high, wall, { over = 0.45, thick = 0.16, roof = stuff(SHINGLES, '#555555', 2) } = {}) {
    const half = d / 2, long = w / 2 + over * 0.7, slope = high / half, out = half + over, down = y - over * slope, up = y + high, far = Math.hypot(out, up - down);
    for (const s of [1, -1]) {
      const a = [x - s * long, down + thick, z + s * out], b = [x + s * long, down + thick, z + s * out], c = [x + s * long, up + thick, z], e = [x - s * long, up + thick, z];
      this.side([a, b, c, e], [[0, 0], [long * 2, 0], [long * 2, far], [0, far]], roof);
      const low = (p) => [p[0], p[1] - thick, p[2]];
      this.side([low(a), low(b), b, a], [[0, 0], [1, 0], [1, 1], [0, 1]], TRIM);                       // the edge along the gutter
      this.side([low(e), low(c), low(b), low(a)], [[0, 0], [1, 0], [1, 1], [0, 1]], TRIM);             // what you see from below
      this.side([low(b), low(c), c, b], [[0, 0], [1, 0], [1, 1], [0, 1]], TRIM);                       // the two ends
      this.side([low(e), low(a), a, e], [[0, 0], [1, 0], [1, 1], [0, 1]], TRIM);
      if (wall) this.side(s > 0 ? [[x + w / 2, y, z + half], [x + w / 2, y, z - half], [x + w / 2, up, z]] : [[x - w / 2, y, z - half], [x - w / 2, y, z + half], [x - w / 2, up, z]], [[-half, y], [half, y], [0, up]], wall);
    }
    return this;
  }
  /** A roof with four slopes. */
  hip(w, d, x, y, z, high, { over = 0.45, roof = stuff(SHINGLES, '#555555', 2) } = {}) {
    const a = w / 2 + over, b = d / 2 + over, ridge = Math.max(0, w / 2 - d / 2), up = y + high, far = Math.hypot(b, high);
    this.box(a * 2, 0.16, b * 2, x, y - 0.16, z, TRIM, { open: true });
    for (const s of [1, -1]) {
      this.side([[x - s * a, y, z + s * b], [x + s * a, y, z + s * b], [x + s * ridge, up, z], [x - s * ridge, up, z]], [[-a, 0], [a, 0], [ridge, far], [-ridge, far]], roof);
      this.side([[x + s * a, y, z + s * b], [x + s * a, y, z - s * b], [x + s * ridge, up, z]], [[-b, 0], [b, 0], [0, far]], roof);
    }
    return this;
  }
  /** A window. x is its middle, y its lower edge, z the wall that it sits on. `shop` is a big one with dark bars. */
  window(x, y, z, w, h, { shop = false, frame = TRIM } = {}) {
    if (!shop) this.box(w + 0.24, h + 0.24, 0.07, x, y - 0.12, z + 0.03, frame);
    const f = z + (shop ? 0.03 : 0.075), a = x - w / 2, b = x + w / 2;
    return this.side([[a, y, f], [b, y, f], [b, y + h, f], [a, y + h, f]], [[0, 0], [w, 0], [w, h], [0, h]], { kind: GLASS, color: '#fff', paint: shop ? 1 : 0, size: [w, h] }, ++this.count);
  }
  door(x, y, z, w = 1, h = 2.1, made = stuff(PLAIN, '#5b3a2a', 3)) { this.box(w + 0.26, h + 0.13, 0.07, x, y, z + 0.03, TRIM); return this.box(w, h, 0.05, x, y, z + 0.06, made); }

  /** The same thing, seen in a mirror. */
  mirrored() {
    const k = new Kit();
    for (let i = 0; i < this.points.length / 3; i += 3) for (const n of [i, i + 2, i + 1]) {     // the other way around, or you would look at it from inside
      k.points.push(-this.points[n * 3], this.points[n * 3 + 1], this.points[n * 3 + 2]);
      k.uvs.push(this.uvs[n * 2], this.uvs[n * 2 + 1]);
      for (let c = 0; c < 3; c++) { k.colors.push(this.colors[n * 3 + c]); k.looks.push(this.looks[n * 3 + c]); }
    }
    return k;
  }
  done() {
    const g = new THREE.BufferGeometry(), put = (name, list, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    put('position', this.points, 3); put('uv', this.uvs, 2); put('color', this.colors, 3); put('look', this.looks, 3);
    g.computeVertexNormals();
    return g;
  }
}

/** Many copies of one shape, drawn all at once. set() gets the whole list: [{ matrix, paints: [colour, colour, colour] }, ...] */
export class Herd {
  constructor(parent, shape, material, most = 64) { Object.assign(this, { parent, shape, material, standing: new Standing(), still: 0, count: 0, from: 0 }); this.make(most); }
  make(most) {
    if (this.mesh) { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.dispose(); }
    this.most = most;
    const g = new THREE.BufferGeometry(); g.setIndex(this.shape.index); for (const [name, a] of Object.entries(this.shape.attributes)) g.setAttribute(name, a);
    this.paints = ['paintA', 'paintB', 'paintC'].map((name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3); g.setAttribute(name, a); return a; });
    this.stride = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2); g.setAttribute('stride', this.stride);      // only for things that walk
    this.mesh = new THREE.InstancedMesh(g, this.material, most);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; this.mesh.userData.noShade = !!this.soft;
    this.parent.add(this.mesh);
  }
  /** More room, with everything that is already there. */
  grow() {
    const old = this.mesh.instanceMatrix.array, colors = this.paints.map((p) => p.array), steps = this.stride.array;
    this.make(Math.ceil(this.most * 1.6) + 8);
    this.mesh.instanceMatrix.array.set(old); this.paints.forEach((p, n) => p.array.set(colors[n])); this.stride.array.set(steps); this.from = 0;
  }

  // Things that stand still: put() and take(). `paints` are three THREE.Color.
  put(id, matrix, paints = null) { this.standing.put(id, { matrix, paints }, matrix.elements[12], matrix.elements[14]); }
  take(id) { this.standing.take(id); }

  // In every picture: begin(), then add() or place() what moves, then show(). Only what moves is sent to the graphics card again, as long as the camera sees the same patches of land.
  begin() {
    this.count = 0;
    if (this.standing.changed((t) => this.place(t.matrix, t.paints))) { this.still = this.count; this.from = 0; } else this.count = this.from = this.still;
  }
  place(matrix, paints) {
    if (this.count >= this.most) this.grow();
    const n = this.count++; matrix.toArray(this.mesh.instanceMatrix.array, n * 16);
    if (paints) for (let k = 0; k < 3; k++) paints[k]?.toArray(this.paints[k].array, n * 3);
  }
  /** x, y and z are in metres. */
  add(x, y, z, turn, a, b, c, phase = 0, swing = 0, size = 1) {
    if (this.count >= this.most) this.grow();
    const n = this.count++, m = this.mesh.instanceMatrix.array, o = n * 16, s = METRE * size, u = Math.sin(turn) * s, v = Math.cos(turn) * s, [pa, pb, pc] = this.paints;
    m[o] = v; m[o + 2] = -u; m[o + 5] = s; m[o + 8] = u; m[o + 10] = v; m[o + 12] = x * METRE; m[o + 13] = y * METRE; m[o + 14] = z * METRE; m[o + 15] = 1;
    m[o + 1] = m[o + 3] = m[o + 4] = m[o + 6] = m[o + 7] = m[o + 9] = m[o + 11] = 0;
    a?.toArray(pa.array, n * 3); b?.toArray(pb.array, n * 3); c?.toArray(pc.array, n * 3);
    this.stride.array[n * 2] = phase; this.stride.array[n * 2 + 1] = swing;
  }
  show() {
    const { from, count, mesh } = this;
    mesh.count = count; mesh.visible = count > 0;
    if (count > from) for (const a of [mesh.instanceMatrix, ...this.paints, this.stride]) { a.addUpdateRange(from * a.itemSize, (count - from) * a.itemSize); a.needsUpdate = true; }
  }
}
