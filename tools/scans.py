#!/usr/bin/env python3
"""Packs the scanned surfaces for the game. Run with ~/.cache/sg-bus/venv/bin/python tools/scans.py
Reads ~/.cache/sg-bus/scans (Poly Haven and ambientCG, all CC0) and writes public/scan/hi and public/scan/lo:
  <name>.webp    colour, tiling, 1024 px (lo: 512)
  <name>.d.webp  grey picture of 2 x 2 fields of half that size: normal x | normal y over roughness | height (decals: cover)
Normal y is stored so that a value above the middle leans towards the bottom of the picture (towards +v in the shader)."""
import os
import numpy as np
from PIL import Image
S = os.path.expanduser('~/.cache/sg-bus/scans/'); O = os.path.join(os.path.dirname(__file__), '..', 'public', 'scan')
PH = dict(asphalt='asphalt_02', cracked='asphalt_02', worn='worn_asphalt', lawn='leafy_grass', litter='forest_leaves_03', slab='concrete_pavement', herring='herringbone_pavement', brickpave='brick_pavement_02',
          flag='large_grey_tiles', granite='granite_tile', concrete='concrete_wall_008', plaster='painted_plaster_wall', plaster2='white_plaster_02', bark='japanese_camphor_bark', palm='palm_bark', roof='clay_roof_tiles_02', brick='red_brick')
AC = dict(grass='Grass004', tactile='TactilePaving003', manhole='ManholeCover009', grate='Grate002')
im = lambda p, m='RGB': np.asarray(Image.open(p).convert(m).resize((1024, 1024), Image.LANCZOS), np.float32) / 255
def height(n):
    """Height from a normal map (Frankot-Chellappa), 0..1. Poly Haven's 'arm' has none."""
    p, q = -(n[..., 0] * 2 - 1), (n[..., 1] * 2 - 1); h, w = p.shape; u, v = np.meshgrid(np.fft.fftfreq(w), np.fft.fftfreq(h)); d = u * u + v * v; d[0, 0] = 1
    z = np.real(np.fft.ifft2((-1j * u * np.fft.fft2(p) - 1j * v * np.fft.fft2(q)) / (2 * np.pi * d))); lo, hi = np.percentile(z, [1, 99]); return np.clip((z - lo) / (hi - lo + 1e-6), 0, 1)
def soft(a, s):
    """Blur by s pixels, around the edges."""
    f = np.exp(-2 * (np.pi * s) ** 2 * (np.fft.fftfreq(a.shape[0])[:, None] ** 2 + np.fft.fftfreq(a.shape[1])[None] ** 2)); return np.real(np.fft.ifft2(np.fft.fft2(a, axes=(0, 1)) * (f[..., None] if a.ndim == 3 else f), axes=(0, 1))).astype(np.float32)
def grow(a, x0, x1, size=192, lap=64):
    """A tile without marks one would recognise: pieces of the columns x0..x1 laid over each other with ragged seams, then all slow shades taken out."""
    r = np.random.default_rng(7); n = a.shape[0]; out = np.zeros_like(a); step = size - lap; k = int(np.ceil(n / step)); e = np.minimum(np.arange(size), np.arange(size)[::-1]) / lap; ramp = np.minimum(e[:, None], e[None])
    rag = soft(r.standard_normal((n, n)), 3); rag = np.argsort(np.argsort(rag.ravel())).reshape(n, n) / n ** 2
    for turn in range(3):
        for j in range(k):
            for i in range(k):
                y, x = (np.arange(size) + j * n // k) % n, (np.arange(size) + i * n // k) % n; sy, sx = r.integers(0, n), r.integers(x0, x1 - size); keep = (ramp > rag[np.ix_(y, x)]) | (turn == 0)
                src = a[np.ix_((np.arange(size) + sy) % n, np.arange(sx, sx + size))]; t = out[np.ix_(y, x)]; t[keep] = src[keep]; out[np.ix_(y, x)] = t
    return np.clip(out - soft(out, 40) + out.mean((0, 1)), 0, 1)
def mask(shape, boxes):
    m = np.zeros(shape[:2], np.float32)
    for x0, y0, x1, y1 in boxes: m[y0:y1, x0:x1] = 1
    return np.clip(soft(m, 5) * 1.6 - .3, 0, 1).reshape(shape[:2] + (1,) * (len(shape) - 2))
def wipe(a, boxes): return a + (soft(a, 7) - a) * mask(a.shape, boxes)
def turned(a, boxes, slopes=False):
    """The boxes filled with the same iron from a quarter turn further on. Slopes turn with it."""
    b = np.rot90(a).copy()
    if slopes: b[..., 0], b[..., 1] = 1 - b[..., 1].copy(), b[..., 0].copy()
    return a + (b - a) * mask(a.shape, boxes)
means = {}
def pack(name, col, nor, rough, h):
    nor = nor.copy(); nor[..., 1] = 1 - nor[..., 1]
    for d, size, q in (('hi', 1024, 74), ('lo', 512, 72)):
        os.makedirs(f'{O}/{d}', exist_ok=True); half = size // 2; g = np.block([[nor[..., 0], nor[..., 1]], [rough, h]])
        Image.fromarray((col * 255).astype(np.uint8)).resize((size, size), Image.LANCZOS).save(f'{O}/{d}/{name}.webp', quality=q, method=6)
        f = [Image.fromarray((a * 255).astype(np.uint8)).resize((half, half), Image.LANCZOS) for a in (nor[..., 0], nor[..., 1], rough, h)]; s = Image.new('L', (size, size))
        for i, a in enumerate(f): s.paste(a, (i % 2 * half, i // 2 * half))
        s.save(f'{O}/{d}/{name}.d.webp', quality=q + 6, method=6)
    m = (np.where(col <= .04045, col / 12.92, ((col + .055) / 1.055) ** 2.4)).reshape(-1, 3).mean(0); means[name] = [round(float(x), 3) for x in m] + [round(float(rough.mean()), 2)]
for n, i in PH.items():
    a = im(f'{S}ph/{i}_arm.jpg'); nor = im(f'{S}ph/{i}_nor_gl.jpg'); col = im(f'{S}ph/{i}_Diffuse.jpg')
    if n == 'asphalt': both = grow(np.concatenate([col, nor, a], 2), 190, 600); col, nor, a = both[..., :3], both[..., 3:6], both[..., 6:] # the same road as 'cracked', between its cracks
    pack(n, col, nor, a[..., 1], height(nor))
for n, i in AC.items():
    p = f'{S}acg/{i}/{i}_1K-JPG_'; h = im(p + ('Opacity' if os.path.exists(p + 'Opacity.jpg') else 'Displacement') + '.jpg', 'L'); col, nor, rough = im(p + 'Color.jpg'), im(p + 'NormalGL.jpg'), im(p + 'Roughness.jpg', 'L')
    if n == 'manhole': # no maker's name
        b, t = [(690, 408, 792, 606)], [(885, 430, 945, 600), (76, 380, 156, 730), (462, 306, 566, 346)]; col, nor, rough = wipe(turned(col, b), t), wipe(turned(nor, b, True), t), wipe(turned(rough, b), t)
    if n == 'grate': # nor here, and no seedling that would grow in every one
        t = [(108, 335, 176, 680), (870, 320, 920, 710)]; col, nor, rough = wipe(col, t), wipe(nor, t), wipe(rough, t)
        for m in (col, nor, rough): m[405:618, 485:546] = m[405:618, 589:650]
    pack(n, col, nor, rough, h)
for d in ('hi', 'lo'): print(d, len(os.listdir(f'{O}/{d}')), 'files', round(sum(os.path.getsize(f'{O}/{d}/{f}') for f in os.listdir(f'{O}/{d}')) / 1e6, 2), 'MB')
print('mean light and roughness, for src/world/scans.ts:'); print(', '.join(f'{k}: {v}' for k, v in means.items()))
