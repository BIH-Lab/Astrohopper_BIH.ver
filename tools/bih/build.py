# index.html(원본 엔진) + tools/bih/* (새 화면) → test.html
# 사용법: python tools/bih/build.py
import os, re
H = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(H, '..', '..')
VERSION = '0.0.0'
rd = lambda *p: open(os.path.join(*p), encoding='utf-8-sig').read()
src = rd(ROOT, 'index.html')
body = src[src.index('<body>'):]
engine = body[body.index('<script>'):body.index('<script src="js/guide.js">')]
def sub(a, b, n=1):
    global engine
    assert engine.count(a) == n, (engine.count(a), a)
    engine = engine.replace(a, b)
sub('window.localStorage', 'krStore', engine.count('window.localStorage'))          # 배포 중인 앱의 설정과 섞이지 않게
for ev in ('touchstart', 'touchend', 'touchcancel', 'touchmove'): sub(f"document.body.addEventListener('{ev}'", f"canvas.addEventListener('{ev}'")
sub("document.body.addEventListener('click',selectionEvent);\n", '')               # 새 화면에서 처리
sub('setTimeout(plotStars,1000)', 'setTimeout(function() { plotStars(); },0)')
sub("canvas.width = document.body.clientWidth;\ncanvas.height = document.body.clientHeight;\nupdateSafeBottom();\nwindow.addEventListener('resize', updateSafeBottom);\n", '')
sub("configureCheckboxOption('align_dso_checked',false", "configureCheckboxOption('align_dso_checked',true")
sub("configureCheckboxOption('SWL_checked',false", "configureCheckboxOption('SWL_checked',true")
sub("configureValueOption('lang_select','ko'", "configureValueOption('lang_select','en'")   # 영어가 기본
engine, k = re.subn(r"var KR_BUILD = 'v\d+';", f"var KR_BUILD = '{VERSION}';", engine); assert k == 1; sub("'KR ' + KR_BUILD", 'KR_BUILD', 2)
# 정렬돼 있으면 ↶ 를 항상 보인다. 원본은 기록이 없으면(별이 20° 넘게 어긋난 정렬, 정렬 뒤 위치가 잡힘) 숨겨서 취소할 수 없었다
sub("global_use_gyro && global_align_pose && global_align_obs.length > 0 &&", "global_use_gyro &&")
sub("if(!global_use_gyro || !global_align_pose || global_align_obs.length == 0 || global_align_undone)", "if(!global_use_gyro || (global_align_obs.length > 0 && global_align_undone))")
sub("if(!global_use_gyro || !global_align_pose)\n", "if(!global_use_gyro)\n")
# 최신 Chrome에도 requestPermission이 생겨 원본이 iPhone으로 착각한다(나침반을 못 씀) → 절대 방위 이벤트가 있으면 안드로이드 방식으로 바로 시작
sub("""	if (typeof window.DeviceOrientationEvent.requestPermission === 'function') {
		document.getElementById("allow_orientation").style.display='inline';
	}""", """	var DOE = window.DeviceOrientationEvent, ask = DOE && typeof DOE.requestPermission === 'function';
	if (ask && 'ondeviceorientationabsolute' in window) {
		setupOrientationEvents();
		var need = function() { setTimeout(function() { // 센서 값이 이미 들어오고 있거나 컴퓨터면 묻지 않는다
			if(!global_sensor_count && !global_gyro_yaw_ok && navigator.maxTouchPoints > 0) document.getElementById("allow_orientation").style.display='inline';
		},1500); };
		try { DOE.requestPermission().then(function(r) { if(r != 'granted') need(); }).catch(need); } catch(e) { need(); }
	}
	else if (ask) {
		document.getElementById("allow_orientation").style.display='inline';
	}""")
sub("""			setupiOSOrientationEvents();
		}
	})
	.catch(console.error)""", """			if(!('ondeviceorientationabsolute' in window)) setupiOSOrientationEvents();
		}
		else document.getElementById("allow_orientation").style.display='none'; // 거절해도 손으로 움직여 쓸 수 있게
	})
	.catch(console.error)""")
i = engine.index('window.addEventListener("load", () => {\n        if ("serviceWorker"'); j = engine.index('</script>', i)
engine = engine[:i] + engine[j:]                                                   # 테스트판은 서비스워커를 등록하지 않음
ar = rd(ROOT, 'js', 'ar.js')
for a, b, n in (("document.body.appendChild(video)", "document.getElementById('chart').prepend(video)", 1), ("document.body.appendChild(tint)", "video.after(tint)", 1),
                ("position:fixed", "position:absolute", 2), ("pxPerDeg(canvas.width, canvas.height)", "pxPerDeg(canvas.clientWidth, canvas.clientHeight)", 1), ("localStorage.", "krStore.", 2)):
    assert ar.count(a) == n, (ar.count(a), a); ar = ar.replace(a, b)
FONTS = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@400;500;700&family=Saira+Semi+Condensed:wght@600&display=swap'
out = f'''<!DOCTYPE html>
<!--
  ASTROHOPPER_BIH {VERSION}
  Based on AstroHopper (C) Artyom Beilis, https://github.com/artyom-beilis/skyhopper  GPL-3.0
  Modified by BIH Lab, 2026: new user interface, English and Korean, alignment stacking.
  이 파일은 tools/bih/build.py 가 만듭니다. 직접 고치지 말고 tools/bih/ 의 원본을 고친 뒤 다시 만드세요.
-->
<html lang="en" data-mode="dusk">
<head>
<meta charset="UTF-8">
<title>ASTROHOPPER_BIH {VERSION}</title>
<meta name="robots" content="noindex">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="icon" href="icons/icon-192.png">
<link rel="stylesheet" href="{FONTS}">
<style>
{rd(H, 'ui.css')}</style>
<script>
// 이 앱만의 저장 공간: 같은 주소의 기존 앱과 설정을 나눠 쓰지 않도록 이름 앞에 표시를 붙인다
var krStore = {{
	getItem: function(k) {{ try {{ return localStorage.getItem('bih:' + k); }} catch(e) {{ return null; }} }},
	setItem: function(k,v) {{ try {{ localStorage.setItem('bih:' + k,v); }} catch(e) {{}} }}
}};
</script>
</head>
<body>
{rd(H, 'ui.html')}
<script>
{rd(H, 'sky_data.js')}{rd(H, 'names_ko.js')}{rd(H, 'lang_ko.js')}</script>
{engine.rstrip()}
<script>
{ar}</script>
<script>
{rd(H, 'ui.js')}</script>
</body>
</html>
'''
open(os.path.join(ROOT, 'test.html'), 'w', encoding='utf8', newline='\n').write(out)
ids = re.findall(r'\bid="([^"]+)"', rd(H, 'ui.html')); dup = {x for x in ids if ids.count(x) > 1}; assert not dup, dup
need = set(re.findall(r"getElementById\([\"']([^\"']+)[\"']\)", engine + ar + rd(H, 'ui.js'))) | set(re.findall(r"\$\('([^']+)'\)", rd(H, 'ui.js')))
print('test.html', len(out) // 1024, 'KB / 없는 요소:', sorted(need - set(ids)))
