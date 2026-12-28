// Everything on the screen that belongs to families: choosing who moves in, the catalog for building, and the people while you play them.
import { Script, input, ui } from 'spritez';
import { DOORS, FLOORS, GROUPS, ITEMS, OPENINGS, OUTSIDES, PAINTS, PITCHES, RAILS, ROOFS, ROOF_COLORS, STOREYS, TRIMS } from './catalog.js';
import { LEGS, drawPlan, drawThing, face } from './faces.js';
import { Plan } from './plan.js';
import { HOUSES, ROOMS, buildRoom, library } from './presets.js';
import { CLOTHES, HAIR, HAIR_COLORS, SKIN, TOPS, randomFamily, randomMember } from './sim.js';
import { world } from './world.js';

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, safe = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const ICONS = {
  city: svg('<path d="M4 20V10l5-3v13M9 20V4l6 3v13M15 20v-9l5 2v7M3 20h18"/>'), build: svg('<path d="m14 6 4 4M4 20l9.500-9.500M12 4l3-1 6 6-1 3-3-1-4-4Z"/>'), play: svg('<path d="m8 5 11 7-11 7Z"/>'), undo: svg('<path d="M8 5 4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11H9"/>'), redo: svg('<path d="m16 5 4 4-4 4M20 9H10a5.500 5.500 0 0 0 0 11h5"/>'), people: svg('<circle cx="9" cy="8" r="3.200"/><path d="M3 20c0-4 2.500-6 6-6s6 2 6 6M16 5.200a3.200 3.200 0 0 1 0 5.800M17.500 14.300c2.300.7 3.500 2.700 3.500 5.700"/>'),
  roof: svg('<path d="M3 12 12 5l9 7M6 10v9h12v-9"/>'), up: svg('<path d="M4 6v13h16V6ZM12 6v13"/>'), cut: svg('<path d="M4 6v13h16M4 6h7v9h9v4"/>'), down: svg('<path d="M4 16h16v3H4Z"/>'), room: svg('<path d="M4 4h16v16h-6M4 4v16h6"/>'), wall: svg('<path d="M4 20 20 4"/><circle cx="4" cy="20" r="1.500"/><circle cx="20" cy="4" r="1.500"/>'), remove: svg('<path d="M4 7h16M9 7V4h6v3M6.500 7l1 13h9l1-13"/>'), out: svg('<path d="M14 4h6v16h-6M4 12h10M10 8l4 4-4 4"/>'), dice: svg('<path d="M4 4h16v16H4Z"/><path d="M8.500 8.500h.01M15.500 8.500h.01M12 12h.01M8.500 15.500h.01M15.500 15.500h.01" stroke-width="2.600"/>'), close: svg('<path d="m6 6 12 12M18 6 6 18"/>'), higher: svg('<path d="m6 15 6-6 6 6"/>'), lower: svg('<path d="m6 9 6 6 6-6"/>'), shift: svg('<path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/>'), mirror: svg('<path d="M12 3v18M9 7 3 17h6ZM15 7l6 10h-6Z"/>'), sofa: svg('<path d="M5 11V8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M3 11h3v4h12v-4h3v7H3ZM5 18v2M19 18v2"/>'), save: svg('<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'), minus: svg('<path d="M5 12h14"/>'),
};
// The catalog has two halves: building the house, and furnishing it
const BUILD = { rooms: 'Rooms', open: 'Doors and windows', stairs: 'Stairs and fences', floors: 'Floors', paint: 'Paint', outside: 'Outside', roof: 'Roof and style', houses: 'Houses' }, VIEWS = [['roof', 'With the roof'], ['up', 'All walls'], ['cut', 'Cut the walls that are in the way'], ['down', 'All walls cut']];
const button = (what, text, title = '', more = '') => `<button data-do="${what}" title="${title}" ${more}>${text}</button>`;

export default class HomeHud extends Script {
  start() {
    world.homehud = this; this.half = 'build'; this.tabs = { build: 'rooms', furnish: 'living' }; this.find = ''; this.look = {}; this.shown = {}; this.todo = [];
    const el = this.el = ui.html('home', `
      <div class="panel families" data-n="families"></div>
      <div class="panel bar" data-n="bar"></div>
      <div class="panel shop" data-n="shop"><div class="tabs"><div class="halves">${button('half', `${ICONS.build}Build`, '', 'data-v="build"')}${button('half', `${ICONS.sofa}Furnish`, '', 'data-v="furnish"')}</div>${Object.entries({ build: BUILD, furnish: GROUPS }).map(([half, list]) => `<div data-half="${half}">${Object.entries(list).map(([id, name]) => `<button data-do="tab" data-v="${id}">${name}</button>`).join('')}</div>`).join('')}<input data-v="find" placeholder="Search furniture" maxlength="20" spellcheck="false"></div><div class="cards" data-n="cards"></div><div class="panel hint" data-n="hint"><span></span><div class="sizes"></div><div class="dots"></div></div></div>
      <div class="panel crew" data-n="crew"></div><div class="todo" data-n="todo"></div>
      <div class="panel menu" data-n="menu"></div><div class="panel tip" data-n="tip"></div><div class="panel ask" data-n="ask"></div>`, { at: 'screen' });
    el.className = 'city home'; this.parts = Object.fromEntries([...el.querySelectorAll('[data-n]')].map((e) => [e.dataset.n, e])); for (const e of Object.values(this.parts)) if (e !== this.parts.cards) e.hidden = true;
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b) return; b.blur(); this.click(b.dataset.do, b.dataset.v, b); }); el.addEventListener('input', (e) => this.type(e.target));
  }
  /** Only changes the page when there is something new. */
  put(name, html) { const e = this.parts[name]; if (this.shown[name] !== html) { this.shown[name] = html; e.innerHTML = html ?? ''; } e.hidden = !html; return e; }

  click(what, v, b) {
    const { home, game } = world, { builder, living, asking } = home, n = Number(v), place = game.city.places.get(n);
    if (what === 'play' && place) home.enter(place, 'live'); if (what === 'edit' && place) home.enter(place, 'build'); if (what === 'mode') home.enter(home.place, v); if (what === 'city') home.leave();
    if (what === 'undo') builder.undo(); if (what === 'redo') builder.redo(); if (what === 'walls') home.setWalls(v); if (what === 'tab') { this.tabs[this.half] = v; this.search(''); builder.put(null); world.sound?.play('pick'); } if (what === 'half') { this.half = v; this.search(''); builder.put(null); world.sound?.play('pick'); } if (what === 'level') home.setLevel(home.level + n);
    if (what === 'tool') builder.pick({ kind: v }); if (what === 'open' || what === 'fence' || what === 'floor') builder.pick({ kind: what, what: n }); if (what === 'paint' || what === 'set') builder.pick({ kind: what, [what === 'set' ? 'id' : 'what']: v }); if (what === 'style') { const [key, value] = v.split(' '); builder.set(key, Number(value)); } if (what === 'mirror') builder.mirror(); if (what === 'size') builder.resize(n);
    if (what === 'item') builder.pick({ kind: 'thing', id: v, look: this.look[v] ?? 0 }); if (what === 'color') { this.look[builder.tool.id] = n; builder.tool = { ...builder.tool, look: n }; world.sound?.play('pick'); }
    if (what === 'who') living.choose(n); if (what === 'drop') { living.family.drop(living.agent, n); world.sound?.play('undo'); } if (what === 'back') game.life.comeBack(home.place, living.who); if (what === 'menu') living.menu?.items[n]?.[1](); if (what === 'out') { const r = b.getBoundingClientRect(); living.out(r.left, r.top - 10); }
    if (what === 'keep') { const name = this.parts.cards.querySelector('[data-v=house]').value.trim().slice(0, 24); library.add(name || 'My house', builder.ground); world.sound?.play('build'); }
    if (what === 'members') { home.asking = { change: true, family: { name: home.place.home.name, members: home.place.home.members.map((m) => ({ ...m })) } }; builder.put(null); }
    // These ask once more
    const sure = { house: ['Replace everything?', () => { builder.fresh(this.houseOf(v)); home.level = 0; }], unkeep: ['Forget it?', () => { library.take(n); world.sound?.play('undo'); }], empty: ['Really empty it?', () => builder.fresh(new Plan())], move: ['Really move out?', () => home.moveOut()] }[what];
    if (sure) { if (b.classList.contains('sure')) sure[1](); else { b.classList.add('sure'); (b.querySelector('b') ?? b).textContent = sure[0]; this.after(4, () => { this.shown.bar = this.shown.cards = null; }); } }
    if (!asking) return; const { family } = asking, m = family?.members[asking.who];
    if (what === 'cancel') home.asking = null; if (what === 'person') asking.who = n; if (what === 'more' && family.members.length < 6) { family.members.push(randomMember(v === 'child', Math.random, family.members.map((o) => o.name))); asking.who = family.members.length - 1; } if (what === 'less' && family.members.length > 1) { family.members.splice(asking.who, 1); asking.who = 0; }
    if (what === 'dice') { const { name } = m; Object.assign(m, randomMember(m.child), { name }); } if (what === 'age') { m.child = v === '1'; if (m.child) m.clothes = Math.min(1, m.clothes); } if (what === 'set') { const [key, value] = v.split(' '); m[key] = Number(value); } if (what === 'live') asking.house = v;
    if (what === 'done' && family.members.every((o) => o.name.trim()) && family.name.trim() && family.members.some((o) => !o.child)) { if (asking.change) home.update_(family); else home.found(family, asking.house && this.houseOf(asking.house)); }
    if (home.asking) this.shown.ask = null;
  }
  /** A house by its name, or one of your own by its number. */
  houseOf(v) { return HOUSES[v]?.make() ?? library.all[Number(v)]?.plan ?? null; }
  search(text) { this.find = text.trim().toLowerCase(); const e = this.parts.shop.querySelector('[data-v=find]'); if (e.value !== text) e.value = text; }
  type(input) { const { asking } = world.home, { v } = input.dataset; if (v === 'find') { this.search(input.value); if (this.find) this.half = 'furnish'; return; } if (!asking?.family || v === 'house') return; if (v === 'name') asking.family.name = input.value.slice(0, 18); else asking.family.members[asking.who].name = input.value.slice(0, 14); const label = this.parts.ask.querySelector('.people .on span'); if (v !== 'name' && label) label.textContent = input.value; }

  lateUpdate() {
    const { home, game } = world, { mode, builder, living, place, asking } = home, build = mode === 'build' && !asking, live = mode === 'live' && !asking, { city } = game;
    world.hud?.el.classList.toggle('away', mode !== 'city');
    this.put('families', mode === 'city' && !asking && city.families.length ? `<h2>Your families</h2>${city.families.map((p) => `<div><span>${p.home.members.slice(0, 4).map(face).join('')}</span><b>${safe(p.home.name)}</b>${button('play', `${ICONS.play}Play`, 'Play this family', `data-v="${p.i}"`)}${button('edit', ICONS.build, 'Build their home', `data-v="${p.i}"`)}</div>`).join('')}` : null);
    this.put('bar', build || live ? `<b>The ${safe(place.home.name)} family</b><div>${live ? button('mode', `${ICONS.build}Build<kbd>B</kbd>`, 'Change the house', 'data-v="build"') : button('mode', `${ICONS.play}Live here<kbd>L</kbd>`, 'Play the family', 'data-v="live" class="main"')}${button('city', `${ICONS.city}Back to the city<kbd>M</kbd>`, 'The family lives on by itself')}</div>
      <div class="views floors"><small>Floor</small>${button('level', ICONS.lower, 'One floor down (Page Down)', `data-v="-1" ${home.level ? '' : 'disabled'}`)}<b>${STOREYS[home.level]}</b>${button('level', ICONS.higher, 'One floor up (Page Up)', `data-v="1" ${home.level < home.highest ? '' : 'disabled'}`)}</div>
      <div class="views"><small>Walls</small>${VIEWS.map(([id, title]) => button('walls', ICONS[id], `${title} (V)`, `data-v="${id}" class="${home.shows === id ? 'on' : ''}"`)).join('')}${build ? `<i></i>${button('undo', ICONS.undo, 'Undo (Z)', builder.undos.length ? '' : 'disabled')}${button('redo', ICONS.redo, 'Do it again (Y)', builder.redos.length ? '' : 'disabled')}<i></i>${button('members', ICONS.people, 'Who belongs to the family')}` : ''}</div>` : null);
    this.parts.shop.hidden = !build; if (build) this.catalog(builder); this.hint(build ? builder.help : null, builder); for (const f of this.todo.splice(0, 3)) f();
    if (live) this.crew(living, home); else { this.put('crew', null); this.put('todo', null); }
    const { menu } = live ? living : {}; const m = this.put('menu', menu ? `<b>${safe(menu.title)}</b>${menu.text ? `<p>${safe(menu.text)}</p>` : ''}${menu.items.map(([text], n) => button('menu', safe(text), '', `data-v="${n}"`)).join('')}` : null); if (menu) this.move(m, menu.x, menu.y);
    const over = live && !menu ? living.over : null, tip = this.put('tip', over ? `<b>${safe(over.title)}</b><span>${safe(over.text)}</span>` : null); if (over) this.move(tip, input.mouse.x, input.mouse.y);
    this.ask(asking);
  }
  /** Puts a little window beside a spot, so that all of it is on the screen. */
  move(e, x, y) { const w = e.offsetWidth, h = e.offsetHeight; e.style.transform = `translate(${Math.max(8, Math.min(innerWidth - w - 8, x + 16))}px, ${Math.max(8, y + 16 + h > innerHeight - 8 ? y - h - 6 : y + 16)}px)`; }
  hint(text, { tool, big }) {
    const e = this.parts.hint, item = tool?.kind === 'thing' ? ITEMS[tool.id] : null, key = `${text} ${item ? `${tool.id} ${tool.look} ${big}` : ''}`; e.hidden = !text; if (this.shown.hint === key) return; this.shown.hint = key; const [say, sizes, dots] = e.children; say.textContent = text ?? '';
    sizes.innerHTML = item?.grow ? `${button('size', ICONS.minus, 'Smaller (-)', 'data-v="-1"')}${Math.round(big * 100)} %${button('size', ICONS.plus, 'Bigger (+)', 'data-v="1"')}` : ''; dots.innerHTML = item?.colors.length > 1 ? item.colors.map((c, n) => button('color', '', 'Another colour', `data-v="${n}" class="${n === tool.look ? 'on' : ''}" style="--c:${c[0]};--d:${c[1] ?? c[0]}"`)).join('') : '';
  }

  // ---- the catalog ----
  catalog(builder) {
    const { parts, half } = this, tab = this.find ? 'find' : this.tabs[half], { tool, plan, ground } = builder, on = (yes) => (yes ? 'class="on"' : ''), use = (kind, key = 'what') => (tool?.kind === kind ? tool[key] : undefined), line = '<u></u>';
    for (const b of parts.shop.querySelectorAll('.tabs [data-do=tab]')) b.classList.toggle('on', b.dataset.v === tab); for (const b of parts.shop.querySelectorAll('.halves button')) b.classList.toggle('on', b.dataset.v === half); for (const e of parts.shop.querySelectorAll('[data-half]')) e.hidden = e.dataset.half !== half;
    const act = (id, icon, name, title, key = '') => button('tool', `${ICONS[icon]}${name}${key}`, title, `data-v="${id}" ${on(tool?.kind === id)}`), ink = (o) => `<i class="ink ${(o.kind ?? '').toLowerCase()}" style="--c:${o.color}"></i>`, remove = act('remove', 'remove', 'Remove', 'Click on something, or drag over a part of the lot');
    const groups = (what, list, value) => [...new Set(list.map((o) => o.group))].map((g) => `<div class="row"><small>${g}</small>${list.map((o, n) => (o.group === g ? button(what, `${ink(o)}${o.name}`, '', `data-v="${value(n)}" ${on(String(use(what)) === String(value(n)))}`) : '')).join('')}</div>`).join('');
    const style = (title, key, list, now) => `<div class="row"><small>${title}</small>${list.map((o, n) => button('style', `${o.color ? ink(o) : ''}${o.name ?? o}`, '', `data-v="${key} ${n}" ${on(now === n)}`)).join('')}</div>`, thing = ([id, o]) => button('item', `<canvas width="150" height="110" data-id="${id}"></canvas>${o.name}`, '', `data-v="${id}"`), all = Object.entries(ITEMS).filter(([, o]) => !o.old), hole = (o) => `<i class="hole ${o.round ? 'round' : o.arch ? 'arch' : o.garage ? 'garage' : o.door && !o.glass ? 'door' : ''}" style="--w:${o.wide / 1.4};--t:${1 - o.to / 2.7};--b:${o.from / 2.7}"></i>`;
    const openings = Object.entries(OPENINGS), house = (v, name, text, more = '') => `<div class="house">${button('house', `<canvas width="130" height="130" data-house="${v}"></canvas><b>${safe(name)}</b><small>${text}</small>`, 'Put this house on the lot', `data-v="${v}"`)}${more}</div>`;
    const html = {
      rooms: () => `${act('room', 'room', 'Room', 'Drag four walls and a floor')}${act('wall', 'wall', 'Wall', 'One wall')}${remove}${line}${Object.entries(ROOMS).map(([id, o]) => button('set', `<canvas width="150" height="110" data-room="${id}"></canvas>${o.name}`, `${o.size.join(' x ')} metres, with furniture`, `data-v="${id}" ${on(use('set', 'id') === id)}`)).join('')}`,
      open: () => `${openings.filter(([, o]) => !o.low).map(([n, o]) => button('open', `${hole(o)}${o.name}`, '', `data-v="${n}" ${on(use('open') === Number(n))}`)).join('')}${line}${remove}`,
      stairs: () => `${all.filter(([, o]) => o.group === 'stairs').map(thing).join('')}${line}${openings.filter(([, o]) => o.low).map(([n, o]) => button(o.gate ? 'open' : 'fence', o.name, '', `data-v="${n}" ${on(use(o.gate ? 'open' : 'fence') === Number(n))}`)).join('')}${line}${remove}`,
      floors: () => `${groups('floor', FLOORS, (n) => n + 1)}<div class="row"><small></small>${button('floor', `${ICONS.remove}No floor`, '', `data-v="0" ${on(use('floor') === 0)}`)}</div>`,
      paint: () => groups('paint', PAINTS, (n) => `p${n + 1}`), outside: () => groups('paint', OUTSIDES, (n) => `o${n}`),
      roof: () => `${style('Roof', 'roof', ROOFS, ground.roof)}${style('How steep', 'pitch', PITCHES, ground.pitch)}${style('Cover', 'roofColor', ROOF_COLORS, ground.roofColor)}${style('Frames', 'trim', TRIMS, ground.trim)}${style('Doors', 'door', DOORS, ground.door)}${style('Railings', 'rail', RAILS, ground.rail)}${style('Walls here', 'tall', ['Normal', 'High', 'Very high'], plan.tall)}${style('Foundation', 'raise', ['None', 'Low', 'High'], ground.raise)}`,
      houses: () => `${act('shift', 'shift', 'Move the house', 'Drag it to another place on the lot, R turns it')}${button('mirror', `${ICONS.mirror}Mirror`, 'Left becomes right')}${button('empty', `${ICONS.remove}Empty lot`)}${button('move', `${ICONS.out}Move out`, 'The family leaves this lot for good')}${line}${Object.entries(HOUSES).map(([id, o]) => house(id, o.name, o.text)).join('')}${line}${library.all.map((o, n) => house(n, o.name, 'My house', button('unkeep', ICONS.close, 'Take it out of the list', `data-v="${n}"`))).join('')}<div class="keep"><input data-v="house" value="${safe(`${world.home.place.home.name} house`)}" maxlength="24" spellcheck="false">${button('keep', `${ICONS.save}Save this house`, 'Then you can build it again on any lot')}</div>`,
      find: () => all.filter(([, o]) => o.name.toLowerCase().includes(this.find) || GROUPS[o.group]?.toLowerCase().includes(this.find)).map(thing).join('') || '<p>Nothing has this name</p>',
    }[tab]?.() ?? `${all.filter(([, o]) => o.group === tab).map(thing).join('')}${line}${remove}`;
    const { cards } = parts; if (this.shown.cards !== html) {
      const stay = this.cardsOf === tab ? cards.scrollTop : 0; if (this.cardsOf !== tab) world.home.whole = tab === 'roof' || tab === 'outside'; this.cardsOf = tab; this.shown.cards = html; cards.innerHTML = html; cards.className = `cards ${GROUPS[tab] || ['find', 'rooms', 'stairs'].includes(tab) ? 'things' : ''} ${['floors', 'paint', 'outside', 'roof'].includes(tab) ? 'rows' : ''}`; cards.scrollTop = stay; this.drawn = { ...this.look }; this.pictures ??= {};
      // Little pictures are drawn a few at a time, so that nothing stutters, and only once
      this.todo = [...cards.querySelectorAll('canvas')].map((c) => () => this.picture(c));
    }
    for (const b of cards.querySelectorAll('[data-do=item]')) { const id = b.dataset.v; b.classList.toggle('on', tool?.kind === 'thing' && tool.id === id); if ((this.drawn[id] ?? 0) !== (this.look[id] ?? 0)) { this.drawn[id] = this.look[id]; this.picture(b.querySelector('canvas')); } }
  }
  picture(canvas) {
    const { id, room, house } = canvas.dataset, key = id ? `${id} ${this.look[id] ?? 0}` : room ? `room ${room}` : HOUSES[house] ? `house ${house}` : null; let made = key && this.pictures[key];
    if (!made) { made = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height }); if (id) drawThing(made, world.homes.shapes[id], id, this.look[id] ?? 0); else if (room) { const p = new Plan(), [w, d] = ROOMS[room].size; buildRoom(p, room, 4, 4); drawPlan(made, p, [4, 4, 4 + w, 4 + d]); } else drawPlan(made, Plan.from(this.houseOf(house))); if (key) this.pictures[key] = made; }
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); canvas.getContext('2d').drawImage(made, 0, 0);
  }

  /** The faces of the family, and what the one that you play has on the list. */
  crew(living, home) {
    const { family, who, agent } = living; this.put('crew', `${family.agents.map((a, n) => `<button data-do="who" data-v="${n}" class="${n === who ? 'on' : ''}" title="Play as ${safe(a.member.name)} (${n + 1})">${face(a.member)}<b>${safe(a.member.name)}</b><small>${safe(living.doing(n).title)}</small></button>`).join('')}<i></i>${button('out', `${ICONS.out}Go out`, 'To work, to a shop, to friends', agent.away ? 'disabled' : '')}`);
    const now = living.doing(who), list = agent.away ? [button('back', `<b>${safe(now.title)}</b>${safe(now.text)}${ICONS.close}`, 'Come home')] : [...(agent.now ? [button('drop', `<b>${safe(agent.now.title)}</b>${ICONS.close}`, 'Stop', 'data-v="-1"')] : []), ...agent.queue.map((q, n) => button('drop', `${safe(q.title)}${ICONS.close}`, 'Take it off the list', `data-v="${n}"`))]; this.put('todo', list.length ? list.join('') : null);
  }

  /** Who moves in? */
  ask(asking) {
    if (!asking) { this.put('ask', null); return; } asking.family ??= randomFamily(); asking.who ??= 0; asking.house ??= 'ready'; const { family, who, change } = asking, m = family.members[who], dots = (key, list) => `<div class="dots">${list.map((c, n) => button('set', '', '', `data-v="${key} ${n}" class="${m[key] === n ? 'on' : ''}" style="--c:${c};--d:${c}"`)).join('')}</div>`, words = (key, list) => `<div class="words">${list.map((t, n) => button('set', t, '', `data-v="${key} ${n}" class="${m[key] === n ? 'on' : ''}"`)).join('')}</div>`;
    if (this.shown.ask && !this.parts.ask.hidden) return; const adults = family.members.filter((o) => !o.child).length;
    this.put('ask', `<h2>${change ? 'The family' : 'Who moves in?'}</h2><label>The <input data-v="name" value="${safe(family.name)}" maxlength="18" spellcheck="false"> family</label>
      <div class="people">${family.members.map((o, n) => button('person', `${face(o)}<span>${safe(o.name)}</span>`, '', `data-v="${n}" class="${n === who ? 'on' : ''}"`)).join('')}${family.members.length < 6 ? `<div>${button('more', '+ Grown-up', '', 'data-v="adult"')}${button('more', '+ Child', '', 'data-v="child"')}</div>` : ''}</div>
      <div class="looks"><small>Name</small><div class="words"><input data-v="member" value="${safe(m.name)}" maxlength="14" spellcheck="false">${button('dice', ICONS.dice, 'Another look')}${family.members.length > 1 ? button('less', ICONS.remove, 'Take this person out') : ''}</div>
      <small>Age</small><div class="words">${button('age', 'Grown-up', '', `data-v="0" class="${m.child ? '' : 'on'}"`)}${button('age', 'Child', '', `data-v="1" class="${m.child ? 'on' : ''}"`)}</div><small>Shoulders</small>${words('wide', ['Narrow', 'Broad'])}<small>Skin</small>${dots('skin', SKIN)}<small>Hair</small>${words('hair', HAIR)}<small></small>${dots('hairColor', HAIR_COLORS)}<small>Clothes</small>${words('clothes', m.child ? CLOTHES.slice(0, 2) : CLOTHES)}<small></small>${dots('top', TOPS)}<small>Trousers</small>${dots('legs', LEGS)}</div>
      ${change ? '' : `<div class="looks lives"><small>The house</small><div class="words">${[...Object.entries(HOUSES).map(([id, o]) => [id, o.name, o.text]), ...library.all.map((o, n) => [n, o.name, 'My house']), ['', 'Build it myself', 'An empty lot']].map(([v, name, text]) => button('live', safe(name), text, `data-v="${v}" class="${String(asking.house) === String(v) ? 'on' : ''}"`)).join('')}</div></div>`}
      <div class="end">${adults ? '' : '<p>At least one grown-up has to live here</p>'}${button('cancel', 'Cancel')}${button('done', change ? 'Save' : 'Move in', '', adults ? 'class="main"' : 'disabled')}</div>`);
  }
}
