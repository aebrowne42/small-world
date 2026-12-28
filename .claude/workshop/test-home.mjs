// Checks family homes without pictures: node test-home.mjs   Its parts run at the same time. node test-home.mjs living runs only one.
import { spawn } from 'node:child_process'; import { registerHooks } from 'node:module';
const PARTS = ['building', 'storeys', 'presets', 'living', 'random', 'city', 'alone'], part = process.argv.slice(2).join(' ');
if (!part) {
  const all = await Promise.all(PARTS.map((name) => new Promise((done) => { let out = ''; const p = spawn(process.execPath, [import.meta.filename, name]); for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d; }); p.on('close', (code) => { console.log(`${name}\n${out.trimEnd()}`); done(code); }); })));
  process.exit(all.some(Boolean) ? 1 : 0);
}
const engine = 'data:text/javascript,' + encodeURIComponent('const kept = new Map(); export const save = { get: (k, or) => kept.get(k) ?? or, set: (k, v) => kept.set(k, v) };');      // only what presets.js needs of it
registerHooks({ resolve: (name, context, next) => (name === 'spritez' ? { url: engine, shortCircuit: true } : name === 'three' ? { url: 'file:///C:/spritez/node_modules/three/build/three.module.js', shortCircuit: true } : next(name, context)) });
const pen = new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true }); globalThis.document = { createElement: () => ({ getContext: () => pen }) };
const { City } = await import('../../scripts/city.js'), { Trips } = await import('../../scripts/trips.js'), { Plan, SIDE, HALF, cell, onThing, sizeOf } = await import('../../scripts/plan.js'), { FLOORS, HEIGHTS, ITEMS, OPENINGS, OUTSIDES, PAINTS, PITCHES, ROOFS } = await import('../../scripts/catalog.js'), { boxOf, layerOf, touch, within } = await import('../../scripts/net.js'), { HOUSES, ROOMS, buildRoom, library, roomSize, whyNoRoom } = await import('../../scripts/presets.js'), { Family } = await import('../../scripts/family.js'), { randomFamily } = await import('../../scripts/sim.js');
const { HOMES, NONE, SHOPS } = await import('../../scripts/map.js'), { makeHouses } = await import('../../scripts/houses.js'), { makeStores } = await import('../../scripts/stores.js'), { buildShell } = await import('../../scripts/shell.js');
const houses = makeHouses(), stores = makeStores(), look = (p) => (p.home ? p.home.plan.model : p.type === HOMES ? houses[Math.floor(p.look * houses.length) % houses.length] : stores[p.kind]);
const check = (ok, what) => { console.log(`${ok ? '  ok  ' : 'WRONG '} ${what}`); if (!ok) process.exitCode = 1; };
const dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const zone = (c, x0, z0, x1, z1, type) => c.setZone(c.lotsIn(x0, z0, x1, z1, type), type), grow = (c, n) => { for (let i = 0; i < n * 2; i++) c.step(0.5); c.events.length = 0; };
const town = (seed, days = 200) => { const c = new City({}, dice(seed)); zone(c, 15, 10, 27, 13, HOMES); zone(c, 22, 17, 27, 20, SHOPS); grow(c, days); return c; };
/** Somebody who clicks around without thinking, on every floor. */
function mess(ground, r, many) {
  const n = (a) => Math.floor(r() * a), ids = Object.keys(ITEMS);
  for (let k = 0; k < many; k++) {
    const p = r() < 0.65 ? ground : ground.storeys[n(ground.storeys.length)], what = r(), walls = [...p.walls()];
    if (what < 0.12) p.addRoom(n(14), n(13), n(14), n(13)); else if (what < 0.18) p.addWalls(Plan.along(n(15), n(13), n(15), n(13)), r() < 0.6 ? 1 : 20 + n(7)); else if (what < 0.36 && walls.length) p.open(walls[n(walls.length)], 2 + n(14)); else if (what < 0.42 && walls.length) p.erase(walls[n(walls.length)]);
    else if (what < 0.46) p.paintRoom(n(14), n(14), 1 + n(PAINTS.length)); else if (what < 0.52) p.layFloor(n(14), n(14), n(14), n(14), n(FLOORS.length + 1)); else if (what < 0.56 && p.things.length) p.take(p.things[n(p.things.length)]); else if (what < 0.6 && p.things.length) p.move(p.things[n(p.things.length)], { x: r() * 14 - 7, z: r() * 14 - 7, turn: n(8) / 2 });
    else if (what < 0.62) buildRoom(p, Object.keys(ROOMS)[n(Object.keys(ROOMS).length)], n(12), n(10), n(4)); else if (what < 0.66) p.place(['stairs', 'turned', 'spiral'][n(3)], r() * 14 - 7, r() * 14 - 7, n(4)); else p.place(ids[n(ids.length)], r() * 14 - 7, r() * 14 - 7, r() < 0.8 ? n(4) : n(8) / 2, n(4), { fine: r() < 0.3 });
  }
  return ground;
}
/** What always has to be true for a house, worked out in another way than plan.js does it: with dots inside every thing. */
function sane(ground) {
  const wrong = [], dots = (t) => { const b = boxOf(t, 0.03), out = []; for (let u = -1; u <= 1.001; u += Math.min(1, 0.2 / b.w)) for (let v = -1; v <= 1.001; v += Math.min(1, 0.2 / b.d)) out.push([b.x + u * b.w * b.c + v * b.d * b.s, b.z - u * b.w * b.s + v * b.d * b.c]); return out; };
  const numbers = [...ground.everything()].map(([, t]) => t.n); if (new Set(numbers).size !== numbers.length) wrong.push('two things with the same number');
  for (const p of ground.storeys) for (const t of p.things) {
    const layer = layerOf(t.id), all = dots(t); if (all.some(([x, z]) => Math.abs(x) > 7.01 || Math.abs(z) > 7.01)) wrong.push(`${t.id} sticks out`); if (layer === 'wall') { if (p.fits(t.id, t.x, t.z, t.turn, t, t.big)) wrong.push(`${t.id} hangs in the air`); continue; }
    if (t.on) { const h = p.things.find((o) => o.n === t.on); if (!h || !ITEMS[h.id].top || !within(boxOf(h, -0.1), t.x, t.z)) wrong.push(`${t.id} floats`); }
    for (const o of p.things) { if (o === t || layerOf(o.id) === 'wall' || (t.on ?? 0) !== (o.on ?? 0) || (layer === 'ceil') !== (layerOf(o.id) === 'ceil') || (layer === 'flat') !== (layerOf(o.id) === 'flat')) continue; const b = boxOf(o, 0.03); if (all.some(([x, z]) => within(b, x, z))) wrong.push(`${t.id} in ${o.id}`); }
    if (!t.on && layer !== 'ceil') { for (const e of p.walls()) { const x = e.x - HALF, z = e.z - HALF; if (all.some(([a, b]) => (e.k === 'h' ? Math.abs(b - z) < 0.02 && a > x + 0.05 && a < x + 0.95 : Math.abs(a - x) < 0.02 && b > z + 0.05 && b < z + 0.95))) wrong.push(`${t.id} in a wall`); } if (p.level && all.some(([a, b]) => !p.hasFloor(cell(a), cell(b)))) wrong.push(`${t.id} upstairs without a floor`); }
  }
  return wrong;
}
/** Can somebody come from the street to a thing? */
const reaches = (ground, s, t) => { const from = ground.exit.spot, size = Math.min(...ITEMS[t.id].size) * (t.big ?? 1) / 2; return !!ground.travel(from[0], from[1], s, s.around(t.x, t.z, Math.max(1.4, size + 0.9))); };

if (part === 'building') {
  const p = Plan.ready(); check(!p.wrong.length && !sane(p).length, `the ready-made home is fine: ${p.things.length} things in ${new Set(p.rooms).size - 1} rooms`);
  check(p.model.cars.length === 1 && p.exit.door && p.exit.way.length > 1, 'it has a front door, a way to the street and a place for a car');
  const again = Plan.from(JSON.parse(JSON.stringify(p))); check(JSON.stringify(again) === JSON.stringify(p), `a home is the same after saving (${(JSON.stringify(p).length / 1000).toFixed(1)} KB)`);
  const q = new Plan(); check(q.addRoom(2, 3, 5, 6) === null && q.roomAt(-3, -2) === 1 && q.roomAt(3, 3) === 0, 'four walls make a room'); check(!!q.addRoom(2, 9, 5, 12), 'the two metres at the street stay free');
  check(q.path(0, 5, q.around(-3, -2, 0.5)) === null, 'nobody walks through a wall'); q.open({ k: 'h', x: 3, z: 7 }, 2); check(!!q.path(0, 5, q.around(-3, -2, 0.5)), 'but through a door');
  check(!!q.place('table', -5, -2) && !!q.place('picture', -3, -2) && !!q.place('tree', -3, -2) && !q.place('table', -3, -2.5), 'furniture does not go into walls, pictures need a wall, and trees stay outside');
  q.erase({ k: 'h', x: 2, z: 3 }); check(q.roomAt(-3, -2) === 0, 'without a wall it is not a room any more');
  const wrong = [], t0 = performance.now(); let most = 0, shells = 0; for (let seed = 1; seed <= 60; seed++) { const m = mess(new Plan(), dice(seed), 160); wrong.push(...sane(m)); const t = performance.now(); for (const top of [true, false]) { const g = buildShell(Object.assign(m, { roof: seed % ROOFS.length, pitch: seed % PITCHES.length, raise: seed % 3 }), { top, level: seed % m.storeys.length, cut: () => seed % 2 }); if ([...g.attributes.position.array].some((n, k) => !Number.isFinite(n) || Math.abs(n) > (k % 3 === 1 ? 25 : 9))) wrong.push('a wall in the wrong place'); shells++; } most = Math.max(most, performance.now() - t); if (JSON.stringify(Plan.from(JSON.parse(JSON.stringify(m)))) !== JSON.stringify(m)) wrong.push('saving changes something'); }
  check(!wrong.length, `60 homes built at random are possible ${[...new Set(wrong)].slice(0, 5).join(', ')}`); console.log(`      ${shells} houses made, at most ${(most / 2).toFixed(0)} ms for one`);
}
if (part === 'storeys') {
  const p = new Plan(); p.addRoom(3, 3, 9, 8); p.layFloor(3, 3, 9, 8, 1); const up = p.storeys[1] ?? p.above; check(!!up || typeof p.above === 'object', 'there is a floor above');
  const no = p.above.place('table', 0, 0); check(!!no, `nothing stands where there is no floor (${no})`); check(p.place('stairs', -2, -1.5) === null, 'stairs fit into the room'); const s = p.above; s.addRoom(3, 3, 9, 8); check(sane(p).length === 0 && [...Array(196).keys()].some((n) => s.gap(n % SIDE, Math.floor(n / SIDE))), 'they make a hole in the floor above');
  p.open({ k: 'h', x: 6, z: 9 }, 2); const spot = s.around(2, -1, 1); check(!!p.travel(...p.exit.spot, s, spot), 'and lead upstairs from the street'); p.take(p.things.find((t) => t.id === 'stairs')); check(!p.travel(...p.exit.spot, p.above, p.above.around(2, -1, 1)), 'without them nobody comes up');
  const q = new Plan(); q.addRoom(3, 3, 9, 8); check(q.place('table', 0, -1) === null && q.place('vase', 0.2, -1, 0, 0, { fine: true }) === null, 'flowers stand on a table'); const vase = q.things.find((t) => t.id === 'vase'), table = q.things.find((t) => t.id === 'table'); check(vase.on === table.n && q.lift(vase) > 0.6, 'at the height of the table');
  const was = [vase.x - table.x, vase.z - table.z]; check(q.move(table, { x: table.x + 1, z: table.z, turn: table.turn }) === null && Math.abs(vase.x - table.x - was[0]) < 0.01, 'they come along when the table moves'); q.take(table); check(!q.things.includes(vase), 'and leave with it');
  check(q.place('sofa', 0, -1, 0.5) === null && !sane(q).length, 'furniture can stand at 45 degrees'); check(!!q.place('soap', 1, 1.2) && !!q.place('picture', 0, 0), 'small things need something under them, pictures a wall');
  const w = new Plan(), pool = FLOORS.findIndex((f) => f.name === 'Pool') + 1; w.layFloor(3, 8, 7, 10, pool); check(!!w.place('bench', -2, 2.5) && w.at(4, 9) === pool, 'nothing stands in the pool');
}
if (part === 'presets') {
  for (const [id, h] of Object.entries(HOUSES)) { const missed = [], p = h.make(missed), lost = [...p.everything()].filter(([s, t]) => ITEMS[t.id].uses?.length && !reaches(p, s, t)).map(([, t]) => t.id), same = JSON.stringify(Plan.from(JSON.parse(JSON.stringify(p)))) === JSON.stringify(p); check(!sane(p).length && !lost.length && same && p.exit.door, `${h.name}: ${[...p.everything()].length} things on ${p.storeys.filter((s) => !s.empty).length} floors ${[...sane(p), ...lost].slice(0, 4).join(', ')}`); }
  const bad = []; let missing = 0, all = 0; for (const id of Object.keys(ROOMS)) for (let q = 0; q < 4; q++) { const p = new Plan(), missed = [], why = buildRoom(p, id, 4, 4, q, missed); if (why) bad.push(`${id}: ${why}`); bad.push(...sane(p).map((x) => `${id} ${q}: ${x}`)); all += ROOMS[id].things?.length ?? 0; missing += missed.length; if (![...p.walls()].some((e) => OPENINGS[e.what]?.door)) bad.push(`${id} ${q} has no door`); if (!p.path(...p.exit.spot, p.around(4 + roomSize(ROOMS[id], q)[0] / 2 - HALF, 4 + roomSize(ROOMS[id], q)[1] / 2 - HALF, 1.4))) bad.push(`nobody gets into ${id} ${q}`); } check(!bad.length, `${Object.keys(ROOMS).length} ready-made rooms can be built in every direction, ${missing} pieces found no room ${bad.slice(0, 4).join(', ')}`);
  const p = new Plan(); buildRoom(p, 'kitchen', 2, 2, 0); check(!!whyNoRoom(p, 'bedroom', 3, 3, 0), 'a room does not go over another one'); check(!whyNoRoom(p, 'bedroom', 2 + ROOMS.kitchen.size[0], 2, 0), 'but right beside it');
  for (const [name, how, least] of [['mirrored', { flip: true }, 6], ['turned', { quarter: 1 }, 2], ['moved', { dx: 1 }, 2]]) { let ok = 0, wrong = [], why = new Set(); for (const h of Object.values(HOUSES)) { const p = h.make(), before = JSON.stringify(p), n = [...p.everything()].length, no = p.moved(how); if (no) { why.add(no); if (JSON.stringify(p) !== before) wrong.push('it changed anyway'); } else { ok++; wrong.push(...sane(p), ...[...p.everything()].filter(([s, t]) => ITEMS[t.id].uses?.length && layerOf(t.id) !== 'wall' && !reaches(p, s, t)).map(([, t]) => `nobody comes to the ${t.id}`)); if ([...p.everything()].length !== n) wrong.push('something got lost'); } } check(ok >= least && !wrong.length, `${ok} of 6 houses can be ${name} ${wrong.slice(0, 3).join(', ')} ${[...why].join(', ')}`); }
}
/** Lets a family live and watches: nobody goes through walls or furniture, and nobody gets stuck. */
function live(f, life, seconds, r, orders, often = 0.01) {
  const bad = new Map(), done = new Map(), note = (w) => bad.set(w, (bad.get(w) ?? 0) + 1), dt = 1 / 20; let left = 0, back = 0, most = 0; const p = () => f.plan;
  for (let s = 0; s < seconds * 20; s++) {
    if (orders && r() < often) { const a = f.agents[Math.floor(r() * f.agents.length)], things = [...f.plan.everything()].map(([, o]) => o), t = things[Math.floor(r() * things.length)], u = t && f.uses(t), k = r(); if (k < 0.1) f.drop(a, -1); else if (k < 0.2) f.order(a, { type: 'go', x: r() * 14 - 7, z: r() * 14 - 7, title: 'Go' }, r() < 0.5); else if (k < 0.3) f.order(a, { type: 'talk', to: Math.floor(r() * f.agents.length), title: 'Talk' }); else if (u?.length) f.order(a, { type: 'thing', thing: t.n, k: u[Math.floor(r() * u.length)].k, title: u[0].title }, r() < 0.3); }
    const before = f.agents.map((a) => [a.x, a.z, a.away]); f.step(dt); life?.step(dt);
    f.agents.forEach((a, n) => {
      const [x, z, away] = before[n]; if (away !== a.away) { if (a.away) left++; else back++; return; } if (a.away) return;
      if (!Number.isFinite(a.x + a.z + a.turn)) note('lost'); if (Math.hypot(a.x - x, a.z - z) > 0.2) note('jumps'); if (Math.abs(a.x) > 7 || Math.abs(a.z) > 7) note('leaves the lot');
      const floor = f.plan.storeys[a.level]; if (a.lift === null && floor.pass(cell(x), cell(z), cell(a.x), cell(a.z)) === 0 && (cell(x) === cell(a.x) || cell(z) === cell(a.z))) note('through a wall');
      if (a.pose === 'walk' && !a.slip && a.lift === null) for (const t of floor.things) if (layerOf(t.id) === 'floor' && !ITEMS[t.id].stairs && within(boxOf(t, 0.12), a.x, a.z)) note(`through the ${t.id}`);
      a.same = a.now === a.was ? (a.same ?? 0) + dt : 0; a.was = a.now; if (a.now) most = Math.max(most, a.same); if (a.now && a.same === 0) done.set(a.now.title, (done.get(a.now.title) ?? 0) + 1); if (a.text?.title === 'No way to get there') note(`no way: ${a.text.text}`);
    });
    for (const [key, by] of f.taken) if (by.away || !by.now) note(`${key} stays taken`);
  }
  return { bad, done, left, back, most };
}
if (part === 'living') {
  const place = (plan, seed) => { const fam = randomFamily(dice(seed)); return { i: 0, work: [], home: { ...fam, plan } }; }, words = (m) => [...m].map(([w, n]) => `${w} (${n})`).join(', ');
  { const f = new Family(place(Plan.ready(), 3), null, {}, dice(5)); f.job = () => null; const idea = f.idea; f.idea = function (a) { let i; do i = idea.call(this, a); while (i?.type === 'leave'); return i; };
    const { bad, done, most } = live(f, null, 3600, dice(6), false); check(!bad.size, `an hour at home without being told anything ${words(bad)}`); check(done.size > 15, `they did ${[...done.values()].reduce((a, b) => a + b, 0)} things of ${done.size} kinds`); check(most < 100, `the longest thing took ${most.toFixed(0)} s`); }
  { const f = new Family(place(Plan.ready(), 4), null, { ownWill: 0 }, dice(7)), { bad, done, most } = live(f, null, 3600, dice(8), true); check(!bad.size, `an hour with orders at random ${words(bad)}`); check(done.size > 15 && most < 100, `${done.size} kinds of things done, at most ${most.toFixed(0)} s`); }
  for (const id of ['two', 'town', 'villa']) { const f = new Family(place(HOUSES[id].make(), 4), null, {}, dice(7)), levels = new Set(), idea = f.idea; f.idea = function (a) { levels.add(a.level); let i; do i = idea.call(this, a); while (i?.type === 'leave'); return i; }; const { bad, done, most } = live(f, null, 1500, dice(8), true); check(!bad.size && most < 130 && levels.size === f.plan.storeys.filter((s) => s.things.length).length, `${HOUSES[id].name}: ${done.size} kinds of things done on ${levels.size} floors ${words(bad)}`); if (id === 'villa') check([...done.keys()].some((w) => /swim/i.test(w)), 'and somebody went swimming'); }
  { const f = new Family(place(Plan.ready(), 9), null, {}, dice(2)), t0 = performance.now(); for (let s = 0; s < 6000; s++) f.step(1 / 60); console.log(`      ${((performance.now() - t0) / 6000).toFixed(3)} ms for one picture`); }
}
if (part === 'random') {
  const place = (plan, seed) => ({ i: 0, work: [], home: { ...randomFamily(dice(seed)), plan } }), words = (m) => [...m].map(([w, n]) => `${w} (${n})`).join(', ');
  { const all = new Map(); let n = 0; for (let seed = 1; seed <= 24; seed++) { const f = new Family(place(mess(new Plan(), dice(seed), 160), seed), null, {}, dice(seed)); f.idea = ((idea) => function (a) { let i, g = 0; do i = idea.call(this, a); while (i?.type === 'leave' && g++ < 40); return i?.type === 'leave' ? null : i; })(f.idea); const { bad, done } = live(f, null, 240, dice(seed + 90), true); for (const [w, m] of bad) if (!w.startsWith('no way')) all.set(w, (all.get(w) ?? 0) + m); n += done.size; } check(!all.size, `families in 24 homes built at random get along (${n} kinds of things) ${words(all)}`); }
}
if (part === 'city') {
  const c = town(2), lot = [...c.places.values()].find((p) => p.type === HOMES), shop = c.shops[0]; check(!!c.whyNot(lot.i) && !!c.whyNot(shop.i), `${c.people} people live here. Nobody can move to a lot that is taken`);
  zone(c, 29, 10, 34, 13, HOMES); const i = c.free(HOMES).at(-1), family = randomFamily(dice(1)), home = c.settle(i, family, Plan.ready()); check(home && home.people === 3 && c.families.length === 1, 'a family moves to an empty lot'); const open = [...c.open].find((n) => !c.zoneOf(n) && !c.places.has(n)), h2 = c.settle(open, randomFamily(dice(2)), new Plan()); check(!!h2 && c.zoneOf(open) === HOMES, 'or to land that is not zoned yet');
  c.step(1); const t = new Trips(c, look, {}, dice(4)); t.warmUp(30); const f = new Family(home, t, {}, dice(9)); t.playing = home; const a = f.agents[0], goal = c.shops.filter((s) => s.built >= 1)[0];
  check(t.garages.get(home)?.length === 1, 'their car stands on the driveway'); f.agents.forEach((o) => { o.queue = []; f.stop(o, true); o.away = f.isOut(o); });
  const gone = (order, name) => { f.order(a, order, true); let s = 0, went = false, seen = 0, close = Infinity; for (; s < 20 * 900; s++) { f.step(0.05); t.step(0.05); c.step(0.0005); if (a.away) { went = true; const w = t.find(home, 0); if (w) seen++; if (w?.x !== undefined && !w.kind) { const l = c.lot(goal.i); close = Math.min(close, Math.hypot(w.x - l.x, w.z - l.z)); } if (w === goal) close = 0; } else if (went) break; } check(went && !a.away && seen > s * 0.8, `${name}: back after ${(s / 20).toFixed(0)} s`); return close; };
  f.rules.ownWill = 0; check(gone({ type: 'leave', place: goal.i, title: 'Shop' }, `shopping at ${goal.name}`) < 15, 'and really was there'); gone({ type: 'leave', stroll: true, title: 'Walk' }, 'a walk'); const friend = c.homes.find((h) => !h.home && h.people && h.built >= 1); gone({ type: 'leave', place: friend.i, title: 'Friends' }, 'visiting friends');
  f.rules.ownWill = 6; const { bad, left, back, most } = live(f, t, 900, dice(3), true, 0.001); check(left > 0 && Math.abs(left - back) < 4 && ![...bad.keys()].some((w) => !w.startsWith('no way')), `a quarter of an hour of living in the city, ${left} times out and ${back} times back ${[...bad.keys()].join(', ')}`);
  // What the city may do with their home: nothing
  const all = c.lotsIn(0, 0, 42, 30, NONE); c.setZone(all, NONE); check(c.families.length === 2 && c.homes.length === 2 && c.streets.size > 0, `Clear over the whole map leaves the families and their street (${c.streets.size} squares)`);
  const s = City.from(JSON.parse(JSON.stringify(c)), {}, dice(1)); check(s.families.length === 2 && JSON.stringify(s) === JSON.stringify(c), 'saving and opening changes nothing'); const old = JSON.parse(JSON.stringify(town(3, 60))); old.version = 3; check(!!City.from(old), 'cities from before are still opened');
  c.moveOut(home.i); check(c.families.length === 1 && c.waiting[0] === 3, 'who moves out looks for a home in the city, nobody is lost');
}
if (part === 'alone') {
  // The livelihood of a family does not depend on being played: ten years without anybody looking
  const c = town(5, 100), i = c.free(HOMES)[0] ?? [...c.open].find((n) => !c.zoneOf(n)), home = c.settle(i, randomFamily(dice(3)), Plan.ready()), before = JSON.stringify(home.home), t = new Trips(c, look, {}, dice(6)); let out = 0, trips = 0, was = false; const people = c.people;
  for (let d = 0; d < 3600; d++) { c.step(1); t.hear(c.events.splice(0)); if (d % 4 === 0) { t.step(0.2); const is = !!t.out.get(home)?.size; if (is) out++; if (is && !was) trips++; was = is; } }
  check(c.places.get(i) === home && JSON.stringify(home.home) === before && home.people === 3, 'after ten years alone, the family and the house are still exactly the same'); check(trips > 0, `they went on with their lives: ${trips} times out in the ${(3600 / 4 * 0.2).toFixed(0)} seconds that were watched`); check(home.work.length > 0 && home.work.length <= 2, `${home.work.length} of the 2 grown-ups found work, the child did not`); check(c.people > people, `and the city went from ${people} to ${c.people} people by itself`);
  // And the other way around: while somebody plays the family, the city loses nothing
  const f = new Family(home, t, {}, dice(1)); t.playing = home; const n = c.people, homes = c.homes.length; for (let s = 0; s < 20 * 600; s++) { f.step(0.05); t.step(0.05); c.step(0.05 / 60); } check(c.people >= n - 2 && c.homes.length === homes, `ten minutes with the family: the city has ${c.people} people instead of ${n}`);
}
