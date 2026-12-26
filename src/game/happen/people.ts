// Small meetings: the ice-cream uncle and his customers, a rider who is lost, a tourist who is more lost, and a passenger with a durian.
import { clamp } from '../../core/shared';
import type { Act, Pt, Soul, Tools } from './kit';

const pt: Pt = { x: 0, y: 0, z: 0, heading: 0 }, pick = <T>(r: number, l: readonly T[]) => l[Math.floor(r * l.length)];
type Offer = NonNullable<Tools['g']['foot']['near']>;
/** On foot, near a thing: offer to do something with it, unless there is already an offer. */
function offer(t: Tools, x: number, z: number, o: Offer) { const g = t.g, near = g.view === 'walk' && Math.hypot(g.px - x, g.pz - z) < 2.6; if (near && !g.foot.near) g.foot.near = o; else if (!near && g.foot.near === o) g.foot.near = null; }

export const icecream: Act = {
  id: 'icecream', weight(t) { const h = t.g.env.hour; return h > 9.5 && h < 19 && t.g.env.rain < 0.1 ? 1.1 : 0; },
  start(t) {
    const { g, road, cast, sound } = t, o = road.find({ min: 72, max: 125, maxW: 17, before: 8, after: 12, walk: true }); if (!o) return null;
    road.pt(o, 3, o.kerb + 1.05, pt); const cx = pt.x, cz = pt.z, cy = road.y(o, cx, cz); cast.props('cart', [{ x: cx, y: cy, z: cz, h: o.heading }]); cast.posts([cx, cz, 0.8]); road.pt(o, 2.6, o.kerb + 2.15, pt); const seller = cast.person('uncle', pt.x, pt.z, o.heading - Math.PI / 2);
    const kids: { s: Soul; go: number; at: number; coin: number }[] = []; for (let i = 0; i < 4; i++) { road.pt(o, 1 + i * 1.1, -o.far - 1.1 - (i % 2) * 0.5, pt); const s = cast.person('kid', pt.x, pt.z, o.heading + Math.PI / 2, i ? 'idle' : 'wave'); if (s) kids.push({ s, go: i * 0.9, at: 0, coin: i === 3 ? 1.8 : 0 }); }
    let time = 0, go = -1, told = false, gave = 0, bell = 1.5, thanked = false, sold = 0;
    const buy: Offer = { key: 'E', text: 'Buy ice cream, $1.50', act: () => { if (g.save.money < 1.5) { t.tell(g, 'uncle', ['No money? Look at the cart, then. Looking is free.', 'No coins? Never mind, I take your photo for one dollar. Joking.', 'Come back on pay day. Ice cream can wait. Cannot, actually.'], seller?.h); return; } g.money(-1.5, 'Ice cream'); sold++; g.audio?.at('coins', cx, 1, cz); t.tell(g, 'uncle', pick(g.random(), ['Raspberry ripple. Bread or wafer? Bread. Correct.', 'Sweet corn! Don\'t laugh. You try first.', 'Chocolate chip, faster eat. This weather, one minute only.', 'Yam. Uncle\'s favourite. Uncle choose for you.']), seller?.h); if (sold === 1) g.points(10, 'Ice cream break'); g.foot.near = null; } };
    t.tell(g, 'boss', ['Ice cream uncle on the left. That means small children coming from the right.', 'Ice cream cart in front. Kids don\'t look at buses, only at raspberry ripple.', 'Ice cream uncle ahead. Slow down. You also cannot, you are working.']);
    return {
      step(dt) {
        time += dt; const b = g.bus, d = road.to(o.x, o.z, o.heading), v = Math.abs(b.speed); if ((bell -= dt) < 0 && d > -10) { bell = 4.5; sound.at('bell', cx, 1.2, cz, 0.8); } if (go < 0 && (d < 16 + v * 2.6)) go = 0; if (go >= 0) go += dt;
        if (!told && d < 50) { told = true; g.coach.hint('happen:icecream', 'Children run for ice cream. Stop for them.'); t.tell(g, 'ahboy', ['ICE CREAM!', 'CHOCOLATE! CHOCOLATE!', 'WAIT FOR ME!'], kids[0]?.s.h); } let on = 0, done = 0; cast.block.length = 0;
        for (let i = 0; i < kids.length; i++) { const k = kids[i], h = k.s.h; if (go > k.go && !k.at) { const clear = d < -3 || d > 9 + v * 1.1 || v < 1.5; if (clear) { k.at = 1; road.pt(o, 0.9 + i * 0.9, o.kerb + 0.75, pt); cast.go(k.s, pt.x, pt.z, 2.9, 'queue', o.heading + 0.3); } } // look first, then run
          if (k.at && k.coin > 0 && k.s.fled < 0) { road.pt(o, 0, 0, pt); const l = (h.x - pt.x) * Math.cos(pt.heading) - (h.z - pt.z) * Math.sin(pt.heading); if (l > -o.lw * 0.8) { if (k.coin === 1.8) { t.tell(g, 'ahboy', 'My coin! Wait!', h); cast.do(k.s, 'sit'); } k.coin -= dt; if (k.coin <= 0 || t.hurry) { k.coin = 0; road.pt(o, 0.9 + i * 0.9, o.kerb + 0.75, pt); cast.go(k.s, pt.x, pt.z, 3.2, 'queue', o.heading + 0.3); } else { on++; cast.block.push(h.x, h.z); continue; } } } // the last one drops his money in the middle of the road
          if (k.at && k.s.fled < 0 && !cast.there(k.s)) { on++; cast.block.push(h.x, h.z); } else if (k.at && cast.there(k.s)) { if (k.s.fled < 0) done++; } }
        if (on && d < 32 && d > 0 && v < 2.5) gave += dt; if (!thanked && kids.length && done === kids.length) { thanked = true; if (gave > 0.5) { g.points(50, 'Stopped for the ice cream', { x: cx, y: 2.4, z: cz }); t.tell(g, 'uncle', ['Good captain! Come back later, I give you extra bread.', 'Steady, captain! Rainbow bread for you.', 'Eh, not bad! My son also bus captain. Not as good.'], seller?.h); } }
        return (thanked && time > 6) || d < -26;
      },
      rest(dt) { time += dt; if ((bell -= dt) < 0) { bell = 9; sound.at('bell', cx, 1.2, cz, 0.6); }
        offer(t, cx, cz, buy);
      },
      end() { if (g.foot.near === buy) g.foot.near = null; },
    };
  },
};

/** Somewhere everybody knows, clearly to the left or to the right. */
function landmark(t: Tools): { name: string; side: 1 | -1 } | null { const g = t.g, b = g.bus, l = g.places.filter((p) => { const d = Math.hypot(p.x - b.x, p.z - b.z), a = Math.abs(Math.atan2(t.road.side(p.x, p.z), t.road.ahead(p.x, p.z))); return (p.kind === 'hawker' || p.kind === 'mrt' || p.kind === 'landmark') && p.name && p.name.length < 24 && d > 130 && d < 1100 && a > 0.75 && a < 2.4; }); if (!l.length) return null; const p = pick(g.random(), l); return { name: p.kind === 'mrt' && !/MRT/.test(p.name) ? `${p.name} MRT` : p.name, side: t.road.side(p.x, p.z) > 0 ? 1 : -1 }; }

export const directions: Act = {
  id: 'directions', weight(t) { const g = t.g, b = g.bus; return Math.abs(b.speed) < 0.3 && !b.doorsWant && t.stood > 1.2 ? 5 : 0; },
  start(t) {
    const { g, road, cast } = t, b = g.bus, q = landmark(t); if (!q || Math.abs(b.speed) > 2) return null; const S = b.spec, at = (lx: number, lz: number) => { const s = Math.sin(b.heading), c = Math.cos(b.heading); pt.x = b.x + c * lx + s * lz; pt.z = b.z - s * lx + c * lz; return pt; };
    const lx = -S.width / 2 - 1.05; for (const c of g.traffic.cars) { for (const lz of [1, -3, -8]) { at(lx, lz); if (Math.abs(c.x - pt.x) < 2.6 && Math.abs(c.z - pt.z) < 2.6) return null; } } at(lx, -11); const bike = cast.bike('delivery', pt.x, pt.z, b.heading); if (!bike) return null; bike.headlights = g.env.night > 0.3;
    let lz = -11, time = 0, ask = -1, reply = 0, sp = 7, side0 = b.indicator; const stop = S.wheelbase / 2 - 0.3; // beside the driver's window
    return { step(dt) {
      time += dt; if (reply === 0) { if (ask < 0) { sp = clamp((stop - lz) * 1.6, 0, 7); lz += sp * dt; at(lx, lz); bike.x = pt.x; bike.z = pt.z; bike.heading = b.heading; bike.roll += sp * dt; bike.brake = sp < 3; if (stop - lz < 0.12 && Math.abs(b.speed) < 0.5) { ask = 0; side0 = b.indicator; t.tell(g, 'rider', `Captain! ${q.name}, left or right ah?`, bike); g.coach.hint('happen:directions', `Show the rider the way to ${q.name} with your indicator.`, 'Z X', 'Indicators', true); } if (Math.abs(b.speed) > 2.5) reply = 3; }
        else { ask += dt; bike.brake = true; if (b.indicator !== side0 && b.indicator !== 0) reply = b.indicator === -q.side ? 1 : 2; else if (b.indicator === 0) side0 = 0; if (ask > 9 || Math.abs(b.speed) > 2) reply = 3; } if (reply) { ask = 0;
          if (reply === 1) { g.points(60, 'Local knowledge', { x: bike.x, y: 2.4, z: bike.z }); t.tell(g, 'rider', ['Steady, captain! Faster than the app!', 'Thank you, boss! Five stars!', 'Zai! My phone say turn into the sea.'], bike); } else if (reply === 2) t.tell(g, 'rider', `Huh? The map say other way. ${q.side > 0 ? 'Left' : 'Right'} lah, uncle!`, bike); else t.tell(g, 'rider', ['Never mind, never mind. I follow my nose.', 'Okay, I ask the taxi uncle. He will know. He always know.', 'Aiya, light green already. I just go.'], bike); } return false; }
      ask += dt; sp = Math.min(9, sp + dt * 5); bike.brake = false; bike.indicator = q.side > 0 ? -1 : 1; bike.x += Math.sin(bike.heading) * sp * dt; bike.z += Math.cos(bike.heading) * sp * dt; bike.roll += sp * dt; const n = g.world.nearestEdge(bike.x, bike.z, 14, bike.heading); if (n && ask > 0.6) { const a = Math.cos(n.heading - bike.heading) > 0 ? n.heading : n.heading + Math.PI; bike.heading += Math.atan2(Math.sin(a - bike.heading), Math.cos(a - bike.heading)) * Math.min(1, dt * 2.5); } bike.y = g.world.groundY(bike.x, bike.z, bike.y + 0.3);
      const away = Math.hypot(bike.x - g.px, bike.z - g.pz); if (away > 70 || ask > 14) { cast.dismiss(bike); return true; } return false;
    } };
  },
};

export const tourist: Act = {
  id: 'tourist', weight: () => 0.8,
  start(t) {
    const { g, road, cast } = t, o = road.find({ min: 70, max: 125, before: 14, after: 14, walk: true, stops: 34 }); if (!o) return null; road.pt(o, 2, o.kerb + 0.7, pt); const who = cast.person('tourist', pt.x, pt.z, o.heading - Math.PI / 2, 'flag'); if (!who) return null; let time = 0, called = false, open = 0, asked = false, done = 0;
    return { step(dt) {
      time += dt; const b = g.bus, d = road.to(o.x, o.z, o.heading), v = Math.abs(b.speed); if (who.fled < 0 && !asked) who.face = Math.atan2(b.x - who.h.x, b.z - who.h.z);
      if (!called && d < 58) { called = true; g.say('tourist_lost', 'tourist', who.h); g.coach.hint('happen:tourist', 'A lost tourist. Stop and open the doors to help, or drive on.'); }
      const S = b.spec, near = Math.hypot(who.h.x - b.x, who.h.z - b.z) < 13 && road.side(who.h.x, who.h.z) > 0 && road.side(who.h.x, who.h.z) < 5.5;
      if (near && v < 0.4 && b.doorsWant) { if (!asked) { asked = true; const lx = S.width / 2 + 0.75, lz = S.wheelbase / 2 + S.frontOverhang - 1.3, s = Math.sin(b.heading), c = Math.cos(b.heading); cast.go(who, b.x + c * lx + s * lz, b.z - s * lx + c * lz, 2.4, 'idle', b.heading - Math.PI / 2); } if (cast.there(who)) { open += dt; if (!done && open > 0.5) { done = 0.01; g.say('tourist_help', undefined, undefined); } } }
      if (done) { done += dt; if (done > 2.6) { g.points(60, 'Helped a lost tourist', { x: who.h.x, y: 2.3, z: who.h.z }); cast.do(who, 'wave', Math.atan2(b.x - who.h.x, b.z - who.h.z)); g.say('tourist_wow', 'tourist', who.h); return true; } }
      if (d < -16) { if (!done) { if (asked) cast.do(who, 'angry'); else { cast.do(who, 'phone'); t.tell(g, 'tourist', ['Okay. The Merlion is... that way? No. That way?', 'My hotel said five minutes. That was one hour ago.', 'Is it always this warm? It is, isn\'t it.'], who.h); } } return true; } return false;
    } };
  },
};

const SMELL = [['uncle', 'Smell so good. Who selling?'], ['tourist', 'Excuse me, did somebody forget some cheese?'], ['auntie', 'This one confirm Mao Shan Wang. Not cheap, you know.'], ['office_f', 'My blazer! I got interview after this!'], ['student_m', 'Bro. BRO. Open the window.'], ['akka', 'Whole bus become fruit market already.'], ['nsf', 'I survive outfield, but not this.'],
  ['makcik', 'Alamak, my curtains will smell until Hari Raya.'], ['student_f', 'My hair just wash, sia!'], ['office_m', 'I got a client meeting. I smell like dessert.'], ['uncle', 'Who holding the durian? Come, sit beside me.'], ['pakcik', 'D24, this one. My nose never wrong.'], ['anneh', 'Boss, open the door while moving, can or not? Joking, joking.'], ['tourist', 'Is somebody hurt? No? It is a FRUIT?'], ['auntie', 'Double plastic bag also no use. I know. I tried.']] as const;
let smelt = Math.floor(Math.random() * SMELL.length); // goes on where the last durian stopped
export const durian: Act = {
  id: 'durian', weight: (t) => (t.g.pax.aboard > 2 && Math.abs(t.g.bus.speed) > 2 ? 0.45 : 0),
  start(t) {
    const { g, cast } = t, b = g.bus, seat = g.pax.seatPos(2) ?? null, d = cast.add(t.models.durian()); d.removeFromParent(); b.model.group.add(d); const S = b.spec; if (seat) { const q = b.model.group.worldToLocal(seat.clone()); d.position.set(q.x - Math.sign(q.x) * 0.15, q.y + 0.06, q.z + 0.32); } else d.position.set(S.width / 2 - 0.55, 1.05, S.wheelbase / 2 - 1.2);
    let time = 0, air = 0, line = 9, stops = 0, since = 0, end = false; const off = [g.events.on('stop:depart', () => { stops++; })]; g.say('durian_smell'); g.coach.hint('happen:durian', 'Somebody brought a durian. Keep the doors open a bit longer at the next stop.');
    return { step(dt) {
      time += dt; if (stops) since += dt; if (g.shift.route && g.shift.comfort > 0.45) g.shift.comfort = Math.max(0.45, g.shift.comfort - dt * 0.009); // slowly, but faster than a good driver can win it back
      if ((line -= dt) < 0) { line = 15 + g.random() * 7; const [who, say] = SMELL[smelt++ % SMELL.length]; t.tell(g, who, say); }
      if (b.doorF > 0.6) { air += g.pax.done ? dt : dt * 0.15; if (air > 4.5 && !end) { end = true; g.points(40, 'Fresh air'); t.tell(g, 'pakcik', ['Ahh. Air. I forgot already what it is like.', 'Wah, can breathe. Beautiful.', 'Oxygen! Long time no see.']); } } else if (!end && stops >= 2) { end = true; t.tell(g, 'auntie', ['Paiseh, paiseh. My stop already. Anybody want one seed?', 'My stop! The durian also say bye-bye.', 'Sorry ah, everybody. Next time I buy the frozen one. Joking.']); } else if (!end && (since > 40 || time > 130)) { end = true; t.tell(g, 'uncle', ['Eh, smell gone already. No, wait. My nose gone already.', 'Funny, now I feel like eating.', 'Smell finish. The hunger just start.']); } return end && time > 4;
    }, end() { off.forEach((f) => f()); d.removeFromParent(); } };
  },
};
export const people: Act[] = [icecream, directions, tourist, durian];
