#!/usr/bin/env python3
"""1성 정렬 개선안: 자세 통째 기억 + 방위 보정각 β를 '그럴듯함'으로 고르기.
  pose      : β=0 (폰 나침반을 그대로 믿음)
  pose_ns   : 옆 장착 오차가 0이 되도록 β 선택 (나침반 무시)
  pose_map  : 나침반 오차(표준 ~10°)와 옆 장착 오차(표준 ~2°)를 둘 다 고려해 가장 그럴듯한 β
"""
import numpy as np, os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'onestar_sim.py'),encoding='utf-8').read().split('print("정렬')[0])
SIG_H, SIG_S = r(10), r(2)
def calib_beta(s,ph,mode):
    F=np.array(ph)
    def c_of(b): return F@(rz(-b)@s)                  # 폰 좌표계에서 본 별(=경통) 방향
    def cost(b):
        c=c_of(b); side=np.arcsin(np.clip(c[2],-1,1))  # 성분 순서: fwd, top, left
        if c[0] < np.cos(r(20)): return 1e9             # 장착 오차는 20° 미만이라는 물리적 제약
        if mode=="pose_ns": return side**2
        return (side/SIG_S)**2+(b/SIG_H)**2
    bs=np.radians(np.arange(-180,180,0.25)); b0=bs[np.argmin([cost(b) for b in bs])]
    fine=np.linspace(b0-r(0.3),b0+r(0.3),1201); b=fine[np.argmin([cost(x) for x in fine])]
    c=c_of(b); M=rz(b); return lambda q: M@(c[0]*q[0]+c[1]*q[1]+c[2]*q[2])
_orig=calib
def calib(method,s,ph):
    return calib_beta(s,ph,method) if method in ("pose_ns","pose_map") else _orig(method,s,ph)
cases=[("위3 옆3 나침반8",3,3,8),("위3 옆3 나침반15",3,3,15),("위3 옆0 나침반15",3,0,15),("위3 옆1 자이로모드(방위120° 틀림)",3,1,120)]
print("정렬 별에서의 거리별 최대 오차 (°)")
print(f"{'':<40}"+"".join(f"{d_:>6}°" for d_ in RAD))
for name,u,sd,h in cases:
    for mount,mn in (("altaz","경위대"),("eq","적도의")):
        for m,lab in (("current","현재"),("pose","자세통째"),("pose_ns","자세+옆0가정"),("pose_map","자세+균형추정")):
            print(f"{name:<22}{mn} {lab:<12}"+"".join(f"{x:7.2f}" for x in table(m,mount,u,sd,h)))
    print()
