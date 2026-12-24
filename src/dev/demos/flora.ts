// Trees. ?d=flora an avenue; &row=1 one of each kind with a 1.7 m post; &field=1 3000 trees for timing; &tex=1 the leaf pictures (&painted=1 the painted ones, for when the files cannot be loaded); &still=1 freezes the level choice.
import * as THREE from 'three';
import type { Stage } from '../gallery';
import type { Ctx } from '../../core/types';
import { G, rng } from '../../core/shared';
import { FLORA, createFlora, type FloraKind } from '../../world/flora';
import { partsDone, startParts } from '../../world/parts';

export async function demo(s: Stage) {
  if (!s.params.has('painted')) { startParts(Promise.resolve(s.quality.tier), 'single'); await partsDone('leaves', 'bark', 'trees', 'bigtrees'); }
  const t0 = performance.now(), P = s.params, kinds = Object.keys(FLORA) as FloraKind[], flora = createFlora(s.quality), r = rng(4); console.info('flora made in', Math.round(performance.now() - t0), 'ms');
  s.scene.add(flora.group); (window as unknown as Record<string, unknown>).flora = flora;
  const rain = +(P.get('rain') ?? 0); G.uWind.value = +(P.get('wind') ?? 0.35 + rain); s.sun.intensity *= 1 - 0.75 * rain;
  const flat = (w: number, d: number, x: number, z: number, y: number, c: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), new THREE.MeshStandardMaterial({ color: c, roughness: 0.92 - rain * 0.5 })); m.position.set(x, y - 0.05, z); m.receiveShadow = true; s.scene.add(m); };
  if (P.has('row')) {
    let x = 0; const at: number[] = []; kinds.forEach((k) => { const w = Math.max(3, FLORA[k].crown); x += w / 2; at.push(x); x += w / 2 + 2; });
    flat(x + 40, 60, x / 2 - 1, 0, 0.02, 0x5d7a3a);
    kinds.forEach((k, i) => { const y = k === 'bougainvillea' ? 1.3 : 0; if (y) flat(1.4, 0.4, at[i], 0, y, 0xb8b2a6); flora.setChunk(k, k, k === 'hedge' ? new Float32Array([-1, 0, 1].flatMap((o) => [at[i] + o, 0, 0, 1, 0])) : new Float32Array([at[i], y, 0, 1, 0])); const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.7), new THREE.MeshStandardMaterial({ color: 0xd04a3a })); post.position.set(at[i] - Math.min(1.8, FLORA[k].crown * 0.3 + 0.7), 0.85, 0); post.castShadow = true; s.scene.add(post); });
    (window as unknown as Record<string, unknown>).at = Object.fromEntries(kinds.map((k, i) => [k, at[i]])); s.look([x / 2, 9, 95], [x / 2, 8, 0], 60);
  } else if (P.has('field')) {
    s.floor.scale.setScalar(8); const chunks = new Map<string, number[]>();
    for (let i = 0; i < 3000; i++) { const nearBy = i < 400, a = r() * 6.283, q = nearBy ? Math.sqrt(r()) * 200 : Math.sqrt(0.024 + r() * 0.976) * 1300, k = kinds[Math.floor(r() * r() * kinds.length)], x = Math.sin(a) * q, z = Math.cos(a) * q, key = `${Math.round(x / 200)},${Math.round(z / 200)},${k}`; let c = chunks.get(key); if (!c) chunks.set(key, (c = [])); c.push(x, 0, z, 0.85 + r() * 0.3, r() * 6.28); }
    chunks.forEach((c, k) => flora.setChunk(k, k.split(',')[2] as FloraKind, new Float32Array(c))); s.look([0, 3, 0], [0, 6, -60], 60);
  } else {
    flat(14, 400, 0, 0, 0.02, 0x3f4144); for (const x of [-11, 11]) flat(8, 400, x, 0, 0.14, 0x9a958a); for (const x of [-9.6, 9.6]) flat(2.4, 400, x, 0, 0.17, 0x56733a);
    for (const x of [-3.5, 0, 3.5]) for (let z = -190; z < 190; z += 6) flat(0.13, 2.6, x, z, 0.03, 0xe6e4dc);
    const kind = (P.get('kind') ?? 'rain') as FloraKind, step = P.has('kind') ? Math.max(7, FLORA[kind].crown * 0.62) : 16, a: number[] = [], b: number[] = [], h: number[] = [];
    for (let z = -190; z <= 190; z += step) for (const x of [-9.6, 9.6]) a.push(x + r() - 0.5, 0.15, z + (x > 0 ? step / 2 : 0) + r() * 2, 0.9 + r() * 0.2, r() * 6.28);
    for (let z = -60; z < 60; z += 1) if (Math.abs(z % 16) > 3) h.push(14.4, 0.14, z, 1, Math.PI / 2);
    for (let z = -188; z < 188; z += 2.1) for (const x of [-9.6, 9.6]) if (r() < 0.6) b.push(x + r() - 0.5, 0.15, z, 0.6 + r() * 0.4, r() * 6);
    flora.setChunk('a', kind, new Float32Array(a)); flora.setChunk('h', 'hedge', new Float32Array(h)); flora.setChunk('b', 'shrub', new Float32Array(b)); s.look([-2, 2, 40], [0, 5.5, 0], 62);
  }
  const ctx = { scene: s.scene, camera: s.camera, renderer: s.renderer, quality: s.quality } as unknown as Ctx;
  // the gallery's sun box is centred on the origin; keep it over the part of the street in view
  s.onFrame((dt) => { if (!P.has('still')) flora.update(dt, ctx); s.sun.target.position.set(s.camera.position.x, 0, s.camera.position.z).add(s.camera.getWorldDirection(new THREE.Vector3()).setY(0).multiplyScalar(+(P.get('span') ?? 30) * 0.8)); s.sun.position.copy(s.sun.target.position).addScaledVector(G.uSunDir.value, 90); });
  if (P.has('tex')) showTextures(s, flora.group);
}
function showTextures(s: Stage, g: THREE.Group) {
  const u = { uTex: { value: null as THREE.Texture | null } }, cv = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform highp sampler2DArray uTex;varying vec2 v;void main(){vec2 p=v*vec2(6.,3.);float k=floor(p.x)+6.*floor(3.-p.y);if(k>15.)discard;vec4 t=texture(uTex,vec3(fract(p),k));gl_FragColor=vec4(pow(mix(vec3(.5,.6,.75),t.rgb,step(.45,t.a)),vec3(.4545)),1.);}' })); cv.renderOrder = 99; cv.frustumCulled = false; s.scene.add(cv);
  s.onFrame(() => { g.traverse((o) => { const m = (o as THREE.Mesh).customDepthMaterial as THREE.ShaderMaterial | undefined; if (m?.uniforms) u.uTex.value = m.uniforms.uTex.value; }); });
}
