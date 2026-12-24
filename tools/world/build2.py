#!/usr/bin/env python3
"""Second half of the world builder: stage1.pkl -> public/world/{city,chunks}.bin. Run build.py first."""
import json, math, os, gzip, time, random, collections, pickle
import numpy as np, shapely
from shapely import STRtree
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import unary_union, linemerge
from shapely.geometry.polygon import orient
RAW = os.path.expanduser('~/.cache/sg-bus/raw/'); HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('WORLD_OUT') or os.path.join(HERE, '../../public/world/')
LAT0, LON0 = 1.2930, 103.8520
X = lambda lon: (lon - LON0) * 111291.0
Z = lambda lat: -(lat - LAT0) * 110574.0
MINX, MAXX, MINZ, MAXZ = X(103.8185), X(103.8715), Z(1.3195), Z(1.2625); WORLD = box(MINX, MINZ, MAXX, MAXZ); CH = 400
t0 = time.time(); log = lambda *a: print(f'[{time.time()-t0:5.1f}s]', *a, flush=True)
D = pickle.load(open(RAW + 'stage1.pkl', 'rb')); U, M, W, PLZ, GRS, WATER, decks, Umain, Umot, bld, nodes, edges, juncs, cross, seg, P, force, G0 = (D[k] for k in 'U M W PLZ GRS WATER decks Umain Umot bld nodes edges juncs cross seg P force G0'.split())
wayn = {w['id']: w for w in D['ways']}
q = json.load(open(RAW + 'q.json'))['elements']; rel = json.load(open(RAW + 'r.json'))['elements']; gx = json.load(open(RAW + 'g.json'))['elements']
R = random.Random(11)
def xy(geom): return [(X(p['lon']), Z(p['lat'])) for p in geom if p]
def polys(a): return [p for p in (a.geoms if hasattr(a, 'geoms') else [a]) if p.geom_type == 'Polygon' and p.area > 0.05]
def lines(a): return [l for l in (a.geoms if hasattr(a, 'geoms') else [a]) if l.geom_type in ('LineString', 'LinearRing') and l.length > 0.05]
eg = [LineString([p[:2] for p in e['p']]) for e in edges]; et = STRtree(eg)
def largest(g): return max(polys(g), key=lambda p: p.area, default=None)
def tidy_buildings(gap=1.5):   # a wall needs a little pavement in front; a one-storey "shophouse" alone on a lawn is a park hut nobody would miss
    global W, GRS
    cells = [Umain.intersection(box(x, z, x + 200, z + 200)) for x in np.arange(MINX - 100, MAXX + 100, 200) for z in np.arange(MINZ - 100, MAXZ + 100, 200)]; cells = [c for c in cells if not c.is_empty]; ct = STRtree(cells); b0 = STRtree([b[0] for b in bld]); out = []; paved = []; lawn = []; n = 0
    for i, b in enumerate(bld):
        p = b[0]
        if b[1] == 'shophouse' and b[2] < 5.5 and p.area < 260 and not b[5] and not any(j != i and bld[j][0].distance(p) < 8 for j in b0.query(p.buffer(8))) and p.buffer(4).intersection(GRS).area > .4 * (p.buffer(4).area - p.area): lawn.append(p.buffer(.05)); continue
        if b[3] < 2.4 and b[1] != 'roof':
            near = [cells[k] for k in ct.query(p.buffer(gap)) if cells[k].distance(p) < gap]
            if near:
                q_ = largest(p.difference(unary_union(near).intersection(p.buffer(6)).buffer(gap)).simplify(.05))
                if q_ is not None and q_.area > .55 * p.area: paved.append(p.difference(q_).buffer(.02)); b = (q_,) + tuple(b[1:]); n += 1
        out.append(b)
    bld[:] = out; W = unary_union([W] + paved).difference(U); GRS = unary_union([GRS] + lawn); log('walls moved back from the kerb', n, 'park huts gone', len(lawn))
tidy_buildings(); bt = STRtree([b[0] for b in bld])
def cut(p, size=100):  # tile a huge polygon
    out = []; shapely.prepare(p)
    for i in range(int((MINX - 100) // size), int((MAXX + 100) // size) + 1):
        for j in range(int((MINZ - 100) // size), int((MAXZ + 100) // size) + 1):
            b = box(i * size, j * size, (i + 1) * size, (j + 1) * size)
            if p.intersects(b): out.append(b if p.contains(b) else p.intersection(b))
    return STRtree(out)
UT, WT, G0T = cut(U), cut(WATER), cut(G0)
inroad = lambda p, d=0: len(UT.query(p, predicate='dwithin', distance=d)) > 0 if d else len(UT.query(p, predicate='intersects')) > 0
inwater = lambda p: len(WT.query(p, predicate='intersects')) > 0
def bdist(p): k = bt.nearest(p); return bld[k][0].distance(p)
left = lambda tx, tz: (tz, -tx)   # left of travel direction (tx, tz) with z pointing south
def at(l, s, d=1.0):
    p = l.interpolate(s); a = l.interpolate(max(0, s - d)); b = l.interpolate(min(l.length, s + d)); h = math.hypot(b.x - a.x, b.y - a.y) or 1; return p.x, p.y, (b.x - a.x) / h, (b.y - a.y) / h
def yat(e, s):
    d = 0
    for a, b in zip(e['p'], e['p'][1:]):
        k = math.dist(a[:2], b[:2])
        if d + k >= s: return a[2] + (b[2] - a[2]) * (s - d) / (k or 1)
        d += k
    return e['p'][-1][2]
def lanew(e): w = e['w']; return (w['w'] - .7) / (w['lf'] + w['lb'])
def laneoff(e, lane): return e['w']['w'] / 2 - .35 - lanew(e) * (lane + .5)   # distance LEFT of the centre line, in the travel direction

# ---------------------------------------------------------------- routes
q_stop = {e['id']: e for e in q if e['type'] == 'node' and e.get('tags', {}).get('highway') == 'bus_stop'}
svc_at = collections.defaultdict(set)
for r in rel:
    for m in r['members']:
        if m['type'] == 'node' and m['ref'] in q_stop: svc_at[m['ref']].add(r['tags'].get('ref', ''))
PICK = [  # service, relation, first stop, last stop, title, colour, blurb
    ('106', 1152956, 'Orchard Station/Lucky Plaza', 'Raffles Hotel', 'The Orchard Run', '#d42e12', 'Shopping belt to Raffles. Wide road, big trees, bigger shopping bags.'),
    ('147', 1153800, 'Opposite Bencoolen Station Exit B', 'After Duxton', 'Chinatown Chiong', '#0a7a3b', 'Past the cathedral, over the river, into Chinatown traffic.'),
    ('36', 1149300, 'Opposite The Ritz-Carlton', 'Somerset Station', 'Luggage Class', '#7b2d8b', 'Straight from the airport. Every passenger has two suitcases and one question.'),
    ('67', 1150306, 'Opposite Newton Food Centre', 'After Farrer Park Station Exit G', 'Little India Squeeze', '#e07b00', 'Newton to Serangoon Road. Everybody jaywalks. Everybody.'),
    ('133', 6622955, 'Shenton Way Terminal', 'The Esplanade', 'Bay Lights', '#0067b1', 'Night run round Marina Bay. Try to look at the road also.'),
    ('16', 6622973, 'Tiong Bahru Station', 'Orchard Station/Lucky Plaza', 'Heartland Special', '#00857c', 'HDB blocks, wet market aunties and the river, then up to town.'),
    ('100', 1152636, 'Golden Mile Complex', 'UIC Building', 'Beach Road Express', '#b8860b', 'Kampong Glam to the banks. Office people hate being late.'),
    ('170', 1154974, 'Queen Street Terminal', 'Ferrell Residences', 'The JB Run', '#c2185b', 'Friday evening. Everyone is going to JB. Everyone is already angry.'),
]
def chain(r):
    ids = [m['ref'] for m in r['members'] if m['type'] == 'way' and m.get('role', '') in ('', 'forward', 'backward')]; out = []; cur = []
    for i in ids:
        w = wayn.get(i)
        if not w:
            if cur: out.append(cur); cur = []
            continue
        n = list(w['n'])
        if not cur: cur = n; first = True; continue
        if n[0] == cur[-1]: cur = cur + n[1:]
        elif n[-1] == cur[-1] and w['lb']: cur = cur + n[::-1][1:]
        elif first and cur[0] == n[0]: cur = cur[::-1] + n[1:]
        elif first and cur[0] == n[-1] and w['lb']: cur = cur[::-1] + n[::-1][1:]
        elif cur[-1] in n and w['t'].get('junction') in ('roundabout', 'circular'):
            k = n.index(cur[-1]); cur = cur + n[k + 1:] + n[1:k + 1]
        elif n[0] in cur[-12:]: cur = cur[:len(cur) - cur[::-1].index(n[0])] + n[1:]   # left a roundabout early
        else: out.append(cur); cur = n; first = True; continue
        first = False
    if cur: out.append(cur)
    return out
stops = {}   # osm id -> stop dict
def place_stop(sid, allowed=None):
    e = q_stop[sid]; p = Point(X(e['lon']), Z(e['lat'])); best = None
    for i in (allowed.keys() if allowed else et.query(p.buffer(32))):
        ed = edges[i]; w = ed['w']
        if w['c'] in (0,) or ed['L'] < 12: continue
        l = eg[i]; s = l.project(p); x, z, tx, tz = at(l, s); lx, lz = left(tx, tz); side = (p.x - x) * lx + (p.y - z) * lz
        for d in ((allowed[i],) if allowed else ((1, -1) if w['lb'] else (1,))):
            sd = side * d; dist = l.distance(p); score = abs(dist - w['w'] / 2 - 1.5) + (0 if sd > 0 else 25) + (6 if w['c'] == 6 else 0) + (4 if ed['L'] < 30 else 0) + (22 if allowed and ed['L'] - max(ed['ma'], ed['sa']) - max(ed['mb'], ed['sb']) < 26 else 0)   # a route stop wants a straight piece
            if best is None or score < best[0]: best = (score, i, d, s)
    if not best or best[0] > 45: return None
    _, i, d, s = best; ed = edges[i]; L = ed['L']; l = eg[i]; room = min(16, max(9, (L - ed['ma'] - ed['mb']) * .3)) if allowed else 9
    lo = ed['ma'] + room if d == 1 else max(ed['ma'], ed['sa']) + room; hi = L - (max(ed['mb'], ed['sb']) + room if d == 1 else ed['mb'] + room)
    if hi > lo: s = min(max(s, lo), hi)
    else: s = L / 2
    for c in cross:  # never on a crossing
        if c[3] == i and abs(c[4] - s) < 11:
            t = c[4] - 12 * d if lo < c[4] - 12 * d < hi else c[4] + 12 * d
            s = min(max(t, 2), L - 2)
    x, z, tx, tz = at(l, s, 3); tx *= d; tz *= d; lx, lz = left(tx, tz); off = laneoff(ed, 0) if d == 1 or ed['w']['lb'] else 0; k = ed['w']['w'] / 2 + 2.1
    t = e['tags']; nm = t.get('name', 'Bus stop').replace('Opposite', 'Opp').replace('Before ', 'Bef ').replace('After ', 'Aft ')
    return dict(osm=sid, code=t.get('ref') or t.get('asset_ref') or '', name=nm, full=t.get('name', ''), x=x + lx * k, z=z + lz * k, y=yat(ed, s), h=math.atan2(tx, tz), bx=x + lx * off, bz=z + lz * off, sv=sorted(svc_at[sid], key=lambda a: (len(a), a)), road=ed['w']['name'], e=i, s=s, d=d)
routes = []
for svc, rid, a, b, title, col, blurb in PICK:
    r = next(r for r in rel if r['id'] == rid); pl = [m['ref'] for m in r['members'] if m['type'] == 'node' and m['ref'] in q_stop and 'platform' in m.get('role', '')]
    if not pl: pl = [m['ref'] for m in r['members'] if m['type'] == 'node' and m['ref'] in q_stop]
    nm = [q_stop[i]['tags'].get('name', '') for i in pl]; ia = next((i for i, n in enumerate(nm) if n.startswith(a)), None); ib = next((i for i, n in enumerate(nm) if n.startswith(b) and (ia is None or i > ia)), None)
    chs = chain(r)
    if ia is None or ib is None: print('!!', svc, 'stop names', a, ia, b, ib, nm); continue
    want = pl[ia:ib + 1]; pa = Point(X(q_stop[want[0]]['lon']), Z(q_stop[want[0]]['lat'])); pb = Point(X(q_stop[want[-1]]['lon']), Z(q_stop[want[-1]]['lat']))
    ch = [LineString([P[n] for n in c]) for c in chs]; ok = [i for i in range(len(ch)) if ch[i].distance(pa) < 40 and ch[i].distance(pb) < 40]
    if not ok: print('!!', svc, 'no single chain', [(round(c.distance(pa)), round(c.distance(pb)), round(c.length)) for c in ch]); 
    c = chs[ok[0]] if ok else sum(chs, [])
    seq = []
    for u, v in zip(c, c[1:]):
        k = seg.get((u, v))
        if k is None: 
            if (v, u) in seg: k = (seg[(v, u)][0], -seg[(v, u)][1])
            else: print('  gap', svc, u, v); continue
        if not seq or seq[-1] != k: seq.append(k)
    routes.append(dict(svc=svc, title=title, col=col, blurb=blurb, frm=r['tags'].get('from', ''), to=r['tags'].get('to', ''), want=want, seq=seq))
# stops: route ones first, tied to the route's own roads
for r in routes:
    al = {i: d for i, d in r['seq']}; r['st'] = []
    for sid in r['want']:
        s = place_stop(sid, al)
        if s is None: print('  no place for', r['svc'], q_stop[sid]['tags'].get('name')); continue
        if sid in stops and stops[sid]['e'] != s['e']: print('  stop moved', s['name'])
        stops.setdefault(sid, s); r['st'].append(sid)
for sid in q_stop:
    if sid not in stops:
        s = place_stop(sid)
        if s and WORLD.contains(Point(s['x'], s['z'])) and all(math.hypot(s['x'] - o['x'], s['z'] - o['z']) > 24 for o in stops.values()): stops[sid] = s
SL = list(stops.values()); sidx = {s['osm']: i for i, s in enumerate(SL)}
log('stops', len(SL))
def turn_at(e1, d1, e2, d2):
    p = e1['p'] if d1 == 1 else e1['p'][::-1]; o = e2['p'] if d2 == 1 else e2['p'][::-1]; a = np.subtract(p[-1][:2], p[max(-3, -len(p))][:2]); b = np.subtract(o[min(2, len(o) - 1)][:2], o[0][:2])
    return math.degrees(math.atan2(a[0] * b[1] - a[1] * b[0], a @ b))   # z south: positive = turning right
for r in routes:
    sq = r['seq']; i0 = next(i for i, (e, d) in enumerate(sq) if e == SL[sidx[r['st'][0]]]['e']); i1 = max(i for i, (e, d) in enumerate(sq) if e == SL[sidx[r['st'][-1]]]['e']); i0b = max(0, i0 - 3); sq = sq[i0b:i1 + 3]
    # sample the centre line with the wanted lane offset
    S = []; dist = 0; info = []
    for k, (ei, d) in enumerate(sq):
        e = edges[ei]; pts = e['p'] if d == 1 else e['p'][::-1]; l = LineString([p[:2] for p in pts]); n = max(1, int(l.length // 2)); L = l.length
        lanes = e['w']['lf'] if d == 1 else e['w']['lb']; info.append((dist, dist + L, ei, d, lanes))
        for i in range(n + (k == len(sq) - 1)):
            s = L * i / n; x, z, tx, tz = at(l, s, 1.5); S.append([x, z, yat(e, s if d == 1 else L - s), tx, tz, dist + s, k])
        dist += L
    wide = []; right = []   # stretches that must use the right-most lane: 110 m before a right turn
    acc = 0
    for k in range(len(sq) - 1):
        # a turn may be spread over a few short pieces
        a = turn_at(edges[sq[k][0]], sq[k][1], edges[sq[k + 1][0]], sq[k + 1][1]); j = k + 1
        while j < len(sq) - 1 and info[j][1] - info[k][1] < 28: a += turn_at(edges[sq[j][0]], sq[j][1], edges[sq[j + 1][0]], sq[j + 1][1]); j += 1
        if a > 48: right.append((info[k][1] - 120, info[k][1] + 6))
        if a < -42: wide.append(info[k][1])   # sharp left: swing out first, as every bus captain does
    st_s = []
    tot = np.array([[p[0], p[1]] for p in S]); ss = np.array([p[5] for p in S])
    off = np.zeros(len(S)); stopS = [SL[sidx[i]] for i in r['st']]
    sds = []
    for s in stopS:
        kk = [i for i, p in enumerate(S) if sq[p[6]][0] == s['e']]; i = min(kk, key=lambda i: (S[i][0] - s['bx']) ** 2 + (S[i][1] - s['bz']) ** 2); sds.append(S[i][5])
    for i, p in enumerate(S):
        e, d = edges[sq[p[6]][0]], sq[p[6]][1]; nl = info[p[6]][4]; lane = 0
        if any(a < p[5] < b for a, b in right) and not any(-26 < p[5] - s < 26 for s in sds): lane = nl - 1
        off[i] = laneoff(e, lane)
    # lane changes take ~35 m; then round the corners
    def smooth(a, n):
        k = np.hanning(2 * n + 3)[1:-1]; k /= k.sum(); return np.convolve(np.pad(a, n, mode='edge'), k, mode='valid')
    off = smooth(off, 9); tx = np.array([p[3] for p in S]); tz = np.array([p[4] for p in S])
    for c in wide: off -= 1.9 * np.exp(-((ss - c) / 13) ** 2) * (1 if all(abs(c - v) > 24 for v in sds) else .5)
    px = tot[:, 0] + tz * off; pz = tot[:, 1] - tx * off; bx_, bz_ = smooth(px, 8), smooth(pz, 8); px, pz = smooth(px, 4), smooth(pz, 4)
    hd = np.unwrap(np.arctan2(np.gradient(px), np.gradient(pz))); turn = np.abs(np.convolve(np.pad(np.abs(np.gradient(hd)), 7, mode='edge'), np.ones(15), mode='valid')); mixw = smooth(np.clip((turn - .5) / .5, 0, 1), 5)
    for v in sds: mixw *= np.clip((np.abs(ss - v) - 9) / 14, 0, 1)
    px, pz = px + (bx_ - px) * mixw, pz + (bz_ - pz) * mixw; py = smooth(np.array([p[2] for p in S]), 3)
    # keep the bus straight in the box at each stop
    keep = [0]
    for i in range(1, len(px)):
        if math.hypot(px[i] - px[keep[-1]], pz[i] - pz[keep[-1]]) > 1.6: keep.append(i)
    pth = [(px[i], py[i], pz[i]) for i in keep]; cum = [0]
    for a, b in zip(pth, pth[1:]): cum.append(cum[-1] + math.hypot(b[0] - a[0], b[2] - a[2]))
    ssS = []
    for s in stopS: i = min((i for i in range(len(pth)) if not ssS or cum[i] > ssS[-1] + 20), key=lambda i: (pth[i][0] - s['bx']) ** 2 + (pth[i][2] - s['bz']) ** 2); ssS.append(cum[i])
    r.update(path=pth, sS=ssS, L=cum[-1], sq=sq)
    log('route', r['svc'], r['title'], 'len', round(cum[-1]), 'stops', [(s['name'], round(v)) for s, v in zip(stopS, ssS)])

# the ground a bus sweeps on its route is road: nothing stands there, no kerb, no median
sw = []
WB, FO, RO, BW = 6.1, 2.75, 3.3, 2.55   # the longest bus
for r in routes:   # drive a bus along the line the way the robot captain does, and keep every place its body covers
    P3 = np.array([(p[0], p[2], p[1]) for p in r['path']]); cu = np.concatenate([[0], np.cumsum(np.hypot(np.diff(P3[:, 0]), np.diff(P3[:, 1])))]); at_ = lambda s_: (np.interp(s_, cu, P3[:, 0]), np.interp(s_, cu, P3[:, 1]))
    x, z = at_(WB / 2 + 1); x1, z1 = at_(WB / 2 + 3); h = math.atan2(x1 - x, z1 - z); al = WB / 2 + 1; st_ = 0.; t_ = 0; lastd = -9; worst = 0
    while al < cu[-1] - 14 and t_ < 40000:
        t_ += 1; v = 4.2; dt = .05; tx, tz = at_(al + 6.5 + v * .55); rx, rz = x - math.sin(h) * WB / 2, z - math.cos(h) * WB / 2; dx, dz = tx - rx, tz - rz; lx = math.cos(h) * dx - math.sin(h) * dz; lz = math.sin(h) * dx + math.cos(h) * dz
        w_ = max(-.74, min(.74, math.atan2(2 * WB * lx, lx * lx + lz * lz))); st_ += max(-.95 * dt, min(.95 * dt, w_ - st_)); h2 = h + v * math.tan(st_) / WB * dt; hm = (h + h2) / 2; rx += math.sin(hm) * v * dt; rz += math.cos(hm) * v * dt; h = h2; x, z = rx + math.sin(h) * WB / 2, rz + math.cos(h) * WB / 2
        i0 = max(0, np.searchsorted(cu, al - 3)); i1 = min(len(cu), np.searchsorted(cu, al + 9) + 1); dd_ = np.hypot(P3[i0:i1, 0] - x, P3[i0:i1, 1] - z); k_ = i0 + int(dd_.argmin()); worst = max(worst, dd_.min()); al = max(al + v * dt * .3, cu[k_] if cu[k_] > al else al)
        if al - lastd > 1.2:
            lastd = al
            if np.interp(al, cu, P3[:, 2]) > .3: continue
            ux, uz = math.sin(h), math.cos(h); m = .32; sw.append(shapely.Polygon([(x + ux * f + uz * w, z + uz * f - ux * w) for f, w in ((WB / 2 + FO + m, BW / 2 + m), (WB / 2 + FO + m, -BW / 2 - m), (-WB / 2 - RO, -BW / 2 - m), (-WB / 2 - RO, BW / 2 + m))]))
    log('drove', r['svc'], round(al), 'of', round(cu[-1]), 'most off the line', round(worst, 1))
CORR = unary_union(sw).buffer(1.2).buffer(-1.2).simplify(.12); extra = CORR.difference(U); log('swept ground', round(extra.area), 'm2 that was not road')
isl = []
for r in routes:
    for i in r['st']:
        s = SL[sidx[i]]; tx, tz = math.sin(s['h']), math.cos(s['h']); lx, lz = left(tx, tz); a = shapely.Polygon([(s['x'] + tx * f + lx * w, s['z'] + tz * f + lz * w) for f, w in ((7, -2.0), (7, 2.1), (-9, 2.1), (-9, -2.0))]); on = a.intersection(U).area / a.area
        if on < .12: continue
        near = [eg[k].buffer(1.5, cap_style=2) for k in et.query(a) if k != s['e'] and edges[k]['w']['c'] != 0]; a = largest(a.difference(unary_union(near + [CORR.buffer(.3), eg[s['e']].buffer(edges[s['e']]['w']['w'] / 2)])))
        log('stop on the road', r['svc'], s['name'], round(on, 2), 'island', round(a.area) if a is not None else 0)
        if a is not None and a.area > 12: isl.append(a)
ISL = unary_union(isl); U = U.difference(ISL); Umain = Umain.difference(ISL); W = unary_union([W, ISL])
U = unary_union([U, CORR]).simplify(.04); Umain = unary_union([Umain, CORR]); M, W, PLZ, GRS = (g.difference(CORR) for g in (M, W, PLZ, GRS)); CORRT = cut(CORR.buffer(.25)); UT = cut(U); gone = collections.Counter()
def swept(x, z, d=0.):
    p = Point(x, z); return any(CORRT.geometries[i].distance(p) <= d for i in CORRT.query(p.buffer(d + .01)))
# ---------------------------------------------------------------- pavement rings and crossing links
base = unary_union([Umain, M]).buffer(.15).buffer(-.15); blk = unary_union([b[0].buffer(.35) for b in bld if b[3] < 2.4 and b[1] != 'roof']); BT = cut(blk)
dry = WATER.difference(decks.buffer(1.5)); DT = cut(dry)
def trimmed(l, extra=None):
    k = BT.query(l); sub = [BT.geometries[i] for i in k] + [DT.geometries[i] for i in DT.query(l)] + (extra or [])
    return l.difference(unary_union(sub)) if sub else l
def loops(dist, minlen, tol=.25):
    out = []
    for l in lines(base.buffer(dist, quad_segs=3).boundary):
        c = list(l.simplify(tol).coords)
        for i in range(0, len(c) - 1, 60):  # small bites keep the difference cheap
            out += lines(trimmed(LineString(c[i:i + 61])))
    m = linemerge(out); return [l for l in lines(m) if l.length > minlen]
mot = Umot.buffer(5); rings = [l for l in loops(1.75, 24) if not l.representative_point().within(mot) or l.length > 400]
rings = [l for l in lines(linemerge([a for l in rings for a in lines(l.intersection(WORLD.buffer(-6)))])) if l.length > 24]
rt = STRtree(rings); links = []; lt = []
log('rings', len(rings), 'km', round(sum(l.length for l in rings) / 1000))
jpos = STRtree([Point(j['x'], j['z']) for j in juncs])
for x, z, k, ei, s in cross:
    e = edges[ei]; px, pz, tx, tz = at(eg[ei], s, 2); nx, nz = left(tx, tz); got = []
    for sg in (1, -1):
        l = LineString([(x, z), (x + nx * 48 * sg, z + nz * 48 * sg)]); hit = [(Point(x, z).distance(g), g) for i in rt.query(l, predicate='intersects') for g in [l.intersection(rings[i])] if not g.is_empty]
        if not hit: break
        g = min(hit, key=lambda h: h[0])[1]; g = g if g.geom_type == 'Point' else shapely.ops.nearest_points(Point(x, z), g)[1]; got.append((g.x, g.y))
    if len(got) < 2: continue
    (ax, az), (bx, bz) = got; d = math.hypot(ax - bx, az - bz)
    if d > 60 or d < 5 or any(math.hypot((ax + bx) / 2 - a, (az + bz) / 2 - b) < 5 for a, b in lt): continue
    lt.append(((ax + bx) / 2, (az + bz) / 2)); nd = -1
    if k == 0:
        cand = [n for n in (e['a'], e['b']) if nodes[n]['j'] >= 0]
        if not cand:
            j = jpos.nearest(Point(x, z)); jj = juncs[j]
            if math.hypot(jj['x'] - x, jj['z'] - z) < jj['r'] + 45: cand = [jj['n'][0]]
        if cand: nd = min(cand, key=lambda n: (nodes[n]['x'] - x) ** 2 + (nodes[n]['z'] - z) ** 2)
        else: k = 1
    links.append((ax, az, bx, bz, k, nd, math.atan2(tx, tz)))
log('links', len(links), collections.Counter(l[4] for l in links))

# ---------------------------------------------------------------- chunk store
chunks = {}
def ck(x, z): return (int((x - MINX) // CH), int((z - MINZ) // CH))
def chunk(x, z):
    k = ck(x, z)
    if k not in chunks: chunks[k] = dict(k=list(k), tr=collections.defaultdict(list), pr=collections.defaultdict(list), ln=[], st=[], dk=[], b=[], hd=[])
    return chunks[k]
inside = lambda x, z: MINX < x < MAXX and MINZ < z < MAXZ
cm = lambda v: int(round(v * 100))
def enc(c):
    o = []; px = pz = 0
    for x, z in c: a, b = cm(x), cm(z); o += [a - px, b - pz]; px, pz = a, b
    return o
def prop(kind, x, z, h, **k):
    if kind not in ('erp', 'bridge_span', 'bridge_stairs', 'linkway') and k.get('y', 0) < 1 and swept(x, z, 1.0 if kind == 'barrier' else .6):
        if kind.startswith('signal') or kind.startswith('lamp') or kind in ('dir_sign', 'stop_pole'):   # shift it out of the way instead
            for d in (1, 1.8, 2.6, 3.4):
                for a in range(8):
                    x2, z2 = x + d * math.sin(a * math.pi / 4), z + d * math.cos(a * math.pi / 4)
                    if not swept(x2, z2, .6) and not inroad(Point(x2, z2), .3): chunk(x2, z2)['pr'][kind].append([cm(x2), cm(z2), round(h, 3), k] if k else [cm(x2), cm(z2), round(h, 3)]); gone['moved'] += 1; return
        gone[kind] += 1; return
    if inside(x, z): chunk(x, z)['pr'][kind].append([cm(x), cm(z), round(h, 3), k] if k else [cm(x), cm(z), round(h, 3)])

# ---------------------------------------------------------------- road markings
def offs(e, s0, s1, d):  # polyline at distance d to the LEFT (a->b sense) of the centre line
    l = eg[e['id']]; n = max(1, int((s1 - s0) // 12)); o = []
    cuts = sorted({s0, s1} | {l.project(Point(p[:2])) for p in e['p'] if s0 < l.project(Point(p[:2])) < s1} | ({s0 + (s1 - s0) * i / n for i in range(n)} if max(p[2] for p in e['p']) > .1 else set()))
    for s in cuts: x, z, tx, tz = at(l, s, .8); lx, lz = left(tx, tz); o.append((x + lx * d, z + lz * d, yat(e, s)))
    return o
def addline(pts, kind):
    if len(pts) < 2: return
    m = pts[len(pts) // 2]
    if not inside(m[0], m[1]): return
    c = []; px = pz = py = 0
    for x, z, y in pts: a, b, h = cm(x), cm(z), cm(y); c += [a - px, b - pz, h - py]; px, pz, py = a, b, h
    chunk(m[0], m[1])['ln'].append([kind] + c)
def edgeline(e, s0, s1, sd, kind):   # along the kerb, but not across the mouth of a side road
    hw = e['w']['w'] / 2; n = max(1, int((s1 - s0) / 2.5)); ss_ = [s0 + (s1 - s0) * i / n for i in range(n + 1)]; ok = []
    for s_ in ss_: x, z, tx, tz = at(eg[e['id']], s_, .8); lx, lz = left(tx, tz); ok.append(yat(e, s_) > .3 or not inroad(Point(x + lx * sd * (hw + .55), z + lz * sd * (hw + .55))))
    i = 0
    while i < n:
        if not (ok[i] and ok[i + 1]): i += 1; continue
        j = i
        while j < n and ok[j + 1]: j += 1
        if ss_[j] - ss_[i] > 2: addline(offs(e, ss_[i], ss_[j], sd * (hw - .28)), kind)
        i = j + 1
def stamp(kind, x, z, h, w, l, y=0, **k):
    if inside(x, z): chunk(x, z)['st'].append([kind, cm(x), cm(z), round(h, 3), cm(w), cm(l), cm(y)] + ([k] if k else []))
EROAD = [LineString([q[:2] for q in e['p']]).buffer(max(.1, e['w']['w'] / 2 - .5), cap_style='flat') for e in edges]; ETREE = STRtree(EROAD); EI = {id(e): i for i, e in enumerate(edges)}
def laneline(e, s0, s1, d, kind):   # lane paint ends where the road runs into a wider one: no dashes across somebody else's lanes
    me = EI[id(e)]; n = max(1, int((s1 - s0) / 2)); ss_ = [s0 + (s1 - s0) * i / n for i in range(n + 1)]; ok = []
    for s_ in ss_:
        x, z, tx, tz = at(eg[e['id']], s_, .8); lx, lz = left(tx, tz); y = yat(e, s_); free = True
        for o in ETREE.query(Point(x + lx * d, z + lz * d), predicate='intersects'):
            f = edges[o]
            if o == me or (f['w']['w'], -o) < (e['w']['w'], -me): continue
            fs = eg[f['id']].project(Point(x, z)); _, _, fx, fz = at(eg[f['id']], fs)
            if abs(yat(f, fs) - y) < 1.5 and abs(tx * fz - tz * fx) > .04: free = False; break
        ok.append(free)
    i = 0
    while i < n:
        if not (ok[i] and ok[i + 1]): i += 1; continue
        j = i
        while j < n and ok[j + 1]: j += 1
        if ss_[j] - ss_[i] > 3: addline(offs(e, ss_[i], ss_[j], d), kind)
        i = j + 1
# line kinds: 0 lane dashes, 1 solid white, 2 double yellow, 3 single yellow, 4 bus lane yellow, 5 bus lane red, 6 centre dashes
for e in edges:
    w = e['w']; L = e['L']; a, b = e['ma'], L - e['mb']; two = w['lb'] > 0; j2 = nodes[e['a']]['j'] >= 0 and nodes[e['a']]['j'] == nodes[e['b']]['j']
    lw = lanew(e); hw = w['w'] / 2
    if b - a > 3 and not j2:
        be = max(a, L - e['sb']) if e['sb'] >= 0 else b; ab = min(b, e['sa']) if e['sa'] >= 0 else a
        parts = [(s, min(s + 90, be)) for s in np.arange(ab, be, 90)]
        for s0, s1 in parts:
            if s1 - s0 < 1: continue
            for i in range(1, w['lf'] + w['lb']):
                d = hw - .35 - lw * i
                near_end = e['sb'] >= 0 and be - s1 < 1
                if i == 1 and w['bus'] and w['lf'] > 1: continue   # the yellow line of the bus lane stands here
                laneline(e, s0, s1, d, (1 if two and i == w['lf'] and w['c'] < 5 else 6) if two and i == w['lf'] else 0)
        for s0 in np.arange(a, b, 90):
            s1 = min(s0 + 90, b)
            if s1 - s0 < 2: continue
            k = 3 if w['c'] == 5 else 2
            if w['c'] < 6 and w['c'] > 0:
                edgeline(e, s0, s1, 1, 5 if w['bus'] else k)
                edgeline(e, s0, s1, -1, k if two else (1 if w['c'] < 4 else 3))
            elif w['c'] == 0: addline(offs(e, s0, s1, hw - .3), 1); addline(offs(e, s0, s1, -hw + .3), 1)
            if w['bus'] and w['lf'] > 1: laneline(e, s0, s1, hw - .35 - lw + .16, 4)
        if w['bus'] and w['lf'] > 1:
            for s in np.arange(a + 14, b - 14, 120): x, z, tx, tz = at(eg[e['id']], s); lx, lz = left(tx, tz); o = laneoff(e, 0); stamp('buslane', x + lx * o, z + lz * o, math.atan2(tx, tz), 2.4, 7.5, yat(e, s))
    for end, sgn in (('b', 1), ('a', -1)):
        if e['s' + end] >= 0:
            s = L - e['sb'] if end == 'b' else e['sa']; x, z, tx, tz = at(eg[e['id']], s); lx, lz = left(tx, tz)
            nl = w['lf'] if end == 'b' else w['lb']; side = 1 if end == 'b' else -1; c0 = hw - .35; c1 = c0 - lw * nl; o = (c0 + c1) / 2 * side
            stamp('stop', x + lx * o, z + lz * o, math.atan2(tx, tz), lw * nl, .35, yat(e, s))
            tl = (w['t'].get('turn:lanes') if not two else w['t'].get('turn:lanes:forward' if end == 'b' else 'turn:lanes:backward')) or ''
            tl = tl.split('|') if tl else []
            room = (s if end == 'b' else L - s)
            for back in (13, 42):
                if room < back + 6 or nl < 1: continue
                for i in range(nl):
                    t = tl[i] if i < len(tl) and len(tl) == nl else ('through' if nl > 1 else '')
                    k = {'left': 'aL', 'right': 'aR', 'through': 'aS', 'left;through': 'aLS', 'through;left': 'aLS', 'through;right': 'aRS', 'right;through': 'aRS', 'left;right': 'aLR', 'slight_left': 'aL', 'slight_right': 'aR'}.get(t.replace('merge_to_left', '').replace('merge_to_right', '').strip(';'))
                    if not k: continue
                    o = (hw - .35 - lw * (i + .5)) * side; ss = s - back * sgn; x, z, tx, tz = at(eg[e['id']], ss); lx, lz = left(tx, tz); stamp(k, x + lx * o, z + lz * o, math.atan2(tx * sgn, tz * sgn), 1.6, 4.6, yat(e, ss))
        else:  # give way: small road meets a bigger one without lights
            n = nodes[e[end]]
            if len(n['e']) >= 3 and n['j'] < 0 and (end == 'b' or two) and w['c'] == 5 and any(edges[o]['w']['c'] < 5 for o in n['e']) and L > 18:
                s = L - e['mb'] - .6 if end == 'b' else e['ma'] + .6; x, z, tx, tz = at(eg[e['id']], s); lx, lz = left(tx, tz); nl = w['lf'] if end == 'b' else w['lb']; side = 1 if end == 'b' else -1; o = (hw - .35 - lw * nl / 2) * side
                stamp('give', x + lx * o, z + lz * o, math.atan2(tx, tz), lw * nl, .5, yat(e, s))
for x, z, k, ei, s in cross:
    e = edges[ei]
    if k == 2 or min(s, e['L'] - s) < .6 and len(nodes[e['a'] if s < 1 else e['b']]['e']) > 2: continue
    px, pz, tx, tz = at(eg[ei], s); stamp('zebra' if k == 1 else 'cross', px, pz, math.atan2(tx, tz), e['w']['w'], 3.2, yat(e, s))
for s in SL:
    stamp('busbox', s['bx'], s['bz'], s['h'], 2.95, 15, s['y'])
for j in juncs:  # yellow boxes on big cross roads
    if j['ped'] or len(j['n']) < 2 or j['r'] < 5: continue
    ins = [eg[e].buffer(edges[e]['w']['w'] / 2, cap_style='flat') for e in {e for n in j['n'] for e in nodes[n]['e']} if edges[e]['a'] in j['n'] and edges[e]['b'] in j['n']]
    if len(ins) < 2: continue
    p = unary_union(ins).convex_hull.buffer(-1.2)
    if 60 < p.area < 900 and inside(j['x'], j['z']): chunk(j['x'], j['z'])['st'].append(['box', enc(list(p.simplify(.4).exterior.coords)[:-1])])

# ---------------------------------------------------------------- planting
stop_t = STRtree([Point(s['x'], s['z']) for s in SL]); cr_t = STRtree([Point(c[0], c[1]) for c in cross]); link_t = STRtree([Point(a, b) for l in links for a, b in ((l[0], l[1]), (l[2], l[3]))]); jn_t = STRtree([Point(n['x'], n['z']) for n in nodes if len(n['e']) >= 3])
dd = lambda t, p: t.geometries[t.nearest(p)].distance(p)
KIND = ['rain', 'angsana', 'tembusu', 'palm', 'royalpalm', 'traveller', 'frangipani', 'flame', 'banana', 'shrub', 'bougainvillea', 'hedge']; CROWN = dict(rain=12.5, angsana=7.5, tembusu=6.5, palm=3, royalpalm=3, traveller=3, frangipani=3, flame=6, banana=2)
placed = collections.defaultdict(list)
def clear_of(x, z, d):
    i, j = int(x // 8), int(z // 8); n = int(d // 8) + 1
    return all((a - x) ** 2 + (b - z) ** 2 > d * d for u in range(i - n, i + n + 1) for v in range(j - n, j + n + 1) for a, b in placed.get((u, v), ()))
def tree(kind, x, z, sc):
    if swept(x, z, .9): gone['tree'] += 1; return
    if not inside(x, z): return
    placed[(int(x // 8), int(z // 8))].append((x, z)); chunk(x, z)['tr'][kind] += [cm(x), cm(z), int(sc * 100), int(R.random() * 628)]
CBD = lambda x, z: -620 < x < 260 and 560 < z < 2100; BAY = lambda x, z: x > 250 and z > 60; SMALL = lambda x, z: (-1100 < x < -420 and 850 < z < 1750) or (-250 < x < 700 and -1950 < z < -1150)
cnt = collections.Counter()
for l in lines(base.buffer(2.7, quad_segs=2).boundary):
    s = R.random() * 10
    while s < l.length:
        p = l.interpolate(s); x, z = p.x, p.y; s += 5
        if not inside(x, z): continue
        i = et.nearest(p); c = edges[i]['w']['c']; nm = edges[i]['w']['name']; small = SMALL(x, z) and c >= 5
        if max(a[2] for a in edges[i]['p']) > .5: continue
        if small and R.random() < .75: s += 12; continue
        db = bdist(p)
        if db < 2.0 or inroad(p, 1.6) or inwater(p) or dd(stop_t, p) < 13 or dd(cr_t, p) < 9 or dd(link_t, p) < 4.5 or dd(jn_t, p) < 13: continue
        r = R.random()
        if 'Orchard Road' in nm or 'Scotts' in nm or 'Tanglin' in nm or 'Paterson' in nm or 'Penang Road' in nm: k = 'angsana' if r < .55 else 'rain'
        elif BAY(x, z): k = 'royalpalm' if r < .42 else 'palm' if r < .6 else 'rain' if r < .85 else 'tembusu'
        elif CBD(x, z): k = 'tembusu' if r < .35 else 'palm' if r < .6 else 'angsana'
        elif small: k = 'frangipani' if r < .5 else 'palm'
        else: k = 'rain' if r < .52 else 'angsana' if r < .8 else 'tembusu' if r < .9 else 'flame'
        room = db + 3.5
        if k == 'rain' and room < 8: k = 'angsana'
        if CROWN[k] * .62 > room: k = 'palm' if R.random() < .5 else 'frangipani'
        sc = min(R.uniform(.85, 1.12), max(.6, room / CROWN[k])) if k not in ('palm', 'royalpalm', 'frangipani') else R.uniform(.85, 1.15); gap = {'rain': 17, 'angsana': 12.5, 'tembusu': 11, 'flame': 12}.get(k, 9) * (1.05 if c < 5 else 2.3)
        if not clear_of(x, z, gap * .85): continue
        tree(k, x, z, sc); cnt['verge'] += 1; s += gap - 5
for e in edges:  # medians: palms, shrubs, hedge
    w = e['w']
    if w['lb'] or w['c'] > 4 or e['L'] < 25 or max(p[2] for p in e['p']) > .3: continue
    a, b = max(e['ma'], e['sa']) + 4, e['L'] - max(e['mb'], e['sb']) - 4; run = []
    for s in np.arange(a, b, 4.0):
        x, z, tx, tz = at(eg[e['id']], s); lx, lz = left(tx, tz); o = w['w'] / 2; p = Point(x - lx * (o + .95), z - lz * (o + .95)); ok = False
        if not inroad(p, .55) and inside(p.x, p.y):
            far = LineString([(x - lx * (o + .4), z - lz * (o + .4)), (x - lx * (o + 14), z - lz * (o + 14))]); un = [UT.geometries[i] for i in UT.query(far, predicate='intersects')]
            if un:
                g = min(Point(x - lx * o, z - lz * o).distance(far.intersection(u)) for u in un if not far.intersection(u).is_empty); ok = 1.3 < g
                if ok and dd(cr_t, p) > 7:
                    mid = Point(x - lx * (o + g / 2), z - lz * (o + g / 2))
                    if g > 2.6 and clear_of(mid.x, mid.y, 11) and s % 12 < 4:
                        k = ('royalpalm' if BAY(x, z) else 'palm' if g < 4.5 else 'rain' if g > 7 else R.choice(['angsana', 'royalpalm', 'frangipani', 'flame'])); tree(k, mid.x, mid.y, R.uniform(.8, 1.05)); cnt['median'] += 1
                    elif g > 1.8 and clear_of(mid.x, mid.y, 3) and R.random() < .5: tree(R.choice(['shrub', 'shrub', 'bougainvillea']), mid.x, mid.y, R.uniform(.7, 1.1)); cnt['mshrub'] += 1
                    if swept(mid.x, mid.y, .9):
                        if len(run) > 1: chunk(*run[0])['hd'].append(enc(run))
                        run = []; continue
                    if g < 5: run.append((mid.x, mid.y))
                    continue
        if len(run) > 1: chunk(*run[0])['hd'].append(enc(run))
        run = []
    if len(run) > 1: chunk(*run[0])['hd'].append(enc(run))
for e in q:  # mapped trees
    if e['type'] == 'node' and e.get('tags', {}).get('natural') == 'tree':
        p = Point(X(e['lon']), Z(e['lat']))
        if inside(p.x, p.y) and not inroad(p, .8) and not inwater(p) and clear_of(p.x, p.y, 6) and bdist(p) > 1.5: tree(R.choice(['rain', 'angsana', 'palm', 'tembusu']) if bdist(p) > 5 else 'palm', p.x, p.y, R.uniform(.7, 1)); cnt['osm'] += 1
step = 13; GT = cut(GRS)
for i in range(int((MAXX - MINX) // step)):  # parks and lawns
    for j in range(int((MAXZ - MINZ) // step)):
        x = MINX + (i + R.random()) * step; z = MINZ + (j + R.random()) * step; p = Point(x, z); park = len(G0T.query(p, predicate='intersects')) > 0
        if R.random() > (.34 if park else .13): continue
        if inroad(p, 3) or inwater(p) or not len(GT.query(p, predicate='intersects')): continue
        db = bdist(p)
        if db < 3 or not clear_of(x, z, 9): continue
        r = R.random(); k = 'rain' if r < .4 and db > 8 else 'angsana' if r < .62 else 'tembusu' if r < .78 else 'palm' if r < .88 else 'flame' if r < .94 else 'traveller' if r < .97 else 'banana'
        if CROWN[k] * .6 > db + 3: k = 'palm'
        tree(k, x, z, R.uniform(.7, 1.1) if k != 'rain' else min(1.1, max(.6, (db + 3) / 12.5))); cnt['park' if park else 'lawn'] += 1
log('trees', cnt, sum(cnt.values()))

# ---------------------------------------------------------------- furniture
c2 = collections.Counter()
def toward(p):  # heading from p to the nearest road centre line
    i = et.nearest(p); c = eg[i].interpolate(eg[i].project(p)); return math.atan2(c.x - p.x, c.y - p.y), i
for l in lines(base.buffer(.8, quad_segs=2).boundary):
    s = R.random() * 16
    while s < l.length:
        p = l.interpolate(s); s += 4
        if not inside(p.x, p.y): continue
        h, i = toward(p); c = edges[i]['w']['c']
        if dd(link_t, p) < 3 or dd(cr_t, p) < 4 or dd(stop_t, p) < 9 or bdist(p) < .5 or inroad(p, .5): continue
        if not clear_of(p.x, p.y, 2.2) or (c >= 5 and int(s) % 2): continue
        prop('lamp', p.x, p.y, h); c2['lamp'] += 1; s += 32 if c < 5 else 44
for ei, e in enumerate(edges):
    w = e['w']
    for end, sgn in (('b', 1), ('a', -1)):
        if e['s' + end] < 0: continue
        nd = e[end]; s = max(0, e['L'] - e['sb'] + 1) if end == 'b' else max(0, e['sa'] - 1); x, z, tx, tz = at(eg[ei], s); tx *= sgn; tz *= sgn; lx, lz = left(tx, tz); h = math.atan2(-tx, -tz); o = w['w'] / 2 + .7; y = yat(e, s)
        nl = w['lf'] if end == 'b' else w['lb']
        if y > .4: continue
        def spot(side, far):   # the first piece of ground beside the road, up to `far` metres out
            for d in np.arange(0, far, .4):
                p = Point(x + lx * side * (o + d), z + lz * side * (o + d))
                if not inroad(p, .35) and bdist(p) > .3: return o + d
        L_, R_ = spot(1, 11 if nl >= 3 else 7), spot(-1, 5) if not w['lb'] else None
        if L_ is None and R_ is None: c2['signal_dropped'] += 1; continue
        if L_ is not None: prop('signal_arm' if nl >= 3 else 'signal', x + lx * L_, z + lz * L_, h, node=nd, sx=round(w['w'] + L_ - o, 1)); c2['signal'] += 1
        if R_ is not None and (nl >= 2 or L_ is None): prop('signal', x - lx * R_, z - lz * R_, h, node=nd); c2['signal'] += 1
for i, l in enumerate(links):
    if l[4] != 0: continue
    h = math.atan2(l[2] - l[0], l[3] - l[1]); n = max(1e-3, math.hypot(l[2] - l[0], l[3] - l[1])); ux, uz = (l[2] - l[0]) / n, (l[3] - l[1]) / n
    prop('signal_ped', l[0] + ux * .9 + uz * 1.9, l[1] + uz * .9 - ux * 1.9, h, link=i); prop('signal_ped', l[2] - ux * .9 - uz * 1.9, l[3] - uz * .9 + ux * 1.9, h + math.pi, link=i); c2['ped'] += 2
for i, s in enumerate(SL):
    tx, tz = math.sin(s['h']), math.cos(s['h']); lx, lz = left(tx, tz); H = math.atan2(-lx, -lz)
    p = Point(s['x'] + lx * .6, s['z'] + lz * .6); room = bdist(p) > 1.9 and not inwater(p)
    if room: prop('shelter', p.x, p.y, H, seed=i)
    else: c2['noshelter'] += 1
    prop('stop_pole', s['x'] + tx * 6.4 - lx * 1.2, s['z'] + tz * 6.4 - lz * 1.2, H, text=f"{s['name']}|{s['code']}|{','.join(s['sv'][:12])}", seed=i); prop('bin', s['x'] - tx * 6.6 + lx * .3, s['z'] - tz * 6.6 + lz * .3, H)
    for k in (-3.2, -1.6, 0, 1.6, 3.2): prop('bollard', s['x'] + tx * k - lx * 1.45, s['z'] + tz * k - lz * 1.45, H)
for l in links:  # guard rails either side of busy crossings
    if l[4] == 2: continue
    for x, z in ((l[0], l[1]), (l[2], l[3])):
        p = Point(x, z); i = rt.nearest(p); r = rings[i]; s = r.project(p)
        for sg in (1, -1):
            for k in range(6):
                t = s + sg * (3.2 + k * 2)
                if not 1 < t < r.length - 1: break
                x2, z2, tx, tz = at(r, t); h, ei = toward(Point(x2, z2)); px, pz = x2 + math.sin(h) * 1.25, z2 + math.cos(h) * 1.25; pp = Point(px, pz)
                if inroad(pp, .12) or dd(stop_t, pp) < 11 or dd(link_t, pp) < 2.6: break
                prop('barrier', px, pz, math.atan2(tx, tz) + math.pi / 2, sx=2); c2['barrier'] += 1
seen = set()
for n in nodes:
    if len(n['e']) < 3 or n['y'] > .4: continue
    for ei in n['e']:
        e = edges[ei]; nm = e['w']['name']; at_a = nodes[e['a']] is n
        if not nm or e['w']['c'] == 6: continue
        s = (e['ma'] + 1.5) if at_a else e['L'] - e['mb'] - 1.5
        if not 0 < s < e['L']: continue
        x, z, tx, tz = at(eg[ei], s); lx, lz = left(tx, tz); o = e['w']['w'] / 2 + .9; key = (nm, int(x // 70), int(z // 70))
        if key in seen: continue
        p = Point(x + lx * o, z + lz * o)
        if inroad(p, .3) or bdist(p) < .4: p = Point(x - lx * o, z - lz * o)
        if inroad(p, .3) or bdist(p) < .4 or not inside(p.x, p.y): continue
        seen.add(key); prop('street_sign', p.x, p.y, math.atan2(tx, tz) + math.pi / 2, text=nm); c2['sign'] += 1
for e in gx:
    if e['type'] == 'node' and e.get('tags', {}).get('highway') == 'toll_gantry':
        p = Point(X(e['lon']), Z(e['lat'])); i = et.nearest(p)
        if eg[i].distance(p) < 9 and inside(p.x, p.y) and edges[i]['w']['c'] < 5:
            s = eg[i].project(p); x, z, tx, tz = at(eg[i], s); prop('erp', x, z, math.atan2(-tx, -tz), sx=round(edges[i]['w']['w'] + 2.4, 1), sy=round(yat(edges[i], s), 2)); c2['erp'] += 1
for e in edges:
    w = e['w']
    if w['c'] in (2, 3) and e['sb'] > 0 and e['L'] > 105 and w['lf'] >= 3 and nodes[e['b']]['j'] >= 0 and max(p[2] for p in e['p']) < .3:
        j = juncs[nodes[e['b']]['j']]; nm = []
        for n in j['n']:
            for o in nodes[n]['e']:
                t = edges[o]['w']['name']
                if t and t not in nm and edges[o]['w']['c'] < 6: nm.append(t)
        x, z, tx, tz = at(eg[e['id']], e['L'] - e['sb'] - 70); lx, lz = left(tx, tz); o = w['w'] / 2 + .9
        if len(nm) > 1: prop('dir_sign', x + lx * o, z + lz * o, math.atan2(-tx, -tz), text='|'.join([w['name']] + [a for a in nm if a != w['name']][:2])); c2['dir'] += 1
for e in q:
    t = e.get('tags', {}); h = t.get('highway')
    if e['type'] != 'way' or h not in ('footway', 'path', 'pedestrian', 'cycleway', 'corridor') or len(e.get('geometry', [])) < 2: continue
    c = xy(e['geometry']); l = LineString(c); lay = str(t.get('layer', '0'))
    if t.get('bridge') == 'yes' and lay not in ('0',) and not lay.startswith('-') and h != 'corridor' and l.intersects(Umain) and not t.get('indoor') and l.length > 10:
        s = l.simplify(.8); cc = list(s.coords)
        if any(b[0].buffer(-1).intersects(l) and b[1] != 'roof' for b in (bld[i] for i in bt.query(l))): continue
        for a, b in zip(cc, cc[1:]):
            d = math.dist(a, b)
            if d > 1.5: prop('bridge_span', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, math.atan2(b[0] - a[0], b[1] - a[1]), sz=round(d, 2), sx=2.6, sy=5.5); c2['bridge'] += 1
        for a, b in ((cc[0], cc[1]), (cc[-1], cc[-2])):
            hx, hz = a[0] - b[0], a[1] - b[1]; n = math.hypot(hx, hz) or 1; p = Point(a)
            ux, uz = hx / n, hz / n; ok = None   # straight on, or down one side of the deck: the first way that ends on the pavement
            for sx_, sz_, dx, dz in ((a[0], a[1], ux, uz), (a[0] - ux * 1.3 + uz * 1.3, a[1] - uz * 1.3 - ux * 1.3, uz, -ux), (a[0] - ux * 1.3 - uz * 1.3, a[1] - uz * 1.3 + ux * 1.3, -uz, ux)):
                foot = Polygon([(sx_ + dx * f + dz * g_, sz_ + dz * f - dx * g_) for f, g_ in ((.2, 1.3), (11.4, 1.3), (11.4, -1.3), (.2, -1.3))])
                if len(UT.query(foot, predicate='dwithin', distance=.4)) or any(bld[i][0].intersects(foot) for i in bt.query(foot)) or len(WT.query(foot, predicate='intersects')): continue
                ok = (sx_, sz_, dx, dz); break
            if ok: prop('bridge_stairs', ok[0], ok[1], math.atan2(ok[2], ok[3]), sy=5.5, sx=2.4); c2['stairs'] += 1
            else: c2['stairs_dropped'] += 1
    elif t.get('covered') == 'yes' and lay == '0' and not t.get('tunnel') and not t.get('indoor') and h != 'corridor':
        for a, b in zip(c, c[1:]):
            d = math.dist(a, b); m = Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); sg = LineString([a, b])
            if d < 2.5 or d > 80 or bdist(m) < .8 or inroad(m, 1.5) or len(UT.query(sg, predicate='intersects')): continue
            prop('linkway', m.x, m.y, math.atan2(b[0] - a[0], b[1] - a[1]), sz=round(d, 2)); c2['linkway'] += 1
places = []; done = []
def free_spot(p, r0=0, r1=26, road=1.2):  # nearest open ground
    for r in np.arange(r0, r1, 1.5):
        n = max(1, int(r * 2)); c = [Point(p.x + r * math.cos(6.283 * i / n), p.y + r * math.sin(6.283 * i / n)) for i in range(n)]
        c = [o for o in c if bdist(o) > 1.6 and not inroad(o, road) and not inwater(o) and inside(o.x, o.y)]
        if c: return min(c, key=lambda o: eg[et.nearest(o)].distance(o))
    return None
import re
for e in q:
    t = e.get('tags', {})
    if t.get('railway') == 'subway_entrance' and e['type'] == 'node':
        p = Point(X(e['lon']), Z(e['lat'])); nm = re.sub(r'\(.*?\)', '', t.get('name', '')).split(' Exit')[0].replace('Station', '').strip()
        if not nm or not inside(p.x, p.y) or any(math.hypot(p.x - a, p.y - b) < 14 for a, b in done): continue
        done.append((p.x, p.y)); s = free_spot(p, 0, 10, 2.6)
        if s is None or bdist(s) < 2.4: places.append(dict(id=f"mrt{e['id']}", kind='mrt', name=nm, x=p.x, z=p.y, h=0)); continue
        h, i = toward(s); prop('mrt', s.x, s.y, h, text=nm); places.append(dict(id=f"mrt{e['id']}", kind='mrt', name=nm, x=s.x, z=s.y, h=h)); c2['mrt'] += 1
HAWK = ['Maxwell Food', 'Amoy Street Food', 'Chinatown Complex Food', 'Lau Pa Sat', 'Tekka Centre', 'Tekka Market', 'Newton Food', 'Golden Mile Food', 'Albert Centre', 'Hong Lim Market', "People's Park Food", 'Zion Riverside', 'Tiong Bahru Market', 'Tiong Bahru Food', 'Berseh', 'Satay by the Bay', 'Makansutra', 'North Bridge Road Market', 'Redhill Food', 'Beo Crescent', 'Havelock Road Cooked', 'Tanjong Pagar Plaza Market', 'Market Street Hawker', 'Pek Kio Market', 'Jalan Kukoh', 'Bukit Merah View Food', 'Everton Food', 'Seah Im Food', 'S11']
hs = []
for want in HAWK:
    for e in q:
        nm = e.get('tags', {}).get('name', '')
        if not nm.startswith(want) or e['type'] == 'relation': continue
        c = [(X(e['lon']), Z(e['lat']))] if e['type'] == 'node' else xy(e.get('geometry', []))
        if not c: continue
        p = Point(np.mean([a[0] for a in c]), np.mean([a[1] for a in c]))
        if not inside(p.x, p.y) or any(math.hypot(p.x - h['x'], p.y - h['z']) < 110 for h in hs): continue
        s = free_spot(p, 0, 70, 2.4)
        if s is None: continue
        h, i = toward(s); hs.append(dict(id=f"hawk{e['id']}", kind='hawker' if want not in ('Kopitiam', 'S11') else 'kopitiam', name=nm, x=s.x, z=s.y, h=h))
for nm, la, lo in (('Maxwell Food Centre', 1.28035, 103.84478), ("People's Park Food Centre", 1.28475, 103.84265)):
    if not any(h['name'].startswith(nm[:7]) for h in hs):
        s = free_spot(Point(X(lo), Z(la)), 0, 90, 2.4)
        if s: hs.append(dict(id='hawk' + nm[:7].strip(), kind='hawker', name=nm, x=s.x, z=s.y, h=toward(s)[0]))
places += hs; log('hawkers', [h['name'] for h in hs])
for h in hs:
    fx, fz = math.sin(h['h']), math.cos(h['h']); sx, sz = left(fx, fz)
    for k in (-1, 0, 1):
        p = Point(h['x'] + sx * 3 * k - fx * .4, h['z'] + sz * 3 * k - fz * .4)
        if bdist(p) > .9 and not inroad(p, 1): prop('stall', p.x, p.y, h['h'], seed=int(h['x']) + k)
    for k, d in ((-1, 3.4), (1, 3.4), (0, 5.8), (-2, 5.6), (2, 5.6)):
        p = Point(h['x'] + sx * 2.3 * k + fx * d, h['z'] + sz * 2.3 * k + fz * d)
        if bdist(p) > .9 and not inroad(p, 1.1): prop('kopi_table', p.x, p.y, R.random() * 6, seed=k + 9)
SEE = {'Marina Bay Sands': 'mbs', 'Merlion': 'merlion', 'Sultan Mosque': 'sultan', 'Masjid Sultan': 'sultan', 'Buddha Tooth Relic Temple and Museum': 'relic', 'Sri Mariamman Temple': 'mariamman', 'Raffles Hotel': 'raffles', 'National Museum of Singapore': 'museum', 'National Gallery Singapore': 'gallery', 'The Istana': 'istana', 'ION Orchard': 'ion', 'Fort Canning Park': 'canning', 'Singapore Flyer': 'flyer', 'ArtScience Museum': 'artsci', 'Lau Pa Sat': 'laupasat', 'CHIJMES': 'chijmes', "Saint Andrew's Cathedral": 'andrew', 'Sri Veeramakaliamman Temple': 'veera'}
got = set()
for e in q:
    nm = e.get('tags', {}).get('name', ''); nm2 = e.get('tags', {}).get('name:en', '')
    k = SEE.get(nm) or SEE.get(nm2)
    if not k or k in got: continue
    c = [(X(e['lon']), Z(e['lat']))] if e['type'] == 'node' else xy(e.get('geometry', [])) if e['type'] == 'way' else [a for m in e.get('members', []) if m.get('geometry') for a in xy(m['geometry'])]
    if c: got.add(k); places.append(dict(id=k, kind='landmark', name=nm, x=float(np.mean([a[0] for a in c])), z=float(np.mean([a[1] for a in c])), h=0))
for k, nm, la, lo in (('merlion', 'The Merlion', 1.28683, 103.85448), ('relic', 'Buddha Tooth Relic Temple', 1.28157, 103.84428), ('istana', 'The Istana', 1.29985, 103.84330), ('veera', 'Sri Veeramakaliamman Temple', 1.30765, 103.85225), ('supertree', 'Supertree Grove', 1.28195, 103.86395), ('esplanade', 'The Esplanade', 1.28978, 103.85560), ('policestn', 'Old Hill Street Police Station', 1.29105, 103.84855), ('pinnacle', 'The Pinnacle@Duxton', 1.27655, 103.84130), ('haji', 'Haji Lane', 1.30095, 103.85905), ('clarke', 'Clarke Quay', 1.29065, 103.84640), ('float', 'The Float', 1.28865, 103.85900), ('fullerton', 'The Fullerton Hotel', 1.28620, 103.85310)):
    if k not in got: got.add(k); places.append(dict(id=k, kind='landmark', name=nm, x=X(lo), z=Z(la), h=0))
log('landmark places', got)
# spots for things to find: open ground a walker can reach
spots = []
for l in rings:
    for s in np.arange(R.random() * 60 + 5, l.length, 90):
        p = l.interpolate(s); k = R.choice((2.2, 3.5, 6, 9)); h, i = toward(p); o = Point(p.x - math.sin(h) * k, p.y - math.cos(h) * k)
        if bdist(o) > .7 and not inroad(o, 1) and not inwater(o) and inside(o.x, o.y): spots.append((o.x, o.y, h, 0))
for i in range(6000):
    x, z = R.uniform(MINX, MAXX), R.uniform(MINZ, MAXZ); p = Point(x, z)
    if len(G0T.query(p, predicate='intersects')) and not inroad(p, 3) and not inwater(p) and bdist(p) > 3 and eg[et.nearest(p)].distance(p) < 90: spots.append((x, z, R.random() * 6.28, 1))
log('furniture', c2, 'spots', len(spots))

# ---------------------------------------------------------------- write
city = dict(v=1, bounds=[MINX, MAXX, MINZ, MAXZ], chunk=CH)
city['nodes'] = [[cm(n['x']), cm(n['z']), cm(n['y']), n['j']] for n in nodes]
def enc3(p):
    o = []; q0 = (0, 0, 0)
    for x, z, y in p: a = (cm(x), cm(z), cm(y)); o += [a[i] - q0[i] for i in range(3)]; q0 = a
    return o
names = sorted({e['w']['name'] for e in edges}); ni = {n: i for i, n in enumerate(names)}; city['names'] = names
city['edges'] = [[e['a'], e['b'], e['w']['c'], e['w']['lf'], e['w']['lb'], cm(e['w']['w']), e['w']['sp'], ni[e['w']['name']], int(e['w']['bus']), int(e['w']['br']), cm(e['ma']), cm(e['mb']), cm(e['sa']), cm(e['sb']), enc3(e['p'])] for e in edges]
city['juncs'] = [[cm(j['x']), cm(j['z']), round(j['ax'], 3), int(j['ped']), cm(j['r'])] for j in juncs]
city['stops'] = [[s['code'], s['name'], cm(s['x']), cm(s['z']), cm(s['y']), round(s['h'], 4), cm(s['bx']), cm(s['bz']), s['sv'], s['road'], s['e'], cm(s['s']), s['d']] for s in SL]
city['routes'] = [dict(id=r['svc'], name=r['title'], frm=r['frm'], to=r['to'], blurb=r['blurb'], col=r['col'], stops=[sidx[i] for i in r['st']], path=enc3([(x, z, y) for x, y, z in r['path']]), sq=[[e, d] for e, d in r['sq']], sS=[cm(v) for v in r['sS']]) for r in routes]
city['rings'] = [enc(l.coords) + [] for l in rings]; city['links'] = [[cm(l[0]), cm(l[1]), cm(l[2]), cm(l[3]), l[4], l[5], round(l[6], 3)] for l in links]
city['places'] = [[p['id'], p['kind'], p['name'], cm(p['x']), cm(p['z']), round(p['h'], 3)] for p in places]
city['spots'] = [[cm(a), cm(b), round(c, 2), k] for a, b, c, k in spots]
DIS = '''Orchard 1.3045 103.832|Somerset 1.3005 103.839|Dhoby Ghaut 1.299 103.8455|Tanglin 1.305 103.823|River Valley 1.296 103.834|Newton 1.3125 103.838|Novena 1.3195 103.8435|Little India 1.307 103.851|Farrer Park 1.3125 103.854|Jalan Besar 1.3085 103.857|Lavender 1.3075 103.863|Kallang 1.311 103.868|Kampong Glam 1.302 103.859|Bugis 1.3 103.8555|Bras Basah 1.297 103.851|City Hall 1.2925 103.8515|Marina Centre 1.2925 103.8595|Esplanade 1.2895 103.8555|Marina Bay 1.283 103.8605|Bayfront 1.2805 103.858|Gardens by the Bay 1.2825 103.8645|Raffles Place 1.284 103.8515|Shenton Way 1.277 103.8485|Marina South 1.274 103.861|Tanjong Pagar 1.276 103.844|Chinatown 1.283 103.844|Clarke Quay 1.2895 103.846|Robertson Quay 1.2905 103.8375|Fort Canning 1.294 103.8465|Outram 1.2795 103.837|Tiong Bahru 1.285 103.829|Havelock 1.288 103.834|Bukit Merah 1.28 103.822|Keppel 1.270 103.835|HarbourFront 1.2655 103.821|Golden Mile 1.3035 103.8655|Boat Quay 1.287 103.8495|Rochor 1.3035 103.8525|Mount Faber 1.2715 103.8215|Duxton 1.2785 103.8425|Cairnhill 1.308 103.837'''
city['districts'] = [[' '.join(a.split()[:-2]), cm(X(float(a.split()[-1]))), cm(Z(float(a.split()[-2])))] for a in DIS.split('|')]
# parks and water for the maps, 10 m cells, run lengths
_x = np.arange(MINX + 5, MAXX, 10); _z = np.arange(MINZ + 5, MAXZ, 10); _X, _Z = np.meshgrid(_x, _z); _w = WATER.difference(unary_union([U, W, M]).intersection(decks.buffer(2))); shapely.prepare(G0); shapely.prepare(_w)
cov = np.where(shapely.contains_xy(_w, _X, _Z), 2, np.where(shapely.contains_xy(G0, _X, _Z), 1, 0)).ravel(); cut_ = np.flatnonzero(np.diff(cov)) + 1; st_ = np.concatenate([[0], cut_]); ln_ = np.diff(np.concatenate([st_, [len(cov)]]))
city['cover'] = dict(w=len(_x), h=len(_z), rle=[v for a, b in zip(cov[st_].tolist(), ln_.tolist()) for v in (a, b)])
# polygons per chunk
def clip(g, b): 
    c = shapely.clip_by_rect(g, *b.bounds); c = c if c.is_valid else shapely.make_valid(c); return [p for p in polys(c) if p.area > .3]
def encpoly(p, ox, oz): p = orient(p, 1); return [enc([(x - ox, z - oz) for x, z in r.coords[:-1]]) for r in [p.exterior, *p.interiors] if len(r.coords) > 3]
visible_water = WATER.difference(unary_union([U, W, M]).intersection(decks.buffer(2)))
ub = U.boundary; mb = M.boundary; wb = visible_water.boundary; deckside = unary_union([U, W, M]).intersection(decks.buffer(3)).boundary
M = M.buffer(-.25, join_style=2).buffer(.5, join_style=2).buffer(-.25, join_style=2)   # no spikes on the medians
hard = unary_union([U, visible_water]); under = lambda g: g.simplify(.12).buffer(.07, join_style=2, mitre_limit=2).difference(hard)   # paving and grass reach a hand's width under their neighbours: no light between the tiles
WALK_S = W.simplify(.08); layers = dict(r=U, w=WALK_S, m=M.simplify(.08), p=under(PLZ), g=under(GRS), a=visible_water)
for i in range(int((MAXX - MINX) // CH) + 1):
    for j in range(int((MAXZ - MINZ) // CH) + 1):
        ox, oz = MINX + i * CH, MINZ + j * CH; b = box(ox, oz, ox + CH, oz + CH); c = chunk(ox + 1, oz + 1); c['o'] = [round(ox, 2), round(oz, 2)]
        for k, g in layers.items(): c[k] = [encpoly(p, ox, oz) for p in clip(g, b)]
        inner = b.buffer(-.02)
        def ln(g): return [enc([(x - ox, z - oz) for x, z in l.coords]) for l in lines(linemerge(shapely.clip_by_rect(g, *inner.bounds)) if shapely.clip_by_rect(g, *inner.bounds).geom_type == 'MultiLineString' else shapely.clip_by_rect(g, *inner.bounds))]
        c['kb'] = ln(ub); c['km'] = ln(mb); c['bk'] = ln(wb.difference(decks.buffer(2.6)) if b.intersects(wb) else wb); c['ds'] = ln(deckside.intersection(WATER) if b.intersects(deckside) else deckside)
log('surfaces cut')
for p, cls, h, mh, lv, nm, hn, oid, par in bld:
    c = p.representative_point()
    if not inside(c.x, c.y): continue
    k = chunk(c.x, c.y); ox, oz = k['o']; p = orient(p.simplify(.12), -1)  # counter-clockwise in (x, -z)
    k['b'].append([oid, cls, nm, hn, cm(h), cm(mh), lv, [enc([(x - ox, z - oz) for x, z in r.coords[:-1]]) for r in [p.exterior, *p.interiors] if len(r.coords) > 3], par])
for e in edges:  # raised roads
    p = e['p']
    if max(a[2] for a in p) <= .26: continue
    run = []
    def out(r):
        if len(r) > 1:
            m = r[len(r) // 2]
            if inside(m[0], m[1]): chunk(m[0], m[1])['dk'].append([cm(e['w']['w']), e['w']['c'], enc3(r)])
    for a, b2 in zip(p, p[1:]):
        if max(a[2], b2[2]) > .26:
            run = run or [a]; run.append(b2)
            if len(run) > 7: out(run); run = [b2]
        else: out(run); run = []
    out(run)
    acc = 0
    for a, b2 in zip(p, p[1:]):
        d = math.dist(a[:2], b2[:2]); acc += d
        if acc > 30 and b2[2] > 3.2: 
            pt = Point(b2[:2])
            if not inroad(pt, .8) and inside(*b2[:2]): prop('pillar', b2[0], b2[1], math.atan2(b2[0] - a[0], b2[1] - a[1]), sy=round(b2[2], 2), sx=round(e['w']['w'], 1)); acc = 0
os.makedirs(OUT, exist_ok=True)
def dump(o, f):
    s = json.dumps(o, separators=(',', ':'), ensure_ascii=False, default=lambda v: int(v) if isinstance(v, np.integer) else float(v)).encode(); z = gzip.compress(s, 9, mtime=0); open(OUT + f, 'wb').write(z); log(f, 'raw', round(len(s) / 1e6, 2), 'MB gz', round(len(z) / 1e6, 2), 'MB')
def dump_chunks(cs, f):
    """An index and a row of small gzipped records, nearest to the first bus stop first, so that the game can build the first streets while the rest is on its way: see src/world/load.ts."""
    s = city['stops'][city['routes'][0]['stops'][0]]; cs = sorted(cs, key=lambda c: math.dist((c['o'][0] + 200, c['o'][1] + 200), (s[2] / 100, s[3] / 100)))
    z = [gzip.compress(json.dumps(c, separators=(',', ':'), ensure_ascii=False, default=lambda v: int(v) if isinstance(v, np.integer) else float(v)).encode(), 9, mtime=0) for c in cs]
    index = json.dumps([[f"{c['k'][0]}_{c['k'][1]}", len(b)] for c, b in zip(cs, z)], separators=(',', ':')).encode()
    open(OUT + f, 'wb').write(b'SGC1' + len(index).to_bytes(4, 'little') + index + b''.join(z)); log(f, len(cs), 'chunks gz', round(sum(map(len, z)) / 1e6, 2), 'MB')
dump(city, 'city.bin'); dump_chunks([c for c in chunks.values() if 'o' in c], 'blocks.bin')
for k in 'r w m p g a kb bk ds b ln st dk hd'.split(): print(k, round(len(json.dumps([c.get(k) for c in chunks.values()], default=float)) / 1e6, 2), end=' | ')
print()
print('kept off the bus path:', dict(gone))
