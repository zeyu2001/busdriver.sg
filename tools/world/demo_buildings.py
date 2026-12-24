#!/usr/bin/env python3
"""Real footprints for the buildings demo (?d=buildings). Classes are guessed here; the game's own data has its own rules.
  python tools/world/demo_buildings.py              writes src/dev/demos/buildings-sample.json (5 spots)
  python tools/world/demo_buildings.py --all F      every building on the map to F, for counting triangles
"""
import json, os, sys, math, re
LAT0, LON0 = 1.2930, 103.8520
X = lambda lon: (lon - LON0) * 111291.0
Z = lambda lat: -(lat - LAT0) * 110574.0
SPOTS = {'chinatown': (103.8445, 1.2835), 'littleindia': (103.8525, 1.3065), 'tiongbahru': (103.8300, 1.2850), 'raffles': (103.8515, 1.2820), 'orchard': (103.8330, 1.3040)}
R = 260

def area(r):  # > 0 when counter-clockwise in (x, -z)
    return sum(r[i][0] * -r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * -r[i][1] for i in range(len(r))) / 2
def inside(x, z, r):
    c = False; j = len(r) - 1
    for i in range(len(r)):
        (xi, zi), (xj, zj) = r[i], r[j]
        if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: c = not c
        j = i
    return c
def obb(r):  # (short side, long side) of the tightest box
    best = (1e9, 0, 0)
    for i in range(len(r)):
        dx, dz = r[(i + 1) % len(r)][0] - r[i][0], r[(i + 1) % len(r)][1] - r[i][1]; l = math.hypot(dx, dz)
        if l < 0.5: continue
        dx /= l; dz /= l; u = [p[0] * dx + p[1] * dz for p in r]; v = [p[1] * dx - p[0] * dz for p in r]
        w, h = max(u) - min(u), max(v) - min(v)
        if w * h < best[0]: best = (w * h, min(w, h), max(w, h))
    return best[1], best[2]
def loop(g):
    r = [(X(p['lon']), Z(p['lat'])) for p in g]
    if len(r) > 1 and r[0] == r[-1]: r.pop()
    return r
def join(ways):  # relation members come in pieces
    segs = [[(p['lon'], p['lat']) for p in w] for w in ways]; out = []
    while segs:
        s = segs.pop()
        while s[0] != s[-1]:
            k = next((i for i, q in enumerate(segs) if q[0] == s[-1] or q[-1] == s[-1]), None)
            if k is None: break
            q = segs.pop(k); s += (q if q[0] == s[-1] else q[::-1])[1:]
        out.append([(X(a), Z(b)) for a, b in s[:-1]])
    return out
def num(s):
    m = re.match(r'-?[\d.]+', str(s or '')); return float(m.group()) if m else None

els = json.load(open(os.path.expanduser('~/.cache/sg-bus/raw/q.json')))['elements']
B, roads = [], []
for e in els:
    t = e.get('tags', {})
    if e['type'] == 'way' and t.get('highway') in ('trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'living_street', 'pedestrian', 'trunk_link', 'primary_link', 'secondary_link') and t.get('tunnel') != 'yes':
        g = loop(e['geometry']); roads += [(*g[i], *g[i + 1]) for i in range(len(g) - 1)]
    part = t.get('building:part', 'no') != 'no'
    if not part and t.get('building', 'no') in ('no', 'construction'): continue
    if e['type'] == 'way': outer, holes = [loop(e.get('geometry', []))], []
    elif e['type'] == 'relation':
        outer = join([m['geometry'] for m in e['members'] if m['type'] == 'way' and m.get('role') != 'inner' and 'geometry' in m]); holes = join([m['geometry'] for m in e['members'] if m['type'] == 'way' and m.get('role') == 'inner' and 'geometry' in m])
    else: continue
    for o in outer:
        if len(o) < 3 or abs(area(o)) < 6: continue
        if area(o) < 0: o = o[::-1]
        c = (sum(p[0] for p in o) / len(o), sum(p[1] for p in o) / len(o))
        hs = [h[::-1] if area(h) > 0 else h for h in holes if len(h) > 2 and inside(*h[0], o)]
        B.append(dict(id=e['id'], t=t, part=part, r=o, holes=hs, c=c, a=abs(area(o))))
grid = {}
for i, b in enumerate(B): grid.setdefault((int(b['c'][0] // 80), int(b['c'][1] // 80)), []).append(i)
def around(b, n=1):
    x, z = int(b['c'][0] // 80), int(b['c'][1] // 80)
    return [B[i] for a in range(-n, n + 1) for c in range(-n, n + 1) for i in grid.get((x + a, z + c), []) if B[i] is not b]
for b in B:  # an outline whose parts are drawn on their own is dropped
    b['drop'] = not b['part'] and sum(q['a'] for q in around(b, 2) if q['part'] and inside(*q['c'], b['r'])) > 0.55 * b['a']
def cls(b):
    t = b['t']; k = t.get('building', '') if not b['part'] else t.get('building:part', ''); lv = num(t.get('building:levels')) or 0; n = t.get('name', '').lower(); a = b['a']; w, l = obb(b['r'])
    touch = 0
    for q in around(b):
        if not q['part'] and any(abs(p[0] - s[0]) + abs(p[1] - s[1]) < 0.6 for p in b['r'] for s in q['r']): touch += 1
    if k in ('roof', 'carport', 'canopy') or t.get('layer') == '1' and k == 'roof': return 'roof'
    if k in ('train_station', 'transportation'): return 'station'
    if k == 'hotel' or t.get('tourism') == 'hotel' and a > 700: return 'hotel'
    if k == 'church' or t.get('religion') == 'christian': return 'church'
    if k == 'mosque' or t.get('religion') == 'muslim': return 'mosque'
    if k in ('temple', 'shrine') or t.get('religion') in ('taoist', 'buddhist', 'hindu'): return 'temple'
    if k in ('school', 'kindergarten', 'university', 'college') or t.get('amenity') == 'school': return 'school'
    if k in ('industrial', 'warehouse'): return 'industrial'
    if k in ('civic', 'government', 'public', 'fire_station', 'hospital'): return 'civic'
    if str(t.get('residential', '')).lower() == 'hdb': return 'hdb'
    if k in ('yes', 'retail', 'house', 'terrace', 'commercial', 'shophouse', 'apartments', 'residential') and lv <= 4.5 and num(t.get('height')) in (None, *range(0, 17)) and (w < 9 and l < 45 and touch or 'terrace' == k or 'shophouse' in n): return 'shophouse'
    if k in ('house', 'detached', 'semidetached_house', 'bungalow'): return 'house'
    if k in ('apartments', 'residential', 'dormitory'): return 'condo'
    if k == 'office': return 'office'
    if (k in ('retail', 'commercial') or re.search(r'mall|plaza|shopping|centre|ion orchard|paragon|wisma|atria|gallery', n)) and lv < 14 and a > 1200: return 'mall'
    if lv >= 9 or (num(t.get('height')) or 0) > 32: return 'office'
    return 'generic'
PER = dict(hdb=2.8, condo=3.2, office=4, mall=4.8, hotel=3.3, shophouse=3.6, industrial=4.4, civic=4.4, house=3.3)
DEF = dict(hdb=12, condo=12, office=14, mall=5, hotel=10, shophouse=2, house=2, civic=3, church=2, mosque=2, temple=1, roof=1, station=1, industrial=5, school=4, generic=4)
def out(b):
    t = b['t']; c = cls(b); lv = num(t.get('building:levels')); h = num(t.get('height')); per = PER.get(c, 3.5)
    if not lv or lv < 1: lv = max(1, round(h / per)) if h and h >= 3 else DEF[c]
    if not h or h < 3: h = lv * per + 1
    mn = num(t.get('min_height')); ml = num(t.get('building:min_level')); mn = mn if mn is not None else (ml or 0) * per
    if c == 'roof' and not mn: h = max(h, 4); mn = h - 0.4
    if h - mn < 0.3: mn = max(0, h - 3)
    return dict(id=b['id'], name=t.get('name', ''), cls=c, h=round(h, 1), minH=round(mn, 1), levels=int(max(1, round(lv))), ring=[round(v, 2) for p in b['r'] for v in p], holes=[[round(v, 2) for p in q for v in p] for q in b['holes']], blk=t.get('addr:housenumber', '') if c == 'hdb' else '')
if '--all' in sys.argv:
    o = [out(b) for b in B if not b['drop']]; json.dump(dict(buildings=o, roads=[[round(v, 1) for v in r] for r in roads]), open(sys.argv[sys.argv.index('--all') + 1], 'w'), separators=(',', ':'))
    import collections; print(len(o), collections.Counter(q['cls'] for q in o)); sys.exit()
res = {}
for n, (lon, lat) in SPOTS.items():
    x, z = X(lon), Z(lat)
    bs = [out(b) for b in B if not b['drop'] and math.hypot(b['c'][0] - x, b['c'][1] - z) < R]
    rs = [round(v, 1) for r in roads if min(math.hypot(r[0] - x, r[1] - z), math.hypot(r[2] - x, r[3] - z)) < R + 60 for v in r]
    res[n] = dict(x=round(x, 1), z=round(z, 1), buildings=bs, roads=rs); print(n, len(bs), {k: sum(q['cls'] == k for q in bs) for k in {q['cls'] for q in bs}})
p = os.path.join(os.path.dirname(__file__), '../../src/dev/demos/buildings-sample.json'); json.dump(res, open(p, 'w'), separators=(',', ':')); print(os.path.getsize(p) // 1024, 'KB')
