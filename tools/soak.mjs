// Soak test: a robot cruises around town from N bus stops for S seconds of game each. Whenever the bus gets no further than 6 m for 45 seconds, it writes down who waits for whom.
// node tools/soak.mjs [snapshots.jsonl]   env N=14 S=600 HOUR=18 BASE=http://localhost:5180
import fs from 'node:fs';
import { chromium } from 'playwright-core';
import { slot, CHROME, ARGS } from './slot.mjs'; await slot(); const FILE = process.argv[2];
const b = await chromium.launch({ executablePath: CHROME, headless: false, args: ARGS }), p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage();
p.on('pageerror', (e) => console.log('ERR', e.message.slice(0, 300)));
await p.goto((process.env.BASE || 'http://localhost:5180') + '/?free&mute&q=low&dpr=0.5&hour=' + (process.env.HOUR || 9), { waitUntil: 'load' }); await p.waitForFunction('window.__ready===true', null, { timeout: 120000 });
await p.evaluate(`import('/src/dev/jobber.ts')`);
await p.evaluate(() => {
  const g = window.game, sum = window.JAM = { waits: [], snaps: [] }; let still = 0, snap = false, was = 0, T = 0, sx = 0, sz = 0;
  const near = (r) => g.traffic.cars.filter((c) => Math.hypot(c.x - g.bus.x, c.z - g.bus.z) < r);
  window.jamStep = () => { const v = Math.abs(g.bus.speed), dt = g.time - was; was = g.time; if (dt <= 0 || dt > 1) return false; T += dt;
    if (still === 0) { sx = g.bus.x; sz = g.bus.z; } if (Math.hypot(g.bus.x - sx, g.bus.z - sz) < 6) still += dt; else { if (still > 30) sum.waits.push([Math.round(still), Math.round(sx), Math.round(sz), g.world.nearestEdge(sx, sz, 30)?.edge.name]); still = 0; snap = false; }
    if (still > 45 && !snap) { snap = true; const id = (t) => !t ? null : t.who === 'car' ? 'c' + t.id : t.who; sum.snaps.push({ t: Math.round(T), x: Math.round(g.bus.x), z: Math.round(g.bus.z), h: +g.bus.heading.toFixed(2), road: g.world.nearestEdge(g.bus.x, g.bus.z, 30)?.edge.name, cars: near(38).map((c) => { const l = {}; g.bus.toLocal(c.x, c.z, l); return { id: 'c' + c.id, k: c.kind, at: [Math.round(l.x), Math.round(l.z)], h: +((c.heading - g.bus.heading) * 57.3).toFixed(0), v: +c.speed.toFixed(1), doing: c.doing, why: c.why, blk: id(c.blk), still: Math.round(c.still), gap: +Math.min(99, c.gap).toFixed(1), line: +Math.min(99, c.line).toFixed(1), y: +c.yieldT.toFixed(0), back: +c.back.toFixed(1), force: +c.force.toFixed(1), dodge: id(c.dodge), want: c.want, li: c.plan[c.at]?.li, lane: c.plan[c.at]?.lane, turn: c.plan.find((s, j) => j >= c.at && !s.lane)?.turn?.toFixed(1) }; }) }); }
    return false; };
});
const N = +(process.env.N || 8), S = +(process.env.S || 600); let tot = 0;
const spots = await p.evaluate((N) => { const l = window.game.world.stops, o = []; for (let i = 0; i < N; i++) { const s = l[Math.floor((i + 0.5) * l.length / N)]; o.push([s.bx, s.bz, s.heading, s.name]); } return o; }, N);
for (const s of spots) { const r = await p.evaluate(([s, S]) => window.jobber.run('', [s[0], s[1], s[2]], 'cruise', { max: S, until: () => window.jamStep() }), [s, S]).catch((e) => ({ err: String(e).slice(0, 200) })); tot += S; const J = await p.evaluate(() => { const j = window.JAM; const o = { waits: j.waits.splice(0), snaps: j.snaps.splice(0) }; return o; });
  console.log(new Date().toTimeString().slice(0, 8), s[3], r.err ?? '', 'over 30 s:', JSON.stringify(J.waits), 'stuck', JSON.stringify(r.stuck ?? [])); for (const q of J.snaps) if (FILE) fs.appendFileSync(FILE, JSON.stringify(q) + '\n'); else console.log('   ', JSON.stringify(q)); }
console.log('game minutes', tot / 60); await b.close();
