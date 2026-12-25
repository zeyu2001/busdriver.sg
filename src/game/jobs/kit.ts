// What every job needs: the objective line with its clock, the yellow box to stop in, Auntie Mei on the radio, the cup that spills, the pay, and one list of everything put into the street so that all of it goes away again.
import type { BusStop, SpeakerKind } from '../../core/types';
import { clamp } from '../../core/shared';
import { mmss, stopName } from '../../ui/dom';
import type { Blip } from '../../ui/hud';
import type { Game, Objective } from '../api';
import { perk } from '../foot/perks';
import { Cast, tell } from '../happen/kit';
import type { PropRef } from '../../world/props';
import { local } from '../pax/stop';
import type { Auto } from '../traffic/auto';
import type { Riders } from './riders';
import type { Roads, Stand } from './roads';

export type Kind = 'charter' | 'lost' | 'race' | 'tour' | 'express';
export const KINDS: Kind[] = ['charter', 'lost', 'race', 'tour', 'express'];
/** offer: on the radio, not taken yet. on: under way. sorry: failed, but there are still people to let off. */
export type Phase = 'offer' | 'on' | 'sorry' | 'over';
/** One running job. step runs from the offer on; it never ends by itself but through desk.win or desk.lose. */
export interface Job { step(dt: number): void; /** Said when the player drives away from the offer, or does nothing about it. */ no: string }
/** Draws up a job around the bus and says the first line, or gives null: no good place here. */
export type Draw = (d: Desk) => Job | null;

export const pick = <T>(g: Game, l: readonly T[]): T => l[Math.min(l.length - 1, Math.floor(g.random() * l.length))];
/** What people call a stop: by the famous place beside it, if there is one. */
export const nameOf = (s: Stand) => shorter(s.view ? s.view.name : stopName(s.stop.name).trim());
/** Names have to fit into one line on a phone, and nobody says "Food Centre" when they mean Maxwell. Only a plain street needs it. */
export function shorter(n: string) {
  const m = n.replace(/^(The|Makansutra|Buddha) /, '').replace(/ of Singapore$| Singapore$| Police Station$/, '').replace(/ Saint /, ' St ').replace(/^Saint /, 'St '), f = m.replace(/( Market)?( &| and)?( Riverside)?( Cooked)? (Food|Hawker) (Cent(er|re)|Place)$| Foodcourt$/, '');
  return f !== m && /(Street|Road|Crescent|View)$/.test(f) ? f + ' food centre' : f;
}

/** Before, after and opposite the same thing are the same thing to somebody who listens to the radio. */
const plain = (s: Stand) => nameOf(s).replace(/^(Bef|Aft|Opp) /, '');
/** Two places a bus can drive to one after the other, near = metres to the first, far = from there to the second. like: how well the second one suits, 0 = never. The first is one that lies ahead, not behind three corners, so that the arrow tells the truth. */
export function trip(d: Desk, near: [number, number], far: [number, number], like: (s: Stand) => number = () => 1): { a: Stand; b: Stand } | null {
  const R = d.roads, h = R.here(), g = d.g; if (!h) return null; R.search(h, near[1]); const l = R.stands(near[0], near[1]).filter((s) => s.d < Math.hypot(s.stop.bx - g.bus.x, s.stop.bz - g.bus.z) * 1.7 + 40).sort((p, q) => p.d - q.d).slice(0, 4) /* the nearest ones: driving there is not the job */;
  for (let k = 0; k < 3 && l.length; k++) { const a = l.splice(Math.floor(g.random() * l.length), 1)[0]; R.search(R.at(a.stop), far[1]); let b: Stand | null = null, best = 0; for (const s of R.stands(far[0], far[1])) { if (plain(s) === plain(a) || /^Bus stop$/i.test(s.stop.name) || Math.hypot(s.stop.bx - a.stop.bx, s.stop.bz - a.stop.bz) < far[0] * 0.55) continue; const w = like(s) * (s.view ? 2 : /^(Bef|Aft|Opp) /.test(s.stop.name) ? 0.5 : 1) * (0.5 + g.random()); if (w > best) { best = w; b = s; } } if (b) return { a, b }; }
  return null;
}

const uv = { u: 0, l: 0 };
export class Desk {
  phase: Phase = 'offer'; won = false; /** The kopi cup is on the screen and counts. */ cup = false; readonly blips: Blip[] = []; readonly cast: Cast;
  /** Where the player is sent now: the tester drives there too. */ to: BusStop | null = null; at: { x: number; z: number } | null = null;
  /** Seconds left, Infinity = no hurry. */ left = Infinity; /** Seconds since the job was taken. */ t = 0; paid = 0;
  /** Nothing picked up yet: the player may still drop the job by driving away. */ early = true; readonly crews: Riders[] = [];
  private mine: Objective | null = null; private note = ''; private shown = ''; private beam: PropRef | null = null; private slosh = 0; private pace = 0; private lateT = 0; private offs: (() => void)[] = [];
  constructor(readonly g: Game, readonly roads: Roads, readonly kind: Kind) { this.cast = new Cast(g, 'job'); }

  mei(line: string) { tell(this.g, 'boss', line); }
  /** at = in the street; without it somebody on the bus. */
  tell(who: SpeakerKind, line: string, at?: { x: number; y: number; z: number } | null) { tell(this.g, who, line, at); }
  on<K extends Parameters<Game['events']['on']>[0]>(k: K, fn: (e: never) => void) { this.offs.push(this.g.events.on(k, fn as never)); }

  // ---- the one line of what to do
  goal(text: string, to?: { x: number; z: number } | null, note = '', quiet = false) { this.note = note; this.at = to ?? null; this.shown = this.sub(); this.mine = { text, sub: this.shown, x: to?.x, z: to?.z }; this.say(quiet); }
  /** The small line under it. Changes without a sound. */
  hint(note: string) { this.note = note; }
  private sub() { const c = this.left < 1e6 ? mmss(Math.max(0, Math.ceil(this.left))) : ''; return c && this.note ? `${c} · ${this.note}` : c || this.note; }
  private say(quiet: boolean) { const m = this.mine; if (!m) return; this.g.objective = m; this.g.events.emit('objective', { ...m, text: m.text, quiet }); }
  /** Our line goes only if it is still ours. */
  hush() { const g = this.g; if (this.mine && g.objective === this.mine) { g.objective = null; g.events.emit('objective', { text: '' }); } this.mine = null; this.at = null; }

  // ---- places
  /** Yellow box and light shaft at a stop, or the light shaft alone at any point of the road. */
  mark(s: BusStop | null, beam?: { x: number; y: number; z: number }) {
    const P = this.g.stream.props; P.dropChunk('job:zone'); P.dropChunk('job:beacon'); this.beam = null; this.to = s; const p = s ? { x: s.bx, y: this.g.world.groundY(s.bx, s.bz, s.y), z: s.bz } : beam; if (!p) return;
    if (s) P.setChunk('job:zone', 'zone', [{ ...p, h: s.heading, sx: 2.95, sy: 1.7, sz: 15 }]); this.beam = P.setChunk('job:beacon', 'beacon', [{ ...p, h: 0 }])[0];
  }
  /** Metres from the bus to a stop's box, as the crow flies. */
  far(s: BusStop) { return Math.hypot(this.g.bus.x - s.bx, this.g.bus.z - s.bz); }
  /** Does the bus stand at this stop? Need not be pretty: this is not the exam. */
  here(s: BusStop) { const b = this.g.bus; if (Math.abs(b.speed) > 0.3) return false; local(s, b.x, b.z, uv); return Math.abs(uv.u) < 12 && uv.l > -4.2 && uv.l < 3.4 && Math.cos(b.heading - s.heading) > 0.7; }
  get open() { const b = this.g.bus; return b.doorsWant && b.doorF > 0.6 && Math.abs(b.speed) < 0.3; }
  /** What to do next to get people on or off at this stop, for the small line. */
  dock(s: BusStop, busy: string) { const d = this.far(s); if (d > 32) this.beam?.show(); else this.beam?.hide(); this.hint(d > 70 ? '' : !this.here(s) ? 'Stop in the yellow box' : !this.g.bus.doorsWant ? `Open the doors${this.g.input.device === 'keys' ? ' (F)' : ''}` : busy); }

  // ---- the cup: the same feeling as on a shift, only without the timetable
  carry() { this.cup = true; this.g.shift.comfort = 1; this.slosh = 0; this.on('bus:bump', ((e: { what: string; speed: number }) => { if (this.cup) this.slosh += (e.what === 'kerb' ? 0.02 + 0.006 * e.speed : e.what === 'prop' ? 0.03 : 0.04 + 0.016 * Math.min(10, e.speed)) * perk.comfort; }) as never); }
  /** k = how easily it spills, 1 = like passengers on a shift. Gives what is left, 0..1. */
  spill(dt: number, k: number): number {
    const b = this.g.bus, S = this.g.shift, v = Math.abs(b.speed), brake = -b.acc * Math.sign(b.speed || 1), lat = Math.abs(b.lat); if (brake < 1.5) this.pace = v;
    const n = 0.026 * Math.max(0, brake - 3.2) * clamp((this.pace - 12.8) / 3, k > 1.5 ? 0.35 : 0, 1.3) + 0.09 * Math.max(0, brake - 7.4) + 0.05 * Math.max(0, lat - 2.5) * clamp((v - 4) / 6, 0, 1.4) + 0.03 * Math.max(0, b.acc - 4);
    this.slosh += n * dt * k * perk.comfort; if (this.slosh > 0.035 || (this.slosh > 0.004 && n === 0)) { S.comfort = Math.max(0, S.comfort - this.slosh); this.slosh = 0; } return S.comfort;
  }
  /** Put the cup away. */
  drop() { if (this.cup) { this.cup = false; this.g.shift.comfort = 1; } }

  // ---- the end
  win(pay: number, title: string, thanks: string, line: string, who: SpeakerKind = 'boss', at?: { x: number; y: number; z: number } | null) {
    const g = this.g; this.won = true; this.paid = pay; this.close(); g.money(pay, title); g.points(100 + pay * 5, title); g.audio?.play('collect_set'); g.hud.toast(`${title}: +$${pay}`, thanks, 'good'); this.tell(who, line, at); this.phase = 'over';
  }
  /** pay = what they still give, or below zero what it costs. stay: there are people to let off first, see `sorry`. */
  lose(pay: number, title: string, why: string, line: string, who: SpeakerKind = 'boss', stay = false) {
    const g = this.g; this.paid = pay; this.close(); if (pay) g.money(pay, title); g.audio?.play('can'); g.hud.toast(title, why, 'info'); this.tell(who, line); this.phase = stay ? 'sorry' : 'over';
  }
  private close() { this.drop(); this.left = Infinity; this.mark(null); this.blips.length = 0; this.hush(); }

  /** Clock, objective line and people, after the job's own step. */
  step(dt: number) {
    if (this.phase === 'on') { this.t += dt; if (this.left < 1e6) this.left = Math.max(0, this.left - dt); }
    this.cast.step(dt); for (const c of this.crews) c.step(dt); this.lateT -= dt; if (this.mine && this.g.objective === this.mine && this.lateT <= 0) { this.lateT = 0.25; const s = this.sub(); if (s !== this.shown) { this.shown = this.mine.sub = s; this.lateT = 0.9; this.say(true); } }
  }
  clear() { for (const c of this.cast.cars) (c as Auto).way = undefined; this.drop(); this.mark(null); this.hush(); this.blips.length = 0; for (const c of this.crews) c.clear(); this.crews.length = 0; this.cast.clear(); for (const f of this.offs) f(); this.offs.length = 0; }
}
