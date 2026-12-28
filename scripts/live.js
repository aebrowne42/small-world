// Playing a family: click on furniture, on the floor, on other people or on a building in the city to say what somebody should do.
import { input, scene } from 'spritez';
import { ITEMS } from './catalog.js';
import { Family } from './family.js';
import { HOMES, SHOPS, at } from './map.js';
import { METRE, squareAt, world } from './world.js';

export class Living {
  constructor(home) { this.home = home; this.who = 0; this.menu = null; this.follow = true; }
  begin(place) { const { game } = world; game.life.playing = place; this.family = this.home.family = new Family(place, game.life, { ownWill: this.home.ownWill }); this.who = 0; this.menu = null; this.follow = true; }
  end() { if (world.game.life) world.game.life.playing = null; this.home.family = this.family = null; this.menu = null; }
  get agent() { return this.family.agents[this.who]; }
  /** Plays somebody else of the family. The same one again: the camera goes there. */
  choose(n) { this.who = n; this.follow = true; this.menu = null; world.sound?.play('pick'); }
  order(action, first) { const ok = this.family.order(this.agent, action, first); world.sound?.play(ok ? 'pick' : 'no'); this.menu = null; }

  update(dt) {
    const { home, family } = this, { game } = world, slow = game.speed ? dt * (game.speed > 1 ? game.fast : 1) : 0;
    for (let left = slow; left > 1e-6; left -= 0.05) family.step(Math.min(0.05, left));
    if (input.pressed('escape') || home.rightClick) this.menu = null; if (input.pressed('f')) this.follow = true;
    for (let n = 0; n < family.agents.length; n++) if (input.pressed(String(n + 1))) this.choose(n);
    // The camera goes along, until you move it yourself
    if (input.x || input.y || world.tools.dragging && (input.mouse.dx || input.mouse.dy)) this.follow = false;
    if (this.follow) { const [x, z] = this.spot(this.who); const { goal } = world.camera, k = Math.min(1, dt * 3); goal.x += (x - goal.x) * k; goal.z += (z - goal.z) * k; home.level = Math.min(home.highest, this.agent.away ? 0 : this.agent.level); }
    home.marks.begin(); this.over = null;
    if (home.onMap()) { const hit = home.hit(home.ray(), true, family.agents); if (hit?.thing && family.uses(hit.thing).length) this.over = { title: ITEMS[hit.thing.id].name, text: family.uses(hit.thing).map((u) => u.title).join(', ') }; else if (hit?.agent) this.over = { title: hit.agent.member.name, text: hit.agent.text?.title ?? 'At home' }; if (input.pressed('mouse')) { if (this.menu) this.menu = null; else this.click(hit); } }
    home.marks.end();
  }
  /** Where somebody is, in the world. */
  spot(n) { const a = this.family.agents[n], { game, buildings } = world, out = a.away && game.life.find(this.home.place, n); if (out) { if (out.x !== undefined) return [out.x * METRE, out.z * METRE]; const l = game.city.lot(out.i); return [l.x * METRE, l.z * METRE]; } return buildings.onLot(this.home.place.i, a.x, a.z); }
  /** What somebody of the family is doing. */
  doing(n) { const a = this.family.agents[n]; if (!a.away) return a.text ?? { title: a.now ? a.now.title : 'Nothing special', text: '' }; const w = world.game.life.find(this.home.place, n); return w?.why ?? (w ? { title: w.type === HOMES ? 'With friends' : `At ${w.name}`, text: '' } : { title: 'On the way', text: '' }); }

  /** Opens the menu for what was clicked. */
  click(hit) {
    const { family, agent } = this, { city } = world.game, name = agent.member.name; if (hit?.agent && hit.agent !== agent) { const o = hit.agent; this.open(o.member.name, [...(agent.away ? [] : [[`Talk to ${o.member.name}`, () => this.order({ type: 'talk', to: o.n, title: `Talk to ${o.member.name}` })]]), [`Play as ${o.member.name}`, () => this.choose(o.n)]]); return; }
    if (agent.away) { const lot = this.lotUnder(); if (!hit || lot) this.open(name, [['Come home', () => { world.game.life.comeBack(this.home.place, agent.n); this.menu = null; }]], `${name} is out. ${this.doing(agent.n).title}`); return; }
    if (hit?.thing) { const uses = family.uses(hit.thing); if (uses.length) { this.open(ITEMS[hit.thing.id].name, uses.map(({ k, title }) => [title, () => this.order({ type: 'thing', thing: hit.thing.n, k, title })])); return; } }
    if (hit?.floor) hit = this.home.ground(this.home.ray()) ?? hit; if (hit?.floor && Math.abs(hit.floor[0]) < 7 && Math.abs(hit.floor[1]) < 7) { const { floor: [x, z], level } = hit; if (!level && family.pools().some(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - z)) < 0.5)) { this.open('Pool', [['Go swimming', () => this.order({ type: 'swim', x, z, title: 'Go swimming' })]]); return; } this.order({ type: 'go', x, z, level, title: 'Go there' }, true); return; }
    const place = this.lotUnder(); if (place && place !== this.home.place) this.building(place, city);
  }
  /** The building under the mouse, somewhere in the city. */
  lotUnder() { const p = scene.mouseOn(0), { city } = world.game; return p ? city.places.get(city.own.lotAt(p.x / METRE, p.z / METRE)) ?? city.places.get(at(...squareAt(p))) ?? null : null; }
  building(p) {
    if (p.built < 1) return; const go = (title) => [title, () => this.order({ type: 'leave', place: p.i, title })];
    if (p.type === SHOPS) this.open(p.name, [...(this.home.place.work[this.agent.n] === p.i ? [go('Go to work')] : []), go('Go shopping')]); else if (p.people) this.open(p.home ? `Home of the ${p.home.name} family` : 'Neighbors', [go('Visit them')]);
  }
  /** Everything that somebody can do outside. */
  out(x, y) {
    const { place } = this.home, { city } = world.game, l = city.lot(place.i), far = (p) => { const o = city.lot(p.i); return Math.hypot(o.x - l.x, o.z - l.z); }, go = (p, title) => [title, () => this.order({ type: 'leave', place: p.i, title })], job = this.family.job(this.agent), near = (list) => list.sort((a, b) => far(a) - far(b));
    const shops = near(city.shops.filter((s) => s.built >= 1)).slice(0, 4), friends = near(city.homes.filter((h) => h !== place && h.people && h.built >= 1)).slice(0, 1);
    this.open('Go out', [...(job ? [go(job, `Go to work at ${job.name}`)] : []), ...shops.map((s) => go(s, `Shop at ${s.name}`)), ...friends.map((h) => go(h, 'Visit the neighbors')), ['Go for a walk', () => this.order({ type: 'leave', stroll: true, title: 'Go for a walk' })]], '', x, y);
  }
  open(title, items, text = '', x = input.mouse.x, y = input.mouse.y) { this.menu = { title, items, text, x, y }; world.sound?.play('pick'); }
}
