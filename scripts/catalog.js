// What a family home is built of: walls, doors, windows, fences, floors, paints and roofs. The furniture is in items.js. No pictures in here.
// The numbers are what the plan of a house saves, so new things always go to the end of a list.
export { GROUPS, ITEMS } from './items.js';

export const WALL = 1;
// What can stand on an edge instead of just wall. `wide` is the hole, between the heights `from` and `to`.
//   door   people walk through      joins   grows together with the same thing beside it      low   not a wall: so high, and it does not make a room      gate   a door in a fence
export const OPENINGS = {
  2: { name: 'Door', door: true, wide: 0.92, from: 0, to: 2.08 }, 3: { name: 'Window', wide: 0.84, from: 0.95, to: 2.15 }, 4: { name: 'Tall window', wide: 0.84, from: 0.35, to: 2.15 },
  5: { name: 'Glass door', door: true, glass: true, joins: true, wide: 0.92, from: 0, to: 2.12 }, 6: { name: 'Archway', door: true, arch: true, joins: true, wide: 0.92, from: 0, to: 2.2 }, 7: { name: 'Small window', wide: 0.6, from: 1.45, to: 2.15 },
  8: { name: 'Glass wall', joins: true, wide: 0.92, from: 0.1, to: 2.45 }, 9: { name: 'Window band', joins: true, wide: 0.92, from: 1.5, to: 2.15 }, 10: { name: 'Round window', round: true, wide: 0.66, from: 1.2, to: 1.86 },
  11: { name: 'Lattice window', lattice: true, wide: 0.84, from: 0.9, to: 2.15 }, 12: { name: 'Front door', door: true, panes: true, wide: 0.92, from: 0, to: 2.12 }, 13: { name: 'Window with shutters', shutters: true, wide: 0.56, from: 0.95, to: 2.15 },
  14: { name: 'Garage door', door: true, garage: true, joins: true, wide: 0.92, from: 0, to: 2.2 }, 15: { name: 'Wide window', joins: true, wide: 0.92, from: 0.9, to: 2.15 },
  20: { name: 'Half wall', low: 1, solid: true }, 21: { name: 'Picket fence', low: 0.95 }, 22: { name: 'Wooden fence', low: 1.75 }, 23: { name: 'Iron railing', low: 1 }, 24: { name: 'Glass railing', low: 1 }, 25: { name: 'Garden gate', door: true, gate: true, low: 0.95 }, 26: { name: 'Stone wall', low: 0.7, solid: true, stone: true },
};
/** How high the walls of a floor can be, and how thick the floor between two storeys is. */
export const HEIGHTS = [2.7, 3.1, 3.6], SLAB = 0.25, RAISE = [0, 0.3, 0.6], STOREYS = ['Ground floor', 'Upper floor', 'Top floor'];

// Surfaces have the names from surface.js. Number 0 is always "nothing", the first one here is number 1
const list = (all) => all.map(([name, kind, color, group]) => ({ name, kind, color, group }));
export const FLOORS = list([
  ['Oak', 'PARQUET', '#a67c4f', 'Wood'], ['Dark wood', 'PARQUET', '#5e4231', 'Wood'], ['Light wood', 'PARQUET', '#c9ad84', 'Wood'], ['White tiles', 'TILES', '#cfd0cb', 'Tiles'], ['Grey tiles', 'TILES', '#8b8f90', 'Tiles'], ['Terracotta', 'TILES', '#a5694a', 'Tiles'], ['Beige carpet', 'CLOTH', '#b5a78e', 'Carpet'], ['Blue carpet', 'CLOTH', '#5d7183', 'Carpet'], ['Wooden deck', 'PLANKS', '#9c7f5c', 'Garden'], ['Garden path', 'TILES', '#a09c93', 'Garden'],
  ['Herringbone', 'HERRING', '#a87f54', 'Wood'], ['Dark herringbone', 'HERRING', '#63463a', 'Wood'], ['Grey wood', 'PARQUET', '#8f877b', 'Wood'], ['White wood', 'PARQUET', '#d3cdc0', 'Wood'], ['Black and white', 'CHECKER', '#d5d3cb', 'Tiles'], ['Green checks', 'CHECKER', '#a9b8a4', 'Tiles'], ['White marble', 'MARBLE', '#d8d8d4', 'Tiles'], ['Dark marble', 'MARBLE', '#4a4d50', 'Tiles'], ['Small blue tiles', 'MOSAIC', '#7f9cab', 'Tiles'], ['Small white tiles', 'MOSAIC', '#d3d5d2', 'Tiles'],
  ['Grey carpet', 'CLOTH', '#8d8b87', 'Carpet'], ['Red carpet', 'CLOTH', '#8c4a3f', 'Carpet'], ['Green carpet', 'CLOTH', '#6e7d62', 'Carpet'], ['Concrete', 'ROUGH', '#9b9a95', 'Tiles'], ['Flagstones', 'STONE', '#9a958a', 'Garden'], ['Gravel', 'GRAVEL', '#a39c8e', 'Garden'], ['Dark deck', 'PLANKS', '#6d5642', 'Garden'], ['Grey deck', 'PLANKS', '#8b857a', 'Garden'], ['Red bricks', 'BRICK', '#8c5140', 'Garden'], ['Sand', 'ROUGH', '#c9b48c', 'Garden'], ['Soil', 'GRAVEL', '#4f3b2b', 'Garden'],
  ['Pool', 'WATER', '#4d9db0', 'Water'], ['Pond', 'WATER', '#3f5f55', 'Water'],
]);
/** People cannot walk here, but they can swim. */
export const isWater = (floor) => FLOORS[floor - 1]?.kind === 'WATER';
export const PAINTS = list([
  ['White', 'ROUGH', '#dcd9d0', 'Paint'], ['Cream', 'ROUGH', '#d8caa9', 'Paint'], ['Sage', 'ROUGH', '#a3ae95', 'Paint'], ['Sky', 'ROUGH', '#a3b5c0', 'Paint'], ['Warm grey', 'ROUGH', '#a9a298', 'Paint'], ['Terracotta', 'ROUGH', '#b97e61', 'Paint'], ['Night blue', 'ROUGH', '#3f5163', 'Paint'], ['Blue stripes', 'PAPER', '#b3bfc4', 'Wallpaper'], ['Yellow stripes', 'PAPER', '#d3c089', 'Wallpaper'], ['White tiles', 'TILES', '#d3d5d2', 'Tiles'], ['Wood', 'PLANKS', '#a98a62', 'Wood'], ['Brick', 'BRICK', '#94614c', 'Stone'],
  ['Rose', 'ROUGH', '#cba79c', 'Paint'], ['Mustard', 'ROUGH', '#c09a4c', 'Paint'], ['Forest', 'ROUGH', '#4c5f4e', 'Paint'], ['Plum', 'ROUGH', '#6a5163', 'Paint'], ['Charcoal', 'ROUGH', '#4a4c4e', 'Paint'], ['Lavender', 'ROUGH', '#b3acc0', 'Paint'], ['Green stripes', 'PAPER', '#aab79c', 'Wallpaper'], ['Rose stripes', 'PAPER', '#d0b3ab', 'Wallpaper'], ['Dots', 'DOTS', '#c9c2b0', 'Wallpaper'], ['Blue dots', 'DOTS', '#9fb0bd', 'Wallpaper'], ['Leaves', 'FERN', '#b9c0a8', 'Wallpaper'], ['Dark leaves', 'FERN', '#4a5f58', 'Wallpaper'],
  ['Panels, white', 'PANELS', '#d8d5cc', 'Wood'], ['Panels, blue', 'PANELS', '#7f919c', 'Wood'], ['Panels, green', 'PANELS', '#8a9880', 'Wood'], ['Dark wood', 'PLANKS', '#5e4a38', 'Wood'], ['Blue tiles', 'MOSAIC', '#7f9cab', 'Tiles'], ['Green tiles', 'MOSAIC', '#8fa595', 'Tiles'], ['Marble', 'MARBLE', '#d8d8d4', 'Tiles'], ['White brick', 'BRICK', '#c9c4b8', 'Stone'], ['Stone', 'STONE', '#a09a8c', 'Stone'], ['Concrete', 'ROUGH', '#96958f', 'Stone'],
]);
export const OUTSIDES = list([
  ['White boards', 'SIDING', '#d9d6cd', 'Boards'], ['Blue-grey boards', 'SIDING', '#7f8f9b', 'Boards'], ['Sage boards', 'SIDING', '#8d9a8a', 'Boards'], ['Sand boards', 'SIDING', '#b9a688', 'Boards'], ['Dark boards', 'SIDING', '#4c565c', 'Boards'], ['Red brick', 'BRICK', '#8c5140', 'Stone'], ['Brown brick', 'BRICK', '#7a5546', 'Stone'], ['Light plaster', 'ROUGH', '#d5d0c4', 'Plaster'], ['Ochre plaster', 'ROUGH', '#c2a673', 'Plaster'], ['Grey plaster', 'ROUGH', '#9ea09c', 'Plaster'],
  ['Red boards', 'SIDING', '#7d3f36', 'Boards'], ['Yellow boards', 'SIDING', '#c9b071', 'Boards'], ['Upright wood', 'PLANKS', '#9c7a55', 'Boards'], ['Dark upright wood', 'PLANKS', '#4f4036', 'Boards'], ['White brick', 'BRICK', '#c4beb1', 'Stone'], ['Natural stone', 'STONE', '#9a958a', 'Stone'], ['Logs', 'LOGS', '#8f6b47', 'Boards'], ['Rose plaster', 'ROUGH', '#c9a392', 'Plaster'], ['Dark plaster', 'ROUGH', '#55585a', 'Plaster'], ['Concrete', 'ROUGH', '#a3a29c', 'Plaster'],
]);
/** One side of a wall can have a surface of its own: `p` and a number is a paint, `o` and a number something for outside. */
export const skinFor = (id) => (id[0] === 'p' ? PAINTS[Number(id.slice(1)) - 1] : OUTSIDES[Number(id.slice(1))]) ?? PAINTS[0];

export const ROOFS = [['Hip roof', 'hip'], ['Gable roof', 'gable'], ['Gable, turned', 'turned'], ['Flat roof', 'flat'], ['One slope', 'shed'], ['One slope, turned', 'shed2']].map(([name, style]) => ({ name, style }));
export const PITCHES = [['Low', 0.35], ['Normal', 0.62], ['Steep', 0.95]].map(([name, slope]) => ({ name, slope }));
export const ROOF_COLORS = list([['Dark shingles', 'SHINGLES', '#4a4b4d'], ['Brown shingles', 'SHINGLES', '#5b5048'], ['Red shingles', 'SHINGLES', '#7a4a3a'], ['Grey shingles', 'SHINGLES', '#6a6660'], ['Blue shingles', 'SHINGLES', '#3f4a52'], ['Clay tiles', 'CLAY', '#a0583c'], ['Dark tiles', 'CLAY', '#4b4644'], ['Brown tiles', 'CLAY', '#7a5240'], ['Grey metal', 'SEAMS', '#85898b'], ['Dark metal', 'SEAMS', '#3b3f42'], ['Green metal', 'SEAMS', '#5a7264'], ['Straw', 'STRAW', '#a08a5c']]);
/** The colour of window frames and gutters, and of the doors. */
export const TRIMS = [['White', '#cfccc4'], ['Black', '#2b2d2f'], ['Wood', '#7d5a3c'], ['Grey', '#7f8486'], ['Green', '#4f6255']].map(([name, color]) => ({ name, color }));
export const DOORS = [['Brown', '#5d3b30'], ['White', '#cdc7ba'], ['Red', '#7d3a34'], ['Blue', '#3f5568'], ['Green', '#46594b'], ['Black', '#2b2d2f'], ['Yellow', '#b98f45'], ['Oak', '#a57c50']].map(([name, color]) => ({ name, color }));
export const RAILS = [['Wood', 21], ['Iron', 23], ['Glass', 24]].map(([name, what]) => ({ name, what }));
