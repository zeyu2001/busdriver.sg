// The things the street surprises bring, on a bare stage, with the people and cars they belong to. &see=lizard,scooter,wedding,sofa,duck | &run=1 the lizard runs | &rain=1 the scooter's umbrella
import * as THREE from 'three';
import { createCrowd } from '../../actors/crowd';
import { createFleet } from '../../actors/fleet';
import type { Ctx, PedAnim, PedKind } from '../../core/types';
import { createModels } from '../../game/happen/models';
import type { Stage } from '../gallery';

export function demo(s: Stage) {
  const see = (s.params.get('see') ?? 'lizard,scooter,wedding,sofa,duck').split(','), M = createModels(), crowd = createCrowd(s.quality), fleet = createFleet(s.quality), run = s.params.has('run'); s.scene.add(crowd.mesh, fleet.mesh); let X = 0; const w = window as unknown as Record<string, unknown>, tris: Record<string, number> = {}, tick: ((dt: number, t: number) => void)[] = [];
  const who = (kind: PedKind, seed: number, x: number, z: number, h: number, anim: PedAnim, y = 0) => { const q = crowd.spawn(kind, seed)!; Object.assign(q, { x, y, z, heading: h, anim, speed: 0 }); return q; };
  const put = (n: string, o: THREE.Object3D, x: number, z = 0) => { o.position.x = x; o.position.z = z; s.scene.add(o); o.traverse((c) => { const g = (c as THREE.Mesh).geometry; if (g) tris[n] = (tris[n] ?? 0) + (g.index ? g.index.count : g.attributes.position.count) / 3; }); return o; };
  for (const n of see) {
    if (n === 'lizard') { const L = M.lizard(); put(n, L.group, X); let p = 0; tick.push((dt, t) => { p += dt * (run ? 30 : 13); L.pose({ phase: p, stride: run ? 1.7 : 1, look: run ? 0 : 0.7 * Math.sin(t * 0.6), tongue: Math.max(0, Math.sin(t * 5)) * (Math.sin(t * 1.1) > 0 ? 1 : 0) }); }); X += 4; }
    if (n === 'scooter') { const S = M.scooter(); put(n, S.group, X); S.brolly.visible = s.params.has('rain'); const u = who('uncle', +(s.params.get('seed') ?? 1), X, S.seat.z, 0, 'ride', S.seat.y); tick.push((_, t) => { u.anim = t % 6 > 4 ? 'thumb' : 'ride'; }); X += 6; }
    if (n === 'wedding') for (const [i, b] of [true, false].entries()) { const c = fleet.spawn('sedan', 3 + i)!; c.x = X; c.z = 0; put(n, M.ribbons(b), X); X += 3.5; if (b) { const m = who('office_m', 4, X - 1.6, 0, 0, 'lift'), o = put('bouquet', M.bouquet(), m.x, 0.36); o.position.y = 1.0; } }
    if (n === 'sofa') { X += 1; put(n, M.sofa(), X); const u = who('uncle', +(s.params.get('seed') ?? 6), X + 0.55, -0.06, 0, 'sit'); tick.push((_, t) => { u.anim = t % 5 > 3 ? 'peek' : 'sit'; }); who('worker', 2, X + 1.42, 0, -Math.PI / 2, 'lift'); who('worker', 5, X - 1.42, 0, Math.PI / 2, 'lift'); X += 5; }
    if (n === 'duck') { const D = M.duck(); put(n, D.group, X); who('student_m', 3, X + 2.2, 1, 0, 'idle'); X += 5; }
  }
  const mid = (X - 4) / 2; s.look([mid + 3, 2.6, X * 0.9 + 4], [mid, 0.9, 0], 45); const ctx = { scene: s.scene, camera: s.camera, renderer: s.renderer, quality: s.quality } as unknown as Ctx;
  s.onFrame((dt, t) => { for (const f of tick) f(dt, t); crowd.update(dt, ctx); fleet.update(dt, ctx); }); w.__tris = tris; w.M = M; w.THREE = THREE; w.fleet = fleet;
}
