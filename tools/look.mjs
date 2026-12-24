#!/usr/bin/env node
// Pictures from inside the real game, muted, with the real light and camera pipeline. Dev server must be up on :5180.
//   node tools/look.mjs OUT.png [--at x,z,heading] [--route 106] [--hour 10] [--weather clear|cloudy|rain|storm] [--q high|mid|low] [--mobile] [--ui]
//        [--cam "x,y,z>tx,ty,tz@fov"]...   absolute metres (+x east, +z south, y up from sea level: ground there is added when you write y as +1.6), or
//        [--bus "side,up,ahead>side,up,ahead@fov"]...  relative to the bus (side + = left/kerb)      none = the player's own view; several = OUT-0.png, OUT-1.png ...
//        [--size 1600x900] [--dpr 1] [--wait 6000] [--walk] (step out of the bus first) [--eval "js"] (printed)  [--gpu] (ms per frame at 1700x860)
// Compare before and after with the same arguments. At most 2 run at once, to spare the RAM; others queue.
import { chromium } from 'playwright-core'; import { slot } from './slot.mjs'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const a = process.argv.slice(2), o = { cam: [], bus: [], eval: [] }, pos = []; for (let i = 0; i < a.length; i++) { if (!a[i].startsWith('--')) { pos.push(a[i]); continue; } const k = a[i].slice(2); if (['mobile', 'ui', 'walk', 'gpu'].includes(k)) o[k] = true; else if (Array.isArray(o[k])) o[k].push(a[++i]); else o[k] = a[++i]; }
if (!pos[0]) { console.log(fs.readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 9).join('\n')); process.exit(1); }
await slot(); const exe = process.env.CHROME || path.join(os.homedir(), '.cache/ms-playwright/chromium-1223/chrome-linux64/chrome'), b = await chromium.launch({ executablePath: exe, headless: false, args: ['--headless=new', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--mute-audio', ...(o.gpu ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : [])] });
try {
  const [w, h] = (o.gpu ? '1700x860' : o.size || (o.mobile ? '844x390' : '1600x900')).split('x').map(Number), p = await (await b.newContext(o.mobile ? { viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: w, height: h } })).newPage();
  p.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); p.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log('console.' + m.type(), m.text().slice(0, 900)));
  const q = new URLSearchParams({ route: o.route || '106', hour: o.hour || '10', q: o.q || (o.mobile ? 'low' : 'high'), dpr: o.dpr || (o.mobile ? '1.5' : '1'), mute: '1' }); if (o.at) q.set('at', o.at); if (o.weather) q.set('weather', o.weather); if (o.view) q.set('view', o.view);
  await p.goto((process.env.BASE || 'http://localhost:5180') + '/?' + q); await p.waitForFunction('window.__ready===true', null, { timeout: 90000 }).catch(() => console.log('TIMEOUT waiting for the game')); await p.waitForTimeout(+(o.wait || 6000));
  if (o.walk) { await p.keyboard.press('KeyF'); await p.waitForTimeout(2500); } if (!o.ui) await p.addStyleTag({ content: '#ui{opacity:0!important}' });
  for (const e of o.eval) console.log('eval', JSON.stringify(await p.evaluate(`(async()=>{${/\breturn\b|;/.test(e) ? e : 'return ' + e}})()`)));
  const views = [...o.cam.map((c) => [c, 0]), ...o.bus.map((c) => [c, 1])], shots = views.length ? views : [null]; let i = 0;
  for (const v of shots) {
    if (v) { const [f, r] = v[0].split('>'), [t, fov] = r.split('@'); await p.evaluate(([A, B, F, rel]) => { const g = window.game, num = (s) => s.split(','), pt = (s) => { let [x, y, z] = num(s); if (rel) { const q = new THREE.Vector3(); g.bus.toWorld(+x, +y, +z, q); return [q.x, q.y, q.z]; } x = +x; z = +z; return [x, y[0] === '+' ? g.world.groundY(x, z, 0) + +y : +y, z]; }; cam.fix = [...pt(A), ...pt(B), F]; }, [f, t, fov ? +fov : 55, v[1]]); await p.waitForTimeout(1800); }
    const out = shots.length > 1 ? pos[0].replace(/\.png$/, '') + `-${i++}.png` : pos[0]; fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); await p.screenshot({ path: out }); console.log(out);
  }
  if (o.gpu) console.log('gpu', await p.evaluate(`(async()=>{ const g=game.renderer.getContext(), n=60, px=new Uint8Array(4), wait=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px); game.renderer.setAnimationLoop(null); const r=[]; for(let k=0;k<3;k++){ wait(); const t=performance.now(); for(let i=0;i<n;i++) (window.__post||game.renderer).render(game.scene,game.camera); wait(); r.push((performance.now()-t)/n); } return Math.min(...r).toFixed(2)+' ms to draw one frame (best of 3 runs)'; })()`));
  console.log('stats', JSON.stringify(await p.evaluate('window.__stats||null')), 'bus', JSON.stringify(await p.evaluate('[game.bus.x,game.bus.z,game.bus.heading].map(v=>+v.toFixed(2))')));
} finally { await b.close(); }
