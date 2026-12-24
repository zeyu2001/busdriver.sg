#!/usr/bin/env node
// Photographs the opening films of the title screen: three moments of every shot, one sheet per service. node tools/films.mjs OUTDIR [ids] [--url=…] [--phone] [--ui]
import { chromium } from 'playwright-core'; import { slot, CHROME, ARGS } from './slot.mjs'; import fs from 'node:fs';
const A = process.argv.slice(2), opt = (k, d) => A.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d, free = A.filter((a) => !a.startsWith('--')), out = free[0] ?? 'films', phone = A.includes('--phone'), ui = A.includes('--ui'), url = opt('url', 'http://localhost:5184/'); fs.mkdirSync(out, { recursive: true });
await slot(); const b = await chromium.launch({ executablePath: CHROME, headless: true, args: ARGS });
try {
  const c = await b.newContext(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 720 } }), p = await c.newPage(), bad = [];
  p.on('pageerror', (e) => bad.push(e.message.slice(0, 300))); p.on('console', (m) => m.type() === 'error' && bad.push(m.text().slice(0, 300)));
  await p.goto(url + (url.includes('?') ? '&' : '?') + 'mute=1'); await p.waitForFunction('window.__ready', null, { timeout: 180000 }); await p.waitForTimeout(6000); if (!ui) await p.addStyleTag({ content: '#ui{opacity:0!important}' });
  const ids = free[1] ? free[1].split(',') : await p.evaluate(() => game.world.routes.map((r) => r.id));
  for (const id of ids) {
    const t0 = Date.now(); await p.evaluate((i) => document.querySelector(`[data-svc="${i}"]`).click(), id); await p.waitForFunction((i) => intro.route?.id === i && !intro.loading && intro.focus, id, { timeout: 40000 }); console.log(id, 'picture after', Date.now() - t0, 'ms');
    for (let k = 0; k < 3; k++) {
      await p.waitForFunction((k) => intro.shot === k && !intro.loading, k, { timeout: 40000 });
      for (const [n, at] of [[0, 0.9], [1, 3.4], [2, 5.6]]) { await p.waitForFunction(([k, at]) => intro.shot === k && intro.t >= at, [k, at], { timeout: 30000 }).catch(() => {}); await p.screenshot({ path: `${out}/${id}-${k}${n}.jpg`, type: 'jpeg', quality: 80 }); }
      console.log(id, k, await p.evaluate(() => JSON.stringify({ hour: +game.env.hour.toFixed(1), v: +bus.speed.toFixed(1), cars: game.traffic.cars.length, ms: __stats.ms })));
    }
  }
  console.log('problems', JSON.stringify([...new Set(bad)]));
} finally { await b.close(); }
