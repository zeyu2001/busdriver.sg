// Express: something hot from the hawker centre for somebody hungry. Against the clock, and it spills more easily than passengers do.
import type * as THREE from 'three';
import type { PedKind, SpeakerKind } from '../../core/types';
import { dangle, thing } from '../foot/things';
import type { Soul } from '../happen/kit';
import type { Stand } from './roads';
import { nameOf, trip, type Desk, type Draw } from './kit';

interface Order { what: string; cook: PedKind & SpeakerKind; eater: PedKind & SpeakerKind; offer(at: string, to: string): string; give: string; mid: string; end: string; spilt: string; late: string; no: string }
const ORDERS: Order[] = [
  { what: 'fishball soup', cook: 'uncle', eater: 'nsf', offer: (at, to) => `Fishball soup at ${at}, hungry people at ${to}. The delivery boy eat the first one already.`, give: 'Hot ah. The cover not tight one, you drive slowly.', mid: 'I can hear the fishballs rolling. Not good, captain.', end: 'Still hot! Captain, you are a legend. Want one fishball?', spilt: 'Aiyo, the soup all on the floor. The floor say very nice.', late: 'They cook Maggi already. Three minutes only. You see?', no: 'The uncle drink the soup himself already. He say wah, shiok.' },
  { what: 'ten kopi', cook: 'auntie', eater: 'office_f', offer: (at, to) => `Ten kopi from ${at}, for the office at ${to}. Got meeting. No kopi, how to survive?`, give: 'Ten kopi. Three kosong, two siew dai, five I forgot. Don\'t shake.', mid: 'The office call me. One fella sleep already.', end: 'The kopi! Everybody wake up, the kopi is here!', spilt: 'Wah, now your bus got kopi flavour seats. Only one in Singapore.', late: 'Meeting finish already. Nobody know what they talk about.', no: 'The office drink plain water. So poor thing.' },
  { what: 'chicken rice', cook: 'uncle', eater: 'student_m', offer: (at, to) => `Chicken rice at ${at}, exam people at ${to}. They study until cannot see already.`, give: 'Chilli on the left, soup on the right, don\'t mix. You turn, it mix.', mid: 'Drive like you carry egg. Inside really got one egg.', end: 'Chicken rice! Now I remember why I study.', spilt: 'Chicken here, rice there. One dish become two dish.', late: 'They eat their notes. No lah, joking. But the exam start already.', no: 'The students cook themselves. Now the fire engine also come.' },
];
let last = -1;

export const express: Draw = (d: Desk) => {
  const g = d.g, t = trip(d, [150, 620], [650, 1250], (s) => (/Church|Cathedral|Mosque|Masjid|Temple|School|Sch$|Museum/.test(nameOf(s)) ? 0 : s.view ? 0.4 : 1)); if (!t) return null; let i = Math.floor(g.random() * ORDERS.length); if (i === last) i = (i + 1) % ORDERS.length; last = i; const o = ORDERS[i], { a, b } = t, to = nameOf(b), time = Math.round(b.d / 6.2 + 32);
  let stage: 'fetch' | 'drive' | 'give' = 'fetch', cook: Soul | null = null, eater: Soul | null = null, wait = 0, half = 0, cup = 1; const bag: THREE.Object3D = d.cast.add(thing('bag')), door = { x: 0, z: 0 }; bag.visible = false;
  /** Somebody at the kerb of a stop, beside where the front door comes to stand. */
  const stand = (kind: PedKind, s: Stand['stop']) => { const p = Math.sin(s.heading), q = Math.cos(s.heading), h = d.cast.person(kind, s.bx + p * 6.4 + q * 3.4, s.bz + q * 6.4 - p * 3.4, s.heading - 1.57, 'wave'); if (h) h.solid = false; return h; };
  /** Walks to the open front door. True when there, or when there is nobody to walk. */
  const atDoor = (p: Soul | null) => { if (!p) return true; const f = g.bus.model.doorOut.front, l = { x: 0, z: 0 }; g.bus.toLocal(p.h.x, p.h.z, l); if (Math.hypot(l.x - 2.1, l.z - f.z) < 0.5) { d.cast.do(p, 'tap', g.bus.heading - 1.57); return true; } const c = Math.cos(g.bus.heading), s = Math.sin(g.bus.heading); door.x = g.bus.x + c * 2.1 + s * f.z; door.z = g.bus.z - s * 2.1 + c * f.z; d.cast.go(p, door.x, door.z, 1.8, 'idle'); return false; };
  const hand = (p: Soul | null) => { bag.visible = !!p && p.h.visible; if (p) dangle(bag, p.h, g.time); };
  d.mei(o.offer(nameOf(a), to)); d.mark(a.stop); d.goal(`Fetch the ${o.what}`, { x: a.stop.bx, z: a.stop.bz }, 'Job: up to $20');
  return {
    no: o.no,
    step(dt) {
      if (stage === 'fetch') {
        if (!cook && d.far(a.stop) < 160) cook = stand(o.cook, a.stop); hand(cook); if (d.phase !== 'on') return; const ok = d.here(a.stop); d.dock(a.stop, 'Here it comes');
        if (d.open && ok) { if (atDoor(cook) && (wait += dt) > 1.1) { d.early = false; stage = 'drive'; wait = 0; bag.visible = false; d.tell(o.cook, o.give, cook?.h); if (cook) d.cast.go(cook, cook.h.x + Math.cos(g.bus.heading) * 2.2, cook.h.z - Math.sin(g.bus.heading) * 2.2, 1.3, 'wave', g.bus.heading - 1.57); d.carry(); d.mark(b.stop); d.goal(`${o.what[0].toUpperCase()}${o.what.slice(1)} to ${to}`, { x: b.stop.bx, z: b.stop.bz }, 'Fast, but no spilling'); half = d.far(b.stop) * 0.55; } }
        return;
      }
      if (d.left > 1e6 && (Math.abs(g.bus.speed) > 1.5 || (wait += dt) > 10) && stage === 'drive') { d.left = time; wait = 0; }
      if (stage === 'drive') {
        cup = d.spill(dt, 1.9); if (cup <= 0) return d.lose(0, 'All spilt', `Nobody eats ${o.what} from the floor`, o.spilt); if (d.left <= 0) return d.lose(2, 'Too late', 'They pay for the smell', o.late);
        if (half && d.far(b.stop) < half) { half = 0; d.mei(o.mid); } if (!eater && d.far(b.stop) < 160) eater = stand(o.eater, b.stop); if (d.far(b.stop) < 70) d.dock(b.stop, 'Hand it over'); else if (d.left < time - 6) d.hint('');
        if (d.open && d.here(b.stop) && atDoor(eater) && (wait += dt) > 0.7) { stage = 'give'; hand(eater); d.cast.do(eater, 'wave', g.bus.heading - 1.57); const s = Math.min(6, Math.floor(d.left / 6)); d.win(6 + Math.round(cup * 8) + s, 'Express', cup > 0.85 ? 'Not one drop spilt' : cup > 0.4 ? 'Most of it is still inside' : 'A bit dry, but hot', o.end, o.eater, eater?.h); }
        return;
      }
    },
  };
};
