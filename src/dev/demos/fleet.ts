// ?d=fleet : every kind parked in rows, some with brake lamps or indicators on. &crowd=1 : 60 driving round to measure. &kind=sedan,suv : only these. &light=1 : headlamps on.
import type { Stage } from '../gallery';
import { createFleet } from '../../actors/fleet';
import type { CarHandle, CarKind, Ctx } from '../../core/types';

const KINDS: CarKind[] = ['sedan', 'hatch', 'mpv', 'suv', 'taxi_blue', 'taxi_yellow', 'taxi_red', 'police', 'van', 'lorry', 'truck', 'cement', 'bus_single', 'bus_double', 'motorbike', 'delivery'];
export function demo(s: Stage) {
  const p = s.params, t0 = performance.now(), fleet = createFleet({ ...s.quality, maxCars: 64 }), hour = +(p.get('hour') ?? 10), lights = p.has('light') || hour > 18.5 || hour < 7;
  Object.assign(window, { fleet, buildMs: Math.round(performance.now() - t0) }); s.scene.add(fleet.mesh);
  const kinds = p.has('kind') ? (p.get('kind')!.split(',') as CarKind[]) : KINDS, cars: CarHandle[] = [], ctx = { camera: s.camera } as Ctx;
  const add = (k: CarKind, seed: number, x: number, z: number, heading: number) => { const c = fleet.spawn(k, seed); if (!c) return null; Object.assign(c, { x, z, heading, headlights: lights, siren: k === 'police' }); cars.push(c); return c; };
  if (p.has('crowd')) {
    for (let i = 0; i < 60; i++) add(i % 3 ? KINDS[i % 8] : KINDS[8 + ((i / 3) % 8)], i + 3, 0, 0, 0);
    s.onFrame((dt, t) => { cars.forEach((c, i) => { const lane = i % 5, r = 22 + lane * 8, v = 7 + lane, a = (Math.floor(i / 5) / 12) * Math.PI * 2 + (t * v) / r; c.x = Math.cos(a) * r; c.z = -Math.sin(a) * r; c.heading = a + Math.PI; c.roll = a * r; c.steer = 2.7 / r; c.brake = (t + i) % 7 < 1.5; c.indicator = i % 4 === 0 ? -1 : 0; }); fleet.update(dt, ctx); });
    s.look([48, 20, 58], [0, 0, 0], 50); return;
  }
  // a row per kind, four seeds side by side; long ones further back
  let z = 0; const seeds = p.has('seeds') ? p.get('seeds')!.split(',').map(Number) : [1, 2, 3, 4];
  for (const k of kinds) { const len = fleet.spawn(k, 1)!, L = len.length, W = len.width; fleet.free(len); z -= L / 2; seeds.forEach((sd, i) => { const c = add(k, sd, (i - (seeds.length - 1) / 2) * (W + 1.1), z, 0); if (!c) return; c.brake = i === 1; c.indicator = i === 2 ? 1 : i === 3 ? -1 : 0; c.steer = i === 3 ? 0.4 : 0; }); z -= L / 2 + 1.6; }
  s.onFrame((dt) => fleet.update(dt, ctx)); s.look([9, 4, 9], [0, 0.6, -4], 45);
}
