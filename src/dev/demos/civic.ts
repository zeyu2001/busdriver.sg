// ?d=civic            all civic landmarks at their true places (origin = lat 1.2930, lon 103.8520)
// ?d=civic&id=ion     one of them, standing at the origin; id=a,b,c puts several at true offsets from the first; &far=1 shows the far models
import * as THREE from 'three';
import type { Stage } from '../gallery';
import { civic } from '../../world/landmarks/civic';

export function demo(s: Stage) {
  const ids = s.params.get('id')?.split(','), list = ids ? ids.map((i) => civic.find((l) => l.id === i)).filter((l) => !!l) : civic; if (!list.length) { console.error('no such landmark; have', civic.map((l) => l.id).join(' ')); return; }
  const o = ids ? list[0] : { x: 0, z: 0 }, far = s.params.get('far') === '1'; const stats: Record<string, unknown> = {}; const R = ids ? Math.max(...list.map((l) => l.radius + Math.hypot(l.x - o.x, l.z - o.z))) : 2600;
  for (const l of list) {
    const t = performance.now(), g = far ? l.far?.() : l.build(s.quality); if (!g) continue; const ms = performance.now() - t; g.position.set(l.x - o.x, 0, l.z - o.z); s.scene.add(g); let tris = 0, calls = 0;
    g.traverse((m) => { if (m instanceof THREE.Mesh) { calls++; tris += (m.geometry.index?.count ?? 0) / 3; } }); stats[l.id] = [calls, tris, +ms.toFixed(1)];
  }
  (window as unknown as Record<string, unknown>).__civic = stats;
  s.floor.scale.setScalar(ids ? 4 : 30); (s.floor.material as THREE.MeshStandardMaterial).color.set(0x85847f); s.scene.fog = new THREE.Fog(s.scene.background as THREE.Color, 900, 5200);
  const S = Math.min(R * 1.05, 260), c = s.sun.shadow.camera; Object.assign(c, { left: -S, right: S, top: S, bottom: -S, near: 10, far: 1600 }); c.updateProjectionMatrix(); s.sun.position.setLength(800); s.sun.shadow.normalBias = 0.15; s.sun.shadow.mapSize.set(4096, 4096);
  s.look([R * 0.9, R * 0.6, R * 1.1], [0, 15, 0], 45);
}
