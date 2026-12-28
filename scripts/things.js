// Small things: street lamps, traffic lights, and what stands on a lot while somebody builds there. Cars are in vehicles.js.
import { LAMP, PLAIN, PLANKS, ROUGH } from './surface.js';
import { Kit, stuff } from './kit.js';

/** Stands at the edge of the street and reaches over it, toward +z. */
function lamp() {
  const k = new Kit(), steel = stuff(PLAIN, '#5d6163');
  return k.box(0.3, 0.4, 0.3, 0, 0, 0, stuff(ROUGH, '#8d8a83')).box(0.14, 6.6, 0.14, 0, 0.3, 0, steel, { top: [0.09, 0.09] }).box(0.08, 0.08, 1.8, 0, 6.8, 0.8, steel).box(0.28, 0.12, 0.7, 0, 6.72, 1.8, stuff(PLAIN, '#3c3f41')).done();
}

/** Where the lamps of a traffic light hang: how far along its arm, for the highway and for a side street. The arm goes to +z, and the lights look to +x. */
export const HEADS = { road: [4.9, 8.5, 12.1], side: [5.45] }, HEAD_HIGH = 5.5;
function signal(heads) {
  const k = new Kit(), steel = stuff(PLAIN, '#4c5154'), black = stuff(PLAIN, '#17191b'), far = heads.at(-1) + 0.4;
  k.box(0.6, 0.35, 0.6, 0, 0, 0, stuff(ROUGH, '#8d8a83')).box(0.26, 7, 0.26, 0, 0.3, 0, steel, { top: [0.18, 0.18] }).box(0.14, 0.16, far, 0, 6.75, far / 2, steel);
  for (const z of heads) k.box(0.34, 1.5, 0.5, 0.12, HEAD_HIGH - 0.2, z, black).box(0.05, 1.8, 0.8, -0.06, HEAD_HIGH - 0.35, z, black);
  return k.done();
}
/** One lamp that is on. It looks to +x. */
const lens = () => new Kit().box(0.06, 0.4, 0.4, 0.3, 0, 0, stuff(LAMP, '', 1)).done();

/** Bare earth with a concrete floor, wood in stacks and a container for rubbish. */
function site() {
  const k = new Kit(), wood = stuff(PLANKS, '#b39264');
  k.slab(11, 8.4, 0, -1.4, stuff(ROUGH, '#9b978e'), 0.22);
  k.box(3.4, 0.7, 1.3, -4, 0, 5.2, wood).box(2.6, 0.45, 1.2, -3.8, 0.7, 5.2, wood).box(1.2, 0.9, 1.2, 0.2, 0, 5.3, stuff(ROUGH, '#8a5a47'));
  return k.box(3.6, 1.35, 1.8, 4.4, 0, 5.2, stuff(PLAIN, '#a0522b'), { top: [4, 2], lid: stuff(ROUGH, '#5c554b') }).done();
}
/** The wooden skeleton of a house. It grows out of the floor. */
function frame() {
  const k = new Kit(), wood = stuff(PLANKS, '#c4a271'), beam = (w, h, d, x, y, z) => k.box(w, h, d, x, y, z, wood);
  for (const floor of [0, 2.7]) {
    for (let x = -5; x <= 5; x += 1.25) for (const z of [-5, 2.2]) beam(0.12, 2.6, 0.12, x, 0.2 + floor, z);
    for (let z = -3.8; z <= 1.2; z += 1.25) for (const x of [-5, 5, 0]) beam(0.12, 2.6, 0.12, x, 0.2 + floor, z);
    for (const z of [-5, 2.2]) beam(10.2, 0.14, 0.16, 0, 2.75 + floor, z);
    for (const x of [-5, 0, 5]) beam(0.16, 0.14, 7.3, x, 2.75 + floor, -1.4);
  }
  for (let x = -4.4; x <= 4.4; x += 1.1) beam(0.1, 0.2, 7.2, x, 2.8, -1.4);
  return k.done();
}
export const makeThings = () => ({ lamp: lamp(), site: site(), frame: frame() });
export const makeSignals = () => ({ road: signal(HEADS.road), side: signal(HEADS.side), lens: lens() });
