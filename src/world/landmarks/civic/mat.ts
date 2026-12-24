// The two materials every civic landmark shares: one procedural "wall" shader (windows, brick, tiles, glass, screens, shopfronts) and one sign atlas.
import * as THREE from 'three';
import { G } from '../../../core/shared';
import { GLASS_LIGHT, STREET_GLSL, shared } from '../../buildings/glass';
import { L } from '../../buildings/styles';
import { makeCanvas } from '../../canvas';
import { SCAN_GLSL } from '../../scans';

/** Surface kinds understood by the wall shader. Kinds marked [cell] take uv in cells, the rest take uv in metres. */
export const K = {
  WALL: 0, WIN: 1 /* [cell] punched window a×b of the cell */, CURT: 2 /* [cell] curtain wall, a = vision height, b = mullion width */, SHUT: 3 /* louvred shutter */,
  BRICK: 4, TILE: 5 /* roof tiles, a = gloss */, SCREEN: 6 /* [cell] LED wall */, STONE: 7 /* block joints, a,b = block size /4 m */, FINS: 8 /* vertical fins, a = pitch/4 m, b = dark share */,
  SHOP: 9 /* [cell] lit room behind glass, a,b = cell size /25.5 m */, ARCH: 10 /* [cell] round-headed window */, WATER: 11, PAVE: 12, BALC: 13 /* [cell] balcony floors, a = parapet share, b = fin share */,
  RAIL: 14 /* balusters */, SKIN: 15 /* [cell] faceted glass with LEDs */, METAL: 16 /* panel joints a×b /4 m, slight sheen */, LAMP: 17 /* glows at night */, LOUV: 18 /* [cell] sun-shade blades over glass, a = blade share */, FILM: 19 /* stretched translucent film, coloured light at night */,
} as const;
/** Glass tints, by index: 0 grey-blue, 1 deep blue, 2 green, 3 bronze, 4 pale silver, 5 near black, 6 teal, 7 warm grey */
const GLASS = [0x8fa6b8, 0x3d78c4, 0x6fa594, 0x8d7860, 0xc3d2da, 0x39424c, 0x649aa3, 0xa39c90];

const VERT = /* glsl */`
attribute vec4 aCol; attribute vec4 aW; attribute vec2 aUv;
varying vec4 vC; flat varying vec4 vW; varying vec2 vU; varying vec3 vPl; varying vec3 vNl; varying vec3 vEye;`;
const VERT_MAIN = /* glsl */`
vC = vec4(pow(aCol.rgb, vec3(2.2)), aCol.a); vW = aW; vU = aUv; vPl = position; vNl = normal; vEye = (modelMatrix * vec4(position, 1.)).xyz - cameraPosition;`;
const FRAG = /* glsl */`
uniform float uTime, uNight, uWet; uniform vec3 uGlass[8];
varying vec4 vC; flat varying vec4 vW; varying vec2 vU; varying vec3 vPl; varying vec3 vNl; varying vec3 vEye;
float cH(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float cN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(cH(i), cH(i+vec2(1,0)), f.x), mix(cH(i+vec2(0,1)), cH(i+vec2(1,1)), f.x), f.y); }
// share of the pixel (width f) covered by a bar of width w centred in every unit cell: never shimmers
float pl(float x, float w, float f){ f = max(f, 1e-4); float a = x-.5*f, b = x+.5*f, s = .5-.5*w; return clamp(((floor(b)-floor(a))*w + clamp(fract(b)-s, 0., w) - clamp(fract(a)-s, 0., w))/f, 0., 1.); }
float ln(float x, float w, float f){ return pl(x+.5, w, f); }
vec3 hue(float h){ return clamp(abs(fract(h+vec3(0,.6667,.3333))*6.-3.)-1., 0., 1.); }
vec3 cvCol, cvEmi, cvBump; float cvRough, cvMetal;
struct Pane { vec4 st; vec3 spec; vec3 wall; float gl; float lamp; }; Pane F;
#ifdef CIVIC_HI
precision highp sampler2DArray; uniform sampler2DArray uTex;
#define ST_NOISE(p, w) textureGrad(uTex, vec3(p, 0.), vec2(w,0.), vec2(0.,w)).a
${STREET_GLSL}
/** a scanned surface under the paint: m = metres on the wall, px = metres per pixel */
void skin(int k, vec3 mean, vec2 m, float px, float amt, float bump, vec3 T, vec3 B, inout vec3 c){
  vec2 u = m*vec2(1.,-1.), sx = dFdx(u), sy = dFdy(u); vec3 big = scanColorGrad(k, u*.19+.4, sx*.19, sy*.19).rgb/mean; vec3 tone = mix(vec3(1.), mix(vec3(dot(big,vec3(.33))), big, .5), amt*.5);
  if (px < .12) { float in2 = 1.-smoothstep(.05, .12, px); vec4 a4 = scanColorGrad(k, u, sx, sy), d4 = scanDetailGrad(k, u, sx, sy); tone *= mix(vec3(1.), a4.rgb/mean, amt*in2); cvBump += (T*d4.x-B*d4.y)*bump*in2; cvRough = mix(cvRough, clamp(cvRough+(d4.z-.85), .2, 1.), in2); }
  c *= clamp(tone, .35, 1.7); }
#endif
vec3 roomLight(vec2 id, out float on, float share){ float h = cH(id*1.7+3.1), k = cH(id+9.7); on = step(h, share)*(.25+.65*cH(id+21.)); return mix(vec3(1.,.62,.3), vec3(.72,.82,.9), step(.68, k)); }
void civic(){
  int kind = int(vW.x+.5); float a = vW.y/255., b = vW.z/255.; int wi = int(vW.w+.5); int pal = wi & 7; float sd = float(wi >> 3);
  vec3 c = vC.rgb, N = normalize(vNl), T = abs(N.y) > .98 ? vec3(1,0,0) : normalize(vec3(N.z, 0., -N.x));
  vec2 f = max(fwidth(vU), vec2(1e-4)); float ff = max(f.x, f.y), nearK = 1.-smoothstep(.25, .9, ff);
  cvEmi = vec3(0); cvBump = vec3(0); cvRough = .86; cvMetal = 0.; F.st = vec4(0); F.spec = vec3(0); F.wall = normalize((viewMatrix*vec4(N, 0.)).xyz); F.gl = 0.; F.lamp = 0.; float px = max(length(dFdx(vPl)), length(dFdy(vPl))), shopGl = 0.;
  float glass = 0.; vec3 tint = uGlass[pal]; vec2 id = floor(vU); bool plain = false; float on = 0.;
  if (kind == ${K.WALL}) plain = true;
  else if (kind == ${K.WIN} || kind == ${K.ARCH}) {
    vec2 p = fract(vU); float w, fr, bars;
    if (kind == ${K.ARCH}) { // sd = 8 * cell height / width
      float asp = sd/8.; vec2 q = vec2(p.x-.5, (p.y-.5)*asp); float r = .5*a, top = .5*b*asp-r; vec2 d2 = vec2(q.x, max(q.y-top, 0.)); float sdv = max(q.y > top ? length(d2)-r : abs(q.x)-r, -(q.y+.5*b*asp));
      float e = max(f.x, f.y*asp); w = clamp(.5-sdv/e, 0., 1.); fr = clamp(.5-(sdv+.045)/e, 0., 1.); if (ff > .6) { w = a*b*.92; fr = w*.8; }
      bars = max(pl(p.x, .05, f.x), pl(p.y*3., .1, f.y*3.)); }
    else { w = pl(vU.x, a, f.x)*pl(vU.y, b, f.y); fr = pl(vU.x, max(a-.1, a*.8), f.x)*pl(vU.y, max(b-.08, b*.85), f.y); bars = max(pl(p.x, .045, f.x), pl(p.y-.5+.5*b*.3, .035, f.y)); }
    fr *= 1.-bars*nearK; glass = fr;
    vec3 frame = min(c*1.12+.03, vec3(.92)); float sill = kind == ${K.WIN} ? pl(vU.x, a+.1, f.x)*pl(vU.y+.5*b+.035, .05, f.y) : 0.;
    c = mix(c, frame, clamp(w-fr+sill, 0., 1.)); plain = true;
    float curtain = step(cH(id+sd*7.), .35); tint = mix(tint, vec3(.75,.72,.66), curtain*.35*nearK); vec3 wl = roomLight(id+sd*13., on, .42); on = mix(.36, on, nearK); cvEmi += fr*wl*on*uNight*(1.1-.35*p.y*nearK);
    c = mix(c, c*.55, w*smoothstep(.5+.5*b-.12, .5+.5*b, p.y)*nearK*.8);
  } else if (kind == ${K.CURT} || kind == ${K.LOUV}) {
    vec2 p = fract(vU); float mx = ln(vU.x, b, f.x), my = ln(vU.y, b*.8, f.y); float vis = pl(vU.y-.5+.5*a, a, f.y); float m = max(mx, my);
    if (kind == ${K.LOUV}) { m = max(mx*.6, pl(vU.y*3., a, f.y*3.)); vis = 1.; }
    glass = 1.-m; vec3 spand = tint*.42; tint = mix(spand, tint, vis);
    bool whole = a > .985; // a = 1 means panes of one window, which share one lamp
    vec3 wl = roomLight(whole ? floor(vU/8.)*3.+sd*13. : vec2(floor(vU.x*.5), id.y)+sd*13., on, whole ? .62 : .34*(.5+.8*cH(vec2(id.y, sd)))); on = mix(.3, on, nearK); cvEmi += (1.-m)*vis*wl*on*uNight*mix(.8, .55+.6*p.y, nearK);
    cvBump += T*(cH(id+.5)-.5)*.05*nearK; cvBump.y += (cH(id+7.5)-.5)*.045*nearK;
  } else if (kind == ${K.SHUT}) {
    vec2 p = vU; float fr = max(ln(p.x, .24, f.x), ln(p.y, .1, f.y)); fr = max(fr, pl(p.y, .06, f.y)); float s = fract(p.y*14.); c *= mix(mix(.88, .62+.5*s, 1.-smoothstep(.2, .7, f.y*14.)), 1.06, fr); cvRough = .55;
  } else if (kind == ${K.BRICK}) {
    vec2 q = vU/vec2(.235, .077); q.x += .5*floor(mod(q.y, 2.)); vec2 g = fwidth(vU)/vec2(.235, .077); float m = max(ln(q.x, .05, g.x), ln(q.y, .14, g.y)); vec2 bi = floor(q);
    c *= .86+.26*cH(bi)*(1.-smoothstep(.4, 1.5, g.y))+.1*smoothstep(.4, 1.5, g.y); c = mix(c, vec3(.55,.5,.45), m*.55); plain = true;
  #ifdef CIVIC_HI
    c = vC.rgb; skin(SC_BRICK, SM_BRICK, vU/1.4, px, .95, .9, T, vec3(0,1,0), c);
  #endif
  } else if (kind == ${K.TILE}) {
    // the pattern goes before it is finer than the pixels: tilted rolls that small caught the sun one by one and crawled. What the rolls did to the light stays as roughness.
    float u = vU.x/.32, v = vU.y/.36, k1 = 1.-smoothstep(.1, .38, f.x/.32), k2 = 1.-smoothstep(.1, .38, f.y/.36), cu = sin(u*6.2832);
    c *= .86+.22*cN(vU*.6)+.16*(cH(floor(vec2(u, v)))-.5)*k2; c *= mix(.9, 1.-.38*smoothstep(.1, -1., cu), k1); c *= mix(.95, 1.-.34*smoothstep(.16, 0., fract(v)), k2); cvBump += T*cos(u*6.2832)*-.42*k1; float bend = .42*k1*6.2832*min(f.x/.32, .5), r0 = mix(.85, .56, a); cvRough = min(.9, sqrt(r0*r0+.6*bend*bend)); cvRough = mix(cvRough, .82, (1.-k1)*.8);
  #ifdef CIVIC_HI
    skin(SC_CONCRETE, SM_CONCRETE, vU/3.4, px, .55, .12, T, vec3(0,1,0), c); c *= 1.-.3*smoothstep(.45, .85, cN(vec2(vU.x*1.6, vU.y*.22)));
  #endif
  } else if (kind == ${K.SCREEN}) {
    vec2 q = fract(vU); float t = uTime/7.+sd*.37, n = floor(t), e = fract(t); float h = cH(vec2(n, sd)); vec3 A = hue(h)*.85+.01, B = hue(h+.3)*.55+.01;
    vec3 s = mix(A, B, smoothstep(0., 1., q.y+.3*sin(q.x*3.+uTime*.4))); float r = length((q-vec2(.3+.4*cH(vec2(n, 2.)), .5))*vec2(1.6, 1.)); s = mix(s, vec3(1.,.96,.86), smoothstep(.012, 0., abs(r-.18-.35*e)-.015)); s = mix(s, B.zxy+.15, smoothstep(.22, .2, r));
    float st = step(.5, fract(q.x*3.+q.y*2.-uTime*.15)); s = mix(s, s*1.25, st*step(.6, h)); s *= smoothstep(0., .04, e)*(1.-smoothstep(.96, 1., e))*.8+.2;
    vec2 d = vPl.y*vec2(0,1)*14.+vec2(dot(vPl.xz, T.xz)*14., 0.); float dk = 1.-smoothstep(.2, .7, max(fwidth(d.x), fwidth(d.y))); s *= mix(1., .55+.7*pl(d.x, .7, fwidth(d.x))*pl(d.y, .7, fwidth(d.y)), dk);
    c = vec3(.02); cvEmi += s*mix(.62, 1.1, uNight); cvRough = .4;
  } else if (kind == ${K.STONE}) {
    vec2 z = vec2(a, b)*4., q = vU/z; q.x += .5*floor(mod(q.y, 2.)); vec2 g = fwidth(vU)/z; float m = max(ln(q.x, .022/z.x, g.x), ln(q.y, .026/z.y, g.y)); c *= .93+.14*cH(floor(q))*(1.-smoothstep(.4, 1.5, ff)); c *= 1.-.42*m; plain = true;
  } else if (kind == ${K.METAL}) {
    vec2 z = vec2(a, b)*4., q = vU/z; vec2 g = fwidth(vU)/z; float m = max(ln(q.x, .02/z.x, g.x), ln(q.y, .02/z.y, g.y)); c *= .96+.08*cH(floor(q))*(1.-smoothstep(.4, 1.5, max(g.x, g.y))); c *= 1.-.4*m; cvRough = .42; cvMetal = .35; plain = true;
  } else if (kind == ${K.FINS}) {
    float p = a*4., s = pl(vU.x/p, 1.-b, f.x/p); c = mix(c*.16, c, s); cvRough = .5;
  } else if (kind == ${K.SHOP}) {
    vec2 cs = vec2(a, b)*25.5, p = fract(vU)*cs; vec3 V = normalize(vEye); float hs = cH(id+sd*5.); vec3 th = mix(vec3(1.,.86,.66), vec3(.82,.93,1.), step(.6, hs)); vec3 ac = mix(vec3(.5,.42,.34), hue(cH(id+sd*3.+.5))*.8+.08, .55); vec3 s;
  #ifdef CIVIC_HI
    vec3 d = vec3(dot(V, T), V.y, max(1e-3, -dot(V, N))); float D = 3.8+3.*hs; vec2 tt = (mix(vec2(0.), cs, step(0., d.xy))-p)/(d.xy+vec2(1e-5)); float tz = D/d.z, tm = min(tz, min(tt.x, tt.y)); vec3 h = vec3(p, 0.)+d*tm;
    float room = min(floor(cH(id*1.3+sd*5.+2.)*5.), 4.), w1 = px*1.5/2.6; vec2 gx = vec2(w1, 0.), gy = vec2(0., w1); // the same shop pictures as everywhere else in town: 2.6 m of wall, 3 m high, then plain bulkhead
    if (tm == tt.y) { if (d.y > 0.) { vec2 q = abs(fract(vec2(h.x/1.5, h.z/2.4))-.5); s = vec3(.42,.41,.39)*th+(1.-smoothstep(.07, .1, q.x))*(1.-smoothstep(.36, .4, q.y))*1.7*th*nearK; } else { vec2 q = abs(fract(h.xz/.6)-.5); float e = px*2.5+.012; s = mix(vec3(.36,.33,.29), vec3(.22,.18,.14), step(.5, fract(hs*7.)))*(1.-.25*step(.5-e, max(q.x, q.y))*smoothstep(.2, .03, e))*th; vec2 lp = abs(fract(vec2(h.z/2.4, h.x/1.5))-.5); s += .16*smoothstep(.3, 0., lp.y)*smoothstep(.3, 0., lp.x-.3)*th; } }
    else { bool bk = tm == tz; float along = (bk ? h.x : h.z)/2.6+cH(id+sd)*3.+(bk ? 0. : step(0., d.x)*7.), ly = room+(cH(vec2(floor(along), sd)+id*3.) > .5 ? ${L.x_shop0 - L.r_shop0}. : 0.); vec3 pic = textureGrad(uTex, vec3(along, min(h.y/3., .985), ${L.r_shop0}.+ly), gx, gy).rgb;
      if (h.y > 3.) pic = mix(mix(ac, vec3(dot(ac, vec3(.33))), .6), vec3(.5,.48,.44), .7)*(1.-.35*smoothstep(3.25, 3., h.y))*(.7+.3*smoothstep(cs.y, 3.2, h.y)); s = pic*th*1.25*(bk ? 1. : .72); float cr = bk ? min(h.x, cs.x-h.x) : D-h.z; s *= mix(.55, 1., smoothstep(-.1, .7, cr))*mix(.7, 1., smoothstep(0., .5, h.y)); }
    s *= 1.15-.55*h.z/D;
    { float D3 = min(1.5, D*.3), t3 = D3/d.z; if (t3 < tm) { vec2 q = p+d.xy*t3, mu = vec2(q.x/2.7+cH(id+4.), q.y/2.75); if (mu.y > 0. && mu.y < 1. && cH(floor(mu.xx)+id+.7) < .8) { float mk = room == 1. ? 1. : room == 2. ? 3. : cH(floor(mu.xx)+id+.2) > .5 ? 0. : 2.; vec4 m4 = textureGrad(uTex, vec3(mu, ${L.m_0}.+mk), gx, gy); s = mix(s, m4.rgb*th*1.3, smoothstep(.25, .42, m4.a)); } } }
  #else
    s = mix(th*.6, ac, .35+.3*step(.5, fract(p.x*.7)))*(.75+.35*step(cs.y*.62, p.y));
  #endif
    s = mix(mix(th*.5, ac, .12)*.55, s, nearK); float m = max(ln(vU.x, .1/cs.x, f.x), ln(vU.y, .16/cs.y, f.y)); m = max(m, pl(vU.x, .05/cs.x, f.x)*.8*step(p.y, cs.y*.99));
    c = mix(vec3(.035), c, m); cvEmi += s*(1.-m)*mix(vec3(.3), vec3(.72,.62,.5), uNight); cvRough = mix(.06, .5, m); shopGl = 1.-m;
  } else if (kind == ${K.WATER}) {
    float n = cN(vec2(dot(vPl.xz, T.xz)*3., vPl.y*1.3+uTime*5.))*.6+cN(vec2(dot(vPl.xz, T.xz)*9., vPl.y*2.6+uTime*9.))*.4; if (N.y > .5) n = .25+.5*cN(vPl.xz*1.4+uTime*.7); c = mix(c, vec3(.95), smoothstep(.35, .8, n)); cvRough = .15; cvBump += vec3(cN(vPl.xz*2.+uTime)-.5, 0., cN(vPl.zx*2.-uTime)-.5)*.35; cvEmi += c*uNight*.35;
  } else if (kind == ${K.PAVE}) {
    vec2 q = vU/.6; vec2 g = f/.6; float m = max(ln(q.x, .025, g.x), ln(q.y, .025, g.y)); c *= .92+.14*cH(floor(q))*(1.-smoothstep(.5, 1.5, ff)); c *= 1.-.3*m; c *= 1.-.35*uWet*step(.5, N.y); cvRough = mix(.85, .25, uWet*step(.5, N.y)); plain = true;
  } else if (kind == ${K.BALC}) {
    float slab = pl(vU.y-.5+.5*a, a, f.y), fin = ln(vU.x, b, f.x); vec2 p = fract(vU); float s = max(slab, fin); vec3 wl = roomLight(id+sd*13., on, .45); on = mix(.36, on, nearK);
    float door = pl(vU.x, .62, f.x); vec3 rec = mix(c*.34, tint*.12, door*.8)*mix(1., 1.25-.75*smoothstep(a, 1., p.y), nearK); c = mix(rec, c, s); glass = (1.-s)*door*.55; tint *= .6; cvEmi += (1.-s)*door*wl*on*uNight*.95;
    c *= 1.-.25*s*pl(vU.y-.5+a, .05, f.y);
  } else if (kind == ${K.RAIL}) {
    float s = pl(vU.x/.26, .55, f.x/.26); c = mix(c*.3, c, s); 
  } else if (kind == ${K.SKIN}) {
    vec2 q = vec2(vU.x+vU.y, vU.x-vU.y), g = fwidth(q); float m = max(ln(q.x, .07, g.x), ln(q.y, .07, g.y)); m = max(m, ln(vU.y*2., .05, f.y*2.)); vec2 qi = floor(q)+vec2(step(fract(q.y), fract(q.x))*.5); glass = (1.-m)*.92;
    float hs = cH(qi+sd); tint = mix(tint, vec3(.9,.95,1.), .35*hs); cvBump += T*(cH(qi+1.5)-.5)*.16*nearK; cvBump.y += (cH(qi+7.5)-.5)*.16*nearK;
    float w = .5+.5*sin(vU.x*.33+uTime*.35+sin(vU.y*.5-uTime*.2)*1.4); vec3 led = mix(hue(.08*sin(uTime*.05)+.62+.32*w), vec3(1.,.8,.55), .25); cvEmi += led*uNight*(.18+.75*w*w)*(1.-m)*(.55+.6*hs);
  } else if (kind == ${K.FILM}) {
    float m = ln(vU.x/2.2, .05, f.x/2.2), w = .5+.5*sin(vPl.x*.06+vPl.z*.05+uTime*.3); c = mix(c, c*.7, m); cvEmi += c*.26*(1.-uNight)+hue(.52+.36*w)*uNight*(.35+.35*w)*(1.-m); cvRough = .5;
  } else if (kind == ${K.LAMP}) { cvEmi += c*(.12+uNight*2.2); }
  if (plain) { // rain streaks and ground grime, strongest on pale walls
    float t = dot(vPl.xz, T.xz), up = step(.7, abs(N.y)), w = (1.-up)*(1.-glass);
  #ifdef CIVIC_HI
    vec2 m2 = up > .5 ? vPl.xz : vec2(t, vPl.y); vec3 c0 = c;
    if (kind == ${K.STONE}) skin(SC_GRANITE, SM_GRANITE, m2/2.3, px, .4, .3, T, vec3(0,1,0), c); else if (kind == ${K.METAL}) skin(SC_CONCRETE, SM_CONCRETE, m2/5., px, .2, .0, T, vec3(0,1,0), c); else if (kind == ${K.PAVE} || up > .5) skin(SC_CONCRETE, SM_CONCRETE, m2/2.7, px, .7, .5, T, up > .5 ? vec3(0,0,-1) : vec3(0,1,0), c); else if (kind != ${K.BRICK}) skin(SC_PLASTER, SM_PLASTER, m2/2., px, .65, .55, T, vec3(0,1,0), c);
    c = mix(c, c0, glass); vec2 r1 = vec2(px/1.35, 0.); float runs = textureGrad(uTex, vec3(t/1.35, vPl.y/11., 0.), r1, r1.yx*.12).g, pat = textureGrad(uTex, vec3(t/9., vPl.y/6., 0.), r1*.15, r1.yx*.2).a;
    c *= mix(vec3(1.), vec3(.55,.54,.48), w*(.45*smoothstep(.35, .95, runs)*smoothstep(.35, .75, pat)+.1*pat)); c = mix(c, c*vec3(.66,.65,.58), w*(1.-smoothstep(0., 1.1+.8*runs, vPl.y))*.8); c *= 1.-up*.2*pat;
  #else
    float n = cN(vec2(t*1.3, vPl.y*.07)), m = cN(vec2(t*.23, vPl.y*.31)+4.);
    c *= 1.-w*(.2*smoothstep(.55, .95, n)*smoothstep(.2, .8, m)+.07*m); c = mix(c, c*vec3(.72,.7,.64), w*(1.-smoothstep(0., 1.1+.6*n, vPl.y))*.7); c *= 1.-up*.14*cN(vPl.xz*.4);
  #endif
  }
#ifdef CIVIC_HI
  if (max(glass, shopGl) > .02) { // the street opposite, bent a little by every sheet
    vec3 V = normalize(vEye); if (kind == ${K.CURT} || kind == ${K.WIN}) { vec2 q = fract(vU)-.5; cvBump += (T*(q.x*.02+.004*sin(q.y*6.+id.x))+vec3(0,1,0)*(q.y*.02+.004*sin(q.x*5.+id.y)))*nearK; }
    vec3 Nb = normalize(N+cvBump*step(.02, glass)); float nv = clamp(-dot(V, Nb), 0., 1.), fz = pow(1.-nv, 5.); F.st = street(vPl, reflect(V, Nb), normalize(vec3(N.x, 0., N.z)+vec3(1e-4,0.,0.)), px, F.lamp); F.gl = max(glass, shopGl);
    if (shopGl > glass) { F.spec = vec3(.11+.89*fz); cvEmi *= mix(vec3(1.), vec3(.86,.92,.88)*(1.-F.spec.r), shopGl); } else { F.spec = mix(tint*.8, vec3(1.), fz); c = mix(c, tint*.3, glass); cvRough = mix(cvRough, .07, glass); cvMetal = mix(cvMetal, .78, glass); }
  }
#else
  if (glass > 0.) { // the sky map has no city in it: darken what the glass would see of the buildings opposite
    vec3 V = normalize(vEye), Rf = reflect(V, normalize(N+cvBump)); float az = atan(Rf.z, Rf.x)*5.+dot(vPl.xz, T.xz)*.02, sk = .06+.3*cH(vec2(floor(az*1.7), 3.))*step(.25, cH(vec2(floor(az*1.7), 8.)))+.12*cH(vec2(floor(az*4.3), 5.)); float city = 1.-smoothstep(sk-.012, sk+.012, Rf.y); tint *= mix(1.12, .34+.12*cN(vec2(az*22., Rf.y*60.)), city*smoothstep(-.5, .0, Rf.y+.3));
    c = mix(c, tint*.75, glass); cvRough = mix(cvRough, .07, glass); cvMetal = mix(cvMetal, .78, glass); }
#endif
  float fl = vC.a*uNight; if (fl > 0.) { // warm uplighters every 3.6 m along the wall over a soft wash, each side a little different
    float t = dot(vPl.xz, T.xz), y = max(vPl.y, 0.), turn = fwidth(t)/(length(fwidth(vPl.xz))+1e-4), cone = mix(pow(.5+.5*cos(t*1.745), 1.+5.*exp(-y*.22)), .4, smoothstep(1.5, 3., turn))*exp(-y*.1); // round columns turn too fast for the pattern: even light there
    cvEmi += c*(1.-glass)*fl*vec3(1.,.74,.44)*(.12+.3*exp(-y/22.)+.85*cone)*(.82+.18*sin(atan(N.x, N.z)*1.+.8))*clamp(1.-N.y*1.2, .0, 1.5); }
  cvCol = c;
}`;

const cache: Record<string, THREE.MeshStandardMaterial> = {};
/** The one opaque material. High tiers get rooms behind shop glass. */
export function wallMat(hi: boolean): THREE.MeshStandardMaterial {
  const key = hi ? 'hi' : 'lo'; if (cache[key]) return cache[key];
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }); if (hi) m.defines = { ...m.defines, CIVIC_HI: '' };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { ...shared, uTime: G.uTime, uNight: G.uNight, uWet: G.uWet, uGlass: { value: GLASS.map((h) => new THREE.Color(h)) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT).replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT_MAIN);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + (hi ? SCAN_GLSL : '#define LOWQ\n') + FRAG)
      .replace('#include <color_fragment>', 'civic(); diffuseColor.rgb = cvCol;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = cvRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cvMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(cvBump, 0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += cvEmi;').replace('#include <aomap_fragment>', '#include <aomap_fragment>' + GLASS_LIGHT);
  };
  m.customProgramCacheKey = () => 'civic-wall-' + key;
  return (cache[key] = m);
}

// ---------------------------------------------------------------- signs
interface Sign { w: number; h: number; x: number; y: number; draw(c: CanvasRenderingContext2D, w: number, h: number): void }
const signs: Sign[] = []; const A = 1024;
/** Register a drawing in the shared atlas (call at module load). Returns its number for Kit.sign. */
export function art(w: number, h: number, draw: Sign['draw']): number { signs.push({ w, h, x: 0, y: 0, draw }); return signs.length - 1; }
/** Register one line of text. No bg = letters only. */
export function text(t: string, w: number, h: number, fg = '#fff', bg = '', font = '700 %px Arial, Helvetica, sans-serif', pad = 0.12): number {
  return art(w, h, (c) => {
    if (bg) { c.fillStyle = bg; c.fillRect(0, 0, w, h); } c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let s = h * (bg ? 0.66 : 0.9); c.font = font.replace('%', s.toFixed(1)); const m = c.measureText(t).width, room = w * (1 - pad);
    if (m > room) { s *= Math.max(room / m, 0.72); c.font = font.replace('%', s.toFixed(1)); } c.fillText(t, w / 2, h * 0.54, room);
  });
}
export function signRect(i: number) { layout(); const s = signs[i]; return { u0: (s.x + 0.5) / A, v0: 1 - (s.y + s.h - 0.5) / A, u1: (s.x + s.w - 0.5) / A, v1: 1 - (s.y + 0.5) / A, asp: s.w / s.h }; }
let laid = 0;
function layout() {
  if (laid === signs.length) return; laid = signs.length; let x = 0, y = 0, row = 0;
  for (const s of [...signs].sort((p, q) => q.h - p.h || q.w - p.w)) { if (x + s.w > A) { x = 0; y += row + 3; row = 0; } s.x = x; s.y = y; x += s.w + 3; row = Math.max(row, s.h); }
  if (y + row > A) console.error('civic sign atlas is full', y + row);
}
let sm: THREE.MeshStandardMaterial | null = null;
export function signMat(): THREE.MeshStandardMaterial {
  if (sm) return sm; layout();
  const cv = makeCanvas(A, A); const c = cv.getContext('2d')!;
  for (const s of signs) { c.save(); c.translate(s.x, s.y); c.beginPath(); c.rect(0, 0, s.w, s.h); c.clip(); s.draw(c, s.w, s.h); c.restore(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  sm = new THREE.MeshStandardMaterial({ color: 0xdedede, map: t, emissiveMap: t, emissive: 0xffffff, roughness: 0.5, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide, forceSinglePass: true /* flat */ });
  sm.onBeforeCompile = (s) => { s.uniforms.uNight = G.uNight; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNight;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= .9 * uNight;'); };
  sm.customProgramCacheKey = () => 'civic-sign';
  return sm;
}
