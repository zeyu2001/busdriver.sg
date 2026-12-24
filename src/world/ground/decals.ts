// Things let into the ground: covers, grates, filled trenches, tactile tiles. One mesh per chunk, drawn over the asphalt with the asphalt's own shader, so their rims grow into it.
// Also tells every painted stripe where its edges are, so that they can wear.
import * as THREE from 'three';
import type { World } from '../../core/types';

export const enum Let { Manhole, Grate, Patch, Frame, Tactile }
const CELL = 100, hash = (a: number, b: number) => { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); };
/** Every so many metres of road or pavement, a place to think about. By square of 100 m, made once. */
interface Spot { x: number; y: number; z: number; h: number; half: number; lanes: number; id: number; kind: 0 | 1 | 2 } // 0 on a road, 1 on a pavement, 2 end of a crossing
function survey(w: World): Map<string, Spot[]> {
  const out = new Map<string, Spot[]>(), put = (s: Spot) => { const k = Math.floor(s.x / CELL) + '_' + Math.floor(s.z / CELL), l = out.get(k); if (l) l.push(s); else out.set(k, [s]); };
  for (const e of w.edges) { if (e.cls === 0 || e.width < 5) continue; const p = e.pts, step = 9; let run = 4, from = 0; for (let k = 0; k + 5 < p.length; k += 3) { const dx = p[k + 3] - p[k], dy = p[k + 4] - p[k + 1], dz = p[k + 5] - p[k + 2], L = Math.hypot(dx, dz); if (L < 0.01) continue; for (; run < from + L; run += step) if (run > e.ma + 2 && run < e.len - e.mb - 2) { const t = (run - from) / L; put({ x: p[k] + dx * t, y: p[k + 1] + dy * t, z: p[k + 2] + dz * t, h: Math.atan2(dx, dz), half: e.width / 2, lanes: e.lanesF + e.lanesB, id: e.id * 977 + Math.round(run / step), kind: 0 }); } from += L; } }
  w.rings.forEach((r, n) => { const p = r.pts; let run = 9, from = 0; for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], L = Math.hypot(dx, dz); if (L < 0.01) continue; for (; run < from + L; run += 17) { const t = (run - from) / L; put({ x: p[k] + dx * t, y: 0.15, z: p[k + 1] + dz * t, h: Math.atan2(dx, dz), half: 1.7, lanes: 0, id: n * 613 + Math.round(run / 17), kind: 1 }); } from += L; } });
  w.links.forEach((l, n) => { if (l.kind === 2) return; const h = Math.atan2(l.bx - l.ax, l.bz - l.az); put({ x: l.ax, y: 0.15, z: l.az, h, half: 1.5, lanes: 0, id: n, kind: 2 }); put({ x: l.bx, y: 0.15, z: l.bz, h: h + Math.PI, half: 1.5, lanes: 0, id: n, kind: 2 }); });
  return out;
}
const surveys = new WeakMap<World, Map<string, Spot[]>>();

/** Everything let into the 400 m square at ox, oz. Needs the surfaces of that square in `w`. */
export function letIn(w: World, ox: number, oz: number, size: number): THREE.BufferGeometry | null {
  let map = surveys.get(w); if (!map) surveys.set(w, (map = survey(w)));
  const p: number[] = [], c: number[] = [], e: number[] = [], ix: number[] = [];
  /** Middle, heading, half sizes across (u, to the left) and along (v). Only where the ground is of the right sort at every corner. */
  const lay = (s: Spot, u0: number, v0: number, hu: number, hv: number, what: Let, on: string, turn = 0) => {
    const h = s.h + turn, fx = Math.sin(s.h), fz = Math.cos(s.h), x = s.x + fz * u0 + fx * v0, z = s.z - fx * u0 + fz * v0, ax = Math.cos(h), az = -Math.sin(h), bx = Math.sin(h), bz = Math.cos(h), flat = s.y < 0.2, n = what === Let.Manhole ? 14 : 4;
    if (!flat && (s.kind || Math.abs(s.y) > 0.2)) return; for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (w.surface(x + ax * hu * a + bx * hv * b, z + az * hu * a + bz * hv * b) !== on) return;
    const at = p.length / 3, y = on === 'road' ? 0.006 : on === 'plaza' ? 0.15 : 0.154, tone = hash(s.id, 5 + what), turns = ((h / (Math.PI * 2)) % 1 + 1) % 1;
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, u = n > 4 ? Math.cos(a) * hu : [-hu, hu, hu, -hu][i], v = n > 4 ? Math.sin(a) * hv : [-hv, -hv, hv, hv][i]; p.push(x + ax * u + bx * v - ox, y, z + az * u + bz * v - oz); c.push(what * 32, tone * 255, turns * 255); e.push(u, v, hu, hv); if (i > 1) ix.push(at, at + i, at + i - 1); }
  };
  for (let i = Math.floor(ox / CELL); i * CELL < ox + size; i++) for (let j = Math.floor(oz / CELL); j * CELL < oz + size; j++) for (const s of map.get(i + '_' + j) ?? []) {
    if (s.x < ox || s.z < oz || s.x >= ox + size || s.z >= oz + size) continue; const a = hash(s.id, 1), b = hash(s.id, 2), d = hash(s.id, 3), lane = s.lanes ? (s.half * 2 - 0.7) / s.lanes : 0;
    if (s.kind === 0) {
      if (d < 0.11) { const across = d < 0.035, hu = across ? s.half - 0.35 : 0.45 + 0.6 * b, hv = across ? 0.45 + 0.3 * b : 2 + 5 * a; lay(s, across ? 0 : s.half - 0.35 - lane * (Math.floor(a * s.lanes) + 0.3 + 0.4 * b), 2, hu, hv, Let.Patch, 'road'); }
      if (a < 0.13) lay(s, s.half - 0.35 - lane * (Math.floor(b * s.lanes) + 0.5 + (d - 0.5) * 0.35), 0, 0.41, 0.41, Let.Manhole, 'road', b * 6);
      if (s.id % 3 === 0) for (const side of [1, -1]) lay(s, side * (s.half - 0.31), 4, 0.205, 0.3, Let.Grate, 'road');
    } else if (s.kind === 1) { if (a < 0.3) { const big = b < 0.4; lay(s, (d - 0.5) * 1.2, 0, 0.32, big ? 0.64 : 0.32, Let.Frame, w.surface(s.x, s.z)); } }
    else { let v = 0.4; while (v < 4 && w.surface(s.x + Math.sin(s.h) * v, s.z + Math.cos(s.h) * v) !== 'road') v += 0.1; if (v < 4) lay(s, 0, v - 0.75, 1.2, 0.3, Let.Tactile, 'walk'); }
  }
  if (!ix.length) return null; const g = new THREE.BufferGeometry(), n = p.length / 3, up = new Int8Array(n * 4); for (let i = 0; i < n; i++) up[i * 4 + 1] = 127;
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(up, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(c), 3, true)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(e, 4)); g.setIndex(ix); return g;
}

/** Gives paint (marks.ts: four corners per stripe) `aEdge`: metres from the middle line, half the width, metres to the near end and to the far end. An end that runs on into the next piece counts as far away. */
export function paintEdges(g: THREE.BufferGeometry) {
  const p = g.attributes.position.array, ix = g.index!.array, e = new Float32Array((p.length / 3) * 4), far = 9, apart = (a: number, b: number) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 2] - p[b * 3 + 2]);
  type Bar = { v: number[]; w: number; l: number; on: [boolean, boolean] }; const bars: Bar[] = [];
  for (let k = 0; k < ix.length;) {
    const [a, b, c, a2, c2, d] = [0, 1, 2, 3, 4, 5].map((i) => ix[k + i]); if (a2 !== a || c2 !== c) { for (const v of [a, b, c]) e.set([0, far, far, far], v * 4); k += 3; continue; } k += 6; // three corners: the head of an arrow
    const l = apart(b, c), letter = l > 0.33 && l < 0.47, bar: Bar = { v: [a, b, c, d], w: apart(a, b) / 2, l, on: [letter, letter] }, last = bars[bars.length - 1]; // the rows of a letter touch
    if (last && apart(a, last.v[3]) < 0.07 && apart(b, last.v[2]) < 0.07) bar.on[0] = last.on[1] = true; bars.push(bar);
  }
  for (const { v, w, l, on } of bars) v.forEach((q, i) => e.set([i % 3 ? -w : w, w, (i < 2 ? 0 : l) + (on[0] ? far : 0), (i < 2 ? l : 0) + (on[1] ? far : 0)], q * 4));
  g.setAttribute('aEdge', new THREE.Float16BufferAttribute(e as unknown as number[], 4));
}
