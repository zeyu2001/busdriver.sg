// Small helper to draw shaders straight into textures (noise, cloud dome, environment map).
import * as THREE from 'three';

const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new THREE.Camera();
/** Loops counted with this number are not written out by the driver. For shaders that run once, linking is the dear part, and long unrolled noise makes it several times dearer. */
const ONE = { value: 1 };

export class Pass {
  readonly mat: THREE.ShaderMaterial; private mesh: THREE.Mesh;
  constructor(fragmentShader: string, readonly u: Record<string, THREE.IUniform> = {}, opt: Partial<THREE.ShaderMaterialParameters> = {}) {
    u.uOne = ONE; this.mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vUv; uniform int uOne;\n' + fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...opt });
    this.mesh = new THREE.Mesh(tri, this.mat); this.mesh.frustumCulled = false;
  }
  /** layer = cube face or 3D slice. rows limits the draw to a band of the target, to spread the cost over frames. */
  draw(r: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | THREE.WebGLArrayRenderTarget, layer = 0, mip = 0, rows?: [number, number]) {
    const rt = r.getRenderTarget(), face = r.getActiveCubeFace(), lev = r.getActiveMipmapLevel(), auto = r.autoClear, w = target.width >> mip, h = target.height >> mip;
    target.viewport.set(0, 0, w, h);
    if (rows) { target.scissorTest = true; target.scissor.set(0, rows[0], w, rows[1] - rows[0]); } else target.scissorTest = false;
    r.autoClear = false; r.setRenderTarget(target, layer, mip); r.render(this.mesh, cam);
    r.setRenderTarget(rt, face, lev); r.autoClear = auto;
  }
  /** Straight to the canvas. */
  screen(r: THREE.WebGLRenderer) { const auto = r.autoClear; r.autoClear = false; r.setRenderTarget(null); r.render(this.mesh, cam); r.autoClear = auto; }
  /** Start linking for this kind of target (null = the canvas); resolves when draw() will not have to wait for the driver. */
  warm(r: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null) { linkFor(r, this.mesh, cam, target); return linked(); }
  dispose() { this.mat.dispose(); }
}

/** Start linking what `o` needs when it is drawn into `target`. */
export function linkFor(r: THREE.WebGLRenderer, o: THREE.Object3D, camera: THREE.Camera, target: THREE.WebGLRenderTarget | null) { toLink(r, () => { const rt = r.getRenderTarget(); r.setRenderTarget(target); r.compile(o, camera); r.setRenderTarget(rt); }); }

interface Program { isReady(): boolean; getUniforms(): unknown; }
/** How many shaders are with the driver at a time: enough to keep it busy while the page works on something else. */
const DEEP = 3, known = new WeakSet<Program>(), queue: (() => void)[] = []; let flying: Program[] = [], fresh: Program[] = [], run: Promise<void> | null = null;
/**
 * Line up a call of compile(). The driver links one shader after another, and all that is sent to the graphics card later waits behind
 * them, even the paint of the loading screen: so they go out a few at a time and not all at once.
 */
export function toLink(r: THREE.WebGLRenderer, compile: () => void): void {
  queue.push(compile); run ??= (async () => {
    while (queue.length || flying.length) {
      flying = flying.filter((p) => !p.isReady()); let sent = false;
      while (flying.length < DEEP && queue.length) { queue.shift()!(); for (const p of r.info.programs as unknown as Program[]) if (!known.has(p)) { known.add(p); fresh.push(p); flying.push(p); sent = true; } }
      if (sent) r.getContext().flush(); await new Promise((f) => setTimeout(f, 2));
    }
    run = null; for (const p of fresh) p.getUniforms(); fresh = []; // their inputs: a question per program, better now than in the first frame
  })();
}
/** Resolves when every shader lined up so far can be used without a wait. */
export const linked = async (): Promise<void> => { while (run) await run; };

const jobs = new Set<Promise<void>>();
/** Work for the GPU at start-up that waits for its shaders. The page goes on with other work meanwhile. */
export function whenLinked(ready: Promise<unknown>, draw: () => void | Promise<void>) { const j: Promise<void> = ready.then(draw).finally(() => jobs.delete(j)); jobs.add(j); return j; }
/** Everything asked for so far is drawn. */
export async function allDrawn() { while (jobs.size) await Promise.all(jobs); }

/** A repeating RGBA8 texture drawn once by a shader, as soon as that is linked (see allDrawn). frag writes gl_FragColor from vUv. */
export function bakeTexture(r: THREE.WebGLRenderer, size: number, frag: string, aniso = 1, u: Record<string, THREE.IUniform> = {}): THREE.Texture {
  const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  rt.texture.anisotropy = Math.min(aniso, r.capabilities.getMaxAnisotropy());
  const p = new Pass(TILE_NOISE + frag, u); void whenLinked(p.warm(r, rt), () => { p.draw(r, rt); p.dispose(); });
  return rt.texture;
}

/** Hashes and noises that repeat after an integer period, so the textures tile. */
export const TILE_NOISE = /* glsl */`
uvec3 pcg3(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 h3(vec3 p){ return vec3(pcg3(uvec3(ivec3(p)+4096)))*(1./4294967295.); }
vec3 h2(vec2 p,float s){ return h3(vec3(p,s)); }
float vnoise(vec2 p,float per,float s){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); vec2 j=mod(i+1.,per); i=mod(i,per);
  return mix(mix(h2(i,s).x,h2(vec2(j.x,i.y),s).x,f.x),mix(h2(vec2(i.x,j.y),s).x,h2(j,s).x,f.x),f.y); }
float gnoise(vec2 p,float per,float s){ vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.); float r[4];
  for(int k=0;k<4;k++){ vec2 o=vec2(k&1,k>>1); vec2 g=h2(mod(i+o,per),s).xy*2.-1.; r[k]=dot(g,f-o); }
  return mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y); }
float fbm(vec2 uv,float per,float s,int oct){ float a=.5,v=0.; for(int i=0;i<oct*uOne;i++){ v+=a*gnoise(uv*per,per,s+float(i)*7.); per*=2.; a*=.5; } return v; }
/** x = distance to nearest point, y = to second nearest, z = id of the nearest */
vec3 cells(vec2 p,float per,float s,float jit){ vec2 i=floor(p),f=p-i; vec3 r=vec3(9.,9.,0.);
  for(int y=-uOne;y<=uOne;y++)for(int x=-uOne;x<=uOne;x++){ vec2 o=vec2(x,y); vec3 h=h2(mod(i+o,per),s); float d=length(o+.5+(h.xy-.5)*jit-f); if(d<r.x){ r.y=r.x; r.x=d; r.z=h.z; } else if(d<r.y) r.y=d; }
  return r; }
`;
