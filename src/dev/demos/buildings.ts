// ?d=buildings&spot=chinatown|littleindia|tiongbahru|raffles|orchard  (&detail=0 hides the near layer). x,z of the pictures are metres from the spot's middle.
import * as THREE from 'three';
import type { BuildingDef } from '../../core/types';
import type { Stage } from '../gallery';
import { buildDetail, buildShells, createBuildingMaterials, toGeometry } from '../../world/buildings/index';
import sample from './buildings-sample.json';

type Raw = Omit<BuildingDef, 'ring' | 'holes' | 'seed'> & { ring: number[]; holes: number[][] };
export function demo(s: Stage) {
  const at = (sample as unknown as Record<string, { x: number; z: number; buildings: Raw[]; roads: number[] }>)[s.params.get('spot') || 'chinatown'];
  const defs: BuildingDef[] = at.buildings.map((b) => ({ ...b, seed: (b.id * 2654435761) | 0, ring: Float32Array.from(b.ring), holes: b.holes.map((h) => Float32Array.from(h)) })), roads = Float32Array.from(at.roads);
  const t0 = performance.now(), mat = createBuildingMaterials(s.quality, s.renderer), t1 = performance.now();
  const g = toGeometry(buildShells(defs, at.x, at.z, roads)), t2 = performance.now();
  const m = new THREE.Mesh(g, mat.shell); m.castShadow = m.receiveShadow = true; s.scene.add(m);
  let near = 0, detailMs = 0;
  if (s.params.get('detail') !== '0') { // same reach as the game: what stands within 200 m
    const t3 = performance.now(), dg = toGeometry(buildDetail(defs, at.x, at.z, s.quality.tier, roads, (b) => Math.hypot(b.ring[0] - at.x, b.ring[1] - at.z) < 200)), d = new THREE.Mesh(dg, mat.detail); detailMs = performance.now() - t3;
    d.customDepthMaterial = mat.detailDepth; d.castShadow = d.receiveShadow = true; s.scene.add(d); near = dg.index!.count / 3;
  }
  Object.assign(window, { info: { buildings: defs.length, shellTris: g.index!.count / 3, detailTris: near, detailMs: Math.round(detailMs), paintMs: Math.round(t1 - t0), shellMs: Math.round(t2 - t1) } });
  // a plain street so the pictures have something to stand on
  const p: number[] = []; for (let i = 0; i < roads.length; i += 4) { const [x0, z0, x1, z1] = [roads[i] - at.x, roads[i + 1] - at.z, roads[i + 2] - at.x, roads[i + 3] - at.z], l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (-(z1 - z0) / l) * 3.6, nz = ((x1 - x0) / l) * 3.6; p.push(x0 + nx, 0.02, z0 + nz, x1 + nx, 0.02, z1 + nz, x1 - nx, 0.02, z1 - nz, x0 + nx, 0.02, z0 + nz, x1 - nx, 0.02, z1 - nz, x0 - nx, 0.02, z0 - nz); }
  const rg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); rg.computeVertexNormals(); const rm = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: 0x3f4144, roughness: 0.9, side: THREE.DoubleSide })); rm.receiveShadow = true; s.scene.add(rm);
  s.floor.scale.set(3, 1, 3); (s.floor.material as THREE.MeshStandardMaterial).color.set(0xa39f95);
  const S = 90; Object.assign(s.sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 420 }); s.sun.shadow.mapSize.set(4096, 4096); s.sun.shadow.camera.updateProjectionMatrix();
  const dir = s.sun.position.clone().normalize();
  s.onFrame(() => { const f = s.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(60).add(s.camera.position); s.sun.target.position.set(f.x, 0, f.z); s.sun.position.copy(s.sun.target.position).addScaledVector(dir, 200); });
  s.look([0, 60, 90], [0, 0, 0]);
}
