/**
 * AstroHopper KR — 인앱 브라우저 안내
 *
 * 카카오톡·네이버 앱 등의 안에서 링크를 열면 홈 화면 설치가 안 되고,
 * 방향 센서·카메라(AR) 권한이 막힐 수 있다. 이때만 외부 브라우저로 여는 안내를 띄운다.
 *  - 카카오톡: 전용 주소(kakaotalk://web/openExternal), 라인: openExternalBrowser=1
 *  - 그 밖의 안드로이드 앱: intent 주소로 기본 브라우저 열기
 *  - 그 밖의 아이폰 앱: 앱에서 Safari를 직접 열 방법이 없어 주소 복사
 * 닫으면 이번 접속 동안 다시 나오지 않는다.
 */
const AHInApp = (() => {
    'use strict';

    const KEY = 'kr_inapp_closed';

    function t(s) { return typeof window._tr === 'function' ? window._tr(s) : s; }

    function detect(ua) {
        if (/KAKAOTALK/i.test(ua)) return 'kakao';
        if (/\bLine\//i.test(ua)) return 'line';
        if (/NAVER\(inapp|DaumApps|\bBAND\/|Instagram|FBAN|FBAV|FB_IAB|everytimeApp/i.test(ua)) return 'other';
        if (/Android/.test(ua) && /; wv\)/.test(ua)) return 'other';     // 그 밖의 안드로이드 앱 속 화면
        return null;
    }

    function isAndroid(ua) { return /Android/i.test(ua); }

    // 외부 브라우저로 여는 주소. 방법이 없으면 null
    function externalUrl(kind, ua, href) {
        if (kind === 'kakao') return 'kakaotalk://web/openExternal?url=' + encodeURIComponent(href);
        if (kind === 'line') {
            const u = new URL(href);
            u.searchParams.set('openExternalBrowser', '1');
            return u.href;
        }
        if (isAndroid(ua)) {
            return 'intent://' + href.replace(/^https?:\/\//, '').replace(/#.*$/, '')
                 + '#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end';
        }
        return null;
    }

    function copyText(text) {
        const legacy = () => {
            const a = document.createElement('textarea');
            a.value = text;
            a.style.cssText = 'position:fixed;left:0;top:0;opacity:0';
            document.body.appendChild(a);
            a.select();
            a.setSelectionRange(0, text.length);
            let ok = false;
            try { ok = document.execCommand('copy'); } catch (e) {}
            a.remove();
            return ok;
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text).then(() => true, legacy);
        }
        return Promise.resolve(legacy());
    }

    function show(kind) {
        if (document.getElementById('kr_inapp')) return;
        const url = externalUrl(kind, navigator.userAgent, location.href);
        const box = document.createElement('div');
        box.id = 'kr_inapp';
        box.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(24mm + env(safe-area-inset-bottom, 0px));'
            + 'z-index:190;width:84%;max-width:420px;box-sizing:border-box;background:black;color:red;border:2px solid red;'
            + 'border-radius:2mm;padding:3mm;font-size:4mm;line-height:1.5;text-align:center;word-break:keep-all';
        ['click', 'touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(ev =>
            box.addEventListener(ev, e => e.stopPropagation()));

        const msg = document.createElement('div');
        msg.textContent = t(url ? 'Sensors, camera and install may not work inside this app.'
                                : 'Sensors, camera and install may not work inside this app. Copy the link and open it in Safari.');
        const row = document.createElement('div');
        row.style.cssText = 'margin-top:2mm;display:flex;flex-wrap:wrap;gap:2mm;justify-content:center';

        const main = document.createElement('button');
        main.id = 'kr_inapp_open';
        main.style.cssText = 'font-size:4mm;padding:0 3mm';
        main.textContent = t(url ? 'Open in browser' : 'Copy link');
        main.addEventListener('click', () => {
            if (url) { location.href = url; return; }
            copyText(location.href).then(ok => { main.textContent = ok ? t('Link copied') : location.href; });
        });

        const close = document.createElement('button');
        close.id = 'kr_inapp_close';
        close.style.cssText = 'font-size:4mm;padding:0 3mm';
        close.textContent = t('Close');
        close.addEventListener('click', () => {
            try { sessionStorage.setItem(KEY, '1'); } catch (e) {}
            box.remove();
        });

        row.append(main, close);
        box.append(msg, row);
        document.body.appendChild(box);
    }

    const kind = detect(navigator.userAgent);
    let closed = false;
    try { closed = sessionStorage.getItem(KEY) === '1'; } catch (e) {}
    if (kind && !closed) show(kind);

    return { detect, externalUrl };
})();
