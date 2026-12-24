// A bare stage for looking at one module on its own.
// /gallery.html?d=<name> loads src/dev/demos/<name>.ts and calls demo(g). Query: q=low|mid|high, hour=0..24, rain=0..1, ground=0 to hide the floor.
import * as THREE from 'three';
import { G, createEvents, makeQuality } from '../core/shared';
import type { Quality, Tier } from '../core/types';

export interface Stage {
  scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; quality: Quality;
  events: ReturnType<typeof createEvents>; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; params: URLSearchParams;
  /** called every frame */
  onFrame(fn: (dt: number, t: number) => void): void;
  look(from: [number, number, number], at: [number, number, number], fov?: number): void;
  floor: THREE.Mesh;
}
const params = new URLSearchParams(location.search);
const quality = makeQuality((params.get('q') as Tier) || 'high', params.has('mobile'));
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(params.has('dpr') ? +params.get('dpr')! : 1);
renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 6000);
const hour = +(params.get('hour') ?? 10), rain = +(params.get('rain') ?? 0);
const night = hour < 6.5 || hour > 19.5 ? 1 : hour > 18.3 ? (hour - 18.3) / 1.2 : hour < 7.3 ? (7.3 - hour) / 0.8 : 0;
G.uNight.value = night; G.uRain.value = rain; G.uWet.value = rain;
const day = 1 - night;
scene.background = new THREE.Color().setRGB(0.02 + 0.42 * day, 0.03 + 0.6 * day, 0.07 + 0.85 * day);
const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x8a8271, 0.25 + 1.5 * day);
const sun = new THREE.DirectionalLight(hour > 17 ? 0xffc48a : 0xfff1da, 3.4 * day);
const a = ((hour - 6) / 12) * Math.PI; G.uSunDir.value.set(Math.cos(a), Math.max(0.12, Math.sin(a)), 0.35).normalize();
sun.position.copy(G.uSunDir.value).multiplyScalar(80); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
const S = +(params.get('span') ?? 30); Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 260 }); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004;
scene.add(hemi, sun, sun.target);
// simple gradient environment so metal and glass have something to reflect
{ const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { d: { value: day } }, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform float d;void main(){vec3 n=normalize(p);float h=n.y;vec3 c=h>0.?mix(vec3(.85,.9,.95),vec3(.22,.45,.85),pow(h,.55)):vec3(.33,.32,.3);gl_FragColor=vec4(c*(.04+d),1.);}' })));
  scene.environment = pm.fromScene(s).texture; scene.environmentIntensity = 0.55; }
const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x77787a, roughness: 0.95 }));
floor.receiveShadow = true; if (params.get('ground') !== '0') scene.add(floor);

const fns: ((dt: number, t: number) => void)[] = [];
let target = new THREE.Vector3(0, 1.5, 0);
const stage: Stage = {
  scene, camera, renderer, quality, events: createEvents(), sun, hemi, params, floor,
  onFrame: (f) => { fns.push(f); },
  look(from, at, fov) { camera.position.set(...from); target.set(...at); if (fov) camera.fov = fov; camera.lookAt(target); camera.updateProjectionMatrix(); },
};
const size = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', size); size();
stage.look([9, 4, 12], [0, 1.5, 0]);
// drag to orbit, wheel to zoom
let drag = false; addEventListener('pointerdown', () => (drag = true)); addEventListener('pointerup', () => (drag = false));
const sph = new THREE.Spherical();
addEventListener('pointermove', (e) => { if (!drag) return; const v = camera.position.clone().sub(target); sph.setFromVector3(v); sph.theta -= e.movementX * 0.006; sph.phi = Math.min(3.1, Math.max(0.05, sph.phi - e.movementY * 0.006)); camera.position.copy(target).add(v.setFromSpherical(sph)); camera.lookAt(target); });
addEventListener('wheel', (e) => { camera.position.sub(target).multiplyScalar(1 + Math.sign(e.deltaY) * 0.1).add(target); });
const w = window as unknown as Record<string, unknown>;
w.stage = stage; w.THREE = THREE;
(async () => {
  const name = (params.get('d') || 'hello').replace(/[^\w-]/g, '');
  await ((await import(/* @vite-ignore */ `/src/dev/demos/${name}.ts`)) as { demo(s: Stage): unknown }).demo(stage); // dev server only
  let last = performance.now(), t = 0, n = 0; const ms: number[] = [];
  renderer.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); ms.push(now - last); if (ms.length > 120) ms.shift(); last = now; t += dt; G.uTime.value = t;
    for (const f of fns) f(dt, t);
    renderer.render(scene, camera);
    if (++n === 4) w.__ready = true;
    w.__stats = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures, ms: +(ms.reduce((p, c) => p + c, 0) / ms.length).toFixed(2) };
  });
})().catch((e) => { console.error('demo failed', e); w.__ready = true; });
