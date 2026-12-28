# About this game

This is a 3D game made with Spritez. How scenes and scripts work: @.spritez/GUIDE.md

The person making it is new to game development. Explain what you did in plain words, keep scripts
short with a comment where something is not obvious, and prefer settings (`static props`) for numbers
they may want to tune.

## Notes about the game

### The idea

**Small World**, a relaxed city simulation. The player zones land, and the city grows by itself. It was called "Star-Collector" before.
(A new name in `project.json` starts a fresh saved city, because saves are kept under that name.)

What the person making it wants:

- **Just the basics.** No big strategic goals like in other city builders. So there is no money, nobody is unhappy, and nothing can be lost. Ask before adding such things.
- Two kinds of zones: neighborhoods and business districts. Neighborhoods get basic houses, business districts get basic shops.
- Everyone who does not work in a business district is retired or works from home. So nobody is ever unemployed.
- People walk and cars drive, and **everybody who travels has a purpose**, such as going to work. A highway runs through the starting area, with traffic that only passes through.
- It has to stay fast when the city grows, see "Staying fast".
- **A bit more realistic, not the art style of Homely.** Muted colours, real proportions, "Realistic light", plain dark panels on the screen.
- No borrowed things from the internet unless there is no other way. Things from their other Spritez games are fine (`assets/CREDITS.md`).

### The rules in short

- The player drags a rectangle: Neighborhood (1), Business district (2) or Clear (3). Zoning never tears a building down, only Clear does.
- Streets come by themselves: around every zoned lot, and the shortest way to the highway. The two rows of lots right beside the highway stay free.
- The player can also build roads (4), clicking from point to point, straight or curved (C switches). Each click builds one piece. They stay until they are cleared, and only then do the lots beside them go too.
- Own roads snap to streets, to each other and to the crossings of the highway, and make a junction where they cross. They cannot go through buildings, too close beside another street, or around too sharp a bend. The screen says why.
- Lots lie along both sides of own roads, turned like the road. There is only room for them when the road has a way to the highway. Streets that come by themselves keep out of the way of own roads.
- Families hear about the city and wait. For each waiting family a home gets built. One shop opens for every 16 people, and shops hire people from the homes.
- More places to shop make more families come. Babies are born, and grown-up children look for a home of their own.
- Who loses a home by Clear waits for a new one. Who loses a job stays at home.
- About every sixth person is on the way somewhere: to work and back, to a shop, to friends, for a walk, with the dog, moving in. There are also deliveries, and cars and trucks on the highway. Pointing at somebody says why they travel.
- Trips are not saved. When a city is opened, everybody sets out again.
- One day is one second. A full map has about 1,800 people. It saves by itself every 4 seconds.

### Where things are

- **Numbers to play with**: settings of the object "Game" in the editor (length of a day, how fast families come, people for one shop, building time, how many people are on the way, traffic on the highway). The rest are in `RULES` in `city.js`.
- Rules, without any pictures: `city.js` (people, building, jobs), `streets.js` (streets that come by themselves), `ownroads.js` (roads that the player builds, and the lots beside them), `shops.js` (kinds of shops, their names and jobs), `map.js` (size of the map).
- Squares of the map have numbers from 0 on, lots beside own roads from 100000 on. `city.lot(i)` says where any lot is and how it is turned, `city.zoneOf(i)` what it is for. Do not work out places from the number.
- Travelling, also without pictures and all in metres: `lines.js` (lines and curves), `trips.js` (who goes where and why), `roads.js` (lanes and finding the way), `traffic.js` (driving, parking, traffic lights), `walkers.js` (people on foot).
- `movers.js` shows them, `vehicles.js` and `people.js` are what they look like. Legs and arms are swung by the graphics card.
- Pictures: `houses.js` and `stores.js` (what buildings look like, in metres), `things.js` (lamps, traffic lights, building sites), `kit.js` (the building blocks they are made of),
  `surface.js` (brick, siding, shingles, glass ... drawn by the graphics card), `ground.js` (land, streets, colours of the zones), `ownground.js` (own roads and their lots for the ground, and the road that is being planned), `trees.js`, `buildings.js` (shows what `city.js` says).
- Mouse and screen: `tools.js`, `hud.js`, `style.js`, `camera.js`. Also `sound.js`, `sun.js`, and `game.js`, which starts and saves it all.
- One metre is 0.2 in the world (`METRE` in `world.js`), because the soft shade in corners looks best at that size.
- Scripts build the city when the game starts, so the editor shows only a sign until you press Play.
- When the way a city is saved changes, count up `version` in `city.js`. Cities older than that are not opened, unless `city.js` knows how to change them (it does for versions 1 and 2).

### Staying fast

- Everything of one kind is drawn in one go (`Herd` in `kit.js`). What stands still is added with `put()` and taken away with `take()`, and costs nothing until it changes.
- `view.js` cuts the land into patches and leaves out what is off the screen. New things that stand around should use `Herd` or `Standing`, so that they are left out too.
- In `city.js`, `built` counts changes to lots and buildings, `changed` counts everything, also babies. Pictures only look at `built`.
- `mostCars` and `mostWalkers` limit how many travel at once, so a bigger map does not get slower, only emptier streets.
- When a road is built, only the part of the ground around it is painted again (`ownground.js`).
- Never go through all homes for every shop, or all squares in every picture. `perf.mjs`, `perf-roads.mjs` and `perf-rules.mjs` show what something costs, also on bigger maps.

### Trying things out

`.claude/workshop` holds tools that play the game without the editor, see its `README.md`. They are not part of the exported game.

### Ideas for later (nobody has asked for them yet)

Day and night, parks and schools, bigger buildings when the city grows, a bigger map.
