// Checks how people and cars move, without pictures: node test-traffic.mjs   Its parts run at the same time. node test-traffic.mjs big runs only one.
import { spawn } from 'node:child_process'; import { registerHooks } from 'node:module';
const PARTS = ['empty', 'small', 'big', 'fast', 'clear 1', 'clear 2', 'clear 3', 'clear 4', 'clear 5', 'own', 'own fast', 'build 1', 'build 2', 'build 3', 'build 4'], part = process.argv.slice(2).join(' ');
if (!part) {
  const all = await Promise.all(PARTS.map((name) => new Promise((done) => { let out = ''; const p = spawn(process.execPath, [import.meta.filename, name]); for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d; }); p.on('close', (code) => { console.log(`${name}\n${out.trimEnd()}`); done(code); }); })));
  process.exit(all.some(Boolean) ? 1 : 0);
}
// The real houses and shops know where doors and parking spots are. They need three.js, and a stand-in for the page to paint their signs on.
registerHooks({ resolve: (name, context, next) => (name === 'three' ? { url: 'file:///C:/spritez/node_modules/three/build/three.module.js', shortCircuit: true } : next(name, context)) });
const pen = new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true }); globalThis.document = { createElement: () => ({ getContext: () => pen }) };
const { City } = await import('../../scripts/city.js'), { Trips } = await import('../../scripts/trips.js'), { makeHouses } = await import('../../scripts/houses.js'), { makeStores } = await import('../../scripts/stores.js'), { ENDS } = await import('../../scripts/roads.js');
const { COLS, HOMES, NONE, ROWS, SHOPS } = await import('../../scripts/map.js'), houses = makeHouses(), stores = makeStores(), look = (p) => (p.type === HOMES ? houses[Math.floor(p.look * houses.length) % houses.length] : stores[p.kind]);
const check = (ok, what) => { console.log(`${ok ? '  ok  ' : 'WRONG '} ${what}`); if (!ok) process.exitCode = 1; };
const dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** Clicks a road from point to point. */
const road = (c, points, curved) => { let from = null, built = 0; for (const [x, z] of points) { const to = c.own.find(x, z); if (from) { const plan = c.own.plan(from, to, curved), end = c.buildRoad(plan); if (!end) return built; built++; from = { node: end, x: end.x, z: end.z }; } else from = to; } return built; };
const zone = (c, x0, z0, x1, z1, type) => c.setZone(c.lotsIn(x0, z0, x1, z1, type), type), grow = (c, n) => { for (let i = 0; i < n * 2; i++) c.step(0.5); c.events.length = 0; };

/** Do two cars touch each other? Each is two or more circles in a row. */
const dots = (c) => { const n = Math.ceil(c.long / 2), a = -Math.sin(c.turn), b = -Math.cos(c.turn); return Array.from({ length: n }, (_, k) => { const s = ((k + 0.5) / n - 0.5) * (c.long - 1.6); return [c.x + a * s, c.z + b * s]; }); };
const touch = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < (a.long + b.long) / 2 && dots(a).some(([x, z]) => dots(b).some(([u, v]) => Math.hypot(x - u, z - v) < 1.55));
const seen = { hits: new Map(), feet: new Map(), why: new Map(), most: 0, mostFeet: 0, ms: 0, steps: 0, jump: 0 };
/** Lets the city live for some seconds and watches all the time. */
function live(t, seconds, dt = 1 / 30, city = true) {
  t.traffic.lose = function (car) { if (car.still > 150) (this.stuck ??= []).push(`${car.kind} (${Math.round(car.x)}, ${Math.round(car.z)}) in ${car.way.cell} from ${car.way.from} to ${car.way.to}${car.way.odd ? ' odd' : ''}, next ${car.ahead[0]?.cell} ${car.ahead[0]?.from} ${car.ahead[0]?.to}, to ${car.goal?.kind ?? car.goal}`); return Object.getPrototypeOf(this).lose.call(this, car); };
  for (let s = 0; s < seconds; s += dt) {
    if (city) { t.city.step(dt); t.hear(t.city.events.splice(0)); }
    const before = new Map(t.traffic.cars.map((c) => [c, [c.x, c.z]])), t0 = performance.now(); t.step(dt); seen.ms += performance.now() - t0; seen.steps++;
    const cars = t.traffic.cars; seen.most = Math.max(seen.most, cars.length); seen.mostFeet = Math.max(seen.mostFeet, t.walkers.all.length);
    for (const c of cars) { const b = before.get(c); if (b) seen.jump = Math.max(seen.jump, Math.hypot(c.x - b[0], c.z - b[1]) / dt); if (Number.isNaN(c.x + c.z + c.v)) throw new Error(`a car is nowhere: ${JSON.stringify(c.way)}`); }
    if (seen.steps % 5) continue;
    const sorted = [...cars].sort((a, b) => a.x - b.x);
    sorted.forEach((a, n) => { for (let m = n + 1; m < sorted.length && sorted[m].x - a.x < 17; m++) if (touch(a, sorted[m])) { const b = sorted[m], key = `${Math.min(a.id, b.id)} ${Math.max(a.id, b.id)}`; if (!seen.hits.has(key)) seen.hits.set(key, `${a.kind} (${Math.round(a.x)}, ${Math.round(a.z)}) from ${a.way.from} to ${a.way.to}${a.way.odd ? ' odd' : ''}${a.way.reverse ? ' back' : ''}${a.hold ? ' waits' : ''} v ${a.v.toFixed(1)} with ${b.kind} from ${b.way.from} to ${b.way.to}${b.way.odd ? ' odd' : ''}${b.way.reverse ? ' back' : ''}${b.hold ? ' waits' : ''} v ${b.v.toFixed(1)}`); } });
    for (const w of t.walkers.all) { seen.why.set(w.why.title, (seen.why.get(w.why.title) ?? 0) + 1); for (const c of cars) if (c.v > 1 && Math.abs(c.x - w.x) < 9 && dots(c).some(([x, z]) => Math.hypot(x - w.x, z - w.z) < 0.85)) seen.feet.set(`${w.id} ${c.id}`, `${w.why.title} (${w.x.toFixed(1)}, ${w.z.toFixed(1)})${w.over ? ' crossing' : ''}, ${c.kind} from ${c.way.from} to ${c.way.to}${c.way.odd ? ' odd' : ''}${c.way.reverse ? ' back' : ''} v ${c.v.toFixed(1)}`); }
    for (const c of cars) if (!c.why?.title) throw new Error('a car without a reason'); else seen.why.set(c.why.title, (seen.why.get(c.why.title) ?? 0) + 1);
  }
}
function report(t, name, allowed = 0) {
  const { traffic } = t;
  check(!traffic.gaveUp, `${name}: nobody gets stuck (${traffic.gaveUp} did) ${(traffic.stuck ?? []).slice(0, 8).join('\n        ')}`);
  check(seen.hits.size <= allowed, `cars do not touch each other (${seen.hits.size} times, of ${traffic.count} cars) ${[...seen.hits.values()].slice(0, 6).join('\n        ')}`);
  check(seen.feet.size <= allowed, `nobody is run over (${seen.feet.size} times, of ${t.walkers.count} walks) ${[...seen.feet.values()].slice(0, 6).join('\n        ')}`);
  check(seen.jump < 40, `cars do not jump (fastest ${seen.jump.toFixed(0)} metres a second)`);
  const wrong = [...traffic.taken].filter(([, c]) => !c.spot && !traffic.cars.includes(c) && !c.away && !t.tasks.length); check(!wrong.length, 'no parking spot is taken by a car that is gone');
  console.log(`       at most ${seen.most} cars and ${seen.mostFeet} people on foot, one step takes ${(seen.ms / seen.steps).toFixed(2)} ms`);
}
const reasons = () => console.log(`       ${[...seen.why].sort((a, b) => b[1] - a[1]).map(([k]) => k).join(', ')}`);

if (part === 'empty') {
  const t = new Trips(new City({}, dice(1)), look, {}, dice(2)); live(t, 240); report(t, 'only the highway');
  check(t.traffic.count > 90 && t.traffic.count < 160 && t.traffic.cars.every((c) => c.goal === 'out'), `in four minutes ${t.traffic.count} cars and trucks pass through`); reasons();
}
if (part === 'small') {
  const c = new City({}, dice(1)), t = new Trips(c, look, {}, dice(2)); zone(c, 15, 10, 20, 13, HOMES); zone(c, 22, 17, 24, 18, SHOPS); live(t, 300); report(t, `${c.people} people`);
  check([...seen.why.keys()].includes('Going to work') && [...seen.why.keys()].includes('Moving in'), 'people move in and go to work'); reasons();
}
if (part === 'big' || part === 'fast') {
  const c = new City({}, dice(4)); for (let x = 0; x < 6; x++) zone(c, x * 7 + 1, 0, x * 7 + 6, 30, HOMES); zone(c, 15, 10, 27, 20, NONE); zone(c, 15, 10, 27, 20, SHOPS); grow(c, 1100);
  const t = new Trips(c, look, {}, dice(5)), t0 = performance.now(); t.warmUp(); console.log(`       ${c.people} people, warming up takes ${(performance.now() - t0).toFixed(0)} ms`);
  if (part === 'big') live(t, 150); else live(t, 240, 1 / 15); report(t, part === 'big' ? 'a full map' : 'a full map, fast', 3); reasons();
  console.log(`       ${t.outside} people who live here are on their way, ${t.inShops} are in shops or with friends`);
}
if (part.startsWith('clear')) {      // somebody zones and clears at random while everybody is on the way
  const r = dice(Number(part.slice(6)) * 77), c = new City({}, r), t = new Trips(c, look, {}, r); zone(c, 8, 7, 34, 23, HOMES); zone(c, 15, 10, 20, 20, NONE); zone(c, 15, 10, 20, 20, SHOPS); grow(c, 300); t.warmUp(20);
  for (let n = 0; n < 60; n++) { const x = Math.floor(r() * COLS), z = Math.floor(r() * ROWS); zone(c, x, z, x + Math.floor(r() * 9) - 2, z + Math.floor(r() * 7) - 2, r() < 0.45 ? NONE : r() < 0.7 ? HOMES : SHOPS); live(t, 3); }
  seen.hits.clear(); seen.feet.clear(); live(t, 40); report(t, 'after 60 changes', 3);
  zone(c, 0, 0, COLS, ROWS, NONE); live(t, 120); check(!t.walkers.all.length && t.traffic.cars.every((o) => o.goal === 'out') && ![...t.traffic.parked].length, `after everything is cleared, only the highway is left (${t.walkers.all.length} people, ${t.traffic.parked.size} parked cars)`);
}
/** A town where nearly everybody lives at roads that somebody has built by hand. */
function village(c) {
  const n = [road(c, [[0, -5], [0, -90], [90, -140], [200, -120], [230, -40]], true), road(c, [[0, -60], [-80, -60], [-120, -150], [-230, -150]], false), road(c, [[0, 5], [0, 80], [-60, 130], [-150, 130], [-196, 60], [-196, 10]], true), road(c, [[0, 50], [90, 50], [90, 140], [200, 140], [196, 10]], false), road(c, [[-160, -150], [-160, -60], [-196, -10]], true), road(c, [[90, 95], [160, 95]], false)];
  zone(c, 0, 0, COLS, ROWS, SHOPS); zone(c, 0, 0, COLS, ROWS, NONE); zone(c, 16, 9, 26, 14, SHOPS); zone(c, 19, 16, 30, 21, SHOPS); for (const l of c.own.offers.keys()) c.setZone([l], HOMES); return n;
}
if (part === 'own' || part === 'own fast') {
  const c = new City({}, dice(6)), n = village(c); grow(c, 900); const t = new Trips(c, look, {}, dice(7)); t.warmUp(); const beside = [...c.places.keys()].filter((i) => i >= 100000).length;
  console.log(`       ${n.join(' + ')} pieces of road, ${c.people} people, ${beside} of ${c.places.size} buildings are beside them`); check(beside > 60, 'most live at roads that were built by hand');
  live(t, part === 'own' ? 200 : 260, part === 'own' ? 1 / 30 : 1 / 15); report(t, 'own roads', 3); reasons(); const used = t.traffic.cars.filter((o) => o.way.cell < 0).length, feet = t.walkers.all.filter((w) => t.roads.ownAt(w.x, w.z)).length; check(used && feet, `${used} cars and ${feet} people are on them right now`);
}
if (part.startsWith('build')) {      // somebody builds roads, zones and clears at random while everybody is on the way
  const q = dice(Number(part.slice(6)) * 55), c = new City({}, q), t = new Trips(c, look, {}, q); let built = 0; road(c, [[0, -5], [0, -90], [90, -140]], true); zone(c, 8, 5, 34, 13, HOMES); zone(c, 15, 17, 27, 20, SHOPS); grow(c, 250); t.warmUp(20);
  for (let n = 0; n < 45; n++) {
    const luck = q(), x = Math.floor(q() * COLS), z = Math.floor(q() * ROWS), x1 = x + Math.floor(q() * 8), z1 = z + Math.floor(q() * 6), M = (k, all) => (k - all / 2) * 14;
    if (luck < 0.5) { const p = [[(q() - 0.5) * 560, (q() - 0.5) * 400]]; for (let k = 0; k < 3; k++) { const a = q() * 6.28; p.push([p.at(-1)[0] + Math.cos(a) * 80, p.at(-1)[1] + Math.sin(a) * 80]); } built += road(c, p, q() < 0.5); }
    else if (luck < 0.8) zone(c, x, z, x1, z1, q() < 0.7 ? HOMES : SHOPS); else c.setZone(c.lotsIn(x, z, x1, z1, NONE), NONE, c.own.inside(M(x, COLS), M(z, ROWS), M(x1 + 1, COLS), M(z1 + 1, ROWS)));
    live(t, 3);
  }
  seen.hits.clear(); seen.feet.clear(); live(t, 40); report(t, `after building ${built} roads and changing a lot`, 3);
  c.setZone(c.lotsIn(0, 0, COLS, ROWS, NONE), NONE, [...c.own.roads.keys()]); live(t, 120); check(!t.walkers.all.length && t.traffic.cars.every((o) => o.goal === 'out') && !t.traffic.parked.size && !c.own.roads.size, `after everything is cleared, only the highway is left (${t.walkers.all.length} people, ${t.traffic.parked.size} parked cars)`);
}
