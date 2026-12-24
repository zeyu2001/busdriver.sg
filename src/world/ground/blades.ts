// Blades of grass around the camera. Squares of 2 m, all the same mesh, turned four ways and placed on a grid that lies still in the world; the vertex shader asks the plan where lawn is
// and the lawn what colour it has there. With distance blades become fewer and wider, until the scanned lawn below is all there is.
import * as THREE from 'three';
import { rng } from '../../core/shared';
import type { Ctx, Quality } from '../../core/types';

const T = 2; // metres across a square
/** Goes in place of three's begin_vertex. aR = root x, z, way it points, seed; aT = side -1..1, how far up 0..1, rank 0..1 (high ranks go first); iP = the square: x, z, quarter turns. */
export const BLADE_GLSL = /* glsl */`
  float qa=iP.z*1.5707963, qc=cos(qa), qs=sin(qa); vec2 root=iP.xy+mat2(qc,qs,-qs,qc)*aR.xy; float away=distance(cameraPosition,vec3(root.x,.14,root.y)), share=pow(min(1.,3.6/away),1.5)*smoothstep(BLADE_R,BLADE_R*.72,away);
  vec3 transformed=vec3(0.,-9.,0.); vTint=vBlade=vec3(0.); vBlown=vec3(0.,1.,0.);
  if(aT.z<share){ // most far blades end here, before any texture is read
  vec4 pl=plan(root); vec3 lk=lawn(root,wideGrass(root)); float here=smoothstep(.60,.80,pl.r)*step(pl.b,.03)*(1.-.85*smoothstep(.25,.8,lk.z));
  float tall=clamp((share*here-aT.z)*9.,0.,1.), s1=aR.w, s2=fract(s1*17.3), s3=fract(s1*91.7), a=aR.z+qa; vec2 to=vec2(sin(a),cos(a));
  float len=(.045+.065*s2*s2)*(1.+.35*lk.y-.25*lk.x)*tall, lean=.45+.85*s3, wide=max(.0058+.0048*s1,away*.00120)*(1.-.55*aT.y*aT.y)*step(aT.y,.99), u=aT.y;
  float gust=sin(uTime*2.1+dot(root,vec2(.55,.35))+s1*2.)*.6+sin(uTime*5.3+dot(root,vec2(1.7,-1.1))+s2*6.)*.4; vec2 blow=vec2(-.8,.5)*uWind*(.35+.65*gust)*.022*u*u;
  vec2 xz=to*len*sin(lean)*u*(.75+.25*u)+vec2(to.y,-to.x)*aT.x*wide+blow*tall; float up=len*(cos(lean)*u+.30*u*(1.-u));
  // alike in the distance, or they glitter
  float close=smoothstep(BLADE_R,BLADE_R*.3,away); if(tall>0.) transformed=vec3(root.x+xz.x,mix(.118,.158,step(.5,pl.a/max(pl.r,.01)))+up,root.y+xz.y);
  vTint=turf(lk)*mix(1.,.72+.62*s2,.85*close); vTint=mix(vTint,vec3(.20,.165,.075),step(.93-.10*lk.x,s3)*.75*close); vBlade=vec3(aT.x,u,close); vec2 out2=to*.42*(u-.2)+vec2(to.y,-to.x)*aT.x*.30; vBlown=vec3(out2.x,1.,out2.y); }`;

/** n blades in rosettes of six, best first. fine = with a bend, else one triangle each. */
function square(n: number, fine: boolean): THREE.InstancedBufferGeometry {
  const r = rng(5), aR: number[] = [], aT: number[] = [], ix: number[] = [], k = fine ? [[-1, 0], [1, 0], [-1, 0.55], [1, 0.55], [0, 1]] : [[-1, 0], [1, 0], [0, 1]]; let x = 0, z = 0, turn = 0;
  for (let i = 0; i < n; i++) { if (i % 6 === 0) { x = (r() - 0.5) * T; z = (r() - 0.5) * T; turn = r() * 6.28; } const px = x + (r() - 0.5) * 0.05, pz = z + (r() - 0.5) * 0.05, a = turn + i * 1.05 + (r() - 0.5) * 0.7, s = r(), at = aR.length / 4; for (const [u, v] of k) { aR.push(px, pz, a, s); aT.push(u, v, i / FULL); } if (fine) ix.push(at, at + 1, at + 3, at, at + 3, at + 2, at + 2, at + 3, at + 4); else ix.push(at, at + 1, at + 2); }
  const g = new THREE.InstancedBufferGeometry(), m = aR.length / 4; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(m * 3).fill(1), 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(aR, 4)); g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 3)); g.setIndex(ix); return g;
}
const FULL = 1250, CAP = 256;
/** How far blades reach, in metres. */
export const bladeReach = (q: Quality) => (q.tier === 'high' ? 16 : 13);

export class Blades {
  readonly group = new THREE.Group(); private known = new Map<number, boolean>(); private rings: { mesh: THREE.Mesh; at: THREE.InstancedBufferAttribute; n: number; from: number }[]; private view = new THREE.Frustum(); private pm = new THREE.Matrix4(); private ball = new THREE.Sphere(new THREE.Vector3(), 1.6); private last = new THREE.Matrix4(); private fresh = true;
  constructor(mat: THREE.Material, private q: Quality) {
    const k = q.tier === 'high' ? 1 : 0.5, share = (d: number) => Math.min(1, (3.6 / d) ** 1.5); /* as in the shader */ this.group.name = 'blades';
    this.rings = ([[0, 1, true], [3.6, 1, false], [7, share(7 - 1.5), false], [11, share(11 - 1.5), false]] as const).filter(([d]) => d < bladeReach(q)).map(([from, s, fine]) => { const g = square(Math.ceil(FULL * k * s), fine), at = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; g.setAttribute('iP', at); g.instanceCount = 0; const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.renderOrder = -1 + from / 100; /* near ones first, they hide the rest */ mesh.visible = false; this.group.add(mesh); return { mesh, at, n: 0, from }; });
  }
  /** The ground has changed somewhere. */
  forget() { this.known.clear(); this.fresh = true; }
  update({ camera, world }: Ctx) {
    this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (!this.fresh && this.pm.equals(this.last)) return; this.last.copy(this.pm); this.fresh = false; this.view.setFromProjectionMatrix(this.pm);
    const e = camera.matrixWorld.elements, x = e[12], y = e[13], z = e[14], R = bladeReach(this.q), c = this.ball.center; for (const r of this.rings) r.n = 0; if (this.known.size > 9000) this.known.clear();
    if (y < 30) for (let i = Math.floor((x - R) / T); i <= (x + R) / T; i++) for (let j = Math.floor((z - R) / T); j <= (z + R) / T; j++) {
      const cx = (i + 0.5) * T, cz = (j + 0.5) * T, d = Math.hypot(cx - x, cz - z); if (d > R + 1) continue; c.set(cx, 0.2, cz); if (!this.view.intersectsSphere(this.ball)) continue;
      const key = i * 65536 + j; let g = this.known.get(key); if (g === undefined) { g = false; for (let a = 0; a < 16 && !g; a++) g = world.surface(cx - 0.75 + (a & 3) * 0.5, cz - 0.75 + (a >> 2) * 0.5) === 'grass'; this.known.set(key, g); } if (!g) continue;
      let r = this.rings[0]; for (const q of this.rings) if (Math.hypot(d, y) >= q.from) r = q; if (r.n < CAP) { const a = r.at.array as Float32Array; a[r.n * 3] = cx; a[r.n * 3 + 1] = cz; a[r.n++ * 3 + 2] = ((i * 7 + j * 13) % 4 + 4) % 4; }
    }
    for (const r of this.rings) { r.mesh.visible = r.n > 0; (r.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = r.n; if (r.n) { r.at.clearUpdateRanges(); r.at.addUpdateRange(0, r.n * 3); r.at.needsUpdate = true; } }
  }
}
