// What passengers say, and when. One voice at a time: at least 9 s between two remarks, and small talk waits for silence.
import type { SpeakerKind } from '../../core/types';
import type { Game } from '../api';
import { LINES, type Situation } from '../lines';
import type { Folk } from './folk';

export interface Talk { /** Somebody of these says a line for this moment. now = do not wait for the 9 s. */ say(sit: Situation, who: Folk[] | Folk, street?: boolean, now?: boolean): boolean; ride(dt: number, on: Folk[], full: number, packed: boolean): void; reset(): void }
const GAP = 9;
export function createTalk(g: Game, onTurn: () => void): Talk {
  let last = -99, heard = -99, stood = 0, chat = 9, calm = 0, turn = 0; const cands: Folk[] = [], opts: Situation[] = [];
  g.events.on('say', () => { heard = g.time; });
  const talk: Talk = {
    say(sit, who, street = false, now = false) {
      if (!now && g.time - last < GAP) return false; const L = LINES[sit]; cands.length = 0;
      for (const p of Array.isArray(who) ? who : [who]) if (p.who && L.some((l) => l.who.includes(p.who as SpeakerKind))) cands.push(p);
      for (let n = 0; n < 6 && cands.length; n++) { const [p] = cands.splice(Math.floor(g.random() * cands.length), 1); /* has said it already: somebody else will */ if (g.say(sit, p.who!, street ? { x: p.h?.x ?? p.x, y: (p.h?.y ?? p.y) + 1.5, z: p.h?.z ?? p.z } : undefined)) { last = g.time; return true; } } return false;
    },
    ride(dt, on, full, packed) {
      const b = g.bus, v = Math.abs(b.speed); if (!on.length || g.view === 'walk') { calm = 0; return; }
      turn = Math.abs(b.lat) > 3 ? turn + dt : 0;
      if (turn > 0.45) { turn = -3; calm = 0; onTurn(); } // braking: shock.ts
      if (Math.abs(b.acc) > 3.4 || Math.abs(b.lat) > 2.6) calm = Math.min(calm, 0); else if (v > 4) calm += dt; if (calm > 42 && on.length > 3 && talk.say('smooth_ride', on)) calm = -40;
      stood = v < 0.5 && b.doorF < 0.05 ? stood + dt : 0;
      if ((chat -= dt) > 0 || (v < 2 && stood < 3) || g.time - heard < 5 || g.time - last < GAP) return; chat = 11 + g.random() * 9; opts.length = 0; if (stood > 3 && g.random() < 0.6 && talk.say('red_light', on)) return;
      let st = 0, nsf = 0, off = 0, to = 0, wise = 0, old = 0; for (const p of on) { if (p.card === 'student') st++; else if (p.kind === 'nsf') nsf++; else if (p.kind === 'tourist') to++; else if (p.kind[0] === 'o') off++; if (p.kind === 'uncle' || p.kind === 'pakcik' || p.kind === 'anneh') wise++; if (p.card === 'senior' && p.seat < 0) old++; }
      if (full > 0.85) opts.push('full_bus', 'full_bus'); if (packed) opts.push('move_in', 'move_in'); if (st > 1) opts.push('student_chat', 'student_chat'); if (nsf) opts.push('nsf_tired'); if (off > 1) opts.push('office_rush'); if (to) opts.push('tourist_lost', 'tourist_wow'); if (wise) opts.push('uncle_philosophy'); if (old || (st && on.length > 20)) opts.push('seat_aunty');
      for (let k = 0; k < 4 && opts.length; k++) if (talk.say(opts.splice(Math.floor(g.random() * opts.length), 1)[0], on)) return; // the first subject somebody still has something new to say about
    },
    reset() { last = heard = -99; chat = 9; stood = 0; calm = turn = 0; },
  };
  return talk;
}
