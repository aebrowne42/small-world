// Living in a family home: who does what with which piece of furniture. Rules only, no pictures. It only runs while you play the family.
// Nobody has needs, nobody gets hungry or dies. When you do not play them, the family lives on like everybody else in the city (trips.js).
import { FLOORS, ITEMS } from './catalog.js';
import { boxOf, layerOf, within } from './net.js';
import { FLOOR, HALF, Plan, SIDE, cell, onThing } from './plan.js';

const PACE = 1.25, MOST = 6, POOL = FLOORS.findIndex((f) => f.name === 'Pool') + 1;      // metres in a second, how many things somebody remembers to do, and which floor one can swim in
export const LIVING = { ownWill: 6 };                       // after so many seconds without anything to do, people think of something themselves. 0: never

export class Family {
  constructor(place, life, rules = {}, dice = Math.random) {
    Object.assign(this, { place, life, dice, rules: { ...LIVING, ...rules }, plan: place.home.plan, taken: new Map() }); this.stamp = this.plan.stamp;
    this.agents = place.home.members.map((member, n) => { const [x, z, level] = this.freeSpot(); return { n, member, x, z, level, lift: null, turn: dice() * 6.28, pose: 'stand', high: 0, hold: null, moving: 0, steps: 0, queue: [], now: null, wait: null, way: null, idle: dice() * 3, away: false }; });
    for (const a of this.agents) if (this.isOut(a)) a.away = true;
  }
  isOut(a) { return !!this.life?.out.get(this.place)?.has(a.n); }
  /** The floor of the house where somebody is. */
  floorOf(a) { return this.plan.storeys[a.level]; }
  /** How high somebody stands, in metres. On stairs `lift` says how far above their floor. */
  heightOf(a) { const s = this.floorOf(a); return a.lift === null ? s.heightAt(a.x, a.z) : s.base + FLOOR + a.lift; }
  /** The floors that people can get to. */
  get reached() { if (this.known?.stamp !== this.plan.stamp) { const list = [this.plan]; for (const s of this.plan.storeys.slice(1)) if (list.includes(s.below) && s.below.things.some((t) => ITEMS[t.id].stairs)) list.push(s); this.known = { stamp: this.plan.stamp, list }; } return this.known.list; }
  freeSpot() { const s = this.pick(this.reached.filter((f) => !f.level || f.rooms.some(Boolean))); return [...s.somewhere(this.dice), s.level]; }
  pick(list) { return list[Math.floor(this.dice() * list.length)]; }

  // ---- what there is to do ----
  /** Everything that can be done with a thing: [{ title, use }]. */
  uses(thing) { return (ITEMS[thing.id].uses ?? []).map((use, k) => ({ k, use, title: use.title })).filter(({ title }, n, all) => all.findIndex((o) => o.title === title) === n); }
  spotOf(thing, use) { let [x, z] = onThing(thing, use.at), turn = thing.turn * Math.PI / 2 + ((use.turn ?? 0) + (use.side ?? 0)) * Math.PI / 180; if (use.side) { x += Math.sin(turn) * 0.86; z += Math.cos(turn) * 0.86; } return { x, z, turn }; }
  key(thing, k) { return `${thing.n}/${k}`; }
  isFree(thing, k, agent) { const by = this.taken.get(this.key(thing, k)); return !by || by === agent; }
  /** Two people cannot be at the same spot, and nobody can lie down where somebody sits. */
  bookable(thing, k, agent) { const uses = ITEMS[thing.id].uses, spread = !!uses[k].side; return uses.every((u, m) => this.isFree(thing, m, agent) || (m !== k && !spread && !u.side)); }

  /** Something to do for somebody. `first`: at once, and everything else is forgotten. */
  order(agent, action, first = false) { if (first) { this.stop(agent, true); } if (agent.queue.length >= MOST) return false; agent.queue.push(action); agent.idle = 0; return true; }
  /** Stops what somebody does, or takes something off the list. */
  stop(agent, all = false) { if (all) agent.queue = []; if (agent.steps_) { agent.steps_.return(); agent.steps_ = null; } this.rest(agent); }
  drop(agent, n) { if (n < 0) this.stop(agent); else agent.queue.splice(n, 1); }
  rest(agent) { for (const [key, by] of this.taken) if (by === agent) this.taken.delete(key); Object.assign(agent, { now: null, wait: null, way: null, hold: null, idle: 0, text: null }); this.standUp(agent); }
  /** Off the sofa: to the nearest free spot on the floor. */
  standUp(agent) { Object.assign(agent, { pose: 'stand', high: 0, using: null, slip: null, slow: null }); if (agent.away) return; if (agent.lift !== null) this.offStairs(agent); if (this.floorOf(agent).isFull(agent.x, agent.z)) agent.slip = this.nearest(agent); }
  /** Whoever stops in the middle of the stairs goes back to where they begin. */
  offStairs(agent) { let best = null, least = Infinity; for (const s of this.floorOf(agent).stairs) { const far = Math.hypot(s.from[0] - agent.x, s.from[1] - agent.z); if (far < least) { least = far; best = s.from; } } agent.lift = null; if (best) [agent.x, agent.z] = best; }
  nearest({ x, z, level }) { const s = this.plan.storeys[level]; let best = null, least = Infinity; for (const [n, far] of s.around(x, z, 1.6)) if (far < least) { least = far; best = Plan.knot(n); } if (!best) for (let n = 0; n < s.full.length; n++) { const k = Plan.knot(n), far = Math.hypot(k[0] - x, k[1] - z); if (!s.full[n] && far < least) { least = far; best = k; } } return best; }

  // ---- doing it ----
  /** Goes to one of the knots on the floor `s`, over the stairs when it has to. Gives false when there is no way. */
  *walk(agent, s, goals) { const way = this.floorOf(agent).travel(agent.x, agent.z, s, goals); if (!way) return false; agent.pose = 'walk'; agent.way = way; yield 'walk'; agent.pose = 'stand'; return true; }
  /** The free spots near a place. Nobody stops where somebody else stands. */
  goals(agent, s, x, z, most, seat = null) {
    const goals = s.around(x, z, most), others = this.agents.filter((o) => o !== agent && !o.away && o.level === s.level);
    for (const n of [...goals.keys()]) { const k = Plan.knot(n); if (others.some((o) => { const [ox, oz] = o.way?.at(-1) ?? [o.x, o.z]; return Math.hypot(ox - k[0], oz - k[1]) < 0.4; })) goals.delete(n); else if (seat !== null && (k[0] - x) * Math.sin(seat) + (k[1] - z) * Math.cos(seat) < -0.2) goals.set(n, goals.get(n) + 1.2); }      // nobody climbs over the back of a chair
    return goals;
  }
  /** Goes to a thing, does it for a while. */
  *use(agent, thing, k, use, text) {
    if (!this.bookable(thing, k, agent)) return false; this.taken.set(this.key(thing, k), agent); const [s] = this.plan.find(thing.n), spot = this.spotOf(thing, use), low = ['sit', 'lie', 'bath', 'lounge', 'ride'].includes(use.pose) || !!use.seat || use.high !== undefined;
    const size = Math.min(...ITEMS[thing.id].size) * (thing.big ?? 1) / 2;
    let goals = this.goals(agent, s, spot.x, spot.z, low ? Math.max(1.4, size + 0.55) : 0.45, low && !use.side ? spot.turn : null); if (!goals.size) goals = this.goals(agent, s, spot.x, spot.z, 1.1); if (!goals.size) goals = this.goals(agent, s, thing.x, thing.z, size + 0.8);
    if (!(yield* this.walk(agent, s, goals))) { agent.text = { title: 'No way to get there', text: ITEMS[thing.id].name }; agent.pose = 'stand'; yield 1.5; return false; }
    if (low || this.canStand(s, agent, spot, thing)) { agent.slip = [spot.x, spot.z]; agent.face = spot.turn; } else agent.face = Math.atan2(thing.x - agent.x, thing.z - agent.z); yield 'slip'; Object.assign(agent, { pose: use.pose, high: use.high ?? 0 }); agent.text = text;
    agent.using = this.key(thing, k); yield use.seconds * (0.85 + this.dice() * 0.3); agent.using = null; this.taken.delete(this.key(thing, k)); this.standUp(agent); yield 'slip'; return true;
  }
  /** Can somebody take the last step to a spot in front of a thing? Not off the lot, through a wall or into other furniture. */
  canStand(s, a, { x, z }, thing) { return Math.abs(x) < 6.85 && Math.abs(z) < 6.85 && s.sees([a.x, a.z], [x, z]) && !s.things.some((o) => o !== thing && layerOf(o.id) === 'floor' && within(boxOf(o), x, z)); }
  /** A free place to sit: [thing, k]. `rank` gives a number for each, smaller is better, or null. */
  seat(agent, rank) { let best = null, least = Infinity; for (const [s, t] of this.plan.everything()) (ITEMS[t.id].uses ?? []).forEach((u, k) => { if (!u.seat || !this.bookable(t, k, agent)) return; const spot = this.spotOf(t, u), r = rank(t, u, spot, s); if (r !== null && r < least && this.floorOf(agent).travel(agent.x, agent.z, s, this.goals(agent, s, spot.x, spot.z, 1.4))) { least = r; best = [t, k, u]; } }); return best; }
  *thing(agent, { thing: n, k }) {
    const thing = this.plan.find(n)?.[1], use = thing && ITEMS[thing.id].uses?.[k]; if (!use) return; let slot = k;
    if (!this.bookable(thing, k, agent)) { slot = ITEMS[thing.id].uses.findIndex((u, m) => u.title === use.title && this.bookable(thing, m, agent)); if (slot < 0) { agent.text = { title: 'Somebody else is using it', text: ITEMS[thing.id].name }; yield 1.5; return; } }      // the other side of the bed is free
    const text = { title: use.doing, text: ITEMS[thing.id].name };
    if (use.watch) { yield* this.watch(agent, thing, slot, use, text); return; }
    if (!(yield* this.use(agent, thing, slot, ITEMS[thing.id].uses[slot], text))) return;
    if (use.change) agent.change = true;
    if (use.then) yield* this.after(agent, use.then);
  }
  /** What comes after cooking or choosing a book: sit down with it. */
  *after(agent, then) {
    agent.hold = then.hold; const near = (p, s) => Math.hypot(p.x - agent.x, p.z - agent.z) + Math.abs(s.level - agent.level) * 9, meal = then.pose === 'eat', seat = then.seat && this.seat(agent, (t, u, p, s) => near(p, s) + (meal && !u.eat ? 6 : 0) + (!meal && u.eat ? 4 : 0)), text = { title: then.doing, text: '' };
    if (seat) { const [t, k, u] = seat; agent.text = text; if (yield* this.use(agent, t, k, { ...u, pose: then.pose, seconds: then.seconds }, { ...text, text: ITEMS[t.id].name })) { agent.hold = null; return; } }
    agent.text = text; agent.pose = then.pose; agent.high = 0; yield then.seconds; agent.pose = 'stand'; agent.hold = null;
  }
  /** TV: from a seat that looks at it, or else from the floor in front of it. Several people can watch. */
  *watch(agent, tv, k, use, text) {
    const front = tv.turn * Math.PI / 2, [floor] = this.plan.find(tv.n), seat = this.seat(agent, (t, u, s, f) => { if (f !== floor) return null; const dx = tv.x - s.x, dz = tv.z - s.z, far = Math.hypot(dx, dz); return far > 7 || (dx * Math.sin(s.turn) + dz * Math.cos(s.turn)) / far < 0.6 || (-dx * Math.sin(front) - dz * Math.cos(front)) / far < 0.35 || !floor.sees([s.x, s.z], onThing(tv, [0, 0.4])) ? null : far; });
    agent.tv = tv.n; try { if (seat) { const [t, m, u] = seat; yield* this.use(agent, t, m, { ...u, seconds: use.seconds }, text); return; } yield* this.use(agent, tv, k, { ...use, pose: 'floor', seat: false }, text); } finally { agent.tv = null; }
  }
  *talk(agent, { to }) {
    const other = this.agents[to]; if (!other || other.away || other === agent || other.lift !== null) return; const s = this.floorOf(other), goals = s.around(other.x, other.z, 1.5, 0.75); if (!(yield* this.walk(agent, s, goals)) || other.away || other.level !== agent.level) return;
    const face = () => Math.atan2(other.x - agent.x, other.z - agent.z); agent.face = face(); if (Math.hypot(other.x - agent.x, other.z - agent.z) > 2.2) return;
    const text = { title: `Talking to ${other.member.name}`, text: '' }; agent.text = text; agent.pose = 'talk';
    if (!other.now && !other.queue.length) this.order(other, { type: 'listen', to: agent.n, title: `Talking to ${agent.member.name}` }); yield 11; agent.pose = 'stand';
  }
  *listen(agent, { to }) { const o = this.agents[to]; agent.face = Math.atan2(o.x - agent.x, o.z - agent.z); agent.text = { title: `Talking to ${o.member.name}`, text: '' }; yield 1.5; agent.pose = 'talk'; yield 8.5; agent.pose = 'stand'; }
  *go(agent, { x, z, level = 0 }) { agent.text = { title: 'Going there', text: '' }; const s = this.plan.storeys[level], near = this.goals(agent, s, x, z, 0.6); if (!(yield* this.walk(agent, s, near.size ? near : this.goals(agent, s, x, z, 1.6)))) { agent.text = { title: 'No way to get there', text: level > agent.level ? 'Are there stairs?' : '' }; yield 1.5; } agent.text = null; }
  /** Into the pool from the nearest edge, a few times to and fro, and out again. */
  *swim(agent, { x, z }) {
    const { plan } = this, wet = (p) => plan.at(cell(p[0]), cell(p[1])) === POOL, line = (a, b) => { for (let t = 0; t <= 1; t += 0.05) if (!wet([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])) return false; return true; }, edge = this.nearest({ x, z, level: 0 }); if (!edge || !wet([x, z])) return;
    if (!(yield* this.walk(agent, plan, this.goals(agent, plan, ...edge, 0.4)))) { agent.text = { title: 'No way to get there', text: 'Pool' }; yield 1.5; return; }
    const pools = this.pools(); agent.text = { title: 'Swimming', text: '' }; let at = [x, z]; for (let n = 0; n < 7; n++) { agent.face = Math.atan2(at[0] - agent.x, at[1] - agent.z); agent.pose = n ? 'swim' : 'jump'; agent.slow = n ? 0.7 : 2; agent.slip = at; yield 'slip'; agent.pose = 'swim'; const to = pools.filter((p) => line(at, p) && Math.hypot(p[0] - at[0], p[1] - at[1]) > 0.9); if (to.length) at = this.pick(to); else yield 3; }
    this.standUp(agent); agent.slow = 0.9; agent.pose = 'swim'; yield 'slip'; agent.pose = 'stand';
  }
  pools() { return [...this.plan.floor.keys()].filter((n) => this.plan.floor[n] === POOL).map((n) => [n % SIDE + 0.5 - HALF, Math.floor(n / SIDE) + 0.5 - HALF]); }
  /** Leaves the house. From here on trips.js takes care, until they are back. */
  *leave(agent, { place: i, stroll }) {
    if (!this.life) return; const goal = stroll ? null : this.life.city.places.get(i); if (!stroll && !goal) return;
    if (agent.level) { const way = this.floorOf(agent).travel(agent.x, agent.z, this.plan, this.plan.around(...this.plan.exit.spot, 0.3)), down = way?.findLastIndex((p) => p[3] === 0); if (way) { agent.text = { title: 'Going out', text: '' }; agent.pose = 'walk'; agent.way = way.slice(0, down + 1); yield 'walk'; agent.pose = 'stand'; } }
    if (agent.level || !this.life.send(this.place, agent.n, goal, [agent.x, agent.z])) { agent.text = { title: 'No way to get there', text: agent.level ? 'The stairs are missing' : 'The street is missing' }; yield 1.5; return; }
    agent.away = true; yield 'away';
  }

  /** What somebody does when you do not say anything. */
  idea(agent) {
    const { dice } = this, list = [], add = (chance, action) => list.push([chance, action]);
    const same = new Map(); for (const f of this.reached) for (const t of f.things) if (ITEMS[t.id].uses) same.set(t.id, (same.get(t.id) ?? 0) + 1);
    for (const f of this.reached) for (const t of f.things) this.uses(t).forEach(({ k, use, title }) => { if (use.watch || this.bookable(t, k, agent)) add((agent.last === title ? 0.1 : 1) * (use.kid ? (agent.member.child ? 3 : 0.2) : 1) * (use.pose === 'lie' ? 0.3 : use.change ? 0.25 : use.pose === 'type' || use.watch || use.then ? 1.6 : 1) / Math.max(1, Math.sqrt(same.get(t.id) * ITEMS[t.id].uses.length)), { type: 'thing', thing: t.n, k, title }); });
    const others = this.agents.filter((o) => o !== agent && !o.away && !o.now); if (others.length) { const o = this.pick(others); add(2.2, { type: 'talk', to: o.n, title: `Talk to ${o.member.name}` }); }
    const water = this.pools(); if (water.length) { const [x, z] = this.pick(water); add(agent.last === 'Go swimming' ? 0.2 : 1.6, { type: 'swim', x, z, title: 'Go swimming' }); }
    const home = list.reduce((n, [c]) => n + c, 0.2); add(home * 0.04, { type: 'leave', stroll: true, title: 'Go for a walk' }); const job = this.job(agent); if (job) add(home * 0.08, { type: 'leave', place: job.i, title: 'Go to work' });
    // Going out is a share of everything, so that people with a lot of furniture do not stay in all day
    let r = dice() * list.reduce((n, [c]) => n + c, 0); return list.find(([c]) => (r -= c) < 0)?.[1] ?? list[0]?.[1];
  }
  /** Where somebody works, or null. */
  job(agent) { const p = this.life?.city.places.get(this.place.work[agent.n]); return p?.built >= 1 ? p : null; }

  // ---- time ----
  step(dt) {
    if (this.stamp !== this.plan.stamp) this.rebuilt();
    for (const a of this.agents) this.tick(a, dt);
  }
  /** The house has changed: everybody stops, and nobody stands inside a new wall or a sofa. */
  rebuilt() { this.stamp = this.plan.stamp; for (const a of this.agents) { if (a.away) continue; this.stop(a, true); a.slip = null; let spot = this.floorOf(a).level && !this.reached.includes(this.floorOf(a)) ? null : this.nearest(a); if (!spot) { a.level = 0; spot = this.nearest(a); } if (spot) [a.x, a.z] = spot; } }
  tick(a, dt) {
    if (a.away) {      // on the way somewhere in the city
      if (this.isOut(a)) return; a.away = false; const back = this.life?.lastSeen(this.place, a.n) ?? this.plan.exit.spot; a.level = 0; a.lift = null; [a.x, a.z] = this.nearest({ x: back[0], z: back[1], level: 0 }) ?? back; this.rest(a);
    } else if (this.isOut(a)) { a.away = true; return; }
    a.idle += a.now ? 0 : dt; if (a.slip) this.glide(a, dt); else if (a.face !== undefined && a.face !== null) { const by = Math.atan2(Math.sin(a.face - a.turn), Math.cos(a.face - a.turn)); a.turn += Math.max(-dt * 8, Math.min(dt * 8, by)); if (Math.abs(by) < 0.01) a.face = null; }
    if (a.way) this.move(a, dt); else a.moving = Math.max(0, a.moving - dt * 6);
    if (!a.steps_) {
      if (a.slip) return;      // first gets up from the sofa
      const next = a.queue.shift() ?? (this.rules.ownWill && a.idle > this.rules.ownWill * (0.5 + a.n % 3 * 0.4) ? { ...this.idea(a), own: true } : null); if (!next?.type) return;
      a.now = next; a.last = next.title; a.wait = null; a.text = null; a.steps_ = this[next.type](a, next);
    }
    let guard = 0;
    while (a.steps_ && guard++ < 12) {
      if (typeof a.wait === 'number') { if ((a.wait -= dt) > 0) break; } else if (a.wait === 'walk' && a.way) break; else if (a.wait === 'slip' && a.slip) break; else if (a.wait === 'away') { a.steps_ = null; a.now = null; break; }
      const { value, done } = a.steps_.next(); if (done) { a.steps_ = null; this.rest(a); break; } a.wait = value;
      if (typeof value === 'number') break;
    }
  }
  /** The last bit, from the floor onto the chair. */
  glide(a, dt) { const [x, z] = a.slip, dx = x - a.x, dz = z - a.z, far = Math.hypot(dx, dz), go = Math.min(far, dt * (a.slow ?? 1.6)); if (far > 1e-4) { a.x += dx / far * go; a.z += dz / far * go; } if (a.face !== undefined && a.face !== null) { const by = Math.atan2(Math.sin(a.face - a.turn), Math.cos(a.face - a.turn)); a.turn += Math.max(-dt * 8, Math.min(dt * 8, by)); } if (far - go < 1e-3) { a.slip = null; } }
  move(a, dt) {
    a.moving = Math.min(1, a.moving + dt * 5); let left = PACE * (a.member.child ? 0.9 : 1) * dt; a.steps += left * Math.PI * 2 / (a.member.child ? 1.05 : 1.45);
    while (a.way?.length && left > 0) {
      const [x, z, lift = null, level] = a.way[0], dx = x - a.x, dz = z - a.z, far = Math.hypot(dx, dz), steep = lift !== null && Math.abs(lift - (a.lift ?? 0)) > 0.05 ? 1.5 : 1;      // slower on stairs
      if (far > 0.01) { const by = Math.atan2(Math.sin(Math.atan2(dx, dz) - a.turn), Math.cos(Math.atan2(dx, dz) - a.turn)); a.turn += Math.max(-dt * 9, Math.min(dt * 9, by)); } const go = Math.min(left / steep, far); if (far > 0) { a.x += dx / far * go; a.z += dz / far * go; } a.lift = lift === null ? null : (a.lift ?? 0) + (lift - (a.lift ?? 0)) * (far > 0 ? go / far : 1);
      left -= go * steep; if (far - go < 1e-3) { a.way.shift(); if (level !== undefined) { a.level = level; a.lift = null; } }
    }
    if (!a.way?.length) a.way = null;
  }
  /** The things that somebody is using right now, by their number. For the TV, the shower and the bathtub. */
  running() { return this.agents.flatMap((a) => (a.using ? [Number(a.using.split('/')[0]), ...(a.tv ? [a.tv] : [])] : [])); }
}
