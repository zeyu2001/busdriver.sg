// Stand-ins, so the game runs while the real systems are being written. Each real file replaces one of these.
import type { Coach, Finds, Foot, Game, Happen, Law, Pax, Peds, Shift, Traffic } from './api';
export const traffic = (): Traffic => ({ cars: [], shove() {}, chase() {}, chasing: Infinity, clear() {}, spawnAt: () => null, lead: () => null, dismiss() {}, density: 1, update() {} });
export const peds = (): Peds => ({ near: () => null, scare() {}, clear() {}, density: 1, update() {} });
export const pax = (): Pax => ({ aboard: 0, waiting: () => 0, wantOff: 0, exchange() {}, done: true, progress: 1, runner: 0, reset() {}, seatPos: () => null, update() {} });
export const shift = (): Shift => ({ route: null, next: 0, done: [], late: 0, comfort: 1, score: 0, combo: 0, start(r) { this.route = r; }, stop() { this.route = null; }, keep: () => null, lead: null, result: null, along: 0, off: 0, update() {} });
export const law = (): Law => ({ level: 0, add() {}, fine() {}, reset() {}, update() {} });
export const foot = (): Foot => ({ exit() {}, enter() {}, serve: () => false, near: null, update() {} });
export const finds = (): Finds => ({ sets: [], blips: [], roll: null, update() {} });
export const coach = (): Coach => ({ tutorial: false, hint() {}, update() {} });
export const happen = (): Happen => ({ force() {}, current: null, update() {} });
export type { Game };
