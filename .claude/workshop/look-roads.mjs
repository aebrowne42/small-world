// Pictures of a town along roads that were built by hand: node look-roads.mjs [far] [x] [z] [turn] [days]
import { game } from './play.mjs';
const g = await game(), [far, x = 0, z = 0, turn = 28, days = 200] = process.argv.slice(2).map(Number);
await g.run(async (days) => {
  const { world } = await import('/scripts/world.js'), c = world.game.city; window.w = world;
  const road = (points, curved) => { let from = null; for (const [x, z] of points) { const to = c.own.find(x, z); if (from) { const end = c.buildRoad(c.own.plan(from, to, curved)); if (!end) return; from = { node: end, x: end.x, z: end.z }; } else from = to; } };
  road([[0, -5], [0, -90], [90, -140], [200, -120], [230, -40]], true); road([[0, -60], [-80, -60], [-120, -150], [-230, -150]], false); road([[0, 5], [0, 80], [-60, 130], [-150, 130], [-196, 60], [-196, 10]], true); road([[0, 50], [90, 50], [90, 140]], false);
  const zone = (a, b, d, e, t) => c.setZone(c.lotsIn(a, b, d, e, t), t); zone(16, 9, 26, 14, 2); zone(19, 16, 24, 20, 2); zone(0, 0, 42, 13, 1); zone(0, 17, 42, 30, 1);
  for (let i = 0; i < days * 5; i++) c.step(0.2); c.events.length = 0; world.game.life = null;
}, days);
await g.step(90);
for (const [f, a, b, t] of far ? [[far, x, z, turn]] : [[34, 0, -14, 28], [12, 2, -12, 28], [14, 12, -26, 0], [9, 0, -11, 50], [80, 0, 0, 28]]) { await g.run((v) => w.camera.look(v[1], v[2], v[0], v[3]), [f, a, b, t]); await g.step(20); await g.shot(`road ${f}${far ? ` ${a} ${b}` : ''}`); }
await g.close();
