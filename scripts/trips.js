// Who goes where, and why. Nobody is out without a reason: people go to work, shop, visit friends or walk the dog, vans bring goods, new families arrive.
// traffic.js moves the cars and walkers.js the people. Trips are not saved: when a city is opened, everybody simply sets out again.
import { HOMES, NONE, SHOPS, at, xOf, zOf } from './map.js';
import { CURB, EAST, ENDS, Roads, WEST } from './roads.js';
import { KINDS } from './shops.js';
import { CARS, Traffic } from './traffic.js';
import { Walkers } from './walkers.js';
import { luck } from './world.js';

/** Numbers to play with. The ones on the "Game" object in the editor go over these. */
export const HABITS = {
  outside: 0.18,          // so many of the people are on their way somewhere at the same time (0.25 would be every fourth)
  through: 15,            // cars and trucks a minute that only pass through on the highway, in each direction
  mostCars: 150,          // never more cars on the move than this, and never more people on foot
  mostWalkers: 240,
  secondCars: 0.3,        // how many homes have one more car at the street
};
/** Why somebody drives past the city without stopping. The second list is for trucks. */
const PASSING = ['On the way to the coast', 'Driving home from a long trip', 'Visiting family in another city', 'On a business trip', 'On the way to the mountains', 'Going to a concert in the next city', 'Moving to another city'];
const HAULING = ['Taking furniture to another city', 'Taking food to the next city', 'Bringing parts to a factory', 'Taking parcels to the next city', 'Driving back empty'];

/** The way out of a family home, from where somebody stands to the street. */
const leaving = (plan, [x, z]) => { const way = plan.path(x, z, plan.around(...plan.exit.spot, 0.3)); return way && [[x, z], ...way]; };

export class Trips {
  /** `look(place)` says where the door of a building is and where cars can stand: { door: [x, z], cars: [[x, z], ...] } in metres on its lot. */
  constructor(city, look, habits = {}, dice = Math.random) {
    Object.assign(this, { city, look, dice, habits: { ...HABITS, ...habits }, tasks: [], out: new Map(), garages: new Map(), arriving: new Set(), next: [0, 1], checked: null, inShops: 0, pause: 0, want: 0, open: [] });
    this.streets = city.streets; this.roads = new Roads(city.streets, city.own);
    this.traffic = new Traffic(this.roads, dice); this.walkers = new Walkers(this.roads, dice); this.walkers.lights = this.traffic.lights;
  }
  pick(list) { return list[Math.floor(this.dice() * list.length)]; }
  between(a, b) { return a + this.dice() * (b - a); }
  /** Does this building still stand there? */
  stands(place) { return this.city.places.get(place.i) === place; }

  // ---- places to stand ----
  /** From metres on a lot to metres on the map. */
  onLot(i, x, z) { const l = this.city.lot(i), c = Math.cos(l.turn), s = Math.sin(l.turn); return [l.x + x * c + z * s, l.z - x * s + z * c]; }
  /** Says which piece of street a spot belongs to, and how far along it (u) and beside it (v) that is. Again after streets have changed. */
  locate(spot) {
    const cell = spot.kind === 'lot' ? this.roads.front(this.city.lot(spot.lot), spot.x, spot.z) : this.roads.cells.get(spot.cell) ?? this.roads.ownAt(spot.x, spot.z); if (!cell) return spot;
    [spot.u, spot.v] = cell.uv(spot.x, spot.z); spot.cell = cell.id; return spot;
  }
  /** Parking spot number n in front of a building. */
  lotSpot(place, n) { const [x, z] = this.onLot(place.i, ...this.look(place).cars[n]); return this.locate({ key: `${place.i}/${n}`, kind: 'lot', lot: place.i, n, sides: [EAST, WEST], x, z, turn: this.city.lot(place.i).turn }); }
  /** A place at the edge of the street, one on each side of a square. Nobody may park in front of a driveway. */
  curbSpot(cellId, south) {
    const cell = this.roads.cells.get(cellId), key = `${cellId}${south ? 's' : 'n'}`; if (!cell?.straight || this.traffic.taken.has(key)) return null;
    // Which lots are beside it?
    const { city } = this, lots = cell.own ? [...city.own.lots.values()].filter((l) => Math.abs(l.x - cell.x) < 32 && Math.abs(l.z - cell.z) < 32).map((l) => [l.i, cell.uv(l.x, l.z)]).filter(([, [u, v]]) => Math.abs(u) < 15 && v * (south ? 1 : -1) > 5 && Math.abs(v) < 18).map(([i]) => i) : [at(xOf(cellId), zOf(cellId) + (south ? 1 : -1))]; if (!lots.some((i) => city.zoneOf(i) !== NONE)) return null;
    const drives = lots.flatMap((i) => { const p = city.places.get(i); return p ? this.look(p).cars.map((c) => cell.uv(...this.onLot(i, ...c))[0]) : []; });
    const u = [0, 2.2, -2.2].find((n) => Math.abs(n) + 2.4 < cell.half + 0.3 && drives.every((d) => Math.abs(d - n) >= 4.1)); if (u === undefined) return null;
    const v = south ? CURB : -CURB, [x, z] = cell.at(u, v), [dx, dz] = cell.dir(u);
    return { key, kind: 'curb', cell: cellId, south, sides: [south ? WEST : EAST], x, z, u, v, turn: south ? Math.atan2(-dx, -dz) : Math.atan2(dx, dz) };
  }
  /** The street in front of a building: { cell, south }. `south` says on which side of the street the building is. */
  front(place) { const [x, z] = this.onLot(place.i, 0, 0), cell = this.roads.front(this.city.lot(place.i), x, z); return { cell, south: cell ? cell.uv(x, z)[1] > 0 : false }; }
  /** A free parking spot for a guest. */
  findSpot(place) {
    if (place.type === SHOPS) for (const n of this.look(place).cars.keys()) if (!this.traffic.taken.has(`${place.i}/${n}`)) return this.lotSpot(place, n);
    const { cell, south } = this.front(place); if (!cell) return null; const [west, east] = [cell.links[WEST], cell.links[EAST]];
    for (const [id, side] of [[cell.id, south], [cell.id, !south], [west, south], [east, south], [west, !south], [east, !south]]) { const spot = this.curbSpot(id, side); if (spot) return spot; }
    return null;
  }
  /** Where people on foot come out of a building, or out of a car at the street. `start`: where somebody of a family stands in the house right now. */
  door(place, start = null) {
    const { door: [dx, dz], cars, plan } = this.look(place), blocked = !plan && cars.some(([x]) => Math.abs(x - dx) < 1.2), lead = plan ? (start && leaving(plan, start)) || [...plan.exit.way] : [[dx, dz]];
    if (blocked) lead.push([dx, dz + 0.9], [dx + 1.5, dz + 0.9]);      // a car can stand in front of the door: go around it
    const spots = lead.map((p) => this.onLot(place.i, ...p)), cell = this.roads.front(this.city.lot(place.i), ...spots.at(-1)), [u, v] = cell?.uv(...spots.at(-1)) ?? [0, 0]; return { i: cell?.id, south: v > 0, u, lead: spots };
  }
  /** The way on foot from a parked car to a door. */
  fromCar(spot, place, start = null) {
    if (spot.lot !== place.i) { const cell = this.roads.cells.get(spot.cell); return cell ? this.walkers.route({ i: spot.cell, south: spot.south, u: spot.u, lead: [cell.at(spot.u, spot.v + (spot.south ? 1.3 : -1.3))] }, this.door(place, start), this.between(-0.4, 0.4)) : null; }
    const { cars, door: [dx, dz], plan } = this.look(place), [cx, cz] = cars[spot.n] ?? [0, 4.5];
    if (plan) { const to = start ?? plan.exit.door ?? plan.exit.spot, side = [-1.3, 1.3].map((n) => [cx + n, cz]).filter(([x]) => Math.abs(x) < 7).map(([x, z]) => [[x, z], ...(plan.path(x, z, plan.around(...to, 0.6)) ?? [])]).sort((a, b) => (b.length > 1) - (a.length > 1) || Math.abs(a[0][0] - to[0]) - Math.abs(b[0][0] - to[0]))[0]; return [...side, to].map((p) => { const [x, z] = this.onLot(place.i, ...p); return { x, z }; }); }
    const x = cx + (Math.sign(dx - cx) || 1) * 1.4, z = place.type === SHOPS ? dz + 0.9 : cz;
    return [[x, cz], [x, z], [dx, z], [dx, dz]].map((p) => { const [a, b] = this.onLot(place.i, ...p); return { x: a, z: b }; });
  }

  // ---- the cars of the people who live here ----
  garage(place) {
    if (!this.garages.has(place)) this.garages.set(place, []);      // a list of cars for each home
    return this.garages.get(place);
  }
  /** Every home gets the cars that it should have. */
  checkGarages() {
    const { traffic } = this;
    for (const [place, cars] of this.garages) if (!this.stands(place)) { for (const c of cars) if (!c.away) traffic.remove(c); this.garages.delete(place); }
    for (const p of this.city.places.values()) {
      if (p.type !== HOMES || p.built < 1 || !p.people || this.arriving.has(p)) continue;
      const cars = this.garage(p);
      this.look(p).cars.forEach((_, n) => { if (this.hasCar(p, n) && !cars.some((c) => c.n === n)) { const spot = this.lotSpot(p, n); traffic.put(this.homeCar(p, n, spot), spot); } });
      if (p.home) for (const c of [...cars]) if (!c.away && c.keeps && c.n !== 9 && !this.fits(p, c)) { traffic.remove(c); cars.splice(cars.indexOf(c), 1); }      // the driveway has been moved
      if (p.people > 1 && !p.home && luck(p.i, 4) < this.habits.secondCars && !cars.some((c) => c.n === 9)) { const { cell, south } = this.front(p), spot = this.curbSpot(cell?.id, south); if (spot) traffic.put(this.homeCar(p, 9, spot), spot); }
    }
  }
  fits(p, car) { const c = this.look(p).cars[car.n]; if (!c) return false; const [x, z] = this.onLot(p.i, ...c); return Math.hypot(car.keeps.x - x, car.keeps.z - z) < 0.1; }
  hasCar(p, n) { return p.home ? !!p.people && n < this.look(p).cars.length : p.people > n * 2 && luck(p.i, n + 5) < 0.75; }
  homeCar(p, n, spot) { const l = luck(p.i * 7 + n, 1), car = this.traffic.make(l < 0.45 ? 'sedan' : l < 0.86 ? 'wagon' : 'pickup', luck(p.i * 7 + n, 2), { n, keeps: spot }); this.garage(p).push(car); return car; }

  // ---- trips ----
  /** Starts something that goes on for a while. Each `yield` in it waits: for some seconds, or until a walk or a drive is over. */
  begin(steps) { this.tasks.push({ steps, wait: null }); }
  runTasks(dt) {
    for (const task of [...this.tasks]) {
      let guard = 0;
      while (guard++ < 20) {
        if (typeof task.wait === 'number') { if ((task.wait -= dt) > 0) break; } else if (task.wait && !task.wait.done) break;
        const { value, done } = task.steps.next(task.wait?.ok !== false);
        if (done) { this.tasks.splice(this.tasks.indexOf(task), 1); break; }
        task.wait = value; if (typeof value === 'number') break;
      }
    }
  }
  /** How far two buildings are from each other. */
  far(p, q) { const a = this.city.lot(p.i), b = this.city.lot(q.i); return Math.hypot(a.x - b.x, a.z - b.z); }
  walk(who, points, why, more) { return points ? this.walkers.go(points, { who, why, ...more }) : { done: true, ok: false }; }

  /** Somebody goes to a place, stays for a while, and comes home again. On foot when it is near, or else by car. */
  *visit(who, place, why, stay, whyBack, bag) {
    const home = who.home, { x: ax, z: az } = this.city.lot(home.i), { x: bx, z: bz } = this.city.lot(place.i), far = Math.abs(ax - bx) + Math.abs(az - bz) + (az * bz < 0 ? 70 : 0);
    const car = far > 130 && !(far < 260 && this.dice() < 0.45) && (who.sent || this.traffic.cars.length < this.habits.mostCars) ? this.garage(home).find((c) => c.spot && !c.away) : null, spot = car && this.findSpot(place);
    if (car && spot) {
      const at = car.keeps; car.away = true;
      this.traffic.taken.set(spot.key, car);
      yield this.walk(who, Walkers.back(this.fromCar(at, home, who.start)), why); who.start = null;
      Object.assign(car, { why, who });
      if (car.spot && (yield this.traffic.drive(car, spot)) && this.stands(place)) {
        yield this.walk(who, this.fromCar(spot, place), why);
        yield* this.inside(place, stay, who);
        if (this.stands(place)) yield this.walk(who, Walkers.back(this.fromCar(spot, place)), whyBack, { bag });
      }
      car.why = whyBack;
      if (this.stands(home)) {
        if (!(yield this.traffic.drive(car, at))) this.traffic.put(car, at);
        if (this.stands(home)) yield this.walk(who, this.fromCar(at, home), whyBack, { bag });
      } else { car.why = { title: 'Staying with friends', text: 'Until there is a new home in the city' }; yield this.traffic.drive(car, 'out'); }
      car.away = false; if (!this.stands(home)) this.traffic.remove(car);
    } else if (who.sent || (far < 420 && this.walkers.all.length < this.habits.mostWalkers)) {
      const off = this.between(-0.55, 0.55), way = this.walkers.route(this.door(home, who.start), this.door(place), off); if (!way) return; who.start = null;
      const w = this.walk(who, way, why); yield w;
      if (w.lost || !this.stands(place)) return;
      yield* this.inside(place, stay, who);
      if (this.stands(home) && this.stands(place)) yield this.walk(who, this.walkers.route(this.door(place), this.door(home), -off), whyBack, { bag });
    }
  }
  *inside(place, seconds, who = {}) { this.inShops++; who.inside = place; for (let s = 0; s < seconds && this.stands(place) && !who.back; s++) yield 1; who.inside = null; this.inShops--; }

  *stroll(who) {
    const { home } = who, dog = !home.home && luck(home.i, 77) < 0.4, off = this.between(-0.5, 0.5), title = dog ? 'Walking the dog' : 'Out for a walk';
    const from = this.door(home, who.start), here = this.door(home); let way = this.walkers.around(from, home.i, off, here);
    if (!way) { const near = [...this.city.places.values()].filter((p) => p !== home && this.far(p, home) < 130); if (!near.length) return; const to = this.door(this.pick(near)), go = this.walkers.route(from, { ...to, lead: [] }, off), back = this.walkers.route({ ...to, lead: [] }, here, -off); if (!go || !back) return; way = [...go, ...back]; }
    yield this.walk(who, way, { title, text: 'Once around the neighborhood' }, { dog });
  }

  /** One of the people who are at home sets out. */
  someoneGoes() {
    const { homes } = this.city, home = this.pick(homes); if (!home?.people || home.built < 1 || this.arriving.has(home) || home === this.playing) return;      // the family that you play goes when you say so
    const n = Math.floor(this.dice() * home.people), out = this.out.get(home) ?? this.out.set(home, new Set()).get(home); if (out.has(n)) return;
    const shops = this.open.filter((s) => this.stands(s)), who = { home, n, works: n < home.work.length }, other = this.dice(); let steps; if (home.home) (this.sent ??= new Map()).set(`${home.i}/${n}`, who);
    if (who.works && this.dice() < 0.8) {
      const shop = this.city.places.get(home.work[n]); if (!shop || shop.built < 1) return;
      steps = this.visit(who, shop, { title: 'Going to work', text: `At ${shop.name}` }, this.between(60, 150), { title: 'Coming home from work', text: `From ${shop.name}` });
    } else if (shops.length && other < 0.55) {
      const far = (s) => this.far(s, home);
      const shop = [0, 1, 2].map(() => this.pick(shops)).sort((a, b) => far(a) - far(b))[0], { errand: [going, coming], bag } = KINDS[shop.kind];
      steps = this.visit(who, shop, { title: going, text: `At ${shop.name}` }, this.between(12, 35), { title: coming, text: `From ${shop.name}` }, bag);
    } else if (other < 0.72 && homes.length > 1) {
      const friend = [0, 1, 2].map(() => this.pick(homes)).filter((h) => h !== home && h.people).sort((a, b) => this.far(a, home) - this.far(b, home))[0]; if (!friend) return;
      steps = this.visit(who, friend, { title: 'Visiting friends', text: `In a home of ${friend.people}` }, this.between(20, 50), { title: 'Coming home from friends', text: 'It was a nice visit' });
    } else steps = this.stroll(who);
    out.add(n);
    this.begin((function* () { yield* steps; out.delete(n); })());
  }

  /** Sends somebody of a family that you play somewhere: to a building, or for a walk (null). `start` is where they stand on their lot. Gives false when there is no street. */
  send(home, n, place, start) {
    if (!this.front(home).cell || (place && (!this.stands(place) || !this.front(place).cell))) return false;
    const who = { home, n, works: n < home.work.length, sent: true, start }, out = this.out.get(home) ?? this.out.set(home, new Set()).get(home); if (out.has(n)) return false; let steps;
    if (!place) steps = this.stroll(who);
    else if (place.type === SHOPS && home.work[n] === place.i) steps = this.visit(who, place, { title: 'Going to work', text: `At ${place.name}` }, 60, { title: 'Coming home from work', text: `From ${place.name}` });
    else if (place.type === SHOPS) { const { errand: [going, coming], bag } = KINDS[place.kind]; steps = this.visit(who, place, { title: going, text: `At ${place.name}` }, 15, { title: coming, text: `From ${place.name}` }, bag); }
    else steps = this.visit(who, place, { title: 'Visiting friends', text: place.home ? `At the home of the ${place.home.name} family` : `In a home of ${place.people}` }, 25, { title: 'Coming home from friends', text: 'It was a nice visit' });
    (this.sent ??= new Map()).set(`${home.i}/${n}`, who); out.add(n); this.begin((function* () { yield* steps; out.delete(n); })()); return true;
  }
  /** Where somebody of a family is while they are out: a walker, a car, or the building they are in. */
  find(home, n) { const is = (o) => o.who?.home === home && o.who.n === n; return this.walkers.all.find(is) ?? this.traffic.cars.find(is) ?? this.sent?.get(`${home.i}/${n}`)?.inside ?? null; }
  /** Where somebody comes back into the house, in metres on the lot. */
  lastSeen(home) { return home.home?.plan.exit.door ?? null; }
  comeBack(home, n) { const who = this.sent?.get(`${home.i}/${n}`); if (who) who.back = true; }

  // ---- from outside ----
  *comeIn(car, end, goal) { while (!this.traffic.roomAt(end)) yield 0.5; return yield this.traffic.drive(car, goal, end); }
  *passBy(end) {
    let r = this.dice() * 100; const kind = Object.keys(CARS).find((k) => (r -= CARS[k].share) < 0) ?? 'sedan', big = kind === 'truck' || kind === 'semi';
    yield* this.comeIn(this.traffic.make(kind, this.dice(), { why: { title: big || kind === 'van' ? 'Passing through with goods' : 'Passing through', text: this.pick(big || kind === 'van' ? HAULING : PASSING) } }), end, 'out');
  }
  /** A van comes over the highway, somebody carries something in, and it drives off again. */
  *deliver(place, why, whyBack, stay, paint) {
    const van = this.traffic.make('van', paint, { why }), spot = this.findSpot(place); if (!spot) return;
    this.traffic.taken.set(spot.key, van);
    if ((yield* this.comeIn(van, this.pick(ENDS), spot)) && this.stands(place)) {
      const who = { home: place, n: 60, works: true };
      yield this.walk(who, this.fromCar(spot, place), why, { bag: true }); yield stay;
      if (this.stands(place)) yield this.walk(who, Walkers.back(this.fromCar(spot, place)), whyBack);
    }
    van.why = whyBack; yield this.traffic.drive(van, 'out'); this.traffic.remove(van);
  }
  /** A new family comes over the highway with their own car, or with the moving van when they have none. */
  *moveIn(home) {
    const why = { title: 'Moving in', text: home.people > 1 ? `A family of ${home.people} on the way to their new home` : 'On the way to a new home' };
    if (this.hasCar(home, 0)) {
      const spot = this.lotSpot(home, 0), car = this.homeCar(home, 0, spot); Object.assign(car, { why, away: true, who: { home, n: 0 } });
      this.traffic.taken.set(spot.key, car);
      const ok = yield* this.comeIn(car, this.pick(ENDS), spot);
      car.away = false;
      if (!this.stands(home)) this.traffic.remove(car); else { if (!ok) this.traffic.put(car, spot); for (let n = 1; n < Math.min(4, home.people); n++) { this.walk({ home, n }, this.fromCar(spot, home), why); yield 0.9; } yield this.walk({ home, n: 0 }, this.fromCar(spot, home), why); }
    } else yield* this.deliver(home, why, { title: 'Moving van', text: 'Everything is unpacked, driving back' }, 6, 0.1);
    this.arriving.delete(home);
  }
  hear(news) {
    for (const { type, i } of news) {
      const place = this.city.places.get(i); if (type !== 'moved in' || !place || this.arriving.size > 24 || this.traffic.cars.length > this.habits.mostCars * 0.7) continue;      // when very many come at once, some are simply there
      this.arriving.add(place); this.begin(this.moveIn(place));
      if (this.hasCar(place, 0) && this.dice() < 0.4) this.begin(this.deliver(place, { title: 'Moving van', text: 'Brings the furniture of a new family' }, { title: 'Moving van', text: 'Everything is unpacked, driving back' }, 8, 0.1));
    }
  }

  // ---- time ----
  /** Lets time go by, in small steps so that nobody drives through anybody. */
  step(dt) { const n = Math.min(5, Math.ceil(dt / 0.04 - 0.01)); for (let k = 0; k < n; k++) this.tick(Math.min(0.1, dt / n)); }
  tick(dt) {
    const { city, habits, traffic, walkers } = this;
    if (city.streets !== this.streets) {
      this.streets = city.streets; this.roads = new Roads(city.streets, city.own);
      const spots = new Set(); for (const c of [...traffic.parked, ...traffic.cars, ...[...this.garages.values()].flat()]) for (const s of [c.spot, c.keeps, c.goal]) if (s?.key) spots.add(s);
      traffic.roads = walkers.roads = this.roads; for (const s of spots) if (s.kind !== 'lot' || city.places.has(s.lot)) this.locate(s);
      traffic.rebuild(this.roads);
      for (const w of walkers.rebuild(this.roads)) { w.lost = true; walkers.remove(w); }
      for (const car of [...traffic.parked]) if (!this.roads.cells.has(car.spot.cell) && !car.away) traffic.remove(car);
    }
    if ((this.pause -= dt) < 0) { this.pause = 0.5; this.want = Math.min(habits.mostCars + habits.mostWalkers, city.people * habits.outside); this.open = city.shops.filter((s) => s.built >= 1); }      // twice a second is enough for this
    if (city.changed !== this.checked) { this.checked = city.changed; this.checkGarages(); for (const home of this.out.keys()) if (!this.stands(home)) this.out.delete(home); for (const home of this.arriving) if (!this.stands(home)) this.arriving.delete(home); }
    // Enough people outside? If not, one more goes
    const onTheWay = walkers.all.length + traffic.cars.reduce((n, c) => n + (c.who ? 1 : 0), 0);
    if (this.dice() < (this.want - onTheWay) * dt * 0.15) this.someoneGoes();
    const shops = this.open;
    if (this.dice() < shops.length * dt / 300 && traffic.cars.length < habits.mostCars * 0.8) { const shop = this.pick(shops); if (this.stands(shop)) this.begin(this.deliver(shop, { title: 'Delivery', text: `Fresh goods for ${shop.name}` }, { title: 'Delivery', text: `Driving back from ${shop.name}` }, 5, 0.3 + this.dice() * 0.7)); }
    ENDS.forEach((end, n) => { if (habits.through > 0 && (this.next[n] -= dt) < 0) { this.next[n] = -Math.log(1 - this.dice()) * 60 / habits.through; this.begin(this.passBy(end)); } });
    this.runTasks(dt);
    traffic.register(); walkers.register();
    walkers.step(dt); traffic.step(dt);
  }
  /** Lets some time go by before anybody looks, so that the streets are not empty when a city is opened. */
  warmUp(seconds = 45) { for (let t = 0; t < seconds; t += 0.1) this.tick(0.1); }

  /** How many people who live here are on their way somewhere. */
  get outside() { return this.walkers.all.filter((w) => w.who?.n < 60).length + this.traffic.cars.filter((c) => c.who).length; }
  /** Who is at this spot? `reach` is in metres. */
  at(x, z, reach) {
    let best = null, least = Infinity;
    for (const w of this.walkers.all) { const d = Math.hypot(w.x - x, w.z - z) - 0.5; if (d < reach && d < least) { least = d; best = w; } }
    for (const c of this.traffic.cars) { const a = -Math.sin(c.turn), b = -Math.cos(c.turn), along = Math.max(-c.long / 2, Math.min(c.long / 2, (x - c.x) * a + (z - c.z) * b)), d = Math.hypot(x - c.x - a * along, z - c.z - b * along) - 1; if (d < reach && d < least) { least = d; best = c; } }
    return best;
  }
}
