#!/usr/bin/env python3
"""1성 정렬 최종 비교 (정렬 별 고도 25~50°, 목표는 정렬 별 근처)
  현재      : 지금 코드
  자세통째  : 정렬 순간 폰 자세 전체 기억, 나침반 그대로 믿음
  균형추정  : 자세 통째 기억 + 나침반 오차와 옆 장착 오차 중 '더 그럴듯한' 조합 선택
              (나침반 모드: 나침반 오차 표준 10°, 자이로/손바닥 모드: 나침반 정보 없음으로 취급)"""
import numpy as np, os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'onestar_sim2.py'),encoding='utf-8').read().split('cases=[')[0])
STARS=[(180,40),(90,25),(250,50)]
cases=[("위3 옆3, 나침반 8° 틀림",3,3,8,False),("위3 옆3, 나침반 15° 틀림",3,3,15,False),
       ("위3 옆1, 자이로 모드(방위 120° 틀림)",3,1,120,True)]
print("정렬 별에서의 거리별 최대 오차 (°)")
print(f"{'':<44}"+"".join(f"{d_:>6}°" for d_ in RAD))
for name,u,sd,h,gyro in cases:
    globals()['SIG_H']= r(1e6) if gyro else r(10)
    for mount,mn in (("altaz","경위대"),("eq","적도의")):
        for m,lab in (("current","현재"),("pose","자세통째"),("pose_map","균형추정")):
            print(f"{name:<30}{mn} {lab:<8}"+"".join(f"{x:7.2f}" for x in table(m,mount,u,sd,h)))
    print()
