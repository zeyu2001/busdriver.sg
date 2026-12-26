// Slow things in the bus lane: a monitor lizard with all the time in the world, a queue for nothing, and the king of the mobility scooters.
import type * as THREE from 'three';
import { clamp, wrap } from '../../core/shared';
import type { PedAnim, PedKind } from '../../core/types';
import { bubble } from '../foot/util';
import { aside, room, type Act, type Pt, type Soul } from './kit';

const pt: Pt = { x: 0, y: 0, z: 0, heading: 0 }, p2: Pt = { x: 0, y: 0, z: 0, heading: 0 }, OUT = { x: 0, z: 0, nx: 0, nz: 0, hit: null as never }, ss = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export const lizard: Act = {
  id: 'lizard',
  weight(t) { const g = t.g; return t.road.water(g.px, g.pz, 280) || t.road.park(g.px, g.pz, 110) ? (g.env.night > 0.5 ? 0.5 : 1) : 0; },
  start(t) {
    const { g, road, cast, sound } = t, W = g.world, o = road.find({ min: 64, max: 120, maxW: 19, before: 6, after: 8, walk: true, ok: (s) => { if (!t.forced && !road.water(s.x, s.z, 170) && !road.park(s.x, s.z, 60)) return false; road.pt(s, 0, -s.far - 1.8, pt); return t.forced || W.surface(pt.x, pt.z, s.y) !== 'road'; } }); if (!o) return null;
    const L = t.models.lizard(), G = cast.add(L.group), eyes = cast.add(t.models.eyes(1), () => { eyes.geometry.dispose(); (eyes.material as THREE.Material).dispose(); }), E = eyes.geometry.attributes.position as THREE.BufferAttribute, right = o.heading - Math.PI / 2;
    let end = -o.far - 0.6; for (let k = 1; k < 8; k++) { road.pt(o, 0, -o.far - 0.6 - k * 0.4, pt); if (W.pushOut(pt.x, pt.z, o.y, 0.7, OUT)) break; end = -o.far - 0.6 - k * 0.4; } // as far off the road as walls and trees allow
    let u = o.kerb + 0.75, x = 0, z = 0, y = 0, h = right, sp = 0, phase = 0, look = 0, tongue = 0, flick = 0.5, stare = 0, dash = 0, flee = 0, side = 1, time = 0, go = false, paused = false, told = 0, scared = false, waited = 0, over = false; road.pt(o, 0, u, pt); x = pt.x; z = pt.z; y = road.y(o, x, z);
    t.tell(g, 'boss', ['Monitor lizard at the road there. Not crocodile. Don\'t call me say crocodile.', 'Big lizard ahead. He was here before the road. Let him cross.', 'Got one lizard going across. Two metres, no licence plate.']);
    /** One step of its walk, also after the story is over. */
    const move = (dt: number) => {
      const b = g.bus, v = Math.abs(b.speed), sn = Math.sin(h), cs = Math.cos(h), d = road.to(o.x, o.z, o.heading), there = u <= end, on = go && u > -o.far - 0.4 && u < o.kerb + 0.7; let gap = 99, soon = false; for (const k of [0.73, -0.24, -1.34]) { gap = Math.min(gap, road.gap(x + sn * k, z + cs * k)); soon ||= road.threat(x + sn * k, z + cs * k, k < -1 ? 0.12 : 0.45); } time += dt;
      if (!flee && soon) { flee = 0.01; scared = true; stare = 0; side = Math.sign(road.side(x, z)) || 1; sound.at('hiss', x, 0.3, z, 0.7); }
      let want = 0; if (flee) { flee += dt; want = Math.max(5, v * 0.9); const a = b.heading + (side * Math.PI) / 2; h += wrap(a - h) * Math.min(1, dt * 14); x += Math.cos(b.heading) * side * want * dt; z -= Math.sin(b.heading) * side * want * dt; sp = want; if (gap > 2.6 && flee > 0.5) { flee = 0; sp = 1; const dx = x - o.x, dz = z - o.z; u = dx * Math.cos(o.heading) - dz * Math.sin(o.heading); } }
      else if (go && !there) {
        if (!paused && u < 0.5) { paused = true; stare = 2.6; } if (t.hurry) stare = 0; dash -= dt; stare -= dt; want = t.hurry ? 2.8 : dash > 0 ? 3.7 : stare > 0 ? 0 : v > 0.4 && d < 7 && d > -3 && u < 0.4 ? 1.7 /* the bus moves off: tail in */ : 0.85; sp += (want - sp) * Math.min(1, dt * 9); u -= sp * dt; const dx = x - o.x, dz = z - o.z, a = dx * Math.sin(o.heading) + dz * Math.cos(o.heading); road.pt(o, a + (Math.sin(time * 0.9) * 0.25 - a * 0.4) * sp * dt, u, pt); if (sp > 0.05) h += wrap(Math.atan2(pt.x - x, pt.z - z) - h) * Math.min(1, dt * 5); x = pt.x; z = pt.z; if (stare > 0.3) bubble(g, 'happen', { x, y, z, height: 0.55, scale: 1 } as Soul['h'], '...', 45);
      } else sp = 0;
      const seen = wrap(Math.atan2(b.x - x, b.z - z) - h), eye = flee || dash > 0 ? 0 : stare > 0 || !go || there ? clamp(seen, -1.15, 1.15) : 0.3 * Math.sin(time * 1.1); look += (eye - look) * Math.min(1, dt * 4); if ((flick -= dt) < 0) flick = stare > 0 ? 0.75 : 1.5 + g.random(); tongue = flick < 0.42 ? Math.abs(Math.sin((flick / 0.42) * Math.PI * 2)) : 0;
      const wild = sp > 1.6 ? 1.7 : 1; phase += ((sp * dt) / (wild > 1 ? 0.71 : 0.444)) * Math.PI * 2; L.pose({ phase, stride: wild, look, tongue });
      const f = road.y(o, x + Math.sin(h) * 0.5, z + Math.cos(h) * 0.5), r = road.y(o, x - Math.sin(h) * 0.5, z - Math.cos(h) * 0.5), lift = Math.atan2(f - r, 1); y += ((f + r) / 2 - y) * Math.min(1, dt * 14); G.position.set(x, y, z); G.rotation.set(-lift, h, 0, 'YXZ');
      const face = h + look, c = Math.cos(seen - look) > 0.1 && g.env.night > 0.2; G.updateMatrixWorld(); const q = L.head.matrixWorld.elements; for (let i = 0; i < 2; i++) { const w = i ? 0.055 : -0.055; E.setXYZ(i, q[12] + Math.cos(face) * w, c ? q[13] + 0.02 : -99, q[14] - Math.sin(face) * w); } E.needsUpdate = true;
      cast.block.length = 0; if (on && !flee && !there) cast.block.push(x + sn * 0.3, z + cs * 0.3, x - sn * 0.8, z - cs * 0.8); return { d, on, there, v };
    }; move(0.001);
    return {
      step(dt) {
        const b = g.bus, m = move(dt), { d } = m; road.found.x = x; road.found.z = z; if (!go && d < 30 + m.v * 3) go = true;
        if (!told && d < 50) { told = 1; g.coach.hint('happen:lizard', 'A monitor lizard. Slow down and let it cross.'); aside(g, 'student_f', ['Mummy look, dinosaur!', 'That one is longer than my bed.', 'Is it a crocodile? Is it? IS IT?']); }
        if (t.toot && go && !m.there && !flee && d < 45 && d > -6) { dash = 1.15; stare = 0; paused = true; sound.at('hiss', x, 0.3, z, 0.5); if (told < 2) { told = 2; aside(g, 'uncle', ['See! He can run! He just don\'t want to.', 'One horn, one second of running. That is all he got.', 'Wah, all four legs different direction!']); } }
        if (m.on && d < 34 && d > 0 && m.v < 2.2) waited += dt;
        if (!over && (m.there || (scared && !flee && !m.on && time > 4) || d < -20)) { over = true; const p = { x, y: 1.4, z };
          if (scared) { g.law.add(0.3, 'The lizard had to jump'); aside(g, 'auntie', ['Aiyoh! He never run like that since 1985.', 'You frighten him! He got family also, you know.', 'Slow down lah! He is protected, you are not.']); }
          else if (waited > 0.8) { g.points(60, 'Right of way: lizard', p); aside(g, 'uncle', ['He never say thank you. But he blinked.', 'Every day he cross here. Every day same speed.', 'Good. Longkang boss is home already.']); } else if (d < 60 && d > -20) g.points(15, 'Lizard crossed', p); void b; }
        return over && time > 3;
      },
      rest(dt) { if (G.visible) { if (Math.hypot(x - g.px, z - g.pz) > 60 && road.gap(x, z) > 30) { G.visible = eyes.visible = false; cast.block.length = 0; } else move(dt); } },
    };
  },
};

const WAITING: PedKind[] = ['auntie', 'office_m', 'makcik', 'student_f', 'anneh', 'tourist', 'uncle', 'office_f', 'nsf', 'akka', 'pakcik', 'student_m', 'auntie', 'rider', 'office_f', 'uncle'];
/** Who stands at the very front, doing what, and why. */ const TWIST: { kind: PedKind; anim: PedAnim; cry: string; say: string[] }[] = [
  { kind: 'uncle', anim: 'lace', cry: 'My shoelace!', say: ['Queue? What queue? I tie my shoelace only.', 'Huh? Why everybody behind me? My shoelace come out lah!', 'You all stand here for what? I am doing my shoe!'] },
  { kind: 'uncle', anim: 'lace', cry: 'My shoelace!', say: ['Eh, no, no, nobody selling anything. My shoe, see?', 'I bend down two minutes, stand up, got one whole queue!', 'This shoe is not for sale, ah.'] },
  { kind: 'office_m', anim: 'phone', cry: 'I\'m on the phone!', say: ['Queue? No, here got better signal, that\'s all.', 'I\'m only waiting for my wife. Forty minutes already.', 'Sorry, I stand here because got shade.'] },
];
export const queue: Act = {
  id: 'queue', weight: (t) => (t.g.env.hour > 7 && t.g.env.hour < 22.5 && t.g.env.rain < 0.5 ? 0.9 : 0),
  start(t) {
    const { g, road, cast } = t, W = g.world, o = road.find({ min: 66, max: 116, before: 16, after: 18, walk: true }); if (!o) return null; const N = g.quality.tier === 'low' ? 11 : 16, twist = TWIST[Math.floor(g.random() * TWIST.length)], U0 = o.kerb + 1.35, A0 = 8, K = N * 0.3, side = U0 + 0.35, len = Math.hypot(side, 2.6);
    /** The line, p metres behind its front: along the pavement, over the kerb in a bend, and back down the bus lane. */ const at = (p: number, q: Pt) => { const k = (p - K) / len; return p < K ? road.pt(o, A0 - p, U0, q) : k < 1 ? road.pt(o, A0 - K - 2.6 * k, U0 - side * ss(k), q) : road.pt(o, A0 - K - 2.6 - (p - K - len), -0.35, q); };
    const who: { s: Soul; j: number; calm: PedAnim }[] = []; for (let i = 0; i <= N; i++) { const j = i ? (g.random() - 0.5) * 0.24 : 0, p = i ? i + j + 0.2 : 0; at(p, pt); at(Math.max(0, p - 0.3), p2); const calm: PedAnim = i ? (g.random() < 0.3 ? 'phone' : 'queue') : twist.anim, s = cast.person(i ? WAITING[(i - 1) % WAITING.length] : twist.kind, pt.x, pt.z, i ? Math.atan2(p2.x - pt.x, p2.z - pt.z) : o.heading, calm); if (!s) continue; who.push({ s, j, calm }); if (!i) s.solid = false; } if (who.length < 8) return null;
    let time = 0, told = false, toots = 0, tootT = 0, truth = 0, off = 0, waited = 0, answered = false; const first = who[0].s, second = who[1].s;
    /** Closer together. Nobody leaves, nobody lets go of a place. */ const squeeze = (gap: number) => who.forEach(({ s, j, calm }, i) => { if (!i) return; const p = 0.45 + i * gap + j * gap; at(p, pt); at(Math.max(0, p - 0.3), p2); cast.go(s, pt.x, pt.z, 0.75 + 0.5 * g.random(), calm, Math.atan2(p2.x - pt.x, p2.z - pt.z)); });
    /** A free spot on the pavement, some metres up or down the street. */ const aim = (a: number) => { for (let k = 0; k < 6; k++) { road.pt(o, a * (1 - k * 0.15), U0 - 0.3 + g.random() * 1.1, pt); if (W.surface(pt.x, pt.z, o.y) !== 'road' && !W.pushOut(pt.x, pt.z, o.y, 0.3, OUT)) break; } return pt; };
    t.tell(g, 'boss', ['Long queue ahead, until the road. Control room also don\'t know for what.', 'Got queue on the road. I sent somebody to find out. He is now also in the queue.', 'People queueing in your lane. If it is toast, call me.']);
    return { step(dt) {
      time += dt; tootT += dt; const b = g.bus, d = road.to(o.x, o.z, o.heading) - 6; if (d < 34 && d > -4 && Math.abs(b.speed) < 2.2) waited += dt;
      if (!told && d < 48) { told = true; g.coach.hint('happen:queue', 'A queue in your lane. Toot, or wait and see.', 'H', 'Horn'); aside(g, 'auntie', ['So long the queue! Must be good. Captain, stop, I also want!', 'What they queue for? Never mind. Queue first, ask later.', 'Got queue means got quality. Let me down, let me down!'], who[who.length - 1].s.h); }
      if (t.toot && d < 45 && d > -8 && !truth) { toots++; tootT = 0; squeeze(toots > 1 ? 0.5 : 0.74); if (toots < 4) t.tell(g, ['auntie', 'uncle', 'makcik'][toots % 3] as 'auntie', ['Closer, closer! The bus also want to cut queue!', 'I was here first! I am not moving!', 'You want, you go behind and queue!', 'Horn for what? I got number, you got number?'], who[Math.min(who.length - 1, 5 + toots)].s.h); }
      if (!truth && ((d < 30 && t.stood > 3.4) || t.hurry || (toots > 1 && tootT > 1.7) || (toots && t.stood > 2.2 && tootT > 1.7) || d < -3)) { truth = 0.01; cast.do(first, 'idle', Math.atan2(second.h.x - first.h.x, second.h.z - first.h.z)); t.tell(g, voice(twist.kind), twist.say, first.h); }
      if (truth) { truth += dt; if (truth < 3.6) bubble(g, 'happen', first.h, twist.cry, 60); if (!answered && truth > 1.5) { answered = true; t.tell(g, 'auntie', ['One hour I queue! For a shoe!', 'Never mind. Good queue. Eight out of ten.', 'Then who is selling the toast?', 'I knew it. I only came for the queue.'], second.h); }
        if (truth > 1.1 && !off) { off = 0.01; who.forEach(({ s }, i) => { const h = s.h, wet = W.surface(h.x, h.z, h.y) === 'road'; if (wet) { const a = (h.x - o.x) * Math.sin(o.heading) + (h.z - o.z) * Math.cos(o.heading); aim(a + (g.random() - 0.3) * 5); cast.go(s, pt.x, pt.z, t.hurry ? 3 : 2.3, i % 4 ? 'idle' : 'angry'); } else if (i > 1) { aim((i % 2 ? 1 : -1) * (12 + g.random() * 14)); cast.go(s, pt.x, pt.z, 1.1 + g.random() * 0.4, i % 3 ? 'idle' : 'phone'); } }); }
        if (off) { off += dt; if (off > 3.4) { if (waited > 0.8) g.points(toots ? 25 : 50, toots ? 'Queue dissolved' : 'Waited in line', { x: first.h.x, y: 2.3, z: first.h.z }); for (const { s } of who) if (cast.there(s) && W.surface(s.h.x, s.h.z, s.h.y) !== 'road' && s !== first) { aim((g.random() < 0.5 ? 1 : -1) * (14 + g.random() * 12)); cast.go(s, pt.x, pt.z, 1.1 + g.random() * 0.4, 'idle'); } return true; } } }
      return false;
    } };
  },
};
const voice = (k: PedKind) => (k === 'office_m' ? 'office_m' : 'uncle');

const TOP = 12 / 3.6; // metres per second: what the plate on his back says
export const uncle: Act = {
  id: 'uncle', weight: (t) => (t.g.env.hour > 6.5 && t.g.env.hour < 23 && t.g.env.rain < 0.6 ? 0.9 : 0.1),
  start(t) {
    const { g, road, cast, sound } = t, W = g.world, o = road.find({ min: 40, max: 88, before: 6, after: 20 }); if (!o) return null; g.traffic.clear(o.x, o.z, 9); let car = cast.car('motorbike', o.x, o.z, o.heading); if (!car) return null; car.h.visible = false; if ('pace' in car) (car as { pace: number }).pace = 0.35; // under the scooter runs a motorbike nobody sees: it knows the lanes, the lights and the other cars
    const S = t.models.scooter(), G = cast.add(S.group), man = cast.person('uncle', o.x, o.z, o.heading, 'ride', KING[Math.floor(g.random() * KING.length)]); if (man) man.rides = true; S.brolly.visible = g.env.rain > 0.15;
    let x = o.x, z = o.z, h = o.heading, y = o.y, v = TOP, mode: 'lane' | 'over' | 'kerb' = 'lane', time = 0, kind = 0, wait = 0, thumb = 0, off = 0, after = 0, steer = 0.5, told = false, fright = false, lean = 0, was = h;
    const place = (dt: number) => {
      const f = W.groundY(x + Math.sin(h) * 0.55, z + Math.cos(h) * 0.55, y + 0.3), r = W.groundY(x - Math.sin(h) * 0.5, z - Math.cos(h) * 0.5, y + 0.3), tilt = Math.atan2(f - r, 1.05); y += ((f + r) / 2 - y) * Math.min(1, dt * 14); lean += (clamp(wrap(h - was) / Math.max(dt, 1e-3), -1.5, 1.5) * -0.03 * v - lean) * Math.min(1, dt * 6); was = h; G.position.set(x, y, z); G.rotation.set(-tilt, h, lean, 'YXZ'); thumb -= dt;
      if (man) { const q = man.h, sz = S.seat.z; q.x = x + Math.sin(h) * sz; q.z = z + Math.cos(h) * sz; q.y = y + S.seat.y + tilt * sz; q.heading = h; q.anim = thumb > 0 ? 'thumb' : 'ride'; q.speed = 0; q.umbrella = false; if (thumb > 6) bubble(g, 'happen', q, 'Steady!', 50); } if (Math.hypot(x - g.px, z - g.pz) < 90) sound.tune(x, y + 1.5, z, dt);
    };
    /** Off the lane, up the kerb. sharp: the bus is right behind him. */ const leave = (sharp: boolean) => { if (mode !== 'lane') return; mode = 'over'; steer = sharp ? 1.15 : 0.55; if (sharp) v = 6.2; if (car) { const i = cast.cars.indexOf(car); if (i >= 0) cast.cars.splice(i, 1); g.traffic.clear(car.x, car.z, 0.4); car = null; } };
    const move = (dt: number) => {
      time += dt; cast.block.length = 0; if (mode !== 'lane') after += dt; if (mode === 'lane' && car) { if (car.speed > TOP) car.speed = TOP; x = car.x; z = car.z; h = car.heading; v = car.speed; if (!g.traffic.cars.includes(car)) { car = null; mode = 'over'; } }
      else if (mode === 'over') { // steers left until he is a metre in from the kerb, then straightens up and stops
        const n = W.nearestEdge(x, z, 14, h, y), a = n ? (Math.cos(n.heading - h) > 0 ? n.heading : n.heading + Math.PI) : h, out = W.surface(x, z, y) !== 'road'; if (!out && v < TOP) v = Math.min(TOP, v + dt * 4); h += wrap(a + (off > 0.9 ? 0 : after > 5 ? 0.3 : steer) - h) * Math.min(1, dt * (steer > 1 ? 12 : 4)); if (off > 0.9) v = Math.max(0, v - dt * 3.2); x += Math.sin(h) * v * dt; z += Math.cos(h) * v * dt; if (out) { off += Math.abs(Math.sin(h - a)) * v * dt + dt * 0.12; room(g, x + Math.sin(h) * 0.6, z + Math.cos(h) * 0.6, 1, dt); if (W.pushOut(x, z, y, 0.35, OUT)) { x = OUT.x; z = OUT.z; off = 1; v *= 0.9; } } else cast.block.push(x, z); if (v < 0.05 && off > 0.9) mode = 'kerb'; if (off > 0 && steer > 1) v = Math.min(v, 3.5);
      } road.found.x = x; road.found.z = z; place(dt);
    }; place(1); t.tell(g, 'boss', ['Mobility scooter in the lane. Supposed to be six kilometres per hour. Got flag, got music.', 'Uncle on a scooter ahead. For him every day is National Day.', 'Slow vehicle in front. Very slow. Very happy.']);
    return {
      step(dt) {
        move(dt); const b = g.bus, d = road.to(x, z, h) - 0.8, lat = Math.abs(road.side(x, z)), close = b.speed - v, me = man?.h;
        if (mode === 'lane') {
          if (!told && d < 40) { told = true; g.coach.hint('happen:uncle', 'Follow him kindly for a while, or toot and he moves over.', 'H', 'Horn'); aside(g, 'student_m', ['That speaker costs more than the scooter.', 'My grandfather wants one. With the flag. And the speaker.', 'Now this song is in my head until Friday.'], me); }
          if (lat < 2.1 && d > -2 && (d < 0.9 + Math.max(0, close) * 0.72 || (car && (car.hitX || car.hitZ)))) { fright = true; leave(true); g.law.add(0.3, 'Chased a mobility scooter'); t.tell(g, 'uncle', ['Wah! My flag! My kangkong!', 'Oi! Six is my top speed, you know!', 'Aiyo! I nearly become your number plate!'], me); }
          else if (wait > 0) { wait -= dt; if (wait <= 0) leave(false); }
          else if (t.toot && d < 45 && d > -8) { wait = 0.45; t.tell(g, 'uncle', ['Okay, okay! After you, captain!', 'Sorry ah! I thought this is my parade.', 'Pass, pass! I am enjoying the view.'], me); g.points(15, 'He lets you pass', { x, y: 2.6, z }); }
          else if (d > 0 && d < 34 && lat < 4.5 && (kind += dt) > 8) { wait = 1.1; thumb = 9; g.points(60, 'Royal escort', { x, y: 2.6, z }); t.tell(g, 'uncle', ['Good captain! Twenty years, nobody follow so nicely.', 'You are a gentleman! Go, go, I let you.', 'Like that then correct! Next time I wave to you specially.'], me); }
          if (d < -b.spec.length - 4 && time > 3) { if (d > -40) g.points(10, 'Overtook the king', { x, y: 2.6, z }); return true; } return time > 85;
        }
        if (mode === 'over' && !fright && lat < 1.9 && d > -2 && d < 0.6 + Math.max(0, close) * 0.5) { steer = 1.15; v = Math.max(v, 5); } return (after > 3 && d < -10) || after > 8;
      },
      rest(dt) { move(dt); if (mode === 'lane' && road.to(x, z, h) > 0 && t.toot) leave(false); }, end() { if (car) g.traffic.clear(car.x, car.z, 0.4); },
    };
  },
};
/** Uncles who look the part. */ const KING = [1, 2, 3, 9, 24];
export const street: Act[] = [lizard, queue, uncle];
