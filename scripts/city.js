// The rules of the city: who moves in, what gets built, who works where. Nothing in here knows about pictures.
import { COLS, ROWS, HOMES, NONE, SHOPS, at, facing, forLot, xOf, zOf } from './map.js';
import { OWN_LOTS, OwnRoads, spots, squareOf } from './ownroads.js';
import { Plan } from './plan.js';
import { KINDS } from './shops.js';
import { layStreets, openLots, waysOf } from './streets.js';
import { LOT, middleOf } from './world.js';

/** Numbers to play with. The ones on the "Game" object in the editor go over these. */
export const RULES = {
  firstFamilies: 4,        // so many want to move in as soon as there is a neighborhood
  newcomers: 0.4,          // families who hear about the city on a day, even when it is still empty
  growth: 0.0013,          // and so many more for each person who lives here already
  peoplePerShop: 16,       // one shop for so many people
  buildDays: 6,            // how long a building takes
  babies: 0.35,            // chance for a baby in one home in one year
  movingOut: 0.25,         // chance in one year that somebody leaves a full home and looks for one of their own
  workers: 0.6,            // at most this part of the people wants to work in a business district. All others are retired or work from home
  mostInHome: 6,
};
export const MONTH = 30, YEAR = 360;       // days
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const FAMILIES = [1, 1, 2, 2, 2, 3, 3, 4, 4, 5];     // how many people come at once: one of these

export class City {
  constructor(rules = {}, dice = Math.random) {
    this.rules = { ...RULES, ...rules };
    this.dice = dice;
    this.zone = new Uint8Array(COLS * ROWS);   // what each lot is for
    this.places = new Map();                   // the building on a lot, by the number of the lot
    this.own = new OwnRoads(this);             // the roads that you build yourself, and the lots beside them
    this.layout([]);
    this.day = 60;                             // a city begins in March
    this.waiting = Array.from({ length: this.rules.firstFamilies }, () => this.family());   // families without a home yet
    this.coming = 0;                           // counts up to the next family
    this.monthStart = 0;                       // how many people there were when this month began
    this.events = [];                          // what happened, for pictures and sounds
    this.changed = 0;                          // counts up when anything changes: lots, buildings, people
    this.built = 0;                            // counts up only when lots or buildings change, so that pictures are not made again for every baby
    this.lists = { stamp: '' };                // homes and shops, kept until something changes
  }
  pick(list) { return list[Math.floor(this.dice() * list.length)]; }
  family() { return this.pick(FAMILIES); }
  tell(type, i) { this.events.push({ type, i }); this.changed++; if (type !== 'born' && type !== 'moved in') this.built++; }

  // ---- counting ----
  /** All homes and all shops. Going through a big city takes time, so the lists are only made again after a change. */
  sorted() {
    const stamp = `${this.built} ${this.places.size}`;
    if (this.lists.stamp !== stamp) { this.lists = { stamp, homes: [], shops: [] }; for (const p of this.places.values()) (p.type === HOMES ? this.lists.homes : this.lists.shops).push(p); }
    return this.lists;
  }
  get homes() { return this.sorted().homes; }
  get shops() { return this.sorted().shops; }
  get people() { return this.homes.reduce((n, h) => n + h.people, 0); }
  get working() { return this.homes.reduce((n, h) => n + h.work.length, 0); }
  get jobs() { return this.shops.reduce((n, s) => n + (s.built >= 1 ? KINDS[s.kind].jobs : 0), 0); }
  get date() { return `${MONTHS[Math.floor(this.day / MONTH) % 12]}, year ${Math.floor(this.day / YEAR) + 1}`; }
  staff(i) { let n = 0; for (const h of this.homes) for (const w of h.work) if (w === i) n++; return n; }
  free(type) { const out = []; for (let i = 0; i < this.zone.length; i++) if (this.zone[i] === type && !this.places.has(i)) out.push(i); for (const l of this.own.lots.values()) if (l.zone === type && !this.places.has(l.i)) out.push(l.i); return out; }
  /** What a lot is for. Lots with a number from OWN_LOTS on lie beside your own roads, all others are squares of the map. */
  zoneOf(i) { return i >= OWN_LOTS ? this.own.lots.get(i)?.zone ?? NONE : this.zone[i] ?? NONE; }
  /** Is there any land zoned for this? */
  has(type) { return this.zone.includes(type) || [...this.own.lots.values()].some((l) => l.zone === type); }
  /** Where a lot is: its middle in metres, and how it is turned. At 0 the house looks down the map. */
  lot(i) { if (i >= OWN_LOTS) return this.own.lots.get(i) ?? { x: 0, z: 0, turn: 0 }; const [x, z] = middleOf(i); return { i, x, z, turn: facing(i) > 0 ? 0 : Math.PI }; }
  get shopsWanted() { const n = this.people; return n < 5 ? 0 : Math.max(1, Math.floor(n / this.rules.peoplePerShop)); }
  /** How much people like to come here, from 0 to 1. Places to shop make a city nicer to live in. */
  get appeal() { const open = this.shops.filter((s) => s.built >= 1).length; return 0.4 + 0.6 * Math.min(1, open / Math.max(1, this.people / this.rules.peoplePerShop)); }

  /** Is there no land left to zone? */
  get full() { if (this.own.offers.size) return false; for (const i of this.open) if (this.zone[i] === NONE) return false; return true; }
  /** What the city would like you to do next. */
  get wish() {
    const homes = this.free(HOMES).length, shops = this.free(SHOPS).length, families = this.waiting.length;
    if (this.lost) return { type: 'road', text: 'One of your roads has no way to the highway. Connect it.' };
    if (this.full) return { type: '', text: homes || shops ? 'The whole map is zoned. The last lots are filling up.' : 'Every lot is taken. Your city is complete!' };
    if (!homes && !this.homes.length) return { type: 'homes', text: 'Zone a neighborhood so people can move in.' };
    if (!shops && this.shopsWanted > this.shops.length) return { type: 'shops', text: 'People need more places to shop. Zone a business district.' };
    if (!homes && families > this.homes.filter((h) => h.built < 1).length) return { type: 'homes', text: `${families} ${families === 1 ? 'family wants' : 'families want'} to move in. Zone more neighborhoods.` };
    return { type: '', text: 'Everyone has what they need.' };
  }

  // ---- what you do ----
  /** The lots in a rectangle that would change. */
  lotsIn(x0, z0, x1, z1, type) {
    const out = [];
    for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) {
      const i = at(x, z);
      if (x < 0 || z < 0 || x >= COLS || z >= ROWS || this.zone[i] === type || !(type === NONE ? forLot(x, z) : this.open.has(i))) continue;
      if (type !== NONE && this.places.has(i)) continue;       // only "Clear" tears buildings down
      out.push(i);
    }
    // Lots beside your own roads come first. A square lot that would lie on top of one is left out
    const [ax, bx, az, bz] = [Math.min(x0, x1) - COLS / 2, Math.max(x0, x1) + 1 - COLS / 2, Math.min(z0, z1) - ROWS / 2, Math.max(z0, z1) + 1 - ROWS / 2].map((n) => n * LOT), inside = (l) => l.x >= ax && l.x <= bx && l.z >= az && l.z <= bz;
    const zoned = [...this.own.lots.values()].filter((l) => inside(l) && l.zone !== type && (type === NONE || !this.places.has(l.i))), fresh = type === NONE ? [] : [...this.own.offers.values()].filter(inside), taken = new Set(fresh.flatMap((l) => spots(l).map(([x, z]) => squareOf(x, z))));
    return [...[...zoned, ...fresh].map((l) => l.i), ...(taken.size ? out.filter((i) => ![-1, 0, 1].some((dz) => [-1, 0, 1].some((dx) => taken.has(at(xOf(i) + dx, zOf(i) + dz))))) : out)];
  }
  /** Zones lots, or clears them, together with `roads` that you have built. Gives how many lots and roads that were. */
  setZone(lots, type, roads = []) {
    if (type === NONE) {      // the homes of your own families stay, and so do the roads they live at. They can only move out themselves
      roads = roads.filter((id) => ![...this.own.lots.values()].some((l) => l.road === id && this.places.get(l.i)?.home)); lots = lots.filter((i) => !this.places.get(i)?.home && !(i >= OWN_LOTS && !this.own.lots.has(i)));
    }
    if (!lots.length && !roads.length) return 0;
    const { own } = this, beside = lots.filter((i) => i >= OWN_LOTS); let grid = lots.filter((i) => i < OWN_LOTS);
    if (type === NONE) {
      for (const l of own.lots.values()) if (roads.includes(l.road)) this.tearDown(l.i);
      for (const i of beside) { this.tearDown(i); own.lots.delete(i); }
      own.remove(roads);
    } else for (const i of beside) { const l = own.offers.get(i) ?? own.lots.get(i); if (l) own.lots.set(i, Object.assign(l, { zone: type })); }
    if (beside.length && type !== NONE && grid.length) { this.layout(this.streets); grid = grid.filter((i) => this.open.has(i)); }
    for (const i of grid) { if (type === NONE) this.tearDown(i); this.zone[i] = type; }
    this.layout(type === NONE ? [] : this.streets);
    this.tell(type === NONE ? 'cleared' : 'zoned', lots[0] ?? 0);
    return lots.length + roads.length;
  }
  /** Builds a road that `own.plan` has worked out. Gives the node at its end, where the next one can go on. */
  buildRoad(plan) {
    if (plan.why || !plan.parts.length) return null;
    for (const i of plan.drop) if (i >= OWN_LOTS) this.own.lots.delete(i); else this.zone[i] = NONE;
    const end = this.own.build(plan);
    this.layout(this.streets); this.tell('road', 0);
    return end;
  }
  /** After every change of zones or roads: which streets there are, and where there is room for more. `before`: streets that stay. */
  layout(before) {
    const { own } = this; own.cover();
    let laid = layStreets(this.zone, before, own); if (!laid.joined) laid = layStreets(this.zone, [...before, ...(this.streets ?? [])], own);
    this.streets = laid.streets; own.offer(laid.nodes); this.open = openLots(this.streets, own);
    this.lost = [...own.lots.values()].some((l) => !laid.nodes.has(own.roads.get(l.road)?.a[0]));
  }

  // ---- your own families ----
  /** All homes that you have made yourself. */
  get families() { const { homes } = this; if (this.lists.families?.of !== homes) this.lists.families = Object.assign(homes.filter((h) => h.home), { of: homes }); return this.lists.families; }
  /** Why a family cannot move to this lot, or null when it can. */
  whyNot(i) { const p = this.places.get(i); if (p) return p.home ? `The ${p.home.name} family lives here` : p.type === HOMES ? 'Somebody lives here already' : 'A shop stands here'; if (this.zoneOf(i) === SHOPS) return 'This is a business district'; return this.zoneOf(i) === HOMES || this.open.has(i) || this.own.offers.has(i) ? null : 'There is no lot here'; }
  /** A family of yours moves to a lot: { name, members }. Everything about its home is in `home`. */
  settle(i, { name, members }, plan = new Plan()) {
    if (this.whyNot(i)) return null; if (this.zoneOf(i) !== HOMES) this.setZone([i], HOMES); if (this.zoneOf(i) !== HOMES) return null;
    const place = { i, type: HOMES, look: this.dice(), built: 1, people: 0, work: [], home: { name, members: [], plan } }; this.places.set(i, place); this.change(place, { name, members }); this.tell('family', i); return place;
  }
  /** Other people in the family, or other names. Grown-ups come first, because only they go to work. */
  change(place, { name, members }) { place.home.name = name; place.home.members = [...members.filter((m) => !m.child), ...members.filter((m) => m.child)]; place.people = members.length; place.work.length = Math.min(place.work.length, this.adults(place)); this.changed++; }
  /** How many in a home can go to work. */
  adults(h) { return h.home ? h.home.members.filter((m) => !m.child).length : h.people; }
  /** The family leaves its home and looks for another one in the city, like everybody else. */
  moveOut(i) { const p = this.places.get(i); if (!p?.home) return; delete p.home; this.tearDown(i); this.tell('cleared', i); }

  tearDown(i) {
    const place = this.places.get(i);
    if (!place || place.home) return;
    if (place.type === HOMES && place.people) this.waiting.unshift(place.people);     // they look for another home here
    if (place.type === SHOPS) for (const h of this.homes) h.work = h.work.filter((w) => w !== i);
    this.places.delete(i);
  }

  // ---- time ----
  /** Lets time go by, in days. */
  step(days) {
    for (const p of this.places.values()) if (p.built < 1) { p.built = Math.min(1, p.built + days / this.rules.buildDays); if (p.built >= 1) this.tell('built', p.i); }
    const before = Math.floor(this.day);
    this.day += days;
    for (let d = before; d < Math.floor(this.day); d++) this.nextDay(d + 1);
  }

  nextDay(day) {
    const { rules } = this, homes = this.homes, people = this.people;
    if (day % MONTH === 0) this.monthStart = people;

    // Word gets around, and more families want to come. When many are waiting already, no more do.
    if (this.has(HOMES) && this.waiting.length < 6 + homes.length * 0.1) this.coming += (rules.newcomers + people * rules.growth) * this.appeal;
    for (; this.coming >= 1; this.coming--) this.waiting.push(this.family());

    // They move in where a home is ready. For all others a home gets built, but only a few at the same time.
    for (const h of homes) if (h.built >= 1 && !h.people && this.waiting.length) { h.people = Math.min(this.waiting.shift(), rules.mostInHome); this.tell('moved in', h.i); }
    const sites = homes.filter((h) => h.built < 1).length, empty = homes.filter((h) => h.built >= 1 && !h.people).length;
    let build = Math.min(this.waiting.length - sites - empty, 1 + Math.floor(homes.length / 40));
    const free = build > 0 ? this.free(HOMES) : [];
    for (; build > 0; build--) { const i = this.goodLot(free); if (i < 0) break; this.places.set(i, { i, type: HOMES, look: this.dice(), built: 0, people: 0, work: [] }); this.tell('site', i); }

    // Shops open when there are enough customers
    if (this.shopsWanted > this.shops.length) {
      const i = this.goodLot(this.free(SHOPS));
      if (i >= 0) { const kind = this.nextKind(); this.places.set(i, { i, type: SHOPS, look: this.dice(), built: 0, kind, name: this.nameFor(kind) }); this.tell('site', i); }
    }

    // Every shop finds at most one new worker a day. First all are counted once, because asking every home for every shop takes far too long in a big city
    const staff = new Map(), able = []; let working = 0;
    for (const h of homes) { for (const w of h.work) staff.set(w, (staff.get(w) ?? 0) + 1); working += h.work.length; if (h.work.length < this.adults(h)) able.push(h); }
    for (const s of this.shops) {
      if (s.built < 1 || working >= people * rules.workers || !able.length || (staff.get(s.i) ?? 0) >= KINDS[s.kind].jobs) continue;
      const n = Math.floor(this.dice() * able.length), h = able[n]; h.work.push(s.i); working++;
      if (h.work.length >= this.adults(h)) { able[n] = able.at(-1); able.pop(); }
    }

    // Families grow, and grown-up children look for a home of their own
    for (const h of homes) {
      if (h.home) continue;      // you decide who belongs to your own families
      if (h.people >= 2 && h.people < rules.mostInHome && this.dice() < rules.babies / YEAR) { h.people++; this.tell('born', h.i); }
      else if (h.people >= 4 && this.dice() < rules.movingOut / YEAR) { h.people--; h.work.length = Math.min(h.work.length, h.people); this.waiting.push(1); }
    }
  }

  /** A city grows from the middle outward, but not like a ruler: a bit of luck decides too. Takes the lot out of the list. */
  goodLot(free) {
    let best = -1, least = Infinity;
    free.forEach((i, n) => { const l = this.lot(i), far = (Math.hypot(l.x / LOT, l.z / LOT * 1.4) + 3) * (0.6 + this.dice() * 0.8); if (far < least) { least = far; best = n; } });
    return best < 0 ? -1 : free.splice(best, 1)[0];
  }
  /** The kind of shop that is missing most. The first one is always a convenience store. */
  nextKind() {
    const have = {};
    for (const s of this.shops) have[s.kind] = (have[s.kind] ?? 0) + 1;
    const score = (k) => ((have[k] ?? 0) + 0.5 + (this.shops.length ? this.dice() * 0.6 : 0)) / KINDS[k].share;
    return Object.keys(KINDS).map((k) => [score(k), k]).sort((a, b) => a[0] - b[0])[0][1];
  }
  nameFor(kind) { const taken = new Set(this.shops.map((s) => s.name)), left = KINDS[kind].names.filter((n) => !taken.has(n)); return this.pick(left.length ? left : KINDS[kind].names); }

  ways(i) { return waysOf(this.streets, i) | this.own.bits(i); }

  // ---- saving ----
  toJSON() {
    const { day, waiting, coming, monthStart } = this;
    return { version: 5, day, waiting, coming, monthStart, zone: this.zone.join(''), streets: [...this.streets], places: [...this.places.values()], own: this.own };
  }
  static from(saved, rules, dice) {
    if (![1, 2, 3, 4, 5].includes(saved?.version) || saved.zone?.length !== COLS * ROWS) return null;     // from another version of the game
    const city = new City(rules, dice);
    Object.assign(city, { day: saved.day, waiting: saved.waiting, coming: saved.coming, monthStart: saved.monthStart });
    city.zone = Uint8Array.from(saved.zone, Number);
    city.own.load(saved.own);
    city.places = new Map(saved.places.map((p) => [p.i, p.home ? { ...p, home: { ...p.home, plan: Plan.from(p.home.plan) } } : p]));
    // Version 1 had houses where the wide highway is now. Those families look for another home.
    if (saved.version === 1) city.zone.forEach((type, i) => { if (type && !forLot(xOf(i), zOf(i))) { city.tearDown(i); city.zone[i] = NONE; } });
    city.layout(saved.streets);
    return city;
  }
}
