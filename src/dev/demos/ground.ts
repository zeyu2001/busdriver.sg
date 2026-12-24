// ?d=ground&view=eye|bus|high&wet=1&hour=10  All ground materials side by side. 1.6 m, 7 m and 60 m views.
import * as THREE from 'three';
import type { Stage } from '../gallery';
import type { Ctx } from '../../core/types';
import { createSky, type WeatherKind } from '../../world/sky';
import { createGround } from '../../world/groundMaterials';

export function demo(s: Stage) {
  s.scene.remove(s.sun, s.sun.target, s.hemi, s.floor); const { scene, renderer: r, camera, quality: q, params } = s;
  const sky = createSky(scene, r, camera, q); sky.setHour(+(params.get('hour') ?? 10)); sky.setWeather((params.get('weather') as WeatherKind) || 'clear', true); if (params.has('wet')) sky.env.wet = +params.get('wet')!;
  const g = createGround(q, r), H = 220;
  const strip = (x0: number, x1: number, y: number, m: THREE.Material, col?: (x: number) => number[]) => {
    const geo = new THREE.PlaneGeometry(x1 - x0, H).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, 0); geo.deleteAttribute('uv');
    if (col) { const p = geo.attributes.position; geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => col(p.getX(i))).flat(), 3)); }
    const o = new THREE.Mesh(geo, m); o.receiveShadow = true; scene.add(o); return o; };
  const lin = (hex: number) => new THREE.Color(hex).toArray();
  strip(-10.5, 0, 0, g.road, (x) => [(3 - (x + 10.5) / 3.5) / 16, 1, 0]); strip(0, 10.5, 0, g.road); // left half with lane data, right half plain
  strip(10.8, 16, 0.14, g.walk, (x) => [x > 15 ? 1 : 0, 0, 0]); strip(16, 26, 0.14, g.plaza); strip(26, 60, 0.12, g.grass); strip(-60, -10.8, 0.12, g.grass);
  for (const x of [-10.65, 10.65]) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, H).translate(x, 0, 0), g.kerb); k.receiveShadow = true; scene.add(k); }
  const mark = (x: number, z: number, w: number, d: number, c: number) => { const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), at = geo.attributes.position; geo.deleteAttribute('uv'); geo.setAttribute('aEdge', new THREE.Float32BufferAttribute(Array.from({ length: 4 }, (_, i) => [at.getX(i), w / 2, d / 2 + at.getZ(i), d / 2 - at.getZ(i)]).flat(), 4)); geo.translate(x, 0.01, z); geo.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: 4 }, () => lin(c)).flat(), 3)); const o = new THREE.Mesh(geo, g.paint); o.receiveShadow = true; scene.add(o); };
  for (let z = -108; z < 108; z += 6) for (const x of [-7, -3.5, 3.5, 7]) mark(x, z, 0.12, 2.6, 0xf2f2ee);
  mark(0, 0, 0.14, H, 0xf2f2ee); for (const x of [10.2, 9.95, -10.2]) mark(x, 0, 0.12, H, 0xe6b012); mark(-8.75, 14, 2.8, 7, 0xa8322a);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3, 40).translate(27, 1.5, -30), g.concrete); wall.castShadow = wall.receiveShadow = true; scene.add(wall);
  for (const [x, z, h] of [[8, -8, 3], [13, -4, 2.4], [22, -10, 4], [-14, -6, 5]] as const) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.2, h, 1.2), new THREE.MeshStandardMaterial({ color: 0xd8d0c0 })); b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; scene.add(b); }
  const v = params.get('view') || 'eye'; if (v === 'high') s.look([-10, 60, 50], [4, 0, -20], 50); else if (v === 'bus') s.look([2, 7, 14], [5, 0, -8], 55); else s.look([9, 1.6, 6], [12, 0, -4], 55);
  const f = new THREE.Vector3();
  s.onFrame((dt, t) => { camera.getWorldDirection(f); f.y = 0; sky.focus(f.multiplyScalar(6).add(camera.position).setY(0)); if (params.has('wet')) sky.env.wet = +params.get('wet')!; sky.update(dt, { time: t } as Ctx); });
  Object.assign(window, { sky });
}
