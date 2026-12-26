// The camera roll: a photo is a real picture of the screen. It gets stars for the framing, comes out as a print, and stays in the album on this device.
import * as THREE from 'three';
import type { Game } from '../api';

/** What the picture is of. y = where it stands, size = how tall it is, both in metres. */
export interface Subject { x: number; y: number; z: number; size: number }
export interface Shot { url: string; title: string; note: string; stars: number }
export interface Roll {
  readonly shots: Shot[];
  /** Takes the next frame. of = null: a picture of nothing in particular. keep = false: only shown. Gives the stars, 0 = the subject is not in the picture. */
  shoot(title: string, note: string, of: Subject | null, o?: { keep?: boolean; fine?: boolean; /** Paid for in another way. */ paid?: boolean }): number;
  /** How well is it framed right now? 0 = not in the picture, or behind a tree. */ frame(of: Subject): number;
  /** Called just before the next frame: draws the picture onto the screen, reads it, and the frame goes over it. */ develop(screen: HTMLCanvasElement, draw: (c: THREE.PerspectiveCamera) => void): void;
}
const KEY = 'nsl-photos', MAX = 18, W = 384, H = 256, WORD = ['Somebody stands in front.', 'Got it. A bit crooked.', 'Nice one.', 'Postcard quality!'];

/** clear(true) takes the tokens out of the street for a picture, clear(false) puts them back. */
export function createRoll(g: Game, clear: (away: boolean) => void): Roll {
  let due: (Shot & { keep: boolean; fine: boolean; of: Subject | null }) | null = null; const shots: Shot[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const eye = new THREE.PerspectiveCamera(), dir = new THREE.Vector3(), out = { x: 0, z: 0, nx: 0, nz: 0, hit: null as never };
  /** On foot the picture is taken from the captain's eyes, not from behind the captain. */
  const lens = (of: Subject | null): THREE.PerspectiveCamera => { const c = g.camera; c.updateMatrixWorld(); if (g.view !== 'walk') return c; const m = g.me; eye.copy(c, false); c.getWorldDirection(dir); eye.position.set(m.x + dir.x * 0.35, m.y + 1.62, m.z + dir.z * 0.35); const near = of && of.size < 3 ? Math.atan(of.size / 2 / Math.max(0.5, Math.hypot(of.x - m.x, of.z - m.z))) * 2 * 57.3 * 2.5 : 52; /* zooms in on people */ eye.fov = Math.min(52, Math.max(20, near)) * (c.aspect < 0.8 ? 1.3 : 1); eye.updateProjectionMatrix(); eye.updateMatrixWorld(); return eye; };
  /** From the bus it is taken through the windscreen: that is where the lens sits, whatever the player looks at the road from. */
  const small = (o: Subject | null): o is Subject => !!o && o.size < 6 && g.view !== 'walk', pane = (v: THREE.Vector3) => { const B = g.bus, S = B.spec; B.toWorld(0, 2.4, S.wheelbase / 2 + S.frontOverhang + 0.3, v); return v; };
  /** Zoomed in on the thing, as far off the middle as the player had it. part = how much of the screen's height ends up in the picture. */
  const zoom = (o: Subject, part: number) => { const c = g.camera; a.set(o.x, o.y + o.size / 2, o.z).project(c); const off = Math.max(-1, Math.min(1, a.x)); eye.copy(c, false); pane(eye.position); const d = Math.max(2, Math.hypot(o.x - eye.position.x, o.z - eye.position.z)), half = Math.min(0.49, (o.size * 1.25) / d); eye.up.set(0, 1, 0); eye.lookAt(o.x, o.y + o.size * 0.5, o.z); eye.rotateY(off * half * 1.1); eye.fov = Math.atan(half / part) * 2 * 57.3; eye.updateProjectionMatrix(); eye.updateMatrixWorld(); return eye; };
  try { const l = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Shot[]; if (Array.isArray(l)) shots.push(...l.filter((s) => typeof s?.url === 'string' && s.url.startsWith('data:image/jpeg') && typeof s.title === 'string').slice(0, MAX)); } catch { /* blocked or broken: an empty roll */ }
  /** Best ones stay: the oldest of the worst goes first. */
  const keep = (s: Shot) => { shots.unshift(s); while (shots.length > MAX) { let k = shots.length - 1; for (let i = k; i > 0; i--) if (shots[i].stars < shots[k].stars) k = i; shots.splice(k, 1); } for (let n = shots.length; n > 0; n--) try { localStorage.setItem(KEY, JSON.stringify(shots.slice(0, n))); return; } catch { /* full: one fewer */ } };
  /** Is there a trunk or a wall between the lens and somebody? Big things are seen over and past them. */
  const hidden = (c: THREE.Vector3, o: Subject) => { if (o.size > 6) return false; const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz);
    for (const k of g.traffic.cars) { const cs = Math.cos(k.heading), sn = Math.sin(k.heading), w = k.h.width / 2, l = k.h.length / 2, inside = (x: number, z: number, m: number) => Math.abs((x - k.x) * cs - (z - k.z) * sn) < w + m && Math.abs((x - k.x) * sn + (z - k.z) * cs) < l + m; if (Math.hypot(k.x - c.x, k.z - c.z) > d + l || inside(o.x, o.z, 0.3)) continue; for (let s = 0.4; s < d - 0.4; s += 0.4) { const y = c.y + ((o.y + o.size * 0.55 - c.y) * s) / d; if (y < k.h.y + k.h.height * 0.92 && y > k.h.y + 0.1 && inside(c.x + (dx * s) / d, c.z + (dz * s) / d, -0.1)) return true; } } for (let s = 0.5; s < d - 0.7; s += 0.35) if (g.world.pushOut(c.x + (dx * s) / d, c.z + (dz * s) / d, Math.max(0.1, c.y - 1.2), 0.1, out) && ((out.hit as unknown) === 'building' || (out as { tall?: boolean }).tall)) return true; return false; };
  const frame = (o: Subject) => {
    const c = lens(o); a.set(o.x, o.y, o.z).project(c); b.set(o.x, o.y + o.size, o.z).project(c); if (a.z > 1 || b.z > 1) return 0; const x = (a.x + b.x) / 2, tall = small(o) ? o.size / Math.max(3, dir.set(o.x, 0, o.z).setY(0).distanceTo(pane(eye.position).setY(0))) : Math.abs(b.y - a.y) / 2, y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y); if (Math.abs(x) > 0.98 || y1 < -0.9 || y0 > 0.95 || hidden(small(o) ? pane(eye.position) : c.position, o)) return 0;
    return 1 + (Math.abs(x) < 0.36 ? 1 : 0) + (tall > 0.1 && tall < 1.2 && y1 < 1.35 ? 1 : 0); // in the middle, and neither a dot nor cut off
  };
  return {
    shots, frame,
    shoot(title, note, of, o = {}) {
      const stars = of ? frame(of) : 1; due = { url: '', title, note: stars ? note || WORD[stars] : WORD[0], stars, keep: o.keep !== false, fine: !!o.fine, of }; g.hud.flash('photo'); g.audio?.play('shutter');
      if (due.keep && of && stars) { const best = (g.save.photos ??= {}), was = best[title] ?? 0; if (stars > was) { best[title] = stars; if (!o.paid) g.points((stars - was) * 25, stars === 3 ? 'Perfect photo' : was ? 'Better photo' : 'Good photo'); } }
      return stars;
    },
    develop(screen, draw) {
      const s = due; if (!s) return; due = null; const c = cv.getContext('2d'), w = screen.width, h = screen.height; if (!c || !w || !h) return; const k = Math.min(w / W, h / H), sw = W * k, sh = H * k, L = small(s.of) && !s.fine ? zoom(s.of, sh / h) : lens(s.of); if (L === eye && g.view !== 'walk') { clear(true); draw(eye); clear(false); } else if (L === eye) { const h0 = g.me.handle?.visible; if (g.me.handle) g.me.handle.visible = false; g.crowd.update(0, g); draw(eye); if (g.me.handle) g.me.handle.visible = !!h0; g.crowd.update(0, g); } else draw(L);
      try { c.drawImage(screen, (w - sw) / 2, (h - sh) * 0.5, sw, sh, 0, 0, W, H); s.url = cv.toDataURL('image/jpeg', 0.74); } catch { return; }
      g.hud.print(s.url, s.title, s.note, s.fine ? -1 : s.stars); if (s.keep) keep({ url: s.url, title: s.title, note: s.note, stars: s.stars });
    },
  };
}
