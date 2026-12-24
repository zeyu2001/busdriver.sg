// Race: Uncle Seng from the other depot is parked at a stop and thinks his bus is faster. He is a real car of the traffic and stops at red lights like everybody; whoever is second pays the kopi.
import type { Car } from '../api';
import { money } from '../../ui/dom';
import type { Auto } from '../traffic/auto';
import { nameOf, trip, type Desk, type Draw } from './kit';

const LEAD = 24; // metres he stands ahead of the box
export const race: Draw = (d: Desk) => {
  const g = d.g, R = d.roads, t = trip(d, [240, 620], [780, 1250], (s) => 0.3 + R.wide(R.at(s.stop))); if (!t) return null; const line = R.line(R.at(t.b.stop)); if (!line || line.length < 600) return null;
  const { a, b } = t, to = nameOf(b), S = a.stop, L = line.length, T = line, ways = R.ways(line), follow = new Set(ways), o = { x: 0, y: 0, z: 0, heading: 0 }, marks = [L / 3, (L * 2) / 3].map((s) => { T.at(s, o); return { s, x: o.x, y: g.world.groundY(o.x, o.z, o.y + 0.3), z: o.z }; });
  let him: Auto | null = null, stage: 'meet' | 'ready' | 'run' = 'meet', count = 0, me = 0, his = LEAD, at = 0, tick = 0, said = 0, queue = 0, sx = 0, sz = 0, passed = false, spoke = false; const blip = { x: 0, z: 0, kind: 'bus', label: 'Uncle Seng' };
  /** Put him on the road at his place on the line; not on top of somebody, and not where the player sees him fall from the sky. */
  const appear = () => { T.at(his, o); if (Math.hypot(o.x - g.px, o.z - g.pz) < (stage === 'meet' ? 60 : 110)) return; const c = d.cast.car('bus_double', o.x, o.z, o.heading) as Auto | null; if (!c) return; if (c.doing === 'parked') { g.traffic.clear(c.x, c.z, 0.5); d.cast.cars.pop(); return; } him = c; c.way = follow; c.bus = false; };
  /** Is he in a lane from which the line cannot be followed? Then he signals and moves over, like everybody. */
  const lanes = (c: Auto) => { const s = c.plan[c.at]; if (!s?.lane || c.doing !== 'drive') return; const i = ways.indexOf(s.edge.id * 2 + (s.dir === 1 ? 0 : 1)), k = c.plan[c.at + 2]; if (i < 0 || i === ways.length - 1 || (k && follow.has(k.edge.id * 2 + (k.dir === 1 ? 0 : 1)))) return; const a = R.turn(ways[i], ways[i + 1]); if (a > 0.3 ? s.li > 0 : s.li < s.n - 1) { c.want = a > 0.3 ? -1 : 1; c.wantT = Math.max(c.wantT, 1.4); } };
  const hold = (c: Auto) => { c.parked = true; c.speed = 0; c.doing = 'dazed'; c.waitT = 50; };
  const go = (early: boolean) => { stage = 'run'; d.early = false; if (him) { him.parked = false; him.waitT = 0; } d.mark(null, marks[0]); aim(); d.blips.push(blip); d.tell('uncle', early ? 'Eh! I never say go! Never mind, go!' : 'Go! I order first, you take your time.', him); g.audio?.play('car_horn'); };
  const aim = () => { const p = marks[at]; d.goal(`Race to ${to}`, p ?? { x: b.stop.bx, z: b.stop.bz }); score(); }, score = () => { const m = Math.round((me - his) / 10) * 10; d.hint(m > 0 ? `${m} m in front` : m < 0 ? `${-m} m behind` : 'Side by side'); };
  d.mei(`Uncle Seng from the other depot says his bus is faster. I told him you are coming. ${nameOf(a)}. Loser pays kopi.`); d.mark(S); d.goal('Meet Uncle Seng for a race', { x: S.bx, z: S.bz }, 'Job: $18');
  return {
    no: 'Uncle Seng says he won, because nobody came. Now he tells everybody.',
    step(dt) {
      const b2 = g.bus, away = d.far(S); if (him && !g.traffic.cars.includes(him as Car)) him = null; if (!him && (tick -= dt) <= 0) { tick = 1; if (stage === 'run' ? his < L - 60 : away < 230) appear(); }
      if (stage !== 'run') {
        if (him) hold(him); if (d.phase !== 'on') return;
        if (stage === 'meet') { d.hint(away < 70 ? 'Stop in the yellow box' : ''); queue = away < 45 && Math.abs(b2.speed) < 0.5 ? queue + dt : 0; if ((away < 13 || queue > 4 /* cars wait behind him, in the box */) && Math.abs(b2.speed) < 2.5 && him) { stage = 'ready'; count = 3.4; sx = b2.x; sz = b2.z; d.goal('Ready…', { x: marks[0].x, z: marks[0].z }, `First at ${to}`); d.tell('uncle', 'Ah, you came. Your bus washed already? Looks heavy.', him); } return; }
        count -= dt; if (count <= 0) go(false); else if (Math.hypot(b2.x - sx, b2.z - sz) > 9) go(true); return;
      }
      // how far each of them is: he may be out of sight for a while, then he drives on in our heads
      const p = T.project(b2.x, b2.z, me); if (Math.abs(p.off) < 30) me = p.along; else if (tick <= 0) { const q = T.project(b2.x, b2.z); if (Math.abs(q.off) < 25) me = q.along; }
      if (him) { const q = T.project(him.x, him.z, his); if (Math.abs(q.off) < 30) his = Math.max(his, q.along); blip.x = him.x; blip.z = him.z; const lead = his - me; him.pace = lead > 90 ? 0.5 : lead > 35 ? 0.72 : lead > -40 ? 0.9 : 1.02; if ((tick -= dt) <= 0) { tick = 0.4; lanes(him); } } else { his += dt * (his > me + 60 ? 3 : 7.5); T.at(his, o); blip.x = o.x; blip.z = o.z; if ((tick -= dt) <= 0) tick = 1; }
      const m = marks[at]; if (m && Math.hypot(b2.x - m.x, b2.z - m.z) < 20) { at++; g.points(50, 'Checkpoint', { x: m.x, y: 3, z: m.z }); d.mark(at < marks.length ? null : b.stop, marks[at]); aim(); }
      if (me > his + 8 && !passed && d.t > 5) { passed = true; d.tell('uncle', 'Eh eh eh! That one is my lane!', him); } if (his > L * 0.6 && !spoke && his > me + 20) { spoke = true; d.mei('He is calling me already. From the steering wheel. Faster!'); } if ((said -= dt) <= 0) { said = 0.5; score(); }
      if (at === marks.length && d.far(b.stop) < 18) d.win(18, 'Race won', 'Uncle Seng pays the kopi', 'Okay lah, kopi on me. Your bus is newer, that\'s why.', 'uncle', him);
      else if (his > L - 14) { const kopi = Math.min(2, g.save.money); d.lose(-kopi, 'Uncle Seng was first', kopi ? `You pay his kopi: ${money(kopi)}` : 'He pays his own kopi. You are broke', 'Kopi siew dai, thank you ah. Next time bring a faster bus.', 'uncle'); }
    },
  };
};
