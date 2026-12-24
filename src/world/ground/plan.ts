// What lies where around the camera, seen from above and a little blurred: r = grass, g = road, b = buildings, a = grass that lies higher (medians).
// Dirt gathers along kerbs and walls, lawns wear off at their corners, and blades of grass stop at the path: all that is read from this one picture.
import * as THREE from 'three';
import type { Quality } from '../../core/types';
import { Pass, linkFor } from '../atmos/gpu';

export const PLAN_GLSL = /* glsl */`uniform sampler2D tPlan; uniform vec4 uPlan; // corner x, z, 1 / metres across, 1 = there is one`;
/** Layers that count, and what they paint. The rest (walks, squares, kerbs, water) leaves nothing. */
const INK: Record<string, [number, number, number, number]> = { grass: [1, 0, 0, 1], road: [0, 1, 0, 0], walk: [0, 0, 0, 0], plaza: [0, 0, 0, 0], kerb: [0, 0, 0, 0], water: [0, 0, 0, 0] };
const VERT = /* glsl */`uniform vec4 uAt; uniform vec2 uY; varying float vY; void main(){ vec3 w=(modelMatrix*vec4(position,1.)).xyz; vY=w.y; gl_Position=vec4((w.xz-uAt.xy)*uAt.z*2.-1.,(uY.x-w.y)/uY.y*2.-1.,1.); }`; // seen from 2 m up, so that flyovers and roofs stay out
const FRAG = /* glsl */`uniform vec4 uInk; varying float vY; void main(){ gl_FragColor=vec4(uInk.rgb,uInk.a*step(.14,vY)); }`;
const BLUR = /* glsl */`uniform sampler2D tIn; uniform vec2 uDir; void main(){ vec4 s=textureLod(tIn,vUv,0.)*.227; s+=(textureLod(tIn,vUv+uDir*1.385,0.)+textureLod(tIn,vUv-uDir*1.385,0.))*.316; s+=(textureLod(tIn,vUv+uDir*3.231,0.)+textureLod(tIn,vUv-uDir*3.231,0.))*.0703; gl_FragColor=s; }`;

export class Plan {
  readonly uniforms: { tPlan: THREE.IUniform<THREE.Texture>; uPlan: { value: THREE.Vector4 } };
  private size: number; private raw: THREE.WebGLRenderTarget; private mid: THREE.WebGLRenderTarget; private out: THREE.WebGLRenderTarget; private blur = new Pass(BLUR, { tIn: { value: null }, uDir: { value: new THREE.Vector2() } });
  private scene = new THREE.Scene(); private cam = new THREE.Camera(); private at = { value: new THREE.Vector4() }; private mats: Record<string, THREE.ShaderMaterial> = {}; private house: THREE.ShaderMaterial;
  private chunks = new Map<string, THREE.Group>(); private last = new THREE.Vector2(1e9); private dirty = false; private rest = 0; private dir = new THREE.Vector3();
  constructor(private r: THREE.WebGLRenderer, q: Quality) {
    const px = q.tier === 'high' ? 1024 : 512; this.size = q.tier === 'high' ? 164 : 112; const rt = (o: THREE.RenderTargetOptions) => new THREE.WebGLRenderTarget(px, px, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.raw = rt({ depthBuffer: true }); this.mid = rt({}); this.out = rt({ generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.uniforms = { tPlan: { value: this.out.texture }, uPlan: { value: new THREE.Vector4(0, 0, 1 / this.size, 0) } };
    const mat = (ink: number[], more: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ uniforms: { uAt: this.at, uY: { value: new THREE.Vector2(2, 5) }, uInk: { value: new THREE.Vector4(...ink) } }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, ...more });
    for (const [k, ink] of Object.entries(INK)) this.mats[k] = mat(ink);
    // an outline fills itself: a triangle from its first corner to every edge, each turning what is below it over (even and odd)
    this.house = mat([0, 0, 1, 0], { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneMinusDstColorFactor, blendDst: THREE.OneMinusSrcColorFactor });
    this.cam.matrixAutoUpdate = false; const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); linkFor(r, new THREE.Mesh(g, this.house), this.cam, this.raw); linkFor(r, new THREE.Mesh(g, this.mats.grass), this.cam, this.raw); void this.blur.warm(r, this.mid);
  }
  /** `layers` = the ground meshes of a chunk, `solids` = its walls: x0 z0 x1 z1 y0 y1 in world metres. */
  add(key: string, layers: THREE.Object3D[], solids: Float32Array) {
    const g = new THREE.Group(); for (const o of layers as THREE.Mesh[]) { const m = this.mats[o.name]; if (!m) continue; const c = new THREE.Mesh(o.geometry, m); c.position.copy(o.position); g.add(c); }
    const p = new Float32Array((solids.length / 6) * 9); let x = 0, z = 0; for (let i = 0, o = 0; i < solids.length; i += 6) { if (!i || Math.abs(solids[i] - solids[i - 4]) + Math.abs(solids[i + 1] - solids[i - 3]) > 0.01) { x = solids[i]; z = solids[i + 1]; } for (const v of [x, 1.9, z, solids[i], 1.9, solids[i + 1], solids[i + 2], 1.9, solids[i + 3]]) p[o++] = v; }
    if (p.length) { const h = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)), this.house); h.renderOrder = 1; h.name = 'house'; g.add(h); }
    for (const c of g.children as THREE.Mesh[]) { c.frustumCulled = false; c.updateMatrix(); c.matrixAutoUpdate = false; } this.chunks.set(key, g); this.dirty = true;
  }
  drop(key: string) { const g = this.chunks.get(key); if (!g) return; for (const c of g.children as THREE.Mesh[]) if (c.name === 'house') c.geometry.dispose(); this.scene.remove(g); this.chunks.delete(key); }
  /** Draws it again when the camera has moved on. true = it did. */
  update(dt: number, camera: THREE.Camera): boolean {
    const e = camera.matrixWorld.elements, S = this.size, far = S * 0.18; camera.getWorldDirection(this.dir); const l = Math.hypot(this.dir.x, this.dir.z) || 1, snap = 1.28, x = Math.round((e[12] + (this.dir.x / l) * far) / snap) * snap, z = Math.round((e[14] + (this.dir.z / l) * far) / snap) * snap;
    this.rest -= dt; const gone = Math.hypot(x - this.last.x, z - this.last.y); if (!(gone > S * 0.09 || this.dirty) || (this.rest > 0 && gone < S * 0.25)) return false; this.rest = 0.3; this.dirty = false; this.last.set(x, z); const x0 = x - S / 2, z0 = z - S / 2;
    for (const g of this.chunks.values()) { const o = g.children[0]?.position, seen = !!o && o.x < x0 + S && o.x + 400 > x0 && o.z < z0 + S && o.z + 400 > z0; if (seen && !g.parent) this.scene.add(g); else if (!seen && g.parent) this.scene.remove(g); }
    this.at.value.set(x0, z0, 1 / S, 0); const r = this.r, was = r.getRenderTarget(), auto = r.autoClear, col = r.getClearColor(new THREE.Color()), a = r.getClearAlpha();
    r.setClearColor(0, 0); r.autoClear = true; r.setRenderTarget(this.raw); r.render(this.scene, this.cam); r.setClearColor(col, a); r.autoClear = auto; r.setRenderTarget(was);
    const u = this.blur.u, d = u.uDir.value as THREE.Vector2; u.tIn.value = this.raw.texture; d.set(1 / this.raw.width, 0); this.blur.draw(r, this.mid); u.tIn.value = this.mid.texture; d.set(0, 1 / this.raw.width); this.blur.draw(r, this.out);
    this.uniforms.uPlan.value.set(x0, z0, 1 / S, 1); return true;
  }
}
