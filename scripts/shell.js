// The house around the furniture: turns a plan (plan.js) into walls, floors, fences and roofs. Roofs, railings, posts and steps come by themselves, whatever shape the house has.
import { DOORS, FLOORS, ITEMS, OPENINGS, PITCHES, RAILS, ROOFS, ROOF_COLORS, SLAB, TRIMS, isWater } from './catalog.js';
import { GLASS, KIND, PANE, PLAIN, ROUGH, STONE } from './surface.js';
import { Kit, stuff } from './kit.js';
import { FLOOR, HALF, OUT, Plan, SIDE, cell, onThing } from './plan.js';

export const LOW = 0.2, STAIRS = 2.95;                     // what is left of a wall that is cut, and how high the stairs in furniture-garden.js are
const T = 0.16, CAP = stuff(PLAIN, '#b3aea2'), BASE = stuff(ROUGH, '#8d8a83'), DARK = stuff(PLAIN, '#232a2e'), KNOB = stuff(PLAIN, '#9a9d9e'), CLEAR = stuff(PLAIN, '#a9bcc2');
const made = ({ kind, color }) => stuff(KIND[kind], color);
let ground = 0;      // how high the floor lies that is being built, so that boards and bricks go on evenly over all floors

/** The colour of the frames as one number, for the bars of the windows (see kBars in surface.js). */
const pack = (color) => [1, 3, 5].reduce((n, at) => n * 16 + Math.round(parseInt(color.slice(at, at + 2), 16) / 17), 0) / 4096;
/** An upright side. `axis` h: it runs along x and lies at z = c. v: the other way. It looks toward `way` (1 or -1). */
function side(k, axis, c, way, a0, a1, y0, y1, m, y2 = y1) {      // y2: how high the far end is, for the triangle below a roof
  if (a1 - a0 < 1e-4 || (Math.abs(y1 - y0) < 1e-3 && Math.abs(y2 - y0) < 1e-3)) return; const flip = axis === 'h' ? way < 0 : way > 0, p = ([a, y]) => (axis === 'h' ? [a, y, c] : [c, y, a]);
  const list = Math.abs(y1 - y0) < 1e-3 ? [[a0, y0], [a1, y0], [a1, y2]] : Math.abs(y2 - y0) < 1e-3 ? [[a0, y0], [a1, y0], [a0, y1]] : [[a0, y0], [a1, y0], [a1, y2], [a0, y1]]; if (flip) list.reverse(); k.side(list.map(p), list.map(([a, y]) => [a, y + ground]), m);
}
const flat = (k, x0, z0, x1, z1, y, m) => k.side([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]], m);
const below = (k, x0, z0, x1, z1, y, m) => k.side([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [[0, 0], [1, 0], [1, 1], [0, 1]], m);
/** A round pane or frame that looks toward +z. */
const disc = (k, r, y, z, m, extra) => { for (let n = 0; n < 20; n++) { const a = n / 20 * Math.PI * 2, b = (n + 1) / 20 * Math.PI * 2, p = [[0, 0], [Math.sin(-a) * r, Math.cos(a) * r], [Math.sin(-b) * r, Math.cos(b) * r]]; k.side(p.map(([u, v]) => [u, y + v, z]), p.map(([u, v]) => [u + r, v + r]), m, extra); } };
/** Builds at the middle of an edge. x runs along it, and +z looks toward its first side. */
const atEdge = (k, e, build, way = 1) => k.at(e.k === 'h' ? e.x + 0.5 - HALF : e.x - HALF, 0, e.k === 'h' ? e.z - HALF : e.z + 0.5 - HALF, (e.k === 'h' ? 0 : 90) + (way > 0 ? 0 : 180), build);

/** One metre of fence, railing or gate, around x = 0. */
export function fence(k, what, trim) {
  const white = stuff(PLAIN, '#cfccc4'), wood = stuff(KIND.GRAIN, '#8f7356'), iron = stuff(PLAIN, '#2b2d2f'), ends = (w, h, m) => { for (const x of [-0.5, 0.5]) k.box(w, h, w, x, 0, 0, m); };
  if (what === 21 || what === 25) { ends(0.09, 1, white); for (const y of [0.22, 0.68]) k.box(what === 25 ? 0.86 : 1, 0.07, 0.03, 0, y, -0.02, white); for (let n = 0; n < 6; n++) k.box(0.09, what === 25 ? 0.78 + Math.sin((n + 0.5) / 6 * Math.PI) * 0.18 : 0.86, 0.025, -0.4 + n * 0.16, 0.05, 0.01, white, { top: [0.03, 0.025] }); if (what === 25) k.box(0.05, 0.05, 0.08, 0.34, 0.6, 0, iron); }
  else if (what === 22) { ends(0.1, 1.8, wood); for (let n = 0; n < 7; n++) k.box(0.136, 1.68, 0.025, -0.43 + n * 0.143, 0.05, n % 2 ? 0.015 : -0.015, wood); k.box(1, 0.05, 0.1, 0, 1.73, 0, wood); }
  else if (what === 23) { ends(0.045, 1, iron); k.box(1, 0.035, 0.05, 0, 0.965, 0, iron).box(1, 0.02, 0.025, 0, 0.1, 0, iron); for (let n = 0; n < 7; n++) k.box(0.016, 0.88, 0.016, -0.43 + n * 0.143, 0.1, 0, iron); }
  else if (what === 24) { ends(0.04, 1, stuff(PLAIN, '#8f9497')); k.box(1, 0.04, 0.05, 0, 0.96, 0, stuff(PLAIN, '#8f9497')).box(0.94, 0.8, 0.012, 0, 0.1, 0, CLEAR); }
  else { ends(0.08, 1, trim); k.box(1, 0.05, 0.08, 0, 0.95, 0, trim).box(1, 0.04, 0.04, 0, 0.1, 0, trim); for (let n = 0; n < 7; n++) k.box(0.03, 0.82, 0.03, -0.43 + n * 0.143, 0.13, 0, trim); }
}

/** The walls of one floor. `closed`: with its doors, which are otherwise moved by homes.js. */
function walls(k, s, cut, closed) {
  const { high } = s, { ground: house } = s, bars = pack(TRIMS[house.trim].color), TRIM = stuff(PLAIN, TRIMS[house.trim].color), DOOR = stuff(PLAIN, DOORS[house.door].color), low = (e) => OPENINGS[s.get(e)]?.low, solid = (e) => { const w = s.get(e); return w && (!OPENINGS[w]?.low || OPENINGS[w].solid); }, tall = (e) => low(e) ?? (cut(e) ? LOW : high);
  const skin = (e, way) => (OPENINGS[s.get(e)]?.stone ? stuff(STONE, '#8f897c') : made(s.skin(e, way > 0 ? '+' : '-'))), foot = s.level ? -SLAB : -s.base, inside = (e, way) => s.room(...Plan.beside(e)[way > 0 ? 0 : 1]) > 0;
  for (const e of s.walls()) {
    const o = OPENINGS[e.what]; if (o?.gate && !closed) continue; if (o?.low && !o.solid) { const [a, b] = Plan.beside(e), up = !s.level && s.room(...a) + s.room(...b) === 0 ? -s.base : 0; atEdge(k, e, (q) => q.at(0, up, 0, 0, (r) => fence(r, e.what, TRIM))); continue; }
    const top = tall(e), h = e.k === 'h', a = (h ? e.x : e.z) - HALF, c = (h ? e.z : e.x) - HALF, hole = !o?.low && o, joined = (n) => hole && o.joins && s.get(h ? { ...e, x: e.x + n } : { ...e, z: e.z + n }) === e.what, from = a + T / 2, to = a + 1 - T / 2, half = (o?.wide ?? 0) / 2, L = joined(-1), R = joined(1), u0 = L ? a : a + 0.5 - half, u1 = R ? a + 1 : a + 0.5 + half;
    for (const way of [-1, 1]) {
      const m = skin(e, way), at = c + way * T / 2, put = (x, y, p, q) => side(k, e.k, at, way, x, y, p, q, m), out = !inside(e, way);
      if (hole?.door) { put(from, u0, 0, top); put(u1, to, 0, top); if (top > o.to) put(L ? from : Math.max(from, u0), R ? to : Math.min(to, u1), o.to, top); } else put(from, to, 0, top);
      if (out && foot < 0) side(k, e.k, at, way, from, to, foot, 0, s.level ? m : BASE);
      if (hole && !o.door && top === high) atEdge(k, e, (q) => {      // a window lies on the wall, on both sides of it
        const flip = (h ? way > 0 : way < 0) ? 1 : -1, mid = ((u0 + u1) / 2 - a - 0.5) * flip, w = u1 - u0, height = o.to - o.from, glass = { kind: out ? GLASS : PANE, color: '#fff', paint: 0, size: [w, height], bars }, l = flip > 0 ? L : R, r = flip > 0 ? R : L, z = T / 2;
        if (o.round) { disc(q, o.wide / 2 + 0.08, (o.from + o.to) / 2, z + 0.03, TRIM); disc(q, o.wide / 2, (o.from + o.to) / 2, z + 0.045, glass, ++q.count); return; }
        const x0 = mid - w / 2 - (l ? 0 : 0.08), x1 = mid + w / 2 + (r ? 0 : 0.08); q.box(x1 - x0, height + 0.16, 0.05, (x0 + x1) / 2, o.from - 0.08, z + 0.02, TRIM).box(x1 - x0 + 0.04, 0.04, 0.12, (x0 + x1) / 2, o.from - 0.1, z + 0.05, TRIM);
        q.side([[mid - w / 2, o.from, z + 0.05], [mid + w / 2, o.from, z + 0.05], [mid + w / 2, o.to, z + 0.05], [mid - w / 2, o.to, z + 0.05]], [[0, 0], [w, 0], [w, height], [0, height]], glass, ++q.count);
        if (o.lattice) { for (const x of [-0.21, 0, 0.21]) q.box(0.02, height, 0.02, x, o.from, z + 0.055, TRIM); for (let y = o.from + 0.21; y < o.to - 0.1; y += 0.21) q.box(w, 0.02, 0.02, 0, y, z + 0.055, TRIM); }
        if (o.shutters && out) for (const x of [-1, 1]) { q.box(0.2, height + 0.1, 0.035, x * (w / 2 + 0.17), o.from - 0.05, z + 0.03, DOOR); for (let y = o.from + 0.08; y < o.to - 0.05; y += 0.12) q.box(0.15, 0.03, 0.01, x * (w / 2 + 0.17), y, z + 0.052, DARK); }
      }, way);
    }
    // The cut on top, and the frame of a door
    const line = (x, y, up) => (h ? flat(k, x, c - T / 2, y, c + T / 2, up, CAP) : flat(k, c - T / 2, x, c + T / 2, y, up, CAP)); if (hole?.door && top < o.to) { line(from, u0, top); line(u1, to, top); } else line(from, to, top); if (o?.solid) atEdge(k, e, (q) => q.box(1, 0.05, T + 0.08, 0, top, 0, o.stone ? BASE : TRIM));
    if (hole?.door) atEdge(k, e, (q) => {
      const up = Math.min(o.to, top), f = h ? 1 : -1; for (const [x, no] of [[u0, L], [u1, R]]) if (!no) q.box(0.07, up, T + 0.05, (x - a - 0.5 + (x === u0 ? -0.01 : 0.01)) * f, 0, 0, TRIM); if (top > o.to) q.box(u1 - u0 + 0.09, 0.07, T + 0.05, ((u0 + u1) / 2 - a - 0.5) * f, o.to - 0.05, 0, TRIM); if (!closed || o.arch) return; const w = L || R ? 1 : 0.9;
      if (o.glass) q.box(w, 2.06, 0.03, 0, 0.02, 0, DARK).box(0.05, 2.06, 0.05, -w / 2, 0.02, 0, TRIM).box(0.05, 2.06, 0.05, w / 2, 0.02, 0, TRIM); else if (o.garage) { q.box(1, 2.16, 0.04, 0, 0.02, 0, TRIM); for (let y = 0.4; y < 2; y += 0.42) q.box(1, 0.02, 0.05, 0, y, 0, BASE); } else { q.box(0.9, 2.06, 0.05, 0, 0.02, 0, DOOR); for (const z of [-1, 1]) { q.box(0.1, 0.03, 0.03, 0.34, 1, z * 0.04, KNOB); if (o.panes) q.box(0.42, 0.5, 0.01, 0, 1.35, z * 0.026, DARK); } }
    });
    // Steps in front of a door when the house stands higher than the garden
    const out = [1, -1].find((w) => !inside(e, w)); if (hole?.door && !s.level && s.base && out && inside(e, -out)) { const many = Math.round(s.base / 0.15); for (let n = 1; n <= many; n++) atEdge(k, e, (q) => q.box(1.3, s.base - (n - 1) * 0.15 - 0.02, 0.3, 0, -s.base, T / 2 + n * 0.3 - 0.15, BASE), out); }
  }
  // Posts where walls meet
  for (let z = 0; z <= SIDE; z++) for (let x = 0; x <= SIDE; x++) {
    const all = [['h', -1, { k: 'v', x, z: z - 1 }, [[x - 1, z - 1], [x, z - 1]], '-'], ['h', 1, { k: 'v', x, z }, [[x - 1, z], [x, z]], '+'], ['v', -1, { k: 'h', x: x - 1, z }, [[x - 1, z - 1], [x - 1, z]], '-'], ['v', 1, { k: 'h', x, z }, [[x, z - 1], [x, z]], '+']], there = all.filter(([, , e]) => solid(e)); if (!there.length) continue;
    const top = Math.max(...there.map(([, , e]) => tall(e))), X = x - HALF, Z = z - HALF, [p, q] = there, kind = OPENINGS[s.get(p[2])], open = there.length === 2 && p[0] === q[0] && kind?.door && kind.joins && s.get(p[2]) === s.get(q[2]) ? kind.to : 0;      // a wide archway goes on without a post
    if (open && top <= open) continue;
    for (const [axis, way, e, near, sign] of all) {
      const from = solid(e) ? tall(e) : 0; if (from >= top) continue; const free = near.find(([a, b]) => !s.room(a, b)), side0 = there.find(([ax]) => ax !== axis), c = (axis === 'h' ? Z : X) + way * T / 2, a = axis === 'h' ? X : Z;
      const m = from ? CAP : side0 ? skin(side0[2], way) : skin(there[0][2], free ? (s.room(...Plan.beside(there[0][2])[0]) ? -1 : 1) : 1); side(k, axis, c, way, a - T / 2, a + T / 2, Math.max(from, open), top, m); if (!from && free && foot < 0) side(k, axis, c, way, a - T / 2, a + T / 2, foot, 0, s.level ? m : BASE);
    }
    if (open && top > open) below(k, X - T / 2, Z - T / 2, X + T / 2, Z + T / 2, open, TRIM); if (!open || top > open) flat(k, X - T / 2, Z - T / 2, X + T / 2, Z + T / 2, top, CAP);
  }
}

/** The floor of one storey, terraces with their railings, water, and the posts that carry what stands out. */
function floors(k, s) {
  const kinds = FLOORS.map(made), bare = stuff(ROUGH, '#a09c93'), TRIM = stuff(PLAIN, TRIMS[s.ground.trim].color), rail = RAILS[s.ground.rail].what, has = (x, z) => (s.at(x, z) || s.room(x, z)) && !s.gap(x, z), water = (x, z) => isWater(s.at(x, z)) && !s.room(x, z), leads = new Set();
  if (s.level) for (const t of s.below.things) { const w = ITEMS[t.id].stairs?.way; if (w) leads.add([w.at(-1), w.at(-2)].map((p) => onThing(t, p).map(cell).join()).join('|')); }
  for (let z = 0; z < SIDE; z++) for (let x = 0; x < SIDE; x++) {
    if (!has(x, z)) continue; const X = x - HALF, Z = z - HALF, room = s.room(x, z), f = s.floor[z * SIDE + x], y = room ? FLOOR : s.level ? OUT : OUT - s.base, wet = water(x, z); flat(k, X, Z, X + 1, Z + 1, wet ? y - 0.02 : y, f ? kinds[f - 1] : bare); const held = !s.level || s.below.room(x, z); if (!held) below(k, X, Z, X + 1, Z + 1, -SLAB, TRIM);
    for (const [a, b, axis, c, way, from, e] of [[x, z - 1, 'h', Z, -1, X, { k: 'h', x, z }], [x, z + 1, 'h', Z + 1, 1, X, { k: 'h', x, z: z + 1 }], [x - 1, z, 'v', X, -1, Z, { k: 'v', x, z }], [x + 1, z, 'v', X + 1, 1, Z, { k: 'v', x: x + 1, z }]]) {
      if (wet) { if (!water(a, b)) atEdge(k, e, (q) => q.box(1.3, 0.09, 0.3, 0, -s.base, 0.02, FLOORS[f - 1].name === 'Pond' ? stuff(STONE, '#8f897c') : BASE), way); continue; }
      if (has(a, b)) continue; if (!s.level) { side(k, axis, c, way, from, from + 1, -s.base, y, BASE); continue; } side(k, axis, c, way, from, from + 1, -SLAB, y, TRIM); if (!room && !s.gap(a, b)) atEdge(k, e, (q) => q.box(1.14, SLAB + 0.06, 0.09, 0, -SLAB, 0.03, TRIM), way);
      if (!s.get(e) && !leads.has(`${x},${z}|${a},${b}`)) atEdge(k, e, (q) => q.at(0, y, -0.06, 0, (r) => fence(r, rail === 21 ? 0 : rail, TRIM)), way);
    }
  }
  for (const t of s.things) if (t.id === 'stove2') k.tube([[FLOOR + 1.08, 0.08, 0.08, t.x, t.z], [s.high, 0.08, 0.08, t.x, t.z]], DARK, 12);
  if (s.level) for (let z = 0; z <= SIDE; z++) for (let x = 0; x <= SIDE; x++) {
    const near = [[x - 1, z - 1], [x, z - 1], [x - 1, z], [x, z]], some = near.filter(([a, b]) => s.at(a, b) || s.room(a, b)); if (some.length !== 1 || s.below.room(...some[0])) continue; const [a, b] = some[0]; let down = s.below; while (down.level && !down.hasFloor(a, b)) down = down.below;
    const to = down.level ? down.base : 0; k.box(0.16, s.base - SLAB - to, 0.16, x - HALF + (a < x ? -0.1 : 0.1), to - s.base, z - HALF + (b < z ? -0.1 : 0.1), TRIM);
  }
}

/** The wings of a house: rectangles that cannot be made any bigger, the biggest first, each [x0, z0, x1, z1]. */
function wings(has, M) {
  const out = [], full = (x0, x1, z) => { for (let x = x0; x < x1; x++) if (!has(x, z)) return false; return true; }, high = (x, z0, z1) => { for (let z = z0; z < z1; z++) if (!has(x, z)) return false; return true; };
  for (let z0 = 0; z0 < M; z0++) for (let z1 = z0 + 1, open = Array.from({ length: M }, (_, x) => has(x, z0)); z1 <= M && open.some(Boolean); z1++) {
    for (let x = 0; x < M; x++) { if (!open[x]) continue; let to = x; while (to < M && open[to]) to++; if (!full(x, to, z0 - 1) && !full(x, to, z1) && !high(x - 1, z0, z1) && !high(to, z0, z1)) out.push([x, z0, to, z1]); x = to; }
    open = open.map((yes, x) => yes && has(x, z1));
  }
  // The biggest first, and only those that cover something new. The narrow strips where two wings overlap would become odd little peaks
  const size = (r) => (r[2] - r[0]) * (r[3] - r[1]), done = new Set();
  return out.sort((a, b) => size(b) - size(a)).filter(([a, b, c, d]) => { let more = false; for (let z = b; z < d; z++) for (let x = a; x < c; x++) if (!done.has(z * M + x)) { done.add(z * M + x); more = true; } return more; });
}
/** The roof lies on a net of half metres and reaches half a metre over the walls. Every dot of it is as high as it is far from the nearest edge, and that gives a roof with four slopes for any house. Only what has no other floor above it gets one. */
function roof(k, s) {
  const M = SIDE * 2 + 2, { ground: house } = s, TRIM = stuff(PLAIN, TRIMS[house.trim].color), half = (n) => Math.floor((n - 1) / 2), inner = (i, j) => s.room(half(i), half(j)) > 0, sky = (i, j) => !s.covered(half(i), half(j)), over = (i, j) => { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inner(i + a, j + b)) return true; return false; };
  const is = Array.from({ length: M * M }, (_, n) => over(n % M, Math.floor(n / M))), has = (i, j) => i >= 0 && j >= 0 && i < M && j < M && is[j * M + i], heights = new Map(), kept = is.map((yes, n) => { const i = n % M, j = Math.floor(n / M); if (!yes || inner(i, j)) return yes; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (inner(i + a, j + b) && sky(i + a, j + b)) return true; return false; }), stays = (i, j) => has(i, j) && kept[j * M + i], under = is.some((yes, n) => yes && !sky(n % M, Math.floor(n / M))), slope0 = PITCHES[house.pitch].slope; if (!is.some((yes, n) => yes && inner(n % M, Math.floor(n / M)) && sky(n % M, Math.floor(n / M)))) return;      // a wall that simply goes on upstairs needs none
  let { style } = ROOFS[house.roof]; if (under && style !== 'flat') style = 'hip'; const slope = style.startsWith('shed') ? slope0 * 0.4 : slope0, most = under ? 1 + 1.1 / (0.5 * slope) : 99;      // where a higher floor stands beside it, the roof stays below its windows
  if (style === 'hip') {
    const W = M + 1, d = new Int16Array(W * W).fill(-1); let todo = []; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) if (!(has(i, j) && has(i - 1, j) && has(i, j - 1) && has(i - 1, j - 1))) { d[j * W + i] = 0; todo.push([i, j]); }
    while (todo.length) { const next = []; for (const [i, j] of todo) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= W || v >= W || d[v * W + u] >= 0) continue; d[v * W + u] = d[j * W + i] + 1; next.push([u, v]); } todo = next; }
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) if (has(i, j)) heights.set(j * M + i, [d[j * W + i], d[j * W + i + 1], d[(j + 1) * W + i + 1], d[(j + 1) * W + i]].map((h) => Math.min(h, most)));
  } else if (style === 'flat') is.forEach((yes, n) => { if (yes) heights.set(n, [1, 1, 1, 1]); });
  else if (style.startsWith('shed')) { const all = [...is.keys()].filter((n) => is[n]), far = Math.max(...all.map((n) => (style === 'shed' ? Math.floor(n / M) : n % M))) + 1; for (const n of all) { const i = n % M, j = Math.floor(n / M); heights.set(n, [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([x, z]) => far - (style === 'shed' ? z : x))); } }      // low at the street, high at the back
  else {      // every wing of the house has a gable of its own, and where they meet the higher one counts
    const all = wings(has, M), main = all[0]; is.forEach((yes, n) => { if (yes) heights.set(n, [0, 0, 0, 0]); });
    for (const r of all) { const [a, b, c, d] = r, along = r === main ? style === 'gable' : c - a >= d - b; for (let j = b; j < d; j++) for (let i = a; i < c; i++) { const now = heights.get(j * M + i); [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].forEach(([x, z], q) => { now[q] = Math.max(now[q], along ? Math.min(z - b, d - z) : Math.min(x - a, c - x)); }); } }
  }
  const H = s.high, thick = style === 'flat' ? 0.24 : 0.14, up = (h) => (style === 'flat' ? H + thick : H + (h - 1) * 0.5 * slope + 0.1), cover = ROOF_COLORS[house.roofColor], tiles = style === 'flat' ? stuff(ROUGH, cover.color) : made(cover), wall = made(s.skin({ k: 'h', x: 99, z: 99 }, '+')), at = (n) => (n - 1) / 2 - HALF, long = Math.hypot(1, slope);
  for (const [n, h] of heights) {
    const i = n % M, j = Math.floor(n / M); if (!sky(i, j) || !stays(i, j)) continue; const x0 = at(i), x1 = at(i + 1), z0 = at(j), z1 = at(j + 1), y = h.map(up), P = [[x0, y[0], z0], [x1, y[1], z0], [x1, y[2], z1], [x0, y[3], z1]];
    // The slope, folded where a ridge or a valley runs through
    for (const t of h[0] === h[2] && h[1] !== h[3] ? [[3, 2, 1], [3, 1, 0]] : [[3, 2, 0], [2, 1, 0]]) { const [a, b, c] = t.map((q) => P[q]), sx = Math.abs(((b[1] - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (b[2] - a[2]))), sz = Math.abs(((b[1] - a[1]) * (c[0] - a[0]) - (c[1] - a[1]) * (b[0] - a[0]))); k.side([a, b, c], [a, b, c].map((p) => (sx > sz ? [p[2], p[0] * long] : [p[0], p[2] * long])), tiles); }
    if (!inner(i, j)) k.side([[x0, y[0] - thick, z0], [x1, y[1] - thick, z0], [x1, y[2] - thick, z1], [x0, y[3] - thick, z1]], [[0, 0], [1, 0], [1, 1], [0, 1]], TRIM);      // seen from below
    for (const [a, b, axis, c, way, p, q, from] of [[i, j - 1, 'h', z0, -1, 0, 1, x0], [i, j + 1, 'h', z1, 1, 3, 2, x0], [i - 1, j, 'v', x0, -1, 0, 3, z0], [i + 1, j, 'v', x1, 1, 1, 2, z0]]) {
      const next = heights.get(b * M + a), y0 = y[p], y1 = y[q], edge = (low0, low1, m, off = 0) => { const L = [[from, low0], [from + 0.5, low1], [from + 0.5, y1], [from, y0]], pt = ([u, v]) => (axis === 'h' ? [u, v, c + off * way] : [c + off * way, v, u]); if (axis === 'h' ? way < 0 : way > 0) L.reverse(); k.side(L.map(pt), L, m); };
      if (!stays(a, b)) edge(y0 - thick, y1 - thick, TRIM); else if (!sky(a, b)) { if (y0 > H + 0.01 || y1 > H + 0.01) edge(H, H, wall); } else if (next) { const r = { '0,-1': [3, 2], '0,1': [0, 1], '-1,0': [1, 2], '1,0': [0, 3] }[`${a - i},${b - j}`], n0 = up(next[r[0]]), n1 = up(next[r[1]]); if (y0 - n0 > 0.01 || y1 - n1 > 0.01) edge(Math.min(y0, n0), Math.min(y1, n1), wall); }
      if (style !== 'flat' && inner(i, j) && !inner(a, b) && (y0 > H + 0.12 || y1 > H + 0.12)) edge(H, H, wall, T / 2);      // the triangle under a gable
    }
  }
}
/** Every fireplace gets a chimney. */
function chimneys(k, s) { for (const t of s.things) if (t.id === 'fireplace' || t.id === 'stove2') { let top = s; while (top.covered(cell(t.x), cell(t.z)) && top.above) top = top.above; const from = s.base + s.high, to = top.base + top.high + 2.1; k.at(0, 0, 0, 0, (q) => q.box(0.62, to - from, 0.5, t.x, from, t.z, stuff(KIND.BRICK, '#7a5546')).box(0.72, 0.1, 0.6, t.x, to, t.z, BASE).box(0.3, 0.2, 0.3, t.x, to + 0.1, t.z, DARK)); } }

/**
 * The whole house as one shape. `top`: with its roofs and closed doors, as it looks from outside. Otherwise you look into the floor `level`: nothing above it is there, and `cut(edge)` says which of its walls are cut.
 */
export function buildShell(plan, { cut = () => false, top = true, level = 0 } = {}) {
  const k = new Kit(); for (const s of plan.storeys) { if (s.empty || (!top && s.level > level)) continue; const now = !top && s.level === level; ground = s.base; k.at(0, s.base, 0, 0, () => { floors(k, s); walls(k, s, now ? cut : () => false, !now); if (!now) roof(k, s); }); ground = 0; if (top) chimneys(k, s); }
  if (!k.points.length) k.box(0.01, 0.01, 0.01, 0, -1, 0, BASE); return k.done();
}
