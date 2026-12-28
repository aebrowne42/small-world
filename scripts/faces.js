// Small pictures for the screen: the faces of the family, and every piece of furniture. They are drawn from the same numbers as the real thing.
import * as THREE from 'three';
import { FLOORS, ITEMS, OPENINGS } from './catalog.js';
import { colorsOf } from './homes.js';
import { HALF, SIDE } from './plan.js';
import { HAIR_COLORS, LEGS, SKIN, TOPS } from './sim.js';
import { GLASS, PANE } from './surface.js';

/** A face with shoulders, as SVG. */
export function face(m) {
  const skin = SKIN[m.skin], hair = HAIR_COLORS[m.hairColor], top = TOPS[m.top], k = m.child ? 1.1 : 1;
  const back = m.hair === 2 ? `<path d="M10.500 17c0-9 4-12 9.500-12s9.500 3 9.500 12v13h-19Z" fill="${hair}"/>` : m.hair === 3 ? `<circle cx="20" cy="4.500" r="3.800" fill="${hair}"/>` : m.hair === 4 ? `<path d="M9.500 16a5 5 0 0 1 2-8 5 5 0 0 1 8.500-4 5 5 0 0 1 8.500 4 5 5 0 0 1 2 8Z" fill="${hair}"/>` : '';
  const front = { 0: 'M12 16c-1-8 4-10.500 8-10.500s9 2.500 8 10.500c-1.500-3-2-5-3-5.500-3 1-7 1-10 0-1 .5-1.500 2.500-3 5.500Z', 1: 'M12 17c-1.500-9 4-12 8.500-11.500 5 0 8.500 3.500 7.500 11-1-3-2-4.500-3.500-6-3 2.500-8 2-10.500 1.500-1 1-1.500 3-2 5Z', 2: 'M11.500 19C10 9 15 5.500 20 5.500s10 3.500 8.500 13.500c-1-5-3.500-8-8.500-10-5 2-7.500 5-8.500 10Z', 3: 'M12 16.500c-1-8 4-10.500 8-10.500s9 2.500 8 10.500c-1.500-4-4-6-8-6s-6.500 2-8 6Z', 4: 'M12 15c0-6 4-8 8-8s8 2 8 8c-2-3-4-4-8-4s-6 1-8 4Z', 5: '', 6: '' }[m.hair];
  return `<svg class="face" viewBox="0 0 40 40" aria-hidden="true"><g transform="translate(${20 - 20 * k} ${m.child ? 0 : 1}) scale(${k})">${back}<path d="M6 40c0-8 6-11 14-11s14 3 14 11Z" fill="${top}"/><path d="M16.500 24h7v6a3.500 3.500 0 0 1-7 0Z" fill="${skin}"/><path d="M12.500 15.500c0-6 3.500-8.500 7.500-8.500s7.500 2.500 7.500 8.500c0 7-4 11.500-7.500 11.500s-7.500-4.500-7.500-11.500Z" fill="${skin}"/>${m.hair === 5 ? `<path d="M12.500 14c0-6 3.500-7.500 7.500-7.500s7.500 1.500 7.500 7.500c-1.500-3-3.500-4-7.500-4s-6 1-7.500 4Z" fill="${hair}" opacity=".5"/>` : m.hair === 6 ? `<path d="M11.500 13.500c0-6 4-8.500 8.500-8.500s8.500 2.500 8.500 8.500Z" fill="${top}"/><path d="M11.500 13.500h20c1 0 1 2 0 2h-20Z" fill="${top}" style="filter:brightness(.8)"/>` : `<path d="${front}" fill="${hair}"/>`}<circle cx="17" cy="17.500" r="1" fill="#2a221d"/><circle cx="23" cy="17.500" r="1" fill="#2a221d"/><path d="M17.500 22.500c1.500 1.200 3.500 1.200 5 0" stroke="#8a4a40" stroke-width="1" fill="none" stroke-linecap="round"/></g></svg>`;
}
export { LEGS };

const hue = new THREE.Color(), WAY = [0.62, 0.52, 0.78], css = (c, light) => `rgb(${[c.r, c.g, c.b].map((n) => Math.round(255 * Math.min(1, Math.max(0, n)) ** (1 / 2.2) * light)).join()})`;
/** Draws a shape from kit.js onto a small canvas, seen from above and from the side. */
export function drawThing(canvas, shape, id, look) {
  const g = canvas.getContext('2d'), { position: { array: p }, color: { array: c }, look: { array: l } } = shape.attributes, paints = colorsOf(id, look), a = 0.62, ca = Math.cos(a), sa = Math.sin(a), b = 0.5, cb = Math.cos(b), sb = Math.sin(b), all = [], box = [9, 9, -9, -9];
  const to = (n) => { const x = p[n * 3], y = p[n * 3 + 1], z = p[n * 3 + 2], u = x * ca - z * sa, w = x * sa + z * ca; return [u, -(y * cb - w * sb), w * cb + y * sb]; };
  for (let n = 0; n < p.length / 3; n += 3) {
    const t = [to(n), to(n + 1), to(n + 2)], turn = (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[2][0] - t[0][0]) * (t[1][1] - t[0][1]); if (turn > -1e-9) continue; const [x0, y0, z0, x1, y1, z1, x2, y2, z2] = p.slice(n * 3, n * 3 + 9), ux = x1 - x0, uy = y1 - y0, uz = z1 - z0, vx = x2 - x0, vy = y2 - y0, vz = z2 - z0, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, long = Math.hypot(nx, ny, nz) || 1, light = 0.62 + 0.42 * Math.max(0, (nx * WAY[0] * 0.4 + ny * WAY[1] * 1.7 + nz * WAY[2] * 0.6) / long), slot = l[n * 3 + 1], kind = l[n * 3];
    if (kind === GLASS || kind === PANE) hue.setRGB(0.55, 0.66, 0.72); else if (slot) hue.copy(paints[slot - 1]); else hue.setRGB(c[n * 3], c[n * 3 + 1], c[n * 3 + 2]); for (const q of t) { box[0] = Math.min(box[0], q[0]); box[1] = Math.min(box[1], q[1]); box[2] = Math.max(box[2], q[0]); box[3] = Math.max(box[3], q[1]); } all.push({ t, far: (t[0][2] + t[1][2] + t[2][2]) / 3, ink: css(hue, Math.min(1.08, light)) });
  }
  const { width: W, height: H } = canvas, k = Math.min((W - 10) / (box[2] - box[0]), (H - 10) / (box[3] - box[1]), W * 0.6), mx = (box[0] + box[2]) / 2, my = (box[1] + box[3]) / 2; g.clearRect(0, 0, W, H); g.lineWidth = 0.7; g.lineJoin = 'round'; all.sort((x, y) => x.far - y.far);
  for (const { t, ink } of all) { g.beginPath(); t.forEach(([x, y], n) => g[n ? 'lineTo' : 'moveTo'](W / 2 + (x - mx) * k, H / 2 + (y - my) * k)); g.closePath(); g.fillStyle = g.strokeStyle = ink; g.fill(); g.stroke(); }
}

/** The ground floor of a house from above, or only the cells in `box`. */
export function drawPlan(canvas, plan, [x0, z0, x1, z1] = [0, 0, SIDE, SIDE]) {
  const g = canvas.getContext('2d'), { width: W, height: H } = canvas, k = Math.min((W - 8) / (x1 - x0), (H - 8) / (z1 - z0)); g.setTransform(k, 0, 0, k, W / 2 - (x0 + x1) / 2 * k, H / 2 - (z0 + z1) / 2 * k); const whole = x1 - x0 === SIDE; if (whole) { g.fillStyle = '#5d6b48'; g.fillRect(0, 0, SIDE, SIDE); }
  plan.floor.forEach((f, n) => { if (!f) return; g.fillStyle = FLOORS[f - 1].color; g.fillRect(n % SIDE, Math.floor(n / SIDE), 1.02, 1.02); });
  for (const t of [...plan.things].sort((a, b) => (ITEMS[b.id].flat ? 1 : 0) - (ITEMS[a.id].flat ? 1 : 0))) { const o = ITEMS[t.id], [w, d] = o.size; if (o.wall || o.ceil || o.small) continue; g.save(); g.translate(t.x + HALF, t.z + HALF); g.rotate(-t.turn * Math.PI / 2); g.fillStyle = o.colors[t.look % o.colors.length][0]; g.globalAlpha = o.over ? 0.4 : 1; g.beginPath(); if (o.tree) g.arc(0, 0, 0.9, 0, 7); else g.rect(-w / 2 + 0.04, -d / 2 + 0.04, w - 0.08, d - 0.08); g.fill(); g.lineWidth = 0.05; g.strokeStyle = '#0005'; g.stroke(); g.restore(); }
  for (const e of plan.walls()) { const o = OPENINGS[e.what]; g.lineWidth = o?.low ? 0.08 : o ? 0.12 : 0.2; g.strokeStyle = o?.low ? '#d8d5cc' : o?.door ? '#b98a4a' : o ? '#a9c6d6' : '#1c2226'; g.beginPath(); g.moveTo(e.x, e.z); g.lineTo(e.x + (e.k === 'h' ? 1 : 0), e.z + (e.k === 'h' ? 0 : 1)); g.stroke(); }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
