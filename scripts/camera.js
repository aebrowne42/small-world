// The camera looks down on the city. WASD or the arrow keys move it, so does dragging with the right mouse button.
// The wheel zooms. Dragging with the middle button (or Shift and the right one) turns and tilts the view, Q and E turn it too.
import { Script, clamp, input, save, scene } from 'spritez';
import { view } from './view.js';
import { HALF, world } from './world.js';

export default class Eye extends Script {
  static props = {
    keySpeed: 0.8,       // how fast it moves with the keys
    zoomStep: 1.13,      // how much one click of the wheel zooms
    smooth: 9,           // higher is snappier, lower is softer
    closest: 9, farthest: 95,
    steep: 56, flat: 30,           // degrees it looks down, from far away and from close by
    turnSpeed: 0.25,               // how many degrees it turns and tilts when the mouse is dragged by one pixel
    lowest: 12, highest: 85,       // how far it can be tilted: degrees it looks down (0 is flat over the ground, 90 is straight from above)
  };

  start() {
    world.camera = this; this.known = save.get('turned', false);
    this.goal = { x: 0, z: 0, y: 0, far: 34, turn: 28, tilt: 0 };      // y: how high the floor is that it looks at, in a family home. tilt: how many degrees steeper than usual, set with the mouse
    this.now = { ...this.goal }; this.below = 0;      // below: looks at a place a bit nearer, so that the lot lies above the catalog
    this.lens = this.object.node.children.find((c) => c.isCamera);
    this.lens.near = 0.5; this.lens.updateProjectionMatrix();
    this.home = null; this.inside = 0; this.fly = 0;      // the script home.js while you are with a family, how much of the view is that of a home (0 to 1), and for how long the camera flies slowly
  }
  look(x, z, far = this.goal.far, turn = this.goal.turn) { Object.assign(this.goal, { x, z, far, turn }); Object.assign(this.now, this.goal); }
  /** Moves by so much to the right and toward you, as you see it. */
  move(right, back) { const a = this.now.turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); this.goal.x += right * c + back * s; this.goal.z += back * c - right * s; }

  /** How many degrees it looks down by itself, without your tilt. */
  usual() {
    const { far } = this.now, share = clamp((far - this.closest) / (this.farthest - this.closest), 0, 1), city = this.flat + (this.steep - this.flat) * share ** 0.6, indoors = 34 + 18 * clamp((far - 2) / 9, 0, 1);
    return city + (indoors - city) * this.inside;
  }
  /** Turns around the middle of the screen, as if you held the land with the mouse. */
  spin(dx, dy) {
    const { goal, turnSpeed } = this, usual = this.usual();
    goal.turn -= dx * turnSpeed; goal.tilt = clamp(goal.tilt + dy * turnSpeed, this.lowest - usual, this.highest - usual);
  }

  lateUpdate(dt) {
    const { goal, now } = this, t = Math.min(0.05, dt || 1 / 60), { closest, farthest } = this.home ?? this;
    this.move(input.x * this.keySpeed * goal.far * t, -input.y * this.keySpeed * goal.far * t);
    const { turn } = goal;
    if (input.held('q')) goal.turn -= 80 * t;
    if (input.held('e')) goal.turn += 80 * t;
    if (world.tools?.turning && (input.mouse.dx || input.mouse.dy)) this.spin(input.mouse.dx, input.mouse.dy);
    if (!this.known && goal.turn !== turn) { this.known = true; save.set('turned', true); }      // you know how to turn it: the hint on the screen goes away (hud.js)
    if (world.tools?.dragging) { const k = now.far * 0.0011; this.move(-input.mouse.dx * k, -input.mouse.dy * k * 1.3); }
    if (input.mouse.wheel) goal.far = clamp(goal.far * this.zoomStep ** input.mouse.wheel, closest, farthest);
    goal.x = clamp(goal.x, -HALF[0], HALF[0]); goal.z = clamp(goal.z, -HALF[1], HALF[1]);
    this.fly = Math.max(0, this.fly - t); const k = 1 - Math.exp(-(this.fly ? 3.2 : this.smooth) * t), way = (this.home ? 1 : 0) - this.inside; this.inside += Math.abs(way) < 0.004 ? way : way * k;
    const near = this.inside && now.far < 12 ? 0.12 : 0.5; if (this.lens.near !== near) { this.lens.near = near; this.lens.updateProjectionMatrix(); }
    if (!this.home) goal.y = 0; for (const n of ['x', 'y', 'z', 'far', 'turn', 'tilt']) now[n] += (goal[n] - now[n]) * k;
    const down = clamp(this.usual() + now.tilt, this.lowest, this.highest), a = down * Math.PI / 180, b = now.turn * Math.PI / 180, high = Math.sin(a) * now.far; this.below += ((this.home?.mode === 'build' ? 0.135 : 0) - this.below) * k; const away = Math.cos(a) * now.far + this.below * now.far;
    this.object.position.set(now.x + Math.sin(b) * away, now.y + high, now.z + Math.cos(b) * away);
    this.object.rotation.set(-down, now.turn, 0);
    view.look(this.lens, (this.sun ??= scene.find('Sun'))?.forward);
  }
}
