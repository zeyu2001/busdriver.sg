#!/usr/bin/env python3
"""Look up OSM things near the game's map. Prints world metres (x east, z south).
  ~/.cache/sg-bus/venv/bin/python tools/world/find.py name "marina bay sands"     features whose name matches (case-insensitive)
  ~/.cache/sg-bus/venv/bin/python tools/world/find.py near 103.8590 1.2835 120    buildings within 120 m of lon lat
  ~/.cache/sg-bus/venv/bin/python tools/world/find.py id 12345678                 one feature with its full outline
"""
import json, os, sys, math
LAT0, LON0 = 1.2930, 103.8520
X = lambda lon: (lon - LON0) * 111291.0
Z = lambda lat: -(lat - LAT0) * 110574.0
els = json.load(open(os.path.expanduser('~/.cache/sg-bus/raw/q.json')))['elements']
def rings(e):
    if e['type'] == 'node': return [[(X(e['lon']), Z(e['lat']))]]
    if e['type'] == 'way': return [[(X(p['lon']), Z(p['lat'])) for p in e.get('geometry', [])]]
    return [[(X(p['lon']), Z(p['lat'])) for p in m.get('geometry', [])] for m in e.get('members', []) if m['type'] == 'way']
def show(e, full=False):
    rs = [r for r in rings(e) if r]
    if not rs: return
    pts = [p for r in rs for p in r]; cx = sum(p[0] for p in pts) / len(pts); cz = sum(p[1] for p in pts) / len(pts)
    w = max(p[0] for p in pts) - min(p[0] for p in pts); d = max(p[1] for p in pts) - min(p[1] for p in pts)
    t = e.get('tags', {}); keep = {k: v for k, v in t.items() if k in ('name', 'building', 'building:part', 'building:levels', 'height', 'min_height', 'building:min_level', 'roof:shape', 'roof:height', 'building:colour', 'building:material', 'amenity', 'tourism', 'historic', 'addr:housenumber', 'religion', 'leisure', 'man_made')}
    print(f"{e['type']} id={e['id']} centre=({cx:.1f},{cz:.1f}) size={w:.0f}x{d:.0f} {keep}")
    if full or len(sys.argv) > 4:
        for r in rs: print('   ring', [(round(a - cx, 1), round(b - cz, 1)) for a, b in r], '(offsets from centre)')
a = sys.argv[1:]
if not a: print(__doc__); sys.exit()
if a[0] == 'name':
    q = a[1].lower(); hit = [e for e in els if q in e.get('tags', {}).get('name', '').lower()]
    for e in sorted(hit, key=lambda e: 'building' not in e.get('tags', {}))[:60]: show(e, len(hit) <= 12)
elif a[0] == 'id':
    for e in els:
        if str(e['id']) == a[1]: show(e, True)
elif a[0] == 'near':
    lon, lat, r = float(a[1]), float(a[2]), float(a[3]); x0, z0 = X(lon), Z(lat)
    for e in els:
        t = e.get('tags', {})
        if not ('building' in t or 'building:part' in t): continue
        rs = [p for q in rings(e) for p in q]
        if rs and min(math.hypot(p[0] - x0, p[1] - z0) for p in rs) < r: show(e)
