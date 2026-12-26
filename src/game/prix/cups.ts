// Giant kopi on the road: drive over one and the bus wakes up. They stand where the quick line does not go, so each one is a small question.
import * as THREE from 'three';
import { G } from '../../core/shared';
import type { Game } from '../api';
import type { Course, Spot } from './course';

const AT = [0.13, 0.225, 0.33, 0.47, 0.585, 0.69, 0.8, 0.93] /* share of the lap */, REST = 14;
export interface Cups { /** The bus is here: did it just drive over one? */ take(s: number, lat: number, half: number, dt: number): boolean; /** Metres to the next one. */ ahead(s: number): number; /** Where the next ones are, for the robot. */ readonly list: { s: number; lat: number; off: number }[]; reset(): void; clear(): void }
export function createCups(g: Game, C: Course): Cups {
  const L = C.length, q: Spot = { x: 0, z: 0, heading: 0 }, group = new THREE.Group(), list = AT.map((f, i) => { const s = f * L, quick = C.line(s), side = quick > 0.5 ? -1 : quick < -0.5 ? 1 : i % 2 ? 1 : -1, room = side > 0 ? C.left(s) : C.right(s); return { s, lat: side * Math.max(0.6, Math.min(room - 0.8, 3.4)), off: 0 }; });
  const lathe = (p: [number, number][]) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), 28), china = new THREE.MeshStandardMaterial({ color: 0xf3efe4, roughness: 0.3, emissive: 0xffe2b0, emissiveIntensity: 0.35, side: THREE.DoubleSide }), kopi = new THREE.MeshStandardMaterial({ color: 0x2a1206, roughness: 0.18, emissive: 0x5a2a0c, emissiveIntensity: 0.6 }), leaf = new THREE.MeshStandardMaterial({ color: 0x1f7a4a, roughness: 0.4, emissive: 0x1f7a4a, emissiveIntensity: 0.5 }), ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.5, 0.35), transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 });
  const geos = [lathe([[0, 0.12], [0.34, 0.12], [0.4, 0.2], [0.56, 0.62], [0.6, 1], [0.55, 1], [0.51, 0.62], [0.36, 0.24], [0, 0.22]]), lathe([[0, 0.9], [0.55, 0.9]]), new THREE.TorusGeometry(0.22, 0.05, 8, 18), lathe([[0.585, 0.7], [0.605, 0.86]]), lathe([[0, 0.05], [0.5, 0.05], [0.86, 0.16], [0.86, 0.12], [0.5, 0], [0, 0]]), new THREE.RingGeometry(1.35, 1.62, 40)];
  const cups = list.map((c) => { const o = new THREE.Group(), body = new THREE.Group(); [geos[0], geos[1], geos[2], geos[3], geos[4]].forEach((x, i) => { const m = new THREE.Mesh(x, i === 1 ? kopi : i === 3 ? leaf : china); if (i === 2) { m.position.set(0.7, 0.62, 0); m.scale.set(1, 1.15, 1); } m.castShadow = i === 0; body.add(m); }); body.scale.setScalar(1.35); o.add(body); const r = new THREE.Mesh(geos[5], ringM); r.rotation.x = -Math.PI / 2; r.position.y = 0.04; o.add(r); C.at(c.s, c.lat, q); o.position.set(q.x, 0, q.z); group.add(o); return { o, body }; }); g.scene.add(group);
  return {
    list, reset() { for (const c of list) c.off = 0; },
    ahead(s) { let m = 1e9; for (const c of list) if (c.off <= 0) m = Math.min(m, (c.s - s + L) % L); return m; },
    take(s, lat, half, dt) {
      let got = false; list.forEach((c, i) => { c.off = Math.max(0, c.off - dt); const u = cups[i], up = c.off <= 0; if (up) { let d = c.s - s; if (d > L / 2) d -= L; if (d < -L / 2) d += L; if (Math.abs(d) < half + 0.8 && Math.abs(c.lat - lat) < 2.15) { c.off = REST; got = true; } } u.o.visible = c.off <= 0; u.body.rotation.y = G.uTime.value * 1.6 + i; u.body.position.y = 0.22 + Math.sin(G.uTime.value * 2.4 + i) * 0.12; }); return got;
    },
    clear() { group.removeFromParent(); for (const x of geos) x.dispose(); for (const m of [china, kopi, leaf, ringM]) m.dispose(); },
  };
}
