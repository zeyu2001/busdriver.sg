// The two materials every landmark in this folder shares: `solid` (vertex colours + shader patterns: windows, roof tiles,
// brick, honeycomb...) and `cards` (one canvas atlas with leaves, railings, signs). So a landmark costs two draw calls.
import * as THREE from 'three';
import { G, rng } from '../../../core/shared';
import { atlasTexture } from './atlas';
import { SCAN_GLSL } from '../../scans';
import { shared } from '../../buildings/glass';

/** Shader patterns. uv counts cells, so walls always hold whole windows. */
export const PAT = { plain: 0, window: 1, tile: 2, brick: 3, hex: 4, hdb: 5, mosaic: 6, lattice: 7, bottle: 8, kudu: 9, louvre: 10, rafters: 11 } as const;

let noise: THREE.DataTexture | null = null;
function noiseTexture() {
  if (noise) return noise;
  const N = 128, out = new Uint8Array(N * N * 4), r = rng(77);
  const lat = (n: number) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = r(); return (x: number, y: number) => { const fx = x * n, fy = y * n, ix = Math.floor(fx), iy = Math.floor(fy), s = (t: number) => t * t * (3 - 2 * t), u = s(fx - ix), v = s(fy - iy), g = (i: number, j: number) => a[((j % n + n) % n) * n + ((i % n + n) % n)]; return (g(ix, iy) * (1 - u) + g(ix + 1, iy) * u) * (1 - v) + (g(ix, iy + 1) * (1 - u) + g(ix + 1, iy + 1) * u) * v; }; };
  const A = [4, 8, 16, 32, 64].map(lat), B = [8, 16, 32, 64].map(lat);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i / N, y = j / N, o = (j * N + i) * 4; let s = 0, t = 0, w = 0.5;
    A.forEach((f, k) => { s += f(x, y) * 0.5 ** (k + 1); }); B.forEach((f) => { t += f(x, y) * w; w *= 0.5; });
    out[o] = s * 262; out[o + 1] = t * 272; out[o + 2] = r() * 255; out[o + 3] = 255;
  }
  noise = new THREE.DataTexture(out, N, N); noise.wrapS = noise.wrapT = THREE.RepeatWrapping; noise.generateMipmaps = true;
  noise.minFilter = THREE.LinearMipmapLinearFilter; noise.magFilter = THREE.LinearFilter; noise.needsUpdate = true;
  return noise;
}

const VERT_PARS = /* glsl */`#include <common>
attribute vec4 aM; attribute vec4 aG; attribute vec4 aW;
varying vec3 vWp; varying vec3 vWn; varying vec2 vU; varying vec4 vMt; varying vec4 vGl; flat varying vec4 vGd; flat varying float vPat;`;
const VERT_COLOR = /* glsl */`vColor = vec4(pow(color.rgb, vec3(2.2)), color.a);
vMt = aM; vGl = vec4(pow(aG.rgb, vec3(2.2)), aG.a); vGd = aW; vPat = aM.w * 255.; vU = uv;`;
const VERT_POS = /* glsl */`#include <project_vertex>
vWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);`;
const FRAG_PARS = /* glsl */`#include <common>
uniform float uNight; uniform float uWet; uniform sampler2D tNoise;
varying vec3 vWp; varying vec3 vWn; varying vec2 vU; varying vec4 vMt; varying vec4 vGl; flat varying vec4 vGd; flat varying float vPat;
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`;
// The body of the pattern shader. Outputs: diffuseColor, mtl, rgh, em (night light), bump (tilt along u, v).
const FRAG_COLOR = /* glsl */`
vec3 wallC = diffuseColor.rgb * vColor.rgb, gl = vGl.rgb, em = vec3(0.); vec2 bump = vec2(0.);
float mtl = vMt.x, rgh = vMt.y, hole = 0., side = 1. - abs(vWn.y);
int P = int(vPat + .5);
vec4 n1 = texture2D(tNoise, vec2(vWp.x + vWp.z * .83, vWp.y + vWp.z * .31 * (1. - side)) * .037);
vec4 n2 = texture2D(tNoise, vec2((vWp.x - vWp.z) * .21, vWp.y * .016));
float grime = vMt.z * (.5 * (n1.r - .5) + side * .5 * smoothstep(.5, .85, n2.g) + side * .28 * smoothstep(.9, 0., vWp.y));
wallC *= mix(vec3(1.), vec3(.62, .60, .54), clamp(grime * 1.5, -.12, 1.));
#ifndef LOWQ
{ // real plaster under the paint: once at its size, once six times larger as weathering; no slope, so round walls need no frame
  vec3 aw = abs(vWn); vec2 m = (aw.y > .7 ? vWp.xz : aw.x > aw.z ? vec2(vWp.z, -vWp.y) : vec2(vWp.x, -vWp.y)) * .5; float px = max(length(dFdx(vWp)), length(dFdy(vWp))) * .5; vec2 gx = vec2(px, 0.), gy = vec2(0., px);
  vec3 tone = mix(vec3(1.), scanColorGrad(SC_PLASTER2, m * .16 + .4, gx * .16, gy * .16).rgb / SM_PLASTER2, .3 * min(1., .4 + vMt.z));
  if (px < .07) { float in2 = (1. - smoothstep(.03, .07, px)) * step(mtl, .5); tone *= mix(vec3(1.), scanColorGrad(SC_PLASTER, m, gx, gy).rgb / SM_PLASTER, .6 * in2); }
  wallC *= clamp(tone, .4, 1.5);
}
#endif
if (P > 0) {
  vec2 c = floor(vU), f = fract(vU), w = fwidth(vU) + 1e-5; float far1 = smoothstep(.22, .65, max(w.x, w.y));
  vec2 cs = c + floor(vGd.z * 255.) * 7.; float r = h12(cs), r2 = h12(cs + 31.7), r3 = h12(cs.yx * 1.7 + 5.1);
  if (P == 1 || P == 5) {
    vec2 half_ = vGd.xy * .5, ctr = vec2(.5, .52); vec3 wallK = wallC; float green = 0.;
    if (P == 5) { // public flats: every cell is one of a few window types
      if (r2 < .22) { half_ = vec2(.44, .27); ctr = vec2(.5, .60); wallK *= .93; }
      else if (r2 < .4) { half_ = vec2(.30, .36); wallK *= 1.05; }
      else if (r2 < .5) { half_ = vec2(.46, .43); green = step(f.y, .34) * step(.12, f.y); }
    }
    vec2 d = abs(f - ctr) - half_;
    float full = step(.995, vGd.x), fullv = step(.995, vGd.y);
    float inx = mix(1. - smoothstep(-w.x, w.x, d.x), 1., full), iny = mix(1. - smoothstep(-w.y, w.y, d.y), 1., fullv);
    float in_ = mix(inx * iny, min(1., half_.x * 2.) * min(1., half_.y * 2.), far1);
    float top = (half_.y - (f.y - ctr.y)) / (half_.y * 2.);            // 0 at the head of the window
    float panes = floor(vGd.w * 255. + .5), pf = abs(fract((f.x - ctr.x + half_.x) / (half_.x * 2.) * max(panes, 1.)) - .5) * 2.;
    float bar = panes > 1.5 ? smoothstep(1. - .10 - w.x * panes * 2., 1. - .04, pf) * (1. - far1) : 0.;
    vec3 g = gl * (vGd.x > .9 ? .86 + .28 * r : .72 + .56 * r) * mix(.5, 1., smoothstep(0., .22, top));
    float blind = step(.62, r3) * step(top, .25 + r * .7) * (1. - far1) * step(vGd.x, .9);
    g = mix(g, vec3(.42, .41, .37) * (.55 + .5 * r), blind * .55);
    g = mix(g, wallC * .8, bar); g = mix(g, vec3(.07, .16, .035) * (.7 + r), green * (1. - far1));
    float on = step(r3 * .7 + .3 * h12(vec2(cs.y, 3.)), vGl.a) * (1. - bar * .8);
    float far2 = smoothstep(.45, 1.1, max(w.x, w.y)), onF = mix(on, vGl.a * .34, far2); // lit panes stay separate longer than frames do
    vec3 lamp = mix(vec3(1., .53, .19), vec3(.72, .88, 1.), mix(step(.7, r), .3, far2));
    em += lamp * onF * in_ * uNight * (.42 + .75 * mix(r2, .5, far2)) * mix(1., .45, smoothstep(0., 1., top)) * .95;
    float sill = smoothstep(.0, .5, 1. - abs(d.y + .012) / (.02 + w.y)) * inx * (1. - far1) * (1. - fullv);
    diffuseColor.rgb = mix(wallK * (1. + sill * .18), g, in_); hole = in_;
    mtl = mix(mtl, .82 * (1. - blind * .7), in_ * (1. - green)); rgh = mix(rgh, .09 + .1 * r, in_);
    bump += (vec2(r, r2) - .5) * .035 * in_ * (1. - far1 * .6);
  } else if (P == 2) { // half-round roof tiles
    float s = sin(f.x * 3.14159), row = smoothstep(.0, .16, f.y);
    diffuseColor.rgb = wallC * mix(mix(.52, 1.12, s) * mix(.72, 1., row), .86, far1) * (.86 + .28 * mix(r, .5, far1)); bump.x = cos(f.x * 3.14159) * .8 * (1. - far1);
  } else if (P == 3) { // blocks or bricks, gl = joint colour
    vec2 q = vec2(vU.x + mod(c.y, 2.) * .5, vU.y), e = abs(fract(q) - .5); float jo = max(smoothstep(.5 - vGd.x * .5 - w.x, .5 - vGd.x * .5 + w.x, e.x), smoothstep(.5 - vGd.y * .5 - w.y, .5 - vGd.y * .5 + w.y, e.y));
    float rb = h12(vec2(floor(q.x), c.y)); diffuseColor.rgb = mix(wallC * (.88 + .24 * mix(rb, .5, far1)), gl, mix(jo, vGd.x + vGd.y, far1) * .8);
  } else if (P == 4) { // honeycomb sun shades in front of glass
    vec2 s = vec2(1., 1.7320508), p = vU; vec4 hc = floor(vec4(p, p - vec2(.5, 1.)) / s.xyxy) + .5; vec4 h = vec4(p - hc.xy * s, p - (hc.zw + .5) * s);
    vec4 b = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, hc.xy) : vec4(h.zw, hc.zw + .5); vec2 q = abs(b.xy);
    float dd = .5 - max(q.x, dot(q, vec2(.5, .8660254))), aw = w.x, rh = h12(b.zw * 3.1 + 1.7);
    float fr = mix(1. - smoothstep(vGd.x * .5 - aw, vGd.x * .5 + aw, dd), vGd.x * 1.7, far1), shade = smoothstep(0., .3, dd + b.y * -.5 + .12);
    vec3 g = gl * (.6 + .7 * rh) * mix(.55, 1., shade);
    diffuseColor.rgb = mix(g, wallC, fr); mtl = mix(.8, mtl, fr); rgh = mix(.12, rgh, fr);
    em += mix(vec3(1., .53, .19), vec3(.75, .88, 1.), step(.75, h12(b.wz + 4.))) * mix(step(rh, vGl.a), vGl.a * .34, far1) * (.25 + .75 * mix(h12(b.wz * 1.9), .5, far1)) * mix(1.1, .5, shade) * (1. - fr) * uNight * .55; bump += (vec2(rh, r) - .5) * .03;
  } else if (P == 6) { diffuseColor.rgb = mix(wallC, gl, mix(step(r, vGd.x), vGd.x, far1)); // two-colour tiles
  } else if (P == 7) { // pierced screen: star lattice, gl = colour behind
    vec2 q = abs(f - .5); float st = min(max(q.x, q.y) * 1.15, (q.x + q.y) * .82), ho = mix(smoothstep(.30 + w.x, .30 - w.x, st) + smoothstep(.62 - w.x, .62 + w.x, q.x + q.y) * .9, .42, far1);
    diffuseColor.rgb = mix(wallC, gl, ho); em += vec3(1., .60, .26) * vGl.a * uNight * ho * .6; hole = ho;
  } else if (P == 8) { // round bottle ends set in a band
    vec2 q = f - .5; float dd = length(q), ho = mix(smoothstep(.43 + w.x, .43 - w.x, dd), .58, far1); diffuseColor.rgb = mix(wallC, gl * (.6 + r), ho); mtl = mix(mtl, .55, ho); rgh = mix(rgh, .12, ho); bump = q * 1.6 * ho * (1. - far1);
  } else if (P == 9) { // carved and painted cornice: little horseshoe niches, each in its own colour
    vec2 q = vec2(f.x - .5, f.y - .30); float a = length(q * vec2(1., .8)); float hh = r * 6.; vec3 pc = .5 + .45 * cos(hh + vec3(0., 2.1, 4.2)); pc = mix(pc, wallC, .35);
    float ring = smoothstep(.44, .40, a), core = smoothstep(.27, .23, a); vec3 k = mix(wallC, mix(vec3(.93, .87, .70), pc * .75, core), ring); k = mix(k, gl, smoothstep(.10, .06, f.y) + smoothstep(.93, .97, f.y));
    diffuseColor.rgb = mix(k, mix(wallC, pc, .35), far1); bump = -q * ring * (1. - far1) * .9;
  } else if (P == 10) { // horizontal slats
    float s = abs(f.y - .5) * 2.; float ga = mix(smoothstep(vGd.y - w.y * 2., vGd.y + w.y * 2., s), 1. - vGd.y, far1); diffuseColor.rgb = mix(wallC, gl, ga); em += vec3(1., .74, .42) * vGl.a * uNight * ga * .7; bump.y = (f.y - .5) * .7 * (1. - far1) * (1. - ga);
  } else if (P == 11) { // rafters under an eave
    float s = abs(f.x - .5); diffuseColor.rgb = mix(wallC, gl, mix(smoothstep(.27 - w.x, .27 + w.x, s), .46, far1));
  }
}
else diffuseColor.rgb = wallC;
// floodlights stand on the ground: strong low down, weak on top of things
em += diffuseColor.rgb * vColor.a * uNight * vec3(5.2, 4.3, 3.1) * (1. - hole) * (.3 + .7 * side) * (.72 + .28 * dot(vWn, vec3(.6, -.4, .7))) * mix(1.45, .7, smoothstep(0., 16., vWp.y)) * (.8 + .4 * n1.r);
float up = smoothstep(.55, .9, vWn.y) * uWet; diffuseColor.rgb *= 1. - .35 * up; rgh = mix(rgh, .22, up * .8);`;
const FRAG_BUMP = /* glsl */`#include <normal_fragment_maps>
if (bump != vec2(0.)) { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vU), s1 = dFdy(vU); vec3 a1 = cross(q1, normal), a0 = cross(normal, q0);
  vec3 T = a1 * s0.x + a0 * s1.x, B = a1 * s0.y + a0 * s1.y; float k = max(dot(T, T), dot(B, B)); if (k > 0.) normal = normalize(normal + (T * bump.x + B * bump.y) * inversesqrt(k)); }`;

function patch(m: THREE.MeshStandardMaterial, key: string, fn: (s: THREE.WebGLProgramParametersWithUniforms) => void) { m.onBeforeCompile = fn; m.customProgramCacheKey = () => key; return m; }

let solidM: THREE.MeshStandardMaterial | null = null, cardsM: THREE.MeshStandardMaterial | null = null;
export function solidMaterial(low: boolean) {
  return solidM ??= patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, name: 'heartland-solid' }), 'heartland-solid' + low, (s) => {
    if (!low) { s.uniforms.tScanC = shared.tScanC; s.uniforms.tScanD = shared.tScanD; }
    s.uniforms.uNight = G.uNight; s.uniforms.uWet = G.uWet; s.uniforms.tNoise = { value: noiseTexture() };
    s.vertexShader = s.vertexShader.replace('#include <common>', VERT_PARS).replace('#include <color_vertex>', VERT_COLOR).replace('#include <project_vertex>', VERT_POS);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', (low ? '#define LOWQ\n' : '') + FRAG_PARS + (low ? '' : SCAN_GLSL)).replace('#include <color_fragment>', FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rgh;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mtl;')
      .replace('#include <normal_fragment_maps>', FRAG_BUMP).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += em;');
  });
}
/** Alpha-tested cards. colour.a = night glow, aM = (sway, roughness, -, -). */
export function cardsMaterial(low: boolean) {
  return cardsM ??= patch(new THREE.MeshStandardMaterial({ map: atlasTexture(low), vertexColors: true, alphaTest: 0.42, roughness: 1, metalness: 0, side: THREE.DoubleSide, name: 'heartland-cards' }), 'heartland-cards', (s) => {
    s.uniforms.uNight = G.uNight; s.uniforms.uTime = G.uTime; s.uniforms.uWind = G.uWind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM; varying float vR; uniform float uTime; uniform float uWind;')
      .replace('#include <color_vertex>', 'vColor = vec4(pow(color.rgb, vec3(2.2)), color.a); vR = aM.y;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sw = aM.x * uWind * .5; transformed.x += sin(uTime * 1.7 + position.x * .6 + position.y * .35) * sw; transformed.z += cos(uTime * 1.3 + position.z * .7) * sw;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vR; uniform float uNight;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vColor.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vR;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vColor.a * uNight * vec3(1.7, 1.5, 1.2);');
  });
}
