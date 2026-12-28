// Tells the ground (ground.js) where your own roads and the lots beside them are. The graphics card cannot go through lists of roads, so they are laid into
// pictures of the map with a dot for every 70 centimetres. After a change only the part around it is done again. Also shows the road you are planning.
import * as THREE from 'three';
import { COLS, ROWS } from './map.js';
import { right } from './lines.js';
import { LOT, METRE } from './world.js';

const FINE = 20, WIDE = COLS * FINE, DEEP = ROWS * FINE, DOT = LOT / FINE, LEFT = COLS * LOT / 2, TOP = ROWS * LOT / 2;       // dots for each square, dots of the whole map, metres for each dot
const FAR = 8.6, ROW = 32, ALL = [0, 0, WIDE - 1, DEEP - 1], half = THREE.DataUtils.toHalfFloat, column = (x) => (x + LEFT) / DOT - 0.5, line = (z) => (z + TOP) / DOT - 0.5;
/** All dots of the map around a spot, but only those within `part` (first column, first line, last column, last line). */
const dots = (x0, z0, x1, z1, far, f, part = ALL) => { const a = Math.max(part[0], Math.ceil(column(x0 - far))), b = Math.min(part[2], Math.floor(column(x1 + far))), c = Math.max(part[1], Math.ceil(line(z0 - far))), d = Math.min(part[3], Math.floor(line(z1 + far))); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) f(j * WIDE + i, (i + 0.5) * DOT - LEFT, (j + 0.5) * DOT - TOP); };

export class OwnGround {
  constructor() {
    const picture = (data, w, h, type, filter) => { const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, type); t.minFilter = t.magFilter = filter; t.needsUpdate = true; return t; }, size = WIDE * DEEP, rows = Math.ceil(COLS * ROWS / ROW) + 8;
    // For each dot of the map: metres to the edge of the asphalt (below 0 is on it), metres to the right of the middle, metres to the middle of a yellow dash, metres to a junction
    this.empty = new Uint16Array([20, 20, 3.5, 60].map(half)); this.roads = new Uint16Array(size * 4); this.roadMap = picture(this.roads, WIDE, DEEP, THREE.HalfFloatType, THREE.LinearFilter);
    // Which lots are here (two, because they can touch), and for each lot: x, z, how it is turned / zone, what stands there, how far it has faded in, luck
    this.lots = new Uint8Array(size * 4); this.lotMap = picture(this.lots, WIDE, DEEP, THREE.UnsignedByteType, THREE.NearestFilter);
    this.data = new Float32Array(ROW * 2 * rows * 4); this.lotData = picture(this.data, ROW * 2, rows, THREE.FloatType, THREE.NearestFilter); this.most = ROW * rows;
    this.near = new Float32Array(size); this.next = new Float32Array(size); this.more = new Float32Array(size * 3); this.chain = new Float32Array(size * 4); this.mine = new Int32Array(size);
    this.number = 0; this.slots = new Map(); this.shown = new Map(); this.lying = new Map(); this.free = [];       // `slots`: the place of a lot in the list, `shown`: roads in the picture, `lying`: lots in the picture
    for (let i = 0; i < this.roads.length; i += 4) this.roads.set(this.empty, i);
  }
  /** A new city: everything is taken out of the pictures. */
  forget() { this.drawRoads({ roads: new Map(), nodes: new Map() }); this.drawLots({ lots: new Map(), offers: new Map() }); }

  /** Lays the roads into the picture, wherever something is different from last time. */
  drawRoads(own) {
    const { near, next, more, chain, mine, roads, shown } = this, other = [...[...shown].filter(([id]) => !own.roads.has(id)).map(([, box]) => box), ...[...own.roads.values()].filter((r) => !shown.has(r.id)).map((r) => r.box)]; if (!other.length) return;
    const edge = (k, f) => f(...other.map((b) => b[k])), part = [Math.max(0, Math.floor(column(edge(0, Math.min) - 14))), Math.max(0, Math.floor(line(edge(1, Math.min) - 14))), Math.min(WIDE - 1, Math.ceil(column(edge(2, Math.max) + 14))), Math.min(DEEP - 1, Math.ceil(line(edge(3, Math.max) + 14)))];
    shown.clear(); for (const r of own.roads.values()) shown.set(r.id, r.box); this.roadMap.needsUpdate = true;
    for (let j = part[1]; j <= part[3]; j++) for (let i = j * WIDE + part[0]; i <= j * WIDE + part[2]; i++) { near[i] = next[i] = 99; roads.set(this.empty, i * 4); }
    const seen = new Set();
    for (const first of own.roads.values()) {
      if (seen.has(first)) continue;
      // Pieces that go on straight through a junction belong together. Only a road that branches off gets round corners
      const todo = [first], touched = []; seen.add(first); const number = ++this.number;
      while (todo.length) {
        const road = todo.pop(), { points, sums, length } = road.line, dash = length / Math.max(1, Math.round(length / 7));
        const ends = [road.a, road.b].map(([id, side]) => { const n = own.nodes.get(id), arms = own.arms.get(id), many = arms.filter(Boolean).length, across = n.square < 0 && side % 2 ? arms[(side + 2) % 4]?.road : null; if (across && !seen.has(across)) { seen.add(across); todo.push(across); } return { junction: n.square >= 0 || many > 2, open: n.square < 0 && many === 1, branch: n.square >= 0 || side % 2 === 0 }; });
        const [x0, z0, x1, z1] = road.box; if (column(x1 + FAR) < part[0] || column(x0 - FAR) > part[2] || line(z1 + FAR) < part[1] || line(z0 - FAR) > part[3]) continue;
        for (let n = 1; n < points.length; n++) {
          const [ax, az] = points[n - 1], [bx, bz] = points[n], dx = bx - ax, dz = bz - az, long = dx * dx + dz * dz, wide = Math.sqrt(long), begin = n === 1 && ends[0].branch, stop = n === points.length - 1 && ends[1].branch;
          dots(Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz), FAR, (i, x, z) => {
            const t = ((x - ax) * dx + (z - az) * dz) / long; if ((begin && t < 0) || (stop && t > 1)) return;
            const u = t < 0 ? 0 : t > 1 ? 1 : t, away = Math.hypot(ax + dx * u - x, az + dz * u - z); if (away > FAR) return;
            if (mine[i] !== number) { mine[i] = number; touched.push(i); chain[i * 4] = 99; }
            if (away >= chain[i * 4]) return;
            const s = sums[n - 1] + u * wide, e = length - s, k = i * 4; chain[k] = away; chain[k + 1] = (x - ax) * -dz + (z - az) * dx > 0 ? away : -away;
            chain[k + 2] = (ends[0].open && s < 6) || (ends[1].open && e < 6) ? 3.5 : Math.abs(s % dash - dash / 2); chain[k + 3] = Math.min(60, ends[0].junction ? s : 60, ends[1].junction ? e : 60);
          }, part);
        }
      }
      for (const i of touched) { const away = chain[i * 4]; if (away < near[i]) { next[i] = near[i]; near[i] = away; for (let k = 0; k < 3; k++) more[i * 3 + k] = chain[i * 4 + 1 + k]; } else if (away < next[i]) next[i] = away; }
    }
    // A bit rounder where two roads meet, and a circle to turn around at open ends
    const put = (i, d) => { roads[i * 4] = half(d); for (let k = 0; k < 3; k++) roads[i * 4 + 1 + k] = half(more[i * 3 + k]); };
    for (let j = part[1]; j <= part[3]; j++) for (let i = j * WIDE + part[0]; i <= j * WIDE + part[2]; i++) if (near[i] < 99) { const a = near[i], b = next[i], h = Math.max(0, 3 - (b - a)) / 3; near[i] = a - h * h * 3 / 4 - 4.5; put(i, near[i]); }
    for (const n of own.nodes.values()) if (n.square < 0 && own.arms.get(n.id).filter(Boolean).length === 1) dots(n.x, n.z, n.x, n.z, FAR, (i, x, z) => { const d = Math.hypot(x - n.x, z - n.z) - 5.2; if (d < near[i]) { if (near[i] > 90) more.set([20, 3.5, 60], i * 3); near[i] = d; put(i, d); } }, part);
  }
  /** Lays the lots beside them into the other picture. */
  drawLots(own) {
    const { lots, slots, data, lying, free } = this, now = new Map([...own.lots.values(), ...own.offers.values()].map((l) => [`${l.x} ${l.z} ${l.turn}`, l])); slots.clear();
    for (const [key, { x, z, slot }] of lying) {
      if (now.has(key)) continue; lying.delete(key); free.push(slot);
      dots(x, z, x, z, FAR + 2, (i) => { for (const k of [i * 4, i * 4 + 2]) if (lots[k] === (slot & 255) && lots[k + 1] === slot >> 8) lots[k] = lots[k + 1] = 0; });
    }
    for (const [key, l] of now) {
      const old = lying.get(key), c = Math.cos(l.turn), s = Math.sin(l.turn), slot = old?.slot ?? free.pop() ?? lying.size + 1; if (slot >= this.most) break;
      slots.set(l.i, slot); data.set([l.x, l.z, c, s, 0, 0, 1, (l.i * 0.618034) % 1], slot * 8); if (old) continue; lying.set(key, { x: l.x, z: l.z, slot });
      dots(l.x, l.z, l.x, l.z, FAR + 2, (i, x, z) => { const dx = x - l.x, dz = z - l.z; if (Math.max(Math.abs(dx * c - dz * s), Math.abs(dx * s + dz * c)) > LOT / 2 + 0.55) return; const k = i * 4 + (lots[i * 4] || lots[i * 4 + 1] ? 2 : 0); lots[k] = slot & 255; lots[k + 1] = slot >> 8; });
    }
    this.lotMap.needsUpdate = this.lotData.needsUpdate = true;
  }
  /** What is on one lot: its zone, 0 nothing 1 building site 2 building, how far it has faded in. */
  set(i, zone, state, fade) { const slot = this.slots.get(i); if (slot) { this.data.set([zone, state, fade], slot * 8 + 4); this.lotData.needsUpdate = true; } }
}

/** The road that you are planning, and roads that "Clear" would take away: a see-through ribbon just above the ground. */
export class Ribbon {
  constructor(parent) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.mesh.raycast = () => {}; this.mesh.userData.noShade = true; this.mesh.renderOrder = 2; parent.add(this.mesh); this.show([], [], new THREE.Color());
  }
  /** `lines` are drawn as wide as a street, and `spots` as round dots. */
  show(lines, spots, { r, g, b }) {
    const at = [], ink = [], put = (x, z, y, a) => { at.push(x * METRE, y * METRE, z * METRE); ink.push(r, g, b, a); }, four = (p, q, s, t, y, a) => { for (const [x, z] of [p, q, s, q, t, s]) put(x, z, y, a); };
    for (const l of lines) {
      const all = l.points.map((p, n) => ({ p, side: right(l.dir(l.sums[n])) })), to = ({ p, side }, v) => [p[0] + side[0] * v, p[1] + side[1] * v];
      for (let n = 1; n < all.length; n++) for (const [v, w, y, a] of [[-4.5, 4.5, 0.15, 0.42], [-4.8, -4.4, 0.2, 0.95], [4.4, 4.8, 0.2, 0.95]]) four(to(all[n - 1], v), to(all[n - 1], w), to(all[n], v), to(all[n], w), y, a);
    }
    for (const [x, z] of spots) for (let n = 0; n < 24; n++) { const [a, b2] = [n, n + 1].map((k) => k / 24 * Math.PI * 2), on = (t, far) => [x + Math.cos(t) * far, z + Math.sin(t) * far]; four(on(a, 0), on(a, 1.5), on(b2, 0), on(b2, 1.5), 0.25, 0.95); four(on(a, 5), on(a, 5.5), on(b2, 5), on(b2, 5.5), 0.25, 0.95); }
    if (!at.length) for (let n = 0; n < 3; n++) put(0, 0, -9, 0);       // never empty, so that the graphics card has it ready from the beginning
    const shape = new THREE.BufferGeometry(); shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('color', new THREE.Float32BufferAttribute(ink, 4)); this.mesh.geometry.dispose(); this.mesh.geometry = shape;
  }
}
