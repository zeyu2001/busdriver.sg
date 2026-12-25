// Lost: an ah ma took the wrong bus. Three places on the map, one clue from her phone, and somebody else's ah ma at the other two.
import type { PedKind, SpeakerKind } from '../../core/types';
import type { Soul } from '../happen/kit';
import { nameOf, pick, type Desk, type Draw } from './kit';
import { Riders } from './riders';
import type { Stand } from './roads';

type Clue = 'food' | 'mrt' | 'view' | 'school' | 'nurse' | 'hotel' | 'flats';
/** What she tells Auntie Mei, and the same in a few words for the line on top. */
const CLUES: Record<Clue, [says: string, short: string]> = {
  food: ['“Got so much food here, and not one empty table.”', 'a lot of food'], mrt: ['“Got one big escalator. It goes under the ground.”', 'escalator to underground'], view: ['“Everybody here is taking photo. Not of me.”', 'everybody taking photo'],
  school: ['“So many children in uniform. So noisy.”', 'children in uniform'], nurse: ['“Nurses walk past, all very tired.”', 'tired nurses'], hotel: ['“One man in a nice uniform opens the door for every car.”', 'a man opening car doors'], flats: ['“Got laundry on bamboo poles above my head.”', 'laundry on poles'],
};
function clueOf(s: Stand): Clue | null {
  const n = s.stop.name; return s.view?.kind === 'hawker' || /Food Cent|Market/.test(n) ? 'food' : s.view ? 'view' : /Station/.test(n) ? 'mrt' : /School|College/.test(n) ? 'school' : /Hospital|KKH|Eye Centre|Heart Centre/.test(n) ? 'nurse' : /Hotel|Regent/.test(n) ? 'hotel' : /^((Opp|Aft|Bef) )?Blk /.test(n) ? 'flats' : null;
}
const OTHERS: [PedKind, SpeakerKind, string][] = [['office_f', 'office_f', 'Lost? Me? Only my lunch is lost.'], ['auntie', 'auntie', 'Ah ma? Who is ah ma? I am forty-nine!'], ['uncle', 'uncle', 'I am not lost. My wife knows exactly where I am.'], ['student_f', 'student_f', 'Wrong ah ma, captain. But thank you.'], ['tourist', 'tourist', 'I am lost too! But I like it here.']];
const RIDE = ['You drive like my grandson. He is still taking lessons.', 'Last time this road had only one shop. I still owe him two dollars.', 'Eat already or not? So thin. Bus captain must eat.'];

export const lost: Draw = (d: Desk) => {
  const g = d.g, R = d.roads, h = R.here(); if (!h) return null;
  // three stops, each with another kind of clue, not next to each other; and one with flats near hers, to bring her home
  R.search(h, 1150); const all = R.stands(220, 1100).filter((s) => d.far(s.stop) > 150).map((s) => ({ s, c: clueOf(s) })).filter((o) => o.c), spots: { s: Stand; c: Clue; who: Soul | null; done: boolean }[] = [];
  for (let k = 0; k < 60 && spots.length < 3 && all.length; k++) { const o = pick(g, all); if (!spots.some((q) => q.c === o.c || nameOf(q.s) === nameOf(o.s) || Math.hypot(q.s.stop.bx - o.s.stop.bx, q.s.stop.bz - o.s.stop.bz) < 210)) spots.push({ s: o.s, c: o.c!, who: null, done: false }); } if (spots.length < 3) return null;
  const her = pick(g, spots), hers = her.s.stop; R.search(R.at(hers), 750); const near = R.stands(280, 650), flats = near.filter((s) => clueOf(s) === 'flats'); if (!near.length) return null; const home = pick(g, flats.length ? flats : near), there = home.stop;
  const crew = new Riders(g, d.cast, ['auntie']), first = pick(g, OTHERS), people = [first, pick(g, OTHERS.filter((o) => o !== first))]; d.crews.push(crew);
  let stage: 'search' | 'fetch' | 'home' = 'search', wrong = 0, next = spots[0], lookT = 0, turnT = 0, tired = Math.max(230, 60 + Math.max(...spots.map((q) => q.s.d)) * 0.22) /* seconds: enough to reach the farthest one by road */, call = 0, half = 0, ride = 0;
  /** The arrow goes to the nearest place that is left. Which one is right the player has to say. */
  const aim = (always: boolean) => { const was = next; if (!always && g.time < turnT) return; for (const q of spots) if (!q.done && (next.done || d.far(q.s.stop) < d.far(next.s.stop) * 0.75)) next = q; if (next !== was) turnT = g.time + 5; if (always || next !== was) d.goal(`Find the ah ma: ${CLUES[her.c][1]}`, { x: next.s.stop.bx, z: next.s.stop.bz }, wrong > 1 ? `It must be ${nameOf(next.s)}` : `Is it ${nameOf(next.s)}?`, !always); };
  const blips = () => { d.blips.length = 0; for (const q of spots) if (!q.done) d.blips.push({ x: q.s.stop.bx, z: q.s.stop.bz, kind: 'mission', label: `Ah ma? ${nameOf(q.s)}` }); };
  /** Somebody else stands at a wrong place, and has an answer. */
  const other = (q: (typeof spots)[number]) => { const s = q.s.stop, a = Math.sin(s.heading), b = Math.cos(s.heading), o = people[wrong % 2]; if (!q.who && (q.who = d.cast.person(o[0], s.bx + b * 3.3 + a * 5, s.bz - a * 3.3 + b * 5, s.heading - 1.57, 'wave'))) q.who.solid = false; };
  const no = (q: (typeof spots)[number]) => { const o = people[wrong % 2]; q.done = true; wrong++; tired = Math.max(tired, d.t + 50 + Math.max(0, ...spots.filter((o) => !o.done).map((o) => d.far(o.s.stop))) * 0.28); d.left = Infinity; /* every guess buys time for the next */ blips(); d.tell(o[1], o[2], q.who?.h); if (wrong === 1) call = 4.5; aim(true); };
  d.mei(`One ah ma took the wrong bus. She does not know where she is, but she says: ${CLUES[her.c][0]}`); blips(); aim(true);
  return {
    no: 'The ah ma found her own way. She says you must be very busy.',
    step(dt) {
      if (stage === 'home') {
        if ((ride += dt) > 200) { d.lose(0, 'The ah ma is home', 'She walked the rest', 'She got down at the red light and walked. Faster, she says.'); return; }
        if (Math.abs(g.bus.speed) > 2) d.hint(''); if (half && d.far(there) < half) { half = 0; d.tell('auntie', pick(g, RIDE)); } if (d.far(there) < 70) d.dock(there, 'Slowly, slowly');
        if (crew.leave(d.open && d.here(there), there, 'wave')) d.win(16 - wrong * 3, 'Lost and found', wrong ? 'And two oranges' : 'First try! And a bag of oranges', 'Very good driver. Take the oranges. Take! Don\'t shy.', 'auntie', crew.one('auntie')); return;
      }
      if (d.far(hers) < 160) crew.wait(hers, 'flag'); if ((lookT -= dt) <= 0) { lookT = 0.5; if (stage === 'search') aim(false); for (const q of spots) if (q !== her && !q.done && d.far(q.s.stop) < 150) other(q); } if (d.phase !== 'on') return;
      if (stage === 'search') { if (d.far(hers) < 48) { stage = 'fetch'; d.blips.length = 0; d.mark(hers); d.goal('There she is! Fetch her', { x: hers.bx, z: hers.bz }); } else for (const q of spots) if (q !== her && !q.done && d.far(q.s.stop) < 17) no(q); }
      else {
        const near = d.here(hers) && crew.close(); d.dock(hers, near ? 'She is getting in' : 'A bit closer to her'); const all = crew.board(d.open && near); if (crew.aboard) d.early = false; if (d.far(hers) > 260 && d.early) { stage = 'search'; d.mark(null); blips(); aim(true); }
        if (all && (crew.aboard || (d.open && near))) { d.early = false; stage = 'home'; d.left = Infinity; d.mark(there); d.goal(`Bring her home: ${nameOf(home)}`, { x: there.bx, z: there.bz }, 'Shut the doors'); half = d.far(there) * 0.6; d.tell('auntie', 'Wah, my own bus! Very good. I sit in front.'); return; }
      }
      if (call > 0 && (call -= dt) <= 0) d.mei(`Not there. She calls again. The sign at her stop starts with “${/^(Opp|Aft|Bef|Blk) ./.exec(nameOf(her.s))?.[0] ?? nameOf(her.s)[0]}”, she says.`);
      if (d.t > tired && d.left > 1e6) { d.left = 45; d.mei('She says her feet are tired. Faster a bit.'); } if (d.left <= 0) d.lose(0, 'The ah ma is home', 'She took a taxi', 'Never mind. She is home already, watching TV. She asks who you are.');
    },
  };
};
