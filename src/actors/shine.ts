// What makes paint and glass of vehicles look real: the street they mirror and the dirt they carry. Two small pictures, drawn once and shared.
import * as THREE from 'three';
import { rng } from '../core/shared';

const LEN = 96, TALL = 24; // metres of street in the strip
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Soft noise 0..1 that repeats after nx, ny cells. */
function noise(nx: number, ny: number, seed: number): (u: number, v: number) => number {
  const r = rng(seed), g = Float32Array.from({ length: nx * ny }, r);
  return (u, v) => { u = (u - Math.floor(u)) * nx; v = (v - Math.floor(v)) * ny; const x = Math.floor(u), y = Math.floor(v), x1 = (x + 1) % nx, y1 = (y + 1) % ny; let a = u - x, b = v - y; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return (g[y * nx + x] * (1 - a) + g[y * nx + x1] * a) * (1 - b) + (g[y1 * nx + x] * (1 - a) + g[y1 * nx + x1] * a) * b; };
}
function bake(w: number, h: number, linearWrapV: boolean, f: (u: number, v: number, o: number[]) => void): THREE.DataTexture {
  const d = new Uint8Array(w * h * 4), o = [0, 0, 0, 0];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { f((x + 0.5) / w, (y + 0.5) / h, o); for (let k = 0; k < 4; k++) d[i + k] = Math.min(255, Math.max(0, o[k] * 255 + 0.5)); }
  const t = new THREE.DataTexture(d, w, h); t.wrapS = THREE.RepeatWrapping; t.wrapT = linearWrapV ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

let strip: THREE.DataTexture | null = null, grime: THREE.DataTexture | null = null;
/** One side of a street, 96 m long and 24 m high: r how light (root), g 0 leaves .. 1 wall, b lamps at night, a = 0 where the sky begins. */
export function streetStrip(): THREE.DataTexture {
  if (strip) return strip;
  const r = rng(77), A = noise(24, 6, 5), B = noise(96, 24, 6), C = noise(320, 80, 7), houses: { a: number; b: number; h: number; c: number; w: number; f: number }[] = [], trees: { x: number; r: number; y: number }[] = [];
  for (let x = 0; x < LEN;) { const w = Math.min(LEN - x, 9 + r() * 15), gap = r() < 0.35 ? 3 + r() * 5 : 0; houses.push({ a: x, b: x + w - gap, h: 7 + 15 * r() ** 1.6, c: 0.5 + r() * 0.36, w: 1.3 + r() * 2.2, f: 3.1 + r() * 0.7 }); x += w; }
  for (let x = 2; x < LEN - 5; x += 7.5 + r() * 7) if (r() > 0.12) trees.push({ x, r: 3.4 + r() * 2.4, y: 6.6 + r() * 1.8 });
  return (strip = bake(512, 128, false, (u, v, o) => {
    const x = u * LEN, y = v * TALL, n = A(u, v) * 0.5 + B(u, v) * 0.3 + C(u, v) * 0.2; let l = 0, g = 1, lamp = 0, a = 0;
    const h = houses.find((q) => x >= q.a && x < q.b);
    if (h && y < h.h) {
      const fx = (x - h.a) / h.w, fy = y / h.f, inW = Math.abs(fx - Math.floor(fx) - 0.5) < 0.33 && Math.abs(fy - Math.floor(fy) - 0.52) < 0.27, id = Math.sin(Math.floor(fx) * 12.9 + Math.floor(fy) * 78.2 + h.a) * 43758.5, on = id - Math.floor(id);
      a = 1; l = h.c * (0.9 + 0.2 * n) * (0.86 + 0.14 * smooth(0, 9, y)); if (inW) { l = 0.26 + 0.14 * on; lamp = on > 0.55 ? 0.35 + on * 0.4 : 0; }
      if (y < 3.3) { l = y > 2.75 ? 0.62 : 0.2 + 0.3 * C(u * 0.5, 0.3); lamp = y > 2.75 ? 0.9 : 0.55; }
    } else if (y < 2.2 + n * 2) { a = 1; l = 0.3; g = 0.2; }
    let crown = -9; for (const t of trees) for (const k of [0, LEN, -LEN]) { const dx = (x - t.x - k) / t.r, dy = (y - t.y) / (t.r * 0.72); crown = Math.max(crown, 1 - Math.sqrt(dx * dx + dy * dy)); if (Math.abs(x - t.x - k) < 0.24 && y < t.y) { a = 1; l = 0.24; g = 0.7; lamp = 0; } }
    if (crown + (n - 0.5) * 1.1 > 0.12) { a = 1; g = 0; l = 0.2 + 0.2 * C(u, v) + 0.13 * smooth(4, 10, y); lamp = 0; }
    if (y < 0.95 && B(u, 0.4) > 0.42) { a = 1; g = 0; l = 0.27 + 0.1 * C(u, v); lamp = 0; } if (y < 0.2) { a = 1; g = 1; l = 0.6; lamp = 0; }
    if (y > TALL - 0.6) a = 0;
    o[0] = a ? l : 0.3; o[1] = g; o[2] = lamp; o[3] = a;
  }));
}
/** Dirt, repeats: r blotches, g streaks that run down (long in v), b fine specks, a soft waves for panels that are not quite flat. */
export function grimeTex(): THREE.DataTexture {
  if (grime) return grime;
  const a = noise(5, 5, 11), b = noise(13, 13, 12), c = noise(37, 37, 13), s1 = noise(48, 2, 14), s2 = noise(110, 3, 15), s3 = noise(9, 2, 16), d = noise(128, 128, 17), w = noise(3, 4, 18), w2 = noise(7, 9, 19);
  return (grime = bake(256, 256, true, (u, v, o) => {
    o[0] = a(u, v) * 0.45 + b(u, v) * 0.33 + c(u, v) * 0.22; o[1] = smooth(0.45, 1, s1(u, v) * 0.6 + s2(u, v) * 0.4) * smooth(0.2, 0.75, s3(u, v)); o[2] = d(u, v); o[3] = w(u, v) * 0.65 + w2(u, v) * 0.35;
  }));
}

/** streetSee(P, R, S, odo, spread, amb, sun, night): the street met by the mirrored look R from P, both in the vehicle's own upright frame (x to its left, z ahead, y from the road, metres).
 *  S = direction of the sun there, odo = metres driven (so the picture slides along as it drives), spread = how wide the look fans out per metre. rgb = light, a = 0 where the sky shows. */
export const SHINE_GLSL = /* glsl */`
uniform sampler2D tStrip;
vec4 streetSee(vec3 P, vec3 R, vec3 S, float odo, float spread, vec3 amb, vec3 sun, float night){
  float sd=R.x>0.?1.:-1., ax=max(abs(R.x),.02), t=max((sd>0.?9.5:17.)-P.x*sd,.4)/ax, h=P.y+R.y*t, e=.06+spread*t;
  vec4 s=textureLod(tStrip, vec2((P.z+R.z*t+odo)*sd/${LEN}.+(sd>0.?0.:.37), max(h,.12)/${TALL}.), min(log2(1.+spread*t*5.3/sqrt(ax)),5.));
  vec3 lit=amb*1.7+sun*(max(0.,-S.x*sd)*.8+.18), c=s.r*s.r*mix(vec3(.60,.95,.34),vec3(1.06,1.,.92),s.g)*lit+s.b*night*vec3(1.,.70,.38)*.9;
  float tg=P.y/max(-R.y,.002), out1=length(R.xz)*tg, road=smoothstep(e,-e,h);
  vec3 rc=vec3(.105,.10,.095)*(amb*1.25+sun*max(S.y,0.)*smoothstep(.3,2.8,out1))*(1.-.7*smoothstep(1.1,.0,out1));
  return mix(vec4(c,s.a*exp(-t*.008)), vec4(rc,exp(-min(tg,900.)*.012)), road);
}`;
/** Put after three's own lights. Needs in scope: vec3 shP (point in the vehicle's frame), vec3 shX (its left, in view space), float shOdo, float uNight. */
export const SHINE_LIGHT = /* glsl */`
{
  vec3 shY=viewMatrix[1].xyz, shZ=normalize(cross(shX,shY)), shR=reflect(-geometryViewDir,geometryNormal), shS=vec3(0.,1.,0.), shC=vec3(0.);
  #if NUM_DIR_LIGHTS > 0
    shS=directionalLights[0].direction; shC=directionalLights[0].color*RECIPROCAL_PI; shS=vec3(dot(shS,shX),dot(shS,shY),dot(shS,shZ));
  #endif
  vec4 shK=streetSee(shP,vec3(dot(shR,shX),dot(shR,shY),dot(shR,shZ)),shS,shOdo,length(fwidth(shR))*.7+material.roughness*material.roughness*1.4+.004,irradiance*RECIPROCAL_PI,shC,uNight);
  radiance=mix(radiance,shK.rgb,shK.a);
}`;
/** The uniform the street needs. */
export const shineUniforms = () => ({ tStrip: { value: streetStrip() } });
