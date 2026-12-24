# Game systems — brief for everyone writing gameplay

Read `docs/CONTRACT.md` first (conventions, budgets, working rules: they all apply), then `src/game/api.ts` (the shared `Game` object `g`), `src/core/types.ts` (events, HudState), and `src/main.ts` + `src/game/drive.ts` (how a frame runs). The city, the bus, cameras, HUD, menus, sound and voices exist and work. You write one system. Until all are in, `src/game/stubs.ts` stands in for the others: never assume another system does more than its interface says, and survive its stub.

## What the game is
You are a new bus captain at BAS LAH. Auntie Mei at control talks to you on the radio. A shift = one route: drive the line, stop in the yellow box, open doors, people tap and board, keep them comfortable, keep time, do not run anyone over. Between shifts: free roam, get off the bus and walk around, collect things, eat, talk to people, buy silly horns. Truck-simulator weight, GTA freedom, Singlish humour.
Tone: warm, dry, very local, never mean. Nobody dies: people jump clear, fall on their backside, get up and scold you. No blood. No jokes about race or religion; every group gets the same affection.
Pace: something small and rewarding or funny every 15 to 30 seconds. One thing taught at a time. Never more than one instruction on screen.
Text: short, plain, natural Singlish. Subtitles come from `LINES` through `g.say(situation, who?, pos?)`. New written lines are fine through `events.emit('say', {who, line, ...})` (no voice clip) but use the recorded ones first.

## How to plug in
Export one `createX(g: Game)` from your own file (a folder of the same name for parts), then change its line in `src/game/systems.ts` from the stub to yours (that one line is yours to edit; re-read the file right before editing, others edit their lines too). `update(dt, g)` runs up to 4 times per drawn frame with dt <= 1/30; keep it cheap (no allocation per frame in hot loops, look around only a few times a second, and keep your total under 1 ms). Do not touch `g.menus`; use events, `g.hud`, `g.objective`, `g.coach.hint`.
Order each step: bus, shift, law, foot, traffic, peds, pax, happen, finds, coach, then the instanced crowd and fleet upload what the handles say.

## Useful facts
- `g.world`: edges/nodes lane graph (`lanePoint(edge, s, lane, dir, out)`: lane 0 = kerb side; `ma/mb` = junction mouth lengths, `sa/sb` = stop line distances), `signalState(node, heading)`, `walkState(link)`, `rings` (pavement lines), `links` (crossings with ring index + distance at both ends), `stops` (x,z = shelter on the pavement; bx,bz = box centre on the road), `routes`, `places` (hawker, mrt, landmark), `spots` (open ground), `pushOut`, `clear`, `groundY`, `surface`. Streets are real Singapore; the playable area is about 5.9 x 6.3 km.
- `src/game/track.ts` measures along a route (project, at, bend, lights).
- Bus frame: `g.bus.toWorld(x left, y, z forward, out)`; doors at `DOORS` in `src/actors/specs.ts`; `g.bus.model.seats/standing/doorOut`.
- Moving props (collectibles, zone marker, otters, cats): `g.stream.props.setChunk('yourname:key', kind, items)` returns refs with `set/hide/show`; `dropChunk('yourname:key')`. One kind per key.
- People: `g.crowd.spawn(kind, seed)` (null when full, limit `q.maxPeds + 40` shared: ambient peds use at most `q.maxPeds * density`, passengers up to 30, quests 8). `anim`: idle walk run flag phone wave sit angry fall queue dance hold tap. Set `speed` to the real speed or feet slide. Free what you do not use.
- Sounds: most events already have sounds (see `src/audio/audio.ts`); `g.audio?.at(name, x, y, z)` / `.play(name)` for more. `g.audio` and `g.voices` are null until the first click: always use `?.`.

## Testing (you must)
- The dev server runs at http://localhost:5180 (do not restart it). `/?free&mute&q=mid` skips the title and starts in free roam at the first stop of 106; `&route=147` starts that shift; `&at=x,z,heading` starts elsewhere; `&hour=20&weather=storm&view=cockpit&q=low`.
- In the page: `game` (= g), `bus`, `cam.fix = [x,y,z, tx,ty,tz, fov]` for a free camera (null to release), `game.teleport(x,z,h)`, `robot.start('106')` (a robot captain that drives the route through the normal controls), `robot.sim(60, t => {...})` runs 60 game seconds in well under a second without drawing (give a callback to act each step, return true to stop; without a callback and with the robot on it drives the route). Use sim for logic tests over many minutes, and real pictures for looks.
- `node tools/ev.mjs '/?free&mute&q=mid' /path/out.png "js" "js"...` loads the game, runs each js snippet (may `await` and `return` values, printed), and saves a picture after each (`out_0.png`, ...). Env: `W`, `H`, `WAIT` (ms before the first), `GAP` (ms after each), `MOBILE=1`. Close to 40 GB of RAM is shared by many agents: one browser at a time each, and never leave one running.
- Judge like a player: is it clear, is it fun, does it look right at 5 m and at 50 m? Try to break it: full speed, reversing, standing still for 3 minutes, leaving the bus mid-boarding, a route restart, 30 game minutes in a row (no leaks: counts of crowd, fleet, props go back down).
- `npx tsc --noEmit` clean for your files. Report in at most 200 words: what exists, numbers you measured, known gaps, what you want from others (also in docs/REQUESTS.md).
