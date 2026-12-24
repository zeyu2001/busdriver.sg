// What every pane in town has in common: the street opposite as glass mirrors it, and the pictures that walls of different makers share.
import type * as THREE from 'three';

/** Filled when the shells are made; landmarks have no renderer at hand, so they borrow the pictures from here. */
export const shared = { uTex: { value: null as THREE.Texture | null }, tScanC: { value: null as THREE.Texture | null }, tScanD: { value: null as THREE.Texture | null } };

/** Needs ST_NOISE(vec2 p, float w): soft noise 0..1 at p, w = width of a pixel in the same units.
 *  street(): the far side of the road, 17 m away, met by the mirrored look R from P on a wall facing N. rgb = its colour (light it like any wall), a = 0 where the sky is above it. px = metres per pixel on the wall. lamp = share of light from windows at night. */
export const STREET_GLSL = /* glsl */`
float stH(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec4 street(vec3 P, vec3 R, vec3 N, float px, out float lamp){
  float t = min(17./max(dot(R,N), .05), 120.), u = dot(P.xz+R.xz*t, vec2(-N.z,N.x))+floor(N.x*7.+N.z*13.)*37., y = P.y+R.y*t, w = px*(1.+t*.09); lamp = 0.;
  float k = floor(u/11.), h = stH(vec2(k,3.)), h2 = stH(vec2(k,8.)), H = 7.+24.*h*h+5.*h2, e = w+.05;
  vec3 c = mix(vec3(.5,.45,.37), mix(vec3(.3,.34,.35), vec3(.46,.33,.26), step(.6,h2)), step(.42,h))*(.75+.4*stH(vec2(k,5.)));
  vec2 g = vec2(u/1.7, y/3.3), f = abs(fract(g)-.5); float win = (1.-smoothstep(.3-w,.3+w,f.x))*(1.-smoothstep(.26-w*.5,.26+w*.5,f.y)), far = smoothstep(.25,1.1,w);
  win = mix(win, .3, far); float on = mix(step(.62, stH(floor(g)+3.)), .38, far), shop = 1.-smoothstep(3.3-e, 3.3+e, y);
  c = mix(c*(.86+.2*smoothstep(0.,12.,y)), vec3(.07,.085,.09), win*.85); c = mix(c, vec3(.12,.1,.085)*(.6+.9*stH(vec2(floor(u/2.6),1.))), shop*.85); lamp = max(win*on*.45, shop*.8*step(.25, stH(vec2(floor(u/2.6),2.))));
  float n = ST_NOISE(vec2(u*.075, y*.09), w*.08), n2 = ST_NOISE(vec2(u*.4, y*.45)+.3, w*.45), crown = 1.-pow(abs(y-6.6)/4.2, 2.)*.5-abs(fract(u/9.3)-.5)*1.1, tr = smoothstep(.28,.42, crown*.62+(n-.5)*.7+(n2-.5)*.5-.02);
  c = mix(c, vec3(.045,.075,.02)*(.5+1.5*n2), tr); lamp *= 1.-tr;
  float sky = smoothstep(H-e, H+e, y)*(1.-tr), road = 1.-smoothstep(-e, e, y); c = mix(c, vec3(.13,.125,.115), road); lamp *= 1.-road;
  return vec4(c, 1.-sky); }
`;
/** Goes after the lights: F.st = street(), F.gl = how much of the pixel is glass, F.spec = how much of the mirrored light comes back, F.lamp. Lets the far side stand in the same daylight as everything else. */
export const GLASS_LIGHT = /* glsl */`
#ifndef LOWQ
if (F.gl > .01) {
  vec3 opp = irradiance*RECIPROCAL_PI;
  #if NUM_DIR_LIGHTS > 0
  opp += directionalLights[0].color*(max(0., -dot(directionalLights[0].direction, F.wall))*.8+.06)*RECIPROCAL_PI;
  #endif
  vec3 seen = mix(radiance, F.st.rgb*opp+F.lamp*uNight*vec3(1.,.72,.42)*.5, F.st.a);
  reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, seen*F.spec, F.gl);
}
#endif
`;
