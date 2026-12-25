// Where the map ends: on land a building-site hoarding with trees behind it (chunk.worker.ts plants them), at the coast open water. Both reach far enough out that nobody sees nothing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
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
/** The board over a street that leaves the map: the reason why a bus stops there. */
function board(): THREE.Texture {
  const c = makeCanvas(1024, 160), x = c.getContext('2d')!; x.fillStyle = '#f08a1d'; x.fillRect(0, 0, 1024, 160); x.strokeStyle = '#1b1b1b'; x.lineWidth = 8; x.strokeRect(10, 10, 1004, 140); x.fillStyle = '#1b1b1b'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '800 74px "Overpass", "Arial Narrow", Arial, sans-serif'; x.fillText('ALL BUSES TURN BACK HERE', 512, 62, 940); x.font = '600 38px "Overpass", Arial, sans-serif'; x.fillText('New line coming soon. Cars only.', 512, 121, 900); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** The edge of a wood from far away: crowns over crowns, darker towards the ground. Sixty metres, then again. */
function wood(): THREE.Texture {
  const W = 1024, H = 256, c = makeCanvas(W, H), x = c.getContext('2d')!, R = (n: number) => { const h = Math.sin(n * 127.1) * 43758.5453; return h - Math.floor(h); };
  for (let row = 0; row < 5; row++) for (let i = 0; i < 26; i++) { const k = row * 97 + i, cx = ((i + R(k)) / 26) * W, cy = 78 + row * 34 + R(k + 0.3) * 34, r = 26 + R(k + 0.7) * 24, t = 0.62 + R(k + 0.5) * 0.5 - row * 0.09; for (const o of [-W, 0, W]) for (let q = 0; q < 34; q++) { const a = R(k * 3 + q) * 6.283, d = Math.sqrt(R(k * 5 + q + 0.1)) * r, px = cx + o + Math.cos(a) * d * 1.25, py = cy + Math.sin(a) * d * 0.8, l = t * (1.12 - 0.5 * ((py - cy) / r + 0.5)) * (0.85 + 0.3 * R(k * 7 + q)); if (px < -20 || px > W + 20) continue; x.fillStyle = `rgb(${58 * l | 0},${82 * l | 0},${38 * l | 0})`; x.beginPath(); x.ellipse(px, py, 5 + 7 * R(q + k), 4 + 5 * R(q * 2 + k), a, 0, 6.3); x.fill(); } }
  x.fillStyle = 'rgb(26,34,20)'; x.fillRect(0, 214, W, 42); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const mesh = (p: number[], n: number[], uv: number[], m: THREE.Material) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const o = new THREE.Mesh(g, m); o.matrixAutoUpdate = false; o.receiveShadow = true; return o; };

/** What is left of a..b without the gaps. */
function rest(a: number, b: number, cuts: [number, number][]) { let l: [number, number][] = [[a, b]]; for (const [f, t] of cuts) l = l.flatMap(([p, q]): [number, number][] => (t <= p || f >= q ? [[p, q]] : [[p, f], [t, q]])).filter(([p, q]) => q - p > 0.3); return l; }
export function createEdge(world: CityWorld, water: THREE.Material): THREE.Group {
  const B = world.bounds, C = world.cover, land: number[] = [], sea: number[] = [], wall: number[] = [], wn: number[] = [], wuv: number[] = [], group = new THREE.Group(); group.name = 'edge';
  const wet = (x: number, z: number) => { const i = Math.min(C.w - 1, Math.max(0, Math.floor((x - C.x0) / C.step))), j = Math.min(C.h - 1, Math.max(0, Math.floor((z - C.z0) / C.step))); return C.data[j * C.w + i] === 2; };
  const quad = (o: number[], a: number[], b: number[], c: number[], d: number[]) => { for (const q of [a, b, c, a, c, d]) o.push(...q); };
  // each side: start corner, direction along it, direction out of the map
  const sign: number[] = [], sn: number[] = [], suv: number[] = [], posts: THREE.BufferGeometry[] = []; const BOARD = 9 /* metres wide */, tar: number[] = [], far: number[] = [], fn: number[] = [], fuv: number[] = [];
  const sides = [[B.minX, B.minZ, 1, 0, 0, -1, B.maxX - B.minX], [B.maxX, B.minZ, 0, 1, 1, 0, B.maxZ - B.minZ], [B.maxX, B.maxZ, -1, 0, 0, 1, B.maxX - B.minX], [B.minX, B.maxZ, 0, -1, -1, 0, B.maxZ - B.minZ]] as const; let corner = false;
  for (const [x0, z0, dx, dz, nx, nz, L] of sides) {
    const N = Math.ceil(L / STEP), is: boolean[] = []; for (let i = 0; i < N; i++) { let k = 0; for (let q = 0; q < 4; q++) for (const d of [8, 30]) { const s = Math.min(L - 1, (i + (q + 0.5) / 4) * STEP); if (wet(x0 + dx * s - nx * d, z0 + dz * s - nz * d)) k++; } is.push(k > 4); }
    // streets go through a gap: the cars drive on, only the bus turns back
    const cuts: [number, number][] = [], gates: [number, number, number][] = []; for (const e of world.edges) for (let k = 0; k + 5 < e.pts.length; k += 3) { const o = (i: number) => (e.pts[i] - x0) * nx + (e.pts[i + 2] - z0) * nz - GAP, s = (i: number) => (e.pts[i] - x0) * dx + (e.pts[i + 2] - z0) * dz, a = o(k), b = o(k + 3); if (a > 0 === b > 0) continue; const t = a / (a - b), at = s(k) + (s(k + 3) - s(k)) * t; if (at < 0 || at > L) continue; const y = e.pts[k + 1] + (e.pts[k + 4] - e.pts[k + 1]) * t, lean = Math.abs(a - b) / (Math.hypot(e.pts[k + 3] - e.pts[k], e.pts[k + 5] - e.pts[k + 2]) || 1), w = (e.width / 2 + 0.6) / Math.max(0.35, lean); if (e.cls !== 7) gates.push([at - w, at + w, y]); if (y <= TALL) cuts.push([at - w, at + w]); }
    // one gate over all lanes that lie side by side
    gates.sort((p, q) => p[0] - q[0]); for (let i = 1; i < gates.length; i++) if (gates[i][0] < gates[i - 1][1] + 2 && Math.abs(gates[i][2] - gates[i - 1][2]) < 1) { gates[i - 1][1] = Math.max(gates[i - 1][1], gates[i][1]); gates.splice(i--, 1); }
    for (const [f, t, y] of gates) { const G = (s: number, h: number, o = 0.4) => [x0 + dx * s + nx * o, y + h, z0 + dz * s + nz * o], m = (f + t) / 2, n = Math.max(1, Math.floor((t - f) / (BOARD * 1.9))), wide = Math.min(BOARD, (t - f) / n - 0.3), tall = wide * 0.156; for (let i = 0; i < n; i++) { const c = f + ((i + 0.5) * (t - f)) / n; quad(sign, G(c - wide / 2, 5.3), G(c + wide / 2, 5.3), G(c + wide / 2, 5.3 + tall), G(c - wide / 2, 5.3 + tall)); for (let k = 0; k < 6; k++) sn.push(-nx, 0, -nz); suv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1); }
      const box = (s: number, h: number, a: number, b: number) => { const p = G(s, h, 0.62), q = new THREE.BoxGeometry(dx ? a : 0.28, b, dx ? 0.28 : a); q.translate(p[0], p[1], p[2]); posts.push(q); }; box(f - 0.1, 3.4, 0.3, 6.8); box(t + 0.1, 3.4, 0.3, 6.8); box(m, 5.45, t - f, 0.22); box(m, 6.6, t - f, 0.22); }
    for (let i = 0; i < N; i++) if (is[i] !== is[i - 1] && is[i] !== is[i + 1] && i && i < N - 1) is[i] = is[i - 1]; // no single planks of land in the sea
    for (let i = 0; i < N; i++) {
      const a = i * STEP, b = Math.min(L, a + STEP), P = (s: number, o: number, y: number) => [x0 + dx * s + nx * o, y, z0 + dz * s + nz * o];
      if (is[i]) quad(sea, P(a, 0, -1.8), P(b, 0, -1.8), P(b, OUT, -1.8), P(a, OUT, -1.8)); else {
        quad(land, P(a, 0, LOW), P(b, 0, LOW), P(b, OUT, LOW), P(a, OUT, LOW));
        for (const [o, h, m] of [[118, 15, 0], [170, 21, 0.37]]) { quad(far, P(a, o, LOW), P(b, o, LOW), P(b, o, h), P(a, o, h)); for (let k = 0; k < 6; k++) fn.push(-nx * 0.6, 0.8, -nz * 0.6); const u = a / 62 + m, v = b / 62 + m; fuv.push(u, 0, v, 0, v, 1, u, 0, v, 1, u, 1); }
        for (const [f, t] of rest(a, b, cuts)) { quad(wall, P(f, GAP, 0), P(t, GAP, 0), P(t, GAP, TALL), P(f, GAP, TALL)); for (let k = 0; k < 6; k++) wn.push(-nx, 0, -nz); const u = f / PANEL, v = t / PANEL; wuv.push(u, 0, v, 0, v, 1, u, 0, v, 1, u, 1); } }
    }
    const last = is[N - 1], X = x0 + dx * L, Z = z0 + dz * L; corner = last; { const y = corner ? -1.8 : LOW, u = [X, y, Z], v = [X + nx * OUT, y, Z + nz * OUT], w = [X + nx * OUT + dx * OUT, y, Z + nz * OUT + dz * OUT], t = [X + dx * OUT, y, Z + dz * OUT]; quad(corner ? sea : land, u, t, w, v); }
  }
  // the streets go on until the wood hides them: along the map's own lines first, then straight on
  const outside = (x: number, z: number) => Math.max(B.minX - x, x - B.maxX, B.minZ - z, z - B.maxZ), strip = (ax: number, az: number, bx: number, bz: number, y: number, w: number) => { const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) return; const sx = ((bz - az) / L) * w, sz = (-(bx - ax) / L) * w; quad(tar, [ax + sx, y, az + sz], [bx + sx, y, bz + sz], [bx - sx, y, bz - sz], [ax - sx, y, az - sz]); };
  world.edges.forEach((e, i) => { if (e.cls === 7) return; const p = e.pts, n = p.length, y = 0.004 + (i % 7) * 0.002, w = e.width / 2; for (let k = 0; k + 5 < n; k += 3) { if (p[k + 1] > 0.6 || p[k + 4] > 0.6) continue; let ax = p[k], az = p[k + 2], bx = p[k + 3], bz = p[k + 5]; const a = outside(ax, az), b = outside(bx, bz); if (a <= 0 && b <= 0) continue; if (a < 0) { const t = a / (a - b); ax += (bx - ax) * t; az += (bz - az) * t; } else if (b < 0) { const t = b / (b - a); bx += (ax - bx) * t; bz += (az - bz) * t; } strip(ax, az, bx, bz, y, w); }
    for (const [k, q, node] of [[0, 3, e.a], [n - 3, n - 6, e.b]]) { const o = outside(p[k], p[k + 2]); if (o < -2 || p[k + 1] > 0.6 || world.nodes[node].edges.length > 1) continue; const dx = p[k] - p[q], dz = p[k + 2] - p[q + 2], L = Math.hypot(dx, dz) || 1; if (outside(p[k] + (dx / L) * 20, p[k + 2] + (dz / L) * 20) < o + 6) continue; strip(p[k], p[k + 2], p[k] + (dx / L) * 175, p[k + 2] + (dz / L) * 175, y, w); } });
  const up = (p: number[]) => { const n: number[] = []; for (let i = 0; i < p.length; i += 9) { const ux = p[i + 3] - p[i], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vz = p[i + 8] - p[i + 2]; if (uz * vx - ux * vz < 0) { for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; } } n.push(0, 1, 0, 0, 1, 0, 0, 1, 0); } return n; }, flat = (p: number[]) => p.filter((_, i) => i % 3 !== 1);
  if (land.length) { const n = up(land); group.add(mesh(land, n, flat(land), new THREE.MeshStandardMaterial({ color: 0x46552e, roughness: 1 }))); }
  if (sea.length) { const n = up(sea); group.add(mesh(sea, n, flat(sea), water)); }
  if (tar.length) { const n = up(tar); group.add(mesh(tar, n, flat(tar), new THREE.MeshStandardMaterial({ color: 0x35363a, roughness: 0.95 }))); }
  if (far.length) { const m = mesh(far, fn, fuv, new THREE.MeshStandardMaterial({ map: wood(), alphaTest: 0.5, roughness: 1, side: THREE.DoubleSide })); m.receiveShadow = false; group.add(m); }
  if (sign.length) { group.add(mesh(sign, sn, suv, new THREE.MeshStandardMaterial({ map: board(), roughness: 0.6, side: THREE.DoubleSide }))); const p = new THREE.Mesh(mergeGeometries(posts), new THREE.MeshStandardMaterial({ color: 0x9a9f9c, roughness: 0.6, metalness: 0.3 })); p.castShadow = p.receiveShadow = true; p.matrixAutoUpdate = false; group.add(p); }
  if (wall.length) group.add(mesh(wall, wn, wuv, new THREE.MeshStandardMaterial({ map: picture(), roughness: 0.75, side: THREE.DoubleSide })));
  return group;
}
