// What all scripts share. Each script puts itself in here when it starts: world.game, world.camera, world.tools ...
import { COLS, ROWS, xOf, zOf } from './map.js';

export const world = {};
export const METRE = 0.2;                 // one metre in the world. The engine's soft shade in corners looks best when houses are this small
export const LOT = 14;                    // how wide a square of the map is, in metres
const SQUARE = LOT * METRE;

/** The middle of a square of the map: in metres, and in the world. */
export const middleOf = (i) => [(xOf(i) - (COLS - 1) / 2) * LOT, (zOf(i) - (ROWS - 1) / 2) * LOT];
export const placeOf = (i) => middleOf(i).map((n) => n * METRE);
/** The square under a point in the world: [column, row]. */
export const squareAt = ({ x, z }) => [Math.floor(x / SQUARE + COLS / 2), Math.floor(z / SQUARE + ROWS / 2)];
export const HALF = [COLS * SQUARE / 2, ROWS * SQUARE / 2];

/** A number from 0 to 1 that looks like luck, but is always the same for the same two numbers. */
export const luck = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Soft hills between 0 and 1. */
export function hills(x, z) {
  const a = Math.floor(x), b = Math.floor(z), s = x - a, t = z - b, p = s * s * (3 - 2 * s), q = t * t * (3 - 2 * t);
  return (luck(a, b) * (1 - p) + luck(a + 1, b) * p) * (1 - q) + (luck(a, b + 1) * (1 - p) + luck(a + 1, b + 1) * p) * q;
}
