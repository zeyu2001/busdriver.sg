// Shaders for trees. One lit material for wood and leaves near and mid, one for far pictures, two for the shadow map.
import * as THREE from 'three';
import { G } from '../../core/shared';
import { L } from './tex';

/** Main camera position: level fades must not change when a mirror or the shadow camera draws. */
export const uEye = { value: new THREE.Vector3() };
/** 1 when the target has multisampling: then levels cross-fade by coverage, else by a dot pattern. */
export const uAA = { value: 1 };

const VARY = /* glsl */`
attribute vec4 iA; attribute vec4 iB; // x y z scale | yaw, seed, fade-in distance, fade-out distance
uniform vec3 uEye;
varying vec2 vFade; varying vec4 vTint; varying vec3 vMisc; // sky light, height, gloss
// the new level comes in fully before the old one goes, so there is never a hole
vec2 levelFade(){ float d=distance(uEye,iA.xyz); return vec2(iB.z>0.?clamp((d/iB.z-.82)/.09,0.,1.):1., clamp((1.-d/iB.w)/.09,0.,1.)); }
vec3 seedTint(float s){ float a=sin(s*25.13), b=sin(s*50.27); return vec3(1.+.09*a+.07*b, 1.+.05*a, 1.-.05*a+.06*b); }
float seedTall(float s){ return 1.+.07*sin(s*25.13); }
`;
/** Shared by the lit pass and the shadow pass so that moving shadows match moving leaves. */
const TREE_V = /* glsl */`
attribute vec4 aData; attribute vec4 aTint;
uniform float uTime, uWind;
varying vec3 vUvL;
vec3 treePoint(vec3 p){
  float s=sin(iB.x), c=cos(iB.x); p.x*=iB.y<.5?-1.:1.; p.y*=seedTall(iB.y); p=vec3(c*p.x+s*p.z, p.y, c*p.z-s*p.x)*iA.w; vec3 w=p+iA.xyz;
  float ph=iB.y*6.28, gust=.55+.45*sin(uTime*.37+dot(iA.xz,vec2(.021,.017))), k=aData.z*aData.z*uWind*gust*.24*iA.w, t=uTime;
  vec3 o=vec3(sin(t*.92+ph+w.y*.13)+.5*sin(t*1.73+ph*2.+p.x*.35)+.9*uWind, .4*sin(t*1.31+ph+(p.x+p.z)*.3), .7*sin(t*.77+ph*1.3+w.y*.11)+.45*sin(t*1.91+p.z*.35)+.5*uWind)*k;
  o+=aData.w*uWind*(.35+.65*gust)*.05*vec3(sin(t*6.1+p.x*3.1+ph),cos(t*7.3+p.z*2.7),sin(t*5.3+p.y*3.7));
  return w+o;
}
// The chase camera flies at bough height: what hangs between it and the bus, or low over the road ahead, thins out. Trunks stay, and so does everything seen from the driver's seat or on foot.
float nearFade(vec3 p, vec3 w){
  float up=clamp(uEye.y-iA.y-3.5,0.,1.); if(up<=0.) return 1.; vec3 v=(viewMatrix*vec4(w,1.)).xyz; float d=distance(uEye,w);
  float low=(1.-smoothstep(.08,.28,(w.y-uEye.y)/d))*(1.-smoothstep(.2,.42,abs(v.x)/max(1.,-v.z))), leaf=step(.5,aTint.a), bough=max(leaf,smoothstep(1.2,3.,length(p.xz)*iA.w));
  return max(.02,1.-up*bough*(1.-smoothstep(3.+7.*low,7.+mix(7.,13.,leaf)*low,d))); // never 0: that would fold the corner of a triangle away
}
`;
const FRAG = /* glsl */`
uniform float uWet, uNight, uAA; uniform vec3 uSunDir;
varying vec2 vFade; varying vec4 vTint; varying vec3 vMisc;
float gLeaf, gSky; vec3 gFace;
float ign(vec2 p){ return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715)))); }
bool faded(){ float d=ign(gl_FragCoord.xy); return d<1.-vFade.x||d>=vFade.y; }
`;
const LIGHT = /* glsl */`
#include <lights_lambert_pars_fragment>
void RE_Direct_Tree(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight){
  float nl=dot(geometryNormal,directLight.direction); vec3 irr=directLight.color*RECIPROCAL_PI;
  if(gLeaf<.5){ reflectedLight.directDiffuse+=irr*material.diffuseColor*max(nl,0.)*mix(gSky,1.,.45); 
    float sp=pow(max(dot(geometryNormal,normalize(directLight.direction+geometryViewDir)),0.),18.); reflectedLight.directDiffuse+=irr*sp*uWet*.35*max(nl,0.); return; }
  // the side of the leaf we look at is lit, or light comes through it: yellower, and strong when we look towards the sun
  float thru=smoothstep(.14,-.14,dot(gFace,directLight.direction)), soft=clamp(nl*.62+.38,0.,1.), sun=max(dot(-geometryViewDir,directLight.direction),0.); sun*=sun;
  vec3 lit=material.diffuseColor*soft, pass=material.diffuseColor*mix(vec3(1.5),vec3(1.9,1.75,.5),smoothstep(-.02,.02,material.diffuseColor.g-material.diffuseColor.r))*(soft*.75+1.1*sun*sun);
  float open=mix(gSky,1.,.3);
  reflectedLight.directDiffuse+=irr*mix(lit,pass,thru)*open;
  float sp=pow(max(dot(normalize(geometryNormal+gFace*.7),normalize(directLight.direction+geometryViewDir)),0.),26.); // waxy glint
  reflectedLight.directDiffuse+=irr*sp*(1.-thru)*open*vMisc.z*(.1+.3*uWet);
}
void RE_IndirectDiffuse_Tree(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight){
  vec3 sky=mix(vec3(.72,.95,.42)*gSky,vec3(1.),gSky); // light deep in a crown has been through leaves
  reflectedLight.indirectDiffuse+=irradiance*BRDF_Lambert(material.diffuseColor)*sky;
}
#undef RE_Direct
#undef RE_IndirectDiffuse
#define RE_Direct RE_Direct_Tree
#define RE_IndirectDiffuse RE_IndirectDiffuse_Tree
`;
/** Wet darkening, and at night the glow of street lamps on the underside of low boughs. */
const SURFACE = /* glsl */`
diffuseColor.rgb*=mix(vec3(1.),gLeaf>.5?vec3(.8,.84,.8):vec3(.5,.48,.46),uWet);
totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.84,.62)*uNight*.2*exp(-max(vMisc.y-3.5,0.)*.1)*(gLeaf>.5?1.:.5);
`;

/** Cover of a leaf texel: `cov` 0..1. Used by the lit pass and by the depth pass before it. */
const cover = (smooth: boolean) => /* glsl */`
vec3 dpx=dFdx(vViewPosition), dpy=dFdy(vViewPosition); gFace=normalize(cross(dpx,dpy)); vec2 fw=fwidth(vUvL.xy)*uTexel; vec4 tx=texture(uTex,vec3(vUvL.xy,floor(vUvL.z+.5)));
tx.a*=1.+.2*${smooth ? 'min(1.4,' : '('}log2(max(max(fw.x,fw.y)*.7,1.))); // small mips lose cover: give it back
if(vTint.a>.5) tx.a*=smoothstep(.02,.24,abs(dot(gFace,normalize(vViewPosition)))); // cards seen edge-on would be needles
${smooth ? 'float lod=log2(max(max(fw.x,fw.y),1.)), cov=clamp((tx.a-.45)/max(fwidth(tx.a),1e-3)+.5,0.,1.), keep=vFade.x*vFade.y; cov=mix(cov,clamp(tx.a*1.35-.2+(fract(vTint.g*41.)-.5)*.5*step(.2,tx.a),0.,1.),clamp(lod*.5-.6,0.,.85)); if(keep<1.){ if(uAA<.5){ if(ign(gl_FragCoord.xy)>=keep) discard; } else cov*=clamp(keep*1.2-.1+(ign(gl_FragCoord.xy)-.5)*.25,0.,1.); } if(cov<=(uAA<.5?.5:.02)) discard;' : 'if(faded()||tx.a<.45) discard;'}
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
export function treeMaterial(tex: THREE.Texture, size: number, high: boolean, pass: 'one' | 'lit'): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), lit = pass === 'lit';
  if (lit) { m.depthFunc = THREE.EqualDepth; m.depthWrite = false; } else if (high) { coverage(m); }
  m.customProgramCacheKey = () => 'flora' + high + pass;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, { uEye, uAA, uTex: { value: tex }, uTexel: { value: size } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\ninvariant gl_Position; uniform vec3 uSunDir;' + VARY + TREE_V)
      .replace('#include <beginnormal_vertex>', /* glsl */`
        vFade=levelFade(); float yc=cos(iB.x), ys=sin(iB.x); vec3 objectNormal=normal; objectNormal.x*=iB.y<.5?-1.:1.; objectNormal=vec3(yc*objectNormal.x+ys*objectNormal.z,objectNormal.y,yc*objectNormal.z-ys*objectNormal.x);
        vUvL=vec3(uv,aData.x*255.); vTint=vec4(aTint.rgb*2.,aTint.a); if(aTint.a>.5) vTint.rgb*=seedTint(iB.y);`)
      .replace('#include <begin_vertex>', /* glsl */`
        vec3 transformed=min(vFade.x,vFade.y)<=0.?iA.xyz:treePoint(position); vFade.y*=nearFade(position,transformed);
        vMisc=vec3(aData.y,position.y*iA.w,smoothstep(90.,20.,distance(uEye,iA.xyz)));`)
      // leaves look up the shadow map a little towards the sun, so that a clump does not shade itself into noise
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n#ifdef USE_SHADOWMAP\nif(aTint.a>.5) worldPosition.xyz+=uSunDir*3.;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform highp sampler2DArray uTex; uniform float uTexel; varying vec3 vUvL;' + FRAG)
      .replace('#include <lights_lambert_pars_fragment>', LIGHT).replace('#include <shadowmap_pars_fragment>', '#include <shadowmap_pars_fragment>' + LEAF_SHADOW).replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replaceAll(' getShadow(', ' treeShadow('))
      .replace('#include <map_fragment>', /* glsl */`
        ${lit ? 'vec3 dpx=dFdx(vViewPosition), dpy=dFdy(vViewPosition); gFace=normalize(cross(dpx,dpy)); vec4 tx=texture(uTex,vec3(vUvL.xy,floor(vUvL.z+.5)));' : cover(high) + (high ? 'diffuseColor.a=cov;' : '')}
        gLeaf=vTint.a; gSky=vMisc.x; diffuseColor.rgb*=tx.rgb*vTint.rgb;`)
      .replace('#include <normal_fragment_begin>', /* glsl */`
        float faceDirection=1.; vec3 normal=normalize(vNormal);
        if(gLeaf>.5) normal=normalize(normal+gFace*(dot(gFace,normal)<0.?-.45:.45));
        ${high ? 'else { vec2 dh=vec2(dFdx(tx.g),dFdy(tx.g))*.05; vec3 r1=cross(dpy,normal), r2=cross(normal,dpx); float det=dot(dpx,r1); normal=normalize(abs(det)*normal+sign(det)*(dh.x*r1+dh.y*r2)); }' : ''}
        vec3 nonPerturbedNormal=normal;`)
      .replace('#include <emissivemap_fragment>', SURFACE);
  };
  return m;
}

/** Depth of leafy crowns first, so that the dear light sums run once per pixel and not once per leaf behind it. */
export function depthPass(tex: THREE.Texture, size: number, high: boolean): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...G, uEye, uAA, uTex: { value: tex }, uTexel: { value: size } },
    vertexShader: 'invariant gl_Position; varying vec3 vViewPosition;' + VARY + TREE_V + 'void main(){ vFade=levelFade(); vTint=aTint; vMisc=vec3(0.); vUvL=vec3(uv,aData.x*255.); vec3 transformed=min(vFade.x,vFade.y)<=0.?iA.xyz:treePoint(position); vFade.y*=nearFade(position,transformed); vec4 mvPosition=vec4(transformed,1.); mvPosition=modelViewMatrix*mvPosition; gl_Position=projectionMatrix*mvPosition; vViewPosition=-mvPosition.xyz; }',
    fragmentShader: 'uniform highp sampler2DArray uTex; uniform float uTexel; varying vec3 vUvL, vViewPosition;' + FRAG + 'void main(){' + cover(high) + `gl_FragColor=vec4(1.,1.,1.,${high ? 'cov' : '1.'}); }` });
  if (high) coverage(m); m.colorWrite = false; return m;
}

const SHADOW_F = /* glsl */`
uniform highp sampler2DArray uTex; varying vec3 vUvL; varying vec2 vFade; varying vec4 vTint; varying vec3 vMisc;
void main(){ float l=floor(vUvL.z+.5), a=texture(uTex,vec3(vUvL.xy,l)).a;
  if(a<mix(1.01,vTint.a>.5?.55:0.,vFade.y)) discard; gl_FragColor=vec4(1.); }`;
export function shadowMaterial(tex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...G, uEye, uTex: { value: tex } }, fragmentShader: SHADOW_F,
    vertexShader: VARY + TREE_V + 'void main(){ vFade=levelFade(); vTint=aTint; vMisc=vec3(0.); vUvL=vec3(uv,aData.x*255.); gl_Position=projectionMatrix*viewMatrix*vec4(treePoint(position),1.); }' });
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
export function farMaterial(colour: THREE.Texture, normals: THREE.Texture, ka: THREE.Vector4[], kb: THREE.Vector4[], tilt: number): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.customProgramCacheKey = () => 'floraFar';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, G, { uEye, uCol: { value: colour }, uNrm: { value: normals }, uKA: { value: ka }, uKB: { value: kb } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform vec4 uKA[${ka.length}], uKB[${ka.length}]; varying vec4 vCell; varying vec4 vLoc; varying vec3 vR, vU, vT; attribute float iK;` + VARY)
      .replace('#include <beginnormal_vertex>', /* glsl */`
        int kind=int(iK+.5); vec4 A=uKA[kind], B=uKB[kind]; vFade=levelFade(); float mir=iB.y<.5?-1.:1., tall=seedTall(iB.y), nAz=mod(A.w,16.), nEl=floor(A.w/16.);
        vec3 toC=cameraPosition-iA.xyz-vec3(0.,B.y*iA.w,0.); vec2 th=normalize(toC.xz+vec2(1e-4,0.)); float up=atan(toC.y,length(toC.xz)), e=nEl>1.5&&up>.33+.1*sin(iB.y*99.)?1.:0., E=e*${tilt.toFixed(3)};
        vec3 bR=vec3(th.y,0.,-th.x), bT=vec3(th.x*cos(E),sin(E),th.y*cos(E)), bU=cross(bT,bR), objectNormal=bT;
        float az=fract((atan(th.x,th.y)-iB.x)*mir/6.2831853+2.)*nAz, i0=floor(az); vCell=vec4(A.xy+vec2(i0,e)*A.z, A.x+mod(i0+1.,nAz)*A.z, smoothstep(.3,.7,az-i0));
        vLoc=vec4(position.x*mir*.5+.5,position.y*.5+.5,A.z,mir); vR=(viewMatrix*vec4(bR,0.)).xyz; vU=(viewMatrix*vec4(bU,0.)).xyz; vT=(viewMatrix*vec4(bT,0.)).xyz;
        vTint=vec4(seedTint(iB.y),1.); vMisc=vec3(1.,(B.y+position.y*B.z)*iA.w,0.);`)
      .replace('#include <begin_vertex>', 'vec3 transformed=iA.xyz+(vec3(0.,B.y*tall,0.)+bR*position.x*B.x+bU*position.y*mix(B.z,B.w,e)*tall)*(min(vFade.x,vFade.y)<=0.?0.:iA.w);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uCol, uNrm; varying vec4 vCell; varying vec4 vLoc; varying vec3 vR, vU, vT;' + FRAG)
      .replace('#include <lights_lambert_pars_fragment>', LIGHT)
      .replace('#include <map_fragment>', /* glsl */`
        vec2 lp=vLoc.xy*vLoc.z, dx=dFdx(lp), dy=dFdy(lp), at=vec2(ign(gl_FragCoord.yx+31.)<vCell.w?vCell.z:vCell.x,vCell.y)+lp; // two nearest views, mixed by dither
        vec4 tx=textureGrad(uCol,at,dx,dy), nx=textureGrad(uNrm,at,dx,dy); if(faded()||tx.a*(1.+.12*log2(max(max(length(dx),length(dy))*1024.,1.)))<.4) discard;
        gLeaf=step(.5,nx.a); gSky=gLeaf>.5?nx.a*2.-1.:nx.a*2.; diffuseColor.rgb*=tx.rgb*tx.rgb*mix(vec3(1.),vTint.rgb,gLeaf);`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 nl=nx.xyz*2.-1.; nl.x*=vLoc.w; vec3 normal=normalize(vR*nl.x+vU*nl.y+vT*nl.z), nonPerturbedNormal=normal; gFace=normal;')
      .replace('#include <emissivemap_fragment>', SURFACE);
  };
  return m;
}
