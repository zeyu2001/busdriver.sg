// Soft shapes (hands, ornaments): blend simple solids as a distance field, then turn the surface into a mesh with surface nets.
import * as THREE from 'three';
import type { V3 } from './kit';

export interface Solid {
  a: V3; b?: V3;                 // centre, or the two ends of a tapered limb
  r: number | V3;                // radius at a, or the three radii of an ellipsoid
  r2?: number;                   // radius at b
  rot?: V3;                      // ellipsoid rotation, radians
  c: number;                     // sRGB hex
  k?: number;                    // how softly it melts into the rest, metres
  cut?: boolean;                 // carve instead of add
  paint?: boolean;               // colour only: tint the surface inside this solid
}
export interface Blob { pos: Float32Array; nor: Float32Array; col: Float32Array; idx: Uint32Array }

export function blob(solids: Solid[], cell: number): Blob {
  const S = solids.map((s) => {
    const c = new THREE.Color(s.c), b = s.b ?? s.a, d = [b[0] - s.a[0], b[1] - s.a[1], b[2] - s.a[2]];
    const m = s.rot ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...s.rot)).transpose().elements : null, e = Array.isArray(s.r) ? s.r : null;
    return { ...s, d, dd: d[0] * d[0] + d[1] * d[1] + d[2] * d[2] || 1e-9, m, e, ra: e ? 0 : (s.r as number), rb: s.r2 ?? (e ? 0 : (s.r as number)), c, k: s.k ?? 0.004 };
  }), form = S.filter((s) => !s.paint), paint = S.filter((s) => s.paint);
  const one = (s: (typeof S)[0], x: number, y: number, z: number) => {
    let X = x - s.a[0], Y = y - s.a[1], Z = z - s.a[2];
    if (s.e) { if (s.m) { const m = s.m, p = m[0] * X + m[4] * Y + m[8] * Z, q = m[1] * X + m[5] * Y + m[9] * Z; Z = m[2] * X + m[6] * Y + m[10] * Z; X = p; Y = q; }
      const e = s.e, k0 = Math.hypot(X / e[0], Y / e[1], Z / e[2]), k1 = Math.hypot(X / (e[0] * e[0]), Y / (e[1] * e[1]), Z / (e[2] * e[2])); return k1 < 1e-9 ? -Math.min(e[0], e[1], e[2]) : (k0 * (k0 - 1)) / k1; }
    const t = Math.min(1, Math.max(0, (X * s.d[0] + Y * s.d[1] + Z * s.d[2]) / s.dd)); return Math.hypot(X - s.d[0] * t, Y - s.d[1] * t, Z - s.d[2] * t) - (s.ra + (s.rb - s.ra) * t);
  };
  const f = (x: number, y: number, z: number, list = form) => { let d = 1e3; for (const s of list) { const q = one(s, x, y, z); if (s.cut) { const h = Math.max(s.k - Math.abs(-q - d), 0) / s.k; d = Math.max(d, -q) + h * h * s.k * 0.25; } else { const h = Math.max(s.k - Math.abs(q - d), 0) / s.k; d = Math.min(d, q) - h * h * s.k * 0.25; } } return d; };
  const lo = [1e3, 1e3, 1e3], hi = [-1e3, -1e3, -1e3];
  for (const s of form) if (!s.cut) for (const p of [s.a, s.b ?? s.a]) for (let i = 0; i < 3; i++) { const R = s.e ? Math.max(...s.e) : Math.max(s.ra, s.rb); lo[i] = Math.min(lo[i], p[i] - R - 2 * cell); hi[i] = Math.max(hi[i], p[i] + R + 2 * cell); }
  const B = 4, n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / cell / B) * B + 1), at = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k), D = new Float32Array(n[0] * n[1] * n[2]).fill(1);
  // Look at coarse blocks first: sample only those the surface can reach, and in each one ask only the solids that are near.
  const reach = cell * B * 0.87 + cell * 2, nb = n.map((q) => (q - 1) / B), local: (typeof form | undefined)[] = [], block = (x: number, y: number, z: number) => local[Math.min(nb[0] - 1, Math.floor((x - lo[0]) / cell / B)) + nb[0] * (Math.min(nb[1] - 1, Math.floor((y - lo[1]) / cell / B)) + nb[1] * Math.min(nb[2] - 1, Math.floor((z - lo[2]) / cell / B)))] ?? form;
  for (let K = 0; K < n[2] - 1; K += B) for (let J = 0; J < n[1] - 1; J += B) for (let I = 0; I < n[0] - 1; I += B) {
    const cx = lo[0] + (I + B / 2) * cell, cy = lo[1] + (J + B / 2) * cell, cz = lo[2] + (K + B / 2) * cell, c = f(cx, cy, cz), full = Math.abs(c) < reach * 1.5;
    const near = full ? form.filter((s) => one(s, cx, cy, cz) < Math.max(c, 0) + reach * 2.2 + s.k) : form; if (full) local[I / B + nb[0] * (J / B + (nb[1] * K) / B)] = near;
    for (let k = K; k <= K + B; k++) for (let j = J; j <= J + B; j++) for (let i = I; i <= I + B; i++) { const o = at(i, j, k); if (full) D[o] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell, near); else if (D[o] === 1) D[o] = c > 0 ? 0.9 : -0.9; }
  }
  const pos: number[] = [], idx: number[] = [], id = new Int32Array(D.length).fill(-1);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    const v = [0, 1, 2, 3, 4, 5, 6, 7].map((q) => D[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]);
    let mask = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) mask |= 1 << q;
    if (mask === 0 || mask === 255) continue;
    for (let q = 0; q < 8; q++) for (const bit of [1, 2, 4]) { if (q & bit) continue; const a = v[q], b = v[q | bit]; if (a < 0 === b < 0) continue; const t = a / (a - b); sx += (q & 1) + (bit === 1 ? t : 0); sy += ((q >> 1) & 1) + (bit === 2 ? t : 0); sz += (q >> 2) + (bit === 4 ? t : 0); c++; }
    id[at(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + sx / c) * cell, lo[1] + (j + sy / c) * cell, lo[2] + (k + sz / c) * cell);
  }
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const a = D[at(i, j, k)] < 0, face = (b: boolean, p: number, q: number, r: number, s: number) => { if (a === b || p < 0 || q < 0 || r < 0 || s < 0) return; if (a) idx.push(p, q, r, p, r, s); else idx.push(p, r, q, p, s, r); };
    face(D[at(i + 1, j, k)] < 0, id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)]);
    face(D[at(i, j + 1, k)] < 0, id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)]);
    face(D[at(i, j, k + 1)] < 0, id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)]);
  }
  const nor = new Float32Array(pos.length), col = new Float32Array(pos.length), h = cell * 0.35;
  for (let o = 0; o < pos.length; o += 3) {
    let x = pos[o], y = pos[o + 1], z = pos[o + 2], gx = 0, gy = 0, gz = 0; const L = block(x, y, z);
    for (let it = 0; it < 2; it++) { gx = f(x + h, y, z, L) - f(x - h, y, z, L); gy = f(x, y + h, z, L) - f(x, y - h, z, L); gz = f(x, y, z + h, L) - f(x, y, z - h, L); const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (!it) { const d = Math.max(-cell, Math.min(cell, f(x, y, z, L))); x -= gx * d; y -= gy * d; z -= gz * d; } }
    pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; nor[o] = gx; nor[o + 1] = gy; nor[o + 2] = gz;
    // Colour: nearest solids win, blended over a couple of millimetres; paint solids go on top.
    let w = 0, r = 0, g = 0, b = 0; for (const s of L) { if (s.cut) continue; const t = Math.exp(-Math.max(0, one(s, x, y, z)) / Math.max(0.0006, s.k * 0.22)); w += t; r += s.c.r * t; g += s.c.g * t; b += s.c.b * t; }
    r /= w; g /= w; b /= w; for (const s of paint) { const t = Math.min(1, Math.max(0, 0.5 - one(s, x, y, z) / (cell * 0.7))); r += (s.c.r - r) * t; g += (s.c.g - g) * t; b += (s.c.b - b) * t; }
    col[o] = r; col[o + 1] = g; col[o + 2] = b;
  }
  return { pos: new Float32Array(pos), nor, col, idx: new Uint32Array(idx) };
}
