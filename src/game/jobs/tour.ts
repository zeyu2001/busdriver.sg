// Tour: tourists on board, three sights in any order. Crawl past or stop, and they take the picture; the horn makes everybody look.
import { mmss } from '../../ui/dom';
import { nameOf, pick, shorter, trip, type Desk, type Draw } from './kit';
import { Riders } from './riders';
import type { Sight, Stand } from './roads';

const SLOW = 21 / 3.6; // what counts as slow, m/s
const SEEN = ['Amazing! What is it?', 'My mother will not believe this. She will also not open the message.', 'One more! My eyes were closed.', 'Is it real? It looks more real online.', 'Everybody say “kopi”!', 'I have the bus window in every picture. I love it.'];
export const tour: Draw = (d: Desk) => {
  const g = d.g, R = d.roads; let a: Stand | null = null, see: Sight[] = [];
  const far = (s: Sight, c: { x: number; z: number }) => Math.hypot(s.x - c.x, s.z - c.z) * (s.place.kind === 'landmark' ? 1 : 1.8); // food is also a sight, but not the first one
  for (let k = 0; k < 3 && see.length < 3; k++) { // a place to begin with three sights close to each other
    const h = R.here(); if (!h) return null; const t = trip(d, [170, 500], [150, 1000]); if (!t) return null; a = t.a; const s0 = a.stop; R.search(R.at(s0), 1100); see = []; const l = R.sights(120, 1050).filter((s) => Math.hypot(s.x - s0.bx, s.z - s0.bz) > 110); /* not the one they stand in front of */
    while (see.length < 3 && l.length) { const c = see.length ? see[see.length - 1] : { x: a.stop.bx, z: a.stop.bz }; l.sort((p, q) => far(p, c) - far(q, c)); const n = l.shift()!; if (!see.some((s) => Math.hypot(s.x - n.x, s.z - n.z) < 110)) see.push(n); }
  }
  if (!a || see.length < 3) return null; const from = a, todo = see.map((s) => ({ ...s, t: 0, loud: false, r: Math.max(46, s.near + 24) })), crew = new Riders(g, d.cast, Array.from({ length: g.quality.tier === 'low' ? 4 : 6 }, () => 'tourist' as const)); d.crews.push(crew);
  let stage: 'fetch' | 'see' | 'down' | 'sorry' = 'fetch', shots = 0, nice = 0, near: (typeof todo)[number] | null = null, next = todo[0], end: Stand | null = null, lookT = 0, line = -1, sorry = 0, late = 0, have = '';
  const blips = () => { d.blips.length = 0; for (const s of todo) d.blips.push({ x: s.x, z: s.z, kind: 'mission', label: shorter(s.place.name) }); }, aim = () => { for (const s of todo) if (!todo.includes(next) || Math.hypot(s.x - g.bus.x, s.z - g.bus.z) < Math.hypot(next.x - g.bus.x, next.z - g.bus.z) * 0.8) next = s; d.mark(null, { x: next.x, y: g.world.groundY(next.x, next.z, next.y + 0.3), z: next.z }); d.goal(`Show them ${shorter(next.place.name)}`, { x: next.x, z: next.z }, have = `${shots} of 3 pictures`); };
  const snap = (s: (typeof todo)[number], stood: boolean) => { shots++; if (stood || s.loud) nice++; todo.splice(todo.indexOf(s), 1); near = null; g.hud.flash('photo'); g.audio?.play('shutter'); g.points(60, 'Picture taken', { x: g.bus.x, y: g.bus.y + 4, z: g.bus.z }); let k = Math.floor(g.random() * SEEN.length); if (k === line) k = (k + 1) % SEEN.length; line = k; d.tell('tourist', SEEN[k]); blips(); if (todo.length) aim(); else down(); };
  /** Off at the next stop that is ahead. */
  const down = () => { stage = 'down'; const h = R.here(); if (h) R.search(h, 900); const l = h ? R.stands(90, 900).sort((p, q) => p.d - q.d) : []; end = l[0] ?? null; if (end) { d.mark(end.stop); d.goal(`Let them off at ${nameOf(end)}`, { x: end.stop.bx, z: end.stop.bz }); } else { d.mark(null); d.goal('Let them off, anywhere on the left'); } };
  const pay = () => 6 + shots * 3 + nice;
  d.on('bus:horn', ((e: { on: boolean }) => { if (e.on && near && !near.loud) { near.loud = true; near.t += 1.6; g.points(20, 'Everybody looks', { x: g.bus.x, y: g.bus.y + 4, z: g.bus.z }); } }) as never);
  d.mei(`${crew.all.length === 4 ? 'Four' : 'Six'} tourists at ${nameOf(from)}. They want to see the whole Singapore. Got five minutes only.`); d.mark(from.stop); d.goal('Pick up the tourists', { x: from.stop.bx, z: from.stop.bz }, 'Job: up to $18');
  return {
    no: 'The tourists go themselves already. Now they in the MRT, taking photo of the map.',
    step(dt) {
      if (stage === 'fetch') {
        const s = from.stop; if (d.far(s) < 170) crew.wait(s, 'wave'); if (d.phase !== 'on') return; const ok = d.here(s) && crew.close(); d.dock(s, ok ? 'They are getting in' : 'A bit closer to them'); const all = crew.board(d.open && ok); if (crew.aboard) d.early = false;
        if ((crew.aboard && d.far(s) > 60) || (all && (crew.aboard || (d.open && ok)))) { d.early = false; stage = 'see'; d.left = 300; blips(); aim(); d.hint('Three places, any order'); d.tell('tourist', 'Hello! We have a list. It has forty things.'); } return;
      }
      if (stage === 'see') {
        if ((lookT -= dt) <= 0) { lookT = 0.5; const was = next; for (const s of todo) if (Math.hypot(s.x - g.bus.x, s.z - g.bus.z) < Math.min(110, Math.hypot(next.x - g.bus.x, next.z - g.bus.z) * 0.6)) next = s; /* only for a place they are practically at */ if (next !== was) aim(); }
        const v = Math.abs(g.bus.speed); near = null; for (const s of todo) if (Math.hypot(s.x - g.bus.x, s.z - g.bus.z) < s.r) near = s; const s = near as (typeof todo)[number] | null;
        if (s) { d.hint(v > SLOW ? 'Slow down for the picture' : s.loud ? 'Say “kopi”!' : 'Hold it… horn for a smile'); if (v < SLOW) s.t += dt * (v < 0.5 ? 1.5 : 1); if (s.t > 2.6) snap(s, v < 0.5); } else if (d.left < 292) d.hint(have);
        if (d.left <= 0 && stage === 'see') { if (shots) { d.mei('Time up, they got plane to catch. Let them alight. One photo also is photo.'); d.left = Infinity; down(); } else { d.lose(2, 'One star review', '“Driver very fast. We saw a tree”', 'They write review already. One star only, and one photo of a tree.', 'boss', true); stage = 'sorry'; d.goal('Let them off, anywhere on the left'); } } return;
      }
      if (stage === 'down' && end && (late += dt) > 110) { end = null; d.mark(null); d.goal('Let them off, anywhere on the left'); } // never a job without an end
      const s = end?.stop ?? null; if (stage === 'down') d.left = Infinity; if (stage === 'down' && s && d.far(s) < 70) d.dock(s, 'Bye bye, bye bye');
      if (crew.leave(d.open && (stage === 'sorry' || !s || d.here(s)), stage === 'sorry' ? null : s, stage === 'sorry' ? 'phone' : 'wave')) { if (stage === 'sorry') d.phase = 'over'; else d.win(pay(), 'City tour', `${shots} of 3 pictures${nice ? ', and a tip for the good ones' : ''}, ${mmss(d.t)} min`, pick(g, ['Best bus in the world! We will tell the hotel.', 'Thank you! Which way is Malaysia? We have one hour.']), 'tourist', crew.one('tourist')); }
      else if ((stage === 'sorry' || !end) && (sorry += dt) > 40) { d.mei('They alight at the red light. Then they take photo of the red light.'); d.phase = 'over'; }
    },
  };
};
