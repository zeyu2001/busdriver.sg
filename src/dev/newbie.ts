// Scripted new players, to test how the game teaches itself (dev only). Load with import('/src/dev/newbie.ts') on the title page, then
//   await newbie.run('follow', 240)   knows nothing: does only what a card has told it, and remembers it
//   'ignore' drives on and never does what it is told, 'eager' does everything before it is told, 'statue' does nothing at all
// and read the timeline it returns. For pictures: { card: 'doors' } stops when that card is up and freezes the game there, `until` at any moment.
import { clamp } from '../core/shared';
import type { Mode, RouteDef } from '../core/types';
import type { Input } from '../core/input';
import type { Game } from '../game/api';
import type { CoachPlus } from '../game/coach';
import { createTrack } from '../game/track';
import type { Robot } from './robot';

type Kind = 'follow' | 'ignore' | 'eager' | 'statue';
const W = window as unknown as { game: Game; robot: Robot; begin(r: RouteDef | null, fly: boolean): Promise<void>; setMode(m: Mode): void };
const g = W.game, coach = g.coach as CoachPlus, inp = g.input as Input & { steer: number }, log: { t: number; line: string }[] = [], q = { x: 0, y: 0, z: 0, heading: 0 }, loc = { x: 0, z: 0 };
let t0 = 0, card: { id: string; keys: string; at: number; done: boolean } | null = null, seenWas = '', dash = '';
const now = () => g.time - t0, note = (line: string) => log.push({ t: now(), line }), kmh = () => Math.round(Math.abs(g.bus.speed) * 3.6);
g.events.on('hint', (e) => { note(`CARD  ${e.text}${e.keys ? `  [${e.keys}]` : ''}${e.touch ? `  (touch: ${e.touch})` : ''}   <${e.id}, ${kmh()} km/h>`); card = { id: e.id, keys: e.keys ?? '', at: g.time, done: false }; });
g.events.on('hint:clear', (e) => { note(`      card gone <${e.id}>`); if (card?.id === e.id) card = null; });
g.events.on('say', (e) => { if (e.who === 'boss') note(`MEI   "${e.line}"`); });
g.events.on('stop:arrive', (e) => note(`STOP  ${e.stop.name}: ${e.grade}`)); g.events.on('stop:depart', (e) => note(`LEFT  ${e.stop.name}, ${Math.round(e.late)} s late`)); g.events.on('stop:missed', (e) => note(`MISS  ${e.stop.name}`));
g.events.on('offence', (e) => note(`LAW   ${e.kind}`)); g.events.on('bus:bump', (e) => { if (e.speed > 1.5) note(`BUMP  ${e.what} ${e.speed.toFixed(1)}`); }); g.events.on('pax:bell', () => note('BELL'));

/** Keep the picture as it is while the browser draws it and loads the streets. */
let thaw: (() => void) | null = null;
function freeze() { const all = [g.bus as unknown as { update(dt: number): void }, ...(['shift', 'law', 'foot', 'traffic', 'peds', 'pax', 'happen', 'coach'] as const).map((k) => g[k])], was = all.map((s) => s.update); all.forEach((s) => (s.update = () => undefined)); thaw = () => { all.forEach((s, i) => (s.update = was[i])); thaw = null; }; }

async function run(kind: Kind, seconds = 240, o: { stops?: number; back?: number; keep?: boolean; route?: string; card?: string; until?: (t: number) => boolean } = {}): Promise<string> {
  const route = g.world.routes.find((r) => r.id === (o.route ?? '106'))!, T = createTrack(g.world, route), know = new Set<string>(); W.robot.stop(); thaw?.();
  if (!o.keep) { for (const k in g.save.hints) delete g.save.hints[k]; g.save.routes = {}; }
  await W.begin(route, false); if (!o.keep) for (const k in g.save.hints) delete g.save.hints[k];
  if (o.back !== 0) { T.at(route.stopS[0] - (o.back ?? 250), q); g.bus.place(q.x, q.z, q.heading); }
  log.length = 0; card = null; seenWas = ''; t0 = g.time; g.shift.start(route); let along = route.stopS[0] - (o.back ?? 250), did = 0, waited = 0, wiggle = 0, reds = 0;
  const tap = (a: Parameters<Input['tap']>[0]) => inp.tap(a), pon = () => { g.events.emit('bus:horn', { on: true }); g.events.emit('bus:horn', { on: false }); };
  W.robot.sim(seconds, () => {
    const b = g.bus, dt = 1 / 30, v = b.speed; inp.read(dt); const seen = Object.entries(coach.reveal()).filter(([, x]) => x).map(([k]) => k).join(' '); if (seen !== seenWas) { note(`SCREEN ${seen || 'only the speed'}`); seenWas = seen; }
    if (coach.prompt && !dash) { dash = '1'; note('PROMPT ' + coach.prompt.text); } else if (!coach.prompt) dash = '';
    if (o.until?.(now()) || (o.card && card?.id === o.card && g.time - card.at > 0.7) || (o.stops && did >= o.stops && now() > 5) || g.mode === 'results') return true;
    inp.steer = 0; inp.throttle = 0; inp.brake = 0; if (kind === 'statue') return;
    if (kind === 'eager' && now() > 1 && !know.has('all')) { for (const k of ['W', 'S', 'steer', 'F', 'stop', 'X', 'shut']) know.add(k); know.add('all'); pon(); tap('camera'); tap('radio'); tap('indR'); }
    if (kind === 'ignore') { know.add('W'); know.add('steer'); }
    // read the card, and a second and a half later do what it says
    if (kind === 'follow' && card && !card.done && g.time - card.at > 1.5) {
      card.done = true; const k = card.keys; if (k === 'W') know.add('W'); if (k === 'S') know.add('S'); if (/A D|w a s d/.test(k)) { know.add('steer'); wiggle = 0.9; } if (k === 'F') { tap('door'); know.add(b.doorsWant ? 'shut' : 'F'); } if (card.id === 'box' || card.id === 'slow') know.add('stop');
      if (k === 'H') pon(); if (k === 'C') tap('camera'); if (k === 'Q') tap('radio'); if (k === 'X') tap('indR'); if (k === 'L') tap('lights'); if (k === 'E') tap('use');
    }
    along = T.project(b.x, b.z, along).along; const s = g.world.stops[route.stops[Math.min(g.shift.next, route.stops.length - 1)]], sn = Math.sin(s.heading), cs = Math.cos(s.heading), togo = -((b.x - s.bx) * sn + (b.z - s.bz) * cs), close = Math.hypot(b.x - s.bx, b.z - s.bz) < 90;
    if (know.has('steer')) { const L = b.spec.wheelbase, look = 6.5 + Math.max(0, v) * 0.55; T.at(along + look, q); const dx = q.x - b.x + Math.sin(b.heading) * L / 2, dz = q.z - b.z + Math.cos(b.heading) * L / 2, lx = Math.cos(b.heading) * dx - Math.sin(b.heading) * dz, lz = Math.sin(b.heading) * dx + Math.cos(b.heading) * dz; inp.steer = clamp(-Math.atan2(2 * L * lx, lx * lx + lz * lz) / Math.min(0.74, Math.atan((L * 3.4) / Math.max(1, v * v))), -1, 1); }
    if ((wiggle -= dt) > 0) inp.steer = wiggle > 0.45 ? 0.5 : -0.5;
    let want = know.has('W') ? 11.5 : 0; const bend = T.bend(along, along + 30); if (bend > 0.012) want = Math.min(want, Math.sqrt(2 / bend) + 1);
    if (know.has('S') || kind === 'ignore') { // people do not drive into what they see
      for (const c of g.traffic.cars) { b.toLocal(c.x, c.z, loc); if (loc.z > 6 && loc.z < 40 && Math.abs(loc.x) < 2.2) want = Math.min(want, Math.sqrt(3 * Math.max(0, loc.z - 11 - c.h.length / 2)) + Math.max(0, c.speed) * 0.8); }
      const nose = 5.7; for (const l of T.lights) { const d = l.s - along - nose; if (d > -1 && d < 60 && g.world.signalState(l.node, l.heading) !== 'green') { want = Math.min(want, d < 1 ? 0 : Math.sqrt(3 * (d - 0.8))); if (v < 0.2) reds += dt; } }
      for (const d of [2, 6, 10]) if (g.peds.near(b.x + Math.sin(b.heading) * (nose + d), b.z + Math.cos(b.heading) * (nose + d), 1.4)) want = Math.min(want, d - 2);
    }
    const serving = b.doorsWant || b.doorF > 0.05;
    if (know.has('S') && close && togo > -3 && togo < 90 && !g.shift.done[g.shift.next]) { // knows about the box: rolls in. Has only heard "brake": slows down and hopes
      if (know.has('stop')) want = Math.min(want, togo < 0.5 ? 0 : Math.sqrt(2.6 * togo)); else if (togo < 45) want = Math.min(want, 2.5);
      if (Math.abs(togo) < 1 && Math.abs(v) < 0.2) { want = 0; if (know.has('F') && !serving && (waited += dt) > 1) { tap('door'); waited = 0; } }
    }
    if (serving) { want = 0; if (b.doorsWant && b.doorF > 0.95 && g.pax.done && know.has('shut') && (waited += dt) > 2.5) { tap('door'); waited = 0; } }
    if (card?.id === 'back' && card.done) { inp.throttle = 0; inp.brake = togo < -1 ? 1 : 0; return; }
    if (v < want - 0.3) inp.throttle = clamp((want - v) * 0.7, 0.2, 1); else if (v > want + 0.3 && (know.has('S') || kind === 'ignore')) inp.brake = clamp((v - want) * 0.4, 0.1, 1);
    did = g.shift.done.filter((x, i) => x && x !== 'missed' && i < g.shift.next).length; return false;
  });
  if (o.card || o.until) freeze(); note(`END   ${did} stops served, ${Math.round(reds)} s at red lights, comfort ${g.shift.comfort.toFixed(2)}, hints kept: ${Object.keys(g.save.hints).join(' ')}`);
  return log.map((l) => `${l.t.toFixed(1).padStart(6)}  ${l.line}`).join('\n');
}
Object.assign(window, { newbie: { run, log } });
