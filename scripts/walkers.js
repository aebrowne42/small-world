// How people walk: along the sidewalks and over the crosswalks. They wait for cars and for the lights of the highway. No pictures in here.
import { COLS, MAIN_ROW, ROWS, at, xOf, zOf } from './map.js';
import { EAST, HIGH, LEFTS, NORTH, RIGHTS, SOUTH, WEST, search } from './roads.js';
import { middleOf } from './world.js';

export const WALK = 5.95;             // how far the middle of the sidewalk is from the middle of the street
const PACE = 1.4, BANK = 13.9;        // metres in a second, and where the highway is safely behind you

/** Every square has four corners to walk to: 0 north-west, 1 north-east, 2 south-west, 3 south-east. A corner has the number square * 4 + corner. */
export class Walkers {
  constructor(roads, dice = Math.random) { Object.assign(this, { roads, dice, all: [], count: 0 }); }

  corner(key, off = 0) {
    const i = key >> 2, east = key & 1, south = key & 2, own = i < 0 && this.roads.cells.get(i); if (own) return own.at((own.half - 1.05) * (east ? 1 : -1), (WALK + off) * (south ? 1 : -1));
    const row = zOf(i), [x, z] = middleOf(i), w = WALK + off;
    return [x + (east ? w : -w), row === MAIN_ROW - 1 && south ? -BANK : row === MAIN_ROW + 1 && !south ? BANK : z + (south ? w : -w)];
  }
  /** Where you can walk to from a corner: [corner, how far it feels, the street that you cross]. */
  next(key) {
    const { cells } = this.roads, i = key >> 2, k = key & 3, east = k & 1, south = k & 2, c = xOf(i), r = zOf(i), cell = cells.get(i), out = [], beside = i >= 0 && Math.abs(r - MAIN_ROW) === 1;
    const over = cell.junction ? 6 : 35;        // people like to cross where there is a crosswalk
    if (!beside) { const side = south ? SOUTH : NORTH, arm = cell.links[side] !== undefined; out.push([i * 4 + (k ^ 1), 12 + (arm ? over : 0), arm ? { cell: i, side } : null]); }
    { const side = east ? EAST : WEST, arm = cell.links[side] !== undefined; out.push([i * 4 + (k ^ 2), (beside ? 6 : 12) + (arm ? over : 0), arm ? { cell: i, side } : null]); }
    for (const side of [east ? EAST : WEST, south ? SOUTH : NORTH]) {      // on to a road that you have built, or back from it
      const n = cells.get(cell.links[side]); if (!n || !(cell.own || n.own)) continue;
      out.push([n.id * 4 + (k === LEFTS[side] ? RIGHTS : LEFTS)[cell.into[side]], 2, null]);
    }
    if (cell.own) return out;
    const x = east ? c + 1 : c - 1; if (x >= 0 && x < COLS && cells.has(at(x, r))) out.push([at(x, r) * 4 + (k ^ 1), 2, null]);
    const z = south ? r + 1 : r - 1;
    if (z === MAIN_ROW) { const far = at(c, south ? r + 2 : r - 2); if (cells.has(far)) out.push([far * 4 + (k ^ 2), 60, { cell: HIGH + c, side: east ? EAST : WEST }]); }
    else if (z >= 0 && z < ROWS && cells.has(at(c, z))) out.push([at(c, z) * 4 + (k ^ 2), 2, null]);
    return out;
  }
  /**
   * The way on foot between two places: { i, south, u, lead }. `i` is the square of the street in front, `south` says on which side of it,
   * `u` how far along it you reach the sidewalk, and `lead` are the spots between the door and there. Gives [{ x, z, over }, ...] or null.
   */
  route(a, b, off = 0) {
    const { cells } = this.roads; if (!cells.has(a.i) || !cells.has(b.i)) return null;
    const onWalk = (p) => { const [x, z] = cells.get(p.i).at(p.u, p.south ? WALK + off : -WALK - off); return { x, z }; }, spots = ([x, z]) => ({ x, z }), begin = [...a.lead.map(spots), onWalk(a)], finish = [onWalk(b), ...b.lead.map(spots).reverse()];
    if (a.i === b.i && a.south === b.south) return [...begin, ...finish];
    const ends = (p) => [0, 1].map((k) => p.i * 4 + (p.south ? 2 : 0) + k), goal = new Set(ends(b)), { x: gx, z: gz } = cells.get(b.i), first = onWalk(a);
    const path = search(ends(a).map((key) => [key, Math.hypot(this.corner(key)[0] - first.x, this.corner(key)[1] - first.z)]), (key) => goal.has(key), (key) => this.next(key), (key) => { const [x, z] = this.corner(key); return Math.max(0, Math.hypot(x - gx, z - gz) - 14); });
    const spot = ([key, over], n) => {
      const [x, z] = this.corner(key, off), before = path[n - 1]?.[0], cell = cells.get(key >> 2); if (!cell.own || over || before >> 2 !== key >> 2 || (before ^ key) !== 1 || n === 0) return [{ x, z, over }];
      const [mx, mz] = cell.at(0, (WALK + off) * (key & 2 ? 1 : -1)); return [{ x: mx, z: mz }, { x, z }];      // along a bend
    };
    return path && [...begin, ...path.flatMap(spot), ...finish];
  }
  /** Once around the block, without crossing a street. Null when there is no street all around it. */
  around(a, i, off = 0, b = a) {      // b: where you come back to
    if (a.i < 0 || i >= COLS * ROWS) return null;
    const c = Math.floor(xOf(i) / 7) * 7, r = Math.floor(zOf(i) / 3) * 3, { cells } = this.roads;
    for (let n = 0; n <= 7; n++) if (!cells.has(at(c + n, r)) || !cells.has(at(c + n, r + 3))) return null;
    for (const x of [c, c + 7]) for (const z of [r + 1, r + 2]) if (!cells.has(at(x, z))) return null;
    const round = [at(c, r) * 4 + 3, at(c + 7, r) * 4 + 2, at(c + 7, r + 3) * 4, at(c, r + 3) * 4 + 1].map((key) => { const [x, z] = this.corner(key, off); return { x, z }; });
    const order = a.south ? [round[1], round[2], round[3], round[0]] : [round[3], round[0], round[1], round[2]];      // begins with the next corner of this side
    const door = (d) => [...d.lead.map(([x, z]) => ({ x, z })), { x: middleOf(a.i)[0] + d.u, z: middleOf(a.i)[1] + (a.south ? WALK + off : -WALK - off) }];
    return [...door(a), ...(this.dice() < 0.5 ? order : order.reverse()), ...door(b).reverse()];
  }
  /** The same way in the other direction. */
  static back(points) { return points && points.map(({ x, z }, n) => ({ x, z, over: points[n + 1]?.over })).reverse(); }

  /** Somebody sets out. Gives the walker, which is `done` at the end. */
  go(points, more) {
    const w = { id: ++this.count, points, n: 1, x: points[0].x, z: points[0].z, turn: 0, steps: this.dice() * 6, moving: 0, pace: PACE * (0.88 + this.dice() * 0.24), done: false, over: null, still: 0, ...more };
    if (points[1]) w.turn = Math.atan2(points[1].x - w.x, points[1].z - w.z);
    this.all.push(w);
    return w;
  }
  remove(w) { const n = this.all.indexOf(w); if (n >= 0) this.all.splice(n, 1); w.done = true; }
  /** Streets have changed. Gives everybody whose way is gone. */
  rebuild(roads) {
    this.roads = roads;
    return this.all.filter((w) => w.points.slice(w.n).some((p) => p.over && !roads.cells.has(p.over.cell)) || !roads.cells.has(this.square(w.x, w.z)?.id));
  }
  /** The square of street that somebody walks on. */
  square(x, z) { const own = this.roads.own?.roads.size && this.roads.ownAt(x, z); if (own) return own; const c = Math.floor(x / 14 + COLS / 2), r = Math.floor(z / 14 + ROWS / 2), { cells } = this.roads; if (r === MAIN_ROW) return cells.get(HIGH + c); return cells.get(at(c, r)) ?? cells.get(at(c, r % 3 === 1 ? r - 1 : r + 1)); }

  mayCross(w, { cell: id, side }) {
    const cell = this.roads.use(id); if (!cell) return true;
    if (cell.light) { cell.waiting++; const l = this.lights?.get(id); if (l?.phase !== 'side' || l.next || l.time > 3) return false; }
    if (cell.junction) return !cell.holders.some(({ car, way }) => (way.from === side && (car.way !== way || car.s < 4)) || way.to === side);
    for (const c of [cell, ...cell.links.map((n) => this.roads.cells.get(n))]) for (const o of c?.cars ?? []) if (!o.hold && Math.hypot(o.x - w.x, o.z - w.z) < 8 + o.v * 2 && (o.v > 0.5 || c === cell)) return w.still > 25;
    return true;
  }
  /** Is a car right in front of your feet? */
  blocked(w, cell) {
    const hx = Math.sin(w.turn), hz = Math.cos(w.turn);
    return cell?.cars.some((o) => {
      if (o.hold || !o.way.odd) return false;
      const { drive, gate } = o.way;      // somebody is about to drive over the sidewalk here
      if (drive && gate?.open !== false) { const [u, v] = cell.uv(w.x, w.z), [du, dv] = cell.uv(drive.x, drive.z), [dx, dz] = cell.dir(u), way = hx * dx + hz * dz, to = (du - u) * Math.sign(way); if (Math.abs(way) > 0.7 && to > 1 && to < 3.4 && v * dv > 0 && Math.abs(v) > 4.6) return true; }
      const s = Math.sin(o.turn), c = Math.cos(o.turn), dx = w.x + hx * 1.5 - o.x, dz = w.z + hz * 1.5 - o.z, long = dx * s + dz * c, wide = dx * c - dz * s;
      return Math.abs(long) < o.long / 2 + 0.5 && Math.abs(wide) < 1.4;
    });
  }
  register() {
    for (const w of this.all) {
      const here = this.square(w.x, w.z); if (here) this.roads.use(here.id).walkers.push(w);
      if (w.over) this.roads.use(w.over.cell)?.feet.push({ walker: w, side: w.over.side, way: w.overWay });
    }
  }
  step(dt) {
    for (const w of [...this.all]) {
      let left = w.pace * dt, target = w.points[w.n];
      if (target && ((target.over && !w.over && !this.mayCross(w, target.over)) || (!w.over && w.still < 12 && this.blocked(w, this.square(w.x, w.z))))) { w.still += dt; w.moving = Math.max(0, w.moving - dt * 5); continue; }
      w.still = 0; w.moving = Math.min(1, w.moving + dt * 5);
      while (target && left > 0) {
        const dx = target.x - w.x, dz = target.z - w.z, far = Math.hypot(dx, dz);
        if (target.over && !w.over) { w.over = target.over; const c = this.roads.use(w.over.cell), [px, pz] = c ? this.roads.across(c, w.over.side) : [1, 0]; w.overWay = Math.sign(dx * px + dz * pz) || 1; c?.feet.push({ walker: w, side: w.over.side, way: w.overWay }); }
        if (far > 0.01) { const want = Math.atan2(dx, dz), by = Math.atan2(Math.sin(want - w.turn), Math.cos(want - w.turn)); w.turn += Math.max(-dt * 7, Math.min(dt * 7, by)); }
        const go = Math.min(left, far); if (far > 0) { w.x += dx / far * go; w.z += dz / far * go; } w.steps += go; left -= go;
        if (far - go > 0.001) break;
        w.over = null; target = w.points[++w.n];
        if (target?.over) break;      // look first, then walk on
      }
      if (!target) this.remove(w);
    }
  }
}
