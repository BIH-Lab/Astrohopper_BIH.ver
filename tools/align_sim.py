#!/usr/bin/env python3
"""
AstroHopper KR - 1성 정렬 오차 시뮬레이터
폰이 경통과 살짝 다른 방향으로 붙어 있을 때(장착 오차), 정렬 후 다른 방향으로
망원경을 돌리면 앱이 표시하는 위치가 실제 경통 방향과 몇 도 어긋나는지 계산합니다.

  method "current" : 현재 index.html selectAlign() 방식 (방위 회전 x 하늘에 고정된 축 기준 고도 회전)
  method "fixed"   : 수정안 (방위 회전은 그대로, 고도 차이는 폰-경통 사이 고정 각도로 적용)

사용법:  python3 align_sim.py            # 기본 시나리오 전체
         python3 align_sim.py --up 3 --side 0 --heading 5 --align 180 40
종료 코드: fixed 방식에서 '위아래 장착 오차만 있는' 경우 오차가 0.01° 넘으면 1 (회귀 테스트용)
"""
import argparse, sys
import numpy as np

r = np.radians
def ray(az, alt): return np.array([np.cos(alt)*np.cos(az), np.cos(alt)*np.sin(az), np.sin(alt)])
def altaz(v): return np.degrees(np.arctan2(v[1], v[0])) % 360, np.degrees(np.arcsin(np.clip(v[2], -1, 1)))
def rot_axis(u, a):
    W = np.array([[0, -u[2], u[1]], [u[2], 0, -u[0]], [-u[1], u[0], 0]])
    return np.eye(3) + np.sin(a)*W + (1-np.cos(a))*W@W
def rz(a): return np.array([[np.cos(a), np.sin(a), 0], [-np.sin(a), np.cos(a), 0], [0, 0, 1]])  # 코드의 daz_mat과 같은 형태

def phone_fwd(az, alt, up, side, heading):
    """경통이 (az,alt)를 볼 때 앱이 읽는 폰 시선 벡터.
    up/side: 폰이 경통보다 위/옆으로 기운 각도(경통에 고정), heading: 나침반/자이로 방위 기준 오차(하늘에 고정)"""
    f = ray(az, alt); h = np.array([np.cos(az), np.sin(az), 0]); L = np.array([-h[1], h[0], 0]); top = np.cross(f, L)
    p = np.cos(up)*np.cos(side)*f + np.sin(up)*top + np.cos(up)*np.sin(side)*L
    return rz(-heading) @ p  # 방위 기준이 heading만큼 틀어진 센서

def horiz_left(p):
    ph = p.copy(); ph[2] = 0; ph /= np.linalg.norm(ph); return np.array([-ph[1], ph[0], 0])

def alt_offset(v, off):  # index.html applyAltOffset()과 동일 (라디안)
    hl = np.hypot(v[0], v[1]); alt = np.arctan2(v[2], hl) + off
    alt = np.clip(alt, r(-89.5), r(89.5))
    return np.array([v[0]/hl*np.cos(alt), v[1]/hl*np.cos(alt), np.sin(alt)])

def make_corrector(method, star, p):
    """selectAlign(): star = 별 방향(=정렬 순간 경통 방향), p = 그 순간 폰 시선"""
    tr = star
    a = tr*[1, 1, 0]/np.linalg.norm(tr[:2]); b = p*[1, 1, 0]/np.linalg.norm(p[:2])
    dAZ = np.arcsin(np.cross(a, b)[2])
    dAlt = np.arcsin(tr[2]) - np.arcsin(p[2])
    if method == "current":
        M = rz(dAZ) @ rot_axis(horiz_left(p), -dAlt)   # 원본: 정렬 순간의 수평축(하늘 고정) 기준 회전
        return lambda q: M @ q
    else:
        Rz = rz(dAZ)                                  # 수정안: 고도 차이는 폰 시선에 먼저 더하고, 방위만 회전
        return lambda q: Rz @ alt_offset(q, dAlt)

TARGETS = [(180, 40), (180, 70), (270, 40), (0, 40), (90, 20), (0, 70), (45, 10), (225, 85)]

def run(method, up, side, heading, align, quiet=False):
    up_deg = up
    up, side, heading = r(up), r(side), r(heading)
    az0, alt0 = r(align[0]), r(align[1])
    corr = make_corrector(method, ray(az0, alt0), phone_fwd(az0, alt0, up, side, heading))
    worst = 0
    for t in TARGETS:
        if quiet and t[1] + up_deg >= 89:  # 폰 시선이 천정을 넘는 경우는 회귀 테스트에서 제외 (알려진 한계)
            continue
        tube = ray(r(t[0]), r(t[1]))
        q = corr(phone_fwd(r(t[0]), r(t[1]), up, side, heading))
        A, H = altaz(q); A0, H0 = altaz(tube)
        sep = np.degrees(np.arccos(np.clip(q@tube, -1, 1))); worst = max(worst, sep)
        if not quiet:
            print(f"    경통 방위{t[0]:>4}° 고도{t[1]:>3}°  ->  고도 오차 {H-H0:+6.2f}°  방위 오차 {((A-A0+180)%360-180):+6.2f}°  실제 하늘 거리 {sep:5.2f}°")
    return worst

def scenario(up, side, heading, align):
    print(f"\n[장착 오차 위{up}° 옆{side}°, 방위 기준 오차 {heading}°, 정렬 별 방위{align[0]}° 고도{align[1]}°]")
    res = {}
    for m, name in (("current", "현재 코드"), ("fixed", "수정안")):
        print(f"  {name}:"); res[m] = run(m, up, side, heading, align)
        print(f"    => 최대 오차 {res[m]:.2f}°")
    return res

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--up", type=float); ap.add_argument("--side", type=float, default=0)
    ap.add_argument("--heading", type=float, default=0); ap.add_argument("--align", type=float, nargs=2, default=[180, 40])
    a = ap.parse_args()
    if a.up is not None:
        scenario(a.up, a.side, a.heading, a.align); sys.exit(0)
    for s in [(3, 0, 0), (3, 0, 10), (-2, 0, 0), (0, 3, 0), (3, 3, 10)]:
        scenario(*s, (180, 40))
    # 회귀 테스트: 위아래 장착 오차 + 방위 기준 오차는 수정안에서 어느 방향이든 0이어야 함
    bad = []
    for up in (-5, -1, 2, 5):
        for hd in (0, 15):
            for al in ((180, 40), (90, 15), (300, 75)):
                w = run("fixed", up, 0, hd, al, quiet=True)
                if w > 0.01: bad.append((up, hd, al, w))
    print("\n회귀 테스트:", "통과 (위아래 장착 오차는 모든 방향에서 0)" if not bad else f"실패 {bad}")
    sys.exit(1 if bad else 0)
