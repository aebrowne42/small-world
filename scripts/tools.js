// The mouse and the keys: draws zones, builds roads, clears them, and says what is under the mouse.
import { Script, input, save, scene } from 'spritez';
import { COLS, HOMES, NONE, ROWS, SHOPS, at } from './map.js';
import { LOT, METRE, squareAt, world } from './world.js';

const TYPES = { homes: HOMES, shops: SHOPS, clear: NONE }, KEYS = { 1: 'homes', 2: 'shops', 3: 'clear', 4: 'road', 5: 'family' };

export default class Tools extends Script {
  start() { world.tools = this; this.tool = null; this.from = null; this.hover = null; this.mover = null; this.dragging = this.turning = false; this.curved = save.get('curved', false); }

  /** Takes a tool in your hand. The same one again puts it away. */
  take(tool) { this.tool = this.tool === tool ? null : tool; this.from = null; world.sound?.play('pick'); }
  /** Straight or curved roads? */
  bend(curved) { this.curved = curved; save.set('curved', curved); world.sound?.play('pick'); }

  /** Is the map moved or turned with the mouse? The middle button turns it, and so does the right one together with Shift, for a mouse without a middle button. */
  grab(left) { const right = input.held('mouse-right'); this.turning = input.held('mouse-middle') || right && input.held('shift'); this.dragging = !this.turning && (right || left); }

  update() {
    const { city, opened } = world.game, { mouse } = input, on = document.elementFromPoint(mouse.x, mouse.y)?.tagName === 'CANVAS', p = scene.mouseOn(0);
    if (input.pressed('space') && !world.home?.asking) world.game.speed = world.game.speed ? 0 : 1;
    if (world.home?.asking || world.home?.inCity === false) {      // you are with a family: see home.js
      this.grab(false); if (world.home.asking) this.dragging = this.turning = false; this.hover = this.mover = this.lots = this.plan = null; this.opened = opened; if (world.home.asking?.lot >= 0) world.ground?.mark('family', [world.home.asking.lot]); else this.nothing(); return;
    }
    for (const [key, tool] of Object.entries(KEYS)) if (input.pressed(key)) this.take(tool);
    if (input.pressed('c') && this.tool === 'road') this.bend(!this.curved);
    if (input.pressed('escape')) { if (this.from) this.from = null; else this.tool = null; }
    if (this.opened !== opened) { this.opened = opened; this.from = null; }      // a new city
    // The right button moves the map, and so does the left one while there is no tool in your hand
    this.grab(!this.tool && input.held('mouse'));
    if (input.pressed('mouse-right')) { this.right = [mouse.x, mouse.y]; if (this.tool !== 'road') this.from = null; }
    // A road only ends with a short click, so that you can still move the map while you build
    if (input.released('mouse-right') && this.tool === 'road' && this.right && Math.hypot(mouse.x - this.right[0], mouse.y - this.right[1]) < 6) this.from = null;

    const [x, z] = p ? squareAt(p) : [-1, -1], hold = (n, most) => Math.max(0, Math.min(most - 1, n)), inMap = x >= 0 && z >= 0 && x < COLS && z < ROWS, before = this.hover, look = !this.tool && on && (mouse.x || mouse.y) && !input.held('mouse', 'mouse-right', 'mouse-middle');
    this.hover = look && inMap ? city.places.get(city.own.lotAt(p.x / METRE, p.z / METRE)) ?? city.places.get(at(x, z)) ?? null : null;
    // Who or what moves under the mouse? Far away you do not have to aim that well
    const spot = look ? scene.mouseOn(0.8 * METRE) : null;
    this.mover = spot ? world.game.life?.at(spot.x / METRE, spot.z / METRE, 0.5 + world.camera.now.far * 0.018) ?? null : null;
    this.lots = null; this.plan = null;
    if (this.tool === 'road') { this.build(p && on && inMap ? { x: p.x / METRE, z: p.z / METRE } : null); return; }
    if (this.tool === 'family') { this.settle(p && on && inMap ? p : null, at(x, z)); return; }
    if (before?.home && input.pressed('mouse')) this.near = [mouse.x, mouse.y, before]; if (this.near && input.released('mouse')) { const [a, b, place] = this.near; this.near = null; if (Math.hypot(mouse.x - a, mouse.y - b) < 6) { world.home.enter(place, 'live'); return; } }      // a click on the home of one of your families
    if (!this.tool || !p) { this.nothing(); return; }
    if (input.pressed('mouse') && inMap) this.from = [x, z];
    const to = [hold(x, COLS), hold(z, ROWS)], [a, b] = this.from ?? to;
    if (!this.from && (!on || !inMap)) { this.nothing(); return; }
    this.zone(p, a, b, ...to);
  }
  /** The tool for a family of your own: click on a free lot. */
  settle(p, square) {
    const { city } = world.game, { ground } = world, { own } = city; ground?.plan(); this.why = null; if (!p) { ground?.mark(null); return; }
    const x = p.x / METRE, z = p.z / METRE, offer = [...own.offers.values()].find((l) => { const c = Math.cos(l.turn), s = Math.sin(l.turn), dx = x - l.x, dz = z - l.z; return Math.abs(dx * c - dz * s) < 7 && Math.abs(dx * s + dz * c) < 7; }), mine = own.lotAt(x, z), i = own.lots.has(mine) ? mine : offer?.i ?? square, lot = city.places.has(i) || !(this.why = city.whyNot(i)) ? i : -1; if (city.places.has(i) && !city.places.get(i).home) this.why = city.whyNot(i);
    ground?.mark(this.why ? 'clear' : 'family', lot < 0 ? [] : [lot]); if (input.pressed('mouse')) world.home.choose(i);
  }
  nothing() { world.ground?.mark(null); world.ground?.plan(); }

  /** Draws a rectangle of lots, and does it when the button is let go. */
  zone(p, a, b, c, d) {
    const { city } = world.game, { own } = city, { ground, sound } = world, clear = this.tool === 'clear'; let roads = [];
    this.lots = city.lotsIn(a, b, c, d, TYPES[this.tool]);
    if (clear) {      // also takes your own roads: the one that you point at, or all in the rectangle
      const one = a === c && b === d ? own.under(p.x / METRE, p.z / METRE) : 0, edge = (n, many) => (n - many / 2) * LOT;
      roads = one ? [one] : own.inside(edge(Math.min(a, c), COLS), edge(Math.min(b, d), ROWS), edge(Math.max(a, c) + 1, COLS), edge(Math.max(b, d) + 1, ROWS));
      if (one) this.lots = [];
      if (roads.length) this.lots = [...new Set([...this.lots, ...[...own.lots.values()].filter((l) => roads.includes(l.road)).map((l) => l.i)])];
    }
    this.roads = roads.length;
    ground?.mark(this.tool, this.lots, clear && !(a === c && b === d && roads.length) ? [a, b, c, d] : null); ground?.plan(roads.map((id) => own.roads.get(id).line), [], false);
    if (this.from && !input.held('mouse')) {      // let go: do it
      const buildings = this.lots.some((i) => city.places.has(i)), n = city.setZone(this.lots, TYPES[this.tool], roads);
      sound?.play(!n ? 'no' : clear && (buildings || roads.length) ? 'undo' : 'pick');
      if (n) world.game.keep();
      this.from = null;
    }
  }

  /** The road tool: each click sets a point, and the road is built from the last point to there. */
  build(p) {
    const { city } = world.game, { own } = city, { ground, sound } = world; if (!p) { ground?.mark(null); ground?.plan([], this.from ? [[this.from.x, this.from.z]] : []); return; }
    const to = own.find(p.x, p.z);
    if (!this.from) { ground?.mark(null); ground?.plan([], [[to.x, to.z]]); if (input.pressed('mouse')) { this.from = to; this.worked = null; sound?.play('pick'); } return; }
    // Works out the road again only when the mouse or the city has changed
    const key = `${to.x.toFixed(1)} ${to.z.toFixed(1)} ${this.curved} ${city.built}`; if (this.worked?.key !== key || this.worked.from !== this.from) this.worked = { key, from: this.from, plan: own.plan(this.from, to, this.curved) };
    const plan = this.plan = this.worked.plan, lines = plan.parts.map((s) => s.line);
    ground?.mark('clear', plan.drop); ground?.plan(lines, [[this.from.x, this.from.z], [to.x, to.z]], !plan.why);
    if (!input.pressed('mouse')) return;
    const end = city.buildRoad(plan); sound?.play(end ? 'pick' : 'no'); if (!end) return;
    world.game.keep(); const joined = to.node || to.road || to.high !== undefined || to.square >= 0;      // it has reached another street: done
    this.from = joined ? null : { node: end, x: end.x, z: end.z };
  }
}
