"""Voices from Google's Gemini speech models, through Vertex AI with the gcloud sign-in of this computer (no key).

SGBUS_GCP names the project that pays. Two ways to a person:
  voice_...  a voice designed once from a description and kept in the project (gemini-3.8-flash-tts reads the text word for word)
  a name     one of Google's standard voices with a description of the speaker (`who`), on gemini-3.1-flash-tts-preview
"""
import base64
import io
import json
import os
import subprocess
import threading
import time
import urllib.error
import urllib.request
import wave
import numpy as np

RATE = 24000
_token, _lock = [0.0, ''], threading.Lock()
seconds = 0.0


def _auth():
    with _lock:
        if time.time() - _token[0] > 1800:
            _token[1] = subprocess.run(['gcloud', 'auth', 'print-access-token'], capture_output=True, text=True, check=True).stdout.strip()
            _token[0] = time.time()
        return _token[1]


def _call(path, body):
    project = os.environ.get('SGBUS_GCP')
    if not project:
        raise SystemExit('Set SGBUS_GCP to the Google Cloud project that pays for the voices.')
    url = f'https://aiplatform.googleapis.com/v1beta1/projects/{project}/locations/global/{path}'
    for n in range(6):
        r = urllib.request.Request(url, data=json.dumps(body).encode(), headers={'Authorization': 'Bearer ' + _auth(), 'Content-Type': 'application/json', 'x-goog-user-project': project})
        try:
            return json.loads(urllib.request.urlopen(r, timeout=120).read())
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503) or n == 5:
                raise RuntimeError(f'Google answered {e.code}: {e.read()[:400].decode("utf8", "replace")}') from None
            time.sleep(3 * 2 ** n)


def say(text, voice, who=None):
    """24 kHz mono samples, -1..1."""
    global seconds
    model = 'gemini-3.1-flash-tts-preview' if who else 'gemini-3.8-flash-tts'
    if who:
        text = f'Read only the TRANSCRIPT aloud, in character.\n\nSPEAKER: {who}\n\nTRANSCRIPT:\n{text}'
    body = {'contents': [{'role': 'user', 'parts': [{'text': text}]}], 'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}}}
    for _ in range(3):
        r = _call(f'publishers/google/models/{model}:generateContent', body)
        try:
            b = base64.b64decode(r['candidates'][0]['content']['parts'][0]['inlineData']['data'])
        except (KeyError, IndexError):
            continue
        if b[:4] == b'RIFF':
            w = wave.open(io.BytesIO(b))
            assert (w.getframerate(), w.getnchannels()) == (RATE, 1)
            b = w.readframes(w.getnframes())
        x = np.frombuffer(b[:len(b) // 2 * 2], '<i2').astype(np.float64) / 32768
        seconds += len(x) / RATE
        if len(x) > RATE // 4 and np.abs(x).max() > 0.005:
            return x
    raise RuntimeError('Google sent no speech for: ' + text[-80:])


def person(text, p):
    import synth
    return synth.finish(say(text, p['google'], p.get('who')), p)[0]
