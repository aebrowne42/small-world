// Takes pictures of a city that has grown for a while: node look.mjs [days] [far] [x] [z] [turn]
import { game } from './play.mjs';
const g = await game(), [days = 200, far, x = 0, z = 0, turn = 28] = process.argv.slice(2).map(Number);
await g.run(async (days) => {
  const { world } = await import('/scripts/world.js'), c = world.game.city, zone = (a, b, d, e, t) => c.setZone(c.lotsIn(a, b, d, e, t), t);
  zone(8, 10, 34, 13, 1); zone(22, 17, 27, 23, 1); zone(29, 17, 34, 20, 1); zone(15, 17, 20, 20, 2); zone(22, 13, 27, 14, 2);
  for (let i = 0; i < days * 5; i++) c.step(0.2);
  c.events.length = 0; world.game.life = null;      // everybody sets out again
}, days);
await g.step(90);
for (const [f, a, b, t] of far ? [[far, x, z, turn]] : [[34, 0, 0, 28], [14, 0, 0.5, 28], [9, 4, -5.5, 20], [80, 0, 0, 28]]) { await g.run(async (v) => { const { world } = await import('/scripts/world.js'); world.camera.look(v[1], v[2], v[0], v[3]); }, [f, a, b, t]); await g.step(20); await g.shot(`look ${f}`); }
console.log(await g.run(async () => { const { world } = await import('/scripts/world.js'), c = world.game.city, l = world.game.life; return `${c.people} people, ${c.homes.length} homes, ${c.shops.length} shops, ${l.traffic.cars.length} cars and ${l.walkers.all.length} people on the way`; }), `start took ${g.took} ms`);
await g.close();
