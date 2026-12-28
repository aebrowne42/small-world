// Checks the rules without any pictures, and shows how fast a city grows: node test-rules.mjs
import { City } from '../../scripts/city.js'; import { COLS, HOMES, MAIN_ROW, NONE, ROWS, SHOPS, at, forStreet, xOf, zOf } from '../../scripts/map.js'; import { KINDS } from '../../scripts/shops.js';
const check = (ok, what) => { console.log(`${ok ? '  ok  ' : 'WRONG '} ${what}`); if (!ok) process.exitCode = 1; };
const dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const zone = (c, x0, z0, x1, z1, type) => c.setZone(c.lotsIn(x0, z0, x1, z1, type), type), days = (c, n) => { for (let i = 0; i < n * 10; i++) c.step(0.1); };
/** Whatever happens, these always have to be true. */
const sane = (c) => {
  const wrong = [], reached = new Set([at(0, MAIN_ROW)]), todo = [at(0, MAIN_ROW)];
  while (todo.length) { const i = todo.pop(); for (const [dx, dz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const x = xOf(i) + dx, z = zOf(i) + dz, n = at(x, z); if (x >= 0 && x < COLS && z >= 0 && z < ROWS && c.streets.has(n) && !reached.has(n)) { reached.add(n); todo.push(n); } } }
  if (reached.size !== c.streets.size) wrong.push('a street without a way out');
  for (const i of c.streets) if (!forStreet(xOf(i), zOf(i))) wrong.push('a street on a lot');
  for (const p of c.places.values()) {
    if (c.zone[p.i] !== p.type) wrong.push('a building in the wrong zone');
    const x = xOf(p.i), z = zOf(p.i); if (!c.streets.has(at(x, z % 3 === 1 ? z - 1 : z + 1))) wrong.push('a building without a street');
    if (p.type === HOMES && (p.work.length > p.people || p.people > 6 || p.work.some((w) => c.places.get(w)?.type !== SHOPS))) wrong.push('somebody works where there is no shop');
    if (p.type === SHOPS && c.staff(p.i) > KINDS[p.kind].jobs) wrong.push('too many workers');
  }
  return [...new Set(wrong)];
};

let c = new City({}, dice(1));
days(c, 30); check(!c.people && !c.places.size && /neighborhood/.test(c.wish.text), 'nothing happens before you zone, and the city says what to do');
check(zone(c, 22, 10, 27, 11, HOMES) === 12, '12 lots zoned'); check(zone(c, 20, 10, 22, 13, HOMES) === 4, 'streets and lots that are zoned already are left out');
days(c, 20); check(c.people > 5, `after 20 days ${c.people} people in ${c.homes.length} homes`);
days(c, 60); check(!zone(c, 0, 14, COLS, 16, HOMES), 'nobody can build on the highway'); check(!c.shops.length && /business/.test(c.wish.text), `they want shops: "${c.wish.text}"`);
zone(c, 15, 17, 20, 19, SHOPS); days(c, 30); check(c.shops.length && c.shops[0].kind === 'convenience' && c.working > 0, `${c.shops.length} shop(s), ${c.working} of ${c.people} people work there`);
const shop = c.shops[0], before = c.people; check(!zone(c, xOf(shop.i), zOf(shop.i), xOf(shop.i), zOf(shop.i), HOMES), 'zoning does not tear a building down');
zone(c, xOf(shop.i), zOf(shop.i), xOf(shop.i), zOf(shop.i), NONE); check(!c.places.has(shop.i) && c.people === before && !sane(c).length, 'clearing a shop: its workers stay at home, nobody is lost');
const home = c.homes.find((h) => h.people), all = c.people + c.waiting.reduce((a, b) => a + b, 0); zone(c, xOf(home.i), zOf(home.i), xOf(home.i), zOf(home.i), NONE); check(c.people + c.waiting.reduce((a, b) => a + b, 0) === all, 'clearing a home: the family waits for another one');
const d1 = dice(9), d2 = dice(9), saved = JSON.parse(JSON.stringify(c)), a = City.from(saved, {}, d1), b = City.from(JSON.parse(JSON.stringify(saved)), {}, d2); days(a, 50); days(b, 50); check(JSON.stringify(a) === JSON.stringify(b) && !City.from({ version: 0 }) && !City.from(null), 'saving and opening gives the same city');

const f = new City({}, dice(3)); zone(f, 0, 0, COLS, ROWS, HOMES); check(f.full && /filling up/.test(f.wish.text) && !sane(f).length, 'when the whole map is zoned, the city does not ask for more');

// Someone zones and clears at random for years: does anything ever break?
let wrong = []; for (let seed = 1; seed <= 25; seed++) { const r = dice(seed), k = new City({}, r); for (let n = 0; n < 60; n++) { const x = Math.floor(r() * COLS), z = Math.floor(r() * ROWS); zone(k, x, z, x + Math.floor(r() * 9) - 2, z + Math.floor(r() * 7) - 2, r() < 0.2 ? NONE : r() < 0.7 ? HOMES : SHOPS); days(k, 20); wrong.push(...sane(k)); } }
check(!wrong.length, `25 random cities stay in order ${[...new Set(wrong)].join(', ')}`);

console.log('\nHow a city grows when somebody zones a block whenever the city asks for it (one day is one second at normal speed):');
for (const seed of [1, 2]) { const k = new City({}, dice(seed)), blocks = []; for (let z = 0; z < 10; z++) for (let x = 0; x < 6; x++) blocks.push([x * 7 + 1, z * 3 + 1]); blocks.sort((p, q) => Math.hypot(p[0] - 18, (p[1] - 14) * 1.5) - Math.hypot(q[0] - 18, (q[1] - 14) * 1.5));
  const line = []; for (let d = 0; d <= 1500; d++) { const w = k.wish.type; if (w && blocks.length) { const [x, z] = blocks.shift(); zone(k, x, z, x + (w === 'shops' ? 2 : 5), z + 1, w === 'shops' ? SHOPS : HOMES); } days(k, 1); if ([30, 60, 120, 240, 360, 600, 900, 1200, 1500].includes(d)) line.push(`${d}s: ${k.people} people, ${k.homes.length} homes, ${k.shops.length} shops, ${k.working} work`); } console.log(line.join('\n')); console.log(Object.entries(k.shops.reduce((s, p) => ({ ...s, [p.kind]: (s[p.kind] ?? 0) + 1 }), {})).map((e) => e.join(' ')).join(', ')); }
