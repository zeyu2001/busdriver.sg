// Changes to three's shader chunks, made once when this module loads:
// 1. fog becomes aerial haze: added in linear light before tone mapping, coloured by direction to the sun, thinner with height;
// 2. the "Custom" tone curve;
// 3. shadow map edges fade, and a second, wide directional shadow map takes over beyond the near one.
import * as THREE from 'three';

/** How deep the box is that the sun's shadow map covers, in metres. */
export const DEPTH = 1100;

/** vec4[4]: [0] haze colour, density at sea level | [1] haze colour towards the sun, height falloff | [2] sun direction, night glow | [3] haze colour higher up, how much of it.
 *  A plain Float32Array on purpose: three copies uniform values per material but passes unknown objects by reference, so one write reaches all. */
export const HAZE = new Float32Array(16);
export const uHaze = { value: HAZE };

export const HAZE_GLSL = /* glsl */`
uniform vec4 uHaze[4];
vec3 hazeColor(vec3 d){
  float s=dot(d,uHaze[2].xyz)*.5+.5; s*=s; float s4=s*s*s;
  return mix(mix(uHaze[0].rgb,uHaze[1].rgb,s4*(.55+.45*s4)),uHaze[3].rgb,uHaze[3].w*smoothstep(.0,.26,d.y));
}
/** Share of light left after the haze: multiply additive glows by it. */
float hazeKeep(vec3 ray){ float l=length(ray), x=uHaze[1].w*ray.y, f=abs(x)<1e-3?1.:(1.-exp(-x))/x; return exp(-uHaze[0].w*max(l-25.,0.)*f*exp(-uHaze[1].w*max(cameraPosition.y,0.))); }
vec3 applyHaze(vec3 c,vec3 ray){
  float l=length(ray); vec3 d=ray/max(l,1e-3);
  float k=uHaze[1].w, x=k*ray.y; float f=abs(x)<1e-3?1.:(1.-exp(-x))/x;
  float od=uHaze[0].w*max(l-25.,0.)*f*exp(-k*max(cameraPosition.y,0.));
  vec3 T=exp(-od*vec3(.88,1.,1.16));
  return c*T+hazeColor(d)*(1.-T);
}`;

const C = THREE.ShaderChunk as Record<string, string>;
function swap(chunk: string, from: string | RegExp, to: string | ((...m: string[]) => string)) {
  const s = C[chunk], n = s.replace(from, to as string);
  if (n === s) console.error('sky: three.js chunk changed, patch failed:', chunk);
  C[chunk] = n;
}

C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vHazeRay;\n#endif\n';
C.fog_vertex = '#ifdef USE_FOG\n vHazeRay = mvPosition.xyz * mat3( viewMatrix );\n#endif\n'; // camera to vertex, in world axes
C.fog_pars_fragment = `#ifdef USE_FOG
#define HAZE
varying vec3 vHazeRay;
#define vFogDepth length( vHazeRay )
uniform vec3 fogColor;
${HAZE_GLSL}
#endif
`;
C.tonemapping_fragment = `#if defined( USE_FOG )
 gl_FragColor.rgb = applyHaze( gl_FragColor.rgb, vHazeRay );
 #define HAZE_DONE
#endif
` + C.tonemapping_fragment;
C.fog_fragment = '#if defined( USE_FOG ) && ! defined( HAZE_DONE )\n gl_FragColor.rgb = applyHaze( gl_FragColor.rgb, vHazeRay );\n#endif\n';
for (const lib of [THREE.UniformsLib.fog, ...Object.values(THREE.ShaderLib).map((l) => l.uniforms)] as Record<string, THREE.IUniform>[]) if (lib.fogColor) lib.uHaze = uHaze;

// With the camera steps of post.ts the street is stored on this curve, straight and then a soft shoulder, which load() undoes exactly.
const STORE = /* glsl */`vec3 store(vec3 x){ return mix(x,1.-.468*exp(-2.1368*(x-.532)),step(.532,x)); }`;
/** Stored picture (sRGB on top of store()) back to light. The last shades before white stand for lamps and the sun: they open up again. */
export const LOAD_GLSL = /* glsl */`
vec3 load(vec3 s){ s=clamp(s,0.,.9995); vec3 y=mix(s/12.92,pow((s+.055)/1.055,vec3(2.4)),step(.04045,s)); y=min(y,vec3(.9985));
  vec3 x=mix(y,.532-log((1.-y)/.468)/2.1368,step(.532,y)); return x+pow(x/3.2,vec3(6.))*5.; }`;
// Straight middle, firm toe, soft shoulder (after Uchimura's curve): crisp shadows and clean whites, where AgX left tropical noon grey.
// A little channel mixing first lets lamps and the low sun burn to white rather than to flat yellow.
const CURVE = /* glsl */`
vec3 curve(vec3 x){
  float l=dot(x,vec3(.3,.55,.15)); x=mix(x,vec3(l),.05+.20*exp(-l*13.)); // the toe would otherwise turn dusk shade violet
  vec3 toe=.22*pow(x/.22,vec3(1.30)), sh=1.-.468*exp(-2.1368*(x-.532)), w0=1.-smoothstep(0.,.22,x), w2=step(.532,x);
  return clamp(toe*w0+x*(1.-w0-w2)+sh*w2,0.,1.); }`;
/** Light to screen colour: tone curve, a photographer's colours (greens towards olive, less paint-box), a little darker in the corners. */
export const TONE_GLSL = /* glsl */`
${CURVE}
vec3 film(vec3 x,vec2 uv){
  float l=dot(x,vec3(.3,.55,.15)); vec3 c=mix(vec3(l),x,.90);
  float green=clamp((c.g-max(c.r,c.b))/max(c.g,1e-3),0.,1.); c=mix(c,vec3(l)*vec3(.98,1.04,.80),green*.38); // leaves and the bus
  c=curve(c); vec2 e=uv-.5; c*=1.-.42*dot(e,e)*dot(e,e)*4.;
  return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c)); }`;
/** Before any shader is made: stored = post.ts will finish the picture; else each shader finishes its own. */
export function setTone(stored: boolean) { C.tonemapping_pars_fragment = PARS.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', stored ? STORE + '\nvec3 CustomToneMapping(vec3 color){ return any(isnan(color))?vec3(0.):store(max(color*toneMappingExposure,0.)); }' : CURVE + '\nvec3 CustomToneMapping(vec3 color){ return curve(max(color*toneMappingExposure,0.)); }'); }
const PARS = C.tonemapping_pars_fragment; setTone(false);

// The sun is a disc: a leaf ten metres up throws a blurred spot, a kerb a sharp edge. Three wide looks at the map from a little nearer the sun tell how far up the shade comes from, and seven taps blur by that much.
// Those three stand still: turned from pixel to pixel like the seven, they gave each pixel its own width of blur, and soft edges were full of specks. The seven turn by a third of a circle at most, which is enough to hide their rings.
// Then a fade at the border of the map, so its end is never a hard line on the road.
swap('shadowmap_pars_fragment', /vec2 radius = shadowRadius \* texelSize;([\s\S]*?)shadow = \([\s\S]*?\) \* 0\.2;\s*\}\s*return mix\( 1\.0, shadow, shadowIntensity \);/, (_m: string, phi: string) => `vec2 radius = shadowRadius * texelSize;${phi}
				float metre = 1.0 / ${DEPTH.toFixed(1)}, far1 = 0.0, far2 = 0.0; // of the depth of the box
				#if defined( SOFT_SUN )
				if ( shadowMapSize.x > SOFT_SUN ) { for ( int i = 0; i < 3; i ++ ) { vec2 o = shadowCoord.xy + vogelDiskSample( i, 3, 0.6 ) * texelSize * 6.0; far1 += 1.0 - texture( shadowMap, vec3( o, shadowCoord.z - 2.5 * metre ) ); far2 += 1.0 - texture( shadowMap, vec3( o, shadowCoord.z - 8.0 * metre ) ); }
					radius = texelSize * ( shadowRadius + far1 * 0.75 + far2 * 1.35 ); }
				shadow = 0.0; for ( int i = 0; i < 7; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 7, phi * 0.35 ) * radius, shadowCoord.z ) ); shadow /= 7.0;
				#else
				shadow = 0.0; for ( int i = 0; i < 5; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 5, phi ) * radius, shadowCoord.z ) ); shadow *= 0.2;
				#endif
				vec2 rim = min( shadowCoord.xy, 1.0 - shadowCoord.xy );
				shadow = mix( 1.0, shadow, smoothstep( 0.0, 0.05, min( rim.x, rim.y ) ) );
			}
			return mix( 1.0, shadow, shadowIntensity );`);
/** Before any shader is made: blur the sun's shadow by distance (all but the smallest devices). `size` = that map; the wide one behind it stays as it is. */
export function softSun(size: number) { C.shadowmap_pars_fragment = `#define SOFT_SUN ${(size - 1).toFixed(1)}\n` + C.shadowmap_pars_fragment; }
// Directional light 1 (if it casts) is the wide map of light 0: it adds no light, only shade where the near map has faded out.
swap('lights_fragment_begin', /directionalLight = directionalLights\[ i \];([\s\S]*?)#pragma unroll_loop_end/, ((_m: string, body: string) => `
		#if ! defined( USE_SHADOWMAP ) || NUM_DIR_LIGHT_SHADOWS < 2 || UNROLLED_LOOP_INDEX != 1
		directionalLight = directionalLights[ i ];
${body.replace(/RE_Direct\( directLight/, `#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && UNROLLED_LOOP_INDEX == 0
		if ( receiveShadow ) {
			vec3 nearC = vDirectionalShadowCoord[ 0 ].xyz; vec2 nearR = min( nearC.xy, 1.0 - nearC.xy );
			float away = 1.0 - smoothstep( 0.0, 0.05, min( nearR.x, nearR.y ) );
			if ( away > 0.0 ) directLight.color -= directionalLight.color * away * ( 1.0 - getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, 1.0, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ) );
			directLight.color = max( directLight.color, vec3( 0.0 ) );
		}
		#endif
		RE_Direct( directLight`).replace(/\}\s*$/, '')}
		#endif
	}
	#pragma unroll_loop_end`));
