"""Kokoro-82M cut into three parts, so that we decide rhythm and pitch and the model only does the sound.

  durations(tokens, prosody style)            -> frames per phoneme (25 ms each)
  pitch(tokens, prosody style, durations)     -> F0 in Hz and energy, two values per frame
  wave(tokens, timbre style, durations, F0, energy) -> 24 kHz audio

The stock package runs all of it in one go and gives only `speed` to play with. An accent lives mostly in
timing and pitch, so we need to reach in between.
"""
import os
from pathlib import Path
import numpy as np
import onnx
import onnxruntime as rt
from onnx import TensorProto, helper
from kokoro_onnx.config import DEFAULT_VOCAB as VOCAB

RATE = 24000
FRAME = 600            # samples per duration frame
HOME = Path(os.environ.get('SGBUS_VOICE_MODEL', Path.home() / '.cache/sg-bus/voice-model'))
DUR_RAW, DUR, F0, NRG = '/Div_output_0', '/Clip_output_0', '/F0_proj/Conv_output_0', '/N_proj/Conv_output_0'


def _reads(n):
    """Everything a node reads, including what its inner graphs (Loop, If) borrow from outside."""
    r = list(n.input)
    for a in n.attribute:
        for g in ([a.g] if a.HasField('g') else []) + list(a.graphs):
            own = {i.name for i in g.input} | {i.name for i in g.initializer} | {o for k in g.node for o in k.output}
            r += [x for k in g.node for x in _reads(k) if x not in own] + [o.name for o in g.output if o.name not in own]
    return r


def _cut(model, inputs, outputs):
    """The smallest graph that turns `inputs` into `outputs`."""
    g = model.graph
    maker = {o: n for n in g.node for o in n.output}
    init = {i.name: i for i in g.initializer}
    seen, need, used, todo = set(), [], set(), list(outputs)
    while todo:
        t = todo.pop()
        if t in inputs or t in seen or not t:
            continue
        seen.add(t)
        if t in init:
            used.add(t)
            continue
        n = maker[t]
        need.append(id(n))
        todo += _reads(n)
    keep = set(need)
    known = {i.name: i for i in g.input}
    ins = [known.get(n) or helper.make_tensor_value_info(n, TensorProto.FLOAT, None) for n in inputs]
    outs = [helper.make_tensor_value_info(n, TensorProto.FLOAT, None) for n in outputs]
    sub = helper.make_graph([n for n in g.node if id(n) in keep], 'part', ins, outs, [init[u] for u in used])
    return helper.make_model(sub, opset_imports=model.opset_import, ir_version=model.ir_version).SerializeToString()


class Engine:
    def __init__(self, threads=0):
        m = onnx.load(str(HOME / 'kokoro-v1.0.onnx'))
        so = rt.SessionOptions()
        so.intra_op_num_threads = threads
        so.log_severity_level = 3
        mk = lambda i, o: rt.InferenceSession(_cut(m, i, o), so, providers=['CPUExecutionProvider'])
        self._d = mk(['input_ids', 'style', 'speed'], [DUR_RAW])
        self._p = mk(['input_ids', 'style', DUR], [F0, NRG])
        self._w = mk(['input_ids', 'style', DUR, F0, NRG], ['waveform'])
        self._dur_shape = None
        self.voices = np.load(HOME / 'voices-v1.0.bin')

    def style(self, mix, n):
        """Weighted mix of named voices, for a text of n phonemes."""
        tot = sum(mix.values())
        return sum(self.voices[v][min(n, 510) - 1] * (w / tot) for v, w in mix.items()).astype(np.float32)

    @staticmethod
    def ids(ph):
        bad = [p for p in ph if p not in VOCAB]
        if bad:
            raise ValueError(f'not in the model alphabet: {bad} in {ph}')
        return np.array([[0, *(VOCAB[p] for p in ph), 0]], dtype=np.int64)

    def durations(self, ph, style):
        d = self._d.run(None, {'input_ids': self.ids(ph), 'style': style, 'speed': np.array([1.0], np.float32)})[0]
        self._dur_shape = d.shape
        return d.ravel()

    def pitch(self, ph, style, dur):
        f, n = self._p.run(None, {'input_ids': self.ids(ph), 'style': style, DUR: dur.astype(np.float32).reshape(self._dur_shape)})
        self._f_shape, self._n_shape = f.shape, n.shape
        return f.ravel(), n.ravel()

    def wave(self, ph, style, dur, f0, nrg):
        return self._w.run(None, {'input_ids': self.ids(ph), 'style': style, DUR: dur.astype(np.float32).reshape(self._dur_shape),
                                  F0: f0.astype(np.float32).reshape(self._f_shape), NRG: nrg.astype(np.float32).reshape(self._n_shape)})[0].ravel()
