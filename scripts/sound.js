// Sounds: hammering where somebody builds, birds and wind. All of them come from other games of yours, see assets/CREDITS.md.
import { Script, audio, clamp, save } from 'spritez';
import { METRE, world } from './world.js';

const LOUD = { hammer: 0.22, build: 0.3, undo: 0.35, no: 0.25, pick: 0.3 }, AGAIN = { hammer: 0.35, build: 0.25 };

export default class Sound extends Script {
  static props = { wind: 0.12, birds: 0.16, birdEvery: 7 };       // how loud, and about how many seconds between two birds

  start() {
    world.sound = this;
    this.last = {}; this.quiet = save.get('quiet', false); this.nextBird = 3; this.nextKnock = 0;
    audio.prepare(...Object.keys(LOUD).map((n) => `assets/sounds/${n}.wav`), ...[1, 2, 3, 4, 5].map((n) => `assets/sounds/bird${n}.wav`));
    this.breeze = audio.play('assets/sounds/breeze.ogg', { loop: true, volume: this.quiet ? 0 : this.wind });
  }
  toggle() { this.quiet = !this.quiet; save.set('quiet', this.quiet); this.breeze.volume = this.quiet ? 0 : this.wind; }

  /** Plays a sound. With the number of a lot it is softer the farther away that is from what you look at. */
  play(name, lot = -1, pitch = 1) {
    const now = performance.now() / 1000;
    if (this.quiet || now - (this.last[name] ?? -9) < (AGAIN[name] ?? 0.05)) return;
    let volume = LOUD[name];
    if (lot >= 0) { const { now: c } = world.camera, { x, z } = world.game.city.lot(lot); volume *= clamp(1.2 - Math.hypot(x * METRE - c.x, z * METRE - c.z) / c.far, 0, 1) * clamp(30 / c.far, 0.3, 1); }
    this.last[name] = now;
    if (volume > 0.01) audio.play(`assets/sounds/${name}.wav`, { volume, pitch });
  }

  update(dt) {
    const { news, city, speed } = world.game;
    for (const e of news) if (e.type === 'built') this.play('build', e.i, 0.9 + Math.random() * 0.2);
    if (speed && (this.nextKnock -= dt) < 0) { this.nextKnock = 0.4 + Math.random() * 0.6; const sites = [...city.places.values()].filter((p) => p.built < 1); if (sites.length) this.play('hammer', sites[Math.floor(Math.random() * sites.length)].i, 0.85 + Math.random() * 0.3); }
    if ((this.nextBird -= dt) < 0) { this.nextBird = this.birdEvery * (0.4 + Math.random() * 1.2); if (!this.quiet) audio.play(`assets/sounds/bird${1 + Math.floor(Math.random() * 5)}.wav`, { volume: this.birds * (0.4 + Math.random() * 0.6), pitch: 0.9 + Math.random() * 0.2 }); }
  }
}
