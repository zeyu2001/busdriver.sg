// The seven materials of the bus. Only small patches on three's standard shader, so shadows, fog and tone mapping keep working.
import * as THREE from 'three';
import { G } from '../../core/shared';

type Sh = Parameters<THREE.Material['onBeforeCompile']>[0];
const patch = (m: THREE.Material, key: string, fn: (s: Sh) => void) => { m.onBeforeCompile = fn; m.customProgramCacheKey = () => 'bus-' + key; };
const rep = (s: Sh, where: 'vertexShader' | 'fragmentShader', at: string, code: string, keep = true) => { s[where] = s[where].replace(at, (keep ? at + '\n' : '') + code); };

export const CH = { head: 0, tail: 1, brake: 2, left: 3, right: 4, reverse: 5, marker: 6, day: 7 } as const;
export interface BusMats {
  paint: THREE.MeshStandardMaterial; glass: THREE.MeshStandardMaterial; trim: THREE.MeshStandardMaterial; saloon: THREE.MeshStandardMaterial;
  decal: THREE.MeshStandardMaterial; light: THREE.MeshStandardMaterial; halo: THREE.ShaderMaterial; blind: THREE.MeshBasicMaterial;
  uL: { value: number[] }; uSaloon: { value: number }; uCab: { value: number }; uLine: { value: THREE.Color }; all: THREE.Material[];
}

export function makeMats(tex: { livery: THREE.Texture; decal: THREE.Texture; blind: THREE.Texture }, led: boolean, grid: [number, number]): BusMats {
  const uL = { value: [0, 0, 0, 0, 0, 0, 0, 0] }, uSaloon = { value: 0 }, uCab = { value: 0 }, uLine = { value: new THREE.Color(0xd9dee0) };
  // road film: a little brown towards the skirt and behind the wheels, less gloss there
  const FILM = 'float film = smoothstep(1.15, 0.25, vB.y) * (0.55 + 0.45 * sin(vB.z * 2.3 + sin(vB.z * 5.1) * 0.7)) * 0.2;\n';
  // the game's tone curve washes strong colours out; push the wrap a little past what the canvas can hold
  const VIVID = 'diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722))), diffuseColor.rgb, 1.22);\n';
  const paint = new THREE.MeshStandardMaterial({ map: tex.livery, roughness: 0.3 });
  patch(paint, 'paint', (s) => {
    s.uniforms.uWet = G.uWet;
    rep(s, 'vertexShader', '#include <common>', 'varying vec3 vB;'); rep(s, 'vertexShader', '#include <begin_vertex>', 'vB = position;');
    rep(s, 'fragmentShader', '#include <common>', 'varying vec3 vB; uniform float uWet;');
    rep(s, 'fragmentShader', '#include <map_fragment>', VIVID + FILM + 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.135, 0.105), film * (1.0 - 0.6 * uWet));');
    rep(s, 'fragmentShader', '#include <roughnessmap_fragment>', 'roughnessFactor = mix(roughnessFactor + film, 0.12, uWet * 0.7);');
  });
  // One surface that is livery, black band, silver line or clear glass depending on two rounded boxes; edges stay sharp at any distance.
  const glass = new THREE.MeshStandardMaterial({ map: tex.livery, vertexColors: true, roughness: 0.3, transparent: true });
  patch(glass, 'glass', (s) => {
    s.uniforms.uWet = G.uWet; s.uniforms.uLine = uLine; s.uniforms.uSaloon = uSaloon;
    rep(s, 'vertexShader', '#include <common>', 'attribute vec4 aO; attribute vec4 aOr; attribute vec4 aP; attribute vec4 aPr; attribute vec3 aT; varying vec4 vO, vOr, vP, vPr; varying vec3 vT;');
    rep(s, 'vertexShader', '#include <begin_vertex>', 'vO = aO; vOr = aOr; vP = aP; vPr = aPr; vT = aT;');
    rep(s, 'fragmentShader', '#include <common>', `varying vec4 vO, vOr, vP, vPr; varying vec3 vT; uniform float uWet, uSaloon; uniform vec3 uLine;
float rbox(vec2 p, vec2 b, vec4 r) { float q = p.x > 0.0 ? (p.y > 0.0 ? r.x : r.y) : (p.y > 0.0 ? r.z : r.w); vec2 d = abs(p) - b + q; return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - q; }`);
    rep(s, 'fragmentShader', '#include <color_fragment>', VIVID + `
float dO = rbox(vO.xy, vO.zw, vOr), dP = rbox(vP.xy, vP.zw, vPr);
float px = max(length(vec2(dFdx(vO.x), dFdx(vO.y))), length(vec2(dFdy(vO.x), dFdy(vO.y)))) * 0.75 + 1e-5;
float inO = smoothstep(px, -px, dO), clr = smoothstep(px, -px, dP) * inO;
float line = vT.x > 0.0 ? smoothstep(px, -px, abs(dO - vT.x * 0.5) - vT.x * 0.5) * mix(1.0, smoothstep(0.25, -0.15, vO.y), vT.y) : 0.0;
diffuseColor.rgb = mix(mix(diffuseColor.rgb, vColor.rgb, inO), uLine, line);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.018, 0.017), clr);
diffuseColor.a = mix(1.0, mix(0.64, 0.3, uSaloon), clr);`, false);
    rep(s, 'fragmentShader', '#include <roughnessmap_fragment>', 'roughnessFactor = mix(mix(roughnessFactor, vT.z, inO), 0.05, clr); roughnessFactor = mix(roughnessFactor, 0.1, uWet * 0.6 * (1.0 - inO));');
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
      rep(s, 'vertexShader', '#include <common>', 'attribute vec3 aRM; uniform float uCab; varying vec3 vRM; varying float vUp;');
      rep(s, 'vertexShader', '#include <begin_vertex>', 'vRM = aRM; vUp = normal.y; if (uCab > 0.5 && aRM.z < -0.5) transformed = vec3(0.0);');
      rep(s, 'fragmentShader', '#include <common>', 'varying vec3 vRM; varying float vUp; uniform float uSaloon;');
      rep(s, 'fragmentShader', '#include <roughnessmap_fragment>', 'roughnessFactor = vRM.x;'); rep(s, 'fragmentShader', '#include <metalnessmap_fragment>', 'metalnessFactor = vRM.y;');
      if (!saloonLit) return;
      // inside: less sky light than outdoors, own light from the ceiling strips after dark
      rep(s, 'fragmentShader', '#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * uSaloon * (0.42 + 0.3 * vUp) * vec3(0.94, 1.0, 1.0) + vColor.rgb * vRM.z * (0.15 + 2.2 * uSaloon);');
      rep(s, 'fragmentShader', '#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= 0.42; reflectedLight.indirectSpecular *= 0.35;');
    });
    return m;
  };
  const trim = solid('trim', false), saloon = solid('saloon', true);
  const decal = new THREE.MeshStandardMaterial({ map: tex.decal, roughness: 0.45, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  patch(decal, 'decal', (s) => rep(s, 'fragmentShader', '#include <map_fragment>', VIVID));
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
  return { paint, glass, trim, saloon, decal, light, halo, blind, uL, uSaloon, uCab, uLine, all: [paint, glass, trim, saloon, decal, light, halo, blind] };
}
