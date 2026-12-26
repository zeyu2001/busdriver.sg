#!/usr/bin/env node
// A picture of the street directory of the game with all eight services on it.   node tools/trailer/routes.mjs OUT.jpg      needs `npm run dev`
import { chromium } from 'playwright-core'; import { slot, CHROME, ARGS } from '../slot.mjs';
const out = process.argv[2] ?? 'routes.jpg', W = 2400, H = 1350;
await slot(); const b = await chromium.launch({ executablePath: CHROME, headless: true, args: ARGS });
try {
  const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage(); p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 200)));
  await p.goto(`${process.env.BASE || 'http://localhost:5180'}/?mute&q=low&free`); await p.waitForFunction('window.__ready===true', null, { timeout: 90000 });
  const facts = await p.evaluate(async ([W, H]) => {
    const { Directory } = await import('/src/ui/map.ts'), g = window.game, real = Directory.prototype.draw; let dir = null; // the one the interface uses knows the ground
    Directory.prototype.draw = function (...a) { dir ??= this; return real.apply(this, a); }; g.hud.map(true); for (let i = 0; i < 60 && !dir; i++) await new Promise((r) => setTimeout(r, 50)); Directory.prototype.draw = real; g.hud.map(false); dir.cap = 600;
    for (const [f, u] of [['LED', 'jersey-15/files/jersey-15-latin-400-normal.woff2'], ['OP', '../@fontsource-variable/overpass/files/overpass-latin-wght-normal.woff2']]) document.fonts.add(await new FontFace(f, `url(${new URL('/node_modules/@fontsource/' + u, location.origin)})`, f === 'OP' ? { weight: '100 900' } : {}).load());
    const R = g.world.routes.map((r) => { const l = []; let x = 1e9, z = 1e9; for (let i = 0; i < r.path.length; i += 3) if (Math.hypot(r.path[i] - x, r.path[i + 2] - z) > 14) l.push([x = r.path[i], z = r.path[i + 2]]); return { no: r.service ?? r.id, name: r.name, colour: r.colour, l }; });
    const all = R.flatMap((r) => r.l), x0 = Math.min(...all.map((a) => a[0])), x1 = Math.max(...all.map((a) => a[0])), z0 = Math.min(...all.map((a) => a[1])), z1 = Math.max(...all.map((a) => a[1]));
    const LEFT = 620, k = Math.min((W - LEFT - 150) / (x1 - x0), (H - 190) / (z1 - z0)), cx = (x0 + x1) / 2 - LEFT / 2 / k, cz = (z0 + z1) / 2, S = (x, z) => [(x - cx) * k + W / 2, (z - cz) * k + H / 2];
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'); const ppm = Math.pow(2, Math.ceil(Math.log2(k * 1.2)));
    for (let i = 0; i < 500; i++) { c.setTransform(k, 0, 0, k, W / 2 - cx * k, H / 2 - cz * k); real.call(dir, c, cx, cz, W / 2 / k, H / 2 / k, ppm); if (i > 10 && !dir.queue.length) break; await new Promise((r) => setTimeout(r, 30)); }
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#f4efe2aa'; c.fillRect(0, 0, W, H); c.lineJoin = c.lineCap = 'round';
    // side by side where they share a road
    const line = (r, n) => { const o = (n - 3.5) * 4.6, q = r.l.map((a) => S(...a)); c.beginPath(); q.forEach((a, i) => { const u = q[Math.max(0, i - 2)], v = q[Math.min(q.length - 1, i + 2)], d = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1; c.lineTo(a[0] - ((v[1] - u[1]) / d) * o, a[1] + ((v[0] - u[0]) / d) * o); }); };
    R.forEach((r, n) => { line(r, n); c.lineWidth = 11; c.strokeStyle = '#fff'; c.stroke(); }); R.forEach((r, n) => { line(r, n); c.lineWidth = 6.5; c.strokeStyle = r.colour; c.stroke(); });
    const plate = (x, y, s, no) => { c.font = `400 ${s}px LED`; const w = c.measureText(no).width + s * 0.42, h = s * 0.86; c.fillStyle = '#0b0d10'; c.beginPath(); c.roundRect(x, y, w, h, s * 0.16); c.fill(); c.lineWidth = Math.max(2, s * 0.04); c.strokeStyle = '#23272d'; c.stroke(); c.fillStyle = '#ffab2e'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(no, x + s * 0.21, y + h * 0.5); return w; };
    // a number stands where its service is most alone, and not on another number
    const used = []; for (const r of R) { let best = null; for (const a of r.l) { const near = Math.min(...R.filter((o) => o !== r).flatMap((o) => o.l.map((e) => Math.hypot(e[0] - a[0], e[1] - a[1])))) * k, q = S(...a), free = Math.min(999, ...used.map((u) => Math.hypot(u[0] - q[0], (u[1] - q[1]) * 1.6))), v = Math.min(near, 90) + (free < 120 ? -500 : 0); if (!best || v > best.v) best = { v, q }; } used.push(best.q); plate(best.q[0] - 34, best.q[1] - 25, 58, String(r.no)); }
    const fade = (a, b) => { const gr = c.createLinearGradient(a, 0, b, 0); gr.addColorStop(0, '#fbf8f0'); gr.addColorStop(1, '#fbf8f000'); c.fillStyle = gr; c.fillRect(Math.min(a, b), 0, Math.abs(b - a), H); c.fillStyle = '#fbf8f0'; if (b > a) c.fillRect(0, 0, a, H); else c.fillRect(a, 0, W - a, H); }; fade(836, 960); fade(2150, 2060); // the map ends there
    c.fillStyle = '#14201c'; c.textBaseline = 'alphabetic'; c.font = '850 78px OP'; c.fillText('8 real routes', 84, 170); c.font = '600 36px OP'; c.fillStyle = '#4b5a54'; c.fillText('6 x 6 km of real streets', 86, 228);
    R.forEach((r, i) => { const y = 300 + i * 108, w = plate(86, y, 84, String(r.no)); c.fillStyle = r.colour; c.fillRect(250, y + 6, 10, 60); c.fillStyle = '#14201c'; c.font = '700 38px OP'; c.fillText(r.name, 282, y + 50); void w; });
    c.font = '800 40px OP'; c.fillStyle = '#00694e'; c.textBaseline = 'alphabetic'; c.fillText('busdriver.sg', 86, H - 74); c.font = '600 24px OP'; c.fillStyle = '#14201c'; c.textAlign = 'right'; const t = '© OpenStreetMap contributors', w = c.measureText(t).width; c.fillStyle = '#ffffffd0'; c.fillRect(W - w - 52, H - 58, w + 40, 42); c.fillStyle = '#14201c'; c.fillText(t, W - 32, H - 29);
    document.body.innerHTML = ''; Object.assign(cv.style, { position: 'fixed', inset: 0, width: W + 'px', height: H + 'px', zIndex: 99 }); document.body.append(cv); return { k, left: dir.queue.length, routes: R.map((r) => r.no).join(' ') };
  }, [W, H]);
  await p.screenshot({ path: out, type: 'jpeg', quality: 93 }); console.log(out, JSON.stringify(facts));
} finally { await b.close(); }
