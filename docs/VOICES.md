# Voices

Script: `src/game/lines.ts`. Player: `src/audio/voices.ts`. Clips: `public/voice/`. Check by ear: `/gallery.html?d=voices` (search, play all, mark odd ones, copy the list).

## Where the voices come from
Everybody speaks through Google Gemini speech (`gemini.py`), at the wish of the owner: Kokoro and Azure were rejected by ear, and the ElevenLabs voices were not Singlish enough. Nothing is done to pitch or pace. The three tourists keep foreign accents on purpose.

Most people have a voice designed from one sentence (written next to each in `VOICES`, `people.py`) and kept in the Google Cloud project; Google deletes a designed voice that is not used for a year. It uses the gcloud sign-in, and `SGBUS_GCP` names the project that pays.

```
V=~/.cache/sg-bus/voice-venv/bin/python
$V tools/voices/build.py --dry                          # after editing lines.ts or people.py: what is new
SGBUS_GCP=my-project $V tools/voices/takes.py           # several takes of each new line, keeps the best, stops at --budget
SGBUS_GCP=my-project $V tools/voices/build.py           # pack; speaks anything that is still missing once
```

**What we learned**
- The line matters as much as the voice. "Long sleeve. Whose idea?" comes out foreign from anybody; "Wear long sleeve for what, sia." does not.
- One voice gives very different takes. Record several.
- A plain description ("a no-nonsense Singaporean auntie, late 50s, strong Singlish accent") works better than a long one. Long ones, and lines with shouting, turn into a caricature.
- `gemini-3.8-flash-tts` reads its text word for word, so a description belongs in a designed voice. `gemini-3.1-flash-tts-preview` takes the description along with every line (makcik).
- Google does not make children's voices, so a young woman speaks Ah Boy.
- A listening model finds wrong words well but judges accents badly: it gave the same voice 7.7 and then 3.8. An ear decides.

**Checked on 24 Dec 2026:** 423 clips, 1,032 s, 5.37 MB. A listening model wrote down every clip and found no wrong words that matter. The 13 voices made last (uncles, students, NSF, rider, office man, police, DJ, Ah Boy) have not been approved by ear yet.

# The local engine

## Where the sound comes from
Made on this machine by an open speech model. No recordings of real people, no copy of a known person.

| | |
|---|---|
| Model | Kokoro-82M v1.0, ONNX export, `kokoro-v1.0.onnx`, 325,505,369 bytes, sha256 `beb0d184…f0df3a` |
| Voice table | `voices-v1.0.bin`, 28,214,398 bytes, sha256 `bca610b8…f1fbf7d` |
| From | github.com/thewh1teagle/kokoro-onnx, release `model-files-v1.1` (model by hexgrad) |
| Licence | model weights Apache 2.0; the `kokoro-onnx` package MIT |
| Kept in | `~/.cache/sg-bus/voice-model` (not in the project, not shipped) |

Build tools only, not shipped: onnxruntime, onnx, numpy, scipy, praat-parselmouth, pocketsphinx (for the checks), espeak-ng (British phonemes for words not in our dictionary), ffmpeg.

## Make or change clips locally
```
uv venv --python 3.12 ~/.cache/sg-bus/voice-venv
uv pip install --python ~/.cache/sg-bus/voice-venv/bin/python kokoro-onnx onnx scipy praat-parselmouth pocketsphinx
~/.cache/sg-bus/voice-venv/bin/python tools/voices/build.py --engine local       # after editing lines.ts
~/.cache/sg-bus/voice-venv/bin/python tools/voices/build.py --names names.txt    # more stop names, one per line, added to tools/voices/names.txt
~/.cache/sg-bus/voice-venv/bin/python tools/voices/check.py --asr                # measurements
```
Only new or changed lines are spoken again (cache: `~/.cache/sg-bus/voice-clips`). Editing `singlish.py`, `synth.py` or `engine.py` speaks everything again, about 10 minutes for all 423 clips. `--names` files are not remembered: put lasting names into `tools/voices/names.txt`.

**A word sounds wrong?** `python tools/voices/singlish.py "the sentence"` shows what is said. Fix the word in `LEX_TEXT` in `tools/voices/singlish.py` (syllables split by `.`, `,` = weak start, digits = tone 1 low to 5 high). **A person sounds wrong?** Edit `tools/voices/people.py`.

## How the accent is made
Voice choice alone gives a foreigner reading English. So the model is cut in three (`engine.py`) and we set sounds, timing and pitch ourselves:
- **Sounds** (`singlish.py`): hand-written dictionary. One vowel for sit/seat, one for full/fool, "late" and "go" with still vowels, th as t/d (f at the end), "just" = jas, "first" = fəs, final p/t/k held with no burst, final b/d/g/v/z voiceless, l dropped after o/u sounds, no r after vowels, small words not swallowed.
- **Timing** (`synth.py`): vowels more even than British, about as even as measured Singlish; no comma pause before a particle ("never study, sia").
- **Pitch**: each word ends high, the sentence falls only at its end, and particles have their own tune: lah 31, lor 33, sia 24, leh 33, hor 21, meh 55, ah 32, ah? 33, "what" 21, "or not?" 31. A comma phrase ends high level (44), small words start low (2).
- **Where the rules come from**: sia, meh and what: Soh, Lee and Tan 2022 (Languages 7(3):243). Particles in general: Jung 2025 (PACLIC). hor: Lee 2024 (Pragmatics and Society). Word and phrase tunes: Chong 2012 (UCLA). Sounds: Deterding 2005. Evenness: published vowel nPVI of 44 for Singlish, 52 for formal Singapore English, 57 for British.
- **Three strengths**: 0 announcer, 1 most people, 2 uncles and aunties. Small habits per community, kept light on purpose.
- **People** (`people.py`): 22 Singaporeans and 3 visitors, each a mix of Kokoro voices with own pitch, pace and mouth size. Visitors keep the model's American, British and (approximate) Australian speech.

## For the game code
- `pick(situation, who?)` gives a line not heard lately, or null during the situation's cooldown. `say(line, who, pos?)`: with `pos` a street voice, without it a passenger. boss/dj go to the radio, announcer to the announcement channel.
- `boss_start`, `boss_steer`, ... are the tutorial steps; `boss_radio` is small talk.
- One turn at a time for radio, announcer and passengers. Auntie Mei starts at once and everybody else drops to 30%. At most two street voices; more people still get a subtitle. While she talks only crash, pavement and missed-bus shouts are heard in the street.
- `say` is emitted when a line starts, so subtitles match. A passenger line that waited 2.5 s, or a DJ line that waited 5 s, is dropped without a subtitle.
- `announce('Opposite Orchard Station Exit 13')` finds "Orchard Station". A name without a clip gives a subtitle only.
- Before `load()` ends, or before the first tap, everything works with subtitles only.

## What was measured for the local clips (23 Dec 2026)
The numbers show that the clips were clean and that the words could be made out. By ear the accent was wrong, so they are no longer used.

| | |
|---|---|
| Clips | 423: 376 lines (a few by two people, so 383 clips) and 40 stop names, 13 minutes, 25 people |
| Size | 4.12 MB of mp3 (street 1.55, passengers 1.29, radio 0.66, boss 0.61) and a 22 kB index |
| Loudness | every clip -19.0 LUFS, highest sample 0.82 before mp3, nothing clipped |
| Silence | longest gap inside a clip 0.24 s |
| Speed | 3.9 (announcer) to 5.4 (taxi uncle) syllables a second |
| Pitch, middle | 114 Hz (pakcik) to 318 Hz (ahboy) |
| Particle tunes, semitones | ah -1.7, ah? 0.0, lah -1.8, lah! -2.9, leh +1.0, lor +0.3, sia +0.8 (planned as a clearer rise), hor -2.5, meh -0.7 (high, nearly level), "what" -1.1 |
| "late" vowel, how far the tongue moves (F2) | ours 9 to 89 Hz (5 people), the model's own American and British voices 245 to 627 Hz |
| Evenness of vowel lengths (nPVI, lower is more even) | ours 43; the model's own British voice 55; published for Singlish 44. We leave out the last syllable of a phrase, a study may not, so the match is rough |
| Read back by PocketSphinx | right line for 420 of 423; with a plain American dictionary 409 of 423 |

The read-back is an easy test: the recogniser only has to choose between lines of this script. PocketSphinx was used because its small model comes inside the pip package. The "late" figures come from the first build; the vowels have not been changed since, the timing has.
