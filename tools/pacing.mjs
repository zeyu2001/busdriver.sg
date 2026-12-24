// Is there always something going on? Drives routes in real time with sound on (but muted), like a first-time player, and lists every quiet stretch.
//   node tools/pacing.mjs [--old] 106 147 ...      needs `npm run dev`. --old = a player who has finished routes before
// "Something" = a line is spoken, points, a hint card, a stop, a find, a bump, a surprise. Street names do not count.
import { chromium } from 'playwright-core'; import os from 'node:os'; import path from 'node:path';
import { slot } from './slot.mjs'; await slot();
const args = process.argv.slice(2), old = args.includes('--old'), ids = args.filter((a) => /^\d+$/.test(a)), LONG = 20;
const exe = process.env.CHROME ?? path.join(os.homedir(), '.cache/ms-playwright/chromium-1223/chrome-linux64/chrome'), b = await chromium.launch({ executablePath: exe, headless: false, args: ['--headless=new', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
await Promise.all(ids.map(async (id) => {
  const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage(); p.on('pageerror', (e) => console.log(id, 'ERR', e.message)); if (old) await p.addInitScript(`localStorage.setItem('next-stop-lah',JSON.stringify({v:1,routes:{106:{stars:2,best:900,plays:2}},hints:{}}))`);
  await p.goto(`${process.env.BASE || "http://localhost:5180"}/?q=low&route=${id}`); await p.waitForFunction('window.__ready===true', null, { timeout: 90000 }); await p.mouse.click(300, 100); await p.waitForTimeout(1500);
  await p.evaluate(`(()=>{ const L=window.__log=[],E=game.events; window.__at=()=>game.time; const t0=game.time, add=(k,x)=>L.push([+(game.time-t0).toFixed(1),k,String(x??'').slice(0,70)]);
    E.on('say',e=>add('say',e.who+': '+e.line)); E.on('score',e=>add('points',e.why)); E.on('hint',e=>e&&e.text&&add('hint',e.text)); E.on('stop:arrive',e=>add('stop',e.stop.name)); E.on('stop:depart',()=>add('go','')); E.on('collect',e=>add('find',e.id??e.kind)); E.on('bus:bump',e=>e.speed>1&&add('bump',e.what)); E.on('shift:end',e=>add('END',e.result.stars+' stars '+e.result.score));
    let was=null; setInterval(()=>{ const c=game.happen.current; if(c!==was){ was=c; if(c) add('HAPPEN',c); } },300); void robot.start('${id}'); })()`);
  const t = Date.now(); while (Date.now() - t < 14 * 60000 && !(await p.evaluate(`__log.some(x=>x[1]==='END')`))) await p.waitForTimeout(3000);
  const L = await p.evaluate('__log'), end = L.at(-1)[0]; let quiet = 0; const gaps = [], q = [[0, 'start', ''], ...L]; for (let i = 1; i < q.length; i++) { const d = q[i][0] - q[i - 1][0]; if (d > LONG) { quiet += d; gaps.push(`${Math.round(q[i - 1][0])}-${Math.round(q[i][0])} (${Math.round(d)} s, after "${q[i - 1][1]} ${q[i - 1][2]}")`); } }
  const said = L.filter((x) => x[1] === 'say').map((x) => x[2]), twice = said.filter((x, i) => said.indexOf(x) < i), n = (k) => L.filter((x) => x[1] === k).length;
  console.log(`${id}${old ? '' : ' first shift'}: ${Math.round(end)} s, quiet over ${LONG} s: ${gaps.length} times, ${Math.round(quiet)} s (${Math.round((quiet / end) * 100)}%)\n   ${gaps.join('\n   ') || 'none'}\n   lines ${said.length} (said twice: ${twice.length}${twice.length ? ' ' + JSON.stringify([...new Set(twice)].slice(0, 4)) : ''}), hints ${n('hint')}, surprises ${L.filter((x) => x[1] === 'HAPPEN').map((x) => `${x[2]}@${Math.round(x[0])}`).join(' ') || 'none'}, finds ${n('find')}, ${L.at(-1).join(' ')}`);
  if (process.env.LOG) (await import('node:fs')).writeFileSync(`${process.env.LOG}/pacing-${id}.json`, JSON.stringify(L));
}));
await b.close();
