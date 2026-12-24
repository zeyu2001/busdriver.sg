// The two materials of the fleet: one standard material that reads every car's state from a small texture, and one flat layer for contact shade and lamp glow.
import * as THREE from 'three';
import { G } from '../../core/shared';
import type { Tier } from '../../core/types';
import { SHINE_GLSL, SHINE_LIGHT, grimeTex, shineUniforms } from '../shine';
import { GH, GW } from './atlas';
import type { Atlas } from './atlas';

/** Texels per car in the state texture, see fleet.ts for what goes where. */
export const TEXELS = 6;

const VPARS = /* glsl */`
attribute vec2 aUv; attribute vec4 aCol, aMat, aPiv;
uniform highp sampler2D uInst; uniform float uTime, uNight;
varying vec4 vBase, vSurf; varying vec3 vGlow, vObj; varying vec2 vUvA;
flat varying vec3 vCam, vPlate; flat varying vec4 vCab, vMisc;
#ifdef SHINE
flat varying vec3 shX; flat varying vec2 vRun; // left side in view space; metres driven, 1 = body paint
#endif
vec4 car(int k) { return texelFetch(uInst, ivec2(k, int(getIndirectIndex(gl_DrawID))), 0); }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void fleetMove(inout vec3 v, float isPoint) {
  vec4 st = car(1); float k = aPiv.w;
  if (k > .5) {
    vec3 o = aPiv.xyz * isPoint; v -= o;
    if (k < 2.5) v.yz = turn(mod(st.y / aPiv.y, 6.2831853)) * v.yz;
    if (k > 2.5 && k < 3.5) { v.zy = turn(.2) * v.zy; v.xy = turn(uTime * 1.1 + st.w * 6.) * v.xy; v.zy = turn(-.2) * v.zy; }
    if (k > 1.5 && (k < 2.5 || k > 3.5)) v.zx = turn(st.x) * v.zx;
    v += o;
  } else if (isPoint > .5) v.y += st.z * v.z;
}`;

const VMAIN = /* glsl */`
{
  vec4 t0 = car(0), t1 = car(1), t2 = car(2), t3 = car(3), t5 = car(5); vCab = car(4);
  float id = aMat.z, mask = aCol.a;
  vec3 own = pow(aCol.rgb, vec3(2.2));
  vBase = vec4(own * (mask > .75 ? t0.rgb : mask > .25 ? t5.rgb : vec3(1.)), id);
  vSurf = vec4(aMat.x / 255., aMat.y / 255. + (mask > .75 ? t0.a : 0.), aMat.w / 255., t1.w);
  vUvA = aUv; if (id == 24. || id == 11.) vUvA.y += t3.w;
  float n = uNight, e = 0.; vec3 c = vec3(1.);
  if (id == 1.) { e = t2.w * mix(1.1, 5., n) + .12; c = vec3(1., .96, .88); }
  else if (id == 2.) e = .6 + t2.w * 2.;
  else if (id == 3.) { e = max(t2.w * mix(.35, .5, n), t2.x * mix(2.4, 4., n)); c = vec3(1., .16, .1); }
  else if (id == 4.) { e = t2.x * 5.; c = vec3(1., .1, .06); }
  else if (id == 5.) { e = t2.y * 5.; c = vec3(1., .5, .08); }
  else if (id == 6.) { e = t2.z * 5.; c = vec3(1., .5, .08); }
  else if (id == 8.) { e = t5.a * mix(.35, 1.5, n); c = vec3(1., .97, .86); }
  else if (id == 9.) { e = t5.a * mix(1.4, 6., n) * step(.5, fract(uTime * 2.2)) * step(.35, fract(uTime * 8.8)); c = vec3(.12, .3, 1.); }
  else if (id == 10.) { e = t5.a * mix(1.4, 6., n) * step(.5, fract(uTime * 2.2 + .5)) * step(.35, fract(uTime * 8.8)); c = vec3(1., .1, .08); }
  else if (id == 11.) { e = 1.6; }
  vGlow = c * e; vPlate = t3.xyz; vMisc = vec4(t2.y, t2.z, t2.x, n);
  vObj = transformed; vCam = (cameraPosition - batchingMatrix[3].xyz) * mat3(batchingMatrix);
  #ifdef SHINE
  shX = normalize((viewMatrix * vec4(batchingMatrix[0].xyz, 0.)).xyz); vRun = vec2(mod(t1.y, 96.), step(.75, mask) * step(id, .5));
  #endif
}`;

const FPARS = /* glsl */`
uniform sampler2D uAtlas; uniform vec2 uGlyph; uniform float uWet;
varying vec4 vBase, vSurf; varying vec3 vGlow, vObj; varying vec2 vUvA;
flat varying vec3 vCam, vPlate; flat varying vec4 vCab, vMisc;
#ifdef SHINE
flat varying vec3 shX; flat varying vec2 vRun; uniform sampler2D tGrime; uniform float uNight; vec4 gr; float film;
${SHINE_GLSL}
#endif
float hash1(float n) { return fract(sin(n * 91.345) * 47453.5453); }
// Number plate: up to 8 letters, six bits each, four to a float. style: 0 white on black, 1 black on white (front) and yellow (rear).
float glyphAt(int i) { float w = i < 4 ? vPlate.x : vPlate.y; return mod(floor(w / pow(64., float(i < 4 ? i : i - 4))), 64.); }
vec4 plateInk(vec2 uv, bool two) {
  float style = mod(vPlate.z, 4.), pre = floor(vPlate.z / 4.); // pre = letters before the digits, 2 or 3
  float x, row = 0., y; int i = -1; vec2 cell;
  if (two) { row = step(.5, uv.y); y = (uv.y - .5 * row - .07) / .38; float n = row < .5 ? pre : 5.; x = (uv.x - .5) * 6. + n * .5; if (x > 0. && x < n) i = int(x) + (row < .5 ? 0 : int(pre)); cell = vec2(fract(x), y); }
  else { float n = pre + 5.9; x = (uv.x - .5) * 10. + n * .5; y = (uv.y - .13) / .74; float a = x; if (x > pre) a = x - .45; if (x > pre + 4.45) a = x - .9; if (x > 0. && x < n && !(x > pre && x < pre + .45) && !(x > pre + 4.45 && x < pre + 4.9)) i = int(a); cell = vec2(fract(a), y); }
  vec2 s = vec2(${GW}., ${GH}.) / 1024., fit = vec2(two ? 6. : 10., two ? 2.6 : 1.35) * s, gx = dFdx(uv) * fit, gy = dFdy(uv) * fit; float ink = 0.; // slopes first: they are undefined inside a branch
  if (i >= 0 && y > 0. && y < 1.) {
    float g = glyphAt(i); vec2 o = uGlyph + vec2(mod(g, 18.), floor(g / 18.)) * s;
    ink = g > 35.5 ? 0. : textureGrad(uAtlas, o + clamp(cell, .05, .95) * s, gx, gy).a;
  }
  vec3 bg = style < .5 ? vec3(.012) : vObj.z > 0. ? vec3(.82) : vec3(.8, .56, .03), fg = style < .5 ? vec3(.85) : vec3(.012);
  return vec4(mix(bg, fg, ink), 1.);
}
#ifdef FLEET_CABIN
// The inside of a car, drawn by shooting a ray through the glass at a few ellipsoids. No triangles, real depth.
float egg(vec3 ro, vec3 rd, vec3 c, vec3 r) { vec3 o = (ro - c) / r, d = rd / r; float a = dot(d, d), b = dot(o, d), q = b * b - a * (dot(o, o) - 1.); return q < 0. ? 1e3 : (-b - sqrt(q)) / a; }
vec3 cabin(vec3 ro, vec3 rd) {
  float belt = vCab.x, roof = vCab.y, sz = vCab.z, hw = vCab.w, seed = vSurf.w, best = 1e3, t; vec3 col = vec3(0.);
  vec3 seat = mix(vec3(.04), vec3(.13, .11, .09), step(.72, hash1(seed + 3.))), shirt = mix(vec3(dot(vec3(hash1(seed), .3, hash1(seed + 2.)), vec3(.33))), vec3(hash1(seed), hash1(seed + 1.), hash1(seed + 2.)), .45) * .3 + .03;
  #define EGG(C, R, K) t = egg(ro, rd, C, R); if (t > 0. && t < best) { best = t; vec3 n = normalize((ro + rd * t - (C)) / ((R) * (R))); col = (K) * (.72 + .28 * n.y); }
  EGG(vec3(-.36, roof - .25, sz - .02), vec3(.085, .12, .1), vec3(.3, .17, .1))
  EGG(vec3(-.36, roof - .21, sz - .045), vec3(.095, .11, .1), vec3(.02))
  EGG(vec3(-.36, roof - .53, sz - .025), vec3(.205, .125, .105), shirt) EGG(vec3(-.36, roof - .7, sz - .02), vec3(.18, .28, .12), shirt)
  if (hash1(seed + 7.) > .6) { EGG(vec3(.36, roof - .29, sz - .02), vec3(.09, .125, .11), vec3(.1, .06, .04)) EGG(vec3(.36, roof - .56, sz - .025), vec3(.195, .125, .105), shirt.zxy) EGG(vec3(.36, roof - .72, sz - .02), vec3(.17, .28, .12), shirt.zxy) }
  EGG(vec3(-.36, roof - .66, sz - .2), vec3(.26, .36, .1), seat) EGG(vec3(.36, roof - .66, sz - .2), vec3(.26, .36, .1), seat)
  EGG(vec3(-.36, roof - .29, sz - .22), vec3(.13, .09, .05), seat) EGG(vec3(.36, roof - .29, sz - .22), vec3(.13, .09, .05), seat)
  EGG(vec3(0., roof - .7, sz - 1.15), vec3(.75, .36, .13), seat)
  EGG(vec3(0., belt - .1, sz + .95), vec3(.8, .13, .35), vec3(.035))
  // ray leaves through another window: daylight behind
  vec3 far = vec3(rd.x > 0. ? hw : -hw, 0., rd.z > 0. ? sz + 1.35 : sz - 1.6);
  float tx = (far.x - ro.x) / (abs(rd.x) < 1e-4 ? 1e-4 : rd.x), tz = (far.z - ro.z) / (abs(rd.z) < 1e-4 ? 1e-4 : rd.z), te = min(tx, tz);
  if (best > te) { float y = ro.y + rd.y * te; vec3 p = ro + rd * te; float open = smoothstep(belt - .02, belt + .03, y) * smoothstep(roof + .02, roof - .05, y);
    if (tx < tz) open *= smoothstep(.03, .07, abs(p.z - sz + .2)); col = mix(vec3(.022), mix(vec3(.3, .31, .3), vec3(.42, .5, .58), smoothstep(-.05, .15, rd.y + .05)), open); }
  return col;
}
#endif
// Rows of seats and heads behind long bus windows, one deck or two. The big front pane shows the driver instead.
vec3 busCabin(vec3 ro, vec3 rd) {
  float n = vMisc.w; vec3 gloom = mix(mix(vec3(.018, .02, .022), vec3(.08, .085, .085), smoothstep(-.05, .3, rd.y)), mix(vec3(.045), vec3(.25, .26, .245), smoothstep(-.35, .3, rd.y)), n * step(abs(ro.z), 5.6)); // lit from inside at night
  if (abs(ro.z) > 5.6) {
    gloom *= 1. - .6 * n;
    vec3 p = ro + rd * abs((4.6 - ro.z) / (abs(rd.z) < .05 ? .05 : rd.z)); vec2 h = (p.xy - vec2(-.62, 1.98)) / vec2(.095, .13); float b = length(max(abs(p.xy - vec2(-.62, 1.4 - 1.2 * (p.x + .62) * (p.x + .62))) - vec2(.12, .27), 0.)) - .1; // round shoulders
    if (ro.z > 0. && ro.y < 2.4) { vec3 shirt = mix(vec3(.028, .036, .055), vec3(.02, .028, .05), n); gloom = mix(gloom, shirt, smoothstep(.01, -.01, b)); gloom = mix(gloom, vec3(.075, .045, .03), smoothstep(1.1, .9, dot(h, h))); gloom = mix(gloom, vec3(.012), smoothstep(1.1, .9, dot(h, h)) * smoothstep(.25, .4, h.y)); } return gloom;
  }
  float s = rd.x > 0. ? -1. : 1., t = (s * .6 - ro.x) / (abs(rd.x) < .05 ? .05 * -s : rd.x); vec3 p = ro + rd * clamp(t, 0., 6.);
  float y = p.y - vCab.x, deck = step(vCab.y * .62, y); y -= deck * vCab.y;
  float row = floor(p.z / .78), f = (fract(p.z / .78) - .5) * .78, who = hash1(row + deck * 31. + vSurf.w * 17. + s), full = step(.5, who), tall = .04 * fract(who * 7.);
  float seat = smoothstep(.03, -.03, length(max(abs(vec2(f + .1, y - .2)) - vec2(.02, .22), 0.)) - .05), head = smoothstep(1.15, .85, length(vec2(f - .03, y - .47 - tall) / vec2(.085, .12))), body = smoothstep(.03, -.03, length(max(abs(vec2(f, y - .05)) - vec2(.05, .2 + tall), 0.)) - .09);
  // far side of the bus: windows with daylight, posts between them
  float back = smoothstep(.36, .4, y) * smoothstep(1.24, 1.16, y) * smoothstep(.03, .06, abs(fract((p.z + rd.z / max(abs(rd.x), .2) * 1.2) / 1.4) - .5)); vec3 c = mix(gloom, mix(vec3(.1, .115, .125), vec3(.012, .016, .03), n), back);
  c = mix(c, vec3(.025, .035, .075), seat); c = mix(c, .02 + .11 * vec3(hash1(row + 5.), hash1(row + 9.), hash1(row + 13.)), body * full);
  return mix(c, mix(vec3(.02), vec3(.09, .055, .035), smoothstep(.04, .06, f)), head * full);
}`;

const FMAIN = /* glsl */`
float fid = floor(vBase.a + .5); vec3 vdir = normalize(vObj - vCam); 
#ifdef SHINE
gr = texture2D(tGrime, vec2(vObj.z + vObj.x, vObj.y) * .43 + vSurf.w); film = 0.;
#endif
{
  vec4 tx = texture2D(uAtlas, vUvA); diffuseColor.rgb = mix(vBase.rgb, tx.rgb, fid < 19.5 || fid > 23.5 ? tx.a : 0.);
  if (fid == 22. || fid == 23.) diffuseColor.rgb = plateInk(vUvA, fid == 23.).rgb;
  // amber bits of the lamp pictures blink with the indicators
  if (fid == 1. || fid == 3.) { float amber = smoothstep(.12, .3, tx.g - tx.b) * step(tx.g, tx.r * .8) * step(.12, tx.g); float on = vObj.x > 0. ? vMisc.x : vMisc.y; totalEmissiveRadiance += amber * on * vec3(9., 3.4, .1); if (fid == 3.) { float red = smoothstep(.02, .2, tx.r - tx.g) * (1. - amber); totalEmissiveRadiance += vGlow * (red * tx.r + .05); } else totalEmissiveRadiance += vGlow * pow(dot(tx.rgb, vec3(.333)), 1.5) * (1. - amber); }
  else if (fid == 8. || fid == 11.) totalEmissiveRadiance += vGlow * diffuseColor.rgb;
  else totalEmissiveRadiance += vGlow;
  if (fid == 20.) {
    #ifdef FLEET_CABIN
      diffuseColor.rgb = cabin(vObj, vdir) * .32 * (1. - .75 * vMisc.w);
    #else
      diffuseColor.rgb = mix(vec3(.012, .015, .018), vec3(.09, .11, .125), smoothstep(vCab.x - .1, vCab.y + .1, vObj.y - vdir.y * .5));
    #endif
  } else if (fid == 21.) { vec3 c = busCabin(vObj, vdir); diffuseColor.rgb = c * (1. - .7 * vMisc.w); totalEmissiveRadiance += c * 1.25 * vMisc.w * vec3(1., 1.03, .95); }
  else if (fid < 19.5 && fid != 1. && fid != 3.) { // road film on the lower body, heavier on some cars
  #ifdef SHINE
    float care = hash1(vSurf.w * 7.), y = vObj.y + (gr.r - .5) * .35;
    film = min(.7, smoothstep(.72, .12, y) * (.10 + .34 * care) * (.5 + gr.r) + smoothstep(.35, 1., care) * (.05 + .10 * gr.r + .22 * gr.g * smoothstep(.2, 1., vObj.y))) * (1. - .6 * uWet);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.165, .14, .11), film);
  #else
    float film = smoothstep(.75, .15, vObj.y) * (.1 + .32 * hash1(vSurf.w * 7.)) * (.75 + .25 * sin(vObj.z * 7. + sin(vObj.y * 19.) * 2.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .15, .125), film);
  #endif
  }
  diffuseColor.rgb *= vSurf.z;
}`;

export function fleetMaterial(tier: Tier, atlas: Atlas & { tex: THREE.Texture }, inst: THREE.DataTexture): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 }); m.name = 'fleet';
  if (tier !== 'low') m.defines = { ...m.defines, FLEET_CABIN: '', SHINE: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uInst: { value: inst }, uAtlas: { value: atlas.tex }, uGlyph: { value: new THREE.Vector2(...atlas.glyph0) }, uTime: G.uTime, uNight: G.uNight, uWet: G.uWet }, tier === 'low' ? {} : { tGrime: { value: grimeTex() }, ...shineUniforms() });
    s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', '#include <batching_pars_vertex>\n' + VPARS)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfleetMove(objectNormal, 0.);').replace('#include <begin_vertex>', '#include <begin_vertex>\nfleetMove(transformed, 1.);\n' + VMAIN);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FPARS).replace('#include <map_fragment>', FMAIN)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(vSurf.x, vSurf.x * .55, uWet);
#ifdef SHINE
float coat = vRun.y * step(.05, vSurf.y); roughnessFactor = mix(vRun.y > .5 ? .13 : roughnessFactor, .44, coat); roughnessFactor = min(1., roughnessFactor + film * .6 + (gr.r - .5) * .05); // metal flakes lie rough under a smooth coat
#endif`).replace('#include <metalnessmap_fragment>', 'float metalnessFactor = clamp(vSurf.y, 0., 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef SHINE
if (fid < 21.5) normal = normalize(normal + viewMatrix[1].xyz * ((gr.a - .5) * .03 + (gr.b - .5) * .003 * vRun.y) + shX * (gr.r - .5) * .01);
#endif`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
#ifdef SHINE
{ vec3 shP = vObj; float shOdo = vRun.x;
  if (coat > .5) { vec3 under = radiance; float keep = material.roughness, cr = .1 + film * .5; radiance = getIBLRadiance(geometryViewDir, geometryNormal, cr); material.roughness = cr;
    ${SHINE_LIGHT}
    float f = (.042 + .958 * pow(1. - clamp(dot(geometryNormal, geometryViewDir), 0., 1.), 5.)) * vSurf.z; reflectedLight.indirectSpecular += radiance * f; radiance = under * (1. - f); material.roughness = keep; }
  else if (material.roughness < .5) ${SHINE_LIGHT}
}
#endif`)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nif (fid == 20. || fid == 21.) material.specularColorBlended = vec3(.08);\n#ifdef SHINE\nif (vRun.y > .5) material.specularColorBlended *= 1.5;\n#endif\nmaterial.specularColorBlended *= vSurf.z; material.specularF90 *= vSurf.z;');
  };
  m.customProgramCacheKey = () => 'fleet-' + tier; return m;
}

/** Flat sheet per car: soft dark patch under it, light pool ahead, and halos on the lamps and the blinking indicator. One draw call, premultiplied so it can darken and brighten. */
export function layerGeometry(n: number): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry(), pos: number[] = [], idx: number[] = [];
  for (let k = 0; k < 8; k++) { const o = pos.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pos.push(x, y, k); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  for (const [name, size] of [['iPos', 4], ['iBox', 4], ['iLamp', 4], ['iOn', 4]] as const) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(THREE.DynamicDrawUsage));
  return g;
}
export function layerMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    name: 'fleetLayer', transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, depthWrite: false, side: THREE.DoubleSide, fog: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uNight: G.uNight, uWet: G.uWet },
    vertexShader: /* glsl */`
attribute vec4 iPos, iBox, iLamp, iOn; // xyz + heading; zf zr halfwidth pitch; head x y, tail x y; head, tail, bike + 4 * (indicator + 1), tint
uniform float uNight; varying vec2 vQ; varying vec4 vC; flat varying float vK;
#include <fog_pars_vertex>
void main() {
  float k = position.z, ind = floor(iOn.z / 4.) - 1., bike = mod(iOn.z, 4.); vec2 q = position.xy; vK = k; vQ = q; vec3 p = vec3(0.); vC = vec4(0.);
  float c = cos(iPos.w), s = sin(iPos.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); float slope = tan(iBox.w);
  if (k < .5) { p = vec3(q.x * (iBox.z + .34), .025, mix(-iBox.y - .34, iBox.x + .34, q.y * .5 + .5)); vC = vec4(iBox.z, (iBox.x + iBox.y) * .5, 1., 0.); }
  else if (k < 1.5) { float L = 15.; p = vec3(q.x * 4.6, .05, iBox.x + .1 + (q.y * .5 + .5) * L); vC = vec4(mix(vec3(1., .82, .55), vec3(.86, .93, 1.), iOn.w) * iOn.x * uNight * .075, bike); }
  p.y += p.z * slope; vec3 w = R * p + iPos.xyz;
  if (k > 1.5) {
    bool amber = k > 5.5, head = k < 3.5 || k == 6.; float sd = amber ? -ind : mod(k, 2.) < .5 ? 1. : -1.; bool lone = bike > .5; vec3 l = head ? vec3(sd * iLamp.x, iLamp.y, iBox.x) : vec3(sd * iLamp.z, iLamp.w, -iBox.y); if (amber) l.x += sd * .12; l.y += l.z * slope;
    vec3 o = R * l + iPos.xyz, v = cameraPosition - o; float d = length(v); v /= d; float f = dot(v, R * vec3(0., 0., head ? 1. : -1.));
    float a = (amber ? abs(ind) * .8 : head ? iOn.x * .9 : iOn.y * .55) * smoothstep(.02, .5, f) * ((amber ? .35 : .12) + (amber ? .65 : .88) * uNight) * (lone && !amber && sd < 0. ? 0. : 1.);
    vec3 r = normalize(cross(vec3(0., 1., 0.), v)), u = cross(v, r); float z = (head && !amber ? .34 : .24) * (1. + d * .018) * step(.001, a);
    w = o + v * min(.35, d * .3) + (r * q.x + u * q.y) * z; vC = vec4((amber ? vec3(1., .42, .04) : head ? mix(vec3(1., .85, .6), vec3(.85, .93, 1.), iOn.w) : vec3(1., .09, .05)) * a, 0.);
  }
  vec4 mvPosition = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: /* glsl */`
uniform float uWet; varying vec2 vQ; varying vec4 vC; flat varying float vK;
#include <fog_pars_fragment>
void main() {
  vec4 o = vec4(0.);
  if (vK < .5) { vec2 h = vC.xy, p = abs(vQ) * (h + .34) - h + .3; float d = length(max(p, 0.)); o.a = .62 * smoothstep(.62, 0., d); }
  else if (vK < 1.5) {
    float z = clamp(vQ.y * .5 + .5, 0., 1.), x = vQ.x * 4.6, spread = .45 + z * 2.6, s = vC.a > .5 ? 0. : .6;
    float b = exp(-pow((x - s) / spread, 2.) * 1.6) + (s > 0. ? exp(-pow((x + s) / spread, 2.) * 1.6) : 0.);
    o.rgb = vC.rgb * b * smoothstep(0., .1, z) * pow(1. - z, 2.2) * (1. - .45 * uWet) * smoothstep(1., .7, abs(vQ.x));
  } else { float r = length(vQ), g = max(0., 1. - r); o.rgb = vC.rgb * (g * g * g * 1.1 + smoothstep(.22, 0., r) * .8); }
  if (dot(o, vec4(1.)) < .0006) discard;
  #ifdef USE_FOG
    #ifdef HAZE
      o *= hazeKeep(vHazeRay);
    #endif
  #endif
  gl_FragColor = o;
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 200. * step(.0001, o.r); // hides the steps in dark gradients
}`,
  });
}
