# ASTROHOPPER_BIH 하늘 자료 생성 → tools/bih/sky_data.js  (한 번만 돌리면 됨)
# 사용법: python make_sky_data.py <modern_iau/index.json> <hygdata_v41.csv>
#  - 별자리 선: IAU / Sky & Telescope 연결. Stellarium skycultures/modern_iau (CC BY-SA 4.0)
#  - 별 위치·바이어 문자·색: HYG Database v4.1 (CC BY-SA 4.0)
import json, csv, sys, math, os
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..')
con = json.load(open(sys.argv[1], encoding='utf8'))['constellations']
hyg = [r for r in csv.DictReader(open(sys.argv[2], encoding='utf8')) if r['mag'] and float(r['mag']) < 7 and r['id'] != '0']
pos = {int(r['hip']): (float(r['ra']) * 15, float(r['dec']), float(r['mag'])) for r in hyg if r['hip']}
pos.setdefault(55203, (169.5455, 31.5293, 3.79))   # 큰곰자리 크시: HYG에 HIP 번호가 없음
V, idx, L = [], {}, []
def v(h):
    if h not in idx:
        r, d, m = pos[h]; idx[h] = len(V); V.append([round(r, 3), round(d, 3), round(m, 1)])
    return idx[h]
for c in con:
    seen, out = set(), []
    for l in c['lines']:
        run = []
        for a, b in zip(l, l[1:]):
            e = frozenset((a, b))
            if a == b or e in seen: run = []; continue
            seen.add(e)
            if not run or run[-1] != v(a): run = [v(a)]; out.append(run)
            run.append(v(b))
    L.append(out)
src = open(os.path.join(ROOT, 'index.html'), encoding='utf-8-sig').read()
stars, _ = json.JSONDecoder().raw_decode(src[src.index('var allstars = [') + 15:])
G = dict(zip('Alp Bet Gam Del Eps Zet Eta The Iot Kap Lam Mu Nu Xi Omi Pi Rho Sig Tau Ups Phi Chi Psi Ome'.split(), 'αβγδεζηθικλμνξοπρστυφχψω'))
B, C = {}, {}
for s in stars:
    if s['t'] != 'S' or not s.get('name'): continue
    k = math.cos(math.radians(s['DE']))
    n = [r for r in hyg if abs(float(r['dec']) - s['DE']) < .15 and abs((float(r['ra']) * 15 - s['RA'] + 180) % 360 - 180) * k < .15 and abs(float(r['mag']) - s['AM']) < 1.2]
    if not n: print('no match', s); continue
    r = min(n, key=lambda r: float(r['mag'])); b = r['bayer'].split('-')
    if b[0] in G: B[s['name']] = G[b[0]] + (''.join('¹²³⁴'[int(x) - 1] for x in b[1:2]) if len(b) > 1 else '')
    ci = float(r['ci'] or .6)
    if s['AM'] < 2.6: C[s['name']] = 0 if ci < 0 else 1 if ci < .3 else 2 if ci < .9 else 3 if ci < 1.35 else 4
j = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
open(os.path.join(HERE, 'sky_data.js'), 'w', encoding='utf8', newline='\n').write(
    '// tools/bih/make_sky_data.py 가 만든 파일. 별자리 선: Stellarium modern_iau (CC BY-SA 4.0), 별: HYG Database (CC BY-SA 4.0)\n'
    f'const BIH_LV={j(V)};\nconst BIH_LINES={j(L)};\nconst BIH_BAYER={j(B)};\nconst BIH_COLOR={j(C)};\n')
print('constellations', len(L), 'vertices', len(V), 'segments', sum(len(r) - 1 for c in L for r in c), 'bayer', len(B), 'colors', len(C))
print({k: B.get(k) for k in ('Sirius', 'Betelgeuse', 'Albireo', 'Algieba', 'Vega', 'Mizar', 'Alcyone')})
