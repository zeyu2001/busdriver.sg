// Road paint: lane lines, arrows, words, crossings. Pure arrays, runs in the chunk worker.
export class Mesh { // growing indexed mesh, positions relative to the chunk
  p: number[] = []; i: number[] = []; c: number[] = []; n: number[] = [];
  constructor(public colours = false) {}
  v(x: number, y: number, z: number, col?: readonly number[], nx = 0, ny = 1, nz = 0) { this.p.push(x, y, z); if (this.colours) this.c.push(col![0], col![1], col![2]); this.n.push(nx * 127, ny * 127, nz * 127, 0); return this.p.length / 3 - 1; }
  quad(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d); }
  out() { return { position: Float32Array.from(this.p), index: Uint32Array.from(this.i), ...(this.colours ? { color: Uint8Array.from(this.c) } : {}), normal: Int8Array.from(this.n) }; }
}
const WHITE = [214, 214, 208] as const, YELLOW = [222, 150, 22] as const, RED = [170, 30, 22] as const;
const Y = 0.014;

/** Strip along pts (x, z, y repeated), shifted sideways by off, w wide; dash = [on, gap] metres. */
export function strip(m: Mesh, pts: number[], w: number, off: number, col: readonly number[], dash?: readonly [number, number], lift = Y) {
  const n = pts.length / 3; let run = 0; const hw = w / 2;
  for (let k = 0; k < n - 1; k++) {
    const x0 = pts[k * 3], z0 = pts[k * 3 + 1], y0 = pts[k * 3 + 2], dx = pts[k * 3 + 3] - x0, dz = pts[k * 3 + 4] - z0, dy = pts[k * 3 + 5] - y0, L = Math.hypot(dx, dz); if (L < 0.02) continue;
    const tx = dx / L, tz = dz / L, lx = tz, lz = -tx;
    const put = (a: number, b: number) => { const q = (s: number, o: number) => m.v(x0 + tx * s + lx * o, y0 + (dy * s) / L + lift, z0 + tz * s + lz * o, col); m.quad(q(a, off + hw), q(a, off - hw), q(b, off - hw), q(b, off + hw)); };
    if (!dash) put(-0.02, L + 0.02);
    else { const per = dash[0] + dash[1]; let s = -((run % per + per) % per); for (; s < L; s += per) { const a = Math.max(0, s), b = Math.min(L, s + dash[0]); if (b > a + 0.05) put(a, b); } run += L; }
  }
}
export function line(m: Mesh, kind: number, pts: number[]) {
  if (kind === 0) strip(m, pts, 0.13, 0, WHITE, [2.6, 5.4]); else if (kind === 6) strip(m, pts, 0.13, 0, WHITE, [2, 3]); else if (kind === 1) strip(m, pts, 0.13, 0, WHITE);
  else if (kind === 2) { strip(m, pts, 0.09, 0.09, YELLOW); strip(m, pts, 0.09, -0.11, YELLOW); } else if (kind === 3) strip(m, pts, 0.1, 0, YELLOW); else if (kind === 4) strip(m, pts, 0.16, 0, YELLOW); else if (kind === 5) { strip(m, pts, 0.1, 0.08, YELLOW); strip(m, pts, 0.14, -0.14, RED); }
}
const FONT: Record<string, string> = { B: '1111010001111101000111110', U: '1000110001100011000101110', S: '0111110000011100000111110', L: '1000010000100001000011111', A: '0111010001111111000110001', N: '1000111001101011001110001', E: '1111110000111101000011111', T: '1111100100001000010000100', O: '0111010001100011000101110', P: '1111010001111101000010000', W: '1000110001101011010101010' };
type Put = (u: number, v: number) => number;
function word(m: Mesh, put: Put, text: string, cw: number, ch: number, v0: number) { // u to the left, v forward: letters read by the driver
  const W = text.length * cw * 1.25;
  for (let k = 0; k < text.length; k++) { const f = FONT[text[k]]; if (!f) continue; const u0 = W / 2 - k * cw * 1.25;
    for (let r = 0; r < 5; r++) { let c = 0; while (c < 5) { if (f[r * 5 + c] !== '1') { c++; continue; } let e = c; while (e < 5 && f[r * 5 + e] === '1') e++; const a = u0 - (c * cw) / 5, b = u0 - (e * cw) / 5, t = v0 + ch - (r * ch) / 5, d = t - ch / 5; m.quad(put(a, d), put(b, d), put(b, t), put(a, t)); c = e; } } }
}
/** s = [kind, x, z, heading, width, length, y] in metres, relative to the chunk */
export function stamp(m: Mesh, kind: string, x: number, z: number, h: number, w: number, l: number, y: number) {
  const fx = Math.sin(h), fz = Math.cos(h), lx = fz, lz = -fx; let col: readonly number[] = WHITE;
  const put: Put = (u, v) => m.v(x + lx * u + fx * v, y + Y, z + lz * u + fz * v, col); const rect = (u0: number, u1: number, v0: number, v1: number) => m.quad(put(u1, v0), put(u0, v0), put(u0, v1), put(u1, v1)); const tri = (a: number, b: number, c: number, d: number, e: number, f: number) => { const p = put(a, b), q = put(c, d), r = put(e, f); m.i.push(p, q, r); };
  const head = (u: number, v: number, du: number, dv: number, s: number) => { const nu = -dv, nv = du; const A = [u + nu * s * 0.5, v + nv * s * 0.5], B = [u - nu * s * 0.5, v - nv * s * 0.5], C = [u + du * s * 1.1, v + dv * s * 1.1]; const cr = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (cr < 0) tri(A[0], A[1], B[0], B[1], C[0], C[1]); else tri(B[0], B[1], A[0], A[1], C[0], C[1]); };
  if (kind === 'stop') rect(-w / 2 + 0.1, w / 2 - 0.1, -l / 2, l / 2);
  else if (kind === 'give') { for (let u = -w / 2 + 0.2; u < w / 2 - 0.3; u += 0.9) { rect(u, u + 0.55, -0.25, -0.05); rect(u, u + 0.55, 0.1, 0.3); } }
  else if (kind === 'zebra') { for (let u = -w / 2 + 0.35; u < w / 2 - 0.3; u += 1.15) rect(u, u + 0.6, -l / 2, l / 2); }
  else if (kind === 'cross') { for (const v of [-l / 2, l / 2]) for (let u = -w / 2 + 0.2; u < w / 2 - 0.3; u += 1) rect(u, u + 0.55, v - 0.09, v + 0.09); }
  else if (kind === 'busbox') { col = YELLOW; const a = w / 2 - 0.1, b = l / 2; rect(-a, -a + 0.13, -b, b); rect(a - 0.13, a, -b, b); rect(-a, a, -b, -b + 0.13); rect(-a, a, b - 0.13, b); word(m, put, 'STOP', 0.5, 1.7, -2.6); word(m, put, 'BUS', 0.5, 1.7, -0.3); }
  else if (kind === 'buslane') { word(m, put, 'LANE', 0.5, 2.3, -2.9); word(m, put, 'BUS', 0.5, 2.3, 0.3); }
  else if (kind[0] === 'a') { const L = l / 2, S = kind.includes('S'), A = kind.includes('L'), R = kind.includes('R'), top = S ? L - 0.9 : L - 1.1; rect(-0.08, 0.08, -L, top); if (S) head(0, L - 0.9, 0, 1, 0.75); if (A) { rect(0, 0.42, (S ? 0 : top) - 0.16, S ? 0 : top); head(0.42, (S ? 0 : top) - 0.08, 1, 0, 0.8); } if (R) { rect(-0.42, 0, (S ? 0 : top) - 0.16, S ? 0 : top); head(-0.42, (S ? 0 : top) - 0.08, -1, 0, 0.8); } }
}
/** Yellow box: hatch inside a convex polygon given as x, z pairs. */
export function box(m: Mesh, p: number[]) {
  const n = p.length / 2, c: number[] = []; for (let i = 0; i <= n; i++) c.push(p[(i % n) * 2], p[(i % n) * 2 + 1], 0); strip(m, c, 0.14, 0, YELLOW);
  for (const a of [Math.PI / 4, -Math.PI / 4]) { const nx = Math.cos(a), nz = Math.sin(a); let lo = 1e9, hi = -1e9; for (let i = 0; i < n; i++) { const d = p[i * 2] * nx + p[i * 2 + 1] * nz; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    for (let d = lo + 1; d < hi; d += 2.1) { const x: number[] = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n, d0 = p[i * 2] * nx + p[i * 2 + 1] * nz - d, d1 = p[j * 2] * nx + p[j * 2 + 1] * nz - d; if (d0 * d1 < 0) { const t = d0 / (d0 - d1); x.push(p[i * 2] + (p[j * 2] - p[i * 2]) * t, p[i * 2 + 1] + (p[j * 2 + 1] - p[i * 2 + 1]) * t); } } if (x.length === 4) strip(m, [x[0], x[1], 0, x[2], x[3], 0], 0.12, 0, YELLOW); } }
}
