// Streets come by themselves: around every lot that has been zoned, and then the shortest way to the highway.
import { COLS, MAIN_ROW, NONE, ROWS, at, forLot, forStreet, inside, xOf, zOf } from './map.js';

const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];   // north, east, south, west

/** The highway, which is always there. */
const mainRoad = () => Array.from({ length: COLS }, (_, x) => at(x, MAIN_ROW));

/** The squares with a street next to this one. */
function* nextTo(i) {
  for (const [dx, dz] of SIDES) { const x = xOf(i) + dx, z = zOf(i) + dz; if (inside(x, z) && forStreet(x, z)) yield at(x, z); }
}

/**
 * All squares that need a street. `before` are the streets that are there already: they stay, so nothing jumps around while you zone.
 * `own` are the roads that you have built yourself (ownroads.js). Streets keep out of their way, but use them as a connection.
 * Gives { streets, joined, nodes }: `joined` says whether all of them have a way to the highway, `nodes` which nodes of your roads do.
 */
export function layStreets(zone, before = [], own = null) {
  const streets = new Set([...mainRoad(), ...before, ...(own?.squares ?? [])]), blocked = (i) => own?.covered.has(i) && !streets.has(i);
  for (let i = 0; i < zone.length; i++) {
    if (zone[i] === NONE) continue;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const x = xOf(i) + dx, z = zOf(i) + dz; if (inside(x, z) && forStreet(x, z) && !blocked(at(x, z))) streets.add(at(x, z)); }
  }
  // Whatever has no way to the highway yet gets the shortest one
  const joined = new Set(), nodes = new Set(), groups = own?.groups() ?? [];
  const join = (from) => {
    const todo = [from]; joined.add(from);
    while (todo.length) {
      const i = todo.pop();
      for (const n of nextTo(i)) if (streets.has(n) && !joined.has(n)) { joined.add(n); todo.push(n); }
      for (const g of groups) if (!nodes.has(g.nodes[0]) && g.squares.includes(i)) { for (const n of g.nodes) nodes.add(n); for (const n of g.squares) if (!joined.has(n)) { joined.add(n); todo.push(n); } }      // over your road to all other places where it ends
    }
  };
  join(at(0, MAIN_ROW));
  while (joined.size < streets.size) {
    const cameFrom = new Map([...joined].map((i) => [i, -1])), todo = [...joined];
    let found = -1;
    for (let k = 0; k < todo.length && found < 0; k++) for (const n of nextTo(todo[k])) {
      if (cameFrom.has(n) || blocked(n)) continue;
      cameFrom.set(n, todo[k]); todo.push(n);
      if (streets.has(n)) { found = n; break; }
    }
    if (found < 0) break;
    for (let i = found; i >= 0; i = cameFrom.get(i)) streets.add(i);
    join(found);
  }
  return { streets, joined: joined.size === streets.size, nodes };
}
/** Lots where a street can still come to. Without roads of your own that is every lot. */
export function openLots(streets, own) {
  const out = new Set(), { covered } = own, seen = new Set(own.roads.size ? streets : []), todo = [...seen];
  while (todo.length) for (const n of nextTo(todo.pop())) if (!seen.has(n) && !covered.has(n)) { seen.add(n); todo.push(n); }
  for (let z = 0; z < ROWS; z++) for (let x = 0; x < COLS; x++) {
    if (!forLot(x, z) || covered.has(at(x, z))) continue;
    let ok = true; if (own.roads.size) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (forStreet(x + dx, z + dz) && !seen.has(at(x + dx, z + dz))) ok = false;
    if (ok) out.add(at(x, z));
  }
  return out;
}

/** Which sides of a street square go on? 1 north, 2 east, 4 south, 8 west, added up. */
export function waysOf(streets, i) {
  let ways = 0;
  SIDES.forEach(([dx, dz], n) => {
    const x = xOf(i) + dx, z = zOf(i) + dz;
    if (zOf(i) === MAIN_ROW && dz === 0 && !inside(x, z)) ways |= 1 << n;       // the highway leads out of the map
    else if (inside(x, z) && streets.has(at(x, z))) ways |= 1 << n;
  });
  return ways;
}
