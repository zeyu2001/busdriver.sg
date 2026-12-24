// The one shell material. A wall is a grid of cells; each cell has an opening with real depth worked out per pixel:
// reveals, back plane, room behind the glass, sun shadow inside the recess. No extra triangles, no cut windows.
import * as THREE from 'three';
import { G } from '../../core/shared';
import type { Quality } from '../../core/types';
import { whenMade, type PartName } from '../parts';
import { PAGES } from './atlas';
import { paintLayers } from './paint';
import { paintSigns } from './signs';
import { L, LAYERS, M, STYLES, STYLE_NAMES, type Style } from './styles';

function styleTable(): THREE.DataTexture {
  const d = new Float32Array(STYLE_NAMES.length * 16);
  STYLE_NAMES.forEach((n, i) => {
    const s: Style = STYLES[n], deep = s.depth > 1;
    d.set([...s.rect, s.depth, L[s.outer], s.pane ? L[s.pane] : 0, s.panes ?? 1, s.room ? L[s.room] : -1, s.rooms ?? 1, s.roomD ?? 1, s.mode ?? 0, s.lit ?? 0, deep ? 0.03 : s.rect[1], s.dirt ?? 0.4, s.rough ?? 0.86], i * 16);
  });
  const t = new THREE.DataTexture(d, 4, STYLE_NAMES.length, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t;
}

const VERT_HEAD = /* glsl */ `
attribute vec4 aC1; attribute vec4 aC2; attribute vec4 aDim; attribute vec4 aExt;
varying vec2 vFuv; varying vec3 vWp; flat varying vec4 fA; flat varying vec4 fB; flat varying vec4 fD; flat varying vec4 fE;
vec3 toLin(vec3 c){ c = c*(c*(c*0.305306011+0.682171111)+0.012522878); return max(vec3(0.0), mix(vec3(dot(c, vec3(0.3,0.6,0.1))), c, 1.15))*0.84; }
`;
const VERT_BODY = /* glsl */ `
vFuv = uv; vWp = (modelMatrix * vec4(transformed, 1.0)).xyz;
fA = vec4(toLin(aC1.rgb), floor(aC1.a*255.0+0.5)); fB = vec4(toLin(aC2.rgb), aC2.a);
fD = vec4(floor(aDim.xy*255.0+0.5), aDim.z*12.75, aDim.w*7.96875); fE = floor(aExt*255.0+0.5);
`;
const FRAG_HEAD = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray uTex; uniform highp sampler2D uStyle; uniform float uNight, uWet, uTime; uniform vec3 uSunDir;
varying vec2 vFuv; varying vec3 vWp; flat varying vec4 fA; flat varying vec4 fB; flat varying vec4 fD; flat varying vec4 fE;
vec3 h3(vec2 c, float s){ uvec3 v = uvec3(ivec3(ivec2(c)+4096, int(s*255.0+0.5)));
  v = v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return vec3(v)*(1.0/4294967295.0); }
struct Facade { vec3 col; vec3 emi; vec3 nor; float rough; float metal; float sun; float ao; float env; };
#define HAS(b) ((mode & b) != 0)
vec2 openCov(vec2 f, vec2 a, vec2 b, vec2 w){ w = clamp(w, 1e-4, 1.0); vec2 c = clamp((min(b, f+w*0.5)-max(a, f-w*0.5))/w, 0.0, 1.0); return mix(c, b-a, smoothstep(0.5, 1.0, w)); }
Facade facade(){
  Facade F; int st = int(fA.w+0.5);
  vec4 S0 = texelFetch(uStyle, ivec2(0,st), 0), S1 = texelFetch(uStyle, ivec2(1,st), 0), S2 = texelFetch(uStyle, ivec2(2,st), 0), S3 = texelFetch(uStyle, ivec2(3,st), 0);
  int mode = int(S2.w+0.5); float seed = fB.w; vec3 c1 = fA.rgb, c2 = fB.rgb;
  vec3 N = normalize(vNormal), V = normalize(vViewPosition), up = normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz);
  vec2 dx = dFdx(vFuv), dy = dFdy(vFuv), fw = abs(dx)+abs(dy);
  F.nor = N; F.emi = vec3(0.0); F.rough = S3.w; F.metal = 0.0; F.sun = 1.0; F.ao = 1.0; F.env = 1.0;
  if (HAS(${M.SCREEN})) {
    float k = uTime/6.0+seed*4.0, z = fract(k); vec4 t = textureGrad(uTex, vec3(vFuv, S1.y+mod(floor(k), 4.0)), dx, dy);
    vec2 g = abs(fract(vFuv*vec2(96.0,64.0))-0.5); float px = 1.0-smoothstep(0.02,0.15,max(fw.x,fw.y)*8.0); t.rgb *= mix(1.0, 0.72+0.5*smoothstep(0.5,0.3,max(g.x,g.y)), px); t.rgb *= smoothstep(0.0,0.04,z);
    F.col = t.rgb*0.25; F.emi = t.rgb*mix(0.75,1.5,uNight); return F;
  }
  if (HAS(${M.GLYPH})) { float a = texture(uTex, vec3(vFuv, ${L.glyphs}.0)).a, w = max(fwidth(a)*0.8, 0.02); F.col = mix(c1*0.98, c2*c2*0.75, smoothstep(0.5-w, 0.5+w, a)); F.col *= mix(0.94,1.0,texture(uTex, vec3(vWp.xy*0.09, 0.0)).a); return F; }
  vec2 dim = fD.zw; bool plane = HAS(${M.FLAT});
  vec2 uc = plane ? vFuv : clamp(vFuv, vec2(0.004), fD.xy-0.004), cell = floor(uc), f = uc-cell; float row = cell.y+fE.x;
  vec4 o = textureGrad(uTex, vec3(uc, S1.y), dx, dy);
  // second paint colour: strips, bands, ends or blocks
  int pat = int(fE.y+0.5); vec3 wall = c1;
  if (pat > 0 && pat < 8) { float a = 0.0; if (pat==1) a = step(mod(cell.x+floor(seed*4.0), 4.0), 0.5); else if (pat==2) a = max(step(row,1.5), step(fD.y-0.5,row)); else if (pat==3) a = max(step(cell.x,0.5), step(fD.x-1.5,cell.x)); else if (pat==4) a = step(mod(row,3.0),0.5); else if (pat==5) a = step(0.5, mod(floor(cell.x/3.0)+floor(row/4.0),2.0)); else a = step(fD.y*0.72,row); wall = mix(c1, c2, a); }
  float cap = (vFuv.y-fD.y)*dim.y; if (!plane && cap > 0.0) { wall = mix(wall, c2, fE.z); o.rgb *= 1.0-0.35*smoothstep(0.12, 0.0, cap); }  // the plain strip above the last storey
  float tn = clamp(o.a*2.0-1.0, 0.0, 1.0), gl = clamp(1.0-o.a*2.0, 0.0, 1.0); bool coat = HAS(${M.COAT});
  vec3 col = mix(o.rgb, o.rgb*wall, tn);
  if (coat) { F.metal = gl*0.9; col = mix(col, c1*0.62, gl); F.rough = mix(S3.w, 0.12, gl); }
  // dirt runs down from ledges, damp gathers near the ground
  vec2 mt = plane ? vFuv*1.6 : vFuv*dim;
  vec4 wear = texture(uTex, vec3(mt.x/4.6+seed*3.0, (plane ? mt.y : vWp.y)/13.0+seed, 0.0)); float n1 = wear.a, n2 = wear.g;
  #ifndef LOWQ
  n1 = texture(uTex, vec3(mt/vec2(9.0,6.0)+seed*7.0, 0.0)).a; float close = 1.0-smoothstep(0.004, 0.02, max(fwidth(mt.x), fwidth(vWp.y)));
  if (close > 0.0 && !plane) { vec3 w2 = texture(uTex, vec3(mt/vec2(2.3, 2.3)+seed*5.0, 0.0)).rgb; col *= mix(1.0, (0.93+0.14*w2.r)*mix(1.0, 0.82+0.18*w2.b, S3.z), close*tn); }
  #endif
  vec3 lamp = vec3(0.0); if (fE.w > 0.5) { vec2 g = fract(vWp.xz/6.4)-0.5; lamp = mix(vec3(0.9,1.0,0.84), vec3(1.0,0.86,0.66), step(254.5, fE.w))*(fE.w/255.0)*(0.18+0.4*exp(-7.0*dot(g,g)))*uNight; }  // under a void deck or a five-foot way
  if (plane) { col *= 1.0-S3.z*(0.3*smoothstep(0.35,0.8,n1)-0.08); if (vWp.y < 1.0) F.ao = 0.75; else F.rough = mix(F.rough, 0.25, uWet*smoothstep(0.45,0.6,n1)*step(0.9,abs(dot(N,up)))); col *= 1.0-0.25*uWet; F.emi = col*lamp; F.col = col; return F; }
  col *= mix(vec3(1.0), vec3(0.66,0.64,0.58), S3.z*0.75*smoothstep(0.25,0.95,n2)*smoothstep(0.3,0.75,n1+0.12)); col *= 1.0-S3.z*0.16*(n1-0.5);
  float low = smoothstep(0.0,0.9,vWp.y+(n1-0.5)*0.7); col *= mix(vec3(0.62,0.64,0.58), vec3(1.0), mix(1.0, low, min(1.0,S3.z*1.4))); F.ao = mix(0.62,1.0,smoothstep(-0.2,2.6,vWp.y));
  F.emi = col*lamp; col *= 1.0-0.2*uWet*S3.z; F.rough *= 1.0-0.25*uWet;
  vec2 a = S0.xy, b = S0.zw;
  if (b.x > a.x) {
    bool nosides = HAS(${M.NOSIDES}); vec2 cv = openCov(f, a, b, fw); if (nosides) cv.x = 1.0; float cov = cv.x*cv.y;
    if (cov > 0.004) {
      float lod = max(fw.x, fw.y), near = 1.0-smoothstep(0.1,0.4,lod); vec3 T = normalize(cross(up, N)), B = cross(N, T), vt = vec3(dot(V,T), dot(V,B), max(dot(V,N),0.05));
      float D = S1.x*near+1e-4; vec2 s = -vt.xy/vt.z; s = mix(s, vec2(1e-4), vec2(lessThan(abs(s), vec2(1e-4))));
      vec2 r0 = a*dim, r1 = b*dim, q0 = vec2(r0.x, S3.y*dim.y), q1 = r1; if (nosides) { q0.x = -cell.x*dim.x; q1.x = (fD.x-cell.x)*dim.x; }
      vec2 p = clamp(f*dim, max(r0,q0), min(r1,q1)), tt = (mix(q0, q1, step(0.0, s))-p)/s; float t = min(D, min(tt.x, tt.y)); vec2 hit = p+s*t;
      vec3 ic, ie = vec3(0.0), in3 = N; float ir = 0.85, im = 0.0, ia = 1.0, ig = 0.0;
      if (t > D-1e-4) {
        float hx = hit.x/dim.x, sh = nosides ? floor(hx) : 0.0; vec2 pc = vec2(cell.x+sh, row); vec3 h = h3(pc, seed);
        vec2 sz = q1-q0, pu = vec2(nosides ? hx-sh : (hit.x-q0.x)/sz.x, (hit.y-q0.y)/sz.y), k = vec2(nosides ? 1.0 : dim.x/sz.x, dim.y/sz.y); if (HAS(${M.FLIP}) && h.y > 0.5) pu.x = 1.0-pu.x;
        vec4 q = textureGrad(uTex, vec3(pu, S1.z+min(floor(h.x*S1.w), S1.w-1.0)), dx*k, dy*k); float qt = clamp(q.a*2.0-1.0,0.0,1.0), qg = clamp(1.0-q.a*2.0,0.0,1.0), deep = clamp(qg*2.0-1.0,0.0,1.0), beh = min(1.0,qg*2.0);
        ic = mix(q.rgb, q.rgb*c2, qt);
        bool floors = HAS(${M.FLOORS}), shop = HAS(${M.SHOP}); vec3 hl = floors ? h3(vec2(floor(pc.x/3.0), row), seed) : shop ? h3(vec2(7.0,row), seed) : h; float pr = floors ? S3.x*(0.35+1.5*h3(vec2(3.0,row),seed).y) : S3.x;
        float lit = mix(step(hl.z, pr), pr, smoothstep(0.35,1.0,lod)); vec3 lc = shop ? mix(vec3(1.0,0.86,0.66), vec3(0.93,0.98,1.0), step(0.45,hl.x)) : floors ? mix(vec3(1.0,0.84,0.62), vec3(0.88,0.97,1.0), step(0.4,hl.x)) : mix(vec3(1.0,0.7,0.4), vec3(0.95,0.98,0.95), step(0.62,hl.x));
        vec3 rm = ic; float pw = shop ? 1.05 : 0.8;
        #ifndef LOWQ
        if (S2.x >= 0.0 && deep > 0.01) {
          float g = floors ? 4.0 : shop ? max(1.0, floor(fD.x/max(1.0,floor(fD.x/2.0+0.5))+0.5)) : 1.0, gx = floor(pc.x/g)*g; float D2 = S2.z; vec2 R0 = vec2((gx-cell.x)*dim.x, 0.02), R1 = vec2((gx+g-cell.x)*dim.x, dim.y*0.96);
          vec2 pp = clamp(hit, R0, R1), t3 = (mix(R0,R1,step(0.0,s))-pp)/s; float t2 = min(D2, min(t3.x,t3.y)); vec2 e = pp+s*t2; float z = t2/D2;
          bool top = t3.y < t3.x && t2 < D2-1e-4;
          if (top) { if (s.y > 0.0) { vec2 lp = abs(fract(shop ? vec2(t2/2.4, e.x/1.5+0.25) : vec2(e.x/1.9+0.2, t2/1.7))-0.5); float pn = mix(0.12, smoothstep(0.02,0.0,lp.x-0.36)*smoothstep(0.02,0.0,lp.y-(shop ? 0.035 : 0.1)), near); rm = vec3(0.55,0.54,0.5)+pn*(0.9+2.2*lit*uNight); } else rm = shop ? vec3(0.4,0.33,0.26) : vec3(0.2,0.21,0.22); }
          else { bool bk = t2 > D2-1e-4; vec2 rk = floors ? vec2(1.0/4.5, 1.0/dim.y) : 1.0/(R1-R0), ru = (e-R0)*rk; if (!bk) ru.x = t2/(shop ? 5.0 : 4.5); rm = textureGrad(uTex, vec3(ru, S2.x+(pat > 7 ? float(pat-8) : min(floor(h3(vec2(gx,row),seed+0.31).x*S2.y), S2.y-1.0))), dx*dim*rk*1.5, dy*dim*rk*1.5).rgb*(bk ? 0.8 : 0.6); }
          rm *= mix(0.7, shop ? 0.4 : 0.25, z)*mix(1.0, shop ? 1.7 : 2.4, lit*uNight); rm = mix(ic, rm, deep);
        }
        #else
        if (S2.x >= 0.0 && deep > 0.01) rm = mix(ic, textureGrad(uTex, vec3(pu, S2.x+min(floor(h.z*S2.y), S2.y-1.0)), dx*k, dy*k).rgb*mix(0.42, 0.8, lit*uNight), deep);
        #endif
        ig = beh*(HAS(${M.OPEN}) ? 0.0 : 1.0); ir = mix(0.8, 0.07, ig); ie = rm*lc*lit*uNight*pw*mix(0.12,1.0,beh);
        vec3 j = (h3(pc,seed+0.7)-0.5)*0.02; in3 = normalize(N+(T*j.x+B*j.y)*ig);
        if (coat) { im = 0.94*beh; ie += rm*0.12*(1.0-uNight); ic = mix(ic, c1*mix(0.62,0.78,h.z), beh); }
        else { if (shop) { ie += rm*0.16*(1.0-uNight)*beh; } ic = mix(ic, rm*0.75, beh); }
        if (S1.x > 0.5) { float dt = (r1.y-hit.y)/S1.x; ia = mix(0.38, 1.0, clamp(dt*0.75, 0.0, 1.0)); if (!nosides) ia *= mix(0.6,1.0,clamp(min(hit.x-q0.x,q1.x-hit.x)/S1.x*1.6,0.0,1.0)); ia = mix(0.6, ia, near); }
        if (HAS(${M.TUBE})) ie += ic*vec3(0.92,1.0,0.86)*uNight*0.5*mix(0.75, exp(-2.2*abs(fract(hx)-0.5))*(0.45+0.6*pu.y), near);
      } else if (tt.x < tt.y) { in3 = s.x > 0.0 ? -T : T; ic = coat ? vec3(0.5) : wall*0.9; ia = 0.8; }
      else { in3 = s.y > 0.0 ? -B : B; ic = coat ? vec3(0.5) : wall*0.95; ia = s.y > 0.0 ? 0.62 : 0.9;
        if (HAS(${M.TUBE}) && s.y > 0.0) { ic = vec3(0.86,0.85,0.8); float fx = fract(hit.x/dim.x); ie = ic*vec3(0.92,1.0,0.86)*uNight*0.55*exp(-3.0*abs(fx-0.5)); float tb = step(abs(t/D-0.55),0.035)*step(abs(fx-0.5),0.19); ic = mix(ic, vec3(0.95), tb); ie += tb*vec3(1.0,1.05,0.95)*3.0*uNight; } }
      // does the sun reach this point through the opening?
      vec3 sv = normalize((viewMatrix*vec4(uSunDir,0.0)).xyz), sl = vec3(dot(sv,T), dot(sv,B), dot(sv,N)); vec2 en = hit+sl.xy/max(sl.z,0.03)*t; float sf = 0.025+0.1*t;
      vec2 vs = smoothstep(-sf, sf, min(en-r0, r1-en)); float vis = (nosides ? 1.0 : vs.x)*vs.y*step(0.0, sl.z); F.sun = mix(1.0, mix(clamp(1.0-S1.x*0.45,0.3,1.0), vis, near), cov);
      // balcony fronts
      if (HAS(${M.BALU + M.RAIL})) { float y = f.y*dim.y-r0.y, ay = max(fw.y*dim.y,0.004), under = smoothstep(ay,-ay,y-1.02), rail = smoothstep(ay,-ay,abs(y-1.04)-0.03);
        if (HAS(${M.BALU})) { ic = mix(ic, vec3(0.42,0.55,0.54), under*0.42); ir = mix(ir, 0.08, under*0.8); ie *= 1.0-0.3*under; ig = max(ig, under*0.8); if (under > 0.5) { in3 = N; F.sun = mix(F.sun, 1.0, 0.35); } }
        else { float bx = p.x/0.12, bw = max(fw.x*dim.x/0.12, 0.02), bar = mix(smoothstep(bw, -bw, abs(fract(bx)-0.5)-0.1), 0.2, smoothstep(0.4,1.0,bw)); rail = max(rail, bar*under); }
        ic = mix(ic, vec3(0.62,0.64,0.63), rail); ie *= 1.0-rail; ir = mix(ir, 0.5, rail); im *= 1.0-rail; ia = mix(ia, 1.0, rail); F.sun = mix(F.sun, 1.0, rail*cov); }
      col = mix(col, ic, cov); F.emi = ie*cov; F.rough = mix(F.rough, ir, cov); F.metal = mix(F.metal, im, cov); F.ao *= mix(1.0, ia, cov); gl = mix(gl, ig, cov); if (cov > 0.5) F.nor = in3;
    }
  }
  #ifndef LOWQ
  // glass mirrors a made-up skyline instead of bare horizon
  if (gl > 0.05) { vec3 R = (vec4(reflect(-V, F.nor), 0.0)*viewMatrix).xyz; float az = atan(R.z,R.x)*7.0+(vWp.x+vWp.z)*0.012, k = floor(az), hh = h3(vec2(k,3.0),0.4).x, h2 = h3(vec2(floor(az*2.3),9.0),0.2).x, top = 0.04+0.3*hh*hh+0.12*h2; F.env = mix(1.0, mix(0.42+0.2*h2, 1.0, smoothstep(top-0.015, top+0.015, R.y)), gl); }
  #endif
  F.col = col; return F;
}
`;

export function createShell(q: Quality, r: THREE.WebGLRenderer): THREE.Material {
  const size = q.tier === 'low' ? 128 : 256, t = arrayTexture('walls', () => paintLayers(size), size, LAYERS.length, Math.min(q.tier === 'high' ? 8 : q.tier === 'mid' ? 4 : 2, r.capabilities.getMaxAnisotropy())); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const style = styleTable(), m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  if (q.tier === 'low') m.defines = { ...m.defines, LOWQ: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTex: { value: t }, uStyle: { value: style }, uNight: G.uNight, uWet: G.uWet, uTime: G.uTime, uSunDir: G.uSunDir });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT_HEAD).replace('#include <fog_vertex>', '#include <fog_vertex>' + VERT_BODY);
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>' + FRAG_HEAD)
      .replace('#include <map_fragment>', 'Facade F = facade(); diffuseColor.rgb = F.col;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = F.rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = F.metal;')
      .replace('#include <normal_fragment_maps>', 'normal = F.nor;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += F.emi;')
      .replace('#include <lights_fragment_begin>', sunGate(THREE.ShaderChunk.lights_fragment_begin))
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= F.ao; reflectedLight.directDiffuse *= mix(1.0, F.ao, 0.35); reflectedLight.indirectSpecular *= F.env*F.ao;');
  };
  m.customProgramCacheKey = () => 'sg-shell' + q.tier;
  return m;
}
/** Let the wall decide how much direct sun a pixel gets, on top of the shadow map. */
function sunGate(chunk: string): string { return chunk.replace(/(getDirectionalLightInfo\([^;]*\);|getSunLightInfo\([^;]*\);)/g, '$1 directLight.color *= F.sun;'); }

/** The picture may still be in the making; the material and its shader do not need it. */
const arrayTexture = (name: PartName, paint: () => Uint8Array, size: number, n: number, aniso: number): THREE.DataArrayTexture => {
  const t = new THREE.DataArrayTexture(null, size, size, n); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; whenMade(name, paint, (d) => { t.image.data = d as Uint8Array<ArrayBuffer>; t.needsUpdate = true; }); return t;
};
const DETAIL_VERT = `attribute vec4 aC; attribute vec4 aX; varying vec3 vPg; varying vec4 vC; varying vec3 vGl; uniform float uTime, uWind;
vec3 toLin(vec3 c){ c = c*(c*(c*0.305306011+0.682171111)+0.012522878); return max(vec3(0.0), mix(vec3(dot(c, vec3(0.3,0.6,0.1))), c, 1.15))*0.84; }`;
const DETAIL_MOVE = `vPg = vec3(uv, floor(aX.x*255.0+0.5)); // 8 and up: the back is plain
 vC = vec4(toLin(aC.rgb), aC.a); { float w = dot(modelMatrix*vec4(position,1.0), vec4(0.9,0.7,0.8,0.0)); transformed.xz += vec2(sin(uTime*1.9+w), cos(uTime*1.5+w*1.3))*aX.z*uWind*0.11; } vGl = vec3(aX.y, (modelMatrix*vec4(transformed,1.0)).y, aX.w);`;
const DETAIL_FRAG = 'precision highp sampler2DArray; uniform sampler2DArray uPage; uniform float uNight, uWet; varying vec3 vPg; varying vec4 vC; varying vec3 vGl; vec4 page(){ float b = step(7.5, vPg.z); vec4 t = texture(uPage, vec3(vPg.xy, vPg.z-8.0*b)); if (b > 0.5 && !gl_FrontFacing) t.rgb = vec3(0.1); return t; }';
/** Everything in the near layer: one texture array, vertex colour, night glow. The second material cuts leaves and washing out of the shadow map. */
export function createDetail(q: Quality, r: THREE.WebGLRenderer): { detail: THREE.Material; detailDepth: THREE.Material } {
  const size = q.tier === 'low' ? 512 : 1024, t = arrayTexture('signs', () => paintSigns(size), size, PAGES, Math.min(q.tier === 'high' ? 8 : q.tier === 'mid' ? 4 : 2, r.capabilities.getMaxAnisotropy())), page = { value: t };
  const wire = (s: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) => { Object.assign(s.uniforms, { uPage: page, uNight: G.uNight, uWet: G.uWet, uTime: G.uTime, uWind: G.uWind }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + DETAIL_VERT).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + DETAIL_MOVE); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + DETAIL_FRAG); };
  const detail = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
  detail.onBeforeCompile = (s) => {
    wire(s);
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'vec4 tx = page(); if (tx.a < 0.42) discard; diffuseColor.rgb = tx.rgb*vC.rgb*(1.0-0.15*uWet); float low = mix(0.6, 1.0, smoothstep(-0.1, 1.6, vGl.y));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.92, 0.12, vGl.x);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb*(vC.a*mix(0.06, 1.55, uNight)+vec3(0.34,0.29,0.22)*vGl.z*uNight);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= low;');
  };
  detail.customProgramCacheKey = () => 'sg-detail';
  const detailDepth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); detailDepth.onBeforeCompile = (s) => { wire(s); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'if (page().a < 0.42) discard;'); }; detailDepth.customProgramCacheKey = () => 'sg-detail-depth';
  return { detail, detailDepth };
}
