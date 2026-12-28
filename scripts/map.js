// The map is a chessboard of square lots. Every 7th column and every 3rd row is kept free for streets, so each lot lies at a street.
export const COLS = 43, ROWS = 31;          // how many squares wide and deep the map is
export const BLOCK_WIDE = 7, BLOCK_DEEP = 3;
export const MAIN_ROW = 15;                 // the highway that is there from the beginning. It is so wide that the row on each side of it stays free too
export const NONE = 0, HOMES = 1, SHOPS = 2;   // what a lot is for

export const at = (x, z) => z * COLS + x;
export const xOf = (i) => i % COLS, zOf = (i) => Math.floor(i / COLS);
export const inside = (x, z) => x >= 0 && z >= 0 && x < COLS && z < ROWS;
/** Is this square kept free for a street? */
export const forStreet = (x, z) => x % BLOCK_WIDE === 0 || z % BLOCK_DEEP === 0;
/** Can this square be zoned? */
export const forLot = (x, z) => !forStreet(x, z) && Math.abs(z - MAIN_ROW) > 1;
/** Houses look at the street in front of them: -1 is up the map, 1 is down the map. */
export const facing = (i) => (zOf(i) % BLOCK_DEEP === 1 ? -1 : 1);
