// How long does one picture take when the whole map is full? node perf.mjs   Below 16 ms means 60 pictures per second. Run it alone, or it measures the other programs too.
// node perf.mjs 2 tries a map that is twice as wide and twice as deep. perf-rules.mjs looks at the rules only.
import { game } from './play.mjs';
const size = Number(process.argv[2] ?? 1), g = await game({ width: 1920, height: 1080, size, before: `{ const P = WebGL2RenderingContext.prototype; window.__drawn = { calls: 0, sides: 0 }; for (const [name, count, copies] of [['drawElements', 1], ['drawArrays', 2], ['drawElementsInstanced', 1, 4], ['drawArraysInstanced', 2, 3]]) { const old = P[name]; P[name] = function (...a) { __drawn.calls++; __drawn.sides += a[count] / 3 * (copies ? a[copies] : 1); return old.apply(this, a); }; } window.__clock = performance.now.bind(performance); }` });
await g.run(async (size) => {
  const { world } = await import('/scripts/world.js'), { City } = await import('/scripts/city.js'), { COLS, ROWS, MAIN_ROW } = await import('/scripts/map.js'), c = world.game.city; window.w = world; window.__clock = () => Performance.prototype.now.call(performance);
  for (let x = 0; x < COLS - 1; x += 7) for (let z = 0; z < ROWS; z += 3) { const shops = (x / 7) % 3 === 1 && Math.abs(z - MAIN_ROW) < MAIN_ROW * 0.6; c.setZone(c.lotsIn(x, z, x + 6, z + 2, shops ? 2 : 1), shops ? 2 : 1); }
  const kinds = Object.keys(world.buildings.stores);
  c.zone.forEach((type, i) => { if (type && Math.random() > 0.02) c.places.set(i, type === 1 ? { i, type, look: Math.random(), built: 1, people: 1 + Math.floor(Math.random() * 5), work: [] } : { i, type, look: Math.random(), built: 1, kind: c.pick(kinds), name: 'Shop' }); }); c.built++; c.changed++;
  const shops = c.shops; let n = 0; for (const h of c.homes) if (Math.random() < 0.6) h.work.push(shops[n++ % shops.length].i);
  c.waiting = Array(12 * size * size).fill(2); c.events.length = 0; world.game.life = null; world.game.mostCars = 150; world.game.mostWalkers = 240;
  // Clocks on every script
  window.spent = {}; for (const [name, file] of [['Game', 'game'], ['Tools', 'tools'], ['Ground', 'ground'], ['Buildings', 'buildings'], ['Cars and people', 'movers'], ['Trees', 'trees'], ['Screen', 'hud'], ['Sound', 'sound'], ['Sun', 'sun'], ['Camera', 'camera']]) { const s = S.scene.find(name).getScript(file); for (const m of ['update', 'lateUpdate']) if (s[m]) { const old = s[m]; s[m] = function (dt) { const t = __clock(); old.call(this, dt); const all = spent[name] ??= []; all.now = (all.now ?? 0) + __clock() - t; }; } }
}, size);
await g.step(40);
console.log(await g.run(() => { const c = w.game.city, l = w.game.life; return `${c.people} people, ${c.homes.length} homes, ${c.shops.length} shops, ${l.traffic.cars.length} cars and ${l.walkers.all.length} people on the way, ${l.traffic.parked.size} parked cars`; }), `on a map ${size} x ${size}, start: ${g.took} ms`);
/** Draws 60 pictures and waits for the graphics card each time. */
const watch = () => g.run(() => { const gl = document.querySelector('canvas').getContext('webgl2'), dot = new Uint8Array(4), all = [], js = []; for (const n in spent) spent[n] = []; for (let i = 0; i < 60; i++) { const a = __clock(); Object.assign(__drawn, { calls: 0, sides: 0 }); __step(16.7); const b = __clock(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); all.push(__clock() - a); js.push(b - a); for (const n in spent) { spent[n].push(spent[n].now ?? 0); spent[n].now = 0; } } const s = (l, p) => l.slice().sort((x, y) => x - y)[Math.floor(l.length * p)]; return { all: [s(all, 0.5), s(all, 0.95)], js: s(js, 0.5), calls: __drawn.calls, sides: __drawn.sides, scripts: Object.entries(spent).map(([n, l]) => [n, l.reduce((a, b) => a + b, 0) / l.length, Math.max(...l)]).sort((a, b) => b[1] - a[1]) }; });
for (const [name, far, tilt = 0] of [['close', 12], ['normal', 34], ['whole map', 95], ['low', 34, -60], ['low, far', 95, -60]]) {
  await g.run(([far, tilt]) => { w.camera.look(0, 0, far, 28); w.camera.goal.tilt = w.camera.now.tilt = tilt; }, [far, tilt]); await g.step(10); const r = await watch();
  console.log(`${name.padEnd(10)} typical ${r.all[0].toFixed(1)} ms, one in twenty ${r.all[1].toFixed(1)} ms, main thread ${r.js.toFixed(1)} ms, ${r.calls} drawing calls, ${(r.sides / 1e6).toFixed(1)} million triangles`); await g.shot(`full ${name}`);
  if (name === 'normal') console.log(r.scripts.filter((x) => x[2] > 0.1).map(([n, a, b]) => `             ${n.padEnd(16)} mean ${a.toFixed(2)} ms, worst ${b.toFixed(1)} ms`).join('\n'));
}
// Whose triangles are they? Hides one kind after the other and counts again. (Shadows and the soft shade in corners draw everything once more, so each thing counts two or three times)
await g.run(() => { w.camera.look(0, 0, 34, 28); w.camera.goal.tilt = w.camera.now.tilt = 0; }); await g.step(5);
console.log(await g.run(() => {
  const count = () => { __drawn.sides = 0; __step(16.7); return __drawn.sides; }, all = count(), b = w.buildings.herds, m = w.movers, meshes = (list) => list.map((h) => h.mesh), kinds = { houses: meshes(Object.keys(b).filter((n) => n.startsWith('house')).map((n) => b[n])), shops: meshes(Object.keys(w.buildings.stores).map((n) => b[n])), 'lamps and building sites': meshes([b.lamp, b.site, b.frame]), trees: [S.scene.find('Trees').getScript('trees').root], cars: meshes(Object.values({ ...m.cars, ...Object.fromEntries(Object.entries(m.parked ?? {}).map(([n, h]) => [`p ${n}`, h])) })), people: meshes(Object.values(m.people)), 'traffic lights': meshes(Object.values(m.signals)) };
  return Object.entries(kinds).map(([name, list]) => { for (const o of list) o.layers.mask = 0, o.children.forEach((c) => (c.layers.mask = 0)); const less = all - count(); for (const o of list) o.layers.mask = 1, o.children.forEach((c) => (c.layers.mask = 1)); return `             ${name.padEnd(26)} ${(less / 1000).toFixed(0).padStart(6)} thousand triangles`; }).join('\n');
}));
await g.close();
