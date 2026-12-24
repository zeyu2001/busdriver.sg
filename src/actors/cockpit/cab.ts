// Everything in the cab that never moves. Cab space: origin at the driver's eye, +x to the driver's LEFT (kerb, door), +y up, +z forward.
import * as THREE from 'three';
import type { BusKind } from '../../core/types';
import { BUS, DOORS, RETRO_DOORS } from '../specs';
import { pic, Screen, TELL } from './atlas';
import { Kit, type Rect, type Style, type V3 } from './kit';
import { LAMP } from './material';

export interface Cab {
  kind: BusKind; retro: boolean; eye: V3;
  xr: number; xl: number;                       // inner faces of the right and left walls
  gy0: number; gy1: number; lean: number;       // windscreen bottom, top, and how far the top leans back
  floor: number; step: number; plat: number; top: number; rear: number;
  belt: number;                                 // foot of the shell's side windows, where the panel behind the door stops
  side: { z0: number; z1: number; y0: number; y1: number }; door: { z0: number; z1: number; y0: number; y1: number };
  post?: number;                                // x of the pillar in a two-piece windscreen
  blind: { x0: number; x1: number; y: number };
  wheel: { c: THREE.Vector3; n: THREE.Vector3; u: THREE.Vector3; m: THREE.Matrix4; r: number };
  dials: { m: THREE.Matrix4; at: Record<'speed' | 'air' | 'rpm' | 'temp', [number, number, number]> }; // x, y, radius in the cluster plane
  tap: V3; ornament: V3; hook: V3;
  wipers: { x: number; y: number; r0: number; r1: number }[]; arc: [number, number];
  glassZ(x: number, y: number): number;
  pal: Record<'deck' | 'dash' | 'knee' | 'trim' | 'wall' | 'floor' | 'pole' | 'rubber' | 'metal' | 'door' | 'key', Style>;
}

/** Transform whose +z faces `dir` and whose +x is the viewer's right. */
export function facing(p: V3, dir: V3, up: V3 = [0, 1, 0]): THREE.Matrix4 {
  const z = new THREE.Vector3(...dir).normalize(), x = new THREE.Vector3(...up).cross(z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...p);
}

export function cabFor(kind: BusKind): Cab {
  const s = BUS[kind], retro = kind === 'retro', [ex, ey, ez] = s.eye, H = s.width / 2, d = (retro ? RETRO_DOORS : DOORS).front;
  const front = s.wheelbase / 2 + s.frontOverhang - ez, xr = -H + 0.04 - ex, xl = H - 0.04 - ex, gy0 = retro ? -0.86 : -0.93, gy1 = 0.38, lean = retro ? 0.05 : 0.1, bow = retro ? 0.07 : 0.2;
  const glassZ = (x: number, y: number) => { const a = (x + ex) / H, a2 = a * a; return front - 0.05 - bow * (0.35 * a2 + 0.65 * a2 * a2 * a2) - (lean * (y - gy0)) / (gy1 - gy0); };
  const tilt = ((retro ? 34 : 40) * Math.PI) / 180, u = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt)), n = new THREE.Vector3(0, Math.cos(tilt), -Math.sin(tilt)), c = new THREE.Vector3(0, retro ? -0.4 : -0.385, retro ? 0.45 : 0.5);
  const cz = retro ? 0.672 : 0.728;
  return {
    kind, retro, eye: [ex, ey, ez], xr, xl, gy0, gy1, lean, glassZ, floor: 0.38 - ey, step: 0.25 - ey, plat: 0.9 - ey, top: 0.45, rear: 3.2 - ez, belt: (retro ? 1.44 : kind === 'double' ? 1.27 : 1.2) - ey,
    side: { z0: -0.9, z1: glassZ(xr, 0) - 0.045, y0: -0.47, y1: 0.32 }, door: { z0: d.z - d.w / 2 - ez, z1: d.z + d.w / 2 - ez, y0: 0.25 - ey, y1: 0.12 },
    post: retro ? -ex : undefined, blind: { x0: -0.47, x1: 0.3, y: retro ? 0.325 : 0.315 },
    wheel: { c, n, u, r: retro ? 0.25 : 0.235, m: new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), u, n).setPosition(c) },
    dials: { m: facing([0, retro ? -0.358 : -0.364, cz], [0, 0.42, -0.9]), at: { speed: [-0.057, 0, 0.0525], air: [0.057, 0, 0.0525], rpm: [-0.149, -0.008, 0.033], temp: [0.149, -0.008, 0.033] } },
    tap: [1.1, -0.66, front - 0.4], ornament: [0.288, -0.385, cz + 0.072], hook: [-0.462, 0.02, cz - 0.09],
    wipers: [{ x: -0.33, y: gy0 - 0.05, r0: 0.36, r1: 1.27 }, { x: 0.87, y: gy0 - 0.05, r0: 0.24, r1: 0.88 }], arc: [0.07, 1.76],
    pal: retro ? {
      deck: { c: 0x4d5a4c, r: 0.86, grain: 0.8, wear: 0.6 }, dash: { c: 0x73836f, r: 0.72, grain: 0.7, wear: 0.85 }, knee: { c: 0x66745f, r: 0.8, grain: 0.9, wear: 0.8 }, trim: { c: 0xcfc4a2, r: 0.75, grain: 0.7, wear: 0.6 }, wall: { c: 0xd2c8a8, r: 0.8, grain: 0.7, wear: 0.5 },
      floor: { c: 0x6a5647, r: 0.9, grain: 1 }, pole: { c: 0xc9c7c0, r: 0.35, m: 0.9, grain: 0.3 }, rubber: { c: 0x1b1b1c, r: 0.9, grain: 0.5 }, metal: { c: 0xa8a7a2, r: 0.42, m: 0.85, grain: 0.5, wear: 0.4 }, door: { c: 0x7d8c78, r: 0.75, grain: 0.7, wear: 0.8 }, key: { c: 0x202123, r: 0.7, grain: 0.3, wear: 0.5 },
    } : {
      deck: { c: 0x2c2e31, r: 0.94, grain: 0.9, wear: 0.4 }, dash: { c: 0x4a4b4c, r: 0.9, grain: 0.7, wear: 0.55 }, knee: { c: 0x747470, r: 0.88, grain: 0.9, wear: 0.6 }, trim: { c: 0x8e8d87, r: 0.85, grain: 0.7, wear: 0.5 }, wall: { c: 0xb7b5ac, r: 0.85, grain: 0.7, wear: 0.4 },
      floor: { c: 0x55595c, r: 0.92, grain: 1 }, pole: { c: 0xe6ac12, r: 0.5, grain: 0.3, wear: 0.4 }, rubber: { c: 0x17181a, r: 0.92, grain: 0.5 }, metal: { c: 0x9b9c9d, r: 0.45, m: 0.8, grain: 0.5, wear: 0.4 }, door: { c: 0x74777a, r: 0.82, grain: 0.7, wear: 0.7 }, key: { c: 0x1d1e21, r: 0.75, grain: 0.3, wear: 0.5 },
    },
  };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const OUT = 2; // baked daylight above 1.5 marks parts outside the glass: full sun, no window mask

/** The curved dash: a lip that wraps round the driver, a deck running out to the glass, and a face that leans towards the eye. */
class Dash {
  private lip: THREE.CatmullRomCurve3; private out: THREE.CatmullRomCurve3;
  constructor(private c: Cab) {
    const k = c.glassZ(0, -0.44) / 0.936, V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z > 0.3 ? z * k : z);
    const L = [[-0.563, -0.485, -0.12], [-0.56, -0.485, 0.18], [-0.54, -0.475, 0.42], [-0.42, -0.42, 0.61], [-0.225, -0.315, 0.7], [0, -0.275, 0.722], [0.225, -0.315, 0.7], [0.4, -0.42, 0.62], [0.5, -0.49, 0.43], [0.525, -0.52, 0.2], [0.525, -0.53, 0]];
    const O = [[-0.588, -0.475, -0.12], [-0.588, -0.475, 0.2], [-0.586, -0.47, 0.54], [-0.54, -0.46, 0], [-0.27, -0.45, 0], [0, -0.44, 0], [0.27, -0.45, 0], [0.5, -0.46, 0], [0.62, -0.49, 0.68], [0.635, -0.52, 0.34], [0.635, -0.53, 0]];
    this.lip = new THREE.CatmullRomCurve3(L.map((p) => V(p[0], p[1], p[2])), false, 'centripetal');
    this.out = new THREE.CatmullRomCurve3(O.map((p) => (p[2] || p[0] > 0.6 ? V(p[0], p[1], p[2]) : new THREE.Vector3(p[0], p[1], c.glassZ(p[0], p[1]) - 0.012))), false, 'centripetal');
  }
  /** Lip point and the level direction pointing away from the driver. */
  at(u: number) { const p = this.lip.getPoint(u), t = this.lip.getTangent(u), n = new THREE.Vector3(-t.z, 0, t.x).normalize(); if (n.x * p.x + n.z * (p.z - 0.15) < 0) n.negate(); return { p, n, t: new THREE.Vector3(t.x, 0, t.z).normalize() }; }
  deck(u: number, v: number): V3 { const { p, n } = this.at(u), o = this.out.getPoint(u), q = p.clone().addScaledVector(n, 0.02), crown = Math.sin(v * Math.PI) * 0.012; return [mix(o.x, q.x, v), mix(o.y, q.y, v ** 1.6) + crown, mix(o.z, q.z, v)]; }
  /** The panel is set back behind the dials, like a binnacle. */
  face(u: number, v: number): V3 { const { p, n } = this.at(u), h = 0.27, k = Math.min(1, Math.max(0, (0.27 - Math.abs(p.x)) / 0.05)), o = mix(0.03, -0.055, v) + 0.045 * k * k * (3 - 2 * k); return [p.x + n.x * o, p.y - 0.024 - h * v, p.z + n.z * o]; }
  /** Frame on the leaning face: x = viewer's right, y = up the face, z = out of it. */
  frame(u: number, v: number): THREE.Matrix4 { const a = new THREE.Vector3(...this.face(u, v)), y = new THREE.Vector3(...this.face(u, Math.max(0, v - 0.1))).sub(new THREE.Vector3(...this.face(u, Math.min(1, v + 0.1)))).normalize(), { t } = this.at(u), z = t.clone().negate().cross(y).normalize(), x = new THREE.Vector3().crossVectors(y, z); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(a); }
  build(k: Kit, nu: number) {
    const { pal, plat } = this.c, S = this;
    k.grid(nu, 4, (u, v) => S.deck(u, v), pal.deck);
    k.grid(nu, 5, (u, v) => { const { p, n } = S.at(u), a = (v * 1.15 - 0.15) * Math.PI, r = 0.011, o = 0.011 - Math.sin(Math.max(0, a)) * r * 1.2; return [p.x + n.x * (a < 0 ? 0.02 : o + 0.0), p.y - r + Math.cos(Math.max(0, a)) * r + 0.001, p.z + n.z * (a < 0 ? 0.02 : o)]; }, pal.deck, { wear: (_u, v) => (v > 0.2 && v < 0.75 ? 0.8 : 0) });
    k.grid(nu, 1, (u, v) => { const { p, n } = S.at(u), f = S.face(u, 0); return [mix(p.x + n.x * 0.011, f[0], v), mix(p.y - 0.021, f[1], v), mix(p.z + n.z * 0.011, f[2], v)]; }, pal.key);
    k.grid(nu, 4, (u, v) => S.face(u, v), pal.dash);
    k.grid(nu, 3, (u, v) => { const f = S.face(u, 1), { n } = S.at(u), a = v * 1.9; return [f[0] + n.x * (1 - Math.cos(a)) * 0.022, f[1] - Math.sin(a) * 0.022, f[2] + n.z * (1 - Math.cos(a)) * 0.022]; }, pal.dash, { wear: (_u, v) => (v > 0.1 && v < 0.7 ? 1 : 0) });
    k.grid(nu, 4, (u, v) => { const f = S.face(u, 1), { n } = S.at(u), o = mix(0.03, 0.13, Math.sqrt(v)); return [f[0] + n.x * o, mix(f[1] - 0.02, plat, v), f[2] + n.z * o]; }, pal.knee);
  }
}

export interface Built { solid: Kit; mirrors: Record<'left' | 'right' | 'centre', THREE.Matrix4>; screens: { m: THREE.Matrix4; w: number; h: number; uv: Rect }[] }

export function buildCab(c: Cab, white: [number, number], hi: boolean): Built {
  const k = new Kit(white, !hi), P = c.pal, N = (a: number, b: number) => (hi ? a : b), dash = new Dash(c), screens: Built['screens'] = [];
  const paper = (cc = 0xffffff, lamp = 0, r = 0.7): Style => ({ c: cc, r, grain: 0.15, wear: 0.1, lamp });
  /** Thin printed card, 0.6 mm, facing local +z. */
  const card = (w: number, h: number, uv: Rect, o: { d?: number; r?: number; edge?: Style; face?: Style } = {}) => k.plate(w, h, o.d ?? 0.0012, o.r ?? 0.004, o.edge ?? paper(0xe9e6da), { bevel: 0, face: o.face ?? paper(), uv, seg: 2 });
  dash.build(k, N(42, 22));

  // --- instrument cluster
  k.mat(c.dials.m, () => {
    k.at([0, -0.008, -0.022], null, () => k.plate(0.412, 0.156, 0.02, 0.03, { ...P.key, c: c.retro ? 0x2a2c2a : 0x1c1d20 }, { bevel: 0.004, seg: N(6, 3) }));
    const face = (key: 'speed' | 'air' | 'rpm' | 'temp', art: 'speedo' | 'air' | 'rpm' | 'temp') => { const [x, y, r] = c.dials.at[key], uv = pic(art);
      k.at([x, y, 0], null, () => {
        const seg = r > 0.04 ? N(32, 18) : N(22, 14), st: Style = { c: 0xffffff, r: 0.8, grain: 0.05, lamp: LAMP.back }, mid = k.vert(0, 0, 0.0005, 0, 0, 1, st, 0, (uv.u0 + uv.u1) / 2, (uv.v0 + uv.v1) / 2), ring: number[] = [];
        for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a); ring.push(k.vert(cs * r, sn * r, 0.0005, 0, 0, 1, st, 0, mix(uv.u0, uv.u1, cs * 0.5 + 0.5), mix(uv.v0, uv.v1, sn * 0.5 + 0.5))); }
        for (let i = 0; i < seg; i++) k.tri(mid, ring[i], ring[(i + 1) % seg]);
        k.at([0, 0, 0], [Math.PI / 2, 0, 0], () => k.lathe([[r + 0.0045, -0.002], [r + 0.0045, 0.006], [r + 0.003, 0.0085], [r + 0.0005, 0.0085], [r - 0.0015, 0.001]], seg, c.retro ? { ...P.metal, r: 0.3 } : { c: 0x3a3c3f, r: 0.6, m: 0.3, wear: 0.4, grain: 0.2 }));
      }); };
    face('speed', 'speedo'); face('air', 'air'); face('rpm', 'rpm'); face('temp', 'temp');
    const lamps = [LAMP.left, LAMP.right, LAMP.frontOpen, LAMP.beam, LAMP.bell, LAMP.brake, LAMP.air, 0], tint = [0x1c5f28, 0x1c5f28, 0x7a2419, 0x24527a, 0x7a1d15, 0x7a1d15, 0x7a1d15, 0x70481a], x0 = [-0.04, 0.04, -0.119, -0.102, -0.085, 0.085, 0.102, 0.119];
    TELL.forEach((_, i) => k.at([x0[i], -0.0655, 0], null, () => card(0.0165, 0.0165, pic('tell', i, 8), { r: 0.002, face: { c: tint[i], r: 0.8, grain: 0, lamp: lamps[i] } })));
    k.at([0, -0.061, 0], null, () => k.plate(0.056, 0.024, 0.004, 0.003, P.key));
    screens.push({ m: c.dials.m.clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.061, 0.0046)), w: 0.05, h: 0.018, uv: Screen.gear });
  });

  // --- chunky rocker switches, lit from behind at night
  const rocker = (icon: number, down: boolean, led: number) => {
    if (hi) k.plate(0.039, 0.056, 0.004, 0.004, P.key, { bevel: 0, seg: 2 });
    k.at([0, 0, 0.003], [down ? 0.16 : -0.16, 0, 0], () => {
      k.at([0, 0, -0.002], null, () => k.plate(0.031, 0.047, 0.0115, 0.003, { ...P.key, c: 0x2a2c2f, wear: 0.9 }, { bevel: 0.0022, seg: 2 }));
      k.at([0, 0.0085, 0.0096], null, () => card(0.025, 0.025, pic('icons', icon % 6, 6, Math.floor(icon / 6), 2, 3), { r: 0.002, d: 0.0003, face: { c: 0xffc27a, r: 0.75, grain: 0.1, lamp: LAMP.back } }));
      k.at([0, -0.0145, 0.0094], null, () => k.plate(0.016, 0.0045, 0.0012, 0.001, { c: led === LAMP.beam ? 0x55b8ff : 0xffa93a, r: 0.5, grain: 0, lamp: led }, { seg: 1, bevel: 0.0003 }));
    });
  };
  [[0.69, 0, 1, LAMP.beam], [0.724, 1, 0, LAMP.back], [0.758, 5, 1, LAMP.back], [0.792, 3, 1, LAMP.back]].forEach(([u, i, d, l]) => k.mat(dash.frame(u, 0.24), () => rocker(i, !!d, l)));
  [[0.69, 2, 0], [0.724, 8, 0], [0.758, 6, 1], [0.792, 7, 0]].forEach(([u, i, d]) => k.mat(dash.frame(u, 0.5), () => rocker(i, !!d, LAMP.back)));
  [[0.41, 4], [0.376, 10], [0.342, 11], [0.308, 9]].forEach(([u, i]) => k.mat(dash.frame(u, 0.24), () => rocker(i, false, LAMP.back)));
  // --- door buttons: green = shut and ready, red = open
  const button = (col: number, lamp: number) => { k.at([0, 0, 0], [Math.PI / 2, 0, 0], () => { k.lathe([[0.0215, 0], [0.0205, 0.008], [0.0165, 0.0085], [0.0165, 0.004]], N(16, 10), { ...P.metal, r: 0.5 }); k.lathe([[0.0158, 0.003], [0.0156, 0.0135], [0.0105, 0.017], [0, 0.0176]], N(16, 10), { c: col, r: 0.55, grain: 0.15, wear: 0.3, lamp }); }); };
  [[0.861, 0.2, LAMP.frontShut, LAMP.frontOpen, 'one'], [0.861, 0.44, LAMP.rearShut, LAMP.rearOpen, 'two']].forEach(([u, v, g, r, lab]) => k.mat(dash.frame(u as number, v as number), () => {
    k.at([0, 0, -0.001], null, () => k.plate(0.14, 0.056, 0.003, 0.006, { ...P.key, c: 0x2b2d31 }));
    k.at([-0.05, 0, 0.0022], null, () => card(0.026, 0.026, pic(lab as 'one' | 'two'), { r: 0.003, face: { c: 0xffffff, r: 0.8, grain: 0.2, lamp: 0 } }));
    k.at([-0.008, 0, 0.002], null, () => button(0x17853a, g as number)); k.at([0.041, 0, 0.002], null, () => button(0xa81d14, r as number));
  }));
  // parking brake: a yellow knob on the right, where the hand falls
  k.mat(dash.frame(0.217, 0.12), () => { k.plate(0.07, 0.07, 0.004, 0.01, P.key); k.at([0, 0, 0.004], [Math.PI / 2, 0, 0], () => { k.cyl(0.007, 0.006, 0.03, 10, P.metal); k.at([0, 0.028, 0], null, () => k.lathe([[0, 0], [0.016, 0], [0.019, 0.005], [0.018, 0.014], [0.011, 0.02], [0, 0.021]], N(18, 10), { c: 0xe3b021, r: 0.6, wear: 0.6, grain: 0.4 })); }); });
  // round air vents
  if (hi) for (const u of [0.267, 0.64]) k.mat(dash.frame(u, u < 0.5 ? 0.3 : 0.86), () => { k.at([0, 0, 0], [Math.PI / 2, 0, 0], () => k.lathe([[0.034, 0], [0.032, 0.008], [0.026, 0.008], [0.024, 0.001], [0, 0.001]], N(18, 10), P.key)); for (let i = -2; i <= 2; i++) k.at([0, i * 0.0085, 0.004], [0.5, 0, 0], () => k.box(2 * Math.sqrt(0.024 ** 2 - (i * 0.0085) ** 2), 0.0012, 0.008, P.key, 0)); });
  // demister slots along the foot of the glass
  for (let i = 0; i < 9; i++) { const p = dash.deck(mix(0.32, 0.64, i / 8), 0.14); k.at([p[0], p[1] + 0.0005, p[2]], null, () => k.box(0.055, 0.002, 0.009, { c: 0x08090a, r: 1, grain: 0 }, 0)); }

  // --- driver's console: a screen on a stalk
  const con: V3 = [0.468, -0.322, c.dials.m.elements[14] - 0.022], cm = facing(con, [-0.5, 0.3, -0.9]);
  k.mat(cm, () => {
    k.at([0, -0.006, -0.034], null, () => k.plate(0.196, 0.158, 0.034, 0.012, { ...P.key, c: 0x26282b, wear: 0.7 }, { bevel: 0.004, back: true }));
    for (let i = 0; i < 6; i++) k.at([-0.07 + i * 0.028, -0.073, 0], null, () => k.plate(0.02, 0.0075, 0.0024, 0.002, { c: i === 5 ? 0x9c2b22 : 0x4b4e52, r: 0.7, wear: 0.7 }, { seg: 2, bevel: 0.0008 }));
    k.at([0, -0.12, -0.03], null, () => k.box(0.05, 0.1, 0.022, P.key));
  });
  screens.push({ m: cm.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.007, 0.0012)), w: 0.176, h: 0.11, uv: Screen.console });

  // --- paper timetable on a clipboard, propped against the right pillar
  k.mat(facing([-0.428, -0.33, c.glassZ(-0.428, -0.33) - 0.1], [0.42, 0.34, -0.9]), () => {
    k.at([0, 0, -0.004], [0, 0, 0.02], () => { k.plate(0.118, 0.17, 0.0035, 0.006, { c: 0x6d4a2c, r: 0.8, grain: 0.9, wear: 0.8 }); k.at([0, -0.007, 0.0036], [0, 0, -0.035], () => card(0.104, 0.143, pic('timetable'), { r: 0.001 })); k.at([0, 0.074, 0.004], null, () => { k.plate(0.045, 0.017, 0.004, 0.003, P.metal); k.at([0, 0.006, 0.006], [0, 0, Math.PI / 2], () => k.at([0, -0.02, 0], null, () => k.cyl(0.0035, 0.0035, 0.04, 8, P.metal))); }); });
  });
  k.mat(dash.frame(0.453, 0.6), () => k.at([0.0, 0, 0.0008], [0, 0, -0.05], () => card(0.04, 0.04, pic('note'), { r: 0.0004, d: 0.0006 })));

  // a small raised tray with a non-slip mat, home of the captain's ornament
  { const [x, y, z] = c.ornament; k.at([x, y - 0.034, z], [0, 0.3, 0], () => { k.box(0.112, 0.064, 0.088, P.deck, 0.012); k.at([0, 0.032, 0], [-Math.PI / 2, 0, 0], () => k.plate(0.09, 0.066, 0.0018, 0.008, P.rubber, { bevel: 0.0008 })); }); }

  // --- steering column with its shroud, pedals, platform
  k.mat(c.wheel.m, () => { k.at([0, 0, -0.045], [-Math.PI / 2, 0, 0], () => k.lathe([[0.046, 0], [0.05, 0.03], [0.058, 0.12], [0.075, 0.24]], N(22, 12), P.key, Math.PI * 2, 1.2)); });
  const floorStyle = P.floor, mat: Style = { c: 0x26282a, r: 0.95, grain: 1, wear: 0.4 };
  k.grid(6, 9, (u, v) => [mix(c.xr, 0.63, u), c.plat, mix(c.rear, 0.75, v)], mat, { flip: true });
  if (hi) for (const [x, w, a] of [[-0.07, 0.085, 0.85], [0.06, 0.075, 0.95]]) k.at([x, c.plat + 0.1, 0.6], [-a, 0, 0], () => { k.plate(w, 0.17, 0.014, 0.012, { ...P.key, wear: 1 }, { bevel: 0.003 }); for (let i = 0; i < 6; i++) k.at([0, -0.06 + i * 0.024, 0.014], null, () => k.box(w - 0.015, 0.006, 0.004, P.rubber, 0)); });
  k.at([0, -0.86, -0.08], null, () => k.box(0.5, 0.13, 0.5, { c: 0x27324a, r: 0.95, grain: 1, wear: 0.3 }, 0.045));

  // --- walls, side window frame, sill
  const wall = (x: number, z0: number, z1: number, y0: number, y1: number, s: Style, left: boolean) => { if (z1 - z0 < 0.005 || y1 - y0 < 0.005) return; k.grid(Math.max(1, Math.round((z1 - z0) / 0.16)), Math.max(1, Math.round((y1 - y0) / 0.16)), (u, v) => [x, mix(y0, y1, v), mix(z0, z1, u)], s, { flip: !left }); };
  const sd = c.side, dr = c.door;
  wall(c.xr, c.rear, sd.z1 + 0.1, c.plat, sd.y0, P.knee, false); wall(c.xr, c.rear, sd.z1 + 0.05, sd.y1, c.top, P.wall, false); wall(c.xr, c.rear, sd.z0, sd.y0, sd.y1, P.wall, false);
  k.at([c.xr + 0.026, sd.y0 - 0.014, -0.5], null, () => k.box(0.06, 0.03, 0.8, P.trim, 0.009)); k.at([c.xr + 0.03, -0.62, -0.5], null, () => k.box(0.06, 0.22, 0.78, P.knee, 0.02));
  const loop = (pts: V3[], r: number, s: Style, seg = 6) => k.tube(pts.concat([pts[0]]), r, seg, hi ? pts.length * 3 : pts.length, s, { straight: true, caps: false });
  const frame = (a: V3, b: V3, wA: number, wB: number, s: Style) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), y = d.clone().normalize(), x = new THREE.Vector3(1, 0, 0), z = x.clone().cross(y).normalize(); x.crossVectors(y, z); k.mat(new THREE.Matrix4().makeBasis(x, y, z).setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), () => k.box(wA, l, wB, s, 0.004)); };
  const X = c.xr + 0.006, zm = mix(sd.z0, sd.z1, 0.5);
  frame([X, sd.y0, sd.z0], [X, sd.y1, sd.z0], 0.022, 0.03, P.rubber); frame([X, sd.y0, sd.z1 + 0.004], [X, sd.y1, sd.z1 + 0.004], 0.014, 0.012, P.rubber); frame([X, sd.y1, sd.z0], [X, sd.y1, sd.z1], 0.022, 0.026, P.rubber); frame([X, sd.y0 + 0.006, sd.z0], [X, sd.y0 + 0.006, sd.z1], 0.022, 0.026, P.rubber);
  frame([X + 0.004, sd.y0, zm], [X + 0.004, sd.y1, zm], 0.02, 0.024, P.metal); k.at([X + 0.018, sd.y0 + 0.36, zm - 0.02], null, () => k.box(0.014, 0.07, 0.016, P.key));

  // Right pillar: thin, with a soft inward bulge so it catches a line of light.
  const ns = N(8, 5), yb = -0.52;
  k.grid(5, ns, (u, v) => { const y = mix(yb, c.top, v), gz = c.glassZ(c.xr + 0.03, y), a = u * Math.PI; return [mix(c.xr + 0.03, c.xr, u) + Math.sin(a) * 0.012, y, mix(gz - 0.004, sd.z1, u) - Math.sin(a) * 0.01]; }, P.trim);
  // Left pillar between the glass and the door, with its emergency release.
  const zl = (y: number) => c.glassZ(c.xl - 0.05, y);
  k.grid(6, N(10, 6), (u, v) => { const y = mix(c.floor, c.top, v), a = u * Math.PI; return [mix(c.xl - 0.05, c.xl, u ** 0.7) - Math.sin(a) * 0.012, y, mix(zl(y) - 0.004, dr.z1, u)]; }, P.wall, { flip: true });
  k.mat(facing([c.xl - 0.045, -0.28, mix(zl(-0.28), dr.z1, 0.55)], [-0.9, 0.12, -0.45]), () => { card(0.085, 0.085, pic('exit'), { r: 0.006 }); k.at([0, -0.075, 0], null, () => { k.plate(0.05, 0.05, 0.012, 0.01, { c: 0xc3281c, r: 0.6, wear: 0.5 }); k.at([0, 0, 0.012], null, () => k.box(0.036, 0.012, 0.014, { c: 0xc3281c, r: 0.6, wear: 0.8 }, 0.003)); }); });

  // Black gasket round the windscreen, and the centre post of the old bus.
  { const pts: V3[] = [], a = c.xr + 0.028, b = c.xl - 0.045, n = N(16, 9), G = (x: number, y: number): V3 => [x, y, c.glassZ(x, y) - 0.004]; for (let i = 0; i <= n; i++) pts.push(G(mix(a, b, i / n), c.gy0)); for (let i = 1; i < 5; i++) pts.push(G(b, mix(c.gy0, c.gy1, i / 5))); for (let i = 0; i <= n; i++) pts.push(G(mix(b, a, i / n), c.gy1)); for (let i = 1; i < 5; i++) pts.push(G(a, mix(c.gy1, c.gy0, i / 5))); k.tube(pts.concat([pts[0]]), 0.0085, 5, pts.length, P.rubber, { straight: true, caps: false });
    if (c.post !== undefined) { const x = c.post; frame([x, c.gy0, c.glassZ(x, c.gy0) - 0.01], [x, c.gy1, c.glassZ(x, c.gy1) - 0.01], 0.045, 0.03, P.trim); } }

  // --- low ledge at the left front, panel down to the entrance floor
  { const y = c.gy0 - 0.02, z0 = c.tap[2] - 0.075, x0 = 0.635, x1 = c.xl - 0.03, n = N(9, 5);
    k.grid(n, 3, (u, v) => { const x = mix(x0, x1, u); return [x, y, mix(z0 + 0.02, c.glassZ(x, y) + 0.01, v)]; }, P.dash, { flip: true });
    k.grid(n, 3, (u, v) => { const a = (v * Math.PI) / 2; return [mix(x0, x1, u), y - 0.02 + Math.cos(a) * 0.02, z0 + 0.02 - Math.sin(a) * 0.02]; }, P.dash, { wear: () => 0.9 });
    k.grid(n, 6, (u, v) => [mix(x0, x1, u), mix(y - 0.02, c.floor, v), z0], P.knee);
    k.at([mix(x0, x1, 0.3), mix(y, c.floor, 0.45), z0], [0, Math.PI, 0], () => { k.plate(0.42, 0.5, 0.006, 0.02, P.knee, { bevel: 0.003 }); for (const sx of [-1, 1]) for (const sy of [-1, 1]) k.at([sx * 0.19, sy * 0.23, 0.006], [Math.PI / 2, 0, 0], () => k.cyl(0.006, 0.005, 0.003, 8, P.metal)); });
    // fire extinguisher in its corner
    k.at([x1 - 0.13, c.floor + 0.02, z0 - 0.085], null, () => { k.lathe([[0, 0], [0.05, 0], [0.056, 0.01], [0.056, 0.3], [0.045, 0.34], [0.018, 0.365], [0.018, 0.39], [0, 0.39]], N(18, 10), { c: 0xb82218, r: 0.5, grain: 0.3, wear: 0.3 }); k.at([0, 0.41, 0], null, () => k.box(0.022, 0.03, 0.075, P.key)); k.tube([[0.02, 0.39, 0], [0.07, 0.36, -0.01], [0.075, 0.2, -0.02], [0.06, 0.08, -0.02]], 0.007, 6, N(12, 6), P.rubber); });
    k.tube([[x1 - 0.03, y - 0.35, z0 - 0.04], [x1 - 0.035, y + 0.1, z0 - 0.045], [x1 - 0.06, y + 0.42, z0 - 0.03], [x1 - 0.05, c.top - 0.25, z0 + 0.04], [x1 - 0.03, c.top, z0 + 0.06]], 0.016, N(8, 5), N(13, 8), P.pole);
  }
  // A few permits on the lower corner of the glass, then the famous one.
  const onGlass = (x: number, y: number, w: number, h: number, uv: Rect, r = 0.004) => { const e2 = 0.02, dx = (c.glassZ(x + e2, y) - c.glassZ(x - e2, y)) / (2 * e2), dy = (c.glassZ(x, y + e2) - c.glassZ(x, y - e2)) / (2 * e2); k.mat(facing([x, y, c.glassZ(x, y) - 0.006], [dx, dy, -1]), () => card(w, h, uv, { r })); };
  onGlass(0.85, -0.385, 0.098, 0.098, pic('durian'), 0.012); onGlass(-0.352, -0.352, 0.06, 0.04, pic('flag'), 0.002);

  // --- ceiling, header with the destination-sign box, roller sun blind
  const slope = c.kind === 'double' ? 0.17 : 0;
  k.grid(N(14, 8), N(10, 6), (u, v) => { const z = mix(c.rear, 0.46, v); return [mix(c.xr, c.xl, u), c.top - slope * Math.min(1, Math.max(0, (-0.75 - z) / 0.5)), z]; }, P.wall);
  const hx = N(18, 10), hz = 0.46; let prev = [hz, c.top];
  for (const [f, y, w] of [[0.02, c.top - 0.028, 1], [0.9, c.gy1 + 0.012, 0], [0.94, c.gy1 - 0.008, 1], [1, c.gy1 - 0.006, 0]] as const) { const a = prev, b = [f, y]; prev = b; const zf = (x: number, q: number) => (q === hz ? hz : mix(hz, c.glassZ(x, c.gy1) - 0.004, q)); k.grid(hx, 1, (u, v) => { const x = mix(c.xr, c.xl, u); return [x, mix(a[1], b[1], v), mix(zf(x, a[0]), zf(x, b[0]), v)]; }, P.trim, { wear: () => w }); }
  // service hatches lie on the sloping header; the glass curves away from them, so they are set by their lowest corner
  { const z0 = mix(hz, c.glassZ(0.62, c.gy1), 0.02), z1 = mix(hz, c.glassZ(0.62, c.gy1), 0.9), ya = c.top - 0.028, yb = c.gy1 + 0.012, fall = (yb - ya) / (z1 - z0), low = (x: number, z: number) => mix(ya, yb, (z - z0) / (mix(hz, c.glassZ(x, c.gy1), 0.9) - z0));
    const zc = mix(z0, z1, 0.5), hatch = (x: number, w: number) => k.mat(facing([x, Math.min(low(x - w / 2, zc + 0.09) + fall * -0.09, low(x + w / 2, zc + 0.09) + fall * -0.09, low(x, zc)) - 0.001, zc], [0, -1, fall]), () => { k.plate(w, 0.18, 0.006, 0.01, { ...P.trim, wear: 0.7 }, { bevel: 0.003 }); for (const s of [-1, 1]) k.at([s * w * 0.36, -0.07, 0.008], null, () => { k.plate(0.05, 0.018, 0.004, 0.004, P.metal); k.at([0, 0, 0.004], [0, 0, 0.3 * s], () => k.box(0.03, 0.007, 0.006, P.key, 0.001)); }); });
    hatch(-0.1, 0.6); hatch(0.95, 0.6);
    k.mat(facing([0.62, c.gy1 + 0.03, 0.69], [0, -0.55, -0.9]), () => { card(0.12, 0.04, pic('hatch')); }); k.mat(facing([1.42, c.gy1 + 0.02, 0.6], [-0.4, -0.55, -0.9]), () => card(0.13, 0.055, pic('plate'), { r: 0.002, face: { c: 0xffffff, r: 0.45, m: 0.4, grain: 0.4 } })); }
  { const b = c.blind, z = c.glassZ(b.x0, 0.36) - 0.03, w = b.x1 - b.x0, xm = (b.x0 + b.x1) / 2, cloth: Style = { c: c.retro ? 0x3f5a46 : 0x4a545a, r: 0.95, grain: 0.6, lift: 0.5 };
    k.at([xm, 0.388, z], null, () => k.box(w + 0.03, 0.044, 0.042, P.trim, 0.012));
    k.grid(N(16, 10), 2, (u, v) => [mix(b.x0 + 0.01, b.x1 - 0.01, u), mix(b.y, 0.4, v), z + 0.004 + Math.sin(u * 60) * 0.0009], cloth, { flip: true }); k.grid(8, 1, (u, v) => [mix(b.x0 + 0.01, b.x1 - 0.01, u), mix(b.y, 0.4, v), z + 0.007], cloth);
    k.at([b.x0 + 0.005, b.y, z + 0.005], [0, 0, -Math.PI / 2], () => k.cyl(0.0065, 0.0065, w - 0.01, N(10, 6), P.metal));
    k.tube([[b.x1 - 0.06, b.y, z], [b.x1 - 0.058, b.y - 0.035, z - 0.002], [b.x1 - 0.06, b.y - 0.052, z]], 0.0013, 5, 5, P.trim); k.at([b.x1 - 0.06, b.y - 0.064, z], null, () => k.ball(0.006, 0.009, 0.006, 8, { c: 0xc9b98d, r: 0.7 })); }
  // camera notice
  k.mat(facing([c.xl - 0.004, -0.18, dr.z0 - 0.13], [-1, 0, 0]), () => card(0.15, 0.1, pic('smile')));

  // --- door side: header with the laminated sign, panel behind the door, posts
  wall(c.xl, dr.z0, dr.z1, dr.y1, c.top, P.wall, true); wall(c.xl, c.rear, dr.z0, c.floor, c.belt, P.wall, true); wall(c.xl, c.rear, dr.z0, 0.2, c.top, P.wall, true); wall(c.xl, dr.z0 - 0.1, dr.z0, c.belt, 0.2, P.wall, true);
  k.at([c.xl - 0.055, dr.y1 + 0.15, (dr.z0 + dr.z1) / 2], null, () => k.box(0.12, 0.25, dr.z1 - dr.z0 + 0.04, P.wall, 0.02));
  k.mat(facing([c.xl - 0.118, dr.y1 + 0.158, (dr.z0 + dr.z1) / 2 - 0.02], [-1, -0.04, 0]), () => { k.at([0, 0, 0], [0, 0, 0.008], () => k.plate(0.62, 0.194, 0.0015, 0.01, paper(0xffffff, 0, 0.32), { bevel: 0.0004, face: paper(0xffffff, 0, 0.32), uv: pic('rear') })); for (const s of [-1, 1]) k.at([s * 0.24, 0.092, 0.001], [0, 0, 0.1 * s], () => k.plate(0.05, 0.02, 0.001, 0.001, { c: 0xe9ddb0, r: 0.4, grain: 0.6 })); });
  for (const z of [dr.z0 - 0.012, dr.z1 + 0.012]) k.at([c.xl - 0.008, (dr.y0 + dr.y1) / 2, z], null, () => k.box(0.03, dr.y1 - dr.y0, 0.024, P.rubber, 0.004));
  k.at([c.xl - 0.065, dr.y1 + 0.026, (dr.z0 + dr.z1) / 2], [Math.PI / 2, 0, 0], () => k.plate(0.05, 0.36, 0.006, 0.008, { c: 0xfff1d6, r: 0.6, grain: 0, lamp: LAMP.saloon }));

  // --- entrance floor, step with yellow nosing, notices underfoot
  const xs = c.xl - 0.3;
  k.grid(N(9, 5), N(14, 7), (u, v) => [mix(0.63, xs, u), c.floor, mix(c.rear, c.tap[2] - 0.07, v)], floorStyle, { flip: true });
  k.grid(3, N(8, 5), (u, v) => [mix(xs, c.xl + 0.04, u), c.step, mix(dr.z0 - 0.03, dr.z1 + 0.03, v)], floorStyle, { flip: true });
  k.grid(1, 4, (u, v) => [xs, mix(c.step, c.floor, u), mix(dr.z0 - 0.03, dr.z1 + 0.03, v)], { c: 0x3a3c3e, r: 0.9, grain: 1 });
  for (const z of [dr.z0 - 0.38, dr.z1 + 0.03]) k.grid(2, 1, (u, v) => [mix(xs, c.xl + 0.04, u), c.floor, z < 0 ? mix(c.rear, dr.z0 - 0.03, v) : mix(dr.z1 + 0.03, dr.z1 + 0.05, v)], floorStyle, { flip: true });
  const lay = (x: number, z: number, y: number, w: number, h: number, uv: Rect, up: V3) => k.mat(facing([x, y, z], [0, 1, 0], up), () => card(w, h, uv, { d: 0.002, r: 0.002, face: { c: 0xffffff, r: 0.9, grain: 0.9 } }));
  lay(xs - 0.035, (dr.z0 + dr.z1) / 2, c.floor + 0.0005, dr.z1 - dr.z0 - 0.02, 0.07, pic('step'), [1, 0, 0]); lay((0.68 + xs) / 2, dr.z0 - 0.12, c.floor + 0.0005, xs - 0.72, 0.085, pic('line'), [0, 0, 1]);
  k.grid(1, N(14, 7), (u, v) => [0.632, mix(c.floor, c.plat, u), mix(c.rear, c.tap[2] - 0.07, v)], P.knee, {});

  // --- cab half-door, its rail and catch, and the posts that hold the perspex
  { const x = 0.625, z0 = -0.8, z1 = -0.09, yt = -0.52, y0 = c.plat + 0.03;
    k.at([x, (y0 + yt) / 2, (z0 + z1) / 2], null, () => k.box(0.03, yt - y0, z1 - z0, P.door, 0.008));
    k.at([x - 0.016, (y0 + yt) / 2 - 0.05, (z0 + z1) / 2], [0, -Math.PI / 2, 0], () => { k.plate(0.5, 0.42, 0.006, 0.02, { ...P.door, c: c.retro ? 0x6c7a67 : 0x5f6265 }, { bevel: 0.003 }); k.at([0, -0.05, 0.006], null, () => k.plate(0.3, 0.2, 0.03, 0.012, P.key, { bevel: 0.006 })); k.at([0.03, 0.06, 0.012], [0, 0, 0.05], () => card(0.15, 0.2, pic('timetable'), { r: 0.002 })); });
    k.at([x - 0.02, yt - 0.09, z1 - 0.07], null, () => { k.box(0.02, 0.05, 0.075, P.metal, 0.004); k.at([-0.016, 0, 0.02], null, () => k.box(0.012, 0.014, 0.09, P.metal, 0.004)); });
    k.at([x, yt + 0.004, z0], [Math.PI / 2, 0, 0], () => k.cyl(0.016, 0.016, z1 - z0 + 0.1, N(12, 8), P.metal));
    k.at([x, yt, z0], null, () => k.cyl(0.011, 0.011, 0.64, N(10, 6), P.metal));
    k.at([0.58, mix(c.plat, -0.55, 0.5), 0.0], null, () => k.box(0.12, -0.54 - c.plat, 0.03, P.dash, 0.008));
    k.at([0.665, c.floor, -0.86], null, () => k.cyl(0.0155, 0.0155, c.top - c.floor, N(12, 7), P.pole)); k.at([1.56, c.floor, dr.z0 - 0.06], null, () => k.cyl(0.017, 0.017, c.top - c.floor - slope, N(14, 8), P.pole));
    // back wall of the cab
    k.grid(5, 6, (u, v) => [mix(c.xr, 0.63, u), mix(c.plat, -0.25, v), -0.86], P.wall); k.grid(4, 1, (u, v) => [mix(c.xr, 0.63, u), mix(0.3, c.top, v), -0.86], P.wall); for (const xx of [c.xr + 0.03, 0.6]) frame([xx, -0.25, -0.86], [xx, 0.3, -0.86], 0.06, 0.03, P.wall);
  }
  // --- fare readers
  const reader = () => { k.at([0, 0, -0.045], null, () => k.plate(0.115, 0.172, 0.045, 0.018, { c: c.retro ? 0x3b6a62 : 0x2f6f7e, r: 0.7, wear: 0.6, grain: 0.3 }, { bevel: 0.007, back: true, seg: N(5, 3) })); k.at([0, 0.002, 0], null, () => card(0.094, 0.13, pic('reader'), { r: 0.008, face: { c: 0xffffff, r: 0.45, grain: 0.1, lamp: LAMP.reader } }));
    k.at([0, 0.094, -0.022], null, () => k.box(0.07, 0.018, 0.03, { c: 0x1c6b3d, r: 0.5, grain: 0, lamp: LAMP.tap }, 0.006)); for (const s of [-1, 1]) k.at([s * 0.0585, 0, -0.022], null, () => k.box(0.004, 0.12, 0.012, { c: 0x1c6b3d, r: 0.5, grain: 0, lamp: LAMP.tap }, 0.001)); };
  k.tube([[c.tap[0], c.gy0 - 0.02, c.tap[2] + 0.07], [c.tap[0], c.tap[1] - 0.05, c.tap[2] + 0.06], [c.tap[0], c.tap[1], c.tap[2] + 0.03]], 0.016, 10, 8, P.pole); k.mat(facing(c.tap, [-0.28, 0.42, -0.86]), reader);
  k.at([0.69, -0.72, -0.13], null, () => k.box(0.07, 0.05, 0.05, P.key)); k.mat(facing([0.765, -0.7, -0.13], [0.92, 0.38, 0.1]), reader);

  // --- mirrors: glass is separate, arms and shells are outside parts
  const mirrors = {
    right: facing([-0.925, -0.03, c.glassZ(c.xr, 0) + 0.24], [0.36, 0.03, -1]), left: facing([1.47, -0.03, c.glassZ(0.9, 0) + 0.56], [-0.62, 0.02, -1]), centre: facing([0.44, 0.285, c.glassZ(0.44, 0.285) - 0.085], [-0.18, -0.2, -1]),
  };
  const from = k.count, shell: Style = { c: c.retro ? 0xb9b9b4 : 0x1b1c1e, r: c.retro ? 0.4 : 0.6, m: c.retro ? 0.7 : 0, grain: 0.3, wear: 0.3 };
  for (const side of ['right', 'left'] as const) {
    k.mat(mirrors[side], () => { k.at([0, 0, -0.062], null, () => k.plate(0.236, 0.412, 0.0605, 0.036, shell, { bevel: 0.008, back: true, seg: N(5, 3) })); });
    const m = new THREE.Vector3().setFromMatrixPosition(mirrors[side]), sx = side === 'right' ? c.xr - 0.02 : c.xl - 0.1, z0 = c.glassZ(sx, 0.42) + 0.05;
    k.tube([[sx, 0.47, z0], [mix(sx, m.x, 0.35), 0.485, mix(z0, m.z, 0.5)], [mix(sx, m.x, 0.85), 0.44, m.z + 0.03], [m.x, 0.33, m.z + 0.05], [m.x, 0.16, m.z + 0.045]], 0.0165, N(8, 5), N(11, 7), shell);
  }
  for (let i = from; i < k.count; i++) k.lamp[i * 2 + 1] = OUT;
  k.mat(mirrors.centre, () => { k.at([0, 0, -0.022], null, () => k.plate(0.205, 0.088, 0.0205, 0.02, P.key, { bevel: 0.004, back: true, seg: N(5, 3) })); k.at([0, 0.06, -0.02], [-0.5, 0, 0], () => k.box(0.022, 0.07, 0.012, P.key)); });
  bake(k, c, hi);
  return { solid: k, mirrors, screens };
}

/**
 * Daylight per vertex: fill a coarse voxel grid with the cab, then send a few rays from every vertex and see which leave through a window.
 * Gives soft window light and contact shade in one go, for any bus kind, without lightmaps.
 */
function bake(k: Kit, c: Cab, hi: boolean) {
  const S = hi ? 0.036 : 0.05, x0 = c.xr - 0.1, y0 = c.step - 0.1, z0 = c.rear - 0.05, nx = Math.ceil((c.xl + 0.1 - x0) / S), ny = Math.ceil((c.top + 0.1 - y0) / S), nz = Math.ceil((c.glassZ(0.62, c.gy0) + 0.06 - z0) / S), vox = new Uint8Array(nx * ny * nz);
  const p = k.pos, put = (x: number, y: number, z: number) => { const i = Math.floor((x - x0) / S), j = Math.floor((y - y0) / S), l = Math.floor((z - z0) / S); if (i >= 0 && j >= 0 && l >= 0 && i < nx && j < ny && l < nz) vox[i + nx * (j + ny * l)] = 1; };
  for (let t = 0; t < k.idx.length; t += 3) {
    const a = k.idx[t], b = k.idx[t + 1], d = k.idx[t + 2]; if (k.lamp[a * 2 + 1] === OUT) continue;
    const e1 = [p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]], e2 = [p[d * 3] - p[a * 3], p[d * 3 + 1] - p[a * 3 + 1], p[d * 3 + 2] - p[a * 3 + 2]], n = Math.max(1, Math.ceil(Math.max(Math.hypot(...e1), Math.hypot(...e2), Math.hypot(e1[0] - e2[0], e1[1] - e2[1], e1[2] - e2[2])) / (S * 0.8)));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) put(p[a * 3] + (e1[0] * i + e2[0] * j) / n, p[a * 3 + 1] + (e1[1] * i + e2[1] * j) / n, p[a * 3 + 2] + (e1[2] * i + e2[2] * j) / n);
  }
  const R = hi ? 32 : 16, dirs: V3[] = []; for (let i = 0; i < R; i++) { const u = (i + 0.5) / R, a = i * 2.39996, r = Math.sqrt(u); dirs.push([Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(1 - u)]); }
  const T = new THREE.Vector3(), B = new THREE.Vector3(), Nn = new THREE.Vector3(), seen = new Map<string, number>();
  for (let v = 0; v < k.count; v++) {
    if (k.lamp[v * 2 + 1] === OUT) continue;
    const o = v * 3, lift = k.lamp[v * 2 + 1]; Nn.set(k.nor[o], k.nor[o + 1], k.nor[o + 2]);
    // Small parts repeat positions and normals a lot: reuse the answer within a centimetre.
    const key = `${Math.round(p[o] * 100)},${Math.round(p[o + 1] * 100)},${Math.round(p[o + 2] * 100)},${Math.round(Nn.x * 5)},${Math.round(Nn.y * 5)},${Math.round(Nn.z * 5)}`, old = seen.get(key); if (old !== undefined) { k.lamp[v * 2 + 1] = Math.max(lift, old); continue; }
    T.set(Math.abs(Nn.y) > 0.9 ? 1 : 0, Math.abs(Nn.y) > 0.9 ? 0 : 1, 0).cross(Nn).normalize(); B.crossVectors(Nn, T); let sum = 0;
    for (const d of dirs) {
      const dx = T.x * d[0] + B.x * d[1] + Nn.x * d[2], dy = T.y * d[0] + B.y * d[1] + Nn.y * d[2], dz = T.z * d[0] + B.z * d[1] + Nn.z * d[2]; let x = (p[o] + Nn.x * 0.012 - x0) / S, y = (p[o + 1] + Nn.y * 0.012 - y0) / S, z = (p[o + 2] + Nn.z * 0.012 - z0) / S, free = false, got = 0.12, near = 0;
      for (let s = 0; s < 110; s++) {
        x += dx; y += dy; z += dz; const i = Math.floor(x), j = Math.floor(y), l = Math.floor(z);
        if (i < 0 || j < 0 || l < 0 || i >= nx || j >= ny || l >= nz) { got = l < 0 ? 0.28 : dy > 0.02 ? 1 : dy > -0.35 ? 0.62 : 0.38; break; }
        const full = vox[i + nx * (j + ny * l)] === 1; if (!full) free = true; else if (free || ++near > 2) { got = 0.13 + Math.min(0.17, s * 0.007); break; }
      }
      sum += got;
    }
    const lit = Math.min(1, (sum / R) * 1.08); k.lamp[v * 2 + 1] = Math.max(lift, lit); seen.set(key, lit);
  }
}
