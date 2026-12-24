"""Syllables with tones -> audio: our timing and our pitch, Kokoro's sound."""
import re
import zlib
import numpy as np
from scipy import signal
from engine import RATE, FRAME, Engine
import singlish

LEAD = 3                 # half frames: the decoder says each sound about 37 ms before the time its symbol is given


def _hash(s):
    return zlib.crc32(s.encode()) / 2 ** 32


def plan_timing(raw, role, syls, p):
    """Frames per symbol. The model proposes; we pull every syllable some way towards the same length.
    Not all the way: published vowel nPVI is 57 for British, 52 for formal Singapore English and 44 for Singlish. Aim for the last,
    full vowels already do most of the work, and perfectly equal syllables sound like a robot.
    The first and last symbol hold the breath around the text: leave them alone, or the first sounds get crushed."""
    d = raw.astype(float).copy()
    r = [(-1, 'pad'), *role, (-1, 'pad')]
    pace = p['syl'] / 0.212
    for k, s in enumerate(syls):
        cons = [i for i, (q, x) in enumerate(r) if q == k and x in ('on', 'co')]
        vow = [i for i, (q, x) in enumerate(r) if q == k and x in ('mark', 'nuc')]
        # before a pause the model stretches the very last sound; people here stretch the vowel, and not for long
        for i in cons:
            d[i] = min(d[i], 4.0)
        cap = 11.0 if s.particle else 9.0 if s.end else 7.0
        if d[vow].sum() > cap:
            d[vow] *= cap / d[vow].sum()
        have = d[cons + vow].sum()
        want = p['syl'] * RATE / FRAME * s.size * (0.72 + 0.1 * (len(s.on) + len(s.nuc) + len(s.co)))
        total = want ** p['even'] * (have * pace * (0.72 if s.weak else 1.2 if s.last else 0.9)) ** (1 - p['even'])
        g = np.clip(total / have, 0.6, 1.7)
        for i in cons:
            d[i] = max(d[i] * np.sqrt(g), 1.4)
            if r[i][1] == 'co' and p['ph'][i - 1] in 'ptkʔ':
                d[i] = min(d[i], 2.4)                         # clipped endings
        d[vow] *= max(total - d[cons].sum(), 1.6 if s.weak else 2.5) / d[vow].sum()
    alone = {k for k, s in enumerate(syls) if s.end == ',' and (k == 0 or syls[k - 1].word == s.word) and s.word == 0}
    for i, (q, x) in enumerate(r):
        if x == 'gap':
            d[i] = max(1.0, d[i] * 0.55)                      # words run on
        elif x == 'stop' and q < len(syls) - 1:
            top = {',': 5 if q in alone else 7}.get(p['ph'][i - 1], 11)
            d[i] = min(d[i] * pace, top) * p.get('pause', 1)
    # round with carry, so that the total stays right
    out, err = np.zeros(len(d)), 0.0
    for i, x in enumerate(d):
        n = max(1, round(x + err))
        err = np.clip(err + x - n, -1.5, 1.5)
        out[i] = n
    return out


def plan_pitch(model_f0, dur, role, syls, p):
    """F0 per half frame: tone targets over the vowels, with the model's fine movement kept on top."""
    edge = np.maximum(np.concatenate([[0], np.cumsum(dur)]) * 2 - LEAD, 0)
    r = [(-1, 'pad'), *role, (-1, 'pad')]
    n = len(model_f0)
    xs, ys = [], []
    rng = p['range']
    # the pitch drifts down over each stretch of speech, then starts again
    lvl = 0.0
    for k, s in enumerate(syls):
        nuc = [i for i, (q, x) in enumerate(r) if q == k and x in ('mark', 'nuc')]
        voiced_end = [i for i, (q, x) in enumerate(r) if q == k and x == 'co' and p['ph'][i - 1] in 'mnŋlvzðbdɡ'] or nuc
        a, b = edge[nuc[0]], edge[max(voiced_end[-1], nuc[-1]) + 1]
        t = [int(c) - 3 for c in s.tone]
        wob = (_hash(f"{p['seed']}{k}") - 0.5) * 0.5
        base = wob * 0.4 + lvl * 0.4 if s.particle else lvl + wob
        if len(t) == 1:
            xs += [a + (b - a) * 0.35, a + (b - a) * 0.95]
            ys += [t[0] + base, t[0] + base]
        else:
            for j, q in enumerate(t):
                xs.append(a + (b - a) * (0.18 + 0.77 * j / (len(t) - 1)))
                ys.append(q + base)
        lvl -= p.get('drift', 0.09)
        if s.end:
            lvl = 0.0 if s.end != ',' else lvl * 0.5
    xs, ys = np.array(xs, float), np.array(ys, float)
    for i in range(1, len(xs)):                               # np.interp needs rising x
        xs[i] = max(xs[i], xs[i - 1] + 0.5)
    want = np.interp(np.arange(n) + 0.5, xs, ys) * rng
    ker = signal.windows.gaussian(9, 1.7)
    want = np.convolve(np.pad(want, 4, mode='edge'), ker / ker.sum(), 'valid')
    v = model_f0 > 45
    if v.sum() < 4:
        return model_f0
    lf = np.interp(np.arange(n), np.flatnonzero(v), 12 * np.log2(model_f0[v]))
    k2 = signal.windows.gaussian(31, 6)
    slow = np.convolve(np.pad(lf, 15, mode='edge'), k2 / k2.sum(), 'valid')
    fine = np.clip(lf - slow, -2, 2) * 0.5
    mean = np.median(slow[v])
    target = 12 * np.log2(p['f0']) + p['rule'] * want + (1 - p['rule']) * (slow - mean) + fine
    out = model_f0.copy()
    out[v] = 2 ** (target[v] / 12)
    # the model likes to let the last vowel die in a creak; a particle must keep its tune, so vowels are always voiced
    for i, (k, x) in enumerate(r):
        if x in ('mark', 'nuc') or x in ('co', 'on') and p['ph'][i - 1] in 'mnŋlɹɾʋwj':
            # LEAD matters here: a vowel that begins while the pitch is still climbing from zero croaks
            a, b = int(edge[i]), int(edge[i + 1]) + LEAD
            out[a:b] = 2 ** (target[a:b] / 12)
        elif x == 'co' and p['ph'][i - 1] == 'ʔ' and i + 1 < len(r) and r[i + 1][1] != 'stop':
            a, b = int(edge[i]), int(edge[i + 1])
            out[a:b] = 2 ** (target[a:b] / 12)
    return out


def level_energy(nrg, dur, role, syls, p):
    """Weak syllables are not much quieter in Singapore English: move every vowel towards the mean.
    The last syllable is held at full voice until its end instead of fading from the middle."""
    edge = np.maximum(np.concatenate([[0], np.cumsum(dur)]) * 2 - LEAD, 0).astype(int)
    r = [(-1, 'pad'), *role, (-1, 'pad')]
    out = nrg.copy()
    vow = {}
    for i, (k, x) in enumerate(r):
        if x in ('mark', 'nuc') or x == 'co' and p['ph'][i - 1] in 'mnŋl':
            vow.setdefault(k, []).extend(range(edge[i], edge[i + 1]))
    top = {k: np.percentile(nrg[ix], 75) for k, ix in vow.items()}
    mean = float(np.median(list(top.values())))
    for k, ix in vow.items():
        out[ix] += p.get('level', 0.4) * (mean - top[k])
        if syls[k].end or syls[k].particle:
            t = np.linspace(0, 1, len(ix))
            floor = mean - 0.15 - 1.1 * np.clip((t - 0.6) / 0.4, 0, 1) ** 2
            out[ix] = np.maximum(out[ix], floor)
    return out


def biquad(b0, b1, b2, a0, a1, a2):
    return np.array([[b0 / a0, b1 / a0, b2 / a0, 1, a1 / a0, a2 / a0]])


def loudness(x):
    """ITU-R BS.1770 loudness (LUFS) with gating; short clips use what blocks there are."""
    def shelf(f, g, q, high):
        a, w = 10 ** (g / 40), 2 * np.pi * f / RATE
        al, c = np.sin(w) / (2 * q), np.cos(w)
        if high:
            r = 2 * np.sqrt(a) * al
            return biquad(a * ((a + 1) + (a - 1) * c + r), -2 * a * ((a - 1) + (a + 1) * c), a * ((a + 1) + (a - 1) * c - r), (a + 1) - (a - 1) * c + r, 2 * ((a - 1) - (a + 1) * c), (a + 1) - (a - 1) * c - r)
        return biquad((1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al)
    y = signal.sosfilt(np.vstack([shelf(1681.97, 4.0, 0.7071, True), shelf(38.1, 0, 0.5, False)]), x)
    n, h = int(0.4 * RATE), int(0.1 * RATE)
    if len(y) < n:
        y = np.pad(y, (0, n - len(y)))
    z = np.array([np.mean(y[i:i + n] ** 2) for i in range(0, len(y) - n + 1, h)])
    lk = -0.691 + 10 * np.log10(z + 1e-12)
    g = lk > -70
    if not g.any():
        return -70.0
    g &= lk > -0.691 + 10 * np.log10(z[g].mean()) - 10
    return float(-0.691 + 10 * np.log10(z[g].mean()))


def finish(x, p, target=-19.0):
    """High-pass, optional radio sound, one loudness, soft ceiling, short fades."""
    x = signal.sosfiltfilt(signal.butter(2, 75, 'hp', fs=RATE, output='sos'), x)
    if p.get('radio'):
        x = signal.sosfilt(signal.butter(4, [330, 3500], 'bp', fs=RATE, output='sos'), x)
        x = np.tanh(x / (np.abs(x).max() + 1e-9) * 1.8) / 1.8
    env = np.abs(x)
    on = np.flatnonzero(env > max(0.012 * env.max(), 1e-4))
    a, b = max(0, on[0] - int(0.012 * RATE)), min(len(x), on[-1] + int(0.03 * RATE))
    x = x[a:b]
    for _ in range(2):
        x = x * 10 ** ((target - loudness(x)) / 20)
        over = np.abs(x) > 0.6
        x[over] = np.sign(x[over]) * (0.6 + 0.28 * np.tanh((np.abs(x[over]) - 0.6) / 0.28))
    f = int(0.006 * RATE)
    x[:f] *= np.linspace(0, 1, f)
    f = int(0.018 * RATE)
    x[-f:] *= np.linspace(1, 0, f)
    return x.astype(np.float32), a


def mute_bursts(x, dur, role, ph):
    """A stop before a pause is held, not released: fade out inside the closure."""
    edge = np.concatenate([[0], np.cumsum(dur)]) * FRAME
    x = x.copy()
    for i, (k, r) in enumerate(role):
        if r != 'co' or ph[i] not in 'ptkʔ' or i + 1 >= len(role) or role[i + 1][1] != 'stop':
            continue
        a = int(edge[i + 1] + 0.3 * FRAME)
        z = int(edge[i + 3]) if i + 3 < len(edge) else len(x)
        f = min(int(0.018 * RATE), z - a)
        x[a:a + f] *= np.linspace(1, 0, f)
        x[a + f:z] = 0
    return x


def render(eng: Engine, text, person, raw=False):
    """Returns audio and a dict with what was planned (for the checks)."""
    p = {'syl': 0.185, 'even': 0.04, 'range': 1.7, 'rule': 0.8, 'form': 1.0, 'broad': 1, 'group': '', **person, 'seed': text}
    syls = singlish.speak(text, p['broad'], p['group'])
    ph, role = singlish.phonemes(syls)
    return _render(eng, ph, role, syls, p, raw)


def _render(eng, ph, role, syls, p, raw):
    p['ph'] = ph
    n = max(len(ph), 38)                                      # the voice tables are weak for very short texts
    st = eng.style(p['voice'], n).copy()
    if p.get('mood'):                                         # rhythm and melody may come from another voice than the sound
        st[:, 128:] = eng.style(p['mood'], n)[:, 128:]
    k = p['form']                                             # > 1 = smaller mouth and throat (younger)
    dur = plan_timing(eng.durations(ph, st), role, syls, {**p, 'syl': p['syl'] * k})
    f0, nrg = eng.pitch(ph, st, dur)
    f0 = plan_pitch(f0, dur, role, syls, {**p, 'f0': p['f0'] / k})
    nrg = level_energy(nrg, dur, role, syls, p)
    x = eng.wave(ph, st, dur, f0, nrg)
    x = mute_bursts(x, dur, role, ph)
    scale = 1.0
    if k != 1.0:
        up, down = 200, round(200 * k)
        x = signal.resample_poly(x, up, down)
        scale = up / down
    y, cut = finish(x, p)
    info = {'ph': ph, 'role': role, 'syls': syls, 'dur': dur, 't0': cut / RATE, 'frame': FRAME / RATE * scale}
    return (y, info, x) if raw else (y, info)


def render_foreign(eng: Engine, text, person):
    """Tourists: the stock model with its own timing and melody."""
    ph = foreign(text, person['lang'])
    st = eng.style(person['voice'], max(len(ph), 30))
    d = eng.durations(ph, st) / person.get('speed', 1.0)
    d = np.maximum(1, np.round(d))
    f0, nrg = eng.pitch(ph, st, d)
    x = eng.wave(ph, st, d, f0 * person.get('pitch', 1.0), nrg)
    y, cut = finish(x, person)
    return y, {'ph': ph, 'role': None, 'syls': None, 'dur': d, 't0': cut / RATE, 'frame': FRAME / RATE}


def foreign(text, lang):
    """espeak -> the letters Kokoro was trained with, for American, British and Australian speakers."""
    singlish.british('a')
    s = singlish._espeak(text, 'en-us' if lang == 'us' else 'en-gb', preserve_punctuation=True)
    for a, b in [('tʃ', 'ʧ'), ('dʒ', 'ʤ'), ('eɪ', 'A'), ('aɪ', 'I'), ('aʊ', 'W'), ('ɔɪ', 'Y'), ('oʊ', 'O'), ('əʊ', 'Q'), ('ɚ', 'əɹ'), ('ɜːɹ', 'ɜɹ'), ('ɐ', 'ə'), ('r', 'ɹ'), ('e', 'ɛ')]:
        s = s.replace(a, b)
    if lang == 'us':
        s = s.replace('ː', '').replace('ɾ', 'T')
    if lang == 'au':
        for a, b in [('A', 'æɪ'), ('I', 'ɒɪ'), ('W', 'æʊ'), ('Q', 'ɐʊ'), ('iː', 'ɪi')]:
            s = s.replace(a, b)
    from kokoro_onnx.config import DEFAULT_VOCAB
    return ''.join(c for c in re.sub(r'\s+', ' ', s) if c in DEFAULT_VOCAB)
