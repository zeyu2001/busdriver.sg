// ?d=cockpit&kind=double|single|retro&orn=cat&hour=22&rain=1&wheel=90 (degrees, + = left)&look=yaw,pitch (degrees, + yaw = left)&door=1&speed=38&fov=65&live=1&bus=1 (inside the real shell)
import * as THREE from 'three';
import type { Stage } from '../gallery';
import type { BusKind } from '../../core/types';
import { BUS } from '../../actors/specs';
import { createBusModel } from '../../actors/busModel';
import { COCKPIT_PITCH, createCockpit, type CockpitState, type OrnamentId } from '../../actors/cockpit';

export function demo(s: Stage) {
  const p = s.params, kind = (p.get('kind') as BusKind) || 'double', night = +(p.get('hour') ?? 10) > 19 || +(p.get('hour') ?? 10) < 6.5 ? 1 : 0, rain = +(p.get('rain') ?? 0);
  const t0 = performance.now(), cab = createCockpit(kind, s.quality), built = performance.now() - t0; s.scene.add(cab.group); cab.setOrnament((p.get('orn') as OrnamentId) || 'cat');
  road(s, night); if (p.get('bus')) { const b = createBusModel(kind, s.quality); b.setView('cab'); b.setDoors(p.get('door') === '1' ? 1 : 0, 0); s.scene.add(b.group); }
  const st: CockpitState = { speed: +(p.get('speed') ?? 38), limit: 50, rpm: 0.45, gear: 'D3', airBar: 8.6, doorF: p.get('door') === '1', doorR: false, indicator: +(p.get('ind') ?? 0) as -1 | 0 | 1, blink: true, head: night > 0, wiper01: 0, rain, night, clock: night ? '22:14' : '10:06', service: '106', nextStop: p.get('stop') || 'Dhoby Ghaut Stn Exit B', late: +(p.get('late') ?? 130), pax: 31, bell: p.get('bell') === '1', horn: false };
  const wheel = (+(p.get('wheel') ?? 0) * Math.PI) / 180, wipe = p.get('wipe'); let aim = wheel, shown = 0, live = p.get('live') === '1';
  const eye = new THREE.Vector3(...BUS[kind].eye), look = (yaw: number, pitch: number, fov = +(p.get('fov') ?? 65)) => { const a = (yaw * Math.PI) / 180, b = (pitch * Math.PI) / 180; s.camera.near = 0.05; s.look([eye.x, eye.y, eye.z], [eye.x + Math.sin(a) * Math.cos(b), eye.y + Math.sin(b), eye.z + Math.cos(a) * Math.cos(b)], fov); };
  const [yw, pt] = (p.get('look') ?? `0,${(COCKPIT_PITCH * 180) / Math.PI}`).split(',').map(Number); look(yw, pt);
  s.onFrame((dt, t) => {
    if (live) aim = Math.sin(t * 0.5) * 4.7; shown += Math.max(-5 * dt, Math.min(5 * dt, aim - shown)); cab.setWheel(shown);
    st.wiper01 = wipe !== null ? +wipe : rain > 0 ? 0.5 - 0.5 * Math.cos(t * 3.4) : 0; cab.setState(st);
    cab.jolt(Math.sin(t * 1.3) * 0.9, Math.sin(t * 9) * 0.5, Math.sin(t * 0.7) * 0.8); cab.update(dt, t);
  });
  Object.assign(window, { cab, st, look, setAim: (deg: number) => { aim = (deg * Math.PI) / 180; }, setLive: (v: boolean) => { live = v; }, built });
  console.info('cockpit built in', built.toFixed(0), 'ms');
}

/** A plain street so the view through the glass means something. */
function road(s: Stage, night: number) {
  const g = new THREE.Group(), M = (c: number, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, emissive: e, emissiveIntensity: e ? 1.6 : 0 }), add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  add(new THREE.PlaneGeometry(11, 400).rotateX(-Math.PI / 2), M(0x4a4c4f), -3.2, 0.01, 180); const line = M(0xe8e6dc); for (let i = 0; i < 40; i++) add(new THREE.PlaneGeometry(0.14, 2.6).rotateX(-Math.PI / 2), line, -1.7, 0.02, 2 + i * 7); add(new THREE.PlaneGeometry(0.14, 400).rotateX(-Math.PI / 2), M(0xe3b21f), 1.75, 0.02, 180);
  for (const x of [5, -11]) add(new THREE.BoxGeometry(5.4, 0.16, 400), M(0xa7a49a), x, 0.08, 180);
  const cols = [0xd9c7a5, 0xb7cfc4, 0xe2b7a0, 0xc9c3b4, 0x9fb6c9]; for (let i = 0; i < 22; i++) for (const x of [14, -19]) { const h = 9 + ((i * 7 + (x > 0 ? 3 : 0)) % 5) * 4; add(new THREE.BoxGeometry(12, h, 13), M(cols[(i + (x > 0 ? 1 : 3)) % 5], night ? 0x1a140a : 0), x, h / 2, -20 + i * 14); if (night) for (let k = 0; k < 6; k++) add(new THREE.PlaneGeometry(1.4, 1.2), M(0x111111, k % 3 ? 0xffd9a0 : 0xbfe0ff), x + (x > 0 ? -6.02 : 6.02), 3 + (k % 3) * 3, -24 + i * 14 + Math.floor(k / 3) * 5).rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2; }
  for (let i = 0; i < 18; i++) for (const x of [3.4, -9.6]) { add(new THREE.CylinderGeometry(0.18, 0.26, 4.4, 8), M(0x6b5542), x, 2.2, 8 + i * 13); add(new THREE.IcosahedronGeometry(2.7, 1), M(0x3e6a34), x, 5.6, 8 + i * 13); if (night) add(new THREE.SphereGeometry(0.22, 8, 6), M(0x000000, 0xffb765), x + (x > 0 ? -1.4 : 1.4), 7.2, 14 + i * 13); }
  add(new THREE.BoxGeometry(1.8, 0.8, 4.2), M(0x2b5aa6), -0.4, 0.75, 22); add(new THREE.BoxGeometry(1.5, 0.6, 2.2), M(0x1b2430), -0.4, 1.4, 21.8); for (const x of [-1.05, 0.25]) add(new THREE.BoxGeometry(0.3, 0.14, 0.05), M(0x400505, night ? 0xff2010 : 0), x, 0.85, 19.88);
  s.scene.add(g);
}
