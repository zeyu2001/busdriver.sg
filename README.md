# Next Stop, Lah!

Drive a bus through central Singapore in the browser. Eight real routes, about 6 x 6 km of real streets, passengers who tap in, sit down, press the bell and complain. Get off the bus, walk around, order a kopi, find the cats.

Works on desktop (keyboard, mouse or gamepad) and on phones (touch, both orientations).

## Run it
```
npm install
npm run dev        # http://localhost:5180
npm run build      # static files in dist/, any web server will do
npm run preview    # http://localhost:5181, serves dist/
```

## Controls
| | Keys | Phone |
|---|---|---|
| Go, brake and reverse, steer | W, S, A D | pedals and wheel |
| Doors | F | door button |
| Get off or on, talk, use | E | the button that appears |
| Horn, indicators, lights | H, Z X, L | horn; the rest under "..." |
| Camera, radio, map, photo | C, Q, M, P | camera; the rest under "..." |
| Sprint, jump (on foot) | Shift, Space | running man, arrow |

The title screen tours the city: every service has its own short film (`src/game/films.ts`), and picking a number plays that one. All eight services can be driven from the start: pick a number on the title screen, or **Change route** in the pause menu. Stars are kept per service.

**Free roam** has no timetable, but Auntie Mei calls with paid jobs: charters, a lost ah ma, a race against Uncle Seng, city tours, hot soup to deliver. She offers two at a time: press 1 or 2, or tap one; say nothing and she picks for you (`src/game/jobs/`). Uncle Seng remembers the score, and the further you are ahead, the more he bets and the harder he drives. He changes lane in front of you, and when he is far behind he knows a short cut. The way along the roads is drawn on both maps, and the arrow follows it; following it takes the job. The line avoids corners a bus can hardly take.

**Night race.** After your first shift (or 3 km) the roads round Marina Bay close at night: two rounds between walls against Uncle Seng, Kak Yati, a durian lorry, a cement mixer and a removal truck. Kopi on the road gives a push, and so does the still air behind a big one. Start it from the title screen or when Auntie Mei calls; the first win puts a cup on the dashboard (`src/game/prix.ts`, `src/game/prix/`).

**Speeding** gets you flashed: a grey photo in the post and a small fine. Get flashed again soon after and the police come; stop for the ticket or lose them (`src/game/law.ts`). Fines never take more than $14 a minute. No money for the ticket in free roam? Then it is a Corrective Work Order: pink vest, six pieces of litter, and everybody has something to say about it (`order()` in `src/game/foot/errands.ts`). The next time it is the bus itself that has to be washed. Broke with a job under way or on foot? Then you owe it, and the next money you earn is his. **A chase that lasts** brings a road block with one gap the width of a bus (`src/game/law/block.ts`), and if you get off and run, an officer runs after you: faster than a jog, slower than a sprint, and out of breath after 24 seconds (`src/game/law/runner.ts`). **At the end of the map** a gate over the street sends buses back: the bus brakes by itself and one press turns it round (`src/world/edge.ts`, `src/game/coach/rescue.ts`).

**Photos** (P, or the camera on foot) get up to three stars for how well somebody or something stands in the picture. The best eighteen are kept in the album on your device (`src/game/finds/roll.ts`). From the bus the picture is taken through the windscreen and zooms in; get close for the third star.

**Surprises** wait on the road: a monitor lizard with all the time in the world, a queue nobody knows the reason for, the king of the mobility scooters, groomsmen doing push-ups in the bus lane, an uncle on a sofa, a runaway duck, a lion dance, otters and more (`src/game/happen/`). Most of them answer to the horn or to patience. The ones you have not met yet come first, and none comes back within the hour while there are others.

Leave in the middle of a shift, or lose the page on a phone, and the title screen offers **Continue shift** from the last stop.

The full list is in Settings. The game teaches itself: Auntie Mei at control tells you one thing at a time.

## What is where
| | |
|---|---|
| `src/main.ts` | start-up and the main loop |
| `src/game/` | the rules: driving, shift, passengers, traffic, people, complaints, walking, collectibles, tutorial, events (`api.ts` is the contract between them) |
| `src/world/` | streaming city, buildings, landmarks, trees, street furniture, sky, rain |
| `src/actors/` | the bus, its cab, cars, people |
| `src/audio/` | engine, street sound, radio, voices, all made in code except the voice clips |
| `src/ui/` | HUD, menus, map, touch controls |
| `tools/world/` | builds `public/world/*.bin` from OpenStreetMap |
| `tools/voices/` | speaks the lines, see `docs/VOICES.md` |
| `docs/` | notes the builders worked from |

## Testers
Built the way the maker of BikeNYC describes in [this thread](https://x.com/anmoltukrel/status/2135147978532737435): tiny jobs for each helper (one only the trees, one only the voices), testers that play the game themselves and look for places to get stuck, and small teams on one goal.

Development builds have robots in the page: `robot.start('106')` drives a route through the normal pedals and wheel, `robot.sim(60)` runs a minute of game in a moment.
```
node tools/routes.mjs 106 147 36 67 133 16 100 170      # drives whole routes: bumps, stuck places, waits over 12 s, how well it stopped
node tools/pacing.mjs 106                               # drives in real time and lists every stretch where nothing happens, and lines heard twice
node tools/soak.mjs jams.jsonl                          # cruises around town for hours and writes down who waits for whom when the bus stands still
node tools/reach.mjs                                    # no browser: is every bus stop joined to the rest of the city for somebody on foot (about 2 minutes)
node tools/jobs.mjs charter race:late                   # free roam jobs at three places, to a good or a bad end: time, pay, stuck places
node tools/prix.mjs 0.85 0.95                           # drives the night race at different levels of skill: places, times, bumps; SHOT=dir takes pictures
node tools/police.mjs 4                                   # a chase with a road block, then the captain on foot: standing, jogging, sprinting
node tools/trailer/rec.mjs OUT/full [shot,shot]             # films the trailer's shots frame by frame (--test: a quick look, --stills: 4K pictures)
node tools/trailer/sound.mjs OUT/snd                        # songs, engine and other sounds as files; then python tools/trailer/cut.py OUT cuts tools/trailer/edit.txt (needs numpy, ffmpeg)
node tools/films.mjs OUTDIR 106,133 [--phone] [--ui]    # pictures of the title films, three moments of every shot
node tools/play.mjs URL OUTDIR desk|land|port        # plays like a person, keys or touches only, through every screen; also on the live site
node tools/tour.mjs out.png "q=high&hour=9.5" 133:3300 147:2100   # pictures along the routes
node tools/ev.mjs '/?free&mute&q=mid' out.png "game.sky.setHour(20)"   # run something in the page, take a picture
```
Each of them waits for its turn: at most two test browsers at once, and only while there is RAM for them (`tools/slot.mjs`).

`node tools/look.mjs` takes pictures of the running game from any place, `--gpu` measures the time per frame.

`tools/webkit/browse.py URL steps.json --size 844x390 --phone` opens the game in WebKit, the engine family of iPhone browsers (needs WebKitGTK 6 and the system Python), runs the steps and takes pictures. It is not an iPhone: memory, heat and Safari's own bars still need a real one.

Address options: `?free`, `?route=147`, `?race`, `?at=x,z,heading`, `?hour=20`, `?weather=storm`, `?q=low|mid|high`, `?view=cockpit`, `?mute`, `?mobile`.

## Credits
- Map: © OpenStreetMap contributors, [Open Database Licence](https://www.openstreetmap.org/copyright). `public/world/*.bin` is a database made from it, so it is under the same licence.
- [three.js](https://threejs.org) (MIT). Fonts: Overpass, Jersey 15 (SIL OFL 1.1).
- Voices: synthetic, made with Google Gemini speech; see `docs/VOICES.md`.
- Scanned surfaces: [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com) (CC0).
- Inspired by [BikeNYC](https://bikenyc.netlify.app/).

BAS LAH, its shops and its people are invented. Not connected to any bus operator or public agency.

## Publishing

Live at https://busdriver.sg. Vercel builds and publishes every push to `main`; other branches get a preview link. After a publish: `node tools/live.mjs https://busdriver.sg/ OUTDIR [--phone]`.
