// Keeps the shadows of the sun over the part of the city that you look at. Its direction, colour and strength are set on the object "Sun".
import * as THREE from 'three';
import { Script } from 'spritez';
import { world } from './world.js';

export default class Sun extends Script {
  start() { this.lamp = this.object.node.userData.parts?.light; }

  lateUpdate() {
    const { camera } = world, { lamp } = this;
    if (!lamp || !camera) return;
    // Spritez puts the shadows 14 metres in front of the camera. This moves them on to the middle of the screen.
    const eye = this.at ??= new THREE.Vector3(), way = this.object.forward.negate(), { now } = camera;
    eye.copy(camera.object.position).addScaledVector(camera.object.forward, 14);
    const side = new THREE.Vector3(0, 1, 0).cross(way).normalize(), up = way.clone().cross(side), to = new THREE.Vector3(now.x, 0, now.z).sub(new THREE.Vector3(...eye.toArray().map((n) => Math.round(n / 2) * 2)));
    const wide = Math.ceil((now.far * 0.95 + 6) / 6) * 6, dot = wide * 2 / 4096 * 8, x = Math.round(to.dot(side) / dot) * dot, y = Math.round(to.dot(up) / dot) * dot, c = lamp.shadow.camera;
    Object.assign(c, { left: x - wide, right: x + wide, top: y + wide, bottom: y - wide, near: -120, far: 420 });
    c.updateProjectionMatrix();
  }
}
