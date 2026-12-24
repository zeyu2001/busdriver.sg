// Places a walker cannot leave, found without a browser: node tools/reach.mjs [x,z ...]   (points to look up)
import { rolldown } from 'rolldown'; import { readFile, mkdtemp, rm } from 'node:fs/promises'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const root = path.join(import.meta.dirname, '..'), out = await mkdtemp(path.join(root, 'node_modules/.reach-'));
try {
  globalThis.fetch = async (u) => new Response(await readFile(u)); globalThis.document = { baseURI: 'file:///' };
  const b = await rolldown({ input: path.join(root, 'src/dev/reach.ts'), platform: 'node', logLevel: 'silent' }); await b.write({ dir: out, format: 'esm', codeSplitting: true });
  const m = await import(pathToFileURL(path.join(out, 'reach.js')).href), src = await readFile(path.join(root, 'src/world/props.ts'), 'utf8'), radius = Function(`return ${src.match(/const RADIUS[^=]*= (\{[^}]*\})/)[1]}`)();
  const skip = []; for (const f of ['marina', 'civic', 'heartland']) try { const s = await readFile(path.join(root, `src/world/landmarks/${f}.ts`), 'utf8'); for (const q of s.matchAll(/replaces: \[([^\]]*)\]/g)) skip.push(...q[1].split(',').map(Number).filter(Boolean)); } catch { /* no such file */ }
  let t = Date.now(); const { world, keys } = await m.wholeCity(path.join(root, 'public/world/'), radius, skip); console.log(`${keys.length} squares, ${skip.length} landmark footprints, ${Date.now() - t} ms`); t = Date.now();
  const r = m.pockets(world), all = r.list.filter((p) => p.road + p.walk > 3).sort((a, b) => b.m2 - a.m2); console.log(`${Math.round(r.free / 1e4)} hectares to walk on, ${r.list.length} pockets of 4 m² or more, ${all.length} with road or pavement in them, ${Date.now() - t} ms`);
  const open = all.filter((p) => p.road > 3 && p.gap > 1); console.log('with road, cut off (over a bridge, or shut in):'); for (const p of open.slice(0, 12)) console.log(' ', JSON.stringify(p));
  const near = (x, z) => { const s = new Set(); for (let a = -9; a <= 9; a += 0.5) for (let b = -9; b <= 9; b += 0.5) if (Math.hypot(a, b) <= 9) { const i = r.at(x + a, z + b); if (i > 0) s.add(i); } return s; };
  let bad = 0; const stops = [...new Set(world.routes.flatMap((q) => q.stops))].map((i) => world.stops[i]); for (const s of stops) { const n = near(s.bx, s.bz); if (!n.has(r.main)) { bad++; console.log('stop not joined to the main ground:', s.name, Math.round(s.bx), Math.round(s.bz)); } } console.log(`${stops.length - bad} of ${stops.length} bus stops are joined to the rest of the city`);
  for (const a of process.argv.slice(2)) { const [x, z] = a.split(',').map(Number), id = r.at(x, z); console.log(a, id === r.main ? 'joined to the city' : id < 0 ? 'not free ground' : 'in a pocket'); }
} finally { await rm(out, { recursive: true, force: true }); }
