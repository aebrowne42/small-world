// Checks the roads that you build yourself, without pictures: node test-roads.mjs   With `draw` it also makes a drawing of an example (roads.svg in the folder for pictures).
import fs from 'node:fs'; import { registerHooks } from 'node:module'; import os from 'node:os'; import path from 'node:path';
registerHooks({ resolve: (name, context, next) => (name === 'three' ? { url: 'file:///C:/spritez/node_modules/three/build/three.module.js', shortCircuit: true } : next(name, context)) });
const { OwnGround } = await import('../../scripts/ownground.js');
import { City } from '../../scripts/city.js'; import { COLS, HOMES, MAIN_ROW, NONE, ROWS, SHOPS, at, forStreet, xOf, zOf } from '../../scripts/map.js'; import { tightest } from '../../scripts/lines.js'; import { OWN_LOTS, spots } from '../../scripts/ownroads.js'; import { LOT, middleOf } from '../../scripts/world.js';
const check = (ok, what) => { console.log(`${ok ? '  ok  ' : 'WRONG '} ${what}`); if (!ok) process.exitCode = 1; };
const dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const zone = (c, x0, z0, x1, z1, type) => c.setZone(c.lotsIn(x0, z0, x1, z1, type), type), days = (c, n) => { for (let i = 0; i < n * 2; i++) c.step(0.5); };
/** Clicks from point to point, like a player. Gives what was said: null for every piece that could be built. */
export function click(c, points, curved) { let from = null; const said = []; for (const [x, z] of points) { const to = c.own.find(x, z); if (!from) { from = to; continue; } const plan = c.own.plan(from, to, curved); said.push(plan.why); if (plan.why) break; const end = c.buildRoad(plan); from = { node: end, x: end.x, z: end.z }; } return said; }
/** Whatever happens, these always have to be true. */
function sane(c) {
  const wrong = [], { own } = c, lots = [...own.lots.values()];
  for (const r of own.roads.values()) {
    if (tightest(r.line) < 9) wrong.push(`a bend that is too tight (${tightest(r.line).toFixed(1)})`);
    for (const [end, [id, side]] of [r.a, r.b].entries()) { const n = own.nodes.get(id); if (!n) { wrong.push('a road without a node'); continue; } const [x, z] = r.line.at(end ? r.line.length : 0), d = r.line.dir(end ? r.line.length - 2 : 2), o = own.out(n, side), s = end ? -1 : 1; if (Math.hypot(x - n.x, z - n.z) > 0.6) wrong.push(`a road that does not reach its node (${Math.hypot(x - n.x, z - n.z).toFixed(1)})`); if (d[0] * o[0] * s + d[1] * o[1] * s < 0.9) wrong.push(`a road that leaves its node in the wrong direction (${(d[0] * o[0] * s + d[1] * o[1] * s).toFixed(2)})`); if (own.arms.get(id)[side]?.road !== r) wrong.push('two roads on the same side'); }
    if (r.line.length < 19) wrong.push(`a road that is too short (${r.line.length.toFixed(0)})`);
  }
  for (const n of own.nodes.values()) { if (n.square >= 0 && !c.streets.has(n.square)) wrong.push('a road ends at a street that is not there'); own.arms.get(n.id).forEach((arm, k) => { if (arm && n.square >= 0) { const x = xOf(n.square) + [0, 1, 0, -1][k], z = zOf(n.square) + [-1, 0, 1, 0][k]; if (c.streets.has(at(x, z))) wrong.push('a street and a road on the same side'); } }); }
  for (const l of lots) { const r = own.roads.get(l.road); if (!r) { wrong.push('a lot without a road'); continue; } const n = r.line.near(l.x, l.z); if (Math.abs(n.s - l.s) > 3 || Math.abs(n.away - LOT) > 1.6) wrong.push(`a lot is not beside its road (${(n.s - l.s).toFixed(1)}, ${n.away.toFixed(1)})`); for (const [x, z] of spots(l, 6, 4)) { const i = at(Math.floor(x / LOT + COLS / 2), Math.floor(z / LOT + ROWS / 2)); if (c.streets.has(i)) wrong.push('a lot on a street'); if (c.zone[i] !== NONE) wrong.push('a lot on top of another one'); for (const o of own.roads.values()) if (o.line.near(x, z).away < 4.5) wrong.push('a lot on a road'); } }
  for (const p of c.places.values()) { if (c.zoneOf(p.i) !== p.type) wrong.push('a building in the wrong zone'); if (p.i < OWN_LOTS && !c.streets.has(at(xOf(p.i), zOf(p.i) + (zOf(p.i) % 3 === 1 ? -1 : 1)))) wrong.push('a building without a street'); for (const w of p.work ?? []) if (c.places.get(w)?.type !== SHOPS) wrong.push('somebody works where there is no shop'); }
  for (const i of c.streets) if (!forStreet(xOf(i), zOf(i))) wrong.push('a street on a lot');
  // Can everybody get to the highway?
  const seen = new Set([at(0, MAIN_ROW)]), todo = [...seen], groups = own.groups(); while (todo.length) { const i = todo.pop(), next = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([dx, dz]) => [xOf(i) + dx, zOf(i) + dz]).filter(([x, z]) => x >= 0 && z >= 0 && x < COLS && z < ROWS).map(([x, z]) => at(x, z)); for (const g of groups) if (g.squares.includes(i)) next.push(...g.squares); for (const n of next) if (c.streets.has(n) && !seen.has(n)) { seen.add(n); todo.push(n); } }
  if (seen.size !== c.streets.size) wrong.push('a street without a way out');
  return [...new Set(wrong)];
}
/** Only the part around a change is painted again. Is that the same as painting everything? Gives how many dots of the pictures are different. */
function painted(ground, c) {
  ground.drawRoads(c.own); ground.drawLots(c.own); const all = new OwnGround(); all.drawRoads(c.own); all.drawLots(c.own); let bad = 0;
  for (let i = 0; i < all.roads.length; i += 4) if (all.roads[i] !== ground.roads[i]) bad++;
  const back = (g) => { const at = new Map([...g.slots].map(([id, slot]) => [slot, id])); return (i) => [0, 2].map((k) => at.get(g.lots[i + k] + g.lots[i + k + 1] * 256) ?? 0).sort().join(); }, a = back(all), b = back(ground); let lots = 0;
  for (let i = 0; i < all.lots.length; i += 4) if ((all.lots[i] || all.lots[i + 1] || ground.lots[i] || ground.lots[i + 1] || ground.lots[i + 2] || ground.lots[i + 3]) && a(i) !== b(i)) lots++;
  return [bad, lots];
}
const NORTH = MAIN_ROW - 1, SOUTH = MAIN_ROW + 1, row = (r) => (r - MAIN_ROW) * LOT, col = (n) => (n - (COLS - 1) / 2) * LOT;

if (process.argv[2] !== 'draw') {
  let c = new City({}, dice(1)); const X = col(21);
  check(click(c, [[X + 3, -5], [X, -100], [X + 90, -100]], false).join() === ',', 'from the highway up, and then around a corner'); check(!sane(c).length && c.own.offers.size > 10, `there is room for ${c.own.offers.size} lots beside it ${sane(c)}`);
  check(zone(c, 15, 7, 27, 13, HOMES) > 10 && !sane(c).length, `${c.own.lots.size} lots beside the road and ${c.zone.filter(Boolean).length} at streets of the city ${sane(c)}`);
  days(c, 60); check(c.homes.some((h) => h.i >= OWN_LOTS) && c.people > 10, `${c.homes.filter((h) => h.i >= OWN_LOTS).length} homes at the road after 60 days, ${c.people} people`);
  const home = c.homes.find((h) => h.i >= OWN_LOTS), l = c.lot(home.i), r = c.own.roads.get(l.road), [x, z] = r.line.at(l.s); let said = c.own.plan(c.own.find(l.x + (l.x - x) * 4, l.z + (l.z - z) * 4), { x, z }, false); check(said.why, `no road through a house: "${said.why}"`);
  const copy = City.from(JSON.parse(JSON.stringify(c)), {}, dice(5)), again = City.from(JSON.parse(JSON.stringify(copy)), {}, dice(5)); days(copy, 30); days(again, 30); check(JSON.stringify(copy) === JSON.stringify(again) && copy.own.roads.size === c.own.roads.size && !sane(copy).length, 'saving and opening keeps the roads');
  const people = c.people + c.waiting.reduce((a, b) => a + b, 0); c.setZone([], NONE, [...c.own.roads.keys()]); check(!c.own.roads.size && !c.own.lots.size && !c.own.nodes.size && c.people + c.waiting.reduce((a, b) => a + b, 0) === people && !sane(c).length, `clearing the roads: families wait for new homes ${sane(c)}`);
  c = new City({}, dice(2)); zone(c, 15, 10, 27, 13, HOMES); said = click(c, [[col(18), row(9)], [col(14), row(4)], [col(6), row(5)]], true); check(!said.some(Boolean), `a curved road from a street of the city ${said}`); check(!sane(c).length, `everything in order ${sane(c)}`);
  c = new City({}, dice(3)); click(c, [[-200, -150], [-60, -150]], false); check(!c.own.offers.size, 'no lots beside a road that leads nowhere'); check(!click(c, [[-60, -150], [X, -20]], true)[0] && c.own.offers.size, 'until it is connected');
  check(!click(c, [[-130, -200], [-130, -100]], false)[0] && c.own.roads.size === 5, `a road across another one makes a junction (${c.own.roads.size} pieces)`); said = click(c, [[120, -150], [150, 120]], false); check(!said[0] && !sane(c).length && [NORTH, SOUTH].every((r) => c.own.squares.some((i) => zOf(i) === r)), `and one across the highway uses its crossing ${said} ${sane(c)}`);
  { const old = new City({}, dice(8)); zone(old, 8, 10, 27, 13, HOMES); zone(old, 15, 17, 20, 20, SHOPS); days(old, 150); const { own, ...rest } = JSON.parse(JSON.stringify(old)), opened = City.from({ ...rest, version: 2 }, {}, dice(9)); check(opened && opened.people === old.people && opened.places.size === old.places.size && [...old.streets].every((i) => opened.streets.has(i)) && opened.streets.size === old.streets.size, `a city that was saved before there were roads of your own still opens (${opened?.people} people)`); }
  // Somebody clicks around at random for years: does anything ever break?
  const wrong = [], why = {}; let built = 0, tried = 0, most = 0, pictures = 0; const traces = [0, 0];
  for (let seed = 1; seed <= 24; seed++) {
    const q = dice(seed * 31), k = new City({}, q), ground = seed <= 6 ? new OwnGround() : null;
    for (let n = 0; n < 50; n++) {
      const luck = q(), px = () => (q() - 0.5) * (COLS - 2) * LOT, pz = () => (q() - 0.5) * (ROWS - 2) * LOT;
      if (luck < 0.55) { const list = [[px(), pz()]]; for (let m = 0; m < 1 + q() * 3; m++) { const a = q() * 6.28, f = 30 + q() * 110; list.push([Math.max(-290, Math.min(290, list.at(-1)[0] + Math.cos(a) * f)), Math.max(-205, Math.min(205, list.at(-1)[1] + Math.sin(a) * f))]); } const t0 = performance.now(), said = click(k, list, q() < 0.5); most = Math.max(most, performance.now() - t0); tried += said.length; built += said.filter((s) => !s).length; for (const s of said) if (s) why[s] = (why[s] ?? 0) + 1; }
      else if (luck < 0.9) { const x = Math.floor(q() * COLS), z = Math.floor(q() * ROWS); zone(k, x, z, x + Math.floor(q() * 9) - 2, z + Math.floor(q() * 7) - 2, q() < 0.7 ? HOMES : SHOPS); }
      else { const x = Math.floor(q() * COLS), z = Math.floor(q() * ROWS), x1 = x + Math.floor(q() * 9), z1 = z + Math.floor(q() * 7); k.setZone(k.lotsIn(x, z, x1, z1, NONE), NONE, k.own.inside((x - COLS / 2) * LOT, (z - ROWS / 2) * LOT, (x1 + 1 - COLS / 2) * LOT, (z1 + 1 - ROWS / 2) * LOT)); }
      if (ground) { if (n % 7 === 6) { painted(ground, k).forEach((m, i) => { traces[i] += m; }); pictures++; } else { ground.drawRoads(k.own); ground.drawLots(k.own); } }
      days(k, 8); const bad = sane(k); if (bad.length) { wrong.push(...bad.map((b) => `${b} [city ${seed}, step ${n}]`)); break; }
    }
  }
  check(!traces[0] && !traces[1], `painting only what has changed leaves no traces (${pictures} pictures compared, ${traces[0]} dots of roads and ${traces[1]} of lots differ)`);
  check(!wrong.length, `24 random cities stay in order ${wrong.slice(0, 12).join('\n        ')}`); console.log(`       ${built} of ${tried} random pieces could be built. The others: ${Object.entries(why).sort((a, b) => b[1] - a[1]).map(([w, n]) => `${w} ${n}`).join(', ')}. The slowest click took ${most.toFixed(0)} ms`);
} else {
  const c = new City({}, dice(1)), X = col(21); zone(c, 1, 17, 13, 20, HOMES);
  console.log(click(c, [[X, -5], [X, -90], [X + 90, -140], [X + 200, -120], [X + 230, -40]], true), click(c, [[X, -60], [X - 80, -60], [X - 120, -150], [X - 230, -150]], false), click(c, [[X - 60, -200], [X - 60, -30]], false), click(c, [[X + 100, -200], [X + 150, 120]], false), click(c, [[col(4), row(18)], [col(4) + 60, 110], [col(16), 150]], true));
  zone(c, 14, 0, 40, 13, HOMES); zone(c, 28, 17, 40, 28, SHOPS);
  const s = [], poly = (p, color, wide) => s.push(`<polyline points="${p.map((q) => q.map((n) => n.toFixed(1)).join()).join(' ')}" fill="none" stroke="${color}" stroke-width="${wide}" stroke-linecap="round"/>`);
  c.zone.forEach((t, i) => { const [x, z] = middleOf(i); if (t) s.push(`<rect x="${x - 7}" y="${z - 7}" width="14" height="14" fill="${t === 1 ? '#e8c46a' : '#6ab0e8'}" stroke="#fff" stroke-width=".4"/>`); }); for (const i of c.streets) { const [x, z] = middleOf(i); s.push(`<rect x="${x - 7}" y="${z - 7}" width="14" height="14" fill="#999"/>`); }
  for (const r of c.own.roads.values()) { poly(r.line.points, '#bbb', 13.4); } for (const r of c.own.roads.values()) poly(r.line.points, '#444', 9);
  for (const [list, o] of [[c.own.lots, 1], [c.own.offers, 0.35]]) for (const l of list.values()) s.push(`<g opacity="${o}" transform="translate(${l.x} ${l.z}) rotate(${-l.turn * 180 / Math.PI})"><rect x="-7" y="-7" width="14" height="14" fill="${l.zone === 2 ? '#3d8fd0' : '#d99a20'}" stroke="#fff" stroke-width=".4"/><rect x="-3" y="4" width="6" height="3" fill="#800"/></g>`);
  for (const n of c.own.nodes.values()) s.push(`<circle cx="${n.x}" cy="${n.z}" r="1.5" fill="red"/>`);
  const file = path.join(process.env.SHOTS ?? path.join(os.tmpdir(), 'small-world'), 'roads.svg'); fs.writeFileSync(file, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-305 -220 610 440" width="1500" height="1082" style="background:#7a9a55">${s.join('')}</svg>`); console.log(file, sane(c));
}
