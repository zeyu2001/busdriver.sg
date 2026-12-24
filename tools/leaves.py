#!/usr/bin/env python3
"""Makes the leaf pictures of the plants out of scanned leaves. Run with ~/.cache/sg-bus/venv/bin/python tools/leaves.py [layer ...]
Reads ~/.cache/sg-bus/scans/acg/LeafSet* (ambientCG, CC0): single leaves are cut out, bent, turned and laid along twigs, those behind in the shade of those in front.
Writes public/scan/hi (512 px a layer) and public/scan/lo (256 px), 4 x 4 layers to a picture, in the order of `L` in src/world/flora/tex.ts:
  leaves.webp    colour, bare light reflected by the leaf; empty places carry on the colour next to them
  leaves.a.webp  cover
  leaves.d.webp  2 x 2 grey fields of 4 x 4 layers at half size: lean towards +u | lean towards +v over light let through | a number of its own for each leaf
Names of layers as arguments: only these are made again, the others are kept from ~/.cache/sg-bus/scratch/flora/layers."""
import os, sys
import numpy as np
from PIL import Image
SRC = os.path.expanduser('~/.cache/sg-bus/scans/acg/'); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'scan'); KEEP = os.path.expanduser('~/.cache/sg-bus/scratch/flora/layers')
LAYERS = ['rain', 'rain2', 'broad', 'broad2', 'temb', 'temb2', 'massFine', 'massBroad', 'frond', 'blade', 'fern', 'frangi', 'bougain', 'flame', 'shrub', 'hedge']
S, SS = 512, 3  # size of a layer, and how much finer it is made
PI = np.pi; sin, cos = np.sin, np.cos
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
lum = lambda c: c[..., 0] * .2126 + c[..., 1] * .7152 + c[..., 2] * .0722

# ---- cut the leaves out: channels colour (1 = the leaf's own mean) x 3, cover, lean across, lean along, light let through
def halves(a):
    out = [a]
    while min(out[-1].shape[:2]) > 9: b = out[-1]; h, w = b.shape[0] // 2 * 2, b.shape[1] // 2 * 2; b = b[:h, :w]; out.append((b[::2, ::2] + b[1::2, ::2] + b[::2, 1::2] + b[1::2, 1::2]) / 4)
    return out
def cut(name, nx, ny, skip=()):
    p = f'{SRC}{name}/{name}_1K-JPG_'; im = lambda k, m='RGB': np.asarray(Image.open(p + k + '.jpg').convert(m), np.float32) / 255
    col, op, nor = lin(im('Color')).astype(np.float32), im('Opacity', 'L'), im('NormalGL') * 2 - 1; H, W = op.shape; out = []
    for i in range(nx * ny):
        if i in skip: continue
        y0, x0 = i // nx * H // ny, i % nx * W // nx; o = op[y0:y0 + H // ny, x0:x0 + W // nx]; ys, xs = np.where(o > .5); a, b, c, d = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        o = o[a:b, c:d, None]; k = col[y0 + a:y0 + b, x0 + c:x0 + d]; n = nor[y0 + a:y0 + b, x0 + c:x0 + d, :2]; m = (k * o).sum((0, 1)) / o.sum(); l = lum(k)[..., None] / lum(m)
        through = np.clip(1.25 - .5 * np.abs(l - 1), .3, 1)  # veins and dirt let less light pass
        out.append(halves(np.concatenate([k / m * o, o, n * o, through * o], 2).astype(np.float32)))
    return out
SPRIG, OVATE, GLOSSY, TOOTHED = cut('LeafSet002', 3, 2, (0, 5)), cut('LeafSet018', 3, 1), cut('LeafSet022', 3, 2, (0, 3)), cut('LeafSet024', 3, 3, (6, 7, 8))
def stick():
    """A round twig, drawn as if it were a leaf."""
    x = np.linspace(-1, 1, 24)[None, :, None] * np.ones((48, 1, 1)); g = np.random.default_rng(1).normal(1, .13, (48, 24, 1)); c = (np.abs(x) < .93).astype(float); return halves(np.concatenate([g * c, g * c, g * c, c, x * .85 * c, 0 * c, 0 * c], 2).astype(np.float32))
STICK = [stick()]
def strap(wave, rib, veins=0., seed=0):
    """A long narrow leaf for palms and ferns: the skin of a scanned leaf, a rib down the middle, both halves leaning apart."""
    r = np.random.default_rng(seed); H, W = 384, 64; y, x = np.mgrid[0:H, 0:W]; t = 1 - y / (H - 1); s = x / (W - 1) * 2 - 1; skin = GLOSSY[1][0]; h, w = skin.shape[:2]; patch = skin[(h // 3 + (y * .37).astype(int) % (h // 3)), (w // 4 + (x * .9).astype(int) % (w // 5))]
    half = np.minimum(1, t * 14 + .35) * np.clip(1 - t ** 3.4, 0, 1) ** .8 * (1 + wave * sin(t * 40 + r.random() * 6)); cov = np.clip((half - np.abs(s)) * W * .5, 0, 1); d = np.abs(s); tone = lum(patch[..., :3] / np.maximum(patch[..., 3:4], .5)); tone = .75 + .25 * tone / tone.mean()
    tone = tone * (1 + veins * sin((t * 60 - d * 5) * 2 * PI)) * (1 - .18 * np.clip(1 - np.abs(d - .1) * 12, 0, 1)); k = np.clip(1 - d * W * .5 / rib, 0, 1); col = np.stack([tone * (1 + .9 * k), tone * (1 + .55 * k), tone * (1 + .5 * k)], 2)
    return halves(np.concatenate([col * cov[..., None], cov[..., None], (np.sign(s) * .5 * cov)[..., None], 0 * cov[..., None], ((1 - .6 * k) * cov)[..., None]], 2).astype(np.float32))

class Sheet:
    """One layer in the making. Places are given in 0..512, y down, as if S were 512; colours are light, not sRGB."""
    def __init__(s, seed, fit=None): s.r = np.random.default_rng(seed); n = S * SS; s.d = np.zeros((n, n, 8), np.float32); s.fit = fit; s.k = n / 512  # colour x 3, cover, lean u v, through, number: all times cover
    def inside(s, x, y):
        """Cards are narrow at the stalk (`base` in species.ts): what sticks out there would be cut off along a straight line."""
        if not (5 < x < 507 and 5 < y): return False
        return s.fit is None or abs(x - 256) < 250 * (s.fit + (1 - s.fit) * (512 - y) / 512)
    def stamp(s, leaf, x, y, a, l, w, col, bend=0., roll=0., pitch=0., num=.5, let=1., cast=.4, flip=False):
        """A leaf from its stalk (x, y) along angle a, l long and w wide. roll turns it round its rib, bend curves it, cast = how dark it makes what lies behind."""
        k = s.k; x, y, l, w = x * k, y * k, l * k, max(w * abs(cos(roll)), w * .16) * k; w0 = w + abs(bend) * l; ca, sa = cos(a), sin(a); n = s.d.shape[0]; pad = 4 * k if cast else 1
        px = [x + ca * l * t - sa * o * w0 for t in (0, 1) for o in (-.6, .6)]; py = [y + sa * l * t + ca * o * w0 for t in (0, 1) for o in (-.6, .6)]
        x0, x1, y0, y1 = int(max(0, min(px) - pad)), int(min(n, max(px) + pad + 1)), int(max(0, min(py) - pad)), int(min(n, max(py) + pad + 1))
        if x1 <= x0 or y1 <= y0: return
        Y, X = np.mgrid[y0:y1, x0:x1].astype(np.float32); X -= x; Y -= y; D = s.d[y0:y1, x0:x1]
        def look(lv, dx, dy):
            m = leaf[min(lv, len(leaf) - 1)]; h, wd = m.shape[:2]; t = ((X - dx) * ca + (Y - dy) * sa) / l; u = (-(X - dx) * sa + (Y - dy) * ca - bend * l * t * t) / w; u = -u if flip else u; r, c = (1 - t) * h - .5, (u + .5) * wd - .5; ok = (r > -1) & (r < h) & (c > -1) & (c < wd)
            r, c = np.clip(r, 0, h - 1.001), np.clip(c, 0, wd - 1.001); i, j = r.astype(int), c.astype(int); f, g = (r - i)[..., None], (c - j)[..., None]; return ((m[i, j] * (1 - g) + m[i, j + 1] * g) * (1 - f) + (m[i + 1, j] * (1 - g) + m[i + 1, j + 1] * g) * f) * ok[..., None]
        lv = max(0, int(np.floor(np.log2(max(leaf[0].shape[0] / l, leaf[0].shape[1] / w, 1)) + .3))); p = look(lv, 0, 0); m = p[..., 3:4]
        if cast: D[..., :3] *= 1 - cast * look(lv + 2, 1.2 * k, 2.2 * k)[..., 3:4]
        fl = -1 if flip else 1; nx, ny = p[..., 4:5] * fl + sin(roll) * m * .9, p[..., 5:6] + pitch * m; under = D[..., 3:4].copy()
        D *= 1 - m; D[..., :3] += p[..., :3] * np.asarray(col, np.float32); D[..., 3:4] += m; D[..., 4:5] += -sa * nx + ca * ny; D[..., 5:6] += -ca * nx - sa * ny; D[..., 6:7] += p[..., 6:7] * let * (1 - .62 * under); D[..., 7:8] += m * num
    def twig(s, pts, w0, w1, col):
        """A stalk through points, thinner towards its end."""
        n = len(pts) - 1
        for i in range(n): (x, y), (u, v) = pts[i], pts[i + 1]; l = np.hypot(u - x, v - y); w = w0 + (w1 - w0) * (i + .5) / n; s.stamp(STICK[0], x, y, np.arctan2(v - y, u - x), l + w * .4, w, col, num=.5, cast=.25)
    def finish(s):
        n = s.d.shape[0] // SS; d = s.d.reshape(n, SS, n, SS, 8).mean((1, 3)); return d
def arc(x, y, a, l, bend, n=6):
    out = [(x, y)]
    for i in range(n): b = a + bend * (i + .5) / n; x += cos(b) * l / n; y += sin(b) * l / n; out.append((x, y))
    return out
way = lambda p, i: np.arctan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0])

# ---- what leaves reflect: old, grown, young
RAIN = [(.026, .046, .014), (.042, .075, .018), (.074, .116, .025)]
BROAD = [(.022, .045, .014), (.035, .070, .017), (.068, .116, .025)]
TEMB = [(.024, .043, .014), (.038, .066, .017), (.080, .118, .026)]
SHRUB = [(.018, .038, .012), (.030, .061, .016), (.062, .106, .024)]
def green(r, pal, young, dim=1.):
    """young 0..1; now and then a yellow or brown one, and the pale back of a leaf."""
    t = np.clip(young + r.normal(0, .2), 0, 1) * 2; i = min(int(t), 1); c = np.array(pal[i]) * (1 - t + i) + np.array(pal[i + 1]) * (t - i); q = r.random()
    if q < .012: c = np.array((.20, .15, .025))
    elif q < .022: c = np.array((.075, .045, .02))
    elif q < .12: c = c * .6 + np.array((.045, .055, .034))
    return c * r.normal(1, .09) * dim
WOOD = (.060, .050, .034); STALK = (.075, .085, .030)

def feather(s, x, y, a, l, dim, young, num):
    """Leaf of a rain tree or flame tree: a stalk with pairs of side stalks, each a scanned sprig of small leaflets."""
    r = s.r; p = arc(x, y, a, l, r.normal(0, .45), 6); s.twig(p, 1.7, .9, np.array(STALK) * dim); col = green(r, RAIN, young, dim)
    for i in range(2, 7):
        b = way(p, i); t = i / 6
        for e in (-1, 1):
            if r.random() < .06: continue
            q = l * (.50 - .22 * abs(t - .62)) * r.uniform(.85, 1.15); c = b + e * (1.15 - .5 * t) + r.normal(0, .12); s.stamp(SPRIG[r.integers(4)], *p[i], c, q, q * r.uniform(.33, .42), col * r.normal(1, .08), bend=-e * r.uniform(0, .16), roll=r.normal(0, .55), pitch=r.normal(0, .25), num=num, let=.95)
def plume(s, x, y, a, l, dim, young, num, size, pal=BROAD):
    """Leaf of an angsana: pointed leaflets that alternate along a hanging stalk."""
    r = s.r; n = 8; p = arc(x, y, a, l, r.normal(0, .5), n); s.twig(p, 1.7, .9, np.array(STALK) * dim); col = green(r, pal, young, dim)
    for i in range(1, n + 1):
        e = 1 if i % 2 else -1; b = way(p, i); k = size * r.uniform(.8, 1.12) * (1.1 if i == n else 1); kind = OVATE if r.random() < .65 else TOOTHED
        s.stamp(kind[r.integers(len(kind))], *p[i], b if i == n else b + e * r.uniform(.8, 1.2), k, k * r.uniform(.50, .6), col * r.normal(1, .1), bend=r.normal(0, .08), roll=r.normal(0, .6), pitch=r.normal(-.1, .25), num=num, flip=r.random() < .5)
def bough(s, reach, sides, each, put, lean=0., dim=1., droop=.35, wood=WOOD):
    """A twig that branches: put(x, y, angle, t, w) wherever a leaf belongs."""
    r = s.r; main = arc(256, 509, -PI / 2 + lean, reach, r.normal(0, .3), sides * 2); s.twig(main, 5.5, 1.6, np.array(wood) * dim); jobs = []
    for i in range(2, sides * 2 + 1):
        t = i / (sides * 2); e = 1 if i % 2 else -1; b = way(main, i)
        if i == sides * 2 or r.random() < .16: jobs.append((*main[i], b + (0 if i == sides * 2 else e * .8), t));
        if i == sides * 2: continue
        l = reach * (.60 - .34 * t) * r.uniform(.8, 1.2); p = arc(*main[i], b + e * r.uniform(.6, 1.0), l, e * r.uniform(-.1, droop), each)
        while len(p) > 2 and not s.inside(*p[-1]): p.pop()
        s.twig(p, 2.6 * (1.1 - .5 * t), 1.0, np.array(wood) * dim)
        for j in range(1, len(p)): c = way(p, j); f = 1 if j % 2 else -1; last = j == len(p) - 1; jobs.append((*p[j], c + (0 if last else f * r.uniform(.6, 1.1)), max(t, j / each)))
    for q in r.permutation(len(jobs)): put(*jobs[q])

def spray(seed, leaf, reach, sides, each, l, dense=1.):
    """Leaves behind in the shade first, then the lit ones: gives one flat card some depth."""
    s = Sheet(seed, .5); r = s.r
    for dim, keep in ((.42, .7 * dense), (.68, .5 * dense), (1., dense)):
        def put(x, y, a, t):
            if r.random() > keep: return
            q = l * r.uniform(.75, 1.2); a = a + r.normal(0, .2)
            if not s.inside(x + cos(a) * q * 1.05, y + sin(a) * q * 1.05): q *= .6
            if s.inside(x + cos(a) * q * 1.05, y + sin(a) * q * 1.05): leaf(s, x, y, a, q, dim * r.uniform(.88, 1.12), .25 + .5 * t, r.uniform(.08, 1))
        bough(s, reach * r.uniform(.94, 1.04), sides, each, put, r.normal(0, .1), dim)
    return s.finish()
rain = lambda: spray(3, feather, 385, 6, 5, 72, .86)
rain2 = lambda: spray(8, feather, 400, 5, 6, 66, .8)
broad = lambda: spray(12, lambda s, x, y, a, l, d, t, n: plume(s, x, y, a, l, d, t, n, 25), 385, 5, 4, 74, .9)
broad2 = lambda: spray(21, lambda s, x, y, a, l, d, t, n: plume(s, x, y, a, l, d, t, n, 23), 400, 6, 4, 66, .8)
def tuft(seed, shoots):
    """Tembusu: upright shoots with narrow glossy leaves in opposite pairs, yellow-green at the tips."""
    s = Sheet(seed, .4); r = s.r
    stem = arc(256, 509, -PI / 2 + r.normal(0, .05), 460, r.normal(0, .25), 13)
    for dim in (.42, .68, 1.):
        for i in r.permutation(shoots):
            side = 0 if i == 0 else 1 if i % 2 else -1; h = i / shoots; fx, fy = stem[int(1 + h * 8)] if side else stem[0] # one stem; shoots leave it left and right and turn up
            a = -PI / 2 + side * r.uniform(.65, 1.) + r.normal(0, .06); p = arc(fx, fy, a, r.uniform(250, 330) * (1.05 - .55 * h), -side * r.uniform(.3, .8), 13) if side else stem; last = next((j for j in range(1, 14) if not s.inside(p[j][0] + cos(a) * 30, p[j][1] + sin(a) * 30)), 14)
            s.twig(p[:last], 3.2, 1.1, np.array(WOOD) * dim)
            for j in range(3, last):
                t = j / 13; b = way(p, j); num = r.uniform(.08, 1); turn = r.normal(0, .35)
                for e in (-1, 1):
                    l = (41 - 14 * t) * r.uniform(.8, 1.2); c = green(r, TEMB, .15 + .75 * t * t, dim); aa = b + e * (1.15 - .55 * t) + r.normal(0, .15)
                    if s.inside(p[j][0] + cos(aa) * l, p[j][1] + sin(aa) * l): s.stamp(GLOSSY[r.integers(4)], *p[j], aa, l, l * .36, c, bend=e * r.uniform(-.05, .18), roll=turn * e + r.normal(0, .4), pitch=r.normal(0, .3), num=num, flip=e < 0)
    return s.finish()
temb = lambda: tuft(5, 10)
temb2 = lambda: tuft(17, 9)

def paste(s, tile, x, y, a, l, dim, num):
    """A finished spray as one leaf of something bigger."""
    k = np.concatenate([tile[..., :7]], 2); s.stamp(halves(k), x, y, a, l, l, (dim, dim, dim * .98), cast=.5, num=num)
def mass(seed, tiles, n, size):
    """Boughs from their hub outwards with sky between them: what the middle distance wears."""
    s = Sheet(seed); r = s.r
    hubs = [(256, 256)] + [(256 + cos(i * 2.4 + seed) * q, 256 + sin(i * 2.4 + seed) * q) for i in range(1, n) for q in [30 + 178 * np.sqrt(i / n) * r.uniform(.8, 1.12)]]; high = r.uniform(.5, 1.45, n) # some boughs stand up into the light, others hang back
    for dim, m in ((.38, .5), (.68, .45), (1., .75)):
        for (hx, hy), h in zip(hubs, high):
            hx, hy = hx + r.normal(0, 10), hy + r.normal(0, 10); spin = r.random() * 7; f = r.integers(3, 5)
            for j in range(f):
                if r.random() > m: continue
                a = spin + j / f * 2 * PI + r.normal(0, .25); l = size * r.uniform(.75, 1.25); x, y = hx + cos(a) * l, hy + sin(a) * l
                if 8 < x < 504 and 8 < y < 504: paste(s, tiles[r.integers(len(tiles))], hx - cos(a) * l * .15, hy - sin(a) * l * .15, a, l, dim * h * r.uniform(.8, 1.2), r.uniform(.08, 1))
    return s.finish()
massFine = lambda: mass(31, [made('rain'), made('rain2')], 19, 60)
massBroad = lambda: mass(44, [made('broad'), made('broad2')], 19, 64)

def frond():
    """Palm leaf along the picture's height; the strip that wears it is about 1.25 m wide and 4.4 m long."""
    s = Sheet(8); r = s.r; n = 66; PALM = [(.026, .048, .014), (.042, .078, .020), (.080, .112, .030)]; kinds = [strap(.0, 2.2, .0, i) for i in range(3)]
    for dim, m in ((.45, .7), (1., 1.)):
        for i in r.permutation(n * 2):
            e = 1 if i % 2 else -1; t = (i // 2 + r.random() * .8) / n; y = 500 - t * 474
            if r.random() > m * (.97 if t > .1 else .7): continue
            reach = 246 * min(1, .45 + t * 3) * np.sqrt(max(0, 1 - t ** 3.4 * .88)) * r.uniform(.86, 1.02); a = -PI / 2 + e * (PI / 2 - (.10 + .30 * t + r.normal(0, .035)))
            c = green(r, PALM, .2 + .35 * r.random() + .2 * t, dim); s.stamp(kinds[r.integers(3)], 256, y, a, reach / max(.35, abs(cos(a))), 8.2 * r.uniform(.8, 1.15), c, bend=-e * r.uniform(-.02, .05), roll=r.normal(0, .5), num=r.uniform(.1, 1), cast=.3)
    s.twig([(256, 511), (256, 260), (256, 24)], 15, 4, (.16, .15, .055)); return s.finish()
def blade():
    """Banana and traveller's palm: fine side veins, torn along them by the wind; each rag hangs its own way."""
    s = Sheet(9); r = s.r; n = S * SS; y, x = np.mgrid[0:n, 0:n].astype(np.float32) / s.k; dx = x - 256; e = np.sign(dx) + (dx == 0); d = np.abs(dx); v = y + d * (.20 + .0002 * d) # v: where on the rib this vein starts
    t = np.clip(1 - v / 512, 0, 1); half = 238 * np.clip(sin(PI * np.clip(t * .93 + .055, 0, 1)), 1e-4, 1) ** .55; cov = np.zeros((n, n), np.float32); lean = np.zeros((n, n), np.float32); num = np.zeros((n, n), np.float32); tone = np.ones((n, n), np.float32)
    for side in (-1, 1):
        at = 505.
        while at > 8:
            h = 8 + r.random() ** 2 * 85; on = (e == side) & (v <= at) & (v > at - h); g = r.uniform(.94, 1.0); edge = np.where(on, np.clip((half * g - d) * s.k, 0, 1), 1); deep = r.uniform(.0, .75); gap = r.uniform(1., 7. if r.random() < .6 else 20.) * np.clip(d / half - deep, 0, 1)
            cov = np.where(on, edge * np.clip((at - v - gap) * s.k, 0, 1) if r.random() < .7 else edge, cov); lean = np.where(on, r.normal(0, .3), lean); num = np.where(on, r.uniform(.1, 1), num); tone = np.where(on, r.normal(1, .08), tone); at -= h
    big = np.asarray(Image.fromarray((r.random((20, 14)) * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC), np.float32) / 255; vein = sin(v * 2 * PI / 3.1) * .07 + sin(v * 2 * PI / 13.) * .035; q = d / np.maximum(half, 1); brown = np.clip((q - .93 + (big - .5) * .16) * 16, 0, 1); rib = np.clip((9.5 - y * 0 + (y - 512) * .012 - d) / 1.5, 0, 1)
    c = np.array((.034, .068, .017), np.float32)[None, None] * (tone * (1 + vein) * (.78 + .44 * big))[..., None]; c = c * (1 + np.stack([.35 * (1 - q), .22 * (1 - q), .1 * (1 - q)], 2)); c = c * (1 - brown[..., None]) + np.array((.13, .085, .035), np.float32) * brown[..., None]; c = c * (1 - rib[..., None]) + np.array((.15, .16, .055), np.float32) * rib[..., None]
    cov = np.maximum(cov * (t > 0), rib * (y > 10)); s.d = np.concatenate([c, np.ones((n, n, 1)), (e * .22 * (1 - rib) + vein)[..., None], (lean * (1 - rib))[..., None], ((1 - rib) * (.62 - .3 * brown))[..., None], np.where(rib > .5, .5, num)[..., None]], 2).astype(np.float32) * cov[..., None]; return s.finish()
def fern():
    """Left half: a strap of the bird's-nest fern. Right half: a hanging fern."""
    s = Sheet(10); r = s.r; n = S * SS; y, x = np.mgrid[0:n, 0:n].astype(np.float32) / s.k; dx = x - 128; d = np.abs(dx); t = np.clip((509 - y) / 500, 0, 1); half = 98 * np.clip(sin(PI * np.minimum(1, t * .9 + .07)), 1e-4, 1) ** .7 + sin(t * 31 + np.sign(dx) * 1.7 + 3 * sin(t * 5)) * 2.6 + sin(t * 11 + np.sign(dx)) * 3
    cov = np.clip((half - d) * s.k, 0, 1) * (t > 0) * (t < 1); big = np.asarray(Image.fromarray((r.random((24, 12)) * 255).astype(np.uint8)).resize((n, n), Image.BICUBIC), np.float32) / 255; vein = sin((y + d * .3) * 2 * PI / 5.5) * .05; rib = np.clip((4.5 * (1 - .6 * t) - d) / 1.2, 0, 1)[..., None]; fold = sin(t * 31 + np.sign(dx) * 1.7 + 3 * sin(t * 5)) * .3 * d / 98
    c = np.array((.066, .096, .023), np.float32) * ((1 + vein) * (.75 + .5 * big))[..., None]; c = c * (1 - rib) + np.array((.022, .013, .008), np.float32) * rib; f = np.concatenate([c, np.ones((n, n, 1)), (np.sign(dx) * .3)[..., None], fold[..., None], 1 - rib, np.full((n, n, 1), .5)], 2).astype(np.float32) * cov[..., None]; f[:, n // 2:] = 0; s.d = f
    leaf = [strap(.05, 1.5, .0, i) for i in range(3)]; p = arc(384, 508, -PI / 2, 486, .0, 40)
    for i in range(1, 40):
        for e in (-1, 1): t = i / 40; l = 112 * sin(PI * min(1, t * .84 + .12)) ** .8; s.stamp(leaf[r.integers(3)], *p[i], -PI / 2 + e * (1.25 - .3 * t) + r.normal(0, .05), l, 15, green(r, SHRUB, .4 + .4 * t), bend=-e * .05, roll=r.normal(0, .3), num=.5, cast=.3)
    s.twig(p, 3.2, 1.2, (.05, .035, .02)); return s.finish()
petal = lambda leaf: [np.concatenate([np.repeat(((m[..., :3].mean(2, keepdims=True) / np.maximum(m[..., 3:4], .05) - 1) * .55 + 1) * m[..., 3:4], 3, 2), m[..., 3:4], m[..., 4:6] * .7, m[..., 6:7]], 2) for m in leaf]
PETAL = [petal(l) for l in OVATE]
def frangi():
    """Left half: one frangipani leaf. Right half: a head of flowers."""
    s = Sheet(11); r = s.r; s.stamp(GLOSSY[1], 128, 510, -PI / 2, 502, 236, (.040, .066, .019), num=.5, cast=0)
    for i in range(9): s.twig(arc(384, 508, -PI / 2 + r.normal(0, .28), r.uniform(150, 330), r.normal(0, .3), 4), 7, 4, (.05, .065, .026))
    for i in range(24):
        x, y = 384 + r.uniform(-78, 78), 215 + r.uniform(-150, 160); a0, l, dim, num, sq = r.random() * 7, r.uniform(36, 47), .62 if i < 9 else 1, r.uniform(.1, 1), r.uniform(.7, 1)
        for k in range(5): a = a0 + k * PI * .4; s.stamp(PETAL[r.integers(3)], x, y, a, l * (1 - (1 - sq) * abs(sin(a))), l * .72, np.array((.74, .71, .62)) * dim, bend=.12, roll=.35, num=num, cast=.22)
        for k in range(5): a = a0 + k * PI * .4; s.stamp(PETAL[k % 3], x, y, a, l * .48, l * .3, np.array((.78, .47, .06)) * dim, bend=.1, num=num, cast=0)
    return s.finish()
def bougain():
    """A cane of bougainvillea: three veined bracts round each small pale flower."""
    s = Sheet(12); r = s.r; at = lambda t: (256 + sin(t * 4) * 30, 508 - t * 455); s.twig([at(i / 14) for i in range(15)], 5, 1.5, WOOD)
    for i in range(105): x, y = at(r.random() ** .8); a = r.random() * 7; l = r.uniform(34, 52); s.stamp(OVATE[r.integers(3)], np.clip(x + r.normal(0, 70), 60, 452), np.clip(y + r.normal(0, 25), 60, 500), a, l, l * .55, green(r, SHRUB, .35, .8), roll=r.normal(0, .5), pitch=r.normal(0, .3), num=r.uniform(.1, 1), bend=r.normal(0, .1))
    for i in range(105):
        t = r.random() if i > 50 else i / 50; x0, y0 = at(t); w = 105 * (.5 + .5 * sin(t * PI)); x, y = np.clip(x0 + r.normal(0, w * .75), 34, 478), np.clip(y0 + r.normal(0, 34), 34, 482); a0 = r.random() * 7; dim = .5 if i < 45 else r.uniform(.8, 1.1); num = r.uniform(.1, 1); old = r.random()
        c = np.array((.27, .028, .185) if old > .09 else (.33, .13, .20)) * dim * r.normal(1, .1); sq = r.uniform(.55, 1); tilt = r.random() * 7
        for k in range(3): a = a0 + k * 2.09 + r.normal(0, .2); l = 34 * (1 - (1 - sq) * cos(a - tilt) ** 2); s.stamp(PETAL[r.integers(3)], x, y, a, l, 28, c * r.normal(1, .08), roll=r.normal(0, .5), pitch=r.uniform(.1, .5), num=num, bend=r.normal(0, .08), cast=.3)
        if r.random() < .5: s.stamp(PETAL[0], x - 3, y, 0, 6, 6, (.62, .58, .40), num=num, cast=0)
    return s.finish()
def flame():
    """Flame of the forest: loose heads of five spoon-shaped petals, one of them pale; red stamens."""
    s = Sheet(13); r = s.r
    for i in range(10): s.twig(arc(256, 508, -PI / 2 + r.uniform(-.6, .6), r.uniform(200, 330), r.normal(0, .3), 5), 4.5, 2, (.055, .07, .028))
    for i in range(82):
        a, q = r.random() * 7, np.sqrt(r.random()); x, y = 256 + cos(a) * q * 198, 236 + sin(a) * q * 192; l, dim, a0, num = r.uniform(24, 34), .5 if i < 30 else r.uniform(.8, 1.1), r.random() * 7, r.uniform(.1, 1); sq, tilt = r.uniform(.45, 1), r.random() * 7
        for k in range(5): b = a0 + k * 1.257; pale = k == 0 and r.random() < .5; s.stamp(PETAL[r.integers(3)], x, y, b, l * (1 - (1 - sq) * cos(b - tilt) ** 2), l * .74, np.array((.60, .33, .17) if pale else (.50, .055 + .05 * r.random(), .012)) * dim, roll=r.normal(0, .5), pitch=r.uniform(0, .5), num=num, cast=.3)
        for k in range(4): b = r.random() * 7; s.twig([(x, y), (x + cos(b) * l * .8, y + sin(b) * l * .8)], 1.2, .8, np.array((.36, .02, .015)) * dim)
    return s.finish()
def shrub():
    s = Sheet(14); r = s.r
    for dim, m in ((.38, 60), (.65, 58), (1., 64)):
        for i in range(6): s.twig(arc(256, 508, -PI / 2 + (i / 5 - .5) * 1.5 + r.normal(0, .1), r.uniform(170, 300), 0, 5), 5, 2, np.array(WOOD) * dim)
        for i in range(m):
            a = -PI / 2 + r.uniform(-1.2, 1.2); q = .14 + .8 * np.sqrt(r.random()); x, y = 256 + cos(a) * q * 232, 500 + sin(a) * q * 435; b = a + r.normal(0, .55); l = r.uniform(44, 74); num = r.uniform(.1, 1)
            if s.inside(x + cos(b) * l, y + sin(b) * l): s.stamp(GLOSSY[r.integers(4)] if r.random() < .75 else OVATE[r.integers(3)], x, y, b, l, l * .42, green(r, SHRUB, .15 + .6 * q, dim), bend=r.normal(0, .1), roll=r.normal(0, .6), pitch=r.normal(0, .35), num=num, flip=r.random() < .5)
    return s.finish()
def hedge():
    """Clipped face, solid, repeats: every leaf also lies one tile over. Some leaves are cut by the shears."""
    s = Sheet(15); r = s.r; s.d[..., :3] = np.array((.006, .009, .004)); s.d[..., 3] = 1; s.d[..., 7] = .5; n = 1500
    for i in range(n):
        x, y, a, t = r.random() * 512, r.random() * 512, r.random() * 7, i / n; l = r.uniform(17, 31); c = green(r, SHRUB, .1 + .6 * t, .35 + .65 * t); kind = GLOSSY if r.random() < .6 else TOOTHED; k = kind[r.integers(len(kind))]; ro, pi, be = r.normal(0, .55), r.normal(0, .35), r.normal(0, .1); num = r.random()
        for ox in (-512, 0, 512):
            for oy in (-512, 0, 512):
                if -40 < x + ox < 552 and -40 < y + oy < 552: s.stamp(k, x + ox, y + oy, a, l, l * .5, c, roll=ro, pitch=pi, bend=be, num=num, cast=.45)
    return s.finish()

# ---- finish and pack
def spread(d):
    """Colour and fields without the cover, carried on into the empty places, so that small mips and lossy packing show no rims."""
    lv = [d]
    while lv[-1].shape[0] > 1: b = lv[-1]; lv.append((b[::2, ::2] + b[1::2, ::2] + b[::2, 1::2] + b[1::2, 1::2]) / 4)
    out = lv[-1] / max(float(lv[-1][..., 3].max()), 1e-6)
    for b in reversed(lv[:-1]): up = out.repeat(2, 0).repeat(2, 1); w = np.clip(b[..., 3:4] * 1.15, 0, 1); out = np.where(w > 0, b / np.maximum(b[..., 3:4], 1e-6), 0) * w + up * (1 - w)
    return out
def made(name, new=False):
    f = f'{KEEP}/{name}.npy'
    if new or not os.path.exists(f): os.makedirs(KEEP, exist_ok=True); np.save(f, globals()[name]().astype(np.float16))
    return np.load(f).astype(np.float32)
if __name__ == '__main__':
    again = sys.argv[1:] or LAYERS
    for n in LAYERS:
        if n in again: d = made(n, True); w = d[..., 3].sum(); print(f'{n:10s} cover {d[..., 3].mean():.2f}  light {" ".join(f"{v:.3f}" for v in d[..., :3].sum((0, 1)) / w)}  let through {d[..., 6].sum() / w:.2f}', flush=True)
    for where, size, q in (('hi', S, (80, 78, 72)), ('lo', S // 2, (78, 76, 70))):
        C, A, D = Image.new('RGB', (size * 4, size * 4)), Image.new('L', (size * 4, size * 4)), Image.new('L', (size * 4, size * 4)); h = size // 2; os.makedirs(f'{OUT}/{where}', exist_ok=True)
        for i, n in enumerate(LAYERS):
            d = made(n); e = spread(d); at = (i % 4, i // 4); u8 = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); C.paste(u8(enc(e[..., :3])).resize((size, size), Image.BOX), (at[0] * size, at[1] * size)); A.paste(u8(d[..., 3]).resize((size, size), Image.BOX), (at[0] * size, at[1] * size))
            for k, f in enumerate((e[..., 4] * .5 + .5, e[..., 5] * .5 + .5, e[..., 6], e[..., 7])): D.paste(u8(f).resize((h, h), Image.BOX), (k % 2 * size * 2 + at[0] * h, k // 2 * size * 2 + at[1] * h))
        C.save(f'{OUT}/{where}/leaves.webp', quality=q[0], method=6); A.save(f'{OUT}/{where}/leaves.a.webp', quality=q[1], method=6); D.save(f'{OUT}/{where}/leaves.d.webp', quality=q[2], method=6)
        print(where, ', '.join(f'{f} {os.path.getsize(f"{OUT}/{where}/{f}") / 1e3:.0f} kB' for f in ('leaves.webp', 'leaves.a.webp', 'leaves.d.webp')))
