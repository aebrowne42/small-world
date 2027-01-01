// view.js leaves out what is off the screen. This compares pictures with and without that: they have to be the same. node test-view.mjs
// `noise` is how many pixels differ anyway. The control draws nothing at all, to prove that the comparison would notice.
import { game } from './play.mjs';
const g = await game({ width: 1280, height: 720 });
await g.run(async () => { const { world } = await import('/scripts/world.js'), { view } = await import('/scripts/view.js'), c = world.game.city, zone = (a, b, d, e, t) => c.setZone(c.lotsIn(a, b, d, e, t), t); window.w = world; const { Standing } = await import('/scripts/view.js'); const real = Standing.prototype.changed; let none = false; Standing.prototype.changed = function (f) { return real.call(this, none ? () => {} : f); }; window.v = view; const all = view.all; view.all = (on, nothing) => { none = !!nothing; all.call(view, on); }; let from = null; for (const [x, z] of [[0, -5], [0, -90], [90, -140], [200, -120]]) { const to = c.own.find(x, z); if (from) { const end = c.buildRoad(c.own.plan(from, to, true)); from = { node: end, x: end.x, z: end.z }; } else from = to; } zone(0, 0, 42, 13, 1); zone(0, 17, 42, 30, 1); zone(15, 17, 27, 20, 0); zone(15, 17, 27, 20, 2); for (let i = 0; i < 1200; i++) c.step(0.5); c.events.length = 0; world.game.life = null; });
await g.step(120); await g.run(() => { w.game.speed = 0; }); await g.step(5);
const places = [[0, 0, 9, 28], [-20, 8, 14, 100], [40, -20, 34, 200], [-55, 0, 25, 270], [58, 0, 20, 90], [0, 30, 60, 0], [0, 0, 95, 28], [-60, -43, 30, 45], [10, 4, 9, 330], [0, 0, 30, 28, -60], [0, 0, 95, 200, -60], [10, 4, 9, 120, -60], [0, 0, 60, 45, 60]];      // x, z, how far away, turned, tilted
let bad = 0;
for (const p of places) {
  const r = await g.run((p) => {
    const gl = document.querySelector('canvas').getContext('webgl2'), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, shot = () => { for (let i = 0; i < 3; i++) __step(0.001); const a = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
    const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) n++; return n; };
    w.camera.look(p[0], p[1], p[2], p[3]); w.camera.goal.tilt = w.camera.now.tilt = p[4] ?? 0; for (let i = 0; i < 40; i++) __step(16); const a = shot(), again = shot();
    // now everything is on the screen, as far as the scripts know
    const look = v.look, sees = v.sees; v.all?.(1); v.stamp++; const b = shot(); v.all?.(0); v.from = null; v.stamp++; shot();
    const n0 = w.buildings.herds; const drawn = Object.values(n0).reduce((n, h) => n + h.count, 0); v.all(1); v.stamp++; __step(0.001); const everything = Object.values(n0).reduce((n, h) => n + h.count, 0); v.from = null; v.stamp++; __step(0.001); v.all(0, 1); v.stamp++; const c = shot(); v.all(0); v.from = null; v.stamp++; shot(); return [diff(a, again), diff(a, b), `buildings and lamps drawn ${drawn} of ${everything}, control with nothing drawn: ${diff(a, c)} different`];
  }, p);
  if (r[1] > r[0] + 30) bad++; console.log(p.join(' ').padEnd(16), `noise ${r[0]}, different ${r[1]}`, r[2]);
}
console.log(bad ? `WRONG ${bad} places differ` : 'all the same'); await g.close();
