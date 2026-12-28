// Trees and bushes: woods on free land, and trees in the gardens. The models come from another game of yours (CS-NO).
import * as THREE from 'three';
import { Script, scene } from 'spritez';
import { ITEMS } from './catalog.js';
import { COLS, ROWS, at, forStreet } from './map.js';
import { heightAt } from './ground.js';
import { Standing, view } from './view.js';
import { HALF, METRE, hills, luck, squareAt, world } from './world.js';

const FIRS = ['fir-a', 'fir-b', 'fir-c', 'fir-d', 'sapling-young'], BIRCHES = ['birch-a', 'birch-b', 'birch-c'], BUSHES = ['bush-a', 'bush-b'];
const spot = new THREE.Vector3(), turned = new THREE.Quaternion(), size = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export default class Trees extends Script {
  static props = { onTheMap: 900, around: 2600, birches: '#86c46a' };       // how many wild trees grow on the map and on the hills around it. In the other game the birches are golden, so this colour is laid over them

  start() {
    this.root = new THREE.Group(); scene.three.add(this.root);
    this.kinds = {}; this.names = new Map(); this.gardens = new Map();      // which kind of tree stands under which id, and which gardens are planted
    this.wild = [];
    // Woods grow in patches, and more of them outside
    const grow = (many, wide, deep, outside) => {
      for (let n = 0, tries = 0; n < many && tries < many * 12; tries++) {
        const x = (luck(tries, outside ? 21 : 11) - 0.5) * wide, z = (luck(tries, outside ? 22 : 12) - 0.5) * deep, wood = hills(x / 17 + 30, z / 17 + 8) * 0.65 + hills(x / 6, z / 6 + 50) * 0.35, [c, r] = squareAt({ x, z }), inMap = c >= 0 && r >= 0 && c < COLS && r < ROWS;
        if (outside === inMap || Math.abs(z) < 4.3 || luck(tries, 13) > (outside ? (wood - 0.34) * 3.4 : (wood - 0.5) * 5)) continue;
        const fir = hills(x / 24 + 70, z / 24) > 0.48, kind = luck(tries, 14) < 0.12 ? BUSHES : fir ? FIRS : BIRCHES;
        this.wild.push({ kind: kind[Math.floor(luck(tries, 15) * kind.length)], x, z, y: heightAt(x, z), turn: luck(tries, 16) * 6.28, scale: 0.75 + luck(tries, 17) * 0.55, square: inMap ? at(c, r) : -1, free: inMap && !forStreet(c, r) });
        n++;
      }
    };
    grow(this.onTheMap, HALF[0] * 2, HALF[1] * 2, false);
    grow(this.around, 330, 300, true);
  }
  onDestroy() { this.root.removeFromParent(); }

  /** Takes the simple shape for far away out of the model, because this game looks at trees from far above. */
  load() {
    for (const [file, names] of [['Firs', FIRS], ['Birches', [...BIRCHES, ...BUSHES]]]) {
      const holder = scene.find(file)?.node; if (!holder) return false;
      for (const name of names) {
        const part = holder.getObjectByName(`Far ${name}`.replace(/\s/g, '_')); if (!part) return false;
        const back = new THREE.Matrix4().copy((part.parent ?? holder).matrixWorld).invert(), pieces = [];
        part.updateWorldMatrix(true, true);
        part.traverse((o) => { if (o.isMesh) pieces.push({ geometry: o.geometry, material: o.material, own: new THREE.Matrix4().multiplyMatrices(new THREE.Matrix4().makeTranslation(part.position).invert(), back.clone().multiply(o.matrixWorld)) }); });
        if (BIRCHES.includes(name)) for (const p of pieces) if (p.material.alphaTest > 0) p.material = this.green ??= Object.assign(p.material.clone(), { color: new THREE.Color(this.birches) });
        this.kinds[name] = { pieces, standing: new Standing() };
      }
    }
    return true;
  }

  /** Plants one tree. It stays there until take() with the same id. */
  plant(id, name, x, z, turn, scale, y = 0) {
    const whole = new THREE.Matrix4().compose(spot.set(x, y, z), turned.setFromAxisAngle(UP, turn), size.setScalar(scale * METRE)), kind = this.kinds[name];
    kind.standing.put(id, { matrices: kind.pieces.map(({ own }) => new THREE.Matrix4().multiplyMatrices(whole, own).elements) }, x, z, y + 4.5);
    this.names.set(id, name);
  }
  take(id) { const name = this.names.get(id); if (name) { this.kinds[name].standing.take(id); this.names.delete(id); } }

  show(kind) {
    const { standing, pieces } = kind;
    if (standing.stamp === view.stamp) return;
    if (!kind.meshes || kind.most < standing.size) {
      for (const m of kind.meshes ?? []) { m.removeFromParent(); m.dispose(); }
      kind.most = Math.ceil(standing.size * 1.3) + 40;
      kind.meshes = pieces.map(({ geometry, material }) => { const m = new THREE.InstancedMesh(geometry, material, kind.most); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.noShade = true; m.raycast = () => {}; this.root.add(m); return m; });
    }
    let n = 0; standing.changed(({ matrices }) => { kind.meshes.forEach((m, k) => m.instanceMatrix.array.set(matrices[k], n * 16)); n++; });
    for (const m of kind.meshes) { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.addUpdateRange(0, n * 16); m.instanceMatrix.needsUpdate = true; } }
  }

  lateUpdate() {
    if (!this.ready && !(this.ready = this.load())) return;
    const { city, opened } = world.game, stamp = `${opened} ${city.built} ${city.families.map((p) => p.home.plan.stamp).join()} ${world.home?.builder.moving ?? ''}`;
    if (stamp !== this.shown) { this.shown = stamp; this.arrange(city); }
    for (const kind of Object.values(this.kinds)) this.show(kind);
  }

  /** The garden of a family home is planted again whenever something there has changed. */
  stampOf(place) { const { builder } = world.home ?? {}; return place.home ? `${place.home.plan.stamp} ${world.home?.place === place ? builder.moving : ''}` : ''; }
  own(place, ids) { for (const t of place.home.plan.things) { const name = ITEMS[t.id].tree; if (!name || (world.home?.place === place && world.home.builder.moving === t.n)) continue; const [x, z] = world.buildings.onLot(place.i, t.x, t.z), id = `${place.i} ${t.n}`; this.plant(id, name, x, z, t.n * 2.4, (name.startsWith('bush') ? 0.8 : 0.52 + luck(t.n, 3) * 0.14) * (t.big ?? 1)); ids.push(id); } }
  /** Only touches what is different from last time. */
  arrange(city) {
    const { own } = city, laid = `${world.game.opened} ${own.stamp}`; if (laid !== this.laid) { this.laid = laid; for (const t of this.wild) t.gone = own.covered.has(t.square) && own.blocks(t.x / METRE, t.z / METRE); }
    this.wild.forEach((t, n) => {
      const grows = t.square < 0 || !(t.gone || city.zone[t.square] || city.streets.has(t.square)), id = `wild ${n}`;
      if (grows !== this.names.has(id)) { if (grows) this.plant(id, t.kind, t.x, t.z, t.turn, t.scale, t.y); else this.take(id); }
    });
    for (const [i, garden] of this.gardens) if (city.places.get(i) !== garden.place || garden.stamp !== this.stampOf(garden.place)) { garden.ids.forEach((id) => this.take(id)); this.gardens.delete(i); }
    for (const place of city.places.values()) {
      if (place.built < 1 || this.gardens.has(place.i)) continue;
      const ids = []; this.gardens.set(place.i, { place, ids, stamp: this.stampOf(place) }); if (place.home) { this.own(place, ids); continue; }
      world.buildings.modelOf(place).greens.forEach(([gx, gz, what], n) => {
        const s = luck(place.i, n + 40); if (what === 'tree' && s < 0.25) return;       // not every garden is the same
        const [x, z] = world.buildings.onLot(place.i, gx, gz), names = what === 'bush' ? BUSHES : s < 0.4 ? FIRS : BIRCHES, id = `${place.i} ${n}`;
        this.plant(id, names[Math.floor(luck(place.i, n + 50) * names.length)], x, z, s * 40, what === 'bush' ? 0.75 + s * 0.3 : 0.5 + s * 0.3); ids.push(id);
      });
    }
  }
}
