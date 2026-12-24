// ?d=heartland&id=sultan  one landmark with its own centre at the origin. No id: all at true positions. &far=1 shows the distant version.
import * as THREE from 'three';
import type { Stage } from '../gallery';
import { heartland } from '../../world/landmarks/heartland';
export function demo(s: Stage) {
  const id = s.params.get('id'), list = id ? heartland.filter((l) => id.split(',').includes(l.id)) : heartland, far = s.params.has('far'), c = id && list[0] ? list[0] : { x: 0, z: 0, radius: 2600 };
  s.floor.scale.setScalar(id ? 3 : 20); let ms = 0; const rows: Record<string, unknown> = {};
  for (const l of list) {
    const t = performance.now(), o = far && l.far ? l.far() : l.build(s.quality), d = performance.now() - t; ms += d; o.position.set(l.x - c.x, 0, l.z - c.z); s.scene.add(o);
    let tris = 0, calls = 0; o.traverse((m) => { const g = (m as THREE.Mesh).geometry; if (g) { calls++; tris += g.index!.count / 3; } }); rows[l.id] = [calls, tris, Math.round(d)];
  }
  (window as unknown as Record<string, unknown>).rows = rows;
  if (s.params.has('man')) { const [x, z] = s.params.get('man')!.split(',').map(Number), m = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 1.2), new THREE.MeshStandardMaterial({ color: 0xb03030 })); m.position.set(x, 0.85, z); s.scene.add(m); }
  // sun shadow has to cover the whole model
  const S = Math.min(120, c.radius * 1.3); Object.assign(s.sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, far: 900 }); s.sun.position.normalize().multiplyScalar(400); s.sun.shadow.camera.updateProjectionMatrix(); s.sun.shadow.normalBias = 0.08;
  const r = c.radius; s.look([r * 1.5, r, r * 1.8], [0, r * 0.3, 0], 45);
}
