// What people, dogs and shopping bags look like, in metres. They look toward +z.
// Paint 1 is the shirt or coat, 2 the trousers, 3 the skin. Each part knows which limb it belongs to, and the graphics card lets the limbs swing.
import { PLAIN, surface } from './surface.js';
import { Kit, stuff } from './kit.js';

export const SKIN = ['#e3b99a', '#d9a883', '#c68c66', '#a56f4b', '#7d5138', '#56372a', '#ecc7ab'];
export const TOPS = ['#8f3f3a', '#35506e', '#d8d4c8', '#4f6a55', '#2f3338', '#b08a4a', '#6d7f8c', '#a3623f', '#5c4668', '#c2b8a3', '#7f8a5b', '#3d6f74'], LEGS = ['#2c3440', '#3d4c63', '#4b463f', '#25272b', '#7a6e5b', '#55606b'];
export const DOGS = ['#6b4a30', '#2a2725', '#b98f5e', '#d9d3c6', '#8a6f55'], BAGS = ['#b08d62', '#c9b48f', '#e2ded2', '#6c7f63'];

/** `hair`: its colour. `long`: long hair. `coat`: how far down the coat goes. `wide`: how broad the shoulders are. `hat`: a cap instead of hair on top. */
function person({ hair, long = false, coat = 0.86, wide = 1, hat = null }) {
  const k = new Kit(), top = stuff(PLAIN, '', 1), legs = stuff(PLAIN, '', 2), skin = stuff(PLAIN, '', 3), shoe = stuff(PLAIN, '#29251f'), locks = stuff(PLAIN, hair), limb = (n, build) => { k.limb = n; build(); k.limb = 0; };
  for (const s of [-1, 1]) {
    limb(s < 0 ? 1 : 2, () => k.tube([[0.09, 0.05, 0.055, s * 0.1], [0.48, 0.06, 0.07, s * 0.1], [0.92, 0.085, 0.1, s * 0.09]], legs, 7).box(0.1, 0.1, 0.27, s * 0.1, 0, 0.045, shoe, { top: [0.08, 0.2, -0.03] }));
    limb(s < 0 ? 3 : 4, () => k.tube([[0.86, 0.036, 0.042, s * 0.27 * wide, 0.05], [1.14, 0.045, 0.05, s * 0.255 * wide], [1.4, 0.058, 0.06, s * 0.225 * wide]], top, 6).tube([[0.77, 0.028, 0.04, s * 0.27 * wide, 0.06], [0.86, 0.034, 0.045, s * 0.27 * wide, 0.05]], skin, 6));
  }
  k.tube([[coat, 0.175 * (coat < 0.8 ? 1.12 : 1), 0.12], [1.02, 0.155, 0.105], [1.22, 0.175 * wide, 0.12], [1.38, 0.2 * wide, 0.11], [1.45, 0.14, 0.085], [1.48, 0.06, 0.06]], top, 10);
  k.tube([[1.44, 0.05, 0.055], [1.53, 0.055, 0.06, 0, 0.01], [1.58, 0.075, 0.09, 0, 0.02], [1.66, 0.08, 0.1, 0, 0.015], [1.73, 0.07, 0.09]], skin, 9);
  if (long) k.tube([[1.38, 0.08, 0.03, 0, -0.085], [1.5, 0.095, 0.06, 0, -0.06], [1.6, 0.095, 0.085, 0, -0.035]], locks, 8);
  k.tube([[1.62, 0.088, 0.08, 0, -0.035], [1.7, 0.09, 0.1, 0, -0.012], [1.765, 0.07, 0.085, 0, -0.005], [1.79, 0.03, 0.04]], hat ? stuff(PLAIN, hat) : locks, 9);
  if (hat) k.box(0.13, 0.015, 0.12, 0, 1.69, 0.13, stuff(PLAIN, hat));
  return k.done();
}
function dog() {
  const k = new Kit(), fur = stuff(PLAIN, '', 1), ring = (z, w, low, high) => [[-w * 0.7, low, z], [-w, (low + high) / 2, z], [-w * 0.6, high, z], [w * 0.6, high, z], [w, (low + high) / 2, z], [w * 0.7, low, z]];
  k.loft([ring(-0.34, 0.07, 0.38, 0.52), ring(-0.25, 0.1, 0.32, 0.56), ring(0.15, 0.115, 0.28, 0.57), ring(0.3, 0.09, 0.36, 0.6)], () => fur, fur);
  k.loft([ring(0.24, 0.06, 0.46, 0.6), ring(0.36, 0.055, 0.6, 0.74)], () => fur).loft([ring(0.3, 0.075, 0.6, 0.78), ring(0.44, 0.07, 0.6, 0.77), ring(0.47, 0.04, 0.6, 0.69), ring(0.58, 0.035, 0.61, 0.67)], () => fur, fur);
  for (const s of [-1, 1]) k.box(0.03, 0.11, 0.07, s * 0.075, 0.67, 0.36, stuff(PLAIN, '#241d18')); k.box(0.035, 0.24, 0.035, 0, 0.5, -0.36, fur, { top: [0.02, 0.02, -0.12] });
  [[-1, 0.2], [1, 0.2], [-1, -0.27], [1, -0.27]].forEach(([s, z], n) => { k.limb = [5, 6, 6, 5][n]; k.box(0.05, 0.4, 0.06, s * 0.07, 0, z, fur, { top: [0.07, 0.09] }); }); k.limb = 0;
  return k.done();
}
const bag = () => { const k = new Kit(); k.limb = 4; k.box(0.13, 0.32, 0.3, 0.3, 0.36, 0.06, stuff(PLAIN, '', 1), { lid: stuff(PLAIN, '#3a3229') }).box(0.02, 0.12, 0.16, 0.3, 0.67, 0.06, stuff(PLAIN, '#3a3229')); return k.done(); };

/** The first four are for everybody, the last two for people who are retired. */
export const makePeople = () => ({
  0: person({ hair: '#3a2a1e', wide: 1.08 }), 1: person({ hair: '#6b4427', long: true, wide: 0.92 }), 2: person({ hair: '#1d1a18', long: true, wide: 0.92, coat: 0.6 }), 3: person({ hair: '#2b221c', wide: 1.08, hat: '#2f4257' }),
  4: person({ hair: '#b9b6b0', wide: 1.05, coat: 0.78 }), 5: person({ hair: '#d6d2ca', wide: 0.92, coat: 0.62 }), dog: dog(), bag: bag(),
});

// How the limbs swing. 1 and 2 are the legs, 3 and 4 the arms, 5 and 6 the legs of a dog. `stride.x` is where in the step they are, `stride.y` whether they walk (1) or stand (0).
const SWING = `
  if (look.z > 0.5) {
    float side = mod(look.z, 2.0) < 0.5 ? 1.0 : -1.0, wave = sin(stride.x) * side * stride.y; bool leg = look.z < 2.5, arm = look.z > 2.5 && look.z < 4.5;
    float joint = leg ? 0.9 : arm ? 1.38 : 0.4, angle = wave * (leg ? 0.52 : arm ? -0.42 : 0.55); vec2 from = transformed.yz;
    if (leg && from.x < 0.48) { float k = max(0.0, cos(stride.x) * side) * stride.y * 0.85; vec2 d = from - vec2(0.48, 0.0); from = vec2(0.48, 0.0) + vec2(d.x * cos(k) + d.y * sin(k), d.y * cos(k) + d.x * sin(k)); }
    vec2 d = from - vec2(joint, 0.0); transformed.yz = vec2(joint, 0.0) + vec2(d.x * cos(angle) + d.y * sin(angle), d.y * cos(angle) - d.x * sin(angle));
  }`;
export const walking = () => surface('city people', { vertexTop: 'attribute vec2 stride;', shape: SWING });
