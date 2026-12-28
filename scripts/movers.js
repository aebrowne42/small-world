// Shows everything that moves: cars, people on foot, dogs, and the traffic lights. Where they go is worked out in trips.js; this only draws it.
import * as THREE from 'three';
import { Script, scene } from 'spritez';
import { Herd } from './kit.js';
import { BAGS, DOGS, LEGS, SKIN, TOPS, makePeople, walking } from './people.js';
import { surface } from './surface.js';
import { HEADS, HEAD_HIGH, makeSignals } from './things.js';
import { CAR_COLORS, VAN_COLORS, makeVehicles } from './vehicles.js';
import { COLS } from './map.js';
import { BEYOND } from './roads.js';
import { addLand, patchOf, view } from './view.js';
import { HALF, LOT, METRE, luck, world } from './world.js';

const colors = (list) => list.map((c) => new THREE.Color(c)), one = (list, n) => list[Math.floor(n * list.length) % list.length];
const PAINT = colors(CAR_COLORS), VANS = colors(VAN_COLORS), SHIRTS = colors(TOPS), TROUSERS = colors(LEGS), SKINS = colors(SKIN), FUR = colors(DOGS), PAPER = colors(BAGS);
const REAR = colors(['#5a0f0c', '#ff2a1c']), LIGHT = { red: new THREE.Color('#ff2418'), yellow: new THREE.Color('#ffb01c'), green: new THREE.Color('#27f07c') };
const BLINKS = [new THREE.Color(0, 0, 0), new THREE.Color(1, 0, 0), new THREE.Color(0, 1, 0)];
/** Is it on the screen? */
const seen = ({ x, z }) => view.sees(patchOf(x * METRE, z * METRE)), SIZE = new THREE.Vector3(METRE, METRE, METRE);

export default class Movers extends Script {
  start() {
    world.movers = this;
    this.root = new THREE.Group(); scene.three.add(this.root);
    const hard = surface(), soft = walking(), herds = (shapes, material, most) => Object.fromEntries(Object.entries(shapes).map(([name, shape]) => [name, new Herd(this.root, shape, material, most)]));
    this.cars = herds(makeVehicles(), hard, 64); this.people = herds(makePeople(), soft, 48); this.signals = herds(makeSignals(), hard, 24);
    for (const h of Object.values(this.people)) h.soft = h.mesh.userData.noShade = true;      // the engine works out the shade in corners without moving limbs, so people are left out of that
    // The camera has to look for cars on the whole map, and on the highway beside it
    for (let x = -HALF[0]; x <= HALF[0]; x += 5) for (let z = -HALF[1]; z <= HALF[1]; z += 5) addLand(x, z);
    for (let x = -(COLS / 2 + BEYOND) * LOT * METRE; x < (COLS / 2 + BEYOND) * LOT * METRE; x += 5) for (const z of [-3, 3]) addLand(x, z);
    this.clock = 0; this.still = new Map();      // parked cars, and the spot where each is shown
  }
  onDestroy() { this.root.removeFromParent(); }

  lateUpdate(dt) {
    const { life, speed } = world.game; if (!life) return;
    if (speed) this.clock += dt;
    this.showCars(life); this.showPeople(life); this.showLights(life);
  }

  showCars({ traffic }) {
    const { cars, still } = this, blink = this.clock % 0.8 < 0.45, paint = (c) => one(c.kind === 'van' || c.kind === 'truck' ? VANS : PAINT, c.paint);
    // Parked cars only cost time when one comes or goes
    if (this.traffic !== traffic || this.parkings !== traffic.parkings) {
      this.traffic = traffic; this.parkings = traffic.parkings;
      for (const [c, spot] of still) if (!traffic.parked.has(c) || c.spot !== spot) { cars[c.kind].take(c); still.delete(c); }
      for (const c of traffic.parked) if (!still.has(c)) { still.set(c, c.spot); cars[c.kind].put(c, new THREE.Matrix4().makeRotationY(c.turn).scale(SIZE).setPosition(c.x * METRE, 0, c.z * METRE), [paint(c), REAR[0], BLINKS[0]]); }
    }
    for (const h of Object.values(cars)) h.begin();
    for (const c of traffic.cars) if (seen(c)) cars[c.kind].add(c.x, 0, c.z, c.turn, paint(c), REAR[c.brakes && !c.hold ? 1 : 0], BLINKS[blink ? c.blink ?? 0 : 0]);
    for (const h of Object.values(cars)) h.show();
  }

  /** The same person always looks the same. */
  dress({ who: { home, n, works } }) {
    const m = home.home?.members[n]; if (m) return { shape: m.hair === 6 ? 3 : m.clothes === 2 ? 2 : m.hair === 2 || m.hair === 3 ? 1 : 0, size: m.child ? 0.72 : 1, shirt: SHIRTS[m.top], trousers: TROUSERS[m.legs], skin: SKINS[m.skin], bag: PAPER[0], fur: FUR[0], dog: 1 };      // somebody that you have made yourself
    const me = home.i * 9 + n, old = !works && luck(me, 1) < 0.5;
    return { shape: old ? 4 + (luck(me, 2) < 0.5 ? 1 : 0) : Math.floor(luck(me, 2) * 4), size: 0.94 + luck(me, 3) * 0.12, shirt: one(SHIRTS, luck(me, 4)), trousers: one(TROUSERS, luck(me, 5)), skin: one(SKINS, luck(me, 6)), bag: one(PAPER, luck(me, 7)), fur: one(FUR, luck(home.i, 8)), dog: 0.8 + luck(home.i, 9) * 0.35 };
  }
  showPeople({ walkers }) {
    const { people } = this;
    for (const h of Object.values(people)) h.begin();
    for (const w of walkers.all) {
      if (!seen(w) || (w.who.home === world.game.life.playing && w.who.n < 60)) continue;      // the family that you play is drawn by homes.js
      const look = w.look ??= this.dress(w), step = w.steps * Math.PI * 2 / 1.5, bob = Math.abs(Math.cos(step)) * 0.03 * w.moving;
      people[look.shape].add(w.x, bob, w.z, w.turn, look.shirt, look.trousers, look.skin, step, w.moving, look.size);
      if (w.bag) people.bag.add(w.x, bob, w.z, w.turn, look.bag, null, null, step, w.moving * 0.6, look.size);
      if (w.dog) { const s = Math.sin(w.turn), c = Math.cos(w.turn); people.dog.add(w.x + s * 0.9 - c * 0.5, 0, w.z + c * 0.9 + s * 0.5, w.turn, look.fur, null, null, w.steps * Math.PI * 2 / 0.75, w.moving, look.dog); }
    }
    for (const h of Object.values(people)) h.show();
  }

  showLights({ traffic, roads }) {
    const { road, side, lens } = this.signals; for (const h of [road, side, lens]) h.begin();
    for (const cell of roads.crossings) {
      const now = traffic.lights.get(cell.id), pole = (herd, x, z, turn, who) => {
        herd.add(x, 0, z, turn);
        who.forEach(([far, phase]) => { const color = traffic.color(now, phase); lens.add(x + Math.sin(turn) * far, HEAD_HIGH + { red: 0.85, yellow: 0.38, green: -0.09 }[color], z + Math.cos(turn) * far, turn, LIGHT[color]); });
      };
      const [outer, inner, left] = HEADS.road, lanes = [[outer, 'road'], [inner, 'road'], [left, 'left']], one = [[HEADS.side[0], 'side']];
      pole(road, cell.x + 8.6, 13.5, Math.PI, lanes); pole(road, cell.x - 8.6, -13.5, 0, lanes);
      if (cell.links[0] !== undefined) pole(side, cell.x - 7.2, 14.4, Math.PI / 2, one);
      if (cell.links[2] !== undefined) pole(side, cell.x + 7.2, -14.4, -Math.PI / 2, one);
    }
    for (const h of [road, side, lens]) h.show();
  }
}
