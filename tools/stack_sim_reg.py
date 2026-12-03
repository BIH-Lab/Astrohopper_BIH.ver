#!/usr/bin/env python3
"""동기화 '쌓기' 검증: 낮은 별(고도 15~50°)에 차례로 맞출 때마다 지금까지의 별 전부로 β와 장착 벡터를 다시 계산.
쌓인 뒤 높은 곳(고도 70~88°)과 하늘 전체의 오차를 본다.
함정 점검: 자이로 누적 오차(시간이 지나며 방위 기준이 조금씩 밀림)가 있으면 오래된 별이 오히려 방해할 수 있음
  → '전부 쌓기' vs '최근 3개만' 비교. 조준 오차 0.3°."""
import numpy as np, os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'onestar_sim2.py'),encoding='utf-8').read()
exec(src.split('cases=[')[0])
rng=np.random.default_rng(11)
def jitter(s,deg=0.3):
    a=unit(np.cross(s,rng.normal(size=3))); return unit(s+np.tan(r(deg))*rng.uniform(0,1)*a)
def phone_d(t,mount,up,sd,h): return phone(t,mount,r(up),r(sd),r(h))
def calibN(obs,useHeading):
    """obs: [(별 방향, 그때 폰 자세)] → β 탐색, 장착 벡터 = 평균"""
    Fs=[np.array(p) for _,p in obs]; Ss=[s for s,_ in obs]
    def cs(b): return [F@(rz(-b)@s) for F,s in zip(Fs,Ss)]
    def cost(b):
        c=cs(b)
        if min(x[0] for x in c)<np.cos(r(20)): return 1e9
        m=np.mean(c,axis=0); v=sum(np.sum((x-m)**2) for x in c)/r(0.3)**2
        side=np.arcsin(np.clip(m[2],-1,1)); v+=(side/r(2))**2   # 균형추정의 '옆 장착은 작다' 가정을 계속 유지 (정규화)
        if useHeading: v+=(b/SIG_H)**2
        return v
    bs=np.radians(np.arange(-180,180,0.25)); b0=bs[np.argmin([cost(b) for b in bs])]
    fine=np.linspace(b0-r(0.3),b0+r(0.3),601); b=fine[np.argmin([cost(x) for x in fine])]
    c=unit(np.mean(cs(b),axis=0)); M=rz(b)
    return lambda q: M@(c[0]*q[0]+c[1]*q[1]+c[2]*q[2])
SKY=[ray(rng.uniform(0,2*np.pi),rng.uniform(r(15),r(85))) for _ in range(250)]
HIGH=[t for t in SKY if alt_of(t)>r(70)]
LOW_ONLY=True
def run(mount,h,gyro,drift_per_step,keep,steps=6,n=10):
    globals()['SIG_H']=r(1e6) if gyro else r(10)
    res=np.zeros((n,steps,2))
    for i in range(n):
        obs=[]
        for k in range(steps):
            hk=h+drift_per_step*k                       # 지금 시점의 방위 기준 오차 (자이로 누적)
            s=ray(rng.uniform(0,2*np.pi),rng.uniform(r(15),r(50)))
            obs.append((jitter(s),phone_d(s,mount,3,3,hk)))
            use=obs if keep is None else obs[-keep:]
            cal=calibN(use,not gyro)
            e=lambda t: np.degrees(np.arccos(np.clip(cal(phone_d(t,mount,3,3,hk))@t,-1,1)))
            res[i,k]=[max(e(t) for t in HIGH), max(e(t) for t in SKY)]
    return res.max(0)
print("장착 위3° 옆3°, 낮은 별에 차례로 동기화. 각 단계 후 [높은 곳(고도70°↑) / 하늘 전체] 최대 오차(°), 10회 중 최악")
print(f"{'상황':<36}"+"".join(f"{'별'+str(k+1)+'개':>14}" for k in range(6)))
for name,h,gyro in (("나침반 10° 틀림",10,False),("자이로 모드",120,True)):
    for mount,mn in (("altaz","경위대"),("eq","적도의")):
        for drift,keep,lab in ((0,None,"흔들림 없음·전부"),(0.8,None,"자이로 밀림 0.8°/회·전부"),(0.8,3,"자이로 밀림 0.8°/회·최근3")):
            a=run(mount,h,gyro,drift,keep)
            print(f"{name+' '+mn+' '+lab:<36}"+"".join(f"{x[0]:6.2f}/{x[1]:<6.2f}" for x in a))
    print()
