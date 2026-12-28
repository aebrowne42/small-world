// Building blocks for furniture: cushions, legs, drawers, leaves. The furniture itself is in furniture-home.js, furniture-fun.js and furniture-garden.js.
import { CLOTH, FIRE, GLASS, GRAIN, LAMP, LEAVES, PANE, PLAIN, ROUGH } from './surface.js';
import { stuff } from './kit.js';

export const wood = stuff(GRAIN, '', 1), cloth = stuff(CLOTH, '', 1), one = stuff(PLAIN, '', 1), two = stuff(PLAIN, '', 2), three = stuff(PLAIN, '', 3), cloth2 = stuff(CLOTH, '', 2), wood2 = stuff(GRAIN, '', 2), glow = stuff(LAMP, '', 1), glow2 = stuff(LAMP, '', 2), warm = stuff(LAMP, '#ffd9a0'), glass = stuff(PLAIN, '#b9c9cd'), soil = stuff(ROUGH, '#3d2c20'), steel = stuff(PLAIN, '#9a9d9e'), dark = stuff(PLAIN, '#232527'), white = stuff(PLAIN, '#dfe0dc'), linen = stuff(CLOTH, '#dcd9d0'), leaves = stuff(LEAVES, '#4f7038');
/** Something soft: a box with rounded upper edges. */
export const soft = (k, w, h, d, x, y, z, made, r = 0.05) => k.box(w, h - r, d, x, y, z, made, { open: true }).box(w, r, d, x, y + h - r, z, made, { top: [w - r * 1.6, d - r * 1.6] });
export const legs = (k, w, d, h, made, thick = 0.05) => { for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(thick, h, thick, x * (w / 2 - thick), 0, z * (d / 2 - thick), made); return k; };
/** Doors or drawers on the front of a cupboard: columns x rows, each with a small handle. */
export const fronts = (k, w, h, x, y, z, columns, rows, made) => { const a = w / columns, b = h / rows; for (let c = 0; c < columns; c++) for (let r = 0; r < rows; r++) { const cx = x - w / 2 + a * (c + 0.5); k.box(a - 0.02, b - 0.02, 0.02, cx, y + b * r + 0.01, z + 0.01, made).box(rows > 1 ? 0.14 : 0.02, rows > 1 ? 0.02 : 0.14, 0.03, rows > 1 ? cx : cx + (c % 2 ? -1 : 1) * (a / 2 - 0.06), y + b * r + (rows > 1 ? b - 0.09 : b - 0.24), z + 0.03, steel); } return k; };
export const kitchen = (k) => fronts(k.box(1, 0.86, 0.46, 0, 0, -0.02, one).box(1, 0.05, 0.5, 0, 0.86, 0, stuff(ROUGH, '', 2)), 1, 0.76, 0, 0.08, 0.21, 2, 1, one).box(1, 0.08, 0.02, 0, 0, 0.215, dark);
export const pane = (k, w, h, x, y, z, kind = PANE) => k.side([[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], [[0, 0], [w, 0], [w, h], [0, h]], { kind, color: '#fff', paint: kind === GLASS ? 2 : 0, size: [w, h] });
/** A straight rod between two points, for everything that does not stand upright. */
export function rod(k, a, b, r, made) {
  const d = b.map((n, i) => n - a[i]), long = Math.hypot(...d) || 1, w = d.map((n) => n / long), side = Math.abs(w[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], unit = (p) => { const l = Math.hypot(...p); return p.map((n) => n / l); }, u = unit(cross(side, w)), v = cross(w, u);
  const ring = (p) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => p.map((n, i) => n + (u[i] * s + v[i] * t) * r)), A = ring(a), B = ring(b); for (let n = 0; n < 4; n++) { const m = (n + 1) % 4; k.side([A[n], A[m], B[m], B[n]], [[0, 0], [r * 2, 0], [r * 2, long], [0, long]], made); } k.side(B, [[0, 0], [1, 0], [1, 1], [0, 1]], made).side([...A].reverse(), [[0, 0], [1, 0], [1, 1], [0, 1]], made); return k;
}
/** A leaf that can be seen from both sides, from the stem at (x, y, z) outwards. */
export const leaf = (k, x, y, z, turn, long, up, wide, made = leaves) => k.at(x, y, z, turn, (q) => { const mid = [[-wide / 2, up * 0.75, long * 0.55], [wide / 2, up * 0.75, long * 0.55]], stem = [0, 0, 0.01], tip = [0, up, long]; for (const list of [[stem, mid[1], tip], [stem, tip, mid[0]]]) { const uv = list.map((p) => [p[0] * 2, p[2] * 2]); q.side(list, uv, made).side([...list].reverse(), [...uv].reverse(), made); } });
/** A pot with earth in it. */
export const pot = (k, r, h, made = one, x = 0, z = 0, y = 0) => k.tube([[y, r * 0.72, r * 0.72, x, z], [y + h, r, r, x, z]], made, 14).tube([[y + h - 0.01, r * 0.88, r * 0.88, x, z], [y + h + 0.004, r * 0.88, r * 0.88, x, z]], soil, 12);
/** Something round that lies on its side along x or z, such as a log or a wheel. */
export function roll(k, axis, x, y, z, long, r, made, sides = 12, end = made) { const at = (n, s) => { const a = n / sides * Math.PI * 2, u = Math.cos(a) * r, v = Math.sin(a) * r; return axis === 'x' ? [x + s * long / 2, y + u, z + v] : [x + v, y + u, z + s * long / 2]; }, c = (s) => (axis === 'x' ? [x + s * long / 2, y, z] : [x, y, z + s * long / 2]); for (let n = 0; n < sides; n++) { k.side([at(n + 1, -1), at(n, -1), at(n, 1), at(n + 1, 1)], [[0, 0], [0.1, 0], [0.1, long], [0, long]], made).side([at(n, 1), c(1), at(n + 1, 1)].reverse(), [[0, 0], [0.1, 0], [0, 0.1]], end).side([at(n, -1), c(-1), at(n + 1, -1)], [[0, 0], [0.1, 0], [0, 0.1]], end); } return k; }
/** Round water or anything else flat and round, seen from above. */
export const plate = (k, y, r, made, x = 0, z = 0) => { for (let n = 0; n < 26; n++) { const p = [[0, 0], [n, r], [n + 1, r]].map(([a, l]) => [x + Math.sin(a / 13 * Math.PI) * l, y, z + Math.cos(a / 13 * Math.PI) * l]); k.side(p, p.map((q) => [q[0] + 9, 9 - q[2]]), made); } return k; };
/** Flames, seen from all sides. */
export const fire = (k, x, y, z, size = 1) => { const f = stuff(FIRE, '#ff9040'); for (const [a, b, r, h] of [[0, 0, 0.1, 0.34], [-0.11, 0.03, 0.07, 0.22], [0.1, -0.04, 0.075, 0.25]]) k.tube([[y, r * size, r * size, x + a * size, z + b * size], [y + h * 0.35 * size, r * 1.15 * size, r * 1.15 * size, x + a * size, z + b * size], [y + h * size, 0.01, 0.01, x + a * size * 0.7, z + b * size]], f, 7); return k; };
/** The foot, pole and shade of a lamp. */
export const lampOn = (k, y, h, r, shade = glow, foot = dark) => k.tube([[y, r * 0.6], [y + 0.015, r * 0.6], [y + 0.025, 0.012], [y + h - r, 0.01]], foot, 12).tube([[y + h - r * 1.6, r], [y + h, r * 0.7]], shade, 14);
