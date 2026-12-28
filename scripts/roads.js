// The streets as a driver sees them: which square leads to which, the exact line through each square, and the quickest way to a place.
// Roads that you have built yourself are cut into pieces of about 14 metres, which work like squares: west is where the road begins, east where it ends.
// `at(u, v)` of a square or piece gives the spot u metres along the street from its middle and v metres to the right (south), and `uv(x, z)` does the opposite.
// Everything here is in metres. x goes to the east (right on the map), z to the south (down), and 0, 0 is the middle of the map.
import { COLS, MAIN_ROW, ROWS, at, facing, xOf, zOf } from './map.js';
import { Axis, Line, add as add2, angle, bend, glide, meet, right } from './lines.js';
import { REACH } from './ownroads.js';
import { LOT, middleOf } from './world.js';

export const NORTH = 0, EAST = 1, SOUTH = 2, WEST = 3, SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export const LANE = 1.45, CURB = 3.5;                 // how far from the middle of a street cars drive, and where they park
export const LEFT = 1.5, INNER = 5, OUTER = 8.6;      // the lanes of the highway: a short one to turn left, and two to drive on
export const BEYOND = 32, HIGH = COLS * ROWS + 100;   // squares of the highway have the number HIGH + column. It goes on outside of the map for so many squares
export const ENDS = [HIGH - BEYOND, HIGH + COLS - 1 + BEYOND];
const STREET_SPEED = 12.5, HIGHWAY_SPEED = 25;        // metres in a second

/** Around in a circle at a dead end. */
const around = (spot, half, a, b, r = 3.2, soft = (t) => t * t * (3 - 2 * t)) => [...Array.from({ length: 6 }, (_, n) => spot(-half + n / 6 * half, a + (r - a) * soft(n / 6))), ...Array.from({ length: 13 }, (_, n) => spot(r * Math.sin(n / 12 * Math.PI), r * Math.cos(n / 12 * Math.PI))), ...Array.from({ length: 6 }, (_, n) => spot(-(n + 1) / 6 * half, -r + (r - b) * soft((n + 1) / 6)))];
/** Seen from somebody who comes in at side `from`: 1 is to the left, 2 straight on, 3 to the right, 0 back again. */
export const turnOf = (from, to) => (to - from + 4) % 4;

/** A list that always gives back the smallest one first. */
class Heap {
  constructor() { this.all = []; }
  push(cost, key) { const { all } = this; let n = all.push([cost, key]) - 1; while (n && all[(n - 1) >> 1][0] > all[n][0]) { const p = (n - 1) >> 1; [all[p], all[n]] = [all[n], all[p]]; n = p; } }
  pop() {
    const { all } = this, first = all[0], last = all.pop();
    if (all.length) { all[0] = last; for (let n = 0; ;) { let m = n; for (const k of [2 * n + 1, 2 * n + 2]) if (k < all.length && all[k][0] < all[m][0]) m = k; if (m === n) break; [all[m], all[n]] = [all[n], all[m]]; n = m; } }
    return first;
  }
}
/** The cheapest way from some starts to a goal. `next(key)` lists [key, cost, note]. Gives [[key, note], ...] from the first to the last, or null. */
export function search(starts, isGoal, next, guess = () => 0) {
  const best = new Map(), came = new Map(), todo = new Heap(), closed = new Set();
  const reach = (key, cost, before, note) => { if (cost < (best.get(key) ?? Infinity)) { best.set(key, cost); came.set(key, [before, note]); todo.push(cost + guess(key), key); } };
  for (const [key, cost, note] of starts) reach(key, cost, null, note);
  while (todo.all.length) {
    const [, key] = todo.pop();
    if (closed.has(key)) continue;
    closed.add(key);
    if (isGoal(key)) { const out = []; for (let k = key; k !== null;) { const [before, note] = came.get(k); out.unshift([k, note]); k = before; } return out; }
    for (const [k, cost, note] of next(key)) reach(k, best.get(key) + cost, key, note);
  }
  return null;
}

/** Neighbours meet at opposite sides, only where your own roads begin it can be any side. */
const OPPOSITE = [SOUTH, WEST, NORTH, EAST];
/** The corners of a square: 0 north-west, 1 north-east, 2 south-west, 3 south-east. Which one is on the left when you leave it on each side, and which on the right? */
export const LEFTS = [0, 1, 3, 2], RIGHTS = [1, 3, 2, 0];
const pieceId = (road, n) => -(1 + road * 1000 + n), nodeId = (node) => -(500000000 - node);      // numbers below 0, so they never mix with squares

export class Roads {
  /** `own` are the roads that you have built (ownroads.js). */
  constructor(streets, own = null) {
    this.cells = new Map(); this.known = new Map(); this.own = own; this.pieces = new Map(); this.map = new Map();
    const add = (id, x, z, more) => this.cells.set(id, { id, x, z, x0: x - LOT / 2, x1: x + LOT / 2, z0: z - LOT / 2, z1: z + LOT / 2, half: LOT / 2, links: [], into: [...OPPOSITE], at: (u, v) => [x + u, z + v], uv: (px, pz) => [px - x, pz - z], dir: () => [1, 0], cars: [], holders: [], asking: [], asked: [], feet: [], walkers: [], waiting: 0, ...more });
    for (let c = -BEYOND; c < COLS + BEYOND; c++) {
      const inMap = c >= 0 && c < COLS, up = at(c, MAIN_ROW - 1), down = at(c, MAIN_ROW + 1), north = inMap && streets.has(up), south = inMap && streets.has(down);
      add(HIGH + c, (c - (COLS - 1) / 2) * LOT, 0, { highway: true, light: north || south, ...(north || south ? { z0: -14.5, z1: 14.5 } : {}) });
      this.cells.get(HIGH + c).links = [north ? up : undefined, HIGH + c + 1, south ? down : undefined, HIGH + c - 1];
    }
    for (const i of streets) {
      const row = zOf(i), col = xOf(i); if (row === MAIN_ROW) continue;
      add(i, ...middleOf(i), row === MAIN_ROW - 1 ? { z1: -14.5 } : row === MAIN_ROW + 1 ? { z0: 14.5 } : {});
      this.cells.get(i).links = SIDES.map(([dx, dz]) => { const x = col + dx, z = row + dz; return z === MAIN_ROW ? HIGH + col : x >= 0 && x < COLS && streets.has(at(x, z)) ? at(x, z) : undefined; });
    }
    if (own) this.addOwn(add);
    this.busy = []; this.crossings = [...this.cells.values()].filter((c) => c.light);      // squares where somebody is right now, and those with traffic lights
    for (const c of this.cells.values()) {
      c.links = c.links.map((id) => (this.cells.has(id) ? id : undefined));
      c.arms = c.links.filter((id) => id !== undefined).length;
      c.junction = c.light || (!c.highway && c.arms > 2);      // here cars have to wait for each other
      c.straight = !c.highway && c.arms === 2 && c.links[EAST] !== undefined && c.links[WEST] !== undefined;
    }
  }

  /** Adds the roads that you have built: a round piece for each junction or end, and pieces in between. */
  addOwn(add) {
    const { own, cells } = this, along = (axis) => ({ own: true, at: (u, v) => axis.at(u, v), uv: (x, z) => axis.uv(x, z), dir: (u) => axis.dir(u) });
    /** The road from a node outward, for some metres. */
    const outward = ({ road: { line }, end }, far) => (end ? line.part(line.length, Math.max(0, line.length - far)) : line.part(0, Math.min(line.length, far)));
    for (const n of own.nodes.values()) {
      if (n.square >= 0) continue;
      const arms = own.arms.get(n.id), here = [n.x, n.z], west = arms[WEST] ? outward(arms[WEST], 24).reverse() : [add2(here, n.way, -24), here], east = arms[EAST] ? outward(arms[EAST], 24) : [here, add2(here, n.way, 24)], line = new Line([...west, ...east.slice(1)]);
      add(nodeId(n.id), n.x, n.z, { ...along(new Axis(line, new Line(west).length)), node: n });
    }
    for (const road of own.roads.values()) {
      const { line, a, b } = road, many = Math.max(1, Math.round((line.length - 2 * REACH) / LOT)), long = (line.length - 2 * REACH) / many, ids = [];
      for (let n = 0; n < many; n++) {
        const s = REACH + (n + 0.5) * long, [x, z] = line.at(s), id = pieceId(road.id, n); ids.push(id);
        add(id, x, z, { ...along(new Axis(new Line(line.part(s - 24, s + 24, 2.4)), 24)), half: long / 2, road: road.id });
      }
      ids.forEach((id, n) => { cells.get(id).links = [undefined, ids[n + 1], undefined, ids[n - 1]]; });
      for (const [[nodeNumber, side], id, mine] of [[a, ids[0], WEST], [b, ids.at(-1), EAST]]) {
        const node = own.nodes.get(nodeNumber), key = node.square >= 0 ? node.square : nodeId(node.id), cell = cells.get(key); if (!cell) continue;
        cell.links[side] = id; cell.into[side] = mine; cells.get(id).links[mine] = key; cells.get(id).into[mine] = side;
      }
      this.pieces.set(road.id, { ids, long, from: a, to: b, line });
    }
    for (const c of cells.values()) if (c.own) for (const du of [-1, 0, 1]) for (const v of [-7, 0, 7]) { const [x, z] = c.at(du * c.half, v), k = Math.floor(x / LOT) * 1000 + Math.floor(z / LOT); if (!this.map.has(k)) this.map.set(k, new Set()); this.map.get(k).add(c); }
  }
  /** The piece of your own road under a spot, or null. */
  ownAt(x, z) {
    const near = this.map.get(Math.floor(x / LOT) * 1000 + Math.floor(z / LOT)); let best = null, least = 9;
    if (near) for (const c of near) { const [u, v] = c.uv(x, z), off = Math.abs(v) + Math.max(0, Math.abs(u) - c.half) * 4; if (off < least) { least = off; best = c; } }
    return best;
  }
  /** The square or piece of street in front of a lot, at the height of a spot on this lot. */
  front(lot, x, z) {
    if (!lot.road) return this.cells.get(at(xOf(lot.i), zOf(lot.i) + facing(lot.i)));
    const p = this.pieces.get(lot.road); if (!p) return undefined;
    const { s } = p.line.near(x, z), id = s < REACH ? p.from : s > p.line.length - REACH ? p.to : null;
    if (id) { const n = this.own.nodes.get(id[0]); return this.cells.get(n.square >= 0 ? n.square : nodeId(n.id)); }
    return this.cells.get(p.ids[Math.min(p.ids.length - 1, Math.floor((s - REACH) / p.long))]);
  }
  /** The way out of a square on one side, and what is to the right of it: that is how people walk across. */
  out(cell, side) {
    if (!cell.own) return SIDES[side];
    if (side % 2) { const [x, z] = cell.dir(side === EAST ? cell.half : -cell.half); return side === EAST ? [x, z] : [-x, -z]; }
    const [x, z] = cell.dir(0); return side === SOUTH ? [-z, x] : [z, -x];
  }
  across(cell, side) { return right(this.out(cell, side)); }

  /** A square that somebody is on. Only these have to be tidied up, which saves a lot of time on a big map. */
  use(id) { const c = this.cells.get(id); if (c && !c.used) { c.used = true; this.busy.push(c); } return c; }
  tidy() {
    const before = this.busy; this.busy = [];
    for (const c of before) {
      c.cars.length = c.holders.length = c.feet.length = c.walkers.length = 0; c.waiting = 0; c.used = false;
      [c.asked, c.asking] = [c.asking, c.asked]; c.asking.length = 0;
      if (c.asked.length) this.use(c.id);
    }
  }

  /** Where a car crosses the border of a square, `off` metres to the right of the middle. `out`: it drives out there. */
  edge(cell, side, off, out) {
    if (cell.own) { if (side % 2) return cell.at(side === EAST ? cell.half : -cell.half, (side === EAST) === out ? off : -off); const d = this.out(cell, side); return add2(add2([cell.x, cell.z], d, REACH), right(d), out ? off : -off); }
    const [dx, dz] = SIDES[side], sign = out ? 1 : -1;
    return [(side === EAST ? cell.x1 : side === WEST ? cell.x0 : cell.x) - dz * sign * off, (side === NORTH ? cell.z0 : side === SOUTH ? cell.z1 : cell.z) + dx * sign * off];
  }
  /** The way through a square, from one side to another. `a` and `b`: how far right of the middle, when it comes in and when it goes out. */
  way(id, from, to, a, b) {
    const key = `${id} ${from} ${to} ${a} ${b}`, old = this.known.get(key); if (old) return old;
    const cell = this.cells.get(id), start = this.edge(cell, from, a, false), end = this.edge(cell, to, b, true), turn = turnOf(from, to), alongX = from % 2 === 1;
    if (cell.own) { const way = { cell: id, from, to, a, b, ...this.ownWay(cell, from, to, a, b, start, end) }; this.known.set(key, way); return way; }
    let points, limit = cell.highway && alongX && turn === 2 ? HIGHWAY_SPEED : STREET_SPEED;
    if (turn === 2) { points = Math.abs(a - b) < 0.01 ? [start, end] : glide(start, end, alongX); if (b === LEFT) limit = 14; }
    else if (turn === 0) {      // a dead end: around in a circle
      const [hx, hz] = SIDES[to].map((n) => -n), spot = (u, v) => [cell.x + hx * u - hz * v, cell.z + hz * u + hx * v];
      points = around(spot, LOT / 2, a, b);
      limit = 3.5;
    } else {
      const corner = alongX ? [end[0], start[1]] : [start[0], end[1]], room = Math.min(12, Math.hypot(corner[0] - start[0], corner[1] - start[1]), Math.hypot(corner[0] - end[0], corner[1] - end[1]));
      points = bend(start, corner, end); limit = Math.sqrt(3.4 * room);
    }
    const way = { cell: id, from, to, a, b, limit, line: new Line(points) };
    this.known.set(key, way);
    return way;
  }

  /** The same for a piece of your own road, which can be bent. */
  ownWay(cell, from, to, a, b, start, end) {
    const turn = turnOf(from, to), { half } = cell;
    if (turn === 2) {
      if (from % 2 === 0) return { line: new Line([start, end]), limit: STREET_SPEED };
      const h = from === WEST ? 1 : -1, bent = Math.abs(angle(cell.dir(-half), cell.dir(half))), many = bent < 0.02 ? 1 : 6;
      return { line: new Line(Array.from({ length: many + 1 }, (_, n) => cell.at(h * half * (n / many * 2 - 1), h * (a + (b - a) * n / many)))), limit: Math.min(STREET_SPEED, Math.sqrt(3.4 * 2 * half / Math.max(0.01, bent))) };
    }
    if (turn === 0) {      // around at the open end
      const d = this.out(cell, to), back = [-d[0], -d[1]], spot = (u, v) => (to % 2 ? cell.at(to === WEST ? u : -u, to === WEST ? v : -v) : add2(add2([cell.x, cell.z], back, u), right(back), v));
      return { line: new Line(around(spot, half, a, b)), limit: 3.5 };
    }
    const corner = meet(start, this.out(cell, from), end, this.out(cell, to)), room = Math.min(12, Math.hypot(corner[0] - start[0], corner[1] - start[1]), Math.hypot(corner[0] - end[0], corner[1] - end[1]));
    return { line: new Line(bend(start, corner, end)), limit: Math.sqrt(3.4 * room) };
  }

  /**
   * The quickest way by car. `outs`: [side, seconds extra] for each side at which it may leave the first square. `goals`: the squares to go to, and from which sides.
   * `dear` is a square and side that it only uses when there is no other way.
   * Gives the squares on the way, the last one included: [{ id, from, to }, ...]
   */
  route(start, outs, goals, dear = -1) {
    const aims = [...goals.keys()].map((id) => this.cells.get(id));
    const first = outs.filter(([side]) => start.links[side] !== undefined).map(([side, extra]) => [start.links[side] * 4 + start.into[side], extra, side]);
    const path = search(first, (key) => goals.get(key >> 2)?.includes(key & 3), (key) => {
      const cell = this.cells.get(key >> 2), from = key & 3, out = [];
      for (let to = 0; to < 4; to++) {
        if (cell.links[to] === undefined || (to === from && cell.arms > 1)) continue;      // turning around is only possible at a dead end
        const turn = turnOf(from, to), next = cell.links[to] * 4 + cell.into[to];
        out.push([next, 2 * cell.half / (cell.highway && turn === 2 && from % 2 ? HIGHWAY_SPEED : STREET_SPEED) + (turn === 2 ? 0 : turn ? 2.5 : 20) + (cell.light && !(turn === 2 && from % 2) ? 8 : cell.junction ? 1.5 : 0) + (next === dear ? 15 : 0) + cell.cars.reduce((n, c) => n + (c.v < 1 ? 2.5 : 0), 0), to]);      // cars avoid streets where others stand and wait
      }
      return out;
    }, (key) => { const c = this.cells.get(key >> 2); let least = Infinity; for (const a of aims) least = Math.min(least, Math.hypot(a.x - c.x, a.z - c.z)); return Math.max(0, least - LOT) / HIGHWAY_SPEED; });
    return path && Object.assign(path.map(([key], n) => ({ id: key >> 2, from: key & 3, to: path[n + 1]?.[1] })), { out: path[0][1] });      // `out`: the side at which it leaves the first square
  }
  /** Straight along the highway until it leaves the map. */
  onward(start, side) { const out = []; for (let id = start.links[side]; id !== undefined; id = this.cells.get(id).links[side]) out.push({ id, from: (side + 2) % 4, to: side }); if (out.length) out.at(-1).to = undefined; return out.length ? out : null; }
  /** Picks the lanes for a route: how far right of the middle each square is entered. `now` is the lane at the beginning, when it begins on the highway. */
  lanes(steps, prefer = OUTER, now) {
    const high = (s) => s && s.id >= HIGH - BEYOND && s.from % 2 === 1, out = steps.map(() => LANE);
    for (let a = 0; a < steps.length; a++) {
      if (!high(steps[a])) continue;
      let b = a; while (high(steps[b + 1])) b++;
      const last = steps[b], turn = last.to === undefined ? 2 : turnOf(last.from, last.to), before = steps[a - 1];
      const enter = before ? (turnOf(before.from, before.to) === 3 ? OUTER : INNER) : now, want = turn === 3 ? OUTER : turn === 1 ? INNER : enter ?? prefer, first = enter ?? want;
      for (let k = a; k <= b; k++) out[k] = first + (want - first) * Math.min(1, (k - a) / 3);      // changing lanes takes three squares
      if (turn === 1) out[b] = out[Math.max(a, b - 1)] = LEFT;
      if (!before && now !== undefined) out[a] = now;      // it cannot jump into another lane
      a = b;
    }
    return out;
  }
}
