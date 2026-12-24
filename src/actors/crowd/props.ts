// Things in hands, and umbrellas. Drawn in the space of the bone that holds them: origin at the grip, +y up, +z forward.
import type { Carry } from './kinds';
import { type Lod, Mesh, type V3, type W } from './mesh';
import { P } from './parts';
import { BROLLY, CARRY, GRIP } from './skel';
import { L } from './tex';

const c = P.carry, w: W = [CARRY, 1], PI = Math.PI;
/** handle height of the market trolley */
export const CART = 0.93;

const BUILD: Record<Exclude<Carry, 'none'> | 'phone' | 'card' | 'umbrella' | 'paper', (m: Mesh) => void> = {
  // iced kopi in a strap carrier
  drink(m) {
    if (m.lod < 2) m.tube([[0, 0.004, 0.016], [0, -0.05, 0.03], [0, -0.115, 0.044], [0, -0.22, 0.034], [0, -0.262, 0], [0, -0.22, -0.034], [0, -0.115, -0.044], [0, -0.05, -0.03], [0, 0.004, -0.016]], Array.from({ length: 9 }, (): [number, number] => [0.007, 0.0018]), 4, w, { s: P.dark }, { up: [0, 0, 1] });
    m.loft([[-0.256, 0, 0, 0.029, 0.029, 0.029, 0.7], [-0.25, 0, 0, 0.0305, 0.0305], [-0.14, 0, 0, 0.0395, 0.0395]], { seg: 12, w, look: { s: c }, cap: 1, keep: true });
    m.loft([[-0.14, 0, 0, 0.0395, 0.0395], [-0.118, 0, 0, 0.041, 0.041], [-0.115, 0, 0, 0.044, 0.044], [-0.108, 0, 0, 0.044, 0.044], [-0.104, 0, 0, 0.038, 0.038]], { seg: 12, w, look: { s: c + 1 }, cap: 2 });
    if (m.lod < 2) m.tube([[0.008, -0.11, 0], [0.018, -0.045, 0.006]], 0.0035, 5, w, { s: c + 2 }, { cap: 2 });
  },
  // the red plastic bag from the wet market
  plastic(m) {
    m.loft([[-0.36, 0, 0, 0.05, 0.075, 0.075, 0.6], [-0.345, 0, 0, 0.062, 0.1, 0.1, 0.8], [-0.27, 0, 0, 0.066, 0.112, 0.108], [-0.18, 0, 0, 0.05, 0.1, 0.1], [-0.13, 0, 0, 0.026, 0.085, 0.085]], { seg: 14, w, look: { s: c }, cap: 1, fold: (a, k) => 1 + 0.06 * Math.sin(a * 7 + k * 5) * k });
    for (const s of [-1, 1]) m.tube([[s * 0.012, -0.135, 0.062], [s * 0.014, -0.06, 0.04], [s * 0.004, 0.002, 0], [s * 0.014, -0.06, -0.04], [s * 0.012, -0.135, -0.062]], [[0.022, 0.003], [0.012, 0.004], [0.007, 0.005], [0.012, 0.004], [0.022, 0.003]], 4, w, { s: c, sh: 0.92 }, { up: [1, 0, 0] });
  },
  cart(m) {
    const f = { s: P.metal }; m.tube([[-0.13, 0, 0], [0.13, 0, 0]], 0.014, 7, w, { s: P.dark }, { cap: 3 });
    for (const s of [-1, 1]) m.tube([[s * 0.125, 0, 0], [s * 0.125, -0.12, -0.012], [s * 0.125, -CART + 0.09, -0.012], [s * 0.14, -CART + 0.08, -0.03]], 0.0085, 5, w, f);
    m.box([0, -0.55, 0.11], [0.145, 0.225, 0.105], 0.028, w, { s: c, l: L.madras }); m.box([0, -0.318, 0.112], [0.15, 0.016, 0.115], 0.013, w, { s: c + 1 }); m.box([0, -0.63, 0.218], [0.105, 0.085, 0.012], 0.01, w, { s: c + 1 });
    if (m.lod < 2) { m.tube([[-0.12, -CART + 0.1, 0.2], [0.12, -CART + 0.1, 0.2]], 0.007, 4, w, f); for (const s of [-1, 1]) m.tube([[s * 0.13, -CART + 0.11, -0.02], [s * 0.12, -CART + 0.1, 0.2], [s * 0.12, -CART + 0.005, 0.2]], 0.007, 4, w, f); }
    for (const s of [-1, 1]) m.at([s * 0.16, -CART + 0.075, -0.035], [0, 0, PI / 2], () => { m.loft([[-0.014, 0, 0, 0.066, 0.066], [-0.013, 0, 0, 0.075, 0.075], [0.013, 0, 0, 0.075, 0.075], [0.014, 0, 0, 0.066, 0.066]], { seg: 14, w, look: { s: P.dark }, cap: 3, keep: true }); if (m.lod < 2) m.loft([[-0.018, 0, 0, 0.034, 0.034], [0.018, 0, 0, 0.034, 0.034]], { seg: 8, w, look: f, cap: 3 }); });
    if (m.lod < 2) for (let i = 0; i < 4; i++) m.tube([[-0.07 + i * 0.03, -0.32, 0.1], [-0.08 + i * 0.036, -0.23, 0.11 + (i % 2) * 0.02], [-0.1 + i * 0.05, -0.14 - (i % 2) * 0.03, 0.12]], [0.012, 0.01, 0.003], 5, w, { s: c + 3 }, { cap: 2 }); // spring onions
  },
  // folded under the arm; the slab lies along the forearm
  news(m) { m.box([0, 0, 0], [0.012, 0.085, 0.15], 0.006, w, { s: P.white }); m.at([0.0135, 0, 0], [0, PI / 2, 0], () => m.box([0, 0, 0], [0.146, 0.082, 0.001], 0.0005, w, { s: P.white, sh: 0.95 }, { s: c, l: L.news })); },
  // held open: the front page faces the world
  paper(m) { for (const s of [-1, 1]) for (const out of [true, false]) m.grid(5, 2, false, (j, i, q) => { const k = j / 4, x = out ? k : 1 - k, X = s < 0 ? -0.28 * (1 - x) : 0.28 * x; q.x = X; q.y = (i ? 0.2 : -0.2); q.z = Math.abs(X) * -0.35 + Math.sin(Math.abs(X) * 9) * 0.012 + (out ? 0.001 : 0); q.u = x; q.v = i; q.sh = out ? 1 : 0.8; }, w, { s: c, l: L.news }, out); },
  handbag(m) {
    m.box([0, -0.2, 0], [0.045, 0.075, 0.115], 0.02, w, { s: c }); if (m.lod < 2) { m.box([0, -0.168, 0], [0.048, 0.04, 0.112], 0.014, w, { s: c, sh: 0.86 }); m.box([0.049, -0.2, 0], [0.004, 0.012, 0.014], 0.003, w, { s: P.metal }); }
    for (const s of [-1, 1]) m.tube([[s * 0.03, -0.135, 0.06], [s * 0.026, -0.05, 0.05], [s * 0.012, 0.006, 0], [s * 0.026, -0.05, -0.05], [s * 0.03, -0.135, -0.06]], 0.0055, 5, w, { s: c + 1 });
  },
  tote(m) {
    m.loft([[-0.6, 0, 0, 0.03, 0.14, 0.14, 0.7], [-0.59, 0, 0, 0.045, 0.155, 0.155], [-0.42, 0, 0, 0.05, 0.16, 0.16], [-0.27, 0, 0, 0.02, 0.165, 0.165], [-0.28, 0, 0, 0.014, 0.155, 0.155, 0.3]], { seg: 14, n: 3, w, look: { s: c }, cap: 3, keep: true });
    for (const s of [-1, 1]) m.tube([[s * 0.018, -0.28, 0.085], [s * 0.014, -0.12, 0.05], [s * 0.006, 0.002, 0], [s * 0.014, -0.12, -0.05], [s * 0.018, -0.28, -0.085]], [0.012, 0.012, 0.012, 0.012, 0.012].map((v): [number, number] => [v, 0.003]), 4, w, { s: c + 1 }, { up: [1, 0, 0] });
  },
  bottle(m) { m.tube([[0, 0, 0], [0.004, -0.06, 0.018], [0, -0.1, 0.03]], 0.003, 4, w, { s: P.dark }); m.loft([[-0.3, 0, 0, 0.03, 0.03, 0.03, 0.8], [-0.295, 0, 0, 0.034, 0.034], [-0.15, 0, 0, 0.034, 0.034], [-0.13, 0, 0, 0.022, 0.022]], { seg: 10, w, look: { s: c }, cap: 1 }); m.loft([[-0.13, 0, 0, 0.026, 0.026], [-0.095, 0, 0, 0.026, 0.026]], { seg: 10, w, look: { s: c + 1 }, cap: 3 }); },
  // lies in the right palm, screen up, top edge at the finger tips
  phone(m) { m.at([0.017, -0.022, 0.004], [0, PI / 2, PI], () => m.box([0, 0, 0], [0.037, 0.076, 0.0048], 0.003, [GRIP + 1, 1], { s: P.dark }, { s: P.phone, l: L.phone, k: 2 })); },
  // fare card, pinched between thumb and fingers with most of it sticking out
  card(m) { m.at([0.004, -0.088, 0.004], [0, PI / 2, PI], () => { m.box([0, 0, 0], [0.028, 0.044, 0.0012], 0.001, [GRIP + 1, 1], { s: P.phone + 1 }); m.box([0, -0.022, 0], [0.0285, 0.009, 0.0016], 0.001, [GRIP + 1, 1], { s: P.phone + 2 }); }); },
  umbrella(m) {
    const b: W = [BROLLY, 1], R = 0.54, top = 0.72, n = m.lod > 1 ? 8 : 16, sq = (a: number, k: number) => 1 - 0.045 * k * k * (1 - Math.abs(Math.cos(a * 4))); // hem pulled in between the ribs
    for (const under of [false, true]) m.grid(n, m.lod > 1 ? 3 : 6, true, (j, i, q) => { const nv = m.lod > 1 ? 2 : 5, k = (1 - i / nv) ** 0.9, a = (j / n) * PI * 2, r = R * Math.sin(k * 1.12) / Math.sin(1.12) * sq(a, k); q.x = Math.sin(a) * r; q.z = -Math.cos(a) * r; q.y = top - 0.24 * (1 - Math.cos(k * 1.12)) / (1 - Math.cos(1.12)) - (under ? 0.006 : 0); q.u = j / n; q.v = 1 - k; q.sh = under ? 0.5 : 0.9 + 0.1 * Math.abs(Math.cos(a * 4)); }, b, { s: P.umb, l: L.panels }, under);
    m.tube([[0, -0.13, 0], [0, top + 0.045, 0]], 0.0065, 5, b, { s: P.metal }, { cap: 2 }); m.tube([[0, -0.03, 0], [0, -0.13, 0], [0, -0.16, 0.012], [0, -0.165, 0.035], [0, -0.145, 0.05]], 0.0125, 6, b, { s: P.umb + 3 }, { cap: 2 });
    if (m.lod < 2) for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2, s = Math.sin(a), k = -Math.cos(a), pt = (r: number, y: number): V3 => [s * r, y, k * r]; m.tube([pt(0.012, top - 0.2), pt(0.27, top - 0.055)], 0.0028, 3, b, { s: P.metal }); }
  },
};
export type PropId = keyof typeof BUILD;
export const PROPS = Object.keys(BUILD) as PropId[];
export function buildProp(id: PropId, lod: Lod) { const m = new Mesh(lod); BUILD[id](m); return m; }

/** Colours of the carried thing (four) and the umbrella (four). */
export function propColours(id: Carry, r: () => number): [number[], number[]] {
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const of: Partial<Record<Carry, number[][]>> = {
    drink: [[0x8a5732, 0xe9e2d4, 0xd8433a, 0], [0xb9762f, 0xe9e2d4, 0x2f8a5a, 0], [0xc9b08c, 0xe9e2d4, 0x222222, 0], [0x3a2116, 0xe9e2d4, 0xe8a23a, 0]],
    plastic: [[0xc92c33, 0, 0, 0], [0xe58aa6, 0, 0, 0], [0xe9e7e0, 0, 0, 0], [0xc92c33, 0, 0, 0], [0x7fb6cf, 0, 0, 0]],
    cart: [[0x2f5f8f, 0x1f3f66, 0xd9d2bd, 0x6f9a3a], [0x9c3440, 0x5f1f2c, 0xe6cfae, 0x6f9a3a], [0x3f7a55, 0x244a38, 0xe6dfb8, 0x7aa53f]],
    handbag: [[0x5a3426, 0x3a2118, 0, 0], [0x2b2a2e, 0x1a1a1c, 0, 0], [0x9a4a55, 0x6b2f3a, 0, 0], [0xb08a55, 0x7a5a34, 0, 0]],
    tote: [[0xe2d9c2, 0xcbbfa2, 0, 0], [0x36506e, 0x24384f, 0, 0], [0x3f6b52, 0x2a4a38, 0, 0]], bottle: [[0x4f9fc4, 0x2a5f8a, 0, 0], [0xe07a9a, 0x8f3f5c, 0, 0], [0x8fbf5a, 0x4a7a2f, 0, 0]],
  };
  const c4 = id === 'news' || id === 'none' ? [0xe6e1d2, 0x35353a, 0x35353a, 0x35353a] : pick(of[id]!);
  const u = pick([[0x1f5f9f, 0xf0ede2], [0xc33a34, 0xf0ede2], [0x23262c, 0x23262c], [0x2f7a5a, 0xe9b43a], [0x7a4a8c, 0xe3b9d6], [0xe39a2c, 0x2b3a5a], [0x23304f, 0x23304f], [0xe48aa0, 0xf6dfe2]]);
  return [c4, [u[0], u[1], 0xd9a441, 0x2a221d]];
}
