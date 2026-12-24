// Geometry as plain arrays, which can move between a worker and the page without a copy.
import * as THREE from 'three';
export interface Flat { a: Record<string, [THREE.TypedArray, number, boolean]>; i: Uint16Array | Uint32Array | null }
export function flat(g: THREE.BufferGeometry): Flat {
  const a: Flat['a'] = {}; for (const [k, v] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) a[k] = [v.array as THREE.TypedArray, v.itemSize, v.normalized];
  return { a, i: g.index ? (g.index.array as Uint16Array) : null };
}
export function unflat(f: Flat): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(); for (const [k, [a, n, norm]] of Object.entries(f.a)) g.setAttribute(k, new THREE.BufferAttribute(a, n, norm));
  if (f.i) g.setIndex(new THREE.BufferAttribute(f.i, 1)); return g;
}
/** A painted canvas as bytes, and back as a texture with the settings a CanvasTexture has. */
export const pixels = (cv: HTMLCanvasElement) => ({ w: cv.width, h: cv.height, d: new Uint8Array(cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data.buffer) });
export type Pixels = ReturnType<typeof pixels>;
export function picture(p: Pixels, flipY = true): THREE.DataTexture {
  const t = new THREE.DataTexture(p.d as Uint8Array<ArrayBuffer>, p.w, p.h); t.flipY = flipY; t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
