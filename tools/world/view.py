"""Debug picture of the stage 1 data: view.py out.png cx cz half_width"""
import sys, os, pickle, math
from PIL import Image, ImageDraw
from shapely.geometry import box
d = pickle.load(open(os.path.expanduser('~/.cache/sg-bus/raw/stage1.pkl'), 'rb')); out, cx, cz, r = sys.argv[1], *map(float, sys.argv[2:5]); N = 1500; b = box(cx - r, cz - r, cx + r, cz + r); k = N / (2 * r)
im = Image.new('RGB', (N, N), (230, 226, 214)); dr = ImageDraw.Draw(im); T = lambda c: [((x - cx + r) * k, (z - cz + r) * k) for x, z in c]
def fill(g, col, hole):
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon': continue
        dr.polygon(T(p.exterior.coords), fill=col)
        for h in p.interiors: dr.polygon(T(h.coords), fill=hole)
import shapely
for name, col in (('GRS', (150, 190, 120)), ('PLZ', (214, 206, 196)), ('WATER', (110, 160, 200)), ('W', (190, 180, 170)), ('M', (90, 150, 80)), ('U', (70, 72, 78))):
    g = shapely.make_valid(shapely.clip_by_rect(d[name], *b.bounds))
    lay = Image.new('L', (N, N), 0); dl = ImageDraw.Draw(lay)
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type != 'Polygon': continue
        dl.polygon(T(p.exterior.coords), fill=255)
        for h in p.interiors: dl.polygon(T(h.coords), fill=0)
    im.paste(Image.new('RGB', (N, N), col), mask=lay)
C = dict(hdb=(230, 130, 90), shophouse=(240, 200, 110), office=(120, 150, 210), condo=(200, 150, 210), mall=(240, 110, 150), hotel=(150, 210, 210), generic=(170, 170, 170), roof=(245, 245, 200))
for p, c, h, mh, *_ in d['bld']:
    if p.intersects(b): dr.polygon(T(p.exterior.coords), fill=C.get(c, (200, 120, 120)), outline=(60, 60, 60))
for e in d['edges']:
    p = e['p']
    if any(b.bounds[0] < a[0] < b.bounds[2] and b.bounds[1] < a[1] < b.bounds[3] for a in p):
        dr.line(T([a[:2] for a in p]), fill=(255, 90, 90) if max(a[2] for a in p) > .3 else (255, 255, 0), width=1 + int(max(a[2] for a in p) > .3) * 3)
for n in d['nodes']:
    x, y = T([(n['x'], n['z'])])[0]; dr.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(0, 255, 0) if n['j'] >= 0 else (255, 255, 255))
if r < 500:
    for c in d['cross']: x, y = T([(c[0], c[1])])[0]; dr.rectangle([x - 3, y - 3, x + 3, y + 3], outline=[(255, 0, 0), (0, 0, 255), (120, 120, 120)][c[2]])
im.save(out)
