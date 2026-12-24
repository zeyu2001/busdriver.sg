#!/usr/bin/env node
// Renders every sound offline in a headless browser, writes WAVs and spectrograms, and prints measurements.
//   node tools/testers/audio-render.mjs [outDir] [--only regex] [--secs 60] [--station-from n] [--seed n] [--no-pics]
// Columns: seconds, peak and RMS in dBFS, LUFS (ffmpeg ebur128; short sounds are padded), spectral centroid in Hz, samples at full scale, DC offset, longest silent gap inside, loop seam (jump at the seam / typical jump).
import { chromium } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process';
import { slot } from '../slot.mjs'; await slot();
const argv = process.argv.slice(2), opt = {}; let out = path.join(os.tmpdir(), 'sgbus-audio'); for (let i = 0; i < argv.length; i++) { if (argv[i] === '--no-pics') opt.nopics = true; else if (argv[i].startsWith('--')) { opt[argv[i].slice(2)] = argv[i + 1]; i++; } else out = path.resolve(argv[i]); }
fs.mkdirSync(out, { recursive: true }); const only = opt.only ? new RegExp(opt.only) : /./, secs = +(opt.secs || 60);
const exe = process.env.CHROME || path.join(os.homedir(), '.cache/ms-playwright/chromium-1223/chrome-linux64/chrome');
const b = await chromium.launch({ executablePath: exe, headless: false, args: ['--headless=new', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] });
const db = (x) => (x > 1e-7 ? (20 * Math.log10(x)).toFixed(1) : '-inf'), pad = (s, n) => String(s).padStart(n);
function fftMag(x) { const n = x.length, re = Float64Array.from(x), im = new Float64Array(n); for (let i = 1, j = 0; i < n; i++) { let k = n >> 1; for (; j & k; k >>= 1) j ^= k; j ^= k; if (i < j) [re[i], re[j]] = [re[j], re[i]]; } for (let len = 2; len <= n; len <<= 1) { const a = (-2 * Math.PI) / len; for (let i = 0; i < n; i += len) for (let k = 0; k < len / 2; k++) { const c = Math.cos(a * k), s = Math.sin(a * k), u = i + k, v = u + len / 2, r = re[v] * c - im[v] * s, m = re[v] * s + im[v] * c; re[v] = re[u] - r; im[v] = im[u] - m; re[u] += r; im[u] += m; } } return re.slice(0, n / 2).map((r, i) => Math.hypot(r, im[i])); }
function measure(ch, sr, seam) {
  let pk = 0, sq = 0, dc = 0, clip = 0; const n = ch[0].length; for (const x of ch) for (const v of x) { const a = Math.abs(v); if (a > pk) pk = a; if (a >= 0.999) clip++; sq += v * v; dc += v; }
  let gap = 0, run = 0, began = false; const w = Math.round(sr * 0.01); for (let i = 0; i + w < n; i += w) { let m = 0; for (const x of ch) for (let k = 0; k < w; k++) m = Math.max(m, Math.abs(x[i + k])); if (m < 0.0008) run++; else { if (began) gap = Math.max(gap, run); began = true; run = 0; } }
  let num = 0, den = 0; const N = 2048; for (let s = 0; s < Math.min(200, Math.max(1, Math.floor(n / N))); s++) { const o = Math.floor((s / Math.min(200, Math.max(1, Math.floor(n / N)))) * Math.max(0, n - N)), f = new Float64Array(N); for (let i = 0; i < N; i++) f[i] = (ch[0][o + i] || 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); fftMag(f).forEach((m, k) => { num += m * k * (sr / N); den += m; }); }
  let jump = ''; if (seam > 0) { const x = ch[0], i = Math.round(seam * sr), d2 = (k) => Math.abs(x[k + 1] - 2 * x[k] + x[k - 1]); let t = 0; for (let k = i - 2000; k < i + 2000; k++) t = Math.max(t, k > 1 && k < n - 2 && Math.abs(k - i) > 3 ? d2(k) : 0); jump = (Math.max(d2(i - 1), d2(i)) / (t || 1)).toFixed(2); }
  return { sec: n / sr, pk, rms: Math.sqrt(sq / n / ch.length), dc: dc / n / ch.length, clip, gap: (gap * w) / sr, cen: den ? num / den : 0, jump };
}
function wav(f, ch, sr) { const n = ch[0].length, c = ch.length, o = Buffer.alloc(44 + n * c * 2); o.write('RIFF', 0); o.writeUInt32LE(36 + n * c * 2, 4); o.write('WAVEfmt ', 8); o.writeUInt32LE(16, 16); o.writeUInt16LE(1, 20); o.writeUInt16LE(c, 22); o.writeUInt32LE(sr, 24); o.writeUInt32LE(sr * c * 2, 28); o.writeUInt16LE(c * 2, 32); o.writeUInt16LE(16, 34); o.write('data', 36); o.writeUInt32LE(n * c * 2, 40); let p = 44; for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { o.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(ch[k][i] * 32767))), p); p += 2; } fs.writeFileSync(f, o); }
const lufs = (f) => { const t = spawnSync('ffmpeg', ['-hide_banner', '-i', f, '-af', 'apad=pad_dur=0.4,ebur128=framelog=quiet', '-f', 'null', '-']).stderr.toString(), m = /I:\s+(-?[\d.]+|-inf)/.exec(t.slice(t.lastIndexOf('Summary'))); return m ? m[1] : '?'; };
console.log(`${'name'.padEnd(22)}   sec   peak    rms   lufs  centr clip      dc    gap  seam`); let bad = 0;
function report(name, r) {
  const ch = r.ch.map((s) => { const u = Buffer.from(s, 'base64'); return new Float32Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.length)); }), m = measure(ch, r.sr, r.seam ?? -1), f = path.join(out, name.replace(/[/.]/g, '_') + '.wav'); wav(f, ch, r.sr);
  const flags = [m.clip > 0 && 'CLIP', Math.abs(m.dc) > 0.004 && 'DC', !(m.pk > 0) && 'SILENT', +m.jump > 1.5 && 'SEAM'].filter(Boolean); if (flags.length) bad++;
  console.log(`${name.padEnd(22)} ${pad(m.sec.toFixed(2), 5)} ${pad(db(m.pk), 6)} ${pad(db(m.rms), 6)} ${pad(lufs(f), 6)} ${pad(m.cen.toFixed(0), 6)} ${pad(m.clip, 4)} ${pad(m.dc.toFixed(4), 7)} ${pad(m.gap.toFixed(2), 6)} ${pad(m.jump, 5)} ${flags.join(' ')}${r.titles ? '  ' + r.titles.join(' / ') : ''}`);
  if (!opt.nopics) spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', f, '-lavfi', `showspectrumpic=s=${m.sec > 10 ? 1400 : 700}x360:mode=combined:color=viridis:scale=log:fscale=log:drange=90`, f.replace('.wav', '.png')]);
}
try {
  const p = await (await b.newContext({ viewport: { width: 1100, height: 800 } })).newPage(); p.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', e.message); }); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log('console.' + m.type(), m.text().slice(0, 300)); });
  const t0 = Date.now(); await p.goto((process.env.BASE || 'http://localhost:5180') + '/sound.html', { waitUntil: 'load' }); await p.waitForFunction('window.__ready===true', null, { timeout: 60000 }); console.log('all sounds made', Date.now() - t0, 'ms after navigation; limiter gain for a quiet tone', (await p.evaluate('snd.unity()')).toFixed(3));
  for (const k of await p.evaluate('snd.keys()')) if (only.test(k)) report(k, await p.evaluate((q) => window.snd.one(q), k));
  for (const [n, f, o] of [['engine_out', 'engine', {}], ['engine_in', 'engine', { inside: true }], ['engine_electric', 'engine', { electric: true }], ['engine_wet', 'engine', { wetRoad: 1 }], ['idle_out', 'idle', {}], ['idle_in', 'idle', { inside: true }]]) if (only.test(n)) report(n, await p.evaluate(([a, q, s]) => window.snd[a](s, q), [f, o, f === 'idle' ? 12 : 36]));
  for (const k of await p.evaluate('snd.places()')) if (only.test('place_' + k)) report('place_' + k, await p.evaluate((q) => window.snd.place(30, q), k));
  const st = await p.evaluate('snd.stations()'); for (let i = 0; i < st.length; i++) if (only.test('radio_' + st[i].id)) report('radio_' + st[i].id, await p.evaluate(([a, s, q, z]) => window.snd.station(a, s, z, q), [i, secs, +(opt['station-from'] || 0), +(opt.seed || 1)]));
  for (const [n, inside] of [['drive_out', false], ['drive_in', true]]) if (only.test(n)) report(n, await p.evaluate(([s, q]) => window.snd.drive(s, q), [40, inside]));
  if (only.test('live')) { // the real thing in real time: node count and cost of the per-frame call
    await p.evaluate(`(async()=>{await audio.unlock();audio.engineOn(true);Object.assign(amb,{city:.8,green:.4,crowd:.4,water:.2,inside:true});sim.f.inside=true;audio.radio.toggle();drive(1,0)})()`); let hi = 0, sum = 0; for (let i = 0; i < 24; i++) { await p.waitForTimeout(500); const n = await p.evaluate('snd.wired()'); hi = Math.max(hi, n); sum += n; }
    const cost = await p.evaluate('snd.cost()'); console.log(`live: ${await p.evaluate("audio.ctx.state")} nodes avg ${(sum / 24).toFixed(0)} max ${hi}; engine feed ${cost[0].toFixed(1)} us a call, heap growth over 8000 calls ${(cost[1] / 1024).toFixed(0)} KB; now playing "${await p.evaluate('audio.radio.nowPlaying')}"`);
  }
  console.log(bad ? `${bad} flagged` : 'nothing flagged', '->', out);
} finally { await b.close(); }
