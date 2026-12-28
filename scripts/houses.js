// What the houses look like. Every lot is 14 x 14 metres with its middle at 0, 0, and the street is at the front (+z).
// Paint 1 is the wall, 2 the roof, 3 the front door. Each house picks one of the colours below.
// `cars` is where cars stand (x, z), and `door` where people come out. The street is 9 metres wide, so its edge is 9.5 metres from the middle of the lot.
import { BRICK, LEAVES, PLAIN, PLANKS, RIBS, ROUGH, SIDING } from './surface.js';
import { Kit, TRIM, stuff } from './kit.js';

const CONCRETE = stuff(ROUGH, '#a09c93'), STONE = stuff(ROUGH, '#7f7b74'), DOOR = stuff(RIBS, '#d3d1ca'), HEDGE = stuff(LEAVES, '#4c6331'), FENCE = stuff(PLANKS, '#8f7a60'), WOOD = stuff(PLANKS, '#9c8a72');
const PAINTED = ['#d9d6cd', '#cfc5b0', '#a9adab', '#8d9a8a', '#7f8f9b', '#b9a688', '#c9c9c4', '#64727b', '#a58f78'], BRICKS = ['#8c5140', '#7d4a3c', '#9a6650', '#a07a62'];
const ROOFS = ['#4a4b4d', '#5b5048', '#6a6660', '#3f4246', '#6b5145', '#55504a'], DOORS = ['#6e2a26', '#2d4356', '#39503f', '#7a5a33', '#d6d3ca', '#26282b'];

/** A gable that looks toward the street. */
const frontGable = (k, w, d, x, y, z, high, wall, more) => k.at(x, 0, z, 90, (q) => q.gable(d, w, 0, y, 0, high, wall, more));
const garage = (k, x, z, w = 2.8) => k.box(w + 0.3, 2.45, 0.06, x, 0, z + 0.03, TRIM).box(w, 2.3, 0.05, x, 0.05, z + 0.06, DOOR);
/** From the garage over the sidewalk to the street, and from the front door to the sidewalk. */
const drive = (k, x, z, w = 3.1) => k.slab(w, 9.45 - z, x, (9.45 + z) / 2, CONCRETE);
const path = (k, x, z, w = 1.2) => k.slab(w, 7.4 - z, x, (7.4 + z) / 2, CONCRETE, 0.06);
const chimney = (k, x, z, high) => k.box(0.95, high, 0.75, x, 0, z, stuff(BRICK, '#7d4f40')).box(1.1, 0.14, 0.9, x, high, z, STONE);
const hedge = (k, w, d, x, z, h = 0.9) => k.box(w, h, d, x, 0, z, HEDGE, { top: [w - 0.15, d - 0.15] });
/** A wooden fence around the garden behind the house. */
const fence = (k, from = -1) => { const long = from + 6.8; for (const s of [-1, 1]) k.box(0.07, 1.5, long, s * 6.75, 0, -6.8 + long / 2, FENCE); return k.box(13.5, 1.5, 0.07, 0, 0, -6.8, FENCE); };

const HOUSES = [
  // A long, low house with the garage under the same roof
  { walls: PAINTED, cars: [[-4.2, 5.6]], door: [-1, 2.3], greens: [[4.9, 4.6, 'tree'], [0.7, 2.7, 'bush'], [3.4, 2.7, 'bush'], [5.4, 2.6, 'bush'], [-1, -5.6, 'tree']], build(k) {
    const wall = stuff(SIDING, '', 1);
    k.box(12.4, 0.35, 6.8, 0, 0, -1.4, STONE).box(12.4, 2.75, 6.8, 0, 0.3, -1.4, wall, { open: true }).gable(12.4, 6.8, 0, 3.05, -1.4, 1.9, wall);
    k.box(4.4, 3.05, 1.4, -4.2, 0, 2.4, wall, { open: true }); frontGable(k, 4.4, 4.6, -4.2, 3.05, 0.85, 1.35, wall);
    garage(k, -4.2, 3.1, 3); drive(k, -4.2, 3.1, 3.4);
    k.door(-1, 0.35, 2, 1, 2.1); k.window(1.6, 1.05, 2, 2.2, 1.45).window(4.6, 1.2, 2, 1.5, 1.25); k.slab(1.9, 1.3, -1, 2.6, CONCRETE, 0.3); path(k, -1, 3.2);
    k.at(6.2, 0, -1.4, 90, (q) => q.window(-1.6, 1.2, 0, 1.1, 1.2).window(1.5, 1.2, 0, 1.1, 1.2)); k.at(-6.2, 0, -1.4, -90, (q) => q.window(0.8, 1.3, 0, 1, 1));
    k.at(0, 0, -4.8, 180, (q) => q.window(-4.2, 1.2, 0, 1.4, 1.2).window(0, 0.4, 0, 2.4, 2.1).window(4, 1.2, 0, 1.4, 1.2)); k.slab(4.4, 1.7, 0, -5.7, WOOD, 0.25); chimney(k, 3.4, -2.4, 5.6);
  } },
  // Two floors, everything in line, with a chimney at the side
  { walls: PAINTED, cars: [[5.2, 5.2]], door: [-1.2, 2.5], greens: [[-5, 4.9, 'tree'], [-3.8, 2.8, 'bush'], [-1.9, 2.8, 'bush'], [1.4, 2.8, 'bush'], [-4.6, -5.4, 'tree']], build(k) {
    const wall = stuff(SIDING, '', 1), x = -1.2;
    k.box(9, 0.4, 7, x, 0, -1.4, STONE).box(9, 5.35, 7, x, 0.35, -1.4, wall, { open: true }).gable(9, 7, x, 5.7, -1.4, 2.3, wall);
    for (const n of [-3.2, -1.4, 1.4, 3.2]) k.window(x + n, 1.15, 2.1, 1.05, 1.6); for (const n of [-3.2, -1.4, 0, 1.4, 3.2]) k.window(x + n, 3.95, 2.1, 0.95, 1.35);
    k.door(x, 0.4, 2.1, 1.05, 2.15); frontGable(k, 2.2, 1.3, x, 3.0, 2.7, 0.6, TRIM, { over: 0.15, thick: 0.1 }); for (const s of [-0.9, 0.9]) k.box(0.16, 2.7, 0.16, x + s, 0.3, 3.2, TRIM); k.slab(2.4, 1.5, x, 2.8, STONE, 0.35); path(k, x, 3.5);
    k.at(x - 4.5, 0, -1.4, -90, (q) => q.window(-1.8, 1.2, 0, 1, 1.5).window(1.8, 1.2, 0, 1, 1.5).window(-1.8, 3.95, 0, 1, 1.3).window(1.8, 3.95, 0, 1, 1.3));
    k.at(x + 4.5, 0, -1.4, 90, (q) => q.window(-1.9, 3.95, 0, 1, 1.3).window(1.9, 3.95, 0, 1, 1.3).window(1.9, 1.2, 0, 1, 1.5)); chimney(k, x + 4.85, -1.4, 9);
    k.at(x, 0, -4.9, 180, (q) => q.window(-2.8, 1.2, 0, 1.2, 1.4).window(0.4, 0.45, 0, 2.2, 2.1).window(3, 1.2, 0, 1, 1.4).window(-2.8, 3.95, 0, 1, 1.3).window(0, 3.95, 0, 1, 1.3).window(2.8, 3.95, 0, 1, 1.3));
    drive(k, 5.2, -1.5, 2.8); fence(k, -2.5);
  } },
  // Narrow, with its gable to the street, a porch and a garage that stands back
  { walls: PAINTED, cars: [[4.9, 4.8]], door: [-1.9, 4.4], greens: [[-5.6, 5.6, 'tree'], [-4.6, 4.7, 'bush'], [0.9, 4.7, 'bush'], [5.2, -5.4, 'tree'], [-5.3, -5.6, 'bush']], build(k) {
    const wall = stuff(SIDING, '', 1), x = -1.9;
    k.box(6.8, 0.45, 8.6, x, 0, -1.6, STONE).box(6.8, 5, 8.6, x, 0.4, -1.6, wall, { open: true }); frontGable(k, 6.8, 8.6, x, 5.4, -1.6, 2.6, wall);
    k.slab(6.8, 2, x, 3.7, WOOD, 0.45); k.box(7.2, 0.14, 2.4, x, 2.95, 3.8, TRIM, { top: [7.2, 0.5, -0.95], lid: stuff(PLAIN, '', 2) }); k.side([[x - 3.6, 2.98, 5.02], [x + 3.6, 2.98, 5.02], [x + 3.6, 3.75, 2.65], [x - 3.6, 3.75, 2.65]], [[0, 0], [7.2, 0], [7.2, 2.5], [0, 2.5]], stuff(3, '', 2));
    for (const s of [-3.2, -1.1, 1.1, 3.2]) k.box(0.18, 2.5, 0.18, x + s, 0.45, 4.6, TRIM); for (const [s, w] of [[-2.15, 2], [2.15, 2]]) k.box(w, 0.09, 0.08, x + s, 1.3, 4.6, TRIM);
    k.door(x + 1.6, 0.45, 2.7); k.window(x - 1.2, 1.05, 2.7, 2.1, 1.5); k.window(x - 1.6, 3.85, 2.7, 1.1, 1.4).window(x + 1.6, 3.85, 2.7, 1.1, 1.4).window(x, 6.0, 2.7, 0.8, 0.9); path(k, x, 4.7);
    k.at(x - 3.4, 0, -1.6, -90, (q) => q.window(-2.4, 1.2, 0, 1, 1.4).window(1.6, 1.2, 0, 1, 1.4).window(-2.4, 3.9, 0, 1, 1.3).window(1.6, 3.9, 0, 1, 1.3)); k.at(x + 3.4, 0, -1.6, 90, (q) => q.window(-2.2, 3.9, 0, 1, 1.3).window(1.8, 3.9, 0, 1, 1.3));
    k.at(x, 0, -5.9, 180, (q) => q.window(-1.6, 1.2, 0, 1.2, 1.3).door(1.4, 0.4, 0).window(-1.6, 3.9, 0, 1, 1.3).window(1.6, 3.9, 0, 1, 1.3));
    k.box(3.8, 2.7, 5.6, 4.9, 0, -2.6, wall, { open: true }); frontGable(k, 3.8, 5.6, 4.9, 2.7, -2.6, 1.3, wall); garage(k, 4.9, 0.2); drive(k, 4.9, 0.2);
  } },
  // A brick cottage: rooms under the roof, and a gable at one side
  { walls: BRICKS, cars: [[-5.3, 4.6]], door: [0.6, 2.4], greens: [[5.3, 5.2, 'tree'], [-0.6, 2.6, 'bush'], [4.6, 3.9, 'bush'], [-5.4, -5.3, 'tree'], [0.2, -6, 'bush']], build(k) {
    const wall = stuff(BRICK, '', 1), boards = stuff(SIDING, '#d2cdc0');
    k.box(9.6, 3.1, 7.2, 1.4, 0, -1.6, wall, { open: true }).gable(9.6, 7.2, 1.4, 3.1, -1.6, 3.1, boards);
    k.box(4, 3.1, 1.3, 3.9, 0, 2.6, wall, { open: true }); frontGable(k, 4, 4.6, 3.9, 3.1, 0.95, 2.3, boards);
    k.window(3.9, 0.95, 3.25, 2, 1.6).window(3.9, 3.7, 3.25, 0.9, 1.0); k.window(-1.8, 1.05, 2, 1.6, 1.5); k.door(0.6, 0.2, 2); k.slab(1.8, 1.2, 0.6, 2.6, STONE, 0.18); path(k, 0.6, 3);
    k.box(1.7, 1.5, 2.2, -1.6, 3.9, 0.2, boards, { open: true }); frontGable(k, 1.7, 2.6, -1.6, 5.2, 0.1, 0.75, boards, { over: 0.2, thick: 0.1 }); k.window(-1.6, 4.1, 1.3, 0.9, 1);
    k.at(6.2, 0, -1.6, 90, (q) => q.window(-1.4, 1, 0, 1.1, 1.4).window(1.4, 1, 0, 1.1, 1.4).window(0, 3.7, 0, 1, 1.2)); k.at(-3.4, 0, -1.6, -90, (q) => q.window(1.2, 1, 0, 1.1, 1.4).window(0, 3.7, 0, 1, 1.2));
    k.at(1.4, 0, -5.2, 180, (q) => q.window(-3, 1, 0, 1.3, 1.4).window(0, 0.3, 0, 2, 2.1).window(3, 1, 0, 1.3, 1.4)); chimney(k, -3.6, -2.6, 7.4); drive(k, -5.3, -3, 2.6); hedge(k, 0.7, 6.5, 6.6, 3.6);
  } },
  // Newer: two floors under a roof with four slopes, a wide garage in front
  { walls: ['#d5d0c4', '#c2b59d', '#b5b2ab', '#a3a79f', '#cfcac2'], cars: [[-4.6, 6.5], [-2.1, 6.6]], door: [1.3, 1.4], greens: [[4.8, 5.4, 'tree'], [2.4, 1.9, 'bush'], [4.2, 1.9, 'bush'], [5.6, 1.9, 'bush'], [5.2, -5.7, 'tree']], build(k) {
    const wall = stuff(ROUGH, '', 1);
    k.box(12, 0.3, 6.6, 0, 0, -2.3, STONE).box(12, 5.5, 6.6, 0, 0.2, -2.3, wall, { open: true }).hip(12, 6.6, 0, 5.75, -2.3, 2.1);
    k.box(6, 3, 3.2, -3, 0, 2.5, wall, { open: true }).hip(6, 3.4, -3, 3.05, 2.4, 1.0); garage(k, -3.35, 4.1, 4.6); drive(k, -3.35, 4.1, 5);
    k.door(1.3, 0.3, 1, 1.1, 2.2); k.box(2.1, 0.18, 1.5, 1.3, 2.75, 1.7, TRIM); for (const s of [0.45, 2.15]) k.box(0.2, 2.5, 0.2, s, 0.25, 2.25, TRIM); k.slab(2.2, 1.6, 1.3, 1.8, CONCRETE, 0.25); path(k, 1.3, 2.6);
    k.window(4, 0.85, 1, 2.2, 1.7); for (const n of [-4, -1.4]) k.window(n, 3.95, 1, 1.4, 1.2); k.window(1.3, 3.55, 1, 1.1, 1.6).window(4, 3.7, 1, 1.9, 1.45);
    k.at(6, 0, -2.3, 90, (q) => q.window(-1.5, 1, 0, 1.1, 1.5).window(1.5, 3.8, 0, 1.1, 1.3).window(-1.5, 3.8, 0, 1.1, 1.3)); k.at(-6, 0, -2.3, -90, (q) => q.window(0, 3.8, 0, 1.1, 1.3).window(1.6, 1.1, 0, 1, 1.3));
    k.at(0, 0, -5.6, 180, (q) => q.window(-4, 1, 0, 1.6, 1.4).window(-0.5, 0.3, 0, 2.6, 2.2).window(3.8, 1, 0, 1.4, 1.4).window(-4, 3.8, 0, 1.4, 1.3).window(0, 3.8, 0, 1.4, 1.3).window(3.8, 3.8, 0, 1.4, 1.3)); fence(k, -3);
  } },
];

/** All houses, and all of them once more in a mirror: { shape, walls, cars, door, greens } */
export const makeHouses = () => HOUSES.flatMap(({ build, walls, cars, door, greens }) => {
  const k = new Kit(); build(k);
  const turn = (list) => list.map(([x, ...rest]) => [-x, ...rest]);
  return [{ shape: k.done(), walls, cars, door, greens }, { shape: k.mirrored().done(), walls, cars: turn(cars), door: turn([door])[0], greens: turn(greens) }];
});
export { ROOFS, DOORS };
