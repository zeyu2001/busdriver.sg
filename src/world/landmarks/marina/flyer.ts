// The Singapore Flyer: 150 m wheel on two columns over a three-storey terminal. The wheel turns in the vertex shader and its capsules stay level.
import * as THREE from 'three';
import type { LandmarkDef } from '../../../core/types';
import { GLASS, Geo, LEAF, LM, PANEL, PLAIN, ccw, inset, type Lod, type P2, type V } from './kit';

const D: P2 = [0.788, -0.615], A: P2 = [0.615, 0.788], HUB = 88, R = 74, W = 2.3, CAPS = 28, TAU = Math.PI * 2;   // wheel plane, axle, hub height, rim radius, half rim width
const P = (r: number, a: number, w: number): V => [D[0] * r * Math.cos(a) + A[0] * w, r * Math.sin(a), D[1] * r * Math.cos(a) + A[1] * w];
/** Lights run red, magenta, violet, blue and back round the rim. */
const hue = (a: number) => { const t = (1 - Math.cos(a - 0.9)) / 2; return new THREE.Color().setHSL((0.98 - 0.36 * t) % 1, 1, 0.47).getHex(THREE.SRGBColorSpace); };

function wheel(d: Lod): THREE.Object3D {
  const g = new Geo(), n = d === 2 ? 112 : d === 1 ? 56 : 28, k = d === 2 ? 8 : d === 1 ? 5 : 3, step = d === 2 ? 1 : 2; g.hub = [0, 0, 0, 1];
  for (const w of d ? [-W, W] : [0]) for (let s = 0; s < 14; s++) {   // painted arc by arc so the lights change colour
    const q: V[] = [], m = n / 14; for (let i = 0; i <= m; i++) q.push(P(R, ((s + i / m) / 14) * TAU, w));
    g.paint(0xe9ebea, { rough: 0.4, metal: 0.1, pat: PLAIN, glow: hue((s / 14) * TAU), gk: 0.45 }).tube(q, d ? 0.62 : 1.1, k);
  }
  if (d) {
    for (let i = 0; i < 112; i += step) { const a = (i / 112) * TAU, b = ((i + step) / 112) * TAU; g.paint(0xdfe2e1, { rough: 0.45, glow: hue(a), gk: 0.24 }).tube([P(R, a, -W), P(R, a, W)], 0.17, 4); if (d === 2) g.tube([P(R, a, i % 2 ? W : -W), P(R, b, i % 2 ? -W : W)], 0.11, 3); }
    g.paint(0xaeb4b6, { rough: 0.4, metal: 0.4, glow: 0xb9c4ff, gk: 0.05 });
    for (let i = 0; i < 112; i += step * 2) for (const w of [-1, 1]) { const a = ((i + (w > 0 ? 1 : 0)) / 112) * TAU; g.tube([P(R, a, w * W), P(1.7, a + w * 0.9, w * 7.2)], 0.07, 3); }
    g.paint(0xe6e8e7, { rough: 0.4 }); for (const w of [-7.2, 7.2]) { const q: V[] = []; for (let i = 0; i < 20; i++) q.push(P(1.7, (i / 20) * TAU, w)); g.tube(q, 0.45, 6, true); } g.tube([P(0, 0, -8), P(0, 0, 8)], 1.25, 14);
  }
  // capsules: lying drums, glazed with a dark belly and a blue ring at each end
  const m = d === 2 ? 14 : d === 1 ? 8 : 4, RC = R + 3.5, rc = 2.05, L = 3.5;
  for (let c = 0; c < CAPS; c++) {
    const a = ((c + 0.5) / CAPS) * TAU, o = P(RC, a, 0); g.hub = [0, 0, 0, 1];
    if (d) { g.paint(0xdfe2e1, { rough: 0.45, glow: hue(a), gk: 0.2 }); for (const w of [-W, W]) for (const e of d === 2 ? [-0.028, 0.028] : [0]) g.tube([P(R, a + e, w), P(RC - rc + 0.2, a, w)], 0.2, 4); }
    g.hub = [...o, 0]; const C = (t: number, w: number, r = rc): V => { const q = P(r, t, w); return [o[0] + q[0], o[1] + q[1], o[2] + q[2]]; };
    for (const [t0, t1, col, met] of [[-0.75, 3.9, 0x2c4650, 0.6], [3.9, 5.535, 0x3b4246, 0.3]]) { const s = Math.max(1, Math.round((m * (t1 - t0)) / TAU)); g.paint(col, { rough: 0.12, metal: met, glow: 0x5fb0e8, gk: t0 < 0 ? 0.04 : 0 }).grid(s, 1, (u, v) => C(t0 + (t1 - t0) * u, -L + 2 * L * v)); }
    if (!d) { for (const e of [-1, 1]) g.paint(0x35545e, { rough: 0.1, metal: 0.5, glow: 0xffd49a, gk: 0.2 }).grid(m, 1, (u, v) => C(u * TAU, e * L, rc * (1 - v)), undefined, e < 0); continue; }
    for (const e of [-1, 1]) {
      const w = e * L;
      g.paint(0x3f6f93, { rough: 0.4, metal: 0.2, glow: 0x3f9cff, gk: 0.2 }).grid(m, 1, (u, v) => C(u * TAU, w + e * 0.12, rc * (1.03 - 0.16 * v)), undefined, e < 0, true).grid(m, 1, (u, v) => C(u * TAU, w - e * 0.25 + e * 0.37 * v, rc * 1.03), undefined, e > 0, true);
      g.paint(0x35545e, { rough: 0.1, metal: 0.5, glow: 0xffd49a, gk: 0.2 }).grid(m, 1, (u, v) => C(u * TAU, w, rc * 0.88 * (1 - v)), undefined, e < 0, true);
      if (d === 2) g.paint(0x3f6f93, { rough: 0.4 }).tube([C(Math.PI / 2, w + e * 0.05), C(-Math.PI / 2, w + e * 0.05)], 0.07, 3).tube([C(-0.5, w + e * 0.05), C(Math.PI + 0.5, w + e * 0.05)], 0.12, 3);
    }
  }
  const mesh = g.mesh(LM({ rate: 1 / 600, axis: new THREE.Vector3(A[0], 0, A[1]) }), false); mesh.position.y = HUB; return mesh;
}

const RING: P2[] = [[-32, -28.6], [-27.3, -36.3], [-19.1, -44.6], [-10.6, -49.5], [5.8, -53.4], [13.3, -52.1], [20.6, -48.8], [27, -43.7], [35.6, -32.2], [51.3, -20.3], [58.8, -8], [60.1, -0.3], [59.2, 15.6], [56.2, 24.8], [51, 33], [38.5, 42.3], [27.7, 45.6], [-5, 49.7], [-39.1, 48.6], [-49.2, 46.4], [-56.4, 41.6], [-61, 35.8], [-62.5, 30], [-58.8, 13.1], [-43.9, -7]].map(([x, z]) => [x + 8.5, z + 0.6]);
function base(d: Lod): THREE.Object3D {
  const g = new Geo(), at = (s: number, w: number, y: number): V => [D[0] * s + A[0] * w, y, D[1] * s + A[1] * w], r = ccw(RING), nc = d === 2 ? 28 : 14;
  const court = (e: number): P2[] => ccw(Array.from({ length: nc }, (_, i): P2 => { const a = (i / nc) * TAU, q = at(Math.cos(a) * (42 + e), Math.sin(a) * (17.5 + e), 0); return [q[0], q[2]]; }));
  const inner = (q: P2[], y0: number, y1: number, bay: number) => { for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / bay)); g.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], 0, 0, n, 1); } };
  const glass = { rough: 0.14, metal: 0.4, pat: GLASS, a: 0.12, b: 0.06, glow: 0xb9bcb8, gk: 0.86 }, white = { rough: 0.65, pat: PANEL, a: 3 / 25.5, b: 3 / 25.5, glow: 0xffe8cc, gk: 0.12 };
  for (let f = 0; f < 3; f++) {
    const y = f * 4.6; if (!d && f) break;
    g.paint(0x46595e, glass).walls(inset(r, f === 2 ? 4 : 2.2), y, d ? y + 3.6 : 13.8, 3, 4); if (d) inner(court(2), y, y + 3.6, 3);
    g.paint(0xdfddd6, white); const o = inset(r, f === 2 ? 1.5 : 0), Y = d ? y + 3.6 : 12.8; g.walls(o, Y, Y + 1.9).flat(o, Y + (f === 2 || !d ? 1.9 : 1), false, [court(0)]); if (d) { g.flat(o, Y, true, [court(0)]); inner(court(0), Y, Y + 1.9, 1); }
  }
  // columns, axle and the stays that hold them upright
  g.paint(0xecedeb, { rough: 0.45, glow: 0xcfd6ff, gk: 0.2 });
  for (const w of [-10.6, 10.6]) {
    g.tube([at(0, w * 1.12, 0), at(0, w * 1.12, 3), at(0, w * 1.1, 9), at(0, w * 1.02, HUB - 3), at(0, w, HUB + 2.2)], (t) => (t < 0.2 ? 0.7 : t > 0.9 ? 1.2 : 1.45), d === 2 ? 16 : 8);
    // the stays towards Raffles Avenue (w < 0) are anchored closer, behind its footpath
    if (d) for (const [s, e] of [[-16, w < 0 ? 54 : 66], [16, 66], [-9, w < 0 ? 58 : 74], [9, 74]]) g.tube([at(0, w * 1.01, HUB - 1), at(s, Math.sign(w) * e, 0.5)], 0.17, 4); else g.tube([at(0, w, HUB), at(0, Math.sign(w) * 70, 0)], 0.35, 3);
  }
  g.tube([at(0, -11.5, HUB), at(0, 11.5, HUB)], 1.1, d === 2 ? 14 : 6);
  if (d) {
    // boarding decks under the wheel on blue frames, and the garden in the court
    for (const e of [-1, 1]) { const c = at(0, e * 7.4, 0), ry = Math.atan2(-D[1], D[0]);
      g.paint(0xb9b5a8, { rough: 0.7, pat: PANEL, a: 2 / 25.5, b: 1.5 / 25.5, glow: 0xffe0b0, gk: 0.12 }).box(c[0], 7.2, c[2], 34, 0.8, 5.5, ry, true).box(c[0] + A[0] * e * 2.4, 11.2, c[2] + A[1] * e * 2.4, 34, 0.5, 6.5, ry, true); g.paint(0x3a4c52, glass).box(c[0] + A[0] * e * 2.6, 8, c[2] + A[1] * e * 2.6, 32, 3.2, 0.3, ry);
      g.paint(0x2f77b5, { rough: 0.4, glow: 0x59a8ff, gk: 0.2 }); for (const s of [-12, -4, 4, 12]) g.tube([at(s, e * 7, 0), at(s - 3, e * 5.2, 7.2)], 0.22, 5).tube([at(s, e * 7, 0), at(s + 3, e * 5.2, 7.2)], 0.22, 5); }
    for (let i = 0; i < (d === 2 ? 26 : 10); i++) { const a = i * 2.399, q = at(Math.cos(a) * 34 * Math.sqrt((i + 6) / 32), Math.sin(a) * 13.5 * Math.sqrt((i + 6) / 32), 0); g.paint(i % 2 ? 0x3f6b2e : 0x2f5a28, { rough: 0.9, pat: LEAF }).blob(q[0], 1.6 + (i % 3) * 0.7, q[2], 2.1 + (i % 4) * 0.4, 1.8 + (i % 3) * 0.6, d === 2 ? 7 : 5, i); }
  }
  return g.mesh();
}
export const flyer: LandmarkDef = {
  id: 'flyer', name: 'Singapore Flyer', x: 1238.2, z: 396.9, radius: 105, replaces: [51761904, 230082125, ...[25, 28, 30, 32, 33, 35, 37, 39, 40, 42, 44, 46, 48, 49, 51, 53, 54, 56, 58, 59, 61, 63, 64, 66, 68, 69, 71, 73, 74].map((i) => 492119900 + i)],   // the survey has the capsules as blocks in the air
  build: (q) => new THREE.Group().add(base(q.tier === 'low' ? 1 : 2), wheel(q.tier === 'low' ? 1 : 2)), far: () => new THREE.Group().add(base(0), wheel(0)),
};
