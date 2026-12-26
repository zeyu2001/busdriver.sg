#!/usr/bin/env node
// Renders the music and the sounds of the trailer with the game's own synthesizer, offline and silent: node tools/trailer/sound.mjs OUTDIR      needs `npm run dev`
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import { slot, CHROME, ARGS } from '../slot.mjs';
const out = process.argv[2] ?? 'sound'; fs.mkdirSync(out, { recursive: true }); await slot(); const b = await chromium.launch({ executablePath: CHROME, headless: true, args: ARGS });
function wav(file, r) {
  const ch = r.ch.map((s) => { const u = Buffer.from(s, 'base64'); return new Float32Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.length)); }), n = ch[0].length, B = Buffer.alloc(44 + n * ch.length * 4);
  B.write('RIFF', 0); B.writeUInt32LE(36 + n * ch.length * 4, 4); B.write('WAVEfmt ', 8); B.writeUInt32LE(16, 16); B.writeUInt16LE(3, 20); B.writeUInt16LE(ch.length, 22); B.writeUInt32LE(r.sr, 24); B.writeUInt32LE(r.sr * ch.length * 4, 28); B.writeUInt16LE(ch.length * 4, 32); B.writeUInt16LE(32, 34); B.write('data', 36); B.writeUInt32LE(n * ch.length * 4, 40);
  for (let i = 0; i < n; i++) for (let c = 0; c < ch.length; c++) B.writeFloatLE(ch[c][i], 44 + (i * ch.length + c) * 4); fs.writeFileSync(`${out}/${file}.wav`, B); return n / r.sr;
}
try {
  const p = await b.newPage(); await p.goto((process.env.BASE || 'http://localhost:5180') + '/sound.html'); await p.waitForFunction('window.snd', null, { timeout: 60000 });
  const songs = [['kopi', 0, 0], ['abang', 1, 6], ['tehtarik', 3, 4], ['jasmine', 3, 5], ['goodie', 4, 3], ['onepeople', 4, 0]], keys = await p.evaluate('snd.keys()'); console.log(keys.join(' '));
  for (const [n, st, song] of songs) { const r = await p.evaluate(`snd.station(${st}, 70, 3, 0, ${song})`); console.log(n, wav(`music_${n}`, r).toFixed(1), JSON.stringify(r.titles)); }
  console.log('engine', wav('engine', await p.evaluate(`snd.engine(40, { inside: false })`)), wav('engine_in', await p.evaluate(`snd.engine(40, { inside: true })`)));
  for (const k of ['dawn', 'city_day', 'hawker', 'river', 'rain_street', 'temple']) wav(`place_${k}`, await p.evaluate(`snd.place(14, '${k}')`));
  const want = /^(horn_(standard|huat|otter|retro)|door_open|door_close|air_brake|bell|tap_adult|tap_double|brake_squeal|shutter|points|collect|collect_set|star|zai|siren|crash_medium|car_horn|objective|shift_start|coins|ui_tick|wok|spoon|erp|thunder_near)(\.0)?$/;
  for (const k of keys.filter((k) => want.test(k))) wav(k.replace('.0', '').replace('/', '_'), await p.evaluate(`snd.one('${k}')`));
  console.log(fs.readdirSync(out).length, 'files');
} finally { await b.close(); }
