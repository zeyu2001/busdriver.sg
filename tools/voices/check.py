#!/usr/bin/env python3
"""Measure the clips, because the machine that makes them cannot listen.

  voice-venv/bin/python tools/voices/check.py [--asr]

Per person: pace, pitch, evenness of syllables (nPVI of vowel length; British English about 57, formal Singapore English 52, Singlish 44,
Mandarin and Spanish 27-30), whether FACE/GOAT vowels stand still, particle tunes, loudness, clipping, stray silence.
--asr: PocketSphinx (its US English model comes inside the pip wheel) must pick each line out of the whole script.
"""
import argparse
import collections
import re
import numpy as np
import parselmouth
from scipy import signal
from build import CLIPS, HERE, RATE, jobs
from people import PEOPLE
from synth import loudness

ARPA = {'i': 'IY', 'u': 'UW', 'e': 'EY', 'ɛ': 'EH', 'æ': 'AE', 'a': 'AA', 'ɔ': 'AO', 'o': 'OW', 'ə': 'AH', 'ai': 'AY', 'au': 'AW', 'ɔi': 'OY', 'p': 'P', 'b': 'B', 't': 'T', 'd': 'D', 'k': 'K', 'ɡ': 'G', 'f': 'F', 'v': 'V',
        'θ': 'TH', 'ð': 'DH', 's': 'S', 'z': 'Z', 'ʃ': 'SH', 'h': 'HH', 'm': 'M', 'n': 'N', 'ŋ': 'NG', 'l': 'L', 'ɹ': 'R', 'ɾ': 'R', 'w': 'W', 'j': 'Y', 'ʔ': 'T', 'ʈ': 'T', 'ɖ': 'D', 'ʋ': 'V', 'ʧ': 'CH', 'ʤ': 'JH'}


def arpa(p):
    out, i = [], 0
    p = ''.join(c for c in p if c not in '.,0123456789')
    while i < len(p):
        n = 2 if p[i:i + 2] in ARPA else 1
        if p[i:i + n] in ARPA:
            out.append(ARPA[p[i:i + n]])
        i += n
    return ' '.join(out)


def plain(text):
    """The words of a line as the recogniser spells them."""
    return [re.sub(r"[^a-z0-9']", '', w) for w in text.lower().replace('-', '').split() if re.search('[a-z0-9]', w.lower())]


def asr(todo, script=None, singlish_words=True):
    """Which line of the script does the recogniser hear? With singlish_words its dictionary also holds our pronunciations:
    that asks "is the sound clean", without them the question is "would a machine trained on Americans follow"."""
    from pocketsphinx import Decoder
    import singlish
    d = Decoder(lm=None, loglevel='FATAL', beam=1e-60, pbeam=1e-60, wbeam=1e-50, lw=1.0)
    script = script or todo
    ways = collections.defaultdict(set)
    for j in script:
        me = PEOPLE[j['person']]
        words = plain(j['text'])
        for w in words:
            ways[w]
        syls, toks = singlish.syllables(j['text'])
        if 'lang' in me or len(toks) != len(words):
            continue
        for s in singlish.accent(syls, me.get('broad', 1), me.get('group', '')):
            s.tone = ''
        for k, w in enumerate(words):
            ways[w].add(arpa(''.join(s.on + s.nuc + s.co for s in syls if s.word == k)))
    for w in sorted(ways):
        have = d.lookup_word(w)
        if have is None:
            d.add_word(w, arpa(singlish.say_as(w)[0]) or 'AH', False)
        if singlish_words:
            for n, p in enumerate(sorted(ways[w] - {have, ''}), 5):
                d.add_word(f'{w}({n})', p, False)
    d.add_word('zzz', 'Z', True)
    rules = ' | '.join(sorted({' '.join(plain(j['text'])) for j in script}))
    d.add_jsgf_string('all', f'#JSGF V1.0; grammar g; public <g> = {rules};')
    d.activate_search('all')
    good, n, bad = collections.Counter(), collections.Counter(), []
    for j in todo:
        x = np.load(CLIPS / (j['hash'] + '.npz'), allow_pickle=True)['x'].astype(float)
        y = signal.resample_poly(np.pad(x, 7200), 2, 3)
        y += np.random.default_rng(1).normal(0, 0.0008, len(y))              # pure zeros upset the recogniser
        d.start_utt()
        d.process_raw((np.clip(y, -1, 1) * 32000).astype('<i2').tobytes(), full_utt=True)
        d.end_utt()
        got = re.sub(r'\(\d+\)', '', d.hyp().hypstr) if d.hyp() else ''
        want = ' '.join(plain(j['text']))
        n[j['person']] += 1
        good[j['person']] += got == want
        if got != want:
            bad.append((j['person'], want, got))
    return good, n, bad


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--asr', action='store_true')
    ap.add_argument('-v', action='store_true')
    a = ap.parse_args()
    names = [n for n in (HERE / 'names.txt').read_text().splitlines() if n]
    todo = [j for j in jobs(names) if (CLIPS / (j['hash'] + '.npz')).exists()]
    per = collections.defaultdict(lambda: collections.defaultdict(list))
    part = collections.defaultdict(list)
    for j in todo:
        z = np.load(CLIPS / (j['hash'] + '.npz'), allow_pickle=True)
        x, info = z['x'].astype(float), z['info'].item()
        q = per[j['person']]
        q['peak'].append(np.abs(x).max())
        q['clip'].append(int((np.abs(x) > 0.985).sum()))
        q['lufs'].append(loudness(x))
        env = np.sqrt(np.convolve(x ** 2, np.ones(240) / 240, 'same'))
        quiet = env < 0.01 * env.max()
        run = max((len(r) for r in ''.join('1' if v else '0' for v in quiet[::24]).split('0')), default=0)
        q['gap'].append(run)                                   # longest silence, ms
        q['sec'].append(len(x) / RATE)
        s = parselmouth.Sound(x, RATE)
        me = PEOPLE[j['person']]
        f0 = me.get('f0', 180)
        pt = s.to_pitch_ac(0.01, max(55, f0 / 2.2), voicing_threshold=.35, pitch_ceiling=min(700, f0 * 2.4))
        f = pt.selected_array['frequency']
        q['f0'] += list(f[f > 0])
        h = s.to_harmonicity_ac(0.01, max(60, f0 / 2)).values
        q['hnr'] += list(h[h > 0])
        if info['syls'] is None:
            continue
        q['rate'].append(len(info['syls']) / (len(x) / RATE))
        edge = np.concatenate([[0], np.cumsum(info['dur'])]) * info['frame'] - info['t0'] * 1.0
        fm = s.to_formant_burg(0.01, 5, 5500 if f0 > 170 else 5000)
        prev = None
        for k, sy in enumerate(info['syls']):
            ix = [i + 1 for i, (n, r) in enumerate(info['role']) if n == k and r in ('mark', 'nuc')]
            t0, t1 = edge[ix[0]] - 0.037, edge[ix[-1] + 1] - 0.037          # see LEAD in synth.py
            if not sy.end and not sy.particle:
                if prev:
                    q['npvi'].append(200 * abs(prev - (t1 - t0)) / (prev + t1 - t0))
                prev = t1 - t0
            else:
                prev = None
            if sy.nuc in 'eo' and sy.on and t1 - t0 > 0.09:
                A, B = t0 + (t1 - t0) * .15, t0 + (t1 - t0) * .75
                v = [fm.get_value_at_time(n, t) for n in (1, 2) for t in (A, B)]
                if not np.isnan(v).any():
                    q['move_' + sy.nuc].append((v[1] - v[0], v[3] - v[2]))
            if sy.particle:
                v = [pt.get_value_at_time(t0 + (t1 - t0) * w) for w in (.3, .55, .85)]
                if not np.isnan(v).any():
                    word = ''.join((sy.on, sy.nuc, sy.co))
                    part[word + ' ' + sy.tone].append(12 * np.log2(v[2] / v[0]))
    print(f"{'person':12} clips  sec  syl/s  f0 med (10-90)   HNR  nPVI  e:dF1/dF2   o:dF1/dF2   LUFS min..max  peak  clip  max gap ms")
    for who, q in sorted(per.items()):
        m = lambda n: '%4d/%-5d' % tuple(np.median(np.array(q[n]), axis=0)) if q.get(n) else '    -     '
        p10, p50, p90 = np.percentile(q['f0'], [10, 50, 90])
        print(f"{who:12} {len(q['sec']):4} {sum(q['sec']):5.0f} {np.mean(q['rate']) if q['rate'] else 0:5.1f}  {p50:4.0f} ({p10:.0f}-{p90:.0f})".ljust(48),
              f"{np.mean(q['hnr']):4.1f} {np.mean(q['npvi']) if q['npvi'] else 0:5.0f}  {m('move_e')}  {m('move_o')}  {min(q['lufs']):.1f}..{max(q['lufs']):.1f}  {max(q['peak']):.2f}  {sum(q['clip'])}  {max(q['gap'])}")
    print('particles, semitones from 30% to 85% of the vowel:')
    print('  ' + '  '.join(f"{k}: {np.median(v):+.1f} (n={len(v)})" for k, v in sorted(part.items())))
    if a.asr:
        for own in (True, False):
            good, n, bad = asr(todo, None, own)
            print('PocketSphinx picks the right line,', 'dictionary with our pronunciations:' if own else 'plain American dictionary:', sum(good.values()), 'of', sum(n.values()))
            print('  ' + '  '.join(f'{k} {good[k]}/{n[k]}' for k in sorted(n)))
        if a.v:
            for b in bad:
                print('   ', *b, sep=' | ')


if __name__ == '__main__':
    main()
