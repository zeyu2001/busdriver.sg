// Charter: a group waits somewhere, all of them get in, and the tip is what is left in the cup when they arrive.
import type { PedAnim, PedKind, SpeakerKind } from '../../core/types';
import { thing } from '../foot/things';
import { nameOf, pick, trip, type Desk, type Draw } from './kit';
import { Riders } from './riders';
import type { Stand } from './roads';

interface Party { who: string; kinds: PedKind[]; anim: PedAnim; joy: PedAnim; hat?: boolean; like(s: Stand): number; offer(at: string, to: string): string; mid: [SpeakerKind, string][]; end: [SpeakerKind, string]; spilt: [SpeakerKind, string]; late: [SpeakerKind, string]; no: string }
const view = (s: Stand) => (s.view?.kind === 'landmark' ? 1 : 0.35), hotel = (s: Stand) => (/Hotel|Regent|Fullerton|Raffles/.test(nameOf(s)) ? 2 : view(s)), food = (s: Stand) => (s.view?.kind === 'hawker' ? 1 : s.view ? 0.6 : 0.25);
const PARTIES: Party[] = [
  { who: 'lion dance troupe', kinds: ['student_m', 'nsf', 'student_f', 'student_m', 'office_m', 'student_f', 'nsf', 'student_m'], anim: 'wave', joy: 'dance', hat: true, like: food,
    offer: (at, to) => `Lion dance troupe at ${at}, lorry broke down. Bring them to ${to}. The lion also must tap card.`, mid: [['student_m', 'Captain, slowly. The lion cannot hold the handrail.'], ['student_f', 'Who is sitting on the drum? Oh. The drum is fine.']],
    end: ['student_m', 'Huat ah! The lion say thank you!'], spilt: ['nsf', 'The lion wants to get down. The lion is not feeling well.'], late: ['student_f', 'Show over already. We danced on your bus, never mind.'], no: 'The lion took a taxi. The driver is very happy with the photo.' },
  { who: 'wedding guests', kinds: ['auntie', 'uncle', 'office_f', 'makcik', 'pakcik', 'akka', 'office_m', 'anneh'], anim: 'wave', joy: 'wave', like: hotel,
    offer: (at, to) => `Wedding guests at ${at}, dinner is at ${to}. They are one hour late, so they are early.`, mid: [['auntie', 'Drive nicely ah. This hair cost me eighty dollars.'], ['uncle', 'Got ten courses. I never eat lunch, for this.']],
    end: ['auntie', 'Yum seng! Next time your turn, captain!'], spilt: ['auntie', 'My hair! Stop, stop, we walk.'], late: ['uncle', 'They finish the fish already. Without us.'], no: 'The wedding guests called their cousin. Everybody has a cousin with a van.' },
  { who: 'school trip', kinds: ['office_f', 'kid', 'kid', 'student_m', 'kid', 'student_f', 'kid', 'kid'], anim: 'wave', joy: 'wave', like: view,
    offer: (at, to) => `School trip at ${at}, going to ${to}. Seven children, one teacher, no silence.`, mid: [['ahboy', 'Uncle captain! Are we there yet?'], ['office_f', 'Class, sit down. The captain is counting to three. Right, captain?']],
    end: ['ahboy', 'Thank you, bus captain! You are better than Mathematics!'], spilt: ['office_f', 'Captain, all of them are green. And that is not the uniform.'], late: ['office_f', 'Museum closed. Okay class, today we learn about traffic.'], no: 'The school trip is walking. Very good exercise, the teacher says. The children say other things.' },
  { who: 'office party', kinds: ['office_m', 'office_f', 'office_m', 'office_f', 'office_f', 'office_m', 'office_m', 'office_f'], anim: 'phone', joy: 'dance', like: food,
    offer: (at, to) => `Office party at ${at}, makan at ${to}. The boss is paying, that is why nobody is sick today.`, mid: [['office_m', 'This is the best meeting we ever had.'], ['office_f', 'Can somebody else answer the email? I am in a bus. Officially.']],
    end: ['office_m', 'Captain, join us! The boss has not seen the bill yet.'], spilt: ['office_f', 'We get down here. I will write you an email about this.'], late: ['office_m', 'Kitchen closed. The boss looks very happy about it.'], no: 'The office party became a video call. Everybody is on mute.' },
];
let last = -1; // not the same party twice running

export const charter: Draw = (d: Desk) => {
  const g = d.g; let i = Math.floor(g.random() * PARTIES.length); if (i === last) i = (i + 1) % PARTIES.length; const p = PARTIES[i], t = trip(d, [150, 600], [480, 1050], p.like); if (!t) return null; last = i;
  const { a, b } = t, to = nameOf(b), crew = new Riders(g, d.cast, p.kinds.slice(0, g.quality.tier === 'low' ? 5 : 8)); d.crews.push(crew); if (p.hat) { const m = thing('lion'); m.visible = false; g.scene.add(m); crew.all[0].hat = m; }
  let stage = 0, wait = 0, half = 0, sorry = 0, left = 0; d.mei(p.offer(nameOf(a), to)); d.mark(a.stop); d.goal(`Pick up the ${p.who}`, { x: a.stop.bx, z: a.stop.bz }, 'Job: up to $18');
  const off = (title: string, why: string, l: [SpeakerKind, string]) => { d.lose(0, title, why, l[1], l[0], true); stage = 3; d.goal('Let them off, anywhere on the left'); };
  return {
    no: p.no,
    step(dt) {
      if (stage === 0) {
        if (d.far(a.stop) < 170) crew.wait(a.stop, p.anim); if (d.phase !== 'on') return; const near = d.here(a.stop) && crew.close(); d.dock(a.stop, near ? 'They are getting in' : 'A bit closer to them'); const all = crew.board(d.open && near), short = crew.aboard > 0 && d.far(a.stop) > 60; if (crew.aboard) d.early = false;
        if (short) { left = 2; d.mei('Captain, I count again. Some of them are still at the bus stop. Never mind, go, go.'); }
        if (short || (all && (crew.aboard || (d.open && near)))) { d.early = false; stage = 1; d.carry(); d.mark(b.stop); d.goal(`Bring them to ${to}`, { x: b.stop.bx, z: b.stop.bz }, 'Shut the doors'); half = d.far(b.stop) * 0.55; }
        return;
      }
      if (stage === 1) {
        if (d.left > 1e6 && (Math.abs(g.bus.speed) > 2 || (wait += dt) > 14)) { d.left = Math.round(b.d / 5 + 50); d.hint('Smooth, smooth'); } if (d.left < 1e6 && !(d.far(b.stop) < 70)) d.hint(d.left > b.d / 5 + 40 ? 'Smooth, smooth' : '');
        if (half && d.far(b.stop) < half) { half = 0; d.tell(...pick(g, p.mid)); }
        const cup = d.spill(dt, 1); if (cup <= 0) return off('Cup empty, party over', 'No tip for flying lessons', p.spilt); if (d.left <= 0) return off('Too late', `The ${p.who} missed it`, p.late);
        if (d.far(b.stop) < 70) d.dock(b.stop, 'They are getting down'); if (crew.leave(d.open && d.here(b.stop), b.stop, p.joy)) { const h = crew.one(p.kinds[0]); stage = 4; d.win(8 + Math.round(10 * cup) - left, 'Charter', cup > 0.85 ? 'Not one drop spilt. Big tip' : cup > 0.5 ? 'A good tip' : 'The tip fell out at some corner', p.end[1], p.end[0], h); }
        return;
      }
      if (stage === 3) { sorry += dt; if (crew.leave(d.open, null, 'angry')) d.phase = 'over'; else if (sorry > 40) { d.mei('They got down at the red light. Also can.'); d.phase = 'over'; } }
    },
  };
};
