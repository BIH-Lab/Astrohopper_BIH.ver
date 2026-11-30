# AstroHopper KR (아스트로호퍼)

스마트폰을 망원경에 붙여 천체를 찾아가는 **한국어 스타 호핑 도우미** 웹 앱입니다.
망원경이 지금 하늘의 어디를 보고 있는지 별지도로 보여 주고, 원하는 천체까지 **어느 쪽으로 몇 도** 움직이면 되는지 알려 줍니다.

<p>
<a href="https://bih-lab.github.io/Astrohopper_BIH.ver/"><b>▶ 앱 바로 열기</b></a> &nbsp;·&nbsp;
<a href="manual/"><b>📖 사용 설명서</b></a> &nbsp;·&nbsp;
<a href="https://github.com/BIH-Lab/Astrohopper_BIH.ver/issues">문제 알리기</a>
</p>

| 별지도 | 정렬 | 방향 안내 | 관측 가이드 |
|:---:|:---:|:---:|:---:|
| <img src="manual/img/main.jpg" width="190"> | <img src="manual/img/align_3.jpg" width="190"> | <img src="manual/img/target.jpg" width="190"> | <img src="manual/img/guide_preview.jpg" width="190"> |

설치나 가입 없이 휴대폰 브라우저에서 바로 쓸 수 있고, 홈 화면에 추가하면 앱처럼 전체 화면으로 열리며 **인터넷이 없는 관측지에서도** 동작합니다.

---

## 이렇게 씁니다

1. 휴대폰을 **경통과 나란히**, 휴대폰 위쪽 끝이 망원경 방향을 향하게 붙입니다.
2. 앱을 열고 **위치·센서 권한**을 허용합니다. 아이폰은 *기기 방향 센서 활성화* 버튼을 누릅니다.
3. 밝은 별을 망원경 가운데에 넣고 **정렬** → 지도에서 그 별을 탭합니다.
4. 보고 싶은 천체를 **탭·검색**하거나 **가이드 ▲** 목록에서 고릅니다.
5. 화면의 초록 선과 **Up/Down · Left/Right 각도**가 0°가 되도록 망원경을 움직입니다.

자세한 내용과 화면별 설명은 **[사용 설명서](manual/)** 를 보세요.

---

## 주요 기능

| 기능 | 설명 |
|---|---|
| **한국어 화면** | 버튼·메뉴·안내 전체 한국어. 영어 등 7개 언어 전환 가능 |
| **정렬 1회로 보정** | 밝은 별 하나로 휴대폰 장착 각도와 나침반 오차를 한 번에 보정 |
| **방향 안내** | 선택한 천체까지 초록 선과 위아래·좌우 각도로 안내 |
| **관측 가이드** | 지금 보는 곳 주변의 성단·성운·은하 목록. 반경·한계등급·종류 필터, 거리순·밝기순 정렬, 고도 20° 미만은 흐리게 표시 |
| **DSS2 미리보기** | 목록에서 🔭를 누르면 실제 하늘 사진을 **같은 시야(30′/1°/2°)** 로 보여 줘 대상의 크기를 비교 가능. 컬러(CDS) 우선, 안 되면 흑백(NASA SkyView)으로 자동 전환 |
| **텔라드 링** | 0.5°·2°·4° 링을 화면에 표시 |
| **📷 AR 모드 (베타)** | 후면 카메라 영상 위에 별·별자리를 겹쳐 표시. 폰을 하늘에 들고 별 이름 확인, 화각 보정·1성 정렬·야간 빨간 화면 지원 |
| **나침반 · 손바닥 모드** | 나침반이 불안정하면 자이로 + 손가락 드래그(상하좌우)로 방향을 맞추는 손바닥 모드. 나침반 신호가 끊기면 자동으로 자이로로 전환 |
| **야간 모드** | 화면 전체를 빨간색으로 바꿔 암적응 보호, 화면 켜짐 유지 |
| **앱 설치 · 오프라인** | 홈 화면에 추가해 앱처럼 사용(PWA). 한 번 열면 오프라인 실행, 새 버전이 나오면 화면 위에 업데이트 안내 |

**지원 환경**: 안드로이드 Chrome · 삼성 인터넷 · Firefox, 아이폰·아이패드 Safari (홈 화면 앱 포함)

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
js/guide.js         관측 가이드 패널 · DSS2 미리보기
js/telrad.js        텔라드 링 표시
js/ar.js            AR 모드 (카메라 영상 + 원근 투영)
service-worker.js   오프라인 캐시 · 업데이트
manifest.json       홈 화면 앱(PWA) 정보
manual/             사용 설명서 (README.md: GitHub용, index.html: 웹용) + 화면 캡처
docs/               검토 보고서 · 계획서
```

`main` 브랜치에 push하면 GitHub Actions가 GitHub Pages로 자동 배포합니다. 앱을 수정할 때는 `service-worker.js`의 `CACHE_NAME`과 `index.html`의 `KR_BUILD` 버전을 함께 올려야 설치된 앱에도 새 버전이 반영됩니다.

**계획 중**: 적도의 모드(극축 정렬), 시작 화면 — [검토 보고서](docs/review_2026-11_roadmap.md)

---

## 원본 프로젝트와 라이선스

- **AstroHopper** (구 SkyHopper) — © Artyom Beilis, GPL-3.0
  원본 앱: https://artyom-beilis.github.io/astrohopper.html · 원본 소스: https://github.com/artyom-beilis/skyhopper
- 별자리 선: [Western Constellations Atlas of Space](https://github.com/eleanorlutz/western_constellations_atlas_of_space) (Eleanor Lutz)
- 성운·성단·은하 목록: [OpenNGC](https://github.com/mattiaverga/OpenNGC)
- 미리보기 사진: DSS2 — [CDS hips2fits](https://alasky.cds.unistra.fr/hips-image-services/hips2fits), [NASA SkyView](https://skyview.gsfc.nasa.gov/)

이 저장소도 **GPL-3.0** 입니다([LICENSE](LICENSE)). 소스를 공개하는 조건으로 자유롭게 사용·수정·배포할 수 있으며, 원본 저작권 표시를 유지해야 합니다. 상업적 판매는 하지 않습니다.
