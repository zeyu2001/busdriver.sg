// The big ones: a lion dance troupe on its lorry, and National Day over Marina Bay, by day with a flag and by night with fireworks.
import * as THREE from 'three';
import { clamp, wrap } from '../../core/shared';
import type { Shell } from './fx';
import type { Act, Pt, Soul, Tools } from './kit';

const pt: Pt = { x: 0, y: 0, z: 0, heading: 0 }, V = new THREE.Vector3(), BAY = { x: 560, z: 820 };

export const lion: Act = {
  id: 'lion', weight: (t) => (t.g.env.hour > 8.5 && t.g.env.hour < 21.5 && t.g.env.rain < 0.3 ? 0.9 : 0),
  start(t) {
    const { g, road, cast, sound, fx } = t, o = road.find({ min: 34, max: 85, before: 6, after: 10 }); if (!o) return null; g.traffic.clear(o.x, o.z, 9); const car = cast.car('lorry', o.x, o.z, o.heading); if (!car) return null; const L = t.models.lorry(), G0 = cast.add(L.group); car.h.visible = false; if ('pace' in car) (car as { pace: number }).pace = 0.5;
    const crew: (Soul | null)[] = L.spots.map(([,,, h], i) => { const s = cast.person((['uncle', 'student_m', 'nsf', 'student_m', 'student_f'] as const)[i], car.x, car.z, car.heading + h, 'dance', undefined, 1.09); if (s) { s.solid = false; if (i > 2) s.h.scale *= 0.8; } return s; });
    let time = 0, follow = 0, bow = 0, bowed = false, front = true, told = false, given = false, roll = 0, sway = 0, was = car.heading; const place = () => { const h = car.h, s = Math.sin(car.heading), c = Math.cos(car.heading), y = h.y; G0.position.set(car.x, y, car.z); G0.rotation.set(-h.pitch, car.heading, sway, 'YXZ'); L.spots.forEach(([x, py, z, a], i) => { const q = crew[i]?.h; if (!q) return; q.x = car.x + c * x + s * z; q.z = car.z - s * x + c * z; q.y = y + py + (i === 3 ? Math.max(0, L.head.position.y - 2.6) * 0.8 : 0); q.heading = car.heading + a; q.umbrella = false; }); };
    const dance = (dt: number) => {
      const b = g.bus, d = Math.hypot(b.x - car.x, b.z - car.z), T = time * 7.25; if (Math.abs(car.speed) > 7.5) car.speed = 7.5; roll += car.speed * dt; for (const w of L.wheels) w.rotation.x = roll / 0.42; sway += (clamp(wrap(car.heading - was) / Math.max(dt, 1e-3), -0.5, 0.5) * car.speed * 0.008 - sway) * Math.min(1, dt * 3); was = car.heading; bow = Math.max(0, bow - dt);
      const back = Math.atan2(b.x - car.x, b.z - car.z) - car.heading, look = bow > 0 ? wrap(back) : 0.7 * Math.sin(T * 0.25), hop = Math.max(0, Math.sin(T * 0.5)) * (Math.sin(T * 0.0625) > 0.3 ? 0.34 : 0.1); L.head.rotation.y += wrap(look - L.head.rotation.y) * Math.min(1, dt * 7); L.head.rotation.x = bow > 0 ? 0.75 * Math.sin(Math.min(1, (3 - bow) * 2) * Math.PI * 0.5) * (bow > 0.5 ? 1 : bow * 2) : 0.2 * Math.sin(T * 0.5) + 0.1; L.head.rotation.z = 0.2 * Math.sin(T * 0.25 + 1); L.head.position.y = 2.55 + hop - (bow > 0 ? 0.15 : 0); L.cloth.rotation.x = -hop * 0.35; L.cloth.position.y = 2.05 + hop * 0.5; L.cloth.rotation.z = 0.08 * Math.sin(T * 0.5); L.tail.rotation.y = 0.8 * Math.sin(T); place(); if (d < 95) sound.drums(car.x, car.h.y + 2, car.z, dt);
    }; place(); t.tell(g, 'boss', ['Lion dance lorry in front. Very slow, but free show.', 'Lion on a lorry ahead. Don\'t overtake luck.', 'Lion dance in front. My ears can hear it from the control room.']);
    return {
      step(dt) {
        time += dt; dance(dt); const b = g.bus, d = road.to(car.x, car.z, car.heading), far = Math.hypot(b.x - car.x, b.z - car.z); if (!told && d < 42) { told = true; g.coach.hint('happen:lion', 'Follow the lion, or overtake on the right. Try the horn.', 'H', 'Horn'); }
        if (t.toot && far < 45 && bow <= 0) { bow = 3; for (let i = 0; i < 4; i++) sound.at('cymbal', car.x, 2, car.z, 0.6); fx.bits(car.x, car.h.y + 3, car.z, 26, 0xd3241c, 3.5, 0.13); fx.bits(car.x, car.h.y + 3, car.z, 22, 0xf2b632, 3.5, 0.13); if (!bowed) { bowed = true; g.points(20, 'The lion bows to you', { x: car.x, y: 4, z: car.z }); t.tell(g, 'uncle', ['Huat ah! See, lion also give you face.', 'Lion nod at you! Today buy 4D, bus number.', 'Huat ah! Tonight supper, my treat. Maybe.']); } }
        if (d > 0 && d < 38 && b.speed > 1) follow += dt; if (follow > 13 && !given) { given = true; g.points(40, 'Front row seat', { x: car.x, y: 4, z: car.z }); t.tell(g, 'student_f', ['Wah, best bus ride. Got live music.', 'My ears! But nice, but my ears!', 'Eh, somebody record! I want for my ringtone.']); }
        if (front && d < -b.spec.length - 5 && far < 40) { front = false; g.points(30, 'Overtook the lion', { x: car.x, y: 4, z: car.z }); return true; } return far > 110 || time > 80 || car.hitX !== 0 || car.hitZ !== 0;
      },
      rest(dt) { time += dt; dance(dt); }, end() { car.h.visible = true; if ('pace' in car) (car as { pace: number }).pace = 0.9; },
    };
  },
};

interface Sky { x: number; y: number; z: number; d: number }
const LOOK: [number, number][] = [0, -0.16, 0.16, -0.32, 0.32].flatMap((side) => [0.27, 0.36, 0.45].map((up): [number, number] => [side, up])); let sky: Sky | null = null, skyAt = -9, turn = 0;
/** A piece of sky over the bay that can be seen from here and from a bit further on, over the trees and between the houses. Two directions at a time, as looking is not free; what was found holds for a second. For a test elsewhere, the sky ahead of the bus. */
function stage(t: Tools): Sky | null {
  const g = t.g; if (sky && Math.abs(g.time - skyAt) < 1) return sky; sky = null; const h = g.bus.heading, sn = Math.sin(h), cs = Math.cos(h), d = Math.hypot(BAY.x - g.px, BAY.z - g.pz), a = Math.atan2(BAY.x - g.px, BAY.z - g.pz);
  if (d > 260 && d < 1000 && Math.abs(wrap(a - h)) < 0.85) for (let n = t.forced ? LOOK.length : 2; n > 0; n--) { const [side, up] = LOOK[turn++ % LOOK.length], x = g.px + Math.sin(a + side) * d, z = g.pz + Math.cos(a + side) * d, y = Math.max(110, up * d); if (t.road.sees(g.px + sn * 2, 5.5, g.pz + cs * 2, x, y, z) && t.road.sees(g.px + sn * 34, 5.5, g.pz + cs * 34, x, y, z)) { skyAt = g.time; return (sky = { x, y, z, d }); } }
  return t.forced ? { x: g.px + sn * 620, y: 175, z: g.pz + cs * 620, d: 620 } : null;
}
/** While the bus stands, the chase camera tips up softly towards the sky, with the road still in the picture; it is back the moment the bus moves. */
function lookUp(t: Tools) { const g = t.g; let k = 0; return (dt: number, x: number, y: number, z: number) => {
  const b = g.bus, on = Math.abs(b.speed) < 0.4 && t.stood > 0.7 && g.view === 'chase' && b.doorF < 0.05; k += ((on ? 1 : 0) - k) * Math.min(1, dt * (on ? 1.6 : 7)); if (k < 0.02 || g.view !== 'chase') return;
  const c = g.camera.position, l = Math.hypot(x - c.x, z - c.z) || 1, ax = b.x + Math.sin(b.heading) * 3.4, ay = b.y + 2.4, az = b.z + Math.cos(b.heading) * 3.4, u = (k * k * (3 - 2 * k)) / 0.6; // the camera mixes in six tenths of what it is given
  g.glance(ax + (c.x + ((x - c.x) / l) * 40 - ax) * u, ay + (c.y + ((y - c.y) / l) * 40 * 0.4 - ay) * u, az + (c.z + ((z - c.z) / l) * 40 - az) * u, 0.7); }; }
/** A postcard: press P, or simply stand and look for two seconds while there is something to see. Once. */
function postcard(t: Tools, name: string) { const g = t.g; let done = false, look = 0, ask = 0, free = false; return (dt: number, x: number, y: number, z: number) => { if (done) return; V.set(x, y, z).project(g.camera); const inView = V.z < 1 && Math.abs(V.x) < 0.9 && Math.abs(V.y) < 0.9; if (inView && (ask -= dt) < 0) { ask = 0.4; const c = g.camera.position; free = t.road.sees(c.x, c.y, c.z, x, y, z); } if (!inView || !free) return; if (Math.abs(g.bus.speed) < 0.4 && g.view !== 'walk') look += dt; if (!(g.input.pressed('photo') || look > 2)) return; done = true; g.audio?.play('points'); g.points(50, 'Postcard'); if (g.finds.roll) g.finds.roll.shoot(name, 'One for Auntie Mei\'s wall', { x, y: y - 20, z, size: 40 }); else g.hud.flash('photo'); }; }

export const flypast: Act = {
  id: 'flypast', scenic: true, weight: (t) => (t.g.env.hour > 9 && t.g.env.hour < 19 && t.g.env.rain < 0.1 && stage(t) ? 0.7 : 0),
  start(t) {
    const { g, cast, sound, fx } = t, S = stage(t); if (!S) return null; const C = t.models.chopper(), group = cast.add(C.group), BIG = 1.8, a = Math.atan2(S.x - g.px, S.z - g.pz), side = g.random() < 0.5 ? 1 : -1, h = a + (side * Math.PI) / 2, near = Math.min(S.d, 520), up = lookUp(t), cx = g.px + Math.sin(a) * near, cz = g.pz + Math.cos(a) * near, alt = clamp((S.y / S.d) * near, 70, 170), jets = [0, 1, 2, 3, 4].map(() => { const j = cast.add(t.models.jet()); j.visible = false; j.scale.setScalar(BIG); return j; }), snap = postcard(t, 'the flag over the bay'); let u = -330, time = 0, thud = 0, told = false, jet = -1, trail = 0;
    t.tell(g, 'boss', ['National Day rehearsal over the bay. Stop somewhere safe if you want to look.', 'Helicopters with the flag over the bay. Look up, but not while driving.', 'Rehearsal again. Every Saturday my windows shake. Go and look.']); g.coach.hint('happen:flypast', 'Stop and look up for a postcard.', 'P', 'Stop');
    group.scale.setScalar(BIG); // larger than life: from the driver's seat it is half a kilometre away
    const move = (dt: number) => {
      time += dt; u += 21 * dt; group.position.set(cx + Math.sin(h) * u, alt + 2 * Math.sin(time * 0.4), cz + Math.cos(h) * u); group.rotation.set(0.07, h, 0.03 * Math.sin(time * 0.7), 'YXZ'); C.rotor.rotation.y += 23 * dt; group.visible = u < 420; if ((thud -= dt) < 0 && group.visible) { thud = 0.095; sound.at('rotor', group.position.x, alt, group.position.z, 0.8); }
      if (jet < 0 && u > -40) { jet = 0; sound.at('jet', cx, alt, cz, 1.6); }
      if (jet >= 0 && jet < 9) { jet += dt; const w = -900 + jet * 215, blow = (trail -= dt) < 0; if (blow) trail = 0.035; jets.forEach((j, i) => { const k = i - 2, back = Math.abs(k) * 20, x = cx + Math.sin(h + 0.25) * (w - back) - Math.cos(h + 0.25) * k * 21, z = cz + Math.cos(h + 0.25) * (w - back) + Math.sin(h + 0.25) * k * 21, y = alt + 55; j.visible = Math.abs(w) < 890; j.position.set(x, y, z); j.rotation.y = h + 0.25; if (blow && j.visible && Math.abs(w) < 520) fx.soft.add(x - Math.sin(h) * 7, y, z - Math.cos(h) * 7, 0.6, -0.3, 0, 5, 3, 1.6, 0, 0.1, i % 2 ? 0.95 : 0.93, i % 2 ? 0.95 : 0.16, i % 2 ? 0.95 : 0.14, 0.75); }); }
    };
    return { step(dt) { move(dt); snap(dt, group.position.x, alt - 10, group.position.z); if (!told && u > -190) { told = true; t.tell(g, 'auntie', ['Wah, the flag! So big! Every year I also cry.', 'See, see! I got goosebumps. Look at my arm!', 'I sew flags last time, you know. Not so big.']); } if (Math.abs(u) < 260) up(dt, group.position.x, alt, group.position.z); return u > 420 && jet > 8.5; } };
  },
};

const KINDS: Shell[] = ['ball', 'willow', 'ring', 'palm', 'crackle', 'ball'], COL = [0xff3b30, 0xffffff, 0xffc53a, 0x46d8ff, 0xb46bff, 0x63ff8a, 0xff6fb1];
export const fireworks: Act = {
  id: 'fireworks', scenic: true, weight: (t) => (t.g.env.night > 0.75 && t.g.env.rain < 0.1 && stage(t) ? 1.1 : 0),
  start(t) {
    const { g, sound, fx } = t, S = stage(t); if (!S) return null; const list: { x: number; y: number; z: number; at: number; k: Shell; c: number; s: number }[] = [], snap = postcard(t, 'fireworks over the bay'), up = lookUp(t), R = () => g.random(), LEN = 46; let time = 0, next = 0.5, told = false, lit = 0, lx = 0, ly = 0, lz = 0; const size = clamp(S.d / 640, 0.6, 1.3);
    t.tell(g, 'boss', ['Fireworks at the bay tonight. You can look. The bus cannot, so stop first.', 'Fireworks starting. If you must look, park first.', 'Bay got fireworks. That bang is not your engine, don\'t worry.']); g.coach.hint('happen:fireworks', 'Stop and look up for a postcard.', 'P', 'Stop');
    const fire = (s: number, k: Shell, c: number) => { const x = S.x + (R() - 0.5) * 230 * size, z = S.z + (R() - 0.5) * 230 * size, y = S.y + (R() - 0.35) * 90 * size, up = 1.25; for (let i = 0; i < 9; i++) fx.glow.add(x, 4 + (y - 4) * (1 - (1 - i / 9) ** 2), z, 0, -3, 0, 0.45, 4.5, 0, 2, 0.5, 1, 0.75, 0.4, 0.55, (i / 9) * up); list.push({ x, y, z, at: time + up, k, c, s }); };
    return { step(dt) {
      time += dt; const end = time > LEN - 9; if (time < LEN && (next -= dt) < 0) { next = end ? 0.24 + R() * 0.2 : 0.9 + R() * 1.1; const n = end ? 1 : R() < 0.3 ? 3 : 1, c = COL[Math.floor(R() * COL.length)], k = end && time > LEN - 3 ? 'willow' : KINDS[Math.floor(R() * KINDS.length)]; for (let i = 0; i < n; i++) fire((k === 'willow' ? 150 : k === 'ring' ? 95 : 125) * (0.8 + R() * 0.5) * size, k, n > 1 ? c : COL[Math.floor(R() * COL.length)]); }
      for (let i = list.length - 1; i >= 0; i--) { const s = list[i]; if (time < s.at) continue; list.splice(i, 1); fx.shell(s.x, s.y, s.z, s.k, s.c, s.s); lit = 2; lx = s.x; ly = s.y; lz = s.z; sound.at('boom', s.x, s.y, s.z, 1.5); if (s.k === 'crackle') sound.at('crackle', s.x, s.y, s.z, 1.1); }
      if ((lit -= dt) > 0) snap(dt, lx, ly, lz); if (time < LEN) up(dt, S.x, S.y, S.z); if (!told && time > 4) { told = true; t.tell(g, 'ahboy', ['WAH! Again! Again!', 'That one is the best! No, THAT one!', 'BOOM! Do the green one!']); } if (time > LEN + 2) t.tell(g, 'uncle', ['Finish already. Now everybody go MRT together.', 'Finish. Okay, now two hours to find the car.', 'Over already? My neck just warm up.']); return time > LEN + 2;
    } };
  },
};
export const party: Act[] = [lion, flypast, fireworks];
