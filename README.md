# AstroHopper KR (아스트로호퍼)

스마트폰을 망원경에 붙여 천체를 찾아가는 **한국어 스타 호핑 도우미** 웹 앱입니다.
망원경이 지금 하늘의 어디를 보고 있는지 별지도로 보여 주고, 원하는 천체까지 **어느 쪽으로 몇 도** 움직이면 되는지 알려 줍니다.

<p>
<a href="https://bih-lab.github.io/Astrohopper_BIH.ver/"><b>▶ 앱 바로 열기</b></a> &nbsp;·&nbsp;
<a href="manual/"><b>📖 사용 설명서</b></a> &nbsp;·&nbsp;
<a href="#-리뉴얼-버전-beta"><b>🧪 리뉴얼 BETA</b></a> &nbsp;·&nbsp;
<a href="https://github.com/BIH-Lab/Astrohopper_BIH.ver/issues">문제 알리기</a>
</p>

| 별지도 | 정렬 | 방향 안내 | 관측 가이드 |
|:---:|:---:|:---:|:---:|
| <img src="manual/img/main.jpg" width="190"> | <img src="manual/img/align_3.jpg" width="190"> | <img src="manual/img/target.jpg" width="190"> | <img src="manual/img/guide_preview.jpg" width="190"> |

설치나 가입 없이 휴대폰 브라우저에서 바로 쓸 수 있습니다. 홈 화면에 추가하면 앱처럼 전체 화면으로 열리고, **인터넷이 없는 관측지에서도** 동작합니다.

**지원 환경**: 안드로이드 Chrome · 삼성 인터넷 · Firefox, 아이폰·아이패드 Safari — 현재 버전 **v45**

---

## 이렇게 씁니다

1. **붙이기** — 휴대폰을 경통과 나란히, 위쪽 끝이 망원경 방향을 향하게 붙입니다.
2. **열기** — 앱을 열고 위치·센서 권한을 허용합니다.
3. **정렬** — 밝은 별을 망원경 가운데에 넣고 아래 순서대로 누릅니다.
4. **고르기** — 보고 싶은 천체를 지도에서 탭하거나, 검색하거나, **가이드 ▲** 목록에서 고릅니다.
5. **찾아가기** — 초록 선을 따라, 화면의 각도가 0°에 가까워지도록 망원경을 움직입니다.

### 정렬은 세 번만 누르면 됩니다

> **정렬** → 지도에서 **그 별 탭** → **정렬 확인**

- 확인을 누른 뒤 버튼 테두리가 한 바퀴 도는 1.5초 동안은 망원경을 건드리지 마세요.
- 어긋나 보이면 가까운 밝은 별로 **한 번 더 정렬**하세요. 앞의 정렬에 더해져 더 정확해집니다.
- 잘못 정렬했으면 **↶** 를 짧게 눌러 마지막 정렬을 취소하고, 처음부터 다시 하려면 3초 꾹 누르세요.

화면별 설명과 문제 해결은 **[사용 설명서](manual/)** 에 있습니다.

---

## 주요 기능

| 기능 | 설명 |
|---|---|
| **정렬** | 밝은 별 하나로 휴대폰을 붙인 각도와 나침반 오차를 보정. 별을 더할수록 정확해짐 |
| **방향 안내** | 선택한 천체까지 초록 선과 위아래·좌우 각도로 안내 |
| **관측 가이드** | 지금 보는 곳 주변의 성단·성운·은하 목록. 반경·밝기·종류로 거르기 |
| **실제 사진 미리보기** | 가이드에서 🔭를 누르면 DSS2 하늘 사진을 같은 시야(30′/1°/2°)로 보여 줘 크기를 비교 가능 |
| **텔라드 링** | 화면 가운데에 0.5°·2°·4° 링 표시 |
| **손바닥 모드** | 나침반이 불안정할 때 자이로와 손가락 드래그로 방향을 맞춤 |
| **야간 모드** | 화면 전체를 빨간색으로 바꿔 어둠에 적응한 눈을 보호 |
| **AR 모드 (베타)** | 뒷면 카메라 영상 위에 별·별자리를 겹쳐 표시 |
| **오프라인** | 한 번 열어 두면 인터넷 없이 실행. 새 버전이 나오면 화면에서 안내 |
| **언어** | 한국어 외 7개 언어 |

---

## 🧪 리뉴얼 버전 (BETA)

화면을 새로 디자인한 다음 버전 **ASTROHOPPER_BIH** 를 미리 써 볼 수 있습니다.

### [▶ 리뉴얼 BETA 열기](https://bih-lab.github.io/Astrohopper_BIH.ver/test.html)

<img src="manual/img/beta.jpg" width="220" align="right" alt="리뉴얼 베타 화면">

- **달라진 점**: 새 별지도와 버튼 배치, 낮·사진 성도·밤 화면 색 (사진 성도는 실제 밤하늘 사진이 배경), 검색과 관측 가이드를 한곳에 모은 **FIND** 화면
- **같은 점**: 센서와 정렬 계산은 지금 앱과 같습니다. 정렬 순서도 **ALIGN** → 별 탭 → **CONFIRM** 으로 같습니다.
- **한국어로 바꾸기**: 처음에는 영어로 열립니다. 오른쪽 위 설정 버튼 → **Language** → **한국어**
- 설정은 지금 앱과 따로 저장되므로, 써 봐도 지금 앱의 설정은 바뀌지 않습니다.

> ⚠️ **테스트 중인 버전(0.0.1)** 입니다. 예고 없이 바뀔 수 있고 **오프라인 실행을 지원하지 않습니다.** 실제 관측에는 [지금 앱(v45)](https://bih-lab.github.io/Astrohopper_BIH.ver/)을 권장합니다. 사용 설명서도 지금 앱 기준입니다.

써 보고 불편한 점은 [Issues](https://github.com/BIH-Lab/Astrohopper_BIH.ver/issues)에 **BETA** 라고 적어 알려 주세요.

<br clear="right">

---

## 원본 AstroHopper와 달라진 점

Artyom Beilis의 [AstroHopper](https://github.com/artyom-beilis/skyhopper)를 바탕으로, 학교 현장과 실제 관측에서 나온 문제를 고쳐 온 버전입니다.

| 구분 | 원본 AstroHopper | AstroHopper KR |
|---|---|---|
| **정렬 방식** | 하늘 기준으로 방위·고도 차이를 보정. 휴대폰이 틀어져 붙어 있으면 멀리 돌릴수록 오차가 커짐 | 휴대폰을 붙인 각도 자체를 보정. 적도의처럼 휴대폰이 크게 기울어도 맞음 |
| **여러 번 정렬** | 다시 정렬하면 이전 정렬을 버림 | 정렬이 쌓여 점점 정확해지고, 잘못 넣은 정렬은 취소 가능 |
| **나침반이 불안정할 때** | 수동 모드에서 휴대폰을 돌려도 화면이 따라오지 않음 | 자이로로 따라가고 드래그로 보정. 나침반 신호가 끊기면 자동 전환 |
| **관측 대상 찾기** | 이름 검색 | 이름 검색 + 관측 가이드, 실제 사진 미리보기, 텔라드 링 |
| **AR 모드** | 없음 | 카메라 영상 위에 별·별자리 표시 (베타) |
| **화면 안정성** | — | 센서 떨림 완화, 천정 근처와 정렬 해제 때 화면 튐 방지 |
| **언어·안내** | 영어 등 | 한국어 화면, 빠른 시작 안내, [한국어 사용 설명서](manual/) |
| **설치·호환** | — | 홈 화면 앱·오프라인·새 버전 안내, 삼성 인터넷·Firefox·iOS Safari 문제 수정 |

정렬 계산은 바꿀 때마다 수치 시뮬레이션으로 먼저 확인했습니다(`tools/`).

---

## 홈 화면에 설치

| 환경 | 방법 |
|---|---|
| 안드로이드 Chrome | 메뉴(⋮) → **앱 설치** 또는 **홈 화면에 추가** |
| 삼성 인터넷 | 메뉴(≡) → **홈 화면에 추가** |
| 아이폰 · 아이패드 Safari | 공유 버튼(□↑) → **홈 화면에 추가** |

관측 가이드의 사진 미리보기와 위키 설명은 인터넷 연결이 필요하고, 나머지 기능은 모두 오프라인에서 동작합니다.

---

## 저장소 구성

```
index.html          앱 본체 (원본 기반, 인라인 JS/CSS + 한국어 번역·개선)
test.html           리뉴얼 BETA (tools/bih/에서 자동 생성, 직접 고치지 않음)
js/guide.js         관측 가이드 패널 · DSS2 미리보기
js/telrad.js        텔라드 링 표시
js/ar.js            AR 모드 (카메라 영상 + 원근 투영)
js/inapp.js         카카오톡 등 앱 안에서 열렸을 때 외부 브라우저 안내
service-worker.js   오프라인 캐시 · 업데이트
manifest.json       홈 화면 앱(PWA) 정보
manual/             사용 설명서 (README.md: GitHub용, index.html: 웹용) + 화면 캡처
docs/               검토 보고서 · 인수인계 문서 (HANDOFF_v41, v42 …)
tools/              정렬 시뮬레이터 · 정렬 검증 스크립트 · 리뉴얼 BETA 소스(bih/)
```

`main` 브랜치에 push하면 GitHub Actions가 GitHub Pages로 자동 배포합니다. 앱을 수정할 때는 `service-worker.js`의 `CACHE_NAME`과 `index.html`의 `KR_BUILD` 버전을 함께 올려야 설치된 앱에도 새 버전이 반영됩니다.

**계획 중**: OnStep 연동(리모컨 구동) — [검토 보고서](docs/review_2026-11_roadmap.md)

---

## 데이터 출처

앱에 들어 있는 자료가 어디서 왔고 무엇을 고쳤는지 적습니다. 자료를 바꾸면 이 표도 함께 고칩니다.

| 자료 | 기존 앱 (index.html) | 리뉴얼 BETA (test.html) |
|---|---|---|
| 성운·성단·은하 | [OpenNGC](https://github.com/mattiaverga/OpenNGC) (CC BY-SA 4.0), 원본 앱이 변환한 그대로 | 같은 목록을 바로잡은 것 ([catalog.js](tools/bih/catalog.js)) |
| 별 위치·밝기 | 원본 앱의 목록 ([Western Constellations Atlas of Space](https://github.com/eleanorlutz/western_constellations_atlas_of_space), Eleanor Lutz, GPL) | 같음. [HYG Database](https://github.com/astronexus/HYG-Database) v4.1 (CC BY-SA 4.0)과 대조 |
| 별 이름 | 원본 앱의 목록 | [IAU 별 이름 목록](https://www.pas.rochester.edu/~emamajek/WGSN/IAU-CSN.txt)과 HYG에 맞춰 18개 수정 |
| 별 기호(α, β…)·색 | — | HYG Database |
| 별자리 이름 | 원본 앱의 목록 | [IAU 88개 별자리](https://www.iau.org/Iau/Science/What-we-do/The-Constellations) 기준 |
| 별자리 선 | Western Constellations Atlas of Space | [Stellarium](https://github.com/Stellarium/stellarium/tree/master/skycultures/modern) 기본 선 (modern, CC BY-SA 4.0). IAU는 별자리 이름과 경계만 정하며 공식 선은 없음 |
| 한글 이름 | — | 직접 정리 ([names_ko.js](tools/bih/names_ko.js)). 별자리는 [위키백과](https://ko.wikipedia.org/wiki/별자리)와 대조 |
| 사진 성도 배경 | — | [NOIRLab/NSF/AURA/E. Slawik/M. Zamani](https://noirlab.edu/public/images/noirlab2430b/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), 크기·밝기 조정과 분할 |
| 미리보기 사진 | DSS2 ([CDS hips2fits](https://alasky.cds.unistra.fr/hips-image-services/hips2fits), [NASA SkyView](https://skyview.gsfc.nasa.gov/)) | 같음 |

**리뉴얼 BETA에서 바로잡은 것** (규칙은 [make_catalog.py](tools/bih/make_catalog.py)): 적위 부호가 사라진 천체 45개의 위치, OpenNGC의 V등급과 크게 다른 밝기, 별 이름, 별자리 철자와 이름표 위치, 잘못 붙거나 빠진 영어 이름. NGC 253(7.6등급, NASA)과 NGC 4565(9.6등급, [NGC/IC Project](https://ngcicproject.observers.org/NGC/NGC_45xx/NGC_4565.htm))의 밝기는 OpenNGC 대신 다른 자료를 따랐습니다.

**리뉴얼 BETA에 새로 넣은 주요 천체 23개**: 메시에·콜드웰 목록과 쌍안경 추천 대상 가운데 빠져 있던 것과 유명한 성운입니다. 위치와 크기는 OpenNGC(부록 포함)를 따랐고, NGC 6885는 SIMBAD, 페르세우스 알파 성단(Mel 20)은 [위키백과](https://en.wikipedia.org/wiki/Alpha_Persei_Cluster)를 참고했습니다. OpenNGC에 밝기가 없으면 [콜드웰 목록](https://en.wikipedia.org/wiki/Caldwell_catalogue)과 위키백과의 값을 썼고, 믿을 만한 값이 없는 성운 11개는 "밝기 정보 없음"으로 표시합니다. M40은 [두 별의 밝기](https://en.wikipedia.org/wiki/Winnecke_4)를 합친 값입니다.

**실제로 있는 천체인지 대조** (2026-12-31): 성운·성단·은하를 전문 데이터베이스 [SIMBAD](https://simbad.cds.unistra.fr/simbad/)(CDS, Strasbourg)와 하나씩 비교했습니다. NGC·IC·메시에 번호가 아닌 8개(히아데스, 말머리성운 등)는 SIMBAD 접속 장애로 아직 비교하지 못했습니다. 천체별 결과는 [catalog_check.csv](tools/bih/catalog_check.csv)에 있습니다. This research has made use of the SIMBAD database, operated at CDS, Strasbourg, France.

---

## 원본 프로젝트와 라이선스

- **AstroHopper** (구 SkyHopper) — © Artyom Beilis, GPL-3.0
  원본 앱: https://artyom-beilis.github.io/astrohopper.html · 원본 소스: https://github.com/artyom-beilis/skyhopper
- 쓰인 자료의 출처: [데이터 출처](#데이터-출처)

이 저장소도 **GPL-3.0** 입니다([LICENSE](LICENSE)). 소스를 공개하는 조건으로 자유롭게 사용·수정·배포할 수 있으며, 원본 저작권 표시를 유지해야 합니다.
