// Uniforms every material shares, and small helpers. Owned by the lead.
import * as THREE from 'three';
import type { EventBus, GameEvents, Quality, Tier } from './types';

/** Global uniforms. Use these exact objects in onBeforeCompile so one write updates every material. */
export const G = {
  uTime: { value: 0 },
  uWet: { value: 0 },       // 0..1 wet ground
  uRain: { value: 0 },      // 0..1 rain falling
  uNight: { value: 0 },     // 0..1, windows and lamps glow
  uWind: { value: 0.35 },   // 0..1.5
  uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
};

export function createEvents(): EventBus {
  const m = new Map<string, Set<(e: unknown) => void>>();
  return {
    on(k, fn) { let s = m.get(k); if (!s) m.set(k, (s = new Set())); s.add(fn as never); return () => s!.delete(fn as never); },
    emit(k, e) { m.get(k)?.forEach((f) => { try { f(e); } catch (err) { console.error('event', k, err); } }); },
  };
}
export type { GameEvents };

/** Small fast seeded random: rng(seed)() -> 0..1 */
export function rng(seed: number): () => number {
  let a = (seed | 0) ^ 0x9e3779b9;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };

export function makeQuality(tier: Tier, mobile: boolean): Quality {
  const dpr = Math.min(globalThis.devicePixelRatio || 1, 3);
  if (tier === 'low') return { tier, mobile, pixelRatio: Math.min(dpr, 1.5), shadowSize: 1024, maxPeds: 50, maxCars: 22, treeDensity: 0.55, detailRadius: 130, drawDistance: 700 };
  if (tier === 'mid') return { tier, mobile, pixelRatio: Math.min(dpr, 1.25), shadowSize: 2048, maxPeds: 100, maxCars: 40, treeDensity: 0.8, detailRadius: 200, drawDistance: 1300 };
  return { tier, mobile, pixelRatio: Math.min(dpr, 1.75), shadowSize: 4096, maxPeds: 170, maxCars: 64, treeDensity: 1, detailRadius: 280, drawDistance: 2200 };
}

/** Lat/lon to world metres. +x east, +z SOUTH, +y up. */
export const LAT0 = 1.2930, LON0 = 103.8520;
export const toX = (lon: number) => (lon - LON0) * 111291.0;
export const toZ = (lat: number) => -(lat - LAT0) * 110574.0;
