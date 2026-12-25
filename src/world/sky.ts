// Sky, sun, moon, clouds, haze, weather, exposure and the light they give. The numbers for times of day are in atmos/palette.ts, for weather in weather.ts.
import * as THREE from 'three';
import { G, clamp, damp, lerp } from '../core/shared';
import type { Ctx, EnvState, Quality, System } from '../core/types';
import { HAZE } from './atmos/haze';
import { Clouds } from './atmos/clouds';
import { whenLinked } from './atmos/gpu';
import { createDome } from './atmos/dome';
import { moonAt, sunAt, tones } from './atmos/palette';
import { Shadows } from './atmos/shadow';
import { Lightning, MOODS, Rain, mixMood, type Mood, type WeatherKind } from './weather';
export { FAR_SHADOW_LAYER } from './atmos/shadow';
export type { WeatherKind } from './weather';

export interface Sky extends System {
  env: EnvState;
  sun: THREE.DirectionalLight;
  setHour(h: number): void;
  setWeather(w: WeatherKind, now?: boolean): void;
  weather: WeatherKind;
  focus(p: THREE.Vector3): void;
  /** Called at the flash; the sound should follow dist / 343 seconds later. dist in metres. */
  onThunder(fn: (dist: number) => void): void;
  /** No rain inside this box (the bus). m = the box's world matrix, half = half sizes. null = none. */
  shelter(m: THREE.Matrix4 | null, half?: THREE.Vector3): void;
  /** Redraw the wide shadow map, after buildings were added. */
  refreshFarShadows(): void;
  /** Lightning now. */
  strike(): void;
}
const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const EASE = 20;

export function createSky(scene: THREE.Scene, r: THREE.WebGLRenderer, camera: THREE.Camera, q: Quality): Sky {
  r.toneMapping = THREE.CustomToneMapping; r.shadowMap.enabled = q.shadowSize > 0; r.shadowMap.type = THREE.PCFShadowMap;
  const env: EnvState = { hour: 10, night: 0, rain: 0, wet: 0, sunDir: new THREE.Vector3(0, 1, 0) };
  const mood: Mood = { ...MOODS.clear }, from: Mood = { ...mood }; let ease = 1, weather: WeatherKind = 'clear', hour = 10, fresh = true, linked = false, envRest = 0;
  const clouds = new Clouds(r, q), dome = createDome(r, q, clouds.u, { uTime: G.uTime, uNight: { value: 0 } }), shadows = new Shadows(scene, q), rain = new Rain(q, dome.u.tSoft.value as THREE.Texture);
  const thunder: ((d: number) => void)[] = [], bolt = new Lightning((d) => thunder.forEach((f) => f(d)));
  const sunDir = dome.u.uSun.value as THREE.Vector3, moonDir = dome.u.uMoon.value as THREE.Vector3, tone = dome.tone, T = { ...tone }, light = new THREE.Vector3(), rainLight = new THREE.Vector3();
  const at = new THREE.Vector3(NaN), camPos = new THREE.Vector3(), sheet = dome.u.uVeil.value as THREE.Vector4, storm = dome.u.uStorm.value as THREE.Vector4, from2 = new THREE.Vector2(-0.8, 0.6).normalize();
  storm.x = from2.x; storm.y = from2.y;
  scene.background = null; scene.environment = dome.env; scene.fog = new THREE.FogExp2(0xbfd0dc, 0.0003); scene.add(dome.mesh, rain.group);

  // the first panorama and environment map are drawn when their shaders are there; until then the sky is empty
  void whenLinked(Promise.all([clouds.linked, dome.linked]), () => { linked = true; if (!fresh) snap(); });

  /** All colours and strengths from hour + mood. Cheap: a few dozen multiplications. */
  function paint() {
    sunAt(hour, sunDir); moonAt(hour, moonDir); const el = Math.asin(sunDir.y) * 57.2958; tones(el, T);
    env.hour = hour; env.night = 1 - smooth(-5.5, 3, el); dome.u.uNight.value = env.night;
    const day = T.cloudTop.y / 0.6, m = mood, grey = (T.cloudTop.x * 0.35 + T.cloudTop.y * 0.4 + T.cloudTop.z * 0.25) * 1.12 + env.night * 0.10;
    const v = grey * m.veilLight; sheet.set(v * lerp(0.98, 1.13, env.night), v * lerp(1, 0.97, env.night), v * lerp(1.06, 0.88, env.night), m.veil); storm.z = m.shelf; storm.w = m.cirrus;
    // city glow makes low cloud at night a warm grey
    // dull weather pulls the colours of the air towards wet slate
    const d = m.dull, hz = v * lerp(1.12, 1.42, m.shelf); T.haze.lerp(light.set(hz * lerp(0.95, 1.1, env.night), hz * lerp(1, 0.96, env.night), hz * lerp(1.01, 0.87, env.night)), d); T.hazeSun.lerp(light.set(hz * lerp(1, 1.1, env.night), hz * lerp(1.01, 0.96, env.night), hz * lerp(0.97, 0.87, env.night)), d); T.zenith.multiplyScalar(1 - 0.5 * d); T.band.multiplyScalar(1 - d);
    T.cloudSun.multiplyScalar(lerp(1, 0.12, clamp(1 - m.sun, 0, 1) * d)); T.cloudTop.multiplyScalar(lerp(1, m.veilLight, d)); T.cloudBase.multiplyScalar(lerp(1, m.veilLight * 0.9, d));
    HAZE[0] = T.haze.x; HAZE[1] = T.haze.y; HAZE[2] = T.haze.z; HAZE[3] = m.haze * lerp(1, 1.25, env.night); HAZE[4] = T.hazeSun.x; HAZE[5] = T.hazeSun.y; HAZE[6] = T.hazeSun.z; HAZE[7] = 1 / m.hazeTall;
    HAZE[8] = sunDir.x; HAZE[9] = Math.max(sunDir.y, 0) * 0.35; HAZE[10] = sunDir.z; { const k = lerp(0.42, 0.85, d); light.copy(T.zenith).lerp(T.haze, 0.45).multiplyScalar(1 - d).addScaledVector(rainLight.set(v * lerp(0.7, 0.8, env.night), v * lerp(0.74, 0.7, env.night), v * lerp(0.8, 0.66, env.night)), d); HAZE[12] = light.x; HAZE[13] = light.y; HAZE[14] = light.z; HAZE[15] = k; }
    { const l = Math.hypot(HAZE[8], HAZE[9], HAZE[10]) || 1; HAZE[8] /= l; HAZE[9] /= l; HAZE[10] /= l; }
    (scene.fog as THREE.FogExp2).color.setRGB(T.haze.x, T.haze.y, T.haze.z); (scene.fog as THREE.FogExp2).density = m.haze;
    // the one shadow-casting light is the sun, or the moon, or the bright sheet of an overcast sky. Each fades out before the next takes over.
    const sun = shadows.sun, clear = smooth(0.09, 0.42, m.sun) * m.sun, sheetOn = 1 - smooth(0.03, 0.09, m.sun);
    if (sheetOn > 0) { env.sunDir.set(0.22, 1, 0.16).normalize(); light.set(1, 1.02, 1.05).multiplyScalar(sheetOn * v * 1.5); }
    else if (el > -4) { env.sunDir.copy(sunDir); env.sunDir.y = Math.max(env.sunDir.y, 0.085); env.sunDir.normalize(); light.copy(T.sun).multiplyScalar(clear * smooth(-0.6, 2.2, el)); }
    else { env.sunDir.copy(moonDir); env.sunDir.y = Math.max(env.sunDir.y, 0.25); env.sunDir.normalize(); light.set(0.24, 0.27, 0.35).multiplyScalar(clear * smooth(-5, -10, el)); }
    const peak = Math.max(light.x, light.y, light.z, 1e-4); sun.color.setRGB(light.x / peak, light.y / peak, light.z / peak); sun.intensity = peak;
    (dome.u.uDisc.value as THREE.Vector3).copy(T.hazeSun).multiplyScalar((1 - m.veil) * (0.4 + 0.6 * m.sun) * smooth(-7, 1, el) * 2.2);
    const lit = Math.max(sunDir.y, 0) * m.sun; dome.ground.set(T.sun.x * lit, T.sun.y * lit, T.sun.z * lit).multiplyScalar(0.32).add(T.haze).multiplyScalar(0.2).multiply(rainLight.set(1.05, 1, 0.9));
    rainLight.setScalar(0.10 * day + 0.012);
    r.toneMappingExposure = 1.0 * lerp(1, 1.35, env.night) * lerp(1, 1.35, m.shelf * (1 - env.night)) * (1 + 0.42 * smooth(-1, 8, el) * (1 - smooth(22, 46, el)) + 0.5 * smooth(-4, 4, el) * (1 - smooth(8, 17, el)) /* the half hour before the lamps come on would be the darkest of all */);
    G.uNight.value = Math.max(env.night, m.shelf * 0.35); G.uSunDir.value.copy(env.sunDir);
  }
  function snap() { if (!linked) return; paint(); clouds.now(mood, sunDir.y > -0.12 ? sunDir : moonDir); dome.envNow(); }

  const sky: Sky = {
    env, sun: shadows.sun, get weather() { return weather; }, set weather(w) { sky.setWeather(w); },
    setHour(h) { h = ((h % 24) + 24) % 24; const d = Math.abs(h - env.hour); env.hour = h; if (Math.min(d, 24 - d) > 0.75) { hour = h; if (!fresh) snap(); } else if (fresh) hour = h; },
    setWeather(w, now) { if (w === weather && !now) return; weather = w; Object.assign(from, mood); ease = 0; if (now) { ease = 1; Object.assign(mood, MOODS[w]); env.rain = mood.rain; env.wet = mood.rain > 0 ? Math.min(1, 0.35 + mood.rain) : 0; if (!fresh) snap(); } },
    focus(p) { at.copy(p); },
    onThunder(fn) { thunder.push(fn); },
    shelter(m, half) { rain.shelter(m, half); },
    refreshFarShadows() { shadows.refreshFar(); },
    strike() { bolt.strike(from2); },
    update(dt, ctx: Ctx) {
      const want = env.hour; if (ease < 1) { ease = Math.min(1, ease + dt / EASE); mixMood(from, MOODS[weather], smooth(0, 1, ease), mood); }
      let dh = want - hour; if (dh > 12) dh -= 24; if (dh < -12) dh += 24; if (Math.abs(dh) > 0.75 && !fresh) { hour = want; dh = 0; snap(); env.hour = want; } /* a new shift at another time of day: no gliding, or the street keeps daylight under a night sky */ hour = (hour + dh * (1 - Math.exp(-dt * 0.8)) + 24) % 24;
      // rain waits for the clouds and stops before they clear; the ground wets in half a minute and dries over several
      const target = ease < 1 ? lerp(from.rain, MOODS[weather].rain, MOODS[weather].rain > from.rain ? smooth(0.35, 1, ease) : smooth(0, 0.6, ease)) : mood.rain;
      env.rain = damp(env.rain, target, 1.5, dt); if (env.rain < 0.002) env.rain = 0;
      env.wet = env.rain > 0.02 ? Math.min(Math.max(env.wet, Math.min(1, env.rain * 1.6)), env.wet + dt * (0.012 + 0.05 * env.rain)) : Math.max(0, env.wet - dt * (0.0035 + 0.004 * (1 - env.night)));
      paint(); env.hour = want;
      if (fresh) { fresh = false; snap(); }
      G.uRain.value = env.rain; G.uWet.value = env.wet; const t = G.uTime.value;
      G.uWind.value = mood.wind * (0.8 + 0.35 * Math.sin(t * 0.31) + 0.25 * Math.sin(t * 0.83 + 1.7) * Math.sin(t * 0.17)); // gusts
      const busy = ease < 1 || Math.abs(dh) > 0.02; if (linked) clouds.update(dt, mood, sunDir.y > -0.12 ? sunDir : moonDir, mood.wind, busy);
      envRest -= dt; if (linked && dome.envStep(busy ? 0.75 : 0.45) && envRest <= 0) { dome.envStart(); envRest = busy ? 0.4 : 4; }
      bolt.update(dt, mood.shelf, from2); const fl = bolt.value(); dome.u.uFlash.value = fl; (dome.u.uFlashDir.value as THREE.Vector3).copy(bolt.dir);
      scene.environmentIntensity = 1 + env.night * 4.2 + fl * 0.35 / Math.max(0.05, HAZE[1]);
      camera.getWorldPosition(camPos); if (at.x !== at.x) at.copy(camPos);
      shadows.update(dt, at, camera, env.sunDir, 1 - smooth(0.03, 0.4, mood.sun));
      rain.update(dt, camPos, env.rain, mood.wind, rainLight, at, ctx);
    },
    dispose() { clouds.dispose(); dome.dispose(); shadows.dispose(); rain.dispose(); scene.remove(dome.mesh, rain.group, shadows.sun, shadows.sun.target); },
  };
  return sky;
}
