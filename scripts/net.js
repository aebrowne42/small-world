// How people find their way on one floor of a family home, and over the stairs to the others. plan.js builds on this. No pictures.
import { ITEMS, OPENINGS, SLAB, isWater } from './catalog.js';

export const SIDE = 14, HALF = SIDE / 2;                    // a lot has 14 x 14 cells of one metre
const N = SIDE * 2, STEP = 0.5;                             // people walk on a finer net: one knot every half metre
export const cell = (n) => Math.floor(n + HALF);

// ---- where things are ----
/** Things only get in each other's way within a layer: nobody minds a rug under a table or a lamp above it. */
export const layerOf = (id) => { const o = ITEMS[id]; return o.wall ? 'wall' : o.ceil || o.over ? 'ceil' : o.flat ? 'flat' : o.small ? 'small' : 'floor'; };
/** The ground under a thing: its middle, half its size, and how it is turned. `less` makes it smaller all around. */
export const boxOf = ({ id, x, z, turn = 0, big = 1 }, less = 0) => { const [w, d] = ITEMS[id].size, t = turn * Math.PI / 2, round = (n) => Math.round(n * 1e6) / 1e6; return { x, z, w: w * big / 2 - less, d: d * big / 2 - less, c: round(Math.cos(t)), s: round(Math.sin(t)) }; };
/** How much room a thing needs along x and along z: [wide, deep]. `turn` counts quarter turns, and 0.5 is one eighth. */
export const sizeOf = (t) => { const { w, d, c, s } = boxOf(t); return [2 * (Math.abs(c) * w + Math.abs(s) * d), 2 * (Math.abs(s) * w + Math.abs(c) * d)]; };
/** A spot of a thing, on the lot. */
export const onThing = ({ x, z, turn = 0 }, [a, b]) => { const t = turn * Math.PI / 2, c = Math.cos(t), s = Math.sin(t); return [x + a * c + b * s, z - a * s + b * c]; };
export const within = (b, x, z) => { const u = x - b.x, v = z - b.z; return Math.abs(u * b.c - v * b.s) < b.w && Math.abs(u * b.s + v * b.c) < b.d; };
const reach = (b, x, z) => Math.abs(b.c * x - b.s * z) * b.w + Math.abs(b.s * x + b.c * z) * b.d;
/** Do two boxes touch? They do not if there is a direction in which a gap can be seen between them. */
export function touch(a, b) { for (const q of [a, b]) for (const [x, z] of [[q.c, -q.s], [q.s, q.c]]) if (Math.abs((a.x - b.x) * x + (a.z - b.z) * z) >= reach(a, x, z) + reach(b, x, z)) return false; return true; }
/** An edge as a box without any width. */
export const edgeBox = (e) => (e.k === 'h' ? { x: e.x + 0.5 - HALF, z: e.z - HALF, w: 0.49, d: 0, c: 1, s: 0 } : { x: e.x - HALF, z: e.z + 0.5 - HALF, w: 0, d: 0.49, c: 1, s: 0 });

export class Net {
  /** Knots of the net where nobody can walk: furniture stands there, or water, or there is no floor. */
  get full() {
    if (this.known?.full) return this.known.full; const full = new Uint8Array(N * N);
    for (let n = 0; n < full.length; n++) { const [x, z] = Net.knot(n); if (!this.stands(cell(x), cell(z))) full[n] = 1; }
    for (const t of this.things) { if (layerOf(t.id) !== 'floor') continue; const b = boxOf(t, -0.05); for (let n = 0; n < full.length; n++) if (!full[n]) { const [x, z] = Net.knot(n); if (within(b, x, z)) full[n] = 1; } }
    return (this.known ??= {}).full = full;
  }
  isFull(x, z) { const k = (n) => Math.max(0, Math.min(N - 1, Math.floor((n + HALF) / STEP))); return !!this.full[k(z) * N + k(x)]; }
  static knot(n) { return [(n % N + 0.5) * STEP - HALF, (Math.floor(n / N) + 0.5) * STEP - HALF]; }
  /** Can somebody stand in this cell? Upstairs only where there is a floor, and never in the water. */
  stands(x, z) { return x >= 0 && z >= 0 && x < SIDE && z < SIDE && (this.level ? this.hasFloor(x, z) : !isWater(this.floor[z * SIDE + x])); }
  /** Can somebody go straight from one cell to the next? 0 no, 1 yes, 2 through a door. */
  pass(x0, z0, x1, z1) { if (x0 === x1 && z0 === z1) return 1; const what = x0 !== x1 ? this.get({ k: 'v', x: Math.max(x0, x1), z: z0 }) : this.get({ k: 'h', x: x0, z: Math.max(z0, z1) }); return !what ? 1 : OPENINGS[what]?.door ? 2 : 0; }
  /** A straight line without walls (and, with `free`, without furniture and not too close to a wall). */
  sees(a, b, free = false) {
    const far = Math.hypot(b[0] - a[0], b[1] - a[1]), many = Math.max(1, Math.ceil(far / 0.1)); let cx = cell(a[0]), cz = cell(a[1]);
    for (let n = 0; n <= many; n++) {
      const x = a[0] + (b[0] - a[0]) * n / many, z = a[1] + (b[1] - a[1]) * n / many, px = cell(x), pz = cell(z);
      if (px !== cx && pz !== cz) { if (this.pass(cx, cz, px, cz) !== 1 || this.pass(px, cz, px, pz) !== 1 || this.pass(cx, cz, cx, pz) !== 1 || this.pass(cx, pz, px, pz) !== 1) return false; } else if (this.pass(cx, cz, px, pz) !== 1) return false; cx = px; cz = pz;
      if (!free) continue; const k = Math.floor((z + HALF) / STEP) * N + Math.floor((x + HALF) / STEP); if (this.full[k]) return false;
      for (const [u, w] of [[0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]]) { const ux = x + u, uz = z + w; if (this.pass(px, pz, cell(ux), cell(uz)) !== 1 || this.full[Math.max(0, Math.min(N - 1, Math.floor((uz + HALF) / STEP))) * N + Math.max(0, Math.min(N - 1, Math.floor((ux + HALF) / STEP)))]) return false; }
    }
    return true;
  }
  /** Knots around a spot from where you can reach it: Map of knot to how far it is. */
  around(x, z, most = 1.3, least = 0) { const out = new Map(); for (let n = 0; n < N * N; n++) { if (this.full[n]) continue; const k = Net.knot(n), far = Math.hypot(k[0] - x, k[1] - z); if (far <= most && far >= least && this.sees(k, [x, z])) out.set(n, far); } return out; }
  /** The shortest way from a spot to one of the `goals` (see `around`): a list of spots, or null. */
  path(x, z, goals) {
    if (!goals.size) return null; let begin = -1, least = Infinity;
    for (let n = 0; n < N * N; n++) { if (this.full[n]) continue; const k = Net.knot(n), far = Math.hypot(k[0] - x, k[1] - z); if (far < least && (far < 0.4 || this.sees([x, z], k))) { least = far; begin = n; } }
    if (begin < 0) return null;
    const cost = new Map([[begin, 0]]), from = new Map(), heap = [[0, begin]], done = new Set(); let end = -1;
    // Goes on until the best goal is found. The net is small, so a simple sorted list is quick enough
    let bestEnd = Infinity;
    while (heap.length) {
      const [c, n] = heap.pop(); if (done.has(n)) continue; if (c >= bestEnd) break; done.add(n); if (goals.has(n) && c + goals.get(n) * 2 < bestEnd) { bestEnd = c + goals.get(n) * 2; end = n; }
      const i = n % N, j = Math.floor(n / N);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const u = i + a, w = j + b, m = w * N + u; if ((!a && !b) || u < 0 || w < 0 || u >= N || w >= N || this.full[m] || done.has(m)) continue;
        const X = (q) => q >> 1; if (a && b) { if (this.full[j * N + u] || this.full[w * N + i] || this.pass(X(i), X(j), X(u), X(j)) !== 1 || this.pass(X(u), X(j), X(u), X(w)) !== 1 || this.pass(X(i), X(j), X(i), X(w)) !== 1 || this.pass(X(i), X(w), X(u), X(w)) !== 1) continue; } else if (!this.pass(X(i), X(j), X(u), X(w))) continue;
        const next = c + (a && b ? 1.414 : 1) * STEP; if (next < (cost.get(m) ?? Infinity)) { cost.set(m, next); from.set(m, n); let k = heap.length; while (k > 0 && heap[k - 1][0] < next) k--; heap.splice(k, 0, [next, m]); }
      }
    }
    if (end < 0) return null;
    const knots = [end]; while (from.has(knots[0])) knots.unshift(from.get(knots[0]));
    // Exactly through the middle of doors, and in straight lines everywhere else
    const raw = [{ p: [x, z] }]; knots.forEach((n, k) => { const p = Net.knot(n), q = k ? Net.knot(knots[k - 1]) : null; if (q && this.pass(cell(q[0]), cell(q[1]), cell(p[0]), cell(p[1])) === 2) { const side = cell(p[0]) !== cell(q[0]), mx = side ? Math.round((p[0] + q[0]) / 2) : cell(p[0]) + 0.5 - HALF, mz = side ? cell(p[1]) + 0.5 - HALF : Math.round((p[1] + q[1]) / 2), dx = Math.sign(p[0] - q[0]) * 0.42 * side, dz = Math.sign(p[1] - q[1]) * 0.42 * !side; raw.push({ p: [mx - dx, mz - dz], keep: true }, { p: [mx + dx, mz + dz], keep: true }); } raw.push({ p }); });
    const out = []; for (let k = 0; k < raw.length - 1;) { let to = k + 1; if (!(raw[k].keep && raw[k + 1].keep)) for (let m = k + 2; m < raw.length; m++) { if (this.sees(raw[k].p, raw[m].p, true)) to = m; if (raw[m].keep) break; } out.push(raw[to].p); k = to; }
    return out;
  }

  // ---- stairs ----
  /** All stairs that begin or end on this floor: { thing, to, from, end, way }. `from` is where one steps onto them, `end` where one gets off, on the floor `to`. */
  get stairs() {
    if (this.known?.stairs) return this.known.stairs; const out = [];
    const add = (floor, other, up) => { for (const t of floor?.things ?? []) { const s = ITEMS[t.id].stairs; if (!s || !other) continue; const rise = floor.high + SLAB, all = s.way.map(([x, z, h = 0]) => [...onThing(t, [x, z]), h * rise]); if (!up) all.reverse(); const low = up ? 0 : rise; out.push({ thing: t, to: other, from: all[0].slice(0, 2), end: all.at(-1).slice(0, 2), way: all.slice(1).map(([x, z, h], n) => (n === all.length - 2 ? [x, z, h - low, other.level] : [x, z, h - low])) }); } };
    add(this, this.above, true); add(this.below, this.below, false); return (this.known ??= {}).stairs = out;
  }
  /** The way to a goal on any floor. On stairs a spot also says how high it is, and the last one which floor begins there: [x, z, high, level]. */
  travel(x, z, to, goals, seen = []) {
    if (this === to) { const way = this.path(x, z, goals); if (way) return way; }
    let best = null, least = Infinity;
    for (const s of this.stairs) {
      if (seen.includes(s.thing) || seen.length > 3) continue; const a = this.path(x, z, this.around(...s.from, 0.45)); if (!a) continue; const b = s.to.travel(...s.end, to, goals, [...seen, s.thing]); if (!b) continue;
      const way = [...a, s.from, ...s.way, ...b]; let far = 0, p = [x, z]; for (const q of way) { far += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; } if (far < least) { least = far; best = way; }
    }
    return best;
  }
}
