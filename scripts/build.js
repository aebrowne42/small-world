// Building a home: the tools for rooms, walls, doors, floors, paint, stairs and furniture. The rules (what is allowed) are in plan.js.
import { input } from 'spritez';
import { ITEMS, OPENINGS, STOREYS, WALL } from './catalog.js';
import { BAD, GOOD, PLAN } from './marks.js';
import { HALF, Plan, SIDE, cell, layerOf, onThing } from './plan.js';
import { ROOMS, buildRoom, roomSize, roomThings, whyNoRoom } from './presets.js';
import { world } from './world.js';

const SIZES = [0.6, 0.8, 1, 1.25, 1.5], hold = (n, most) => Math.max(0, Math.min(most, n)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const HELP = { room: 'Drag over the lot to build a room', wall: 'Drag along the lines to build a wall', fence: 'Drag along the lines', open: 'Click on a wall', floor: 'Click in a room, or drag over a part of the lot', paint: 'Click in a room. With Shift only one wall', outside: 'Click on the house. With Shift only one wall', remove: 'Click on something to take it away, or drag over a part of the lot to clear it', set: 'Click to build it, R turns it', shift: 'Drag the house to another place, R turns it' };

export class Builder {
  constructor(home) { this.home = home; this.tool = null; this.undos = []; this.redos = []; }
  /** The whole house, and the floor of it that you look at. */
  get ground() { return this.home.place.home.plan; }
  get plan() { return this.home.storey; }
  begin() { this.put(null); this.undos = []; this.redos = []; this.said = null; }
  /** Takes something in your hand: { kind: 'room' } or { kind: 'thing', id, look } and so on. null puts it away. `moving` is the number of a thing that already stands in the house. */
  put(tool, { moving = null, turn = 0, big = 1 } = {}) { this.tool = tool; this.from = null; this.moving = moving; this.turn = turn; this.big = big; this.byHand = !!moving; this.said = null; this.home.ghost = null; }
  pick(tool) { const again = this.tool && !this.moving && same(this.tool, tool), { turn } = this; this.put(again ? null : tool, tool.kind === 'set' && this.tool?.kind === 'set' ? { turn } : {}); world.sound?.play('pick'); }

  /** Does something with the house, so that it can be undone. `f` gets the floor and the whole house and gives what is wrong, or null. Then everything stays as it was. */
  act(f, sound = 'pick') {
    const { ground } = this, before = JSON.stringify(ground), why = f(this.plan, ground), after = JSON.stringify(ground); if (why) { if (after !== before) ground.load(JSON.parse(before)); this.said = why; world.sound?.play('no'); return false; }
    this.said = null; world.sound?.play(sound); if (after === before) return true; this.undos.push(before); if (this.undos.length > 80) this.undos.shift(); this.redos = []; return true;
  }
  back(from, to) { if (!from.length) return; to.push(JSON.stringify(this.ground)); this.ground.load(JSON.parse(from.pop())); if (this.moving) this.put(null); this.from = null; world.sound?.play('pick'); }
  undo() { this.back(this.undos, this.redos); } redo() { this.back(this.redos, this.undos); }
  /** Something about the whole house, such as `roof`, or how high the walls of this floor are (`tall`). */
  set(what, n) { this.act((s, g) => { (what === 'tall' ? s : g)[what] = n; g.change(); return null; }); }
  /** Empties the lot, or puts another house on it. */
  fresh(plan) { this.put(null); this.act((s, g) => { const { next } = g; g.load(JSON.parse(JSON.stringify(plan))); g.next = Math.max(g.next, next); return null; }, 'undo'); }
  mirror() { this.act((s, g) => g.moved({ flip: true }), 'build'); }
  /** One size bigger or smaller. */
  resize(by) { if (!ITEMS[this.tool?.id]?.grow) return; const n = SIZES.indexOf(this.big); this.big = SIZES[hold((n < 0 ? 2 : n) + by, SIZES.length - 1)]; world.sound?.play('pick'); }

  get help() {
    if (this.said) return this.said; const { tool } = this, { level, below } = this.plan, item = ITEMS[tool?.id];
    if (!tool) return this.over ? `${ITEMS[this.over.id].name}. Click to move it, C takes another one like it, Delete takes it away` : level && !below.things.some((t) => ITEMS[t.id].stairs) ? `No stairs lead to the ${STOREYS[level].toLowerCase()} yet. They stand one floor below` : 'Pick something below, or click on furniture to move it';
    if (tool.kind === 'thing') return `${item.name}. ${this.why ?? (item.stairs ? 'They lead to the floor above. Click to place them' : 'Click to place it')}${item.street || item.wall ? '' : ', R turns it'}${!item.street && !item.wall && !item.stairs ? ', T by half as much, Shift moves it freely' : ''}${this.moving ? ', Delete takes it away' : ''}`;
    if (this.size) return this.size; if (tool.kind === 'set') return `${ROOMS[tool.id].name}. ${this.why ?? HELP.set}`; if (tool.kind === 'open') return OPENINGS[tool.what].gate ? 'Click on a fence' : HELP.open; return HELP[tool.kind === 'paint' && tool.what[0] === 'o' ? 'outside' : tool.kind];
  }

  update() {
    const { home } = this, { marks } = home, on = home.onMap(), click = on && input.pressed('mouse'), ray = on ? home.ray() : null, floor = ray && home.floorAt(ray); if (this.moving && !this.ground.find(this.moving)) this.put(null);
    if (input.pressed('escape') || home.rightClick) this.put(null); if (input.pressed('z')) this.undo(); if (input.pressed('y')) this.redo();
    if (input.pressed('r')) { this.turn = (Math.floor(this.turn) + (input.held('shift') ? 3 : 1)) % 4; this.byHand = true; if (this.tool?.kind === 'shift') this.act((s, g) => g.moved({ quarter: 1 }), 'build'); } if (input.pressed('t')) { this.turn = (this.turn + 0.5) % 4; this.byHand = true; } if (input.pressed('equal', 'numpadadd', 'bracketright')) this.resize(1); if (input.pressed('minus', 'numpadsubtract', 'bracketleft', 'slash')) this.resize(-1);
    if (click) this.said = null; this.size = this.over = this.why = home.ghost = null; marks.begin(); const kind = this.tool?.kind; if (ray && input.pressed('c')) this.copy(home.hit(ray));
    else if (kind === 'thing') this.thing(ray, floor, click, marks); else if (kind) { if (floor || this.from) this[kind === 'set' ? 'ready' : kind](floor, ray, click, marks); }
    else if (ray) { const hit = home.hit(ray), t = hit?.thing; if (t) { this.over = t; this.foot(t, PLAN); if (click) { if (hit.s.level !== home.level) home.setLevel(hit.s.level); this.put({ kind: 'thing', id: t.id, look: t.look }, { moving: t.n, turn: t.turn, big: t.big }); world.sound?.play('pick'); } else if (input.pressed('delete', 'backspace')) this.act(() => { hit.s.take(t); return null; }, 'undo'); } }
    marks.end();
  }
  foot(t, color, high = 0.03) { const [w, d] = ITEMS[t.id].size, big = t.big ?? 1, s = this.plan; this.home.marks.box(t.x, t.z, w * big, d * big, high, color, 0.02 + (t.on ? s.lift(t) : 0), t.turn); }
  /** Takes the same thing in your hand as the one under the mouse: furniture, a door, paint or a floor. */
  copy(hit) {
    const { thing: t, edge: e } = hit ?? {}, s = this.plan; if (t) { this.put({ kind: 'thing', id: t.id, look: t.look }, { turn: t.turn, big: t.big }); this.byHand = true; } else if (e) { const what = s.get(e), side = hit.near > 0 ? '+' : '-', skin = s.skins[`${e.k}${e.x}/${e.z}${side}`], room = s.room(...hit.side); if (OPENINGS[what]) this.put(OPENINGS[what].low && !OPENINGS[what].gate ? { kind: 'fence', what } : { kind: 'open', what }); else this.put({ kind: 'paint', what: skin ?? (room ? `p${s.paint[hit.side[1] * SIDE + hit.side[0]] || 1}` : `o${this.ground.outside}`) }); }
    else if (hit?.floor) { const f = s.at(cell(hit.floor[0]), cell(hit.floor[1])); if (!f) return; this.put({ kind: 'floor', what: f }); } else return; world.sound?.play('pick');
  }

  /** A rectangle of cells, dragged with the mouse. Gives it when the button is let go. */
  drag(floor, click, most = SIDE - 1) {
    const at = floor && [hold(cell(floor[0]), SIDE - 1), hold(cell(floor[1]), most)]; if (at) this.to = at; if (click && at && Math.abs(floor[0]) < HALF + 0.5 && Math.abs(floor[1]) < HALF + 0.5) this.from = at; if (!this.from) return at && Math.abs(floor[0]) < HALF && Math.abs(floor[1]) < HALF ? { box: [...at, ...at] } : {};
    const box = [...this.from, ...this.to], [w, d] = [Math.abs(box[2] - box[0]) + 1, Math.abs(box[3] - box[1]) + 1]; this.size = `${w} x ${d} metres`; const done = !input.held('mouse'); if (done) this.from = null; return { box, done };
  }
  area([a, b, c, d], color, high = 0.02) { this.home.marks.box((a + c + 1) / 2 - HALF, (b + d + 1) / 2 - HALF, Math.abs(c - a) + 1, Math.abs(d - b) + 1, high, color); }
  cells(list, color) { for (const n of list) this.home.marks.box(n % SIDE + 0.5 - HALF, Math.floor(n / SIDE) + 0.5 - HALF, 1, 1, 0.02, color); }
  inRoom(room) { return [...this.plan.rooms.keys()].filter((n) => this.plan.rooms[n] === room); }

  room(floor, ray, click, marks) {
    const { box, done } = this.drag(floor, click, SIDE - 3); if (!box) return; this.area(box, PLAN); if (!this.from && !done) return; const edges = Plan.around(...box); for (const e of edges) marks.edge(e, 1, this.plan.whyNoWall([e], WALL, true) ? BAD : GOOD, 0.16);
    if (done) this.act((p) => (box[0] === box[2] && box[1] === box[3] ? 'Hold the button and drag to make the room bigger' : p.addRoom(...box)), 'build');
  }
  /** Walls and fences run along the lines between two corners. */
  line(floor, click, marks, what, most) {
    const at = floor && [hold(Math.round(floor[0] + HALF), SIDE), hold(Math.round(floor[1] + HALF), most)]; if (at) this.to = at; if (click && at) this.from = at; if (!this.to) return; const [x, z] = this.from ?? this.to; marks.box(x - HALF, z - HALF, 0.24, 0.24, 1, PLAN); if (!this.from) return;
    const edges = Plan.along(...this.from, ...this.to); this.size = `${edges.length} metres`; for (const e of edges) marks.edge(e, 1, this.plan.whyNoWall([e], what) ? BAD : GOOD, 0.16); if (!input.held('mouse')) { this.from = null; if (edges.length) this.act((p) => p.addWalls(edges, what), 'build'); }
  }
  wall(floor, ray, click, marks) { this.line(floor, click, marks, WALL, SIDE - 2); }
  fence(floor, ray, click, marks) { this.line(floor, click, marks, this.tool.what, SIDE - 1); }
  /** The wall under the mouse, or the nearest one on the floor. */
  near(floor, ray) { const hit = ray && this.home.hit(ray, false); if (hit?.edge) return hit.edge; if (!floor) return null; const [x, z] = floor; let best = null, least = 0.45; for (const e of this.plan.walls()) { const far = e.k === 'h' ? Math.hypot(z - e.z + HALF, Math.max(0, Math.abs(x - e.x - 0.5 + HALF) - 0.5)) : Math.hypot(x - e.x + HALF, Math.max(0, Math.abs(z - e.z - 0.5 + HALF) - 0.5)); if (far < least) { least = far; best = e; } } return best; }
  open(floor, ray, click, marks) { const e = this.near(floor, ray), o = OPENINGS[this.tool.what]; if (!e) return; if (o.gate) marks.edge(e, 1, GOOD, 0.3); else marks.edge(e, o.to - o.from, GOOD, 0.3, o.wide, o.from); if (click) this.act((p) => p.open(e, this.tool.what), 'build'); }
  floor(floor, ray, click) {
    const { box, done } = this.drag(floor, click); if (!box) return; const [a, b, c, d] = box, one = a === c && b === d, room = one ? this.plan.room(a, b) : 0, { what } = this.tool, cells = room ? this.inRoom(room) : null; if (cells) this.cells(cells, GOOD); else this.area(box, GOOD);
    if (done) this.act((p) => (cells ? p.lay(cells.map((n) => [n % SIDE, Math.floor(n / SIDE)]), what) : p.layFloor(...box, what)));
  }
  /** Paints a room or the whole house outside. With Shift only one side of one wall. */
  paint(floor, ray, click, marks) {
    const hit = ray && this.home.hit(ray, false), { what } = this.tool, at = hit?.edge ? hit.side : floor && [cell(floor[0]), cell(floor[1])], room = at ? this.plan.room(...at) : 0, inside = what[0] === 'p', no = (text) => { if (click) { this.said = text; world.sound?.play('no'); } };
    if (input.held('shift')) { const e = hit?.edge; if (!e || (OPENINGS[e.what]?.low && !OPENINGS[e.what].solid)) return no('Point at a wall'); const by = hit.near * 0.12, h = e.k === 'h'; marks.box(e.x - HALF + (h ? 0.5 : by), e.z - HALF + (h ? by : 0.5), h ? 1 : 0.06, h ? 0.06 : 1, 2.6, GOOD); if (click) this.act((p) => (p.paintWall(e, hit.near > 0 ? '+' : '-', what) ? null : 'There is no wall here')); return; }
    if (inside) { if (!room) return no(hit?.edge ? 'This is for inside. Hold Shift to paint only this wall' : 'This is not in a room'); this.cells(this.inRoom(room), GOOD); if (click) this.act((p) => (p.paintRoom(...at, Number(what.slice(1))) ? null : 'This is not in a room')); return; }
    if (!hit?.edge && !room) return no('Point at the house'); for (const e of this.plan.walls()) if (!OPENINGS[e.what]?.low && Plan.beside(e).some((c) => !this.plan.room(...c))) marks.edge(e, 0.3, GOOD, 0.24); if (click) this.act((p, g) => { g.paintOutside(Number(what.slice(1))); return null; });
  }
  remove(floor, ray, click, marks) {
    const hit = ray && this.home.hit(ray), e = hit?.thing ? null : hit?.edge ?? this.near(floor, ray); if (click) this.first = { hit, e }; const { box, done } = this.drag(floor, click), wide = box && (box[0] !== box[2] || box[1] !== box[3]); if (!this.from) this.size = null;
    if (wide) { this.area(box, BAD, 0.05); if (done) this.act((p) => p.clear(...box), 'undo'); return; } if (hit?.thing) this.foot(hit.thing, BAD, 0.05); else if (e) marks.edge(e, OPENINGS[e.what]?.low ?? 2.75, BAD, 0.24);
    if (!done || !this.first) return; const { hit: was, e: edge } = this.first; this.first = null; if (was?.thing) this.act(() => { was.s.take(was.thing); return null; }, 'undo'); else if (edge) this.act((p) => (p.erase(edge) ? null : 'There is nothing here'), 'undo');
  }
  /** A ready-made room, with everything in it. */
  ready(floor, ray, click) {
    if (!floor) return; const { id } = this.tool, q = Math.floor(this.turn), [w, d] = roomSize(ROOMS[id], q), at = (n, size, most) => hold(Math.round(n + HALF - size / 2), most - size), x0 = at(floor[0], w, SIDE), z0 = at(floor[1], d, SIDE - 2); this.why = whyNoRoom(this.plan, id, x0, z0, q); this.area([x0, z0, x0 + w - 1, z0 + d - 1], this.why ? BAD : GOOD);
    this.home.ghost = roomThings(ROOMS[id], x0 + w / 2 - HALF, z0 + d / 2 - HALF, q).filter((t) => ['floor', 'flat'].includes(layerOf(t.id))); if (click) this.act((p) => buildRoom(p, id, x0, z0, q), 'build');
  }
  /** Moves the whole house. */
  shift(floor, ray, click, marks) {
    const at = floor && [cell(floor[0]), cell(floor[1])]; if (at) this.to = at; if (click && at) this.from = at; if (!this.from) return; const [dx, dz] = [this.to[0] - this.from[0], this.to[1] - this.from[1]]; this.size = `${Math.abs(dx)} and ${Math.abs(dz)} metres`; for (const e of this.ground.walls()) if (!OPENINGS[e.what]?.low) marks.edge({ ...e, x: e.x + dx, z: e.z + dz }, 1, this.ground.valid({ ...e, x: e.x + dx, z: e.z + dz }) ? GOOD : BAD, 0.16);
    if (!input.held('mouse')) { this.from = null; if (dx || dz) this.act((s, g) => g.moved({ dx, dz }), 'build'); }
  }

  /** Where a thing would be that hangs at the mouse, with its back to the wall when there is one. */
  spot(ray, floor) {
    const { plan, tool, home } = this, item = ITEMS[tool.id], hit = item.wall || item.small ? home.hit(ray, !!item.small) : null; let [x, z] = hit?.edge && item.wall ? hit.at : floor ?? [99, 99], { turn } = this;
    if (item.small && hit?.thing && ITEMS[hit.thing.id].top && hit.thing.n !== this.moving) [x, z] = home.at(ray, plan.heightAt(hit.thing.x, hit.thing.z) + ITEMS[hit.thing.id].top) ?? [x, z];
    if (item.wall) { const near = plan.turnFor(x, z); turn = Math.max(0, near); if (near >= 0) { const e = near % 2 ? (near === 1 ? cell(x) : cell(x) + 1) - HALF : (near === 0 ? cell(z) : cell(z) + 1) - HALF; [x, z] = [[x, e + 0.25], [e + 0.25, z], [x, e - 0.25], [e - 0.25, z]][near]; } }
    else if (item.back && !this.byHand) { const near = plan.turnFor(x, z); if (near >= 0) turn = this.turn = near; } if (item.street) turn = 0; else if (item.stairs) turn = Math.floor(turn); if (Math.abs(x) > HALF + 3 || Math.abs(z) > HALF + 3) return null;
    const t = { ...Plan.snap(tool.id, x, z, turn, input.held('shift'), this.big), id: tool.id, turn, look: tool.look }; if (this.big !== 1) t.big = this.big; return t;
  }
  thing(ray, floor, click, marks) {
    const { ground, plan, tool, home } = this, item = ITEMS[tool.id], moving = this.moving ? ground.find(this.moving) : null; if (moving && input.pressed('delete', 'backspace')) { this.act(() => { moving[0].take(moving[1]); return null; }, 'undo'); this.put(null); return; }
    const t = ray && this.spot(ray, floor); if (!t) return; const old = moving?.[0] === plan ? moving[1] : null; this.why = plan.fits(t.id, t.x, t.z, t.turn, old, t.big); plan.stand(t); this.foot(t, this.why ? BAD : GOOD, 0.03);
    if (!this.why && !item.flat && !item.small && item.uses) { const [ax, az] = onThing(t, [0, 0.5 + item.size[1] / 2]); marks.box(ax, az, 0.16, 0.16, 0.03, GOOD); }      // a dot in front of it
    // What stands on it comes along
    home.ghost = [t]; if (moving) for (const o of moving[0].things) if (o.on === this.moving) { const [a, b] = onThing({ x: 0, z: 0, turn: -moving[1].turn }, [o.x - moving[1].x, o.z - moving[1].z]), [x, z] = onThing(t, [a, b]); home.ghost.push({ ...o, x, z, turn: o.turn + t.turn - moving[1].turn }); }
    if (!click) return; const { x, z, turn, look, big = 1 } = t; if (!moving) { this.act((p) => p.place(t.id, x, z, turn, look, { fine: input.held('shift'), big }), 'build'); return; }
    const done = this.act((p) => { const [s, o] = ground.find(this.moving); if (s === p) return p.move(o, { x, z, turn, look, big }); if (s.things.some((q) => q.on === o.n)) return 'First clear what stands on it'; s.take(o); return p.place(t.id, x, z, turn, look, { fine: true, big }); }, 'build'); if (done) this.put(null);      // to another floor
  }
}
