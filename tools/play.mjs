#!/usr/bin/env node
// Plays like a person: only keys, clicks and touches, through every screen, and checks after each that the game did it. Works on a finished build and on the live site.
//   node tools/play.mjs URL OUTDIR desk|land|port
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import { slot, CHROME, ARGS } from './slot.mjs';
const [url, out, kind = 'desk'] = process.argv.slice(2), touch = kind !== 'desk'; fs.mkdirSync(out, { recursive: true });
const V = { desk: { viewport: { width: 1366, height: 768 } }, land: { viewport: { width: 844, height: 390 } }, port: { viewport: { width: 390, height: 844 } } }[kind];
await slot(); const b = await chromium.launch({ executablePath: CHROME, headless: false, args: ARGS }); let good = 0; const wrong = [], bad = [];
try {
  const ctx = await b.newContext({ ...V, ...(touch ? { deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36' } : {}) }), p = await ctx.newPage(), cdp = await ctx.newCDPSession(p);
  p.on('pageerror', (e) => bad.push('page: ' + e.message.slice(0, 260))); p.on('console', (m) => m.type() === 'error' && bad.push('console: ' + m.text().slice(0, 260))); p.on('response', (r) => r.status() >= 400 && bad.push(r.status() + ' ' + r.url()));
  const js = (s) => p.evaluate(s), wait = (ms) => p.waitForTimeout(ms), pic = (n) => p.screenshot({ path: `${out}/${kind}-${n}.jpg`, type: 'jpeg', quality: 82 });
  const ok = (name, yes, more = '') => { yes ? good++ : wrong.push(name); console.log(yes ? 'ok   ' : 'WRONG', name, more === '' ? '' : JSON.stringify(more)); };
  const until = async (name, cond, ms = 9000) => { const t = Date.now(); let yes = false; while (!(yes = !!(await js(cond))) && Date.now() - t < ms) await wait(120); ok(name, yes, yes ? '' : cond); return yes; };
  const press = (q) => (touch ? p.tap(q, { timeout: 9000 }) : p.click(q, { timeout: 9000 }));
  const box = async (q) => { const r = await p.locator(q).first().boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2 }; };
  const fingers = new Map(), send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...fingers].map(([id, f]) => ({ id, x: f.x, y: f.y })) });
  const down = async (id, at) => { fingers.set(id, at); await send('touchStart'); }, move = async (id, at) => { fingers.set(id, at); await send('touchMove'); }, up = async (id) => { fingers.delete(id); await send(fingers.size ? 'touchMove' : 'touchEnd'); };
  const NAME = { KeyC: 'Change camera', KeyH: 'Horn', KeyF: 'Doors', Escape: 'Pause', KeyP: 'Take a photo', Space: 'Jump' }, key = async (k) => { if (!touch) return p.keyboard.press(k, { delay: 90 }); if (k === 'KeyE') return p.locator('.ns-touch .act').tap({ timeout: 5000 }); await p.locator(`.ns-touch [aria-label="${NAME[k]}"]:visible`).first().tap({ timeout: 5000 }); };

  const t0 = Date.now(); await p.goto(url); await p.waitForFunction('window.__ready', null, { timeout: 170000 }); await p.waitForSelector('.start'); console.log(kind, 'menu after', ((Date.now() - t0) / 1000).toFixed(1), 's'); await wait(1500);
  ok('author on the menu', await js(`/Zayne.Zhang/.test(document.body.innerText)`));
  await press('.start'); await until('shift starts', `game.mode==='drive' && !!game.shift.route && !game.bus.hold`, 30000); await wait(1500); await pic('1-start'); ok('no author while driving', !(await js(`/Zayne/.test(document.body.innerText)`)));

  if (await js(`!game.coach.tutorial`)) ok('a first shift teaches', false); await until('the first card says how to go', `/hold (this|the go pedal)/i.test(document.querySelector('.ns-hud .hint')?.innerText||'')`, 20000); await pic('1-hint');

  // the driver's seat
  if (touch) { const go = await box('.pedal.go'); await down(1, go); await until('go pedal drives', 'bus.speed>3'); const w = await box('.ns-touch .wheel'); await down(2, { x: w.x, y: w.y - w.r * 0.8 }); await move(2, { x: w.x + w.r * 0.7, y: w.y - w.r * 0.4 }); await wait(500); ok('wheel steers', Math.abs(await js('bus.steer??game.input.steer')) > 0.05, await js('game.input.steer')); await up(2); await up(1); const s = await box('.pedal.stop'); await down(3, s); await until('brake stops', 'Math.abs(bus.speed)<0.3', 12000); await up(3); }
  else { await p.keyboard.down('KeyW'); await until('W drives', 'bus.speed>3'); await p.keyboard.down('KeyD'); await wait(500); ok('D steers', Math.abs(await js('game.input.steer')) > 0.05, await js('game.input.steer')); await p.keyboard.up('KeyD'); await p.keyboard.up('KeyW'); await p.keyboard.down('KeyS'); await until('S brakes', 'bus.speed<0.3', 12000); await p.keyboard.up('KeyS'); if (await js('bus.speed<-0.2')) { await p.keyboard.down('Space'); await wait(900); await p.keyboard.up('Space'); } }
  const v0 = await js('game.view'); await key('KeyC'); await wait(900); ok('camera changes', (await js('game.view')) !== v0, await js('game.view')); await pic('2-seat'); await key('KeyC'); await wait(500); ok('camera back', (await js('game.view')) === v0);
  await js(`(()=>{ window.__did={}; game.events.on('bus:horn',(e)=>e.on&&(__did.horn=1)); const f=game.hud.flash; game.hud.flash=(k)=>{ __did[k]=1; f(k); }; })()`); await key('KeyH'); await wait(300); ok('horn sounds', await js('!!__did.horn'));
  if (!touch) { await p.keyboard.press('KeyM'); await wait(900); ok('map opens', await js('game.hud.mapOpen')); await pic('3-map'); await p.keyboard.press('KeyM'); await wait(500); ok('map closes', !(await js('game.hud.mapOpen'))); const l = await js('bus.head'); await p.keyboard.press('KeyL', { delay: 90 }); await wait(300); ok('lights switch', (await js('bus.head')) !== l); await p.keyboard.press('KeyQ'); await wait(400); }
  
  // doors, standing still
  if (Math.abs(await js('bus.speed')) < 0.3) { const d = await js('bus.doorsWant'); await key('KeyF'); await wait(1500); ok('doors move', (await js('bus.doorsWant')) !== d, await js('+bus.doorF.toFixed(2)')); await key('KeyF'); await wait(1500); }

  // pause and every screen behind it
  await key('Escape'); await until('pause', 'game.paused'); await pic('4-pause'); const T = await js('game.time'); await wait(600); ok('time stands still', (await js('game.time')) === T);
  for (const s of ['routes', 'album', 'settings']) { await press(`[data-go="${s}"]`); await wait(700); ok(s + ' opens', await js(`!!document.querySelector('.ns-menus .screen.${s}, .ns-menus .${s}')`)); await pic('5-' + s); if (s === 'settings') { ok('author in the credits', await js(`/Zayne.Zhang/.test(document.body.innerText)`)); await p.locator('[data-k="invertY"][data-v="1"]').scrollIntoViewIfNeeded(); await press('[data-k="invertY"][data-v="1"]'); await wait(200); ok('setting kept', await js('game.save.settings.invertY===true')); await press('[data-k="invertY"][data-v=""]'); } await press('.ns-menus .back'); await wait(500); }
  await press('[data-a="resume"]'); await until('goes on', '!game.paused'); 

  // off the bus, for a walk and a sprint, and back
  await js('game.bus.speed'); await wait(700); if (touch) { const s = await box('.pedal.stop'); await down(3, s); await wait(700); await up(3); await until('getting off is offered', `/get off/i.test(game.foot.near?.text||'')`, 25000); }
  await until('standing', `Math.abs(bus.speed)<0.2`); await key('KeyE'); await until('on foot', `game.mode==='walk' && game.foot.state==='walk'`, 12000); await wait(600); await pic('6-foot');
  const at = () => js('[game.me.x,game.me.z]'), far = (a, c) => Math.hypot(a[0] - c[0], a[1] - c[1]); let a = await at(), n = 0;
  const go = async (dash) => { if (touch) { const s = { x: V.viewport.width * 0.2, y: V.viewport.height * 0.62 }; if (dash) await p.locator('.ns-touch [aria-label="Sprint"]').tap(); await down(5, s); await move(5, { x: s.x, y: s.y - 48 }); await wait(2200); await up(5); } else { if (dash) await p.keyboard.down('ShiftLeft'); await p.keyboard.down('KeyW'); await wait(2200); await p.keyboard.up('KeyW'); if (dash) await p.keyboard.up('ShiftLeft'); } };
  await go(false); let c = await at(); n = far(a, c); ok('walks', n > 1.5, +n.toFixed(1)); if (touch) { const l = { x: V.viewport.width * 0.75, y: V.viewport.height * 0.35 }; const y0 = await js('cam.yaw'); await down(6, l); for (let i = 1; i <= 8; i++) await move(6, { x: l.x - i * 14, y: l.y }); await up(6); await wait(300); ok('looks round', Math.abs((await js('cam.yaw')) - y0) > 0.1); }
  a = await at(); await go(true); c = await at(); ok('sprints', far(a, c) > 1.5, +far(a, c).toFixed(1)); await key('Space'); await wait(150); await pic('7-walk'); await key('KeyP'); await wait(1200); ok('photo taken', await js('!!__did.photo'));
  // to the front door again: walk with the same keys until the game offers it
  await js(`(()=>{ const v=new THREE.Vector3(); bus.toWorld(bus.spec.width/2+1.1,0,bus.model.doorOut.front.z,v); game.me.x=v.x; game.me.z=v.z; })()`); await wait(700); await until('offers the bus', `/bus|board|get on|seat|wheel/i.test(game.foot.near?.text||'')`); await key('KeyE'); await until('back at the wheel', `game.mode==='drive' && game.foot.state==='bus'`, 15000); await pic('8-back');

  // end the shift, spend time in the depot, close the page and come back
  await key('Escape'); await until('pause again', 'game.paused'); await press('[data-go="quit"]'); await until('back on the menu', `game.mode==='title' && !!document.querySelector('.start')`, 20000); await wait(1200); ok('author again', await js(`/Zayne.Zhang/.test(document.body.innerText)`)); await press('[data-go="depot"]'); await wait(1200); ok('depot opens', await js(`!!document.querySelector('.ns-menus .item')`)); await pic('9-depot'); await press('.ns-menus .back'); await wait(500);
  await press('[data-go="free"]'); await until('free roam', `game.mode==='drive' && !game.shift.route && !game.bus.hold`, 30000); await wait(1500); await pic('A-free');
  if (touch) { await wait(1500); await p.locator('.ns-hud .mini').tap({ timeout: 5000 }); await wait(900); ok('map opens', await js('game.hud.mapOpen')); await pic('3-map'); await p.locator('.ns-map .x').tap(); await wait(500); ok('map closes', !(await js('game.hud.mapOpen'))); await p.locator('.ns-touch [aria-label="More controls"]').tap(); await wait(500); const l = await js('bus.head'); await p.locator('.ns-touch .tray [aria-label="Lights"]').tap(); await wait(300); ok('lights switch', (await js('bus.head')) !== l); }
  const ms = await js(`new Promise(r=>{const t=[];let l=performance.now();const f=()=>{const n=performance.now();t.push(n-l);l=n;t.length<150?requestAnimationFrame(f):r(t.sort((a,b)=>a-b)[75])};requestAnimationFrame(f)})`); ok('smooth', ms < 25, +ms.toFixed(1) + ' ms a frame');
  const s1 = await js(`localStorage.getItem('next-stop-lah')`); ok('something saved', !!s1); await p.reload(); await p.waitForFunction('window.__ready', null, { timeout: 170000 }); await p.waitForSelector('.start'); ok('remembered after a reload', await js(`JSON.stringify(game.save.hints)!=='{}'`));
} catch (e) { wrong.push('stopped: ' + e.message.split('\n')[0]); console.log('STOPPED', e.message.slice(0, 600)); } finally { await b.close(); }
console.log(`${kind}: ${good} fine, ${wrong.length} wrong ${JSON.stringify(wrong)}, errors ${JSON.stringify([...new Set(bad)])}`);
