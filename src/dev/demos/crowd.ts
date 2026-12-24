// ?d=crowd line-up walking on the spot | &anim=flag any animation | &side=1 seen from the side | &k=auntie six seeds of one kind | &n=150 a street full | &umb=1 umbrellas | &speed=1.2 | &t=2 start this many seconds in | &freeze=1 stop there
import { createCrowd } from '../../actors/crowd';
import { rng } from '../../core/shared';
import type { Ctx, PedAnim, PedKind, PersonHandle } from '../../core/types';
import type { Stage } from '../gallery';

const ALL: PedKind[] = ['uncle', 'auntie', 'pakcik', 'makcik', 'anneh', 'akka', 'student_m', 'student_f', 'nsf', 'office_m', 'office_f', 'tourist', 'rider', 'worker', 'kid', 'police', 'captain'];
export function demo(s: Stage) {
  const p = s.params, t0 = performance.now(), crowd = createCrowd(s.quality), made = performance.now() - t0, w = window as unknown as Record<string, unknown>;
  s.scene.add(crowd.mesh); if (s.quality.shadowSize === 0 || p.has('noshadow')) s.renderer.shadowMap.enabled = false;
  const ctx = { scene: s.scene, camera: s.camera, renderer: s.renderer, quality: s.quality } as unknown as Ctx, people: PersonHandle[] = [], anim = (p.get('anim') ?? 'walk') as PedAnim, n = +(p.get('n') ?? 0), k = p.get('k') as PedKind | null, seed = +(p.get('seed') ?? 1), turn = p.has('side') ? Math.PI / 2 : p.has('back') ? Math.PI : +(p.get('turn') ?? 0);
  const speed = p.has('speed') ? +p.get('speed')! : anim === 'walk' ? 1.25 : anim === 'run' ? 3.2 : 0, add = (kind: PedKind, sd: number, x: number, z: number, h: number, a = anim, v = speed) => { const q = crowd.spawn(kind, sd); if (q) { Object.assign(q, { x, z, heading: h, anim: a, speed: v, umbrella: p.has('umb') }); people.push(q); } return q; };
  if (n) { // people strolling about a square, to weigh the cost and to check that feet hold the ground
    const r = rng(7), mix: PedAnim[] = ['walk', 'walk', 'walk', 'phone', 'idle', 'queue', 'flag', 'angry', 'wave', 'dance', 'run'], R = +(p.get('r') ?? 16);
    for (let i = 0; i < n; i++) { const a = p.has('anim') ? anim : mix[Math.floor(r() * mix.length)], v = a === 'walk' ? 0.9 + r() * 0.6 : a === 'run' ? 3 : a === 'phone' && r() > 0.5 ? 0.8 : 0; add(ALL[i % 16], i + seed, (r() - 0.5) * R * 2, (r() - 0.5) * R * 2, r() * 6.28, a, v); }
    s.onFrame((dt) => { for (const q of people) { q.x += Math.sin(q.heading) * q.speed * dt; q.z += Math.cos(q.heading) * q.speed * dt; if (Math.hypot(q.x, q.z) > R * 1.3) q.heading = Math.atan2(-q.x, -q.z) + 0.4; } }); s.look([0, 5, R * 1.15], [0, 0.6, 0]);
  } else if (k) { for (let i = 0; i < 6; i++) add(k, i + seed, (i - 2.5) * 0.95, 0, turn); s.look([0, 1.3, 7.2], [0, 0.9, 0], 19); }
  else { ALL.forEach((kind, i) => add(kind, seed, (i - 8) * 0.88, 0, turn)); s.look([0, 1.6, 15], [0, 0.92, 0], 20); }
  let ms = 0, f = 0; const step = (dt: number) => { const a = performance.now(); crowd.update(dt, ctx); ms += (performance.now() - a - ms) * (f++ < 30 ? 0.3 : 0.03); w.__crowdMs = ms; };
  for (let t = +(p.get('t') ?? 0); t > 0; t -= 1 / 60) crowd.update(1 / 60, ctx);
  s.onFrame((dt) => step(p.has('freeze') ? 0 : dt));
  Object.assign(w, { crowd, people, __made: made });
}
