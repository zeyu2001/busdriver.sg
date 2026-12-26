// Start-up and the main loop. Everything else lives in the systems it calls.
import { createTrack } from './game/track';
import * as THREE from 'three';
import { G, createEvents, makeQuality, clamp } from './core/shared';
import { createInput } from './core/input';
import type { Going, HudState, Mode, Quality, RouteDef } from './core/types';
import { canvas, chunks, city, mobile, params, save, tier } from './world/ahead';
import { partsDone } from './world/parts';
import { createWorld } from './world/world';
import { createStream } from './world/stream';
import { allDrawn } from './world/atmos/gpu';
import { hold, link, linkRest, linked, release, upload } from './world/warm';
import { createSky, type WeatherKind } from './world/sky';
import { setTone, softSun } from './world/atmos/haze';
import { createPost } from './world/post';
import { marina } from './world/landmarks/marina';
import { civic } from './world/landmarks/civic';
import { heartland } from './world/landmarks/heartland';
import { createFleet } from './actors/fleet';
import { createCrowd } from './actors/crowd';
import { createAudio } from './audio/audio';
import type { HornId } from './audio/audio';
import { createVoices } from './audio/voices';
import { createHud } from './ui/hud';
import { createMenus } from './ui/menus';
import type { Game } from './game/api';
import { createBus } from './game/drive';
import { createCam } from './game/camera';
import { createFlow } from './game/flow';
import { createIntro } from './game/intro';
import { createMirrors } from './game/mirrors';
import { createCaptain } from './game/captain';
import { writeSave } from './game/save';
import { SHOP } from './game/shop';
import type { ShopItem } from './ui/menus';
import { perk } from './game/foot/perks';
import { clock } from './game/lines';
import * as sys from './game/systems';

const $ = (id: string) => document.getElementById(id)!, ui = $('ui'), events = createEvents();
const frame = () => new Promise<void>((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
const rest = () => new Promise<void>((r) => setTimeout(r, 0)); // lets answers of the workers in
const TIPS = ['Pull in early and brake once. Standing passengers remember.', 'Yellow box on the road? Do not stop inside.', 'Keep left. Always keep left.', 'If somebody is running for your bus, you decide what kind of captain you are.', 'A packet of tissue on a table means the seat is taken.', 'The bus lane is yours. The taxi in it does not know that.', 'Kopi siew dai: less sweet. Kopi kosong: no sugar. Kopi gao: good luck sleeping.', 'The rear swings out when you turn. Lamp posts do not move.'];

/** Milliseconds since the page noted this in the last 20 s, or 0. */
function fresh20(k: string) { try { const t = Date.now() - +(sessionStorage.getItem('nsl-' + k) ?? 0); return t < 20000 ? Math.max(1, t) : 0; } catch { return 0; } }

async function boot() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); const quality: Quality = makeQuality(tier, mobile); if (params.has('dpr')) quality.pixelRatio = +params.get('dpr')!;
  const camera2 = !mobile && !params.has('nopost'); setTone(camera2); if (tier !== 'low') softSun(quality.shadowSize); // camera2 = the picture goes through post.ts
  renderer.setPixelRatio(quality.pixelRatio); renderer.info.autoReset = false; renderer.debug.checkShaderErrors = import.meta.env.DEV;
  for (const e of ['KHR_parallel_shader_compile', 'WEBGL_multi_draw', 'WEBGL_clip_cull_distance', 'EXT_texture_filter_anisotropic']) renderer.extensions.has(e); renderer.capabilities.getMaxAnisotropy(); // asked now, while the driver has nothing else to do; later each question waits for all the work before it
  const input = createInput(ui), menus = createMenus(ui, events, input); let tip = TIPS[Math.floor(Math.random() * TIPS.length)], shown = 0; const bar = (p: number) => { shown = Math.max(shown, p); menus.loading(shown, tip); }; bar(0.02); $('boot').remove(); const tipT = setInterval(() => { tip = TIPS[Math.floor(Math.random() * TIPS.length)]; }, 5000);
  // ---- lights first: every shader depends on them. The graphics card links shaders one after another, which takes longer than all else, so it gets each one as soon as it can be known.
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.25, 9000), sky = createSky(scene, renderer, camera, quality), ready = (o: THREE.Object3D) => link(renderer, o, camera, scene), seen = (o: THREE.Object3D) => link(renderer, o, camera, scene, true); // seen = leave out what is hidden
  const post = camera2 ? createPost(renderer, quality) : null;
  if (import.meta.env.DEV) Object.assign(window, { __post: post });
  sky.setHour(params.has('hour') ? +params.get('hour')! : 8.4); sky.setWeather((params.get('weather') as WeatherKind) || 'clear', true);
  const world = createWorld(await city), landmarks = [...marina, ...civic, ...heartland], stream = createStream(quality, renderer, world, landmarks, chunks, () => { stream.ask(...start); bar(0.2); }); scene.add(stream.group); bar(0.12); ready(stream.samples);

  // ---- where to begin: the first route's first stop
  const r0 = world.routes[0], startAt = (r: RouteDef): [number, number, number] => { // a straight, clear bit of road a little before the first stop: not in a junction, not over a stop line
    const T = createTrack(world, r), s0 = r.stopS[0], o = { x: 0, y: 0, z: 0, heading: 0 }, clear = (s: number) => { if (s < 8 || T.bend(s - 8, s + 12) > 0.012 || T.lights.some((l) => l.s > s - 14 && l.s < s + 9)) return false; T.at(s, o); return !world.juncs.some((j) => Math.hypot(j.x - o.x, j.z - o.z) < j.r + 13); };
    const back = [60, 52, 68, 76, 44, 84, 92, 36, 28].find((b) => clear(s0 - b)) ?? 34; T.at(Math.max(8, s0 - back), o); return [o.x, o.z, o.heading];
  };
  const saved = save.going && Date.now() - save.going.t < 43200e3 && world.routes.some((r) => r.id === save.going!.id) ? save.going : (save.going = undefined); // a shift put away half way, not older than 12 hours
  const back = !!saved && fresh20('back') > 0, direct = !back && (params.has('free') || params.has('route') || params.has('race')); // back = this page was just reloaded because the picture was lost
  const at = params.get('at')?.split(',').map(Number), start = saved && !direct && !at ? ([saved.x, saved.z, saved.h] as [number, number, number]) : at ? ([at[0], at[1], at[2] ?? 0] as [number, number, number]) : startAt(world.routes.find((r) => r.id === params.get('route')) ?? r0); await rest();
  const hud = createHud(ui, world, events, input); hud.setVisible(false); hud.setGround(world.cover); hud.configure({ subtitles: save.settings.subtitles }); input.configure({ steer: save.settings.steer, invertY: save.settings.invertY });
  let saveT = 0, seed = 20261222;
  const g: Game = {
    scene, camera, renderer, world, events, quality, time: 0, env: sky.env, dt: 0, mode: 'title' as Mode, paused: false, view: 'chase', stream, sky, input, hud, menus, audio: null, voices: null, save, persist() { saveT = 0.5; },
    me: { x: 0, y: 0, z: 0, heading: 0, speed: 0, handle: null, onGround: true }, shop: SHOP, places: world.places, px: 0, pz: 0, objective: null,
    shake: (k: number) => cam.shake(k), glance: (x: number, y: number, z: number, s: number) => cam.glance(x, y, z, s), face: (x: number, z: number) => cam.face(x, z),
    say(sit, who, pos) { const v = g.voices, l = v?.pick(sit, who); if (v && l) v.say(l, who && l.who.includes(who) ? who : l.who[Math.floor(Math.random() * l.who.length)], pos); return !!l; },
    money(delta, why) { const was = save.money; save.money = Math.max(0, Math.round((was + delta) * 100) / 100); events.emit('money', { delta: Math.round((save.money - was) * 100) / 100, total: save.money, why }); if (delta > 0 && save.owed) { const take = Math.min(save.owed, Math.floor(delta), Math.floor(save.money)); if (take > 0) { save.owed -= take; save.money = Math.round((save.money - take) * 100) / 100; events.emit('money', { delta: -take, total: save.money, why: save.owed ? `Old summons, $${save.owed} to go` : 'Old summons, all paid' }); } } g.persist(); }, // nobody can pay more than there is
    points(n, why, at) { events.emit('score', { points: Math.round(n * perk.points), why, ...at }); },
    async teleport(x, z, h) { $('fade').classList.add('on'); g.bus.hold = true; await new Promise((r) => setTimeout(r, 360)); stream.eager = true; g.px = x; g.pz = z; g.bus.place(x, z, h); g.traffic.clear(x, z, 60); g.peds.clear(x, z, 30); const t0 = performance.now(); stream.live = false; while (!stream.ready(x, z, 220) && performance.now() - t0 < 15000) await frame(); g.bus.place(x, z, h); cam.snap(); await frame(); await frame(); stream.eager = false; stream.live = true; $('fade').classList.remove('on'); g.bus.hold = false; },
    random() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; },
  } as Game;
  // ---- each thing as soon as the workers have made its parts. The title starts 240 m from the bus: neither it nor people can be seen from there, so their shaders wait until the picture is up
  const flight = !direct && !saved;
  await Promise.all([
    partsDone('people', 'cloth', 'faces').then(() => { g.crowd = createCrowd(quality); scene.add(g.crowd.mesh); if (!flight) ready(g.crowd.mesh); }),
    partsDone('fleet').then(() => { g.fleet = createFleet(quality); scene.add(g.fleet.mesh); ready(g.fleet.mesh); }),
    partsDone('leaves', 'bark', 'trees', 'bigtrees', 'props').then(() => stream.plant()),
    partsDone('cab').then(() => { g.bus = createBus(g, quality, save.equip.bus); if (!flight) seen(g.bus.model.group); }),
    partsDone('heartland').then(async () => { for (let more = true; more;) { const t = performance.now(); while ((more = stream.landmark(start[0], start[1])) && performance.now() - t < 20); if (!flight) seen(stream.group); await rest(); } }),
  ]);
  const { crowd, fleet } = g, bus = g.bus as ReturnType<typeof createBus>, cam = createCam(g); bar(0.3); await rest();
  const mirrors = createMirrors(g), captain = createCaptain(g); sky.onThunder((dist) => events.emit('thunder', { dist })); let farT = 0; stream.onChange(() => { if (farT <= 0) farT = 1.2; });
  Object.assign(g, sys.create(g)); Object.assign(window, { game: g, THREE, cam, bus });

  bus.place(...start); g.px = bus.x; g.pz = bus.z;
  const flow = createFlow(g), intro = createIntro(g, { fade: (on) => $('fade').classList.toggle('on', on), frame, show: (r) => menus.tour(r), busy: () => menus.busy, still: matchMedia('(prefers-reduced-motion: reduce)').matches });

  // ---- sound starts with the first touch, as browsers want
  const wake = () => { if (g.audio || params.has('mute')) return; try { const a = createAudio(events); g.audio = a; a.setVolumes(save.settings.sound, save.settings.music, save.settings.voice); a.horn(save.equip.horn as HornId, false); void a.unlock(); const v = createVoices(events, a.ctx, a.out.voice); g.voices = v; void v.load(); } catch (e) { console.warn('no sound', e); } };
  for (const t of ['pointerup', 'keydown', 'touchend']) addEventListener(t, wake, { once: false, passive: true });

  // ---- menus
  const setMode = (m: Mode) => { if (g.mode === m) return; g.mode = m; input.setMode(m, g.view); hud.setVisible(m === 'drive' || m === 'walk'); events.emit('mode', { mode: m }); };
  /** What the title offers: the first service, in order of difficulty, that has no stars yet. All of them can be picked from the start. */
  const fresh = () => world.routes.find((r) => !save.routes[r.id]?.stars) ?? r0;
  /** Put the running shift away, so that it can be picked up again from the title, also after the phone has closed the page. */
  const putAway = () => { const r = g.shift.route; if (!r) return; const s = g.shift.keep(); save.going = s ? { id: r.id, t: Date.now(), x: bus.x, z: bus.z, h: bus.heading, next: world.stops[r.stops[(s as { next: number }).next]].name, s } : undefined; };
  const begin = async (route: RouteDef | null, fly: boolean, half?: Going) => {
    const from = intro.route, film = intro.stop(); if (film) bus.place(bus.x, bus.z, bus.heading, bus.y); /* it was rolling for the camera: nobody has driven yet */
    if (!half && route) save.going = undefined; menus.hide(); wake(); g.law.reset(); g.pax.reset(); g.shift.stop(); g.jobs.prix.stop(); g.view = g.view === 'walk' ? 'chase' : g.view; bus.setKind(save.equip.bus); const p = half ? ([half.x, half.z, half.h] as [number, number, number]) : route ?? from ? startAt((route ?? from)!) : null;
    if (p && (film || Math.hypot(p[0] - bus.x, p[1] - bus.z) > 30)) { setMode('drive'); await g.teleport(...p); } else { if (p) bus.place(...p); if (fly) cam.fly(4.2); setMode('drive'); }
    if (route) { g.shift.start(route, 0, half?.s); save.going = undefined; } input.setMode('drive', g.view);
  };
  /** Race night, from the title or once more from the pause. */
  const race = () => { if (intro.stop()) bus.place(bus.x, bus.z, bus.heading, bus.y); menus.hide(); wake(); g.pax.reset(); g.shift.stop(); if (g.view === 'walk') g.view = 'chase'; bus.setKind(save.equip.bus); setMode('drive'); input.setMode('drive', g.view); g.jobs.prix.start(); };
  const home = () => { putAway(); const k = save.going, kr = k && world.routes.find((r) => r.id === k.id); setMode('title'); g.shift.stop(); g.jobs.prix.stop(); if (g.view === 'walk') g.view = 'chase'; menus.title({ save, going: k && kr ? { route: kr, stop: k.next } : undefined, next: fresh(), now: () => intro.route, onPick: (id) => intro.play(world.routes.find((r) => r.id === id) ?? r0, true), onContinue: () => k && kr ? void begin(kr, true, k) : void begin(fresh(), true), onRoute: (id) => void begin(world.routes.find((r) => r.id === id) ?? r0, true), onFree: () => void begin(null, true), race: g.jobs.prix.open ? (save.prix ? 'open' : 'new') : 'shut', onRace: race }); if (params.get('tour') !== '0') intro.home(k && kr ? null : fresh()); };
  const pause = () => { if (g.paused) return; const was = g.mode; g.paused = true; g.audio?.pause(true); setMode('menu'); menus.pause({ walk: was === 'walk', note: g.objective?.text, onResume: () => { menus.hide(); g.paused = false; g.audio?.pause(false); setMode(was); }, again: g.jobs.closed ? 'Restart race' : undefined, onRestart: g.jobs.closed ? () => { g.paused = false; g.audio?.pause(false); race(); } : g.shift.route ? () => { const r = g.shift.route!; g.paused = false; g.audio?.pause(false); void begin(r, false); } : undefined, onRoute: (id) => { g.paused = false; g.audio?.pause(false); void begin(world.routes.find((r) => r.id === id) ?? r0, false); }, onQuit: () => { g.paused = false; g.audio?.pause(false); home(); } }); };
  const own = { bus: 'buses', livery: 'liveries', horn: 'horns', ornament: 'ornaments' } as const;
  const equip = (i: ShopItem) => { (save.equip as Record<string, string>)[i.kind] = i.id; if (i.kind === 'bus' && i.id === 'retro' && save.equip.livery === 'lush') save.equip.livery = 'retro_red'; bus.setKind(save.equip.bus); if (i.kind === 'horn') g.audio?.horn(i.id as HornId, false); g.persist(); };
  menus.setData({ save, routes: world.routes, stops: world.stops, sets: g.finds.sets, photos: g.finds.roll?.shots, shop: SHOP, onRoute: (id) => void begin(world.routes.find((r) => r.id === id) ?? r0, false),
    onBuy(i) { g.money(-i.price, i.name); save[own[i.kind]].push(i.id); equip(i); }, onEquip: equip, onTry(i) { if (i.kind === 'horn') { wake(); g.audio?.horn(i.id as HornId, true); setTimeout(() => g.audio?.horn(save.equip.horn as HornId, false), 700); } },
    onSettings(s) { g.audio?.setVolumes(s.sound, s.music, s.voice); hud.configure({ subtitles: s.subtitles }); input.configure({ steer: s.steer, invertY: s.invertY }); g.persist(); } });
  events.on('shift:end', ({ route, result }) => { save.going = undefined; g.persist(); setMode('results'); const n = world.routes[world.routes.indexOf(route) + 1], next = n ?? r0; menus.results(result, route, () => void begin(next, false), () => void begin(route, false), next, () => void begin(null, false), home); });
  const leave = () => { putAway(); writeSave(save); }; addEventListener('pagehide', leave); document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); }); // phones close pages in the background without another word
  // Phones also throw the picture away. Much of it was drawn once and cannot be drawn again, so start over and offer the same shift. Twice in a row: leave it, a plain picture is better than a loop.
  canvas.addEventListener('webglcontextlost', () => {
    leave(); const again = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', again); if (fresh20('lost')) return; try { sessionStorage.setItem('nsl-lost', String(Date.now())); sessionStorage.setItem('nsl-back', String(Date.now())); } catch { return; } location.reload(); };
    document.addEventListener('visibilitychange', again); setTimeout(again, 400);
  });

  // ---- loop
  /** The one thing the use key does here: the tow back to the road goes first. */
  let useT = 0, doorT = 0, hornT = 0;
  const near = () => g.jobs.closed ? (g.jobs.prix as unknown as { prompt: Game['foot']['near'] }).prompt : (g.coach as unknown as { prompt?: Game['foot']['near'] }).prompt ?? g.foot.near;
  const st: HudState = { mode: 'title', cameraMode: 'chase', speed: 0, limit: 50, heading: 0, x: 0, z: 0, hour: 8, rain: 0, money: 0, score: 0, complaint: 0, comfort: 1, pax: 0, cap: 84, doorsOpen: false, indicator: 0, bell: false, road: '', district: '', route: null, way: null, prompt: null, reveal: { minimap: true, route: true, comfort: true, complaint: false, money: true, radio: true, collect: true }, radio: { on: false, station: '', track: '' }, arrow: null };
  const stalls = world.places.filter((p) => /hawker|kopitiam/.test(p.kind)), kopi = () => stalls.filter((p) => Math.abs(p.x - g.px) < 1500 && Math.abs(p.z - g.pz) < 1500).map((p) => ({ x: p.x, z: p.z, kind: 'food' }));
  const loc = { x: 0, z: 0 }, dir = new THREE.Vector3(), focus = new THREE.Vector3(), half = new THREE.Vector3(1.2, 1.5, 6), mid = new THREE.Matrix4(); let hudT = 0, areaT = 0, blipT = 0;
  function hudState() {
    const s = g.shift, drive = g.view !== 'walk', e = areaT <= 0 ? world.nearestEdge(g.px, g.pz, 40, undefined, drive ? bus.y : g.me.y) : undefined; if (areaT <= 0) { areaT = 0.5; const road = e?.edge.name || st.road, d = world.district(g.px, g.pz); if (d !== st.district || road !== st.road) events.emit('district', { name: d, road }); st.road = road; st.district = d; st.limit = e?.edge.speed ?? 50; } if (g.jobs.closed) st.limit = 0; // no signs on race night
    const rv = (g.coach as unknown as { reveal?: () => HudState['reveal'] }).reveal?.(); if (rv) Object.assign(st.reveal, rv); else st.reveal.complaint ||= g.law.level > 0.05;
    st.mode = g.mode; st.cameraMode = g.view; st.speed = drive ? Math.abs(bus.speed) * 3.6 : g.me.speed * 3.6; st.heading = drive ? bus.heading : cam.yaw; st.x = g.px; st.z = g.pz; st.hour = g.env.hour; st.rain = g.env.rain; st.money = save.money; st.score = s.score; st.complaint = g.law.level; st.comfort = s.comfort; st.pax = g.pax.aboard + g.jobs.riders; st.cap = bus.spec.seats + bus.spec.stand; st.doorsOpen = bus.doorsWant; st.indicator = bus.indicator; st.bell = g.pax.wantOff > 0;
    if (s.route) { const stop = world.stops[s.route.stops[Math.min(s.next, s.route.stops.length - 1)]], dist = Math.max(0, s.route.stopS[Math.min(s.next, s.route.stops.length - 1)] - s.along); bus.toLocal(stop.bx, stop.bz, loc); const ang = Math.atan2(Math.sin(bus.heading - stop.heading), Math.cos(bus.heading - stop.heading)), sh = Math.sin(stop.heading), ch = Math.cos(stop.heading), dx = bus.x - stop.bx, dz = bus.z - stop.bz, along = dx * sh + dz * ch, across = dz * sh - dx * ch, near = Math.hypot(dx, dz) < 45 && drive;
      st.route = { def: s.route, next: s.next, done: s.done, distToNext: dist, late: s.late, zone: near ? { along, across, angle: ang, ready: Math.abs(along) < 2.2 && Math.abs(across) < 0.85 && Math.abs(ang) < 0.14 && Math.abs(bus.speed) < 0.6, hold: g.pax.progress } : null }; } else st.route = null;
    // on foot: to what somebody asked for, else back to the bus; the next stop is no use without it
    const o = drive ? g.objective : ((g.foot as { errands?: { goal: typeof g.objective } }).errands?.goal ?? { text: '', x: bus.x, z: bus.z }), own = !drive && o?.x === bus.x, ld = drive ? (s.route ? s.lead : g.jobs.lead) : null; st.way = drive && !s.route ? g.jobs.way : null; if (o?.x !== undefined && o.z !== undefined) { const dx = (ld ?? o).x! - g.px, dz = (ld ?? o).z! - g.pz, dist = ld ? ld.dist : Math.hypot(dx, dz); let a = cam.yaw - Math.atan2(dx, dz); a = Math.atan2(Math.sin(a), Math.cos(a)); st.arrow = dist > (own ? 24 : 14) ? { angle: a, dist, label: own ? 'Your bus' : '' } : null; } else st.arrow = null;
    st.signal = drive ? s.signal ?? null : null; const n = near(); st.prompt = n ? { key: n.key, touch: n.text, text: n.text } : null; const R = g.audio?.radio; st.radio.on = !!R?.on; st.radio.station = R ? R.stations[R.index]?.name ?? '' : ''; st.radio.track = R?.nowPlaying ?? '';
  }
  let last = performance.now(), ema = 16, ratio = quality.pixelRatio, ratioT = 3; const size = () => { renderer.setSize(innerWidth, innerHeight, false); post?.resize(innerWidth * ratio, innerHeight * ratio); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }; addEventListener('resize', size); size();
  const step = (dt: number) => {
    g.dt = dt; g.time += dt; G.uTime.value = g.time; world.tick(dt); flow.update(dt); const driving = g.mode === 'drive';
    if (driving || g.mode === 'walk') {
      if (input.pressed('pause')) { pause(); return; } if (input.pressed('map')) hud.map(!hud.mapOpen); if (input.pressed('camera') && driving) { g.view = g.view === 'chase' ? 'cockpit' : 'chase'; input.setMode('drive', g.view); }
      if (driving && !bus.hold) { const slow = Math.abs(bus.speed) < 0.38; if (input.pressed('door')) { if (slow) bus.doorsWant = !bus.doorsWant; else if (Math.abs(bus.speed) < 5) doorT = 2.5; } if ((doorT -= dt) > 0 && slow) { doorT = 0; bus.doorsWant = true; } /* pressed a moment too early: they open once she stands */ if (input.pressed('indL')) { bus.indicator = bus.indicator === -1 ? 0 : -1; events.emit('bus:indicator', { side: bus.indicator }); } if (input.pressed('indR')) { bus.indicator = bus.indicator === 1 ? 0 : 1; events.emit('bus:indicator', { side: bus.indicator }); } if (input.pressed('lights')) bus.head = !bus.head; }
      if (input.pressed('horn')) hornT = 0.16; /* the quickest tap still toots */ const horn = driving && (input.held('horn') || (hornT -= dt) > 0); if (horn !== bus.horn) { bus.horn = horn; events.emit('bus:horn', { on: horn }); } if (input.pressed('radio') && g.audio) { const R = g.audio.radio; if (!R.on) R.toggle(); else R.next(); }
      useT -= dt; const n = input.pressed('use') && useT <= 0 ? near() : null; if (n) { if (n !== g.foot.near) useT = 0.7; n.act(); input.spent('use'); } // what takes the place of 'Back to the road' needs a tap of its own
    }
    if (g.mode === 'title') intro.update(dt); if (!intro.rails) bus.update(dt); const f = intro.focus; if (f) { g.px = f.x; g.pz = f.z; } else if (g.view === 'walk') { g.px = g.me.x; g.pz = g.me.z; } else { g.px = bus.x; g.pz = bus.z; }
    for (const k of ['shift', 'law', 'foot', 'traffic', 'peds', 'pax', 'happen', 'jobs', 'finds', 'coach'] as const) { try { g[k].update(dt, g); } catch (e) { report(k, e); } }
    captain.update(); fleet.update(dt, g); crowd.update(dt, g);
  };
  const reported = new Set<string>(); function report(k: string, e: unknown) { const m = k + ': ' + (e instanceof Error ? e.message : e); if (!reported.has(m)) { reported.add(m); console.error('system', k, e); } }
  let playing = false, calm = false; // calm = all shaders are linked: from then on the frame rate says something about the device
  const draw = (c: THREE.PerspectiveCamera) => { if (post) post.render(scene, c); else renderer.render(scene, c); };
  function render(dt: number) {
    cam.update(dt); if (g.mode === 'title' && !cam.fix && intro.aim(camera)) { camera.getWorldDirection(dir); cam.yaw = Math.atan2(dir.x, dir.z); } camera.updateMatrixWorld(); const eager = stream.eager; stream.update(dt, g, eager && !playing ? g.px : camera.position.x * 0.3 + g.px * 0.7, eager && !playing ? g.pz : camera.position.z * 0.3 + g.pz * 0.7, cam.yaw);
    camera.getWorldDirection(dir); dir.y = 0; dir.normalize(); focus.set(g.px, 0, g.pz).addScaledVector(dir, 22); sky.focus(focus); mid.copy(bus.model.group.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(0, 1.6, 0.35)); if (g.view === 'walk') sky.shelter(null); else sky.shelter(mid, half); if (farT > 0) { farT -= Math.max(dt, 0.016); if (farT <= 0) sky.refreshFarShadows(); } sky.update(dt, g);
    const a = g.audio; if (a) { const v = g.view === 'cockpit', H = cam.yaw; a.setListener(camera.position.x, camera.position.y, camera.position.z, H); g.voices?.setListener(camera.position.x, camera.position.y, camera.position.z, H); a.engineOn(playing && g.mode !== 'title'); a.setEngine({ rpm: (bus as unknown as { rpm(): number }).rpm(), load: bus.throttle, speed: bus.speed, retarder: bus.brake > 0.05 && bus.speed > 3 ? bus.brake : 0, electric: bus.kind === 'double', inside: v, wetRoad: g.env.wet }); a.setAmbience(ambience(v)); }
    hudT -= dt; areaT -= dt; blipT -= dt; clock.hour = g.env.hour; if (playing) { if (blipT <= 0) { blipT = g.jobs.closed || g.traffic.chasing < Infinity ? 0.12 : 0.5; hud.setBlips([...(g.view === 'walk' ? [{ x: bus.x, z: bus.z, kind: 'bus', label: 'Your bus' }] : []), ...g.finds.blips, ...((g.foot as { blips?: typeof g.finds.blips }).blips ?? []), ...g.jobs.blips, ...(g.jobs.closed ? [] : kopi()), ...(g.traffic.chasing < Infinity ? g.traffic.cars.filter((c) => c.police && c.h.siren).map((c) => ({ x: c.x, z: c.z, kind: 'police' })) : [])]); } hudState(); hud.update(st, dt); }
    renderer.info.reset(); if (playing) mirrors.update(scene, renderer); g.finds.roll?.develop(canvas, draw); draw(camera); if (saveT > 0) { saveT -= dt; if (saveT <= 0) writeSave(save); }
  }
  const amb = { green: 0, city: 0.5, water: 0, crowd: 0, hawker: 0, temple: 0, night: 0, rain: 0, inside: false }; let ambT = 0;
  function ambience(inside: boolean) { ambT -= 1; if (ambT <= 0) { ambT = 20; let green = 0, water = 0; for (let i = 0; i < 12; i++) { const an = (i / 12) * 6.283, r = 30 + (i % 3) * 35, s = world.surface(g.px + Math.sin(an) * r, g.pz + Math.cos(an) * r); if (s === 'grass') green++; if (s === 'water') water++; } amb.green = green / 12; amb.water = Math.min(1, water / 5); let hk = 0, tm = 0; for (const p of world.places) { const d = Math.hypot(p.x - g.px, p.z - g.pz); if ((p.kind === 'hawker' || p.kind === 'kopitiam') && d < 60) hk = Math.max(hk, 1 - d / 60); if (/mariamman|veera|relic|sultan/.test(p.id) && d < 90) tm = Math.max(tm, 1 - d / 90); } amb.hawker = hk; amb.temple = tm; const e = world.nearestEdge(g.px, g.pz, 40); amb.city = clamp(1 - (e?.edge.cls ?? 5) / 9, 0.2, 1); amb.crowd = clamp(g.peds.density * 0.5 + hk * 0.5, 0, 1); } amb.night = g.env.night; amb.rain = g.env.rain; amb.inside = inside; return amb; }
  let robot: import('./dev/robot').Robot | null = null;
  const loop = () => {
    const now = performance.now(), raw = now - last; last = now; const dt = Math.min(0.05, raw / 1000); input.read(dt); robot?.drive(dt);
    if (!g.paused) { let left = Math.min(0.1, raw / 1000), n = 0; while (left > 1e-4 && n++ < 4) { const d = Math.min(1 / 30, left); step(d); input.spent(); left -= d; if (g.paused) break; } } else hud.update({ ...st, mode: 'menu' }, dt);
    // sharpness follows the frame rate. Before drawing: a new size empties the picture, and after it that would be seen
    if (calm && !params.has('dpr') && raw < 200) { ema += (raw - ema) * 0.04; ratioT -= dt; if (ratioT <= 0) { ratioT = 1.2; const lo = quality.pixelRatio * 0.6; let n = ratio; if (ema > 24) n = Math.max(lo, ratio * 0.88); else if (ema < 17.4 && ratio < quality.pixelRatio) n = Math.min(quality.pixelRatio, ratio * 1.06); if (Math.abs(n - ratio) > 0.01) { ratio = n; if (!post) renderer.setPixelRatio(ratio); size(); } } }
    render(g.paused ? 0 : dt);
    Object.assign(window, { __stats: { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries, tex: renderer.info.memory.textures, ms: +ema.toFixed(1), ratio: +ratio.toFixed(2), ...stream.stats } });
  };
  // fill the streets around the start, then open
  const t0 = performance.now(); cam.update(0.016); camera.updateMatrixWorld();
  while (!stream.ready(bus.x, bus.z, 260) && performance.now() - t0 < 60000) { stream.update(0.016, g, bus.x, bus.z, bus.heading); bar(0.3 + 0.5 * stream.progress(bus.x, bus.z)); await rest(); }
  bar(0.84); for (let i = 0; i < 4; i++) { step(1 / 30); await rest(); } // traffic and people take their places while the driver is still linking
  const held = hold(scene, camera, flight ? [crowd.mesh, bus.model.group] : []); seen(scene); await Promise.race([Promise.all([upload(renderer, scene).then(linked).then(() => upload(renderer, scene)), allDrawn()]), new Promise((r) => setTimeout(r, 6000))]);
  bar(0.9); await frame(); canvas.style.visibility = ''; render(0.016); bar(0.97); await frame(); render(0.016); clearInterval(tipT); playing = stream.live = true; last = performance.now(); void (async () => { /* the camera comes down on trees first, then on the bus */ await linkRest(renderer, [stream.flora.group, stream.props.group], camera, scene, 10); await release(renderer, held, camera, scene); sky.refreshFarShadows(); await linkRest(renderer, [stream.samples, scene], camera, scene); calm = true; })(); console.info('ready in', Math.round(performance.now()), 'ms', quality.tier);
  stream.eager = false; sky.refreshFarShadows();
  if (!direct) home(); else if (params.has('race')) race(); else if (params.has('free')) await begin(null, false); else if (params.has('route')) await begin(world.routes.find((r) => r.id === params.get('route')) ?? r0, false); else home();
  if (params.get('view') === 'cockpit') g.view = 'cockpit';
  if (import.meta.env.DEV) { robot = (await import('./dev/robot')).createRobot(g, step, begin as never); Object.assign(window, { robot, __loop: loop, __flow: flow }); if (params.has('robot')) void robot.start(params.get('robot') || r0.id); }
  try { sessionStorage.removeItem('again'); } catch { /* blocked */ } renderer.setAnimationLoop(loop); Object.assign(window, { __ready: true, step, setMode, begin, home, intro });
}
boot().catch((e) => { console.error('boot failed', e); const d = document.createElement('p'); d.style.cssText = 'position:fixed;inset:auto 0 12% 0;text-align:center;color:#fff;font:16px system-ui;padding:0 24px;z-index:99'; d.textContent = 'The bus could not start: ' + (e instanceof Error ? e.message : e) + '. Try another browser, or reload.'; document.body.append(d); });
