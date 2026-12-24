import * as THREE from 'three';
import type { Stage } from '../gallery';
export function demo(s: Stage) { const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.MeshStandardMaterial({ color: 0x3a9a4a })); m.position.y = 1; m.castShadow = true; s.scene.add(m); }
