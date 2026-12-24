// The job tester: a scripted captain plays the paid jobs of free roam at several places of the city, to a good end and to bad ones. node tools/jobs.mjs [kind or kind:how ...], for example charter race:late ; env PLACES=0,1,2 LOG=1 (what was said) Q=low. How: see src/dev/jobber.ts
import { chromium } from 'playwright-core';
import { slot, CHROME, ARGS } from './slot.mjs'; await slot();
const b = await chromium.launch({ executablePath: CHROME, headless: false, args: ARGS }), p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(); let n = 0;
p.on('console', (m) => { if (m.type() === 'error' && n++ < 8) console.log('error', m.text().slice(0, 400)); }); p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300)));
await p.goto((process.env.BASE || 'http://localhost:5180') + `/?free&mute&q=${process.env.Q || 'low'}&dpr=0.5`, { waitUntil: 'load' }); for (let k = 0; k < 6; k++) { try { await p.waitForFunction('window.__ready===true', null, { timeout: 60000 }); break; } catch { console.log('page not ready, again'); await p.reload(); } }
await p.evaluate(`import('/src/dev/jobber.ts')`);
// where to begin: a stop that a bus can leave, in six different corners of the map
const SPOTS = ['Orchard Station/Lucky Plaza', 'Tekka Centre', 'Maxwell Station Exit 2', 'Tiong Bahru Station', 'Opp Suntec City', 'Kallang Station', 'Capitol Building', 'Clarke Quay Station Exit E'], places = await p.evaluate(`${JSON.stringify(SPOTS)}.map(n=>{const s=game.world.stops.find(s=>s.name===n)??game.world.stops[0];return [s.bx,s.bz,s.heading]})`);
const all5 = ['charter', 'lost', 'race', 'tour', 'express'], todo = (process.argv.slice(2).length ? process.argv.slice(2) : [...all5, 'charter:rough', 'charter:late', 'lost:wrong', 'lost:late', 'race:late', 'tour:late', 'express:rough', 'express:late', 'charter:ignore', 'race:away']).map((a) => a.split(':')), spots = (process.env.PLACES || '0,1,2').split(',').map(Number); let good = 0, all = 0;
for (const [k, h = 'win'] of todo) for (const i of spots) {
  const r = await p.evaluate(`jobber.run('${k}', ${JSON.stringify(places[i])}, '${h}')`).catch((e) => ({ errors: [String(e)], log: [], stuck: [], bumps: [] })), want = h === 'win' || h === 'wrong'; all++; if (r.offer === 'none') { console.log(SPOTS[i], k, h, 'no such job here'); all--; continue; }
  if (r.won === want && !r.errors.length) good++; else r.WRONG = true; const { log, ...rest } = r; console.log(SPOTS[i], JSON.stringify(rest)); if (process.env.LOG || r.WRONG) console.log(log.map((l) => '    ' + l).join('\n'));
}
console.log(`${good} of ${all} ended as they should`); await b.close();
