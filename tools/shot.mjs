#!/usr/bin/env node
// Headless screenshots with the real GPU. Usage:
//   node tools/shot.mjs '/gallery.html?d=bus' out.png [options]
//   --cam "x,y,z>tx,ty,tz[@fov]"   repeatable: one picture per camera, joined into one contact sheet (gallery only)
//   --size 1280x720   --mobile (iPhone-like: 844x390 landscape, touch, dpr 2; add --portrait)   --wait ms (extra settle time, default 300)
//   --eval "js"       run in the page before the picture (await allowed); its result is printed
//   --after "js"      run after the pictures; its result is printed
//   --keys "w:2000,a:500"  hold keys for ms, in order, before the picture
//   --timeout ms      wait for window.__ready, default 60000
// Prints page errors, console errors and window.__stats. Dev server must be up on :5180 (it is). At most 5 run at once; others queue.
import { chromium } from 'playwright-core'; import { slot } from './slot.mjs';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process';
const argv = process.argv.slice(2), opt = { cam: [], eval: [] }, pos = [];
for (let i = 0; i < argv.length; i++) { const a = argv[i]; if (!a.startsWith('--')) { pos.push(a); continue; } const k = a.slice(2); if (['mobile', 'portrait'].includes(k)) opt[k] = true; else if (k === 'cam' || k === 'eval') opt[k].push(argv[++i]); else opt[k] = argv[++i]; }
const [url, out] = pos; if (!url || !out) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 14).join('\n')); process.exit(1); }
const t0 = Date.now(); await slot();
const exe = process.env.CHROME || path.join(os.homedir(), '.cache/ms-playwright/chromium-1223/chrome-linux64/chrome');
const b = await chromium.launch({ executablePath: exe, headless: false, args: ['--headless=new', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] });
try {
  let [w, h] = (opt.size || '1280x720').split('x').map(Number), ctxOpt = { viewport: { width: w, height: h } };
  if (opt.mobile) { const v = opt.portrait ? { width: 390, height: 844 } : { width: 844, height: 390 }; ctxOpt = { viewport: v, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }; }
  const p = await (await b.newContext(ctxOpt)).newPage();
  p.on('pageerror', (e) => console.log('PAGE ERROR', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ')));
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('console.' + m.type(), m.text().slice(0, 600)); });
  await p.goto((process.env.BASE || 'http://localhost:5180') + url, { waitUntil: 'load' });
  await p.waitForFunction('window.__ready===true', null, { timeout: +(opt.timeout || 60000) }).catch(() => console.log('TIMEOUT waiting for window.__ready'));
  for (const e of opt.eval) console.log('eval:', JSON.stringify(await p.evaluate(`(async()=>{${/\breturn\b|;/.test(e) ? e : 'return ' + e}})()`)));
  if (opt.keys) for (const k of opt.keys.split(',')) { const [n, ms] = k.split(':'); const keys = n.split('+'); for (const q of keys) await p.keyboard.down(q); await p.waitForTimeout(+ms || 100); for (const q of keys) await p.keyboard.up(q); }
  await p.waitForTimeout(+(opt.wait || 300));
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  if (!opt.cam.length) await p.screenshot({ path: out });
  else { const files = []; let i = 0;
    for (const c of opt.cam) { const [f, r] = c.split('>'), [t, fov] = r.split('@'); await p.evaluate(([a, bb, v]) => window.stage.look(a, bb, v), [f.split(',').map(Number), t.split(',').map(Number), fov ? +fov : 50]); await p.waitForTimeout(180); const fn = opt.cam.length === 1 ? out : `${out}.${i++}.png`; await p.screenshot({ path: fn }); files.push(fn); }
    if (files.length > 1) { const n = files.length, cols = n <= 2 ? n : n <= 4 ? 2 : 3, rows = Math.ceil(n / cols), cw = Math.floor(1920 / cols); const inp = files.flatMap((f) => ['-i', f]); const sc = files.map((_, k) => `[${k}]scale=${cw}:-2[v${k}]`).join(';'); const lay = files.map((_, k) => `${k % cols === 0 ? '0' : Array.from({ length: k % cols }, (_, q) => 'w' + q).join('+')}_${k < cols ? '0' : Array.from({ length: Math.floor(k / cols) }, (_, q) => 'h' + q * cols).join('+')}`).join('|');
      execFileSync('ffmpeg', ['-v', 'error', '-y', ...inp, '-filter_complex', `${sc};${files.map((_, k) => `[v${k}]`).join('')}xstack=inputs=${n}:layout=${lay}:fill=black`, '-frames:v', '1', '-update', '1', out]); files.forEach((f) => fs.unlinkSync(f)); } }
  if (opt.after) console.log('after:', JSON.stringify(await p.evaluate(`(async()=>{${/\breturn\b|;/.test(opt.after) ? opt.after : 'return ' + opt.after}})()`)));
  console.log('stats', JSON.stringify(await p.evaluate('window.__stats||null')), 'took', Date.now() - t0, 'ms', '->', out);
} finally { await b.close(); }
