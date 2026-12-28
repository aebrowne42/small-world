// What do roads that you build yourself cost? node perf-roads.mjs   Run it alone. Fills the map with them, then measures pictures, planning, building and zoning.
import { game } from './play.mjs';
const g = await game({ width: 1920, height: 1080 });
const r = await g.run(async () => {
  const { world: w } = await import('/scripts/world.js'), c = w.game.city, { own } = c, clock = () => Performance.prototype.now.call(performance), wave = (points) => { let from = null; for (const [x, z] of points) { const to = own.find(x, z); if (from) { const end = c.buildRoad(own.plan(from, to, true)); if (!end) { from = null; continue; } from = { node: end, x: end.x, z: end.z }; } else from = to; } };
  // Curvy roads from west to east, and some from the highway to them
  for (const col of [-196, -98, 0, 98, 196]) for (const s of [-1, 1]) wave([[col, 5 * s], [col, 200 * s]]);
  for (const z of [-185, -130, -75, 75, 130, 185]) for (let x = -196; x < 196; x += 98) wave([[x, z], [x + 98, z]]);
  for (let x = -270; x < 280; x += 98) for (const z of [-160, -100, -45, 45, 100, 160]) wave([[x - 20, z], [x + 20, z - 8]]);
  c.setZone([...own.offers.keys()], 1); [...own.lots.values()].forEach((l, k) => { if (k % 9 === 0) l.zone = 2; });
  const kinds = Object.keys(w.buildings.stores); for (const l of own.lots.values()) c.places.set(l.i, l.zone === 1 ? { i: l.i, type: 1, look: Math.random(), built: 1, people: 1 + Math.floor(Math.random() * 5), work: [] } : { i: l.i, type: 2, look: Math.random(), built: 1, kind: c.pick(kinds), name: 'Shop' });
  const shops = c.shops; let n = 0; for (const h of c.homes) if (Math.random() < 0.6) h.work.push(shops[n++ % shops.length].i); c.built++; c.changed++; c.events.length = 0; w.game.life = null; for (let i = 0; i < 60; i++) __step(16);
  const time = (f, times) => { const all = []; for (let i = 0; i < times; i++) { const t = clock(); f(i); all.push(clock() - t); } all.sort((a, b) => a - b); return `${(all.reduce((a, b) => a + b, 0) / times).toFixed(1)} ms, at most ${all.at(-1).toFixed(1)}`; }, ground = w.ground, gl = document.querySelector('canvas').getContext('webgl2'), dot = new Uint8Array(4), l = w.game.life;
  const long = [...own.roads.values()].reduce((a, b) => a + b.line.length, 0), out = [`${(long / 1000).toFixed(1)} km of road in ${own.roads.size} pieces, ${own.lots.size} lots beside them, ${c.people} people, ${l.traffic.cars.length} cars and ${l.walkers.all.length} people on the way`];
  for (const [name, far] of [['close', 12], ['normal', 34], ['whole map', 95]]) { w.camera.look(0, -30, far, 28); for (let i = 0; i < 10; i++) __step(16); out.push(`${`one picture, ${name}`.padEnd(38)} ${time(() => { __step(16.7); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); }, 60)}`); }
  const from = (i) => [-250 + (i * 37) % 480, -190 + (i * 53) % 380]; out.push(`${'planning 100 metres of road'.padEnd(38)} ${time((i) => { const [x, z] = from(i); own.plan(own.find(x, z), own.find(x + Math.cos(i) * 100, z + Math.sin(i) * 100), i % 2); }, 60)}`, `${'planning a road over the whole map'.padEnd(38)} ${time((i) => own.plan(own.find(-250, -190 + i), own.find(250 - i * 3, 190 - i * 2), i % 2), 30)}`);
  out.push(`${'zoning one lot or building a road'.padEnd(38)} ${time(() => c.layout(c.streets), 20)}`, `${'painting the ground after that'.padEnd(38)} ${time((i) => { const road = [...own.roads.values()][i * 5]; ground.own.shown.delete(road.id); ground.own.drawRoads(own); ground.own.drawLots(own); }, 20)}`, `${'painting it all, when a city is opened'.padEnd(38)} ${time(() => { ground.own.forget(); ground.own.drawRoads(own); ground.own.drawLots(own); }, 4)}`, `${'traffic after that'.padEnd(38)} ${time(() => { c.streets = new Set(c.streets); l.step(1 / 60); }, 10)}`);
  return out.join('\n');
});
console.log(r); await g.step(5); await g.shot('perf roads'); await g.close();
