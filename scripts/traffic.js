// How cars drive: they keep their distance, stop at red lights, give way, and park. Who drives where and why is in trips.js. No pictures in here.
import { Line, bend, glide } from './lines.js';
import { EAST, ENDS, INNER, LANE, OUTER, WEST, turnOf } from './roads.js';

/** The kinds of cars: how long they are, how quickly they get going, and how many of 100 that pass through are of this kind. */
export const CARS = {
  sedan: { long: 4.5, go: 2.8, share: 34 }, wagon: { long: 4.7, go: 2.6, share: 28 }, pickup: { long: 5.3, go: 2.4, share: 12 },
  van: { long: 5.7, go: 2, share: 9 }, truck: { long: 8.6, go: 1.5, share: 7 }, semi: { long: 16.5, go: 1.1, share: 10 },
};
const SOFT = 3.2, HARD = 8;           // braking, in metres per second in each second: normally, and when it has to be
const YELLOW = 3, RED = 1;            // seconds of yellow, and then red for everybody
const speedFor = (metres, then = 0) => (metres <= 0.03 ? then : Math.sqrt(then * then + 2 * SOFT * metres));      // the speed at which you can still slow down to `then` in time

export class Traffic {
  constructor(roads, dice = Math.random) { Object.assign(this, { roads, dice, cars: [], parked: new Set(), taken: new Map(), lights: new Map(), clashes: new Map(), now: 0, count: 0, gaveUp: 0, parkings: 0 }); }

  /** A new car. It is nowhere yet: put it on a parking spot or let it come from outside. */
  make(kind, paint, more) { return { id: ++this.count, kind, paint, long: CARS[kind].long, v: 0, s: 0, x: 0, z: 0, turn: 0, ahead: [], grants: [], still: 0, quick: 0.9 + this.dice() * 0.2, ...more }; }
  put(car, spot) {
    this.leaveSpot(car); this.forget(car);
    Object.assign(car, { spot, v: 0, x: spot.x, z: spot.z, turn: spot.turn, way: null, brakes: false, blink: 0 });
    this.taken.set(spot.key, car); this.parked.add(car); this.parkings++;
  }
  /** Gives a parking spot back. The own one at home (`keeps`) stays taken while the car is away. */
  free(car, spot) { if (spot?.key && spot.key !== car.keeps?.key && this.taken.get(spot.key) === car) this.taken.delete(spot.key); }
  leaveSpot(car) { this.free(car, car.spot); car.spot = null; if (this.parked.delete(car)) this.parkings++; }
  forget(car) { const n = this.cars.indexOf(car); if (n >= 0) this.cars.splice(n, 1); Object.assign(car, { ahead: [], grants: [], way: null, back: null, hold: null }); }
  /** Takes a car away for good. */
  remove(car) { this.leaveSpot(car); this.forget(car); this.free(car, car.goal); if (car.keeps && this.taken.get(car.keeps.key) === car) this.taken.delete(car.keeps.key); }

  // ---- finding the way ----
  /** Sends a car to a parking spot, or out of the map with 'out'. Gives back a trip: `done` when it is over, `ok` if it got there. */
  drive(car, goal, from) {
    car.trip = { done: false, ok: true };
    if (car.goal !== goal) this.free(car, car.goal);
    car.goal = goal; car.from = from; car.still = 0;
    if (goal.key) this.taken.set(goal.key, car);
    if (!this.plan(car)) { car.trip.done = true; car.trip.ok = false; this.free(car, goal); }
    return car.trip;
  }
  plan(car) {
    const { roads } = this, { goal, spot, from } = car, out = goal === 'out';
    const goals = out ? new Map([[ENDS[0], [EAST]], [ENDS[1], [WEST]]].filter(([id]) => id !== from)) : new Map([[goal.cell, goal.sides]]), dear = goal.kind === 'lot' ? goal.cell * 4 + (goal.v < 0 ? WEST : EAST) : null;      // turning left into a driveway is slow
    if (!out && !roads.cells.has(goal.cell)) return false;
    let start, outs, now;
    if (spot) { start = roads.cells.get(spot.cell); outs = spot.kind === 'curb' ? [[(spot.sides[0] + 2) % 4, 0]] : [EAST, WEST].map((side) => [side, (this.tail(spot, side) < 3 ? 30 : 0) + ((side === EAST) === (spot.v < 0) ? 8 : 0)]); }
    else if (from) { start = roads.cells.get(from); outs = [[from === ENDS[0] ? EAST : WEST, 0]]; }
    else { start = roads.cells.get(car.way?.cell); if (!start || car.way.to === undefined || car.way.end) return false; outs = [[car.way.to, 0]]; if (start.highway && car.way.to % 2) now = car.way.b; }
    // Who is on the highway and wants to leave the map stays on it. Trucks have no business in a neighborhood.
    const steps = !start ? null : out && start.highway && outs[0][0] % 2 ? roads.onward(start, outs[0][0]) : roads.route(start, outs, goals, dear); if (!steps) return false;
    if (from) steps.unshift({ id: from, from: from === ENDS[0] ? WEST : EAST, to: outs[0][0] });
    const lane = roads.lanes(steps, car.lane ??= this.dice() < (['truck', 'semi', 'van'].includes(car.kind) ? 0.1 : 0.6) ? INNER : OUTER, now), ways = [];
    if (spot) ways.push(...this.waysOut(spot, start, steps.out));
    steps.forEach((s, n) => {
      if (n < steps.length - 1) ways.push(roads.way(s.id, s.from, s.to, lane[n], lane[n + 1]));
      else ways.push(out ? { ...roads.way(s.id, s.from, (s.from + 2) % 4, lane[n], lane[n]), gone: true } : this.wayIn(goal, roads.cells.get(s.id), s.from));
    });
    car.grants = car.grants.filter((g) => g === car.way || g === car.back);
    if (spot) {      // it may only go when nobody comes
      this.leaveSpot(car); this.cars.push(car);
      Object.assign(car, { way: ways.shift(), ahead: ways, s: 0, v: 0, back: null, hold: () => this.isClear(car, spot) });
    } else if (from) { this.cars.push(car); Object.assign(car, { way: ways.shift(), ahead: ways, s: 0, v: 22, back: null, from: undefined }); this.pose(car); }
    else car.ahead = ways;
    return true;
  }
  /** How much room there is for the back of a car that leaves a driveway toward this side. */
  tail(spot, side) {
    const cell = this.roads.cells.get(spot.cell), next = this.roads.cells.get(cell?.links[(side + 2) % 4]); if (!cell) return 0;
    return next?.straight ? 5 : Math.min(5, cell.half + (side === EAST ? spot.u : -spot.u) - 0.5);
  }
  /** Turns a line in metres along and beside a street into a line on the map. Long pieces get more points, because the street can be bent. */
  trace(cell, points) {
    if (!cell.own) return new Line(points.map(([u, v]) => cell.at(u, v)));
    const out = [points[0]]; for (let n = 1; n < points.length; n++) { const [a, b] = points[n - 1], [c, d] = points[n], many = Math.ceil(Math.abs(c - a) / 2.5) || 1; for (let k = 1; k <= many; k++) out.push([a + (c - a) * k / many, b + (d - b) * k / many]); }
    return new Line(out.map(([u, v]) => cell.at(u, v)));
  }
  waysOut(spot, cell, side) {
    const h = side === EAST ? 1 : -1, v = h * LANE, end = [h * cell.half, v], base = { cell: cell.id, odd: true }, on = (...p) => cell.at(...p);
    if (spot.kind === 'curb') return [{ ...base, to: side, b: LANE, limit: 7, line: this.trace(cell, glide([spot.u, spot.v], end, true)) }];
    const turned = [spot.u - h * Math.max(2, this.tail(spot, side)), v], across = spot.v * h > 0;      // backwards out of the driveway, and then on
    return [{ ...base, reverse: true, limit: 2.6, drive: spot, claims: [on(...turned), on(turned[0] - h * 2.5, v), on(spot.u, v), ...(across ? [on(spot.u, -v)] : [])], line: this.trace(cell, bend([spot.u, spot.v], [spot.u, v], turned, 5)) }, { ...base, to: side, b: LANE, limit: 9, line: this.trace(cell, [turned, end]) }];
  }
  wayIn(spot, cell, from) {
    const h = from === WEST ? 1 : -1, start = [-h * cell.half, h * LANE], base = { cell: cell.id, from, a: LANE, odd: true, end: true };
    if (spot.kind === 'curb') return { ...base, limit: 6, line: this.trace(cell, glide(start, [spot.u, spot.v], true)) };
    const across = spot.v * h < 0, far = Math.abs(spot.u - start[0]), r = Math.min(4, far);      // does it have to cross the other lane?
    return { ...base, limit: 4.5, line: this.trace(cell, bend(start, [spot.u, start[1]], [spot.u, spot.v], 4)), gate: { open: false, at: Math.max(0.1, far - r + (across ? 1 : 0)), test: () => (!across || this.noneComes(spot, from)) && this.noFeet(spot) }, drive: spot, claims: across ? [cell.at(spot.u, -h * LANE)] : [] };
  }

  // ---- looking around ----
  heading(car) { return [-Math.sin(car.turn), -Math.cos(car.turn)]; }
  /** This square and the next ones along the street. At a junction also the side streets, where one can turn in. */
  near(cell) { const all = [cell]; if (cell.junction) for (const side of [0, 2]) { const c = this.roads.cells.get(cell.links[side]); if (c) all.push(c); } for (const side of [EAST, WEST]) { const a = this.roads.cells.get(cell.links[side]), b = this.roads.cells.get(a?.links[side]); if (a) all.push(a); if (b) all.push(b); } return all; }
  /** Can a car leave its parking spot without getting in somebody's way? */
  isClear(car, spot) {
    const cell = this.roads.cells.get(spot.cell); if (!cell) return true;
    for (const c of this.near(cell)) for (const o of c.cars) {
      if (o === car || o.hold) continue;
      const [u, v] = cell.uv(o.x, o.z), away = Math.abs(u - spot.u), [hx, hz] = this.heading(o), [dx, dz] = cell.dir(spot.u);
      if (o.way.odd && away < 16) return false;
      if (away < 11 && (c === cell || Math.abs(v) < 4)) return false;
      if ([o.way, o.ahead[0], o.ahead[1]].some((w) => w?.cell === cell.id) && away < 9 + o.v * (car.still > 30 ? 1.8 : 3) && (hx * dx + hz * dz) * (spot.u - u) >= 0) return false;
    }
    return spot.kind === 'curb' || this.noFeet(spot);
  }
  /** Is the other lane free, to turn left into a driveway? */
  noneComes(spot, from) {
    const cell = this.roads.cells.get(spot.cell), other = (from + 2) % 4, h = from === WEST ? 1 : -1; if (!cell) return true;
    for (const c of this.near(cell)) for (const o of c.cars) {
      const u = cell.uv(o.x, o.z)[0];
      if (o.way.odd && !o.hold && o.way.from === undefined && Math.abs(u - spot.u) < o.long / 2 + 3) return false;      // somebody has just come out and stands there
      if (o.way.odd || ![o.way, o.ahead[0], o.ahead[1]].some((w) => w?.cell === cell.id && (cell.junction ? w.from !== from : w.from === other))) continue;
      const to = (u - spot.u) * h; if (to > -o.long / 2 - 2.6 && to < o.long / 2 + 2.6 + (o.v > 0.5 ? 6 + o.v * 2 : 0)) return false;
    }
    return !cell.cars.some((o) => o.way.reverse && !o.hold);
  }
  /** Does nobody walk on the sidewalk in front of this driveway, or is about to? */
  noFeet(spot) {
    const cell = this.roads.cells.get(spot.cell); if (!cell) return true;
    return !cell.feet.length && !cell.walkers.some((w) => { const [u, v] = cell.uv(w.x, w.z), [dx, dz] = cell.dir(u), to = (spot.u - u) * Math.sign(Math.sin(w.turn) * dx + Math.cos(w.turn) * dz), side = v * Math.sign(spot.v); return side > 4.6 && side < 7.4 && to > -2.2 && to < 5.5; });
  }
  /** Does somebody walk over the street right where this way crosses it? */
  feetOn(cell, way, side, soon = cell.junction ? 10 : 6) {
    if (side === undefined) return false;
    if (!cell.feet.length) return false;
    const [x, z] = side === way.from ? way.line.points[0] : way.line.points.at(-1), [px, pz] = this.roads.across(cell, side);
    return cell.feet.some((f) => { if (f.side !== side) return false; const to = ((x - f.walker.x) * px + (z - f.walker.z) * pz) * f.way; return to > -2.2 && to < soon; });
  }
  /** Would two cars on these ways touch each other? */
  clash(p, q) {
    if (p.from === q.from) return false;
    const key = `${p.from}${p.to}${p.a}${p.b} ${q.from}${q.to}${q.a}${q.b} ${this.roads.cells.get(p.cell)?.own ? p.cell : this.roads.cells.get(p.cell)?.highway}`, old = this.clashes.get(key); if (old !== undefined) return old;
    let hit = false;
    for (let s = 0; s <= p.line.length && !hit; s += 0.8) hit = q.line.near(...p.line.at(s)).away < 2.7;
    this.clashes.set(key, hit);
    return hit;
  }
  /** May this car drive into the crossing? */
  ask(car, way, after) {
    const cell = this.roads.use(way.cell);
    const mine = { car, way, noRoom: false };
    cell.asking.push(mine);
    car.asked ??= this.now;
    if (cell.light && this.colorFor(cell, way) !== 'green') return false;
    if (this.feetOn(cell, way, way.from) || this.feetOn(cell, way, way.to)) return false;
    let room = car.long + 2.5;
    for (const { car: o, way: w } of cell.holders) { if (o === car) continue; if (this.clash(w, way)) return false; if (w.to === way.to && Math.abs(w.b - way.b) < 2.2 && o.way === w) room += o.long + 2; }
    let far = 0;      // never stop in the middle of a crossing
    for (const w of after) { if (far > room) break; for (const o of this.roads.cells.get(w.cell)?.cars ?? []) if (o.v < 4 && o.way.from === w.from && Math.abs((o.way.a ?? 0) - w.a) < 2.2 && far + o.s - o.long / 2 < room) { mine.noRoom = true; return false; } far += w.line.length; }
    if (!cell.light && cell.asked.some(({ car: o, way: w, noRoom }) => !noRoom && o !== car && o.asked < car.asked && o.v < 6 && !o.grants.includes(w) && this.clash(w, way))) return false;     // first come, first served
    cell.holders.push({ car, way }); car.grants.push(way); car.asked = undefined;
    return true;
  }

  // ---- traffic lights ----
  /** 'road': the highway goes. 'left': who turns left from the highway goes. 'side': the side streets go, and people on foot. */
  colorFor(cell, way) { const l = this.lights.get(cell.id), who = way.from % 2 === 0 ? 'side' : turnOf(way.from, way.to) === 1 ? 'left' : 'road'; return this.color(l, who); }
  color(l, who) { return l?.phase !== who ? 'red' : !l.next ? 'green' : l.time < YELLOW ? 'yellow' : 'red'; }
  changeLights(dt) {
    for (const cell of this.roads.crossings) {
      let l = this.lights.get(cell.id); if (!l) this.lights.set(cell.id, l = { phase: 'road', time: 0, next: null });
      l.time += dt;
      if (l.next) { if (l.time > YELLOW + RED && (l.time > 14 || !cell.holders.length)) Object.assign(l, { phase: l.next, next: null, time: 0 }); continue; }
      const left = cell.asked.some(({ way }) => way.from % 2 && turnOf(way.from, way.to) === 1), side = cell.waiting > 0 || cell.asked.some(({ way }) => way.from % 2 === 0);
      let next = null;
      if (l.phase === 'road' && l.time > 12) next = left ? 'left' : side ? 'side' : null;
      if (l.phase === 'left' && (l.time > 9 || (l.time > 3 && !left))) next = side ? 'side' : 'road';
      if (l.phase === 'side' && !cell.feet.length && (l.time > 24 || (l.time > 5 && !cell.asked.some(({ way }) => way.from % 2 === 0)))) next = 'road';
      if (next) Object.assign(l, { next, time: 0 });
    }
  }

  // ---- driving ----
  /** Writes down who is where. Has to come before anybody moves. */
  register() {
    this.roads.tidy();
    for (const car of this.cars) {
      const cell = this.roads.use(car.way.cell); if (!cell) continue;
      cell.cars.push(car);
      if (car.way.odd && !car.hold) for (const side of [EAST, WEST]) {      // backing out of a driveway, it can reach into the next square
        const next = this.roads.cells.get(cell.links[side]), u = (x, z) => cell.uv(x, z)[0] * (side === EAST ? 1 : -1) - cell.half, mine = next && u(car.x, car.z);
        if (next && (mine > -Math.max(0.5, car.long / 2) || car.way.claims?.some((p) => u(...p) > -0.5))) this.roads.use(next.id).cars.push(car);
      }
      car.grants = car.grants.filter((g) => g === car.way || car.ahead.includes(g) || (g === car.back && car.s < car.long / 2 + 0.5));
      for (const way of car.grants) this.roads.use(way.cell)?.holders.push({ car, way });
    }
  }
  /** Streets have changed. Whoever has to drive over a street that is gone looks for another way. */
  rebuild(roads) {
    this.roads = roads;
    for (const id of this.lights.keys()) if (!roads.cells.get(id)?.light) this.lights.delete(id);
    const ok = (w) => { const c = roads.cells.get(w.cell); return c && (w.to === undefined || w.gone || c.links[w.to] !== undefined); };
    this.clashes.clear();
    for (const car of [...this.cars]) if (ok(car.way) ? !car.ahead.every(ok) && !this.plan(car) : !this.settle(car)) this.lose(car);
  }
  /** The road under this car has been cut into other pieces. It goes on from where it is. */
  settle(car) {
    const cell = car.way.odd ? null : this.roads.ownAt(car.x, car.z), [u, v] = cell?.uv(car.x, car.z) ?? []; if (!cell || Math.abs(v) > 3 || Math.abs(u) > cell.half + 1) return false;
    const [hx, hz] = this.heading(car), [dx, dz] = cell.dir(u), from = hx * dx + hz * dz > 0 ? WEST : EAST, to = (from + 2) % 4; if (cell.links[to] === undefined || cell.links[from] === undefined) return false;
    const way = this.roads.way(cell.id, from, to, LANE, LANE); Object.assign(car, { way, s: way.line.near(car.x, car.z).s, ahead: [], grants: [], back: null, asked: undefined });
    return this.plan(car);
  }
  lose(car) { this.leaveSpot(car); this.forget(car); this.free(car, car.goal); if (car.trip) Object.assign(car.trip, { done: true, ok: false }); }

  step(dt) {
    this.now += dt;
    this.changeLights(dt);
    for (const car of this.cars) { const want = this.think(car); car.brakes = want < car.v - 0.4 * dt || car.v < 0.3; car.next = Math.max(0, car.v + Math.max(-HARD * dt, Math.min(CARS[car.kind].go * dt, want - car.v))); }
    for (const car of [...this.cars]) this.move(car, dt);
  }
  /** How fast does this car want to drive right now? */
  think(car) {
    const { roads } = this, half = car.long / 2, far = car.v ** 2 / (2 * SOFT) + half + 22, way = car.way;
    if (car.hold) { if (!car.hold()) return 0; car.hold = null; }
    let v = way.limit * car.quick, dist = way.line.length - car.s, free = true;
    const stopIn = (metres) => { v = Math.min(v, speedFor(metres)); };
    const follow = (w, base) => { const o = this.leader(car, w, base); if (!o) return; v = Math.min(v, o.gap < 1.6 ? Math.max(0, o.v - 1) * Math.max(0, o.gap / 1.6) : speedFor(o.gap - 1.6, o.v)); o.gap < 40 && this.overtake(car, o); return o.car; };
    let before = follow(way, -car.s);
    v = Math.min(v, this.beside(car, way), car.ahead[0] ? this.beside(car, car.ahead[0]) : Infinity);
    if (way.gate && !way.gate.open) { const to = way.gate.at - car.s - half; if (to < 4) { way.gate.since ??= this.now; if (way.gate.test()) way.gate.open = true; else if (this.now - way.gate.since > 12 && car.v < 0.3 && this.driveOn(car)) return 0; } if (!way.gate.open) stopIn(to); }
    const here = roads.cells.get(way.cell);
    if (here && !way.odd && car.s + half < way.line.length - 1.6 && this.feetOn(here, way, way.to, here.junction ? 3 : 6)) stopIn(way.line.length - 2.1 - car.s - half);
    for (let n = 0; n < car.ahead.length && dist < far; n++) {
      const next = car.ahead[n], cell = roads.cells.get(next.cell); if (!cell) break;
      v = Math.min(v, speedFor(dist - half, next.limit * car.quick));
      if (cell.junction && !car.grants.includes(next)) {
        if (before && !before.grants.some((g) => g.cell === next.cell) && before.way.cell !== next.cell) free = false;
        if (!free || dist - half > car.v ** 2 / (2 * SOFT) + 10 || !this.ask(car, next, car.ahead.slice(n + 1, n + 4))) { stopIn(dist - half - 0.4); break; }
      } else if (!cell.junction && (this.feetOn(cell, next, next.from) || (!next.odd && this.feetOn(cell, next, next.to)))) { stopIn(dist - half - 0.4); break; }
      before = follow(next, dist) ?? before;
      dist += next.line.length;
    }
    const last = car.ahead.at(-1) ?? way;
    if (!last.gone && !car.ahead.length) v = Math.min(v, Math.max(0.3, speedFor(way.line.length - car.s)));
    else if (way.reverse) v = Math.min(v, Math.max(0.5, speedFor(way.line.length - car.s)));
    return v;
  }
  /** It cannot turn into the driveway, because the street is too busy. It drives on and comes back another way. */
  driveOn(car) {
    const old = car.way, to = (old.from + 2) % 4, cell = this.roads.cells.get(old.cell); old.gate.since = this.now;
    if (cell.links[to] === undefined) return false;
    car.way = this.roads.way(old.cell, old.from, to, LANE, LANE);
    if (this.plan(car)) return true;
    car.way = old; return false;
  }
  /** Somebody drives next to it in the lane it wants to change to. Then it falls back a little. */
  beside(car, way) {
    if (way.a === way.b || way.odd || way.cell < ENDS[0] || way.from % 2 !== 1 || way.to % 2 !== 1) return Infinity;
    const step = way.to === EAST ? 1 : -1; let v = Infinity, to = way.b;
    for (const w of car.ahead.slice(0, 3)) if (w.a === to && w.cell >= ENDS[0] && w.to % 2 === 1 && w.from % 2 === 1) to = w.b;      // the lane it will be in at the end
    for (let n = -1; n <= 2; n++) for (const o of this.roads.cells.get(way.cell + n * step)?.cars ?? []) if (o !== car && !o.way.odd && o.way.to === way.to && Math.abs(o.way.b - to) < 2.2 && Math.abs(o.way.b - car.way.b) > 1.2 && Math.abs(o.x - car.x) < (car.long + o.long) / 2 + 3 && (o.x - car.x) * step > -2) v = Math.min(v, o.v < 6 ? (way === car.way ? 0 : 1.5) : o.v - 4);
    return v;
  }
  /** The next car in front on this way: { car, gap, v }. `base` is how far the beginning of the way is from the middle of this car. */
  leader(car, w, base) {
    const cell = this.roads.cells.get(w.cell); let best = null;
    for (const o of cell?.cars ?? []) {
      if (o === car) continue;
      const p = o.way; let along; if (!p) continue;
      if (p.odd || w.odd) {
        if (o.hold) continue;      // still stands on its parking spot
        if (w.reverse && !p.reverse) continue;      // it has looked before, and now all others wait for it
        if (w.odd && p.odd && !p.reverse && (p.from !== undefined && p.from === w.from ? base < 0 && o.s < car.s : o.id > car.id)) continue;
        if (w.odd && !p.odd) { if (w.from !== undefined ? p.from !== w.from : p.to !== w.to) continue; along = w.from !== undefined ? o.s : w.line.length - p.line.length + o.s; }
        else {
          const [hx, hz] = this.heading(o); let hit = Infinity;
          for (const k of [-0.5, 0, 0.5]) { const n = w.line.near(o.x + hx * o.long * k, o.z + hz * o.long * k); if (n.away < 2 && n.s < hit && base + n.s > 0) hit = n.s; }
          // It is only starting to turn, but it needs this part of the street in a moment
          if (p.claims && p.gate?.open !== false && !w.reverse && (!w.odd || p.reverse)) for (const [x, z] of p.claims) { const n = w.line.near(x, z); if (n.away < 0.6 && n.s - 1.5 < hit && base + n.s - 1.5 > car.long / 2) hit = n.s - 1.5; }
          if (hit === Infinity) continue;
          along = hit + o.long / 2;
        }
      } else if (p.from === w.from) {
        if (cell.highway) { const t = o.s / p.line.length, lane = (q) => (q.to % 2 === q.from % 2 ? q.a + (q.b - q.a) * t : q.a); if (Math.abs(lane(p) - lane(w)) > 2.2) continue; }
        along = o.s;
      } else if (p.to === w.to && Math.abs(p.b - w.b) < 2.2) along = w.line.length - p.line.length + o.s;
      else continue;
      const ahead = base + along; if (ahead < 0 || (ahead === 0 && o.id > car.id)) continue;
      const gap = ahead - (car.long + o.long) / 2; if (!best || gap < best.gap) best = { car: o, gap, v: p.odd ? 0 : o.v };
    }
    return best;
  }
  /** On the highway a car goes around a slower one, when the other lane is free and no crossing is near. */
  overtake(car, slow) {
    if (car.goal !== 'out' || slow.v > car.way.limit * car.quick * 0.85 || this.now < (car.wait ?? 0)) return;
    const { way, ahead } = car, { cells } = this.roads, high = (w) => w && w.cell >= ENDS[0] && !w.odd && w.from % 2 && w.to % 2; if (!high(way) || way.a !== way.b || ahead.length < 9) return;
    for (let n = 0; n < 8; n++) if (!high(ahead[n]) || cells.get(ahead[n].cell)?.light || car.grants.includes(ahead[n])) return;
    const to = way.b === INNER ? OUTER : way.b === OUTER ? INNER : 0, step = way.to === EAST ? 1 : -1; if (!to) return;
    for (let n = -3; n <= 5; n++) for (const o of cells.get(way.cell + n * step)?.cars ?? []) if (o !== car && o.way.to === way.to && (Math.abs((o.way.b ?? to) - to) < 2.2 || o.lane === to)) { const away = (o.x - car.x) * step - (car.long + o.long) / 2 * Math.sign((o.x - car.x) * step); if (away > -10 - Math.max(0, o.v - car.v) * 3 && away < 22) return; }
    let lane = way.b, k = 0; const from = way.b;
    car.ahead = ahead.map((w) => { if (!high(w) || k < 0) { k = -1; return w; } const b = k < 3 ? from + (to - from) * ++k / 3 : to, n = this.roads.way(w.cell, w.from, w.to, lane, b); lane = b; return w.gone ? { ...n, gone: true } : n; });
    car.grants = car.grants.filter((g) => g === car.back); car.wait = this.now + 5; car.lane = to;
  }
  move(car, dt) {
    car.v = car.next; car.s += car.v * dt;
    while (car.s >= car.way.line.length - (car.way.end || car.way.reverse ? 0.08 : 0)) {
      if (!car.ahead.length) { if (car.way.gone) this.remove(car); else this.put(car, car.goal); car.trip.done = true; return; }
      const old = car.way; car.s = Math.max(0, car.s - old.line.length); car.way = car.ahead.shift(); car.back = old.reverse ? null : old;
      if (old.reverse) car.v = 0;
    }
    car.still = car.v < 0.1 ? car.still + dt : 0;
    if (car.still > 150 && !car.hold) { this.gaveUp++; this.lose(car); return; }      // hopelessly stuck: this should never happen
    this.pose(car);
  }
  /** Where the car is. Its two axles follow the line, so it turns the way a real one does. */
  pose(car) {
    const { way, s, ahead, back } = car, a = car.long * 0.3, d = way.reverse ? -a : a;
    const on = (t) => { if (t < 0 && back && !way.reverse) return back.line.at(back.line.length + t); const n = ahead[0]; return t > way.line.length && n && !way.reverse && !n.reverse ? n.line.at(t - way.line.length) : way.line.at(t); };
    const [fx, fz] = on(s + d), [rx, rz] = on(s - d);
    car.x = (fx + rx) / 2; car.z = (fz + rz) / 2; car.turn = Math.atan2(rx - fx, rz - fz);
    // Blinking before it turns: 1 is left, 2 is right
    const soon = [way, ...ahead.slice(0, 2)].find((w) => w.from !== undefined && w.to !== undefined && w.from % 2 !== w.to % 2);
    car.blink = soon ? (turnOf(soon.from, soon.to) === 1 ? 1 : 2) : 0;
  }
  /** Is there room at the end of the highway for one more? */
  roomAt(end) { const to = end === ENDS[0] ? EAST : WEST, { x } = this.roads.cells.get(end); return !this.cars.some((o) => Math.abs(o.x - x) < 26 && o.way.to === to); }
}
