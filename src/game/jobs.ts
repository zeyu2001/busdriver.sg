// Paid jobs for free roam. Auntie Mei calls with one when it has been quiet for a while; the player takes it by driving to where it begins, and drops it by driving away. The five kinds are in jobs/.
import type { Game, Jobs } from './api';
import { charter } from './jobs/charter';
import { express } from './jobs/express';
import { createGuide } from './jobs/guide';
import { Desk, KINDS, pick, type Draw, type Job, type Kind } from './jobs/kit';
import { lost } from './jobs/lost';
import { race, stake } from './jobs/race';
import { createRoads, type Roads } from './jobs/roads';
import { tour } from './jobs/tour';
import { createPrix, INVITE, PAY as PRIZE, type PrixPlus } from './prix';
import { lapTime } from './prix/board';

const DRAW: Record<Kind, Draw> = { charter, lost, race, tour, express };
const SIGN: Record<Kind, string> = { charter: 'Charter', lost: 'Finding ah ma', race: 'Siam! Racing', tour: 'City tour', express: 'Makan express' }; // on the front of the bus while the job runs
const FIRST = 8, NEXT = [25, 38], BREATHER = [32, 46], ANSWER = 17; // seconds until the first call, after an offer nobody wanted, and after a job; seconds to pick one of two
const CARD: Record<Kind, [string, string]> = { charter: ['Private charter', 'Up to $18'], lost: ['Find a lost ah ma (grandma)', 'Up to $16'], race: ['Race Uncle Seng', '$18'], tour: ['City tour', 'Up to $18'], express: ['Rush some food', 'Up to $20'] };
const HELLO = 'No timetable today, captain. People call me for small jobs. Which one you want?', ASK = ['Two people on the line. Which one you want?', 'Phone ringing nonstop. You pick one.', 'Got two jobs. Choose faster, they waiting.', 'One for you, one for somebody else. You choose first.'], CHOSE = ['You never answer, so I choose for you.', 'So quiet. Okay, auntie decide.'], GONE = 'Aiyo, that one gone already. Take this one.';
const YES = ['Good, good. I tell them you coming.', 'Steady. I write your name down. In pen.', 'Okay, this one yours. Drive like I sitting behind you.'], AWAY = ['Wrong way, captain. I pass it to somebody else, ah.', 'You go where? Okay, okay. Next time.'], LATE = ['So long already, captain. They call taxi already.', 'They cannot tahan already. Next one, faster.'], NONE_HERE = 'Aiyo, both gone already. Wait, the phone sure ring again.', OFFROAD = 'Got it. Go back to the road first, then I tell you where.';

/** For the testers: the job that runs, and a way to ask for one. */
export interface JobsPlus extends Jobs { readonly prix: PrixPlus; readonly desk: Desk | null; /** The two kinds on the card now. */ readonly asking: Kind[] | null; readonly roads: Roads; /** Seconds to the next call. */ readonly wait: number; /** Call with this kind now. False: no good place for it here. */ force(k: Kind): boolean; /** Drop everything. */ stop(): void; readonly kinds: Kind[]; /** What went wrong while a job was running. */ readonly errors: string[] }

const OFF = 'Off service';
export function createJobs(g: Game): JobsPlus {
  const prix = createPrix(g, () => { on = false; }), roads = createRoads(g), guide = createGuide(g, roads), old: { desk: Desk; t: number }[] = [], errors: string[] = []; let desk: Desk | null = null, job: Job | null = null, wait = FIRST, still = 0, gain = 0, idle = 0, aims: { x: number; z: number; near: number; best: number }[] = [], was: Kind | '' = '', goal: Desk['at'] = null, road = 1e9 /* the shortest way by road so far */, road0 = 0 /* and at first */, heard = -9, shown = OFF, px = 0, pz = 0, on = false;
  const between = (l: number[]) => l[0] + g.random() * (l[1] - l[0]);
  const sign = (t: string) => { if (t !== shown && !g.shift.route) g.bus.model.setBlind('', t); shown = t; };
  /** A fresh start: nothing of ours is left anywhere. */
  function wipe() { shut(); seek = null; sign(OFF); desk?.clear(); desk = job = null; for (const o of old) o.desk.clear(); old.length = 0; }
  /** The job is over: its people may finish their walk while the next one is a while away. */
  function close(next: number[]) { sign(OFF); if (desk) { desk.phase = 'over'; desk.hush(); desk.mark(null); desk.blips.length = 0; desk.drop(); old.push({ desk, t: 0 }); } desk = job = null; wait = between(next); }

  function call(k: Kind): boolean {
    const d = new Desk(g, roads, k), j = DRAW[k](d); if (!j) { d.clear(); return false; }
    desk = d; job = j; was = k; goal = null; gain = idle = stray = parked = 0; return true;
  }
  // Two kinds on a card. What was picked is taken at once; without an answer she picks, and that one can still be left by driving away.
  let ask: { l: Kind[]; t: number } | null = null, seek: { l: Kind[]; t: number; mine: boolean; taken?: boolean; off?: number } | null = null, asked = 0, since = 0 /* cards without the night race on them */, stray = 0 /* seconds of a taken job that went into something else: a queue on the way does not count */, rolled = 0, parked = 0;
  const shut = () => { if (ask) g.hud.choice(null); ask = null; };
  /** On an expressway or in a dead end there is nowhere to go for a job. Off the road is fine: she waits until the bus is back on it. */
  const possible = () => { const h = roads.here(); if (!h) return true; roads.search(h, 1100); return roads.stands(60, 1000).length > 3; };
  function offer() {
    const l = KINDS.filter((k) => k !== was), a = pick(g, l), b = pick(g, l.filter((k) => k !== a)), S = g.save.seng; ask = { l: [a, b], t: 0 }; const first = !g.save.hints['jobs:hello']; if (first) { g.save.hints['jobs:hello'] = 1; g.persist(); }
    // now and then one of the two is the night race: soon after it opened, later once in a while
    const P = g.save.prix, again = !!g.save.hints['prix:hello'], night = !first && prix.open && since++ >= (again ? (P?.wins ? 9 : 5) : 1); if (night) { since = 0; g.save.hints['prix:hello'] = 1; g.persist(); }
    const text = night ? (again ? INVITE[1 + (asked++ % 2)] : INVITE[0]) : first ? HELLO : ASK[asked++ % ASK.length];
    const card = (k: Kind) => ({ text: k === 'race' && S ? 'Uncle Seng again' : CARD[k][0], note: k === 'race' ? `$${stake(g)}${S ? `. You ${S[0]}, him ${S[1]}` : ''}` : CARD[k][1] });
    const take = (n: number) => { const k = ask!.l[n], other = ask!.l[1 - n]; shut(); g.audio?.play('objective'); seek = { l: [k, k, k, k, k, k, other, other, other], t: 0, mine: true }; };
    g.hud.choice({ text, secs: ANSWER, items: night ? [{ text: 'Marina Bay Night Race', note: P?.wins ? `Your best: ${lapTime(P.time)}` : `Win $${PRIZE[0]}` }, card(a)] : ask.l.map(card), pick(i) { if (!ask) return; if (!night) take(i); else if (i) take(0); else { shut(); g.audio?.play('objective'); prix.start(); } } }); g.audio?.play('objective');
  }
  /** Look for a place for the picked kind; the streets here may not have one, then further on, then the other kind. */
  function find(dt: number) {
    const s = seek!; if ((s.t -= dt) > 0) return; if (!roads.here() && (s.off ?? 0) < 90) { if (!s.off) g.events.emit('say', { who: 'boss', line: OFFROAD, from: 'radio' }); s.off = (s.off ?? 0) + 1; s.t = 1; return; } if (s.mine && s.l.length === 3) { s.mine = false; s.t = 2.6; s.taken = true; g.events.emit('say', { who: 'boss', line: GONE, from: 'radio' }); return; } s.t = 0.8; const k = s.l.shift(); if (!k) { seek = null; wait = 12; g.events.emit('say', { who: 'boss', line: NONE_HERE, from: 'radio' }); return; }
    if (!call(k)) return; seek = null; if (s.mine || s.taken) { desk!.phase = 'on'; sign(SIGN[k]); }
  }
  /** Places the job sends us to, with the distance at first and the closest so far. Made again when it sends us somewhere else; what was gained by then still counts. */
  function targets(d: Desk) { const l = d.blips.length ? d.blips : [d.at!]; if (d.at === goal && l.length === aims.length) return; goal = d.at; road = 1e9; road0 = 0; aims = l.map(({ x, z }) => { const r = Math.hypot(x - g.bus.x, z - g.bus.z); return { x, z, near: r + gain, best: r }; }); }
  /** Taken by getting closer, dropped by getting away from it. */
  function choice(d: Desk, dt: number) {
    if (!d.at || !d.early) return; targets(d); let lost = 1e9, r = 1e9, share = 0; gain = 0; for (const a of aims) { const m = Math.hypot(a.x - g.bus.x, a.z - g.bus.z); a.best = Math.min(a.best, m); r = Math.min(r, m); lost = Math.min(lost, m - a.best); gain = Math.max(gain, a.near - m); share = Math.max(share, 1 - m / a.near); }
    const by = guide.lead?.dist ?? 1e9; road = Math.min(road, by); if (by < 1e9 && !road0) road0 = by; const onWay = by < 1e9 && by < road + 160; // a detour round a one-way street leads away at first: whoever follows the line is not leaving
    if (d.phase === 'offer') { idle += dt * (Math.abs(g.bus.speed) < 0.5 ? 0.4 : 1); if (gain > 80 || share > 0.25 || r < 60 || road0 - road > 120 /* follows the line */) { d.phase = 'on'; sign(SIGN[d.kind]); d.mei(pick(g, YES)); d.hint(''); } else if (idle > 70 || (lost > 220 && !onWay)) { d.mei(job!.no); close(NEXT); } }
    else if (d.phase === 'on') { parked = Math.abs(g.bus.speed) < 0.5 ? parked + dt : 0; if (!onWay || Math.abs(g.bus.speed) > 3 || parked > 45 /* no light takes that long */) stray += dt; if (lost > 320 && !onWay) { d.mei(pick(g, AWAY)); close(NEXT); } else if (stray > (d.kind === 'lost' ? 900 /* the ah ma has her own clock */ : 330)) { d.mei(pick(g, LATE)); close(NEXT); } }
  }

  const self: JobsPlus = {
    blips: [], prix, get closed() { return prix.on; }, get way() { return prix.way ?? guide.line; }, get lead() { return guide.lead; }, roads, errors, kinds: KINDS, get desk() { return desk; }, get wait() { return wait; }, get busy() { return !!desk || !!ask || !!seek || prix.on; }, get asking() { return ask?.l ?? null; }, get riders() { let n = 0; if (desk) for (const c of desk.crews) n += c.aboard; return n; }, get cup() { return !!desk?.cup; }, get taken() { return desk?.phase === 'on'; },
    force(k) { if (g.mode !== 'drive' || g.shift.route) return false; wipe(); return call(k); }, stop: wipe,
    update(dt) {
      if (g.mode === 'menu') return; // paused: everything stays as it is
      if (prix.on) { if (g.mode !== 'drive' || g.shift.route) prix.stop(); else { if (on) { on = false; wipe(); } guide.update(null, dt); prix.update(dt); self.blips = prix.blips; return; } }
      if (g.mode !== 'drive' || g.shift.route) { if (on) { on = false; wipe(); self.blips = NONE; } guide.update(null, dt); return; }
      const b = g.bus, jump = Math.hypot(b.x - px, b.z - pz) > 150 /* less is the tow truck: the job goes on */; px = b.x; pz = b.z; if (!on || jump) { wipe(); on = true; wait = FIRST; still = 0; return; } // put somewhere else: a new day
      for (let i = old.length - 1; i >= 0; i--) { const o = old[i]; o.desk.step(dt); if ((o.t += dt) > 6 && (o.t > 45 || o.desk.cast.out)) { o.desk.clear(); old.splice(i, 1); } }
      if (desk && job) {
        try { choice(desk, dt); if (desk && desk.phase !== 'over') { job.step(dt); desk.step(dt); } } catch (e) { errors.push(String(e)); console.error('[jobs]', e); wipe(); wait = between(NEXT); }
        if (desk?.phase === 'over') close(BREATHER); guide.update(desk, dt); self.blips = desk?.blips ?? NONE; return;
      }
      guide.update(null, dt);
      if (ask) { if (g.traffic.chasing < Infinity || b.hold) { shut(); wait = 6; } else if ((ask.t += dt) > ANSWER) { const l = ask.l; shut(); g.events.emit('say', { who: 'boss', line: pick(g, CHOSE), from: 'radio' }); const k = g.random() < 0.5 ? 0 : 1; seek = { l: [l[k], l[1 - k], l[k], l[1 - k]], t: 2.6, mine: false }; } return; }
      if (seek) { find(dt); return; }
      // Quiet: nobody is after the bus, nothing is going on, and somebody is at the wheel
      rolled += Math.abs(b.speed) * dt; still = Math.abs(b.speed) > 0.5 ? 0 : still + dt; if (still < 25) wait -= dt; if (wait > 0 || g.time - heard < 3.5 /* one voice at a time */ || g.happen.current || g.traffic.chasing < Infinity || b.hold || g.coach.tutorial || g.view === 'walk') return; if (rolled < 25 && !g.save.hints['jobs:hello']) return; // first find the pedal
      if (!possible()) { wait = 9; return; } if (g.input.device !== 'pad') { offer(); return; } // no fingers free there: she calls with one
      const l = KINDS.filter((k) => k !== was); if (!call(pick(g, l))) wait = 1.5; // no place for that one here: another kind in a moment
    },
  };
  g.events.on('say', () => { heard = g.time; });
  // On foot the line on top belongs to somebody else, so ours goes at once and not a frame later
  g.events.on('bus:exit', () => { if (!desk) { if (ask || seek) { wipe(); wait = 10; } return; } const taken = desk.phase === 'on' && !desk.won; wipe(); wait = between(NEXT); if (taken) g.events.emit('say', { who: 'boss', line: 'You go for a walk? Okay, I tell them five minutes. Singapore five minutes.', from: 'radio' }); });
  for (const e of ['shift:start', 'mode'] as const) g.events.on(e, () => { if (g.shift.route || (g.mode !== 'drive' && g.mode !== 'menu')) { wipe(); on = false; } });
  return self;
}
const NONE: Jobs['blips'] = [];
