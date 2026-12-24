#!/usr/bin/env python3
"""OpenStreetMap extract -> the game's world files.
  ~/.cache/sg-bus/venv/bin/python tools/world/build.py
Reads ~/.cache/sg-bus/raw/{q,r,g}.json, writes public/world/city.bin (gzipped JSON) and public/world/blocks.bin (one gzipped JSON per chunk, see src/world/load.ts) and a debug picture.
Everything is in world metres: x east, z south. Integers in the files are centimetres unless noted.
"""
import json, math, os, gzip, sys, time, random, heapq, collections
import numpy as np, shapely
from shapely import STRtree
from shapely.geometry import LineString, Polygon, MultiPolygon, Point, box, MultiLineString
from shapely.ops import unary_union, polygonize, linemerge, substring
from shapely.geometry.polygon import orient

RAW = os.path.expanduser('~/.cache/sg-bus/raw/'); HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../public/world/')
LAT0, LON0 = 1.2930, 103.8520
X = lambda lon: (lon - LON0) * 111291.0
Z = lambda lat: -(lat - LAT0) * 110574.0
MINX, MAXX, MINZ, MAXZ = X(103.8185), X(103.8715), Z(1.3195), Z(1.2625)
WORLD = box(MINX, MINZ, MAXX, MAXZ); CH = 400
t0 = time.time(); log = lambda *a: print(f'[{time.time()-t0:5.1f}s]', *a, flush=True)
q = json.load(open(RAW + 'q.json'))['elements']; rel = json.load(open(RAW + 'r.json'))['elements']; g = json.load(open(RAW + 'g.json'))['elements']
random.seed(7); np.random.seed(7)
num = lambda s, d=None: (lambda m: float(m) if m else d)(''.join(c for c in str(s).split(';')[0].split(' ')[0] if c in '0123456789.') if s is not None else '')
def xy(geom): return [(X(p['lon']), Z(p['lat'])) for p in geom if p]
def polys(a): return [p for p in (a.geoms if hasattr(a, 'geoms') else [a]) if p.geom_type == 'Polygon' and p.area > 0.05]
def lines(a): return [l for l in (a.geoms if hasattr(a, 'geoms') else [a]) if l.geom_type in ('LineString', 'LinearRing') and l.length > 0.05]

# ---------------------------------------------------------------- roads
CLS = {'motorway': 0, 'trunk': 1, 'primary': 2, 'secondary': 3, 'tertiary': 4, 'unclassified': 5, 'residential': 5, 'living_street': 5, 'motorway_link': 6, 'trunk_link': 6, 'primary_link': 6, 'secondary_link': 6, 'tertiary_link': 6, 'service': 7}
P = {}  # osm node -> (x, z)
ways = []; service = []
for e in q:
    t = e.get('tags', {}); h = t.get('highway')
    if e['type'] != 'way' or h not in CLS or len(e.get('geometry', [])) < 2: continue
    lay = int(num(t.get('layer'), 0) or 0) * (-1 if str(t.get('layer', '')).startswith('-') else 1)
    if t.get('tunnel') == 'yes' or t.get('indoor') == 'yes' or t.get('area') == 'yes': continue
    for n, p in zip(e['nodes'], e['geometry']): P[n] = (X(p['lon']), Z(p['lat']))
    c = CLS[h]
    if c == 7:
        if lay != 0 or t.get('bridge') or t.get('tunnel') or t.get('level') or t.get('covered') == 'yes' or t.get('service') == 'drive-through': continue
        service.append((e, t)); continue
    ow = t.get('oneway') in ('yes', '1', 'true') or t.get('junction') in ('roundabout', 'circular') or (h in ('motorway', 'motorway_link') and t.get('oneway') != 'no')
    nodes = list(e['nodes'])
    if t.get('oneway') == '-1': nodes.reverse(); ow = True
    lanes = int(num(t.get('lanes'), 0) or 0)
    if ow: lf = max(1, min(lanes or (2 if c < 5 else 1), 6)); lb = 0
    else:
        lanes = max(2, min(lanes or 2, 8)); lf = int(num(t.get('lanes:forward'), 0) or 0); lb = int(num(t.get('lanes:backward'), 0) or 0)
        if not lf and not lb: lf = (lanes + 1) // 2; lb = lanes - lf
        elif not lf: lf = max(1, lanes - lb)
        elif not lb: lb = max(1, lanes - lf)
    w = (lf + lb) * 3.35 + (0.7 if c < 5 else 0.3); w = max(w, 5.0 if ow else 6.6)
    ways.append(dict(id=e['id'], n=nodes, c=c, lf=lf, lb=lb, w=w, name=t.get('name', ''), sp=int(num(t.get('maxspeed'), 50) or 50), bus=bool(t.get('lanes:bus') or t.get('busway:left') or t.get('lanes:psv') or t.get('busway')), br=bool(t.get('bridge')), lay=lay, via=t.get('bridge') == 'viaduct', t=t))
log('ways', len(ways), 'service', len(service))
byid = {w['id']: w for w in ways}

# ---------------------------------------------------------------- heights of flyovers
geo = [LineString([P[n] for n in w['n']]) for w in ways]; tree = STRtree(geo)
H = collections.defaultdict(float)
for i, w in enumerate(ways):
    if not w['br'] or w['lay'] < 1: continue
    lift = w['c'] == 0 or w['via']
    for j in tree.query(geo[i]):
        o = ways[j]
        if o is w or o['lay'] >= w['lay'] or set(o['n']) & set(w['n']): continue
        if geo[i].crosses(geo[j]): lift = True
    if lift:
        for n in w['n']: H[n] = max(H[n], 6.4 * w['lay'] if w['c'] else 7.5 * w['lay'])
TOP = set(H)   # nodes that belong to the bridges themselves
adj = collections.defaultdict(list)
for w in ways:
    for a, b in zip(w['n'], w['n'][1:]): d = math.dist(P[a], P[b]); adj[a].append((b, d)); adj[b].append((a, d))
pq = [(-h, n) for n, h in H.items()]; heapq.heapify(pq)
while pq:
    h, n = heapq.heappop(pq); h = -h
    if h < H[n]: continue
    for m, d in adj[n]:
        k = h - 0.09 * d
        if k > H[m] + 0.02 and k > 0: H[m] = k; heapq.heappush(pq, (-k, m))
# Where a street crosses a ramp's way on the level, everything stays on the ground; the ramp starts 14 m after it.
inc = collections.defaultdict(list)
for w in ways:
    for a, b in zip(w['n'], w['n'][1:]):
        t_ = math.atan2(P[b][0] - P[a][0], P[b][1] - P[a][1]); inc[a].append((t_, w)); inc[b].append((t_, w))
def crossed(n):
    if n in TOP or H.get(n, 0) <= .3 or len(inc[n]) < 3: return False
    up = max(adj[n], key=lambda m: H.get(m[0], 0))[0]; t0_ = math.atan2(P[up][0] - P[n][0], P[up][1] - P[n][1])
    return any(abs(math.sin(t_ - t0_)) > .64 and w['c'] not in (0,) and not w['br'] for t_, w in inc[n])
flat_ = [n for n in list(H) if crossed(n)]; DJ = {n: 0. for n in flat_}; pq = [(0., n) for n in flat_]
while pq:
    d0, n = heapq.heappop(pq)
    if d0 > DJ[n] or d0 > 90: continue
    for m, d in adj[n]:
        if d0 + d < DJ.get(m, 1e9): DJ[m] = d0 + d; heapq.heappush(pq, (d0 + d, m))
for n in list(H):
    if n in TOP or n not in DJ: continue
    k = max(0., .11 * (DJ[n] - 14))
    if k < H[n]: H[n] = k
log('raised nodes', sum(h > 0.3 for h in H.values()), 'crossings kept on the ground', len(flat_))

# ---------------------------------------------------------------- graph
deg = collections.Counter(); att = collections.defaultdict(set)
for w in ways:
    key = (w['c'] if w['c'] != 6 else 6, w['lf'], w['lb'], w['name'], w['bus'], w['br'], w['sp'])
    for a, b in zip(w['n'], w['n'][1:]): deg[a] += 1; deg[b] += 1
    for n in w['n']: att[n].add(key)
sig = [e for e in q if e['type'] == 'node' and (e.get('tags', {}).get('highway') or '').startswith('traffic_signals')]
xsig = [e for e in q if e['type'] == 'node' and e.get('tags', {}).get('highway') == 'crossing' and e['tags'].get('crossing') == 'traffic_signals']
junc3 = [n for n in deg if deg[n] >= 3]; jt = STRtree([Point(P[n]) for n in junc3])
force = set()
for e in sig + xsig:
    if e['id'] in deg and deg[e['id']] == 2:
        p = Point(P[e['id']]); k = jt.nearest(p)
        if p.distance(jt.geometries[k]) > 38: force.add(e['id'])
def is_node(n): return deg[n] != 2 or len(att[n]) > 1 or n in force
nid = {}; nodes = []
def node(n):
    if n not in nid: nid[n] = len(nodes); nodes.append(dict(osm=n, x=P[n][0], z=P[n][1], y=H.get(n, 0.0), j=-1, e=[]))
    return nid[n]
seg = {}  # (u, v) osm pair in travel direction -> (edge, dir)
edges = []
wn = collections.defaultdict(list)
for w in ways: wn[w['n'][0]].append(w)
used = set()
def emit(w, ns, names):
    pts = [(P[n][0], P[n][1], H.get(n, 0.0)) for n in ns]; out = [pts[0]]
    for a, b in zip(pts, pts[1:]):
        d = math.dist(a[:2], b[:2])
        if d < 0.05: continue
        k = max(1, math.ceil(d / 14)) if (a[2] > .2 or b[2] > .2) else 1
        for i in range(1, k + 1): out.append(tuple(a[c] + (b[c] - a[c]) * i / k for c in range(3)))
    if len(out) < 2: return
    e = dict(id=len(edges), a=node(ns[0]), b=node(ns[-1]), p=out, w=w, L=sum(math.dist(a[:2], b[:2]) for a, b in zip(out, out[1:])))
    edges.append(e); nodes[e['a']]['e'].append(e['id']); nodes[e['b']]['e'].append(e['id'])
    for a, b in zip(ns, ns[1:]):
        seg.setdefault((a, b), (e['id'], 1))
        if w['lb']: seg.setdefault((b, a), (e['id'], -1))
nextw = collections.defaultdict(list)
for w in ways: nextw[w['n'][0]].append(w)
for w in ways:  # merge runs of ways that only differ by id
    if w['id'] in used: continue
    cur = [w['n'][0]]; ww = w; used.add(w['id'])
    while True:
        for n in ww['n'][1:]:
            cur.append(n)
            if is_node(n): emit(ww, cur, None); cur = [n]
        if len(cur) < 2 and is_node(cur[0]): break
        nx = [o for o in nextw[cur[-1]] if o['id'] not in used]
        if is_node(cur[-1]) or not nx:
            if len(cur) > 1: emit(ww, cur, None)
            break
        ww = nx[0]; used.add(ww['id'])
log('nodes', len(nodes), 'edges', len(edges), 'len km', round(sum(e['L'] for e in edges) / 1000, 1))
eg = [LineString([p[:2] for p in e['p']]) for e in edges]; et = STRtree(eg)

# ---------------------------------------------------------------- signal junctions
sp = [Point(X(e['lon']), Z(e['lat'])) for e in sig + xsig]; st = STRtree(sp)
def big_crossing(n):   # two wide streets run into each other: there are lights, tagged or not
    if n['y'] > .5 or len(n['e']) < 3: return False
    inn = []
    for k in n['e']:
        e = edges[k]; w = e['w']; here = nodes[e['b']] is n
        if w['c'] < 1 or w['c'] > 3 or w['br'] or not (here or w['lb']) or (w['lf'] if here else w['lb']) < 3 or e['L'] < 20: continue
        p, q_ = (e['p'][-2], e['p'][-1]) if here else (e['p'][1], e['p'][0]); inn.append(math.atan2(q_[0] - p[0], q_[1] - p[1]))
    return any(abs(math.sin(a - b)) > .7 for a in inn for b in inn)
wide = [n for n in nodes if big_crossing(n) and not len(st.query(Point(n['x'], n['z']).buffer(45), predicate='intersects'))]
log('crossings given lights', [(round(n['x']), round(n['z']), sorted({edges[k]['w']['name'] for k in n['e']})) for n in wide])
sp += [Point(n['x'], n['z']) for n in wide]; st = STRtree(sp)
near = [len(st.query(Point(n['x'], n['z']).buffer(26), predicate='intersects')) > 0 and n['y'] < 1 for n in nodes]
par = list(range(len(nodes)))
def find(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
real = [len(n['e']) >= 3 or n['osm'] in force for n in nodes]
for e in edges:
    if e['L'] < 34 and near[e['a']] and near[e['b']] and e['w']['c'] <= 6: par[find(e['a'])] = find(e['b'])
grp = collections.defaultdict(list)
for i, n in enumerate(nodes):
    if near[i]: grp[find(i)].append(i)
juncs = []
def ang(e, at_a):  # heading of travel leaving the node
    p = e['p']; a, b = (p[0], p[1]) if at_a else (p[-1], p[-2]); return math.atan2(b[0] - a[0], b[1] - a[1])
for ms in grp.values():
    s = set(ms)
    if not any(real[m] for m in ms): continue
    app = [(i, e) for m in ms for i in [m] for e in nodes[m]['e'] if not (edges[e]['a'] in s and edges[e]['b'] in s)]
    hs = [(ang(edges[e], edges[e]['a'] == m), edges[e]['w']) for m, e in app]
    if len(hs) < 2: continue
    # principal axis: weighted double-angle mean of the biggest roads
    sx = sum(math.cos(2 * h) * (8 - w['c']) ** 2 for h, w in hs); sy = sum(math.sin(2 * h) * (8 - w['c']) ** 2 for h, w in hs); ax = math.atan2(sy, sx) / 2
    ped = all(abs(math.sin(h - ax)) < 0.6 for h, _ in hs)
    j = len(juncs); cx = sum(nodes[m]['x'] for m in ms) / len(ms); cz = sum(nodes[m]['z'] for m in ms) / len(ms)
    juncs.append(dict(x=cx, z=cz, ax=ax, ped=ped, n=ms, r=max(math.hypot(nodes[m]['x'] - cx, nodes[m]['z'] - cz) for m in ms)))
    for m in ms: nodes[m]['j'] = j
log('signal junctions', len(juncs), 'ped only', sum(j['ped'] for j in juncs))

# ---------------------------------------------------------------- crossings
cross = []  # (x, z, kind, edge, s)
for e in q:
    t = e.get('tags', {})
    if e['type'] != 'node' or t.get('highway') not in ('crossing', 'traffic_signals;crossing') or e['id'] not in P: continue
    k = {'traffic_signals': 0, 'zebra': 1, 'marked': 1, 'uncontrolled': 1}.get(t.get('crossing'), 2)
    if t.get('crossing_ref') == 'zebra' or t.get('crossing:markings') == 'zebra': k = min(k, 1) if k else 0
    p = Point(P[e['id']]); i = et.nearest(p)
    if eg[i].distance(p) > 1.0 or edges[i]['w']['c'] in (0, 1) or H.get(e['id'], 0) > .3: continue
    cross.append((p.x, p.y, k, int(i), eg[i].project(p)))
log('crossings', collections.Counter(c[2] for c in cross))
ecross = collections.defaultdict(list)
for i, c in enumerate(cross): ecross[c[3]].append(i)

# ---------------------------------------------------------------- how far junction mouths reach along each edge (markings start there)
def ribbon(e, extra=0.0): return eg[e['id']].buffer(e['w']['w'] / 2 + extra, cap_style='flat')
rib = [ribbon(e) for e in edges]
def tangent(e, s, d=1.0):
    l = eg[e['id']]; a = l.interpolate(max(0, s - d)); b = l.interpolate(min(l.length, s + d)); h = math.hypot(b.x - a.x, b.y - a.y) or 1; return ((b.x - a.x) / h, (b.y - a.y) / h)
def mouth(e, at_a):
    n = nodes[e['a'] if at_a else e['b']]
    if len(n['e']) < 3: return 0.0
    ha = ang(e, at_a); others = []; low = 0
    for o in n['e']:
        if o == e['id']: continue
        oe = edges[o]; ho = ang(oe, nodes[oe['a']] is n); d = abs(math.sin(ha - ho)); same = math.cos(ha - ho) > 0
        if d > 0.42: others.append(rib[o])
        elif same: low = 9
    if not others: return min(low, e['L'] * .5)
    u = unary_union(others); L = e['L']; l = eg[e['id']]; hw = e['w']['w'] / 2 - .4; s = 0
    while s < min(L, 45):
        p = l.interpolate(s if at_a else L - s); tx, tz = tangent(e, s if at_a else L - s)
        if not u.intersects(LineString([(p.x - tz * hw, p.y + tx * hw), (p.x + tz * hw, p.y - tx * hw)])): break
        s += 0.75
    return min(max(s + .5, low), L)
for e in edges:
    e['ma'] = mouth(e, True); e['mb'] = mouth(e, False); e['sa'] = e['sb'] = -1.0
    for end in ('a', 'b'):  # stop lines
        n = nodes[e[end]]; o = nodes[e['b' if end == 'a' else 'a']]
        if n['j'] < 0 or o['j'] == n['j'] or (end == 'a' and not e['w']['lb']): continue
        s = e['m' + end] + 1.2
        for ci in ecross[e['id']]:
            c = cross[ci]; d = c[4] if end == 'a' else e['L'] - c[4]
            if d < 34 and d + 3.4 > s: s = d + 3.4
        if n['osm'] in force: s = max(s, 4)
        e['s' + end] = min(s, max(1.0, e['L'] - 1))
# where no stop line edge exists because the last piece is short, push the stop back to the previous edge
log('mouths done')

# ---------------------------------------------------------------- surfaces
main = []; motor = []; low_all = []
for e in edges:
    p = e['p']; run = [p[0]]; w = e['w']
    def flush(r):
        if len(r) > 1:
            b = LineString([a[:2] for a in r]).buffer(w['w'] / 2, quad_segs=4)
            (motor if w['c'] == 0 else main).append(b)
    for a, b in zip(p, p[1:]):
        if max(a[2], b[2]) <= 0.26: run.append(b)
        else: flush(run); run = [b]
    flush(run)
builds_raw = []
for e in q:
    t = e.get('tags', {})
    if e['type'] == 'node' or ('building' not in t and 'building:part' not in t): continue
    if e['type'] == 'way':
        r = xy(e.get('geometry', []))
        if len(r) < 4: continue
        p = Polygon(r)
    else:
        outer = [xy(m['geometry']) for m in e.get('members', []) if m.get('role') != 'inner' and m.get('geometry')]; inner = [xy(m['geometry']) for m in e['members'] if m.get('role') == 'inner' and m.get('geometry')]
        po = list(polygonize(unary_union([LineString(o) for o in outer if len(o) > 1]))); pi = list(polygonize(unary_union([LineString(o) for o in inner if len(o) > 1]))) if inner else []
        if not po: continue
        p = unary_union(po); p = p.difference(unary_union(pi)) if pi else p
    if not p.is_valid: p = shapely.make_valid(p)
    for part in polys(p):
        if part.area > 6: builds_raw.append([part, t, e['id'], e['type']])
log('building outlines', len(builds_raw))
btree = STRtree([b[0] for b in builds_raw])
svc = []
for e, t in service:
    l = LineString([P[n] for n in e['nodes']])
    if l.length < 6: continue
    m = l.interpolate(.5, normalized=True); inside = False
    for i in btree.query(m, predicate='within'):
        if builds_raw[i][1].get('building') != 'roof': inside = True
    if inside: continue
    w = 5.6 if t.get('service') not in ('alley', 'driveway', 'parking_aisle') else {'alley': 3.6, 'driveway': 4.2, 'parking_aisle': 5.4}[t['service']]
    svc.append(l.buffer(w / 2, quad_segs=3))
U0 = unary_union(main); Usvc = unary_union(svc); Umot = unary_union(motor)
def corners(u, r, amax):  # round the inside corners of junctions without closing the medians
    f = u.buffer(r, quad_segs=4).buffer(-r, quad_segs=4).difference(u.buffer(.02))
    return unary_union([u] + [p.buffer(.06) for p in polys(f) if p.area < amax])
Umain = corners(unary_union([U0, Umot]), 5.0, 14); U = corners(unary_union([Umain, Usvc]), 2.5, 5).simplify(.06)
closed = Umain.buffer(5.0, quad_segs=3).buffer(-5.0, quad_segs=3)
M = unary_union([p for p in polys(closed.difference(U.buffer(.05))) if p.area > 6 and p.buffer(-.25).area > 0])
log('road km2', round(U.area / 1e6, 2), 'median', round(M.area / 1e6, 3))

# ---------------------------------------------------------------- water
wat = []
for e in q:
    t = e.get('tags', {})
    if t.get('natural') != 'water' or t.get('water') in ('reflecting_pool',): continue
    if e['type'] == 'way': r = xy(e['geometry']); p = Polygon(r) if len(r) > 3 else None
    else:
        o = list(polygonize(unary_union([LineString(xy(m['geometry'])) for m in e['members'] if m.get('role') != 'inner' and m.get('geometry')] + [WORLD.buffer(1200).exterior])))
        ins = [Polygon(xy(m['geometry'])) for m in e['members'] if m.get('role') == 'inner' and m.get('geometry') and len(m['geometry']) > 3]
        ot = unary_union([LineString(xy(m['geometry'])) for m in e['members'] if m.get('role') != 'inner' and m.get('geometry')])
        o = [a for a in o if a.area < 3e7 and not a.buffer(-1).intersects(WORLD.buffer(1190).exterior)] or list(polygonize(ot))
        p = unary_union(o).difference(unary_union(ins).buffer(0)) if o else None
    if p is None: continue
    if not p.is_valid: p = p.buffer(0)
    if p.area > 60: wat.append(p)
coast = unary_union([LineString(xy(e['geometry'])) for e in q if e['type'] == 'way' and e.get('tags', {}).get('natural') == 'coastline'])
big = WORLD.buffer(600); cl = linemerge(coast) if coast.geom_type != 'LineString' else coast
ext = []
for l in lines(cl):  # stretch loose ends out to the frame
    c = list(l.coords)
    if c[0] != c[-1]:
        a, b = c[0], c[-1]; v0 = np.array(c[0]) - np.array(c[min(3, len(c) - 1)]); v1 = np.array(c[-1]) - np.array(c[max(-4, -len(c))])
        c = [tuple(np.array(a) + v0 / (np.linalg.norm(v0) or 1) * 3000)] + c + [tuple(np.array(b) + v1 / (np.linalg.norm(v1) or 1) * 3000)]
    ext.append(LineString(c))
sea = []
if ext:
    cells = list(polygonize(unary_union(ext + [big.exterior])))
    for c in cells:  # land lies on the left of a coastline; our z points south, so left turns into right
        vote = 0; rp = c.representative_point()
        near_l = min(ext, key=lambda l: l.distance(rp)); s = near_l.project(rp); a = near_l.interpolate(max(0, s - 2)); b = near_l.interpolate(s + 2)
        side = (b.x - a.x) * (rp.y - a.y) - (b.y - a.y) * (rp.x - a.x)  # >0: right-hand side in (x, z-south) = left on the map is <0
        if side > 0: sea.append(c)
WATER = unary_union(wat + sea).intersection(big).simplify(.25)
log('water km2', round(WATER.intersection(WORLD).area / 1e6, 2), 'sea cells', len(sea))
decks = unary_union([LineString([p[:2] for p in e['p']]).buffer(e['w']['w'] / 2 + 3.2, cap_style='flat') for e in edges if e['w']['br'] and max(p[2] for p in e['p']) < .3] + [Point(0, 0).buffer(.01)])
# ---------------------------------------------------------------- pavement, planting, plazas
W = Umain.difference(Umot.buffer(4)).buffer(3.1, quad_segs=4).difference(unary_union([U, M])).difference(WATER.difference(decks))
W = unary_union([p for p in polys(W) if p.area > 4])
grass_src = []; plaza_src = []
for e in q:
    t = e.get('tags', {}); l = t.get('landuse'); ls = t.get('leisure'); nt = t.get('natural')
    if not (l or ls or nt or t.get('highway') == 'pedestrian'): continue
    if e['type'] == 'way': r = xy(e.get('geometry', [])); p = Polygon(r) if len(r) > 3 and r[0] == r[-1] else None
    elif e['type'] == 'relation':
        o = list(polygonize(unary_union([LineString(xy(m['geometry'])) for m in e['members'] if m.get('role') != 'inner' and m.get('geometry')] or [LineString([(0, 0), (1, 1)])]))); p = unary_union(o) if o else None
    else: p = None
    if p is None: continue
    if not p.is_valid: p = p.buffer(0)
    if l in ('grass', 'meadow', 'forest', 'recreation_ground', 'cemetery', 'village_green', 'greenfield', 'allotments') or ls in ('park', 'garden', 'pitch', 'dog_park', 'golf_course') or nt in ('wood', 'scrub', 'grassland'): grass_src.append(p)
    elif l in ('commercial', 'retail', 'religious', 'education') or (t.get('highway') == 'pedestrian'): plaza_src.append(p)
G0 = unary_union(grass_src).buffer(0); P0 = unary_union(plaza_src).buffer(0).difference(G0)
land = WORLD.difference(WATER).difference(unary_union([U, W, M]))
# rest: dense blocks are paved, loose ones are lawn
cell = 80; dens = collections.Counter()
for b, t, *_ in builds_raw:
    if 'building:part' in t and 'building' not in t: continue
    c = b.centroid; dens[(int(c.x // cell), int(c.y // cell))] += b.area
paved = unary_union([box(i * cell, j * cell, (i + 1) * cell, (j + 1) * cell) for (i, j) in dens if sum(dens.get((i + a, j + b), 0) for a in (-1, 0, 1) for b in (-1, 0, 1)) > .33 * 9 * cell * cell]).difference(G0)
PLAZA = unary_union([P0, paved]); PLZ = land.intersection(PLAZA); GRS = land.difference(PLAZA)
log('surfaces done')

# ---------------------------------------------------------------- buildings
out = [b for b in builds_raw if 'building' in b[1]]; parts = [b for b in builds_raw if 'building' not in b[1]]
pt = STRtree([p[0] for p in parts]) if parts else None; final = []; ptaken = set()
for poly, t, i, ty in out:
    if t.get('building') in ('construction', 'greenhouse') or t.get('location') == 'underground' or str(t.get('layer', '0')).startswith('-'): continue
    kids = [k for k in pt.query(poly, predicate='intersects') if parts[k][0].intersection(poly).area > .6 * parts[k][0].area] if pt else []
    if kids and unary_union([parts[k][0] for k in kids]).area > .55 * poly.area:
        for k in kids:
            if k not in ptaken: ptaken.add(k); final.append((parts[k][0], {**{a: b for a, b in t.items() if a in ('name', 'building', 'addr:housenumber', 'amenity', 'religion', 'shop', 'tourism', 'office')}, **parts[k][1], '_part': 1}, parts[k][2], i))
        continue
    final.append((poly, t, i, i))
class Tiled:  # a huge polygon cut into tiles, so that small questions stay cheap
    def __init__(self, p, size=150):
        self.t = []; shapely.prepare(p)
        for i in range(int((MINX - 200) // size), int((MAXX + 200) // size) + 1):
            for j in range(int((MINZ - 200) // size), int((MAXZ + 200) // size) + 1):
                b = box(i * size, j * size, (i + 1) * size, (j + 1) * size)
                if p.intersects(b): self.t.append(b if p.contains(b) else p.intersection(b))
        self.tree = STRtree(self.t)
    def near(self, g, d=2):
        k = self.tree.query(g.buffer(d) if d else g); return unary_union([self.t[i] for i in k]) if len(k) else Polygon()
UT = Tiled(U); log('road tiles', len(UT.t))
SHOP = [(-880, 720, 420), (-560, 1180, 330), (-700, 430, 260), (330, -1430, 420), (480, -1030, 260), (760, -1010, 260), (-1650, 1050, 260), (-480, 300, 260), (900, -1560, 260), (-560, 1650, 200)]  # Chinatown, Tanjong Pagar, Boat Quay, Little India, Bugis, Kampong Glam, ...
tree_b = STRtree([f[0] for f in final]); bld = []
for k, (poly, t, i, parent) in enumerate(final):
    b = t.get('building') or t.get('building:part'); lv = num(t.get('building:levels')); ht = num(t.get('height')); mh = num(t.get('min_height'), 0) or 0; ml = num(t.get('building:min_level'), 0) or 0
    a = poly.area; name = t.get('name', t.get('name:en', '')); hn = t.get('addr:housenumber', ''); c = poly.centroid
    mr = poly.minimum_rotated_rectangle; co = list(mr.exterior.coords) if mr.geom_type == 'Polygon' else [(0, 0), (1, 0), (1, 1)]; s1, s2 = sorted((math.dist(co[0], co[1]), math.dist(co[1], co[2])))
    shopzone = any(math.hypot(c.x - x, c.y - z) < r for x, z, r in SHOP)
    if b in ('roof', 'canopy', 'carport'): cls = 'roof'
    elif t.get('amenity') == 'place_of_worship' or b in ('temple', 'mosque', 'church', 'religious', 'chapel', 'cathedral', 'shrine'): cls = {'muslim': 'mosque', 'christian': 'church'}.get(t.get('religion'), 'church' if b in ('church', 'chapel', 'cathedral') else 'mosque' if b == 'mosque' else 'temple')
    elif b in ('train_station', 'transportation', 'station'): cls = 'station'
    elif b in ('hotel',) or t.get('tourism') in ('hotel', 'hostel') and (lv or 9) > 5: cls = 'hotel'
    elif b in ('house', 'detached', 'semidetached_house', 'bungalow'): cls = 'house'
    elif b == 'terrace': cls = 'shophouse' if shopzone else 'house'
    elif b in ('school', 'kindergarten', 'university', 'college'): cls = 'school'
    elif b in ('industrial', 'warehouse', 'service', 'garage', 'garages', 'parking', 'hangar'): cls = 'industrial'
    elif b in ('public', 'civic', 'government', 'hospital', 'museum'): cls = 'civic'
    elif (b in ('apartments', 'residential') or (b == 'yes' and hn and (lv or 0) >= 4 and s2 > 28)) and (lv or 0) >= 4 and not name.strip().lower().replace('blk', '').strip()[:1].isalpha() and hn and hn[:1].isdigit() and a > 250: cls = 'hdb'
    elif b == 'apartments' or (b == 'residential' and ((lv or 0) >= 5 or a > 500)): cls = 'condo'
    elif b == 'office': cls = 'office'
    elif b == 'retail' and a > 900: cls = 'mall'
    elif (lv or 0) <= 4 and (ht or 0) < 17 and (shopzone or b in ('residential', 'retail')) and s1 < 34 and a < 2600: cls = 'shophouse'
    elif b in ('commercial',) or (lv or 0) > 8 or (ht or 0) > 32: cls = 'office' if (lv or ht or 0) else 'generic'
    else: cls = 'generic'
    if cls == 'hdb' and -500 < p.centroid.x < 400 and 700 < p.centroid.y < 1950: cls = 'office'   # nobody lives between the bank towers
    rnd = random.Random(i); per = {'hdb': 2.85, 'condo': 3.2, 'office': 4.0, 'hotel': 3.4, 'mall': 5.0, 'shophouse': 3.7, 'house': 3.4}.get(cls, 3.7)
    if ht is None:
        if lv: ht = lv * per + (1 if cls != 'roof' else 0)
        else: ht = {'shophouse': rnd.choice([7.4, 7.4, 11.1]), 'house': 7.5, 'roof': 5.0, 'station': 6, 'mall': 24, 'hotel': 45, 'office': 40, 'condo': 36, 'hdb': 36, 'industrial': 6.5, 'school': 13, 'civic': 14, 'temple': 9, 'mosque': 10, 'church': 13}.get(cls, 5 if a < 120 else rnd.choice([9, 12, 16]) if a < 900 else rnd.choice([14, 20, 26]))
    if cls == 'shophouse': ht = min(ht, 15.5)
    if not mh and ml: mh = ml * per
    if ht <= mh + .5: ht = mh + 3
    final_lv = int(lv or max(1, round(ht / per)))
    if cls == 'roof' and not mh: mh = max(2.6, min(ht - .5, 12) if ht > 3.5 else 2.8); ht = mh + .45
    # keep the road free
    Un = UT.near(poly) if mh < 4.6 else None
    if Un is not None and poly.intersects(Un):
        ov = poly.intersection(Un).area
        if ov > .5:
            n = poly.difference(Un.buffer(.35)) if ov < .75 * a else None
            if n is None: continue
            ps = [p for p in polys(n) if p.area > max(10, .12 * a)]
            if not ps: continue
            for p in ps: bld.append((p, cls, ht, mh, final_lv, name, hn, i, parent))
            continue
    bld.append((poly, cls, ht, mh, final_lv, name, hn, i, parent))
log('buildings', len(bld), collections.Counter(b[1] for b in bld).most_common())
import pickle; pickle.dump(dict(U=U, M=M, W=W, PLZ=PLZ, GRS=GRS, WATER=WATER, decks=decks, Umain=Umain, Umot=Umot, bld=bld, nodes=nodes, edges=edges, juncs=juncs, cross=cross, seg=seg, P=P, force=force, ways=ways, G0=G0), open(RAW + 'stage1.pkl', 'wb'))
log('stage 1 saved')
