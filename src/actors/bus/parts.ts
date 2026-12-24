// Things that move on their own: wheels, door leaves, wipers.
import type { Form } from './form';
import { Buf, Solid, lin } from './geo';
import { DOOR_UV } from './livery';

/** One wheel, outer face towards +X, centred on the hub. kind 'twin' = driven axle with two tyres and a deep dish. */
export function wheel(R: number, twin: boolean, hi: boolean, retro: boolean) {
  const b = new Solid(), N = hi ? 30 : 20, T = 0x19191a, G = 0x070707, W = 0x222222, steel = retro ? 0xd9d6cc : 0x8f9596, dirty = retro ? 0xb3afa3 : 0x6f7475;
  b.mat(T, 0.95);
  if (hi) b.turn([[0.29, -0.13, W], [0.4, -0.145, W], [R - 0.02, -0.125, W], [R, -0.1, T], [R, -0.062, G], [R, -0.05, T], [R, -0.012, G], [R, 0.0, T], [R, 0.04, G], [R, 0.052, T], [R, 0.09, T], [R - 0.012, 0.118, T], [R - 0.045, 0.135, W], [0.385, 0.142, 0x262625], [0.375, 0.138, W], [0.3, 0.128, G], [0.285, 0.12]], N, true);
  else b.turn([[0.3, -0.13, W], [R - 0.02, -0.12, T], [R, -0.09, T], [R, 0.09, T], [R - 0.03, 0.125, W], [0.3, 0.13, W], [0.285, 0.12]], N, true);
  if (twin) b.mat(G, 0.95).turn([[0.3, -0.47, W], [R - 0.02, -0.46, T], [R, -0.43, T], [R, -0.22, T], [R - 0.03, -0.19, W], [0.3, -0.18]], N);
  b.mat(steel, 0.42, 0.55);
  if (twin) b.turn([[0.296, 0.118, steel], [0.29, 0.132, steel], [0.272, 0.12, steel], [0.255, 0.02, dirty], [0.225, -0.05, dirty], [0.125, -0.052, dirty], [0.122, 0.05, 0x3a3d3e], [0.1, 0.075, 0x3a3d3e], [0, 0.08]], N, true);
  else b.turn([[0.296, 0.118, steel], [0.29, 0.132, steel], [0.272, 0.122, steel], [0.262, 0.07, dirty], [0.24, 0.062, steel], [0.2, 0.094, steel], [0.135, 0.1, dirty], [0.13, 0.12, dirty], [0.098, 0.135, steel], [0.09, 0.185, steel], [0.07, 0.2, steel], [0, 0.203]], N, true);
  if (!hi) return b.build();
  const x = twin ? -0.05 : 0.099, rn = 0.165;
  for (let i = 0; i < 10; i++) { // wheel nuts, one in five with the loose-nut tag
    const a = (i / 10) * Math.PI * 2, y = Math.cos(a) * rn, z = Math.sin(a) * rn, ring: number[] = [], low: number[] = []; b.mat(i % 5 ? 0x9aa0a1 : 0xd6e32a, 0.4, i % 5 ? 0.7 : 0);
    for (let k = 0; k < 6; k++) { const g = (k / 6) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g); low.push(b.v(x - 0.004, y + c * 0.017, z + s * 0.017, 0, c, s)); ring.push(b.v(x + 0.026, y + c * 0.014, z + s * 0.014, 0.6, c * 0.8, s * 0.8)); }
    for (let k = 0; k < 6; k++) { const l = (k + 1) % 6; b.quad(low[k], low[l], ring[l], ring[k]); if (k > 1) b.tri(ring[0], ring[k - 1], ring[k]); }
  }
  for (let i = 0; i < (retro ? 6 : 8); i++) { // hand holes
    const a = ((i + 0.5) / (retro ? 6 : 8)) * Math.PI * 2, r = twin ? 0.24 : 0.222, h = twin ? -0.012 : 0.081, cy = Math.cos(a), cz = Math.sin(a), sl = twin ? 2.2 : -0.8; b.mat(0x050505, 0.9);
    const id = Array.from({ length: 7 }, (_, k) => { const g = (k / 7) * Math.PI * 2, dr = Math.cos(g) * (twin ? 0.012 : 0.014), dt = Math.sin(g) * 0.026; return b.v(h + 0.004 + dr * sl, cy * (r + dr) - cz * dt, cz * (r + dr) + cy * dt, 1, 0, 0); });
    for (let k = 2; k < 7; k++) b.tri(id[0], id[k - 1], id[k]);
  }
  return b.build();
}

/** Door leaf, 1 m of nominal half-door width w, standing on y = 0, outside towards +X. Uses the glass material: black frame, clear middle. */
export function doorLeaf(f: Form, w: number, h: number, hi: boolean) {
  const b = new Buf({ uv: 2, color: 3, aO: 4, aOr: 4, aP: 4, aPr: 4, aT: 3 }), retro = f.kind === 'retro', d = 0.02;
  const solid = (hex: number, rough: number) => { b.set('color', ...lin(hex)); b.set('aO', 0, 0, 9, 9); b.set('aP', 0, 0, -1, -1); b.set('aT', 0, 0, rough); };
  // hand rail on the inside first, so the glass draws over it
  if (hi) { solid(0xf0b90c, 0.5); const x = -0.06, z0 = w * 0.2, r = 0.014; for (const [cy, sy, cx, sx, cz, sz] of [[h * 0.47, h * 0.42, x, r * 2, z0, r * 2], [h * 0.26, r * 2, -0.04, 0.05, z0, r * 2], [h * 0.68, r * 2, -0.04, 0.05, z0, r * 2]]) { const X = [cx - sx / 2, cx + sx / 2], Y = [cy - sy / 2, cy + sy / 2], Z = [cz - sz / 2, cz + sz / 2]; b.face([X[1], Y[0], Z[1]], [X[1], Y[0], Z[0]], [X[1], Y[1], Z[0]], [X[1], Y[1], Z[1]]); b.face([X[0], Y[0], Z[0]], [X[0], Y[0], Z[1]], [X[0], Y[1], Z[1]], [X[0], Y[1], Z[0]]); b.face([X[0], Y[0], Z[1]], [X[1], Y[0], Z[1]], [X[1], Y[1], Z[1]], [X[0], Y[1], Z[1]]); b.face([X[1], Y[0], Z[0]], [X[0], Y[0], Z[0]], [X[0], Y[1], Z[0]], [X[1], Y[1], Z[0]]); } }
  const frame = retro ? 0xb4b8b8 : 0x0b0c0c; solid(frame, 0.35);
  const z0 = -w / 2 + 0.004, z1 = w / 2 - 0.004;
  b.face([-d, 0, z1], [d, 0, z1], [d, h, z1], [-d, h, z1]); b.face([d, 0, z0], [-d, 0, z0], [-d, h, z0], [d, h, z0]); b.face([-d, h, z1], [d, h, z1], [d, h, z0], [-d, h, z0]);
  // retro leaves have a solid kick panel; new ones are glass nearly to the floor
  const lights: [number, number, number][] = retro ? [[0.02, h * 0.42, 0], [h * 0.42, h, 1]] : [[0, h, 1]];
  for (const [a, c, clear] of lights) for (const s of [1, -1]) {
    const e = retro ? 0.05 : 0.045, bot = retro ? 0.05 : 0.11, P = [0, (a + bot + c - 0.07) / 2, w / 2 - e, (c - 0.07 - a - bot) / 2];
    const id = ([[z1, a], [z0, a], [z0, c], [z1, c]] as [number, number][]).map(([z, y]) => { b.set('aP', z - P[0], y - P[1], clear ? P[2] : -1, clear ? P[3] : -1); b.set('aPr', 0.05, 0.05, 0.05, 0.05); b.set('color', ...lin(frame)); b.set('uv', ...DOOR_UV); const o = clear ? 9 : -1; b.set('aO', 0, 0, o, o); /* outside the outline = livery colour */ return b.v(s * d, y, z, s, 0, 0); });
    if (s < 0) id.reverse(); b.quad(id[0], id[1], id[2], id[3]);
  }
  return b.build();
}

/** Wiper lying along +X from its pivot, glass behind it at -Z. */
export function wiperArm(len: number) {
  const b = new Solid(); b.mat(0x0b0c0c, 0.5);
  b.tube([[0, 0, 0.0], [0, 0, 0.05]], 0.022, 7); b.tube([[0, 0, 0.045], [len * 0.35, 0.0, 0.055], [len * 0.62, 0, 0.035]], 0.009, 5);
  b.box(len * 0.62, 0, 0.02, len * 0.78, 0.012, 0.022).box(len * 0.62, 0, 0.034, 0.08, 0.026, 0.016);
  return b.build();
}
