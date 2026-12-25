// ASTROHOPPER_BIH 화면. 센서·정렬 계산(getCameraRays, selectAlign 등)은 원본 함수를 그대로 부르고, 여기서는 그리기와 조작만 한다
{
const $ = id => document.getElementById(id), R = Math.PI / 180, F = 22;
const cv = canvas, g = context, root = document.documentElement;
const clamp = (a, x, b) => Math.max(a, Math.min(b, x));

// ── 이름 ─────────────────────────────────────────
const KIND = { S: '별', Ca: '별자리', P: '행성', Oc: '산개성단', Gc: '구상성단', Ne: '성운', Ga: '은하', U: '내 천체' };
const isDso = o => o.t === 'Oc' || o.t === 'Gc' || o.t === 'Ne' || o.t === 'Ga';
const ko = o => o.t === 'Ca' ? BIH_CON[o.name] : o.t === 'P' ? BIH_PLANET[o.name] : BIH_DSO[o.name];
const code = o => o.name ? o.name.replace(/^(NGC|IC)(\d)/, '$1 $2') : '별 ' + o.AM.toFixed(1) + '등급';
const short = o => o.t === 'Ca' || o.t === 'P' ? ko(o) : code(o);                              // 지도
const full = o => o.t === 'Ca' || o.t === 'P' ? ko(o) : isDso(o) && ko(o) ? code(o) + ' ' + ko(o) : code(o); // 가이드·대상
const eng = o => o.t === 'Ca' || o.t === 'P' ? o.name : (o.n2 || [])[0] || '';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ── 색 ───────────────────────────────────────────
let P = {}, mode = 'dusk';
const TINT = ['#cfe0ff', '#e4ecff', '#fff3d6', '#ffd9a8', '#ffb98a'];
function palette() {
	const cs = getComputedStyle(root);
	P = {}; for (const k of ['ink', 'sub', 'star', 'con', 'go', 'sky', 'mw', 'grid', 'rule', 'bg', 'oc', 'gc', 'ga', 'ne', 'ocf', 'gaf', 'nef', 'cn']) P[k] = cs.getPropertyValue('--' + k).trim();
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
const MW = [9.5, 6.2, 3].map((w, i) => Array.from({ length: 121 }, (_, k) => {
	const a = k * 3 * R, s = Math.sin, n = Math.cos(a) * .22 + 1; // 궁수자리 쪽이 조금 넓다
	return [gal(k * 3, w * n * (1 + .2 * s(a * 7 + i) + .13 * s(a * 17 + i * 2) + .07 * s(a * 39 + i))), gal(k * 3, -w * n * (1 + .2 * s(a * 6 + 2 + i) + .14 * s(a * 19 + i) + .07 * s(a * 43)))];
}));
const LV = BIH_LV.map(v => vec(v[0], v[1]));

// ── 그리기 도구 ───────────────────────────────────
const rad = m => m < -.5 ? 8 : m < 2.5 ? 6.6 - 1.25 * (m + .5) * .87 : Math.max(1, 3.3 - .62 * (m - 2.5));
function sym(c, t, x, y, q = 1) {
	c.lineWidth = 1.3 * q; c.setLineDash([]); c.beginPath();
	if (t === 'Ne') { c.strokeStyle = P.ne; c.fillStyle = P.nef; c.rect(x - 6.5 * q, y - 6.5 * q, 13 * q, 13 * q); }
	else if (t === 'Ga') { c.strokeStyle = P.ga; c.fillStyle = P.gaf; c.ellipse(x, y, 9.5 * q, 4.3 * q, -.5, 0, 7); }
	else if (t === 'U') { c.strokeStyle = P.ink; c.fillStyle = P.sky; c.moveTo(x - 7 * q, y); c.lineTo(x, y - 7 * q); c.lineTo(x + 7 * q, y); c.lineTo(x, y + 7 * q); c.closePath(); }
	else { c.strokeStyle = t === 'Gc' ? P.gc : P.oc; c.fillStyle = P.ocf; if (t === 'Oc') c.setLineDash([2.4 * q, 2.1 * q]); c.arc(x, y, 7.5 * q, 0, 7); }
	c.fill(); c.stroke(); c.setLineDash([]);
	if (t === 'Gc') { c.beginPath(); c.moveTo(x - 7.5 * q, y); c.lineTo(x + 7.5 * q, y); c.moveTo(x, y - 7.5 * q); c.lineTo(x, y + 7.5 * q); c.stroke(); }
}
const NM = 'Hahmlet,"Noto Serif KR",serif', TX = '"Gothic A1","Noto Sans KR",sans-serif', NO = '"STIX Two Text","Times New Roman",serif';
const FSZ = [.87, 1, 1.2, 1.45], FSN = ['작게', '보통', '크게', '아주 크게'];
let fs = clamp(0, +(krStore.getItem('fs') || 1), 3), boxes = [];
const hitBox = r => { for (const k of boxes) if (r[0] < k[2] && r[2] > k[0] && r[1] < k[3] && r[3] > k[1]) return true; return r[0] < F + 3 || r[2] > W - F - 3 || r[1] < F + 3 || r[3] > H - F - 3; };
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
	const big = W > 520, sz = (big ? 22 : 18) * FSZ[fs], f = (mode === 'night' ? '400 ' : '300 ') + sz + 'px ' + NM, t = [...ko(o)].join('\u2002'), w = meas(t, f);
	const bad = ([a, b]) => { const x = q[0] - w / 2 + a, y = q[1] + b, r = [x - 4, y - sz, x + w + 4, y + sz * .3]; if (hitBox(r)) return null; for (const p of pts) if (p[0] > r[0] && p[0] < r[2] && p[1] > r[1] && p[1] < r[3]) return null; return r; };
	const last = spotOf.get(o.name);
	for (const c of last ? [last, ...OFFS] : OFFS) { const r = bad(c); if (r) { boxes.push(r); spotOf.set(o.name, c); put([[t, f, w]], r[0] + 4, q[1] + c[1], P.cn); return; } }
}

// ── 도곽: 적경·적위 눈금과 남은 각도 띠 ────────────
function frame(tg) {
	g.fillStyle = P.bg; g.beginPath(); g.rect(0, 0, W, H); g.rect(F, F, W - 2 * F, H - 2 * F); g.fill('evenodd');
	const span = Math.min(W, H) / ppd, rs = span > 30 ? 15 : span > 12 ? 5 : 1.25, ds = span > 30 ? 10 : span > 12 ? 5 : 1, T = 5;
	g.strokeStyle = P.rule; g.lineWidth = 1; g.strokeRect(F - .5, F - .5, W - 2 * F + 1, H - 2 * F + 1); g.strokeRect(F - T - .5, F - T - .5, W - 2 * F + 2 * T + 1, H - 2 * F + 2 * T + 1);
	g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '500 13px ' + NO;
	for (const [x0, y0, hor] of [[F, F, 1], [F, H - F, 1], [F, F, 0], [W - F, F, 0]]) {
		const L = hor ? W - 2 * F : H - 2 * F, st = hor ? rs : ds, first = hor ? y0 === F : x0 === F; let was = null, from = 0, last = -99;
		for (let s = 0; s <= L; s += 3) {
			const u = unproj(hor ? x0 + s : x0, hor ? y0 : y0 + s), n = u ? Math.floor((hor ? u[0] : u[1]) / st) : null;
			if (n !== was || s + 3 > L) {
				if (was !== null && was & 1) { g.fillStyle = P.rule; hor ? g.fillRect(x0 + from, first ? y0 - T : y0, s - from, T) : g.fillRect(first ? x0 - T : x0, y0 + from, T, s - from); }
				if (n !== null && was !== null && n !== was && s - last > 46 && s > 14 && s < L - 14 && (Math.abs(n - was) === 1 || hor && Math.abs(n - was) === 360 / st - 1)) {
					const v = Math.max(n, was) * st; let t;
					if (hor) { const m = Math.round((Math.abs(n - was) === 1 ? v : 0) * 4); t = Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : ''); } else t = (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v) + '°';
					g.fillStyle = P.sub; g.save(); hor ? g.translate(x0 + s, first ? 9 : H - 8) : g.translate(first ? 9 : W - 8, y0 + s); if (!hor) g.rotate(first ? -Math.PI / 2 : Math.PI / 2); g.fillText(t, 0, 0); g.restore(); last = s;
				}
				if (n !== was) { from = s; was = n; }
			}
		}
	}
	if (tg) { // 가운데에서 대상까지 남은 만큼 굵은 띠
		const B = 7, bx = clamp(F, tg[0], W - F), by = clamp(F, tg[1], H - F); g.fillStyle = P.go;
		g.fillRect(Math.min(bx, W / 2), H - F, Math.abs(bx - W / 2), B); g.fillRect(W - F, Math.min(by, H / 2), B, Math.abs(by - H / 2));
		g.beginPath(); g.moveTo(bx, H - F - 1); g.lineTo(bx - 7, H - F - 12); g.lineTo(bx + 7, H - F - 12); g.fill();
		g.beginPath(); g.moveTo(W - F - 1, by); g.lineTo(W - F - 12, by - 7); g.lineTo(W - F - 12, by + 7); g.fill();
	}
	g.textAlign = 'start'; g.textBaseline = 'alphabetic';
}

// ── 한 장면 ───────────────────────────────────────
const setTxt = (e, t) => { if (e._t !== t) { e._t = t; e.innerHTML = t; } };
const waiting = () => global_expecting_select === pickAlignStar;
let curT = -2;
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
	if (ar) g.clearRect(0, 0, W, H); else { g.fillStyle = P.sky; g.fillRect(0, 0, W, H); }
	g.save(); g.beginPath(); g.rect(F, F, W - 2 * F, H - 2 * F); g.clip(); g.lineJoin = 'round'; g.lineCap = 'round';
	if (!ar) {
		g.fillStyle = P.mw;
		MW.forEach((l, i) => { g.globalAlpha = [.42, .6, 1][i]; g.beginPath(); const p = l.map(u => [proj(u[0]), proj(u[1])]);
			for (let k = 1; k < p.length; k++) { const [a, b] = p[k - 1], [c, e] = p[k]; if (a[2] < .05 || b[2] < .05 || c[2] < .05 || e[2] < .05) continue; g.moveTo(a[0], a[1]); g.lineTo(c[0], c[1]); g.lineTo(e[0], e[1]); g.lineTo(b[0], b[1]); g.closePath(); } g.fill(); });
		g.globalAlpha = 1; g.strokeStyle = P.grid; g.lineWidth = 1; g.beginPath(); GRID.forEach(path); g.stroke();
	}
	// 화면 안 천체 고르기 (밝은 순으로 정렬된 목록이라 한계등급을 넘으면 다음 종류로 건너뜀)
	for (let i = 0; i < allstars.length; i++) {
		const o = allstars[i], t = o.t;
		if (t === 'P' && !(Math.abs(gdata.time - (o._kr_pt || 0)) < 2000)) { const p = getSolarSystemObject(o.name); o.RA = p.RA; o.DE = p.DE; o._kr_pt = gdata.time; }
		if (i !== global_target_index && i !== global_align_index && ((t === 'S' ? o.AM > global_mag : o.AM > global_dso_mag) || !global_show_obj[t])) { if (t === 'S' ? o.AM > global_mag : o.AM > global_dso_mag) { if (global_target_index < i && global_align_index < i) i = allstars_index[t] - 1; } continue; }
		const q = proj(sv(o)); if (q[2] < .02 || q[0] < F - 9 || q[0] > W - F + 9 || q[1] < F - 9 || q[1] > H - F + 9) continue;
		(t === 'S' ? stars : t === 'Ca' ? cons : t === 'P' ? pls : dsos).push([o, q]);
		if (t !== 'Ca' && inn(q)) hits.push({ x: q[0], y: q[1], index: i, o });
	}
	global_targets_list = pick ? hits.filter(h => validAlignType(h.o.t)) : hits;
	// 별자리 선: 별에 닿기 전에 끊는다
	if (global_show_obj.Ca) {
		const Q = LV.map(proj), used = new Set(); g.strokeStyle = P.con; g.lineWidth = 1.3; g.beginPath();
		for (const c of BIH_LINES) for (const l of c) for (let i = 1; i < l.length; i++) {
			const a = Q[l[i - 1]], b = Q[l[i]]; if (a[2] < .05 || b[2] < .05) continue;
			if (Math.max(a[0], b[0]) < 0 || Math.min(a[0], b[0]) > W || Math.max(a[1], b[1]) < 0 || Math.min(a[1], b[1]) > H) continue;
			used.add(l[i - 1]); used.add(l[i]);
			const n = Math.hypot(b[0] - a[0], b[1] - a[1]), p = rad(BIH_LV[l[i - 1]][2]) + 4, r = rad(BIH_LV[l[i]][2]) + 4; if (n < p + r + 3) continue;
			const x = (b[0] - a[0]) / n, y = (b[1] - a[1]) / n; g.moveTo(a[0] + x * p, a[1] + y * p); g.lineTo(b[0] - x * r, b[1] - y * r);
		} g.stroke();
		g.fillStyle = P.star; for (const i of used) if (BIH_LV[i][2] > global_mag) { g.beginPath(); g.arc(Q[i][0], Q[i][1], rad(BIH_LV[i][2]), 0, 7); g.fill(); } // 선에 쓰인 별은 늘 보인다
	}
	const ti = global_target_index, tg = ti >= 0 ? allstars[ti] : null, m = tg ? proj(sv(tg)) : null, cx = W / 2, cy = H / 2, big = W > 520;
	boxes = [[cx - 22, cy - 22, cx + 22, cy + 22]];
	if (tg) { boxes.push([W - F - (big ? 130 : 104), cy - 40, W, cy + 40], [cx - (big ? 125 : 100), H - F - (big ? 108 : 92) - ($('chart').classList.contains('wl') ? 50 : 0), cx + (big ? 125 : 100), H]); if (inn(m)) boxes.push([m[0] - 17, m[1] - 17, m[0] + 17, m[1] + 17]); }
	if (!$('wk').hidden) boxes.push([W - F - 50, 0, W, F + 50]);
	if ($('gps').style.display !== 'none') boxes.push([0, 0, W * .65, 70]);
	const tint = root.dataset.mode === 'dusk';
	for (const [o, q] of stars) { const z = rad(o.AM); if (z > 2.4 && !ar) { g.fillStyle = P.sky; g.beginPath(); g.arc(q[0], q[1], z + 1.1, 0, 7); g.fill(); } g.fillStyle = tint && o.name && o.name in BIH_COLOR ? TINT[BIH_COLOR[o.name]] : P.star; g.beginPath(); g.arc(q[0], q[1], z, 0, 7); g.fill(); if (o.AM < 2.6) boxes.push([q[0] - z, q[1] - z, q[0] + z, q[1] + z]); }
	for (const [o, q] of dsos) { sym(g, o.t, q[0], q[1]); boxes.push([q[0] - 7, q[1] - 7, q[0] + 7, q[1] + 7]); }
	for (const [o, q] of pls) { g.fillStyle = P.sky; g.strokeStyle = P.star; g.lineWidth = 2; const z = o.name === 'Moon' ? 11 : 7; g.beginPath(); g.arc(q[0], q[1], z, 0, 7); g.fill(); g.stroke(); g.fillStyle = P.star; g.beginPath(); g.arc(q[0], q[1], z - 4, 0, 7); g.fill(); boxes.push([q[0] - z, q[1] - z, q[0] + z, q[1] + z]); }
	// 이름
	const picked = pick && global_align_index >= 0 ? allstars[global_align_index] : null;
	if (picked) { const q = proj(sv(picked)); lab('pick', [[short(picked), 19, '700 % ' + (picked.t === 'S' ? NO : NM)]], q, 30, P.ink, true); }
	if (tg && tg !== picked) lab('target', [[short(tg), 17, '700 % ' + NM]], m, distOf(tg) < .5 ? 29 : 21, P.go, true);
	const near = stars.filter(s => s[0].AM < 4).map(s => s[1]); for (const c of cons) labCon(c[0], c[1], near);
	for (const [o, q] of pls) if (o !== tg && o !== picked) lab(o.name, [[ko(o), 16, '700 % ' + NM]], q, 14, P.ink);
	if (global_show_star_names) for (const [o, q] of stars) if (o.name && o !== tg && o !== picked) { const b = BIH_BAYER[o.name]; lab(o.name, [...(b ? [[b + ' ', 17, 'italic 500 % ' + NO]] : []), [o.name, 16, 'italic 500 % ' + NO]], q, rad(o.AM) + 5, P.ink); }
	dsos.sort((a, b) => a[0].AM - b[0].AM); for (const [o, q] of dsos) if (o !== tg && o !== picked) lab(o.name, [[o.t === 'U' ? o.name : o.name.replace(/^NGC/, '').replace(/^IC/, 'IC '), 13, '500 % ' + TX]], q, 11, o.t === 'Ne' ? P.ne : o.t === 'Ga' ? P.ga : o.t === 'U' ? P.ink : P.oc);
	// 과녁과 방향선
	const ring = (x, y, r, w, t = 0) => { g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); if (t) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * r, y + b * r); g.lineTo(x + a * (r + t), y + b * (r + t)); } g.stroke(); }, over = f => { g.strokeStyle = P.sky; f(3); g.strokeStyle = P.go; f(0); };
	let hit = false, dir = null;
	if (tg) {
		const c = [dot(cam[0], sv(tg)), dot(cam[1], sv(tg)), dot(cam[2], sv(tg))], D = Math.acos(clamp(-1, c[2], 1)) / R; hit = D < .5;
		dir = [Math.atan2(c[0], c[2]) / R, Math.atan2(c[1], c[2]) / R];
		if (!hit) {
			const a = Math.atan2(-c[1], c[0]), X = Math.cos(a), Y = Math.sin(a), e = Math.min(c[2] > .02 ? Math.hypot(m[0] - cx, m[1] - cy) - 19 : 1e9, Math.min(W, H) * .3);
			if (e > 34) { over(w => { g.lineWidth = 2.6 + w; g.beginPath(); g.moveTo(cx + 18 * X, cy + 18 * Y); g.lineTo(cx + (e - 10) * X, cy + (e - 10) * Y); g.stroke(); }); g.fillStyle = P.go; g.beginPath(); g.moveTo(cx + e * X, cy + e * Y); g.lineTo(cx + (e - 14) * X - 5.5 * Y, cy + (e - 14) * Y + 5.5 * X); g.lineTo(cx + (e - 14) * X + 5.5 * Y, cy + (e - 14) * Y - 5.5 * X); g.fill(); }
			if (c[2] > .02) over(w => ring(m[0], m[1], 14, 2 + w));
		}
	}
	over(w => ring(cx, cy, 15, (hit ? 6 : 2.6) + w, 9));
	if ($('bih_telrad').checked) { g.strokeStyle = P.ink; for (const r of [.5, 2, 4]) ring(cx, cy, r / 2 * ppd, 1.4); }
	if (pick) for (const h of global_targets_list) if (h.o.name || h.index === global_align_index) { g.strokeStyle = P.ink; h.index === global_align_index ? ring(h.x, h.y, 19, 4.5, 8) : ring(h.x, h.y, h.o.t === 'S' ? rad(h.o.AM) + 4 : 11, 1.5); }
	g.restore();
	frame(tg && !hit ? (m[2] > .02 ? m : [dir[0] > 0 ? W : 0, dir[1] > 0 ? 0 : H]) : null);
	// 글자
	const n = x => Math.abs(x).toFixed(1) + '°';
	setTxt($('lr'), !tg ? '' : hit ? '<strong class="arr">도착</strong>' : '<span>' + (dir[0] < 0 ? '왼쪽' : '오른쪽') + '</span><strong>' + n(dir[0]) + '</strong>');
	setTxt($('ud'), !tg || hit ? '' : (dir[1] < 0 ? '아래' : '위') + '<strong>' + n(dir[1]) + '</strong>');
	const f = rays[2]; setTxt($('azalt'), '방위 ' + ((Math.atan2(f[0], f[1]) / R + 360) % 360).toFixed(0) + '° 고도 ' + (Math.round(Math.asin(clamp(-1, f[2], 1)) / R) + 0) + '°');
	setTxt($('state'), global_use_gyro || ar && $('alignment_tiny').textContent === '✓' ? 'ALIGNED' : ar ? 'AR: DRAG TO MATCH' : 'NOT ALIGNED');
	if (curT !== ti) { curT = ti; setTxt($('tn'), tg ? esc(full(tg)) + (tg.AM > -1 && tg.t !== 'Ca' && tg.t !== 'P' ? '<small>' + tg.AM.toFixed(1) + '등급' + (tg.s ? ' · ' + formatSize(tg.s) : '') + '</small>' : '') : ''); showHideInfoIcon(); markOn(); }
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
	b.textContent = picked ? 'CONFIRM' : w ? 'ALIGNING' : 'ALIGN';
	b.className = picked ? 'ready' : w ? 'wait' : '';
};
window.krConfirmGauge = function () { const b = $('align'); void b.offsetWidth; b.classList.add('fill'); return () => b.classList.remove('fill'); };
const vib0 = krVibrate; window.krVibrate = p => { if ($('bih_vib').checked) vib0(p); };

// ── 위키 ──────────────────────────────────────────
window.showHideInfoIcon = () => { $('wk').hidden = !isOpenWikiAllowed(); };
$('wk').onclick = () => {
	const o = allstars[global_target_index]; if (!o || !o.name) return;
	const q = o.t === 'Ca' ? o.name + ' (constellation)' : o.t === 'P' && o.name !== 'Moon' ? o.name + ' (planet)' : o.t === 'S' ? o.name : o.name.replace(/^M(\d+)$/, 'Messier $1').replace(/^(NGC|IC)(\d)/, '$1 $2');
	const u = 'https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(q);
	$('wg').href = u; $('wiki_iframe').src = u; $('ww').hidden = false;
};
$('wx').onclick = () => { $('ww').hidden = true; $('wiki_iframe').src = 'about:blank'; };

// ── 관측 가이드 ───────────────────────────────────
const TYPES = ['Oc', 'Gc', 'Ne', 'Ga', 'S'], on = new Set(['Oc', 'Gc', 'Ne', 'Ga']);
let gR = 10, gM = 9, near1 = true, pv = -1, pf = 1, lastC = null;
const SVG = { Ne: '<rect x="5.500" y="5.500" width="13" height="13" fill="var(--nef)" stroke="var(--ne)"/>', Ga: '<ellipse cx="12" cy="12" rx="9.500" ry="4.300" transform="rotate(-29 12 12)" fill="var(--gaf)" stroke="var(--ga)"/>', Oc: '<circle cx="12" cy="12" r="7.500" fill="var(--ocf)" stroke="var(--oc)" stroke-dasharray="2.400 2.100"/>', Gc: '<circle cx="12" cy="12" r="7.500" fill="var(--ocf)" stroke="var(--gc)"/><path d="M4.500 12h15M12 4.500v15" stroke="var(--gc)"/>', S: '<circle cx="12" cy="12" r="5" fill="var(--star)"/>', P: '<circle cx="12" cy="12" r="7" fill="none" stroke="var(--star)" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="var(--star)"/>', U: '<path d="M4 12l8-8 8 8-8 8z" fill="none" stroke="var(--ink)"/>', Ca: '<path d="M5 18L12 7l7 6" fill="none" stroke="var(--con)" stroke-width="1.600"/><g fill="var(--star)"><circle cx="5" cy="18" r="2.600"/><circle cx="12" cy="7" r="2.600"/><circle cx="19" cy="13" r="2.600"/></g>' };
const icon = t => `<svg class="sy" viewBox="0 0 24 24" stroke-width="1.300" aria-hidden="true">${SVG[t]}</svg>`;
const PIC = '<svg viewBox="0 0 20 20"><path fill="currentColor" fill-rule="evenodd" d="M1 1h18v18H1zM5.200 13.600c1.100 1.500 4.600.6 7-1.600s3.800-4.900 2.700-6.200-4.600-.4-7 1.700-3.800 4.700-2.700 6.100zM4.800 4a1.100 1.100 0 100 2.200 1.100 1.100 0 000-2.200zM15 14a1.100 1.100 0 100 2.200 1.100 1.100 0 000-2.200z"/></svg>';
const nz = x => (x || '').toLowerCase().normalize('NFC').replace(/메시에|메시어|messier/g, 'm').replace(/[\s'’.\-]/g, '');
function score(o, w) {
	const k = o._k || (o._k = [o.name, ko(o), ...(o.n2 || []), ...(BIH_STAR[o.name] || '').split(' ')].map(nz).filter(Boolean)); let b = 9;
	for (const x of k) b = Math.min(b, x === w ? 0 : x.startsWith(w) ? 1 : x.includes(w) ? 2 : 9); return b;
}
function items() {
	if (!cam.length) return;
	const w = nz($('qs').value); let l = [];
	if (w) { allstars.forEach((o, i) => { if (!o.name) return; const s = score(o, w); if (s < 9) l.push([distOf(o), o, i, s]); }); l.sort((a, b) => a[3] - b[3] || 'CaPSU'.includes(b[1].t) - 'CaPSU'.includes(a[1].t) || a[1].AM - b[1].AM); }
	else { allstars.forEach((o, i) => { if (!on.has(o.t) || o.AM > gM || !o.name) return; const d = distOf(o); if (d <= gR) l.push([d, o, i]); }); l.sort((a, b) => near1 ? a[0] - b[0] : a[1].AM - b[1].AM); }
	const N = l.length; l = l.slice(0, 200);
	$('gf').hidden = $('gs').hidden = !!w;
	const u = unproj(W / 2, H / 2), h = Math.floor(u[0] / 15); lastC = cam[2].slice();
	$('gc').textContent = w ? '전체에서 찾은 천체 ' + N + '개' : 'RA ' + h + 'h' + String(Math.floor((u[0] / 15 - h) * 60)).padStart(2, '0') + 'm  Dec ' + (u[1] < 0 ? '−' : '+') + Math.abs(u[1]).toFixed(1) + '°';
	$('items').innerHTML = (N ? '<div class="th"><span>대상</span><span>등급</span><span>거리</span><span>사진</span></div>' : '') + (l.map(([d, o, i]) => {
		const low = altOf(o) < 20, me = i === global_target_index;
		return `<div class="it${me ? ' on' : ''}${low && !me ? ' dim' : ''}" data-i="${i}"><button class="go2" data-id="${i}">${icon(o.t)}<div><b>${esc(full(o))}</b><span>${esc([eng(o), KIND[o.t]].filter(Boolean).join(' · '))}</span></div><i>${o.AM > -1 && o.t !== 'Ca' && o.t !== 'P' ? o.AM.toFixed(1) : ''}</i><i>${d.toFixed(1)}°</i></button><button class="ph2" data-pv="${i}" aria-label="${esc(full(o))} 사진 미리보기" aria-expanded="${pv === i}" ${isDso(o) ? '' : 'style="visibility:hidden"'}>${PIC}</button></div>` + (pv === i ? preview(o) : '');
	}).join('') || `<p style="padding:16px;margin:0">${w ? '찾는 천체가 없습니다.' : '주변에 대상이 없습니다.'}</p>`);
	if (pv >= 0) load(allstars[pv], 0);
}
function markOn() { for (const e of $('items').querySelectorAll('.it')) e.classList.toggle('on', +e.dataset.i === global_target_index); }
function preview(o) { return `<div class="pv"><div class="shot" id="shot">불러오는 중</div><p>${o.s ? '겉보기 크기 ' + formatSize(o.s) + ' · ' : ''}<span id="shs">DSS2</span></p><div class="seg">${[.5, 1, 2].map(f => `<button data-pf="${f}" aria-pressed="${f === pf}">${f < 1 ? '30′' : f + '°'}</button>`).join('')}</div></div>`; }
const SRC = [o => ['DSS2 컬러', 7000, `https://alasky.cds.unistra.fr/hips-image-services/hips2fits?hips=CDS%2FP%2FDSS2%2Fcolor&width=300&height=300&fov=${pf}&projection=TAN&coordsys=icrs&ra=${o.RA.toFixed(5)}&dec=${o.DE.toFixed(5)}&format=jpg`], o => ['DSS2 흑백', 15000, `https://skyview.gsfc.nasa.gov/current/cgi/runquery.pl?Survey=DSS2+Red&Position=${o.RA.toFixed(5)},${o.DE.toFixed(5)}&Size=${pf}&Pixels=300&Scaling=Linear&Return=JPEG`]];
let tok = 0;
function load(o, k) {
	const me = ++tok, box = $('shot'); if (!box) return;
	if (k >= SRC.length) { box.textContent = '사진을 불러올 수 없습니다'; return; }
	const [name, ms, url] = SRC[k](o), im = new Image(); im.alt = full(o) + ' 사진';
	const next = () => { if (me === tok) load(o, k + 1); }, t = setTimeout(next, ms);
	im.onload = () => { clearTimeout(t); if (me === tok && box.isConnected) { box.replaceChildren(im); $('shs').textContent = name; } }; im.onerror = () => { clearTimeout(t); next(); }; im.src = url;
}
$('items').onclick = e => {
	const b = e.target.closest('button'); if (!b) return;
	if (b.dataset.pf) { pf = +b.dataset.pf; items(); }
	else if (b.dataset.pv) { pv = pv === +b.dataset.pv ? -1 : +b.dataset.pv; items(); }
	else { global_target_index = +b.dataset.id; markOn(); $('qs').blur(); $('list').classList.remove('open'); }
};
$('chips').innerHTML = TYPES.map(k => `<button class="tg" data-k="${k}" aria-pressed="${on.has(k)}">${icon(k)}${KIND[k]}</button>`).join('');
$('chips').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; on.has(k) ? on.delete(k) : on.add(k); b.setAttribute('aria-pressed', on.has(k)); items(); };
$('qs').oninput = () => { pv = -1; items(); };
$('gr').oninput = e => { gR = +e.target.value; $('grv').textContent = gR + '°'; items(); };
$('gm').oninput = e => { gM = e.target.value / 10; $('gmv').textContent = gM.toFixed(1); items(); };
$('gs').onclick = () => { near1 = !near1; $('gs').textContent = near1 ? 'DIST ↕' : 'MAG ↕'; items(); };
$('find').onclick = () => { items(); $('list').classList.add('open'); };
$('lx').onclick = () => $('list').classList.remove('open');
// 넓은 화면에서는 목록이 늘 보이므로 지도가 움직이면 따라 바꾼다 (사진을 보는 중이거나 검색 중이면 그대로)
setInterval(() => { if ($('list').offsetParent === null || pv >= 0 || $('qs').value || !cam.length) return; if (!lastC || dot(lastC, cam[2]) < Math.cos(.5 * R)) items(); }, 700);

// ── 설정: 저장과 복원은 원본의 체크 상자를 그대로 쓴다 ──
const sync = () => { for (const b of $('show').children) b.setAttribute('aria-pressed', $(b.dataset.c).checked); $('gt').setAttribute('aria-pressed', $('bih_telrad').checked); };
const flip = id => { const c = $(id); c.checked = !c.checked; c.dispatchEvent(new Event('change')); sync(); };
$('show').onclick = e => { const b = e.target.closest('button'); if (b) flip(b.dataset.c); };
$('gt').onclick = () => flip('bih_telrad');
configureCheckboxOption('bih_telrad', false, () => {}); configureCheckboxOption('bih_vib', true, () => {});
$('fsv').textContent = FSN[fs];
for (const b of document.querySelectorAll('[data-f]')) b.onclick = () => { fs = clamp(0, fs + +b.dataset.f, 3); krStore.setItem('fs', fs); $('fsv').textContent = FSN[fs]; spotOf.clear(); };
const page = p => { for (const e of document.querySelectorAll('.pg')) { e.hidden = e.dataset.p !== p; if (!e.hidden) { $('st').textContent = e.dataset.n || '설정'; e.scrollTop = 0; } } $('back').hidden = p === 'main'; };
$('gear').onclick = () => { page('main'); $('set').classList.toggle('open'); }; $('sx').onclick = () => $('set').classList.remove('open'); $('back').onclick = () => page('main');
document.querySelector('#set nav').onclick = e => { const b = e.target.closest('button'); if (b) page(b.dataset.go); };
$('modes2').onclick = e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.v); };
const wo = v => { for (const b of $('wo').children) b.setAttribute('aria-pressed', b.dataset.v === v); };
$('wo').onclick = e => { const b = e.target.closest('button'); if (!b) return; const s = $('wiki_info_opt'); s.value = b.dataset.v; s.dispatchEvent(new Event('change')); wo(b.dataset.v); showHideInfoIcon(); };
wo($('wiki_info_opt').value);
new MutationObserver(() => $('chart').classList.toggle('wl', $('wl_ctl').style.display !== 'none' && !!$('wl_ctl').style.display)).observe($('wl_ctl'), { attributes: true });
new MutationObserver(() => setMode(mode)).observe(document.body, { attributes: true, attributeFilter: ['class'] }); // AR 켜고 끌 때 색 다시 정하기
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && $('SWL_checked').checked) toggleSWL(true); });
document.addEventListener('fullscreenchange', () => { $('FS_checked').checked = !!document.fullscreenElement; });

setMode(krStore.getItem('mode') || 'dusk'); sync(); updateAlignButton(); showHideInfoIcon();
document.fonts && document.fonts.addEventListener('loadingdone', () => wcache.clear());
}
