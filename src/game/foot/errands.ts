// Small favours for people in the street. Two or three are on offer around the captain at any time; one can be under way.
// Giver and goal always stand on the same stretch of pavement, walked through in the head first, so each one can be finished without crossing a road.
import * as THREE from 'three';
import type { Blip } from '../../ui/hud';
import type { PedKind, PersonHandle } from '../../core/types';
import { clamp, damp, wrap } from '../../core/shared';
import type { Game, Objective } from '../api';
import { onErrand, tell } from './perks';
import type { Line } from './line';
import { dangle, mark, thing, type ThingId } from './things';
import type { Town } from './town';
import { NAME, VOICE, aside, bubble, face, floor, free, freeNear, newHit, onRing, push, recorded, ringAt, speak, walkable, type P2, type Use } from './util';

export type ErrandId = 'card' | 'trolley' | 'tourist' | 'photo' | 'chope' | 'kopi' | 'lion' | 'umbrella';
interface Offer { id: ErrandId | 'order'; who: PedKind; seed: number; x: number; z: number; h: number; ring: number; s0: number; s1: number; t: P2; name: string; p: PersonHandle | null; sign: THREE.Sprite | null; use: Use; age: number }
interface Job { tick(dt: number): void; use: Use | null }
interface Def { who: PedKind[]; call: string; /** metres from giver to goal */ far: [number, number]; /** giver away from the stop, goal at the stop */ swap?: boolean; when?(): boolean; place?(o: Offer): boolean; start(o: Offer, p: PersonHandle): Job }
export interface Errands {
  uses(out: Use[]): void; look(): void; update(dt: number): void; blips: Blip[]; readonly active: ErrandId | 'order' | null;
  /** The captain fell over or jumped: bad for anything carried. */ jolt(k: number): void;
  drop(quiet?: boolean): void;
  /** Corrective Work Order: litter to pick up beside the bus. Is there room for it; and off it goes. */ room(from: P2): boolean; order(): boolean;
  /** For tests: make this one now, near the captain. */ force(id: ErrandId): Offer | null; readonly offers: Offer[]; /** what the current one wants right now */ readonly goal: Objective | null;
}
const hit = newHit();

export function createErrands(g: Game, town: Town, line: Line): Errands {
  const me = g.me, offers: Offer[] = [], blips: Blip[] = [], gone: { p: PersonHandle; t: number }[] = [], folk: PersonHandle[] = [], props: THREE.Object3D[] = [], recent: Offer['id'][] = [], /* things left behind after an errand, gone when its people are */ kept: THREE.Object3D[] = [];
  let job: Job | null = null, cur: Offer | null = null, mine: Objective | null = null, lit = '', wait = 1.5, spill = 0, seed = 1;
  const near = (a: P2, r: number) => Math.hypot(a.x - me.x, a.z - me.z) < r, gap = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.z - b.z), pick = <T,>(l: T[]) => l[Math.floor(g.random() * l.length)];
  const use = (at: P2, text: string, act: () => void, r = 2.1): Use => ({ x: at.x, y: me.y, z: at.z, r, text, act, first: 1 });

  /** What to do now, on the one line of the HUD. */
  function goal(text: string, at?: P2, sub?: string) { if (mine?.text === text && mine.sub === sub) { mine.x = at?.x; mine.z = at?.z; return; } line.set('errand', (mine = { text, sub, x: at?.x, z: at?.z })); }
  function clearGoal() { line.set('errand', (mine = null)); }

  // ---- people and things that belong to the errand
  function person(kind: PedKind, x: number, z: number, h: number, y = 0.15): PersonHandle | null { const p = g.crowd.spawn(kind, 200 + (seed++ * 37) % 700); if (p) { p.x = x; p.z = z; p.y = floor(g, x, z, y); p.heading = h; p.anim = 'idle'; p.speed = 0; folk.push(p); } return p; }
  function prop(id: ThingId, x: number, y: number, z: number): THREE.Object3D { const m = thing(id); m.position.set(x, y, z); g.scene.add(m); props.push(m); return m; }
  function walkTo(p: PersonHandle, x: number, z: number, v: number, dt: number): boolean {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < 0.12) { p.speed = 0; if (p.anim === 'walk' || p.anim === 'run') p.anim = 'idle'; return true; }
    const k = Math.min(1, (v * dt) / d); let nx = p.x + dx * k, nz = p.z + dz * k; if (push(g, nx, nz, p.y, 0.28, hit)) { nx = hit.x; nz = hit.z; } const m = Math.hypot(nx - me.x, nz - me.z); if (m < 0.55) { nx = me.x + ((nx - me.x) / (m || 1)) * 0.55; nz = me.z + ((nz - me.z) / (m || 1)) * 0.55; }
    p.speed = damp(p.speed, Math.hypot(nx - p.x, nz - p.z) / dt, 8, dt); p.x = nx; p.z = nz; p.y = damp(p.y, floor(g, nx, nz, p.y), 15, dt); p.anim = v > 2.6 ? 'run' : 'walk'; p.heading = wrap(p.heading + wrap(Math.atan2(dx, dz) - p.heading) * (1 - Math.exp(-9 * dt))); return false;
  }
  /** Walks where the captain walked, so corners are no problem. Returns how far behind. */
  function follower(p: PersonHandle) {
    const trail: P2[] = []; let last = { x: p.x, z: p.z };
    return (dt: number, v: number, keep: number): number => { if (Math.hypot(me.x - last.x, me.z - last.z) > 0.6) trail.push((last = { x: me.x, z: me.z })); const d = gap(p, me); if (d < keep) { trail.length = 0; last = { x: me.x, z: me.z }; p.speed = damp(p.speed, 0, 10, dt); if (p.speed < 0.15) p.anim = 'idle'; face(p, me.x, me.z, dt); return d; } while (trail.length > 1 && gap(trail[0], p) < 0.35) trail.shift(); const q = trail[0] ?? me; walkTo(p, q.x, q.z, v, dt); return d; };
  }
  const say = (p: PersonHandle, line: string) => speak(g, VOICE[p.kind], line, p);

  function win(pay: number, p: PersonHandle, line: string, anim: PersonHandle['anim'] = 'wave') { const o = cur!; p.anim = anim; say(p, line); g.money(pay, 'A favour'); g.points(Math.round(pay * 20), 'Kampong spirit', { x: p.x, y: p.y + 2, z: p.z }); g.audio?.play('collect'); tell(onErrand, o.id, o.name); finish(); }
  function finish() { if (cur) { if (cur.id !== 'order') recent.push(cur.id); if (recent.length > 5) recent.shift(); if (cur.p && !folk.includes(cur.p)) folk.push(cur.p); cur.p = null; remove(cur); } for (const p of folk) gone.push({ p, t: 0 }); folk.length = 0; for (const m of props) if (m.userData.keep) kept.push(m); else g.scene.remove(m); props.length = 0; job = null; cur = null; spill = 0; wait = 6; clearGoal(); beam(null); }

  // ---------------------------------------------------------------- the eight favours
  const DEFS: Record<ErrandId, Def> = {
    card: { who: ['student_f', 'student_m', 'office_f'], call: 'My tap card drop already!', far: [28, 75], start(o, p) {
      say(p, 'I drop my tap card somewhere there. Can help me look?'); const m = prop('card', o.t.x, 0, o.t.z), y = floor(g, o.t.x, o.t.z, 0.15); goal('Find the tap card', o.t, 'It fell on the pavement'); let got = false;
      const j: Job = { use: null, tick() { if (!got) { m.position.y = y + 0.5 + 0.06 * Math.sin(g.time * 3); m.rotation.set(0.25, g.time * 1.8, 0); if (near(o.t, 1.15)) { got = true; m.visible = false; g.audio?.play('collect'); goal('Bring the card back', p, 'Eleven dollars inside'); j.use = use(p, 'Give the card back', () => win(2, p, 'Still got eleven dollars! Thank you, captain!')); } } } }; return j; } },
    trolley: { who: ['auntie', 'makcik'], call: 'Aiyo, my trolley run away!', far: [32, 70], start(o, p) {
      say(p, 'My trolley run away! Catch it, inside got eggs!'); p.anim = 'wave'; const dir = Math.sign(o.s1 - o.s0), m = prop('trolley', p.x, p.y, p.z), q = { x: 0, z: 0 }; let s = o.s0 + dir * 5, got = false, h = p.heading; goal('Catch the trolley', q, 'It is rolling away');
      const j: Job = { use: null, tick(dt) {
        if (!got) { const left = Math.abs(o.s1 - s), v = left < 0.3 ? 0 : 2.5 * (0.62 + 0.5 * Math.sin(g.time * 1.1)) * Math.min(1, left / 3); s += dir * v * dt; const ox = q.x, oz = q.z; ringAt(g, o.ring, s, q); if (push(g, q.x, q.z, 0.15, 0.3, hit)) { q.x = hit.x; q.z = hit.z; } if (ox && v > 0.2) h += wrap(Math.atan2(q.x - ox, q.z - oz) - h) * Math.min(1, dt * 6); m.position.set(q.x, floor(g, q.x, q.z, 0.15), q.z); m.rotation.set(0, h, Math.sin(g.time * 17) * 0.03 * v); goal('Catch the trolley', q, 'It is rolling away');
          if (near(q, 1.1)) { got = true; g.audio?.play('collect'); goal('Push the trolley back', p, 'Slowly. Eggs.'); j.use = use(p, 'Give the trolley back', () => { m.position.set(p.x + Math.cos(p.heading) * 0.5, p.y, p.z - Math.sin(p.heading) * 0.5); win(3, p, 'All the eggs okay! Here, go drink kopi.'); m.userData.keep = true; }, 2.4); } }
        else { const f = 0.62; h = wrap(h + wrap(me.heading - h) * Math.min(1, dt * 14)); m.position.set(me.x + Math.sin(me.heading) * f, me.y + (me.speed > 0.5 ? 0.008 * Math.sin(g.time * 40) : 0), me.z + Math.cos(me.heading) * f); m.rotation.set(-0.2, h, 0); } } }; return j; } },
    tourist: { who: ['tourist'], call: 'Excuse me! Are we here?', far: [45, 140], place: (o) => landmarkFor(o), start(o, p) {
      say(p, `Excuse me, where is ${o.name}? We have been looking since breakfast.`); goal(`Walk to ${o.name}`, o.t, 'The tourist follows you'); const f = follower(p); let slow = 0;
      return { use: null, tick(dt) { const d = f(dt, clamp(me.speed * 1.05, 1.5, 3.4), 2); if (d > 9) { slow = 2.5; } if (slow > 0) { slow -= dt; bubble(g, 'errand', p, 'Wait for me!', 40); } if (near(o.t, 5) && d < 5) { p.anim = 'wave'; g.money(3, 'Tour guide'); g.points(60, 'Tour guide', { x: p.x, y: p.y + 2, z: p.z }); g.audio?.play('collect'); recorded(g, 'tourist_wow', 'tourist', p); tell(onErrand, 'tourist', o.name); finish(); } } }; } },
    photo: { who: ['office_m', 'tourist'], call: 'Can help us take photo?', far: [12, 16], place: (o) => { const h = Math.atan2(o.t.x - o.x, o.t.z - o.z); for (let d = 0.8; d < 7.4; d += 0.4) for (const k of [-0.5, 0.5]) if (push(g, o.x + Math.sin(h) * d + Math.cos(h) * k, o.z + Math.cos(h) * d - Math.sin(h) * k, 0.15, 0.25, hit)) return false; return true; /* no tree in the middle of the picture */ }, start(o, p) {
      const h = Math.atan2(o.t.x - o.x, o.t.z - o.z), f = person(p.kind === 'tourist' ? 'tourist' : 'office_f', o.x, o.z, h), sx = Math.cos(h) * 0.36, sz = -Math.sin(h) * 0.36; let n = 0, cool = 0; say(p, 'Captain, can help us take photo? Whole body, ah.');
      const want = [[2.2, 4.6, 'Stand in front of them', 'About three big steps away'], [5, 8.5, 'One more, from further back', 'So people can see the place']] as const, spot = (k: number) => { const d = k ? 6.2 : 3.2; return { x: p.x + Math.sin(h) * d, z: p.z + Math.cos(h) * d }; }; goal(want[0][2], spot(0), want[0][3]);
      const them = () => ({ x: (p.x + (f?.x ?? p.x)) / 2, y: p.y, z: (p.z + (f?.z ?? p.z)) / 2, size: 1.7 }), roll = g.finds.roll; let got = 0;
      const snap = use(p, 'Take the photo', () => { if (cool > 0) return; n++; cool = 1.2; got += roll?.shoot(p.kind === 'tourist' ? 'Two tourists' : 'Lunch time couple', n === 1 ? 'Eyes closed. Both.' : '', them(), { keep: n > 1, paid: true }) ?? 3; if (n === 1) { say(p, 'One more! Just now I close eyes.'); goal(want[1][2], spot(1), want[1][3]); } else { if (f) f.anim = 'wave'; if (got > 5) win(3, p, 'Wah, you got talent. We look so thin!'); else win(2, p, got > 3 ? 'Okay what! Can post already.' : 'My head where? Never mind. Very artistic.'); } }, 1);
      const j: Job = { use: null, tick(dt) { cool -= dt; p.anim = 'idle'; if (f) { f.x = damp(f.x, o.x + sx, 5, dt); f.z = damp(f.z, o.z + sz, 5, dt); f.heading = h - 0.1; f.anim = n ? 'wave' : 'idle'; } p.x = damp(p.x, o.x - sx, 5, dt); p.z = damp(p.z, o.z - sz, 5, dt); p.heading = h + 0.1; const d = gap(p, me), a = Math.abs(wrap(Math.atan2(me.x - p.x, me.z - p.z) - h)), w = want[Math.min(n, 1)]; const there = d > w[0] && d < w[1] && a < 0.65 && cool <= 0, q = them(); if (there && me.speed < 0.4) { g.face(q.x, q.z); me.heading = wrap(me.heading + wrap(Math.atan2(q.x - me.x, q.z - me.z) - me.heading) * (1 - Math.exp(-6 * dt))); } const sees = there && (roll ? roll.frame(q) > 1 : true); goal(w[2], spot(Math.min(n, 1)), there && !sees ? 'Now look at them. Nothing in between' : w[3]); if (sees) { snap.x = me.x; snap.z = me.z; j.use = snap; } else j.use = null; } }; return j; } },
    chope: { who: ['office_f', 'student_f'], call: 'Eh, help me chope table!', far: [0, 0], when: () => town.tables(g.px, g.pz, 90).length > 0, place: (o) => tableFor(o), start(o, p) {
      say(p, 'I queue, you chope. Put this tissue on the table, faster!'); goal('Put the tissue on the table', o.t, 'Before somebody else sits down'); const from = rivalStart(o.t), r = from && person('office_m', from.x, from.z, 0); let done = false, end = 1.8, t = -Math.max(1, gap(me, o.t) / 3.1 + 2.5 - (from ? gap(from, o.t) / 1.35 : 0));
      const put = use(o.t, 'Put the tissue down', () => { done = true; const m = prop('tissue', o.t.x, floor(g, o.t.x, o.t.z, 0.15) + 0.745, o.t.z); m.rotation.y = 0.5; m.userData.keep = true; j.use = null; if (r) { r.anim = 'angry'; face(r, me.x, me.z, 1); say(r, 'Aiyah. Tissue there already.'); } }, 1.9);
      const j: Job = { use: put, tick(dt) { if (done) { end -= dt; if (end <= 0) win(2, p, 'Zai lah! Nobody can sit now.'); return; } t += dt; if (!r) return; if (t > 0) { if (gap(r, o.t) > 0.95) walkTo(r, o.t.x, o.t.z, 1.35, dt); if (gap(r, o.t) < 1.05) { done = true; j.use = null; r.speed = 0; const q = town.stool(o.t.x, o.t.z, r); if (q) { r.x = q.x; r.z = q.z; r.heading = q.h; r.anim = 'sit'; town.seated.push(r); } else r.anim = 'wave'; say(p, 'Too slow, captain. Never mind, we tabao.'); g.money(0.5, 'For trying'); finish(); } } } }; return j; } },
    kopi: { who: ['auntie', 'makcik', 'uncle'], call: 'Captain, you free or not?', far: [45, 115], start(o, p) {
      say(p, 'Bring this kopi peng to the taxi uncle there. Don\'t run, later spill.'); const b = prop('bag', me.x, me.y, me.z), u = person('uncle', o.t.x, o.t.z, Math.atan2(o.x - o.t.x, o.z - o.t.z)); spill = 0; goal('Bring the kopi to the taxi uncle', o.t, 'Full cup'); if (u) u.anim = 'phone';
      const word = () => (spill < 12 ? 'Full cup' : spill < 45 ? 'Walk slowly. Some spilled' : spill < 80 ? 'Half gone already' : 'Only ice left');
      return { use: use(o.t, 'Give the kopi', () => { const k = spill < 12 ? 4 : spill < 45 ? 3 : spill < 80 ? 2 : 1; win(k, u ?? p, k === 4 ? 'Wah, full cup! You drive bus also like that?' : k === 3 ? 'Kopi peng! Shiok. My taxi can wait.' : k === 2 ? 'Half cup only? Never mind, less sugar.' : 'This one ice water already lah.'); }), tick(dt) {
        if (me.speed > 2.4) spill += dt * 11; if (!me.onGround) spill += dt * 30; spill = Math.min(spill, 100); goal('Bring the kopi to the taxi uncle', o.t, word()); dangle(b, me, g.time); if (u && near(u, 6)) { u.anim = 'wave'; face(u, me.x, me.z, dt); } } }; } },
    lion: { who: ['student_m', 'nsf'], call: 'Captain, we got no head!', far: [35, 110], swap: true, start(o, p) {
      say(p, 'Our lion head! Somebody leave it at the bus stop. Show start already!'); const y = floor(g, o.t.x, o.t.z, 0.15), m = prop('lion', o.t.x, y + 0.1, o.t.z); m.rotation.y = o.h; goal('Fetch the lion head', o.t, 'At the bus stop'); let got = false, h = 0, hush = 1.5; const met = new Set<PersonHandle>();
      /** Nobody walks past a bus captain with a lion's head without a word. */
      const stares = (dt: number) => { if ((hush -= dt) > 0) return; hush = 0.3; const w = g.peds.near(me.x + Math.sin(me.heading) * 3.5, me.z + Math.cos(me.heading) * 3.5, 5); if (!w || w === p || met.has(w)) return; met.add(w); if (recorded(g, 'lion_head', VOICE[w.kind], w)) { hush = 4.2; if (met.size <= 6) g.points(10, 'Made somebody\'s day', { x: w.x, y: w.y + 2, z: w.z }); } };
      const j: Job = { use: use(o.t, 'Pick up the lion head', () => { got = true; h = me.heading; g.audio?.play('collect'); goal('Bring the lion back', p, 'Wear it. Easier to carry'); j.use = use(p, 'Give the head back', () => { m.userData.keep = true; on(p); win(4, p, 'Huat ah! Now the lion can eat!', 'dance'); }); }), tick(dt) { if (got) { stares(dt); h = wrap(h + wrap(me.heading - h) * Math.min(1, dt * 7)); const b = me.speed > 0.4 ? Math.abs(Math.sin(g.time * (me.speed > 2.6 ? 9 : 6.5))) * 0.05 : 0.01 * Math.sin(g.time * 2); m.position.set(me.x, me.y + 1.47 + b, me.z); m.rotation.set(b * 1.4 - 0.05, h, Math.sin(g.time * 3) * 0.05); } } };
      const on = (q: PersonHandle) => { m.position.set(q.x, q.y + (q.height * q.scale - 0.24), q.z); m.rotation.set(0, q.heading, 0); }; return j; } },
    umbrella: { who: ['office_f', 'auntie', 'akka'], call: 'Can share umbrella?', far: [35, 95], when: () => g.env.rain > 0.15, start(o, p) {
      say(p, 'No umbrella. Can walk with me? Very near only.'); goal(`Walk to ${o.name}`, o.t, 'Keep her under the umbrella'); const f = follower(p); let wet = 0, call = 0;
      return { use: null, tick(dt) { const d = f(dt, clamp(me.speed * 1.1, 1.3, 2.3), 0.85); if (d > 2.6) { wet += dt; call = 1.6; } if (call > 0) { call -= dt; bubble(g, 'errand', p, wet > 6 ? 'My hair! My hair!' : 'Eh, slow down! I getting wet!', 40); } if (near(o.t, 3) && d < 3.2) win(wet > 9 ? 1.5 : 3, p, wet > 9 ? 'I say share, not chase you. Thank you anyway.' : 'Dry until the end! Next time I take your bus.'); } }; } },
  };
  // ---------------------------------------------------------------- no money for the summons: a pink vest and six pieces of litter
  const LITTER: [ThingId, string][] = [['tea', 'Bubble tea, half full'], ['can', 'Grass jelly can'], ['packet', 'Chicken rice box'], ['news', 'Yesterday\'s newspaper'], ['tissue', 'Somebody\'s chope tissue'], ['toto', 'Toto ticket, one number short']];
  const REMARK: Partial<Record<PedKind, string>> = { uncle: 'You miss one. There. No, there.', auntie: 'Aiyo, captain. What did you do?', pakcik: 'Last time I also kena. Very healthy.', makcik: 'Kesian. Drink some water, captain.', anneh: 'Good work, boss. Slowly, slowly.', akka: 'Somebody give this captain a medal.', student_m: 'Is that our bus captain? Wait, I film.', student_f: 'Pink is so your colour, captain!', nsf: 'Sign extra also ah, captain?', office_m: 'So who is driving the bus?', office_f: 'Finally, somebody cleans this place.', tourist: 'What lovely volunteers they have here!', rider: 'Eh, my cup is there also. Thanks ah!', worker: 'Boss, that one my job.', kid: 'Mummy, why is the bus driver pink?' };
  /** Can somebody get there: straight, or with one step to the side round a post? Never through the own bus. */
  const reach = (a: P2, t: P2) => { const d = gap(a, t) || 1, sx = (t.z - a.z) / d, sz = -(t.x - a.x) / d; for (const k of [0, 0.9, -0.9, 2, -2]) { if (!k) { if (path(a, t)) return true; continue; } for (const u of [0.5, 0.25, 0.75]) { const m = { x: a.x + (t.x - a.x) * u + sx * k, z: a.z + (t.z - a.z) * u + sz * k }; if (path(a, m) && path(m, t)) return true; } } return false; };
  const path = (a: P2, t: P2) => { if (!g.world.clear(a.x, a.z, t.x, t.z)) return false; const S = g.bus.spec, d = gap(a, t), n = Math.ceil(d / 0.45), q = { x: 0, z: 0 }; for (let i = 1; i <= n; i++) { const x = a.x + ((t.x - a.x) * i) / n, z = a.z + ((t.z - a.z) * i) / n; if (!free(g, x, z, me.y, 0.26)) return false; g.bus.toLocal(x, z, q); if (Math.abs(q.x) < S.width / 2 + 0.2 && q.z < S.wheelbase / 2 + S.frontOverhang + 0.2 && q.z > -S.wheelbase / 2 - S.rearOverhang - 0.2) return false; } return true; };
  // the other punishment: the bus itself. Dirt on the door side, the back and the front, wherever somebody can stand and get to
  interface Dirt { x: number; z: number; mx: number; mz: number; y: number; h: number }
  function wash(from: P2): Dirt[] | null {
    const b = g.bus, S = b.spec, hw = S.width / 2, zf = S.wheelbase / 2 + S.frontOverhang, zr = -S.wheelbase / 2 - S.rearOverhang, w = new THREE.Vector3(), doors = [b.model.doorOut.front.z, b.model.doorOut.rear?.z ?? 99], l: Dirt[] = [], at = (lx: number, lz: number, ox: number, oz: number, y: number) => { b.toWorld(lx + ox * 0.72, 0, lz + oz * 0.72, w); const x = w.x, z = w.z; b.toWorld(lx + ox * 0.03, y, lz + oz * 0.03, w); return { x, z, mx: w.x, mz: w.z, y: w.y, h: b.heading + Math.atan2(ox, oz) }; };
    const side: Dirt[] = []; for (let z = zf - 0.9, k = 0; z > zr + 0.8; z -= 0.6) { if (doors.some((d) => Math.abs(d - z) < 1.15)) continue; const q = at(hw, z, 1, 0, [0.75, 1.5, 1.05][k % 3]); if (!free(g, q.x, q.z, me.y, 0.28)) continue; side.push(q); z -= 1.3; k++; }
    let p = from; const go = (q: Dirt) => { if (reach(p, q)) { l.push(q); p = q; return true; } return false; }; const front = at(-0.35, zf, 0, 1, 0.8), nose = at(hw, zf, 1, 1, 0.8); if (reach(from, nose) && reach(nose, front) && reach(front, nose)) l.push(front);
    for (const q of side) go(q); const back = at(0.4, zr, 0, -1, 1.1), tail = at(hw, zr, 1, -1, 0.8); if (l.length && reach(p, tail) && reach(tail, back)) l.push(back); return l.length >= 4 ? l.slice(0, 6) : null;
  }
  function litter(feet: P2) {
    if (Math.abs(me.y - 0.15) > 1.5) return null; /* up on a flyover: the pavement is far below */ const b = g.bus, w = new THREE.Vector3(); b.toWorld(b.spec.width / 2 + 1, 0, b.model.doorOut.front.z, w); const r = onRing(g, w.x, w.z); if (!r || r.d > 14) return null; const R = g.world.rings[r.ring];
    for (const gap of [6, 4.6]) for (const from of [4, 10, 17]) for (const dir of [1, -1]) {
      const at = (k: number) => r.s + dir * (from + k * gap), a = r.s, z = at(5); if (R.closed ? Math.abs(z - a) > R.len * 0.8 : Math.min(a, z) < 1 || Math.max(a, z) > R.len - 1) continue; if (!walkable(g, r.ring, a, z)) continue;
      const l = LITTER.map((_, k) => aside(g, r.ring, at(k), 0.35, k % 2 ? 0.9 : 0.15)), c = aside(g, r.ring, r.s + dir * (from - 2.2), 0.4, 0.9); if (c && l.every((q) => q) && (reach(feet, c) || reach(feet, l[0]!))) return { l: l as P2[], c, ring: r.ring, s0: a, s1: z };
    } return null;
  }
  let orders = 0;
  const SCRUB = ['Boss, my car also dirty. Can?', 'Wah, this bus is green under there?', 'Captain, you miss one spot. At the back.', 'I thought the rain wash the bus.', 'So shiny! I can see my pimple.'];
  function scrub(L: Dirt[]): boolean {
    const b = g.bus, w = new THREE.Vector3(); b.toWorld(b.spec.width / 2 + 2, 0, b.model.doorOut.front.z + 2.2, w); const c = freeNear(g, w.x, w.z, me.y, 0.4, 5, true, (x, z) => { const q = { x: 0, z: 0 }; b.toLocal(x, z, q); return q.x > b.spec.width / 2 + 1.3 && L.every((d) => Math.hypot(d.x - x, d.z - z) > 1); }) ?? { x: w.x, z: w.z }, cop = person('police', c.x, c.z, b.heading - Math.PI / 2, me.y); if (!cop) return false;
    cur = { id: 'order', who: 'police', seed: 0, x: c.x, z: c.z, h: cop.heading, ring: -1, s0: 0, s1: 0, t: L[0], name: 'the bus', p: cop, sign: null, use: use(me, '', () => {}), age: 0 };
    const l = L.map((q, i) => { const m = prop('mud', q.mx, q.y, q.mz); m.rotation.set(0, q.h, 0); m.scale.set(i % 2 ? -1 : 1, 0.85 + (i % 3) * 0.15, 1); return { ...q, m, s: m.scale.clone(), left: 1, on: false, lean: Math.abs(wrap(q.h - b.heading - Math.PI / 2)) < 0.1 ? 1 : 0 }; }); let n = 0, hush = 6; const met = new Set<PersonHandle>();
    g.audio?.play('objective'); say(cop, 'No money, never mind. This bus so dirty, I cannot read the number. You wash.');
    const j: Job = { use: null, tick(dt) {
      if (g.view !== 'walk') { say(cop, 'Eh! Captain! Not finished yet!'); g.law.add(1.5, 'Ran away from the washing'); g.hud.toast('You ran away', 'He can read the number now', 'bad'); finish(); return; }
      let t: (typeof l)[number] | null = null, bd = 1e9; for (const q of l) { const lean = b.kneel * q.lean, out = lean * (0.035 * (q.y - b.y) - 0.015); q.m.position.set(q.mx + Math.sin(q.h) * out, q.y - lean * 0.094, q.mz + Math.cos(q.h) * out); /* with open doors the bus leans to this side */ if (q.on && q.left > 0) { q.left = Math.max(0, q.left - dt / 0.9); const k = 0.25 + 0.75 * q.left; q.m.scale.set(q.s.x * k, q.s.y * k, 1); q.m.position.y += Math.sin(q.left * 26) * 0.05; if (!q.left) { q.m.visible = false; n++; g.audio?.play('collect'); g.points(10, 'Shiny', { x: q.mx, y: q.y + 0.4, z: q.mz }); if (n === 3) { hush = 4; say(cop, 'Oh, so it is a bus.'); } } } if (!q.on) { const d = gap(q, me); if (d < bd) { bd = d; t = q; } } }
      if (n === l.length) { cop.anim = 'wave'; say(cop, 'Now I can read it. Next time I also can find you.'); g.law.add(-5, 'You washed the bus'); g.points(120, 'Clean bus', { x: me.x, y: me.y + 2, z: me.z }); g.money(2, 'Tip for the shine'); g.hud.toast('Work order done', 'An uncle gave you two dollars for the shine', 'good'); finish(); return; }
      if (t) { const q = t; goal('Wash the bus', q, `${n} of ${l.length}`); j.use = use(q, 'Scrub', () => { q.on = true; j.use = null; me.heading = wrap(q.h + Math.PI); g.audio?.play('ui_tick'); }, 1.5); } else j.use = null;
      if ((hush -= dt) > 0) return; hush = 0.4; const w = g.peds.near(me.x, me.z, 6); if (!w || w === cop || met.has(w)) return; met.add(w); hush = 6; say(w, SCRUB[(met.size - 1) % SCRUB.length]);
    } }; job = j; look(); return true;
  }
  function order(): boolean {
    errands.drop(true); const from = { x: me.x, z: me.z }, W = wash(from), L = orders % 2 && W ? null : litter(from); if (!L) { if (!W || !scrub(W)) return false; orders++; return true; } orders++; const cop = person('police', L.c.x, L.c.z, L.c.h); if (!cop) return false;
    cur = { id: 'order', who: 'police', seed: 0, x: L.c.x, z: L.c.z, h: L.c.h, ring: L.ring, s0: L.s0, s1: L.s1, t: L.l[0], name: 'the litter', p: cop, sign: null, use: use(me, '', () => {}), age: 0 };
    const l = L.l.map((q, i) => ({ x: q.x, z: q.z, name: LITTER[i][1], m: prop(LITTER[i][0], q.x, floor(g, q.x, q.z, 0.15) + 0.005, q.z), got: false })), sack = prop('sack', me.x, me.y, me.z), met = new Set<PersonHandle>(); l.forEach((q, i) => { q.m.rotation.y = i * 2.1; }); let n = 0, hush = 5;
    g.audio?.play('objective'); say(cop, 'No money, never mind. Vest on, bag in hand. Six pieces of litter, then you can go.');
    job = { use: null, tick(dt) {
      if (g.view !== 'walk') { say(cop, 'Eh! Captain! Not finished yet!'); g.law.add(1.5, 'Ran away from the litter'); g.hud.toast('You ran away', 'He wrote that down also', 'bad'); finish(); return; }
      dangle(sack, me, g.time); sack.scale.setScalar(0.5 + n * 0.085);
      for (const q of l) if (!q.got && near(q, 1.15)) { q.got = true; q.m.visible = false; n++; g.audio?.play('collect'); g.points(10, q.name, { x: q.x, y: me.y + 1, z: q.z }); if (n === 3) { hush = 4; say(cop, 'Half already. That corner also got one.'); } }
      if (n === l.length) { cop.anim = 'wave'; say(cop, 'Swee. So clean, can eat from the floor. Go, drive nicely.'); g.law.add(-5, 'You cleaned the street'); g.money(2, 'Found in the litter'); g.points(120, 'Street cleaned', { x: me.x, y: me.y + 2, z: me.z }); g.hud.toast('Work order done', 'And two dollars in the rubbish. Finders keepers', 'good'); finish(); return; }
      let b = l[0], bd = 1e9; for (const q of l) { const d = gap(q, me); if (!q.got && d < bd) { bd = d; b = q; } } goal('Pick up the litter', b, `${n} of ${l.length}`);
      if ((hush -= dt) > 0) return; hush = 0.3; const w = g.peds.near(me.x + Math.sin(me.heading) * 3, me.z + Math.cos(me.heading) * 3, 5); if (!w || w === cop || met.has(w)) return; met.add(w); const line = REMARK[w.kind]; if (line) { hush = 4.5; say(w, line); }
    } }; look(); return true;
  }

  // ---------------------------------------------------------------- where they can happen
  function landmarkFor(o: Offer): boolean {
    let bd = 1e9, found = false; const tryAt = (x: number, z: number, name: string, max: number) => { const d = Math.hypot(x - o.x, z - o.z); if (d < 40 || d > 170 || d > bd) return; const r = onRing(g, x, z); if (!r || r.ring !== o.ring || r.d > max) return; const L = Math.abs(r.s - o.s0); if (L < 40 || L > 150 || !g.stream.ready(x, z, 30) || !walkable(g, o.ring, o.s0, r.s)) return; const q = aside(g, o.ring, r.s, 0.5, 0.6); if (!q) return; bd = d; o.t = q; o.s1 = r.s; o.name = name; found = true; };
    for (const p of g.world.places) if (p.kind === 'landmark' || p.kind === 'hawker' || p.kind === 'mrt') tryAt(p.x, p.z, p.kind === 'mrt' ? `${p.name.replace(/ (MRT|Station).*$/i, '')} MRT` : p.name, 40); if (!found) for (const s of g.world.stops) tryAt(s.x, s.z, 'the next bus stop', 12); return found;
  }
  function tableFor(o: Offer): boolean {
    for (const t of town.tables(g.px, g.pz, 90)) { for (let i = 0; i < 14; i++) { const a = g.random() * 6.283, d = 16 + g.random() * 16, x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d; if (!free(g, x, z, 0.15, 0.5, false) || !straight(x, z, t)) continue; Object.assign(o, { x, z, h: Math.atan2(t.x - x, t.z - z), t: { x: t.x, z: t.z }, name: 'the table' }); if (rivalStart(t)) return true; } } return false;
  }
  /** Can somebody walk straight there? The last metre is the table itself. */
  const straight = (x: number, z: number, t: P2) => { if (!g.world.clear(x, z, t.x, t.z)) return false; const d = Math.hypot(t.x - x, t.z - z), n = Math.ceil(d); for (let i = 0; i < n - 1; i++) if (d - (i * d) / n > 1.3 && !free(g, x + ((t.x - x) * i) / n, z + ((t.z - z) * i) / n, 0.15, 0.25)) return false; return true; };
  const rivalStart = (t: P2): P2 | null => { for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 19 - (i % 4) * 2.5, x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d; if (straight(x, z, t)) return { x, z }; } return null; };

  function make(id: ErrandId, min: number, max: number): Offer | null {
    const D = DEFS[id]; if (D.when && !D.when()) return null; const o: Offer = { id, who: pick(D.who), seed: 300 + (seed++ * 53) % 600, x: 0, z: 0, h: 0, ring: -1, s0: 0, s1: 0, t: { x: 0, z: 0 }, name: '', p: null, sign: null, use: use(me, '', () => begin(o)), age: 0 };
    if (id !== 'chope') {
      const l = g.world.stops.filter((s) => { const d = Math.hypot(s.x - g.px, s.z - g.pz); return d > min && d < max && offers.every((q) => Math.hypot(q.x - s.x, q.z - s.z) > 45); }), s = l.length ? pick(l) : null; if (!s || !g.stream.ready(s.x, s.z, 60)) return null; const r = onRing(g, s.x, s.z); if (!r || r.d > 9) return null;
      const dir = g.random() < 0.5 ? 1 : -1, a = r.s + dir * (D.swap ? 3 : 7 + g.random() * 9), b = a + dir * (D.far[0] + g.random() * (D.far[1] - D.far[0])), ring = g.world.rings[r.ring]; if (!ring.closed && (Math.min(a, b) < 1 || Math.max(a, b) > ring.len - 1) || ring.closed && Math.abs(b - a) > ring.len * 0.8) return null;
      if (!walkable(g, r.ring, a, b)) return null; o.ring = r.ring; o.s0 = D.swap ? b : a; o.s1 = D.swap ? a : b; const G = aside(g, r.ring, o.s0, 0.5, 0.8), T = aside(g, r.ring, o.s1, 0.5, id === 'card' || id === 'photo' ? 0 : 0.8); if (!G || !T) return null; Object.assign(o, G); o.t = T; o.name = placeName(T);
    }
    if (D.place && !D.place(o)) return null; o.use = use(o, `Talk to the ${NAME[o.who]}`, () => begin(o)); o.use.first = 0.3; return o;
  }
  const placeName = (q: P2) => { let best = 'the corner there', d = 45; for (const s of g.world.stops) { const e = Math.hypot(s.x - q.x, s.z - q.z); if (e < 14) return 'the bus stop'; } for (const p of g.world.places) { const e = Math.hypot(p.x - q.x, p.z - q.z); if (e < d) { d = e; best = p.name; } } return best; };

  function begin(o: Offer) { if (job || !o.p) return; cur = o; g.audio?.play('objective'); if (o.sign) o.sign.visible = false; o.p.anim = 'idle'; job = DEFS[o.id as ErrandId].start(o, o.p); look(); }
  function remove(o: Offer) { if (o.p) { g.crowd.free(o.p); o.p = null; } if (o.sign) { g.scene.remove(o.sign); o.sign.material.dispose(); o.sign = null; } const i = offers.indexOf(o); if (i >= 0) offers.splice(i, 1); }
  function appear(o: Offer) { if (o.p) return; const p = g.crowd.spawn(o.who, o.seed); if (!p) return; p.x = o.x; p.z = o.z; p.y = floor(g, o.x, o.z, 0.15); p.heading = o.h; p.speed = 0; p.anim = 'wave'; o.p = p; if (!o.sign) g.scene.add((o.sign = mark())); }
  /** The shaft of light over the goal, only while it is some way off. */
  function beam(t: P2 | null) { const k = t ? `${Math.round(t.x)},${Math.round(t.z)}` : ''; if (k === lit) return; lit = k; if (t) g.stream.props.setChunk('foot:goal', 'beacon', [{ x: t.x, y: floor(g, t.x, t.z, 0.15), z: t.z, h: 0, seed: 0.5 }]); else g.stream.props.dropChunk('foot:goal'); }

  function look() {
    const walk = g.view === 'walk';
    if (job) beam(mine?.x !== undefined && cur?.id !== 'photo' && !near(mine as P2, lit ? 9 : 12) && walk && cur?.id !== 'trolley' ? (mine as P2) : null);
    for (const o of [...offers]) { const d = Math.hypot(o.x - g.px, o.z - g.pz); o.age += 0.25; if (o === cur) { if (d > 420) errands.drop(); continue; } if (d > 330 || (o.id === 'umbrella' && g.env.rain < 0.08) || (o.age > 240 && d > 60)) { remove(o); continue; } if (d < 85) appear(o); else if (d > 110 && o.p) { g.crowd.free(o.p); o.p = null; if (o.sign) o.sign.visible = false; } }
    for (let i = gone.length - 1; i >= 0; i--) { const q = gone[i]; q.t += 0.25; if (q.t > 5 && (q.p.anim === 'wave' || q.p.anim === 'angry')) q.p.anim = 'phone'; const d = Math.hypot(q.p.x - g.px, q.p.z - g.pz); if (d > 45 || (q.t > 40 && d > 20)) { const k = town.seated.indexOf(q.p); if (k >= 0) town.seated.splice(k, 1); g.crowd.free(q.p); gone.splice(i, 1); for (const m of kept.splice(0)) g.scene.remove(m); } }
    wait -= 0.25; if (!job && wait <= 0 && offers.length < 3 && g.mode !== 'title') { const ids = (Object.keys(DEFS) as ErrandId[]).filter((k) => !recent.includes(k) && offers.every((o) => o.id !== k)); const wet = g.env.rain > 0.15 && ids.includes('umbrella') && g.random() < 0.4, o = make(wet ? 'umbrella' : pick(ids), 18, offers.length ? 260 : 130); if (o) { offers.push(o); wait = 3; } }
    blips.length = 0; if (!job && (walk || !g.shift.route)) for (const o of offers) blips.push({ x: o.x, z: o.z, kind: 'person', label: DEFS[o.id as ErrandId].call });
  }
  const errands: Errands = {
    blips, offers, get active() { return cur?.id ?? null; }, get goal() { return mine; },
    uses(out) { if (job) { if (job.use) out.push(job.use); } else for (const o of offers) if (o.p) out.push(o.use); },
    look, order, room: (from) => !!litter(from) || !!wash(from),
    update(dt) {
      if (job) { job.tick(dt); if (cur?.p && cur.p.anim !== 'walk' && cur.p.anim !== 'run' && cur.id !== 'photo' && near(cur.p, 9)) face(cur.p, me.x, me.z, dt); }
      for (const o of offers) if (o.p && o !== cur) { const p = o.p, d = Math.hypot(p.x - g.px, p.z - g.pz), show = !job && g.view === 'walk'; p.anim = d < 26 && d > 3 && !job ? 'wave' : 'idle'; if (d < 12) face(p, g.px, g.pz, dt); if (show && d < 12) bubble(g, 'offer' + o.id, p, DEFS[o.id as ErrandId].call); if (o.sign) { const c = Math.hypot(p.x - g.camera.position.x, p.z - g.camera.position.z), k = clamp(c * 0.034, 0.42, 2.1); o.sign.visible = !job && d >= 12 && (g.view === 'walk' || !g.shift.route); o.sign.scale.set(k, k, 1); o.sign.position.set(p.x, p.y + p.height * p.scale + 0.12 + 0.05 * Math.sin(g.time * 3), p.z); } }
      for (const q of gone) if (q.p.anim !== 'dance' && q.p.anim !== 'sit' && Math.hypot(q.p.x - g.px, q.p.z - g.pz) < 9) face(q.p, g.px, g.pz, dt);
    },
    jolt(k) { if (cur?.id === 'kopi') spill += k; },
    drop(quiet) { if (!cur) return; if (!quiet) g.hud.toast('Never mind', 'Somebody else will help', 'info'); finish(); },
    force(id) { errands.drop(true); for (const o of [...offers]) remove(o); for (let i = 0; i < 260; i++) { const o = make(id, 0, 260); if (o) { offers.push(o); appear(o); return o; } } return null; },
  };
  return errands;
}
