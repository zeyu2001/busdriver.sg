"""Text -> Singapore English syllables with tones.

Three steps:
  1. look the word up in LEX (written by hand, "careful" Singapore English), or take espeak's British
     phonemes and move the vowels over (`from_british`);
  2. `accent()` makes it more or less broad and adds the habits of a group;
  3. `tones()` gives each syllable a pitch level 1 (low) .. 5 (high, 6 = higher still).

Notes on the accent (Deterding 2007; Low & Brown 2005; Bao 1998; Ng 2011 on word-final high tones; Lim 2007 on particles):
  no long/short vowel pairs (KIT=FLEECE, FOOT=GOOSE, LOT=THOUGHT, STRUT=START, and TRAP=DRESS when broad),
  FACE and GOAT are single vowels [e] [o], th is t/d (f at the end of a word), final clusters lose their t/d,
  final voiced sounds go voiceless, final stops have no burst, final l often goes, no r after vowels and no linking r,
  small words keep their full vowel (to = tu, for = fo, can = ken), syllables have nearly equal length,
  a word starts mid (or low if its first syllable is weak) and ENDS HIGH; the pitch falls only at the end of the sentence.

LEX notation: '.' splits syllables, a leading ',' marks a weak first syllable, digits after a syllable are a
fixed tone contour (loan words and particles).
"""
import re
from dataclasses import dataclass

VOW = 'iueoɛɔaəæ'
LEX_TEXT = """
a ,ə | an ,ən | the ,ðə | to ,tu | of ,ɔv | is ,iz | are ,a | and ,ænd | at ,æt | for ,fɔ | from ,fɹɔm | in ,in | it ,it | it's ,its
you ,ju | your ,jɔ | you're ,jɔ | my ,mai | i ,ai | i'm ,aim | he ,hi | he's ,hiz | we ,wi | we're ,wi.jə | we've ,wiv | they ,ðe | his ,hiz
their ,ðɛ | our au.wə | or ,ɔ | if ,if | but ,bat | on ɔn | us as | this ðis | that ðæt | than ðæn | then ðɛn | there ðɛ | there's ðɛz
can kæn | cannot kæ.nɔt | got ɡɔt | have hæv | haven't hæ.vənt | was wɔz | what wat | who hu | whose huz | how hau | where wɛ | why wai | yours jɔz
f1 ɛf.wan | a1 e.wan | cca si.si.e | coe si.o.i | cte si.ti.i | pie pi.ai.i | erp i.a.pi | fm ɛf.ɛm | ord o.a.di | ot o.ti | mrt ɛm.a.ti | ymca wai.ɛm.si.e | smu ɛs.ɛm.ju

accelerator æk.sɛ.lə.ɹe.tə | aeroplane ɛ.ɹo.plen | after af.tə | again ,ə.ɡen | ago ,ə.ɡo | aircon ɛ.kɔn | airport ɛ.pɔt | already ɔ.ɹɛ.di | also ɔ.so
angry æŋ.ɡɹi | anyhow ɛ.ni.hau | anyone ɛ.ni.wan | anything ɛ.ni.θiŋ | ask ask | auntie an.ti | away ,ə.we | become ,bi.kam | before ,bi.fɔ | behind ,bi.haind
believe ,bi.liv | beard biəd | bathe beð | captain kæp.tən | captains kæp.tənz | careful kɛ.ful | causeway kɔz.we | chance ʧans | centre sɛn.tə | chicken ʧi.kən
climbing klai.miŋ | clothes kloz | collect ,kɔ.lɛkt | complain ,kɔm.plen | complaint ,kɔm.plent | complex kɔm.plɛks | confirm kɔn.fəm | control ,kɔn.tɹol | correct ,kɔ.ɹɛkt
convention ,kɔn.vɛn.ʃən | cucumber kju.kam.bə | dancing dan.siŋ | design ,di.zain | discuss ,dis.kas | door-to-door dɔ.tu.dɔ | earlier ə.li.jə | enough ,i.naf | egg eɡ | eggs eɡz | leg leɡ | head hed
everybody ɛv.ɹi.bɔ.di | every ɛv.ɹi | everywhere ɛv.ɹi.wɛ | exam ,ɛk.zæm | excuse ,ɛks.kjuz | expensive ,ɛks.pɛn.siv | extra ɛks.tɹa | family fæm.li | fast fast | faster fas.tə
finally fai.nə.li | forget ,fɔ.ɡɛt | gently ʤɛnt.li | grandchildren ɡɹæn.ʧil.dɹən | grandfather ɡɹæn.fa.ðə | hawker hɔ.kə | hear hi.jə | hello hɛ.lo | here hi.jə | hero hi.ɹo | hour au.wə
hundred han.dɹəd | idea ,ai.di.jə | improve ,im.pɹuv | inside ,in.said | last last | laundry lɔn.dɹi | live liv | lottery lɔ.tə.ɹi | mall mɔl | merlion mə.lai.jən | medicated mɛ.di.ke.təd
meow mi.jau | months manθs | near ni.jə | nearly ni.jə.li | nobody no.bɔ.di | one wan | ones wanz | only on.li | orchard ɔ.ʧəd | over o.və | overhead o.və.hed | packet pæ.kət | past past
pavement pev.mənt | pedestrian ,pə.dɛs.tɹi.jən | percent ,pə.sɛnt | perfect pə.fɛkt | petrol pɛ.tɹol | power pau.wə | pretend ,pɹi.tɛnd | project pɹɔ.ʤɛkt | properly pɹɔ.pə.li | real ɹi.jəl | really ɹi.jə.li
rear ɹi.jə | reserve ,ɹi.zəv | return ,ɹi.tən | reverse ,ɹi.vəs | sardines sa.dinz | sauna sɔ.na | says sɛz | singapore siŋ.ɡa.pɔ | sir sə | some sam | somebody sam.bɔ.di | someone sam.wan
steer sti.jə | strategy stɹæ.tə.ʤi | thirty θə.ti | tired tai.jəd | tissue ti.ʃu | tissues ti.ʃuz | today ,tu.de | together ,tu.ɡɛ.ðə | toilet tɔi.lət | tomorrow ,tu.mɔ.ɹo | tonight ,tu.nait
trousers tɹau.zəz | tuition ,tju.wi.ʃən | umbrella ,am.bɹɛ.la | uncle aŋ.kəl | uniform ju.ni.fɔm | until ,an.til | use juz | vegetable vɛʤ.tə.bəl | vegetables vɛʤ.tə.bəlz | vintage vin.tɛʤ
viral vai.ɹəl | weekend wik.ɛnd | whoa wo5 | with ,wið | dear di.jə | eighty e.ti | sleepy sli.pi | slowly slo.li | okay o.ke | please pliz | minute mi.nit | minutes mi.nits | mirror mi.ɹə
handsome hæn.sam | handrail hænd.ɹel | hands hændz | medicine mɛ.di.sin | terminal tə.mi.nəl | station ste.ʃən | police ,pə.lis | bus bas | stop stɔp | rain ɹen | years ji.jəz | don't dont | won't wont

ah a32 | lah la31 | leh lɛ33 | lor lɔ33 | loh lo53 | meh mɛ55 | hor hɔ21 | sia sia24 | eh ɛ43 | oi ɔi53 | oh o42 | wah wa45 | aiyo ai4.jo52 | aiyoyo ai4.jo4.jo52 | alamak a3.la3.mak53 | adoi a3.dɔi52
walao wa5.lau31 | shiok ʃiɔk54 | siao siau53 | liao liau31 | sian siɛn22 | zai zai32 | paiseh pai5.sɛ21 | jialat ʤia2.lat44 | kiasu kia2.su44 | kena kə2.na44 | tabao ta3.pau44 | gau ɡau22 | chope ʧop4
bojio bo3.ʤio44 | tahan ta3.han44 | lepak lɛ3.pak4 | relak ,ɹi.lɛk4 | belanja bə2.lan3.ʤa4 | pom pɔm55 | pi pi33 | encik ən3.ʧek4
kopi ko2.pi44 | kopi-o ko2.pi3.ɔ44 | kopi-c ko2.pi3.si44 | teh tɛ24 | teh-c tɛ2.si44 | teh-o tɛ2.ɔ44 | kosong ko3.sɔŋ44 | peng pɛŋ44 | siew siu4 | dai dai24 | halia ha3.li4.ja3 | prata pɾa3.ta4 | kaya ka3.ja4 | kachang ka3.ʧaŋ4 | koi kɔi4
mao mau5 | shan ʃan5 | wang waŋ35 | mei mei34 | tarik ta3.ɾek4 | kurang ku3.ɾaŋ4 | manis ma3.nis4 | ya ja32 | tunggu tuŋ3.ɡu4 | apa a3.pə4 | khabar ka3.ba43 | lambat lam3.bat4 | terima tə3.ɾi3.mə4 | kasih ka3.se43
hujan hu3.ʤan42 | panas pa3.nas42 | sabar sa3.ba42 | dei ɖei42 | amma am4.ma42 | nandri nan4.dɾi3 | durian du.ɹi.jæn

bugis bu.ɡis | tuas tu.was | marina ma.ɹi.na | bay be | sands sændz | theatre ti.jə.tə | somerset sa.mə.sɛt | dhoby do.bi | ghaut ɡɔt | bencoolen ,bɛn.ku.lən | bras bɹas | basah ba.sa | raffles ɹæ.fəlz | hotel ho.tɛl
capitol kæ.pi.tɔl | building bil.diŋ | suntec san.tɛk | promenade pɹɔ.mə.nad | esplanade ɛs.plə.ned | bayfront be.fɹant | financial ,fai.næn.ʃəl | clarke klak | quay ki | hong hɔŋ | lim lim | chinatown ʧai.na.taun
india in.di.ja | little li.təl | tekka tɛk.ka | newton nju.tən | food fud | farrer fæ.ɹə | rochor ɹo.ʧɔ | sultan sal.tən | mosque mɔsk | golden ɡol.dən | mile mail | fullerton fu.lə.tən | square skwɛ
place ples | shenton ʃɛn.tən | tiong tiɔŋ | bahru ba.ɹu | market ma.kət | havelock hæv.lɔk | great ɡɹet | world wəld | outram u.tɹəm | management mæ.nɛʤ.mənt | university ju.ni.və.si.ti | jalan ʤa.lan | besar bə.sa
kandang kan.daŋ | kerbau kə.bau | hospital hɔs.pi.təl | queen kwin | street stɹit | kampong kam.pɔŋ | tanjong tan.ʤɔŋ | pagar pa.ɡa | lavender læ.vɛn.də | next nekst | want want | red ɹed | satu sa3.tu4 | lion lai.jən | policeman ,pə.lis.mən | biscuits bis.kits | junction ʤaŋk.ʃən
"""
LEX = {}
for _e in re.split(r'[|\n]', LEX_TEXT):
    if _e.strip():
        _w, _p = _e.split()
        LEX[_w] = _p

PARTICLES = {'ah', 'lah', 'leh', 'lor', 'loh', 'meh', 'hor', 'sia', 'ya'}
OPENERS = {'driver', 'uncle', 'wah', 'walao', 'eh', 'oi', 'aiyo', 'alamak', 'adoi', 'hello', 'okay', 'boss', 'bro', 'captain'}
WH = {'what', 'who', 'where', 'why', 'how', 'whose', 'which', 'when'}

_BR = [('tʃ', 'ʧ'), ('dʒ', 'ʤ'), ('aɪə', 'ai.jə'), ('aʊə', 'au.wə'), ('iːɪ', 'i.i'), ('eɪ', 'e'), ('əʊ', 'o'), ('aɪ', 'ḁi'), ('aʊ', 'ḁu'), ('ɔɪ', 'ɔi'), ('eə', 'ɛ'), ('ʊə', 'uə'),
       ('iːə', 'iə'), ('ɑː', 'ḁ'), ('ɔː', 'ɔ'), ('ɜː', 'ə'), ('uː', 'u'), ('iː', 'i'), ('a', 'æ'), ('ʌ', 'ḁ'), ('ɒ', 'ɔ'), ('ɪ', 'i'), ('ʊ', 'u'), ('ɐ', 'ə'), ('ᵻ', 'i'), ('ḁ', 'a'), ('ː', ''), ('ˌ', ''), ('n̩', 'ən'), ('l̩', 'əl')]
_ONSETS = set('p b t d k ɡ f v θ ð s z ʃ ʒ h m n l ɹ w j ʧ ʤ pl pɹ bl bɹ tɹ dɹ kl kɹ ɡl ɡɹ fl fɹ θɹ sp st sk sl sm sn sw spl spɹ stɹ skɹ skw kw tw kj mj nj fj hj bj pj tj dj vj ʃɹ'.split())
_DIPH = {'ai', 'au', 'ɔi', 'iə', 'uə', 'ei', 'iu', 'ia', 'io', 'iɔ', 'iɛ'}


def from_british(ipa):
    """espeak en-gb phonemes -> careful Singapore English in LEX notation. The first weak syllable keeps its mark."""
    s = ipa.replace(' ', '').replace('\u200d', '')
    weak = re.search(rf'[{VOW}aɪʊɒʌɐ].*ˈ', s) is not None
    s = s.replace('ˈ', '')
    for a, b in _BR:
        s = s.replace(a, b)
    out, i, cons, syl = [], 0, '', []
    while i < len(s):
        c = s[i]
        if c == '.':
            i += 1
            continue
        if c in VOW:
            v = s[i:i + 2] if s[i:i + 2] in _DIPH else c
            i += len(v)
            if not syl:
                syl.append([cons, v, ''])
            else:
                k = next(k for k in range(len(cons) + 1) if cons[k:] in _ONSETS or k == len(cons))
                syl[-1][2] = cons[:k]
                syl.append([cons[k:], v, ''])
            cons = ''
        else:
            cons += c
            i += 1
    if syl:
        syl[-1][2] = cons
    else:
        syl = [[cons, '', '']]
    return (',' if weak and len(syl) > 1 else '') + '.'.join(a + b + c for a, b, c in syl)


@dataclass
class Syl:
    on: str
    nuc: str
    co: str
    tone: str = ''        # contour in levels, e.g. '31'
    weak: bool = False
    word: int = 0
    last: bool = False    # last syllable of its word
    particle: bool = False
    end: str = ''         # punctuation that follows
    stress: str = ''
    size: float = 1.0     # length compared with a plain syllable


_espeak = None


def british(word):
    global _espeak
    if _espeak is None:
        from kokoro_onnx.tokenizer import Tokenizer
        import phonemizer
        Tokenizer()
        _espeak = lambda w, lang='en-gb', **k: phonemizer.phonemize(w, lang, with_stress=True, strip=True, **k)
    return _espeak(word)


def say_as(word):
    """Pronunciation in LEX notation, and whether it was written by hand."""
    w = word.lower().replace('’', "'")
    if w in LEX:
        return LEX[w], True
    if '-' in w:
        parts = [say_as(p) for p in w.split('-')]
        return '.'.join(p[0].replace(',', '') for p in parts), all(p[1] for p in parts)
    return from_british(british(w)), False


def syllables(text):
    """List of syllables with word numbers and the punctuation after each word."""
    out = []
    toks = re.findall(r"[A-Za-z0-9'’-]+|[.,!?:;…]+", text)
    n = 0
    for t in toks:
        if re.match(r'[.,!?:;…]', t):
            if out:
                out[-1].end = ',' if t[0] in ':;' else t[0]
            continue
        p, _ = say_as(t)
        part = t.lower() in PARTICLES
        parts = p.lstrip(',').split('.')
        for i, s in enumerate(parts):
            m = re.match(rf'^([^{VOW}]*)([{VOW}]+)([^{VOW}\d]*)(\d*)$', s)
            if not m:
                raise ValueError(f'cannot split syllable {s!r} in {t!r}')
            out.append(Syl(m[1], m[2], m[3], m[4], weak=(p[0] == ',' and i == 0), word=n, last=i == len(parts) - 1, particle=part))
        n += 1
    words = [t.lower() for t in toks if not re.match(r'[.,!?:;…]', t)]
    names = [t for t in toks if not re.match(r'[.,!?:;…]', t)]
    for k, s in enumerate(out):
        w = words[s.word]
        # "Ah Ginger": here ah is part of a name
        if w == 'ah' and names[s.word] == 'Ah' and not s.end and s.word + 1 < len(names) and names[s.word + 1][0].isupper():
            s.particle, s.tone = False, '3'
        # the comma in "never study, sia" is for the eye; nobody pauses there
        if s.end == ',':
            tail = []
            for q in out[k + 1:]:
                if q.last:
                    tail.append(words[q.word])
                if q.end:
                    break
            if tail and (tail[0] in PARTICLES and len(tail) == 1 or tail in (['what'], ['can'], ['right'], ['is', 'it'], ['you', 'know'])) and out[k + 1].word:
                lead = [x for x in out[:k + 1] if x.word == s.word]
                if not (lead[0].word == 0 and words[0] in OPENERS):
                    s.end = ''
                    if tail == ['what']:
                        out[k + 1].particle, out[k + 1].tone = True, '21'
    return out, words


DEVOICE = str.maketrans('bdɡvzʤʒð', 'ptkfsʧʃf')
STOPS = 'ptkʔ'


def accent(syls, broad, group=''):
    """broad 0 = newsreader, 1 = everyday, 2 = coffee shop. group: chinese, malay, indian, eurasian."""
    for i, s in enumerate(syls):
        nx = syls[i + 1] if i + 1 < len(syls) else None
        on, co, nuc = s.on, s.co, s.nuc
        if broad >= 1:
            on = on.replace('θ', 't').replace('ð', 'd')
            nuc = nuc.replace('æ', 'ɛ')
            hard_t = co.endswith('t')
            co = co.replace('θ', 'f').translate(DEVOICE) if s.last else co.replace('θ', 't').replace('ð', 'd')
        plain_l = co == 'l'
        if s.last and co:
            if broad == 0:
                # even in careful speech the t/d goes when a consonant follows: "next stop" = neks stop
                if len(co) > 1 and co[-1] in 'td' and nx and not s.end and nx.on:
                    co = co[:-1]
            else:
                while len(co) > 1 and co[-1] in 'tdk' and co[-2] != 'l' and co not in ('sk',):
                    co = co[:-1]                                  # just -> jas, think -> ting
                if co == 'sk':
                    co = 's' if broad == 2 else 'sk'
                if co in ('nfs', 'nts', 'ntf'):
                    co = 'ns'                                     # months -> mans, cents -> sens
                if broad == 2 and len(co) > 1 and co[-1] == 's' and co[0] in 'ptk':
                    co = co if s.word else 's'
        if co.startswith('l'):
            if nx and not s.end and not nx.on:
                pass                                              # "pull over" keeps its l
            elif nuc[-1] in 'ɔou' and (broad == 2 or broad == 1 and plain_l):
                co = co[1:]                                       # small -> smo, school -> sku
            elif broad == 2 and nuc == 'ə' and i and syls[i - 1].word == s.word:
                nuc, co = 'o', co[1:]                             # people -> pipo
            elif broad == 2 and len(co) > 1:
                co = co[1:]
        if broad == 2 and co == 't' or broad == 1 and co == 't' and hard_t and (s.end or nx and nx.on):
            co = 'ʔ'
        if broad == 2 and co == 'k' and group in ('chinese', 'malay') and (s.end or nx and nx.on):
            co = 'ʔ'
        if group == 'indian':
            on = on.replace('v', 'ʋ')                             # lips do not touch; curled t/d only in Tamil words, more would be a caricature
        if group in ('indian', 'malay') and broad == 2:
            on = on.replace('ɹ', 'ɾ')
        s.on, s.co, s.nuc = on, co, nuc
    # double consonant across a syllable border is one long one
    for a, b in zip(syls, syls[1:]):
        if a.word == b.word and a.co and b.on and a.co[-1] == b.on[0] and a.co[-1] not in 'mnŋsl':
            a.co = a.co[:-1]
    return syls


def tones(syls, words):
    """Pitch level per syllable, and relative length."""
    start = 0
    while start < len(syls):
        stop = start
        while stop < len(syls) - 1 and not syls[stop].end:
            stop += 1
        ph = syls[start:stop + 1]
        mark = ph[-1].end or '.'
        # a comma phrase takes the mood of its sentence
        k = stop
        while mark == ',' and k < len(syls) - 1:
            k += 1
            if syls[k].end and syls[k].end != ',':
                break
        mood = syls[k].end or '.'
        ws = [words[s.word] for s in ph if s.last]
        for i, s in enumerate(ph):
            nx = ph[i + 1] if i + 1 < len(ph) else None
            final = nx is None
            before_part = nx is not None and nx.particle and s.last
            s.size = 0.72 if s.weak else 1.0
            w = words[s.word]
            if s.particle:
                if w == 'ah' and mark == '?':
                    s.tone = '33'
                elif w == 'ah' and len(ws) == 1:
                    s.tone = '42'
                elif w == 'lah' and mood == '!':
                    s.tone = '41'
                elif w == 'hor' and mark == '?':
                    s.tone = '24'       # asks for agreement; without the question mark it warns and falls
                s.size = 1.55 if final else 1.1
                continue
            if final and s.last:
                s.size = 1.5
                if s.tone:
                    continue
                if mark == '?':
                    if ws[-2:] == ['or', 'not']:
                        s.tone = '31'
                    elif WH & set(ws) or w == 'right' and len(ws) > 4:
                        s.tone = '42'
                    else:
                        s.tone = '35'
                elif mark == ',':
                    s.tone, s.size = '44', 1.3
                elif mark == '!':
                    s.tone = '52'
                else:
                    s.tone = '42'
                continue
            if s.tone:
                if before_part:
                    s.size = 1.15
                continue
            if s.weak:
                s.tone = '2' if not s.last or nx and not nx.particle and nx.word != s.word else '3'   # a phrase starts low and ends high
            elif s.last:
                s.tone = '4'
                if before_part:
                    s.size = 1.15
            else:
                s.tone = '3'
        if start == 0 or syls[start - 1].end in '.!?':          # the first phrase of a sentence has the widest reach, later ones shrink
            top = next((s for s in ph[:-1] if s.last and s.tone == '4'), None)
            if top:
                top.tone = '5'
        start = stop + 1
    return syls


def phonemes(syls):
    """The string for the model, and for every symbol (syllable number, role). Roles: on, mark, nuc, co, gap, stop."""
    ph, role = '', []

    def add(s, k, r):
        nonlocal ph
        ph += s
        role.extend([(k, r)] * len(s))
    for k, s in enumerate(syls):
        if k and s.word != syls[k - 1].word:
            add(' ', k - 1, 'gap')
        add(s.on, k, 'on')
        if not s.weak:
            first = k == 0 or syls[k - 1].word != s.word or syls[k - 1].weak
            add('ˈ' if first else 'ˌ', k, 'mark')
        add(s.nuc, k, 'nuc')
        add(s.co, k, 'co')
        if s.end:
            add(s.end, k, 'stop')
    if syls and not syls[-1].end:
        add('.', len(syls) - 1, 'stop')
    return ph, role


def speak(text, broad=1, group=''):
    s, w = syllables(text)
    return tones(accent(s, broad, group), w)


if __name__ == '__main__':
    import sys
    if len(sys.argv) > 1 and sys.argv[1] == '--words':
        for w in sys.stdin.read().split():
            p, hand = say_as(w)
            print(f"{w}={p}{'' if hand else '*'}", end='  ')
        print()
    else:
        for b in (0, 1, 2):
            s = speak(' '.join(sys.argv[1:]), b)
            print(b, phonemes(s)[0], ' '.join(x.tone for x in s))
