// Scanned real surfaces (tools/scans.py), all in two array textures that every material may share: colour with height, and slope, roughness.
//   Object.assign(shader.uniforms, scans.uniforms); put SCAN_GLSL into the fragment shader; then
//   vec4 c = scanColor(SC_ASPHALT, uv);  rgb = linear light, a = height 0..1 (decals: cover)
//   vec4 d = scanDetail(SC_ASPHALT, uv); xy = lean of the normal towards +u and +v, z = roughness, w = height again
// uv runs down the picture. scanMetres in METRES says how large one tile is in the world: uv = metres / size.
import * as THREE from 'three';
import type { Quality } from '../core/types';
import { Pass, whenLinked } from './atmos/gpu';

/** name: [size in metres, mean light r, g, b, mean roughness]. The mean is for telling a tint from the picture: tint * scanColor(..).rgb / mean. */
export const SCANS = {
  asphalt: [3, .111, .109, .098, .77], cracked: [3, .112, .110, .098, .77], worn: [2, .064, .042, .029, .88], grass: [1.6, .127, .161, .034, .26], lawn: [2, .320, .236, .106, .69], litter: [2.3, .071, .047, .019, .79],
  slab: [1.8, .217, .178, .136, .86], herring: [2, .110, .082, .056, .84], brickpave: [2, .085, .071, .058, .88], flag: [3, .240, .219, .180, .81], granite: [2.3, .077, .078, .078, .54],
  concrete: [2.7, .267, .238, .162, .74], plaster: [2, .407, .366, .351, .92], plaster2: [1, .272, .247, .199, .91], bark: [1.8, .373, .249, .166, .68], palm: [1.9, .100, .077, .060, .93],
  roof: [2.5, .311, .086, .027, .92], brick: [1.4, .277, .138, .086, .92], tactile: [1.8, .417, .364, .001, .59], manhole: [.8, .246, .199, .143, .64], grate: [.7, .188, .174, .171, .50],
} as const satisfies Record<string, readonly number[]>;
export type ScanName = keyof typeof SCANS;
const NAMES = Object.keys(SCANS) as ScanName[];
export const scanLayer = (n: ScanName) => NAMES.indexOf(n);

export const SCAN_GLSL = /* glsl */`
uniform highp sampler2DArray tScanC, tScanD;
${NAMES.map((n, i) => `#define SC_${n.toUpperCase()} ${i}\n#define SM_${n.toUpperCase()} vec3(${SCANS[n].slice(1, 4).map((v) => v.toFixed(3)).join()})`).join('\n')}
vec4 scanColor(int k,vec2 uv){ return texture(tScanC,vec3(uv,float(k))); }
vec4 scanDetail(int k,vec2 uv){ vec4 d=texture(tScanD,vec3(uv,float(k))); return vec4(d.xy*2.-1.,d.zw); }
vec4 scanColorGrad(int k,vec2 uv,vec2 dx,vec2 dy){ return textureGrad(tScanC,vec3(uv,float(k)),dx,dy); }
vec4 scanDetailGrad(int k,vec2 uv,vec2 dx,vec2 dy){ vec4 d=textureGrad(tScanD,vec3(uv,float(k)),dx,dy); return vec4(d.xy*2.-1.,d.zw); }
/** No repeat to be seen: two looks at turned and shifted places, mixed by a slow noise n 0..1 (after Quilez). Twice the price. */
vec4 scanColorFree(int k,vec2 uv,float n){ float l=n*8., i=floor(l), f=l-i; vec2 a=sin(vec2(3.,7.)*i), b=sin(vec2(3.,7.)*(i+1.)), dx=dFdx(uv), dy=dFdy(uv); vec4 p=scanColorGrad(k,uv+a,dx,dy), q=scanColorGrad(k,uv+b,dx,dy); return mix(p,q,smoothstep(.2,.8,f-.1*dot(p.rgb-q.rgb,vec3(1.)))); }
`;

export interface Scans { readonly uniforms: { tScanC: THREE.IUniform; tScanD: THREE.IUniform }; readonly ready: Promise<void> }
let one: Scans | null = null;
/** The same for everybody who asks. The pictures arrive a little later; until then all is black, but nothing is shown before they are there. */
export function scans(r: THREE.WebGLRenderer, q: Quality): Scans {
  if (one) return one; const set = q.tier === 'low' || q.mobile ? 'lo' : 'hi', size = q.tier === 'high' ? 1024 : q.tier === 'mid' ? 512 : 256, aniso = Math.min(q.tier === 'high' ? 8 : 4, r.capabilities.getMaxAnisotropy());
  const stack = (s: number, srgb: boolean) => { const t = new THREE.WebGLArrayRenderTarget(s, s, NAMES.length, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: aniso, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace }); return t; };
  const C = stack(size, true), D = stack(size / 2, false), tC = { value: null as THREE.Texture | null }, tD = { value: null as THREE.Texture | null }, mean = { value: new THREE.Vector4() };
  // the grey picture holds four fields; look half a pixel inside each, so that they do not run into each other
  const FIELD = 'float g(vec2 o){ vec2 h=vec2(textureSize(tD,0))*.5; return texture2D(tD,(clamp(vUv,.5/h,1.-.5/h)+o)*.5).r; }', head = 'uniform sampler2D tC,tD; uniform vec4 uMean;' + FIELD;
  const pc = new Pass(head + 'void main(){ if(uMean.a>0.){ gl_FragColor=vec4(uMean.rgb,.5); return; } vec3 s=texture2D(tC,vUv).rgb; gl_FragColor=vec4(mix(s/12.92,pow((s+.055)/1.055,vec3(2.4)),step(.04045,s)),g(vec2(1.,1.))); }', { tC, tD, uMean: mean });
  const pd = new Pass(head + 'void main(){ if(uMean.a>0.){ gl_FragColor=vec4(.5,.5,uMean.a,.5); return; } gl_FragColor=vec4(g(vec2(0.)),g(vec2(1.,0.)),g(vec2(0.,1.)),g(vec2(1.,1.))); }', { tC, tD, uMean: mean });
  const pic = async (f: string, s: number) => { const b = await (await fetch(new URL(`scan/${set}/${f}.webp`, document.baseURI))).blob(), i = await createImageBitmap(b, { resizeWidth: s, resizeHeight: s, resizeQuality: 'high', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(i); t.colorSpace = THREE.NoColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.flipY = false; t.needsUpdate = true; return t; };
  const files = NAMES.map((n) => Promise.all([pic(n, size), pic(n + '.d', size)]).catch(() => null)); // on their way while the shaders link
  const ready = whenLinked(Promise.all([pc.warm(r, C), pd.warm(r, D), ...files]), async () => {
    for (let i = 0; i < NAMES.length; i++) {
      const f = await files[i], m = SCANS[NAMES[i]]; if (f) { [tC.value, tD.value] = f; mean.value.setScalar(0); } else mean.value.set(m[1], m[2], m[3], m[4]); // no picture: its mean, a plain street is better than a black one
      pc.draw(r, C, i); pd.draw(r, D, i); f?.forEach((t) => { (t.image as ImageBitmap).close(); t.dispose(); });
      await new Promise((k) => setTimeout(k));
    }
    // The smaller sizes, by hand: right after the uploads a Radeon 780M fails to make room for them inside generateMipmap, without a word, and everything reads black. So make the room first.
    const g = r.getContext() as WebGL2RenderingContext; r.setRenderTarget(null); r.resetState();
    for (const [t, f] of [[C, g.SRGB8_ALPHA8], [D, g.RGBA8]] as const) { g.bindTexture(g.TEXTURE_2D_ARRAY, (r.properties.get(t.texture) as { __webglTexture: WebGLTexture }).__webglTexture); for (let w = t.width >> 1, l = 1; w; w >>= 1, l++) g.texImage3D(g.TEXTURE_2D_ARRAY, l, f, w, w, NAMES.length, 0, g.RGBA, g.UNSIGNED_BYTE, null); g.generateMipmap(g.TEXTURE_2D_ARRAY); }
    r.resetState();
    pc.dispose(); pd.dispose();
  });
  return (one = { uniforms: { tScanC: { value: C.texture }, tScanD: { value: D.texture } }, ready });
}
