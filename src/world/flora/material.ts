// Shaders for trees. One lit material for wood and leaves near and mid, one for far pictures, two for the shadow map, one for the litter round the foot of a trunk.
import * as THREE from 'three';
import { G } from '../../core/shared';
import { SCANS, SCAN_GLSL } from '../scans';
import { L, type LeafTex } from './tex';

/** Main camera position: level fades must not change when a mirror or the shadow camera draws. */
export const uEye = { value: new THREE.Vector3() };
/** The bus as the chase camera sees it (view space), w = 1 while trees in between should thin out. */
export const uSee = { value: new THREE.Vector4() };
/** 1 when the target has multisampling: then leaf edges are soft through coverage. */
export const uAA = { value: 1 };
/** The scanned surfaces for bark and litter; flora.ts fills them in once it has a renderer. */
export const uScan = { tScanC: { value: null as THREE.Texture | null }, tScanD: { value: null as THREE.Texture | null } };

const VARY = /* glsl */`
attribute vec4 iA; attribute vec4 iB; // x y z scale | yaw, seed, fade-in distance, fade-out distance
uniform vec3 uEye;
varying vec2 vFade; varying vec4 vTint; varying vec3 vMisc; // sky light, height, gloss
// the new level comes in fully before the old one goes, so there is never a hole
vec2 levelFade(){ float d=distance(uEye,iA.xyz); return vec2(iB.z>0.?clamp((d/iB.z-.82)/.09,0.,1.):1., clamp((1.-d/iB.w)/.09,0.,1.)); }
// no two trees are the same green: some fresher and yellower, some old and bluish, some a stop darker
vec3 seedTint(float s){ float a=sin(s*25.13), b=sin(s*50.27), c=sin(s*81.7+1.); return vec3(1.+.17*a, 1.+.06*a, 1.-.14*a+.08*b)*(1.+.13*c); }
float seedTall(float s){ return 1.+.07*sin(s*25.13); }
`;
/** Shared by the lit pass and the shadow pass so that moving shadows match moving leaves. */
const TREE_V = /* glsl */`
attribute vec4 aData; attribute vec4 aTint;
uniform float uTime, uWind;
varying vec4 vUvL; // u, v, layer, how much is left of it close to the chase camera
vec3 treePoint(vec3 p){
  float s=sin(iB.x), c=cos(iB.x); p.x*=iB.y<.5?-1.:1.; p.y*=seedTall(iB.y); p=vec3(c*p.x+s*p.z, p.y, c*p.z-s*p.x)*iA.w; vec3 w=p+iA.xyz;
  float ph=iB.y*6.28, gust=.55+.45*sin(uTime*.37+dot(iA.xz,vec2(.021,.017))), k=aData.z*aData.z*uWind*gust*.24*iA.w, t=uTime;
  vec3 o=vec3(sin(t*.92+ph+w.y*.13)+.5*sin(t*1.73+ph*2.+p.x*.35)+.9*uWind, .4*sin(t*1.31+ph+(p.x+p.z)*.3), .7*sin(t*.77+ph*1.3+w.y*.11)+.45*sin(t*1.91+p.z*.35)+.5*uWind)*k;
  o+=aTint.a*aData.w*uWind*(.35+.65*gust)*.05*vec3(sin(t*6.1+p.x*3.1+ph),cos(t*7.3+p.z*2.7),sin(t*5.3+p.y*3.7));
  return w+o;
}
// The chase camera flies at bough height: boughs within some 12 m of it, and up to 20 m where they hang in front of the bus or low over the road ahead, thin out leaf by leaf and grow slender (wood carries its radius in aData.w). Trunks stay, the roof of leaves above stays, and so does everything seen from the driver's seat or on foot.
vec3 treePlace(out float keep){
  vec3 w=treePoint(position); keep=1.; float up=clamp(uEye.y-iA.y-3.5,0.,1.); if(up<=0.) return w;
  vec3 v=(viewMatrix*vec4(w,1.)).xyz; float d=distance(uEye,w), low=(1.-smoothstep(.16,.36,(w.y-uEye.y)/d))*(1.-smoothstep(.45,.95,abs(v.x)/max(1.,-v.z))), leaf=step(.5,aTint.a), off=length(position.xz)*iA.w, bough=max(leaf,max(smoothstep(1.2,3.,off),smoothstep(.6,1.3,off)*smoothstep(2.,3.5,position.y*iA.w))); // the steep thick limbs over the fork are boughs too
  keep=1.-up*bough*(1.-smoothstep(5.5+4.5*low,12.+mix(6.,9.,leaf)*low,d)); if(leaf>.5) return w;
  float s=sin(iB.x), c=cos(iB.x); vec3 n=normal; n.x*=iB.y<.5?-1.:1.; w-=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x)*aData.w*iA.w*(1.-keep)*mix(1.,.74,smoothstep(3.,6.,d)*(1.-low*smoothstep(1.2,3.,off))); keep=1.; return w; // slender, not cut off: a limb that ends in the air is a spike
}
`;
const FRAG = /* glsl */`
uniform float uWet, uNight, uAA; uniform vec3 uSunDir;
varying vec2 vFade; varying vec4 vTint; varying vec3 vMisc;
float gLeaf, gSky, gThru; vec3 gFace;
`;
const LIGHT = /* glsl */`
#include <lights_lambert_pars_fragment>
void RE_Direct_Tree(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight){
  float nl=dot(geometryNormal,directLight.direction); vec3 irr=directLight.color*RECIPROCAL_PI;
  if(gLeaf<.5){ reflectedLight.directDiffuse+=irr*material.diffuseColor*max(nl,0.)*mix(gSky,1.,.45); 
    float sp=pow(max(dot(geometryNormal,normalize(directLight.direction+geometryViewDir)),0.),18.); reflectedLight.directDiffuse+=irr*sp*uWet*.35*max(nl,0.); return; }
  // gFace is the leaf's own lean, geometryNormal the crown's roundness. Either the side we look at is lit, or light comes through: yellower, strong towards the sun, and little where leaves lie two deep
  float own=dot(gFace,directLight.direction), soft=clamp(nl*.6+.4,0.,1.), sun=max(dot(-geometryViewDir,directLight.direction),0.); sun*=sun;
  vec3 a=material.diffuseColor, lit=a*(.28+1.2*max(own,0.)), pass=a*mix(vec3(1.6),vec3(1.8,2.1,.6),smoothstep(-.01,.012,a.g-a.r))*(.2+gThru)*(.4+.6*max(-own,0.))*(1.+2.2*sun*sun);
  float open=mix(gSky,1.,.25); reflectedLight.directDiffuse+=irr*mix(lit,pass+a*.1,smoothstep(.12,-.12,own))*soft*open*1.25;
  float sp=pow(max(dot(gFace,normalize(directLight.direction+geometryViewDir)),0.),22.); // waxy glint, leaf by leaf
  reflectedLight.directDiffuse+=irr*sp*smoothstep(0.,.2,own)*soft*open*vMisc.z*(.1+.35*uWet);
}
void RE_IndirectDiffuse_Tree(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight){
  vec3 sky=mix(vec3(.72,.95,.42)*gSky,vec3(1.),gSky); // light deep in a crown has been through leaves
  reflectedLight.indirectDiffuse+=irradiance*BRDF_Lambert(material.diffuseColor*mix(vec3(1.),vec3(1.7,1.85,1.4),gLeaf))*sky; // a leaf also passes on the sky behind it
  if(gLeaf>.5){ float g=1.-clamp(dot(gFace,geometryViewDir),0.,1.); g*=g; reflectedLight.indirectDiffuse+=irradiance*RECIPROCAL_PI*(.012+.09*g*g)*gSky*(.4+.6*clamp(gFace.y*.5+.5,0.,1.))*(1.+uWet); } // sky in the wax: what greys real leaves
}
#undef RE_Direct
#undef RE_IndirectDiffuse
#define RE_Direct RE_Direct_Tree
#define RE_IndirectDiffuse RE_IndirectDiffuse_Tree
`;
/** Wet darkening (leaves; bark gets streaks as well), and at night the glow of street lamps on the underside of low boughs. */
const SURFACE = /* glsl */`
diffuseColor.rgb*=mix(vec3(1.),gLeaf>.5?vec3(.8,.84,.8):vec3(.62,.6,.58),uWet);
totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.84,.62)*uNight*.2*exp(-max(vMisc.y-3.5,0.)*.1)*(gLeaf>.5?1.:.5);
`;

/** Cover of a leaf texel: `cov` 0..1. Used by the lit pass and by the depth pass before it. Close to the chase camera leaves go one by one, by their number. */
const cover = (smooth: boolean) => /* glsl */`
bool gone=false; // decided first, thrown away last: after a discard the slopes of the neighbours are undefined on some phones
if(uSee.w>.5){ float sl=length(uSee.xyz), sp=dot(-vViewPosition,uSee.xyz)/sl; if(sp>0.&&sp<sl-2.){ float sr=length(vViewPosition+uSee.xyz*(sp/sl)), sR=mix(.9,3.3,sp/sl); if(fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))<.86*(1.-smoothstep(sR*.65,sR,sr))*smoothstep(sl-2.,sl-5.,sp)) gone=true; } }
vec3 dpx=dFdx(vViewPosition), dpy=dFdy(vViewPosition); gFace=normalize(cross(dpx,dpy)); vec3 at=vec3(vUvL.xy,floor(vUvL.z+.5)); vec4 tx=vec4(1.); vec2 fw=fwidth(vUvL.xy)*uTexel;
if(vTint.a>.5){ tx=texture(uTex,at${smooth ? ',-.8' : ''}); tx.a*=1.+.2*${smooth ? 'min(1.4,' : '('}log2(max(max(fw.x,fw.y)*.7,1.))); // small mips lose cover: give it back
  tx.a*=smoothstep(.02,.24,abs(dot(gFace,normalize(vViewPosition)))); // cards seen edge-on would be needles
  float left=min(vUvL.w,vFade.x*vFade.y); if(left<.999) tx.a*=clamp((left*1.16-.1-texture(uField,at).a)*12.+.5,0.,1.); } else if(vFade.x*vFade.y<.5) gone=true;
${smooth ? 'float lod=log2(max(max(fw.x,fw.y),1.)), cov=clamp((tx.a-.45)/max(fwidth(tx.a),1e-3)+.5,0.,1.); cov=mix(cov,clamp(tx.a*1.35-.2+(fract(vTint.g*41.)-.5)*.5*step(.2,tx.a),0.,1.),clamp(lod*.5-.6,0.,.85)); if(vTint.a<.5) cov=1.; if(gone||cov<=(uAA<.5?.5:.02)) discard;' : 'if(gone||tx.a<.45) discard;'}
`;
const f3 = (v: readonly number[]) => `vec3(${v.map((x) => x.toFixed(3)).join()})`, mean = (n: keyof typeof SCANS) => f3(SCANS[n].slice(1, 4));
/** Wood out of the scans, in greys of our own: Singapore bark is dark and grey-brown, green where it stays damp, spotted with pale lichen on the side away from the sun. `tx.rgb` = colour, `lean` = slope. vMisc.z = how much this side is turned to the lichen. */
const BARK = (fine: boolean) => /* glsl */`
int bk=int(at.z)-${L.barkRain}; vec2 bu=bk==0?vUvL.xy:bk==1?vUvL.xy*vec2(1.,1.35):vUvL.xy; bool ring=bk==2, plain=bk==3; int sc=ring?SC_PALM:plain?SC_PLASTER2:SC_BARK;
vec4 bc=scanColor(sc,bu); vec3 bm=ring?${mean('palm')}:plain?${mean('plaster2')}:${mean('bark')}, br=bc.rgb/bm; float bl=dot(br,vec3(.3,.5,.2)), crack=smoothstep(.12,.55,bc.a);
float slow=scanColor(SC_PLASTER2,vec2(vUvL.x*.31+vTint.b,vUvL.y*.17+vTint.r)).g/${SCANS.plaster2[2].toFixed(3)}-1., spot=scanColor(SC_CONCRETE,vUvL.xy*.8).a;
tx.rgb=(bk==0?vec3(.088,.075,.060):bk==1?vec3(.150,.132,.108):ring?vec3(.185,.165,.135):vec3(.270,.262,.240))*mix(vec3(bl),br,.3)*(plain?1.:mix(.42,1.08,crack))*(1.+1.1*slow);
float damp=smoothstep(1.6,.1,vMisc.y)*.8+smoothstep(.1,.6,vMisc.z+slow*1.5)*.45, old=plain?.35:ring?.5:1.;
tx.rgb=mix(tx.rgb,vec3(.040,.050,.020)*(.6+.6*bl),clamp(damp*old*(.42+slow*2.),0.,.6)); // green film
tx.rgb=mix(tx.rgb,vec3(.200,.212,.165)*(.7+.3*bl),old*.75*smoothstep(.62,.78,spot*.5+vMisc.z*.35+slow*1.4)*crack); // lichen
float run=scanColor(SC_PLASTER2,vec2(vUvL.x*2.3+vTint.g,vUvL.y*.09)).g/${SCANS.plaster2[2].toFixed(3)}-1.; tx.rgb*=mix(1.,.42,smoothstep(-.12,.16,run)*(.22+.78*uWet)); // where rain runs down
${fine ? 'lean=scanDetail(sc,bu).xy*(plain?.5:1.3);' : ''}
`;
const coverage = (m: THREE.Material) => { m.alphaToCoverage = true; m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; }; // coverage alpha must not leak into the canvas alpha

/** Leaves take one tap of the shadow map instead of five: under a canopy the screen is leaves many layers deep. */
const LEAF_SHADOW = /* glsl */`
#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF) && !defined(USE_REVERSED_DEPTH_BUFFER)
float treeShadow(sampler2DShadow m, vec2 size, float strength, float bias, float radius, vec4 c){
  if(gLeaf<.5) return getShadow(m,size,strength,bias,radius,c);
  c.xyz/=c.w; c.z+=bias; return any(greaterThan(abs(c.xyz-.5),vec3(.5)))?1.:mix(1.,texture(m,c.xyz),strength);
}
#else
#define treeShadow getShadow
#endif
`;

/** pass: 'one' = everything in one go; 'lit' = colour only, where depthPass() has already drawn the same mesh. */
export function treeMaterial(tex: LeafTex, high: boolean, pass: 'one' | 'lit'): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), lit = pass === 'lit';
  if (lit) { m.depthFunc = THREE.EqualDepth; m.depthWrite = false; } else if (high) { coverage(m); }
  m.customProgramCacheKey = () => 'flora' + high + pass;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, uScan, { uEye, uAA, uSee, uTex: { value: tex.colour }, uField: { value: tex.field }, uTexel: { value: tex.size } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\ninvariant gl_Position; uniform vec3 uSunDir;' + VARY + TREE_V)
      .replace('#include <beginnormal_vertex>', /* glsl */`
        vFade=levelFade(); float yc=cos(iB.x), ys=sin(iB.x); vec3 objectNormal=normal; objectNormal.x*=iB.y<.5?-1.:1.; objectNormal=vec3(yc*objectNormal.x+ys*objectNormal.z,objectNormal.y,yc*objectNormal.z-ys*objectNormal.x);
        vUvL=vec4(uv,aData.x*255.,1.); vTint=vec4(aTint.rgb*2.,aTint.a); if(aTint.a>.5) vTint.rgb*=seedTint(iB.y);`)
      .replace('#include <begin_vertex>', /* glsl */`
        vec3 transformed=iA.xyz; if(min(vFade.x,vFade.y)>0.) transformed=treePlace(vUvL.w);
        vMisc=vec3(aData.y,position.y*iA.w,aTint.a>.5?smoothstep(90.,20.,distance(uEye,iA.xyz)):dot(objectNormal,vec3(.42,.55,-.72)));`)
      // leaves look up the shadow map a little towards the sun, so that a clump does not shade itself into noise
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_SHADOWMAP\nif(aTint.a>.5) worldPosition.xyz+=uSunDir*3.;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uSee; uniform highp sampler2DArray uTex, uField; uniform float uTexel; varying vec4 vUvL;' + SCAN_GLSL + FRAG)
      .replace('#include <lights_lambert_pars_fragment>', LIGHT).replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>' + LEAF_SHADOW).replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replaceAll(' getShadow(', ' treeShadow('))
      .replace('#include <map_fragment>', /* glsl */`
        ${lit ? 'vec3 dpx=dFdx(vViewPosition), dpy=dFdy(vViewPosition); gFace=normalize(cross(dpx,dpy)); vec3 at=vec3(vUvL.xy,floor(vUvL.z+.5)); vec4 tx=vec4(1.); if(vTint.a>.5) tx=texture(uTex,at,-.8);' : cover(high) + (high ? 'diffuseColor.a=cov;' : '')}
        gLeaf=vTint.a; gSky=vMisc.x; gThru=.3; vec2 lean=vec2(0.); float blur=0.;
        if(gLeaf>.5){ ${high ? 'vec4 lf=texture(uField,at); lean=lf.xy*2.-1.; vec2 fl=fwidth(vUvL.xy)*uTexel; blur=clamp(log2(max(max(fl.x,fl.y),1.))*.33,0.,.8); gThru=lf.z; tx.rgb*=1.+(lf.w-.5)*vec3(.34,.22,.3);' : ''} } else { ${BARK(high)} }
        diffuseColor.rgb*=tx.rgb*vTint.rgb;`)
      .replace('#include <normal_fragment_begin>', /* glsl */`
        float faceDirection=1.; vec3 normal=normalize(vNormal), nonPerturbedNormal=normal;
        ${high ? `{ vec2 du=vec2(dFdx(vUvL.x),dFdy(vUvL.x)), dv=vec2(dFdx(vUvL.y),dFdy(vUvL.y)); vec3 on=gLeaf>.5?gFace:normal, p1=cross(on,dpy), p0=cross(dpx,on), T=p1*du.x+p0*du.y, B=p1*dv.x+p0*dv.y; float big=max(dot(T,T),dot(B,B)), way=gLeaf>.5&&du.x*dv.y<du.y*dv.x?-1.:1.; // the frame of the picture on the card; its back leans the other way
          vec3 nn=on+(T*lean.x+B*lean.y)*(way/sqrt(max(big,1e-12))); nn/=max(length(nn),1e-4); if(gLeaf>.5) gFace=nn; else normal=nn; }` : ''}
        if(gLeaf>.5){ vec3 crown=normal; normal=normalize(normal+gFace*(dot(gFace,normal)<0.?-.3:.3)); gFace=normalize(mix(gFace,crown,blur)+vec3(0.,0.,1e-3)); } // far off a card holds leaves of every lean: the bough's roundness counts, not the card's plane`)
      .replace('#include <emissivemap_fragment>', SURFACE);
  };
  return m;
}

/** Depth of leafy crowns first, so that the dear light sums run once per pixel and not once per leaf behind it. */
export function depthPass(tex: LeafTex, high: boolean): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...G, uEye, uAA, uSee, uTex: { value: tex.colour }, uField: { value: tex.field }, uTexel: { value: tex.size } },
    vertexShader: 'invariant gl_Position; varying vec3 vViewPosition;' + VARY + TREE_V + 'void main(){ vFade=levelFade(); vTint=aTint; vMisc=vec3(0.); vUvL=vec4(uv,aData.x*255.,1.); vec3 transformed=iA.xyz; if(min(vFade.x,vFade.y)>0.) transformed=treePlace(vUvL.w); vec4 mvPosition=vec4(transformed,1.); mvPosition=modelViewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition; vViewPosition=-mvPosition.xyz; }',
    fragmentShader: 'uniform vec4 uSee; uniform highp sampler2DArray uTex, uField; uniform float uTexel; varying vec4 vUvL; varying vec3 vViewPosition;' + FRAG + 'void main(){' + cover(high) + `gl_FragColor=vec4(1.,1.,1.,${high ? 'cov' : '1.'}); }` });
  if (high) coverage(m); m.colorWrite = false; return m;
}

const SHADOW_F = /* glsl */`
uniform highp sampler2DArray uTex; varying vec4 vUvL; varying vec2 vFade; varying vec4 vTint; varying vec3 vMisc;
void main(){ float a=vTint.a>.5?texture(uTex,vec3(vUvL.xy,floor(vUvL.z+.5))).a:1.;
  if(a<mix(1.01,vTint.a>.5?.55:0.,vFade.y)) discard; gl_FragColor=vec4(1.); }`;
export function shadowMaterial(tex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...G, uEye, uTex: { value: tex } }, fragmentShader: SHADOW_F,
    vertexShader: VARY + TREE_V + 'void main(){ vFade=levelFade(); vTint=aTint; vMisc=vec3(0.); vUvL=vec4(uv,aData.x*255.,1.); gl_Position=projectionMatrix*viewMatrix*vec4(treePoint(position),1.); }' });
}
/** Phones: every tree's shadow is two leafy discs and a trunk, all kinds in one draw. iB = yaw, seed, crown radius (negative = palm star), height. */
export function proxyShadowMaterial(tex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTex: { value: tex } },
    vertexShader: /* glsl */`attribute vec4 iA; attribute vec4 iB; varying vec4 vP; // place on the disc, radius in metres (0 = trunk), star
      void main(){ vec3 p=position; float R=abs(iB.z)*iA.w, disc=step(.5,uv.x), w=disc>.5?R:R*.05, s=sin(iB.x), c=cos(iB.x); vP=vec4(p.xz,R*disc,step(iB.z,0.));
        gl_Position=projectionMatrix*viewMatrix*vec4(vec3((c*p.x+s*p.z)*w,p.y*iB.w*iA.w,(c*p.z-s*p.x)*w)+iA.xyz,1.); }`,
    fragmentShader: /* glsl */`uniform highp sampler2DArray uTex; varying vec4 vP;
      void main(){ if(vP.z>0.){ float r=length(vP.xy), a=atan(vP.x,vP.y); if(vP.w>.5?(r>.95||abs(sin(a*6.5))>.75-.45*r):(r>.93+.07*sin(a*7.)||texture(uTex,vec3(vP.xy*vP.z*.22,${L.massFine}.)).a<.5)) discard; } gl_FragColor=vec4(1.); }` });
}

/** Far trees: a picture that turns to the camera, relit from its stored normals. uKA = cell x, cell y, cell size, views; uKB = half width, centre y, half height, steep half height. */
export function farMaterial(colour: THREE.Texture, normals: THREE.Texture, ka: THREE.Vector4[], kb: THREE.Vector4[], tilt: number, size: number, high: boolean): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); if (high) coverage(m);
  m.customProgramCacheKey = () => 'floraFar' + size + high;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, { uEye, uAA, uCol: { value: colour }, uNrm: { value: normals }, uKA: { value: ka }, uKB: { value: kb } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 uKA[${ka.length}], uKB[${ka.length}]; varying vec4 vCell; varying vec4 vLoc; varying vec3 vR, vU, vT; attribute float iK;` + VARY)
      .replace('#include <beginnormal_vertex>', /* glsl */`
        int kind=int(iK+.5); vec4 A=uKA[kind], B=uKB[kind]; vFade=levelFade(); float mir=iB.y<.5?-1.:1., tall=seedTall(iB.y), nAz=mod(A.w,16.), nEl=floor(A.w/16.);
        vec3 toC=cameraPosition-iA.xyz-vec3(0.,B.y*iA.w,0.); vec2 th=normalize(toC.xz+vec2(1e-4,0.)); float up=atan(toC.y,length(toC.xz)), e=nEl>1.5&&up>.33+.1*sin(iB.y*99.)?1.:0., E=e*${tilt.toFixed(3)};
        vec3 bR=vec3(th.y,0.,-th.x), bT=vec3(th.x*cos(E),sin(E),th.y*cos(E)), bU=cross(bT,bR), objectNormal=bT;
        float turn=atan(th.x,th.y)-iB.x, az=fract(turn*mir/6.2831853+2.)*nAz, i0=floor(az), slim=nAz<1.5?max(.15,abs(cos(turn))):1.; vCell=vec4(A.xy+vec2(i0,e)*A.z, A.x+mod(i0+1.,nAz)*A.z, smoothstep(.3,.7,az-i0));
        vLoc=vec4(position.x*mir*.5+.5,position.y*.5+.5,A.z,mir); vR=(viewMatrix*vec4(bR,0.)).xyz; vU=(viewMatrix*vec4(bU,0.)).xyz; vT=(viewMatrix*vec4(bT,0.)).xyz;
        vTint=vec4(seedTint(iB.y),1.); vMisc=vec3(1.,(B.y+position.y*B.z)*iA.w,0.);`)
      .replace('#include <begin_vertex>', 'vec3 transformed=iA.xyz+(vec3(0.,B.y*tall,0.)+bR*position.x*B.x*slim+bU*position.y*mix(B.z,B.w,e)*tall)*(min(vFade.x,vFade.y)<=0.?0.:iA.w);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uCol, uNrm; varying vec4 vCell; varying vec4 vLoc; varying vec3 vR, vU, vT;' + FRAG)
      .replace('#include <lights_lambert_pars_fragment>', LIGHT)
      .replace('#include <map_fragment>', /* glsl */`
        vec2 lp=vLoc.xy*vLoc.z, dx=dFdx(lp), dy=dFdy(lp), at=vCell.xy+lp, bt=vCell.zy+lp, rim=min(vLoc.xy,1.-vLoc.xy); if(min(rim.x,rim.y)<.02) discard; // the picture next door begins there
        vec4 tx, nx; float lack=mix(1.1,.4,vFade.x*vFade.y), more=1.+.12*log2(max(max(length(dx),length(dy))*${size}.,1.)); // comes and goes from its thick middle outwards
        ${high ? `tx=textureGrad(uCol,at,dx,dy)*(1.-vCell.w); vec4 ty=textureGrad(uCol,bt,dx,dy)*vCell.w; bool second=ty.a>tx.a; // the two nearest views, laid over each other
        float cov=(tx.a+ty.a)*more-lack; cov=clamp(cov/max(fwidth(cov),1e-3)+.5,0.,1.); if(cov<=(uAA<.5?.5:.02)) discard; diffuseColor.a=cov;
        tx=second?ty/vCell.w:tx/(1.-vCell.w); nx=textureGrad(uNrm,second?bt:at,dx,dy);` : `if(fract(52.9829189*fract(dot(floor(gl_FragCoord.yx),vec2(.06711056,.00583715))))<vCell.w) at=bt; // phones: one of the two views per pixel
        tx=textureGrad(uCol,at,dx,dy); if(tx.a*more<lack) discard; nx=textureGrad(uNrm,at,dx,dy);`}
        gLeaf=step(.5,nx.a); gSky=gLeaf>.5?nx.a*2.-1.:nx.a*2.; gThru=.5; diffuseColor.rgb*=tx.rgb*tx.rgb*mix(vec3(1.),vTint.rgb,gLeaf);`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 nl=nx.xyz*2.-1.; nl.x*=vLoc.w; vec3 normal=normalize(vR*nl.x+vU*nl.y+vT*nl.z), nonPerturbedNormal=normal; gFace=normal;')
      .replace('#include <emissivemap_fragment>', SURFACE);
  };
  return m;
}

/** Fallen leaves, bare soil and a soft dark contact round the foot of a trunk, laid over whatever ground is there. The square is `iB.w` metres to each side, iB.z = radius of the trunk. */
export function litterMaterial(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6 });
  m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; // the ground's own alpha (its wet film) stays
  m.customProgramCacheKey = () => 'floraLitter';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uScan, { uEye, uWet: G.uWet });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iA, iB; uniform vec3 uEye; varying vec4 vFoot; varying vec3 vPlace;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=vec3(0.,1.,0.);')
      .replace('#include <begin_vertex>', 'float d=distance(uEye,iA.xyz); vec3 transformed=iA.xyz+vec3(position.x*iB.w,.035+.0012*d,position.z*iB.w); vFoot=vec4(position.xz*iB.w,iB.z,iB.w); vPlace=vec3(transformed.xz,1.-smoothstep(55.,75.,d));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet; varying vec4 vFoot; varying vec3 vPlace;' + SCAN_GLSL)
      .replace('#include <map_fragment>', /* glsl */`
        float r=length(vFoot.xy), q=clamp((r-vFoot.z)/max(vFoot.w-vFoot.z,.01),0.,1.), blot=scanColor(SC_PLASTER2,vPlace.xy*.21).g/${SCANS.plaster2[2].toFixed(3)}-1.; vec4 lc=scanColor(SC_LITTER,vPlace.xy/${SCANS.litter[0].toFixed(2)});
        float edge=q*1.15-blot*.8+.12, lie=smoothstep(edge-.1,edge+.1,lc.a)*(1.-smoothstep(.75,1.,q)), dark=exp(-max(r-vFoot.z,0.)*5.)*.85;
        vec3 soil=mix(lc.rgb,vec3(dot(lc.rgb,vec3(.4,.5,.1)))*vec3(1.15,1.,.8)+vec3(.02,.016,.011),.55)*mix(1.2,.7,uWet); float a=max(lie*.9,dark*(1.-smoothstep(.6,1.,q)))*vPlace.z; diffuseColor=vec4(soil*lie/max(max(lie,dark),1e-3)*(1.-.75*dark),a);`);
  };
  return m;
}
