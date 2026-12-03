#!/usr/bin/env python3
"""정렬 방식 비교: 정렬 순간 폰 자세를 통째로 기억하는 방식(pose) vs 폰 자세 기준 기울기 보정(body) vs 현재 코드.
폰 장착 오차(위 up°, 옆 side°)와 방위 기준 오차(heading°, 나침반/자이로 기준이 틀린 정도)를 바꿔 가며
하늘 전체(고도 15~80°) 최대 오차를 계산. 경위대·적도의 모두."""
import numpy as np
r=np.radians; LAT=r(37.7)
def ray(az,alt): return np.array([np.cos(alt)*np.cos(az),np.cos(alt)*np.sin(az),np.sin(alt)])
def unit(v): return v/np.linalg.norm(v)
def rodr(u,a):
    W=np.array([[0,-u[2],u[1]],[u[2],0,-u[0]],[-u[1],u[0],0]]); return np.eye(3)+np.sin(a)*W+(1-np.cos(a))*W@W
def rz(a): return np.array([[np.cos(a),np.sin(a),0],[-np.sin(a),np.cos(a),0],[0,0,1]])
def alt_of(v): return np.arcsin(np.clip(v[2],-1,1))
P=ray(0,LAT)
def phone(f,mount,up,side,heading,flip=False):
    if mount=="altaz": h=unit(f*[1,1,0]); L=np.array([-h[1],h[0],0])
    else: L=unit(np.cross(P,f))*(-1 if flip else 1)
    top=unit(np.cross(f,L))
    R=rodr(top,side)@rodr(L,up)          # 경통에 고정된 장착 오차
    B=rz(-heading)                       # 센서 방위 기준 오차 (하늘 고정)
    return B@R@f, B@R@top, B@R@L
def daz(a,b): a=unit(a*[1,1,0]); b=unit(b*[1,1,0]); return np.arctan2(np.cross(a,b)[2],a@b)
def calib(method,s,ph):
    pf,pt,pl=ph
    if method=="current":
        dA=np.arcsin(np.cross(unit(s*[1,1,0]),unit(pf*[1,1,0]))[2]); dAlt=alt_of(s)-alt_of(pf)
        h=unit(pf*[1,1,0]); M=rz(dA)@rodr(np.array([-h[1],h[0],0]),-dAlt); return lambda q:M@q[0]
    if method=="pose":                    # 정렬 순간 자세 전체 기억: 별 방향을 폰 좌표로 저장
        c=np.array([pf@s,pt@s,pl@s]); return lambda q:c[0]*q[0]+c[1]*q[1]+c[2]*q[2]
    # body: 폰 좌우축 기준 기울기 u + 방위 회전
    g=np.cross(pl,pf); A,Bz,C=pf[2],g[2],np.sin(alt_of(s)); R=np.hypot(A,Bz); phi=np.arctan2(Bz,A); w=np.arccos(np.clip(C/R,-1,1))
    us=[np.arctan2(np.sin(x),np.cos(x)) for x in (phi-w,phi+w)]; u=min(us,key=abs)
    v=np.cos(u)*pf+np.sin(u)*g; M=rz(daz(s,v))
    return lambda q: M@(np.cos(u)*q[0]+np.sin(u)*np.cross(q[2],q[0]))
rng=np.random.default_rng(2); SKY=[ray(rng.uniform(0,2*np.pi),rng.uniform(r(15),r(80))) for _ in range(200)]
def worst(method,mount,up,side,heading,flip=False):
    s=ray(r(180),r(40)); cal=calib(method,s,phone(s,mount,r(up),r(side),r(heading)))
    return max(np.degrees(np.arccos(np.clip(cal(phone(t,mount,r(up),r(side),r(heading),flip))@t,-1,1))) for t in SKY)
cases=[("위로 3° 기움만",3,0,0),("옆으로 3° 틀어짐만",0,3,0),("나침반 방위 8° 틀림만",0,0,8),
       ("위3° + 옆3° (나침반 정확)",3,3,0),("위3° + 옆3° + 나침반 8°",3,3,8),("옆 3° + 자이로 모드(방위 120° 틀림)",0,3,120)]
print(f"{'상황':<34}{'마운트':<6}{'현재':>7}{'자세통째':>9}{'기울기보정':>10}")
for name,u,sd,h in cases:
    for mount,mn in (("altaz","경위대"),("eq","적도의")):
        print(f"{name:<34}{mn:<6}{worst('current',mount,u,sd,h):7.2f}{worst('pose',mount,u,sd,h):9.2f}{worst('body',mount,u,sd,h):10.2f}")

# ── 2성 정렬: 자세 통째 기억 + 두 번째 별로 방위 기준 오차(β)까지 풀기 ──
def calib2(s1,ph1,s2,ph2):
    F1=np.array(ph1); F2=np.array(ph2)          # 행: fwd, top, left
    def mis(b): return np.linalg.norm(F1@(rz(-b)@s1)-F2@(rz(-b)@s2))
    bs=np.radians(np.arange(-180,180,0.5)); b0=bs[np.argmin([mis(b) for b in bs])]
    fine=np.linspace(b0-r(0.6),b0+r(0.6),2401); b=fine[np.argmin([mis(x) for x in fine])]
    c=unit(F1@(rz(-b)@s1)+F2@(rz(-b)@s2)); M=rz(b)
    return lambda q: M@(c[0]*q[0]+c[1]*q[1]+c[2]*q[2])
def worst2(mount,up,side,heading):
    s1,s2=ray(r(180),r(40)),ray(r(100),r(70))
    cal=calib2(s1,phone(s1,mount,r(up),r(side),r(heading)),s2,phone(s2,mount,r(up),r(side),r(heading)))
    return max(np.degrees(np.arccos(np.clip(cal(phone(t,mount,r(up),r(side),r(heading)))@t,-1,1))) for t in SKY)
print("\n2성 정렬(자세 통째 + 방위 기준 오차 풀기), 두 번째 별: 방위100° 고도70°")
for name,u,sd,h in cases:
    print(f"  {name:<34} 경위대 {worst2('altaz',u,sd,h):5.2f}°   적도의 {worst2('eq',u,sd,h):5.2f}°")
