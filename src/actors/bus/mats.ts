// The seven materials of the bus. Only small patches on three's standard shader, so shadows, fog and tone mapping keep working.
import * as THREE from 'three';
import { G } from '../../core/shared';
import { SHINE_GLSL, SHINE_LIGHT, grimeTex, shineUniforms } from '../shine';

type Sh = Parameters<THREE.Material['onBeforeCompile']>[0];
const patch = (m: THREE.Material, key: string, fn: (s: Sh) => void) => { m.onBeforeCompile = fn; m.customProgramCacheKey = () => 'bus-' + key; };
const rep = (s: Sh, where: 'vertexShader' | 'fragmentShader', at: string, code: string, keep = true) => { s[where] = s[where].replace(at, (keep ? at + '\n' : '') + code); };

export const CH = { head: 0, tail: 1, brake: 2, left: 3, right: 4, reverse: 5, marker: 6, day: 7 } as const;
export interface BusMats {
  paint: THREE.MeshStandardMaterial; glass: THREE.MeshStandardMaterial; trim: THREE.MeshStandardMaterial; saloon: THREE.MeshStandardMaterial;
  decal: THREE.MeshStandardMaterial; light: THREE.MeshStandardMaterial; halo: THREE.ShaderMaterial; blind: THREE.MeshBasicMaterial;
  /** metres driven: the street slides along the side */ uOdo: { value: number };
  uL: { value: number[] }; uSaloon: { value: number }; uCab: { value: number }; uLine: { value: THREE.Color }; all: THREE.Material[];
}

export function makeMats(tex: { livery: THREE.Texture; decal: THREE.Texture; blind: THREE.Texture }, led: boolean, grid: [number, number], shine: boolean, body: { axles: number[]; H: number }): BusMats {
  const uL = { value: [0, 0, 0, 0, 0, 0, 0, 0] }, uSaloon = { value: 0 }, uCab = { value: 0 }, uLine = { value: new THREE.Color(0xd9dee0) };
  const uOdo = { value: 0 }, dirt = { uWet: G.uWet, uNight: G.uNight, uOdo, tGrime: { value: grimeTex() }, uAx: { value: new THREE.Vector3(...[0, 1, 2].map((i) => body.axles[i] ?? 99)) }, uTop: { value: body.H } }, key = shine ? '-s' : '';
  // where a point sits on the bus, and which way is left, for dirt and for the mirrored street
  const PLACE_V = `varying vec3 vB, vBn; ${shine ? 'flat varying vec3 shX;' : ''}`, PLACE = `vB = position; vBn = normal;
#ifdef USE_INSTANCING
vB = (instanceMatrix * vec4(position, 1.0)).xyz; vBn = mat3(instanceMatrix) * normal;
#endif
${shine ? 'shX = normalize((modelViewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);' : ''}`;
  const PLACE_F = `varying vec3 vB, vBn; uniform float uWet, uNight, uOdo, uTop; uniform vec3 uAx; uniform sampler2D tGrime;${shine ? 'flat varying vec3 shX;' + SHINE_GLSL : ''}
vec4 gr; float dUp, dFilm, dStreak;
/** Road film low down, behind the wheels and on the tail; streaks under the gutter; soot and leaf muck on the roof. */
void busDirt(){
  vec3 n = normalize(vBn); dUp = smoothstep(0.45, 0.85, n.y); float tail = smoothstep(0.5, 0.9, -n.z), flank = smoothstep(0.6, 0.9, abs(n.x));
  gr = texture2D(tGrime, vec2(vB.z + vB.x, vB.y - abs(vB.x) * dUp) * 0.37);
  vec3 dz = uAx - vB.z; float sp = 0.0; for (int i = 0; i < 3; i++) sp = max(sp, smoothstep(0.1, 0.55, dz[i]) * smoothstep(2.3, 0.4, dz[i]));
  float y = vB.y + (gr.r - 0.5) * 0.5;
  dFilm = smoothstep(1.15, 0.2, y) * (0.10 + 0.34 * gr.r) + sp * flank * smoothstep(1.35, 0.35, y) * 0.34 + tail * (0.08 + 0.36 * smoothstep(2.3, 0.35, y)) * (0.45 + 1.1 * gr.r);
  dFilm = min(dFilm, 0.6) * (1.0 - dUp) * (1.0 - 0.65 * uWet);
  dStreak = gr.g * (1.0 - dUp) * (0.16 + 0.42 * smoothstep(uTop - 1.2, uTop - 0.1, vB.y)) * (0.6 + 0.8 * tail);
}`;
  // the game's tone curve washes strong colours out; push the wrap a little past what the canvas can hold
  const VIVID = 'diffuseColor.rgb = max(mix(vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), diffuseColor.rgb, 1.22), vec3(0.004));\n';
  const SOIL = `busDirt(); { float mk = dUp * (0.16 + 0.5 * smoothstep(0.38, 0.75, gr.r) + 0.18 * gr.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))) * 1.1, 0.16 * dUp);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.095, 0.09, 0.07), mk * 0.62); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.165, 0.137, 0.105), dFilm); diffuseColor.rgb *= 1.0 - 0.75 * dStreak; }\n`;
  // sheet metal is never quite flat: every panel leans a little and swells between its ribs; orange peel close by
  const WAVY = `{ vec3 pz = normalize(cross(shX, viewMatrix[1].xyz)); float k = floor(vB.z / 1.18 + 0.35); vec2 tl = (fract(sin(vec2(k * 12.9 + 1.0, k * 78.2 + 3.0)) * 43758.5) - 0.5) * 0.012;
vec4 g2 = texture2D(tGrime, vec2(vB.z + vB.x, vB.y) * 0.21 + 0.4); tl += vec2(gr.a - 0.5, g2.a - 0.5) * vec2(0.034, 0.028) + (gr.b - 0.5) * vec2(0.004, -0.004); normal = normalize(normal + viewMatrix[1].xyz * tl.x + (pz * abs(dot(normal, shX)) + shX * abs(dot(normal, pz))) * tl.y); }`;
  const mirror = (s: Sh, p = 'vB') => { if (shine) { Object.assign(s.uniforms, shineUniforms()); rep(s, 'fragmentShader', '#include <lights_fragment_maps>', '{ vec3 shP = ' + p + '; float shOdo = uOdo;\n' + SHINE_LIGHT + '}'); } };
  const paint = new THREE.MeshStandardMaterial({ map: tex.livery, roughness: 0.15 });
  patch(paint, 'paint' + key, (s) => {
    Object.assign(s.uniforms, dirt);
    rep(s, 'vertexShader', '#include <common>', PLACE_V); rep(s, 'vertexShader', '#include <begin_vertex>', PLACE);
    rep(s, 'fragmentShader', '#include <common>', PLACE_F);
    rep(s, 'fragmentShader', '#include <map_fragment>', VIVID + SOIL + 'diffuseColor.rgb *= mix(0.1, 1.0, smoothstep(0.284, 0.302, vB.y));\n'); // the folded hem under the bumper
    rep(s, 'fragmentShader', '#include <roughnessmap_fragment>', 'roughnessFactor = mix(roughnessFactor + dFilm * 0.7 + dStreak * 0.5 + dUp * (0.12 + 0.35 * gr.r) + (gr.r - 0.5) * 0.08, 0.1, uWet * 0.7);');
    rep(s, 'fragmentShader', '#include <lights_physical_fragment>', 'material.specularColorBlended *= 1.4;');
    if (shine) rep(s, 'fragmentShader', '#include <normal_fragment_maps>', WAVY); mirror(s);
  });
  // One surface that is livery, black band, silver line or clear glass depending on two rounded boxes; edges stay sharp at any distance.
  const glass = new THREE.MeshStandardMaterial({ map: tex.livery, vertexColors: true, roughness: 0.15, transparent: true });
  patch(glass, 'glass' + key, (s) => {
    Object.assign(s.uniforms, dirt); s.uniforms.uLine = uLine; s.uniforms.uSaloon = uSaloon;
    rep(s, 'vertexShader', '#include <common>', 'attribute vec4 aO; attribute vec4 aOr; attribute vec4 aP; attribute vec4 aPr; attribute vec3 aT; varying vec4 vO, vOr, vP, vPr; varying vec3 vT;' + PLACE_V);
    rep(s, 'vertexShader', '#include <begin_vertex>', 'vO = aO; vOr = aOr; vP = aP; vPr = aPr; vT = aT;' + PLACE);
    rep(s, 'fragmentShader', '#include <common>', `varying vec4 vO, vOr, vP, vPr; ${PLACE_F}
varying vec3 vT; uniform float uSaloon; uniform vec3 uLine;
float rbox(vec2 p, vec2 b, vec4 r) { float q = p.x > 0.0 ? (p.y > 0.0 ? r.x : r.y) : (p.y > 0.0 ? r.z : r.w); vec2 d = abs(p) - b + q; return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - q; }`);
    rep(s, 'fragmentShader', '#include <color_fragment>', VIVID + SOIL + `
float dO = rbox(vO.xy, vO.zw, vOr), dP = rbox(vP.xy, vP.zw, vPr);
float px = max(length(vec2(dFdx(vO.x), dFdx(vO.y))), length(vec2(dFdy(vO.x), dFdy(vO.y)))) * 0.75 + 1e-5;
float inO = smoothstep(px, -px, dO), clr = smoothstep(px, -px, dP) * inO;
float line = vT.x > 0.0 ? smoothstep(px, -px, abs(dO - vT.x * 0.5) - vT.x * 0.5) * mix(1.0, smoothstep(0.25, -0.15, vO.y), vT.y) : 0.0;
diffuseColor.rgb = mix(mix(diffuseColor.rgb, vColor.rgb, inO), uLine, line);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.018, 0.017), clr);
float dust = inO * (0.02 + 0.05 * gr.r + 0.22 * dStreak + 0.16 * smoothstep(-0.12, 0.0, dP) * gr.r + 0.4 * dFilm) * (1.0 - 0.7 * uWet); // film the washer leaves along the rubber
diffuseColor.a = mix(1.0, mix(mix(0.72, 0.32, uSaloon), 1.0, dust), clr); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.19, 0.17, 0.14), dust);`, false);
    rep(s, 'fragmentShader', '#include <roughnessmap_fragment>', 'roughnessFactor = mix(mix(roughnessFactor + dFilm * 0.7 + dStreak * 0.5, vT.z, inO), 0.05 + dust * 0.25, clr); roughnessFactor = mix(roughnessFactor, 0.1, uWet * 0.6 * (1.0 - inO));');
    rep(s, 'fragmentShader', '#include <lights_physical_fragment>', 'material.specularColorBlended = mix(material.specularColorBlended * 1.4, vec3(0.09), clr);'); // two faces of a pane send light back
    if (shine) rep(s, 'fragmentShader', '#include <normal_fragment_maps>', WAVY.replace('0.012;', '0.012 * (0.4 + 0.6 * step(clr, 0.5));')); mirror(s);
    // reflections must not fade with the glass, so fold them into the coverage
    rep(s, 'fragmentShader', '#include <opaque_fragment>', `
totalSpecular *= mix(1.0, 0.6, inO); // the black band reads black, not sky blue
float cov = clamp(diffuseColor.a + max(totalSpecular.r, max(totalSpecular.g, totalSpecular.b)) * (1.0 - diffuseColor.a), 0.0, 1.0);
gl_FragColor = vec4((totalDiffuse * diffuseColor.a + totalSpecular) / cov, cov);`, false);
  });
  const solid = (key: string, saloonLit: boolean) => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
    patch(m, key, (s) => {
      s.uniforms.uSaloon = uSaloon; s.uniforms.uCab = uCab;
      if (!saloonLit && shine) s.uniforms.tGrime = dirt.tGrime;
      rep(s, 'vertexShader', '#include <common>', 'attribute vec3 aRM; uniform float uCab; varying vec3 vRM; varying float vUp; varying vec3 vB;');
      rep(s, 'vertexShader', '#include <begin_vertex>', 'vRM = aRM; vUp = normal.y; vB = position; if (uCab > 0.5 && aRM.z < -0.5) transformed = vec3(0.0);');
      rep(s, 'fragmentShader', '#include <common>', 'varying vec3 vRM; varying float vUp; uniform float uSaloon;');
      rep(s, 'fragmentShader', '#include <roughnessmap_fragment>', 'roughnessFactor = vRM.x;'); rep(s, 'fragmentShader', '#include <metalnessmap_fragment>', 'metalnessFactor = vRM.y;');
      if (!saloonLit && !shine) return;
      if (!saloonLit) { // rubber, wheels, bumpers: road dust, brake dust on the steel, rings on the tyre wall
        rep(s, 'fragmentShader', '#include <common>', 'uniform sampler2D tGrime; varying vec3 vB;');
        rep(s, 'fragmentShader', '#include <color_fragment>', `{ float steel = step(0.3, vRM.y), d;
#ifdef USE_INSTANCING
vec4 gr = texture2D(tGrime, vB.yz * 1.3); float r = length(vB.yz), px = fwidth(r); d = 0.10 + 0.42 * gr.r * gr.r + 0.25 * gr.g; d = mix(d * smoothstep(0.52, 0.40, r) + 0.10, 0.12 + 0.75 * gr.r * smoothstep(0.10, 0.24, r), steel);
diffuseColor.rgb *= 1.0 + (1.0 - steel) * 0.5 * sin(r * 420.0) * smoothstep(0.012, 0.003, px);
#else
vec4 gr = texture2D(tGrime, vec2(vB.z + vB.x, vB.y) * 0.8); d = (0.05 + 0.5 * smoothstep(1.0, 0.2, vB.y)) * (0.3 + gr.r) * 0.6;
#endif
diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.105, 0.09, 0.072), diffuseColor.rgb * vec3(0.42, 0.36, 0.30), steel), d); dirtR = d; }`);
        s.fragmentShader = s.fragmentShader.replace('void main() {', 'float dirtR = 0.0;\nvoid main() {').replace('roughnessFactor = vRM.x;', 'roughnessFactor = min(1.0, vRM.x + dirtR * 0.45);');
        return;
      }
      // inside: less sky light than outdoors, own light from the ceiling strips after dark
      rep(s, 'fragmentShader', '#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * uSaloon * (0.42 + 0.3 * vUp) * vec3(0.94, 1.0, 1.0) + vColor.rgb * vRM.z * (0.15 + 2.2 * uSaloon);');
      rep(s, 'fragmentShader', '#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= 0.42; reflectedLight.indirectSpecular *= 0.35;');
    });
    return m;
  };
  const trim = solid('trim', false), saloon = solid('saloon', true);
  const decal = new THREE.MeshStandardMaterial({ map: tex.decal, roughness: 0.45, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  patch(decal, 'decal', (s) => {
    rep(s, 'fragmentShader', '#include <map_fragment>', 'float ink = step(0.0008, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));\n' + VIVID);
    rep(s, 'fragmentShader', '#include <lights_physical_fragment>', 'material.specularColorBlended *= ink; material.specularF90 *= ink;'); // the shade under the bus is no surface: a low sun must not shine on it
  });
  const light = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, toneMapped: false });
  patch(light, 'light', (s) => {
    s.uniforms.uL = uL;
    rep(s, 'vertexShader', '#include <common>', 'attribute float aCh; uniform float uL[8]; varying float vL;'); rep(s, 'vertexShader', '#include <begin_vertex>', 'vL = uL[int(aCh + 0.5)];');
    rep(s, 'fragmentShader', '#include <common>', 'varying float vL;');
    rep(s, 'fragmentShader', '#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vL * 1.5; diffuseColor.rgb *= 0.3;');
  });
  // soft glow around a lit lamp: a quad that turns to the camera and fades when the lamp faces away
  const halo = new THREE.ShaderMaterial({
    uniforms: { uL, uNight: G.uNight, uRain: G.uRain }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aC; attribute vec4 aH; attribute vec2 aQ; uniform float uL[8]; uniform float uNight; varying vec2 vQ; varying vec3 vC;
void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); float f = clamp(dot(n, normalize(-p.xyz)), 0.0, 1.0);
float l = uL[int(aH.x + 0.5)]; vC = aC * l * f * f * mix(0.12, 1.0, uNight); vQ = aQ; p.xyz += normalize(-p.xyz) * 0.12; p.xy += aQ * aH.y * (0.7 + 0.3 * l); gl_Position = l * f > 0.01 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: `uniform float uRain; varying vec2 vQ; varying vec3 vC; void main() {
  float r = length(vQ), g = max(0.0, 1.0 - r); g = g * g * (0.22 + 0.9 * g * g * g) * (1.0 + 0.5 * uRain); gl_FragColor = vec4(vC * g, 1.0);
#include <colorspace_fragment>
}`,
  });
  const blind = new THREE.MeshBasicMaterial({ map: tex.blind, toneMapped: !led });
  patch(blind, led ? 'led' : 'roller', (s) => {
    s.uniforms.uNight = G.uNight; s.uniforms.uGrid = { value: new THREE.Vector2(...grid) };
    rep(s, 'fragmentShader', '#include <common>', 'uniform float uNight; uniform vec2 uGrid;');
    rep(s, 'fragmentShader', '#include <map_fragment>', led
      // round amber dots up close, plain average once a dot is smaller than a pixel
      ? 'vec2 g = vMapUv * uGrid; float w = max(fwidth(g.x), fwidth(g.y)); float on = texture2D(map, vMapUv).r; float dots = mix(smoothstep(0.52, 0.3, length(fract(g) - 0.5)) * 1.25, 0.72, smoothstep(0.25, 0.7, w)); diffuseColor.rgb = vec3(1.0, 0.33, 0.015) * on * dots + vec3(0.004);'
      : 'diffuseColor.rgb = texture2D(map, vMapUv).rgb * mix(0.75, 1.15, uNight);', false);
  });
  return { paint, glass, trim, saloon, decal, light, halo, blind, uL, uOdo, uSaloon, uCab, uLine, all: [paint, glass, trim, saloon, decal, light, halo, blind] };
}
