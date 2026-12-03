#!/usr/bin/env python3
"""1성 정렬만 쓸 때: 정렬한 별에서 몇 도 떨어진 곳까지 오차가 얼마나 작은지.
장착 오차(위 3°, 옆 3°)와 나침반 오차(8°, 15°)가 섞인 현실적인 상황. 경위대·적도의.
정렬 별 위치 여러 곳(남40°, 동25°, 북서70°)에서, 정렬 별 주변 링 위의 점들 중 최대 오차."""
import numpy as np, sys, os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'pose_sim.py'),encoding='utf-8').read()
exec(src.split('cases=')[0])          # pose_sim.py의 모델·정렬 방식 재사용 (current, pose, body)
def ring(s,deg,n=72):
    a=unit(np.cross(s,[0,0,1])) if abs(s[2])<0.99 else np.array([1,0,0]); b=np.cross(s,a)
    out=[]
    for t in np.linspace(0,2*np.pi,n,endpoint=False):
        v=np.cos(r(deg))*s+np.sin(r(deg))*(np.cos(t)*a+np.sin(t)*b)
        if alt_of(v)>r(10): out.append(v)  # 고도 10° 미만은 제외
    return out
STARS=[(180,40),(90,25),(300,70)]; RAD=[5,10,15,20,30,45,60]
def table(method,mount,up,side,heading):
    res=[]
    for d_ in RAD:
        w=0
        for az,al in STARS:
            s=ray(r(az),r(al)); cal=calib(method,s,phone(s,mount,r(up),r(side),r(heading)))
            for t in ring(s,d_):
                w=max(w,np.degrees(np.arccos(np.clip(cal(phone(t,mount,r(up),r(side),r(heading)))@t,-1,1))))
        res.append(w)
    return res
print("정렬 별에서의 거리별 최대 오차 (°)   [장착: 위3° 옆3°]")
print(f"{'':<26}"+"".join(f"{d_:>6}°" for d_ in RAD))
for h in (8,15):
    for mount,mn in (("altaz","경위대"),("eq","적도의")):
        for m,name in (("current","현재 코드"),("body","기울기보정"),("pose","자세통째")):
            print(f"나침반{h:>3}° {mn} {name:<9}"+"".join(f"{x:7.2f}" for x in table(m,mount,3,3,h)))
        print()
