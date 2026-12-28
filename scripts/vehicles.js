// What cars, vans and trucks look like, in metres. They look toward -z. How long each one is has to fit CARS in traffic.js.
// Paint 1 is the colour, paint 2 the rear lights (brighter when it brakes), paint 3 says whether it blinks: red part for left, green part for right.
import { BLINK, GLASS, LAMP, PLAIN, RIBS } from './surface.js';
import { Kit, stuff } from './kit.js';

export const CAR_COLORS = ['#c9cbcc', '#e4e3de', '#2b2d30', '#5a5f63', '#8d9296', '#7a1f1d', '#26405c', '#3f5145', '#8b7a5f', '#1d2836'], VAN_COLORS = ['#dcdcd8', '#dcdcd8', '#c9c4b6', '#3d5a78', '#7a4a35', '#4f6a58'];
const BODY = stuff(PLAIN, '', 1), DARK = stuff(PLAIN, '#17181a'), STEEL = stuff(PLAIN, '#8b8f92'), PANE = { kind: GLASS, color: '#fff', paint: 2, size: [9, 9] };

/** One slice through the body: z, half width, lower and upper edge. */
const slice = ([z, w, low, high]) => [[-w * 0.94, low, z], [-w, low + 0.2, z], [-w, high - 0.13, z], [-w * 0.86, high, z], [w * 0.86, high, z], [w, high - 0.13, z], [w, low + 0.2, z], [w * 0.94, low, z]];
/** One slice through the windows: z, half width below and above, lower and upper edge. */
const cabin = ([z, a, b, low, high]) => [[-a, low, z], [-b, high - 0.05, z], [-b * 0.86, high, z], [b * 0.86, high, z], [b, high - 0.05, z], [a, low, z]];
/** Windows all around. `roof`: which parts have a roof of metal and not a window on top. */
const windows = (k, rings, roof, blind = []) => k.loft(rings.map(cabin), (r, s) => (s === 1 || s === 3 || (s === 2 && roof.includes(r)) || (s !== 2 && blind.includes(r)) ? BODY : PANE));
function lights(k, front, back, w, y, high = 0.13) {
  for (const s of [-1, 1]) {
    k.box(0.34, high, 0.06, s * (w - 0.24), y, front, stuff(PLAIN, '#e9e7dc')).box(0.3, high + 0.03, 0.06, s * (w - 0.22), y + 0.08, back, stuff(LAMP, '', 2));
    k.limb = s < 0 ? 1 : 2; k.box(0.1, high, 0.08, s * (w - 0.02), y, front + 0.04, stuff(BLINK)).box(0.1, high, 0.08, s * (w - 0.02), y + 0.08, back - 0.03, stuff(BLINK)); k.limb = 0;
  }
  return k;
}
const wheels = (k, x, places, r) => { for (const z of places) for (const s of [-1, 1]) k.wheel(s * x, z, r); return k; };
const mirrors = (k, x, y, z) => { for (const s of [-1, 1]) k.box(0.2, 0.13, 0.1, s * x, y, z, BODY); return k; };

const SHAPES = {
  sedan(k) {
    k.loft([[-2.25, 0.7, 0.36, 0.62], [-2.12, 0.84, 0.25, 0.74], [-1.65, 0.9, 0.2, 0.83], [-0.9, 0.91, 0.2, 0.94], [1.35, 0.91, 0.2, 0.98], [1.95, 0.88, 0.22, 0.95], [2.16, 0.83, 0.28, 0.9], [2.25, 0.74, 0.4, 0.76]].map(slice), () => BODY, BODY);
    windows(k, [[-0.95, 0.79, 0.77, 0.92, 0.95], [-0.12, 0.8, 0.64, 0.93, 1.42], [0.78, 0.8, 0.63, 0.95, 1.43], [1.55, 0.78, 0.72, 0.95, 0.98]], [1]);
    k.box(1.1, 0.16, 0.04, 0, 0.42, -2.25, DARK); lights(k, -2.17, 2.2, 0.84, 0.56); mirrors(k, 0.94, 0.94, -0.6); wheels(k, 0.92, [-1.4, 1.38]);
  },
  wagon(k) {
    k.loft([[-2.35, 0.74, 0.4, 0.74], [-2.22, 0.88, 0.3, 0.88], [-1.75, 0.94, 0.25, 0.97], [-1.05, 0.95, 0.25, 1.05], [1.9, 0.95, 0.25, 1.08], [2.22, 0.92, 0.28, 1.04], [2.35, 0.82, 0.42, 0.9]].map(slice), () => BODY, BODY);
    windows(k, [[-1.1, 0.84, 0.81, 1.03, 1.06], [-0.3, 0.85, 0.7, 1.04, 1.64], [1.7, 0.85, 0.7, 1.05, 1.63], [2.18, 0.83, 0.76, 1.04, 1.1]], [1]);
    for (const s of [-1, 1]) k.box(0.05, 0.05, 1.9, s * 0.6, 1.66, 0.7, DARK);
    k.box(1.2, 0.2, 0.04, 0, 0.5, -2.35, DARK); lights(k, -2.27, 2.3, 0.88, 0.66); mirrors(k, 0.98, 1.06, -0.75); wheels(k, 0.96, [-1.45, 1.42], 0.36);
  },
  pickup(k) {
    k.loft([[-2.65, 0.8, 0.48, 0.92], [-2.55, 0.93, 0.4, 1.02], [-1.9, 0.98, 0.35, 1.1], [-1.2, 0.98, 0.35, 1.14], [2.55, 0.98, 0.38, 1.14], [2.65, 0.94, 0.45, 1.1]].map(slice), () => BODY, BODY);
    windows(k, [[-1.25, 0.86, 0.84, 1.12, 1.15], [-0.55, 0.87, 0.72, 1.13, 1.78], [0.55, 0.87, 0.72, 1.13, 1.78], [0.72, 0.86, 0.78, 1.13, 1.2]], [1]);
    k.box(1.5, 0.02, 1.72, 0, 1.135, 1.68, DARK); k.box(1.2, 0.26, 0.04, 0, 0.6, -2.66, DARK); lights(k, -2.58, 2.62, 0.92, 0.78); mirrors(k, 1.02, 1.16, -0.9); wheels(k, 0.99, [-1.7, 1.7], 0.39);
  },
  van(k) {
    k.loft([[-2.85, 0.8, 0.42, 0.9], [-2.72, 0.95, 0.32, 1.1], [-2.1, 1, 0.28, 1.28], [2.75, 1, 0.3, 1.3], [2.85, 0.96, 0.36, 1.28]].map(slice), () => BODY, BODY);
    windows(k, [[-2.2, 0.92, 0.88, 1.26, 1.29], [-1.45, 0.98, 0.84, 1.27, 2.3], [-0.7, 0.98, 0.86, 1.27, 2.36], [2.75, 0.98, 0.86, 1.28, 2.36], [2.84, 0.96, 0.84, 1.28, 2.28]], [1, 2, 3], [2, 3]);
    k.loft([[2.84, 0.96, 0.84, 1.28, 2.28], [2.85, 0.96, 0.84, 1.28, 2.28]].map(cabin), () => BODY, BODY);
    k.box(1.2, 0.2, 0.04, 0, 0.6, -2.85, DARK); lights(k, -2.76, 2.84, 0.94, 0.78); mirrors(k, 1.06, 1.4, -1.6); wheels(k, 1.01, [-1.85, 1.75], 0.36);
  },
  truck(k) {
    k.loft([[-4.3, 1.02, 0.5, 1.5], [-4.15, 1.12, 0.45, 1.6], [-2.5, 1.12, 0.45, 1.62]].map(slice), () => BODY, BODY);
    windows(k, [[-4.2, 1.02, 1, 1.56, 1.62], [-3.85, 1.04, 0.96, 1.58, 2.5], [-2.5, 1.04, 0.96, 1.58, 2.52]], [1]); k.box(1.9, 0.95, 0.03, 0, 1.6, -2.49, BODY);
    k.box(2.4, 2.7, 6.6, 0, 0.95, 1, stuff(RIBS, '#d6d5cf')).box(2.1, 0.3, 6.4, 0, 0.62, 1, DARK); lights(k, -4.22, 4.3, 1.06, 0.72); mirrors(k, 1.24, 1.8, -3.9); wheels(k, 1.13, [-3.3, 2.4, 3.4], 0.46);
  },
  semi(k) {
    k.loft([[-8.25, 0.95, 0.6, 1.5], [-8.05, 1.1, 0.5, 1.7], [-6.7, 1.18, 0.5, 1.85], [-4.4, 1.2, 0.5, 1.85]].map(slice), () => BODY, BODY);
    windows(k, [[-6.8, 1.06, 1.02, 1.8, 1.86], [-6.4, 1.1, 1, 1.82, 2.85], [-5.7, 1.1, 1, 1.82, 3], [-4.4, 1.1, 1, 1.82, 3.3]], [1, 2], [2]); k.box(2, 1.4, 0.03, 0, 1.85, -4.39, BODY);
    k.box(2.5, 2.85, 12.2, 0, 1.15, 2.15, stuff(RIBS, '#dad9d4')).box(1.2, 0.3, 11.4, 0, 0.85, 1.9, DARK).box(1.8, 0.35, 3.4, 0, 0.55, -4.6, DARK);
    for (const s of [-1, 1]) k.box(0.45, 0.45, 1.2, s * 1, 0.5, -5.3, STEEL); lights(k, -8.12, 8.24, 1.1, 0.78); mirrors(k, 1.34, 2, -6.4); wheels(k, 1.18, [-7.3, -4.9, -3.8, 6.2, 7.3], 0.5);
  },
};
export const makeVehicles = () => Object.fromEntries(Object.entries(SHAPES).map(([name, build]) => { const k = new Kit(); build(k); return [name, k.done()]; }));
