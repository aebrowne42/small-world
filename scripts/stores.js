// What the shops look like. Like the houses: the lot is 14 x 14 metres, the street is at the front (+z).
import { ASPHALT, BRICK, GRAVEL, LEAVES, PLAIN, PLANKS, RIBS, ROUGH, SIDING, SIGN, STRIPES, paintSigns } from './surface.js';
import { Kit, TRIM, stuff } from './kit.js';
import { KINDS } from './shops.js';

const ROOF = stuff(GRAVEL, '#77746d'), METAL = stuff(RIBS, '#9a9c9b'), TAR = stuff(ASPHALT, '#4b4b4c'), LINE = stuff(PLAIN, '#c9c8c2'), STONE = stuff(ROUGH, '#a29d92'), DARK = stuff(PLAIN, '#2a2c2e');
const SANS = '700 $px "Segoe UI", "Helvetica Neue", Arial, sans-serif', SERIF = '700 $px Georgia, "Times New Roman", serif';
const LOOKS = {
  convenience: { w: 9.6, d: 7.4, h: 4.1, z: 0.8, wall: stuff(BRICK, '#a8836a'), parking: 3, sign: ['#a5281f', '#f6f2e8', SANS], band: '#a5281f' },
  grocery: { w: 13, d: 8, h: 5.2, z: 1.2, wall: stuff(ROUGH, '#c5bdac'), parking: 4, sign: ['#2f5b34', '#f4f1e6', SANS], band: '#2f5b34' },
  bakery: { w: 11, d: 9.5, h: 7.4, z: 4.6, wall: stuff(BRICK, '#8a4f3d'), floors: 2, awning: stuff(STRIPES, '#8f2f28'), sign: ['#3a2a20', '#ecd9ae', SERIF] },
  cafe: { w: 10, d: 8, h: 4.4, z: 2.8, wall: stuff(SIDING, '#3d4a4c'), awning: stuff(PLAIN, '#2c3a36'), tables: true, sign: ['#20302d', '#e9dfc8', SERIF] },
  clothes: { w: 12, d: 9.5, h: 7.8, z: 4.8, wall: stuff(ROUGH, '#b9b1a2'), floors: 2, awning: stuff(PLAIN, '#25282c'), sign: ['#e9e5da', '#25282c', SERIF] },
  hardware: { w: 12.6, d: 8.4, h: 5, z: 1.4, wall: stuff(RIBS, '#8f9793'), parking: 4, sign: ['#c06a1e', '#fbf5e6', SANS], band: '#4a4d4f' },
  pharmacy: { w: 11.4, d: 8.6, h: 4.6, z: 3.8, wall: stuff(ROUGH, '#d2cfc6'), awning: stuff(PLAIN, '#2e6b5a'), sign: ['#f3f1ea', '#1f6b55', SANS] },
  diner: { w: 11.6, d: 6.8, h: 4, z: 0.8, wall: stuff(RIBS, '#b9bcbc'), parking: 4, sign: ['#1f3f5e', '#f6e6c0', SANS], band: '#8d2622' },
};
const names = Object.keys(KINDS);

function store(k, name) {
  const { w, d, h, z, wall, floors = 1, awning, band, parking, tables } = LOOKS[name], back = z - d, mid = z - d / 2;
  // Walls, and a low wall around the flat roof
  k.box(w, h - 0.55, d, 0, 0, mid, wall, { lid: ROOF });
  for (const s of [-1, 1]) { k.box(w, 0.55, 0.25, 0, h - 0.55, mid + s * (d / 2 - 0.125), wall); k.box(0.25, 0.55, d - 0.5, s * (w / 2 - 0.125), h - 0.55, mid, wall); }
  for (const s of [-1, 1]) { k.box(w + 0.16, 0.1, 0.42, 0, h, mid + s * (d / 2 - 0.12), TRIM); k.box(0.42, 0.1, d - 0.5, s * (w / 2 - 0.12), h, mid, TRIM); }
  // Shop windows with a door in the middle
  const side = (w - 1.3) / 2 - 0.55;
  for (const s of [-1, 1]) { k.box(side + 0.1, 0.5, 0.12, s * (0.75 + side / 2), 0, z + 0.04, stuff(PLAIN, '#3a3a39')); k.window(s * (0.75 + side / 2), 0.5, z + 0.04, side, 2.3, { shop: true }); }
  k.box(1.36, 2.85, 0.06, 0, 0, z + 0.03, DARK); k.window(0, 0.08, z + 0.05, 1.16, 2.4, { shop: true }); k.box(w - 0.9, 0.12, 0.2, 0, 2.8, z + 0.06, DARK);
  // The sign
  const line = names.indexOf(name) / names.length, wide = Math.min(w - 1.5, 7), y = 3.02, high = wide / 8;
  if (band) k.box(w + 0.1, 1.05, 0.2, 0, 2.95, z + 0.08, stuff(PLAIN, band));
  const f = z + (band ? 0.24 : 0.14);
  k.box(wide + 0.12, high + 0.12, 0.12, 0, y - 0.06, f - 0.05, DARK); k.side([[-wide / 2, y, f + 0.03], [wide / 2, y, f + 0.03], [wide / 2, y + high, f + 0.03], [-wide / 2, y + high, f + 0.03]], [[0, 1 - line - 1 / names.length], [1, 1 - line - 1 / names.length], [1, 1 - line], [0, 1 - line]], stuff(SIGN));
  if (awning) {
    const a = w / 2 - 0.5, low = 2.35, up = 2.9, out = z + 1.35;
    k.side([[-a, low, out], [a, low, out], [a, up, z + 0.1], [-a, up, z + 0.1]], [[0, 0], [a * 2, 0], [a * 2, 1.4], [0, 1.4]], awning).side([[-a, low - 0.25, out], [a, low - 0.25, out], [a, low, out], [-a, low, out]], [[0, 0], [a * 2, 0], [a * 2, 0.2], [0, 0.2]], awning);
    k.side([[a, low - 0.05, out], [a, low - 0.05, z + 0.1], [a, up, z + 0.1]], [[0, 0], [1, 0], [1, 1]], awning).side([[-a, low - 0.05, z + 0.1], [-a, low - 0.05, out], [-a, up, z + 0.1]], [[0, 0], [1, 0], [1, 1]], awning);
  }
  if (floors > 1) for (let n = 0, many = Math.round(w / 2.6); n < many; n++) { const x = (n - (many - 1) / 2) * (w - 1.4) / many; k.window(x, 4.75, z, 1.15, 1.7).box(1.6, 0.14, 0.2, x, 4.5, z + 0.08, STONE); k.at(0, 0, back, 180, (q) => q.window(x, 4.75, 0, 1.05, 1.5)); }
  // Sides and back: a delivery door, small windows, a bin
  for (const s of [-1, 1]) k.at(s * w / 2, 0, mid, s * 90, (q) => { q.window(-s * 1.4, 1.5, 0, 1.6, 1.2); if (floors > 1) q.window(-1.8, 4.75, 0, 1.1, 1.6).window(1.8, 4.75, 0, 1.1, 1.6); });
  k.at(0, 0, back, 180, (q) => q.box(2.2, 2.5, 0.08, -w / 4, 0, 0.04, METAL).door(w / 6, 0, 0, 1, 2.1, DARK)); if (back > -5) k.box(1.9, 1.3, 1.1, w / 3, 0, back - 1.1, stuff(PLAIN, '#3c5446'));
  // Machines on the roof
  k.box(1.9, 0.95, 1.3, -w / 4, h - 0.55, mid - 0.8, METAL, { lid: stuff(PLAIN, '#6f7171') }).box(1.1, 0.7, 1.1, w / 5, h - 0.55, mid + 0.5, METAL, { lid: stuff(PLAIN, '#6f7171') }).box(0.5, 1.1, 0.5, w / 3, h - 0.55, mid - 1.6, METAL);
  if (parking) {      // from the shop to the street, with lines between the cars
    k.slab(13, 9.45 - z - 1.4, 0, (9.45 + z + 1.4) / 2, TAR, 0.05); k.slab(w, 1.4, 0, z + 0.7, STONE, 0.14);
    for (let n = 0; n <= parking; n++) k.slab(0.1, 4.4, (n - parking / 2) * 3, z + 1.6 + 2.2, LINE, 0.065);
  } else {
    for (const s of [-1, 1]) k.box(1.5, 0.5, 0.6, s * (w / 2 - 1), 0, z + 1.9, stuff(PLAIN, '#6f675c')).box(1.35, 0.55, 0.45, s * (w / 2 - 1), 0.45, z + 1.9, stuff(LEAVES, '#5a7238'), { top: [1.1, 0.25] });
    k.box(1.8, 0.09, 0.5, 0.2, 0.42, z + 0.75, stuff(PLANKS, '#8a6a48')); for (const s of [-0.7, 0.7]) k.box(0.1, 0.42, 0.45, 0.2 + s, 0, z + 0.75, DARK);
  }
  if (tables) for (const [x, y2] of [[-3.4, 5.6], [0.2, 6], [3.5, 5.4]]) { k.box(0.8, 0.05, 0.8, x, 0.72, y2, stuff(PLAIN, '#cbc6ba')).box(0.07, 2.3, 0.07, x, 0, y2, DARK).box(2.2, 0.42, 2.2, x, 2.15, y2, stuff(PLAIN, '#a63d2f'), { top: [0.1, 0.1] }); for (const s of [-0.75, 0.75]) k.box(0.42, 0.45, 0.42, x + s, 0, y2, DARK).box(0.06, 0.45, 0.42, x + s * 1.25, 0.45, y2, DARK); }
  return { cars: Array.from({ length: parking ?? 0 }, (_, n) => [(n - (parking - 1) / 2) * 3, z + 3.9]), door: [0, z + 0.3], greens: parking ? [[-6, -5.6, 'tree']] : [[-5.7, -5.4, 'tree'], [5.6, -5.5, 'bush']] };
}

/** Every kind of shop by its name: { shape, cars, door, greens } */
export function makeStores() {
  paintSigns(names.map((n) => ({ text: KINDS[n].sign, back: LOOKS[n].sign[0], ink: LOOKS[n].sign[1], font: LOOKS[n].sign[2] })));
  return Object.fromEntries(names.map((name) => { const k = new Kit(), more = store(k, name); return [name, { shape: k.done(), ...more }]; }));
}
