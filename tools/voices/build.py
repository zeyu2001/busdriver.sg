#!/usr/bin/env python3
"""Make the voice clips.

  ~/.cache/sg-bus/voice-venv/bin/python tools/voices/build.py [--names more.txt] [--only situation,...] [--force] [--engine gemini|local] [--dry]

gemini: the cast in people.py, spoken by Google Gemini (gemini.py, set SGBUS_GCP). It can be stopped and started again: what is made stays made.
        One take varies a lot, so run takes.py first: it records several takes of every new line and keeps the most local one.
local: the Kokoro model with the accent rules in singlish.py.

Reads src/game/lines.ts and names.txt (plus any --names files), speaks what is new or changed, and writes
public/voice/<pack>.mp3 and public/voice/index.json. A pack is many small mp3 files one after the other;
the game cuts out the bytes of the clip it needs and decodes only that.
"""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
import numpy as np
from concurrent.futures import ThreadPoolExecutor
import gemini
from people import VOICES, PEOPLE, person_for

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / 'public/voice'
CLIPS = Path.home() / '.cache/sg-bus/voice-clips'
RATE = 24000
ON_BUS = set('board_greet board_complain_late hard_brake sharp_turn smooth_ride overshoot long_wait_door move_in full_bus bell thank_you seat_aunty student_chat nsf_tired office_rush player_idle durian_smell red_light'.split())
CLOUD = ['eleven 1', 'eleven_multilingual_v2']  # part of the name of every clip; changing it makes all clips again
CODE = hashlib.sha1(b''.join((HERE / f).read_bytes() for f in ('singlish.py', 'synth.py', 'engine.py'))).hexdigest()


def pack_of(situation, kind):
    if kind == 'boss':
        return 'boss'
    if kind in ('announcer', 'dj'):
        return 'radio'
    return 'passengers' if situation in ON_BUS else 'street'


def read_lines():
    js = "import(process.argv[1]).then(m => console.log(JSON.stringify(m.LINES)))"
    return json.loads(subprocess.check_output(['node', '--no-warnings', '-e', js, str(ROOT / 'src/game/lines.ts')]))


def read_names(more=()):
    out = []
    for f in [HERE / 'names.txt', *more]:
        out += [n.strip() for n in Path(f).read_text().splitlines() if n.strip() and not n.startswith('#')]
    return list(dict.fromkeys(out))


def jobs(names, engine='gemini'):
    out = []
    for sit, lines in read_lines().items():
        for ln in lines:
            if ln.get('clip') is False:
                continue
            for kind in ln['who']:
                out.append(dict(key=f"{ln['id']}@{kind}", text=ln['text'], person=person_for(kind, sit, ln['id']), pack=pack_of(sit, kind), sit=sit))
    for n in names:
        out.append(dict(key='stop:' + n, text=f'Next stop, {n}.', person='announcer', pack='radio', sit='names'))
    for j in out:
        how = [*CLOUD, j['text'], VOICES[j['person']]] if engine == 'gemini' else [CODE, j['text'], PEOPLE[j['person']]]
        j['hash'] = hashlib.sha1(json.dumps(how, sort_keys=True).encode()).hexdigest()[:16]
    return out


def to_mp3(x, path):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', '-reservoir', '0',
                    '-id3v2_version', '0', '-write_id3v1', '0', '-map_metadata', '-1', str(path)], input=pcm, check=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--names', action='append', default=[], help='file with more stop names, one per line')
    ap.add_argument('--only', help='speak only these situations; the packs are still written from everything already made')
    ap.add_argument('--force', action='store_true')
    ap.add_argument('--engine', choices=['gemini', 'local'], default='gemini')
    ap.add_argument('--dry', action='store_true', help='only say what would be made')
    a = ap.parse_args()
    names = read_names(a.names)
    todo = jobs(names, a.engine)
    only = set(a.only.split(',')) if a.only else None
    CLIPS.mkdir(parents=True, exist_ok=True)
    new = {}
    for j in todo:
        if (a.force or not (CLIPS / (j['hash'] + '.mp3')).exists()) and not (only and j['sit'] not in only):
            new.setdefault(j['hash'], j)
    if a.dry:
        return print(len(new), 'to make,', sum(len(j['text']) for j in new.values()), 'characters')

    def keep(j, x, info):
        np.savez(CLIPS / (j['hash'] + '.npz'), x=x, info=np.array(info, dtype=object))
        to_mp3(x, CLIPS / (j['hash'] + '.mp3'))

    if a.engine == 'gemini':
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(lambda j: keep(j, gemini.person(j['text'], VOICES[j['person']]), {}), new.values()))
    elif new:
        import synth
        eng = synth.Engine()
        for j in new.values():
            p = PEOPLE[j['person']]
            keep(j, *(synth.render_foreign if 'lang' in p else synth.render)(eng, j['text'], p))
    made = len(new)
    OUT.mkdir(parents=True, exist_ok=True)
    packs, clips = {}, {}
    for j in todo:
        mp3 = CLIPS / (j['hash'] + '.mp3')
        if not mp3.exists():
            continue
        b = mp3.read_bytes()
        buf = packs.setdefault(j['pack'], bytearray())
        ms = round(len(np.load(CLIPS / (j['hash'] + '.npz'), allow_pickle=True)['x']) / RATE * 1000)
        clips[j['key']] = [j['pack'], len(buf), len(b), ms]
        buf += b
    for n, b in packs.items():
        (OUT / f'{n}.mp3').write_bytes(b)
    (OUT / 'index.json').write_text(json.dumps({'packs': {n: len(b) for n, b in packs.items()}, 'clips': clips}, separators=(',', ':'), ensure_ascii=False))
    print(f'{made} new, {len(clips)} clips, {sum(c[3] for c in clips.values()) / 1000:.0f} s, {sum(map(len, packs.values())) / 1e6:.2f} MB', {n: round(len(b) / 1e6, 2) for n, b in packs.items()})


if __name__ == '__main__':
    main()
