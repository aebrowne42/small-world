// Shows everything that is built: houses, shops, building sites and street lamps. Cars and people are in movers.js. It looks at the rules (city.js) and never changes them.
import * as THREE from 'three';
import { Script, scene } from 'spritez';
import { BLOCK_DEEP, BLOCK_WIDE, HOMES, MAIN_ROW, at, xOf, zOf } from './map.js';
import { DOORS, ROOFS, makeHouses } from './houses.js';
import { Herd } from './kit.js';
import { makeStores } from './stores.js';
import { surface } from './surface.js';
import { makeThings } from './things.js';
import { right } from './lines.js';
import { REACH } from './ownroads.js';
import { METRE, luck, placeOf, world } from './world.js';

const spot = new THREE.Vector3(), turned = new THREE.Quaternion(), size = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const one = (list, n) => list[Math.floor(n * list.length)];

export default class Buildings extends Script {
  static props = { risingTime: 0.9 };     // seconds until a finished building stands there

  start() {
    world.buildings = this;
    const material = surface(), root = new THREE.Group(), herd = (shape, most) => new Herd(root, shape, material, most);
    scene.three.add(root);
    this.root = root;
    this.houses = makeHouses(); this.stores = makeStores();
    this.herds = { ...Object.fromEntries(Object.entries(makeThings()).map(([name, shape]) => [name, herd(shape, 128)])) };
    this.houses.forEach((h, n) => { this.herds[`house ${n}`] = herd(h.shape, 64); });
    for (const [name, s] of Object.entries(this.stores)) this.herds[name] = herd(s.shape, 32);
    this.rising = new Map();         // buildings that have just been finished, and since when
    this.placed = new Map(); this.lamps = new Map(); this.sites = [];      // what is shown already, and what is being built
    this.shown = null;
  }
  onDestroy() { this.root.removeFromParent(); }

  /** The house that somebody has picked for this lot. */
  houseOf(place) { return Math.floor(place.look * this.houses.length) % this.houses.length; }
  modelOf(place) { return place.home ? place.home.plan.model : place.type === HOMES ? this.houses[this.houseOf(place)] : this.stores[place.kind]; }
  /** Where a spot of a lot is in the world. x and z are metres from its middle, and +z is the street. */
  onLot(i, x = 0, z = 0) { const l = world.game.city.lot(i), c = Math.cos(l.turn), s = Math.sin(l.turn); return [(l.x + x * c + z * s) * METRE, (l.z - x * s + z * c) * METRE]; }
  /** Puts a building onto its lot. */
  stand(i, high = 1) { const { x, z, turn } = world.game.city.lot(i); return this.matrix(x * METRE, z * METRE, turn, high); }
  matrix(x, z, turn, high = 1, y = 0) { return new THREE.Matrix4().compose(spot.set(x, y, z), turned.setFromAxisAngle(UP, turn), size.set(METRE, METRE * Math.max(0.001, high), METRE)); }

  lateUpdate(dt) {
    const { city, news, opened } = world.game, { herds } = this, stamp = `${opened} ${city.built}`;
    for (const e of news) if (e.type === 'built') { this.rising.set(e.i, 0); this.puff(e.i); }
    for (const [i, t] of this.rising) if (t + dt >= this.risingTime) { this.rising.delete(i); this.shown = null; } else this.rising.set(i, t + dt);
    if (stamp !== this.shown) { this.shown = stamp; this.arrange(city); }
    for (const h of Object.values(herds)) h.begin();
    // Only what grows right now is worked out in every picture
    for (const p of this.sites) { herds.site.place(this.stand(p.i)); herds.frame.place(this.stand(p.i, Math.min(1, p.built * 1.15))); }
    for (const [i, t] of this.rising) { const p = city.places.get(i); if (p?.built >= 1) herds[this.nameOf(p)].place(this.stand(i, 1 - (1 - t / this.risingTime) ** 3), this.paintsOf(p)); }
    for (const h of Object.values(herds)) h.show();
  }
  nameOf(p) { return p.type === HOMES ? `house ${this.houseOf(p)}` : p.kind; }
  paintsOf(p) { return p.type === HOMES ? [this.modelOf(p).walls, ROOFS, DOORS].map((list, n) => new THREE.Color(one(list, luck(p.look, n + 1)))) : null; }

  /** Compares what is shown with what there is. Only the differences cost time, however big the city is. */
  arrange(city) {
    const { herds, placed, lamps } = this;
    for (const [i, p] of placed) if (city.places.get(i) !== p) { herds[this.nameOf(p)].take(i); placed.delete(i); }
    this.sites = [];
    for (const p of city.places.values()) {
      if (p.home) continue;      // see homes.js
      if (p.built < 1) this.sites.push(p);
      else if (!placed.has(p.i) && !this.rising.has(p.i)) { herds[this.nameOf(p)].put(p.i, this.stand(p.i), this.paintsOf(p)); placed.set(p.i, p); }
    }
    // Lamps along the streets, on a side where somebody lives
    for (const i of lamps.keys()) if (typeof i === 'number' && !city.streets.has(i)) { herds.lamp.take(i); lamps.delete(i); }
    for (const i of city.streets) {
      const c = xOf(i), r = zOf(i), across = r % BLOCK_DEEP === 0, down = c % BLOCK_WIDE === 0;
      if ((across && down) || Math.abs(r - MAIN_ROW) < 2 || (across ? c : r) % 2) continue;
      const zoned = (s) => city.zone[across ? at(c, r + s) : at(c + s, r)], n = zoned(1) ? 1 : zoned(-1) ? -1 : 0;
      if ((lamps.get(i) ?? 0) === n) continue;
      const [x, z] = placeOf(i), m = 4.95 * METRE; lamps.set(i, n);
      if (n) herds.lamp.put(i, across ? this.matrix(x + 6.9 * METRE, z + n * m, n > 0 ? Math.PI : 0) : this.matrix(x + n * m, z, n > 0 ? -Math.PI / 2 : Math.PI / 2)); else herds.lamp.take(i);
    }
    // And along your own roads: one for every 28 metres, between two lots
    const wanted = new Map();
    for (const l of city.own.lots.values()) { const s = l.s + 6.9, { line } = city.own.roads.get(l.road), key = `${l.road}/${Math.floor(l.s / 28)}`; if (s > REACH + 1 && s < line.length - REACH - 1 && !(wanted.get(key)?.side >= l.side)) wanted.set(key, { s, side: l.side, line }); }
    for (const [key, was] of lamps) if (typeof key === 'string' && wanted.get(key)?.s !== was.s) { herds.lamp.take(key); lamps.delete(key); }
    for (const [key, w] of wanted) { if (lamps.has(key)) continue; const [x, z] = w.line.at(w.s), [rx, rz] = right(w.line.dir(w.s)).map((n) => n * w.side); lamps.set(key, w); herds.lamp.put(key, this.matrix((x + rx * 4.95) * METRE, (z + rz * 4.95) * METRE, Math.atan2(-rx, -rz))); }
  }

  /** Dust when a building is finished. */
  puff(i) {
    const dust = this.dust ??= scene.find('Dust');
    if (!dust) return;
    for (let n = 0; n < 4; n++) { const [x, z] = this.onLot(i, n % 2 ? 4.5 : -4.5, n < 2 ? 2.5 : -4.5); dust.position.set(x, 0.1, z); dust.node.updateMatrixWorld(true); dust.burst(5); }
  }
}
