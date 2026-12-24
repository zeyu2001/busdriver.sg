// ?d=marina            all Marina Bay landmarks at their true places round a flat bay
// ?d=marina&id=mbs     one of them; camera positions are then offsets from its centre
// &far=1               the far versions. window.info lists triangles and draw calls per landmark.
import * as THREE from 'three';
import type { Stage } from '../gallery';
import { marina } from '../../world/landmarks/marina';

const BAY: [number, number][] = [[238, 678], [250, 560], [272, 452], [416, 456], [440, 480], [470, 476], [480, 460], [592, 466], [630, 510], [702, 592], [910, 588], [914, 480], [1040, 487], [1340, 500], [1700, 640], [1900, 1000], [1640, 990], [1470, 880], [1300, 850], [1160, 790], [1010, 745], [900, 712], [830, 684], [775, 705], [748, 760], [770, 840], [757, 905], [710, 945], [680, 1000], [672, 1040], [620, 1115], [560, 1175], [520, 1185], [480, 1230], [420, 1260], [330, 1290], [250, 1230], [215, 1170], [190, 1050], [215, 960], [246, 870], [283, 740], [290, 700], [282, 667]];
export function demo(s: Stage) {
  const id = s.params.get('id'), far = s.params.has('far'), list = marina.filter((l) => !id || l.id === id), info: Record<string, { tris: number; calls: number; ms: number }> = {};
  const o = id && list[0] ? list[0] : { x: 0, z: 0 }, world = new THREE.Group(); world.position.set(-o.x, 0, -o.z); s.scene.add(world);
  for (const l of list) {
    const t0 = performance.now(), m = far && l.far ? l.far() : l.build(s.quality), ms = performance.now() - t0; m.position.set(l.x, 0, l.z); world.add(m);
    let tris = 0, calls = 0; m.traverse((c) => { const g = (c as THREE.Mesh).geometry; if (g) { tris += (g.index ? g.index.count : g.attributes.position.count) / 3; calls++; } });
    info[l.id] = { tris, calls, ms: Math.round(ms) };
  }
  (window as unknown as Record<string, unknown>).info = info;
  s.floor.visible = false;
  const land = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x77796f, roughness: 0.95 })); land.position.set(800, -0.06, 800); land.receiveShadow = true;
  const bay = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(BAY.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2f4f52, roughness: 0.18, metalness: 0.3 })); bay.position.y = -0.02;
  world.add(land, bay);
  s.scene.fog = new THREE.Fog((s.scene.background as THREE.Color).clone().lerp(new THREE.Color(0xdfe6ea), 0.35 * (1 - (s.hemi.intensity < 1 ? 1 : 0))), 900, 5200);
  s.camera.near = 0.5; s.camera.updateProjectionMatrix();
  // one shadow map over the thing being looked at
  const S = +(s.params.get('span') ?? 260), c = s.sun.shadow.camera; Object.assign(c, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 1400 }); c.updateProjectionMatrix();
  s.sun.shadow.mapSize.set(4096, 4096); s.sun.shadow.normalBias = 0.4;
  const dir = s.sun.position.clone().normalize(); s.sun.position.copy(dir).multiplyScalar(700);
  if (!id) { s.sun.target.position.set(900, 0, 900); s.sun.position.add(s.sun.target.position); }
  s.look(id ? [-300, 40, 200] : [250, 12, 480], id ? [0, 40, 0] : [950, 90, 1000], 50);
}
