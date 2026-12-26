// The race tester: a scripted captain drives the night race a few times. node tools/prix.mjs [skill ...], for example 0.85 0.95 1 ; env BUS=retro|single|double, LOG=1, WINS=n (so many races won before), SHOT=dir (pictures of the grid, the race and the card), W, H, Q
import { chromium } from 'playwright-core';
import { slot, CHROME, ARGS } from './slot.mjs'; await slot();
const E = process.env, b = await chromium.launch({ executablePath: CHROME, headless: false, args: ARGS }), p = await (await b.newContext({ viewport: { width: +(E.W || 640), height: +(E.H || 360) } })).newPage(); let n = 0;
p.on('console', (m) => { if (m.type() === 'error' && n++ < 8) console.log('error', m.text().slice(0, 400)); }); p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300)));
await p.goto((E.BASE || 'http://localhost:5180') + `/?free&mute&q=${E.Q || 'low'}&dpr=${E.DPR || 0.5}`, { waitUntil: 'load' }); for (let k = 0; k < 6; k++) { try { await p.waitForFunction('window.__ready===true', null, { timeout: 60000 }); break; } catch { console.log('page not ready, again'); await p.reload(); } }
await p.evaluate(`import('/src/dev/racer.ts')`); if (E.BUS) await p.evaluate(`(game.save.equip.bus='${E.BUS}',game.bus.setKind('${E.BUS}'))`); const shot = async (f) => { if (E.SHOT) { await p.waitForTimeout(350); await p.screenshot({ path: `${E.SHOT}/${f}.png` }); } };
for (const [i, skill] of (process.argv.slice(2).length ? process.argv.slice(2) : ['0.9', '0.97']).map(Number).entries()) {
  if (E.SHOT) { await p.evaluate(`racer.run({skill:${skill},until:()=>racer.prix.stage==='grid'&&game.time>0})`); for (let k = 0; k < 5; k++) { await p.waitForTimeout(1500); await shot(`${i}_grid${k}`); } for (const t of [6, 14, 27, 38, 52, 66, 80, 95]) { await p.evaluate(`racer.run({skill:${skill},fresh:false,until:()=>racer.prix.clock>${t}||racer.prix.stage==='card'})`); await shot(`${i}_t${t}`); } }
  if (E.WINS) await p.evaluate(`(game.save.prix={time:200,place:1,runs:${E.WINS},wins:${E.WINS}})`); // how hard the others drive depends on it
  const r = await p.evaluate(`racer.run({skill:${skill},fresh:${!E.SHOT}})`), { log, ...rest } = r; await shot(`${i}_card`); console.log(skill, JSON.stringify(rest)); if (E.LOG) console.log(log.map((l) => '    ' + l).join('\n'));
}
await b.close();
