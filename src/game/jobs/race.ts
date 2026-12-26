// Race: Uncle Seng from the other depot is parked at a stop and thinks his bus is faster. He is a real car of the traffic and stops at red lights like everybody; whoever is second pays the kopi.
import type { Car, Game } from '../api';
import { money } from '../../ui/dom';
import type { Auto } from '../traffic/auto';
import { nameOf, pick, trip, type Desk, type Draw } from './kit';

const LEAD = 24; // metres he stands ahead of the box
/** How far the captain is ahead of him, 0 to 4 races: so much more he puts on the table, and so much harder he drives. */
const ahead = (g: Game) => { const [w, l] = g.save.seng ?? [0, 0]; return Math.min(4, Math.max(0, w - l)); };
export const stake = (g: Game) => 18 + 4 * ahead(g);
const AGAIN = ['Uncle Seng want rematch. He wash his bus already. Got wax some more.', 'Uncle Seng say last time don\'t count. Sun too bright, he say.', 'Uncle Seng again. This time he buy new driving gloves.', 'Uncle Seng cannot sleep since the last race. One more round, he say.'], BOAST = ['Uncle Seng tell the whole kopitiam he beat you. Go and settle.', 'Uncle Seng put your name on the board at his depot. Under “kopi”.', 'Uncle Seng say you can try again. He say it very loud.'];
const HI = ['Ah, you came. Your bus washed already? Looks heavy.', 'You again? Good. I am thirsty.', 'New tyres, new gloves, new me. Ready or not?', 'My wife is watching today. No crying, ah.'], PAY = ['Okay lah, kopi on me. Your bus is newer, that\'s why.', 'Again?! Never mind. Traffic light like you more than me.', 'I only slow down because I see one cat.', 'Take the money. Don\'t tell my depot.', 'Okay, okay. You are the sifu. I go home.'], MINE = ['Kopi siew dai, thank you ah. Next time bring a faster bus.', 'Kopi, and one kaya toast. You are too kind, captain.', 'I wait here so long, my kopi is cold already.'];
export const race: Draw = (d: Desk) => {
  const g = d.g, R = d.roads, t = trip(d, [150, 620], [780, 1250], (s) => 0.3 + R.wide(R.at(s.stop))); if (!t) return null; const line = R.line(R.at(t.b.stop)); if (!line || line.length < 600) return null;
  const { a, b } = t, to = nameOf(b), S = a.stop, L = line.length, T = line, ways = R.ways(line), follow = new Set(ways), o = { x: 0, y: 0, z: 0, heading: 0 }, marks = [L / 3, (L * 2) / 3].map((s) => { T.at(s, o); return { s, x: o.x, y: g.world.groundY(o.x, o.z, o.y + 0.3), z: o.z }; });
  let him: Auto | null = null, stage: 'meet' | 'ready' | 'run' = 'meet', count = 0, me = 0, his = LEAD, at = 0, tick = 0, said = 0, queue = 0, sx = 0, sz = 0, passed = false, spoke = false, cut = false, back = 0, blockT = 6, blocks = 0, idle = 0, far = 0; const blip = { x: 0, z: 0, kind: 'bus', label: 'Uncle Seng' };
  /** Put him on the road at his place on the line; not on top of somebody, and not where the player sees him fall from the sky. */
  const appear = () => { T.at(his, o); if (Math.hypot(o.x - g.px, o.z - g.pz) < (stage === 'meet' ? 60 : 110)) return; const c = d.cast.car('bus_double', o.x, o.z, o.heading) as Auto | null; if (!c) return; if (stage === 'run') c.speed = Math.min(12, Math.abs(g.bus.speed) + 2); if (c.doing === 'parked') { g.traffic.clear(c.x, c.z, 0.5); d.cast.cars.pop(); return; } him = c; c.way = follow; c.bus = false; };
  /** Is he in a lane from which the line cannot be followed? Then he signals and moves over, like everybody. */
  const lanes = (c: Auto) => { const s = c.plan[c.at]; if (!s?.lane || c.doing !== 'drive') return; const i = ways.indexOf(s.edge.id * 2 + (s.dir === 1 ? 0 : 1)), k = c.plan[c.at + 2]; if (i < 0 || i === ways.length - 1 || (k && follow.has(k.edge.id * 2 + (k.dir === 1 ? 0 : 1)))) return; const a = R.turn(ways[i], ways[i + 1]); if (a > 0.3 ? s.li > 0 : s.li < s.n - 1) { c.want = a > 0.3 ? -1 : 1; c.wantT = Math.max(c.wantT, 1.4); } };
  /** Out of sight behind: nobody can tell whether he was lucky with the lights. s = where he comes back on the line. */
  const lift = (s: number) => { const c = him; him = null; if (c) { d.cast.cars.splice(d.cast.cars.indexOf(c), 1); if (g.traffic.cars.includes(c)) g.traffic.dismiss(c); } his = s; tick = 0; };
  const seen = (x: number, z: number) => { const p = g.camera.position, e = g.camera.matrixWorld.elements, dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz) || 1; return l < 60 || ((dx * -e[8] + dz * -e[10]) / l > 0.45 * Math.hypot(e[8], e[10]) && g.world.clear(p.x, p.z, x, z)); };
  /** He gets out of a corner like a small car, and he likes to be exactly where you want to pass. */
  const block = (c: Auto, lead: number, dt: number) => { if ((blockT -= dt) > 0 || lead < 9 || lead > 42 || blocks > 2 + ahead(g) || c.doing !== 'drive' || c.want) return; const s = c.plan[c.at]; if (!s?.lane || s.n < 2) return; const side = (g.bus.x - c.x) * Math.cos(c.heading) - (g.bus.z - c.z) * Math.sin(c.heading); if (Math.abs(side) < 1.9 || Math.abs(side) > 5.5) return; if (side > 0 ? s.li > 0 : s.li < s.n - 1) { c.want = side > 0 ? -1 : 1; c.wantT = 0.9; blocks++; blockT = 7; if (blocks === 1) d.tell('uncle', 'Want to pass? This lane also mine!', c); } };
  const hold = (c: Auto) => { c.parked = true; c.speed = 0; c.doing = 'dazed'; c.waitT = 50; };
  const go = (early: boolean) => { stage = 'run'; d.early = false; if (him) { him.parked = false; him.waitT = 0; } d.mark(null, marks[0]); aim(); d.blips.push(blip); d.tell('uncle', early ? 'Eh! I never say go! Never mind, go!' : 'Go! I order first, you take your time.', him); g.audio?.play('car_horn'); };
  const aim = () => { const p = marks[at]; d.goal(`Race to ${to}`, p ?? { x: b.stop.bx, z: b.stop.bz }); score(); }, score = () => { const m = Math.round((me - his) / 10) * 10; d.hint(m > 0 ? `${m} m in front` : m < 0 ? `${-m} m behind` : 'Side by side'); };
  const [won, lost] = g.save.seng ?? [0, 0], pot = stake(g), keen = ahead(g) * 0.022 - Math.min(4, Math.max(0, lost - won)) * 0.03 - (won + lost ? 0.02 : 0.07) /* he is no monster: after a win he gets lazy, and the first time he does not believe that you can drive */, note = (w: number, l: number) => { g.save.seng = [won + w, lost + l]; g.persist(); return `${won + w}:${lost + l}`; }, tell = () => (won + lost ? ` You ${won}, him ${lost}.` : '');
  d.mei(won + lost ? `${pick(g, won >= lost ? AGAIN : BOAST)} ${nameOf(a)}.${tell()}` : `Uncle Seng from the other depot say his bus faster. I tell him you coming. ${nameOf(a)}. Loser pay kopi.`); d.mark(S); d.goal(won + lost ? 'Meet Uncle Seng again' : 'Meet Uncle Seng for a race', { x: S.bx, z: S.bz }, `Job: $${pot}`);
  return {
    no: 'Uncle Seng say he win, because nobody come. Now the whole depot know.',
    step(dt) {
      const b2 = g.bus, away = d.far(S); if (him && !g.traffic.cars.includes(him as Car)) him = null; if (!him && (tick -= dt) <= 0) { tick = 1; if (stage === 'run' ? his < L - 60 : away < 230) appear(); }
      if (stage !== 'run') {
        if (him) hold(him); if (d.phase !== 'on') return;
        if (stage === 'meet') { d.hint(away < 70 ? 'Stop in the yellow box' : ''); queue = away < 45 && Math.abs(b2.speed) < 0.5 ? queue + dt : 0; if ((away < 13 || queue > 4 /* cars wait behind him, in the box */) && Math.abs(b2.speed) < 2.5 && him) { stage = 'ready'; count = 3.4; sx = b2.x; sz = b2.z; d.goal('Ready…', { x: marks[0].x, z: marks[0].z }, `First at ${to}`); d.tell('uncle', won + lost ? HI[1 + ((won + lost) % (HI.length - 1))] : HI[0], him); } return; }
        count -= dt; if (count <= 0) go(false); else if (Math.hypot(b2.x - sx, b2.z - sz) > 9) go(true); return;
      }
      // how far each of them is: he may be out of sight for a while, then he drives on in our heads
      const p = T.project(b2.x, b2.z, me); if (Math.abs(p.off) < 30) me = p.along; else if (tick <= 0) { const q = T.project(b2.x, b2.z); if (Math.abs(q.off) < 25) me = q.along; }
      if (him) { const q = T.project(him.x, him.z, his); if (Math.abs(q.off) < 30) his = Math.max(his, q.along); if (his > far + 2) { far = his; idle = 0; } else if ((idle += dt) > 15 && !seen(him.x, him.z)) { idle = 0; lift(his + 14); return; } /* in a jam, or lost: he finds a way as soon as nobody looks. Otherwise the race never ends */ blip.x = him.x; blip.z = him.z; const lead = his - me; const last = L - me < 260; him.pace = (last ? (lead > 0 ? 0.74 : 1.02) : lead > 90 ? 0.5 : lead > 35 ? 0.72 : lead > -40 ? 0.92 : lead > -90 ? 1.16 : 1.34) + keen; him.acc = lead < -30 ? 2.1 : 1.35; block(him, lead, dt); back -= dt;
        if (!cut && me > L * 0.5 && lead < -45 && L - me > 340 && !seen(him.x, him.z)) { for (const f of [150, 175, 200, 225, 250]) { T.at(me + f, o); if (f < 250 && seen(o.x, o.z)) continue; cut = true; lift(me + f); d.mei('Eh! He take short cut through the carpark! Where got like that one!'); break; } }
        else if (lead < -135 && back <= 0 && !seen(him.x, him.z)) { back = 9; lift(me - 116); } if (!him) return; if ((tick -= dt) <= 0) { tick = 0.4; lanes(him); } } else { his += dt * (his > me + 60 ? 3 : 7.5); T.at(his, o); blip.x = o.x; blip.z = o.z; if ((tick -= dt) <= 0) tick = 1; }
      const m = marks[at]; if (m && Math.hypot(b2.x - m.x, b2.z - m.z) < 20) { at++; g.points(50, 'Checkpoint', { x: m.x, y: 3, z: m.z }); d.mark(at < marks.length ? null : b.stop, marks[at]); aim(); }
      if (me > his + 8 && !passed && d.t > 5) { passed = true; d.tell('uncle', 'Eh eh eh! That one is my lane!', him); } if (his > L * 0.6 && !spoke && his > me + 20) { spoke = true; d.mei('He call me already, want to laugh at you. Faster, captain!'); } if ((said -= dt) <= 0) { said = 0.5; score(); }
      if (at === marks.length && d.far(b.stop) < 18) d.win(pot, 'Race won', `You lead ${note(1, 0)}`.replace(/You lead (\d+):(\d+)/, (t, w, l) => (+w > +l ? t : `Score ${w}:${l}`)), PAY[Math.min(won, PAY.length - 1)], 'uncle', him);
      else if (his > L - 14) { const kopi = Math.min(2, g.save.money), now = note(0, 1); d.lose(-kopi, 'Uncle Seng was first', `Score ${now}. ${kopi ? `You pay his kopi: ${money(kopi)}` : 'He pays his own kopi. You are broke'}`, MINE[lost % MINE.length], 'uncle'); }
    },
  };
};
