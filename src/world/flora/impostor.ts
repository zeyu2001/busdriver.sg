// Pictures of every kind for the far distance: baked once on the GPU into two atlases (colour + cover, normal + sky light).
import * as THREE from 'three';
import { linkFor, linked, whenLinked } from '../atmos/gpu';

export interface FarSet { colour: THREE.Texture; normals: THREE.Texture; ka: THREE.Vector4[]; kb: THREE.Vector4[]; tilt: number; /** pixels across */ size: number; dispose(): void }
const SIZE = 1024 /* units in which cells are laid out */, TILT = 0.7;

/** big = tree sized kinds, which get larger cells and more views; flat = grows in one plane: only its front is needed, the shader narrows it. */
export function planFar(sizes: [number, number, number][], big: boolean[], flat: boolean[], low: boolean) {
  const cell = low ? 256 : 128, nAz = low ? 2 : 4, nEl = low ? 1 : 2, ka: THREE.Vector4[] = [], kb: THREE.Vector4[] = []; let x = 0, y = 0;
  sizes.forEach(([r, lo, b], i) => {
    if (big[i]) { ka[i] = new THREE.Vector4(x / SIZE, y / SIZE, cell / SIZE, (flat[i] ? 1 : nAz) + 16 * nEl); x += cell * nAz; if (x >= SIZE) { x = 0; y += cell * nEl; } }
    const a = Math.max(lo, -1.4), h = (b - a) / 2; kb[i] = new THREE.Vector4(r * 1.02, (a + b) / 2, h * 1.02, (h * Math.cos(TILT) + r * Math.sin(TILT)) * 1.02);
  });
  // seven tree kinds leave the last eighth of the picture free: small plants go in its corner
  let k = 0; sizes.forEach((_, i) => { if (!big[i]) { ka[i] = new THREE.Vector4((512 + (k % 4) * 128) / SIZE, (896 + (k >> 2) * 64) / SIZE, 64 / SIZE, 2 + 16); k++; } });
  return { ka, kb };
}

/** The pictures are usable at once and drawn as soon as their shaders are linked. */
export function bakeFar(renderer: THREE.WebGLRenderer, geos: THREE.BufferGeometry[], tex: THREE.Texture, plan: { ka: THREE.Vector4[]; kb: THREE.Vector4[] }, size: number): FarSet {
  const target = (s: number, depth: boolean) => { const t = new THREE.WebGLRenderTarget(s, s, { count: 2, depthBuffer: depth, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); return t; };
  const big = target(size * 2, true), out = target(size, false), scene = new THREE.Scene(), cam = new THREE.Camera(), made: { dispose(): void }[] = [big];
  const mat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, blending: THREE.NoBlending, uniforms: { uTex: { value: tex } },
    vertexShader: /* glsl */`in vec4 iV; in vec4 iX; in vec4 aData, aTint; out vec3 vU; out vec3 vN; out vec4 vT; out float vA; // iV cell centre, half cell (clip space), azimuth; iX half width, centre y, half height, tilt
      void main(){ float a=iV.w, e=iX.w; vec3 T=vec3(sin(a)*cos(e),sin(e),cos(a)*cos(e)), R=vec3(cos(a),0.,-sin(a)), U=cross(T,R), p=position-vec3(0.,iX.y,0.);
        vU=vec3(uv,aData.x*255.); vN=vec3(dot(normal,R),dot(normal,U),dot(normal,T)); vT=vec4(aTint.rgb*2.,aTint.a); vA=aData.y;
        gl_Position=vec4(iV.xy+vec2(dot(p,R)/iX.x,clamp(dot(p,U)/iX.z,-1.,1.))*iV.z,-dot(p,T)/60.,1.); }`,
    fragmentShader: /* glsl */`precision highp sampler2DArray; uniform sampler2DArray uTex; in vec3 vU; in vec3 vN; in vec4 vT; in float vA; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
      void main(){ int k=int(vU.z+.5); vec4 t=k<16?texture(uTex,vec3(vU.xy,float(k))):vec4(k==16?vec3(.066,.056,.044):k==17?vec3(.115,.100,.080):k==18?vec3(.150,.130,.105):vec3(.250,.240,.220),1.); if(t.a<.36) discard; o0=vec4(sqrt(t.rgb*vT.rgb),1.); o1=vec4(normalize(vN)*.5+.5,vT.a>.5?.5+.5*vA:.48*vA); }` });
  made.push(mat);
  geos.forEach((src, i) => {
    const { x, y, z, w } = plan.ka[i], b = plan.kb[i], nAz = w % 16, nEl = Math.floor(w / 16), g = new THREE.InstancedBufferGeometry(), v: number[] = [], q: number[] = [];
    for (let e = 0; e < nEl; e++) for (let a = 0; a < nAz; a++) { v.push((x + (a + 0.5) * z) * 2 - 1, (y + (e + 0.5) * z) * 2 - 1, z * 0.97, (a / nAz) * Math.PI * 2); q.push(b.x * 0.97, b.y, (e ? b.w : b.z) * 0.97, e * TILT); }
    for (const n of ['position', 'normal', 'uv', 'aData', 'aTint']) g.setAttribute(n, src.getAttribute(n).clone()); g.setIndex(src.index!.clone());
    g.setAttribute('iV', new THREE.InstancedBufferAttribute(new Float32Array(v), 4)); g.setAttribute('iX', new THREE.InstancedBufferAttribute(new Float32Array(q), 4)); g.instanceCount = nAz * nEl;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m); made.push(g);
  });
  // half the size, and empty texels borrow the colour of their neighbours so that no dark rim shows
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, blending: THREE.NoBlending, uniforms: { a: { value: big.textures[0] }, b: { value: big.textures[1] } },
    vertexShader: 'out vec2 u; void main(){ u=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: `uniform sampler2D a,b; in vec2 u; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
      void main(){ vec4 p=textureLod(a,u,1.), q=textureLod(b,u,1.), c=p+textureLod(a,u,3.)*.04+textureLod(a,u,5.)*.002; float cv=textureLod(a,u,1.).a+textureLod(a,u,3.).a*.04+textureLod(a,u,5.).a*.002; vec4 n=q+textureLod(b,u,3.)*.04+textureLod(b,u,5.)*.002;
        o0=vec4(c.rgb/max(cv,1e-4),p.a); o1=cv<1e-4?vec4(.5,1.,.5,1.):n/cv; }` })); quad.frustumCulled = false; made.push(quad.geometry, quad.material);
  const s2 = new THREE.Scene(); s2.add(quad);
  linkFor(renderer, scene, cam, big); linkFor(renderer, s2, cam, out);
  void whenLinked(linked(), () => {
    const old = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), auto = renderer.autoClear, sh = renderer.shadowMap.autoUpdate;
    renderer.setClearColor(0, 0); renderer.autoClear = true; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(big); renderer.render(scene, cam); renderer.setRenderTarget(out); renderer.render(s2, cam);
    renderer.setRenderTarget(old); renderer.setClearColor(col, alpha); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sh;
    made.forEach((d) => d.dispose());
  });
  for (const t of out.textures) t.anisotropy = 2;
  return { colour: out.textures[0], normals: out.textures[1], ...plan, tilt: TILT, size, dispose: () => out.dispose() };
}
