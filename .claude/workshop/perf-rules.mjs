// How long do the rules take, and how does that grow with the city? node perf-rules.mjs   Run it alone. It tries maps of 1, 4 and 9 times the size.
// A picture at 60 per second has 16.7 ms for everything: rules, traffic and drawing.
import { spawnSync } from 'node:child_process'; import { registerHooks } from 'node:module';
const [size] = process.argv.slice(2).map(Number);
if (!size) { for (const n of [1, 2, 3]) { const r = spawnSync(process.execPath, [import.meta.filename, n], { encoding: 'utf8' }); console.log((r.stdout + r.stderr).trimEnd()); } process.exit(); }
const cols = 42 * size + 1, rows = 30 * size + 1;
registerHooks({
  resolve: (name, context, next) => (name === 'three' ? { url: 'file:///C:/spritez/node_modules/three/build/three.module.js', shortCircuit: true } : next(name, context)),
  load: (url, context, next) => { const r = next(url, context); return url.endsWith('/scripts/map.js') ? { ...r, source: String(r.source).replace('COLS = 43, ROWS = 31', `COLS = ${cols}, ROWS = ${rows}`).replace('MAIN_ROW = 15', `MAIN_ROW = ${15 * size}`) } : r; },
});
const pen = new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true }); globalThis.document = { createElement: () => ({ getContext: () => pen }) };
const { City } = await import('../../scripts/city.js'), { Trips } = await import('../../scripts/trips.js'), { makeHouses } = await import('../../scripts/houses.js'), { makeStores } = await import('../../scripts/stores.js');
const houses = makeHouses(), stores = makeStores(), look = (p) => (p.type === 1 ? houses[Math.floor(p.look * houses.length) % houses.length] : stores[p.kind]);
const dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** A full city, put together at once: in every second block of columns the lots near the highway are shops. */
const zone = [], places = [], r = dice(1), c = new City({}, r); for (let x = 0; x < cols; x += 7) for (let z = 0; z < rows; z += 3) c.setZone(c.lotsIn(x, z, x + 6, z + 2, (x / 7) % 3 === 1 && Math.abs(z - 15 * size) < 15 * size * 0.6 ? 2 : 1), (x / 7) % 3 === 1 && Math.abs(z - 15 * size) < 15 * size * 0.6 ? 2 : 1);
c.zone.forEach((type, i) => { if (type === 1) c.places.set(i, { i, type, look: r(), built: 1, people: 1 + Math.floor(r() * 5), work: [] }); if (type === 2) { const kind = c.pick(['convenience', 'grocery', 'bakery', 'cafe', 'clothes', 'hardware', 'pharmacy', 'diner']); c.places.set(i, { i, type, look: r(), built: 1, kind, name: kind }); } }); c.built++; c.changed++;
{ const shops = c.shops; let n = 0; for (const h of c.homes) if (r() < 0.6) h.work.push(shops[n++ % shops.length].i); }
const time = (f, times) => { const all = []; for (let n = 0; n < times; n++) { const t0 = performance.now(); f(n); all.push(performance.now() - t0); } all.sort((a, b) => a - b); return { mean: all.reduce((a, b) => a + b, 0) / times, worst: all[Math.floor(times * 0.995)] }; };
const many = size * size, t = new Trips(c, look, { mostCars: 150 * many, mostWalkers: 240 * many }, dice(2)), row = (name, { mean, worst }, note = '') => console.log(`  ${name.padEnd(46)} ${mean.toFixed(2).padStart(8)} ms  ${worst.toFixed(1).padStart(8)} ms  ${note}`);
console.log(`\n${many} x the map: ${c.people} people, ${c.homes.length} homes, ${c.shops.length} shops${' '.repeat(10)}mean     worst`);
const w0 = performance.now(); t.warmUp(size > 2 ? 20 : 45); const warm = performance.now() - w0;
row('the city: between two days', time(() => c.step(0.001), 300)); row('the city: when a new day begins', time(() => c.nextDay(7), size > 2 ? 12 : 40), 'once a second');
c.events.length = 0; row('people and cars, one picture', time(() => t.step(1 / 60), size > 2 ? 300 : 900), `${t.traffic.cars.length} cars, ${t.walkers.all.length} on foot`);
row('counting for the panel', time(() => [c.people, c.working, c.wish, c.homes.length, c.shops.length, t.outside], 40)); row('saving', time(() => JSON.stringify(c), 8), 'every 4 seconds');
row('zoning one lot', time((n) => { const x = 22 + (n % 5), z = 1; c.setZone([c.zone.length - 1 - cols - x], n % 2 ? 1 : 0); }, 10)); row('and the traffic after that', time(() => { c.setZone([cols + 22], c.zone[cols + 22] ? 0 : 1); t.step(1 / 60); }, 10));
console.log(`  opening the city lets everybody set out: ${(warm / 1000).toFixed(1)} seconds`);
