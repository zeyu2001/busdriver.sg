// Shared by ground and water: rings that raindrops make.
export const RIPPLES = /* glsl */`
vec3 hash32(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
/** xy = slope, z = white fleck where a drop just hit */
vec3 rings(vec2 p,float t,float amount){
  vec2 i=floor(p); vec3 h=hash32(i+7.); float ph=t*(.9+.5*h.z)+h.z*17.; vec3 g=hash32(i+floor(ph)*3.7); if(g.z>amount) return vec3(0.);
  float a=fract(ph); vec2 q=p-i-(.34+.32*g.xy); float d=length(q),r=a*.33, x=(d-r)*(38.-16.*a);
  float w=sin(x*2.2)*exp(-x*x*.55)*(1.-a)*(1.-a); return vec3(q/max(d,1e-3)*w, smoothstep(.10,.0,a)*smoothstep(.045,.0,d)); }
`;
