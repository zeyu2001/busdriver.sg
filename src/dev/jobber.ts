// The job tester: a scripted captain takes the paid jobs of free roam and brings them to an end, good or bad (dev only). Load with import('/src/dev/jobber.ts') once the game is ready, then
//   await jobber.run('charter', [x, z, heading], 'win')      or how it should go wrong: 'late' parks after the pick-up, 'rough' throws everybody around, 'ignore' never goes there, 'cruise' drives round the town for itself and lets every job pass, 'away' takes the job and drives off, 'wrong' tries the farthest place first (lost)
// and read the report: seconds, pay, what was said, where it got stuck, what jobs.update cost. `until` stops early for a picture.
import { clamp } from '../core/shared';
import type { Game } from '../game/api';
import type { JobsPlus } from '../game/jobs';
import type { Kind } from '../game/jobs/kit';
import type { Track } from '../game/track';
import type { Robot } from './robot';

export type How = 'win' | 'late' | 'rough' | 'ignore' | 'away' | 'wrong' | 'cruise';
const W = window as unknown as { game: Game; robot: Robot }, g = W.game, J = g.jobs as JobsPlus, q = { x: 0, y: 0, z: 0, heading: 0 }, loc = { x: 0, z: 0 }, inp = g.input as unknown as { steer: number; throttle: number; brake: number; handbrake: boolean };
let line: Track | null = null, goal = '', spot = '', along = 0, aim = '', still = 0, rev = 0, dwell = 0, replan = 0, why = '', top = 46;
const stuck: string[] = [], log: string[] = [], bumps: string[] = []; let t0 = 0; const now = () => g.time - t0, note = (s: string) => log.push(`${now().toFixed(0).padStart(4)} ${s}`);
g.events.on('say', (e) => note(`${e.who}: ${e.line}`)); g.events.on('objective', (e) => { if (e.text && !('quiet' in e && e.quiet)) note(`> ${e.text}${'sub' in e && e.sub ? ` (${e.sub})` : ''}`); }); g.events.on('money', (e) => note(`$ ${e.delta} ${e.why}`)); g.events.on('bus:bump', (e) => { if (e.speed > 1) bumps.push(`${e.what} ${e.speed.toFixed(1)} at ${Math.round(e.x)},${Math.round(e.z)}`); });

/** The best line from here to where the job sends us. */
function plan(x: number, z: number, stop: boolean) {
  const R = J.roads, h = R.here(); line = null; if (!h) return; R.search(h, 3200); const s = J.desk?.to;
  if (stop && s) line = R.line(R.at(s)); else for (const dir of [1, -1] as const) { const n = g.world.nearestEdge(x, z, 20); if (!n) break; const e = n.edge, l = R.line({ way: e.id * 2 + (dir === 1 ? 0 : 1), along: dir === 1 ? n.s : e.len - n.s }); if (l && (!line || l.length < line.length)) line = l; } along = 0;
}
function drive(dt: number, how: How) {
  const b = g.bus, d = J.desk, v = b.speed, L = b.spec.wheelbase, nose = L / 2 + b.spec.frontOverhang; inp.steer = inp.throttle = inp.brake = 0; inp.handbrake = false; why = '';
  if (!d && how !== 'cruise') { inp.brake = 1; return; } if (d?.early) goal = g.objective?.text ?? ''; const early = !!d?.early || g.objective?.text === goal, park = how === 'ignore' || (how === 'late' && (!early || (d?.kind === 'lost' && d.phase === 'on')) && d?.phase !== 'sorry');
  let to = d?.at as { x: number; z: number } | null; if (how === 'cruise') { if (!round || Math.hypot(round.x - b.x, round.z - b.z) < 45) { const l = g.world.stops.filter((s) => { const m = Math.hypot(s.bx - b.x, s.bz - b.z); return m > 300 && m < 900; }), s = l[Math.floor(Math.random() * l.length)]; round = { x: s.bx, z: s.bz }; } to = round; }
  else if (d?.kind === 'lost' && d.blips.length > 1 && d.phase === 'on') { let o = d.blips.find((q) => q.label === spot); if (!o) { o = how === 'wrong' ? d.blips.reduce((m, q) => (Math.hypot(q.x - b.x, q.z - b.z) > Math.hypot(m.x - b.x, m.z - b.z) ? q : m)) : d.blips.reduce((m, q) => (Math.hypot(q.x - b.x, q.z - b.z) < Math.hypot(m.x - b.x, m.z - b.z) ? q : m)); spot = o.label ?? ''; } to = o; } // one place after the other, not back and forth with the arrow
  if (how === 'away' && d?.phase === 'on' && early) to = { x: 2 * b.x - to!.x, z: 2 * b.z - to!.z };
  if (d?.phase === 'sorry' && how !== 'cruise' || park || !to) { inp.handbrake = true; if (Math.abs(v) > 0.2) inp.brake = 1; else b.doorsWant = d?.phase === 'sorry'; return; }
  const at = d?.to, atStop = how !== 'cruise' && !!at && Math.hypot(at.bx - to.x, at.bz - to.z) < 1; if (atStop && d!.here(at)) { const end = line ? line.length - along : 0; if (end < 2.5 || dwell > 0) { inp.brake = 1; b.doorsWant = true; dwell += dt; if (dwell > 50) { stuck.push(`${now().toFixed(0)} s: doors open at ${at.name} for 50 s, hint "${g.objective?.sub}"`); dwell = -1e9; } return; } }
  if (dwell) { b.doorsWant = false; dwell = 0; } if (b.doorsWant) b.doorsWant = false; if (b.doorF > 0.05) { inp.brake = 1; return; }
  const key = `${Math.round(to.x)},${Math.round(to.z)}`; replan -= dt; let off = 0; if (line) { const p = line.project(b.x, b.z, along); along = p.along; off = Math.abs(p.off); } if (key !== aim || ((!line || off > 14) && replan <= 0)) { aim = key; replan = 3; plan(to.x, to.z, atStop); }
  if (!line) { why = 'no way'; still += dt; inp.throttle = 0.4; round = null; if (still > 20) { stuck.push(`${now().toFixed(0)} s: no way from ${Math.round(b.x)},${Math.round(b.z)}`); still = 0; } return; }
  const T = line, look = 6.5 + Math.max(0, v) * 0.55, rx = b.x - (Math.sin(b.heading) * L) / 2, rz = b.z - (Math.cos(b.heading) * L) / 2; T.at(along + look, q); if (along + look > T.length) { q.x += Math.sin(q.heading) * (along + look - T.length); q.z += Math.cos(q.heading) * (along + look - T.length); }
  let shift = 0; const hx = q.x, hz = q.z, hh = q.heading; for (const o of g.traffic.cars) { if (!o.parked || o.speed > 0.2) continue; b.toLocal(o.x, o.z, loc); if (loc.z < -7 || loc.z > 34) continue; T.at(along + loc.z, q); const side = Math.cos(q.heading) * (o.x - q.x) - Math.sin(q.heading) * (o.z - q.z); if (side > -0.6 && side < 4.5) shift = Math.max(-4.2, Math.min(shift, side - b.spec.width / 2 - o.h.width / 2 - 0.55)); } // round a parked car, on its right
  const aside = (m: number) => { q.x += Math.cos(q.heading) * m; q.z -= Math.sin(q.heading) * m; }; q.x = hx; q.z = hz; q.heading = hh; aside(shift);
  const dx = q.x - rx, dz = q.z - rz, s = Math.sin(b.heading), c = Math.cos(b.heading), lx = c * dx - s * dz, lz = s * dx + c * dz; inp.steer = clamp(-Math.atan2(2 * L * lx, lx * lx + lz * lz) / Math.min(0.74, Math.atan((L * 3.4) / Math.max(1, v * v))), -1, 1);
  let vt = (d?.kind === 'race' && !early ? Math.max(top, 52) : top) / 3.6; const n = T.bend(along, along + 9), f = T.bend(along + 9, along + 32); if (n > 0.012) vt = Math.min(vt, Math.sqrt(1.9 / n)); if (f > 0.012) vt = Math.min(vt, Math.sqrt(1.9 / f) + 3); if (shift < -0.2) vt = Math.min(vt, 5);
  const brakeTo = (m: number, w: string) => { const k = m < 0.4 ? 0 : Math.sqrt(3 * Math.max(0, m - 0.3)); if (k < vt) { vt = k; why = w; } }; if (atStop || d?.kind === 'tour') brakeTo(T.length - along, 'stop'); if (d?.kind === 'tour' && !atStop && Math.hypot(to.x - b.x, to.z - b.z) < 55) vt = Math.min(vt, 4.6);
  for (const l of T.lights) { const m = l.s - (along + nose); if (m < -1.5 || m > 70) continue; const st = g.world.signalState(l.node, l.heading); if (st === 'red' || (st === 'amber' && m > v * 1.6)) brakeTo(m - 0.8, 'light'); }
  for (const o of g.traffic.cars) { b.toLocal(o.x, o.z, loc); if (loc.z < nose - 1 || loc.z > nose + 45) continue; T.at(along + loc.z, q); aside(shift); if (Math.hypot(o.x - q.x, o.z - q.z) < b.spec.width / 2 + o.h.width / 2 + 0.25 || (loc.z < nose + 7 && Math.abs(loc.x) < 2.1 && !(o.parked && shift < 0))) brakeTo(loc.z - nose - o.h.length / 2 - 2.2 + Math.max(0, o.speed) * 0.8, 'car'); }
  for (const [a, w] of [[2, 1.4], [5, 1.5], [9, 1.6], [14, 1.6]] as const) { T.at(along + nose + a, q); if (g.peds.near(q.x, q.z, w)) brakeTo(a - 1.6, 'person'); }
  if (how === 'rough' && !early && why !== 'stop') { if (v > 15.5) rough = 1.4; if ((rough -= dt) > 0) { inp.brake = 1; inp.handbrake = true; return; } inp.throttle = why === 'car' && vt < 6 ? 0 : 1; if (why === 'car' && vt < 6) inp.brake = 1; return; }
  if (v < vt - 0.4) inp.throttle = clamp((vt - v) * 0.6, 0.15, 1); else if (v > vt + 0.25) inp.brake = clamp((v - vt) * 0.35, 0.06, 1); else inp.throttle = 0.12; if (vt < 0.05) { inp.handbrake = Math.abs(v) < 0.4; inp.throttle = 0; inp.brake = Math.max(inp.brake, 0.4); }
  if (Math.abs(v) < 0.3 && why !== 'light') still += dt; else if (Math.abs(v) > 1) still = Math.max(0, still - dt * 4);
  if (still > (why ? 25 : 5)) { stuck.push(`${now().toFixed(0)} s at ${Math.round(b.x)},${Math.round(b.z)}: ${why || 'wall'}, ${Math.round(T.length - along)} m to go`); still = 0; rev = why === 'car' || why === 'person' ? 0 : 2.2; replan = 0; } if (rev > 0) { rev -= dt; inp.throttle = 0; inp.brake = 0.8; inp.steer = -inp.steer; }
}
let rough = 0, round: { x: number; z: number } | null = null;

async function streets() { const t = performance.now(); while (!g.stream.ready(g.bus.x, g.bus.z, 200) && performance.now() - t < 12000) await new Promise((r) => setTimeout(r, 50)); }
export interface Report { kind: string; how: How; won: boolean; paid: number; seconds: number; total: number; offer: string; stuck: string[]; bumps: string[]; ms: number; worst: number; errors: string[]; log: string[]; people: number; cars: number }
async function run(kind: Kind | '', at: [number, number, number] | null, how: How = 'win', o: { until?: (t: number) => boolean; max?: number; top?: number } = {}): Promise<Report> {
  W.robot.stop(); J.stop(); if (at) { if (Math.hypot(at[0] - g.bus.x, at[1] - g.bus.z) > 5) { const p = g.teleport(...at); await p; } g.bus.place(...at); } await streets(); log.length = stuck.length = bumps.length = J.errors.length = 0; t0 = g.time; aim = ''; line = null; still = rev = dwell = rough = 0; goal = spot = ''; top = o.top ?? 46; g.law.reset();
  W.robot.sim(0.2, () => false); const people = g.crowd.count, cars = g.traffic.cars.length; if (kind) for (let k = 0; k < 12 && !J.force(kind); k++); let d = J.desk, done = d, sum = 0, n = 0, worst = 0; const real = J.update.bind(J); J.update = (dt, c) => { const t = performance.now(); real(dt, c); const m = performance.now() - t; sum += m; n++; if (m > worst) worst = m; };
  const offer = g.objective?.text ?? 'none'; let end = false, taken = 0;
  for (let k = 0; k < (o.max ?? 900) / 5 && !end; k++) { W.robot.sim(5, () => { drive(1 / 30, how); d = J.desk; if (d) { done = d; if (!taken && d.phase === 'on') taken = g.time; } if (o.until?.(now())) return (end = true); if (how !== 'cruise' && !d && (done || kind) || (how !== 'cruise' && done && done.phase === 'over')) return (end = true); return false; }); await new Promise((r) => setTimeout(r, 30)); await streets(); }
  J.update = real; const R: Report = { kind: done?.kind ?? kind, how, won: !!done?.won, paid: done?.paid ?? 0, seconds: Math.round(done?.t ?? 0), total: Math.round(now()), offer, stuck: [...stuck], bumps: [...bumps], ms: +(sum / Math.max(1, n)).toFixed(4), worst: +worst.toFixed(2), errors: [...J.errors], log: [...log], people: g.crowd.count - people, cars: g.traffic.cars.length - cars }; return R;
}
Object.assign(window, { jobber: { run, drive, log, jobs: J } });
