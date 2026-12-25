// Where the map ends: on land a building-site hoarding with trees behind it (chunk.worker.ts plants them), at the coast open water. Both reach far enough out that nobody sees nothing.
import * as THREE from 'three';
import type { CityWorld } from './world';
import { makeCanvas } from './canvas';

const OUT = 2600 /* metres of land or sea beyond */, LOW = -0.04 /* the streets go on a little way outside */, STEP = 40, GAP = 1.2 /* the hoarding stands so far outside */, TALL = 2.7, PANEL = 48 /* metres of hoarding before the picture repeats */;
const SAYS = ['WORKS IN PROGRESS', 'SORRY FOR THE INCONVENIENCE', 'NEW LINE. NEW STATION. SOON.', 'THE REST OF SINGAPORE: COMING SOON'];

/** Two metal sheets white, two green, a line of words on every second white pair, dirt at the foot. */
function picture(): THREE.Texture {
  const W = 2048, H = 116, c = makeCanvas(W, H), x = c.getContext('2d')!, n = 16, w = W / n;
  for (let i = 0; i < n; i++) { x.fillStyle = i % 4 < 3 ? '#e4e6df' : '#2f7d4f'; x.fillRect(i * w, 0, w, H); }
  for (let i = 0; i < W; i += 8) { x.fillStyle = i % 16 ? 'rgba(0,0,0,.05)' : 'rgba(255,255,255,.06)'; x.fillRect(i, 0, 4, H); }
  x.font = '700 25px "Overpass", "Arial Narrow", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#1d5c38'; SAYS.forEach((s, i) => x.fillText(s, (i * 4 + 1.5) * w, 48, w * 2.8));
  x.fillStyle = '#8a8d86'; x.fillRect(0, 0, W, 4); const g = x.createLinearGradient(0, H - 34, 0, H); g.addColorStop(0, 'rgba(92,74,50,0)'); g.addColorStop(1, 'rgba(92,74,50,.55)'); x.fillStyle = g; x.fillRect(0, H - 34, W, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const mesh = (p: number[], n: number[], uv: number[], m: THREE.Material) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.receiveShadow = true; return o; };

/** What is left of a..b without the gaps. */
function rest(a: number, b: number, cuts: [number, number][]) { let l: [number, number][] = [[a, b]]; for (const [f, t] of cuts) l = l.flatMap(([p, q]): [number, number][] => (t <= p || f >= q ? [[p, q]] : [[p, f], [t, q]])).filter(([p, q]) => q - p > 0.3); return l; }
export function createEdge(world: CityWorld, water: THREE.Material): THREE.Group {
  const B = world.bounds, C = world.cover, land: number[] = [], sea: number[] = [], wall: number[] = [], wn: number[] = [], wuv: number[] = [], group = new THREE.Group(); group.name = 'edge';
  const wet = (x: number, z: number) => { const i = Math.min(C.w - 1, Math.max(0, Math.floor((x - C.x0) / C.step))), j = Math.min(C.h - 1, Math.max(0, Math.floor((z - C.z0) / C.step))); return C.data[j * C.w + i] === 2; };
  const quad = (o: number[], a: number[], b: number[], c: number[], d: number[]) => { for (const q of [a, b, c, a, c, d]) o.push(...q); };
  // each side: start corner, direction along it, direction out of the map
  const sides = [[B.minX, B.minZ, 1, 0, 0, -1, B.maxX - B.minX], [B.maxX, B.minZ, 0, 1, 1, 0, B.maxZ - B.minZ], [B.maxX, B.maxZ, -1, 0, 0, 1, B.maxX - B.minX], [B.minX, B.maxZ, 0, -1, -1, 0, B.maxZ - B.minZ]] as const; let corner = false;
  for (const [x0, z0, dx, dz, nx, nz, L] of sides) {
    const N = Math.ceil(L / STEP), is: boolean[] = []; for (let i = 0; i < N; i++) { let k = 0; for (let q = 0; q < 4; q++) for (const d of [8, 30]) { const s = Math.min(L - 1, (i + (q + 0.5) / 4) * STEP); if (wet(x0 + dx * s - nx * d, z0 + dz * s - nz * d)) k++; } is.push(k > 4); }
    // streets go through a gap: the cars drive on, only the bus turns back
    const cuts: [number, number][] = []; for (const e of world.edges) for (let k = 0; k + 5 < e.pts.length; k += 3) { const o = (i: number) => (e.pts[i] - x0) * nx + (e.pts[i + 2] - z0) * nz - GAP, s = (i: number) => (e.pts[i] - x0) * dx + (e.pts[i + 2] - z0) * dz, a = o(k), b = o(k + 3); if (a > 0 === b > 0) continue; const t = a / (a - b), at = s(k) + (s(k + 3) - s(k)) * t; if (at < 0 || at > L || e.pts[k + 1] + (e.pts[k + 4] - e.pts[k + 1]) * t > TALL) continue; const lean = Math.abs(a - b) / (Math.hypot(e.pts[k + 3] - e.pts[k], e.pts[k + 5] - e.pts[k + 2]) || 1), w = (e.width / 2 + 0.6) / Math.max(0.35, lean); cuts.push([at - w, at + w]); }
    for (let i = 0; i < N; i++) if (is[i] !== is[i - 1] && is[i] !== is[i + 1] && i && i < N - 1) is[i] = is[i - 1]; // no single planks of land in the sea
    for (let i = 0; i < N; i++) {
      const a = i * STEP, b = Math.min(L, a + STEP), P = (s: number, o: number, y: number) => [x0 + dx * s + nx * o, y, z0 + dz * s + nz * o];
      if (is[i]) quad(sea, P(a, 0, -1.8), P(b, 0, -1.8), P(b, OUT, -1.8), P(a, OUT, -1.8)); else {
        quad(land, P(a, 0, LOW), P(b, 0, LOW), P(b, OUT, LOW), P(a, OUT, LOW));
        for (const [f, t] of rest(a, b, cuts)) { quad(wall, P(f, GAP, 0), P(t, GAP, 0), P(t, GAP, TALL), P(f, GAP, TALL)); for (let k = 0; k < 6; k++) wn.push(-nx, 0, -nz); const u = f / PANEL, v = t / PANEL; wuv.push(u, 0, v, 0, v, 1, u, 0, v, 1, u, 1); } }
    }
    const last = is[N - 1], X = x0 + dx * L, Z = z0 + dz * L; corner = last; { const y = corner ? -1.8 : LOW, u = [X, y, Z], v = [X + nx * OUT, y, Z + nz * OUT], w = [X + nx * OUT + dx * OUT, y, Z + nz * OUT + dz * OUT], t = [X + dx * OUT, y, Z + dz * OUT]; quad(corner ? sea : land, u, t, w, v); }
  }
  const up = (p: number[]) => { const n: number[] = []; for (let i = 0; i < p.length; i += 9) { const ux = p[i + 3] - p[i], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vz = p[i + 8] - p[i + 2]; if (uz * vx - ux * vz < 0) { for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; } } n.push(0, 1, 0, 0, 1, 0, 0, 1, 0); } return n; }, flat = (p: number[]) => p.filter((_, i) => i % 3 !== 1);
  if (land.length) { const n = up(land); group.add(mesh(land, n, flat(land), new THREE.MeshStandardMaterial({ color: 0x46552e, roughness: 1 }))); }
  if (sea.length) { const n = up(sea); group.add(mesh(sea, n, flat(sea), water)); }
  if (wall.length) group.add(mesh(wall, wn, wuv, new THREE.MeshStandardMaterial({ map: picture(), roughness: 0.75, side: THREE.DoubleSide })));
  return group;
}
