// Ordinary buildings: ~12,000 real footprints turned into walls, roofs and shopfronts.
// buildShells / buildDetail are pure (typed arrays in and out) and run in a Web Worker. createBuildingMaterials and toGeometry belong to the main thread.
import * as THREE from 'three';
import type { Quality } from '../../core/types';
import { createDetail, createShell } from './material';
export { buildDetail } from './detail';
export { buildShells } from './shell';

/** `normal` comes 4 to a vertex (padding), `sphere` is centre + radius. */
export interface GeoArrays { position: Float32Array; normal: Int8Array | Float32Array; index: Uint32Array; [extra: string]: ArrayBufferView }

/** `detailDepth` goes into mesh.customDepthMaterial of detail meshes, so leaves and washing cast cut-out shadows. */
export function createBuildingMaterials(q: Quality, r: THREE.WebGLRenderer): { shell: THREE.Material; detail: THREE.Material; detailDepth: THREE.Material } {
  return { shell: createShell(q, r), ...createDetail(q, r) };
}
export function toGeometry(a: GeoArrays): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), s = a.sphere as Float32Array | undefined;
  for (const [k, v] of Object.entries(a)) {
    if (k === 'index') g.setIndex(new THREE.BufferAttribute(v as Uint32Array, 1));
    else if (k !== 'sphere') { const n = k === 'position' ? 3 : k === 'uv' ? 2 : 4; g.setAttribute(k, new THREE.BufferAttribute(v as THREE.TypedArray, n, !(v instanceof Float32Array))); }
  }
  if (s) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(s[0], s[1], s[2]), s[3]); else g.computeBoundingSphere();
  return g;
}
