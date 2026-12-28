// Shows the homes of your own families: walls, roofs, furniture, doors, and the people while you play them. The rules are in plan.js and family.js.
import * as THREE from 'three';
import { Script, scene, time } from 'spritez';
import { DOORS, ITEMS, OPENINGS, SLAB, TRIMS } from './catalog.js';
import { makeFurniture, makeLeaves } from './furniture.js';
import { Herd } from './kit.js';
import { HALF, Plan } from './plan.js';
import { STAIRS, buildShell } from './shell.js';
import { HANDS, Sim, randomMember } from './sim.js';
import { clock, surface } from './surface.js';
import { METRE, world } from './world.js';

const spot = new THREE.Vector3(), turned = new THREE.Quaternion(), size = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), QUARTER = Math.PI / 2, inks = new Map();
const ink = (color) => inks.get(color) ?? inks.set(color, new THREE.Color(color)).get(color);
export const colorsOf = (id, look) => { const c = ITEMS[id].colors[look % ITEMS[id].colors.length]; return [0, 1, 2].map((n) => ink(c[n] ?? c[0])); };

export default class Homes extends Script {
  start() {
    world.homes = this; this.root = new THREE.Group(); scene.three.add(this.root); this.material = surface();
    this.shapes = makeFurniture(); this.herds = {}; this.leaves = Object.fromEntries(Object.entries(makeLeaves()).map(([id, shape]) => [id, new Herd(this.root, shape, this.material, 4)]));
    this.shells = new Map(); this.sims = []; this.swing = new Map();
    // Somebody stands under the ground while the game starts, so that the graphics card knows people already when you go into a home for the first time
    this.first = new Sim(randomMember()); for (const t of Object.values(this.first.things)) t.visible = true; this.first.object.position.y = -20; this.first.object.scale.setScalar(METRE); this.root.add(this.first.object);
    // A ring on the floor for the person that you play
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.37, 40).rotateX(-QUARTER), new THREE.MeshBasicMaterial({ color: '#f4f1e6', transparent: true, opacity: 0.85, depthWrite: false })); this.ring.scale.setScalar(METRE); this.ring.raycast = () => {}; this.ring.position.y = -5; this.ring.renderOrder = 2; this.root.add(this.ring);
  }
  onDestroy() { this.root.removeFromParent(); }
  /** All furniture of one kind is drawn in one go. Kinds that nobody has yet cost nothing. */
  herd(name) { return this.herds[name] ??= new Herd(this.root, this.shapes[name], this.material, 8); }

  /** From metres on a lot to a place in the world. `big` and `tall` make it larger. */
  matrix(l, x, y, z, turn, big = 1, tall = big) { const c = Math.cos(l.turn), s = Math.sin(l.turn); return new THREE.Matrix4().compose(spot.set((l.x + x * c + z * s) * METRE, y * METRE, (l.z - x * s + z * c) * METRE), turned.setFromAxisAngle(UP, l.turn + turn), size.set(big * METRE, tall * METRE, big * METRE)); }
  /** The same for a piece of furniture on the floor `s` of a house. Columns and stairs are as high as their room. */
  spotOf(l, s, t, more = 0) { const o = ITEMS[t.id], big = t.big ?? 1, tall = o.column ? s.high / 2.7 : o.stairs ? (s.high + SLAB) / STAIRS : big; return this.matrix(l, t.x, (o.ceil ? s.base : s.heightAt(t.x, t.z)) + s.lift(t) + more, t.z, t.turn * QUARTER, big, tall); }

  lateUpdate(dt) {
    if (this.first && time.now > 1) { this.first.dispose(); this.first = null; } clock.value = time.now % 1000;
    const { city } = world.game, { home } = world, active = home?.place ?? null, view = active ? home.view : null;
    for (const [i, s] of this.shells) if (city.places.get(i) !== s.place) this.forget(i, s);
    for (const place of city.families) this.show(place, place === active ? view : null, city);
    const all = [...Object.values(this.herds), ...Object.values(this.leaves), ...[...this.shells.values()].map((s) => s.herd)]; for (const h of all) h.begin();
    if (active) this.doors(active, view, city.lot(active.i), dt); for (const h of all) h.show(); this.people(home?.family ?? null, dt);
  }
  drop(herd) { herd.mesh.removeFromParent(); herd.shape.dispose(); herd.mesh.geometry.dispose(); herd.mesh.dispose(); }
  forget(i, s) { this.drop(s.herd); for (const [key, name] of s.things) this.herds[name].take(key); this.shells.delete(i); }

  /** Only makes a house again when something about it has changed. `view` says how you look into the home that you build or play in. */
  show(place, view, city) {
    const { plan } = place.home, l = city.lot(place.i), key = `${plan.stamp} ${view?.key ?? 'city'}`; let s = this.shells.get(place.i);
    if (s?.key !== key || s.place !== place || s.plan !== plan) {
      const things = s?.things ?? new Map(), before = s?.herd; s = { place, plan, key, things, herd: new Herd(this.root, buildShell(plan, view ? { cut: view.cut, top: view.top, level: view.level } : {}), this.material, 1) }; s.herd.put(0, this.matrix(l, 0, 0, 0, 0)); this.shells.set(place.i, s); if (before) this.drop(before);
    }
    // Furniture inside can only be seen in the home where you are
    const { family } = world.home, on = view && family ? family.running() : [], now = `${key} ${on} ${view?.hidden ?? ''}`; if (s.shown === now) return; s.shown = now; for (const [id, name] of s.things) this.herds[name].take(id); s.things.clear();
    for (const [f, t] of plan.everything()) {
      const o = ITEMS[t.id]; if (o.tree || (view?.hidden && (t.n === view.hidden || t.on === view.hidden)) || (!view && f.roomAt(t.x, t.z)) || (view && !view.top && (f.level > view.level || (f.level === view.level && ((o.ceil && view.low) || (o.wall && this.lowBehind(f, t, view))))))) continue;
      const id = `${place.i}/${t.n}`, name = on.includes(t.n) && this.shapes[`${t.id} on`] ? `${t.id} on` : t.id; this.herd(name).put(id, this.spotOf(l, f, t), colorsOf(t.id, t.look)); s.things.set(id, name);
    }
  }
  /** A picture on a wall that is cut would float in the air. */
  lowBehind(f, t, view) { return f.back(t).some((e) => f.get(e) && view.cut(e)); }

  /** Doors swing open when somebody comes. */
  doors(place, view, l, dt) {
    if (view.top) return; const { plan } = place.home, s = plan.storeys[view.level], { family } = world.home, all = family?.agents.filter((a) => !a.away && a.level === s.level) ?? [], paints = [ink(DOORS[plan.door].color), ink(TRIMS[plan.trim].color)];
    for (const e of s.walls()) {
      const o = OPENINGS[e.what]; if (!o?.door || o.arch || (!o.low && view.cut(e))) continue; const h = e.k === 'h', x = e.x - HALF + (h ? 0.5 : 0), z = e.z - HALF + (h ? 0 : 0.5), key = `${s.level}${e.k}${e.x}/${e.z}`, near = all.some((a) => Math.hypot(a.x - x, a.z - z) < (o.garage ? 1.9 : 1)), was = this.swing.get(key) ?? 0, open = was + ((near ? 1 : 0) - was) * Math.min(1, dt * 7); this.swing.set(key, open);
      const y = Math.max(...Plan.beside(e).map(([a, b]) => s.heightAt(a + 0.5 - HALF, b + 0.5 - HALF))); this.leaves[o.gate ? 'gate' : o.garage ? 'garage' : o.glass ? 'glass' : o.panes ? 'front' : 'door'].place(this.matrix(l, x - (h ? 0.45 : 0), y - 0.02 + (o.garage ? open * 2.05 : 0), z - (h ? 0 : 0.45), (h ? 0 : -QUARTER) + (o.garage ? 0 : open * 1.5)), paints);
    }
  }

  /** The people of the family that you play: at home, and also on the street. */
  people(family, dt) {
    if (this.family !== family) { for (const s of this.sims) s.dispose(); this.family = family; this.sims = (family?.agents ?? []).map((a) => { const s = new Sim(a.member); this.root.add(s.object); return s; }); }
    this.ring.position.y = -5; if (!family) return; const { home, game } = world, l = game.city.lot(home.place.i), { view } = home, slow = game.speed ? dt * (game.speed > 1 ? game.fast : 1) : 0;
    family.agents.forEach((a, n) => {
      const sim = this.sims[n], { object } = sim; if (a.change) { a.change = false; a.member.top = (a.member.top + 1 + Math.floor(Math.random() * 10)) % 12; a.member.legs = Math.floor(Math.random() * 6); a.member.clothes = Math.floor(Math.random() * (a.member.child ? 2 : 3)); sim.change(a.member); game.keep(); }
      if (a.away) { const w = game.life.find(home.place, n); object.visible = !!w?.points; sim.y = undefined; if (!object.visible) return; object.position.set(w.x * METRE, 0, w.z * METRE); object.rotation.y = w.turn; object.scale.setScalar(METRE); sim.pose('walk', slow, { steps: w.steps * Math.PI * 2 / 1.45, moving: w.moving }); if (n === home.living.who) { this.ring.position.copy(object.position); this.ring.position.y = 0.02; } return; }
      // Over the step at a door they go softly, not with a jump
      const want = family.heightOf(a), y = sim.y === undefined || Math.abs(want - sim.y) > 1.2 ? want : sim.y + (want - sim.y) * (1 - Math.exp(-14 * dt)); sim.y = y; object.visible = view.top || a.level <= view.level; this.matrix(l, a.x, y, a.z, a.turn).decompose(object.position, object.quaternion, object.scale);
      const pose = a.hold === 'plate' && a.pose === 'walk' ? 'carry' : a.pose === 'stand' && a.moving > 0.05 ? 'walk' : a.pose; sim.pose(pose, slow, { high: a.high > 0 ? a.high : 0, steps: a.steps, moving: a.moving, hold: HANDS[a.pose] ?? (a.hold && ['walk', 'eat', 'read'].includes(a.pose) ? a.hold : null) });
      if (n === home.living.who && object.visible) { this.ring.position.copy(object.position); this.ring.position.y = (y + 0.03) * METRE; }
    });
  }
}
