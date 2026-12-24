// ?d=bus&kind=double|single|retro&livery=lush&doors=0..1&steer=rad&lights=1&brake=1&ind=-1|1&view=cab (&cockpit=1 adds the cab module)&svc=106&dest=Bukit%20Batok&spin=1&all=1 (every livery in a row)
import * as THREE from 'three';
import type { Stage } from '../gallery';
import type { BusKind } from '../../core/types';
import { G } from '../../core/shared';
import { BUS } from '../../actors/specs';
import { LIVERIES, createBusModel, type LiveryId } from '../../actors/busModel';

export async function demo(s: Stage) {
  const p = s.params, num = (k: string, d: number) => +(p.get(k) ?? d), kind = (p.get('kind') as BusKind) || 'double', night = G.uNight.value > 0.4;
  const make = (livery?: LiveryId) => {
    const b = createBusModel(kind, s.quality); if (livery) b.setLivery(livery);
    b.setDoors(num('doors', 0), num('rear', num('doors', 0))); b.setSteer(num('steer', 0)); b.setWiper(num('wiper', 0)); b.setBlind(p.get('svc') ?? '106', p.get('dest') ?? 'Bukit Batok');
    b.setLights({ head: num('lights', night ? 1 : 0) > 0, brake: num('brake', 0) > 0, indicator: num('ind', 0) as -1 | 0 | 1, blink: true, reverse: num('reverse', 0) > 0, saloon: num('lights', night ? 1 : 0) > 0 }); s.scene.add(b.group); return b;
  };
  if (p.has('all')) (Object.keys(LIVERIES) as LiveryId[]).filter((l) => LIVERIES[l].kinds.includes(kind)).forEach((l, i) => { const b = make(l); b.group.position.set((i % 3) * 9 - 9, 0, Math.floor(i / 3) * -16 + 12); });
  else {
    const b = make((p.get('livery') as LiveryId) || undefined); (window as unknown as Record<string, unknown>).bus = b;
    if (p.has('pitch') || p.has('lean')) b.setBody(num('pitch', 0), num('lean', 0), 0);
    if (p.has('dots')) for (const [list, c] of [[b.seats, 0xff3b30], [b.standing, 0x3080ff], [[b.doorOut.front, b.doorOut.rear], 0xffcc00]] as [THREE.Vector3[], number][]) for (const q of list) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.08), new THREE.MeshBasicMaterial({ color: c })); m.position.copy(q); b.group.add(m); }
    if (p.get('view') === 'cab') { b.setView('cab'); if (p.has('cockpit')) { const { createCockpit } = await import('../../actors/cockpit'); const c = createCockpit(kind, s.quality); b.group.add(c.group); s.onFrame((dt, t) => c.update(dt, t)); } const e = BUS[kind].eye; s.look(e, [e[0], e[1] - 0.1, e[2] + 5], 65); } else s.look([6.5, 2.6, 11.5], [0, 1.9, 1], 45);
    if (p.has('spin')) { let d = 0; s.onFrame((dt, t) => { d += dt * 6; b.setRoll(d); b.setSteer(Math.sin(t) * 0.5); b.setDoors(0.5 - 0.5 * Math.cos(t), 0.5 - 0.5 * Math.cos(t)); b.setWiper(0.5 - 0.5 * Math.cos(t * 3)); b.setBody(Math.sin(t * 2) * 0.012, Math.sin(t * 1.3) * 0.02, 0); }); }
  }
}
