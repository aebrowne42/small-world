// Ready-made rooms and houses, and the houses that you have saved yourself. Rules only, no pictures.
// In a room, spots are metres from its middle, and the wall at the back is at -z. A thing is [name, x, z, quarter turns, colour].
import { save } from 'spritez';
import { ITEMS, OPENINGS, WALL } from './catalog.js';
import { HALF, Plan, SIDE, layerOf, onThing } from './plan.js';

const DOOR = 2, FRONT_DOOR = 12;
// size [wide, deep]     floor, paint: numbers in catalog.js     window: which kind     things
export const ROOMS = {
  living: { name: 'Living room', size: [5, 4], floor: 1, paint: 2, window: 4, things: [['sofa', 0, 0.75, 2], ['tv', 0, -1.75], ['rug', 0, -0.5], ['coffee', 0, -0.5], ['shelf', -2, -1.75], ['lamp', 1.75, -1.75], ['armchair', -1.75, 0.5, 1], ['palm', 2, 1.25], ['pendant', 0, -0.25]] },
  library: { name: 'Room with a fireplace', size: [4, 4], floor: 11, paint: 23, window: 11, things: [['fireplace', 0, -1.75], ['wing', -1.25, 0, 1], ['wing', 1.25, 0, 3], ['roundrug', 0, 0], ['shelf', -1.5, -1.75], ['shelf', 1.5, -1.75], ['side', -1.25, 1], ['chandelier', 0, 0]] },
  kitchen: { name: 'Kitchen', size: [4, 3], floor: 15, paint: 1, window: 7, things: [['fridge', -1.5, -1.25], ['counter', -0.5, -1.25], ['stove', 0.5, -1.25], ['sink', 1.5, -1.25], ['hood', 0.5, -1.25], ['upper', -0.5, -1.25], ['island', 0, 0.5], ['toaster', -0.6, -1.3], ['fruit', 0.4, 0.5], ['spots', 0, 0.25]] },
  dining: { name: 'Dining room', size: [4, 3], floor: 1, paint: 25, window: 4, things: [['table', 0, 0], ['chair', -0.5, -0.75], ['chair', 0.5, -0.75], ['chair', -0.5, 0.75, 2], ['chair', 0.5, 0.75, 2], ['vase', 0, 0], ['pendant', 0, 0], ['sideboard', 0, -1.25], ['plant', -1.75, -1.25]] },
  bedroom: { name: 'Bedroom', size: [4, 4], floor: 7, paint: 4, window: 3, things: [['bed', 0, -1], ['night', -1, -1.75], ['night', 1, -1.75], ['wardrobe', -1.75, 0.5, 1], ['dresser', 1.75, 0.25, 3], ['rug', 0, 0.5], ['ceiling', 0, 0.25]] },
  kids: { name: 'Children\'s room', size: [4, 3], floor: 3, paint: 9, window: 3, things: [['single', -1.5, -0.5], ['toybox', 0.5, -1.25], ['desk', 1.5, 0.25, 3], ['roundrug', 0, 0], ['blocks', 0, 0.25], ['poster', -0.5, -1.25], ['teddy', -0.6, -1.1], ['ceiling', 0, 0]] },
  bath: { name: 'Bathroom', size: [3, 3], floor: 19, paint: 29, window: 7, things: [['tub', -0.5, -1], ['toilet', 1.25, -1], ['basin', -1.25, 0.5, 1], ['bathmat', -0.5, 0], ['towels', 1.25, 0.5, 3], ['ceiling', 0, 0]] },
  shower: { name: 'Small bathroom', size: [2, 3], floor: 4, paint: 10, window: 7, things: [['shower', -0.5, -1], ['toilet', 0.75, -1], ['pedestal', -0.75, 0.25, 1], ['ceiling', 0, 0]] },
  study: { name: 'Study', size: [3, 3], floor: 2, paint: 27, window: 11, things: [['desk', 0, -1], ['shelf', -1.25, 0.5, 1], ['armchair', 1, 0.5, 3], ['globe', 1.25, -1.25], ['ceiling', 0, 0]] },
  hobby: { name: 'Hobby room', size: [4, 4], floor: 13, paint: 32, window: 15, things: [['easel', -1.25, -1], ['piano', 0.75, -1.5], ['guitar', 1.75, 0.25], ['workbench', -1.5, 0.75, 1], ['spots', 0, 0]] },
  sport: { name: 'Exercise room', size: [4, 3], floor: 13, paint: 5, window: 9, things: [['treadmill', -1.5, -0.5], ['weights', 1.25, -0.75], ['yoga', 0, 0], ['wallmirror', 0, -1.25], ['spots', 0, 0.25]] },
  hall: { name: 'Hall', size: [2, 3], floor: 15, paint: 26, window: 0, things: [['runner', 0, 0, 1], ['rack', 0, -1.25], ['ceiling', 0, 0]] },
  laundry: { name: 'Laundry room', size: [2, 2], floor: 5, paint: 1, window: 7, things: [['washer', -0.75, -0.75], ['dryer', -0.25, -0.75], ['basket', 0.75, -0.75], ['ceiling', 0, 0]] },
  garage: { name: 'Garage', size: [4, 5], floor: 24, paint: 34, window: 0, things: [['workbench', 0, -2], ['bike', -1.75, 0], ['ceiling', 0, 0]], garage: true },
};
/** The furniture of a ready-made room around the spot (x, z), turned by quarters. */
export const roomThings = ({ things }, x, z, quarter) => things.map(([id, a, b, turn = 0, look = 0]) => { const [u, v] = onThing({ x, z, turn: quarter }, [a, b]); return { id, x: u, z: v, turn: (turn + quarter) % 4, look }; });
export const roomSize = ({ size: [w, d] }, quarter) => (quarter % 2 ? [d, w] : [w, d]);
/** Why a ready-made room cannot be here, or null. x0 and z0 are its first cells. */
export function whyNoRoom(s, id, x0, z0, quarter = 0) {
  const [w, d] = roomSize(ROOMS[id], quarter), x1 = x0 + w - 1, z1 = z0 + d - 1; if (x0 < 0 || z0 < 0 || x1 >= SIDE || z1 >= SIDE) return 'It does not fit on the lot';
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) { if (s.room(x, z)) return 'There is a room already'; if (s.gap(x, z)) return 'The stairs come up here'; }
  if (s.things.some((t) => !['wall', 'ceil'].includes(layerOf(t.id)) && t.x > x0 - HALF && t.x < x1 + 1 - HALF && t.z > z0 - HALF && t.z < z1 + 1 - HALF)) return 'Furniture is in the way';
  return s.whyNoWall(Plan.around(x0, z0, x1, z1), WALL, true);
}
/** Builds it. The door comes where it leads into the house, and windows where it is outside. Gives what is wrong, or null. `missed` gets the names of what found no place. */
export function buildRoom(s, id, x0, z0, quarter = 0, missed = []) {
  const why = whyNoRoom(s, id, x0, z0, quarter); if (why) return why; const r = ROOMS[id], [w, d] = roomSize(r, quarter), x1 = x0 + w - 1, z1 = z0 + d - 1, edges = Plan.around(x0, z0, x1, z1), bad = s.addRoom(x0, z0, x1, z1); if (bad) return bad; s.layFloor(x0, z0, x1, z1, r.floor); s.paintRoom(x0, z0, r.paint);
  const all = roomThings(r, (x0 + x1 + 1) / 2 - HALF, (z0 + z1 + 1) / 2 - HALF, quarter), stands = (t) => ['floor', 'flat'].includes(layerOf(t.id)), put = (t) => { if (s.place(t.id, t.x, t.z, t.turn, t.look)) missed.push(t.id); };
  const mine = (c) => c[0] >= x0 && c[0] <= x1 && c[1] >= z0 && c[1] <= z1, other = (e) => { const [a, b] = Plan.beside(e); return mine(a) ? b : a; }, plain = (e) => s.get(e) === WALL, mid = (e) => Math.abs(e.x + (e.k === 'h' ? 0.5 : 0) - (x0 + x1 + 1) / 2) + Math.abs(e.z + (e.k === 'h' ? 0 : 0.5) - (z0 + z1 + 1) / 2);
  // The hall is the room with the most doors. New rooms want to have theirs there
  const count = new Map(), isDoor = (e) => OPENINGS[s.get(e)]?.door; for (const e of s.walls()) if (OPENINGS[e.what]?.door) for (const c of Plan.beside(e)) count.set(s.room(...c), (count.get(s.room(...c)) ?? 0) + 1);
  if (r.garage) for (const e of edges.filter((o) => o.k === 'h' && o.z === z1 + 1 && !s.room(...other(o))).sort((a, b) => mid(a) - mid(b)).slice(0, 2)) s.open(e, 14);
  const rank = (e) => { const n = s.room(...other(e)); return n ? 100 + (count.get(n) ?? 0) * 10 - mid(e) : (e.k === 'h' && e.z === z1 + 1 ? 10 : 0) - mid(e); }, doors = edges.filter((e) => plain(e) && (s.room(...other(e)) || !s.level || s.hasFloor(...other(e))) && !s.gap(...other(e))).sort((a, b) => rank(b) - rank(a)), what = (e) => (s.room(...other(e)) ? DOOR : FRONT_DOOR);
  all.filter(stands).forEach(put); if (doors.length && !edges.some((e) => isDoor(e) && s.room(...other(e))) && !doors.filter((e) => rank(e) > 50 || rank(doors[0]) < 50).some((e) => !s.open(e, what(e)))) {      // furniture is everywhere: then the best door wins
    const e = doors.find((o) => !s.things.some((t) => !mine([Math.floor(t.x + HALF), Math.floor(t.z + HALF)]) && s.blocks(t, o))); if (e) { for (const t of s.things.filter((o) => s.blocks(o, e))) { missed.push(t.id); s.take(t); } s.open(e, what(e)); }
  }
  // Small things come last, because they stand on others
  const later = all.filter((t) => !stands(t)); later.filter((t) => !ITEMS[t.id].small).forEach(put); later.filter((t) => ITEMS[t.id].small).forEach(put);
  let last = null; if (r.window) for (const e of edges.filter((o) => plain(o) && !s.room(...other(o)))) { const near = last && last.k === e.k && Math.abs(last.x - e.x) + Math.abs(last.z - e.z) < 2, corner = e.k === 'h' ? w > 2 && (e.x === x0 || e.x === x1) : d > 2 && (e.z === z0 || e.z === z1); if (!near && !corner && !s.things.some((t) => ITEMS[t.id].high > 1.4 && layerOf(t.id) === 'floor' && s.blocks(t, e)) && !s.open(e, r.window)) last = e; }
  return null;
}

// ---- houses ----
/** Builds a house out of rooms. Whatever does not work is remembered in `wrong`, so that the tests find it. */
function house(set, build) {
  const p = Object.assign(new Plan(), set, { wrong: [], missed: [] }), note = (what, why) => { if (why) p.wrong.push(`${what}: ${why}`); };
  build({ p, room: (level, id, x, z, quarter) => note(id, buildRoom(p.storeys[level], id, x, z, quarter, p.missed)), plain: (level, x0, z0, x1, z1, floor, paint) => { const s = p.storeys[level]; note('room', s.addRoom(x0, z0, x1, z1)); s.layFloor(x0, z0, x1, z1, floor); s.paintRoom(x0, z0, paint); }, put: (level, ...all) => { for (const [id, x, z, turn = 0, look = 0] of all) note(id, p.storeys[level].place(id, x, z, turn, look)); }, open: (level, k, x, z, what) => note(`${k} ${x} ${z}`, p.storeys[level].open({ k, x, z }, what)), lay: (level, ...r) => note('floor', p.storeys[level].layFloor(...r)), fence: (x0, z0, x1, z1, what = 21) => note('fence', p.addWalls(Plan.along(x0, z0, x1, z1), what)) });
  p.change(); return p;
}
export const HOUSES = {
  ready: { name: 'Family house', text: 'One floor, 3 rooms', make: () => Plan.ready() },
  tiny: { name: 'Tiny house', text: 'One floor, 2 rooms', make: () => house({ outside: 12, roof: 1, roofColor: 9, trim: 1, door: 6, pitch: 2 }, ({ plain, put, open, lay }) => {
    plain(0, 4, 4, 8, 8, 3, 1); plain(0, 9, 4, 10, 6, 4, 10); open(0, 'v', 9, 6, 2); open(0, 'h', 6, 9, 12); open(0, 'h', 8, 9, 4); open(0, 'v', 4, 7, 4); open(0, 'h', 5, 4, 3); open(0, 'h', 9, 4, 7); open(0, 'v', 11, 5, 7);
    put(0, ['endcounter', 1.75, -2.75], ['stove', 1, -2.75], ['fridge', 0, -2.75], ['bed', -2, -2], ['roundtable', 1, 0.5], ['chair', 0.25, 0.5, 1], ['chair', 1.75, 0.5, 3], ['shelf', -2.75, 0.5, 1], ['shower', 2.5, -2.5], ['toilet', 3.75, -2.5], ['pedestal', 3.75, -0.25, 3], ['pendant', 1, 0.5], ['ceiling', 3, -1.5], ['vase', 1, 0.5]);
    lay(0, 5, 9, 8, 10, 9); lay(0, 6, 11, 6, 13, 26); put(0, ['gardenchair', -1.5, 3], ['gardenchair', 1.5, 3], ['driveway', 5.75, 4.5], ['tree', -5, -5], ['bush', 5, -5], ['vegetables', -5, 3], ['flowers', 0.5, 4.75], ['flowers', -2.5, 4.75]);
  }) },
  two: { name: 'House with two floors', text: '7 rooms and a balcony', make: () => house({ outside: 1, door: 2, raise: 1 }, ({ room, plain, put, open, lay }) => {
    plain(0, 6, 4, 9, 10, 1, 26); open(0, 'h', 7, 11, 12); room(0, 'living', 1, 7); room(0, 'kitchen', 2, 4); room(0, 'study', 10, 3, 3); room(0, 'shower', 7, 1); open(0, 'v', 10, 9, 4); open(0, 'h', 9, 11, 3);
    plain(1, 6, 4, 9, 10, 7, 26); put(0, ['stairs', 2.5, 0], ['runner', 0.5, 2, 1], ['ceiling', 0.5, 1]); room(1, 'bedroom', 2, 7); room(1, 'kids', 2, 4); room(1, 'bath', 10, 3, 3); open(1, 'h', 7, 11, 4); open(1, 'v', 10, 8, 3); lay(1, 1, 7, 1, 10, 9); open(1, 'v', 2, 10, 5); put(1, ['plant', -0.75, 3.75, 2], ['ceiling', 0.5, 1], ['gardenchair', -5.5, 1.5]);
    lay(0, 7, 11, 7, 13, 25); put(0, ['driveway', 5.75, 4.5], ['tree', -5.5, 5.5], ['fir', -5.5, -5.5], ['bush', 5.5, -5.5], ['roses', -1.5, 4.5], ['roses', -3, 4.5], ['ballbush', 2.25, 4.75], ['bench', -4.25, -5.25]);
  }) },
  villa: { name: 'Villa with a pool', text: 'One floor, 5 rooms, flat roof', make: () => house({ outside: 7, roof: 3, trim: 1, door: 5, tall: 1 }, ({ room, plain, put, open, lay }) => {
    plain(0, 4, 3, 9, 8, 17, 1); for (const x of [4, 5, 6, 7]) open(0, 'h', x, 9, 8); open(0, 'h', 8, 9, 5); open(0, 'h', 9, 9, 5); room(0, 'bedroom', 0, 3); room(0, 'bath', 1, 7, 2); room(0, 'study', 10, 3); open(0, 'h', 8, 3, 9);
    put(0, ['fridge', -1.5, -3.75], ['counter', -0.5, -3.75], ['stove', 0.5, -3.75], ['sink', 1.5, -3.75], ['endcounter', 2.25, -3.75], ['hood', 0.5, -3.75], ['island', 0.5, -2], ['barstool', 0, -1.25, 2], ['barstool', 1, -1.25, 2], ['walltv', 2.75, 0.5, 3], ['bigsofa', -0.5, 0.5, 1], ['glasstable', 1, 0.5, 1], ['palm', -2.25, -0.25], ['globes', 0.5, -2], ['fruit', 0.5, -2]);
    lay(0, 3, 9, 9, 12, 28); lay(0, 4, 10, 7, 11, 32); lay(0, 9, 13, 9, 13, 25); put(0, ['lounger', -5, 4.5], ['lounger', -6.25, 4.5], ['parasol', 5, 0.5], ['gardenchair', 5, -0.5], ['gardenchair', 4, 0.5, 1], ['driveway', 5.75, 4.5], ['ballbush', 0.5, 6.25], ['ballbush', -1.5, 6.25], ['ballbush', -3.5, 6.25], ['birch2', -5.5, -5.5]);
  }) },
  country: { name: 'Country house', text: 'One floor, 7 rooms and a big garden', make: () => house({ outside: 15, roof: 1, roofColor: 5, pitch: 1, trim: 2, door: 4 }, ({ room, plain, put, open, lay, fence }) => {
    plain(0, 5, 6, 8, 9, 6, 2); open(0, 'h', 6, 10, 12); open(0, 'h', 8, 10, 11); room(0, 'library', 1, 6, 1); room(0, 'dining', 5, 3); room(0, 'kitchen', 1, 3); room(0, 'bedroom', 9, 5); room(0, 'kids', 9, 2); room(0, 'bath', 6, 0); put(0, ['roundrug', 0, 1], ['pendant', 0, 1], ['grandclock', -1.75, 2.75, 1]);
    lay(0, 6, 10, 6, 13, 25); fence(0, 13, 6, 13); fence(7, 13, 11, 13); fence(6, 13, 7, 13, 25); fence(0, 10, 0, 13); put(0, ['driveway', 5.75, 4.5], ['vegetables', -5, 4], ['vegetables', -5, 5.25], ['roses', 0.5, 3.5], ['roses', -1.5, 3.5], ['tree', -2, 5], ['birdbath', 1.25, 4.75], ['logs', -4, -6.25], ['doghouse', -5.5, -5.5], ['bush', 3.5, -6.25]);
  }) },
  town: { name: 'Town house', text: 'Three floors, 7 rooms', make: () => house({ outside: 5, roof: 2, roofColor: 0, pitch: 2, trim: 0, door: 3, raise: 2 }, ({ room, plain, put, open, lay, fence }) => {
    plain(0, 4, 6, 9, 10, 11, 25); put(0, ['turned', 2, 0.5]); open(0, 'h', 8, 11, 12); for (const x of [4, 5, 6]) open(0, 'h', x, 11, 15); room(0, 'kitchen', 4, 3); room(0, 'shower', 8, 3); plain(1, 4, 6, 9, 10, 1, 23); 
    put(0, ['tv', -2.75, 1.75, 1], ['sofa', 0, 1.75, 3], ['rug', -1.5, 1.75, 1], ['coffee', -1.25, 1.75, 1], ['lamp', -2.75, 3.75], ['pendant', -1.5, 1.75]);
    put(1, ['turned', -2, 0.5]); plain(2, 4, 3, 9, 10, 7, 4); room(1, 'kids', 4, 3); room(1, 'shower', 8, 3, 2); for (const x of [5, 7]) open(1, 'h', x, 11, 4); put(1, ['shelf', 2.75, 3, 3], ['armchair', 0.5, 3.25, 2], ['plant', 2.75, 2.25], ['roundrug', 0, 2.5], ['ceiling', 0, 2]);
    for (const x of [5, 7]) open(2, 'h', x, 11, 3); open(2, 'h', 7, 3, 3); open(2, 'v', 4, 9, 3); open(2, 'v', 10, 6, 3); put(2, ['canopy', 1, -2.75], ['night', -0.25, -3.75], ['night', 2.25, -3.75], ['bigwardrobe', 2.75, 2, 3], ['roundrug', 0.75, 0.5], ['vanity', 0.5, 3.5, 2], ['oldtub', -2, 3.25], ['chandelier', 0.5, 0.5]);
    lay(0, 8, 11, 8, 13, 10); fence(3, 13, 8, 13, 23); fence(9, 13, 11, 13, 23); fence(3, 11, 3, 13, 23); put(0, ['driveway', 5.75, 4.5], ['roses', -1, 5.25], ['roses', -2.5, 5.25], ['tree', -5.25, 0], ['trash', 3.5, 3], ['trampoline', -5.25, -4.5], ['lamppost', 2.75, 5.25]);
  }) },
};
/** The houses that you have saved: [{ name, plan }]. They stay when you begin a new city. */
export const library = { get all() { return save.get('houses', []); }, add(name, plan) { save.set('houses', [...this.all, { name, plan: JSON.parse(JSON.stringify(plan)) }].slice(-40)); }, take(n) { save.set('houses', this.all.filter((_, k) => k !== n)); } };
