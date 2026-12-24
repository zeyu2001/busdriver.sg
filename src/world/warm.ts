// Links shaders ahead of time. The driver does it in the background, but the first draw with a program that is not ready stops the page until it is. three's own compile() leaves out the shadow pass, which is about half of all programs here.
import * as THREE from 'three';
import { linked, toLink } from './atmos/gpu';
export { linked };

type Any = THREE.Mesh & { customDepthMaterial?: THREE.Material };
const FLIP: Record<number, THREE.Side> = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
/** Stand-ins for the depth materials that three keeps to itself: the same settings give the same program. Kept, or the programs would go. */
const plain = new Map<string, THREE.MeshDepthMaterial>();
function depthOf(o: Any, m: THREE.Material): THREE.Material {
  const s = m as THREE.MeshStandardMaterial, cut = s.map && (s.alphaTest > 0 || s.alphaToCoverage), side = m.shadowSide ?? FLIP[m.side];
  let d = o.customDepthMaterial as THREE.MeshDepthMaterial | undefined;
  if (!d) { const k = side + (cut ? m.uuid : s.map ? 'map' : ''); d = plain.get(k); if (!d) plain.set(k, (d = new THREE.MeshDepthMaterial())); }
  d.side = side; d.map = s.map ?? null; d.alphaMap = s.alphaMap ?? null; d.alphaTest = m.alphaToCoverage ? 0.5 : m.alphaTest; return d;
}
const target = new THREE.WebGLRenderTarget(4, 4);

/** three asks a scene for its lights and its things; this one has one thing. */
const only = (o: Any) => Object.assign(new THREE.Group(), { traverse: (f: (o: THREE.Object3D) => void) => f(o) });
/** Same materials on the same sort of mesh need the same program. */
const sort = (o: Any) => { const i = o as unknown as THREE.InstancedMesh & THREE.SkinnedMesh & THREE.BatchedMesh; return [i.isInstancedMesh, !!i.instanceColor, i.isSkinnedMesh, i.isBatchedMesh, o.castShadow, o.customDepthMaterial?.uuid, [o.material].flat().map((m) => m.uuid)].join(); };

function start(r: THREE.WebGLRenderer, o: Any, camera: THREE.Camera, scene: THREE.Scene): void {
  toLink(r, () => r.compile(only(o), camera, scene)); if (!r.shadowMap.enabled || !o.isMesh || !o.castShadow) return;
  toLink(r, () => { // the shadow pass draws into a target, without fog or environment, with other materials
    const own = o.material, { fog, environment } = scene, old = r.getRenderTarget(); o.material = Array.isArray(own) ? own.map((x) => depthOf(o, x)) : depthOf(o, own);
    try { scene.fog = null; scene.environment = null; r.setRenderTarget(target); r.compile(only(o), camera, scene); } finally { r.setRenderTarget(old); scene.fog = fog; scene.environment = environment; o.material = own; }
  });
}
const collect = (root: THREE.Object3D, seen: boolean) => { const all = new Map<string, Any>(); root[seen ? 'traverseVisible' : 'traverse']((c) => { const o = c as Any; if (o.material && !(seen && !o.layers.mask)) { const k = sort(o); if (!all.has(k)) all.set(k, o); } }); return all.values(); };
/** Line up everything under `root` needs in `scene`, its shadows included; `seen` = leave out what is hidden. Nothing is drawn; `root` need not be in the scene yet. */
export function link(r: THREE.WebGLRenderer, root: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene, seen = false): void { for (const o of collect(root, seen)) start(r, o, camera, scene); }
/** Hands the pictures of all that shows under `root`, as far as its shaders are with the driver, to the graphics card, one per turn: tens of megabytes, too much for the first frame. */
export async function upload(r: THREE.WebGLRenderer, root: THREE.Object3D): Promise<void> {
  const all = new Set<THREE.Texture>(), add = (v: unknown) => { const t = v as THREE.Texture | null; if (t?.isTexture && !t.isRenderTargetTexture && t.version > 0) all.add(t); };
  for (const o of collect(root, true)) for (const m of [o.material, o.customDepthMaterial ?? []].flat()) { Object.values(m).forEach(add); for (const u of Object.values((r.properties.get(m) as { uniforms?: Record<string, THREE.IUniform> }).uniforms ?? {})) add(u?.value); }
  for (const t of all) { r.initTexture(t); await new Promise((f) => setTimeout(f)); }
}
/**
 * Takes out of the picture what the camera cannot see now but would need shaders of its own, so that the picture need not wait for them.
 * `tiny` = things too far away to be made out from here. Give the result to release() as soon as the picture is up.
 */
export function hold(root: THREE.Object3D, camera: THREE.Camera, tiny: THREE.Object3D[]): Held {
  const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), far = new Set<THREE.Object3D>(), need = new Set<string>(), rest: Any[] = [], held: Held = new Map();
  root.updateMatrixWorld(); for (const t of tiny) t.traverse((o) => far.add(o)); // nothing was drawn yet, so nothing knows its place
  root.traverseVisible((c) => { const o = c as Any; if (o.material) { if (far.has(o) || (o.isMesh && o.frustumCulled && !view.intersectsObject(o))) rest.push(o); else need.add(sort(o)); } });
  for (const o of rest) { const k = sort(o); if (need.has(k)) continue; let l = held.get(k); if (!l) held.set(k, (l = [])); l.push([o, o.layers.mask]); o.layers.mask = 0; }
  return held;
}
type Held = Map<string, [Any, number][]>;
/** Puts back what hold() took, sort by sort, each once its shaders are linked and its pictures are uploaded. */
export async function release(r: THREE.WebGLRenderer, held: Held, camera: THREE.Camera, scene: THREE.Scene): Promise<void> {
  for (const list of held.values()) { start(r, list[0][0], camera, scene); await linked(); for (const [o, mask] of list) o.layers.mask = mask; await upload(r, list[0][0]); await new Promise((f) => setTimeout(f, 20)); }
}
/** What is not in the picture yet (trees from near, the cab, rain, things of events), one at a time with pauses: each holds up the graphics card for a moment. */
export async function linkRest(r: THREE.WebGLRenderer, roots: THREE.Object3D[], camera: THREE.Camera, scene: THREE.Scene, pause = 100): Promise<void> {
  for (const root of roots) for (const o of collect(root, false)) { const n = r.info.programs!.length; start(r, o, camera, scene); await linked(); if (r.info.programs!.length > n) await new Promise((f) => setTimeout(f, pause)); }
}
