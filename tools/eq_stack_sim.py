# 적도의(폰을 경통 옆에 붙임)에서 1성 정렬·쌓기·잘못 찍은 별 영향 시뮬레이션 — docs/HANDOFF_v42.md 1절
# 실행: python tools/eq_stack_sim.py (numpy 필요)
import numpy as np
d=np.pi/180; lat=37.7*d
def Rx(a):c,s=np.cos(a),np.sin(a);return np.array([[1,0,0],[0,c,-s],[0,s,c]])
def Rz(a):c,s=np.cos(a),np.sin(a);return np.array([[c,-s,0],[s,c,0],[0,0,1]])
# 적도좌표(남쪽 HA기준) -> ENU
def eq2enu(v):
    # v: x=west?, 간단히: 극축 p = (0,cos lat, sin lat)
    return v
p=np.array([0,np.cos(lat),np.sin(lat)])
S=np.array([0,-np.sin(lat),np.cos(lat)])  # 적도면, 남중 방향(고도)
W=np.cross(p,S)  # 서쪽?
def tube(ha,dec): # ha: 시간각(라디안), dec
    e=np.cos(ha)*S+np.sin(ha)*W   # 적도면 방향
    return np.cos(dec)*e+np.sin(dec)*p, -np.sin(ha)*S+np.cos(ha)*W  # 경통, 적위축
def phone(ha,dec,side,up):
    t,dax=tube(ha,dec)
    z=np.cross(dax,t)            # 경통 옆에 붙은 폰 화면 방향(경통 프레임 고정)
    x=dax
    T=np.column_stack([x,t,z])   # 경통 프레임 (x,y=경통,z)
    off=Rz(side)@Rx(up)          # 폰이 경통 대비 살짝 틀어짐
    P=T@off.T                    # 폰 축: 폰 y는 경통에서 side/up만큼 틀어짐
    return P,t
def solve1(P,s,sig=2*d):
    # tube = Rz(beta) P c,   c 단위, 옆 장착 성분이 작다는 사전
    best=None
    f=P[:,1];h=np.array([f[0],f[1],0]);h/=np.linalg.norm(h);L=np.array([-h[1],h[0],0]);Lp=P.T@L
    for b in np.arange(-180,180,0.01)*d:
        c=P.T@(Rz(-b)@s)
        if c[1]<np.cos(20*d):continue
        cost=np.arcsin(np.clip(Lp@c,-1,1))**2
        if best is None or cost<best[0]:best=(cost,b,c)
    return best[1],best[2]
gyro0=np.random.default_rng(1).uniform(-np.pi,np.pi)  # 자이로 기준 방위(임의)
def obs(P): return Rz(-gyro0)@P   # 자이로 기준 폰 자세
for side,up in [(2*d,0),(0,2*d),(2*d,1*d)]:
    P0,t0=phone(-30*d,20*d,side,up)
    b,c=solve1(obs(P0),Rz(-0)@t0)   # 별 방향(월드)
    print(f"장착 오차 옆 {side/d:.0f}° 위 {up/d:.0f}° — 정렬: 시간각 -30°, 적위 20°")
    for ha,dec in [(-30,20),(0,20),(30,20),(60,20),(-30,60),(30,-10),(80,40)]:
        P,t=phone(ha*d,dec*d,side,up)
        pred=Rz(b)@(obs(P)@c)
        print(f"  고투 HA {ha:+3d}° Dec {dec:+3d}° → 오차 {np.degrees(np.arccos(np.clip(pred@t,-1,1))):.2f}°")
print("\n=== 별 2개 쌓기 (코드와 같은 방식: 공통 β 탐색 → 별마다 β 다듬기) ===")
sa,sd,sg=0.3*d,1.5*d,2*d
def stack(Ps,ss):
    n=len(Ps);f=Ps[-1][:,1];h=np.array([f[0],f[1],0]);h/=np.linalg.norm(h);L=np.array([-h[1],h[0],0]);Lp=Ps[-1].T@L
    def cost(b):
        cs=[P.T@(Rz(-b)@s) for P,s in zip(Ps,ss)]
        if min(c[1] for c in cs)<np.cos(20*d):return np.inf
        m=np.mean(cs,0);v=sum(((c-m)**2).sum() for c in cs)/sa**2
        return v+(np.arcsin(np.clip(Lp@m,-1,1))/sg)**2
    bs=np.arange(-180,180,0.05)*d;cc=[cost(b) for b in bs];b0=bs[int(np.argmin(cc))]
    betas=[b0]*n
    mc=lambda B:(lambda m:m/np.linalg.norm(m))(sum(P.T@(Rz(-b)@s) for P,s,b in zip(Ps,ss,B)))
    cv=mc(betas)
    for it in range(8):
        for a in range(n):
            g=betas[a]+np.arange(-6,6.001,0.05)*d
            e=[((Ps[a].T@(Rz(-bt)@ss[a])-cv)**2).sum()/sa**2+((bt-betas[a-1])/sd)**2*(a>0) for bt in g]
            betas[a]=g[int(np.argmin(e))]
        cv=mc(betas)
    return betas[-1],cv
for side,up in [(2*d,0),(0,2*d),(2*d,1*d)]:
    for (h1,d1),(h2,d2) in [((-30,20),(30,20)),((-60,10),(40,50))]:
        A,tA=phone(h1*d,d1*d,side,up);B,tB=phone(h2*d,d2*d,side,up)
        b,c=stack([obs(A),obs(B)],[tA,tB])
        errs=[]
        for ha,dec in [(0,20),(60,20),(-30,60),(30,-10),(80,40),(-70,0)]:
            P,t=phone(ha*d,dec*d,side,up);pred=Rz(b)@(obs(P)@c)
            errs.append(np.degrees(np.arccos(np.clip(pred@t,-1,1))))
        print(f"옆 {side/d:.0f}° 위 {up/d:.0f}°, 정렬별 ({h1},{d1})+({h2},{d2}) → 최대 오차 {max(errs):.2f}°")
print("\n=== 마지막 별 고정 방식 비교 ===")
rng=np.random.default_rng(3)
def perturb(t,amt):
    a=np.cross(t,rng.normal(size=3));a/=np.linalg.norm(a)
    return np.cos(amt)*t+np.sin(amt)*a
def last_exact(Ps,ss):
    Pl,sl=Ps[-1],ss[-1]
    best=None
    for b in np.arange(-180,180,0.05)*d:
        c=Pl.T@(Rz(-b)@sl)
        if c[1]<np.cos(20*d):continue
        v=0;bp=b
        for P,s in list(zip(Ps[:-1],ss[:-1]))[::-1]:
            g=bp+np.arange(-6,6.001,0.1)*d
            e=[((P.T@(Rz(-bt)@s)-c)**2).sum()/sa**2+((bt-bp)/sd)**2 for bt in g]
            k=int(np.argmin(e));v+=e[k];bp=g[k]
        if best is None or v<best[0]:best=(v,b,c)
    return best[1],best[2]
side,up=2*d,1*d
poses=[(-60,10),(40,50),(-20,30)]
for bad in [5,10]:
    Ps=[];ss=[]
    for i,(h,dd) in enumerate(poses):
        P,t=phone(h*d,dd*d,side,up)
        ss.append(perturb(t,(bad if i==0 else 0.2)*d));Ps.append(obs(P))
    for name,fn in [("지금 방식",stack),("마지막 별 고정",last_exact)]:
        b,c=fn(Ps,ss)
        P,t=phone(-20*d,30*d,side,up);rl=np.degrees(np.arccos(np.clip((Rz(b)@(obs(P)@c))@t,-1,1)))
        errs=[]
        for ha,dec in [(0,20),(60,20),(30,-10),(80,40),(-70,0)]:
            P,t=phone(ha*d,dec*d,side,up);errs.append(np.degrees(np.arccos(np.clip((Rz(b)@(obs(P)@c))@t,-1,1))))
        print(f"첫 별 {bad}° 잘못 찍음 | {name}: 마지막 별 오차 {rl:.2f}°, 다른 곳 고투 최대 {max(errs):.2f}°")
