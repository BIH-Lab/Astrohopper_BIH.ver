# 리뉴얼판 천체 목록 → tools/bih/catalog.js. 사용법: python tools/bih/make_catalog.py <OpenNGC NGC.csv>
# 기존 앱(index.html)의 목록을 읽기만 하고, 오류를 고친 목록을 따로 만든다. build.py가 test.html에 넣는다. index.html은 바꾸지 않는다.
#  1) 적위 -1~0도 천체의 음수 부호가 사라진 것   2) 옛 철자의 별 이름 → IAU 승인 이름(옛 이름은 검색용으로 n2에)
#  3) 별자리 철자 Antlia, Camelopardalis와 이름표 위치   4) OpenNGC V등급과 크게 다른 밝기   5) 잘못 붙거나 빠진 영어 이름
import csv, json, math, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
FN = os.path.join(ROOT, 'index.html')
src = open(FN, encoding='utf-8', newline='').read()
dec = json.JSONDecoder()
def var(name):
    m = re.search(r'var ' + name + r'\s*=\s*', src); v, n = dec.raw_decode(src[m.end():]); return v, m.end(), m.end() + n
stars, idx, inames = var('allstars')[0], var('allstars_index')[0], var('allstars_index_name')[0]

def norm(s):   # index.html normalizeName 과 같은 규칙
    s = s.upper(); m = re.match(r'^(.*)(([A-Z]+)[ 0]+)([^0].*)$', s)
    return norm(m[1] + m[3] + m[4]) if m else s
def build_names(st):
    N, I = [], []
    for i, x in enumerate(st):
        if x['t'] == 'Ca': continue   # 원본과 같이 별자리는 이름 검색에서 뺀다
        for n in ([x['name']] if x.get('name') else []) + x.get('n2', []): N.append(norm(n)); I.append(i)
    return {'names': N, 'index': I}
def build_index(st):
    last = {}
    for i, x in enumerate(st): last[x['t']] = i + 1
    return last

if '--selftest' in sys.argv:   # 고치지 않은 목록에서 색인이 원본과 똑같이 다시 만들어지는지
    a = build_names(stars); d = [(i, x, y) for i, (x, y) in enumerate(zip(a['names'], inames['names'])) if x != y]
    print('names', len(a['names']), len(inames['names']), 'diff', d[:10], 'index same', a['index'] == inames['index'], build_index(stars), idx); sys.exit()

N, M = {}, {}
for r in csv.DictReader(open(sys.argv[1], encoding='utf8'), delimiter=';'):
    m = re.match(r'(NGC|IC)0*(\d+)$', r['Name'])
    if r['Type'] in ('Dup', 'NonEx') or not r['RA']: continue
    if m: N[m[1] + m[2]] = r
    if r['M']: M['M%d' % int(r['M'])] = r
def pos(r):
    a, d = r['RA'].split(':'), r['Dec'].split(':'); s = -1 if d[0][0] == '-' else 1
    return round(15 * (int(a[0]) + int(a[1]) / 60 + float(a[2]) / 3600), 4), round(s * (abs(int(d[0])) + int(d[1]) / 60 + float(d[2]) / 3600), 4)

STAR = {'Becrux': 'Mimosa', 'Alnath': 'Elnath', 'Mirphak': 'Mirfak', 'Almaak': 'Almach', 'Tureis': 'Aspidiske', 'Alphekka': 'Alphecca', 'Shedir': 'Schedar',
        'Etamin': 'Eltanin', 'Phad': 'Phecda', 'Gienah': 'Aljanah', 'Graffias': 'Acrab', 'Gienah Ghurab': 'Gienah', 'Zubeneschemali': 'Zubeneschamali', 'Phakt': 'Phact',
        'Mufrid': 'Muphrid', 'Kaus Meridionalis': 'Kaus Media', 'Hatsya': 'Hatysa', 'Nash': 'Alnasl'}
NO_ALIAS = {'Tureis', 'Gienah'}      # 지금은 다른 별(고물자리 로, 까마귀자리 감마)의 이름이라 검색용으로도 남기지 않는다
CON = {'Antila': 'Antlia', 'Camelopardus': 'Camelopardalis'}
LABEL = {'Eridanus': (57, -14), 'Hydra': (160, -17), 'Serpens': (237, 9)}   # 이웃 별자리 안에 찍히던 이름표
MAG = {'NGC253': 7.6, 'NGC4565': 9.6}      # OpenNGC V등급 자체가 이상한 것 (NASA, NGC/IC Project)
KEEP_MAG = {'NGC6822', 'NGC5189'}          # OpenNGC 값이 어두운 쪽으로 틀린 것(5189는 중심별 밝기)
NAMES = {'M1': ['Crab Nebula'], 'M45': ['Pleiades'], 'M101': ['Pinwheel Galaxy'], 'M102': ['NGC5866'], 'NGC4490': ['Cocoon Galaxy'], 'NGC4990': [],
         'NGC253': ['Sculptor Galaxy', 'Silver Coin'], 'IC434': ['Orion B'], 'IC443': ['Jellyfish Nebula', 'Gem A'],
         'NGC6992': ['Eastern Veil', 'Network Nebula'], 'NGC6995': ['Eastern Veil'], 'NGC3132': ['Southern Ring Nebula', 'Eight-Burst Nebula'],
         'NGC2239': ['NGC2244'], 'NGC2520': ['NGC2527'], 'NGC2299': ['NGC2302'], 'NGC7295': ['NGC7296'],   # 더 널리 쓰는 번호로도 검색되게
         'IC1805': ['Heart Nebula'], 'IC1848': ['Soul Nebula'], 'M87': ['Virgo A'], 'IC2944': ['Running Chicken Nebula', 'lam Cen Nebula']}
DROP = {'IC139', 'IC1299'}   # 성단이 아니라 별 하나 / OpenNGC에 다른 식별 번호가 없고 SIMBAD에도 없음
stars = [x for x in stars if x.get('name') not in DROP]
log = {'sign': [], 'pos': [], 'star': [], 'mag': []}
done = any(x.get('name') == 'Mimosa' for x in stars)
for x in stars:
    n = x.get('name')
    if x['t'] == 'S' and n in STAR and not done:
        x['name'] = STAR[n]; log['star'].append((n, STAR[n]))
        if n not in NO_ALIAS: x['n2'] = [n]
    elif x['t'] == 'Ca':
        x['name'] = CON.get(n, n)
        if n in LABEL: x['RA'], x['DE'] = LABEL[n]
    elif x['t'] in ('Oc', 'Ga', 'Ne', 'Gc'):
        r = M.get(n) or N.get(n)
        if r:
            ra, de = pos(r)
            if de < 0 < x['DE'] and abs(de + x['DE']) < .001: x['DE'] = de; log['sign'].append(n)
            elif n == 'NGC6625': x['RA'], x['DE'] = ra, de; log['pos'].append(n)
            if n in MAG: v = MAG[n]
            elif r['V-Mag'] and n not in KEEP_MAG and not (r['B-Mag'] and float(r['V-Mag']) > float(r['B-Mag']) + .3): v = float(r['V-Mag'])
            else: v = x['AM']
            if x['AM'] - v > .6 or v - x['AM'] > 1.5 or n in MAG and v != x['AM']: log['mag'].append((n, x['AM'], v)); x['AM'] = v
        if n in NAMES:
            x.pop('n2', None)
            if NAMES[n]: x['n2'] = NAMES[n]
# 원본에 없던 주요 천체. (이름, 종류, OpenNGC에서의 이름 또는 (적경, 적위, 크기′), 등급, 다른 이름, 세부 종류)
# 등급 -1 = 밝기 정보 없음. 등급 출처: OpenNGC(M73, Cr399, LMC), SIMBAD(NGC6885), 콜드웰 목록(Mel25, NGC4755, NGC6193, NGC4945, IC2602),
#   위키백과(Mel20, Mel111), M40은 두 별 9.64·10.11등급을 합친 값
ADD = [('Mel25', 'Oc', 'C041', .5, ['Hyades']), ('Mel20', 'Oc', (51.08, 49.86, 366), 1.2, ['Alpha Persei Cluster']), ('Mel111', 'Oc', 'Mel111', 1.8, ['Coma Star Cluster']),
       ('Cr399', 'Oc', 'Cl399', 3.6, ['Coathanger', "Brocchi's Cluster"], 'Asterism'), ('M73', 'Oc', 'NGC6994', 8.9, ['NGC6994'], 'Asterism'), ('M40', 'S', 'M040', 9.1, ['Winnecke 4'], 'Double star'),
       ('NGC6885', 'Oc', (303.0042, 26.4783, 15), 8.1, ['NGC6882']), ('NGC4755', 'Oc', 'NGC4755', 4.2, ['Jewel Box']), ('NGC6193', 'Oc', 'NGC6193', 5.2, []), ('IC2602', 'Oc', 'IC2602', 1.9, ['Southern Pleiades']),
       ('NGC4945', 'Ga', 'NGC4945', 9, []), ('LMC', 'Ga', 'ESO056-115', .3, ['Large Magellanic Cloud']),
       ('NGC2024', 'Ne', 'NGC2024', -1, ['Flame Nebula']), ('B33', 'Ne', 'B033', -1, ['Horsehead Nebula'], 'Dark nebula'), ('C99', 'Ne', 'C099', -1, ['Coalsack Nebula'], 'Dark nebula'),
       ('Sh2-155', 'Ne', 'C009', -1, ['Cave Nebula']), ('NGC1909', 'Ne', 'NGC1909', -1, ['Witch Head Nebula', 'IC2118']), ('NGC2174', 'Ne', 'NGC2174', -1, ['Monkey Head Nebula']),
       ('NGC1977', 'Ne', 'NGC1977', -1, ['Running Man Nebula']), ('NGC281', 'Ne', 'NGC0281', -1, ['Pacman Nebula']), ('NGC1435', 'Ne', 'NGC1435', -1, ['Merope Nebula']), ('NGC1432', 'Ne', 'NGC1432', -1, ['Maia Nebula']),
       ('NGC6729', 'Ne', 'NGC6729', -1, [])]
RAW = {r['Name']: r for f in (sys.argv[1], os.path.join(os.path.dirname(sys.argv[1]), 'ngcadd.csv')) for r in csv.DictReader(open(f, encoding='utf8'), delimiter=';')}
for n, t, ref, m, n2, *k in ADD:
    assert not any(x.get('name') == n for x in stars), n
    ra, de, z = ref if isinstance(ref, tuple) else (*pos(RAW[ref]), float(RAW[ref]['MajAx'] or 0))
    x = {'RA': ra, 'DE': de, 'AM': m, 'name': n, 't': t}
    if z: x['s'] = z
    if n2: x['n2'] = n2
    if k: x['k'] = k[0]
    if z >= 30 or n == 'C99': x['na'] = 1      # 너무 넓어 정렬 별로 고를 수 없음
    stars.append(x)
# 화면은 종류마다 밝은 순서로 그리다가 한계 등급에서 멈추므로 순서를 다시 맞춘다
order = list(dict.fromkeys(x['t'] for x in stars))
stars = [x for t in order for x in (sorted((y for y in stars if y['t'] == t), key=lambda y: y['AM']) if t in ('Oc', 'Ga', 'Ne', 'Gc', 'S') else [y for y in stars if y['t'] == t])]
nm = build_names(stars); ix = build_index(stars); ix['U'] = len(stars)
for k in idx: assert k in ix
specs = {'items': len(stars), 'index_size': len(ix), 'index_name_size': len(nm['names'])}
j = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
open(os.path.join(ROOT, 'tools', 'bih', 'catalog.js'), 'w', encoding='utf8', newline='\n').write(
    f'var allstars_index = {j(ix)};\nvar allstars = {j(stars)};\nvar allstars_index_name = {j(nm)};\nvar allstars_db_specs={j(specs)};\n')
print(len(stars), ix, {k: len(v) for k, v in log.items()}); print(log['sign'], log['star']); print(sorted(log['mag'], key=lambda q: q[2])[:45])
