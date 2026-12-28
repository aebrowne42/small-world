// Works out which part of the land is on the screen, so that the rest does not have to be drawn. The land is cut into square patches for that.
import * as THREE from 'three';
import { METRE } from './world.js';

const SIDE = 10, WIDE = 256;                       // how big a patch is in the world, and how many there can be next to each other
const AROUND = 9 * METRE;                          // things stick out of their patch by so much, such as half a house
const seen = new Uint8Array(WIDE * WIDE), frustum = new THREE.Frustum(), box = new THREE.Box3(), now = new THREE.Matrix4(), last = new THREE.Matrix4();

export const patchOf = (x, z) => (Math.floor(x / SIDE) + WIDE / 2) * WIDE + Math.floor(z / SIDE) + WIDE / 2;

export const view = {
  stamp: 0,                                        // counts up when other patches come onto the screen
  sees: (patch) => seen[patch] === 1,
  /** Only for tests: draws everything, also what is off the screen, until the camera moves. */
  all(on) { if (on) for (const patch of land.keys()) seen[patch] = 1; },
  /** `sun`: the way its light goes. A house beside the screen can still throw its shadow onto it. */
  look(camera, sun) {
    camera.updateWorldMatrix(true, false);
    now.multiplyMatrices(camera.projectionMatrix, last.copy(camera.matrixWorld).invert());
    if (this.from?.equals(now)) return;
    (this.from ??= new THREE.Matrix4()).copy(now); frustum.setFromProjectionMatrix(now);
    let other = false;
    for (const patch of land.keys()) {
      const x = (Math.floor(patch / WIDE) - WIDE / 2) * SIDE, z = (patch % WIDE - WIDE / 2) * SIDE, high = land.get(patch), far = sun ? high / Math.max(0.2, -sun.y) : 0, sx = sun ? sun.x * far : 0, sz = sun ? sun.z * far : 0;
      box.min.set(x - AROUND + Math.min(0, sx), -1, z - AROUND + Math.min(0, sz)); box.max.set(x + SIDE + AROUND + Math.max(0, sx), high, z + SIDE + AROUND + Math.max(0, sz));
      const is = frustum.intersectsBox(box) ? 1 : 0;
      if (is !== seen[patch]) { seen[patch] = is; other = true; }
    }
    if (other) this.stamp++;
  },
};

/** All patches where something can be, and how high it reaches there. */
const land = new Map();
export function addLand(x, z, high = 4) {
  const patch = patchOf(x, z), before = land.get(patch) ?? 0;
  if (high > before) { land.set(patch, high); view.from = null; }
  return patch;
}

/** Things that stand still, each on its patch. Taking one away or adding one does not touch the others, so a big city costs no more than a small one. */
export class Standing {
  constructor() { this.things = new Map(); this.patches = new Map(); this.stamp = -1; }
  get size() { return this.things.size; }
  put(id, thing, x, z, high) {
    this.take(id);
    const patch = addLand(x, z, high); thing.patch = patch; this.things.set(id, thing);
    if (!this.patches.has(patch)) this.patches.set(patch, new Set());
    this.patches.get(patch).add(thing); this.stamp = -1;
  }
  take(id) {
    const thing = this.things.get(id); if (!thing) return;
    this.things.delete(id); this.patches.get(thing.patch).delete(thing); this.stamp = -1;
  }
  /** Calls `f` for everything on the screen, but only if that is not the same as last time. */
  changed(f) {
    if (this.stamp === view.stamp) return false;
    this.stamp = view.stamp;
    for (const [patch, things] of this.patches) if (seen[patch]) for (const t of things) f(t);
    return true;
  }
}
