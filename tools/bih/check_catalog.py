# catalog.js의 성단·성운·은하를 SIMBAD와 대조 → tools/bih/catalog_check.csv
# 사용법: python tools/bih/check_catalog.py <ngc.csv·ic.csv·m.csv 폴더> <OpenNGC NGC.csv>
# SIMBAD 자료(TAP, 하버드 복제 서버 https://simbad.harvard.edu/simbad/sim-tap/sync, format=csv, maxrec=50000)를 받는 질의, 이름은 'NGC %', 'IC %', 'M %':
#   SELECT i.id,b.main_id,b.ra,b.dec,b.otype,b.galdim_majaxis,f.V,f.B FROM ident i JOIN basic b ON b.oid=i.oidref LEFT JOIN allfluxes f ON f.oidref=b.oid WHERE i.id LIKE 'NGC %'
import csv, json, math, os, re, sys, collections
H = os.path.dirname(os.path.abspath(__file__))
s = open(os.path.join(H, 'catalog.js'), encoding='utf8').read()
stars = json.JSONDecoder().raw_decode(s[s.index('var allstars = ') + 15:])[0]
B = {}
for f in ('ngc', 'ic', 'm'):
    for r in csv.reader(open(os.path.join(sys.argv[1], f + '.csv'), encoding='utf8')):
        if re.match(r'(NGC|IC|M) +\d+ ?([A-Z]|NED ?\d+)?$', r[0]): B.setdefault(r[0].replace(' ', ''), r)   # 'NGC 654 3'(성단 속 별)은 뺀다
O = {re.sub(r'^(NGC|IC)0*', r'\1', r['Name']): r for r in csv.DictReader(open(sys.argv[2], encoding='utf8'), delimiter=';')}
GA = set('G GiC GiG GiP BiC IG PaG GrG CGG ClG PCG SCG LSB SBG bCG EmG H2G AGN SyG Sy1 Sy2 rG LIN QSO Bla BLL LeI LeG rB AG? Q? AGN? G?'.split())
OK = {'Ga': GA, 'Oc': {'OpC', 'Cl*', 'As*'}, 'Gc': {'GlC', 'Cl*'}, 'Ne': set('PN HII SNR RNe GNe DNe ISM EmO Cld MoC OpC Cl* bub SFR As*'.split())}
def sep(a, b, c, d):
    a, b, c, d = map(math.radians, (a, b, c, d)); return math.degrees(2 * math.asin(min(1, math.sqrt(math.sin((b - d) / 2) ** 2 + math.cos(b) * math.cos(d) * math.sin((a - c) / 2) ** 2))))
out = []; n = collections.Counter()
for x in stars:
    if x['t'] not in OK and x.get('name') != 'M40': continue
    k = x['name']; r = B.get(k.replace(' ', '')); d = ''
    if not r:
        o = O.get(k)
        res = 'SIMBAD 미조회' if not re.match(r'(NGC|IC|M)\d', k) else '쌍은하의 한쪽' if 'NED' in k else '다른 번호로 등록' if o and (o['NGC'] or o['IC']) else '다른 카탈로그 번호로 확인' if o and o['Identifiers'] else '확인 안 됨'
    else:
        d = round(sep(float(r[2]), float(r[3]), x['RA'], x['DE']) * 60, 1) if r[2] else ''
        res = 'SIMBAD가 오류로 표시' if r[4] == 'err' else '위치 차이' if d != '' and d > max(3, x.get('s', 0) / 2) else '종류 차이' if r[4] not in OK.get(x['t'], {'**'}) else '일치'
    n[res] += 1; out.append([k, x['t'], x['RA'], x['DE'], x['AM'], res, r[1] if r else '', r[4] if r else '', d])
w = csv.writer(open(os.path.join(H, 'catalog_check.csv'), 'w', encoding='utf-8-sig', newline='')); w.writerow(['이름', '종류', 'RA', 'Dec', '등급', '결과', 'SIMBAD 이름', 'SIMBAD 종류', '위치 차이(분)']); w.writerows(out)
print(sum(n.values()), dict(n)); print('확인 안 됨:', [o[0] for o in out if o[5] == '확인 안 됨'])
D = [x for x in stars if x['t'] in OK and 'NED' not in x['name']]; D.sort(key=lambda x: x['DE'])
for i, a in enumerate(D):   # 같은 자리에 두 번 든 것
    for b in D[i + 1:]:
        if b['DE'] - a['DE'] > .004: break
        if a['t'] == b['t'] and sep(a['RA'], a['DE'], b['RA'], b['DE']) < .003: print('같은 자리', a['name'], b['name'], a['AM'], b['AM'])
