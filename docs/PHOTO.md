# Towards a photograph

The player asked for "more photorealistic" graphics. Aim: a frame that, at first glance, could be a phone photo or dash-cam still of Singapore. `docs/CONTRACT.md` still holds (axes, style, file ownership) except "no outside assets": the scans below are approved. Download nothing else, add no packages.

## What exists now
- `src/world/post.ts`: the street is drawn into a 10-bit multisampled target, then ambient occlusion, wet reflections, glare, one tone curve with softer greens. Materials keep writing linear light as before; do not tone-map yourself.
  - **NaN shows as white dots**: clamp before `pow`, `sqrt`, `normalize` of something that can be 0 or, at triangle edges under MSAA, slightly out of range.
  - Alpha written by opaque ground = 1 - how much of a mirror it is (wet film). Everything else opaque must leave alpha at 1.
- Shadows blur with distance (`atmos/haze.ts`). `src/world/scans.ts`: 21 scanned CC0 surfaces in two shared array textures. Read its head for how to use it. Sources and previews: `~/.cache/sg-bus/scans/` (contact sheet `ph-sheet.png`), packed by `tools/scans.py` (Python with PIL and numpy: `~/.cache/sg-bus/venv/bin/python`).
- `node tools/look.mjs` with no arguments explains itself: pictures from the real game with any camera, and `--gpu` for ms per frame. `node tools/shot.mjs` + gallery demos still work for single models, but without the camera pipeline: judge in the game.

## How to judge
Look at your own pictures next to what you know from real photos of that thing in Singapore. Ask: what gives it away as computer graphics? Usually: colours too pure and too even, edges too clean, the same thing repeated, no dirt where water runs or hands touch, everything equally rough, too little small detail at 2-10 m, scale of texture wrong. Fix the biggest one, shoot again, at least four rounds. Views that matter most: chase camera (5.9 m up, 14 m behind the bus), driver's seat, and on foot at 1.6 m. Then hours 8, 12, 17.5, 21, storm, and `--q mid`, `--q low --mobile`.
Albedo of real things (linear): asphalt .05-.12, concrete .2-.35, grass .05-.10 with green barely above red, leaves .04-.09, white paint .7, soil .1. Nothing outdoors is pure.

## Limits
- 60 fps on a Radeon 780M at 1700x860, high, is the bar: the whole frame took 11.2 ms before you started (`--gpu`, bus at the start of route 106). Each of you may add at most what your brief says. Others are testing at the same time, so measure before and after in one go, twice, and compare those.
- Phones (`low`) must not get slower and must not need more than the `lo` scans. Whole download stays under 25 MB.
- Shaders are linked ahead of time (`warm.ts`): no new material variants per object, keep `customProgramCacheKey` right.
- Others edit other files at the same time: only touch files your brief names. Something needed elsewhere: tell the lead in your report. If the game breaks in a file that is not yours, wait a minute and try again.
- **RAM is short on this laptop.** `tools/look.mjs` and `tools/shot.mjs` let two browsers run at a time, all helpers together; use only those two, never start a browser of your own, and take several `--cam`/`--bus` pictures in one run. `/tmp` lives in RAM: write pictures to `~/.cache/sg-bus/scratch/<your folder>` and delete old rounds.
- `cp`, `mv` and `rm` are aliased to ask first here: use `/usr/bin/cp -f`. No git here; before large changes copy your files to your scratch folder.
- `npx tsc --noEmit` clean at the end. Collision, picking, positions and names that game code uses must not change. No sound from test browsers, never the user's own Chrome, nothing published.
- Report in at most 200 words: what changed, cost in ms before and after, what still looks fake.
