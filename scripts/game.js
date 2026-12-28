// The heart of the game: it holds the city, lets the time go by, and saves. The rules themselves are in city.js.
import { Script, save, scene, time } from 'spritez';
import { City } from './city.js';
import { Trips } from './trips.js';
import { world } from './world.js';

export default class Game extends Script {
  static props = {
    secondsPerDay: 1,        // how long one day takes at normal speed
    fast: 4,                 // how much quicker the fast button is
    firstFamilies: 4,        // so many families are waiting when you begin
    newcomers: 0.4,          // families who hear about the city on a day, even when it is still empty
    growth: 0.0013,          // and so many more for each person who lives here. This decides how fast a big city grows
    peoplePerShop: 16,       // one shop opens for so many people
    buildDays: 6,            // how many days a building takes
    outside: 0.18,           // which part of the people is on the way somewhere at the same time (0.25 would be every fourth)
    through: 15,             // cars and trucks a minute that only pass through on the highway, in each direction. 0 for none
    mostCars: 150,           // never more cars on the move than this. A slow computer likes fewer
    mostWalkers: 240,        // the same for people on foot
  };

  start() {
    world.game = this;
    scene.find('Note')?.destroy();      // that text is only for the editor
    this.opened = 0;
    this.news = [];          // what happened since the last frame, for pictures and sounds
    this.speed = 1;          // 0 stands still, 1 is normal, 2 is fast
    const { firstFamilies, newcomers, growth, peoplePerShop, buildDays } = this;
    this.rules = { firstFamilies, newcomers, growth, peoplePerShop, buildDays };
    this.city = City.from(save.get('city'), this.rules) ?? new City(this.rules);
    this.every(4, () => this.keep());
  }
  keep() { save.set('city', this.city); }
  /** Everything from the beginning. */
  restart() { this.city = new City(this.rules); this.life = null; this.opened++; this.speed = 1; this.keep(); }
  /** People and cars. They are not saved: when a city is opened they simply set out again. */
  wake() {
    const { outside, through, mostCars, mostWalkers } = this;
    this.life = new Trips(this.city, (place) => world.buildings.modelOf(place), { outside, through, mostCars, mostWalkers });
    this.life.warmUp();
  }

  update(dt) {
    if (!this.life) this.wake();
    const running = this.speed && time.scale, much = this.speed > 1 ? this.fast : 1;
    // With a family the days go by much slower, and while you build they stand still. Nobody loses anything by that
    const { home } = world, day = home?.mode === 'live' ? home.familyDay : this.secondsPerDay;
    if (running && home?.mode !== 'build') this.city.step(dt / day * much);
    this.news = this.city.events.splice(0);
    this.life.hear(this.news);
    if (running) this.life.step(dt * much);
  }
}
