// node ev.mjs url out.png "js" ["js2" ...] : run js after ready, wait 1.5 s, screenshot; prints results. env W,H,WAIT
import { chromium } from 'playwright-core';
import os from 'node:os'; import path from 'node:path'; import fs from 'node:fs';
import { slot } from './slot.mjs'; await slot();
const exe = path.join(os.homedir(), '.cache/ms-playwright/chromium-1223/chrome-linux64/chrome'), [url, out, ...js] = process.argv.slice(2), W = +(process.env.W || 1692), H = +(process.env.H || 860);
// at most 6 of these browsers at once on this machine
const dir = path.join(os.tmpdir(), 'sgbus-ev'); fs.mkdirSync(dir, { recursive: true }); let slot = null; while (!slot) { for (let i = 0; i < 6 && !slot; i++) { const f = path.join(dir, 's' + i); try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); slot = f; } catch { try { process.kill(+fs.readFileSync(f, 'utf8'), 0); } catch { try { fs.unlinkSync(f); } catch {} } } } if (!slot) await new Promise((r) => setTimeout(r, 700)); }
process.on('exit', () => { try { fs.unlinkSync(slot); } catch {} }); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
const b = await chromium.launch({ executablePath: exe, headless: false, args: ['--headless=new', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const p = await (await b.newContext({ viewport: { width: W, height: H }, ...(process.env.MOBILE ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true } : {}) })).newPage(); let n = 0;
p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && n++ < 12) console.log(m.type(), m.text().slice(0, 500)); }); p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300), (e.stack || '').split('\n').slice(1, 4).join('|')));
await p.goto('http://localhost:5180' + url, { waitUntil: 'load' }); await p.waitForFunction('window.__ready===true', null, { timeout: 90000 }).catch(() => console.log('NOT READY'));
await p.waitForTimeout(+(process.env.WAIT || 3000)); let i = 0;
for (const e of js) { console.log(JSON.stringify(await p.evaluate(`(async()=>{${/\breturn\b|;/.test(e) ? e : 'return ' + e}})()`).catch((x) => String(x))).slice(0, 3000)); await p.waitForTimeout(+(process.env.GAP || 1500)); if (js.length > 1) await p.screenshot({ path: out.replace('.png', `_${i++}.png`) }); }
if (js.length <= 1) await p.screenshot({ path: out }); console.log(JSON.stringify(await p.evaluate('window.__stats'))); await b.close();
