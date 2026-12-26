#!/usr/bin/env python3
"""Cuts the trailer: takes of rec.mjs, sounds of sound.mjs, voices of the game.   python tools/trailer/cut.py WORKDIR [--draft] [--sound] [--edit=post2]
WORKDIR/full = takes, WORKDIR/snd = sounds. Result: WORKDIR/trailer.mp4, or for --edit=post2 the cuts of edit-post2.txt as WORKDIR/post2.mp4. The cuts sit on the bars of the songs."""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
W = os.path.abspath(sys.argv[1]); HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../..'); SR = 48000; DRAFT = '--draft' in sys.argv; EDIT = next((a[7:] for a in sys.argv if a.startswith('--edit=')), ''); NAME, TAIL = EDIT or 'trailer', f'-{EDIT}' if EDIT else ''
K, A, T, G = 240 / 76, 240 / 136, 240 / 110, 240 / 126  # seconds in a bar: Kopi Siew Dai at 3am, Abang Bas Tunggu Dulu, Teh Tarik Drop, Goodie Bag Glory
V = lambda key, at, **o: dict(key=key, at=at, **o)      # a recorded line, seconds after the cut
S = lambda f, at, g=1.0, **o: dict(f=f, at=at, g=g, **o)  # a sound
C = lambda take, src, dur, *a, tag=None, small=None, **o: dict(take=take, src=src, dur=dur, a=list(a), tag=tag, small=small, **o)
CUTS = json.loads(json.dumps(eval(open(os.path.join(HERE, f'edit{TAIL}.txt')).read(), dict(K=K, A=A, T=T, G=G, V=V, S=S, C=C))))
WHO = dict(boss='Auntie Mei', police='Traffic police', dj='Kopi FM', uncle='Uncle', auntie='Auntie', nsf='NSF', ahboy='Ah Boy', anneh='Anneh', akka='Akka', makcik='Makcik', pakcik='Pakcik', student_m='Student', student_f='Student', office_m='Office guy', office_f='Office lady', tourist='Tourist', rider='Delivery rider')
clips = json.load(open(f'{ROOT}/public/voice/index.json')); lines = json.loads(subprocess.run(['node', '-e', "import('%s/src/game/lines.ts').then(m=>console.log(JSON.stringify(m.LINES)))" % ROOT], capture_output=True, text=True).stdout or '{}')
def decode(args, data=None):
    r = subprocess.run(['ffmpeg', '-loglevel', 'error', *args, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], input=data, capture_output=True); assert r.returncode == 0, r.stderr.decode(); return np.frombuffer(r.stdout, '<f4').reshape(-1, 2).copy()
def sound(name): return decode(['-i', f'{W}/snd/{name}.wav'])
def voice(key, fx=None):
    pack, at, n, _ = clips['clips'][key]; d = open(f'{ROOT}/public/voice/{pack}.mp3', 'rb').read()[at:at + n]; return decode(['-i', '-', *(['-af', fx] if fx else [])], d)
t = 0; cards, voices, shots = [], [], []
for i, c in enumerate(CUTS):
    c['t'] = t
    if c.get('route'): cards.append(dict(id=f'route{i}', kind='route', cut=i, text=c['route'], small=c['small'], a=t - 1, b=t + c['dur'] + 1))  # comes and goes with the cut
    if c.get('phone'): cards.append(dict(id=f'phone{i}', kind='phone', cut=i, a=t + 0.001, b=t + c['dur'])); c['vf'] = 'split[p][q];[q]scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,boxblur=28:2,eq=brightness=-0.1[bg];[p]scale=1500:694:flags=lanczos[fg];[bg][fg]overlay=210:222'
    if c.get('tag'): cards.append(dict(id=f'tag{i}', kind='end' if c.get('link') else 'tag', text=c['tag'], small=c.get('small') or '', link=c.get('link'), a=t + c.get('tagat', 0.12), b=t + c.get('tagfor', c['dur']) - 0.12))
    for x in c['a']:
        if 'key' in x:
            sit, rest = x['key'].split('.'); n, who = rest.split('@'); text = next(l['text'] for l in lines[sit] if l['id'] == f'{sit}.{n}'); s = voice(x['key'], 'highpass=f=320,lowpass=f=4200,acrusher=bits=12:mix=0.15' if who == 'dj' else None); a = t + x['at']; L = len(s) / SR
            voices.append((a, s, x.get('g', 1.0))); cards.append(dict(id=f'sub{len(cards)}', kind='sub', who=x.get('name') or WHO[who], text=text, up=bool(x.get('up')), a=a, b=a + L + 0.35))
        else: shots.append((t + x['at'], x))
    t += c['dur']
END = t; print(f'{END:.1f} s, {len(CUTS)} cuts, {len(voices)} lines'); subs = sorted((c for c in cards if c['kind'] == 'sub'), key=lambda c: c['a'])
for p, q in zip(subs, subs[1:]): p['b'] = min(p['b'], q['a'] - 0.02)

# ---- sound
N = int((END + 1.5) * SR); duckable, solid = np.zeros((N, 2), 'f4'), np.zeros((N, 2), 'f4')
def put(to, s, at, g=1.0, fin=0.0, fout=0.0, src=0.0, dur=None):
    s = s[int(src * SR):]; s = (s[:int(dur * SR)] if dur else s).copy(); n = len(s)
    if fin: k = min(n, int(fin * SR)); s[:k] *= np.linspace(0, 1, k)[:, None]
    if fout: k = min(n, int(fout * SR)); s[n - k:] *= np.linspace(1, 0, k)[:, None]
    a = int(at * SR); s = s[max(0, -a):]; a = max(0, a); e = min(N, a + len(s)); to[a:e] += s[:e - a] * g
def boom(seed):
    r = np.random.default_rng(seed); n = int(1.8 * SR); x = np.arange(n) / SR; w = np.cumsum(r.normal(size=n)); w -= np.convolve(w, np.ones(1200) / 1200, 'same'); w /= np.abs(w).max(); y = w * np.exp(-x * 3.2) + 0.7 * np.sin(2 * np.pi * (62 * x - 14 * x * x)) * np.exp(-x * 5); return np.repeat((y * np.minimum(1, x / 0.004))[:, None], 2, 1).astype('f4') * 0.5
for c in CUTS:
    for m in c.get('music', []): put(duckable, sound('music_' + m['f']), c['t'] + m.get('at', 0), m.get('g', 1.9), m.get('fin', 0.02), m.get('fout', 0.05), m.get('src', 0), m['dur'])
for at, x in shots:
    s = boom(int(at * 1000)) if x['f'] == 'boom' else sound(x['f']); put(duckable if x.get('duck') else solid, s, at, x['g'], x.get('fin', 0), x.get('fout', 0.03), x.get('src', 0), x.get('dur'))
duck = np.zeros(N, 'f4')
for a, s, g in voices:
    peak = np.sqrt((s ** 2).mean()) + 1e-6; put(solid, s, a, g * 0.16 / peak); duck[max(0, int((a - 0.12) * SR)):min(N, a and int(a * SR) + len(s) + int(0.12 * SR))] = 1
k = int(0.14 * SR); duck = np.convolve(duck, np.ones(k, 'f4') / k, 'same') if N < 2e6 else np.interp(np.arange(N), np.arange(0, N, 480), np.convolve(duck[::480], np.ones(14) / 14, 'same')); mix = duckable * (1 - 0.56 * duck[:, None]) + solid
raw = f'{W}/mix{TAIL}.f32'; mix.astype('<f4').tofile(raw)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', raw, '-af', f'loudnorm=I=-14:TP=-1.2:LRA=9,afade=t=out:st={END - 0.25:.2f}:d=0.25', '-t', f'{END:.3f}', '-ar', str(SR), f'{W}/mix{TAIL}.wav'], check=True); os.remove(raw)

# what a listener would notice: two people at once, a voice under the music, a clipped mix
for (a, x, _), (b, y, _) in zip(sorted(voices, key=lambda v: v[0]), sorted(voices, key=lambda v: v[0])[1:]):
    if a + len(x) / SR > b: print(f'  two voices at once at {b:.1f} s')
db = lambda x: 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
bed = duckable * (1 - 0.56 * duck[:, None])
for a, x, g in voices:
    i, j = int(a * SR), int(a * SR) + len(x); own = x[:N - i] * g * 0.16 / (np.sqrt((x ** 2).mean()) + 1e-6); rest = mix[i:j][:len(own)] - own; print(f'  {a:5.1f} s voice {db(own) - db(rest):+5.1f} dB over the rest')
for c in CUTS: print(f"  {c['t']:5.1f} {c['take']:12s} {db(mix[int(c['t'] * SR):int((c['t'] + c['dur']) * SR)]):6.1f} dB")

# ---- pictures
if '--sound' in sys.argv: sys.exit()
new = json.dumps(cards); same = os.path.exists(f'{W}/cards{TAIL}.json') and open(f'{W}/cards{TAIL}.json').read() == new and len(os.listdir(f'{W}/cards{TAIL}')) >= len(cards); open(f'{W}/cards{TAIL}.json', 'w').write(new)
if not same: subprocess.run(['node', f'{HERE}/cards.mjs', f'{W}/cards{TAIL}.json', f'{W}/cards{TAIL}'], check=True)
AT = dict(sub=(0, 910), up=(0, 740), tag=(0, 30), route=(0, 30))  # where the cut-out pictures of cards.mjs belong
os.makedirs(f'{W}/parts{TAIL}', exist_ok=True); FPS = 30 if DRAFT else 60; frames = 0; names = []; jobs = []
for i, c in enumerate(CUTS):
    n = round((c['t'] + c['dur']) * FPS) - frames; a0 = frames / FPS; frames += n; on = [k for k in cards if k['a'] < a0 + n / FPS and k['b'] > a0 + 0.13 and k.get('cut', i) == i]; f = f'{W}/parts{TAIL}/{i:02d}.mp4'; names.append(f)
    ins = ['-ss', f"{c['src']:.3f}", '-i', f"{W}/full/{c['take']}.mp4"]; look = lambda c: f"setpts=(PTS-STARTPTS)/{c.get('speed', 1)},fps={FPS}{',' + c['vf'] if c.get('vf') else ''}"; g = [f'[0:v]{look(c)}[v0]']; first = 1
    if c.get('x'):  # the cut before runs on for a moment and fades away over this one
        p = CUTS[i - 1]; ins += ['-ss', f"{p['src'] + p['dur'] * p.get('speed', 1):.3f}", '-t', f"{c['x'] + 0.1:.3f}", '-i', f"{W}/full/{p['take']}.mp4"]; first = 2
        g[0] = f"[0:v]{look(c)}[n]"; g.append(f"[1:v]{look(p).replace('[p]', '[r]').replace('[q]', '[s]').replace('[bg]', '[bh]').replace('[fg]', '[fh]')},tpad=stop_mode=clone:stop_duration=1,format=yuva420p,fade=out:st=0:d={c['x']}:alpha=1[o0];[n][o0]overlay=0:0:enable='lt(t,{c['x']})':eof_action=pass[v0]")
    for j, k in enumerate(on):
        ins += ['-loop', '1', '-framerate', str(FPS), '-t', f'{n / FPS + 0.1:.3f}', '-i', f"{W}/cards{TAIL}/{k['id']}.png"]; a, b, d = k['a'] - a0, k['b'] - a0, 0.5 if k['kind'] == 'end' else 0.25 if k['kind'] == 'phone' else 0.12; ox, oy = AT.get('up' if k.get('up') else k['kind'], (0, 0))
        g.append(f"[{j + first}:v]format=rgba,{f'fade=in:st={a:.3f}:d={d}:alpha=1,' if a > 0 else ''}{f'fade=out:st={max(0, b - 0.12):.3f}:d=0.12:alpha=1,' if b < n / FPS else ''}setpts=PTS-STARTPTS[c{j}];[v{j}][c{j}]overlay={ox}:{oy}:enable='between(t,{max(0, a):.3f},{b:.3f})'[v{j + 1}]")
    jobs.append(['ffmpeg', '-y', '-loglevel', 'error', *ins, '-filter_complex', ';'.join(g) + (f";[v{len(on)}]scale=960:-2[o]" if DRAFT else f";[v{len(on)}]null[o]"), '-map', '[o]', '-frames:v', str(n), '-r', str(FPS), '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '3', '-crf', '23' if DRAFT else '13', '-pix_fmt', 'yuv420p', f])
with ThreadPoolExecutor(4) as ex: list(ex.map(lambda j: subprocess.run(j, check=True), jobs))
open(f'{W}/parts{TAIL}/list.txt', 'w').write(''.join(f"file '{f}'\n" for f in names)); out = f"{W}/{('draft' + TAIL) if DRAFT else NAME}.mp4"
fade = f'fade=t=in:st=0:d=0.5,fade=t=out:st={END - 0.35:.3f}:d=0.35'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', f'{W}/parts{TAIL}/list.txt', '-i', f'{W}/mix{TAIL}.wav', '-vf', fade, '-c:v', 'libx264', '-preset', 'veryfast' if DRAFT else 'medium', '-threads', '12', '-crf', '24' if DRAFT else '17', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', out], check=True); print(out, os.path.getsize(out) // 1000000, 'MB')
