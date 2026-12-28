// Plays the game with a real mouse and keyboard and checks that everything works: node test-play.mjs
// It has six parts that run at the same time. node test-play.mjs zones    runs only one of them.
import { spawn } from 'node:child_process';
const NAMES = ['zones', 'growing', 'moving', 'saving', 'traffic', 'roads'], [part] = process.argv.slice(2);
if (!part) {
  const all = await Promise.all(NAMES.map((name) => new Promise((done) => { let out = ''; const p = spawn(process.execPath, [import.meta.filename, name]); for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d; }); p.on('close', (code) => { console.log(`${name}\n${out.trimEnd()}`); done(code); }); })));
  process.exit(all.some(Boolean) ? 1 : 0);
}
const { check, game } = await import('./play.mjs'), g = await game({ width: 1280, height: 720 }), { page } = g;
const ask = (code) => g.run(`(async () => { const { world } = await import('/scripts/world.js'); const { city } = world.game; return (${code}); })()`);
/** Where a square of the map is on the screen. */
const spot = (x, z) => ask(`(await import('/__spritez/index.js')).scene.onScreen([(${x} - 21) * 2.8, 0, (${z} - 15) * 2.8])`), spotOf = (i) => spot(i % 43, Math.floor(i / 43));
const drag = async (a, b, button = 'left') => { await page.mouse.move(a.x, a.y); await g.step(2); await page.mouse.down({ button }); await g.step(2); await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2); await g.step(2); await page.mouse.move(b.x, b.y); await g.step(2); };
const up = async (button = 'left') => { await page.mouse.up({ button }); await g.step(3); }, text = (sel) => page.textContent(sel), key = async (k) => { await page.keyboard.down(k); await g.step(2); await page.keyboard.up(k); await g.step(2); };
/** Lets the game run for some seconds, ten pictures in each. */
const seconds = (n) => g.step(n * 10, 100), zone = (a, b, c, d, type) => ask(`city.setZone(city.lotsIn(${a}, ${b}, ${c}, ${d}, ${type}), ${type})`);

if (part === 'zones') {
  check(/Pick Neighborhood/.test(await text('.help')), 'a new city tells you how to begin'); await g.shot('1 start');
  await page.click('[data-tool=homes]'); await g.step(3); check(await ask('world.tools.tool') === 'homes', 'the button takes the tool');
  await drag(await spot(15, 17), await spot(20, 19)); check(await text('[data-n=help]') === '12 lots', `while dragging: ${await text('[data-n=help]')}`); await g.step(20); await g.shot('2 drag');
  await page.keyboard.press('Escape'); await g.step(2); await up(); check(await ask('city.zone.some((z) => z)') === false, 'Escape while dragging changes nothing');
  await drag(await spot(15, 17), await spot(20, 19)); await up(); check(await ask('city.free(1).length') === 12, 'letting go zones 12 lots');
  await key('2'); await drag(await spot(24, 13), await spot(22, 11)); await up(); check(await ask('city.free(2).length') === 6, 'key 2, dragged backwards: 6 lots of business');
  await key('2'); check(await ask('world.tools.tool') === null, 'the same key puts the tool away'); await g.step(30); await g.shot('3 zoned');
}
if (part === 'growing') {
  await zone(15, 17, 20, 19, 1); await zone(22, 11, 24, 13, 2);
  await seconds(10); check(await ask('city.homes.length') >= 4, `after 10 seconds ${await ask('city.homes.length')} homes, ${await ask('city.people')} people`); await g.shot('4 building');
  await page.click('[data-speed="2"]'); await seconds(15); check(await ask('city.shops.length') > 0 && await ask('city.working') > 0, `fast for 15 seconds: ${await page.innerText('.stats')}`.replace(/\s+/g, ' ')); await g.shot('5 grown');
  const n = await ask('[...city.places.values()].find((p) => p.type === 1 && p.people).i'), s = await ask('[...city.places.values()].find((p) => p.type === 2 && p.built >= 1).i');
  for (const i of [n, s]) { const at = await spotOf(i); await page.mouse.move(at.x, at.y); await g.step(3); check(await page.isVisible('.tip'), `the window at the mouse says: ${(await page.innerText('.tip')).replace(/\s+/g, ' ')}`); } await g.shot('6 tip');
  await key('3'); const at = await spotOf(s), people = await ask('city.people'); await drag(at, at); await g.step(20); await g.shot('7 clear'); await up(); check(await ask(`!city.places.has(${s}) && city.zone[${s}] === 0`) && await ask('city.people') >= people, 'Clear takes a shop away');
}
if (part === 'moving') {
  await page.mouse.move(640, 300); await key(' '); const day = await ask('city.day'); await g.step(60); check(await ask('city.day') === day, 'the space bar stops the time'); await key(' '); await g.step(30); check(await ask('city.day') > day, 'and lets it go on');
  const goal = () => ask('({ ...world.camera.goal })'), a = await goal(); await drag({ x: 600, y: 300 }, { x: 700, y: 360 }, 'right'); await up('right'); const b = await goal(); check(b.x !== a.x && b.z !== a.z, 'the right button moves the map');
  await drag({ x: 600, y: 300 }, { x: 700, y: 360 }); await up(); const c = await goal(); check(c.x !== b.x && !await ask('city.zone.some((z) => z)'), 'and so does the left one without a tool');
  await page.mouse.wheel(0, -100); await g.step(2); await page.keyboard.down('d'); await g.step(20); await page.keyboard.up('d'); await page.keyboard.down('e'); await g.step(20); await page.keyboard.up('e'); const d = await goal(); check(d.far < c.far && d.turn > c.turn && d.x > c.x, 'wheel, D and E zoom, move and turn');
  await page.keyboard.down('d'); await g.step(600); await page.keyboard.up('d'); check(Math.abs((await goal()).x) <= 60.3, 'the camera cannot leave the map');
}
if (part === 'saving') {
  await zone(15, 17, 20, 19, 1); await zone(22, 11, 24, 13, 2); await page.click('[data-speed="2"]'); await seconds(20); const zones = await ask('city.zone.join("")'), many = await ask('city.people');
  await g.begin(); await g.step(5); check(many > 5 && await ask('city.zone.join("")') === zones && await ask('city.people') >= many - 8, `after closing and opening the city is still there, with ${await ask('city.people')} people`); await g.step(20); await g.shot('8 opened again');
  await page.click('[data-do=fresh]'); await g.step(3); check(await ask('city.people') > 0 && /Erase/.test(await text('[data-do=fresh]')), 'a new city asks first'); await g.shot('9 sure'); await page.click('[data-do=fresh]'); await g.step(3); check(await ask('city.people') === 0 && !await ask('city.zone.some((z) => z)'), 'and then begins from nothing');
  await page.click('[data-do=sound]'); await g.step(2); check(await ask('world.sound.quiet'), 'sound can be switched off');
}
if (part === 'roads') {
  /** A place in metres on the screen. */
  const on = (x, z) => ask(`(await import('/__spritez/index.js')).scene.onScreen([${x} * 0.2, 0, ${z} * 0.2])`), move = async (x, z) => { const p = await on(x, z); await page.mouse.move(p.x, p.y); await g.step(3); }, click = async (x, z) => { await move(x, z); await page.mouse.down(); await g.step(2); await page.mouse.up(); await g.step(2); }, many = () => ask('city.own.roads.size');
  await ask('(world.camera.look(6, -14, 58, 0), 1)'); await g.step(5);
  check(!await page.isVisible('.shape'), 'the switch for curves only shows up with the road tool'); await page.click('[data-tool=road]'); await g.step(3); check(await ask('world.tools.tool') === 'road' && await page.isVisible('.shape') && /Click where the road begins/.test(await text('.help')), 'the button takes the road tool, and it says what to do');
  await click(4, -6); check(await many() === 0 && await ask('world.tools.from.high') === 21, 'the first click snaps to the crossing of the highway'); await move(2, -80); check(/^\d+ m\. Click to build/.test(await text('[data-n=help]')), `then it says: ${await text('[data-n=help]')}`); await g.step(10); await g.shot('roads 1 straight');
  await click(2, -80); check(await many() === 1, 'the second click builds a straight road'); await key('c'); check(await ask('world.tools.curved') && /Curved/.test(await page.textContent('.shape .on')), 'C switches to curved');
  await move(80, -140); await g.step(10); await g.shot('roads 2 curved'); await click(80, -140); check(await many() === 2 && await ask('[...city.own.roads.values()].at(-1).line.length') > 105, `and the next piece is a curve, ${Math.round(await ask('[...city.own.roads.values()].at(-1).line.length'))} m long`);
  await move(40, -120); check(await text('[data-n=help]') === 'This bend is too sharp', `where it is not possible it says why: ${await text('[data-n=help]')}`); await g.step(10); await g.shot('roads 3 refused'); await click(40, -120); check(await many() === 2 && await ask('!!world.tools.from'), 'and a click there builds nothing');
  const goal = await ask('world.camera.goal.x'); await drag({ x: 700, y: 300 }, { x: 760, y: 320 }, 'right'); await up('right'); check(await ask('!!world.tools.from') && await ask('world.camera.goal.x') !== goal, 'the right button still moves the map, and the road goes on'); await ask('(world.camera.look(6, -14, 58, 0), 1)'); await g.step(3);
  await page.click('[data-curved=""]'); await g.step(3); check(!await ask('world.tools.curved') && await ask('!!world.tools.from'), 'the button switches back to straight'); await click(170, -140); check(await many() === 3, 'straight on'); await move(190, -100); await page.mouse.down({ button: 'right' }); await g.step(2); await page.mouse.up({ button: 'right' }); await g.step(3); check(!await ask('world.tools.from'), 'a short right-click ends the road');
  await click(0, -50); await click(-90, -50); check(await many() === 5, 'a new road from the middle of the first one makes a junction'); await key('Escape'); await key('Escape'); check(await ask('world.tools.tool') === null, 'Escape ends the road, and once more puts the tool away');
  await key('1'); const a = await on(150, -25), b = await on(-62, -128); await drag(a, b); await g.step(20); await g.shot('roads 4 zone'); await up(); check(await ask('city.own.lots.size') > 25, `dragging a neighborhood over it zones ${await ask('city.own.lots.size')} lots beside the roads and ${await ask('city.free(1).filter((i) => i < 100000).length')} others`); await key('Escape');
  await ask('(Array.from({ length: 200 }, () => city.step(0.5)), city.events.length = 0, world.game.life = null, 1)'); await g.step(60); const home = await ask('[...city.places.values()].find((p) => p.i >= 100000 && p.people)?.i'); check(home, `${await ask('city.homes.filter((h) => h.i >= 100000).length')} homes stand beside them after 100 days`);
  const l = await ask(`(({ x, z }) => ({ x, z }))(city.lot(${home}))`); await move(l.x, l.z); check(/ome of/.test(await page.innerText('.tip')), `the window at the mouse says: ${(await page.innerText('.tip')).replace(/\s+/g, ' ')}`); await g.step(20); await g.shot('roads 5 town');
  const roads = await many(); await g.begin(); await g.step(5); check(await many() === roads && await ask(`city.places.has(${home})`), 'after closing and opening the roads and homes are still there'); await ask('(world.camera.look(6, -14, 58, 0), 1)'); await g.step(3);
  const before = await ask('[city.people, city.waiting.length]'); await key('3'); await move(-60, -50); await g.step(10); await g.shot('roads 6 clear'); await click(-60, -50); check(await many() === roads - 1, 'Clear and a click on a road takes it away'); check(await ask('city.waiting.length') >= before[1], 'and families without a home wait for a new one');
  const c = await on(-20, -200), d = await on(200, -22); await drag(c, d); await up(); check(await many() === 0, `a rectangle over all of them clears the rest (${await many()} left)`); await g.step(20); await g.shot('roads 7 empty');
}
if (part === 'traffic') {
  check(await ask('world.game.life.traffic.cars.length') > 10, `the highway is busy from the beginning: ${await ask('world.game.life.traffic.cars.length')} cars and trucks`);
  await ask(`(city.setZone(city.lotsIn(15, 10, 27, 13, 1), 1), city.setZone(city.lotsIn(15, 17, 20, 19, 2), 2), Array.from({ length: 400 }, () => city.step(0.5)), city.events.length = 0, world.game.life = null, 1)`); await g.step(30);
  check(await ask('world.game.life.walkers.all.length') > 5 && await ask('world.game.life.outside') > 10, `${await ask('city.people')} people live here, ${await ask('world.game.life.outside')} are on the way somewhere`);
  // Follows somebody on foot and somebody in a car, and reads what the window at the mouse says
  for (const [who, list] of [['foot', 'world.game.life.walkers.all.filter((w) => w.moving > 0.9 && w.who.n < 60)'], ['car', "world.game.life.traffic.cars.filter((c) => c.who && !c.hold)"], ['through', "world.game.life.traffic.cars.filter((c) => c.goal === 'out' && Math.abs(c.x) < 200)"]]) {
    const at = await ask(`((m) => { window.watched = m; world.camera.look(m.x * 0.2, m.z * 0.2, 9, 30); return 1; })(${list}[0])`); await g.step(2); await key(' ');
    const p = await ask(`(await import('/__spritez/index.js')).scene.onScreen([watched.x * 0.2, 0.16, watched.z * 0.2])`); await page.mouse.move(p.x, p.y); await g.step(3);
    check(at && await page.isVisible('.tip') && await page.innerText('.tip b') === await ask('watched.why.title'), `${who}: ${(await page.innerText('.tip')).replace(/\s+/g, ' ')}`); await g.step(10); await g.shot(`traffic ${who}`);
    const a = await ask('[watched.x, watched.z]'); await g.step(30); const b = await ask('[watched.x, watched.z]'); await key(' '); await g.step(60); const c = await ask('[watched.x, watched.z]');
    check(a[0] === b[0] && a[1] === b[1], `${who}: a pause stops everybody`); if (who !== 'car') check(c[0] !== b[0] || c[1] !== b[1], `${who}: and then they go on`);
  }
}
check(!await g.close(), 'no errors');
