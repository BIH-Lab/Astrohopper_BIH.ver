// ASTROHOPPER_BIH 화면. 센서·정렬 계산(getCameraRays, selectAlign 등)은 원본 함수를 그대로 부르고, 여기서는 그리기와 조작만 한다
{
const $ = id => document.getElementById(id), R = Math.PI / 180, F = 0, TOP = 72, BOT = 72; // TOP·BOT: 버튼이 놓이는 띠라 이름을 두지 않는다
const cv = canvas, g = context, root = document.documentElement;
const clamp = (a, x, b) => Math.max(a, Math.min(b, x));

// ── 이름 ─────────────────────────────────────────
const T = (k, n) => { const t = global_lang === 'ko' && (KO_DYN[k] || KO_UI[k]) || k; return n === undefined ? t : t.replace('{n}', n); };
const KIND = { S: 'Star', Ca: 'Constellation', P: 'Planet', Oc: 'Open cluster', Gc: 'Globular cluster', Ne: 'Nebula', Ga: 'Galaxy', U: 'My object' };
const kind = o => T(o.k || KIND[o.t]), noMag = o => o.AM < 0 && isDso(o); // k: 별무리·암흑성운처럼 따로 적은 종류, 등급 -1: 밝기 정보 없음
const isDso = o => o.t === 'Oc' || o.t === 'Gc' || o.t === 'Ne' || o.t === 'Ga';
const koName = o => o.t === 'Ca' ? BIH_CON[o.name] : o.t === 'P' ? BIH_PLANET[o.name] : BIH_DSO[o.name];
const enName = o => o.t === 'Ca' || o.t === 'P' ? o.name : (o.n2 || [])[0] || '';
const nick = o => global_lang === 'ko' ? koName(o) : enName(o); // 지금 언어의 이름
const code = o => o.name ? o.name.replace(/^(NGC|IC|Mel|Cr)(\d)/, '$1 $2') : T('Star, mag {n}', o.AM.toFixed(1));
const short = o => o.t === 'Ca' || o.t === 'P' ? nick(o) : code(o);                                    // 지도
const full = o => o.t === 'Ca' || o.t === 'P' ? nick(o) : isDso(o) && nick(o) ? code(o) + ' ' + nick(o) : code(o); // 가이드·대상
const other = o => global_lang === 'ko' ? enName(o) : '';                                             // 한국어 화면의 둘째 줄에 영어 이름
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ── 색 ───────────────────────────────────────────
let P = {}, mode = 'dusk';
const TINT = ['#cfe0ff', '#e4ecff', '#fff3d6', '#ffd9a8', '#ffb98a'];
function palette() {
	const cs = getComputedStyle(root);
	P = {}; for (const k of ['ink', 'sub', 'star', 'con', 'go', 'sky', 'mw', 'grid', 'bg', 'oc', 'gc', 'ga', 'ne', 'cn', 'gd', 'hz']) P[k] = cs.getPropertyValue('--' + k).trim();
}
// ── 사진 성도: 'dusk' 화면의 바탕. 사진 조각은 별도 프로젝트(photo-atlas)가 공개한 것을 불러온다 ──
// 사진을 못 받거나 WebGL2가 없으면 photoOn이 false로 남아 그린 하늘이 그대로 나온다
const pc = $('photo'), PHOTO_URL = 'https://bih-lab.github.io/photo-atlas/tiles/';
let psky, photoOn = false;
function drawPhoto(d) {
	const want = root.dataset.mode === 'dusk' && !ar;
	if (want && psky === undefined) { try { psky = PhotoSky(pc, { url: PHOTO_URL }); } catch (e) { psky = null; } } // 다른 화면만 쓰는 사람은 사진을 받지 않게
	photoOn = want && !!psky && psky.state === 'ready' && !psky.lost;
	if (pc.hidden === photoOn) { pc.hidden = $('pcr').hidden = !photoOn; }
	if (!photoOn) return;
	const k = Math.min(2, d), w = Math.round(W * k), h = Math.round(H * k);
	if (pc.width !== w || pc.height !== h) { pc.width = w; pc.height = h; }
	psky.draw({ right: cam[0], up: cam[1], fwd: cam[2], limX, limY, proj: 'ortho', gain: .8 });
}
function setMode(v) {
	mode = v;
	root.dataset.mode = AHAR.active() && v === 'paper' ? 'dusk' : v; // AR에서는 흰 바탕을 쓸 수 없다
	krStore.setItem('mode', v);
	palette();
	for (const b of $('modes2').children) b.setAttribute('aria-pressed', b.dataset.v === v);
	switchNightMode(v === 'night');
}

// ── 좌표 ─────────────────────────────────────────
const vec = (ra, de) => { const c = Math.cos(de * R); return [c * Math.cos(ra * R), c * Math.sin(ra * R), Math.sin(de * R)]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sv = o => { if (o.t === 'P') return vec(o.RA, o.DE); return o._v || (o._v = vec(o.RA, o.DE)); };
let W = 0, H = 0, cam = [], E = [], limX = 1, limY = 1, ar = false, ppd = 10;
// 적도좌표 단위벡터를 화면 축으로: 원본 rayFromPos는 단위벡터에 대해 선형이므로 기준축 세 개만 구하면 된다
function setCam() {
	const r = getCameraRays(), ax = [rayFromPos(0, 0), rayFromPos(90, 0), rayFromPos(0, 90)];
	E = ax;
	cam = [r[1].map(x => -x), r[0], r[2]].map(c => ax.map(a => dot(c, a)));
	ar = AHAR.active();
	if (ar) { const l = AHAR.projLimits(W, H); limX = l.x; limY = l.y; }
	else { const f = getFOV(); limX = Math.sin(f.lr * R / 2); limY = Math.sin(f.td * R / 2); }
	ppd = ar ? AHAR.pxPerDeg(W, H) : W / 2 / limX * R;
	return r;
}
function proj(v) { // [x, y, 앞쪽 성분]
	let x = dot(cam[0], v), y = dot(cam[1], v); const z = dot(cam[2], v);
	if (ar && z > 1e-3) { x /= z; y /= z; }
	return [W / 2 * (1 + x / limX), H / 2 * (1 - y / limY), z];
}
function unproj(px, py) { // 화면 → 적경, 적위
	let x = (px / W * 2 - 1) * limX, y = (1 - py / H * 2) * limY, z = 1;
	if (ar) { const n = Math.hypot(x, y, 1); x /= n; y /= n; z = 1 / n; }
	else { const q = 1 - x * x - y * y; if (q <= 0) return null; z = Math.sqrt(q); }
	const e = [0, 1, 2].map(i => cam[0][i] * x + cam[1][i] * y + cam[2][i] * z);
	return [(Math.atan2(e[1], e[0]) / R + 360) % 360, Math.asin(clamp(-1, e[2], 1)) / R];
}
const inn = q => q[2] > .02 && q[0] > F && q[0] < W - F && q[1] > F && q[1] < H - F;
const altOf = o => Math.asin(clamp(-1, dot(sv(o), E.map(a => a[2])), 1)) / R;
const distOf = o => Math.acos(clamp(-1, dot(sv(o), cam[2]), 1)) / R;

// ── 미리 계산해 두는 선 ───────────────────────────
const GRID = [];
for (let a = 0; a < 360; a += 15) GRID.push(Array.from({ length: 33 }, (_, i) => vec(a, -80 + i * 5)));
for (let d = -80; d <= 80; d += 10) GRID.push(Array.from({ length: 73 }, (_, i) => vec(i * 5, d)));
const GP = vec(192.8595, 27.1283), GC = vec(266.405, -28.9362), GQ = [GP[1] * GC[2] - GP[2] * GC[1], GP[2] * GC[0] - GP[0] * GC[2], GP[0] * GC[1] - GP[1] * GC[0]];
const gal = (l, b) => { const c = Math.cos(b * R), x = c * Math.cos(l * R), y = c * Math.sin(l * R), z = Math.sin(b * R); return [0, 1, 2].map(i => x * GC[i] + y * GQ[i] + z * GP[i]); };
const MWA = [.16, .18, .2, .22, .24, .26, .28, .3], MW = [10, 9, 8, 7, 6, 5, 4, 3].map(w => Array.from({ length: 121 }, (_, k) => [gal(k * 3, w), gal(k * 3, -w)])); // 겹쳐서 가장자리가 부드럽게 흐려진다
const LV = BIH_LV.map(v => vec(v[0], v[1]));

// ── 그리기 도구 ───────────────────────────────────
const RADS = [8, 6.6, 5.3, 4.1, 3, 2.1, 1.4, 1.1], rad = m => { const k = clamp(0, m + 1, 7), i = Math.min(6, Math.floor(k)); return RADS[i] + (RADS[i + 1] - RADS[i]) * (k - i); };
// 산개성단 점선 원, 구상성단 원+십자, 성운 네모, 은하 타원, 내 천체 마름모
function sym(c, t, x, y) {
	c.lineWidth = 1.8; c.setLineDash([]); c.beginPath(); c.strokeStyle = t === 'Ne' ? P.ne : t === 'Ga' ? P.ga : t === 'U' ? P.ink : t === 'Gc' ? P.gc : P.oc;
	if (t === 'Ne') c.rect(x - 7, y - 7, 14, 14);
	else if (t === 'Ga') c.ellipse(x, y, 10, 4.5, -.5, 0, 7);
	else if (t === 'U') { c.moveTo(x - 7, y); c.lineTo(x, y - 7); c.lineTo(x + 7, y); c.lineTo(x, y + 7); c.closePath(); }
	else { if (t === 'Oc') c.setLineDash([2.6, 2.6]); c.arc(x, y, t === 'Oc' ? 8 : 7.5, 0, 7); if (t === 'Gc') { c.moveTo(x - 7.5, y); c.lineTo(x + 7.5, y); c.moveTo(x, y - 7.5); c.lineTo(x, y + 7.5); } }
	c.stroke(); c.setLineDash([]);
}
const TX = '"IBM Plex Sans KR","Noto Sans KR",sans-serif';
const FSZ = [.87, 1, 1.2, 1.45], FSN = ['Small', 'Normal', 'Large', 'Extra large'];
let fs = clamp(0, +(krStore.getItem('fs') || 1), 3), boxes = [];
const hitBox = r => { for (const k of boxes) if (r[0] < k[2] && r[2] > k[0] && r[1] < k[3] && r[3] > k[1]) return true; return r[0] < 4 || r[2] > W - 4 || r[1] < TOP || r[3] > H - BOT; };
const wcache = new Map();
function meas(t, f) { const k = f + t; let w = wcache.get(k); if (w === undefined) { g.font = f; w = g.measureText(t).width; if (wcache.size > 3000) wcache.clear(); wcache.set(k, w); } return w; }
function put(runs, x, b, col) {
	g.strokeStyle = P.sky; g.lineWidth = 3.5; g.fillStyle = col;
	let a = x; for (const [t, f, w] of runs) { g.font = f; g.strokeText(t, a, b); a += w; }
	a = x; for (const [t, f, w] of runs) { g.font = f; g.fillText(t, a, b); a += w; }
}
// 손에 든 채로 계속 움직이므로 글자 자리는 직전 자리를 먼저 써서 이름이 이리저리 튀지 않게 한다
const spotOf = new Map();
function lab(id, runs, q, gap, col, must) {
	let w = 0, h = 0;
	runs = runs.map(([t, sz, f]) => { sz = Math.max(13, sz * FSZ[fs]); f = f.replace('%', sz + 'px'); const m = meas(t, f); w += m; h = sz; return [t, f, m]; });
	const S = [[q[0] + gap, q[1] + h * .35], [q[0] - gap - w, q[1] + h * .35], [q[0] - w / 2, q[1] + gap + h * .8], [q[0] - w / 2, q[1] - gap]];
	const last = spotOf.get(id), order = last === undefined ? [0, 1, 2, 3] : [last, 0, 1, 2, 3];
	for (const i of order) {
		const [x, b] = S[i], r = [x - 2, b - h * .92, x + w + 2, b + h * .22];
		if (hitBox(r)) continue;
		boxes.push(r); spotOf.set(id, i); put(runs, x, b, col); return;
	}
	if (must && inn(q)) { const x = q[0] + gap + w < W - F - 4 ? q[0] + gap : q[0] - gap - w; boxes.push([x, q[1] - h, x + w, q[1] + h * .4]); put(runs, x, q[1] + h * .35, col); }
}
const OFFS = []; for (let a = -96; a <= 96; a += 12) for (let b = -84; b <= 84; b += 12) OFFS.push([a, b]);
OFFS.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
function labCon(o, q, pts) {
	const sz = 17 * FSZ[fs], f = '500 ' + sz + 'px "Hahmlet",serif', t = nick(o), w = meas(t, f);
	const bad = ([a, b]) => { const x = q[0] - w / 2 + a, y = q[1] + b, r = [x - 4, y - sz, x + w + 4, y + sz * .3]; if (hitBox(r)) return null; for (const p of pts) if (p[0] > r[0] && p[0] < r[2] && p[1] > r[1] && p[1] < r[3]) return null; return r; };
	const last = spotOf.get(o.name);
	for (const c of last ? [last, ...OFFS] : OFFS) { const r = bad(c); if (r) { boxes.push(r); spotOf.set(o.name, c); put([[t, f, w]], r[0] + 4, q[1] + c[1], P.cn); return; } }
}

// ── 지평선: 정사영에서 큰 원은 반타원이 된다. 그 반타원과 원반 가장자리로 땅을 두른다 ──
function ground() {
	const up = E.map(a => a[2]), u = cam.map(c => dot(c, up)), n = Math.hypot(u[0], u[1]), p = new Path2D();
	if (n < 1e-3) { if (u[2] < 0) p.rect(0, 0, W, H); return p; }
	const d = [-u[1] / n, u[0] / n], q = [-u[2] * u[0] / n, -u[2] * u[1] / n], o = [-u[0] / n, -u[1] / n];
	const at = (x, y) => p.lineTo(W / 2 * (1 + x / limX), H / 2 * (1 - y / limY));
	for (let i = 0; i <= 90; i++) { const t = i * 2 * R, a = Math.cos(t), b = Math.sin(t); at(a * d[0] + b * q[0], a * d[1] + b * q[1]); }
	for (let i = 0; i <= 90; i++) { const t = i * 2 * R, a = -Math.cos(t), b = Math.sin(t); at(a * d[0] + b * o[0], a * d[1] + b * o[1]); }
	p.closePath(); return p;
}
const azv = a => E.map(e => e[0] * Math.sin(a * R) + e[1] * Math.cos(a * R)); // 고도 0°, 방위 a
const WIND = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
// ── 한 장면 ───────────────────────────────────────
const setTxt = (e, t) => { if (e._t !== t) { e._t = t; e.innerHTML = t; } };
const waiting = () => global_expecting_select === pickAlignStar;
let curT = -2;
const SIDES = document.querySelectorAll('.side');
window.plotStars = function () {
	const start = Date.now();
	if (global_frame_req === null) global_frame_req = requestAnimationFrame(frameTick);
	global_fps_count++;
	const d = Math.min(3, devicePixelRatio || 1);
	W = cv.clientWidth; H = cv.clientHeight;
	if (!W || !H) return;
	if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
	g.setTransform(d, 0, 0, d, 0, 0);
	gdata.time = Date.now(); updateDebugTime(gdata.time);
	const rays = setCam(), pick = waiting(), hits = [], stars = [], dsos = [], pls = [], cons = [], path = l => { let on = false; for (const v of l) { const q = proj(v); if (q[2] < .05) { on = false; continue; } on ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); on = true; } };
	drawPhoto(d);
	if (ar || photoOn) g.clearRect(0, 0, W, H); else { g.fillStyle = P.sky; g.fillRect(0, 0, W, H); }
	g.save(); g.beginPath(); g.rect(F, F, W - 2 * F, H - 2 * F); g.clip(); g.lineJoin = 'round'; g.lineCap = 'round';
	if (!ar) {
		g.fillStyle = P.mw;
		if (!photoOn) MW.forEach((l, i) => { g.globalAlpha = MWA[i]; g.beginPath(); const p = l.map(u => [proj(u[0]), proj(u[1])]);
			for (let k = 1; k < p.length; k++) { const [a, b] = p[k - 1], [c, e] = p[k]; if (a[2] < .05 || b[2] < .05 || c[2] < .05 || e[2] < .05) continue; g.moveTo(a[0], a[1]); g.lineTo(c[0], c[1]); g.lineTo(e[0], e[1]); g.lineTo(b[0], b[1]); g.closePath(); } g.fill(); });
		g.globalAlpha = 1; g.strokeStyle = P.grid; g.lineWidth = 1; g.beginPath(); GRID.forEach(path); g.stroke();
	}
	// 화면 안 천체 고르기 (밝은 순으로 정렬된 목록이라 한계등급을 넘으면 다음 종류로 건너뜀)
	for (let i = 0; i < allstars.length; i++) {
		const o = allstars[i], t = o.t;
		if (t === 'P' && !(Math.abs(gdata.time - (o._kr_pt || 0)) < 2000)) { const p = getSolarSystemObject(o.name); o.RA = p.RA; o.DE = p.DE; o._kr_pt = gdata.time; }
		if (i !== global_target_index && i !== global_align_index && ((t === 'S' ? o.AM > global_mag : o.AM > global_dso_mag) || !global_show_obj[t])) { if (t === 'S' ? o.AM > global_mag : o.AM > global_dso_mag) { if (global_target_index < i && global_align_index < i) i = allstars_index[t] - 1; } continue; }
		if (noMag(o) && global_fov > 30 && i !== global_target_index) continue; // 밝기를 모르는 성운은 확대했을 때만
		const q = proj(sv(o)); if (q[2] < .02 || q[0] < F - 9 || q[0] > W - F + 9 || q[1] < F - 9 || q[1] > H - F + 9) continue;
		(t === 'S' ? stars : t === 'Ca' ? cons : t === 'P' ? pls : dsos).push([o, q]);
		if (t !== 'Ca' && inn(q)) hits.push({ x: q[0], y: q[1], index: i, o });
	}
	global_targets_list = pick ? hits.filter(h => validAlignType(h.o.t) && !h.o.na) : hits;
	// 별자리 선: 별에 닿기 전에 끊는다. 가까운 두 별은 간격을 줄여 선의 40%는 늘 남긴다
	if (global_show_obj.Ca) {
		const Q = LV.map(proj), used = new Set(); g.strokeStyle = P.con; g.lineWidth = 1.5; g.beginPath();
		for (const c of BIH_LINES) for (const l of c) for (let i = 1; i < l.length; i++) {
			const a = Q[l[i - 1]], b = Q[l[i]]; if (a[2] < .05 || b[2] < .05) continue;
			if (Math.max(a[0], b[0]) < 0 || Math.min(a[0], b[0]) > W || Math.max(a[1], b[1]) < 0 || Math.min(a[1], b[1]) > H) continue;
			used.add(l[i - 1]); used.add(l[i]);
			const n = Math.hypot(b[0] - a[0], b[1] - a[1]), p0 = rad(BIH_LV[l[i - 1]][2]) + 4, r0 = rad(BIH_LV[l[i]][2]) + 4, k = Math.min(1, n * .6 / (p0 + r0)), p = p0 * k, r = r0 * k; if (n < 1) continue;
			const x = (b[0] - a[0]) / n, y = (b[1] - a[1]) / n; g.moveTo(a[0] + x * p, a[1] + y * p); g.lineTo(b[0] - x * r, b[1] - y * r);
		} g.stroke();
		g.fillStyle = P.star; for (const i of used) if (BIH_LV[i][2] > global_mag) { g.beginPath(); g.arc(Q[i][0], Q[i][1], rad(BIH_LV[i][2]), 0, 7); g.fill(); } // 선에 쓰인 별은 늘 보인다
	}
	const ti = global_target_index, tg = ti >= 0 ? allstars[ti] : null, m = tg ? proj(sv(tg)) : null, cx = W / 2, cy = H / 2;
	boxes = [[cx - 22, cy - 22, cx + 22, cy + 22]];
	if (tg) { boxes.push([W - 92, cy - 34, W, cy + 34], [112, H - 96, W - 112, H]); if (inn(m)) boxes.push([m[0] - 17, m[1] - 17, m[0] + 17, m[1] + 17]); }
	for (const e of SIDES) if (e.offsetHeight) boxes.push([e.offsetLeft - 6, 0, e.offsetLeft + e.offsetWidth + 6, e.offsetTop + e.offsetHeight + 6]);
	if ($('wl_ctl').offsetHeight) boxes.push([0, H - 140, W, H]);
	const hz = $('bih_hz').checked, winds = [];
	if (hz) WIND.forEach((k, i) => { const q = proj(azv(i * 22.5)); if (q[2] < .05 || q[0] < 8 || q[0] > W - 8 || q[1] < TOP - 20 || q[1] > H - BOT - 12) return; const s = (i % 2 ? 14 : 16) * FSZ[fs], f = (global_use_gyro && !(i % 2) ? '700 ' : '400 ') + s + 'px ' + TX, t = T(k), w = meas(t, f), r = [q[0] - w / 2 - 3, q[1], q[0] + w / 2 + 3, q[1] + s + 12]; if (boxes.some(b => r[0] < b[2] && r[2] > b[0] && r[1] < b[3] && r[3] > b[1])) return; boxes.push(r); winds.push([t, f, w, q, s]); });
	const sunk = o => hz && !ar && altOf(o) < 0, faint = (o, f) => { g.globalAlpha = sunk(o) ? .5 : 1; f(); g.globalAlpha = 1; };
	const tint = root.dataset.mode === 'dusk';
	for (const [o, q] of stars) { const z = rad(o.AM); g.fillStyle = tint && o.name && o.name in BIH_COLOR ? TINT[BIH_COLOR[o.name]] : P.star; g.beginPath(); g.arc(q[0], q[1], z, 0, 7); g.fill(); if (o.AM < 2.6) boxes.push([q[0] - z, q[1] - z, q[0] + z, q[1] + z]); }
	for (const [o, q] of dsos) { sym(g, o.t, q[0], q[1]); boxes.push([q[0] - 7, q[1] - 7, q[0] + 7, q[1] + 7]); }
	for (const [o, q] of pls) { g.fillStyle = P.sky; g.strokeStyle = P.star; g.lineWidth = 2; const z = o.name === 'Moon' ? 11 : 7; g.beginPath(); g.arc(q[0], q[1], z, 0, 7); g.fill(); g.stroke(); g.fillStyle = P.star; g.beginPath(); g.arc(q[0], q[1], z - 4, 0, 7); g.fill(); boxes.push([q[0] - z, q[1] - z, q[0] + z, q[1] + z]); }
	if (hz) {
		if (!ar) { g.globalAlpha = .62; g.fillStyle = P.gd; g.fill(ground()); g.globalAlpha = 1; }
		g.strokeStyle = P.hz; g.lineWidth = 1.6; g.beginPath(); path(Array.from({ length: 181 }, (_, i) => azv(i * 2))); for (let a = 0; a < 360; a += 5) { const q = proj(azv(a)); if (inn(q)) { g.moveTo(q[0], q[1]); g.lineTo(q[0], q[1] + 4); } } g.stroke();
		for (const [t, f, w, q, s] of winds) { g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0], q[1] + 8); g.stroke(); put([[t, f, w]], q[0] - w / 2, q[1] + s + 9, global_use_gyro ? P.ink : P.sub); g.strokeStyle = P.hz; g.lineWidth = 1.6; }
	}
	// 이름
	const picked = pick && global_align_index >= 0 ? allstars[global_align_index] : null;
	if (picked) { const q = proj(sv(picked)); lab('pick', [[short(picked), 19, '700 % ' + TX]], q, 30, P.ink, true); }
	if (tg && tg !== picked) lab('target', [[short(tg), 16, '700 % ' + TX]], m, distOf(tg) < .5 ? 29 : 21, P.go, true);
	const near = stars.filter(s => s[0].AM < 4).map(s => s[1]); for (const c of cons) faint(c[0], () => labCon(c[0], c[1], near));
	for (const [o, q] of pls) if (o !== tg && o !== picked) faint(o, () => lab(o.name, [[nick(o), 15, '700 % ' + TX]], q, 14, P.ink));
	if (global_show_star_names) for (const [o, q] of stars) if (o.name && o !== tg && o !== picked) { const b = BIH_BAYER[o.name]; faint(o, () => lab(o.name, [[(b ? b + ' ' : '') + o.name, 14, '500 % ' + TX]], q, pick ? Math.max(10, rad(o.AM) + 5) + 4 : rad(o.AM) + 6, P.ink)); }
	dsos.sort((a, b) => byMag(a[0]) - byMag(b[0])); for (const [o, q] of dsos) if (o !== tg && o !== picked) faint(o, () => lab(o.name, [[o.name, 14, '500 % ' + TX]], q, pick ? 17 : 12, o.t === 'Ne' ? P.ne : o.t === 'Ga' ? P.ga : o.t === 'U' ? P.ink : P.oc));
	// 과녁과 방향선
	const ring = (x, y, r, w) => { g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }, over = f => { if (ar) { g.strokeStyle = P.sky; f(3); } g.strokeStyle = P.go; f(0); };
	let hit = false, dir = null;
	if (tg) {
		const c = [dot(cam[0], sv(tg)), dot(cam[1], sv(tg)), dot(cam[2], sv(tg))], D = Math.acos(clamp(-1, c[2], 1)) / R; hit = D < .5;
		dir = [Math.atan2(c[0], c[2]) / R, Math.atan2(c[1], c[2]) / R];
		if (!hit) {
			const a = Math.atan2(-c[1], c[0]), X = Math.cos(a), Y = Math.sin(a), e = Math.min(c[2] > .02 ? Math.hypot(m[0] - cx, m[1] - cy) - 16 : 1e9, Math.min(W, H) * .3);
			if (e > 24) over(w => { g.lineWidth = 3 + w; g.beginPath(); g.moveTo(cx + 20 * X, cy + 20 * Y); g.lineTo(cx + e * X, cy + e * Y); g.stroke(); });
			if (c[2] > .02) over(w => ring(m[0], m[1], 15, 2 + w));
		}
	}
	over(w => ring(cx, cy, 17, (hit ? 7 : 3) + w));
	if ($('bih_telrad').checked) { g.strokeStyle = P.ink; for (const r of [.5, 2, 4]) ring(cx, cy, r / 2 * ppd, 1.4); }
	if (pick) for (const h of global_targets_list) if (h.o.name || h.index === global_align_index) { g.strokeStyle = P.ink; h.index === global_align_index ? ring(h.x, h.y, 20, 5) : ring(h.x, h.y, h.o.t === 'S' ? Math.max(10, rad(h.o.AM) + 5) : 13, 1.2); }
	g.restore();
	// 글자
	const n = x => Math.abs(x).toFixed(1) + '°';
	setTxt($('lr'), !tg ? '' : hit ? '<strong class="hit">' + T('On target') + '</strong>' : '<span>' + T(dir[0] < 0 ? 'Left' : 'Right') + '</span> <strong>' + n(dir[0]) + '</strong>');
	setTxt($('ud'), !tg || hit ? '' : T(dir[1] < 0 ? 'Down' : 'Up') + '<strong>' + n(dir[1]) + '</strong>');
	const f = rays[2]; setTxt($('azalt'), T('Az') + ' ' + ((Math.atan2(f[0], f[1]) / R + 360) % 360).toFixed(0) + '° ' + T('Alt') + ' ' + (Math.round(Math.asin(clamp(-1, f[2], 1)) / R) + 0) + '°');
	{ const e = $('ud'), left = !!tg && !hit && inn(m) && m[0] > W - 150 && Math.abs(m[1] - cy) < 60; e.classList.toggle('left', left); }
	setTxt($('state'), global_use_gyro || ar && $('alignment_tiny').textContent === '✓' ? 'Aligned' : ar ? 'AR: drag to match' : 'Not aligned');
	const dn = !!tg && altOf(tg) < 0; setTxt($('tn'), tg ? esc(full(tg)) + (dn ? '<small>' + T('Below horizon') + '</small>' : '') : '');
	if (curT !== ti) { curT = ti; showHideInfoIcon(); markOn(); }
	global_last_draw_ms = Date.now() - start;
};

// ── 지도 조작: 원본의 touch 처리에 연결 ───────────
window.selectionEvent = function (e) {
	const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, bd = waiting() ? 48 : 40;
	for (const h of global_targets_list) { const d = Math.hypot(h.x - x, h.y - y) + (h.o.name ? 0 : 14); if (d < bd) { bd = d; best = h; } }
	if (best && global_expecting_select) global_expecting_select(best.index);
};
window.moveSky = function (a, b) {
	if (!a || !b) return;
	if (AHAR.active()) { AHAR.drag(a, b); return; }
	if (global_use_compass) return;
	const f = getFOV(); gdata.alpha_user_offset += (b.x - a.x) / cv.clientWidth * f.lr;
	if (!global_use_gyro) gdata.alt_user_offset = clamp(-90, gdata.alt_user_offset + (b.y - a.y) / cv.clientHeight * f.td, 90);
};
let md = null, dragged = false; // 컴퓨터에서 마우스로 움직일 때
cv.addEventListener('mousedown', e => { md = { x: e.clientX, y: e.clientY }; dragged = false; });
window.addEventListener('mousemove', e => { if (!md || !(e.buttons & 1)) { md = null; return; } const p = { x: e.clientX, y: e.clientY }; if (!dragged && Math.hypot(p.x - md.x, p.y - md.y) < 6) return; dragged = true; moveSky(md, p); md = p; });
window.addEventListener('mouseup', () => { md = null; });
cv.addEventListener('click', e => { if (dragged) { dragged = false; return; } window.selectionEvent(e); });
cv.addEventListener('wheel', e => { e.preventDefault(); global_fov = clamp(7, Math.round(global_fov * (e.deltaY > 0 ? 1.12 : .89)), 150); updateFOV(); }, { passive: false });

// ── 정렬 버튼 ─────────────────────────────────────
window.updateAlignButton = function () {
	const w = waiting(); if (!w) cancelAlignConfirm();
	const picked = w && global_align_index >= 0, b = $('align');
	b.textContent = picked ? 'Confirm' : w ? 'Aligning' : 'Align';
	b.className = picked ? 'ready' : w ? 'wait' : '';
};
window.krConfirmGauge = function () { const b = $('align'); void b.offsetWidth; b.classList.add('fill'); return () => b.classList.remove('fill'); };
const vib0 = krVibrate; window.krVibrate = p => { if ($('bih_vib').checked) vib0(p); };

// ── 위키 ──────────────────────────────────────────
window.showHideInfoIcon = () => { $('wk').hidden = !isOpenWikiAllowed(); };
$('wk').onclick = () => {
	const o = allstars[global_target_index]; if (!o || !o.name) return;
	const q = o.t === 'Ca' ? o.name + ' (constellation)' : o.t === 'P' && o.name !== 'Moon' ? o.name + ' (planet)' : o.t === 'S' ? o.name : isDso(o) && o.n2 && !/^(M|NGC|IC)\d/.test(o.name) ? o.n2[0] : o.name.replace(/^M(\d+)$/, 'Messier $1').replace(/^(NGC|IC)(\d)/, '$1 $2');
	const u = 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(q);
	$('wg').href = u; $('wiki_iframe').src = u; $('ww').hidden = false;
};
$('wx').onclick = () => { $('ww').hidden = true; $('wiki_iframe').src = 'about:blank'; };

// ── 관측 가이드 ───────────────────────────────────
const TYPES = ['Oc', 'Gc', 'Ne', 'Ga', 'S'], on = new Set(['Oc', 'Gc', 'Ne', 'Ga']);
let gR = 10, gM = 9, near1 = true, pv = -1, pf = 1, lastC = null;
const PIC = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M4 18l6-7 4 4 3-3 4 5"/></svg>';
const nz = x => (x || '').toLowerCase().normalize('NFC').replace(/메시에|메시어|messier/g, 'm').replace(/[\s'’.\-]/g, '');
function score(o, w) {
	const k = o._k || (o._k = [o.name, koName(o), ...(o.n2 || []), ...(BIH_STAR[o.name] || '').split(' ')].map(nz).filter(Boolean)); let b = 9;
	for (const x of k) b = Math.min(b, x === w ? 0 : x.startsWith(w) ? 1 : x.includes(w) ? 2 : 9); return b;
}
const byMag = o => noMag(o) ? 99 : o.AM;
function items() {
	if (!cam.length) return;
	const w = nz($('qs').value); let l = [];
	if (w) { allstars.forEach((o, i) => { if (!o.name) return; const s = score(o, w); if (s < 9) l.push([distOf(o), o, i, s]); }); l.sort((a, b) => a[3] - b[3] || 'CaPSU'.includes(b[1].t) - 'CaPSU'.includes(a[1].t) || byMag(a[1]) - byMag(b[1])); }
	else { allstars.forEach((o, i) => { if (!on.has(o.t) || o.AM > gM || !o.name) return; const d = distOf(o); if (d <= gR) l.push([d, o, i]); }); l.sort((a, b) => near1 ? a[0] - b[0] : byMag(a[1]) - byMag(b[1])); }
	const N = l.length; l = l.slice(0, 200);
	$('gf').hidden = $('gs').hidden = !!w;
	const u = unproj(W / 2, H / 2), h = Math.floor(u[0] / 15); lastC = cam[2].slice();
	$('gc').textContent = w ? T(N === 1 ? '1 object found' : '{n} objects found', N) : 'RA ' + h + 'h' + String(Math.floor((u[0] / 15 - h) * 60)).padStart(2, '0') + 'm  Dec ' + (u[1] < 0 ? '−' : '+') + Math.abs(u[1]).toFixed(1) + '°';
	$('items').innerHTML = (l.map(([d, o, i]) => {
		const low = altOf(o) < 20, me = i === global_target_index;
		return `<div class="it${me ? ' on' : ''}${low && !me ? ' dim' : ''}" data-i="${i}" data-t="${o.t}"><button class="go2" data-id="${i}"><div><b>${esc(full(o))}</b><span>${esc([other(o), kind(o), noMag(o) ? T('brightness unknown') : '', altOf(o) < 0 ? T('Below horizon') : low ? T('altitude {n}', Math.round(altOf(o)) + '°') : ''].filter(Boolean).join(' · '))}</span></div><i>${o.AM > -1 && o.t !== 'Ca' && o.t !== 'P' ? o.AM.toFixed(1) : ''}</i><i>${d.toFixed(1)}°</i></button><button class="ph2" data-pv="${i}" aria-label="${esc(T('{n}: photo preview', full(o)))}" aria-expanded="${pv === i}" ${isDso(o) ? '' : 'style="visibility:hidden"'}>${PIC}</button></div>` + (pv === i ? preview(o) : '');
	}).join('') || `<p style="padding:16px;margin:0">${T(w ? 'No match found.' : 'Nothing within this radius.')}</p>`) + (!w && N <= 3 && gR < 30 ? `<button class="wide">${T('Widen radius to {n}', Math.min(30, gR + 10) + '°')}</button>` : '');
	pin();
	if (pv >= 0) load(allstars[pv], 0);
}
function markOn() { for (const e of $('items').querySelectorAll('.it')) e.classList.toggle('on', +e.dataset.i === global_target_index); }
function preview(o) { return `<div class="pv"><div class="shot" id="shot">${T('Loading')}</div><p>${o.s ? T('Apparent size {n}', formatSize(o.s)) + ' · ' : ''}<span id="shs">DSS2</span></p><div class="seg">${[.5, 1, 2].map(f => `<button data-pf="${f}" aria-pressed="${f === pf}">${f < 1 ? '30′' : f + '°'}</button>`).join('')}</div></div>`; }
const SRC = [o => ['DSS2 color', 7000, `https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=CDS%2FP%2FDSS2%2Fcolor&width=300&height=300&fov=${pf}&projection=TAN&coordsys=icrs&ra=${o.RA.toFixed(5)}&dec=${o.DE.toFixed(5)}&format=jpg`], o => ['DSS2 black and white', 15000, `https://skyview.gsfc.nasa.gov/current/cgi/runquery.pl?Survey=DSS2+Red&Position=${o.RA.toFixed(5)},${o.DE.toFixed(5)}&Size=${pf}&Pixels=300&Scaling=Linear&Return=JPEG`]];
let tok = 0;
function load(o, k) {
	const me = ++tok, box = $('shot'); if (!box) return;
	if (k >= SRC.length) { box.textContent = T('Photo not available'); const r = document.createElement('button'); r.dataset.pf = pf; r.textContent = T('Try again'); box.append(r); return; }
	const [name, ms, url] = SRC[k](o), im = new Image(); im.alt = T('Photo of {n}', full(o));
	const next = () => { if (me === tok) load(o, k + 1); }, t = setTimeout(next, ms);
	im.onload = () => { clearTimeout(t); if (me === tok && box.isConnected) { box.replaceChildren(im); $('shs').textContent = T(name); } }; im.onerror = () => { clearTimeout(t); next(); }; im.src = url;
}
$('items').onclick = e => {
	const b = e.target.closest('button'); if (!b) return;
	if (b.className === 'wide') { const s = $('gr'); s.value = gR + 10; s.dispatchEvent(new Event('input')); return; }
	if (b.dataset.pf) { pf = +b.dataset.pf; items(); }
	else if (b.dataset.pv) { pv = pv === +b.dataset.pv ? -1 : +b.dataset.pv; items(); }
	else { global_target_index = +b.dataset.id; keep(+b.dataset.id); markOn(); $('qs').blur(); $('list').classList.remove('open'); }
};
const CHIP = { Oc: 'Open', Gc: 'Globular', Ne: 'Nebula', Ga: 'Galaxy', S: 'Star' };
const chips = () => { $('chips').innerHTML = TYPES.map(k => `<button data-k="${k}" aria-pressed="${on.has(k)}">${T(CHIP[k])}</button>`).join(''); };
$('chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; on.has(k) ? on.delete(k) : on.add(k); b.setAttribute('aria-pressed', on.has(k)); items(); };
$('qs').oninput = () => { pv = -1; items(); };
$('gr').oninput = e => { gR = +e.target.value; $('grv').textContent = gR + '°'; items(); };
$('gm').oninput = e => { gM = e.target.value / 10; $('gmv').textContent = gM.toFixed(1); items(); };
$('gs').onclick = () => { near1 = !near1; $('gs').textContent = near1 ? 'Distance ↕' : 'Magnitude ↕'; items(); };
$('find').onclick = () => { items(); $('list').classList.add('open'); };
$('lx').onclick = () => $('list').classList.remove('open');
// 넓은 화면에서는 목록이 늘 보이므로 지도가 움직이면 따라 바꾼다 (사진을 보는 중이거나 검색 중이면 그대로)
setInterval(() => { if ($('list').offsetParent === null || pv >= 0 || $('qs').value || !cam.length) return; if (!lastC || dot(lastC, cam[2]) < Math.cos(.5 * R)) items(); }, 700);

// ── 설정: 저장과 복원은 원본의 체크 상자를 그대로 쓴다 ──
const sync = () => { for (const b of $('show').children) b.setAttribute('aria-pressed', $(b.dataset.c).checked); $('gt').setAttribute('aria-pressed', $('bih_telrad').checked); };
const flip = id => { const c = $(id); c.checked = !c.checked; c.dispatchEvent(new Event('change')); sync(); };
$('show').onclick = e => { const b = e.target.closest('button'); if (b) flip(b.dataset.c); };
$('gt').onclick = () => flip('bih_telrad');
configureCheckboxOption('bih_telrad', false, () => {}); configureCheckboxOption('bih_hz', true, () => {}); configureCheckboxOption('bih_vib', true, () => {});
$('fsv').textContent = T(FSN[fs]);
for (const b of document.querySelectorAll('[data-f]')) b.onclick = () => { fs = clamp(0, fs + +b.dataset.f, 3); krStore.setItem('fs', fs); $('fsv').textContent = T(FSN[fs]); spotOf.clear(); fsz(); };
const fsz = () => root.style.setProperty('--z', [.93, 1, 1.12, 1.25][fs]); fsz();
// 최근 대상과 고른 대상
let rec = []; try { rec = JSON.parse(krStore.getItem('rec') || '[]'); } catch (e) {}
function keep(i) { const n = allstars[i].name; if (!n) return; rec = [n, ...rec.filter(x => x !== n)].slice(0, 4); krStore.setItem('rec', JSON.stringify(rec)); }
function pin() {
	const o = allstars[global_target_index], e = $('pin'); e.hidden = !o; if (o) e.innerHTML = '<span>' + T('Target') + ' <b>' + esc(full(o)) + '</b></span><button>' + T('Clear') + '</button>';
	const r = rec.filter(n => !o || n !== o.name), q = $('rec'); q.hidden = !r.length || !!$('qs').value; q.innerHTML = '<span>' + T('Recent') + '</span>' + r.slice(0, 3).map(n => '<button data-n="' + esc(n) + '">' + esc(n) + '</button>').join('');
}
$('pin').onclick = e => { if (e.target.closest('button')) { global_target_index = -1; markOn(); pin(); } };
$('rec').onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = allstars.findIndex(o => o.name === b.dataset.n); if (i < 0) return; global_target_index = i; keep(i); markOn(); $('list').classList.remove('open'); };
// 두 번 눌러야 지워진다
let sure = 0; $('clr').onclick = () => { const b = $('clr'); if (!sure) { b.textContent = T('Clear all?'); sure = setTimeout(() => { sure = 0; b.textContent = T('Run'); }, 4000); return; } clearTimeout(sure); sure = 0; b.textContent = T('Run'); resetAll(); };
// 별을 고르기 전이면 정렬 버튼을 다시 눌러 그만둔다
let snap = null; $('align').onclick = () => {
	if (waiting() && global_align_index < 0 && snap) { global_expecting_select = selectTarget; global_align_index = snap.i; gdata.alpha_user_offset = snap.a; gdata.alt_user_offset = snap.b; if (snap.g) { global_align_pose = snap.p; setUseGyro(true); } global_smooth_fwd = null; snap = null; updateAlignButton(); return; }
	if (!waiting()) snap = { g: global_use_gyro, p: global_align_pose, i: global_align_index, a: gdata.alpha_user_offset, b: gdata.alt_user_offset };
	align();
};
// 키보드
cv.tabIndex = 0; cv.addEventListener('keydown', e => { const s = global_fov / 12, k = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (k) { if (global_use_compass) manualMode(); gdata.alpha_user_offset += k[0] * s; if (!global_use_gyro) gdata.alt_user_offset = clamp(-90, gdata.alt_user_offset + k[1] * s, 90); } else if (e.key === '+' || e.key === '=') decFOV(); else if (e.key === '-') incFOV(); else return; e.preventDefault(); });
// 처음 한 번 사용법
let hs = 0; const how = n => { hs = n; $('how').hidden = n < 0; if (n < 0) { krStore.setItem('how', 1); return; } [...document.querySelectorAll('.hw')].forEach((e, i) => { e.hidden = i !== n; }); $('hb').style.visibility = n ? '' : 'hidden'; $('hn').textContent = T(n === 2 ? 'Start' : 'Next'); $('hp').textContent = (n + 1) + ' / 3'; };
$('hn').onclick = () => how(hs === 2 ? -1 : hs + 1); $('hb').onclick = () => how(hs - 1); $('hx').onclick = () => how(-1); $('howb').onclick = () => { $('set').classList.remove('open'); how(0); };
if (!krStore.getItem('how')) how(0);
const page = p => { for (const e of document.querySelectorAll('.pg')) { e.hidden = e.dataset.p !== p; if (!e.hidden) { $('st').textContent = T(e.dataset.n || 'Settings'); e.scrollTop = 0; } } $('back').hidden = p === 'main'; };
$('gear').onclick = () => { page('main'); $('set').classList.toggle('open'); }; $('sx').onclick = () => $('set').classList.remove('open'); $('back').onclick = () => page('main');
document.querySelector('#set nav').onclick = e => { const b = e.target.closest('button'); if (b) page(b.dataset.go); };
$('modes2').onclick = e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.v); };
const wo = v => { for (const b of $('wo').children) b.setAttribute('aria-pressed', b.dataset.v === v); };
$('wo').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = $('wiki_info_opt'); s.value = b.dataset.v; s.dispatchEvent(new Event('change')); wo(b.dataset.v); showHideInfoIcon(); };
wo($('wiki_info_opt').value);
new MutationObserver(() => setMode(mode)).observe(document.body, { attributes: true, attributeFilter: ['class'] }); // AR 켜고 끌 때 색 다시 정하기
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && $('SWL_checked').checked) toggleSWL(true); });
document.addEventListener('fullscreenchange', () => { $('FS_checked').checked = !!document.fullscreenElement; });

// ── 언어: 영어가 기본. 화면의 글자를 짝을 찾아 바꾸므로 정렬 상태는 그대로 남는다 ──
const EN_UI = Object.fromEntries(Object.entries(KO_UI).map(([e, k]) => [k, e]));
function setLang(v, save) {
	const D = v === 'ko' ? KO_UI : EN_UI, tr = x => { const t = x.trim(); return t && Object.hasOwn(D, t) ? x.replace(t, () => D[t]) : x; };
	if (save) { const s = $('lang_select'); s.value = v; s.dispatchEvent(new Event('change')); }
	root.lang = v;
	const w = document.createTreeWalker($('app'), NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, t = tr(n.data); if (t !== n.data) n.data = t; }
	for (const a of ['aria-label', 'placeholder']) for (const e of $('app').querySelectorAll('[' + a + ']')) e.setAttribute(a, tr(e.getAttribute(a)));
	for (const b of $('langs').children) b.setAttribute('aria-pressed', b.dataset.v === v);
	$('fsv').textContent = T(FSN[fs]); curT = -2; spotOf.clear(); chips(); if ($('items').firstChild) items();
}
$('langs').onclick = e => { const b = e.target.closest('button'); if (b) setLang(b.dataset.v, true); };
setLang(global_lang === 'ko' ? 'ko' : 'en');

setMode(krStore.getItem('mode') || 'dusk'); sync(); updateAlignButton(); showHideInfoIcon();
document.fonts && document.fonts.addEventListener('loadingdone', () => wcache.clear());
}
