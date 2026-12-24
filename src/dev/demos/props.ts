// ?d=props: every kind in a grid, each with a 1.7 m post. &street=1: a bus stop put together as on a real road. &only=cat: one kind at the origin. &kick=1 knocks the soft ones over. &many=1 a long street for counting.
import * as THREE from 'three';
import type { Stage } from '../gallery';
import type { Ctx, PedLink, World } from '../../core/types';
import { createProps, type PropItem, type PropKind } from '../../world/props';

const STOP = 'Opp Bras Basah Cplx|04111|7,14,36,77,106,111,124,162,167,171,174,190,700';
const TEXT: Partial<Record<PropKind, string>> = { stop_pole: STOP, shelter: STOP, street_sign: 'North Bridge Road', dir_sign: '^Orchard Road|<PIE Changi|>Chinatown', mrt: 'Bras Basah|CC2' };
const ROWS: [PropKind, number, Partial<PropItem>?][][] = [
  [['cat', 1.1, { seed: 0.1 }], ['cat', 1.1, { seed: 0.7 }], ['cat', 1.1, { seed: 0.45 }], ['cat', 1.1, { seed: 0.93 }], ['otter', 1.4], ['mynah', 1.8], ['token', 1.4], ['tissue', 1.4], ['kopi_bag', 1.4], ['ticket', 1.4], ['cone', 1.2], ['bollard', 1.2], ['bin', 1.2], ['postbox', 1.4], ['vending', 1.8], ['works_barrier', 2.6]],
  [['stop_pole', 2], ['street_sign', 2], ['bench', 2.6], ['planter', 2.6], ['railing', 2.6], ['barrier', 2.6], ['bike_rack', 4], ['kopi_table', 3], ['cart', 4], ['stall', 4, { seed: 0.1 }], ['stall', 4, { seed: 0.8 }], ['signal_ped', 2], ['signal', 2], ['taxi_stand', 7]],
  [['shelter', 12], ['linkway', 5, { sz: 9 }], ['mrt', 13], ['lamp', 3], ['lamp_double', 3], ['signal_arm', 8]],
  [['bridge_stairs', 5], ['bridge_span', 6, { sz: 12 }], ['zone', 5, { sx: 3.2, sz: 13 }], ['beacon', 6], ['dir_sign', 7], ['erp', 14, { sx: 11 }]],
];

export function demo(s: Stage) {
  const props = createProps(s.quality); s.scene.add(props.group);
  const links = [0, 1].map((node): PedLink => ({ ax: 0, az: 0, bx: 0, bz: 8, kind: 0, node, heading: 0, ringA: 0, sA: 0, ringB: 0, sB: 0 })); let time = 0;
  const fixed = s.params.get('state'), cyc = (o: number) => (fixed ? 0 : (time + o) % 24);
  const world = {
    links, groundY: () => 0,
    signalState: (node: number, h: number) => { if (fixed) return fixed === 'walk' || fixed === 'flash' ? 'red' : fixed; const t = cyc(node * 5 + (Math.abs(Math.sin(h)) > 0.7 ? 12 : 0)); return t < 9 ? 'green' : t < 12 ? 'amber' : 'red'; },
    walkState: (l: PedLink) => { if (fixed) return fixed === 'walk' ? 'walk' : fixed === 'flash' ? 'flash' : 'stop'; const t = cyc(l.node * 8); return t < 5 ? 'walk' : t < 14 ? 'flash' : 'stop'; },
  } as unknown as World;
  const ctx = { scene: s.scene, camera: s.camera, renderer: s.renderer, world, events: s.events, quality: s.quality, time: 0, env: { hour: 10, night: 0, rain: 0, wet: 0, sunDir: new THREE.Vector3() } } as Ctx;
  const posts: [number, number][] = [], one = (kind: PropKind, x: number, z: number, h = 0, o: Partial<PropItem> = {}) => props.setChunk(`${kind}:${x.toFixed(2)}:${z.toFixed(2)}`, kind, [{ x, y: 0, z, h, text: TEXT[kind], node: 0, link: 0, ...o }])[0];
  const only = s.params.get('only') as PropKind | null;
  if (only) one(only, 0, 0, +(s.params.get('h') ?? 0), { seed: +(s.params.get('seed') ?? 0.3), sz: only === 'linkway' || only === 'bridge_span' ? 12 : only === 'zone' ? 13 : undefined });
  else if (s.params.has('many')) many(props);
  else if (s.params.has('street')) street(s, one);
  else {
    let z = 0; const deep = [3, 7, 14, 18]; const refs: ReturnType<typeof one>[] = [];
    ROWS.forEach((row, r) => { let x = -row.reduce((a, c) => a + c[1], 0) / 2; for (const [kind, w, o] of row) { const ref = one(kind, x + w / 2, z, 0, o); if (props.soft.has(kind)) refs.push(ref); posts.push([x + 0.12, z + (r > 1 ? 2 : 0)]); x += w; } z -= deep[r]; });
    if (s.params.has('kick')) setTimeout(() => refs.forEach((q, i) => q.kick(Math.sin(i) * 3, -7 - (i % 4))), +(s.params.get('kick') || 600));
  }
  const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.03, 0.03, 1.7, 8).translate(0, 0.85, 0), new THREE.MeshStandardMaterial({ color: 0xd2375a }), Math.max(1, posts.length)); post.count = posts.length; posts.forEach(([x, z], i) => post.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, z))); s.scene.add(post);
  // an otter family crossing
  const otters = props.setChunk('otters', 'otter', only || s.params.has('many') ? [] : [0, 1, 2, 3].map((i) => ({ x: 0, y: 0, z: 0, h: 0, seed: i / 4 + 0.05, sx: i ? 0.8 : 1, sy: i ? 0.8 : 1, sz: i ? 0.8 : 1 })));
  s.look([0, 7, 17], [0, 1, -4], 50); let cpu = 0;
  s.onFrame((dt) => {
    time += dt; ctx.time = time; otters.forEach((o, i) => { const a = time * 0.55 - i * 0.42; o.set(Math.sin(a) * 2.6 - 2, 0, 5.2 + Math.cos(a) * 1.3, Math.atan2(Math.cos(a) * 2.6, -Math.sin(a) * 1.3)); });
    const t = performance.now(); props.update(dt, ctx); cpu += (performance.now() - t - cpu) * 0.05;
  });
  Object.assign(window, { props, propsCpu: () => +cpu.toFixed(3), propsCount: () => props.group.children.filter((c) => c.visible).map((c) => { const m = c as THREE.InstancedMesh; return [m.name, m.geometry.index!.count / 3, m.isInstancedMesh ? m.count : (m.geometry as THREE.InstancedBufferGeometry).instanceCount]; }) });
}
type One = (kind: PropKind, x: number, z: number, h?: number, o?: Partial<PropItem>) => unknown;
/** Road runs along X, traffic nearest the stop drives towards -X with the kerb on its left. */
function street(s: Stage, one: One) {
  const slab = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 })); m.position.set(x, y, z); m.receiveShadow = true; s.scene.add(m); };
  slab(90, 0.14, 8, 0, -0.07, -5.4, 0xb8ab98); slab(90, 0.2, 0.18, 0, -0.1, -1.32, 0xd2cdc2); slab(90, 0.1, 13, 0, -0.18, 5.2, 0x4a4b4e); slab(90, 0.14, 8, 0, -0.07, 15.8, 0xb8ab98); (s.floor.material as THREE.MeshStandardMaterial).color.set(0x5c7a3c); s.floor.position.y = -0.16;
  for (let i = 0; i < 12; i++) slab(3, 0.02, 0.12, -40 + i * 7, -0.124, 5.2, 0xe8e6de); for (let i = 0; i < 9; i++) slab(0.5, 0.02, 12.6, 15.2 + i * 0.85, -0.124, 5.2, 0xe8e6de);
  one('shelter', 0, -3.6); one('stop_pole', -6.2, -2, -Math.PI / 2); one('bin', 7.2, -3.4); one('zone', -1, 0.4, -Math.PI / 2, { y: -0.12, sx: 3, sz: 13 }); one('linkway', 6.8, -8.3, Math.PI / 2, { sz: 9 });
  for (let i = 0; i < 4; i++) one('barrier', -8 - i * 2, -1.6); for (let i = 0; i < 3; i++) one('railing', 22.4 + i * 2, -1.6); for (const x of [9, -17]) one('lamp', x, -1.75); one('lamp', 20, 12.2, Math.PI);
  one('signal', 13.6, -1.7, Math.PI / 2, { node: 0 }); one('signal_arm', 23.6, 12.1, -Math.PI / 2, { node: 0 }); one('signal_ped', 14.4, 12, Math.PI, { link: 0 }); one('signal_ped', 22.4, -1.8, 0, { link: 0 }); one('street_sign', 11.6, -2.2, 0.0); one('bench', -9.5, -4.6); one('planter', -13, -5.2); one('postbox', 10.4, -4.4); one('vending', -7.2, -6.8);
  one('cat', -9.1, -3.6, 0.6, { seed: 0.72 }); one('cat', 10.2, -3.3, -0.5, { seed: 0.12 }); for (let i = 0; i < 3; i++) one('mynah', -3 + i * 2.6, -1.9 - (i % 2) * 0.4, 0, { seed: i * 0.31 }); one('token', -12, 0.8, 0, { y: -0.12 }); one('mrt', -22, -8.5); one('cart', -13.5, -2.9, Math.PI / 2); one('beacon', 28, 6, 0, { y: -0.12 });
}
/** 700 m of street in chunks, dense, to measure. */
function many(p: ReturnType<typeof createProps>) {
  const kinds: [PropKind, number, number][] = [['lamp', 28, -2], ['barrier', 2, -1.5], ['bollard', 3, -1.8], ['signal', 90, -2], ['signal_ped', 70, -2.2], ['shelter', 160, -4], ['stop_pole', 160, -2.4], ['bin', 45, -3], ['street_sign', 80, -2.6], ['bench', 40, -5], ['planter', 22, -6], ['railing', 2, 12], ['lamp_double', 32, 5], ['kopi_table', 14, -9], ['stall', 60, -12], ['cat', 35, -7], ['cone', 25, 0], ['bridge_span', 300, 5], ['linkway', 100, -10], ['token', 60, 2], ['dir_sign', 180, -2], ['erp', 350, 5], ['mrt', 330, -14], ['cart', 120, -5], ['bike_rack', 90, -8], ['taxi_stand', 200, -5], ['mynah', 20, -4], ['works_barrier', 110, 1], ['vending', 75, -8], ['postbox', 140, -5], ['zone', 160, 0.4], ['beacon', 600, 3]];
  for (const [kind, step, z] of kinds) for (let c = -4; c < 4; c++) { const items: PropItem[] = []; for (let x = Math.ceil((c * 88) / step) * step; x < (c + 1) * 88; x += step) items.push({ x: x + 0.01, y: 0, z: z, h: kind === 'zone' ? Math.PI / 2 : 0, sz: kind === 'bridge_span' ? 20 : kind === 'linkway' ? 30 : kind === 'zone' ? 13 : undefined, text: TEXT[kind], node: 0, link: 0 }); p.setChunk('c' + c, kind, items); }
}
