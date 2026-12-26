// The complaint level, 0..5: what goes up when you drive badly, what people do about it, and how it calms down again. Works on a shift and in free roam.
import { Vector3 } from 'three';
import type { GameEvents, PersonHandle, SpeakerKind } from '../core/types';
import { clamp } from '../core/shared';
import { perk } from './foot/perks';
import { recorded, speak } from './foot/util';
import type { Game, Law } from './api';
import { createBlock } from './law/block';
import { createRunner } from './law/runner';

type Kind = GameEvents['offence']['kind'];
export const SUMMONS = 'Police summons';
const RULE: Record<Kind, { fine: number; add: number; cool: number; why: string; post: string }> = {
  redlight: { fine: 8, add: 0.8, cool: 5, why: 'Beat the red light', post: 'Captain colour-blind or what? Red also go' },
  speeding: { fine: 6, add: 0.6, cool: 15, why: 'Too fast', post: 'Bus so fast, my hair arrive one stop later' },
  crash: { fine: 5, add: 0.6, cool: 3, why: 'Crash', post: 'Bumper cars open already. Free entry' },
  wrongway: { fine: 8, add: 0.7, cool: 12, why: 'Wrong side of the road', post: 'Bus on wrong side. Holiday overseas is it?' },
  pavement: { fine: 6, add: 0.7, cool: 10, why: 'Bus on the pavement', post: 'Got bus on my pavement. Normal or not?' },
  knockperson: { fine: 12, add: 1.2, cool: 3, why: 'Knocked somebody down', post: 'I only stand there. STAND only' },
  'ran-stop': { fine: 2, add: 0.4, cool: 5, why: 'Drove past a passenger', post: 'I wave. Bus wave back. Then go' },
};
const FILM: [SpeakerKind, string][] = [['student_m', 'Wait, wait. I film first.'], ['auntie', 'Somebody take video or not? Take, take!'], ['office_f', 'Got the plate number. Sending.'], ['uncle', 'Eh, this one must go online.'], ['student_f', 'Do again, do again! Never record!']];
const MINUTE = 14 /* dollars of fines in one minute at most: one bad corner must not empty the purse */, TWICE = 80 /* seconds between two speed cameras that bring the police */;
const CALM = 20, AXLE = 3, QUIT = 25; // seconds of clean driving before people forget; front axle ahead of the bus origin; seconds of clean driving that shake off the police

interface Line { x: number; y: number; z: number; s: number; c: number; h: number; node: number; way: number /* edge * 2 + direction */; left: number; right: number; p: number; seen: number; red: number }

export function createLaw(g: Game): Law {
  // every stop line of the city, in 60 m squares
  const lines = new Map<number, Line[]>(), key = (x: number, z: number) => (Math.floor(x / 60) + 500) * 1000 + Math.floor(z / 60) + 500, o = { x: 0, y: 0, z: 0, heading: 0 };
  for (const e of g.world.edges) for (const dir of [1, -1] as const) {
    const back = dir === 1 ? e.sb : e.sa, lanes = dir === 1 ? e.lanesF : e.lanesB; if (back < 0 || !lanes) continue; const lw = (e.width - 0.7) / (e.lanesF + e.lanesB); g.world.lanePoint(e, dir === 1 ? e.len - back : back, 0, dir, o);
    const l: Line = { x: o.x, y: o.y, z: o.z, s: Math.sin(o.heading), c: Math.cos(o.heading), h: o.heading, node: dir === 1 ? e.b : e.a, way: e.id * 2 + (dir === 1 ? 0 : 1), left: lw / 2 + 2.5, right: lw * (lanes - 0.5) + 0.8, p: 0, seen: -1, red: 0 }, k = key(o.x, o.z), a = lines.get(k); if (a) a.push(l); else lines.set(k, [l]);
  }
  const cool = {} as Record<Kind, number>; for (const k in RULE) cool[k as Kind] = -99;
  let around: Line[] = [], step = 0, lookT = 0, laneT = 0, mild = 0, nagged = -200, armed: Line | null = null, over = 0, wrong = 0, walk = 0, tapX = 1e9, tapZ = 0, clean = 0, chase = false, caught = 0, stood = 0, held = 0, seen = false, away = 0, ways: Set<number> | null = null, waysOf = '', why = 'crash' as Kind | 'other', flashed = -999; const paid: [t: number, n: number][] = [];

  const runner = createRunner(g), block = createBlock(g); let chaseT = 0, blockT = 0, feet = 0 /* seconds on foot in this chase */;
  const tell = (delta: number, text: string) => g.events.emit('complaint', { level: self.level, delta, why: text });
  function add(n: number, text: string) {
    if (n > 0 && g.jobs?.closed) return;
    const was = self.level, easy = g.coach.tutorial; if (easy && n > 0) n /= 2; self.level = clamp(was + n, 0, easy ? 3.5 : 5); if (self.level === was && n < 0) return; if (n > 0) clean = 0; tell(self.level - was || n, text);
    for (let k = Math.floor(was + 1e-6) + 1; k <= Math.floor(self.level + 1e-6); k++) grow(k);
  }
  /** What people do when the level reaches k. */
  function grow(k: number) {
    const b = g.bus;
    if (k === 1) { const [who, line] = FILM[Math.floor(g.random() * FILM.length)]; g.hud.flash('photo'); g.events.emit('say', { who, line, x: b.x + Math.cos(b.heading) * 5, y: b.y + 1.6, z: b.z - Math.sin(b.heading) * 5, from: 'world' }); }
    if (k === 2) g.hud.toast(`“${why === 'other' ? 'This bus captain, wah, I got no words' : RULE[why].post}”`, `Going round on KenaCam, ${(1200 + Math.floor(g.random() * 7800)).toLocaleString('en-SG')} shares`, 'bad');
    if (k === 3) g.hud.toast('The control room phone is ringing', 'It is about you', 'bad'); // the coach lets Auntie Mei speak
    if (k === 4) hunt();
  }
  function hunt() {
    if (chase || held > 0 || g.coach.tutorial) return; const b = g.bus; chase = true; chaseT = 0; blockT = 14; feet = 0; seen = false; caught = stood = away = clean = 0; g.traffic.chase(true); g.hud.toast('Traffic police behind you', 'Pull over, or shake them off', 'bad'); g.events.emit('say', { who: 'police', line: 'Bus captain, pull over. Slowly, slowly.', from: 'world', x: b.x - Math.sin(b.heading) * 25, y: b.y + 1.5, z: b.z - Math.cos(b.heading) * 25 });
  }
  /** The first time a camera, the second time a siren. */
  function camera(limit: number, fine: number) {
    const again = g.time - flashed < TWICE; flashed = g.time; const kmh = Math.round(Math.abs(g.bus.speed) * 3.6); if (g.finds.roll) g.finds.roll.shoot(`${kmh} in a ${limit} zone`, `${fine ? `$${fine} fine. ` : ''}${again ? 'Again! The police are coming' : 'Once more and the police come'}`, null, { keep: false, fine: true }); else g.hud.flash('photo'); if (again) { flashed = -999; hunt(); }
  }
  /** What can still be asked for: not more than the purse holds, and not everything in one minute. */
  function ask(n: number) { while (paid.length && g.time - paid[0][0] > 60) paid.shift(); n = Math.min(n, Math.max(0, MINUTE - paid.reduce((s, p) => s + p[1], 0))); if (!g.shift.route) n = Math.min(n, g.save.money); if (n > 0) paid.push([g.time, n]); return n; }
  function offend(kind: Kind, fine = RULE[kind].fine, n = RULE[kind].add) {
    if (g.time - cool[kind] < RULE[kind].cool || g.jobs.closed) return 0; cool[kind] = g.time; why = kind; if (g.coach.tutorial) fine = 0; else { g.save.stats.fines++; fine = ask(fine); } g.events.emit('offence', { kind, fine }); if (fine) { if (g.shift.dock) g.shift.dock(fine, RULE[kind].why); else g.money(-fine, RULE[kind].why); } add(n, RULE[kind].why); return fine;
  }
  function endChase(level: number, text: string) { chase = false; g.traffic.chase(false); const d = level - self.level; if (d < 0) { self.level = level; tell(d, text); } clean = 0; }

  // ---- the officer: gets out behind, walks up to the driver's window, writes, waves you off
  const STOP = 6.4, at = new Vector3(); let cop: PersonHandle | null = null, copT = 0, copZ = 0, broke = false;
  const ASK: Partial<Record<Kind | 'other', RegExp>> = { redlight: /Red light/, pavement: /pavement/ };
  function pullOver() {
    const b = g.bus, S = b.spec; held = STOP; b.hold = true; copT = 0; copZ = S.wheelbase / 2 + S.frontOverhang - 1.5 - 7; if (cop) g.crowd.free(cop); cop = g.crowd.spawn('police', 12 + g.save.stats.fines % 40); chase = false; clean = 0; g.traffic.chase(false);
    if (!cop) { g.say('police_stop', 'police', { x: b.x - Math.cos(b.heading) * 2, y: b.y + 1.7, z: b.z + Math.sin(b.heading) * 2 }); ticket(); }
  }
  function ticket() { const have = g.save.money, cost = self.level > 4.6 ? 24 : 12, short = Math.max(0, Math.round(cost - have)); broke = short > 0 && !g.shift.route && !g.coach.tutorial && !g.jobs.riders && !g.jobs.taken && g.view !== 'walk'; const owes = short > 0 && !broke && !g.coach.tutorial; g.save.stats.fines++; g.money(-cost, SUMMONS); if (owes) { g.save.owed = Math.min(40, (g.save.owed ?? 0) + short); g.persist(); } g.audio?.play('summons'); g.hud.toast(SUMMONS, !short ? cost > 12 ? 'Double, for the whole parade' : 'Drive nicely now' : broke ? 'You cannot pay, so you work for it' : owes ? `Not enough. The next $${short} you earn is his` : 'First day at work. He closed one eye', 'bad'); endChase(1, 'the police let you go'); }
  function officer(dt: number) {
    if (!cop) return; if (broke && g.view === 'walk') { broke = false; g.crowd.free(cop); cop = null; return; } /* he waits on the pavement now, foot/errands.ts */ const b = g.bus, S = b.spec, was = copT; copT += dt; const said = (t: number) => was < t && copT >= t;
    if (held > 0) {
      const to = S.wheelbase / 2 + S.frontOverhang - 1.5, go = copZ < to; copZ = Math.min(to, copZ + 2.7 * dt); b.toWorld(-S.width / 2 - 0.8, 0, copZ, at); cop.x = at.x; cop.z = at.z; cop.y = g.world.groundY(at.x, at.z, b.y); cop.heading = go ? b.heading : b.heading + Math.PI / 2; cop.speed = go ? 2.7 : 0; cop.anim = go ? 'walk' : copT < 4.6 ? 'phone' : 'wave';
      if (said(1)) { g.glance(cop.x, cop.y + 1.5, cop.z, 2.6); recorded(g, 'police_stop', 'police', cop, ASK[why] ?? /know why/); } if (said(3.7)) { ticket(); recorded(g, 'police_stop', 'police', cop, /bo bian/); }
    } else { if (said(STOP + 0.1) && !broke) recorded(g, 'police_stop', 'police', cop, /drive safely/); cop.speed = 0; cop.anim = copT < STOP + 3 ? 'wave' : 'idle'; if (copT > 40 || Math.hypot(cop.x - g.px, cop.z - g.pz) > 45) { g.crowd.free(cop); cop = null; } }
  }

  function police(dt: number) {
    officer(dt); if (held > 0) { if ((held -= dt) <= 0) { g.bus.hold = false; if (broke && !g.foot.serve()) { broke = false; g.hud.toast('He lets you go', 'No litter here. Very clean street', 'info'); } } return; }
    const what = block.step(dt, chase); if (what === 'through' && chase) { g.points(120, 'Through the gap'); g.hud.toast('Through the gap', 'With one hand of space each side', 'good'); } if (what && chase) blockT = 40;
    if (!chase) { if (runner.who) runner.after(dt); return; } const d = g.traffic.chasing, b = g.bus; if (d < 150) seen = true; chaseT += dt; if (d < 70 && chaseT < 80) clean = Math.min(clean, QUIT - 8); // nobody gives up with the bus in front of the nose
    if (g.view === 'walk') {
      feet += dt; const r = runner.step(dt); if (r === 'got') { runner.after(0); chase = false; clean = 0; g.traffic.chase(false); ticket(); speak(g, 'police', 'Got you. Wah, you run quite fast, ah.', runner.who ?? g.me); } else if (r === 'lost') { endChase(2.4, 'you outran the police'); g.points(150, 'Outran the police'); g.hud.toast('He gave up', 'Officer need to sit down first', 'good'); } else if (feet > QUIT && !runner.on) { endChase(2.5, 'the police gave up'); g.hud.toast('The police gave up', 'They look for a bus. You are not a bus', 'good'); } return;
    }
    if (runner.who) runner.clear(true); if ((blockT -= dt) <= 0 && !block.on) { blockT = 2; if ((self.level > 4.6 || chaseT > 30) && block.set()) { blockT = 45; g.hud.toast('Road block in front', 'Got one gap. Bus size, more or less', 'bad'); g.events.emit('say', { who: 'boss', line: 'Captain! They close the road! Aim nicely, or stop and say sorry.', from: 'radio' }); } }
    const slow = Math.abs(b.speed) < 5 / 3.6 && g.mode === 'drive'; caught = d < 12 && slow ? caught + dt : 0; stood = slow ? stood + dt : 0; away = seen && d > 170 && !slow && chaseT > 16 && !block.on ? away + dt : 0;
    if (caught > 0.7 || stood > 7) pullOver(); // pulled over as told: they come, also when their car is stuck in the traffic
    else if (away > 8) { endChase(2.9, 'you lost the police'); g.points(150, 'Shook off the police'); g.hud.toast('You lost the police', 'In a bus. How?', 'good'); g.events.emit('say', { who: 'boss', line: 'Police call me, ask which bus. I say, which bus? Captain, you owe me one kopi.', from: 'radio' }); } else if (clean > QUIT) { endChase(2.5, 'the police gave up'); g.hud.toast('The police gave up', 'Now you drive like a taxi uncle on Sunday', 'good'); }
  }

  /** Does this stop line speak to us? On the route: only the lines of its own streets. Elsewhere: the line of the street we are on (side roads and slip roads have lines close by). */
  function ours(l: Line, x: number, z: number) {
    const r = g.shift.route; if (r && g.shift.off < 6) { if (waysOf !== r.id) { waysOf = r.id; ways = new Set(r.pathEdges.map((id, i) => id * 2 + (r.pathDirs[i] === 1 ? 0 : 1))); } return ways!.has(l.way); }
    return g.world.nearestEdge(x - l.s * 2.5, z - l.c * 2.5, 16, g.bus.heading, g.bus.y)?.edge.id === l.way >> 1;
  }
  /** Red lights: the front axle passes a stop line while it is red. It counts once the bus is really through, so a late stop on the line is forgiven. */
  function lights(dt: number) {
    const b = g.bus, s = Math.sin(b.heading), c = Math.cos(b.heading), x = b.x + s * AXLE, z = b.z + c * AXLE; step++;
    if ((lookT -= dt) <= 0) { lookT = 0.4; around = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const l of lines.get(key(b.x + i * 60, b.z + j * 60)) ?? []) if (Math.abs(l.x - b.x) < 60 && Math.abs(l.z - b.z) < 60) around.push(l); }
    for (const l of around) {
      const dx = x - l.x, dz = z - l.z, p = dx * l.s + dz * l.c, side = dx * l.c - dz * l.s, was = l.p, fresh = l.seen === step - 1; l.p = p; l.seen = step; const red = g.world.signalState(l.node, l.h) === 'red'; l.red = red ? (fresh ? l.red + dt : l.red || 0) : 0;
      if (fresh && was < 0 && p >= 0 && p - was < 4 && side < l.left && side > -l.right && s * l.s + c * l.c > 0.6 && Math.abs(b.y - l.y) < 3 && l.red > 1 && ours(l, x, z)) armed = l;
    }
    if (armed) { if (armed.red === 0 || armed.p < -0.3 || armed.p > 30 || armed.seen !== step) armed = null; else if (armed.p > 2.5) { armed = null; offend('redlight'); } }
  }

  /** Speed limit, side of the road and pavement: a look four times a second. */
  function lane(dt: number) {
    const b = g.bus, v = b.speed, e = g.world.nearestEdge(b.x, b.z, 16, b.heading, b.y), S = g.shift, onLine = !!S.route && S.off < 2.2;
    const E = e && Math.abs(e.y - b.y) < 3 ? e : null; over = E && Math.abs(v) * 3.6 > E.edge.speed + 25 ? over + dt : Math.max(0, over - dt * 2); if (over >= 3) { over = 0; if (g.time - cool.speeding >= RULE.speeding.cool) { camera(E!.edge.speed, offend('speeding')); } }
    // a little over is no matter for the police, but she sees the needle
    const more = E ? Math.abs(v) * 3.6 - E.edge.speed : 0; mild = more > 7 && more < 25 && !g.jobs.busy && !chase && !g.coach.tutorial ? mild + dt : 0; if (mild > 6 && g.time - nagged > 260) { nagged = g.time; mild = 0; const l = [`Limit here is ${E!.edge.speed}, captain. The needle is not for decoration.`, 'Slow down a bit. The aunties are standing.', 'Captain, slowly. The uncle behind still holding his kopi.', 'A bit fast. That camera is looking for a friend.']; g.events.emit('say', { who: 'boss', line: l[Math.floor(g.random() * l.length)], from: 'radio' }); }
    let bad = false; const W = Math.abs(v) > 1.5 && !onLine ? g.world.nearestEdge(b.x, b.z, 12, undefined, b.y) : null, road = !!W && Math.abs(W.y - b.y) < 3; // the street under the wheels, whichever way it runs: with a heading the search skips one-way streets the other way
    if (road && v > 3) { // the kerb-side share of the road belongs to each direction; the middle is where they meet
      const k = W!.edge, a = Math.cos(b.heading - W!.heading), mid = k.width / 2 - 0.35 - ((k.width - 0.7) / (k.lanesF + k.lanesB)) * k.lanesF; if (W!.dist < k.width / 2 && W!.s > k.ma + 3 && W!.s < k.len - k.mb - 3) bad = a > 0.8 ? k.lanesB > 0 && W!.side < mid - 1 : a < -0.8 ? !k.lanesB || W!.side > mid + 1 : false;
    }
    wrong = bad ? wrong + dt : Math.max(0, wrong - dt); if (wrong >= 2.2) { wrong = 0; offend('wrongway'); }
    const ground = g.world.surface(b.x, b.z, b.y); walk = !onLine && Math.abs(v) > 1.5 && !(road && W!.dist < W!.edge.width / 2 - 0.3) && (ground === 'walk' || ground === 'plaza' || ground === 'grass') ? walk + dt : 0; if (walk >= 0.9) { walk = -2; offend('pavement'); }
  }

  const self: Law = {
    level: 0, add,
    fine: (kind) => { offend(kind); },
    reset() { self.level = 0; flashed = -999; paid.length = 0; clean = over = wrong = walk = away = caught = stood = mild = 0; broke = false; runner.clear(true); block.clear(); tapX = 1e9; armed = null; around = []; lookT = 0; if (held > 0) { held = 0; g.bus.hold = false; } if (cop) { g.crowd.free(cop); cop = null; } if (chase) { chase = false; g.traffic.chase(false); } for (const k in cool) cool[k as Kind] = -99; },
    update(dt) {
      if ((g.mode !== 'drive' && g.mode !== 'walk') || g.jobs.closed) return; const b = g.bus, driving = g.mode === 'drive', v = Math.abs(b.speed);
      if (driving) { lights(dt); if ((laneT += dt) >= 0.25) { lane(laneT); laneT = 0; } } police(dt); if (self.level <= 0) return;
      clean += dt * (v > 1.5 || !driving || b.doorsWant ? 1 : 0.4); // parking and waiting also works, only slower
      if (clean > CALM && !chase) { const was = self.level; self.level = Math.max(0, was - (dt / 22) * perk.cool); if (Math.ceil(self.level) < Math.ceil(was)) tell(-1, self.level ? 'people start to forget' : 'all forgiven'); }
    },
  };
  const E = g.events;
  E.on('bus:bump', (e) => {
    if (g.mode !== 'drive' || e.what === 'kerb' || g.jobs.closed) return; if (e.what === 'person') { offend('knockperson'); return; }
    const again = Math.hypot(e.x - tapX, e.z - tapZ) < 7; if (e.what !== 'car') { tapX = e.x; tapZ = e.z; if (again) return; } // working free from a tight corner is one bump, not twenty
    if (e.what !== 'prop' && e.speed > 2) { offend('crash', clamp(Math.round(2 + e.speed), 3, 12), clamp(0.25 + e.speed * 0.07, 0.4, 1)); return; }
    if (e.what === 'prop' && /^signal/.test(e.prop ?? '') && e.prop !== 'signal_ped') { why = 'crash'; add(0.8, 'Knocked down a traffic light'); g.hud.toast('Traffic light down', 'Now who is going to tell the cars?', 'bad'); return; }
    if (again) return; tapX = e.x; tapZ = e.z; why = 'crash'; add(0.14, e.what === 'prop' ? 'Knocked something over' : 'A small bump');
  });
  E.on('stop:missed', () => { why = 'ran-stop'; add(0.5, 'Missed a stop'); });
  E.on('shift:end', () => self.reset());
  return self;
}
