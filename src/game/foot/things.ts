// Things carried, chased and found on errands, and the drinks stall. Plain merged shapes with vertex colours, one shared material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { G } from '../../core/shared';

const C = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
type V3 = [number, number, number];
/** Collects painted parts and merges them. */
class Kit {
  private l: THREE.BufferGeometry[] = [];
  add(g: THREE.BufferGeometry, hex: number, at: V3, rot: V3 = [0, 0, 0], sc: V3 | number = 1, shade = 0): this {
    const n = g.index ? g.toNonIndexed() : g; M.compose(V.set(...at), Q.setFromEuler(E.set(...rot, 'YXZ')), typeof sc === 'number' ? S.setScalar(sc) : S.set(...sc)); n.applyMatrix4(M); const c = new Float32Array(n.getAttribute('position').count * 3), nor = n.getAttribute('normal'); C.setHex(hex);
    for (let i = 0; i < c.length / 3; i++) { const k = 1 - shade * (0.5 - 0.5 * nor.getY(i)); c[i * 3] = C.r * k; c[i * 3 + 1] = C.g * k; c[i * 3 + 2] = C.b * k; }
    n.setAttribute('color', new THREE.BufferAttribute(c, 3)); n.deleteAttribute('uv'); this.l.push(n); return this;
  }
  box(hex: number, at: V3, size: V3, rot?: V3) { return this.add(new THREE.BoxGeometry(...size), hex, at, rot, 1, 0.35); }
  ball(hex: number, at: V3, r: V3 | number, seg = 12, rot?: V3) { return this.add(new THREE.SphereGeometry(1, seg, Math.max(6, seg - 4)), hex, at, rot, r, 0.3); }
  rod(hex: number, a: V3, b: V3, r: number, seg = 6, r2 = r) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), g = new THREE.CylinderGeometry(r2, r, L, seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const m = A.add(B).multiplyScalar(0.5); return this.add(g, hex, [m.x, m.y, m.z], [0, 0, 0], 1, 0.25); }
  ring(hex: number, at: V3, R: number, r: number, rot?: V3, sc?: V3) { return this.add(new THREE.TorusGeometry(R, r, 6, 18), hex, at, rot, sc ?? 1, 0.2); }
  mesh(mat: THREE.Material = plain()) { const m = new THREE.Mesh(mergeGeometries(this.l), mat); m.castShadow = true; m.receiveShadow = true; this.l.forEach((g) => g.dispose()); return m; }
}
let shared: THREE.MeshStandardMaterial | null = null;
const plain = () => (shared ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 }));
const picture = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

export type ThingId = 'card' | 'trolley' | 'lion' | 'bag' | 'cup' | 'tissue' | 'tea' | 'packet' | 'news' | 'can' | 'toto' | 'sack' | 'mud';
const made = new Map<ThingId, THREE.Mesh>();
/** A fresh copy that shares geometry and material. Origin: on the ground, or at the grip for the bag, or at the neck for the lion. */
export function thing(id: ThingId): THREE.Mesh { let m = made.get(id); if (!m) made.set(id, (m = BUILD[id]())); return m.clone(); }

const BUILD: Record<ThingId, () => THREE.Mesh> = {
  card() { // twice real size, or nobody finds it
    const k = new Kit(); k.box(0x127a6b, [0, 0, 0], [0.2, 0.126, 0.007]).box(0xf6c343, [0, -0.032, 0], [0.2002, 0.02, 0.0085]).box(0xe8efe9, [-0.055, 0.025, 0], [0.05, 0.036, 0.0085]).ball(0xe8553a, [0.055, 0.022, 0], [0.024, 0.024, 0.0046], 14).box(0xf4f1e6, [0.02, -0.052, 0], [0.13, 0.008, 0.0085]); return k.mesh();
  },
  trolley() { // the plaid market kind, handle towards -Z, so that whoever pushes stands behind it
    const k = new Kit(), red = 0xb3202c, dark = 0x6d1420, navy = 0x22305c, steel = 0x9aa3a8;
    k.box(red, [0, 0.47, 0.02], [0.36, 0.56, 0.28]); for (const x of [-0.1, 0.1]) k.box(navy, [x, 0.47, 0.02], [0.035, 0.562, 0.284]); for (const y of [0.3, 0.47, 0.64]) k.box(dark, [0, y, 0.02], [0.364, 0.035, 0.284]); for (const x of [-0.055, 0.145]) k.box(0xf2d9a0, [x, 0.47, 0.02], [0.008, 0.563, 0.286]);
    k.box(dark, [0, 0.765, 0.03], [0.37, 0.03, 0.3], [0.12, 0, 0]).box(red, [0, 0.46, 0.18], [0.24, 0.22, 0.05]).box(0xf2d9a0, [0, 0.555, 0.207], [0.2, 0.014, 0.004]);
    for (const s of [-1, 1]) { k.rod(steel, [s * 0.15, 0.12, -0.14], [s * 0.15, 1.0, -0.26], 0.011); k.rod(0x23272a, [s * 0.19, 0.09, -0.12], [s * 0.225, 0.09, -0.12], 0.09, 14).rod(steel, [s * 0.225, 0.09, -0.12], [s * 0.23, 0.09, -0.12], 0.045, 10); k.rod(0x23272a, [s * 0.13, 0.035, 0.12], [s * 0.15, 0.035, 0.12], 0.035, 10); }
    k.rod(0x2a2f33, [-0.16, 1.0, -0.26], [0.16, 1.0, -0.26], 0.017, 8).rod(steel, [-0.2, 0.09, -0.12], [0.2, 0.09, -0.12], 0.01);
    for (const [x, z, a, h] of [[-0.09, 0, -0.16, 0.34], [-0.05, 0.05, 0.05, 0.4], [-0.12, 0.06, -0.3, 0.3]] as const) k.rod(0xf1f2dd, [x, 0.72, z], [x + Math.sin(a) * h * 0.5, 0.72 + h * 0.5, z], 0.014).rod(0x4f8b36, [x + Math.sin(a) * h * 0.5, 0.72 + h * 0.5, z], [x + Math.sin(a) * h * 1.3, 0.72 + h, z + 0.05], 0.018, 5, 0.006); // leeks
    k.ball(0xe58a1f, [0.09, 0.8, 0.05], 0.055, 10).ball(0xe9962a, [0.02, 0.79, 0.09], 0.05, 10); return k.mesh();
  },
  lion() { // worn over the head: origin at the neck, looks along +Z
    const k = new Kit(), red = 0xc8101c, gold = 0xf3b61f, fur = 0xfaf4e4, ink = 0x14100f, jade = 0x1c8f62;
    k.ball(red, [0, 0.3, 0.02], [0.34, 0.31, 0.32], 20).ball(gold, [0, 0.46, 0.2], [0.27, 0.16, 0.19], 16).ball(red, [0, 0.17, 0.25], [0.3, 0.1, 0.18], 16); // skull, brow, upper lip
    k.box(0x8a0a12, [0, 0.075, 0.24], [0.44, 0.09, 0.22]).box(fur, [0, 0.105, 0.36], [0.36, 0.035, 0.02]).ball(red, [0, 0.0, 0.24], [0.26, 0.05, 0.17], 14); // mouth, teeth, jaw
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.3; k.ball(fur, [Math.sin(a) * 0.29, -0.045, 0.2 + Math.cos(a) * 0.19], [0.036, 0.075, 0.036], 7); } // beard
    for (const s of [-1, 1]) {
      k.ball(fur, [s * 0.145, 0.375, 0.345], [0.112, 0.112, 0.07], 14).ball(0xffffff, [s * 0.145, 0.38, 0.375], [0.086, 0.086, 0.065], 14).ball(ink, [s * 0.138, 0.375, 0.428], [0.04, 0.04, 0.022], 12).ball(0xffffff, [s * 0.126, 0.392, 0.446], 0.011, 6);
      k.ball(ink, [s * 0.15, 0.49, 0.34], [0.1, 0.02, 0.05], 10, [0.5, 0, s * -0.25]).ball(gold, [s * 0.33, 0.45, -0.02], [0.05, 0.14, 0.1], 10, [0, 0, s * -0.6]).ball(0xf48fa0, [s * 0.35, 0.45, 0.02], [0.028, 0.09, 0.06], 8, [0, 0, s * -0.6]).ball(jade, [s * 0.27, 0.2, 0.2], [0.07, 0.07, 0.06], 10).ball(gold, [s * 0.29, 0.2, 0.225], [0.04, 0.04, 0.045], 8);
      for (let i = 0; i < 4; i++) k.ball(fur, [s * (0.3 + 0.02 * i), 0.33 - i * 0.075, 0.12 - i * 0.05], [0.05, 0.05, 0.05], 7);
    }
    for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 3; k.ball(fur, [Math.sin(a) * 0.3, 0.33 + Math.cos(a) * 0.29, -0.04], 0.052, 7); } // mane
    k.rod(jade, [0, 0.56, 0.1], [0, 0.76, 0.02], 0.055, 9, 0.012).ball(0xdfeef2, [0, 0.52, 0.33], [0.055, 0.055, 0.03], 12).ring(gold, [0, 0.52, 0.335], 0.056, 0.012, [-0.4, 0, 0]).ball(jade, [0, 0.27, 0.42], [0.05, 0.036, 0.04], 10); // horn, mirror, nose
    for (const [x, y] of [[-0.17, 0.66], [0.17, 0.66], [0, 0.63]] as const) { k.rod(ink, [x * 0.8, y - 0.12, 0.16], [x, y, 0.18], 0.005, 4).ball(x ? 0xe8383f : jade, [x, y + 0.02, 0.18], 0.038, 8); }
    for (let i = 0; i < 6; i++) { const y = 0.28 - i * 0.085, z = -0.29 - i * 0.012, w = 0.56 - i * 0.02; k.box(i % 2 ? gold : red, [0, y, z], [w, 0.09, 0.03], [0.1, 0, 0]); k.box(fur, [0, y - 0.045, z - 0.012], [w + 0.02, 0.02, 0.03], [0.1, 0, 0]); } // the tail cloth
    return k.mesh();
  },
  bag() { // kopi peng to go: hangs from a red string, origin where the finger goes
    const k = new Kit(); k.ring(0xd22f27, [0, -0.045, 0], 0.045, 0.0045, [0, 0, 0], [0.7, 1, 1]).add(new THREE.CylinderGeometry(0.042, 0.014, 0.06, 10), 0xe7e2da, [0, -0.115, 0], [Math.PI, 0, 0], 1, 0.2).ball(0x7a4423, [0, -0.205, 0], [0.058, 0.08, 0.044], 12).box(0xc9a078, [0.012, -0.165, 0.02], [0.03, 0.028, 0.028], [0.4, 0.3, 0.2]).box(0xc9a078, [-0.02, -0.17, 0.012], [0.028, 0.026, 0.026], [0.1, 0.8, 0.4]).rod(0xe84a4a, [0.004, -0.2, 0], [0.028, -0.03, 0.01], 0.0045, 6); return k.mesh();
  },
  cup() { // kopi at the table: thick white cup with the green flower, on its saucer
    const k = new Kit(), white = 0xf2efe6, green = 0x2f7a55; k.rod(white, [0, 0, 0], [0, 0.012, 0], 0.05, 16, 0.075).rod(white, [0, 0.012, 0], [0, 0.075, 0], 0.03, 14, 0.045).rod(green, [0, 0.05, 0], [0, 0.058, 0], 0.0405, 14, 0.042).rod(0x5a2f17, [0, 0.0745, 0], [0, 0.0765, 0], 0.041, 14).ring(white, [0.055, 0.045, 0], 0.018, 0.006).rod(0xb9c0c3, [-0.05, 0.02, 0.045], [0.05, 0.024, 0.045], 0.004, 5); return k.mesh();
  },
  tissue() { const k = new Kit(); k.box(0x3d9ad2, [0, 0.016, 0], [0.15, 0.032, 0.1]).box(0xf7fbfd, [0, 0.033, 0], [0.09, 0.003, 0.05]).box(0xf4c838, [0, 0.0335, 0.036], [0.15, 0.002, 0.014]); return k.mesh(); },
  // litter, half as big again as real
  tea() { const k = new Kit(); k.rod(0xc79a6b, [-0.13, 0.066, 0], [0.12, 0.07, 0], 0.05, 14, 0.066).rod(0xf3f0ea, [0.12, 0.07, 0], [0.128, 0.07, 0], 0.07, 14).rod(0xe0559a, [0.1, 0.075, 0.01], [0.24, 0.1, 0.03], 0.011, 7); for (let i = 0; i < 9; i++) k.ball(0x20130d, [-0.12 + (i % 3) * 0.03, 0.03 + (i % 4) * 0.012, -0.036 + (i % 5) * 0.018], 0.013, 6); k.ball(0xc79a6b, [0.2, 0.002, 0.06], [0.1, 0.003, 0.07], 12); return k.mesh(); },
  packet() { const k = new Kit(), w = 0xf4f3ee; k.box(w, [0, 0.03, 0], [0.26, 0.06, 0.24]).box(w, [0, 0.1, -0.15], [0.26, 0.24, 0.025], [-0.35, 0, 0]).box(0xe9dfc2, [0, 0.063, 0.01], [0.21, 0.012, 0.18]).ball(0xe9dfc2, [-0.05, 0.068, 0], [0.05, 0.022, 0.05], 9).box(0xd98b4a, [0.055, 0.074, 0.02], [0.07, 0.014, 0.12], [0, 0.4, 0]).rod(0x5fa24b, [0.0, 0.075, 0.07], [0.0, 0.082, 0.07], 0.03, 12).rod(0xf07a30, [0.1, 0.07, 0.12], [0.16, 0.02, 0.24], 0.008, 5); return k.mesh(); },
  news() { const k = new Kit(); k.box(0xe6e2d6, [0, 0.012, 0], [0.42, 0.02, 0.3]).box(0xdad5c7, [0.03, 0.03, 0.02], [0.4, 0.014, 0.28], [0, 0.18, 0.03]).box(0xb8322b, [-0.0, 0.0385, -0.085], [0.3, 0.003, 0.045], [0, 0.18, 0.03]); for (let i = 0; i < 5; i++) k.box(0x85817a, [0.04, 0.0385, -0.03 + i * 0.032], [0.3 - (i % 2) * 0.05, 0.003, 0.012], [0, 0.18, 0.03]); return k.mesh(); },
  can() { const k = new Kit(); k.rod(0x4a2c6b, [-0.09, 0.05, 0], [0.09, 0.05, 0], 0.05, 16).rod(0xf2c33c, [-0.03, 0.05, 0], [0.03, 0.05, 0], 0.0508, 16).rod(0xc8cdd0, [-0.1, 0.05, 0], [-0.09, 0.05, 0], 0.04, 16, 0.05).rod(0xc8cdd0, [0.09, 0.05, 0], [0.1, 0.05, 0], 0.05, 16, 0.042); return k.mesh(); },
  toto() { const k = new Kit(); k.box(0xf5f1e4, [0, 0.008, 0], [0.24, 0.005, 0.14], [0.03, 0.3, 0]).box(0xd2342c, [-0.02, 0.0115, -0.045], [0.2, 0.004, 0.03], [0.03, 0.3, 0]); for (let i = 0; i < 6; i++) k.ball(0x2f6db0, [-0.075 + i * 0.031, 0.012, 0.02 - i * 0.009], [0.011, 0.003, 0.011], 8); return k.mesh(); },
  mud() { const k = new Kit(), a = 0x5b4630, b = 0x6d563b; k.ball(a, [0, 0, 0], [0.27, 0.19, 0.012], 14).ball(b, [0.17, 0.1, 0], [0.15, 0.12, 0.014], 11).ball(a, [-0.2, 0.09, 0], [0.13, 0.09, 0.013], 10).ball(b, [-0.09, -0.15, 0], [0.15, 0.09, 0.014], 10).ball(a, [0.12, -0.2, 0], [0.035, 0.12, 0.011], 8).ball(b, [-0.16, -0.27, 0], [0.028, 0.1, 0.011], 8).ball(a, [0.34, -0.06, 0], [0.045, 0.045, 0.012], 8).ball(b, [-0.36, -0.03, 0], [0.04, 0.035, 0.012], 8).ball(a, [0.05, 0.27, 0], [0.05, 0.04, 0.012], 8); return k.mesh(); },
  sack() { const k = new Kit(), b = 0x23262b; k.rod(b, [0, -0.4, 0], [0, -0.05, 0], 0.17, 9, 0.03).ball(b, [0, -0.43, 0], [0.175, 0.13, 0.15], 9).ball(0x2b2f35, [0.08, -0.47, 0.05], [0.1, 0.1, 0.1], 7).ball(0x2b2f35, [-0.07, -0.46, -0.05], [0.11, 0.12, 0.1], 7).ball(0x1c1f23, [-0.06, -0.33, 0.07], [0.06, 0.1, 0.05], 6).rod(b, [0, -0.03, 0], [0, 0.04, 0], 0.026, 9, 0.06); return k.mesh(); },
};

/** Something hanging from the captain's right hand, swinging with the steps. */
export function dangle(m: THREE.Object3D, me: { x: number; y: number; z: number; heading: number; speed: number }, t: number) {
  const s = Math.sin(me.heading), c = Math.cos(me.heading), w = Math.sin(t * (me.speed > 2.4 ? 11 : 7)) * Math.min(0.6, me.speed * 0.12); m.position.set(me.x - c * 0.3 + s * 0.12, me.y + 0.86, me.z + s * 0.3 + c * 0.12); m.rotation.set(w, me.heading, w * 0.4);
}

/** Ah Huat's drinks stall. 2.5 m wide, faces +Z, counter front at z = 0.55. Its sign glows at night. */
export function drinksStall(lines: [string, string][]): THREE.Group {
  const k = new Kit(), cream = 0xefe6cf, green = 0x1f6b4a, tile = 0x8fc3ae, steel = 0xb9c0c3; const g = new THREE.Group(); g.name = 'drinks stall';
  k.box(0x8f8d87, [0, 0.02, 0], [2.6, 0.04, 1.9]).box(cream, [0, 0.47, 0.3], [2.5, 0.86, 0.5]).box(steel, [0, 0.925, 0.3], [2.58, 0.05, 0.6]).box(green, [0, 0.09, 0.553], [2.5, 0.12, 0.012]); for (let i = 0; i < 11; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) k.box(tile, [-1.136 + i * 0.2272, 0.29 + j * 0.2, 0.552], [0.215, 0.188, 0.01]); // checked tiles
  k.box(cream, [0, 1.3, -0.86], [2.5, 2.6, 0.06]); for (const x of [-1.22, 1.22]) k.rod(green, [x, 0, 0.5], [x, 2.55, 0.5], 0.032, 8).box(cream, [x, 1.3, -0.5], [0.05, 2.6, 0.72]); for (let i = 0; i < 9; i++) k.box(i % 2 ? 0xf7f3e6 : green, [-1.2 + i * 0.3, 2.62, 0.05], [0.3, 0.035, 2.0], [0.1, 0, 0]).box(i % 2 ? 0xf7f3e6 : green, [-1.2 + i * 0.3, 2.45, 1.045], [0.3, 0.13, 0.02]); // striped awning
  for (const [x, z] of [[0.35, 0.2], [0.62, 0.22]] as const) k.rod(0xc7cdd0, [x, 0.95, z], [x, 1.21, z], 0.085, 14, 0.06).rod(0xc7cdd0, [x, 1.21, z], [x, 1.25, z], 0.066, 12, 0.03).rod(0xb4babd, [x + 0.07, 1.05, z + 0.02], [x + 0.2, 1.2, z + 0.07], 0.014, 6, 0.008).ring(0x2b2622, [x - 0.11, 1.1, z], 0.06, 0.01); // the tall kopi pots
  for (const [x, c] of [[-1.02, 0xf08a1c], [-0.76, 0xf07aa6], [-0.5, 0xcfe08a]] as const) k.box(0x33393c, [x, 0.98, 0.32], [0.21, 0.06, 0.24]).box(c, [x, 1.13, 0.32], [0.185, 0.24, 0.21]).box(0xeef3f4, [x, 1.29, 0.32], [0.2, 0.08, 0.225]).box(0x33393c, [x, 1.345, 0.32], [0.21, 0.03, 0.235]).box(0xe5e8e8, [x, 1.0, 0.47], [0.03, 0.05, 0.06]); // orange, bandung, barley
  for (let i = 0; i < 5; i++) k.rod(i % 2 ? 0xd8dfe2 : 0xc4242b, [-0.22 + i * 0.1, 0.95, 0.12], [-0.22 + i * 0.1, 1.045, 0.12], 0.04, 10).rod(0xf5eee0, [-0.22 + i * 0.1, 0.975, 0.12], [-0.22 + i * 0.1, 1.015, 0.12], 0.0408, 10); // condensed milk
  for (let i = 0; i < 6; i++) k.rod(0xf2efe6, [0.92 + (i % 3) * 0.1, 0.95 + (i > 2 ? 0.07 : 0), 0.36], [0.92 + (i % 3) * 0.1, 1.01 + (i > 2 ? 0.07 : 0), 0.36], 0.03, 9, 0.041).rod(0x2f7a55, [0.92 + (i % 3) * 0.1, 0.99 + (i > 2 ? 0.07 : 0), 0.36], [0.92 + (i % 3) * 0.1, 1.0 + (i > 2 ? 0.07 : 0), 0.36], 0.0405, 9); // cups with the green flower
  k.box(0x8b5f3a, [0, 1.62, -0.72], [2.3, 0.03, 0.22]); for (let i = 0; i < 11; i++) k.rod([0xc4242b, 0xe8b53a, 0x3f7fb5, 0x2f8f5b][i % 4], [-1 + i * 0.2, 1.64, -0.72], [-1 + i * 0.2, 1.64 + 0.13 + (i % 3) * 0.03, -0.72], 0.055, 9);
  g.add(k.mesh());
  const tex = picture(1024, 256, (c) => {
    c.fillStyle = '#7a1e16'; c.fillRect(0, 0, 1024, 256); c.fillStyle = '#5c140e'; c.fillRect(0, 196, 1024, 60); c.strokeStyle = '#f3c552'; c.lineWidth = 8; c.strokeRect(8, 8, 1008, 240); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#ffe9b8'; c.font = '900 92px "Overpass Variable", system-ui, sans-serif'; c.fillText('AH HUAT KOPI', 512, 78, 700);
    c.fillStyle = '#f3c552'; c.font = '700 44px system-ui, sans-serif'; c.fillText('亚发咖啡  Hot & cold drinks', 512, 152, 760); c.fillStyle = '#ffffff'; c.font = '700 34px "Overpass Variable", system-ui, sans-serif'; c.fillText(lines.map(([n, p]) => `${n} ${p}`).join('     '), 512, 222, 970);
    for (const x of [92, 932]) { c.fillStyle = '#f6efdf'; c.beginPath(); c.ellipse(x, 100, 58, 16, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x - 44, 48); c.lineTo(x + 44, 48); c.quadraticCurveTo(x + 40, 100, x, 100); c.quadraticCurveTo(x - 40, 100, x - 44, 48); c.fill(); c.strokeStyle = '#f6efdf'; c.lineWidth = 9; c.beginPath(); c.arc(x + 46, 68, 15, -1.5, 1.8); c.stroke(); c.fillStyle = '#4a2413'; c.beginPath(); c.ellipse(x, 50, 40, 8, 0, 0, 7); c.fill(); }
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.15, roughness: 0.5 }), sign = new THREE.Mesh(new THREE.PlaneGeometry(2.44, 0.61), mat); sign.position.set(0, 2.1, 0.62); sign.rotation.x = 0.06; sign.onBeforeRender = () => { mat.emissiveIntensity = 0.12 + 1.5 * G.uNight.value; };
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.66, 0.06), plain2(0x3b120d)); back.position.set(0, 2.1, 0.58); back.rotation.x = 0.06; back.castShadow = true;
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.03, 0.05), new THREE.MeshBasicMaterial({ color: 0xfff1d0 })); lamp.position.set(0, 2.42, 0.1); g.add(back, sign, lamp);
  g.userData.dispose = () => { g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); if (m.material !== shared) (m.material as THREE.Material).dispose(); } }); tex.dispose(); };
  return g;
}
const plain2 = (hex: number) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6 });

const pin = (map: THREE.Texture, through = false) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: !through, fog: false, toneMapped: false })); s.center.set(0.5, 0); s.renderOrder = 6; return s; };
const plate = (c: CanvasRenderingContext2D, fill: string) => { c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.arc(64, 60, 50, 0, 7); c.fill(); c.fillStyle = fill; c.beginPath(); c.moveTo(48, 92); c.lineTo(64, 122); c.lineTo(80, 92); c.fill(); c.beginPath(); c.arc(64, 54, 48, 0, 7); c.fill(); };
/** The mark over somebody who wants something: a small bubble that keeps its size on screen when far away. */
export const mark = () => pin((markTex ??= picture(128, 128, (c) => { plate(c, '#ffcf5c'); c.fillStyle = '#17211f'; c.beginPath(); c.roundRect(56, 22, 16, 42, 8); c.fill(); c.beginPath(); c.arc(64, 80, 9.5, 0, 7); c.fill(); })));
/** The same over the parked bus. It shows through walls: nobody should have to look for a bus. */
export const busMark = () => pin(picture(128, 128, (c) => { plate(c, '#f7f3e8'); c.beginPath(); c.arc(64, 54, 42, 0, 7); c.fillStyle = '#00694c'; c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(42, 28, 44, 48, 8); c.roundRect(46, 74, 9, 9, 3); c.roundRect(73, 74, 9, 9, 3); c.fill(); c.fillStyle = '#00694c'; c.beginPath(); c.roundRect(47, 38, 34, 18, 3); c.fill(); for (const x of [51, 77]) { c.beginPath(); c.arc(x, 66, 3.6, 0, 7); c.fill(); } }), true);
let markTex: THREE.Texture | null = null;
