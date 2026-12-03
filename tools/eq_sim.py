#!/usr/bin/env python3
"""경위대 vs 적도의: 폰 장착 오차(경통 기준 위로 up°)가 있을 때 1성 정렬 방식별 최대 오차.
  current : 현재 코드 (하늘 고정 축 기준 고도 회전)
  altfix  : 고도 차이를 수평면 기준 고정각으로 (경위대 전용 수정안)
  body    : 고도 차이를 폰 자체의 좌우축(roll 포함 실제 자세) 기준으로 회전 (적도의까지 대응)"""
import numpy as np
r=np.radians; LAT=r(37.7)
def ray(az,alt): return np.array([np.cos(alt)*np.cos(az),np.cos(alt)*np.sin(az),np.sin(alt)])
def unit(v): return v/np.linalg.norm(v)
def rodr(u,a):
    W=np.array([[0,-u[2],u[1]],[u[2],0,-u[0]],[-u[1],u[0],0]]); return np.eye(3)+np.sin(a)*W+(1-np.cos(a))*W@W
def rz(a): return np.array([[np.cos(a),np.sin(a),0],[-np.sin(a),np.cos(a),0],[0,0,1]])
def alt_of(v): return np.arcsin(np.clip(v[2],-1,1))
P=ray(0,LAT)  # 극축 (북쪽, 고도=위도)
def tube_frame(f,mount,flip=False):
    if mount=="altaz":
        h=unit(f*[1,1,0]); L=np.array([-h[1],h[0],0])
    else:
        L=unit(np.cross(P,f)) * (-1 if flip else 1)   # 적위축 방향; 자오선 반전 시 반대
    return f, unit(np.cross(f,L)), L   # fwd, top, left (경통에 고정)
def phone(f,mount,up,heading,flip=False):
    f,top,L=tube_frame(f,mount,flip)
    R=rodr(L,up)                         # 폰은 경통보다 up만큼 위로 (경통 고정)
    pf,pt,pl=R@f,R@top,L
    B=rz(-heading); return B@pf,B@pt,B@pl # 방위 기준 오차(하늘 고정)
def hl(v): h=unit(v*[1,1,0]); return np.array([-h[1],h[0],0])
def calib(method,s,ph):
    pf,pt,pl=ph
    dAZ=np.arcsin(np.cross(unit(s*[1,1,0]),unit(pf*[1,1,0]))[2])
    dAlt=alt_of(s)-alt_of(pf)
    if method=="current":
        M=rz(dAZ)@rodr(hl(pf),-dAlt); return lambda ph2: M@ph2[0]
    if method=="altfix":
        def c(ph2):
            v=ph2[0]; a=np.clip(alt_of(v)+dAlt,r(-89.5),r(89.5)); h=unit(v*[1,1,0])
            return rz(dAZ)@np.array([h[0]*np.cos(a),h[1]*np.cos(a),np.sin(a)])
        return c
    # body: 폰 자신의 좌우축(pl) 기준 회전각 u를 찾아 고도를 맞춤
    us=np.linspace(-0.3,0.3,60001); alts=[alt_of(rodr(pl,u)@pf) for u in us[::100]]
    u0=us[::100][np.argmin(np.abs(np.array(alts)-alt_of(s)))]
    fine=np.linspace(u0-0.002,u0+0.002,4001); u=fine[np.argmin([abs(alt_of(rodr(pl,x)@pf)-alt_of(s)) for x in fine])]
    v=rodr(pl,u)@pf; dAZb=np.arcsin(np.cross(unit(s*[1,1,0]),unit(v*[1,1,0]))[2])
    return lambda ph2: rz(dAZb)@(rodr(ph2[2],u)@ph2[0])
def sky(mount,n=40):
    rng=np.random.default_rng(1); out=[]
    while len(out)<n:
        v=ray(rng.uniform(0,2*np.pi),rng.uniform(r(15),r(80))); out.append(v)
    return out
def worst(method,mount,up,heading,flip_after=False):
    s=ray(r(180),r(40)); cal=calib(method,s,phone(s,mount,r(up),r(heading)))
    w=0
    for t in sky(mount):
        q=cal(phone(t,mount,r(up),r(heading),flip=flip_after))
        w=max(w,np.degrees(np.arccos(np.clip(q@t,-1,1))))
    return w
print("폰이 경통보다 3° 위로 붙음, 방위 기준 오차 8°, 남쪽 고도40° 별로 1성 정렬 → 하늘 전체(고도15~80°) 최대 오차")
for mount,name in (("altaz","경위대"),("eq","적도의")):
    print(f"  {name}: 현재 코드 {worst('current',mount,3,8):.2f}°   경위대 수정안 {worst('altfix',mount,3,8):.2f}°   폰 자세 기준 수정안 {worst('body',mount,3,8):.2f}°")
print(f"  적도의 + 정렬 후 자오선 반전: 폰 자세 기준 수정안 {worst('body','eq',3,8,flip_after=True):.2f}°")
