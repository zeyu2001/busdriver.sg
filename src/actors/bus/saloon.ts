// Inside, as seen through the glass: floors, walls, seats, poles, straps, stairs. The cab proper belongs to cockpit.ts;
// `cab` here is only the stand-in seen from outside.
import * as THREE from 'three';
import type { Form, Seg } from './form';
import { Solid, type V3 } from './geo';
import { deckPieces } from './shell';

export interface Saloon { body: Solid; cab: Solid; seats: THREE.Vector3[]; standing: THREE.Vector3[] }
const POLE = 0xf2b70a, GRIP = 0x7fc21a, FLOOR = 0x4b5054, WALL = 0xb9bdb9, CEIL = 0xdfe1de, SHELL = 0x3c444a;

export function buildSaloon(f: Form, hi: boolean): Saloon {
  const b = new Solid(), cab = new Solid(), seats: { p: THREE.Vector3; rank: number }[] = [], standing: THREE.Vector3[] = [];
  const dbl = f.kind === 'double', retro = f.kind === 'retro', CAB = 3.2, xIn = (v: number) => f.hw(v) - 0.05, sides = hi ? 6 : 4;
  const low = f.floor, high = retro ? low : 0.72, stepZ = -1.72, rear = dbl ? -5.0 : f.zR + 0.22, fd = f.doors.front, rd = f.doors.rear;
  const FAB = retro ? 0x7a2a22 : 0x1f7f7a, FAB2 = retro ? 0x7a2a22 : 0x8c3a6a;

  // ---- decks and linings
  const X = xIn(0.9), slab = (o: Solid, z0: number, z1: number, y: number, col = FLOOR) => { o.mat(col, 0.85); for (const [x0, x1, a, c] of deckPieces(f, z0, z1, X)) o.face([x0, y, a], [x0, y, c], [x1, y, c], [x1, y, a]); };
  if (retro) slab(b, rear, CAB, low, 0x5a4a3c); else {
    slab(b, stepZ, CAB, low); slab(b, rear, stepZ - 0.28, high); b.mat(0x5b6166, 0.8).face([-X, low, stepZ], [X, low, stepZ], [X, 0.53, stepZ], [-X, 0.53, stepZ]); b.face([-X, 0.53, stepZ], [X, 0.53, stepZ], [X, 0.53, stepZ - 0.28], [-X, 0.53, stepZ - 0.28]); b.face([-X, 0.53, stepZ - 0.28], [X, 0.53, stepZ - 0.28], [X, high, stepZ - 0.28], [-X, high, stepZ - 0.28]);
    b.mat(POLE, 0.6).box(0, 0.53, stepZ - 0.015, 0.62, 0.006, 0.03).box(0, high, stepZ - 0.295, 0.62, 0.006, 0.03);
  }
  if (retro) b.mat(0x5a4a3c, 0.85).face([-X, 0.36, CAB], [X, 0.36, CAB], [X, low, CAB], [-X, low, CAB]); // riser: the cab module's floor is lower
  slab(cab, CAB, f.join.F + 0.2, low, retro ? 0x5a4a3c : FLOOR);
  if (retro) for (const [o, d] of [[b, rd], [cab, fd]] as [Solid, { z: number; w: number }][]) { o.mat(0x3a3633, 0.9); o.box(X - 0.2, 0.6, d.z, 0.3, 0.02, d.w); o.box(X - 0.36, 0.69, d.z, 0.02, 0.18, d.w); }
  const lining = (o: Solid, sd: number, z0: number, z1: number, v0: number, v1: number, col: number) => { if (z1 - z0 < 0.01 || v1 - v0 < 0.01) return; const x0 = sd * xIn(v0), x1 = sd * xIn(v1); o.mat(col, 0.75); if (sd > 0) o.face([x0, v0, z0], [x0, v0, z1], [x1, v1, z1], [x1, v1, z0]); else o.face([x0, v0, z1], [x0, v0, z0], [x1, v1, z0], [x1, v1, z1]); };
  const wall = (o: Solid, sd: number, z0: number, z1: number, y0: number, sill: number, head: number, cl: number) => {
    const holes = sd > 0 ? f.openings.filter((q) => y0 < 2 && q.t1 > z0 && q.t0 < z1) : []; let z = z0;
    for (const h of [...holes].sort((p, q) => p.t0 - q.t0)) { lining(o, sd, z, Math.max(z, h.t0), y0, sill, WALL); z = Math.min(z1, h.t1); } lining(o, sd, z, z1, y0, sill, WALL); lining(o, sd, z0, z1, head, cl, CEIL);
    const seg: Seg = sd > 0 ? 'L' : 'R', posts = new Set<number>(); for (const p of f.panes) if (p.seg === seg && p.v0 < head && p.v1 > sill && p.v1 - p.v0 > 0.5) { posts.add(p.t0); posts.add(p.t1); }
    for (const t of posts) if (t > z0 + 0.01 && t < z1 - 0.01) lining(o, sd, t - 0.045, t + 0.045, sill, head, 0x9a9f9c);
  };
  for (const sd of [1, -1]) { wall(b, sd, rear, CAB, low, f.belt + 0.05, f.bandTop - 0.05, f.ceil); wall(cab, sd, CAB, retro ? 4.5 : 4.9, low, f.belt + 0.05, f.bandTop - 0.05, f.ceil); }
  const across = (o: Solid, z: number, y0: number, y1: number, col: number, s: 1 | -1, x = X) => { o.mat(col, 0.75); if (s > 0) o.face([-x, y0, z], [x, y0, z], [x, y1, z], [-x, y1, z]); else o.face([x, y0, z], [-x, y0, z], [-x, y1, z], [x, y1, z]); };
  across(b, rear, low, dbl ? f.ceil : retro ? 1.46 : 1.52, WALL, 1); if (!dbl) across(b, rear + 0.1, retro ? 2.2 : 2.5, f.ceil, CEIL, 1, X - 0.08);
  const ceiling = (o: Solid, z0: number, z1: number, y: number, x = X) => { o.mat(CEIL, 0.7).face([x, y, z0], [x, y, z1], [-x, y, z1], [-x, y, z0]); };
  const strip = (o: Solid, z0: number, z1: number, y: number, x: number) => { for (const s of [1, -1]) o.mat(0xf6fbff, 0.4, 0, 1).box(s * x, y - 0.012, (z0 + z1) / 2, 0.085, 0.024, z1 - z0, 'y+'); };
  const top = dbl ? f.upCeil : f.ceil, headY = dbl ? f.upTop : f.bandTop;
  const zTopF = f.pt('F', 0, headY)[2] - 0.12, zTopR = f.zR + 0.42; // clear of the rounded rear corners
  for (const [o, z0, z1] of dbl ? [[b, zTopR, zTopF - 0.45] as const] : [[b, zTopR, CAB] as const, [cab, CAB, f.join.F - 0.35] as const]) { // coved roof lining
    ceiling(o, z0, z1, top, 0.86); for (const s of [1, -1]) { const x1 = xIn(headY); o.mat(CEIL, 0.7); if (s > 0) o.face([0.86, top, z1], [0.86, top, z0], [x1, headY - 0.02, z0], [x1, headY - 0.02, z1]); else o.face([-0.86, top, z0], [-0.86, top, z1], [-x1, headY - 0.02, z1], [-x1, headY - 0.02, z0]); }
  }
  if (f.kind === 'single') { // the cab module's flat ceiling sits a little higher: close the strip above the cove, seen by the driver only
    const w = f.hw(headY) - 0.012, y = headY - 0.03, t = top + 0.05; b.mat(CEIL, 0.7).face([0.8, top, CAB], [w, y, CAB], [w, t, CAB], [0.8, t, CAB]); b.face([-w, y, CAB], [-0.8, top, CAB], [-0.8, t, CAB], [-w, t, CAB]); b.face([-0.8, top, CAB], [0.8, top, CAB], [0.8, t, CAB], [-0.8, t, CAB]);
  }
  if (dbl) { // lining turns down to the top of the big front window
    const z1 = zTopF - 0.45, gy = 4.03, q = (x: number, y: number, z: number): V3 => [x, y, z], gz = (t: number) => f.pt('F', t, gy)[2] - 0.05, gx = 1.02, w = xIn(headY); b.mat(CEIL, 0.7).face(q(0.86, top, z1), q(gx, gy, gz(gx)), q(-gx, gy, gz(gx)), q(-0.86, top, z1));
    b.face(q(w, headY - 0.02, z1), q(gx + 0.1, gy - 0.04, gz(gx) - 0.12), q(gx, gy, gz(gx)), q(0.86, top, z1)); b.face(q(-0.86, top, z1), q(-gx, gy, gz(gx)), q(-gx - 0.1, gy - 0.04, gz(gx) - 0.12), q(-w, headY - 0.02, z1));
  }
  strip(b, dbl ? zTopR + 0.4 : rear + 0.4, dbl ? 4.0 : CAB - 0.1, top, 0.6);

  // ---- wheel boxes
  const sill = f.R + f.arch + 0.05;
  for (const z of f.axles) for (const s of [1, -1]) { const w = xIn(0.9) - 0.54, h = sill - low; b.mat(0x8f9693, 0.7).box(s * (0.54 + w / 2), low + h / 2, z, w, h, 1.3, s > 0 ? 'y-x+' : 'y-x-'); }

  // ---- seats
  const prof: [number, number][] = [[0.23, 0.44], [0.22, 0.385], [-0.2, 0.36], [-0.35, 1.0], [-0.285, 1.03], [-0.17, 0.47]];
  const seat = (b: Solid, x: number, y: number, z: number, aisle: boolean, fab = FAB) => {
    const w = 0.42; b.put(new THREE.Matrix4().makeTranslation(x, y, z), () => {
      b.mat(SHELL, 0.6); if (hi) b.prism(prof, -w / 2, w / 2); else { b.face([w / 2, 0.44, 0.23], [-w / 2, 0.44, 0.23], [-w / 2, 0.45, -0.2], [w / 2, 0.45, -0.2]); b.face([-w / 2, 0.36, -0.2], [-w / 2, 1.02, -0.33], [w / 2, 1.02, -0.33], [w / 2, 0.36, -0.2]); b.face([w / 2, 0.45, -0.18], [-w / 2, 0.45, -0.18], [-w / 2, 1.03, -0.29], [w / 2, 1.03, -0.29]); }
      const q = w / 2 - 0.03; b.mat(fab, 0.95); b.face([-q, 0.455, 0.2], [q, 0.455, 0.2], [q, 0.482, -0.15], [-q, 0.482, -0.15]); b.face([-q, 0.5, -0.158], [q, 0.5, -0.158], [q, 0.98, -0.262], [-q, 0.98, -0.262]);
      if (hi && aisle) { const e = x > 0 ? -w / 2 : w / 2; b.mat(POLE, 0.45); b.tube([[e, 0.86, -0.32], [e * 1.08, 1.06, -0.36], [e * 0.4, 1.1, -0.35], [e * 0.3, 1.0, -0.3]], 0.013, 4, false); }
    });
  };
  const row = (z: number, y: number, s: 1 | -1, fab?: number) => { // pair: window seat, aisle seat
    const o = z > CAB - 0.4 ? cab : b; // the driver must not see upstairs seats through the cab roof
    seat(o, s * 0.93, y, z, false, fab); seat(o, s * 0.49, y, z, true, fab); o.mat(0x555b5e, 0.7).box(s * 0.71, y + 0.19, z - 0.02, 0.08, 0.36, 0.26, 'y+y-');
    const near = s > 0 ? 0 : 0.5; seats.push({ p: new THREE.Vector3(s * 0.93, y, z), rank: near + Math.abs(z) * 0.1 }, { p: new THREE.Vector3(s * 0.49, y, z), rank: 20 + near + Math.abs(z) * 0.1 });
  };
  const deck = (z: number) => (z < stepZ - 0.28 ? high : low), rows = (from: number, to: number, s: 1 | -1, y?: number) => { const n = Math.floor((from - to) / 0.77 + 1e-6); for (let i = 0; i <= n; i++) row(from - i * 0.77, y ?? deck(from - i * 0.77), s); };
  if (retro) { rows(3.0, -4.9, -1); rows(3.0, 0.7, 1); rows(-1.25, -4.9, 1); }
  else {
    row(1.92, low, 1, FAB2); row(1.12, low, 1, FAB2); if (dbl) { row(-0.5, low, -1, FAB2); row(-1.25, low, -1); } else { row(1.92, low, -1, FAB2); row(1.12, low, -1); row(0.32, low, -1); row(-0.48, low, -1); row(-1.28, low, -1); }
    const last = dbl ? -4.6 : -5.55; rows(-2.35, last, 1); rows(-2.35, last, -1);
  }

  // ---- poles, rails, straps
  const pole = (x: number, y0: number, y1: number, z: number, o = b) => o.mat(POLE, 0.4).tube([[x, y0, z], [x, y1, z]], 0.017, sides, false);
  const bell = (x: number, y: number, z: number) => b.mat(0xd0281c, 0.4).box(x, y, z, 0.05, 0.09, 0.05);
  const rail = (y: number, z0: number, z1: number, strapsAt: number) => { for (const s of [1, -1]) { b.mat(POLE, 0.4).tube([[s * 0.36, y, z0], [s * 0.36, y, z1]], 0.016, sides, false); if (!hi) continue; for (let z = z0 + 0.25; z < z1; z += strapsAt) { b.mat(0x2a2d2e, 0.8).box(s * 0.36, y - 0.09, z, 0.006, 0.17, 0.03, 'y+y-'); const h = y - 0.17, loop: V3[] = [[s * 0.36, h, z], [s * 0.36, h - 0.1, z + 0.055], [s * 0.36, h - 0.1, z - 0.055], [s * 0.36, h, z]]; b.mat(GRIP, 0.5).tube(loop, 0.009, 3, false); } } };
  for (const [x, z] of retro ? [[0.3, 0.45], [0.3, -1.0], [-0.3, 1.0], [-0.3, -1.8], [0.3, -3.2], [-0.3, 2.6]] : [[0.3, 2.28], [0.3, 0.6], [0.78, 0.42], [0.3, -1.12], [-0.3, 0.05], [-0.3, -1.62], [0.3, -2.75], [-0.3, -3.5], [0.3, -4.3]]) { pole(x, deck(z), f.ceil, z); if (hi) bell(x, deck(z) + 1.25, z); }
  rail(f.ceil - 0.17, rear + 0.5, CAB - 0.1, 0.42);
  b.mat(POLE, 0.4).tube([[0.62, low + 0.02, rd.z + rd.w / 2 + 0.1], [0.62, low + 0.95, rd.z + rd.w / 2 + 0.1], [1.12, low + 0.95, rd.z + rd.w / 2 + 0.1]], 0.016, sides, false).tube([[0.62, low + 0.02, rd.z - rd.w / 2 - 0.1], [0.62, low + 0.95, rd.z - rd.w / 2 - 0.1], [1.12, low + 0.95, rd.z - rd.w / 2 - 0.1]], 0.016, sides, false);

  if (dbl) {
    // ---- stairs on the offside, climbing forwards, then the upper deck round the stairwell
    const zs = 0.12, n = 9, run = 0.245, rise = (f.upFloor - low) / n, ze = zs + n * run, xs0 = -xIn(1.2), xs1 = -0.52;
    const st: [number, number][] = []; for (let i = 0; i < n; i++) st.push([zs + i * run, low + i * rise], [zs + i * run, low + (i + 1) * rise]); st.push([ze + 0.02, f.upFloor], [ze + 0.02, f.upFloor - 0.25], [zs + 0.35, low]);
    b.mat(0x6b7276, 0.8).prism(st, xs0, xs1); for (let i = 0; i < n; i++) b.mat(POLE, 0.6).box((xs0 + xs1) / 2, low + (i + 1) * rise + 0.002, zs + i * run + 0.015, xs1 - xs0, 0.006, 0.03, 'y-x+x-');
    b.mat(POLE, 0.4).tube([[xs1, low + 0.02, zs - 0.05], [xs1, low + 0.95, zs], [xs1, f.upFloor + 0.75, ze - 0.12]], 0.016, sides, false);
    const uf = f.upFloor, zf0 = f.zR + 0.16, zf1 = f.pt('F', 0, uf)[2] - 0.06, Xu = xIn(2.8), h0 = zs + 0.35, h1 = ze + 0.02;
    // x half-widths at both ends, so the front piece can follow the rounded nose; the part over the cab goes with the cab
    const piece = (x0: number, x1: number, z0: number, z1: number, o = b, a0 = x0, a1 = x1) => { o.mat(0x474c50, 0.85).face([x0, uf, z0], [a0, uf, z1], [a1, uf, z1], [x1, uf, z0]); o.mat(CEIL, 0.7).face([x1, f.ceil, z0], [a1, f.ceil, z1], [a0, f.ceil, z1], [x0, f.ceil, z0]); };
    piece(xs1, Xu, zf0, CAB); piece(-Xu, xs1, zf0, h0); piece(-Xu, xs1, h1, CAB); piece(-Xu, Xu, CAB, 4.95, cab); piece(-Xu, Xu, 4.95, zf1 - 0.04, cab, -0.72, 0.72); b.mat(WALL, 0.7).box(xs1, (uf + f.ceil) / 2, (h0 + h1) / 2, 0.02, uf - f.ceil, h1 - h0);
    strip(b, rear + 0.3, CAB, f.ceil, 0.62);
    for (const s of [1, -1]) for (const [o, p, q] of [[b, zf0 + 0.1, CAB], [cab, CAB, 4.72]] as const) wall(o, s, p, q, uf, f.upBelt + 0.05, f.upTop - 0.05, f.upTop - 0.02);
    { const w = f.hw(uf) - 0.012; b.mat(CEIL, 0.7).face([-w, f.ceil, CAB], [w, f.ceil, CAB], [w, uf, CAB], [-w, uf, CAB]); }
    across(b, zf0 + 0.08, uf, 3.02, WALL, 1, Xu); across(b, zf0 + 0.08, 3.82, f.upCeil - 0.1, CEIL, 1, Xu - 0.1);
    // stairwell guard
    b.mat(0x9aa09d, 0.7).box(xs1 + 0.01, uf + 0.45, (h0 + h1) / 2, 0.03, 0.9, h1 - h0); b.mat(POLE, 0.4).tube([[xs1, uf + 1.0, h0 - 0.05], [xs1, uf + 1.0, h1 - 0.4]], 0.018, sides); b.tube([[-1.1, uf + 0.95, h0], [xs1, uf + 0.95, h0], [xs1, uf, h0]], 0.016, sides, false);
    // shelf and guard rail behind the big front window
    cab.mat(0x3a4044, 0.8).box(0, uf + 0.24, 4.95, 2.1, 0.48, 0.5, 'y-'); cab.mat(POLE, 0.4).tube([[-1.05, 3.28, 4.72], [1.05, 3.28, 4.72]], 0.018, sides, false).tube([[0, uf + 0.4, 4.72], [0, 3.28, 4.72]], 0.016, sides, false);
    for (let i = 0; i < 13; i++) { const z = 3.95 - i * 0.755; row(z, uf, 1); if (z < h0 - 0.35 || z > h1 + 0.3) row(z, uf, -1); }
    for (const [x, z] of [[0.27, 3.55], [-0.27, 2.8], [0.27, 1.3], [-0.27, 0.2], [0.27, -0.95], [-0.27, -1.7], [0.27, -3.2], [-0.27, -4.0]]) pole(x, uf, f.upCeil, z, z > CAB ? cab : b);
    rail(f.upCeil - 0.22, zf0 + 0.5, 3.9, 99);
  }

  // ---- cab stand-in, seen from outside only
  const [ex, ey, ez] = [-0.62, f.floor + (retro ? 0.32 : 0.3), retro ? 3.75 : 4.2], dash = f.pt('F', 0, f.belt)[2] - 0.24;
  cab.mat(0x2a2e31, 0.7).box(ex, (low + ey) / 2, ez + 0.05, 1.0, ey - low, 1.3, 'y-');
  cab.mat(0x1d2022, 0.7).prism([[dash - 0.62, low], [dash - 0.62, f.belt - 0.12], [dash - 0.5, f.belt + 0.02], [dash - 0.02, f.belt - 0.12], [dash - 0.02, low]], -1.02, retro ? 0.1 : 0.92);
  cab.mat(0x24292c, 0.8).soft(ex, ey + 0.42, ez, 0.5, 0.12, 0.5, 0.04).soft(ex, ey + 0.82, ez - 0.28, 0.48, 0.78, 0.13, 0.05).soft(ex, ey + 1.28, ez - 0.31, 0.28, 0.18, 0.1, 0.04); cab.mat(0x111314, 0.7).box(ex, ey + 0.2, ez, 0.26, 0.36, 0.3);
  const wy = f.belt + 0.1, wz = dash - 0.72, ring: V3[] = []; for (let i = 0; i <= (hi ? 18 : 10); i++) { const a = (i / (hi ? 18 : 10)) * Math.PI * 2; ring.push([ex + Math.cos(a) * 0.23, wy + Math.sin(a) * 0.13, wz + Math.sin(a) * 0.19]); }
  cab.mat(0x0d0e0f, 0.5).tube(ring, 0.016, hi ? 5 : 3, false).tube([[ex - 0.22, wy, wz], [ex + 0.22, wy, wz]], 0.018, 4).tube([[ex, wy, wz], [ex, wy - 0.3, wz + 0.2]], 0.03, 5);
  cab.mat(0x8f9693, 0.7).box(-0.62, low + 0.75, CAB + 0.06, 1.1, 1.5, 0.04); cab.mat(0x3a4044, 0.7).box(-0.1, low + 0.5, ez + 0.1, 0.04, 1.0, 1.1);
  pole(0.42, low, f.ceil, fd.z - fd.w / 2 - 0.02, cab); pole(-0.02, low, f.ceil, 3.55, cab);
  cab.mat(retro ? 0xb9bec0 : 0x2b6fd0, 0.4, 0, retro ? 0 : 0.4).soft(0.42, low + 1.02, fd.z - fd.w / 2 - 0.02, 0.17, 0.26, 0.1, 0.03); // card reader, or the coin box
  if (dbl) strip(cab, CAB + 0.1, 4.7, f.ceil, 0.62); else strip(cab, CAB + 0.1, 4.6, f.ceil, 0.6);

  for (const [x, z] of [[0.12, 2.6], [-0.12, 1.95], [0.14, 1.35], [-0.14, 0.75], [0.62, 0.05], [0.1, 0.1], [0.62, -0.7], [-0.12, -0.45], [0.12, -1.05], [-0.1, -1.5], [0.05, -2.4], [-0.05, -3.1], [0.05, -3.8]]) standing.push(new THREE.Vector3(x, deck(z), z));
  return { body: b, cab, seats: seats.sort((p, q) => p.rank - q.rank).map((q) => q.p), standing };
}
