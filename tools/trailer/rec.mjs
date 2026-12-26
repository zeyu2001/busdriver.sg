#!/usr/bin/env node
// Records shots of the game for the trailer, one frame at a time, so the video is smooth whatever the computer is doing.
//   node tools/trailer/rec.mjs OUTDIR [shot,shot…] [--fps=60] [--w=1920] [--h=1080] [--q=high] [--test]      needs `npm run dev`
// --stills: instead of a film, one 4K picture (PNG, without the interface) at the moment `still` of each shot.
// --test: 2 frames a second and half the size, to look at a shot before the long take.
// Every shot gives OUTDIR/<name>.mp4 (no sound) and <name>.json: when which voice line, horn, door and bump came. cut.py cuts them together and lays the sound under.
import { chromium } from 'playwright-core'; import { spawn } from 'node:child_process'; import { once } from 'node:events'; import fs from 'node:fs';
import { slot, CHROME, ARGS } from '../slot.mjs'; import { SHOTS } from './shots.mjs';
const A = process.argv.slice(2), opt = (k, d) => A.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d, test = A.includes('--test'), stills = A.includes('--stills'), free = A.filter((a) => !a.startsWith('--')), out = free[0] ?? 'trailer', only = free[1]?.split(',');
const fps = +opt('fps', test ? 2 : 60), W = +opt('w', test ? 960 : 1920), H = +opt('h', test ? 540 : 1080), base = opt('url', process.env.BASE || 'http://localhost:5180'); fs.mkdirSync(out, { recursive: true });
const list = SHOTS.filter((s) => (!only || only.includes(s.name)) && (!stills || s.still !== undefined)); if (!list.length) { console.log('no such shot; there are', SHOTS.map((s) => s.name).join(' ')); process.exit(1); }

// Runs in the page. The clock of the game stands still between two frames.
const TAKE = `(() => {
  const real = performance.now.bind(performance); let v = null; performance.now = () => v ?? real();
  const T = window.__take = { log: [], t: 0 };
  const note = (k, x) => { if (v !== null) T.log.push({ t: +T.t.toFixed(3), k, ...x }); };
  game.events.on('say', (e) => note('say', { who: e.who, line: e.line, clip: e.clip, from: e.from })); game.events.on('bus:horn', (e) => note('horn', { on: e.on })); game.events.on('bus:bump', (e) => note('bump', { what: e.what, speed: e.speed }));
  let doors = false;
  T.start = () => { game.renderer.setAnimationLoop(null); v ??= real(); T.t = 0; T.log.length = 0; };
  // the simulation takes steps of at most 1/30 s; a slow test take makes several of them for one picture
  T.frame = (dt, each) => { const n = Math.max(1, Math.round(dt * 30)); for (let i = 0; i < n; i++) { v += (dt / n) * 1000; T.t += dt / n; each?.(T.t, dt / n); __loop(); T.css(dt / n); } if (bus.doorsWant !== doors) { doors = bus.doorsWant; note('door', { open: doors }); } };
  const rd = robot.drive.bind(robot); robot.drive = (dt) => { rd(dt); if (v !== null) T.hand?.(T.t, dt); }; // after the keys were read
  T.ahead = (x, z) => (x - bus.x) * Math.sin(bus.heading) + (z - bus.z) * Math.cos(bus.heading);
  // what moves by CSS (big words, cards, fades) follows the clock of the game too
  const own = new WeakMap(); T.css = (dt) => { for (const a of document.getAnimations()) { if (a.playState === 'finished' || a.playState === 'idle') continue; let t = own.get(a); if (t === undefined) { t = 0; a.pause(); } else t += dt * 1000; own.set(a, t); const end = a.effect?.getComputedTiming().endTime ?? 0; if (t >= end) a.finish(); else a.currentTime = t; } };
  T.busy = () => (__stats.queue || 0) + (__stats.inflight || 0);
  T.stop = () => { v = null; game.renderer.setAnimationLoop(__loop); };
  // cameras. Bus frame: kerb side, up, ahead
  T.on = (a) => { const s = Math.sin(bus.heading), k = Math.cos(bus.heading); return [bus.x + k * a[0] + s * a[2], bus.y + a[1], bus.z - s * a[0] + k * a[2]]; };
  T.mix = (a, b, f) => a.map((x, i) => x + (b[i] - x) * f); T.ease = (f) => { f = Math.max(0, Math.min(1, f)); return f * f * (3 - 2 * f); };
  T.look = (from, at, fov) => { cam.fix = [...from, ...at, fov ?? 45]; };
})()`;

await slot(); const b = await chromium.launch({ executablePath: CHROME, headless: true, args: ARGS });
try {
  for (const s of list) for (let go = 1; go <= 8; go++) { // the city is never the same twice: `ok` says whether this start is a good one
    const p = await (await b.newContext({ viewport: { width: s.w ?? W, height: s.h ?? H }, deviceScaleFactor: stills ? 2 : s.dpr ?? 1, ...(s.touch ? { isMobile: true, hasTouch: true } : {}) })).newPage(), bad = [], t0 = Date.now();
    p.on('pageerror', (e) => bad.push(e.message.slice(0, 200)));
    await p.goto(`${base}/?mute&dpr=${stills ? 2 : s.dpr ?? 1}&q=${opt('q', test ? 'mid' : 'high')}&${s.url}`); await p.waitForFunction('window.__ready===true', null, { timeout: 180000 }); await p.waitForTimeout(3000);
    await p.addStyleTag({ content: !s.hud || stills ? '#ui{opacity:0!important}' : '.ns-hud .subs{display:none!important}' }); // cut.py writes the subtitles
    await p.evaluate(TAKE);
    const facts = await p.evaluate(`(async () => { const g = game, T = __take, S = window.__shot = {}; ${s.setup ?? ''}; })()`);
    if (s.ok && !s.ok(facts) && go < 8) { console.log(s.name, 'again', JSON.stringify(facts)); await p.context().close(); continue; }
    // hold: nothing moves while the city around the bus is still loading
    if (s.hold) await p.evaluate(`(async () => { __take.start(); for (let i = 0; i < 900 && (i < 40 || __take.busy()); i++) { __loop(); await new Promise((r) => setTimeout(r, 25)); } })()`);
    else { await p.waitForFunction('__take.busy() === 0', null, { timeout: 60000 }).catch(() => {}); await p.waitForTimeout(1500); }
    const file = `${out}/${s.name}`, n = stills ? Math.max(2, Math.round(s.still * 30)) : Math.round(s.secs * fps), step = stills ? 1 / 30 : 1 / fps;
    const ff = test || stills ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '4', '-crf', '12', '-pix_fmt', 'yuv420p', `${file}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
    await p.evaluate(`__take.start(); window.__each = (t, dt) => { const g = game, T = __take, S = __shot; ${s.each ?? ''} }; __take.hand = (t, dt) => { const g = game, T = __take, S = __shot; ${s.hand ?? ''} };`);
    for (let k = 0; k < n; k++) {
      await p.evaluate(`(async () => { __take.frame(${step}, __each); for (let i = 0; i < 40 && __take.busy() > 6; i++) await new Promise((r) => setTimeout(r, 10)); })()`);
      if (stills) { if (k === n - 1) { await p.waitForTimeout(800); await p.evaluate('__take.frame(0.001, __each)'); await p.screenshot({ path: `${file}.png` }); } continue; }
      const pic = await p.screenshot({ type: 'jpeg', quality: 96 });
      if (ff) { if (!ff.stdin.write(pic)) await once(ff.stdin, 'drain'); } else fs.writeFileSync(`${file}_${String(k).padStart(2, '0')}.jpg`, pic);
    }
    const log = await p.evaluate('__take.log'); fs.writeFileSync(`${file}.json`, JSON.stringify({ secs: s.secs, fps, log }, null, 1));
    if (ff) { ff.stdin.end(); await once(ff, 'close'); }
    console.log(s.name, `${n} frames in ${Math.round((Date.now() - t0) / 1000)} s`, facts ? JSON.stringify(facts) : '', log.filter((e) => e.k === 'say').map((e) => `${e.t.toFixed(1)} ${e.who}: ${e.line}${e.clip ? '' : ' (no recording)'}`).join(' | ').slice(0, 700), bad.length ? 'ERR ' + bad.join(' | ') : ''); await p.context().close(); break;
  }
} finally { await b.close(); }
