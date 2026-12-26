// What stands along the course on race night: walls with adverts, painted kerbs, arrows at the corners, light towers and the start gate with its five lamps.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeCanvas } from '../../world/canvas';
import type { Course, Spot } from './course';

const FACE = 1.3 /* from the room of a bus to the face of the wall */, TALL = 1.05, ADS = 7;
const AD: [string, string, string, string][] = [['KAYA QUEEN', 'crispy since 1965', '#f6b21b', '#3a1c08'], ['BAS LAH', 'next stop: podium', '#5fae1e', '#ffffff'], ['LEMON CAB', 'cash only', '#f4d21f', '#222222'], ['KOPI-O KOSONG', 'no sugar, no brakes', '#2b1a12', '#f3e6cf'], ['GOH HARDWARE', '& paint', '#c5281c', '#ffffff'], ['BUBBLE BEAR', '50% sugar 100% speed', '#f3a6c0', '#5a2138'], ['CHOPE THIS CORNER', 'with one tissue packet', '#e9f1f4', '#0f5a7a']];
/** One picture for everything: seven adverts, the arrows, plain concrete. */
function sheet(): THREE.Texture {
  const c = makeCanvas(1024, 1152), x = c.getContext('2d')!; x.textAlign = 'center'; x.textBaseline = 'middle';
  AD.forEach(([a, b, back, ink], i) => { const y = i * 128; x.fillStyle = back; x.fillRect(0, y, 1024, 128); x.fillStyle = ink; x.font = '800 74px Overpass, "Arial Narrow", Arial, sans-serif'; x.fillText(a, 512, y + 52, 960); x.font = '600 28px Overpass, Arial, sans-serif'; x.fillText(b, 512, y + 104, 900); });
  x.fillStyle = '#151515'; x.fillRect(0, 896, 1024, 128); x.strokeStyle = '#ffd21c'; x.lineWidth = 30; for (let k = 0; k < 5; k++) { const u = 102 + k * 205; x.beginPath(); x.moveTo(u - 34, 916); x.lineTo(u + 30, 960); x.lineTo(u - 34, 1004); x.stroke(); }
  x.fillStyle = '#8d8f8c'; x.fillRect(0, 1024, 1024, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
class Quads {
  p: number[] = []; n: number[] = []; uv: number[] = [];
  /** Corners a b c d go round against the clock, seen from the side it shows. */
  add(a: number[], b: number[], c: number[], d: number[], n: number[], u: [number, number, number, number]) { this.p.push(...a, ...b, ...c, ...a, ...c, ...d); for (let k = 0; k < 6; k++) this.n.push(...n); const [u0, v0, u1, v1] = u; this.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1); }
  mesh(m: THREE.Material) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; return o; }
}
/** A flat strip of road paint. */
function paint(size: [number, number], draw: (x: CanvasRenderingContext2D) => void, wrapT = false) { const c = makeCanvas(...size); draw(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (wrapT) t.wrapS = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); }

export interface Scenery { group: THREE.Group; /** So many of the five lamps are lit. */ lamps(n: number): void; /** How dark it is, 0..1. */ night(k: number): void; dispose(): void }
export function createScenery(C: Course, floor: (x: number, z: number) => number): Scenery {
  const group = new THREE.Group(), L = C.length, q: Spot = { x: 0, z: 0, heading: 0 }, at = (s: number, lat: number, h: number) => { C.at(s, lat, q); return [q.x, floor(q.x, q.z) + h, q.z]; };
  // ---- walls on both sides, four metres a piece. The adverts read from the road.
  const wall = new Quads(), n = Math.round(L / 4), step = L / n, row = (r: number, a: number, b: number): [number, number, number, number] => [a, 1 - (r * 128 + 126) / 1152, b, 1 - (r * 128 + 2) / 1152];
  for (const side of [1, -1] as const) for (let i = 0; i < n; i++) {
    const s0 = i * step, s1 = s0 + step, room = side > 0 ? C.left : C.right, a0 = (room(s0) + FACE) * side, a1 = (room(s1) + FACE) * side, bend = C.bend((s0 + s1) / 2), out = bend * side < -0.012 /* the outside of a corner: where the bus wants to go */, ad = out ? 7 : Math.floor(i / 2 + (side > 0 ? 0 : 3)) % ADS;
    const A = at(s0, a0, 0), B = at(s1, a1, 0), hx = C.at((s0 + s1) / 2, 0, q).heading, nx = -Math.cos(hx) * side, nz = Math.sin(hx) * side, up = (p: number[], h: number) => [p[0], p[1] + h, p[2]], back = (p: number[]) => [p[0] - nx * 0.45, p[1], p[2] - nz * 0.45], half = i % 2 ? 0.5 : 0;
    // seen from the road, the left wall runs from left to right with s, the right wall the other way
    const u: [number, number] = side > 0 ? [half, half + 0.5] : [half + 0.5, half], [l, r, ul, ur] = side > 0 ? [A, B, u[0], u[1]] : [B, A, 1 - u[0], 1 - u[1]], v = row(ad, ul, ur); if (out) { v[0] = side > 0 ? 0 : 1; v[2] = side > 0 ? 1 : 0; }
    wall.add(l, r, up(r, TALL), up(l, TALL), [nx, 0, nz], v); const bl = back(l), br = back(r), grey = row(8, 0.1, 0.9); wall.add(up(l, TALL), up(r, TALL), up(br, TALL), up(bl, TALL), [0, 1, 0], grey); wall.add(br, bl, up(bl, TALL), up(br, TALL), [-nx, 0, -nz], grey);
  }
  const map = sheet(), wallM = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.75, side: THREE.DoubleSide }), walls = wall.mesh(wallM); walls.castShadow = walls.receiveShadow = true; group.add(walls);
  // ---- red and white kerbs on the inside of the corners, and on the outside behind them
  const kerb = new Quads(); for (const side of [1, -1] as const) for (let i = 0; i < n; i++) { const s0 = i * step, s1 = s0 + step, k = Math.max(...[-10, -4, 0, 4, 10].map((o) => Math.abs(C.bend(s0 + o)))); if (k < 0.012) continue; const room = side > 0 ? C.left : C.right, e = (s: number, w: number) => at(s, (room(s) + FACE - 0.05 - w) * side, 0.03), [a, b, c, d] = side > 0 ? [e(s0, 1.1), e(s1, 1.1), e(s1, 0), e(s0, 0)] : [e(s0, 0), e(s1, 0), e(s1, 1.1), e(s0, 1.1)]; kerb.add(a, b, c, d, [0, 1, 0], [0, 0, 1, 1]); }
  const kerbM = paint([64, 16], (x) => { x.fillStyle = '#d8d6cf'; x.fillRect(0, 0, 64, 16); x.fillStyle = '#b3180f'; x.fillRect(0, 0, 16, 16); x.fillRect(32, 0, 16, 16); }); kerbM.side = THREE.DoubleSide; const kerbs = kerb.mesh(kerbM); kerbs.receiveShadow = true; group.add(kerbs);
  // ---- the start line and the boxes of the grid
  const line = new Quads(), wide = (s: number) => [C.left(s) + FACE, -(C.right(s) + FACE)]; { const [a, b] = wide(0); line.add(at(-0.9, b, 0.035), at(-0.9, a, 0.035), at(0.9, a, 0.035), at(0.9, b, 0.035), [0, 1, 0], [0, 0, 1, 1]); }
  const lineM = paint([256, 32], (x) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#f1f1ec'; x.fillRect(i * 16, j * 16, 16, 16); } }); lineM.side = THREE.DoubleSide; const start = line.mesh(lineM); start.receiveShadow = true; group.add(start);
  // ---- the gate over the start line
  const steel: THREE.BufferGeometry[] = [], box = (x: number, y: number, z: number, h: number, w: number, t: number, d: number) => { const b = new THREE.BoxGeometry(w, t, d); b.rotateY(h); b.translate(x, y, z); steel.push(b); }; const [gl, gr] = wide(0), g0 = at(0, 0, 0), gh = C.at(0, 0, q).heading, mid = (gl + gr) / 2, span = gl - gr + 1.4;
  for (const lat of [gl + 0.7, gr - 0.7]) { const p = at(0, lat, 0); box(p[0], p[1] + 4, p[2], gh, 0.5, 8, 0.5); } const mx = g0[0] + Math.cos(gh) * mid, mz = g0[2] - Math.sin(gh) * mid; box(mx, g0[1] + 8, mz, gh, span + 0.5, 0.4, 0.6); box(mx, g0[1] + 6.2, mz, gh, span + 0.5, 0.25, 0.4);
  const boardC = makeCanvas(1024, 128), bx = boardC.getContext('2d')!; bx.fillStyle = '#101418'; bx.fillRect(0, 0, 1024, 128); bx.fillStyle = '#ffd21c'; bx.font = '800 82px Overpass, "Arial Narrow", Arial, sans-serif'; bx.textAlign = 'center'; bx.textBaseline = 'middle'; bx.fillText('MARINA BAY BUS NIGHT RACE', 512, 70, 980); const boardT = new THREE.CanvasTexture(boardC); boardT.colorSpace = THREE.SRGBColorSpace; boardT.anisotropy = 8;
  const boardM = new THREE.MeshStandardMaterial({ map: boardT, emissiveMap: boardT, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.7 }), sx = Math.sin(gh), sz = Math.cos(gh); for (const f of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(span - 1, 13), Math.min(span - 1, 13) / 8.4), boardM); b.position.set(mx + sx * f * 0.34, g0[1] + 7.1, mz + sz * f * 0.34); b.rotation.y = gh + (f < 0 ? Math.PI : 0); group.add(b); }
  const off = new THREE.MeshBasicMaterial({ color: 0x2a0606 }), lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.35, 0.2) }), disc = new THREE.CircleGeometry(0.52, 24), bulbs = [0, 1, 2, 3, 4].map((i) => { const b = new THREE.Mesh(disc, off), lat = mid + (2 - i) * 1.5; b.position.set(g0[0] + Math.cos(gh) * lat - sx * 0.36, g0[1] + 5.2, g0[2] - Math.sin(gh) * lat - sz * 0.36); b.rotation.y = gh + Math.PI; group.add(b); return b; }); box(mx, g0[1] + 5.2, mz, gh, 7.9, 1.4, 0.3);
  // ---- light towers behind the walls, left and right in turn
  const lampG: THREE.BufferGeometry[] = [], towers = Math.round(L / 54); for (let i = 0; i < towers; i++) { const s = ((i + 0.5) * L) / towers, side = i % 2 ? 1 : -1, lat = ((side > 0 ? C.left(s) : C.right(s)) + FACE + 1) * side, p = at(s, lat, 0), h = C.at(s, 0, q).heading, a = h - (Math.PI / 2) * side; box(p[0], p[1] + 5, p[2], h, 0.24, 10, 0.24); const f = new THREE.PlaneGeometry(3.6, 1.1); f.rotateX(0.5); f.rotateY(a); f.translate(p[0] + Math.sin(a) * 0.25, p[1] + 10, p[2] + Math.cos(a) * 0.25); lampG.push(f); const b = new THREE.BoxGeometry(3.7, 1.2, 0.12); b.rotateX(0.5); b.rotateY(a); b.translate(p[0] + Math.sin(a) * 0.1, p[1] + 10, p[2] + Math.cos(a) * 0.1); steel.push(b); }
  const steelM = new THREE.MeshStandardMaterial({ color: 0x3c4146, roughness: 0.55, metalness: 0.4 }), frame = new THREE.Mesh(mergeGeometries(steel), steelM); frame.castShadow = true; frame.matrixAutoUpdate = false; group.add(frame); const glowM = new THREE.MeshBasicMaterial({ color: 0x9a9a92, side: THREE.DoubleSide }), glow = new THREE.Mesh(mergeGeometries(lampG), glowM); glow.matrixAutoUpdate = false; group.add(glow); for (const b of [...steel, ...lampG]) b.dispose();
  return {
    group, lamps(k) { bulbs.forEach((b, i) => { b.material = i < k ? lit : off; }); }, night(k) { wallM.emissiveIntensity = 0.42 * k; boardM.emissiveIntensity = 0.25 + 0.65 * k; glowM.color.setRGB(0.6 + 5 * k, 0.6 + 4.8 * k, 0.57 + 4.2 * k); },
    dispose() { group.removeFromParent(); group.traverse((o) => { const x = o as THREE.Mesh; if (!x.isMesh) return; x.geometry.dispose(); const y = x.material as THREE.MeshStandardMaterial; y.map?.dispose(); y.dispose(); }); off.dispose(); lit.dispose(); },
  };
}
