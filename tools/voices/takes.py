#!/usr/bin/env python3
"""Record several takes of every new or changed line and keep the one that sounds most like a local.

  SGBUS_GCP=my-project ~/.cache/sg-bus/voice-venv/bin/python tools/voices/takes.py [--takes 4] [--good 8] [--budget 0.25] [--only police,ahboy]

The same voice can be spot on in one take and foreign in the next. A listening model writes down each take and scores it 0-10 for accent
and for sounding human. Lines below --good get another take until --takes or the budget (US$) is used up. Then run build.py to pack.
Scores are kept in ~/.cache/sg-bus/voice-clips/scores.json. They are a rough sieve: an ear decides about a voice.
"""
import argparse
import base64
import difflib
import io
import json
import re
import wave
from concurrent.futures import ThreadPoolExecutor
import numpy as np
import build
import gemini
from people import VOICES

MODEL = 'gemini-3.8-flash'
PRICE = dict(speech=9e-6, read=.75e-6, write=3.75e-6)  # US$ a token until 31 Dec 2026, twice that afterwards
SCORES = build.CLIPS / 'scores.json'
spent = dict(read=0, write=0)
ASK = ('You grew up in Singapore. %d numbered clips, each one line by the same speaker (%s). Judge each clip on its own and be strict: actors and speech engines that imitate Singlish score low. '
       'Reply with a JSON array of %d objects: {"heard": the exact words, "local": 0-10 how much it sounds like a real Singaporean, "human": 0-10 natural, not robotic or over-acted}.')


def cost():
    return gemini.seconds * 25 * PRICE['speech'] + spent['read'] * PRICE['read'] + spent['write'] * PRICE['write']


def wav(x):
    b = io.BytesIO()
    with wave.open(b, 'wb') as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(build.RATE)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    return base64.b64encode(b.getvalue()).decode()


def listen(who, clips):
    """[(heard, local, human)] for up to 8 clips."""
    parts = [{'text': ASK % (len(clips), who, len(clips))}]
    for i, x in enumerate(clips):
        parts += [{'text': f'Clip {i + 1}:'}, {'inlineData': {'mimeType': 'audio/wav', 'data': wav(x)}}]
    body = {'contents': [{'role': 'user', 'parts': parts}], 'generationConfig': {'responseMimeType': 'application/json', 'temperature': 0, 'thinkingConfig': {'thinkingLevel': 'LOW'}}}
    for _ in range(3):
        r = gemini._call(f'publishers/google/models/{MODEL}:generateContent', body)
        u = r.get('usageMetadata', {})
        spent['read'] += u.get('promptTokenCount', 0)
        spent['write'] += u.get('candidatesTokenCount', 0) + u.get('thoughtsTokenCount', 0)
        try:
            a = json.loads(''.join(p.get('text', '') for p in r['candidates'][0]['content']['parts']))
            if len(a) == len(clips):
                return [(str(q['heard']), float(q['local']), float(q['human'])) for q in a]
        except (KeyError, IndexError, TypeError, ValueError):
            pass
    return [('', 0., 0.)] * len(clips)


def plain(s):
    return re.sub(r'[^a-z0-9]', '', re.sub(r'\b(ah|lah|la|loh|lor|leh|eh)\b', '', s.lower()))


def score(text, heard, local, human):
    """Accent first, then a human sound; a take with wrong words is worth little."""
    return round(local * .7 + human * .3 - 12 * max(0, .85 - difflib.SequenceMatcher(None, plain(text), plain(heard)).ratio()), 2)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--takes', type=int, default=4)
    ap.add_argument('--good', type=float, default=8)
    ap.add_argument('--budget', type=float, default=.25)
    ap.add_argument('--only', help='people, separated by commas; also tries again on lines that already have a clip')
    a = ap.parse_args()
    got = json.loads(SCORES.read_text()) if SCORES.exists() else {}
    only = a.only.split(',') if a.only else None
    todo = {j['hash']: j for j in build.jobs(build.read_names()) if (j['person'] in only if only else not (build.CLIPS / (j['hash'] + '.mp3')).exists() or j['hash'] in got)}
    for n in range(a.takes):
        left = [j for h, j in todo.items() if got.get(h, {}).get('score', -9) < a.good and got.get(h, {}).get('takes', 0) < a.takes]
        if not left or cost() > a.budget:
            break
        with ThreadPoolExecutor(6) as pool:
            new = list(zip(left, pool.map(lambda j: gemini.person(j['text'], VOICES[j['person']]), left)))
            groups = []
            for p in dict.fromkeys(j['person'] for j in left):
                mine = [q for q in new if q[0]['person'] == p]
                groups += [mine[i:i + 8] for i in range(0, len(mine), 8)]
            heard = pool.map(lambda g: listen(p_name(g[0][0]['person']), [x for _, x in g]), groups)
            for g, hs in zip(groups, heard):
                for (j, x), h in zip(g, hs):
                    s, old = score(j['text'], *h), got.get(j['hash'], {})
                    if s > old.get('score', -9):
                        np.savez(build.CLIPS / (j['hash'] + '.npz'), x=x, info=np.array({}, dtype=object))
                        build.to_mp3(x, build.CLIPS / (j['hash'] + '.mp3'))
                        old = dict(score=s, local=h[1], human=h[2], heard=h[0])
                    got[j['hash']] = {**old, 'takes': got.get(j['hash'], {}).get('takes', 0) + 1}
        SCORES.write_text(json.dumps(got, indent=0))
        print(f'take {n + 1}: {len(left)} lines, US$ {cost():.3f}', flush=True)
    for p in dict.fromkeys(j['person'] for j in todo.values()):
        q = [(got[h]['score'], j['text'], got[h]['heard']) for h, j in todo.items() if j['person'] == p and h in got]
        if q:
            print(f"{p:11s} {len(q):3d} lines, mean {sum(s for s, *_ in q) / len(q):.1f}, below 6: {sum(s < 6 for s, *_ in q)}")
            for s, t, h in sorted(q)[:3]:
                if s < 6:
                    print(f'      {s:5.1f}  {t}  |  {h}')


def p_name(person):
    return dict(ahboy='a little boy', uncle_tan='uncle, 60', uncle_lim='old uncle, 70', uncle_taxi='taxi uncle', uncle_kopi='kopi stall uncle', dj='radio DJ', police='traffic policeman', student_m='student, 18', student_f='student, 18',
                rider='food delivery rider', office_m='office worker', office_f='office worker', nsf_wei='national serviceman', nsf_faiz='Malay national serviceman').get(person, person.replace('_', ' '))


if __name__ == '__main__':
    main()
