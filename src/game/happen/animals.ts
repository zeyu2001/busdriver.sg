// Animals on the road: the otter family, mynahs, and the cat who sleeps in the bus stop. None of them is ever hit.
import type * as THREE from 'three';
import type { PropRef } from '../../world/props';
import { wrap } from '../../core/shared';
import { stopName } from '../../ui/dom';
import type { Act, Pt, Soul } from './kit';

const EYE_F = 0.5, EYE_Y = 0.24; // an otter's eyes: ahead of its middle, above the ground
const pt: Pt = { x: 0, y: 0, z: 0, heading: 0 };

export const otters: Act = {
  id: 'otters',
  weight(t) { const g = t.g, h = g.env.hour; return t.road.water(g.px, g.pz, 260) ? (h > 6 && h < 11) || (h > 16 && h < 20) ? 2.2 : 1.3 : 0; },
  start(t) {
    const { g, road, cast, sound } = t, W = g.world, o = road.find({ min: 72, max: 125, maxW: 19, before: 6, after: 8, ok: (s) => { road.pt(s, 0, -s.far - 2, pt); return t.forced || W.surface(pt.x, pt.z, s.y) !== 'road'; } }); if (!o) return null;
    const n = 5 + Math.floor(g.random() * 3), at = (k: number) => o.kerb + 1.1 + k * 1.05, list = Array.from({ length: n }, (_, k) => { const s = k === 0 ? 1.5 : k > 1 && k < n - 1 ? 0.85 + 0.08 * (k % 3) : 1.35; return { u: at(k), a: (g.random() - 0.5) * 0.7, s, x: 0, z: 0, y: 0, h: 0, stare: 0, run: 0, side: 0, off: 0, gone: false }; });
    for (const e of list) { road.pt(o, e.a, e.u, pt); e.x = pt.x; e.z = pt.z; e.y = road.y(o, e.x, e.z); e.h = o.heading - Math.PI / 2; } const refs = cast.props('otter', list.map((e, k) => ({ x: e.x, y: e.y, z: e.z, h: e.h, sx: e.s, sy: e.s, sz: e.s, seed: k / 7 })));
    const eyes = cast.add(t.models.eyes(n), () => { eyes.geometry.dispose(); (eyes.material as THREE.Material).dispose(); }), E = eyes.geometry.attributes.position as THREE.BufferAttribute; let time = 0, go = false, waited = 0, scared = 0, told = 0, thanked = false, squeak = 0; const end = -o.far - 1.2 - n * 0.2;
    t.tell(g, 'boss', ['Otter family ahead. They don\'t look left, they don\'t look right.', 'Otters crossing. Ten of them, zero of them in a hurry.', 'Slow down, slow down. The otters going for breakfast.']);
    return {
      step(dt) {
        time += dt; squeak -= dt; const b = g.bus, d = road.to(o.x, o.z, o.heading); let on = 0, done = 0; cast.block.length = 0; if (!go && (d < 24 + Math.abs(b.speed) * 3)) go = true;
        if (!told && d < 48 && d > 0) { told = 1; g.coach.hint('happen:otters', 'Otters! Stop and let the family cross.'); t.riders(g, 'otter_crossing'); }
        if (t.toot && d < 45 && d > -4) { if (told < 2) for (const e of list) if (!e.gone && e.u < o.kerb && e.u > -o.far) e.stare = 1.6 + g.random() * 0.6; sound.at('squeak', o.x, 0.3, o.z, 1, 0.9); if (told < 2) { told = 2; t.tell(g, 'student_f', ['They stop to look at you! Horn is not for otters lah.', 'You horn, they pose. Now even slower.', 'Bro, they think you are their fan.']); } }
        for (let k = 0; k < n; k++) {
          const e = list[k]; if (e.gone) { done++; continue; } const gap = road.gap(e.x, e.z), v = Math.abs(b.speed), near = d > -14 && gap < Math.max(1.2, v * 0.32) && v > 1.2; let sp = 0;
          if (near && !e.run) { e.run = 1; e.side = Math.sign(road.side(e.x, e.z)) || 1; e.stare = 0; scared++; if (squeak < 0) { squeak = 0.25; sound.at('squeak', e.x, 0.3, e.z, 1, 1 / e.s); } }
          if (e.run) { e.run += dt; const V = Math.max(6, v * 0.9); e.x += Math.cos(b.heading) * e.side * V * dt; e.z -= Math.sin(b.heading) * e.side * V * dt; e.h = Math.atan2(Math.cos(b.heading) * e.side, -Math.sin(b.heading) * e.side); if (gap > 3 && e.run > 0.5) { e.run = 0; const dx = e.x - o.x, dz = e.z - o.z; e.u = dx * Math.cos(o.heading) - dz * Math.sin(o.heading); e.a = dx * Math.sin(o.heading) + dz * Math.cos(o.heading); } }
          else {
            if (e.stare > 0 && !t.hurry) { e.stare -= dt; const h = Math.atan2(b.x - e.x, b.z - e.z); e.h += wrap(h - e.h) * Math.min(1, dt * 8); }
            else if (go && e.u > end - k * 0.4) { const lead = k ? list[k - 1] : null, slow = lead && !lead.gone && !lead.run && e.u - lead.u < 0.95; sp = slow ? 0.5 : t.hurry || told > 1 ? 2.9 : k === 0 && Math.abs(e.u + o.lw) < 0.5 ? 0.45 : 1.45 + 0.25 * Math.sin(time * 1.7 + k); /* the first one looks around in the middle */ e.u -= sp * dt; e.off = Math.sin(time * 1.3 + k * 1.1) * 0.16; road.pt(o, e.a + e.off, e.u, pt); const h = Math.atan2(pt.x - e.x, pt.z - e.z); e.x = pt.x; e.z = pt.z; e.h += wrap(h - e.h) * Math.min(1, dt * 7); }
            else if (!go) e.h += wrap(o.heading + Math.PI + (k % 2 ? 0.5 : -0.4) + Math.sin(time * 0.8 + k) * 0.5 - e.h) * Math.min(1, dt * 2); // sitting at the kerb, looking up the road
            if (e.u <= end - k * 0.4 || (go && e.u > o.kerb + 1 && time > 60)) done++;
          }
          const inRoad = Math.abs(e.u + (o.far - o.kerb) / 2) < (o.far + o.kerb) / 2; if (inRoad && !e.run && go) { on++; cast.block.push(e.x, e.z); }
          e.y += (road.y(o, e.x, e.z) - e.y) * Math.min(1, dt * 12); refs[k].set(e.x, e.y + (e.run ? 0.05 * Math.abs(Math.sin(e.run * 16)) : 0), e.z, e.h);
          const s = Math.sin(e.h), c = Math.cos(e.h), seen = g.env.night > 0.2 && s * (b.x - e.x) + c * (b.z - e.z) > 0; for (let i = 0; i < 2; i++) { const w = (i ? 0.05 : -0.05) * e.s; E.setXYZ(k * 2 + i, e.x + s * EYE_F * e.s + c * w, seen ? e.y + EYE_Y * e.s : -99, e.z + c * EYE_F * e.s - s * w); } // eyes shine when it looks at the bus
        }
        E.needsUpdate = true;
        if (on && d < 34 && d > 1.5 && Math.abs(b.speed) < 2.2) waited += dt;
        if (!thanked && (done === n || (scared && time > 6 && !on))) {
          thanked = true; const p = { x: o.x, y: 1.6, z: o.z };
          if (scared) { g.law.add(0.3, 'Otters ran for their lives'); t.tell(g, 'auntie', ['Aiyoh, the otters! They got more fans than you, you know.', 'So cute! Last week they ate somebody\'s koi. Eight thousand dollar.', 'See the small one! Behind! Wait for the small one!']); }
          else if (waited > 0.8) { g.points(60, 'Bishan family say thank you', p); sound.at('squeak', o.x, 0.3, o.z, 0.8, 1.2); t.tell(g, 'uncle', ['Even the otters have right of way. Correct, correct.', 'No ticket, no card, all walk. Correct what.', 'The big one nodded at you. I saw.'][Math.floor(g.random() * 3)]); }
          else if (d < 60) g.points(15, 'Otters crossed', p);
        }
        return thanked && time > 3;
      },
      rest(dt) { time += dt; for (let k = 0; k < n; k++) { const e = list[k]; if (e.gone) continue; if (road.gap(e.x, e.z) > 22) { if (Math.hypot(e.x - g.px, e.z - g.pz) > 32) { e.gone = true; refs[k].hide(); } } } },
    };
  },
};

export const mynahs: Act = {
  id: 'mynahs', weight: (t) => (t.g.env.night > 0.4 || t.g.env.rain > 0.2 ? 0 : 0.7),
  start(t) {
    const { g, road, cast } = t, o = road.find({ min: 60, max: 110, before: 6, after: 6 }); if (!o) return null; const n = 11 + Math.floor(g.random() * 6), P = Array.from({ length: n }, () => { road.pt(o, (g.random() - 0.5) * 6, (g.random() - 0.5) * o.lw * 1.3, pt); return { x: pt.x, y: o.y, z: pt.z, h: g.random() * 6, seed: g.random() }; }), refs = cast.props('mynah', P), up = new Uint8Array(n); let flown = 0, fast = 0, done = 0;
    return { step(dt) {
      const b = g.bus, v = Math.abs(b.speed), d = road.to(o.x, o.z, o.heading); let wake = t.toot && d < 40;
      for (let i = 0; i < n; i++) { if (up[i]) continue; const p = P[i], gap = road.gap(p.x, p.z), scare = gap < 2.6 + v * 0.42 && (v > 0.8 || gap < 1); if (scare || wake || road.car(p.x, p.z, 3.5)) { up[i] = 1; const a = b.heading + (g.random() - 0.5) * 2; refs[i].kick(Math.sin(a) * 6, Math.cos(a) * 6); g.audio?.at('mynah', p.x, p.y + 1, p.z, 0.6); flown++; if (scare && flown === 1) { fast = v; } } }
      if (flown === n) done += dt; if (done > 0.6) { if (fast > 0 && fast < 7) g.points(10, 'Slow for the mynahs', { x: o.x, y: 2, z: o.z }); else if (fast > 9) t.tell(g, 'uncle', ['Mynah don\'t pay fare, so they also don\'t complain.', 'These birds own the road. We only borrow.', 'Yesterday one took my curry puff. That one, I remember the face.']); return true; } return d < -30;
    } };
  },
};

export const cat: Act = {
  id: 'cat', weight(t) { const g = t.g, r = g.shift.route; if (!r || g.env.rain > 0.2) return 0; const s = g.world.stops[r.stops[g.shift.next]], d = Math.hypot(s.bx - g.bus.x, s.bz - g.bus.z); return g.shift.next > 0 && d > 62 && d < 190 ? 1.6 : 0; },
  start(t) {
    const { g, road, cast, sound } = t, W = g.world, r = g.shift.route; let s = r ? W.stops[r.stops[Math.min(g.shift.next, r.stops.length - 1)]] : null;
    if (!s) { let best = 220; for (const q of W.stops) { const d = Math.hypot(q.bx - g.bus.x, q.bz - g.bus.z); if (d < best && road.ahead(q.bx, q.bz) > 45 && Math.cos(q.heading - g.bus.heading) > 0.7) { best = d; s = q; } } } if (!s || Math.hypot(s.bx - g.bus.x, s.bz - g.bus.z) < 40) return null;
    const sn = Math.sin(s.heading), cs = Math.cos(s.heading), x0 = s.bx + sn * 5, z0 = s.bz + cs * 5, kx = x0 + cs * 3.4, kz = z0 - sn * 3.4, seed = 0.5 + g.random() * 0.49, y0 = W.groundY(x0, z0, s.y), name = stopName(s.name); // x0: asleep in the front half of the box; kx: on the pavement
    road.found.x = x0; road.found.z = z0; let ref: PropRef = cast.props('cat', [{ x: x0, y: y0, z: z0, h: s.heading + 1.9, seed }])[0], state: 'sleep' | 'wake' | 'walk' = 'sleep', how: 'horn' | 'shout' | 'wait' | 'rush' = 'wait', x = x0, z = z0, h = s.heading + 1.9, w = 0, wait = 0, calm = 0, told = false, lady: Soul | null = null; cast.block.push(x0, z0); const zzz = cast.add(t.models.snore()); zzz.position.set(x0, y0 + 0.35, z0); let snooze = 0;
    const wake = (why: typeof how) => { state = 'wake'; how = why; w = 0; ref.hide(); ref = cast.props('cat', [{ x, y: y0, z, h, seed: seed - 0.5 }])[0]; }; // the other model: sitting up
    return {
      step(dt) {
        const b = g.bus, d = road.to(x0, z0, s.heading), v = Math.abs(b.speed), gap = road.gap(x, z); w += dt;
        if (!told && d < 55) { told = true; g.coach.hint('happen:cat', 'A cat sleeps in the bus bay. One short horn is enough.', 'H', 'Horn'); t.tell(g, 'boss', `${name}: got one passenger lying down in the bay. Horn softly, please.`); }
        if (state === 'sleep') { snooze += dt; for (let i = 0; i < 3; i++) { const k = (snooze / 2.7 + i / 3) % 1, q = zzz.children[i] as THREE.Sprite; q.position.set(cs * -0.5 * k + Math.sin(k * 7) * 0.08, k * 1.15, sn * 0.5 * k); q.scale.setScalar(0.16 + 0.34 * k); q.material.opacity = Math.min(1, k * 6) * (1 - k * k); } } else zzz.visible = false;
        if (state === 'sleep') { if (d < 45 && d > -8 && v < 2.5) wait += dt; else for (const c of g.traffic.cars) if (Math.abs(c.speed) < 0.5 && Math.hypot(c.x - x0, c.z - z0) < 24) { wait += dt; break; } if (d < 40 && t.horn > 0.8) wake('shout'); else if (d < 40 && t.honk > 0) wake('horn'); else if (gap < 3 + v * 0.7 && v > 2.5) wake('rush'); else if (wait > 5 || t.hurry || (gap < 2.5 && v > 0.3)) wake('wait'); }
        else if (state === 'wake') { h += wrap(Math.atan2(b.x - x, b.z - z) - h) * Math.min(1, dt * 6); ref.set(x, y0, z, h); if (w > 0.9 || gap < 2.5 || how === 'rush') { state = 'walk'; w = 0; cast.block.length = 0; sound.at('meow', x, 0.3, z, 1, how === 'shout' ? 1.25 : 1); } }
        else {
          const dx = kx - x, dz = kz - z, l = Math.hypot(dx, dz), sp = how === 'rush' || how === 'shout' || gap < 2.2 ? 7 : 1.15, k = Math.min(1, (sp * dt) / Math.max(l, 1e-4)); x += dx * k; z += dz * k; h += wrap(Math.atan2(dx, dz) - h) * Math.min(1, dt * 9); ref.set(x, W.groundY(x, z, 0.3) + 0.03 * Math.abs(Math.sin(w * sp * 6)), z, h);
          if (l < 0.1) { const p = { x, y: 1, z };
            if (how === 'horn') { g.points(40, 'Woke the cat politely', p); t.tell(g, 'auntie', ['So gentle, this captain. The cat also never angry.', 'Cat move, bus move. This is how we live together.', 'That one is the boss of the bus stop. You must greet first.']); } else if (how === 'wait') g.points(20, 'Waited for the cat', p);
            else { g.law.add(how === 'rush' ? 0.25 : 0.15, how === 'rush' ? 'Cat had to run' : 'Shouted at a cat'); lady = cast.person('makcik', kx + cs * 1.4 - sn, kz - sn * 1.4 - cs, Math.atan2(b.x - kx, b.z - kz), 'angry'); g.say('cat_lady', 'makcik', lady ? lady.h : { x: kx, y: 1.5, z: kz }); }
            return true; }
        }
        return d < -30;
      },
      rest(dt) { calm += dt; if (lady && calm > 5) { cast.do(lady, 'idle'); lady = null; } },
    };
  },
};
export const animals: Act[] = [otters, mynahs, cat];
