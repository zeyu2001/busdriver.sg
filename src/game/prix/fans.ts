// People behind the walls. Two dozen of them line the course: whoever is out of sight behind the bus turns up again further on.
import type { PedAnim, PedKind, PersonHandle } from '../../core/types';
import type { Game } from '../api';
import type { Sounds } from '../happen/sound';
import type { Course, Spot } from './course';

const KINDS: PedKind[] = ['uncle', 'auntie', 'student_m', 'student_f', 'office_m', 'office_f', 'tourist', 'makcik', 'pakcik', 'kid', 'nsf', 'akka', 'anneh'], DO: PedAnim[] = ['wave', 'wave', 'dance', 'phone', 'wave', 'flag', 'thumb', 'idle'], PACK = 6, EVERY = 62 /* metres between two groups */;
export interface Fans { /** s = where the bus is on the lap. */ step(s: number, dt: number): void; clear(): void }
export function createFans(g: Game, C: Course, sound: Sounds): Fans {
  const L = C.length, W = g.world, q: Spot = { x: 0, z: 0, heading: 0 }, out = { x: 0, z: 0, nx: 0, nz: 0, hit: null as never }, packs: { k: number; x: number; z: number; yell: number; l: PersonHandle[] }[] = [], most = g.quality.tier === 'low' ? 3 : g.quality.tier === 'mid' ? 5 : 7, n = Math.floor(L / EVERY); let t = 0;
  const drop = (i: number) => { for (const p of packs[i].l) g.crowd.free(p); packs.splice(i, 1); };
  function fill(k: number) {
    const side = k % 2 ? 1 : -1, s0 = (k * L) / n, l: PersonHandle[] = []; let cx = 0, cz = 0;
    for (let i = 0; i < PACK; i++) { const s = s0 + i * 1.05 + g.random() * 0.4, room = (side > 0 ? C.left(s) : C.right(s)) + 1.3, lat = side * (room + 1.15 + (i % 2) * 0.8 + g.random() * 0.3); C.at(s, lat, q); if (W.surface(q.x, q.z, 0) === 'water' || W.pushOut(q.x, q.z, 0.2, 0.3, out as never)) continue; const p = g.crowd.spawn(KINDS[Math.floor(g.random() * KINDS.length)], Math.floor(g.random() * 9999)); if (!p) break; p.x = q.x; p.z = q.z; p.y = W.groundY(q.x, q.z, 0); p.heading = q.heading - (Math.PI / 2) * side + (g.random() - 0.5) * 0.7; p.speed = 0; p.anim = DO[Math.floor(g.random() * DO.length)]; p.visible = true; cx = q.x; cz = q.z; l.push(p); }
    packs.push({ k, x: cx, z: cz, yell: 0, l });
  }
  return {
    step(s, dt) {
      for (const p of packs) { p.yell -= dt; if (p.l.length && p.yell <= 0 && Math.hypot(p.x - g.px, p.z - g.pz) < 34) { p.yell = 7; sound.at('cheer', p.x, 1.6, p.z, 0.9); } }
      if ((t -= dt) > 0) return; t = 0.25; const here = (s / L) * n; const need: number[] = []; for (let i = -1; need.length < most; i++) need.push((((Math.floor(here) + i) % n) + n) % n);
      for (let i = packs.length - 1; i >= 0; i--) if (!need.includes(packs[i].k)) drop(i); const k = need.find((x) => !packs.some((p) => p.k === x)); if (k !== undefined) fill(k); // one group at a time
    },
    clear() { while (packs.length) drop(0); },
  };
}
