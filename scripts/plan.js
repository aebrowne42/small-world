// The plan of a family home: walls, rooms, floors and furniture, on up to three floors. Rules only, no pictures. How people walk in it is in net.js.
// Spots are in metres from the middle of the lot, and the street is at +z, like for all other buildings. The ground floor is the Plan itself, the others are in `storeys`.
// An edge is where a wall can stand: { k: 'h', x, z } runs along the upper side of a cell, { k: 'v', x, z } along its left side.
import { FLOORS, HEIGHTS, ITEMS, OPENINGS, OUTSIDES, PAINTS, RAISE, SLAB, WALL, isWater, skinFor } from './catalog.js';
import { HALF, Net, SIDE, boxOf, cell, edgeBox, layerOf, onThing, sizeOf, touch, within } from './net.js';
export { HALF, SIDE, boxOf, cell, layerOf, onThing, sizeOf };

export const FLOOR = 0.06, OUT = 0.045;                  // how high a floor lies inside and outside
export const FRONT = 2;                                    // no walls in the first two metres at the street
const N = SIDE * 2, STEP = 0.5;
const letters = (list) => Array.from(list, (n) => n.toString(36)).join(''), read = (text, size) => Uint8Array.from({ length: size }, (_, n) => parseInt(text?.[n] ?? '0', 36) || 0);
/** Makes a wall of this kind a room? A fence does not. */
const closes = (what) => what && !OPENINGS[what]?.low;
const HOUSE = { outside: 0, roof: 0, roofColor: 0, pitch: 1, trim: 0, door: 0, rail: 0, raise: 0 };      // what the whole house has in common

export class Plan extends Net {
  constructor(ground = null, level = 0) {
    super(); this.ground = ground ?? this; this.level = level; this.h = new Uint8Array(SIDE * (SIDE + 1)); this.v = new Uint8Array((SIDE + 1) * SIDE); this.floor = new Uint8Array(SIDE * SIDE); this.paint = new Uint8Array(SIDE * SIDE);
    Object.assign(this, { things: [], skins: {}, tall: 0 }); if (!ground) { Object.assign(this, HOUSE, { next: 1, stamp: 1 }); this.storeys = [this, new Plan(this, 1), new Plan(this, 2)]; }      // `stamp` counts up with every change
  }
  change() { this.ground.stamp++; for (const s of this.ground.storeys) s.known = null; }
  get above() { return this.ground.storeys[this.level + 1] ?? null; }
  get below() { return this.level ? this.ground.storeys[this.level - 1] : null; }
  /** How high the walls are, and how high the floor lies. */
  get high() { return HEIGHTS[this.tall]; }
  get base() { return this.level ? this.below.base + this.below.high + SLAB : RAISE[this.raise]; }
  /** How high one stands at a spot, in metres above the garden. */
  heightAt(x, z) { const f = this.at(cell(x), cell(z)); return this.roomAt(x, z) ? this.base + FLOOR : this.level ? this.base + OUT : f && !isWater(f) ? OUT : 0; }
  get empty() { return !this.things.length && !this.floor.some(Boolean) && !this.h.some(Boolean) && !this.v.some(Boolean); }
  /** Everything in the whole house: [floor, thing]. */
  *everything() { for (const s of this.ground.storeys) for (const t of s.things) yield [s, t]; }
  find(n) { for (const [s, t] of this.everything()) if (t.n === n) return [s, t]; return null; }

  // ---- walls ----
  valid({ k, x, z }, low = false) { const deep = low ? SIDE - 1 : SIDE - FRONT; return x >= 0 && z >= 0 && (k === 'h' ? x < SIDE && z <= deep : x <= SIDE && z < (low ? SIDE : deep)); }
  get(e) { return e.k === 'h' ? (e.x >= 0 && e.x < SIDE && e.z >= 0 && e.z <= SIDE ? this.h[e.z * SIDE + e.x] : 0) : e.x >= 0 && e.x <= SIDE && e.z >= 0 && e.z < SIDE ? this.v[e.z * (SIDE + 1) + e.x] : 0; }
  put(e, what) { if (e.k === 'h') this.h[e.z * SIDE + e.x] = what; else this.v[e.z * (SIDE + 1) + e.x] = what; if (!what) for (const s of '+-') delete this.skins[`${e.k}${e.x}/${e.z}${s}`]; }
  /** All edges with something in them. */
  *walls() { for (let z = 0; z <= SIDE; z++) for (let x = 0; x < SIDE; x++) if (this.h[z * SIDE + x]) yield { k: 'h', x, z, what: this.h[z * SIDE + x] }; for (let z = 0; z < SIDE; z++) for (let x = 0; x <= SIDE; x++) if (this.v[z * (SIDE + 1) + x]) yield { k: 'v', x, z, what: this.v[z * (SIDE + 1) + x] }; }
  /** Edges around a rectangle of cells, or along a line between two corners. */
  static around(x0, z0, x1, z1) { const [a, b] = [Math.min(x0, x1), Math.max(x0, x1)], [c, d] = [Math.min(z0, z1), Math.max(z0, z1)], out = []; for (let x = a; x <= b; x++) out.push({ k: 'h', x, z: c }, { k: 'h', x, z: d + 1 }); for (let z = c; z <= d; z++) out.push({ k: 'v', x: a, z }, { k: 'v', x: b + 1, z }); return out; }
  static along(x0, z0, x1, z1) { const out = []; if (Math.abs(x1 - x0) >= Math.abs(z1 - z0)) for (let x = Math.min(x0, x1); x < Math.max(x0, x1); x++) out.push({ k: 'h', x, z: z0 }); else for (let z = Math.min(z0, z1); z < Math.max(z0, z1); z++) out.push({ k: 'v', x: x0, z }); return out; }
  /** The two cells beside an edge: first the one toward +z or +x. */
  static beside(e) { return e.k === 'h' ? [[e.x, e.z], [e.x, e.z - 1]] : [[e.x, e.z], [e.x - 1, e.z]]; }
  /** Is a piece of furniture where this wall would be? */
  inWay(e) { const b = edgeBox(e); return this.things.some((t) => layerOf(t.id) !== 'wall' && !t.on && touch(b, boxOf(t, 0.01))); }
  /** Why walls (or fences) cannot be here, or null. `floored`: there will be a floor. */
  whyNoWall(edges, what = WALL, floored = false) {
    const low = !!OPENINGS[what]?.low; if (!edges.length || edges.some((e) => !this.valid(e, low))) return low ? 'Keep one metre free at the street' : 'Keep two metres free at the street';
    for (const e of edges) { if (closes(this.get(e))) continue; const [a, b] = Plan.beside(e); if (this.gap(...a) && this.gap(...b)) return 'The stairs come up here'; if (this.level && !floored && !this.hasFloor(...a) && !this.hasFloor(...b)) return 'There is no floor here'; if (!this.get(e) && this.inWay(e)) return 'Furniture is in the way'; if (!low && isWater(this.at(...a)) && isWater(this.at(...b))) return 'The water is in the way'; }
    return null;
  }
  /** Builds walls or fences. Doors and windows that are there already stay. Gives what is wrong, or null. */
  addWalls(edges, what = WALL, floored = false) {
    const why = this.whyNoWall(edges, what, floored); if (why) return why; const before = edges.map((e) => this.get(e)); for (const e of edges) if (!closes(this.get(e))) this.put(e, what); this.change();
    if (!OPENINGS[what]?.low && (this.things.some((t) => ITEMS[t.id].out && this.roomAt(t.x, t.z)) || this.floor.some((f, n) => isWater(f) && this.rooms[n]))) { edges.forEach((e, n) => this.put(e, before[n])); this.change(); return 'Something from the garden is in the way'; }
    return null;
  }
  addRoom(x0, z0, x1, z1) {
    const why = this.addWalls(Plan.around(x0, z0, x1, z1), WALL, true); if (why) return why;
    for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) this.floor[z * SIDE + x] ||= 1;
    this.change(); return this.level && this.ground.things.some((t) => ITEMS[t.id].tree && this.hasFloor(cell(t.x), cell(t.z))) ? 'A tree is in the way' : null;
  }
  /** Puts a door or a window into a wall, or a gate into a fence. */
  open(e, what) {
    const is = this.get(e), o = OPENINGS[what]; if (!is) return o.gate ? 'It has to go into a fence' : 'It has to go into a wall'; if (!!o.gate !== !!OPENINGS[is]?.low) return o.gate ? 'It has to go into a fence' : 'It has to go into a high wall';
    if (this.things.some((t) => layerOf(t.id) === 'wall' && (o.door || !ITEMS[t.id].window) && this.behind(t, e)) || (o.door && this.things.some((t) => ['floor', 'small'].includes(layerOf(t.id)) && !t.on && this.blocks(t, e)))) return 'Something stands in front of it'; this.put(e, what); this.change(); this.tidy(); return null;
  }
  /** Takes a door or window out of a wall, or a plain wall or fence away. */
  erase(e) { const what = this.get(e); if (!what) return false; this.put(e, what === WALL || OPENINGS[what].low ? 0 : WALL); this.change(); this.tidy(); return true; }
  /** The edges behind a thing that hangs on the wall. */
  back(t) { const [w, d] = ITEMS[t.id].size, out = new Map(); for (let u = -w / 2 + 0.1; u < w / 2; u += 0.4) { const [x, z] = onThing(t, [u, -d / 2]), e = t.turn % 2 ? { k: 'v', x: Math.round(x + HALF), z: cell(z) } : { k: 'h', x: cell(x), z: Math.round(z + HALF) }; out.set(`${e.k}${e.x}/${e.z}`, e); } return [...out.values()]; }
  behind(t, e) { return this.back(t).some((o) => o.k === e.k && o.x === e.x && o.z === e.z); }
  /** Would a thing stand in the way of a door here? */
  blocks(t, e) { const b = edgeBox(e), wide = { ...b, w: 0.3, d: 0.3 }; return touch(wide, boxOf(t, 0.01)); }

  // ---- rooms ----
  /** The room of every cell: 0 is outside. A room is where nobody gets out of without a door, so it does not matter in which order walls are built. */
  get rooms() {
    if (this.known?.rooms) return this.known.rooms;
    const rooms = new Int16Array(SIDE * SIDE).fill(-1); let count = 0;
    for (let i = 0; i < rooms.length; i++) {
      if (rooms[i] >= 0) continue;
      const todo = [i], all = []; let out = false; rooms[i] = 9999;
      while (todo.length) {
        const n = todo.pop(), x = n % SIDE, z = Math.floor(n / SIDE); all.push(n);
        for (const [e, a, b] of [[{ k: 'h', x, z }, x, z - 1], [{ k: 'h', x, z: z + 1 }, x, z + 1], [{ k: 'v', x, z }, x - 1, z], [{ k: 'v', x: x + 1, z }, x + 1, z]]) {
          if (closes(this.get(e))) continue; if (a < 0 || b < 0 || a >= SIDE || b >= SIDE) { out = true; continue; }
          const m = b * SIDE + a; if (rooms[m] === -1) { rooms[m] = 9999; todo.push(m); }
        }
      }
      const name = out ? 0 : ++count; for (const n of all) rooms[n] = name;
    }
    (this.known ??= {}).rooms = rooms; this.known.count = count; return rooms;
  }
  room(x, z) { return x < 0 || z < 0 || x >= SIDE || z >= SIDE ? 0 : this.rooms[z * SIDE + x]; }
  roomAt(x, z) { return this.room(cell(x), cell(z)); }
  /** What lies on the floor in a cell. */
  at(x, z) { return x < 0 || z < 0 || x >= SIDE || z >= SIDE ? 0 : this.floor[z * SIDE + x]; }
  /** The hole that stairs from below need. */
  gap(x, z) {
    if (!this.level) return false; const known = (this.known ??= {});
    if (!known.gaps) { known.gaps = new Uint8Array(SIDE * SIDE); for (const t of this.below.things) { const s = ITEMS[t.id].stairs; if (!s) continue; const [a, b, w, d] = s.hole, [hx, hz] = onThing(t, [a, b]), box = { ...boxOf(t), x: hx, z: hz, w: w / 2, d: d / 2 }; for (let n = 0; n < SIDE * SIDE; n++) if (within(box, n % SIDE + 0.5 - HALF, Math.floor(n / SIDE) + 0.5 - HALF)) known.gaps[n] = 1; } }
    return x >= 0 && z >= 0 && x < SIDE && z < SIDE && !!known.gaps[z * SIDE + x];
  }
  hasFloor(x, z) { return (!!this.at(x, z) || !!this.room(x, z)) && !this.gap(x, z); }
  /** Is there something above this cell? Then it needs no roof. */
  covered(x, z) { const { above } = this; return !!above && (!!above.at(x, z) || !!above.room(x, z)); }
  /** Paints all walls of a room, seen from inside. */
  paintRoom(x, z, color) { const r = this.room(x, z); if (!r) return false; this.rooms.forEach((n, i) => { if (n === r) this.paint[i] = color; }); for (const e of this.walls()) Plan.beside(e).forEach((c, k) => { if (this.room(...c) === r) delete this.skins[`${e.k}${e.x}/${e.z}${'+-'[k]}`]; }); this.change(); return true; }
  /** The same for the whole house outside. */
  paintOutside(color) { this.ground.outside = color; for (const s of this.ground.storeys) for (const e of s.walls()) Plan.beside(e).forEach((c, k) => { if (!s.room(...c)) delete s.skins[`${e.k}${e.x}/${e.z}${'+-'[k]}`]; }); this.change(); }
  /** Only one side of one wall. `side` is '+' or '-', `id` as for skinFor in catalog.js. */
  paintWall(e, side, id) { if (!this.get(e)) return false; this.skins[`${e.k}${e.x}/${e.z}${side}`] = id; this.change(); return true; }
  /** The surface of one side of a wall: { kind, color }. */
  skin(e, side) { const id = this.skins[`${e.k}${e.x}/${e.z}${side}`]; if (id) return skinFor(id); const [x, z] = Plan.beside(e)[side === '+' ? 0 : 1]; return this.room(x, z) ? PAINTS[this.paint[z * SIDE + x] - 1] ?? PAINTS[0] : OUTSIDES[this.ground.outside]; }
  /** Lays a floor in some cells: [[x, z], ...]. 0 takes it away. */
  lay(cells, floor) {
    const water = isWater(floor), inside = cells.filter(([x, z]) => x >= 0 && z >= 0 && x < SIDE && z < SIDE); if (water && this.level) return 'Water only goes into the garden';
    if (water && inside.some(([x, z]) => this.room(x, z))) return 'Water only goes into the garden'; if (water && inside.some(([, z]) => z >= SIDE - 1)) return 'Keep one metre free at the street';
    if (water) { const b = inside.map(([x, z]) => ({ x: x + 0.5 - HALF, z: z + 0.5 - HALF, w: 0.49, d: 0.49, c: 1, s: 0 })), o = this.things.find((t) => !['wall', 'ceil'].includes(layerOf(t.id)) && !t.on && b.some((q) => touch(q, boxOf(t, 0.01)))); if (o) return `In the way: ${ITEMS[o.id].name}`; }
    for (const [x, z] of inside) this.floor[z * SIDE + x] = floor; this.change(); this.tidy(); return null;
  }
  layFloor(x0, z0, x1, z1, floor) { const cells = []; for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) cells.push([x, z]); return this.lay(cells, floor); }

  // ---- furniture ----
  /** Moves a spot onto the net, so that the sides of the thing lie on half metres. `fine`: only onto ten centimetres. A driveway always reaches the street. */
  static snap(id, x, z, turn, fine = false, big = 1) {
    const item = ITEMS[id], [w, d] = sizeOf({ id, turn, big }), step = item.stairs ? 1 : item.small ? 0.05 : fine ? 0.1 : turn % 1 ? 0.25 : STEP;
    const on = (n, size) => { const odd = step < STEP ? 0 : Math.round(size / step) % 2 ? step / 2 : 0, most = HALF - size / 2; return Math.max(-most, Math.min(most, Math.round((Math.round((n - odd) / step) * step + odd) * 1000) / 1000)); };
    return { x: on(x, w), z: item.street ? HALF - d / 2 : on(z, d) };
  }
  /** What a small thing would stand on here, or null. */
  host(id, x, z, turn, big = 1, not = null) { const b = boxOf({ id, x, z, turn, big }); return this.things.find((t) => t !== not && ITEMS[t.id].top && within(boxOf(t, 0.02), x, z) && [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([a, c]) => within(boxOf(t, -0.04), ...onThing({ x, z, turn }, [a * b.w, c * b.d])))) ?? null; }
  /** How far above the floor a thing is. */
  lift(t) { if (ITEMS[t.id].ceil) return this.high; const h = t.on && this.things.find((o) => o.n === t.on); return h ? ITEMS[h.id].top * (h.big ?? 1) : 0; }
  /** Do two things get in each other's way? */
  static clash(a, b) {
    const p = layerOf(a.id), q = layerOf(b.id); if (p === 'wall' || q === 'wall') { if (p !== q) return false; const [i, j] = [ITEMS[a.id], ITEMS[b.id]]; if (i.low >= j.high - 0.02 || j.low >= i.high - 0.02) return false; } else if (p === 'ceil' || q === 'ceil') { if (p !== q) return false; }
    else if (a.on || b.on) { if (a.on !== b.on) return false; } else if (!ITEMS[a.id].street && !ITEMS[b.id].street && (p === 'flat') !== (q === 'flat')) return false;
    return touch(boxOf(a, 0.01), boxOf(b, 0.01));
  }
  /** What is wrong with a thing in this place? null when it is fine. */
  fits(id, x, z, turn, not = null, big = 1) {
    const item = ITEMS[id], layer = layerOf(id), t = { id, x, z, turn, big }, [w, d] = sizeOf(t), a = 0.01, box = boxOf(t, a); if (Math.abs(x) + w / 2 > HALF + a || Math.abs(z) + d / 2 > HALF + a) return 'It does not fit on the lot';
    if (item.street && (turn || this.level)) return 'It has to lead to the street'; if (item.out && this.level && (item.tree || item.high > 2)) return 'This belongs on the ground';
    if (layer === 'wall') {
      if (turn % 1) return 'It has to hang on a wall'; const all = this.back(t).map((e) => this.get(e)), glass = (n) => n > WALL && !OPENINGS[n].door && !OPENINGS[n].low;
      if (item.window ? !all.some(glass) || all.some((n) => n !== WALL && !glass(n)) : all.some((n) => n !== WALL)) return item.window ? 'It has to hang over a window' : 'It has to hang on a wall'; if (!this.roomAt(x, z) && !item.any) return 'It has to hang inside';
    } else {
      const host = layer === 'small' ? this.host(id, x, z, turn, big, not) : null; if (host) t.on = host.n; else if (layer === 'small' && !item.floor) return 'It has to stand on a table or a cupboard';
      if (item.ceil && !this.roomAt(x, z)) return 'It has to hang inside';
      if (!host) {
        for (let n = 0; n < SIDE * SIDE; n++) { const cx = n % SIDE, cz = Math.floor(n / SIDE), X = cx + 0.5 - HALF, Z = cz + 0.5 - HALF; if (Math.abs(X - x) > w / 2 + 0.5 || Math.abs(Z - z) > d / 2 + 0.5 || this.stands(cx, cz) || !touch(box, { x: X, z: Z, w: 0.49, d: 0.49, c: 1, s: 0 })) continue; return this.level ? (this.gap(cx, cz) ? 'The stairs come up here' : 'There is no floor here') : 'It would stand in the water'; }
        for (const e of this.walls()) { if (touch(edgeBox(e), box)) return 'A wall is in the way'; if (OPENINGS[e.what]?.door && layer !== 'flat' && layer !== 'ceil' && this.blocks(t, e)) return 'It would block a door'; }
        if (item.out) for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) if (this.roomAt(...onThing(t, [px * box.w * 0.95, pz * box.d * 0.95]))) return 'This belongs in the garden';
      }
    }
    for (const o of this.things) if (o !== not && !(not && o.on === not.n) && Plan.clash(t, o)) return `In the way: ${ITEMS[o.id].name}`;
    return item.stairs ? this.noStairs(t, not) : null;
  }
  /** Stairs also need room above, and a free spot at both ends. */
  noStairs(t, not) {
    const { above } = this, { way, hole: [a, b, w, d] } = ITEMS[t.id].stairs; if (!above) return 'This is the top floor already'; const [hx, hz] = onThing(t, [a, b]), hole = { ...boxOf(t), x: hx, z: hz, w: w / 2 - 0.02, d: d / 2 - 0.02 };
    for (const [floor, p, q] of [[this, way[0], way[1]], [above, way.at(-1), way.at(-2)]]) { const [x, z] = onThing(t, p), [u, v] = onThing(t, q), [c, e] = [cell(x), cell(z)]; if (c < 0 || e < 0 || c >= SIDE || e >= SIDE || floor.pass(cell(u), cell(v), c, e) !== 1) return floor === this ? 'Nobody could step onto the stairs' : 'Nobody could step off the stairs upstairs'; }
    if (above.things.some((o) => !['wall', 'ceil'].includes(layerOf(o.id)) && touch(hole, boxOf(o, 0.02)))) return 'Something upstairs is in the way'; for (const e of above.walls()) if (touch(hole, edgeBox(e))) return 'A wall upstairs is in the way';
    return null;
  }
  place(id, x, z, turn = 0, look = 0, { fine = false, big = 1 } = {}) {
    const at = Plan.snap(id, x, z, turn, fine, big), why = this.fits(id, at.x, at.z, turn, null, big); if (why) return why; const t = { n: this.ground.next++, id, ...at, turn, look }; if (big !== 1) t.big = big; this.stand(t); this.things.push(t); this.change(); if (ITEMS[id].stairs) this.landing(t); return null;
  }
  stand(t) { delete t.on; if (layerOf(t.id) === 'small') { const h = this.host(t.id, t.x, t.z, t.turn, t.big, t); if (h) t.on = h.n; } }
  /** Stairs lead somewhere: where there is no floor above yet, the whole room gets one. */
  landing(t) {
    const { above } = this, [x, z] = onThing(t, ITEMS[t.id].stairs.way.at(-1)), r = this.roomAt(t.x, t.z); if (above.at(cell(x), cell(z)) || above.roomAt(x, z)) return;
    if (r) this.rooms.forEach((n, i) => { if (n === r) above.floor[i] ||= 1; }); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = cell(x) + a, v = cell(z) + b; if (u >= 0 && v >= 0 && u < SIDE && v < SIDE && (!r || (a === 0 && b === 0))) above.floor[v * SIDE + u] ||= 1; } this.change();
  }
  /** Moves a thing, together with what stands on it. */
  move(thing, to) {
    const { x, z, turn, look = thing.look, big = thing.big ?? 1 } = to, was = thing.turn, why = this.fits(thing.id, x, z, turn, thing, big); if (why) return why; const on = this.things.filter((o) => o.on === thing.n).map((o) => [o, onThing({ x: 0, z: 0, turn: -thing.turn }, [o.x - thing.x, o.z - thing.z])]);
    Object.assign(thing, { x, z, turn, look }); if (big === 1) delete thing.big; else thing.big = big; for (const [o, at] of on) { [o.x, o.z] = onThing(thing, at).map((n) => Math.round(n * 1000) / 1000); o.turn = (o.turn + turn - was + 4) % 4; } this.stand(thing); this.change(); if (ITEMS[thing.id].stairs) this.landing(thing); return null;
  }
  take(thing) { this.things = this.things.filter((t) => t !== thing && t.on !== thing.n); this.change(); this.above?.tidy(); }
  /** Whatever has lost its wall, its table or its floor goes away. */
  tidy() { for (let again = true; again;) { const keep = this.things.filter((t) => { const l = layerOf(t.id); if (t.on) return this.things.some((o) => o.n === t.on); return l === 'wall' || this.level || ITEMS[t.id].ceil ? !this.fits(t.id, t.x, t.z, t.turn, t, t.big) : true; }); again = keep.length < this.things.length; if (again) { this.things = keep; this.change(); } } }
  /** Takes away everything in a rectangle of cells: furniture, walls, doors and fences. */
  clear(x0, z0, x1, z1) {
    const [a, b, c, d] = [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)], inside = (x, z) => x > a - HALF && z > b - HALF && x < c + 1 - HALF && z < d + 1 - HALF; const n = this.things.length; this.things = this.things.filter((t) => !inside(t.x, t.z)); let some = n !== this.things.length;
    for (const e of [...this.walls()]) if (e.k === 'h' ? e.x >= a && e.x <= c && e.z >= b && e.z <= d + 1 : e.z >= b && e.z <= d && e.x >= a && e.x <= c + 1) { this.put(e, 0); some = true; } for (let z = b; z <= d; z++) for (let x = a; x <= c; x++) if (this.floor[z * SIDE + x]) { this.floor[z * SIDE + x] = 0; some = true; }
    this.change(); this.tidy(); this.above?.tidy(); return some ? null : 'There is nothing here';
  }
  /** With its back to the nearest wall: the quarter turn, or -1 when no wall is near. */
  turnFor(x, z) { const cx = cell(x), cz = cell(z), list = [[z + HALF - cz, { k: 'h', x: cx, z: cz }, 0], [x + HALF - cx, { k: 'v', x: cx, z: cz }, 1], [cz + 1 - z - HALF, { k: 'h', x: cx, z: cz + 1 }, 2], [cx + 1 - x - HALF, { k: 'v', x: cx + 1, z: cz }, 3]].filter(([, e]) => closes(this.get(e))).sort((a, b) => a[0] - b[0]); return list.length ? list[0][2] : -1; }

  // ---- the whole house ----
  /** Moves the house by some metres, or turns it by quarters. The garden stays. `flip` mirrors the whole lot. Gives what is wrong, or null. If something is wrong, nothing changes. */
  moved({ dx = 0, dz = 0, quarter = 0, flip = false }) {
    const q = Plan.from(this.toJSON()), t = quarter * Math.PI / 2, c = Math.round(Math.cos(t)), s = Math.round(Math.sin(t)), way = (x, z) => { const u = flip ? -x : x; return [u * c + z * s, -u * s + z * c]; }, house = (floor, e) => flip || floor.level || closes(e.what), ends = (e) => (e.k === 'h' ? [[e.x, e.z], [e.x + 1, e.z]] : [[e.x, e.z], [e.x, e.z + 1]]).map(([x, z]) => way(x - HALF, z - HALF));
    const dots = this.storeys.flatMap((f) => [...f.walls()].filter((e) => house(f, e)).flatMap(ends)); if (!dots.length) return 'There is no house here yet'; const low = [0, 1].map((k) => Math.min(...dots.map((p) => p[k]))), size = [0, 1].map((k) => Math.max(...dots.map((p) => p[k])) - low[k]), most = [SIDE, SIDE - FRONT];
    if (!flip && (size[0] > most[0] || size[1] > most[1])) return 'The house is too deep to be turned'; let off = [dx, dz]; if (quarter) { const old = [0, 1].map((k) => { const all = this.storeys.flatMap((f) => [...f.walls()].filter((e) => house(f, e)).flatMap((e) => (e.k === 'h' ? [[e.x, e.z], [e.x + 1, e.z]] : [[e.x, e.z], [e.x, e.z + 1]]))).map((p) => p[k]); return (Math.min(...all) + Math.max(...all)) / 2; }); off = [0, 1].map((k) => Math.max(0, Math.min(most[k] - size[k], Math.floor(old[k] - size[k] / 2))) - HALF - low[k]); }
    const spot = (x, z) => { const [u, v] = way(x, z); return [u + off[0], v + off[1]]; };
    for (const f of this.storeys) {
      const g = q.storeys[f.level], mine = (x, z) => flip || f.level || f.room(x, z); g.things = []; g.skins = {}; for (const e of f.walls()) if (house(f, e)) g.put(e, 0); for (let n = 0; n < SIDE * SIDE; n++) if (mine(n % SIDE, Math.floor(n / SIDE))) g.floor[n] = g.paint[n] = 0;
      for (const e of f.walls()) if (house(f, e)) {
        const [a, b] = ends(e).map(([x, z]) => [Math.round(x + off[0] + HALF), Math.round(z + off[1] + HALF)]), o = a[1] === b[1] ? { k: 'h', x: Math.min(a[0], b[0]), z: a[1] } : { k: 'v', x: a[0], z: Math.min(a[1], b[1]) }; if (!g.valid(o, !!OPENINGS[e.what]?.low)) return 'There is no more room on this side'; g.put(o, e.what);
        for (const side of '+-') { const id = f.skins[`${e.k}${e.x}/${e.z}${side}`]; if (!id) continue; const k = side === '+' ? 1 : -1, [nx, nz] = way(e.k === 'v' ? k : 0, e.k === 'h' ? k : 0); g.skins[`${o.k}${o.x}/${o.z}${nx + nz > 0 ? '+' : '-'}`] = id; }
      }
      for (let n = 0; n < SIDE * SIDE; n++) { const x = n % SIDE, z = Math.floor(n / SIDE); if (!mine(x, z)) continue; const [u, v] = spot(x + 0.5 - HALF, z + 0.5 - HALF).map((p) => Math.floor(p + HALF)); if (u < 0 || v < 0 || u >= SIDE || v >= SIDE) { if (f.floor[n]) return 'There is no more room on this side'; continue; } g.floor[v * SIDE + u] = f.floor[n]; g.paint[v * SIDE + u] = f.paint[n]; }
    }
    q.change(); for (const f of this.storeys) for (const o of f.things) { const inside = flip || f.level || f.roomAt(o.x, o.z) || layerOf(o.id) === 'wall', turn = (((flip ? -o.turn : o.turn) + quarter) % 4 + 4) % 4, [x, z] = inside ? spot(o.x, o.z).map((n) => Math.round(n * 1000) / 1000) : [o.x, o.z]; q.storeys[f.level].things.push(inside ? { ...o, x, z, turn } : { ...o }); }
    q.change(); for (const f of q.storeys) for (const o of [...f.things].sort((a, b) => !!f.roomAt(a.x, a.z) - !!f.roomAt(b.x, b.z))) { const why = !o.on && f.fits(o.id, o.x, o.z, o.turn, o, o.big); if (why) return f.level || f.roomAt(o.x, o.z) ? why : `In the way: ${ITEMS[o.id].name}`; } return this.load(q.toJSON()) && null;
  }

  /** Where the family leaves the lot: a free knot at the street, as near as possible to a door of the house. `way` leads there from the door. */
  get exit() {
    if (this.known?.exit) return this.known.exit; const goals = new Map(); for (let i = 0; i < N; i++) if (!this.full[(N - 1) * N + i] && !this.things.some((t) => ITEMS[t.id].street && Math.abs(Net.knot(i)[0] - t.x) < 1.4)) goals.set((N - 1) * N + i, 0); if (!goals.size) goals.set((N - 1) * N + SIDE, 0);
    const doors = []; for (const e of this.walls()) { if (!OPENINGS[e.what]?.door) continue; const a = this.room(e.x, e.z), b = e.k === 'h' ? this.room(e.x, e.z - 1) : this.room(e.x - 1, e.z); if (!a !== !b) { const s = a ? -0.45 : 0.45; doors.push(e.k === 'h' ? [e.x + 0.5 - HALF, e.z - HALF + s] : [e.x - HALF + s, e.z + 0.5 - HALF]); } }
    let best = null; for (const d of doors) { const way = this.path(...d, goals); if (!way) continue; let far = 0, p = d; for (const q of way) { far += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; } if (!best || far < best.far) best = { far, door: d, way: [d, ...way] }; }
    const spot = best ? best.way.at(-1) : Net.knot([...goals.keys()].sort((a, b) => Math.abs(a % N - SIDE) - Math.abs(b % N - SIDE))[0]);
    return (this.known ??= {}).exit = { spot, door: best?.door ?? null, way: best?.way ?? [spot] };
  }
  /** Any free place to stand, inside if there is one. */
  somewhere(dice) { const free = [], out = []; for (let n = 0; n < N * N; n++) { if (this.full[n]) continue; const k = Net.knot(n); (this.roomAt(...k) ? free : out).push(k); } const list = free.length ? free : out; return list[Math.floor(dice() * list.length)] ?? [0, HALF - 0.5]; }
  /** Where cars stand. */
  get cars() { return this.things.filter((t) => ITEMS[t.id].street).map((t) => [t.x, 4.55]); }

  /** What the rest of the city wants to know about a building: see `look` in trips.js. */
  get model() { return (this.known ??= {}).model ??= { door: this.exit.door ?? this.exit.spot, cars: this.cars, greens: this.things.filter((t) => ITEMS[t.id].tree).map((t) => [t.x, t.z, ITEMS[t.id].tree]), plan: this }; }

  // ---- saving ----
  toJSON() { const { things, skins, tall, level } = this, one = { h: letters(this.h), v: letters(this.v), floor: letters(this.floor), paint: letters(this.paint), skins, tall, things }; return level ? one : { ...one, ...Object.fromEntries([...Object.keys(HOUSE), 'next'].map((k) => [k, this[k]])), up: this.storeys.slice(1).map((s) => (s.empty ? null : s.toJSON())) }; }
  load(saved) {
    const fill = (s, o) => { s.h = read(o?.h, s.h.length); s.v = read(o?.v, s.v.length); s.floor = read(o?.floor, s.floor.length).map((n) => Math.min(n, FLOORS.length)); s.paint = read(o?.paint, s.paint.length); s.skins = { ...o?.skins }; s.tall = o?.tall ?? 0; s.things = (o?.things ?? []).filter((t) => ITEMS[t.id]).map((t) => ({ ...t })); };
    this.storeys.forEach((s, n) => fill(s, n ? saved.up?.[n - 1] : saved)); for (const k of Object.keys(HOUSE)) this[k] = saved[k] ?? HOUSE[k]; this.next = saved.next ?? 1; this.change(); return this;
  }
  static from(saved) { return new Plan().load(JSON.parse(JSON.stringify(saved))); }

  /** A small home that is ready to live in. */
  static ready() {
    const p = new Plan(), room = (...r) => p.addRoom(...r), h = (x, z, what) => p.open({ k: 'h', x, z }, what), v = (x, z, what) => p.open({ k: 'v', x, z }, what), wrong = [];
    room(1, 2, 6, 9); room(7, 2, 10, 6); room(7, 7, 10, 9);
    h(4, 10, 2); h(2, 10, 3); h(6, 10, 3); h(8, 10, 7); v(1, 4, 3); v(1, 7, 4); h(4, 2, 3); h(9, 2, 3); v(11, 4, 3); v(7, 6, 2); v(7, 7, 2);
    p.paintRoom(1, 3, 1); p.paintRoom(8, 3, 3); p.paintRoom(8, 8, 9); p.layFloor(7, 2, 10, 6, 7); p.layFloor(7, 7, 10, 9, 4); p.layFloor(4, 10, 4, 13, 10);
    for (const t of [['fridge', -5.5, -4.75], ['counter', -4.5, -4.75], ['stove', -3.5, -4.75], ['sink', -2.5, -4.75], ['counter', -1.5, -4.75], ['table', -3.25, -2.5], ['chair', -3.75, -1.75, 2], ['chair', -2.75, -1.75, 2], ['chair', -3.75, -3.25], ['chair', -2.75, -3.25],
      ['rug', -4, 0.5, 1], ['tv', -5.75, 0.75, 1], ['sofa', -2.5, 1, 3], ['coffee', -4.25, 0.5, 1], ['lamp', -5.75, 2.75], ['shelf', -0.25, 2, 3], ['picture', -0.25, -3.5, 3],
      ['bed', 2.25, -4], ['night', 1.25, -4.75], ['single', 0.5, -4], ['wardrobe', 3.75, -1.5, 3], ['shower', 3.5, 0.5, 0], ['toilet', 2.25, 0.5], ['basin', 1.5, 2.75, 2], ['driveway', 5.75, 4.5], ['tree', -5.5, 5.5], ['bush', 5.5, -5.5], ['flowers', -4, 3.75], ['flowers', 0, 3.75], ['bench', -3.25, -6.25, 2]]) { const why = p.place(...t); if (why) wrong.push(`${t[0]}: ${why}`); }
    p.wrong = wrong; return p;
  }
}
