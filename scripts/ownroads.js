// The roads that you build yourself: where they may go, how they meet other streets, and the lots beside them. Rules only, no pictures.
// Everything is in metres. A road goes from one node to another. A node is an end, a junction, or a square of a street that has built itself.
// Seen from a node, its four sides are 0 north, 1 east, 2 south, 3 west, the same as for the squares of the map. For a junction in the middle of
// your road, west and east are the road itself, and north and south are what branches off, always at a right angle.
import { COLS, MAIN_ROW, NONE, ROWS, at, inside, xOf, zOf } from './map.js';
import { Line, add, angle, arc, crossings, curve, right, round, tightest, unit } from './lines.js';
import { waysOf } from './streets.js';
import { LOT, middleOf } from './world.js';

export const REACH = 7;                    // so far a junction reaches from its middle
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]], NORTH = 0, EAST = 1, SOUTH = 2, WEST = 3;
const BESIDE = 6.7, BEND = 14, TIGHT = 11;     // half the width of a road with its sidewalks, how round corners are made, and the tightest bend there may be
const SHORT = 2 * REACH + 8;                   // the shortest road there can be
const EDGE = [COLS * LOT / 2, ROWS * LOT / 2], BAND = 21;        // the borders of the map, and how much room the highway needs
export const OWN_LOTS = 100000;                   // lots beside your roads have numbers from here on

/** The square of the map under a spot, or -1. */
export const squareOf = (x, z) => { const c = Math.floor(x / LOT + COLS / 2), r = Math.floor(z / LOT + ROWS / 2); return inside(c, r) ? at(c, r) : -1; };
/** How far a spot is from a lot that may be turned. 0 is inside. */
const offLot = (l, x, z) => { const dx = x - l.x, dz = z - l.z, c = Math.cos(l.turn), s = Math.sin(l.turn); return Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - LOT / 2), Math.max(0, Math.abs(dx * s + dz * c) - LOT / 2)); };
/** Some points all over a lot. */
export const spots = (l, half = 6.6, many = 5) => { const out = [], c = Math.cos(l.turn), s = Math.sin(l.turn); for (let a = 0; a < many; a++) for (let b = 0; b < many; b++) { const x = (a / (many - 1) * 2 - 1) * half, z = (b / (many - 1) * 2 - 1) * half; out.push([l.x + x * c + z * s, l.z - x * s + z * c]); } return out; };
/** Do two lots lie on top of each other? */
const overlap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < LOT * 1.42 && ![a.turn, a.turn + Math.PI / 2, b.turn, b.turn + Math.PI / 2].some((t) => {
  const c = Math.cos(t), s = Math.sin(t), wide = (l) => (Math.abs(Math.cos(l.turn - t)) + Math.abs(Math.sin(l.turn - t))) * LOT / 2; return Math.abs((a.x - b.x) * c - (a.z - b.z) * s) > wide(a) + wide(b) - 0.5; });

export class OwnRoads {
  /** `city` has to know which streets there are and what is built where. */
  constructor(city) { Object.assign(this, { city, nodes: new Map(), roads: new Map(), lots: new Map(), offers: new Map(), covered: new Set(), next: 1, nextLot: OWN_LOTS }); }

  // ---- nodes ----
  /** The way out of a node on one side. */
  out(node, side) { if (node.square >= 0) return SIDES[side]; const [x, z] = node.way; return [[z, -x], [x, z], [-z, x], [-x, -z]][side]; }
  /** What is on each side of a node: { road, end }. `end` says which end of the road it is. */
  look() {
    this.arms = new Map([...this.nodes.keys()].map((id) => [id, []]));
    for (const road of this.roads.values()) { road.line ??= new Line(road.points); [road.a, road.b].forEach(([node, side], end) => { this.arms.get(node)[side] = { road, end }; }); }
  }
  anchor(square) { for (const n of this.nodes.values()) if (n.square === square) return n; return null; }
  /** The sides of a square where one of your roads begins, added up like in streets.js. */
  bits(square) { const n = this.nodes.size && this.anchor(square); return n ? this.arms.get(n.id).reduce((sum, a, side) => sum | (a ? 1 << side : 0), 0) : 0; }
  get squares() { return [...this.nodes.values()].filter((n) => n.square >= 0).map((n) => n.square); }

  // ---- where the mouse points ----
  /** What a click at this spot would connect to: a street, one of your roads, or nothing. */
  find(x, z) {
    let best = null, least = 10;
    for (const n of this.nodes.values()) { const d = Math.hypot(n.x - x, n.z - z); if (n.square < 0 && d < least && this.exits({ node: n }).length) { least = d; best = { node: n, x: n.x, z: n.z }; } }
    if (best) return best;
    for (const road of this.roads.values()) {
      const b = road.box; if (x < b[0] - 8 || x > b[2] + 8 || z < b[1] - 8 || z > b[3] + 8) continue;
      const { s, away } = road.line.near(x, z); if (away > 8 || road.line.length < 2 * SHORT) continue;
      const hold = (n) => Math.max(SHORT, Math.min(road.line.length - SHORT, n)), gap = (n) => [1, -1].some((v) => ![...this.lots.values()].some((l) => l.road === road.id && l.side === v && Math.abs(l.s - n) < LOT / 2 + BESIDE - 0.4 && this.city.places.has(l.i)));
      const t = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8].map((n) => hold(s + n)).find(gap) ?? hold(s), [px, pz] = road.line.at(t); return { road, s: t, x: px, z: pz };
    }
    if (Math.abs(z) < BAND) { const col = Math.max(0, Math.min(COLS - 1, Math.round((x / LOT + (COLS - 1) / 2) / 7) * 7)); return { high: col, x: middleOf(at(col, MAIN_ROW))[0], z: 0 }; }
    const i = squareOf(x, z); if (this.city.streets.has(i)) { const [px, pz] = middleOf(i); return { square: i, x: px, z: pz }; }
    return { x: Math.max(-EDGE[0] + 8, Math.min(EDGE[0] - 8, x)), z: Math.max(-EDGE[1] + 8, Math.min(EDGE[1] - 8, z)) };
  }
  /** All ways in which a road can leave such a spot. */
  exits({ node, road, s, high, square }) {
    const { streets } = this.city;
    if (node) {
      const arms = this.arms.get(node.id), used = [0, 1, 2, 3].filter((k) => arms[k]); let sides = [0, 1, 2, 3].filter((k) => !arms[k]);
      if (used.length === 1) sides = [(used[0] + 2) % 4];       // an open end goes straight on
      return sides.map((side) => ({ node, side, x: node.x, z: node.z, dir: this.out(node, side), open: used.length === 1 ? arms[used[0]] : null }));
    }
    if (road) { const [x, z] = road.line.at(s), r = right(road.line.dir(s)); return [{ road, side: SOUTH, x, z, dir: r }, { road, side: NORTH, x, z, dir: [-r[0], -r[1]] }]; }
    if (high !== undefined) return [NORTH, SOUTH].flatMap((side) => this.exits({ square: at(high, MAIN_ROW + (side ? 1 : -1)), fresh: true }).filter((e) => e.side === side));
    if (square >= 0) {
      const taken = waysOf(streets, square) | this.bits(square), c = xOf(square), r = zOf(square), [x, z] = middleOf(square);
      return SIDES.flatMap((dir, side) => { const a = c + dir[0], b = r + dir[1]; return taken & (1 << side) || !inside(a, b) || Math.abs(b - MAIN_ROW) < 1 || (Math.abs(r - MAIN_ROW) === 1 && side % 2) ? [] : [{ square, side, x, z, dir }]; });
    }
    return [];
  }
  exit(spot, toward) {
    const all = this.exits(spot); if (!all.length) return spot.node || spot.road || spot.square >= 0 || spot.high !== undefined ? null : { x: spot.x, z: spot.z, dir: null };
    const score = (e) => { const [x, z] = unit(toward.x - e.x, toward.z - e.z); return x * e.dir[0] + z * e.dir[1]; };
    return all.sort((a, b) => score(b) - score(a))[0];
  }

  // ---- the shape of a new road ----
  /** Gives { a, b, line } or { why } when it is not possible. */
  shape(from, to, curved) {
    const a = this.exit(from, to), b = this.exit(to, from), end = (e) => [e.x, e.z]; if (!a || !b) return { why: 'No side of this junction is free' };
    const far = Math.hypot(a.x - b.x, a.z - b.z), sharp = { why: 'This bend is too sharp' }; if (far < SHORT) return { why: 'Too short' };
    let points;
    if (curved && (a.dir || b.dir)) {
      const p = a.dir ? add(end(a), a.dir, REACH) : end(a), q = b.dir ? add(end(b), b.dir, REACH) : end(b), back = (d) => [-d[0], -d[1]];
      const wide = (d, from, to) => Math.abs(angle(d, [to[0] - from[0], to[1] - from[1]])) > 1.75; if ((a.dir && wide(a.dir, p, q)) || (b.dir && wide(b.dir, q, p))) return sharp;
      points = [...(a.dir ? [end(a)] : []), ...(a.dir && b.dir ? curve(p, a.dir, q, back(b.dir)) : a.dir ? arc(p, a.dir, q) : arc(q, b.dir, p).reverse()), ...(b.dir ? [end(b)] : [])];
    } else {
      // A straight line. Where it leaves a street it goes a few metres straight out first, and then around a soft corner
      const list = [end(a), end(b)], corner = (e, other) => {
        if (!e.dir) return null;
        // An open end: go back a bit, so that the corner is where you have clicked
        const tail = e.open ? this.straightTail(e.open) : 0; let at = end(e), t = 0;
        for (let n = 0; n < 4; n++) { const turn = Math.abs(angle(e.dir, [other[0] - at[0], other[1] - at[1]])); if (turn < 0.03) return { at: null }; if (turn > 2) return { bad: true }; t = BEND * Math.tan(turn / 2) + 0.1; if (tail > REACH + t + SHORT) { at = end(e); break; } at = add(end(e), e.dir, REACH + t); }
        const cut = tail > REACH + t + SHORT ? REACH + t : 0; return { at, cut };
      };
      const ca = corner(a, end(b)), cb = corner(b, ca?.at ?? end(a)); if (ca?.bad || cb?.bad) return sharp;
      if (cb?.at) list.splice(1, 0, cb.at); if (ca?.at) list.splice(1, 0, ca.at);
      if (ca?.cut) { a.cut = ca.cut; list[0] = add(end(a), a.dir, -ca.cut); } if (cb?.cut) { b.cut = cb.cut; list[list.length - 1] = add(end(b), b.dir, -cb.cut); }
      points = round(list, BEND);
    }
    const raw = new Line(points), line = new Line(raw.part(0, raw.length, 2)); if (tightest(line) < TIGHT) return sharp;
    return { a, b, line };
  }
  /** How long the last straight piece at this end of a road is. */
  straightTail({ road, end }) { const { line } = road, L = line.length, d = line.dir(end ? L - 1 : 1); let s = 2; for (; s < L; s += 2) if (Math.abs(angle(d, line.dir(end ? L - s : s))) > 0.02) break; return Math.min(s, L) - 2; }

  /**
   * Plans a road from one spot to another (both come from `find`). Where it crosses a street, it gets a junction.
   * Gives { parts, why, drop }: the pieces of the road, what is wrong with it (null when all is well), and the empty lots that have to go.
   */
  plan(from, to, curved, depth = 0) {
    if (!depth && !curved && !to.node && !to.road && to.square === undefined && to.high === undefined) {      // nearly along the map, or nearly halfway between: then exactly so
      const dx = to.x - from.x, dz = to.z - from.z, a = Math.atan2(dz, dx), b = Math.round(a / (Math.PI / 4)) * Math.PI / 4, far = Math.hypot(dx, dz); if (Math.abs(a - b) < 0.06) to = { x: from.x + Math.cos(b) * far, z: from.z + Math.sin(b) * far };
    }
    const s = this.shape(from, to, curved); if (s.why) return { parts: [], why: s.why, drop: [] };
    const hit = depth < 8 && this.crossing(s, from, to);
    if (hit?.why) return { parts: [s], why: hit.why, drop: [] };
    if (!hit) { const { why, drop } = this.check(s); return { parts: [s], why, drop }; }
    const one = this.plan(from, hit, curved, depth + 1), two = this.plan(hit, to, curved, depth + 1); let why = one.why ?? two.why;
    const p = one.parts.at(-1)?.b, q = two.parts[0]?.a; if (!why && p.side === q.side && p.square === q.square) why = 'This bend is too sharp';
    if (!why) for (const x of one.parts.slice(0, -1)) for (const y of two.parts) if (crossings(x.line, y.line).length) why = 'The road would run into itself';
    return { parts: [...one.parts, ...two.parts], why, drop: [...one.drop, ...two.drop] };
  }
  /** The first street that a new road crosses on its way. */
  crossing({ a, b, line }, from, to) {
    const { streets } = this.city, L = line.length, begin = a.dir ? REACH + 1 : 0, stop = L - (b.dir ? REACH + 1 : 0); let hit = null, first = stop;
    const box = [0, 1].map((k) => Math.min(...line.points.map((p) => p[k]))).concat([0, 1].map((k) => Math.max(...line.points.map((p) => p[k])))), apart = (o) => o[0] > box[2] || o[2] < box[0] || o[1] > box[3] || o[3] < box[1];
    for (const road of this.roads.values()) if (!apart(road.box)) for (const [s, t] of crossings(line, road.line)) if (s > begin && s < first) { first = s; hit = this.find(...road.line.at(t)); if (!hit.node && !hit.road) hit = { why: 'Too close to another junction' }; }
    for (let s = begin; s < first; s += 1) {
      const [x, z] = line.at(s);
      if (Math.abs(z) < BAND - 0.5) { if (Math.sign(from.z || a.dir?.[1]) === Math.sign(to.z || b.dir?.[1])) return { why: 'Too close to the highway' }; const f = this.find(x, 0); return f; }
      const i = squareOf(x, z); if (!streets.has(i) || i === a.square || i === b.square) continue;
      // Over the street at a square where both sides are free. If there is none here, the next one will do
      const ways = waysOf(streets, i), across = Math.abs(line.dir(s)[1]) > Math.abs(line.dir(s)[0]), step = across ? [1, 0] : [0, 1];
      for (const n of [0, 1, -1, 2, -2]) { const c = xOf(i) + step[0] * n, r = zOf(i) + step[1] * n, j = at(c, r); if (!inside(c, r) || !streets.has(j)) continue; const free = this.exits({ square: j }).map((e) => e.side); if (free.includes(across ? 0 : 1) && free.includes(across ? 2 : 3)) { const [px, pz] = middleOf(j); return { square: j, x: px, z: pz }; } }
      return { why: ways ? 'It cannot cross the street here' : 'Too close to another street' };
    }
    return hit;
  }
  /** Is there room for this road? */
  check({ a, b, line }) {
    const { streets, places } = this.city, L = line.length, drop = new Set(), no = (why) => ({ why, drop: [] }); if (L < SHORT) return no('Too short');
    const begin = a.square >= 0 ? REACH + 0.5 : a.dir ? 0 : -REACH, stop = L - (b.square >= 0 ? REACH + 0.5 : b.dir ? 0 : -REACH);
    for (let s = begin; s <= stop; s += 2) {
      const [x, z] = line.at(s), r = right(line.dir(s));
      for (const v of [-BESIDE, -BESIDE / 2, 0, BESIDE / 2, BESIDE]) {
        const px = x + r[0] * v, pz = z + r[1] * v, i = squareOf(px, pz); if (i < 0) return no('The map ends here');
        if (Math.abs(pz) < BAND - 0.4) return no('Too close to the highway'); if (streets.has(i)) return no('Too close to another street');
        if (places.has(i)) return no('A building is in the way'); if (this.city.zone[i] !== NONE) drop.add(i);
      }
      for (const l of this.lots.values()) if (Math.abs(l.x - x) < 20 && Math.abs(l.z - z) < 20 && offLot(l, x, z) < BESIDE - 0.4) { if (places.has(l.i)) return no('A building is in the way'); drop.add(l.i); }
      for (const road of this.roads.values()) {
        const mine = (e, far) => e.road === road || (e.node && [road.a[0], road.b[0]].includes(e.node.id)) ? far < 2 * REACH + 4 + (e.cut ?? 0) * 1.3 : false; if (mine(a, s) || mine(b, L - s)) continue;
        const [bx0, bz0, bx1, bz1] = road.box; if (x < bx0 - 14 || x > bx1 + 14 || z < bz0 - 14 || z > bz1 + 14) continue;
        if (road.line.near(x, z).away < 2 * REACH - 0.5) return no('Too close to another road');
      }
    }
    for (let s = 0; s < L; s += 4) for (let t = s + 40; t < L; t += 4) { const p = line.at(s), q = line.at(t); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 2 * REACH) return no('The road would run into itself'); }
    return { why: null, drop: [...drop] };
  }

  // ---- building and removing ----
  /** Really builds what `plan` has worked out. Gives the node at its end. */
  build({ parts }) {
    let last = null;
    for (const { a, b, line } of parts) {
      const p = this.settle(a, line.dir(0), 0), q = this.settle(b, line.dir(line.length), 1), points = line.points.map(([x, z]) => [Math.round(x * 100) / 100, Math.round(z * 100) / 100]);
      this.add({ a: p, b: q, points }); last = this.nodes.get(q[0]);
    }
    return last;
  }
  add(road) { road.id = this.next++; road.line = new Line(road.points); road.box = [0, 1].map((k) => Math.min(...road.points.map((p) => p[k]))).concat([0, 1].map((k) => Math.max(...road.points.map((p) => p[k])))); this.roads.set(road.id, road); this.look(); return road; }
  /** Finds or makes the node for one end of a new road: [number of the node, side]. */
  settle(e, dir, end) {
    if (e.node) { if (e.cut) this.shorten(e); return [e.node.id, e.side]; }
    if (e.square >= 0) return [(this.anchor(e.square) ?? this.node({ square: e.square, x: e.x, z: e.z, way: [1, 0] })).id, e.side];
    if (!e.dir) return [this.node({ square: -1, x: e.x, z: e.z, way: dir }).id, end ? WEST : EAST];
    const side = (way) => { const r = right(way); return r[0] * e.dir[0] + r[1] * e.dir[1] > 0 ? SOUTH : NORTH; };
    for (const n of this.nodes.values()) if (n.square < 0 && Math.hypot(n.x - e.x, n.z - e.z) < 0.5) return [n.id, side(n.way)];      // the piece before has made it already
    let best = null; for (const road of this.roads.values()) { const n = road.line.near(e.x, e.z); if (!best || n.away < best.away) best = { road, ...n }; }
    const way = best.road.line.dir(best.s); return [this.split(best.road, best.s).id, side(way)];
  }
  node(n) { n.id = this.next++; this.nodes.set(n.id, n); this.look(); return n; }
  /** Cuts a road in two, with a new node in between. */
  split(road, s) {
    const { line } = road, [x, z] = line.at(s), n = this.node({ square: -1, x, z, way: line.dir(s) }); this.roads.delete(road.id);
    const one = this.add({ a: road.a, b: [n.id, WEST], points: line.part(0, s, 2) }), two = this.add({ a: [n.id, EAST], b: road.b, points: line.part(s, line.length, 2) });
    for (const l of this.lots.values()) if (l.road === road.id) { if (l.s < s) l.road = one.id; else { l.road = two.id; l.s -= s; } }
    return n;
  }
  /** Moves an open end back, because the next corner begins there. */
  shorten({ node, cut }) {
    const { road, end } = this.arms.get(node.id).find(Boolean);
    const L = road.line.length, points = end ? road.line.part(0, L - cut, 2) : road.line.part(cut, L, 2); this.roads.delete(road.id);
    const next = this.add({ a: road.a, b: road.b, points }); [node.x, node.z] = end ? points.at(-1) : points[0];
    for (const l of this.lots.values()) if (l.road === road.id) { l.road = next.id; if (!end) l.s -= cut; }
  }
  /** Takes roads away, and the lots beside them. (City has torn down the buildings before.) */
  remove(ids) {
    for (const id of ids) { this.roads.delete(id); for (const l of [...this.lots.values()]) if (l.road === id) this.lots.delete(l.i); }
    this.look();
    for (const n of [...this.nodes.values()]) {
      const arms = this.arms.get(n.id), used = [0, 1, 2, 3].filter((k) => arms[k]); if (!used.length) { this.nodes.delete(n.id); continue; }
      if (used.length === 1 && n.square < 0 && used[0] !== WEST) {      // an open end: its road comes from the west
        const { road, end } = arms[used[0]], d = this.out(n, used[0]); n.way = [-d[0], -d[1]]; if (end) road.b = [n.id, WEST]; else road.a = [n.id, WEST];
      }
    }
    this.look();
  }
  /** Your roads in a rectangle: those of which most lies inside. */
  inside(x0, z0, x1, z1) { return [...this.roads.values()].filter((r) => { const p = r.line.points; return p.filter(([x, z]) => x >= x0 && x <= x1 && z >= z0 && z <= z1).length > p.length * 0.55; }).map((r) => r.id); }
  /** The zoned lot under a spot, or -1. */
  lotAt(x, z) { for (const l of this.lots.values()) if (offLot(l, x, z) === 0) return l.i; return -1; }
  /** Is there a road or a zoned lot so close that no tree can stand here? */
  blocks(x, z) { for (const r of this.roads.values()) { const [a, b, c, d] = r.box; if (x > a - 8 && x < c + 8 && z > b - 8 && z < d + 8 && r.line.near(x, z).away < 7.6) return true; } for (const l of this.lots.values()) if (offLot(l, x, z) < 0.8) return true; return false; }
  under(x, z) { for (const r of this.roads.values()) if (r.line.near(x, z).away < 5) return r.id; return 0; }

  // ---- what is connected ----
  /** Numbers of the squares that hang together through your roads, for each group of roads: [{ nodes, squares }, ...] */
  groups() {
    const seen = new Set(), out = [];
    for (const n of this.nodes.keys()) {
      if (seen.has(n)) continue; const todo = [n], nodes = []; seen.add(n);
      while (todo.length) { const id = todo.pop(); nodes.push(id); for (const arm of this.arms.get(id)) if (arm) for (const [m] of [arm.road.a, arm.road.b]) if (!seen.has(m)) { seen.add(m); todo.push(m); } }
      out.push({ nodes, squares: nodes.map((id) => this.nodes.get(id).square).filter((i) => i >= 0) });
    }
    return out;
  }

  // ---- lots beside the roads ----
  /** Squares of the map where one of your roads or lots is, so that nothing else can be built there. Has to be called after every change. */
  cover() {
    const { covered } = this; covered.clear(); this.look(); this.stamp = (this.stamp ?? 0) + 1;       // `stamp` tells the pictures that something is different
    for (const { line, a, b } of this.roads.values()) {
      const open = ([id]) => this.arms.get(id).filter(Boolean).length === 1 && this.nodes.get(id).square < 0;
      for (let s = open(a) ? -REACH : 0; s <= line.length + (open(b) ? REACH : 0); s += 2) { const [x, z] = line.at(s), r = right(line.dir(s)); for (const v of [-BESIDE, -BESIDE / 2, 0, BESIDE / 2, BESIDE]) covered.add(squareOf(x + r[0] * v, z + r[1] * v)); }
    }
    for (const n of this.nodes.values()) if (n.square >= 0) this.arms.get(n.id).forEach((arm, side) => { if (arm) covered.add(at(xOf(n.square) + SIDES[side][0], zOf(n.square) + SIDES[side][1])); });
    for (const l of this.lots.values()) for (const [x, z] of spots(l)) covered.add(squareOf(x, z));
    for (const n of this.nodes.values()) if (n.square >= 0) covered.delete(n.square);
    covered.delete(-1);
  }
  /** Finds all places beside your roads where one more lot fits. `joined`: numbers of the nodes with a way to the highway. */
  offer(joined) {
    const { offers, city } = this, near = new Map(), key = (x, z) => Math.floor(x / 20) * 1000 + Math.floor(z / 20); offers.clear();
    for (const { line } of this.roads.values()) for (let s = 0; s <= line.length; s += 2) { const p = line.at(s), k = key(...p); if (!near.has(k)) near.set(k, []); near.get(k).push(p); }
    const around = (x, z, f) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const list = near.get(key(x + a * 20, z + b * 20)); if (list && !list.every(f)) return false; } return true; };
    const all = new Map(), lie = (l) => { const k = key(l.x, l.z); if (!all.has(k)) all.set(k, []); all.get(k).push(l); }, free = (l) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const list = all.get(key(l.x + a * 20, l.z + b * 20)); if (list) for (const o of list) if (overlap(o, l)) return false; } return true; }, fits = (l) => {
      if (!free(l)) return false;
      for (const [x, z] of spots(l)) { const i = squareOf(x, z); if (i < 0 || Math.abs(z) < BAND || city.streets.has(i) || city.zone[i] !== NONE) return false; }
      return around(l.x, l.z, ([x, z]) => offLot(l, x, z) > REACH - 0.75);
    };
    for (const l of this.lots.values()) lie(l);
    for (const road of this.roads.values()) {
      if (!joined.has(road.a[0])) continue;
      const { line } = road, branch = ([id, side], v) => { const n = this.nodes.get(id), arms = this.arms.get(id); return n.square >= 0 || side % 2 === 0 || arms[(side === EAST) === v > 0 ? SOUTH : NORTH]; };      // does another road begin on this side?
      const branchB = ([id, side], v) => { const n = this.nodes.get(id), arms = this.arms.get(id); return n.square >= 0 || side % 2 === 0 || arms[(side === WEST) === v > 0 ? SOUTH : NORTH]; };
      for (const v of [1, -1]) {
        const stop = line.length - (branchB(road.b, v) ? REACH : 0);
        for (let s = (branch(road.a, v) ? REACH : 0) + LOT / 2; s <= stop - LOT / 2 + 0.01;) {
          // Inside of a bend the lots need more room at the back, so they stand farther apart
          const d = line.dir(s), turn = angle(line.dir(s - 6), line.dir(s + 6)) / 12 * v, more = turn > 0.001 ? Math.min(1, 24.5 / Math.max(5, 1 / turn - 7)) : 0, [x, z] = add(line.at(s), right(d), v * (LOT + more));
          const l = { x, z, turn: Math.atan2(d[1] * v, -d[0] * v), road: road.id, s, side: v };
          if (fits(l)) { l.i = this.nextLot++; offers.set(l.i, l); lie(l); s += LOT / Math.max(0.3, turn > 0 ? 1 - 21 * turn : 1); } else s += 1;
        }
      }
    }
  }

  // ---- saving ----
  toJSON() { return { next: this.next, nextLot: this.nextLot, nodes: [...this.nodes.values()], roads: [...this.roads.values()].map(({ id, a, b, points }) => ({ id, a, b, points })), lots: [...this.lots.values()] }; }
  load(saved) {
    if (!saved) return;
    for (const n of saved.nodes) this.nodes.set(n.id, n);
    for (const r of saved.roads) { this.next = r.id; this.add(r); }
    for (const l of saved.lots) this.lots.set(l.i, l);
    this.next = saved.next; this.nextLot = saved.nextLot; this.look();
  }
}
