# Next Stop, Lah! — build contract

A browser game: you are a bus captain in central Singapore. Truck-simulator weight, GTA freedom, Singlish humour. Real streets, real bus services (from OpenStreetMap), code-made models. Must run on a phone and look good on a desktop.

## Look
Grounded and warm, slightly stylised: tropical light, big cumulus, wet green trees, pastel shophouses, HDB blocks, glass towers. Real proportions in metres. It should read as *Singapore* at one glance to someone who lives there. Avoid: toy-box colours, empty flat walls, plastic sheen, everything the same grey. Up close (2 to 6 m) must still hold: give edges a bevel or a trim line, vary colour a little, put wear and small signs where real ones have them.

## Conventions (do not deviate)
- 1 unit = 1 metre. **+x east, +z south, +y up.** World origin = lat 1.2930, lon 103.8520 (`toX`, `toZ` in `core/shared.ts`).
- **Every model faces +Z.** Heading h: forward = (sin h, 0, cos h), `object.rotation.y = h`. A model's LEFT is +X. Singapore drives on the **left**; bus doors are on the left (+X), the driver sits at -X.
- Model origin is on the ground, in the middle. Buses: see `src/actors/specs.ts`.
- Colours: use sRGB hex in materials. Canvas colour textures need `texture.colorSpace = THREE.SRGBColorSpace`.
- Shared uniforms live in `G` (`core/shared.ts`): `uTime uWet uRain uNight uWind uSunDir`. Put those very objects into `shader.uniforms` in `onBeforeCompile`; set `customProgramCacheKey`.
- Talk to other modules only through `EventBus` events and the interfaces in `core/types.ts`.

## three.js r188 (WebGLRenderer). What changed lately
- `PCFSoftShadowMap` is gone: use `PCFShadowMap`. SSAO/GTAO/SSR passes for WebGL are gone: fake contact shade with vertex colours or dark quads.
- Hemisphere and ambient light now add specular to standard materials. `LightProbe` does nothing.
- `scene.environment` works as before. `BatchedMesh`, `InstancedMesh`, `DataArrayTexture` are fine.
- Read `node_modules/three/src` when unsure; do not trust memory.

## Budgets (whole frame, desktop / phone)
Draw calls 450 / 180, triangles 2.5 M / 600 k, 60 fps on a Radeon 780M at 1700x860 / 30+ fps on a mid phone. First playable under 10 s on a normal line; whole download under 25 MB. So: merge, instance, share materials, few and small textures (1024 max; make them in code on a canvas or in a shader). `q.tier === 'low'` must be clearly cheaper.

## No outside assets
One exception, agreed with the owner: the 21 scanned surfaces in `public/scan` (CC0, Poly Haven and ambientCG, packed by `tools/scans.py`, see `docs/PHOTO.md`). Do not download more.

Everything else is made in code: geometry, textures (canvas/shader), sounds (WebAudio). Do not download models, textures, sounds or fonts, and do not add npm packages unless your brief says so. No real operator, maker or shop logos or names (no SBS Transit, SMRT, EZ-Link, ComfortDelGro, Grab, foodpanda, McDonald's...): invent local-sounding ones. Real place, street and building names are fine.

## Working rules
- Own only the files named in your brief. Need a change elsewhere? Append one line to `docs/REQUESTS.md` (`- [your name] -> [file]: what and why`) and work around it.
- The dev server already runs on http://localhost:5180 with hot reload off. Do not start, stop or reconfigure it.
- Look at your work: write `src/dev/demos/<name>.ts` (`export function demo(s: Stage)`), then `node tools/shot.mjs '/gallery.html?d=<name>' /path/out.png --cam "x,y,z>tx,ty,tz@fov" --cam ...` and open the PNG with Read. Run `node tools/shot.mjs` with no arguments for all options (`--mobile`, `--eval`, `&hour=22`, `&rain=1`, `&q=low`). Keep pictures in your scratch folder, not in the project.
- Judge each picture the way a picky Singaporean art director would, name what is wrong, fix it, shoot again. Several rounds. Check close (2 m), street (10 m), far, night and `q=low`.
- `npx tsc --noEmit` must show no errors in your files. No console errors or shader warnings.
- Never use the person's own Chrome, never touch files outside this project and your scratch folder, no git commands, nothing published anywhere.
- Code style: compact, typed, plain comments that say why. No dead code.
- Finish with a report of at most 200 words: what exists, exported names, stats (calls, triangles, ms), known gaps. No self-praise.
