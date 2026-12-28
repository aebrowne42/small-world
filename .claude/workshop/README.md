# Workshop

Tools for testing the game without the editor. They need Node and Chrome, and Spritez in `C:\spritez`. None of this is part of the exported game.
Open a terminal in this folder. Pictures go to the folder in the variable `SHOTS`, or to `small-world` in the temp folder.

| Command | What it does |
| --- | --- |
| `node test-rules.mjs` | Checks the rules without pictures, and shows how fast a city grows. A few seconds |
| `node test-play.mjs` | Plays with a real mouse and keyboard, in nine parts at the same time: `zones`, `growing`, `moving`, `saving`, `traffic`, `roads`, `building` (a family home), `tools` (ready-made rooms, floors, stairs, saved houses), `family` (playing a family). `node test-play.mjs zones` runs only one. `WRONG` marks what fails. (Pictures of `growing` are a bit blurry: the test makes the time jump, and the engine then thinks the computer is slow) |
| `node test-traffic.mjs` | Lets people and cars travel without pictures, and checks that nobody gets stuck, is run over or jumps. Up to 3 bumps on a full map are allowed |
| `node test-roads.mjs` | Checks the roads that you build yourself: clicking at random for years, saving, clearing. `node test-roads.mjs draw` makes a drawing of an example. A few seconds |
| `node test-home.mjs` | Checks family homes without pictures, in seven parts at the same time: `building`, `storeys` (floors, stairs, small things), `presets` (ready-made rooms and houses), `living`, `random` (families in houses built at random), `city`, `alone` (nothing gets lost while nobody looks after the family or the city) |
| `node test-view.mjs` | Checks that leaving out what is off the screen (`view.js`) does not change the picture |
| `node test-export.mjs` | Packs the game into one file and opens it like a friend would |
| `node look.mjs` | Pictures of a grown city. `node look.mjs 200 12 8 5 20`: after 200 days, 12 away, at x 8 and z 5, turned by 20 degrees |
| `node look-roads.mjs` | Pictures of a town along roads built by hand. The numbers are the same as for `look.mjs` (first how far away, last the days) |
| `node look-home.mjs` | Pictures of family homes, in parts at the same time: `houses`, `floors`, `live`, `doing`, `build`, `tabs` (the catalog), `rooms`, `things` (all furniture), `people`, `ask`. `node look-home.mjs things` makes only one |
| `node make-sounds.mjs` | Calculates the wind and the birds in `assets/sounds` again |
| `node perf.mjs` | How long one picture takes when the map is full, what each script needs, and whose triangles they are. `node perf.mjs 2` tries a map of 2 x 2 the size. Run it alone, or it measures the other programs too |
| `node perf-rules.mjs` | How long the rules take, on maps of 1, 4 and 9 times the size. Also alone |
| `node perf-home.mjs` | What family homes cost when the map is full, and how long going in and out takes. Also alone |
| `node perf-roads.mjs` | What it costs when the map is full of roads built by hand: pictures, planning, building, zoning. Also alone |
| `node serve.mjs` | Lets you play in a normal browser |

`play.mjs`, `serve.mjs` and `pack.mjs` come from Archipelago and are used by the others.
