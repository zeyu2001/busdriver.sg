// ?d=sky&hour=13&weather=clear|cloudy|drizzle|storm&wet=1&drive=1  A test street: towers from 50 m to 3 km, chrome, plaster, grass, road, water.
import * as THREE from 'three';
import type { Stage } from '../gallery';
import type { Ctx } from '../../core/types';
import { rng } from '../../core/shared';
import { createSky, FAR_SHADOW_LAYER, type WeatherKind } from '../../world/sky';
import { createGround } from '../../world/groundMaterials';
import { createWater } from '../../world/water';

export function demo(s: Stage) {
  s.scene.remove(s.sun, s.sun.target, s.hemi, s.floor); const { scene, renderer: r, camera, quality: q, params } = s;
  const sky = createSky(scene, r, camera, q); sky.setHour(+(params.get('hour') ?? 13)); sky.setWeather((params.get('weather') as WeatherKind) || 'clear', true);
  if (params.has('wet')) sky.env.wet = +params.get('wet')!;
  const g = createGround(q, r), water = createWater(q), R = rng(4);
  const flat = (w: number, d: number, x: number, z: number, y: number, m: THREE.Material, col?: number) => {
    const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z); geo.deleteAttribute('uv');
    if (col !== undefined) { const c = new THREE.Color(col), n = geo.attributes.position.count; geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3)); }
    const o = new THREE.Mesh(geo, m); o.receiveShadow = true; scene.add(o); return o; };
  flat(14, 1200, 0, 0, 0, g.road); flat(5, 1200, 9.5, 0, 0.12, g.walk); flat(5, 1200, -9.5, 0, 0.12, g.walk); flat(60, 1200, 42, 0, 0.1, g.grass); flat(30, 60, -27, 20, 0.12, g.plaza); flat(30, 540, -27, -290, 0.1, g.grass); flat(30, 540, -27, 330, 0.1, g.grass);
  for (const x of [7.08, -7.08]) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 1200).translate(x, 0.055, 0), g.kerb); k.receiveShadow = true; scene.add(k); }
  flat(900, 1200, -495, 0, -1.8, water); { const k = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.4, 1200).translate(-42.2, -0.9, 0), g.concrete); k.receiveShadow = k.castShadow = true; scene.add(k); }
  for (let z = -300; z < 300; z += 6) flat(0.12, 2.4, 0, z, 0.012, g.paint, 0xffffff);
  flat(0.14, 1200, 6.6, 0, 0.012, g.paint, 0xe8b71a); flat(0.14, 1200, 6.35, 0, 0.012, g.paint, 0xe8b71a); flat(0.14, 1200, -6.6, 0, 0.012, g.paint, 0xe8b71a);
  const add = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; scene.add(o); return o; };
  const std = (color: number, roughness = 0.85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  add(new THREE.SphereGeometry(1, 48, 32), std(0xffffff, 0.03, 1), 9.5, 1.2, -6); add(new THREE.SphereGeometry(1, 48, 32), std(0xe9e4d8, 0.9), 9.5, 1.2, -9);
  add(new THREE.BoxGeometry(1.4, 2.6, 1.4), std(0xb5492f), 9.5, 1.42, -12.5); add(new THREE.BoxGeometry(2.5, 3.1, 11), std(0xc62f2a, 0.35), 3.4, 1.9, -19); add(new THREE.BoxGeometry(1.8, 1.4, 4.3), std(0x2f5f9a, 0.3), -3.2, 0.95, -14);
  for (let z = -60; z <= 40; z += 10) { add(new THREE.CylinderGeometry(0.05, 0.06, 7, 8), std(0x8d9296, 0.5, 0.6), 7.6, 3.5, z); add(new THREE.BoxGeometry(0.03, 1, 9.6), std(0xd8dadc), 11.8, 0.62, z + 5).visible = z < -20; }
  const leaf = std(0x4d7a2c, 0.8), bark = std(0x6b5a48);
  for (let i = 0; i < 26; i++) { const z = -150 + i * 11, x = 14.5 + R() * 4; add(new THREE.CylinderGeometry(0.22, 0.34, 5, 8), bark, x, 2.5, z); const c = add(new THREE.IcosahedronGeometry(3.4 + R(), 2).scale(1.15, 0.7, 1.15), leaf, x, 7, z); c.layers.enable(FAR_SHADOW_LAYER); }
  // glass, plaster and HDB-like slabs at growing distance
  const mats = [std(0xe6e0d2), std(0x9fb4c4, 0.12, 0.7), std(0xd9c7a8), std(0x5f7787, 0.1, 0.8), std(0xc9d3d4, 0.6), std(0xb9836a)];
  for (let i = 0; i < 150; i++) { const d = 60 + 2900 * (i / 150) ** 1.35, a = (R() - 0.5) * 2.5, x = Math.sin(a) * d, z = -Math.cos(a) * d; if (Math.abs(x) < 26 || (x < -25 && x > -950 && z > -600)) continue;
    const w = 18 + R() * 26, h = d < 250 ? 14 + R() * 60 : 40 + R() * R() * 230; add(new THREE.BoxGeometry(w, h, 16 + R() * 26), mats[Math.floor(R() * mats.length)], x, h / 2, z).layers.enable(FAR_SHADOW_LAYER); }
  flat(6000, 6000, 0, -3600, -2.2, g.grass);
  s.look([-3, 3.1, 14], [2, 3.4, -30], 60);
  const drive = +(params.get('drive') ?? 0); const f = new THREE.Vector3();
  s.onFrame((dt, t) => { if (drive) { camera.position.z -= drive * dt; if (camera.position.z < -250) camera.position.z = 100; camera.updateMatrixWorld(); }
    camera.getWorldDirection(f); f.y = 0; sky.focus(f.normalize().multiplyScalar(8).add(camera.position).setY(0)); sky.update(dt, { time: t } as Ctx); });
  Object.assign(window, { sky });
}
