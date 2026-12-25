// Party in the bus lane: a gatecrash with push-ups, an uncle on a sofa that fell off a lorry, and a very large duck.
import * as THREE from 'three';
import { clamp, wrap } from '../../core/shared';
import type { Car } from '../api';
import { bubble } from '../foot/util';
import { aside, room, type Act, type Pt, type Soul, type Tools } from './kit';

const pt: Pt = { x: 0, y: 0, z: 0, heading: 0 }, OUT = { x: 0, z: 0, nx: 0, nz: 0, hit: null as never }, V2 = new THREE.Vector2();

/** Hazard lights for cars that stand in the lane. */
function hazards(t: Tools, cars: Car[]) {
  const list = cars.map((c) => ({ c, o: t.cast.add(t.models.lamps()) })); return { off(c: Car) { for (const l of list) if (l.c === c) l.o.visible = false; }, update() { t.g.renderer.getDrawingBufferSize(V2); for (const { c, o } of list) { if (!o.visible) continue; const p = o.geometry.attributes.position as THREE.BufferAttribute, h = c.h, s = Math.sin(c.heading), k = Math.cos(c.heading); for (let i = 0; i < 4; i++) { const lx = (i & 1 ? 1 : -1) * (h.width / 2 - 0.14), lz = (i & 2 ? 1 : -1) * (h.length / 2 - 0.06); p.setXYZ(i, c.x + k * lx + s * lz, h.y + 0.78, c.z - s * lx + k * lz); } p.needsUpdate = true; (o.material as THREE.ShaderMaterial).uniforms.uH.value = V2.y; } } };
}

export const wedding: Act = {
  id: 'wedding', weight(t) { const { hour: h, rain } = t.g.env; return rain > 0.3 || h < 7 || h > 19 ? 0 : h < 13 ? 1.1 : 0.6; },
  start(t) {
    const { g, road, cast, sound, fx } = t, o = road.find({ min: 72, max: 122, lanes: 2, before: 20, after: 20, stops: 18, walk: true }); if (!o) return null; const cars: { c: Car; deco: THREE.Object3D }[] = [], back = o.heading + Math.PI, right = o.heading - Math.PI / 2;
    for (const [i, a] of [12.4, 6.2, 0].entries()) { road.pt(o, a, 0.1, pt); g.traffic.clear(pt.x, pt.z, 6); const c = cast.car('sedan', pt.x, pt.z, pt.heading); if (!c) return null; cast.stop(c); cars.push({ c, deco: cast.add(t.models.ribbons(i === 0)) }); } const lamps = hazards(t, cars.map((q) => q.c));
    const man = (kind: Soul['h']['kind'], a: number, u: number, h: number, anim: Soul['rest']) => { road.pt(o, a, u, pt); return cast.person(kind, pt.x, pt.z, h, anim); };
    const boys = (['office_m', 'student_m', 'office_m', 'nsf'] as const).map((k, i) => man(k, -5 - (i % 2) * 0.35, (i - 1.5) * 0.92 - 0.1, back, 'pushup')), K = o.kerb, girls = [man('office_f', -6.6, K + 1.05, right, 'wave'), man('student_f', -5.3, K + 1.3, right, 'phone'), man('akka', -4, K + 1.1, right, 'idle')], guard = man('student_f', -10.8, 0.95, back, 'wave') /* bars the way, so that the bus stops where the push-ups can be seen over the dashboard */, groom = man('office_m', -2.6, K + 0.8, right - 0.5, 'lift'); for (const s of [...girls, groom]) if (s) s.solid = false;
    const flowers = cast.add(t.models.bouquet()), board = cast.add(t.models.board('20 PUSH-UP|FIRST', 'THEN CAN|SEE BRIDE')); road.pt(o, -8.4, K + 0.75, pt); board.position.set(pt.x, road.y(o, pt.x, pt.z), pt.z); board.rotation.y = back + 0.12; road.pt(o, -4, 0, pt); road.found.x = pt.x; road.found.z = pt.z;
    let time = 0, told = false, over = 0, count = 2.5, reps = 9, joy = false, scold = false, left = 0; const toots: number[] = [];
    t.tell(g, 'boss', ['Wedding cars in your lane. The bridesmaids are not letting anybody pass. Also not you.', 'Gatecrash ahead. Groomsmen doing push-ups on the road. My wedding had only durian.', 'Got a wedding in front. If they offer you wasabi, say no.']);
    /** Everybody off the road. happy: with music. */ const finish = (happy: boolean) => {
      if (over) return; over = 0.01; joy = happy; boys.forEach((s, i) => { road.pt(o, -7.4 + i * 1.9, K + 1.4 + (i % 2) * 0.6, pt); cast.go(s, pt.x, pt.z, t.hurry || !happy ? 3 : 2.5, happy ? 'dance' : 'idle', right); }); girls.forEach((s) => cast.do(s, happy ? 'dance' : 'wave')); road.pt(o, -9.6, K + 1.5, pt); cast.go(guard, pt.x, pt.z, 3, happy ? 'dance' : 'idle', right); };
    const follow = (dt: number) => {
      lamps.update(); for (const { c, deco } of cars) { deco.position.set(c.x, c.h.y, c.z); deco.rotation.set(-c.h.pitch, c.heading, 0, 'YXZ'); } if (groom) { const q = groom.h; flowers.position.set(q.x + Math.sin(q.heading) * 0.36, q.y + (q.anim === 'lift' ? 0.98 : 1.02), q.z + Math.cos(q.heading) * 0.36); }
      if (over) { over += dt; if (left < cars.length && over > 0.7 + left * 0.7) { const c = cars[left++].c; lamps.off(c); cast.drive(c); } } // the bride's car first, the others behind it
    }; follow(0);
    return {
      horn: 1.2, // three toots in rhythm must fit in before anybody loses patience
      step(dt) {
        time += dt; follow(dt); const b = g.bus, d = road.to(o.x, o.z, o.heading) - 11.4; reps = over ? 20 : Math.min(19, reps + (d < 40 ? dt * 0.75 : 0)); if (girls[0] && d < 44 && over < 2.5) bubble(g, 'happen', girls[0].h, over ? (joy ? 'TWENTY!' : 'Okay, twenty!') : `${Math.floor(reps)}${reps < 19 ? '!' : '... 19... 19...'}`, 60);
        if (!told && d < 52) { told = true; g.coach.hint('happen:wedding', 'A wedding gatecrash. Toot three times in rhythm to cheer them on.', 'H H H', 'Horn'); aside(g, 'auntie', ['Wah, wedding! The groom so handsome. Which one is the groom?', 'My time, no push-ups. Only my mother.', 'Three months ago they should have started training.'], girls[2]?.h); }
        if (!over && d < 46 && (count -= dt) < 0) { count = 4.2 + g.random(); t.tell(g, 'office_f', ['Lower, lower! Nose must touch the road!', 'That one not counted! Do again!', 'Faster! The bride is getting old!', 'Your grandmother can do better, and she is watching!', 'Bum down! This is not yoga!'], girls[0]?.h); }
        if (t.toot && !over && d < 48 && d > -20) {
          toots.push(time); const n = toots.length, i1 = toots[n - 1] - toots[n - 2], i2 = toots[n - 2] - toots[n - 3], even = n > 2 && i1 > 0.16 && i1 < 1.4 && i2 > 0.16 && i2 < 1.4 && Math.abs(i1 - i2) < 0.34 * Math.max(i1, i2) + 0.04;
          if (even) { finish(true); count = 9; const p = groom?.h ?? { x: o.x, y: 0, z: o.z }; for (const [x, z] of [[p.x, p.z], [o.x, o.z]]) for (const c of [0xf07fa6, 0xffffff, 0xf2b632, 0xcf1f3c]) fx.bits(x, 2.2, z, 16, c, 4, 0.13); sound.at('cheer', p.x, 1.6, p.z, 1.2); sound.at('cheer', o.x, 1.6, o.z, 0.9, 1.25); sound.at('cymbal', p.x, 1.6, p.z, 0.6); g.points(60, 'Horn for the happy couple', { x: p.x, y: 2.6, z: p.z }); g.money(2.8, 'Ang bao'); t.tell(g, 'office_m', ['Captain! Ang bao for you! Table eight, got seat!', 'Huat ah! You are my best man already!', 'Thank you, captain! That horn is better than our DJ!'], groom?.h); }
          else if (n === 1 && !scold) { scold = true; t.tell(g, 'student_f', ['Captain also want to see! Two more!', 'One horn, one more push-up!', 'Horn must have rhythm lah, captain! Beep, beep, beep!'], girls[1]?.h); } }
        const beat = toots.length % 3 > 0 && time - toots[toots.length - 1] < 1.3; if (!over && ((t.hurry && !beat) || d < -3 || time > 100)) { finish(false); if (d > -4) t.tell(g, 'office_f', ['Okay, okay, discount! The bus is waiting. Come in!', 'Enough! Twenty! I can count, but the bus cannot wait!', 'Time out! Balance push-ups you owe us at the dinner!'], girls[0]?.h); }
        if (joy && over < 5 && Math.random() < dt * 5) fx.bits(o.x + (Math.random() - 0.5) * 6, 2.6, o.z + (Math.random() - 0.5) * 8, 4, [0xf07fa6, 0xffffff, 0xf2b632][Math.floor(Math.random() * 3)], 2, 0.12);
        if (over > 3.6) { if (!joy && d > -4) g.points(20, 'Gatecrash passed', { x: b.x, y: 3, z: b.z }); return true; } return false;
      },
      rest(dt) { if (!over) finish(false); follow(dt); },
    };
  },
};

/** Uncles who carry a newspaper. */ const READERS = [6, 7, 8, 11, 12, 14];
export const sofa: Act = {
  id: 'sofa', weight: (t) => (t.g.env.rain > 0.3 || t.g.env.hour < 7 || t.g.env.hour > 21.5 ? 0 : 0.9),
  start(t) {
    const { g, road, cast, sound } = t, W = g.world, o = road.find({ min: 68, max: 118, before: 14, after: 18, walk: true }); if (!o) return null; road.pt(o, 9.2, 0, pt); g.traffic.clear(pt.x, pt.z, 9); g.traffic.clear(o.x, o.z, 5); const lorry = cast.car('lorry', pt.x, pt.z, pt.heading); if (!lorry) return null; cast.stop(lorry); const lamps = hazards(t, [lorry]);
    const cs = Math.cos(o.heading), sn = Math.sin(o.heading), back = o.heading + Math.PI, left = o.heading + Math.PI / 2, S = cast.add(t.models.sofa()), pos = (a: number, u: number) => road.pt(o, a, u, pt), at = () => { const dx = x - o.x, dz = z - o.z; return { u: dx * cs - dz * sn, a: dx * sn + dz * cs }; };
    let home = o.kerb + 1.25; for (let u = home + 0.3; u < o.kerb + 2; u += 0.15) { pos(0, u); if (W.pushOut(pt.x, pt.z, o.y, 0.95, OUT) || W.surface(pt.x, pt.z, o.y) === 'road') break; home = u; }
    pos(0, -0.15); let x = pt.x, z = pt.z, y = o.y, lift = 0, mode: 'sit' | 'come' | 'carry' | 'down' = 'sit', time = 0, inMode = 0, peek = 0, told = false, tooted = false, shove = 0, side = 1, away = 0, yell = false, waited = 0, sway = 0;
    const man = cast.person('uncle', x, z, back, 'sit', READERS[Math.floor(g.random() * READERS.length)]); if (man) { man.rides = true; man.h.umbrella = false; }
    const crew = [1, -1].map((q) => { pos(q > 0 ? -5.6 : -0.2, q > 0 ? 1.05 : -1.95); return cast.person('worker', pt.x, pt.z, q > 0 ? back : o.heading + 2, q > 0 ? 'wave' : 'phone', q > 0 ? 2 : 5); }); // one waves the traffic down, a little before the sofa
    /** The two men at the ends of the sofa, hands under the arms of it. */ const grip = (sp: number) => crew.forEach((s, i) => { if (!s) return; const q = i ? -1 : 1, h = s.h; s.rides = true; h.x = x + cs * q * 1.45; h.z = z - sn * q * 1.45; h.y = road.y(o, h.x, h.z); h.heading = left + (i ? 0 : Math.PI); h.anim = 'lift'; h.speed = sp; h.umbrella = false; }), let_go = () => crew.forEach((s) => { if (s) { s.rides = false; s.gx = s.gz = NaN; s.rest = 'idle'; s.h.anim = 'idle'; s.h.speed = 0; } });
    const put = () => { S.position.set(x, y + lift, z); S.rotation.set(0, back, sway, 'YXZ'); if (man) { const q = man.h; q.x = x - cs * 0.55 + sn * 0.05; q.z = z + sn * 0.55 + cs * 0.05; q.y = y + lift; q.heading = back; q.anim = peek > 0 ? 'peek' : 'sit'; q.speed = 0; } };
    t.tell(g, 'boss', ['Sofa on the road. Fell off a lorry. Somebody is sitting on it already.', 'Got one sofa in your lane. Three-seater. Uncle inside says very comfortable.', 'Lorry dropped a sofa. In Singapore, five minutes, already got people sit.']);
    const move = (dt: number) => {
      const b = g.bus, v = Math.abs(b.speed), gap = road.gap(x, z); inMode += dt; peek -= dt; lamps.update(); let p = at(); const on = p.u < o.kerb + 0.6;
      if (!shove && road.threat(x, z, 1)) { shove = 0.01; side = road.side(x, z) > -0.5 ? 1 : -1; peek = 3; lift = 0; let_go(); sound.at('scrape', x, 0.4, z, 1.2); g.law.add(0.3, 'Chased a sofa'); t.tell(g, 'uncle', ['Page five! I haven\'t finish page five!', 'Wah! This sofa got turbo!', 'Express seat! Nobody told me it is an express seat!'], man?.h); }
      if (shove) { shove += dt; const V = Math.max(5, v * 0.9); x += Math.cos(b.heading) * side * V * dt; z -= Math.sin(b.heading) * side * V * dt; if (W.pushOut(x, z, y, 0.9, OUT)) { x = OUT.x; z = OUT.z; } sway = Math.sin(time * 30) * 0.03; if (gap > 1.7 && shove > 0.3) { shove = 0; sway = 0; p = at(); mode = p.u > o.kerb + 0.5 ? 'down' : 'sit'; inMode = 0; } }
      else if (gap < 1 && v > 0.03 && on) { x += Math.sin(b.heading) * b.speed * dt; z += Math.cos(b.heading) * b.speed * dt; if (peek < 0.3) peek = 1; if (mode === 'carry') grip(0.4); } // a careful bus simply pushes it
      else if (mode === 'come') { crew.forEach((s, i) => { const q = i ? -1 : 1; if (s && s.gx !== s.gx) cast.go(s, x + cs * q * 1.45, z - sn * q * 1.45, 3.1, 'idle', left + (i ? 0 : Math.PI)); }); if (inMode > 0.3 && (crew.every((s) => !s || Math.hypot(s.h.x - x, s.h.z - z) < 1.6) || inMode > 2.6)) { mode = 'carry'; inMode = 0; } }
      else if (mode === 'carry') {
        lift = Math.min(0.32, lift + dt * 0.75); const go = lift > 0.24 ? (t.hurry ? 2.1 : 1.25) : 0, st = Math.min(Math.max(0, home - p.u), go * dt); x += cs * st; z -= sn * st; sway = Math.sin(time * 6.5) * 0.035 * (go ? 1 : 0); grip(go); if (home - p.u < 0.03) { mode = 'down'; inMode = 0; sound.at('scrape', x, 0.3, z, 0.6); }
      } else if (mode === 'down' && lift > 0) { lift = Math.max(0, lift - dt * 0.8); sway = 0; if (lift) grip(0); else let_go(); }
      time += dt; y += (road.y(o, x, z) - y) * Math.min(1, dt * 9); put(); if (!on || mode === 'carry') for (const k of [-0.7, 0.7]) room(g, x + cs * k, z - sn * k, 0.8, dt); if (man && peek > 0.2 && mode === 'sit' && tooted) bubble(g, 'happen', man.h, 'Shh!', 45); cast.block.length = 0; if (on && !shove) for (const k of [-0.8, 0, 0.8]) cast.block.push(x + cs * k, z - sn * k);
      // the lorry leaves as soon as the lane behind it is free again, and forgets two people
      if (away > 0) { away += dt; if (away > 0.9 && lorry.parked) { lamps.off(lorry); cast.drive(lorry); } if (away > 2.6 && !yell && mode === 'down' && !lift) { yell = true; crew.forEach((s, i) => { pos(10 + i * 2.5, o.kerb + 1 + i * 0.7); cast.go(s, pt.x, pt.z, 3.1, 'angry', o.heading); }); if (Math.hypot(x - g.px, z - g.pz) < 60) t.tell(g, 'anneh', ['Boss! Boss! You forgot us!', 'Oi! Wait! The sofa is here! We also here!', 'He go already. Third time this week.'], crew[0]?.h); } }
    }; put();
    return {
      step(dt) {
        const b = g.bus, d = road.to(x, z, o.heading) - 0.6; if (d < 32 && d > 0 && Math.abs(b.speed) < 2.2) waited += dt;
        if (!told && d < 50) { told = true; g.coach.hint('happen:sofa', 'Somebody is reading on a sofa in your lane. A toot may help.', 'H', 'Horn'); aside(g, 'office_f', ['Is that... a living room?', 'He looks so comfortable. I am jealous.', 'Free sofa! Captain, can put on the bus or not?'], crew[0]?.h); }
        if (t.toot && d < 45 && d > -8 && mode !== 'down') { peek = 1.9; if (!tooted) { tooted = true; t.tell(g, 'uncle', ['Shh! I am reading.', 'What? You want to sit also? Got three seats.', 'Bus late again, the paper says. Correct.'], man?.h); } }
        if (mode === 'sit' && !shove && ((tooted && peek < 1.2) || (d < 30 && t.stood > 2) || t.hurry || d < -7)) { mode = 'come'; inMode = 0; if (!tooted) peek = 1.4; }
        move(dt); if (mode === 'carry' && !away) { away = 0.01; t.tell(g, 'uncle', ['Slowly, slowly! My kopi!', 'Left a bit. I want the shade.', 'Best taxi I ever take.'], man?.h); }
        if (mode === 'down' && !lift && !away) away = 0.01; if (mode !== 'down' || lift || inMode < 1.4) return false;
        if (d > -14) g.points(tooted || !waited ? 25 : 50, tooted || !waited ? 'Sofa delivered' : 'Let him finish the page', { x, y: 2, z }); return true;
      },
      rest: move,
    };
  },
};

/** Out of a box on wheels: where must the middle of a ball of radius r go so that it only touches? null = it does not touch. */
function clearOf(x: number, z: number, r: number, bx: number, bz: number, h: number, hw: number, front: number, rear: number) {
  const s = Math.sin(h), c = Math.cos(h), dx = x - bx, dz = z - bz, lx = dx * c - dz * s, lz = dx * s + dz * c, qx = clamp(lx, -hw, hw), qz = clamp(lz, rear, front); let nx = lx - qx, nz = lz - qz, l = Math.hypot(nx, nz); if (l >= r) return null;
  let ex = qx, ez = qz; if (l < 1e-3) { if (lz > front - 2.2) { nx = 0; nz = 1; ez = front; } else if (lz < rear + 1) { nx = 0; nz = -1; ez = rear; } else { nx = Math.sign(lx) || 1; nz = 0; ex = nx * hw; } l = 1; } nx /= l; nz /= l; ex += nx * r; ez += nz * r; return { x: bx + ex * c + ez * s, z: bz - ex * s + ez * c, nx: nx * c + nz * s, nz: -nx * s + nz * c };
}
const R = 1.32; // half the duck's width
export const duck: Act = {
  id: 'duck', weight: (t) => (t.g.env.rain > 0.5 ? 0 : t.road.water(t.g.px, t.g.pz, 380) ? 1.1 : 0),
  start(t) {
    const { g, road, cast, sound } = t, W = g.world, o = road.find({ min: 62, max: 112, before: 28, after: 12, walk: true }); if (!o) return null; road.pt(o, 4, -0.2, pt); g.traffic.clear(pt.x, pt.z, 9); const D = t.models.duck(), G = cast.add(D.group), sn = Math.sin(o.heading), cs = Math.cos(o.heading);
    let x = pt.x, z = pt.z, y = o.y, up = 0, vx = -sn * 1.5, vz = -cs * 1.5, vy = 0, h = o.heading + Math.PI, sq = 0, sv = 0, mode: 'free' | 'caught' | 'home' = 'free', time = 0, inMode = 0, touched = 0, quack = 0, told = false, called = 0, loose = 0, tx = 0, tz = 0, waited = 0, over = false, say = 0; road.pt(o, 11, 0.4, pt); const boss = cast.person('office_m', pt.x, pt.z, o.heading + Math.PI, 'run', 7); if (boss) boss.h.umbrella = false;
    const honk = (gain: number, pitch = 1) => { if (quack > 0) return; quack = 0.28; if (gain > 1) say = 0.9; sound.at('rubber', x, 1.6, z, gain, pitch); };
    t.tell(g, 'boss', ['The big yellow duck has escaped from the bay. No, not a joke.', 'Duck on the road. Three and a half metres. Inflatable. Don\'t panic.', 'Event company called. They lost one duck. You cannot miss it.']);
    const move = (dt: number) => {
      time += dt; inMode += dt; quack -= dt; const b = g.bus, B = b.spec, front = B.wheelbase / 2 + B.frontOverhang, rear = -B.wheelbase / 2 - B.rearOverhang, a = (x - o.x) * sn + (z - o.z) * cs, m = road.pt(o, a, 0, pt), u = (x - m.x) * Math.cos(m.heading) - (z - m.z) * Math.sin(m.heading), fs = Math.sin(m.heading), fc = Math.cos(m.heading); let hop = 1.75;
      if (mode === 'free') { // the wind takes it down the lane towards the bus; after a knock it only drifts
        loose -= dt; const go = loose > 0 || time > 50 || a < -24 ? 0 : 2.7, side = clamp(-0.1 - u, -1.2, 1.2) * 0.7; const k = Math.min(1, dt * (loose > 0 ? 1.1 : 1.6)); vx += (-fs * go + fc * side - vx) * k; vz += (-fc * go - fs * side - vz) * k; x += vx * dt; z += vz * dt; if (loose > 0) hop = 1.1;
        if (u > o.kerb + 1.6 || u < -o.far + 0.9) { const q = u > 0 ? -1 : 1; vx += fc * q * dt * 9; vz -= fs * q * dt * 9; } if (W.pushOut(x, z, 0.5, R * 0.9, OUT)) { x = OUT.x; z = OUT.z; const n = vx * OUT.nx + vz * OUT.nz; if (n < 0) { vx -= 1.7 * n * OUT.nx; vz -= 1.7 * n * OUT.nz; honk(0.6, 1.1); } }
      } else if (mode === 'caught') { const dx = tx - x, dz = tz - z, l = Math.hypot(dx, dz), sp = Math.min(l * 2.5, t.hurry || touched ? 2.9 : 2.3); vx += ((dx / (l || 1)) * sp - vx) * Math.min(1, dt * 5); vz += ((dz / (l || 1)) * sp - vz) * Math.min(1, dt * 5); x += vx * dt; z += vz * dt; hop = 0.9; if (l < 0.2 || inMode > 6) { mode = 'home'; inMode = 0; } } else hop = 0;
      // it never weighs anything on the bus: whatever is in the way pushes the duck, never the other way round
      const hit = b.y < 2 && clearOf(x, z, R, b.x, b.z, b.heading, B.width / 2, front, rear); if (hit) { x = hit.x; z = hit.z; const bv = b.speed * (Math.sin(b.heading) * hit.nx + Math.cos(b.heading) * hit.nz), rel = bv - (vx * hit.nx + vz * hit.nz); if (rel > 0 && mode !== 'home') { vx += hit.nx * (rel * 1.45 + 1.4); vz += hit.nz * (rel * 1.45 + 1.4); if (touched > 3 && mode === 'free') { vx += Math.cos(b.heading) * 1.6; vz -= Math.sin(b.heading) * 1.6; } vy = Math.max(vy, 1.7 + Math.min(3.2, rel * 0.4)); sv -= 3.4; if (quack <= 0) touched++; honk(1.4, 1.05 - Math.min(0.25, rel * 0.03)); loose = 3; } }
      for (const c of g.traffic.cars) { if (Math.abs(c.h.y - y) > 3 || Math.abs(c.x - x) + Math.abs(c.z - z) > 9) continue; const k = clearOf(x, z, R * 0.9, c.x, c.z, c.heading, c.h.width / 2, c.h.length / 2, -c.h.length / 2); if (!k || mode === 'home') continue; x = k.x; z = k.z; const n = vx * k.nx + vz * k.nz; if (n < 0.5) { vx += k.nx * (0.8 - n * 1.4); vz += k.nz * (0.8 - n * 1.4); honk(0.7, 1.15); } }
      y += (road.y(o, x, z) - y) * Math.min(1, dt * 8); vy -= 5.2 * dt; up += vy * dt; if (up <= 0) { up = 0; if (vy < -0.7) { sv += vy * 1.25; if (mode === 'free' && Math.hypot(x - g.px, z - g.pz) < 45) sound.at('drum', x, 0.4, z, 0.22, 0.75); } vy = hop * (0.9 + 0.2 * Math.random()); if (!hop) vy = 0; }
      sv += (-sq * 130 - sv * 7) * dt; sq = clamp(sq + sv * dt, -0.22, 0.2); const wob = mode === 'home' ? 0 : 1, face = mode === 'free' ? Math.atan2(b.x - x, b.z - z) : boss ? Math.atan2(boss.h.x - x, boss.h.z - z) : h; h += wrap(face + Math.sin(time * 1.7) * 0.32 * wob - h) * Math.min(1, dt * 1.8); G.position.set(x, y + up, z); G.rotation.y = h; D.body.scale.set(1 - sq * 0.45, 1 + sq, 1 - sq * 0.45); D.body.rotation.set(Math.sin(time * 2.3) * 0.07 * wob, 0, Math.sin(time * 3.1) * 0.1 * wob + (mode === 'home' ? 0.012 * Math.sin(time * 1.3) : 0), 'YXZ');
      if (say > 0 && (say -= dt) > 0) bubble(g, 'happen', { x, y: y + up, z, height: 3.5, scale: 1 } as Soul['h'], 'Squeak!', 60);
      if (u > o.kerb - 0.8) room(g, x, z, R + 0.35, dt); cast.block.length = 0; if (u < o.kerb + 1.1 && mode !== 'home') cast.block.push(x, z, x + cs * 0.9, z - sn * 0.9, x - cs * 0.9, z + sn * 0.9); road.found.x = x; road.found.z = z;
      if (!boss) { if (mode === 'free' && (loose > 0 || time > 50)) grab(); return; } const p = boss.h, bx = p.x - x, bz = p.z - z, l = Math.hypot(bx, bz) || 1; if (boss.fled >= 0) return;
      if (mode === 'free') { const k = l > 0.1 ? 1.9 / l : 1, rush = t.hurry || touched > 0 || time > 40; if (l > 2.3) cast.go(boss, x + bx * k, z + bz * k, rush ? 4.8 : 2.55, 'idle'); if (l < 2.5 && up < 0.8 && Math.hypot(vx, vz) < 4.5 && (time > 4 || touched)) grab(); }
      else if (mode === 'caught') { // holds the rope and walks in front
        boss.rides = true; const dx = tx - x, dz = tz - z, q = Math.hypot(dx, dz) || 1, wx = x + (dx / q) * 2.05, wz = z + (dz / q) * 2.05, ex = wx - p.x, ez = wz - p.z, e = Math.hypot(ex, ez), st = Math.min(e, 4.4 * dt); if (q > 0.5 && e > 0.01) { p.x += (ex / e) * st; p.z += (ez / e) * st; p.heading += wrap(Math.atan2(ex, ez) - p.heading) * Math.min(1, dt * 7); } p.y = road.y(o, p.x, p.z); p.anim = q > 0.5 ? 'walk' : 'idle'; p.speed = q > 0.5 ? 2 : 0;
      } else if (boss.rides) { boss.rides = false; road.pt(o, (x - o.x) * sn + (z - o.z) * cs - 1.9, o.kerb + 1, pt); cast.go(boss, pt.x, pt.z, 1.3, touched ? 'wave' : 'idle', o.heading + Math.PI); }
    };
    /** Got it. Off to a wide enough place on the pavement. */ const grab = () => { mode = 'caught'; inMode = 0; const a = (x - o.x) * sn + (z - o.z) * cs; let k = 0; for (const c of [0.5, 2.5, -1.5, 4.5, -3.5, 6.5]) { road.pt(o, a + c, o.kerb + 1.75, pt); if (!W.pushOut(pt.x, pt.z, o.y, 1, OUT)) { k = c; break; } } road.pt(o, a + k, o.kerb + 1.75, pt); tx = pt.x; tz = pt.z; honk(0.8, 0.85); };
    return {
      step(dt) {
        move(dt); const b = g.bus, d = road.to(x, z, o.heading) - R, v = Math.abs(b.speed); if (d < 30 && d > 0 && v < 2.2) waited += dt;
        if (!told && d < 55) { told = true; g.coach.hint('happen:duck', 'A runaway duck. Bump it softly back to its owner.'); aside(g, 'student_f', ['Is that duck bigger than our bus?', 'First time in my life I give way to a duck.', 'Quick, take photo before it goes flat!'], boss?.h); }
        if (!called && d < 40 && boss) { called = 1; t.tell(g, 'office_m', ['Stop it! Stop the duck! My deposit!', 'Catch it! It is only rented!', 'Somebody grab the rope! Not you, captain!'], boss.h); }
        if (t.toot && mode === 'free' && d < 45 && d > -6) { quack = 0; honk(1.3, 1.2); vy = 2.6; const l = Math.hypot(x - b.x, z - b.z) || 1; vx += ((x - b.x) / l) * 3; vz += ((z - b.z) / l) * 3; loose = 1.6; if (called < 2) { called = 2; t.tell(g, 'office_m', ['It can hear you! It thinks you are its mother!', 'Don\'t horn at it! It is very shy!', 'Horn again! It is coming back to me!'], boss?.h); } }
        if (mode === 'caught' && !over && inMode > 0.6) { over = true; const p = { x, y: 3.6, z }; if (touched) g.points(60, 'Duck returned to sender', p); else if (waited > 0.8) g.points(35, 'Gave way to a duck', p); t.tell(g, 'office_m', ['Thank you, captain! Next year I do indoor event.', 'Got it! Nobody tell my boss!', 'I treat you duck rice! ...Chicken rice. Sorry, sorry.'], boss?.h); }
        return (over && (mode === 'home' || d < -12)) || d < -24;
      },
      rest: move,
    };
  },
};
export const fun: Act[] = [wedding, sofa, duck];
