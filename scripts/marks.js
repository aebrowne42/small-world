// See-through shapes that show what you are about to build: walls, floors, the place where a table would stand, and the lines of the lot.
import * as THREE from 'three';
import { HALF, SIDE } from './plan.js';
import { METRE } from './world.js';

const MOST = 420, UP = new THREE.Vector3(0, 1, 0);
export const GOOD = '#8fd8a4', BAD = '#ff6a58', PLAN = '#dfe9f2';
export class Marks {
  constructor(parent) {
    this.group = new THREE.Group(); this.group.position.y = -9; parent.add(this.group); const quiet = (o) => { o.raycast = () => {}; o.frustumCulled = false; o.userData.noShade = true; o.renderOrder = 3; this.group.add(o); return o; };
    this.boxes = quiet(new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }), MOST));
    const at = []; for (let n = 0; n <= SIDE; n++) at.push(n - HALF, 0, -HALF, n - HALF, 0, HALF, -HALF, 0, n - HALF, HALF, 0, n - HALF);
    this.grid = quiet(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), new THREE.LineBasicMaterial({ color: '#eef3ee', transparent: true, opacity: 0.2, depthWrite: false }))); this.grid.position.y = 0.075;
    this.count = 0; this.boxes.setColorAt(0, new THREE.Color()); this.end();
  }
  /** Lies on the lot `l`. `high(x, z)` says how high the floor is there, and `y` where the lines are. */
  place(l, grid, high, y) { this.high = high; this.group.position.set(l.x * METRE, 0, l.z * METRE); this.group.rotation.y = l.turn; this.group.scale.setScalar(METRE); this.grid.visible = grid; this.grid.position.y = y + 0.03; }
  hide() { this.group.position.y = -9; }
  begin() { this.count = 0; }
  /** `y` is above the floor, `turn` counts quarter turns. */
  box(x, z, w, d, high, color, y = 0.02, turn = 0, base = this.high?.(x, z) ?? 0) { if (this.count >= MOST) return; this.boxes.setMatrixAt(this.count, new THREE.Matrix4().compose(new THREE.Vector3(x, y + base, z), new THREE.Quaternion().setFromAxisAngle(UP, turn * Math.PI / 2), new THREE.Vector3(w, high, d))); this.boxes.setColorAt(this.count++, new THREE.Color(color)); }
  /** On an edge, over the whole metre or only `long` of it. */
  edge(e, high, color, thick = 0.22, long = 1.02, y = 0.02) { const h = e.k === 'h', x = e.x - HALF + (h ? 0.5 : 0), z = e.z - HALF + (h ? 0 : 0.5), base = Math.max(this.high(x - (h ? 0 : 0.3), z - (h ? 0.3 : 0)), this.high(x + (h ? 0 : 0.3), z + (h ? 0.3 : 0))); this.box(x, z, h ? long : thick, h ? thick : long, high, color, y, 0, base); }
  end() { if (!this.count) this.box(0, 0, 0.001, 0.001, 0.001, PLAN, -9, 0, 0); this.boxes.count = this.count; this.boxes.instanceMatrix.needsUpdate = this.boxes.instanceColor.needsUpdate = true; }
}
