// Everything on the screen: how many people live here, the time, the tools, and the little window at the mouse.
import { Script, input, ui } from 'spritez';
import { HOMES } from './map.js';
import { KINDS } from './shops.js';
import './style.js';
import { world } from './world.js';

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICONS = {
  homes: svg('<path d="M3 11.5 12 4l9 7.5M5.5 9.8V20h13V9.8M10 20v-5.5h4V20"/>'), shops: svg('<path d="M4 9.5V20h16V9.5M3 9.5 5 4h14l2 5.5a2.6 2.6 0 0 1-4.5 1 2.9 2.9 0 0 1-4.5 0 2.9 2.9 0 0 1-4.5 0A2.6 2.6 0 0 1 3 9.5ZM9 20v-5h6v5"/>'), clear: svg('<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10.5 11v5.5M13.5 11v5.5"/>'),
  family: svg('<path d="M3 11.500 12 4l9 7.500M5.500 9.800V20h13V9.800"/><path d="M12 17.300c-2.600-1.700-3.300-2.800-3.300-3.900a1.700 1.700 0 0 1 3.300-.6 1.700 1.700 0 0 1 3.300.6c0 1.100-.7 2.200-3.300 3.900Z"/>'),
  road: svg('<path d="M8.500 4 4.500 20M15.500 4l4 16M12 5v2.500M12 10.800v2.700M12 17v3"/>'), straight: svg('<path d="M5 19 19 5"/><circle cx="5" cy="19" r="1.500"/><circle cx="19" cy="5" r="1.500"/>'), curved: svg('<path d="M5 19C5 10 10 5 19 5"/><circle cx="5" cy="19" r="1.500"/><circle cx="19" cy="5" r="1.500"/>'),
  stop: svg('<path d="M8.5 5v14M15.5 5v14"/>'), play: svg('<path d="m8 5 11 7-11 7Z"/>'), fast: svg('<path d="m4 6 8 6-8 6ZM12.5 6l8 6-8 6Z"/>'), loud: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.5ZM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.700 7.700 0 0 1 0 11"/>'), quiet: svg('<path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.5ZM16 9.500l5 5M21 9.500l-5 5"/>'), fresh: svg('<path d="M5 12a7 7 0 1 1 2.200 5.100M5 19v-4.500h4.500"/>'),
};
const TOOLS = [['homes', 'Neighborhood'], ['shops', 'Business district'], ['clear', 'Clear'], ['road', 'Road'], ['family', 'Family home']];
const HELP = { homes: 'Drag over the land to zone a neighborhood', shops: 'Drag over the land to zone a business district', clear: 'Drag over lots to clear them, or click a road you built', road: 'Click where the road begins', family: 'Click a free lot for a family of your own' };
const s = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default class Hud extends Script {
  start() {
    world.hud = this;
    const el = this.el = ui.html('city', `
      <div class="panel stats"><h2>Population</h2><div class="big"><span data-n="people"></span><small data-n="grown"></small></div>
        <dl><dt>Homes</dt><dd data-n="homes"></dd><dt>Shops</dt><dd data-n="shops"></dd><dt>Work in a business district</dt><dd data-n="work"></dd><dt>Retired or work from home</dt><dd data-n="rest"></dd><dt>On the way somewhere</dt><dd data-n="out"></dd></dl><p data-n="wish"></p></div>
      <div class="panel time"><b data-n="date"></b><button data-speed="0" title="Pause (Space)">${ICONS.stop}</button><button data-speed="1" title="Normal speed">${ICONS.play}</button><button data-speed="2" title="Fast">${ICONS.fast}</button><i></i><button data-do="sound" title="Sound on or off"></button><button data-do="fresh" title="Start a new city">${ICONS.fresh}</button></div>
      <div class="panel help"><span data-n="help"></span><div class="shape"><button data-curved="" title="Straight roads (C)">${ICONS.straight}Straight</button><button data-curved="1" title="Curved roads (C)">${ICONS.curved}Curved</button><kbd>C</kbd></div></div>
      <div class="panel tools">${TOOLS.map(([id, name], n) => `<button class="${id}" data-tool="${id}">${ICONS[id]}${name}<kbd>${n + 1}</kbd></button>`).join('')}</div>
      <div class="panel tip" hidden></div>`, { at: 'screen' });
    el.className = 'city';
    this.parts = Object.fromEntries([...el.querySelectorAll('[data-n]')].map((e) => [e.dataset.n, e]));
    this.tip = el.querySelector('.tip'); this.help = el.querySelector('.help'); this.shape = el.querySelector('.shape'); this.soundButton = el.querySelector('[data-do=sound]'); this.freshButton = el.querySelector('[data-do=fresh]');
    for (const b of el.querySelectorAll('button')) b.addEventListener('click', () => { b.blur(); this.click(b.dataset, b); });       // without blur, the space bar would press it again
  }
  click({ tool, speed, curved, do: what }) {
    if (curved !== undefined) world.tools.bend(curved === '1');
    if (tool) world.tools.take(tool);
    if (speed) world.game.speed = Number(speed);
    if (what === 'sound') world.sound.toggle();
    if (what === 'fresh') {      // asks once more, because the old city is gone then
      if (this.sure) { this.sure.stop(); this.calm(); world.game.restart(); } else { this.freshButton.classList.add('sure'); this.freshButton.textContent = 'Erase this city?'; this.sure = this.after(4, () => this.calm()); }
    }
  }
  calm() { this.sure = null; this.freshButton.classList.remove('sure'); this.freshButton.innerHTML = ICONS.fresh; }
  put(name, what) { const e = this.parts[name], text = typeof what === 'number' ? what.toLocaleString('en-US') : what; if (e.textContent !== text) e.textContent = text; }

  aboutRoad(plan) { return !plan ? 'Click where the road goes next' : plan.why ? plan.why : `${Math.round(plan.parts.reduce((n, p) => n + p.line.length, 0))} m. Click to build, right-click to finish`; }

  /** What stands in the little window about a building. */
  about(p) {
    if (p.built < 1) return `<b>Building site</b><span>${p.type === HOMES ? 'A new home' : KINDS[p.kind].label}, ready in ${s(Math.max(1, Math.ceil((1 - p.built) * world.game.rules.buildDays)), 'day')}</span>`;
    const { city } = world.game;
    if (p.type !== HOMES) return `<b>${p.name}</b><span>${KINDS[p.kind].label}. ${city.staff(p.i)} of ${s(KINDS[p.kind].jobs, 'job')} filled</span>`;
    if (p.home) return `<b>The ${p.home.name.replace(/[&<>"]/g, '')} family</b><span>${p.home.members.map((m) => m.name.replace(/[&<>"]/g, '')).join(', ')}. Click to play them</span>`;
    if (!p.people) return '<b>Empty home</b><span>Waiting for a family</span>';
    if (world.game.life?.arriving.has(p)) return `<b>New home of ${s(p.people, 'person', 'people')}</b><span>On the way here with all their things</span>`;
    const places = [...new Set(p.work)].map((w) => city.places.get(w)?.name).filter(Boolean), rest = p.people - p.work.length;
    return `<b>Home of ${s(p.people, 'person', 'people')}</b><span>${[p.work.length ? `${p.work.length} ${p.work.length === 1 ? 'works' : 'work'} at ${places.join(' and ')}` : '', rest ? `${rest} retired or working from home` : ''].filter(Boolean).join(', ')}</span>`;
  }

  lateUpdate() {
    const { city, speed } = world.game, { tools, sound } = world, stamp = `${world.game.opened} ${city.changed} ${city.date} ${city.working} ${city.waiting.length}`;
    if (stamp !== this.shown) {
      this.shown = stamp;
      const { people, working } = city, grown = people - city.monthStart, wish = city.wish;
      this.put('people', people); this.put('grown', grown > 0 ? `+${grown} this month` : '');
      this.put('homes', city.homes.filter((h) => h.built >= 1).length); this.put('shops', city.shops.filter((p) => p.built >= 1).length); this.put('work', working); this.put('rest', people - working);
      this.put('wish', wish.text); this.parts.wish.className = wish.type; this.put('date', city.date);
    }
    this.put('out', world.game.life?.outside ?? 0);
    for (const b of this.el.querySelectorAll('[data-speed]')) b.classList.toggle('on', Number(b.dataset.speed) === speed);
    for (const b of this.el.querySelectorAll('[data-tool]')) b.classList.toggle('on', b.dataset.tool === tools.tool);
    if (this.heard !== sound?.quiet) { this.heard = sound?.quiet; this.soundButton.innerHTML = this.heard ? ICONS.quiet : ICONS.loud; }
    const first = !tools.tool && !city.zone.some((z) => z) && !city.own.roads.size, { plan } = tools, { known } = world.camera;
    this.help.hidden = !tools.tool && !first && known; this.shape.hidden = tools.tool !== 'road';
    for (const b of this.shape.querySelectorAll('button')) b.classList.toggle('on', (b.dataset.curved === '1') === tools.curved);
    this.put('help', tools.tool ? (tools.from ? (tools.tool === 'road' ? this.aboutRoad(plan) : s(tools.lots?.length ?? 0, 'lot') + (tools.tool === 'clear' && tools.roads ? ` and ${s(tools.roads, 'road')}` : '')) : tools.tool === 'family' && tools.why ? tools.why : HELP[tools.tool]) : first ? 'Pick Neighborhood below, then drag over the land near the highway' : 'Drag with the middle mouse button to turn and tilt the view, or press Q and E');
    // The little window follows the mouse and stays on the screen
    this.tip.hidden = !tools.hover && !tools.mover;
    if (!this.tip.hidden) {
      const html = tools.mover ? `<b>${tools.mover.why.title}</b><span>${tools.mover.why.text}</span>` : this.about(tools.hover); if (this.told !== html) this.tip.innerHTML = this.told = html;
      const { x, y } = input.mouse, w = this.tip.offsetWidth, h = this.tip.offsetHeight; this.tip.style.transform = `translate(${Math.min(innerWidth - w - 8, x + 18)}px, ${y + 22 + h > innerHeight ? y - h - 12 : y + 22}px)`;
    }
  }
}
