// Your own families: choosing a lot, building the home (build.js), playing the family (live.js), and going back to the city.
import * as THREE from 'three';
import { Script, input, save, scene } from 'spritez';
import { Builder } from './build.js';
import { ITEMS, OPENINGS } from './catalog.js';
import { colorsOf } from './homes.js';
import { Herd } from './kit.js';
import { Living } from './live.js';
import { Marks } from './marks.js';
import { HALF, Plan, boxOf, cell } from './plan.js';
import { LOW } from './shell.js';
import { METRE, world } from './world.js';

const caster = new THREE.Raycaster(), VIEWS = ['roof', 'up', 'cut', 'down'];

export default class Home extends Script {
  static props = {
    familyDay: 60,         // how many seconds a day in the city takes while you play a family. The city goes on, only slower
    ownWill: 6,            // after about so many seconds with nothing to do, people think of something themselves. 0: never
    closest: 2.2, farthest: 17,        // how near and how far the camera can go at home
  };
  start() { world.home = this; this.mode = 'city'; this.place = null; this.level = 0; this.family = null; this.asking = null; this.walls = save.get('walls', 'cut'); this.ghost = null; this.ghosts = {}; this.root = new THREE.Group(); scene.three.add(this.root); this.marks = new Marks(this.root); this.builder = new Builder(this); this.living = new Living(this); }
  onDestroy() { this.root.removeFromParent(); }
  get inCity() { return this.mode === 'city'; }

  // ---- from the city into a home and back ----
  /** Somebody clicked on a lot with the tool "Family home". */
  choose(i) { const { city } = world.game, place = city.places.get(i); if (place?.home) { this.enter(place, 'live'); return; } const why = city.whyNot(i); if (why) { world.sound?.play('no'); return; } this.asking = { lot: i }; world.sound?.play('pick'); }
  /** The family moves in: { name, members }. */
  found(family, house) { const { game } = world, place = game.city.settle(this.asking.lot, family, house ? Plan.from(house) : new Plan()); this.asking = null; if (!place) { world.sound?.play('no'); return; } world.tools.tool = null; game.keep(); this.enter(place, 'build'); }
  /** Other names, other hair, other people. */
  update_(family) { const { city } = world.game; city.change(this.place, family); city.tell('home', this.place.i); this.asking = null; world.game.keep(); }
  enter(place, mode) {
    const { camera, game, tools } = world, l = game.city.lot(place.i), fresh = this.place !== place; if (this.mode === 'live') this.living.end(); if (this.mode === 'build') this.finish();
    if (this.inCity) this.before = { ...camera.goal }; if (fresh) this.level = 0; tools.tool = null; tools.from = null; this.place = place; this.mode = mode; this.asking = null; if (!game.speed) game.speed = 1;
    if (fresh || mode === 'build') {      // flies there
      const turn = fresh ? l.turn * 180 / Math.PI + 32 + Math.round((camera.goal.turn - l.turn * 180 / Math.PI - 32) / 360) * 360 : camera.goal.turn; camera.fly = 1.6;
      Object.assign(camera.goal, { x: l.x * METRE, z: l.z * METRE, far: mode === 'build' ? 6.9 : 5.6, turn }); if (fresh) camera.goal.tilt = 0;
    }
    if (mode === 'build') this.builder.begin(); else this.living.begin(place); camera.home = this; world.sound?.play('pick');
  }
  /** What was built becomes real for the city: the car, the way to the door, the trees. */
  finish() { const { city } = world.game; this.builder.put(null); city.tell('home', this.place.i); world.game.keep(); }
  leave() { if (this.inCity) return; const { camera } = world; if (this.mode === 'live') this.living.end(); else this.finish(); this.mode = 'city'; this.place = null; this.asking = null; this.marks.hide(); camera.home = null; camera.fly = 1.4; camera.goal.far = Math.max(22, this.before?.far ?? 30); camera.goal.tilt = this.before?.tilt ?? 0; world.game.speed ||= 1; world.game.keep(); }
  moveOut() { const { i } = this.place; this.leave(); world.game.city.moveOut(i); world.game.keep(); world.sound?.play('undo'); }

  // ---- how you look into the house ----
  /** How the walls are shown. For choosing a roof or outside walls it is the whole house, until you pick another view. */
  get shows() { return this.whole && this.mode === 'build' ? 'roof' : this.walls; }
  setWalls(walls) { this.walls = walls; this.whole = false; save.set('walls', walls); world.sound?.play('pick'); }
  /** The floor of the house that you look at. While you play, only those that are there. */
  get storey() { return this.place.home.plan.storeys[this.level]; }
  get highest() { return this.mode === 'build' ? 2 : Math.max(0, ...this.place.home.plan.storeys.filter((s) => !s.empty).map((s) => s.level)); }
  setLevel(n) { const to = Math.max(0, Math.min(this.highest, n)); if (to === this.level) return; this.level = to; this.builder.from = null; if (this.mode === 'live') this.living.follow = false; world.sound?.play('pick'); }
  /** Which walls are cut: those that would hide a room behind them. That depends on where the camera is. */
  get view() {
    const { level, shows: walls } = this, turn = world.camera.now.turn * Math.PI / 180 - world.game.city.lot(this.place.i).turn, sx = Math.sin(turn) > 0 ? 1 : -1, sz = Math.cos(turn) > 0 ? 1 : -1, hidden = this.builder.moving ?? '', key = `${this.mode} ${walls} ${level} ${walls === 'cut' ? `${sx} ${sz}` : ''}`, s = this.storey;
    if (this.kept?.key === key && this.kept.hidden === hidden && this.kept.of === s) return this.kept;
    const cut = walls === 'down' ? () => true : walls === 'cut' ? (e) => (e.k === 'h' ? s.room(e.x, sz > 0 ? e.z - 1 : e.z) : s.room(sx > 0 ? e.x - 1 : e.x, e.z)) > 0 : () => false;
    return (this.kept = { key, of: s, top: walls === 'roof', low: walls === 'down', cut, hidden, level });
  }

  // ---- the mouse ----
  onMap() { const { mouse } = input; return document.elementFromPoint(mouse.x, mouse.y)?.tagName === 'CANVAS'; }
  /** The line from your eye through the mouse, in metres on the lot: { o, d }. */
  ray() {
    const { mouse } = input, { lens } = world.camera, l = world.game.city.lot(this.place.i), c = Math.cos(l.turn), s = Math.sin(l.turn), box = document.elementFromPoint(mouse.x, mouse.y).getBoundingClientRect(); lens.updateWorldMatrix(true, false);
    caster.setFromCamera(new THREE.Vector2((mouse.x - box.left) / box.width * 2 - 1, 1 - (mouse.y - box.top) / box.height * 2), lens); const { origin: o, direction: d } = caster.ray, turn = (x, z) => [x * c - z * s, x * s + z * c], [ox, oz] = turn(o.x / METRE - l.x, o.z / METRE - l.z), [dx, dz] = turn(d.x, d.z);
    return { o: [ox, o.y / METRE, oz], d: [dx, d.y, dz] };
  }
  at({ o, d }, y) { const t = (y - o[1]) / d[1]; return t > 0 && t < 400 ? [o[0] + d[0] * t, o[2] + d[2] * t] : null; }
  /** Where the line meets the floor that you look at. */
  floorAt(ray) { const s = this.storey, p = this.at(ray, s.base + 0.05); return s.level || !s.base || (p && s.roomAt(...p)) ? p : this.at(ray, 0.03); }
  /** The first floor on the way down, also through the hole of the stairs: { floor, level }. */
  ground(ray) { for (let n = this.level; n > 0; n--) { const s = this.place.home.plan.storeys[n], p = this.at(ray, s.base + 0.05); if (p && s.hasFloor(cell(p[0]), cell(p[1]))) return { floor: p, level: n }; } const s = this.place.home.plan, p = this.at(ray, s.base + 0.05), floor = p && (!s.base || s.roomAt(...p)) ? p : this.at(ray, 0.03); return floor && { floor, level: 0 }; }
  /** How far away a box is that the line goes through, or null. */
  through({ o, d }, low, high) { let a = 0, b = 1e4; for (let k = 0; k < 3; k++) { if (Math.abs(d[k]) < 1e-9) { if (o[k] < low[k] || o[k] > high[k]) return null; continue; } const p = (low[k] - o[k]) / d[k], q = (high[k] - o[k]) / d[k]; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } return a <= b ? a : null; }
  /** The same for a thing, however it is turned. */
  touches({ o, d }, s, t) {
    const i = ITEMS[t.id], big = t.big ?? 1, b = boxOf(t), x = o[0] - t.x, z = o[2] - t.z, r = { o: [x * b.c - z * b.s, o[1], x * b.s + z * b.c], d: [d[0] * b.c - d[2] * b.s, d[1], d[0] * b.s + d[2] * b.c] }, y = i.ceil ? s.base + s.high - i.high * big : s.heightAt(t.x, t.z) + s.lift(t) + (i.wall ? i.low : 0), tall = i.stairs ? s.high + 1 : i.wall ? i.high - i.low : i.high * big;
    return this.through(r, [-b.w, y, i.wall ? -b.d : -b.d], [b.w, y + Math.max(tall, 0.05), i.wall ? 0 : b.d]);
  }
  /** The first thing under the mouse: { thing, s }, { agent }, { edge, side, at } or { floor, level }. */
  hit(ray, things = true, agents = []) {
    const { view, storey: s } = this, { homes } = world, floor = this.floorAt(ray), Y = s.base; let best = floor ? { floor, level: s.level } : null, least = floor ? Math.hypot(floor[0] - ray.o[0], ray.o[1] - Y, floor[1] - ray.o[2]) - 0.02 : Infinity; const take = (t, what) => { if (t !== null && t < least) { least = t; best = what(t); } };
    if (things) for (const f of s.level ? [s, s.below] : [s]) for (const t of f.things) { const o = ITEMS[t.id]; if ((view.hidden && (t.n === view.hidden || t.on === view.hidden)) || (f !== s && !o.stairs) || (!view.top && f === s && ((o.ceil && view.low) || (o.wall && homes?.lowBehind(s, t, view))))) continue; take(this.touches(ray, f, t), () => ({ thing: t, s: f })); }
    for (const a of agents) if (!a.away && a.level === s.level) { const y = this.family.heightOf(a), flat = a.pose === 'lie', sn = Math.sin(a.turn), c = Math.cos(a.turn), far = flat ? 0.86 : 0, x = a.x - sn * far, z = a.z - c * far, r = flat ? 0.8 : 0.28; const t = this.through(ray, [x - r, y, z - r], [x + r, y + (flat ? 0.9 : a.high ? 1.35 : 1.75), z + r]); if (t !== null) take(t - 0.6, () => ({ agent: a })); }      // people win against the chair they sit on
    for (const e of s.walls()) { const low = OPENINGS[e.what]?.low, h = low ?? (view.cut(e) ? LOW : s.high), x = e.x - HALF, z = e.z - HALF, a = e.k === 'h', y = low && !s.level && Plan.beside(e).every((c) => !s.room(...c)) ? 0 : Y; take(this.through(ray, a ? [x, y, z - 0.08] : [x - 0.08, y, z], a ? [x + 1, y + h, z + 0.08] : [x + 0.08, y + h, z + 1]), (t) => { const p = [ray.o[0] + ray.d[0] * t, ray.o[2] + ray.d[2] * t], near = a ? (ray.o[2] > z ? 1 : -1) : ray.o[0] > x ? 1 : -1; return { edge: e, near, side: a ? [e.x, near > 0 ? e.z : e.z - 1] : [near > 0 ? e.x : e.x - 1, e.z], at: a ? [p[0], z + near * 0.2] : [x + near * 0.2, p[1]] }; }); }
    return best;
  }

  update(dt) {
    if (this.opened !== world.game.opened) { this.opened = world.game.opened; if (!this.inCity) { this.living.end(); this.mode = 'city'; this.place = null; world.camera.home = null; this.marks.hide(); } this.asking = null; }      // a new city
    const { mouse } = input; if (input.pressed('mouse-right')) this.right = [mouse.x, mouse.y]; this.rightClick = input.released('mouse-right') && this.right && Math.hypot(mouse.x - this.right[0], mouse.y - this.right[1]) < 6;
    if (this.asking && input.pressed('escape')) this.asking = null; if (this.inCity) return;
    this.level = Math.min(this.level, this.highest); const s = this.storey; world.camera.goal.y = s.base * METRE; this.marks.place(world.game.city.lot(this.place.i), this.mode === 'build', (x, z) => s.heightAt(x, z), s.level ? s.base + 0.045 : 0.045); if (this.asking) return;
    if (input.pressed('m')) { this.leave(); return; } if (input.pressed('b') && this.mode === 'live') { this.enter(this.place, 'build'); return; } if (input.pressed('l') && this.mode === 'build') { this.enter(this.place, 'live'); return; }
    if (input.pressed('pageup')) this.setLevel(this.level + 1); if (input.pressed('pagedown')) this.setLevel(this.level - 1); if (input.pressed('v')) this.setWalls(VIEWS[(VIEWS.indexOf(this.shows) + 1) % VIEWS.length]);
    if (this.mode === 'build') this.builder.update(dt); else this.living.update(dt);
  }
  /** The furniture in your hand: one piece, or all of a ready-made room. */
  lateUpdate() {
    const { ghost, ghosts } = this, { homes } = world; for (const h of Object.values(ghosts)) h.begin();
    if (ghost && homes && !this.inCity) { const l = world.game.city.lot(this.place.i); for (const t of ghost) { if (!ghosts[t.id]) { ghosts[t.id] = new Herd(this.root, homes.shapes[t.id], homes.material, 1); ghosts[t.id].begin(); } ghosts[t.id].place(homes.spotOf(l, this.storey, t, 0.04), colorsOf(t.id, t.look ?? 0)); } }
    for (const h of Object.values(ghosts)) h.show();
  }
}
