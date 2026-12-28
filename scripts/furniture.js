// Puts all furniture of family homes together. What each piece looks like is in furniture-home.js, furniture-fun.js and furniture-garden.js, made of the building blocks in parts.js.
import { SHAPES as FUN } from './furniture-fun.js';
import { SHAPES as GARDEN } from './furniture-garden.js';
import { SHAPES as HOME } from './furniture-home.js';
import { Kit } from './kit.js';
import { dark, one, pane, steel, two } from './parts.js';
import { fence } from './shell.js';
import { GLASS } from './surface.js';

/** All shapes by their name in the catalog. `tv on` is the TV while somebody watches. A shower gets milky glass and a bathtub gets foam while somebody is in there. */
export function makeFurniture() {
  const SHAPES = { ...HOME, ...FUN, ...GARDEN }, make = (build, on) => { const k = new Kit(); build(k, on); return k.done(); };
  return { ...Object.fromEntries(Object.entries(SHAPES).map(([id, build]) => [id, make(build)])), ...Object.fromEntries(['tv', 'walltv', 'shower', 'tub', 'oldtub', 'guitar', 'weights'].map((id) => [`${id} on`, make(SHAPES[id], true)])) };
}
/** Doors, which swing open when somebody comes. The hinge is at 0, and the door reaches to +x. A garage door goes up. Paint 1 is the colour of the doors, 2 that of the frames. */
export function makeLeaves() {
  const door = new Kit(), glassy = new Kit(), front = new Kit(), garage = new Kit(), gate = new Kit(), w = 0.9; for (const k of [door, front]) { k.box(w, 2.05, 0.045, w / 2, 0.02, 0, one); for (const s of [-1, 1]) k.box(0.1, 0.02, 0.05, w - 0.1, 1.02, s * 0.045, steel); }
  for (const s of [-1, 1]) { for (const [y, h] of [[0.2, 0.75], [1.08, 0.8]]) door.box(w - 0.26, h, 0.012, w / 2, y, s * 0.022, one); front.box(w - 0.3, 0.8, 0.012, w / 2, 0.2, s * 0.022, one); front.at(w / 2, 0, 0, s > 0 ? 0 : 180, (q) => pane(q.box(0.52, 0.68, 0.012, 0, 1.2, 0.022, two), 0.44, 0.6, 0, 1.24, 0.03, GLASS)); }
  for (const x of [0.04, w - 0.04]) glassy.box(0.08, 2.08, 0.045, x, 0.02, 0, two); glassy.box(w, 0.08, 0.045, w / 2, 0.02, 0, two).box(w, 0.08, 0.045, w / 2, 2.02, 0, two); for (const t of [0, 180]) glassy.at(w / 2, 0, 0, t, (q) => pane(q, w - 0.16, 1.92, 0, 0.1, 0.01, GLASS));
  garage.box(1, 2.16, 0.04, 0.45, 0.02, 0, two); for (let y = 0.4; y < 2; y += 0.42) garage.box(1, 0.02, 0.05, 0.45, y, 0, dark);
  gate.at(0.45, 0, 0, 0, (q) => fence(q, 25, two)); return { door: door.done(), glass: glassy.done(), front: front.done(), garage: garage.done(), gate: gate.done() };
}
