// Shaders for props: one lit material for everything solid, one for glass, one for glows, shades and steam.
import * as THREE from 'three';
import { G } from '../../core/shared';
import { shared } from '../buildings/glass';
import { SCAN_GLSL } from '../scans';
import { SIZE, SLOTS, cellBox } from './art';

/** Per item: iP = seed, state, variant, stretch in metres. iS = text slots tall, strip A, strip B, wide (-1 = none). */
const VERT = /* glsl */`
attribute vec4 aCol, aMat, aAux, iP, iS;
uniform float uTime, uNight, uWind;
uniform vec4 uNone[5], uDigits;
varying vec4 vCol; varying vec2 vAuv; varying float vUp;
flat varying vec4 vMt, vKk;
#define PK int(aMat.w * 255. + .5)
bool propHidden() { return abs(aAux.x * 255. - iP.z) > .5; }
vec3 propStretch(vec3 p) { p.x += (aAux.w * 255. - 128.) / 127. * iP.w; return p; }
vec3 propMove(vec3 p, vec3 n) {
  int k = PK & 31, part = PK >> 5; float w = aAux.z, t = uTime + iP.x * 40.;
  if (k == 13) { vec3 o = instanceMatrix[3].xyz; float a = uTime * 1.6 + o.x * .5 + o.z * .4 + p.x * 2.3 + p.z * 1.9; p += w * (.012 + .05 * uWind) * vec3(sin(a), .35 * sin(a * 1.7), cos(a * .8)); }
  if (part == 0 || part == 7) return p;
  bool go = iP.y >= 0.; float ph = go ? iP.y : 0., amp = go ? 1. : 0., calm = 1. - amp;
  if (part == 1) p.x += w * w * mix(.05 * sin(t * 1.9) * smoothstep(-.2, .6, sin(t * .37)), .07 * sin(ph - w * 1.5), amp);
  if (part == 2 || k == 11 && part == 5) { float look = sin(t * .43) * sin(t * .19 + 2.); p.x += (part == 2 && w > 0. ? (w - .45) * .10 : .05 * smoothstep(.16, .5, p.z)) * calm * smoothstep(.15, .5, abs(look)) * sign(look); p.y += .006 * sin(ph * 2.) * amp; }
  if (part == 3 || part == 4) { float a = ph + (part == 4 ? 3.1416 : 0.); p.z += w * .075 * sin(a) * amp; p.y += w * .045 * max(0., cos(a)) * amp; }
  if (part == 5) p.y += w * .018 * sin(ph * 2. + p.z * 5.) * amp;
  if (part == 5 || part == 6) p += n * (.003 * sin(t * 2.3) * calm);
  return p;
}`;
const VBODY = /* glsl */`
vec3 objectNormal = vec3(normal);
{
  int k = PK & 31, part = PK >> 5, aa = int(aAux.y * 255. + .5); float on = (part == 0 || part == 7) && k != 13 ? aAux.z * 4. : 0., em = aMat.z * 6. * uNight + on, sel = 0., dim = 1.;
  vec3 c = aCol.rgb * aCol.rgb * (aCol.rgb * .305 + .682) + aCol.rgb * .0125; // sRGB to linear, near enough
  vec2 q = uv;
  if (k == 1) sel = 1.;
  else if (k >= 2 && k <= 5) {
    float s = k == 2 ? iS.x : k == 3 ? iS.y : k == 4 ? iS.z : iS.w;
    vec4 r = uNone[k == 3 && aa == 1 ? 4 : k - 2]; sel = 1.; // plain picture while there is no slot
    if (s >= 0.) { sel = 2.;
      vec4 b = k == 2 ? vec4(${SLOTS.tall.slice(0, 4).join('.,')}.) : k == 5 ? vec4(${SLOTS.wide.slice(0, 4).join('.,')}.) : vec4(${SLOTS.strip.slice(0, 4).join('.,')}.); float per = k == 2 ? ${SLOTS.tall[4]}. : k == 5 ? ${SLOTS.wide[4]}. : ${SLOTS.strip[4]}.;
      r = vec4(b.x + mod(s, per) * b.z + 1.5, b.y + floor(s / per) * b.w + 1.5, b.z - 3., b.w - 3.) / ${SIZE}.; }
    q = r.xy + uv * r.zw;
  }
  else if (k == 6) { sel = 1.; dim = .06; int st = int(iP.y + .5); em = st == aa || (aa == 4 && st == 3) ? on : on * .008; }
  else if (k == 7) { sel = 1.; dim = .05; float st = iP.y, n = st - 2.; bool cnt = st > 1.5;
    bool lit = aa == 1 ? st < .5 : aa == 2 ? st > .5 && (!cnt || fract(uTime * 1.25) < .6) : cnt && (aa == 4 || n >= 10.); em = lit ? on : on * .012;
    if (aa > 2) q = uDigits.xy + vec2((aa == 3 ? floor(n / 10.) : mod(floor(n + .5), 10.)) + uv.x, uv.y) * uDigits.zw * vec2(.1, 1.); }
  else if (k == 9) { int i = int(iP.x * 6.); c *= i == 0 ? vec3(.62, .035, .03) : i == 1 ? vec3(.02, .2, .5) : i == 2 ? vec3(.75, .33, .02) : i == 3 ? vec3(.02, .28, .12) : i == 4 ? vec3(.7) : vec3(.03, .33, .36); }
  else if (k == 14) em = fract(uTime * .9 + iP.x) < .45 ? on : 0.;
  else if (k == 15) { sel = 1.; q.x += floor(fract(iP.x * 7.) * 4.) * float(aa) * 4. / ${SIZE}.; }
  else if (k == 16) { sel = 1.; q.y += floor(iP.x * 3.999) * float(aa) * 4. / ${SIZE}.; }
  else if (k == 18) { c = transpose(mat3(instanceMatrix)) * ((instanceMatrix * vec4(position, 1.)).xyz - cameraPosition); q = position.xz; }
  vCol = vec4(c, aCol.a); vAuv = q; vMt = vec4(aMat.xy, em, sel); vKk = vec4(float(k), iP.x, part == 7 ? 1. : 0., dim);
  mat3 im = mat3(instanceMatrix); vUp = normalize(im * normal).y;
}`;
const FRAG = /* glsl */`
uniform sampler2D uArt, uText; uniform float uWet, uTime, uNight;
varying vec4 vCol; varying vec2 vAuv; varying float vUp;
flat varying vec4 vMt, vKk;
float ph2(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7); }
float pnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ph2(i), ph2(i + vec2(1, 0)), f.x), mix(ph2(i + vec2(0, 1)), ph2(i + vec2(1, 1)), f.x), f.y); }
// The way down to the trains. The pavement cannot be cut open, so the black slab looks up what a ray would hit in a sloping shaft below it.
vec3 well(vec2 at, vec3 dir) {
  const float K = .58, HALF = 2.7, FRONT = 1.45, BACK = -4.25; vec3 d = normalize(dir); float slope = d.y - K * d.z, run = FRONT - at.y;
  float t = slope < -1e-3 ? run * K / -slope : 60., tw = ((d.x > 0. ? HALF : -HALF) - at.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x); bool wall = tw < t; t = min(t, tw);
  float tb = d.z < -1e-4 ? (BACK - at.y) / d.z : 99.; bool rear = tb < t && -d.y * tb < 1.05; if (rear) t = tb; // the lintel over the lower part
  vec3 p = vec3(at.x, 0., at.y) + d * t; float deep = max(0., -p.y), z = min(FRONT - p.z, 14.), ax = abs(abs(p.x) - 1.45); vec3 c;
  if (rear) c = vec3(.50, .54, .54) * (.86 + .14 * step(.04, fract(p.x * .8)) * step(.05, fract(deep * 1.6))) + vec3(.9, .85, .7) * smoothstep(.93, .97, deep);
  else if (wall) { vec2 q = vec2(z * .8, deep * 1.2 + z * .4); c = vec3(.46, .50, .50) * (.86 + .14 * step(.04, fract(q.x)) * step(.05, fract(q.y))); c += vec3(.9, .85, .7) * smoothstep(.06, .02, abs(deep - z * K + .95)); }
  else if (ax < .5) { float s = fract(z / .4); c = vec3(.17, .18, .19) * (.45 + .55 * s) + vec3(.5, .36, .02) * step(.9, s); c *= .8 + .2 * step(.5, fract(p.x * 18.)); }
  else if (ax < .72) c = ax < .56 || ax > .66 ? vec3(.5, .53, .55) : vec3(.02);
  else { float s = fract(z / .3); c = vec3(.40, .39, .36) * (.6 + .4 * s); }
  if (!wall && !rear && z > 9.) c = vec3(.40, .38, .34) * (.9 + .1 * step(.05, fract(p.x))); // concourse floor
  return c * (.25 + .75 * exp(-min(deep, 5.2) * .28)) * .62;
}
// Leaves drawn on a mound: pointed ovals lying every way, the nearest on top, lit from the tip and dark at the stalk. Reddish mounds are bougainvillea with some green showing.
vec3 leafy(vec2 q, vec3 c) {
  float far = smoothstep(.3, 1.2, length(fwidth(q))), top = -1.; vec2 i = floor(q); vec3 sum = c * .16;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = i + vec2(x, y); float h = ph2(g + 1.3), a = ph2(g.yx + 5.9) * 6.283, z = ph2(g + 9.7); vec2 o = q - g - .5 - .5 * (vec2(ph2(g + 7.1), ph2(g.yx + 3.7)) - .5); o = vec2(o.x * cos(a) + o.y * sin(a), o.y * cos(a) - o.x * sin(a));
    float s = o.x / .92, edge = (1. - s * s) * .46 - abs(o.y); if (edge < 0. || z < top) continue; top = z;
    vec3 leaf = c.r > c.g ? (h > .8 ? vec3(.05, .15, .03) : c * mix(vec3(.75, .6, .7), vec3(1.25, 2.6, 1.5), h * 1.25)) : c * mix(vec3(.6, .65, .6), vec3(1.7, 1.45, 1.1), h);
    sum = leaf * (.45 + .4 * z) * (.75 + .45 * s) * (1. - .22 * smoothstep(.05, .0, abs(o.y))) * (o.y > 0. ? 1.12 : .92);
  }
  return mix(sum, c * .75, far);
}
vec3 catFur(vec2 q, vec3 mk, float sd) { // mk: r = white chest and paws, g = where stripes may be, b = shade
  float fine = pnoise(vec2(q.x * 40., q.y * 90.)), wob = pnoise(q * vec2(9., 7.) + sd * 31.), st = smoothstep(.2, .75, .5 + .5 * sin(q.x * 46. + wob * 5.)) * mk.g; vec3 c;
  if (sd < .4) { c = mix(vec3(.30, .215, .135), vec3(.055, .04, .03), st); c = mix(c, vec3(.62, .56, .47), mk.r); }
  else if (sd < .62) c = mix(vec3(.022, .02, .021), vec3(.05, .045, .045), fine);
  else { float patch_ = smoothstep(.47, .55, pnoise(q * vec2(4.5, 3.) + sd * 57.)) * (1. - mk.r); c = mix(vec3(.74, .70, .64), mix(vec3(.62, .27, .075), vec3(.40, .14, .03), st), patch_); }
  return c * (.82 + .3 * fine) * mk.b;
}`;
const COLOR = /* glsl */`
int pk = int(vKk.x + .5);
vec2 dx = dFdx(vAuv), dy = dFdy(vAuv); vec3 pTex = vec3(1.);
if (vMt.w > 1.5) pTex = textureGrad(uText, vAuv, dx, dy).rgb; else if (vMt.w > .5) pTex = textureGrad(uArt, vAuv, dx, dy).rgb;
vec3 pBase = vCol.rgb * pTex;
if (pk == 10) pBase = catFur(vAuv, vCol.rgb, vKk.y);
else if (pk == 19) pBase = leafy(vAuv * 19., vCol.rgb);
else if (pk == 11) pBase *= .75 + .5 * pnoise(vec2(vAuv.x * 30., vAuv.y * 80.));
else if (pk == 17) { vec2 q = vAuv * 34.; float s = 1. - smoothstep(.2, .7, length(fwidth(q))); pBase *= 1. - .78 * mix(.32, 1. - smoothstep(.25, .33, length(fract(q) - .5)), s); }
pBase = max(vec3(0.), mix(vec3(dot(pBase, vec3(.2126, .7152, .0722))), pBase, 1.25)) * .86; // the film curve washes colours out; push back
if (pk == 18) pBase = well(vAuv, vCol.rgb);
float pDirt = 0.;
#ifdef WORN
if ((pk < 9 || pk == 14) && vMt.w < 1.5 && vMt.z < .5) { // paint that has stood outside: dust in patches, runs, chips down to primer and rust; bare concrete shows its real grain
  vec3 gn = abs(normalize(cross(dFdx(vPw), dFdy(vPw)))); vec2 q = gn.y > .7 ? vPw.xz : vec2(gn.z > gn.x ? vPw.x : vPw.z, vPw.y); float px = max(length(dFdx(vPw)), length(dFdy(vPw))), sideF = 1. - smoothstep(.5, .8, gn.y), lum = dot(pBase, vec3(.3, .6, .1)), sat = max(pBase.r, max(pBase.g, pBase.b)) - min(pBase.r, min(pBase.g, pBase.b));
  vec4 a = texture(uTex, vec3(q / 1.3, 0.)); float ru = texture(uTex, vec3(q / vec2(.6, 4.) + .3, 0.)).g; pDirt = .22 * a.a * a.a + sideF * .3 * smoothstep(.45, .95, ru) * (.4 + .6 * a.a);
  if (vMt.x > .74 && vMt.y < .2 && sat < .16) { vec2 u = q * vec2(1., -1.) / 1.6; pBase *= mix(vec3(1.), scanColor(SC_CONCRETE, u).rgb / SM_CONCRETE, .75 * (1. - smoothstep(.02, .08, px))); }
  else if (vMt.y > .05 || vMt.x < .7) { float ch = texture(uTex, vec3(q / .34 + .7, 0.)).a * .6 + texture(uTex, vec3(q / .11, 0.)).a * .4, in3 = 1. - smoothstep(.003, .012, px); float bare = smoothstep(.86, .885, ch) * in3 * step(.04, lum); pBase = mix(pBase, mix(vec3(.16, .075, .035), vec3(.3, .29, .27), step(.5, a.r)), bare * .8); pDirt += bare * .4; }
  pBase = mix(pBase * (1. - .7 * pDirt), vec3(.19, .175, .145) * (.5 + lum), pDirt * .4);
}
#endif
float pWet = uWet * smoothstep(.35, .95, vUp);
diffuseColor.rgb = pBase * vKk.w * vCol.a * (1. - .3 * pWet);`;
const EMIT = /* glsl */`
totalEmissiveRadiance = pBase * vMt.z; if (vMt.w > 1.5) totalEmissiveRadiance *= smoothstep(.02, .16, max(pTex.r, max(pTex.g, pTex.b))); if (pk == 18) { totalEmissiveRadiance = pBase * (.75 - .35 * uNight); diffuseColor.rgb = vec3(0.); }
{ float nv = abs(dot(normal, normalize(vViewPosition)));
  if (vKk.z > .5) totalEmissiveRadiance += vec3(1., .72, .22) * (pow(max(0., 1. - nv), 2.2) * 1.5 + .05);
  if (pk == 10 || pk == 11) totalEmissiveRadiance += diffuseColor.rgb * pow(max(0., 1. - nv), 3.) * .5 * (1. - uNight); }`;

/** 1 while the camera flies at the height of road signs and bridge decks (behind the bus), 0 in the driver's seat and on foot. */
export const uCut = { value: 0 };
const share = () => ({ uTime: G.uTime, uNight: G.uNight, uWind: G.uWind, uWet: G.uWet });
/** over = things that hang over the road: they thin out when that camera is about to fly into them, else one sign fills the screen. */
export function solidMaterial(low: boolean, art: THREE.Texture, text: THREE.Texture, over = false): THREE.Material {
  const m = low ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial();
  if (!low) m.defines = { ...m.defines, WORN: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, share(), low ? {} : shared, { uArt: { value: art }, uText: { value: text }, uDigits: { value: cellBox('digits') }, uNone: { value: ['tallNo', 'nameNo', 'ledNo', 'wideNo', 'greenNo'].map(cellBox) } });
    if (over) { s.uniforms.uCut = uCut; s.vertexShader = 'varying float vRise;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvRise = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).y - cameraPosition.y;'); }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT).replace('#include <beginnormal_vertex>', VBODY)
      .replace('#include <begin_vertex>', 'vec3 transformed = propHidden() ? vec3(0.) : propMove(propStretch(position), normal);');
    if (!low) s.vertexShader = 'varying vec3 vPw;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvPw = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + (over ? 'uniform float uCut; varying float vRise;\n' : '') + (low ? '' : 'precision highp sampler2DArray; uniform sampler2DArray uTex; varying vec3 vPw;\n' + SCAN_GLSL) + FRAG).replace('#include <color_fragment>', (over ? 'if (uCut > 0. && fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) < uCut * smoothstep(-2.6, -1.4, vRise) * (1. - smoothstep(12.5, 15., length(vViewPosition)))) discard;\n' : '') + COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(min(1., vMt.x + pDirt * .55), min(vMt.x, .14), pWet * .8);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMt.y;').replace('#include <emissivemap_fragment>', EMIT);
  };
  m.customProgramCacheKey = () => 'props-solid-' + low + over; return m;
}
/** Shadow pass: same shape as the lit one, without the small movements. */
export function shadowMaterial(): THREE.Material {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aAux, iP;').replace('#include <begin_vertex>', 'vec3 transformed = position; if (abs(aAux.x * 255. - iP.z) > .5) transformed = vec3(0.); else transformed.x += (aAux.w * 255. - 128.) / 127. * iP.w;');
  };
  m.customProgramCacheKey = () => 'props-shadow'; return m;
}

/** Glass panes: unit quads. iA = centre xyz, opacity; iB = turn, width, height, tilt; iC = tint rgb, frosted band 0/1. */
export function glassMaterial(): THREE.Material {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.06, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true /* flat panes: one shader and one draw do */, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 iA, iB, iC; varying vec4 vTint; varying vec3 vPane;
vec3 paneTurn(vec3 v) { float c = cos(iB.w), d = sin(iB.w); v = vec3(v.x, v.y * c - v.z * d, v.y * d + v.z * c); c = cos(iB.x); d = sin(iB.x); return vec3(v.x * c + v.z * d, v.y, -v.x * d + v.z * c); }`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = paneTurn(vec3(0., 0., 1.)); vTint = vec4(iC.rgb, iA.w); vPane = vec3(position.xy, iC.w);')
      .replace('#include <begin_vertex>', 'vec3 transformed = iA.xyz + paneTurn(vec3(position.xy * iB.yz, 0.));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint; varying vec3 vPane;')
      .replace('#include <color_fragment>', 'float band = vPane.z * smoothstep(.012, .0, abs(abs(vPane.y - .02) - .035) - .012); diffuseColor = vec4(mix(vTint.rgb, vec3(.9), band), mix(vTint.a, .75, band));')
      .replace('#include <opaque_fragment>', `float fr = pow(max(0., 1. - abs(dot(normal, normalize(vViewPosition)))), 4.);
vec3 streak = vec3(.05) * smoothstep(.3, .0, abs(fract(vPane.x * .7 + vPane.y * .45) - .5) - .06) * diffuse;
vec3 sum = totalDiffuse * diffuseColor.a + totalSpecular * (.6 + fr) + streak * diffuseColor.a; float cover = clamp(diffuseColor.a + dot(totalSpecular, vec3(.33)) * .5 + fr * .3, .02, 1.);
gl_FragColor = vec4(sum / cover, cover);`).replace('#include <premultiplied_alpha_fragment>', 'gl_FragColor.rgb *= gl_FragColor.a;'); // tone-map the colour, then weigh it
  };
  m.customProgramCacheKey = () => 'props-glass'; return m;
}

/** Soft things without hard edges, all in one draw. iA = xyz, type; iB = turn, width, height, seed or age; iC = colour, strength. */
export const FX = { POOL: 0, SHADE: 1, ZONE: 2, RING: 3, WALL: 4, HALO: 5, GLINT: 6, STEAM: 7, PUFF: 8, SHAFT: 9, RECT: 10 } as const;
export function fxMaterial(): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    vertexShader: /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec4 iA, iB, iC; uniform float uTime;
varying vec2 vQ; flat varying vec4 vC; flat varying vec4 vS;
void main() {
  int t = int(iA.w + .5); vec2 q = position.xy; vQ = q * 2.; vC = iC; vS = vec4(iB.yz, iB.w, iA.w);
  vec3 p = iA.xyz; float c = cos(iB.x), s = sin(iB.x), push = 0.;
  if (t <= 3 || t == 10) { vec2 g = q * iB.yz; p += vec3(g.x * c + g.y * s, 0., -g.x * s + g.y * c); push = t == 1 ? .025 : .3; }
  else if (t == 4) { p += vec3(q.x * iB.y * c, (q.y + .5) * iB.z, -q.x * iB.y * s); }
  else if (t == 9) { vec3 v = cameraPosition - p; vec2 d = normalize(v.xz + 1e-5); p += vec3(d.y * q.x * iB.y, (q.y + .5) * iB.z, -d.x * q.x * iB.y); }
  vec4 mv = viewMatrix * vec4(p, 1.);
  if (t >= 5 && t <= 8) { mv.xy += q * iB.yz; push = t == 7 ? 0. : .35; vC.a *= smoothstep(.5, 2.5, -mv.z); }
  gl_Position = projectionMatrix * mv;
  // Draw as if a little nearer, so kerbs and slopes do not cut the glow.
  if (push > 0.) { vec4 n = projectionMatrix * vec4(mv.xyz * (1. - min(.5, push / length(mv.xyz))), 1.); gl_Position.z = n.z / n.w * gl_Position.w; }
  vec4 mvPosition = mv;
  #include <fog_vertex>
}`,
    fragmentShader: /* glsl */`
#include <common>
#include <fog_pars_fragment>
uniform float uTime; varying vec2 vQ; flat varying vec4 vC; flat varying vec4 vS;
float h1(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
void main() {
  int t = int(vS.w + .5); float r = length(vQ), I = vC.a, f = 0., al = 0.; vec3 col = vC.rgb;
  if (t == 0) { f = pow(max(0., 1. - r * r), 2.2); }
  else if (t == 1) { al = I * smoothstep(1., .15, r); I = 0.; }
  else if (t == 10) { vec2 e = smoothstep(vec2(1.), vec2(.45), abs(vQ)); f = e.x * e.y; }
  else if (t == 2) { // bus box: border, corner marks, chevrons running forward
    vec2 m = vQ * .5 * vS.xy, e2 = vS.xy * .5 - abs(m); float e = min(e2.x, e2.y);
    float line = smoothstep(.0, .03, e) * smoothstep(.2, .15, e), corner = step(e2.x, 1.1) * step(e2.y, 1.1) * smoothstep(.0, .03, e) * smoothstep(.36, .32, e);
    float w = fract((m.y + abs(m.x)) / 2.2 - uTime * .55), chev = smoothstep(.0, .06, w) * smoothstep(.42, .32, w) * smoothstep(.45, .8, e), glow = exp(-e * 2.2) * .3;
    float pulse = .85 + .15 * sin(uTime * 3.); f = (max(line, corner) * 1.1 + chev * .34 + glow + .05) * pulse; al = I * min(.8, f * .75); }
  else if (t == 3) { float a = fract(uTime * .45 + vS.z), q = .25 + a * .7; f = smoothstep(.09, .0, abs(r - q)) * (1. - a) + smoothstep(.05, .0, abs(r - .28)) * .5 + pow(max(0., 1. - r), 2.) * .3; }
  else if (t == 4) { float y = vQ.y * .5 + .5; f = pow(max(0., 1. - y), 2.4) * (.75 + .25 * sin(vQ.x * vS.x * 3. + uTime * 2.)); al = f * I * .8; }
  else if (t == 5) { f = exp(-r * r * 28.) * 1.2 + pow(max(0., 1. - r), 3.) * .35; }
  else if (t == 6) { float a = atan(vQ.y, vQ.x); f = pow(max(0., 1. - r), 2.) * (.55 + .75 * pow(abs(cos(a * 3. + uTime * .35 + vS.z * 6.)), 6.) + .4 * pow(abs(cos(a * 5. - uTime * .22)), 10.)); al = f * I * .6; }
  else if (t == 7) { float y = vQ.y * .5 + .5, x = vQ.x + (ns(vec2(y * 3. - uTime * .9, vS.z * 9.)) - .5) * y * 1.3, n = ns(vec2(x * 2.5 + vS.z * 7., y * 3.5 - uTime * 1.1)) * .6 + ns(vec2(x * 6., y * 8. - uTime * 2.)) * .4;
    al = I * smoothstep(.95, .1, abs(x) / (.35 + y * .6)) * smoothstep(.0, .12, y) * smoothstep(1., .35, y) * smoothstep(.25, .75, n); I = 0.; }
  else if (t == 8) { float n = ns(vQ * 3. + vS.z * 5.); al = I * smoothstep(1., .2, r + n * .4) * n; I = 0.; }
  else { float y = vQ.y * .5 + .5; f = (exp(-vQ.x * vQ.x * 9.) + .5 * exp(-vQ.x * vQ.x * 60.)) * pow(max(0., 1. - y), 1.6) * smoothstep(1., .8, abs(vQ.x)) * (.85 + .15 * sin(y * 34. - uTime * 3.)); al = min(.9, f * I * 1.3); }
  if (f * I < .002 && al < .003) discard;
  // No tone mapping here: the film curve would bleach the colours and lift every faint edge.
  gl_FragColor = vec4(t == 1 ? vec3(0.) : col, 1.);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * (t == 7 || t == 8 ? al : f * I), al);
  #ifdef USE_FOG
    #if defined(HAZE)
      gl_FragColor *= hazeKeep(vHazeRay);
    #elif defined(FOG_EXP2)
      gl_FragColor *= exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      gl_FragColor *= 1. - smoothstep(fogNear, fogFar, vFogDepth);
    #endif
  #endif
}`,
  });
  m.uniforms.uTime = G.uTime; return m;
}
