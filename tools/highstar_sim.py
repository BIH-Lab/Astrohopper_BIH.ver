#!/usr/bin/env python3
"""높은 별(고도 70~85°)로 정렬했을 때의 해결 방법 비교.
  1성(균형추정)      : 지금 v40 방식 그대로
  +동기화 1회        : 관측 중 다른 별 하나에 맞춰 '여기 맞아'를 한 번 누름 → 두 별로 β와 장착 벡터를 다시 계산
                        (= 2성 정렬과 같은 수식, 다만 처음부터 강요하지 않고 필요할 때 한 번)
조준 오차: 매 정렬/동기화 때 별 방향에 무작위 0.3° 흔들림."""
import numpy as np, os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'onestar_sim2.py'),encoding='utf-8').read()
exec(src.split('cases=[')[0])
rng=np.random.default_rng(7)
def jitter(s,deg=0.3):
    a=unit(np.cross(s,rng.normal(size=3))); return unit(s+np.tan(r(deg))*rng.uniform(0,1)*a)
def calib2w(s1,ph1,s2,ph2,useHeading):
    F1=np.array(ph1); F2=np.array(ph2)
    def mis(b):
        c1=F1@(rz(-b)@s1); c2=F2@(rz(-b)@s2)
        if c1[0]<np.cos(r(20)) or c2[0]<np.cos(r(20)): return 1e9
        m=np.sum((c1-c2)**2)/r(0.3)**2           # 두 별이 같은 장착 벡터를 가리켜야 함 (조준 오차 0.3° 수준 허용)
        if useHeading: m+=(b/SIG_H)**2
        return m
    bs=np.radians(np.arange(-180,180,0.25)); b0=bs[np.argmin([mis(b) for b in bs])]
    fine=np.linspace(b0-r(0.3),b0+r(0.3),1201); b=fine[np.argmin([mis(x) for x in fine])]
    c=unit(F1@(rz(-b)@s1)+F2@(rz(-b)@s2)); M=rz(b)
    return lambda q: M@(c[0]*q[0]+c[1]*q[1]+c[2]*q[2])
def err(cal,t,mount,up,sd,h): return np.degrees(np.arccos(np.clip(cal(phone(t,mount,r(up),r(sd),r(h)))@t,-1,1)))
SKY=[ray(rng.uniform(0,2*np.pi),rng.uniform(r(15),r(80))) for _ in range(300)]
def trial(mount,up,sd,h,gyro,align_alt,sync_sep,n=12):
    globals()['SIG_H']=r(1e6) if gyro else r(10)
    out=np.zeros((n,4))
    for i in range(n):
        s1=ray(rng.uniform(0,2*np.pi),r(align_alt))
        ph1=phone(s1,mount,r(up),r(sd),r(h)); cal1=calib_beta(jitter(s1),ph1,"pose_map")
        # 동기화 별: 정렬 별에서 sync_sep°, 고도 15~70° 사이
        while True:
            s2=ray(rng.uniform(0,2*np.pi),rng.uniform(r(15),r(70)))
            if abs(np.degrees(np.arccos(s1@s2))-sync_sep)<5: break
        ph2=phone(s2,mount,r(up),r(sd),r(h)); cal2=calib2w(jitter(s1),ph1,jitter(s2),ph2,not gyro)
        near2=[t for t in SKY if np.degrees(np.arccos(t@s2))<15]
        out[i]=[max(err(cal1,t,mount,up,sd,h) for t in near2), max(err(cal1,t,mount,up,sd,h) for t in SKY),
                max(err(cal2,t,mount,up,sd,h) for t in near2), max(err(cal2,t,mount,up,sd,h) for t in SKY)]
    return out.max(0)
print("장착 위3° 옆3°, 조준 오차 0.3°.  [다른 곳 15° 안 / 하늘 전체] 최대 오차(°), 각 12회 무작위 중 최악")
print(f"{'상황':<30}{'정렬고도':>6}{'동기화거리':>8} | {'1성 15°안':>9}{'1성 전체':>8} | {'+동기화 15°안':>11}{'+동기화 전체':>10}")
for name,h,gyro in (("나침반 10° 틀림",10,False),("자이로 모드",120,True)):
    for mount,mn in (("altaz","경위대"),("eq","적도의")):
        for al in (75,85):
            for sep in (25,60):
                a=trial(mount,3,3,h,gyro,al,sep)
                print(f"{name+' '+mn:<30}{al:>6}°{sep:>7}° | {a[0]:9.2f}{a[1]:8.2f} | {a[2]:11.2f}{a[3]:10.2f}")
