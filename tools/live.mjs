#!/usr/bin/env node
// Plays the first minute of a published copy like a new visitor, muted: loads it, starts a shift, drives. node tools/live.mjs URL OUTDIR [--phone]
import { chromium } from 'playwright-core'; import { slot, CHROME, ARGS } from './slot.mjs'; import fs from 'node:fs';
const [url, out] = process.argv.slice(2), phone = process.argv.includes('--phone'), tag = phone ? 'phone' : 'desk'; fs.mkdirSync(out, { recursive: true });
await slot(); const b = await chromium.launch({ executablePath: CHROME, headless: false, args: ARGS });
try {
  const p = await (await b.newContext(phone ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' } : { viewport: { width: 1400, height: 800 } })).newPage(), bad = []; let bytes = 0;
  p.on('pageerror', (e) => bad.push('page error: ' + e.message.slice(0, 300))); p.on('console', (m) => m.type() === 'error' && bad.push('console: ' + m.text().slice(0, 300)));
  p.on('response', async (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); bytes += +(r.headers()['content-length'] || 0); });
  const t = Date.now(); await p.goto(url); const btn = p.locator('button:visible').first(); await btn.waitFor({ timeout: 90000 }); await p.waitForTimeout(3000); console.log(tag, 'menu after', ((Date.now() - t) / 1000 - 3).toFixed(1), 's, MB so far', (bytes / 1e6).toFixed(1)); await p.screenshot({ path: `${out}/${tag}-0.png` });
  for (let i = 1; i <= 4; i++) {
    const n = await p.locator('button:visible').evaluateAll((l) => l.map((e) => e.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 14)); console.log('buttons', JSON.stringify(n));
    const go = p.locator('button:visible').filter({ hasText: /start|drive|play|begin|go!|let.s go|okay|ok|next|skip|can/i }).first(); if (!(await go.count())) break; console.log('press', (await go.innerText()).replace(/\s+/g, ' ').slice(0, 60)); if (phone) await go.tap(); else await go.click(); await p.waitForTimeout(6000); await p.screenshot({ path: `${out}/${tag}-${i}.png` });
  }
  if (!phone) { await p.keyboard.down('KeyW'); await p.waitForTimeout(9000); await p.screenshot({ path: `${out}/${tag}-drive.png` }); await p.keyboard.up('KeyW'); }
  console.log('MB', (bytes / 1e6).toFixed(1), 'problems', JSON.stringify([...new Set(bad)]));
} finally { await b.close(); }
