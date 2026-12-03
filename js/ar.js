/**
 * AstroHopper KR — AR 모드 (AHAR 모듈)
 *
 * 후면 카메라 영상 위에 별지도를 겹쳐 보여 준다.
 *  - 시선: 폰 뒷면 카메라(기기 −Z). 화면 기울기(roll)도 폰을 그대로 따라감.
 *    (망원경 모드는 폰 위쪽 끝(+Y)이 시선이고 화면을 수평으로 유지)
 *  - 투영: 카메라와 같은 원근(핀홀) 투영. 시야각(세로)은 기종마다 달라 −/+ 로 1°씩 보정, 저장.
 *  - 정렬: 손에 들고 쓰므로 별 탭 정렬 대신 "드래그로 맞추고 → 정렬 버튼으로 고정".
 *    드래그 = 좌우(방위)·위아래(기울기) 보정, 정렬 = 그 상태로 고정(이후 방위는 자이로로 따라가 나침반 흔들림 무시).
 *    고정 상태에서 정렬을 다시 누르면 풀려서 다시 맞출 수 있다.
 *  - 야간 모드: 영상을 흑백→빨간색으로, 밝기 낮춤.
 *  - 앱이 백그라운드로 가면 카메라를 끄고, 돌아오면 다시 켠다.
 *
 * index.html 연결 지점: getCameraRays(), xyzTo2d(), plotStars() 배경, incFOV/decFOV, updateFOV, switchNightMode
 */
const AHAR = (() => {
    'use strict';

    const FOV_KEY = 'kr_ar_fov';
    const DEFAULT_FOV = 68;          // 대부분 폰 기본(1x) 카메라의 긴 변 화각(26mm 환산 ≈ 69°)
    const MIN_FOV = 30, MAX_FOV = 100;

    let on = false;
    let stream = null;
    let video = null, tint = null;
    let savedFov = null;              // AR 들어가기 전 시야(나올 때 복원)
    let arFov = DEFAULT_FOV;
    let yawOff = 0, pitchOff = 0;    // 드래그 보정값(도)
    let lockNoGyro = false;          // 자이로 방위가 없는 기기에서의 고정 상태
    try { const v = parseFloat(localStorage.getItem(FOV_KEY)); if (v >= MIN_FOV && v <= MAX_FOV) arFov = v; } catch (e) {}

    function t(s) { return typeof window._tr === 'function' ? window._tr(s) : s; }

    function ensureElements() {
        if (video) return;
        video = document.createElement('video');
        video.id = 'ar_video';
        video.setAttribute('playsinline', '');
        video.setAttribute('muted', '');
        video.muted = true;
        video.autoplay = true;
        video.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;object-fit:cover;z-index:-3;display:none;pointer-events:none;background:#000';
        // 야간 모드용 빨간 막(흑백 영상 × 빨강 = 빨간 단색)
        tint = document.createElement('div');
        tint.id = 'ar_tint';
        tint.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;z-index:-2;display:none;pointer-events:none;background:#ff0000;mix-blend-mode:multiply';
        document.body.appendChild(video);
        document.body.appendChild(tint);
    }

    function isNight() {
        return typeof global_style !== 'undefined' && typeof global_night_style !== 'undefined' && global_style === global_night_style;
    }

    function updateFilter() {
        if (!video) return;
        const night = on && isNight();
        // 별·글자가 잘 보이도록 영상은 항상 조금 어둡게
        video.style.filter = night ? 'grayscale(1) brightness(0.45) contrast(1.2)' : 'brightness(0.7)';
        tint.style.display = night ? 'block' : 'none';
    }

    function setChecked(v) {
        const cb = document.getElementById('AR_checked');
        if (cb) cb.checked = v;
    }

    function message(msg) {
        // 정렬 상태 칸을 빌려 짧게 안내(다음 상태 변경 때 자연스럽게 사라짐)
        const el = document.getElementById('alignment');
        if (el) el.innerHTML = msg;
    }

    async function startCamera() {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error('unsupported');
        }
        ensureElements();
        stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        video.srcObject = stream;
        video.style.display = 'block';
        try { await video.play(); } catch (e) { /* iOS: autoplay+muted+playsinline이면 대부분 재생됨 */ }
    }

    function stopCamera() {
        if (stream) {
            stream.getTracks().forEach(tr => { try { tr.stop(); } catch (e) {} });
            stream = null;
        }
        if (video) {
            video.srcObject = null;
            video.style.display = 'none';
        }
        if (tint) tint.style.display = 'none';
    }

    // 망원경 모드 ↔ AR 모드는 시선 축이 달라 기존 정렬이 맞지 않으므로 정렬만 해제(선택한 대상은 유지)
    function resetAlignment() {
        if (typeof setUseGyro === 'function') setUseGyro(false);
        if (typeof global_align_index !== 'undefined') global_align_index = -1;
        if (typeof clearAlignRecords === 'function') clearAlignRecords(); // KR v41: 정렬 기록도 비움
        if (typeof selectTarget === 'function' && typeof global_expecting_select !== 'undefined'
            && global_expecting_select !== selectTarget) {
            global_expecting_select = selectTarget;
            const cd = document.getElementById('countdown');
            if (cd) cd.innerHTML = '';
        }
        if (typeof global_smooth_fwd !== 'undefined') global_smooth_fwd = null;
        smoothTop = null;
        yawOff = 0; pitchOff = 0; lockNoGyro = false;
    }

    function showAdjustHint() {
        if (typeof setUseGyro === 'function') setUseGyro(false, t('Drag to match, then Align'), '↔');
    }

    function isLocked() { return on && ((typeof global_use_gyro !== 'undefined' && global_use_gyro) || lockNoGyro); }

    // 정렬 버튼 (AR): 고정 ↔ 고정 해제
    function alignPress() {
        if (!on) return false;
        if (isLocked()) {
            lockNoGyro = false;
            showAdjustHint();          // 다시 드래그로 맞추기
            return true;
        }
        if (typeof global_gyro_yaw_ok !== 'undefined' && global_gyro_yaw_ok) {
            // 지금 보이는 그대로 고정: 정렬 행렬은 단위행렬, 이후 방위는 자이로(+차이값)로
            global_align_matrix = matEye();
            global_align_index = -1;
            gdata.alpha_diff = currentYaw() - gdata.alpha_gyro;
            setUseGyro(true);
        } else {
            lockNoGyro = true;
            setUseGyro(false, t('Aligned'), '✓');
        }
        return true;
    }

    // 드래그 보정 (고정 전에만). 손가락을 따라 별이 움직이도록
    function drag(prev, cur) {
        if (!on || isLocked()) return;
        const ppd = pxPerDeg(canvas.width, canvas.height);
        // 방위 회전은 고도가 높을수록 화면에서 덜 움직이므로 cos(고도)로 나눠 손가락과 같은 거리만큼 움직이게
        const f = getCameraRays()[2];
        const c = Math.max(0.2, Math.sqrt(f[0] * f[0] + f[1] * f[1]));
        yawOff   += (cur.x - prev.x) / ppd / c;
        pitchOff  = Math.max(-30, Math.min(30, pitchOff - (cur.y - prev.y) / ppd));
    }

    // 벡터 v를 단위축 k 주위로 a(도) 회전 (로드리게스)
    function rot(v, k, a) {
        const r = a * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
        const kv = crossProd(k, v), kd = k[0] * v[0] + k[1] * v[1] + k[2] * v[2];
        return [v[0] * c + kv[0] * s + k[0] * kd * (1 - c),
                v[1] * c + kv[1] * s + k[1] * kd * (1 - c),
                v[2] * c + kv[2] * s + k[2] * kd * (1 - c)];
    }

    async function enable() {
        if (on) return;
        try {
            await startCamera();
        } catch (e) {
            stopCamera();
            setChecked(false);
            const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
            alert(denied ? t('Camera permission was denied. Allow camera access for this site and try again.')
                         : t('Camera is not available on this device or browser.'));
            return;
        }
        on = true;
        savedFov = global_fov;
        global_fov = arFov;
        if (typeof updateFOV === 'function') updateFOV();
        resetAlignment();
        showAdjustHint();
        updateFilter();
        setChecked(true);
        document.body.classList.add('kr_ar_on');
    }

    function disable() {
        if (!on) { stopCamera(); setChecked(false); return; }
        on = false;
        stopCamera();
        if (savedFov !== null) global_fov = savedFov;
        savedFov = null;
        if (typeof updateFOV === 'function') updateFOV();
        resetAlignment();
        setChecked(false);
        document.body.classList.remove('kr_ar_on');
    }

    function toggle(v) { return v ? enable() : disable(); }

    // ── 시야(화각) 보정 ───────────────────────────────────────────────
    function adjustFov(delta) {
        arFov = Math.max(MIN_FOV, Math.min(MAX_FOV, Math.round(global_fov) + delta));
        global_fov = arFov;
        if (typeof updateFOV === 'function') updateFOV();   // → onFovChanged()에서 저장
    }

    function onFovChanged() {
        if (!on) return;
        const v = Math.max(MIN_FOV, Math.min(MAX_FOV, global_fov));
        if (v !== global_fov) global_fov = v;
        arFov = v;
        try { localStorage.setItem(FOV_KEY, String(v)); } catch (e) {}
    }

    // ── 카메라 방향 (정렬 전) ─────────────────────────────────────────
    // M: 기기 좌표 → 동·북·위(ENU) 회전 행렬. 반환 [top, lft, fwd]
    let smoothTop = null, smoothTopTs = 0;
    function smoothVec(raw) {
        const now = performance.now();
        const len = Math.hypot(raw[0], raw[1], raw[2]);
        if (!(len > 0)) return smoothTop || raw;
        raw = [raw[0] / len, raw[1] / len, raw[2] / len];
        if (!smoothTop) { smoothTop = raw; smoothTopTs = now; return raw; }
        const dt = now - smoothTopTs; smoothTopTs = now;
        const dot = raw[0] * smoothTop[0] + raw[1] * smoothTop[1] + raw[2] * smoothTop[2];
        if (dot < 0.966 || dt > 500) { smoothTop = raw; return raw; }
        const k = 1 - Math.exp(-Math.max(dt, 0) / (typeof global_smooth_tau_ms !== 'undefined' ? global_smooth_tau_ms : 70));
        const v = [smoothTop[0] + (raw[0] - smoothTop[0]) * k, smoothTop[1] + (raw[1] - smoothTop[1]) * k, smoothTop[2] + (raw[2] - smoothTop[2]) * k];
        const vl = Math.hypot(v[0], v[1], v[2]);
        smoothTop = [v[0] / vl, v[1] / vl, v[2] / vl];
        return smoothTop;
    }

    function rays(M) {
        const fwd = smoothForward(mvec(M, [0, 0, -1]));     // 뒷면 카메라 방향
        let top = smoothVec(mvec(M, [0, 1, 0]));            // 화면 위쪽
        let lft = crossProd(top, fwd);                      // 화면 왼쪽 (= top × fwd)
        const ll = Math.hypot(lft[0], lft[1], lft[2]);
        if (!(ll > 1e-6)) lft = crossProd([0, 0, 1], fwd);
        const l2 = Math.hypot(lft[0], lft[1], lft[2]) || 1;
        lft = [lft[0] / l2, lft[1] / l2, lft[2] / l2];
        top = crossProd(fwd, lft);                          // 직교 보정
        let f = fwd;
        if (pitchOff) { f = rot(f, lft, pitchOff); top = rot(top, lft, pitchOff); }
        if (yawOff) { const up = [0, 0, 1]; f = rot(f, up, yawOff); top = rot(top, up, yawOff); lft = rot(lft, up, yawOff); }
        return [top, lft, f];
    }

    // ── 원근 투영 한계값: 화면 가장자리의 tan(반각) ────────────────────
    function projLimits(w, h) {
        const half = Math.tan(global_fov * Math.PI / 360);
        const ratio = w / h;
        return ratio < 1 ? { x: half * ratio, y: half } : { x: half, y: half / ratio };
    }

    // 화면 가운데 기준 1°당 픽셀 수 (텔라드 링 크기 계산용)
    function pxPerDeg(w, h) {
        const lim = projLimits(w, h);
        return (h / 2) / lim.y * Math.PI / 180;
    }

    // 백그라운드 → 카메라 끔(배터리), 복귀 → 다시 켬
    document.addEventListener('visibilitychange', () => {
        if (!on) return;
        if (document.visibilityState === 'hidden') {
            stopCamera();
        } else {
            startCamera().then(updateFilter).catch(() => disable());
        }
    });

    return {
        active: () => on,
        toggle, enable, disable,
        rays, projLimits, pxPerDeg, drag, alignPress,
        adjustFov, onFovChanged, updateFilter,
    };
})();
