// All the people. One batch draws everybody with what they carry and their umbrellas; the vertex shader bends them from a table of bones.
// Others only write to the handles: position, heading, anim, speed (m/s, must match how fast x and z really move, or feet will slide).
// 'sit' expects a 0.45 m high seat with its middle over x, z, and y on the floor in front of it. 'fall' tips backwards; change anim to get the person up again.
import * as THREE from 'three';
import type { Crowd, Ctx, PedAnim, PedKind, PersonHandle, Quality } from '../core/types';
import { G, rng } from '../core/shared';
import { unflat } from '../world/flat';
import { part } from '../world/parts';
import { dress } from './crowd/dress';
import { KINDS, type Variant } from './crowd/kinds';
import { bones, BUSY, newMind, think, type Mind } from './crowd/pose';
import { propColours, type PropId } from './crowd/props';
import { P } from './crowd/parts';
import { BONES, type Skel } from './crowd/skel';
import { grimeTex } from './shine';
import { clothTexture, EXPR, faceTexture, NEXPR } from './crowd/tex';

const W = BONES * 3 + 1, SLOTS = 4;                          // texels per person: bones, then one for the face. Batch slots: body, phone, carried, umbrella
interface Model { v: Variant; sk: Skel; geo: number[] /* by distance: close, middling, far */ }
interface Rec { h: PersonHandle; row: number; m: Mind; model: Model; lod: number; owed: number /* seconds since the last pose, -1 = never seen */; hip: ArrayLike<number>; blink: number; props: number[] | null; paper: boolean; base: number; tall: number }

const VERT_PARS = /* glsl */`
attribute vec4 aBone; attribute vec4 aWgt; attribute vec4 aMat;
uniform highp sampler2D uPose; uniform sampler2D uPal;
flat varying vec4 vC0; flat varying vec3 vC1; flat varying vec3 vC2; flat varying vec3 vC3; flat varying vec2 vLay; varying vec3 vPat;
#ifdef FINE
flat varying float vKind; varying vec3 vBind; // 0 cloth, 1 skin, 2 hair, 3 shoes, bags and things
#endif
`;
const VERT_SKIN = /* glsl */`
#include <batching_vertex>
int pid = int( getIndirectIndex( gl_DrawID ) + 0.5 ) / ${SLOTS};
vec4 b0 = vec4( 0. ), b1 = b0, b2 = b0;
for ( int i = 0; i < 4; i ++ ) { float w = aWgt[ i ]; if ( w > 0. ) { int c = int( aBone[ i ] + 0.5 ) * 3; b0 += w * texelFetch( uPose, ivec2( c, pid ), 0 ); b1 += w * texelFetch( uPose, ivec2( c + 1, pid ), 0 ); b2 += w * texelFetch( uPose, ivec2( c + 2, pid ), 0 ); } }
`;
const VERT_POS = 'vec4 rp = vec4( position, 1. ); vec3 transformed = vec3( dot( b0, rp ), dot( b1, rp ), dot( b2, rp ) );';
const VERT_COL = /* glsl */`
{ int s = int( aMat.x + 0.5 ); bool face = aMat.w > 0.5 && aMat.w < 1.5; vec4 inf = texelFetch( uPose, ivec2( ${BONES * 3}, pid ), 0 );
  vC0 = texelFetch( uPal, ivec2( s, pid ), 0 ); vC1 = texelFetch( uPal, ivec2( face ? ${P.hair} : s + 1, pid ), 0 ).rgb; vC2 = texelFetch( uPal, ivec2( face ? ${P.white} : s + 2, pid ), 0 ).rgb; vC3 = texelFetch( uPal, ivec2( face ? ${P.lip} : s + 3, pid ), 0 ).rgb;
  vLay = vec2( face ? inf.x : aMat.y, aMat.w ); vPat = vec3( uv, aMat.z / 255. );
  #ifdef FINE
  vKind = face || s == ${P.skin} ? 1. : s == ${P.hair} ? 2. : s < ${P.shoe} || s >= ${P.inner} && s < ${P.carry} || s >= ${P.hat} && s < ${P.dark} ? 0. : 3.; vBind = position + vec3( 0., float( pid ) * .173, float( pid ) * .097 );
  #endif
}
`;
const FRAG_PARS = /* glsl */`
uniform mediump sampler2DArray uCloth; uniform mediump sampler2DArray uFace; uniform float uNight;
flat varying vec4 vC0; flat varying vec3 vC1; flat varying vec3 vC2; flat varying vec3 vC3; flat varying vec2 vLay; varying vec3 vPat;
`;
const FINE_PARS = /* glsl */`
#ifdef FINE
flat varying float vKind; varying vec3 vBind; uniform sampler2D tGrime; vec4 gr; float skinK, foldH;
#endif
`;
const FRAG_COL = /* glsl */`
bool onFace = vLay.y > 0.5 && vLay.y < 1.5; vec4 pm = onFace ? texture( uFace, vec3( vPat.xy, vLay.x ) ) : texture( uCloth, vec3( vPat.xy, vLay.x ) );
vec3 c1 = onFace ? mix( vec3( 0.014, 0.008, 0.006 ), vC1, smoothstep( 0.52, 0.54, vPat.y ) ) : vC1; // brows match the hair, eyes stay dark
diffuseColor.rgb = mix( mix( mix( vC0.rgb, c1, pm.r ), vC2, pm.g ), vC3, pm.b ) * ( 1. - ( onFace ? 0.42 : 0.5 ) * pm.a ) * ( 0.25 + 0.75 * vPat.z );
#ifdef FINE
{ vec2 q = vec2( vBind.x + vBind.z, vBind.y ); gr = texture2D( tGrime, q * 1.5 ); vec4 g2 = texture2D( tGrime, q * 5.3 + .3 ); vec3 c = diffuseColor.rgb;
  skinK = vKind > .5 && vKind < 1.5 ? ( onFace ? 1. - max( pm.r, pm.g ) : 1. ) : 0.;
  if ( vKind < .5 ) { // washed often, worn in the sun, woven: never one even colour
    float l = dot( c, vec3( .3, .55, .15 ) ); c = mix( c, vec3( l ), .10 + .10 * gr.r ) * ( .84 + .24 * gr.r + .10 * g2.r ) + vec3( .006 ); c = min( c, vec3( .72 ) ); foldH = gr.r * .016 + g2.r * .0035 - pm.a * .010;
  } else if ( vKind < 1.5 ) { c *= mix( vec3( 1. ), mix( vec3( .95, .89, .86 ), vec3( 1.12, 1.13, 1.13 ), gr.r * .6 + g2.r * .4 ), skinK ); foldH = g2.r * .0012 - pm.a * .002; }
  else if ( vKind < 2.5 ) { c *= .55 + .9 * g2.g + .3 * gr.r; foldH = -pm.a * .006 + g2.r * .004; }
  else { c *= .86 + .22 * gr.r; foldH = gr.r * .002; }
  diffuseColor.rgb = c; }
#endif
`;
const FRAG_BUMP = /* glsl */`#include <normal_fragment_maps>
#ifdef FINE
{ vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float det = dot( sx, r1 );
  vec3 g = sign( det ) * ( dFdx( foldH ) * r1 + dFdy( foldH ) * r2 ); float k = abs( det ), lg = length( g ); g *= min( 1., .8 * k / max( lg, 1e-9 ) ); if ( k > 1e-10 ) normal = normalize( k * normal - g ); }
#endif`;
const FRAG_AFTER = /* glsl */`#include <lights_fragment_end>
#ifdef FINE
{ float nv = clamp( dot( geometryNormal, geometryViewDir ), 0., 1. ), rim = pow( 1. - nv, 3. );
  if ( skinK > 0. ) { // light goes in, comes out redder where the shade begins
    #if NUM_DIR_LIGHTS > 0
      reflectedLight.directDiffuse *= mix( vec3( 1. ), mix( vec3( 1.4, 1.02, .9 ), vec3( 1. ), smoothstep( .0, .55, dot( geometryNormal, directionalLights[ 0 ].direction ) ) ), skinK );
    #endif
    reflectedLight.indirectDiffuse *= mix( vec3( 1. ), vec3( 1.12, .99, .93 ), skinK );
  } else if ( vKind < .5 ) reflectedLight.indirectDiffuse += irradiance * RECIPROCAL_PI * diffuseColor.rgb * rim * .45; // fuzz catches the light at the edge
}
#endif`;
const FRAG_ROUGH = /* glsl */`float roughnessFactor = vC0.a;
#ifdef FINE
roughnessFactor = vKind < .5 ? max( roughnessFactor, .8 ) : vKind < 1.5 ? mix( roughnessFactor, .50 + .16 * gr.r, skinK ) : vKind < 2.5 ? .62 - .22 * gr.g - .1 * pm.a : roughnessFactor;
#endif`;

export function createCrowd(q: Quality): Crowd {
  const MAX = q.maxPeds + 40, low = q.tier === 'low', STEPS = low ? [4, 13] : q.tier === 'mid' ? [6, 24] : [7.5, 30], FAR = low ? 160 : 320;
  const VEST = 8; // the captain with this seed wears the pink vest of a work order
  // ---- models
  const made = part('people', () => dress(low)), built = made.geos.map(unflat), props = made.props as Record<PropId, number[]>, models = {} as Record<PedKind, Model[]>;
  const nv = built.reduce((n, g) => n + g.getAttribute('position').count, 0), ni = built.reduce((n, g) => n + g.getIndex()!.count, 0);
  for (const kind of Object.keys(made.models) as PedKind[]) models[kind] = made.models[kind].map((m, i) => ({ ...m, v: KINDS[kind][i] }));

  // ---- tables
  const pose = new Float32Array(W * MAX * 4), poseT = new THREE.DataTexture(pose, W, MAX, THREE.RGBAFormat, THREE.FloatType), pal = new Uint8Array(P.N * MAX * 4), palT = new THREE.DataTexture(pal, P.N, MAX, THREE.RGBAFormat, THREE.UnsignedByteType);
  palT.colorSpace = THREE.SRGBColorSpace; palT.needsUpdate = true;
  const cloth = clothTexture(q.tier === 'high' ? 512 : 256, low ? 1 : 4), faces = faceTexture(low ? 128 : 256, low ? 1 : 4);
  const uni = { uPose: { value: poseT }, uPal: { value: palT }, uCloth: { value: cloth }, uFace: { value: faces }, uNight: G.uNight };

  const mat = low ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.8 });
  if (!low) mat.defines = { ...mat.defines, FINE: '' };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni, low ? {} : { tGrime: { value: grimeTex() } });
    s.vertexShader = VERT_PARS + s.vertexShader.replace('#include <batching_vertex>', VERT_SKIN + VERT_COL).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize( vec3( dot( b0.xyz, normal ), dot( b1.xyz, normal ), dot( b2.xyz, normal ) ) );').replace('#include <begin_vertex>', VERT_POS);
    s.fragmentShader = FRAG_PARS + FINE_PARS + s.fragmentShader.replace('#include <color_fragment>', FRAG_COL).replace('#include <roughnessmap_fragment>', FRAG_ROUGH).replace('#include <normal_fragment_maps>', FRAG_BUMP).replace('#include <lights_fragment_end>', FRAG_AFTER)
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef FINE\nmaterial.specularColorBlended *= vKind < .5 ? .5 : vKind < 1.5 ? mix( 1., .7, skinK ) : 1.;\n#endif')
      .replace('#include <emissivemap_fragment>', 'if ( vLay.y > 1.5 ) totalEmissiveRadiance += diffuseColor.rgb * ( 0.12 + 0.75 * uNight ) * max( pm.r, pm.g );');
  };
  mat.customProgramCacheKey = () => 'crowd' + q.tier; mat.shadowSide = THREE.DoubleSide; // clothes are open at the hems
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, uni); s.vertexShader = VERT_PARS + s.vertexShader.replace('#include <batching_vertex>', VERT_SKIN).replace('#include <begin_vertex>', VERT_POS); };
  depth.customProgramCacheKey = () => 'crowd-depth';

  const batch = new THREE.BatchedMesh(MAX * SLOTS, nv, ni, mat); batch.customDepthMaterial = depth; batch.frustumCulled = false; batch.perObjectFrustumCulled = false; batch.sortObjects = false; batch.castShadow = batch.receiveShadow = true; batch.name = 'crowd';
  for (const g of built) { batch.addGeometry(g); g.dispose(); }
  for (let i = 0; i < MAX * SLOTS; i++) { batch.addInstance(0); batch.setVisibleAt(i, false); }

  // ---- soft dark patch under the feet
  const disc = new THREE.BufferGeometry(), RINGS = 4, SEG = 14, dp: number[] = [0, 0, 0], dc: number[] = [0, 0, 0, 1], di: number[] = [];
  for (let r = 1; r <= RINGS; r++) for (let s = 0; s < SEG; s++) { const a = (s / SEG) * Math.PI * 2, k = r / RINGS; dp.push(Math.sin(a) * k, 0, Math.cos(a) * k); dc.push(0, 0, 0, (1 - k * k) ** 2); }
  for (let s = 0; s < SEG; s++) { const n = (s + 1) % SEG; di.push(0, 1 + s, 1 + n); for (let r = 0; r < RINGS - 1; r++) { const a = 1 + r * SEG; di.push(a + s, a + SEG + s, a + n, a + n, a + SEG + s, a + SEG + n); } }
  disc.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); disc.setAttribute('color', new THREE.Float32BufferAttribute(dc, 4)); disc.setIndex(di);
  const blobMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const blobs = new THREE.InstancedMesh(disc, blobMat, MAX); blobs.frustumCulled = false; blobs.count = 0; blobs.renderOrder = 1; blobs.name = 'crowd-shade';

  const mesh = new THREE.Group(); mesh.name = 'people'; mesh.add(batch, blobs);

  // ---- people
  const live = new Map<PersonHandle, Rec>(), freeRows = Array.from({ length: MAX }, (_, i) => MAX - 1 - i), col = new THREE.Color(), M = new THREE.Matrix4(), frustum = new THREE.Frustum(), ball = new THREE.Sphere(), VP = new THREE.Matrix4();
  const show = (id: number, geo: number, on: boolean) => { if (on && batch.getGeometryIdAt(id) !== geo) batch.setGeometryIdAt(id, geo); batch.setVisibleAt(id, on); };
  const hide = (row: number) => { for (let i = 0; i < SLOTS; i++) batch.setVisibleAt(row * SLOTS + i, false); };

  function spawn(kind: PedKind, seed: number): PersonHandle | null {
    const row = freeRows.pop(); if (row === undefined) return null;
    const r = rng(Math.imul(seed | 0, 7919) + kind.length * 131 + kind.charCodeAt(0)), list = models[kind], hero = kind === 'captain', dice = r(), model = list[hero ? (seed === VEST ? 1 : 0) : Math.floor(dice * list.length)], v = model.v;
    const tall = hero ? 1 : 0.95 + r() * 0.1, girth = hero ? 1 : 0.95 + r() * 0.13, carry = v.carry[Math.floor(r() * v.carry.length)], rand = new Float32Array(8).map(() => r());
    const put = (slot: number, hex: number | string, rough = 0.85) => { col.set(hex as number); const c = col.getHex(), o = (row * P.N + slot) * 4; pal[o] = c >> 16; pal[o + 1] = (c >> 8) & 255; pal[o + 2] = c & 255; pal[o + 3] = rough * 255; };
    const [cc, uc] = propColours(carry, r); for (let i = 0; i < P.N; i++) put(i, 0x808080); v.pal(put, r); cc.forEach((c, i) => put(P.carry + i, c, carry === 'drink' ? 0.25 : 0.6)); uc.forEach((c, i) => put(P.umb + i, c, 0.55)); [0x20242c, 0x86b8e8, 0xf2f6fa, 0xe8906a].forEach((c, i) => put(P.phone + i, c, 0.2));
    palT.needsUpdate = true;
    const height = v.shape.h * tall + (v.tall ?? 0) + 0.02;
    const h: PersonHandle = { kind, seed, x: 0, y: 0, z: 0, heading: 0, anim: 'idle', speed: 0, umbrella: false, scale: 1, visible: true, height };
    live.set(h, { h, row, m: newMind(model.sk, v.style, carry, rand, girth, tall, (v.shape.belly ?? 0) + (v.shape.bust ?? 0) * 0.5), model, lod: 0, owed: -1, hip: [0, 1, 0], blink: 1 + r() * 4, props: carry === 'none' ? null : props[carry], paper: carry === 'news', base: v.face * NEXPR, tall });
    return h;
  }
  function free(p: PersonHandle) { const r = live.get(p); if (!r) return; hide(r.row); live.delete(p); freeRows.push(r.row); }

  const mood = (r: Rec, a: PedAnim): number => (a === 'fall' || a === 'pushup' ? EXPR.ouch : r.blink < 0.13 ? EXPR.blink : a === 'angry' ? EXPR.angry : a === 'wave' || a === 'dance' || a === 'ride' || a === 'thumb' ? EXPR.happy : EXPR.calm);

  let tick = 0;
  function update(dt: number, ctx: Ctx) {
    const cam = ctx.camera, cp = cam.position, real = q.shadowSize > 0 && ctx.renderer.shadowMap.enabled ? 1 - G.uNight.value : 0; let n = 0; tick++;
    cam.updateMatrixWorld(); frustum.setFromProjectionMatrix(VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const shade = blobs.instanceMatrix.array as Float32Array;
    for (const r of live.values()) {
      const h = r.h, id = r.row * SLOTS, d = Math.hypot(h.x - cp.x, h.y + 1 - cp.y, h.z - cp.z) * (cam.fov / 50);
      ball.center.set(h.x, h.y + 0.9, h.z); ball.radius = 1.5 + (real > 0.05 && d < 45 ? 4.5 : 0); // somebody just off screen may still throw a shadow into it
      if (!h.visible || d > FAR || !frustum.intersectsSphere(ball)) { if (r.owed >= 0) hide(r.row); r.m.clock += dt; r.m.bt = 9; r.owed = -1; continue; }
      if ((r.blink -= dt) < 0) r.blink = 1.5 + ((r.m.clock * 7.3) % 1) * 4;
      const s = h.scale * r.tall, fresh = r.owed < 0; r.owed = fresh ? dt : r.owed + dt;
      if (fresh || r.lod < 2 || (tick + r.row) % 2) { // far away, a new pose every other frame will do
        think(r.m, r.owed, h.anim, h.speed, h.heading, h.umbrella, fresh); r.owed = 0; r.hip = bones(r.m, pose, r.row * W * 4); pose[(r.row * W + BONES * 3) * 4] = r.base + mood(r, h.anim);
      }
      const hip = r.hip;
      const S = Math.sin(h.heading) * s, C = Math.cos(h.heading) * s; M.set(C, 0, S, h.x, 0, s, 0, h.y, -S, 0, C, h.z, 0, 0, 0, 1); batch.setMatrixAt(id, M);
      const L = r.lod = d > STEPS[1] + (r.lod < 2 ? 1.5 : 0) ? 2 : d > STEPS[0] + (r.lod < 1 ? 0.7 : 0) ? 1 : 0; show(id, r.model.geo[L], true);
      const ph = h.anim === 'phone', card = h.anim === 'tap', cr = r.props !== null && h.anim !== 'fall' && h.anim !== 'dance' && !BUSY.has(h.anim) && !(ph && r.paper), um = r.m.brolly > 0.02 && h.anim !== 'fall';
      show(id + 1, props[card ? 'card' : 'phone'][L], ph || card); if (ph || card) batch.setMatrixAt(id + 1, M);
      show(id + 2, r.paper && (h.anim === 'sit' || h.anim === 'peek') ? props.paper[L] : r.props ? r.props[L] : 0, cr); if (cr) batch.setMatrixAt(id + 2, M);
      show(id + 3, props.umbrella[L], um); if (um) batch.setMatrixAt(id + 3, M);
      if (d < 70) { // the patch follows the hips and spreads when somebody is low
        const w = (0.36 + 0.3 * Math.max(0, 1 - hip[1] / r.model.sk.hipY)) * s, t = n++ * 16, x = h.x + hip[0] * C + hip[2] * S, z = h.z - hip[0] * S + hip[2] * C; shade.fill(0, t, t + 16); shade[t] = shade[t + 10] = w; shade[t + 5] = shade[t + 15] = 1; shade[t + 12] = x; shade[t + 13] = h.y + 0.012; shade[t + 14] = z;
      }
    }
    blobs.count = n; blobs.instanceMatrix.needsUpdate = true; blobMat.opacity = 0.3 + 0.32 * (1 - real); poseT.needsUpdate = true;
  }
  return {
    mesh, spawn, free, update, get count() { return live.size; },
    dispose() { batch.dispose(); mat.dispose(); depth.dispose(); disc.dispose(); blobMat.dispose(); blobs.dispose(); for (const t of [poseT, palT, cloth, faces]) t.dispose(); mesh.removeFromParent(); },
  };
}
