#!/usr/bin/env node
// 전 과정 점검: 센서 값(alpha/beta/gamma) → index.html의 실제 정렬·화면 방향 함수 → 실제 경통 방향과 비교.
// 여러 폰 상황(장착 오차·폰 회전·나침반/자이로/방위 없음·Euler 표현·적도의·천정 근처)을 무작위로 돌린다.
// 사용법: node tools/align_e2e_check.js   (종료 코드 0 = 통과)
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function grab(name) {
  const i = html.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('not found: ' + name);
  let d = 0;
  for (let k = html.indexOf('{', i); k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}' && --d === 0) return html.slice(i, k + 1);
  }
}
const FN = ['solveAlignStack', 'obsC', 'wrapPi', 'makeAlignObs', 'updateUndoButton', 'clearAlignRecords', 'keepViewAfterUnalign', 'undoAlign', 'resetAlign', 'getCameraRays', 'selectAlign', 'align', 'setUseGyro', 'currentYaw', 'yawBase', 'solveAlignPose', 'alignedTube',
  'phoneAxes', 'rotZ', 'mvec', 'sprod', 'normV', 'crossProd', 'matMul', 'matAdd', 'matEye', 'getRotationMatrix',
  'smoothForward', 'applyAltOffset', 'rayFromPos', 'pickAlignStar', 'updateAlignButton', 'confirmAlign', 'cancelAlignConfirm'];
const consts = html.match(/var KR_ALIGN_SIG_SIDE[\s\S]*?var KR_ALIGN_SIG_DRIFT[^\n]*\n/)[0];
const prelude = `
var window = { performance: performance };
var document = { getElementById: function(){ return { innerHTML:'', style:{} }; } };
function _tr(x){ return x; } function selectTarget(){}
var degtorad = Math.PI/180;
var gdata = { lat:37.57, lon:126.98, compass_alpha:0, alpha:0, alpha_user_offset:0, alt_user_offset:0, alpha_gyro:0, alpha_diff:0, beta:0, gamma:0, time:Date.UTC(2026,11,3,12,0,0) };
var global_align_matrix = [1,0,0,0,1,0,0,0,1], global_use_gyro = false, global_use_compass = false, global_gyro_yaw_ok = false;
var global_align_index = -1, global_target_index = -1, global_expecting_select = selectTarget;
var global_smooth_fwd = null, global_smooth_ts = 0, global_smooth_tau_ms = 70, global_last_fwd_hor = [0,1,0];
var global_align_pose = null;
var KR_ALIGN_CONFIRM_MS = 0, global_align_confirm = null; // 게이지 없이 바로 입력
var allstars = [];
${consts}
${FN.map(grab).join('\n')}
return {
  gd: gdata, stars: allstars,
  set: function(k,v){ eval(k+'=v'); }, get: function(k){ return eval(k); },
  rays: function(){ global_smooth_fwd = null; return getCameraRays(); },
  selectAlign: selectAlign, align: align, pick: pickAlignStar, waiting: function(){ return global_expecting_select === pickAlignStar; }, rayFromPos: rayFromPos, undo: undoAlign, reset: resetAlign, clear: clearAlignRecords,
  solve: solveAlignPose,
};`;
const A = new Function(prelude)();

// ---- 모델 ----
const d2r = Math.PI / 180, r2d = 180 / Math.PI;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
const sep = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))) * r2d;
function rodr(u, a, v) { const c = Math.cos(a), s = Math.sin(a), k = cross(u, v), d = dot(u, v); return [0, 1, 2].map(i => v[i] * c + k[i] * s + u[i] * d * (1 - c)); }
const RzStd = (a, v) => [Math.cos(a) * v[0] - Math.sin(a) * v[1], Math.sin(a) * v[0] + Math.cos(a) * v[1], v[2]]; // 위에서 봐서 반시계
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const U = (a, b) => a + (b - a) * rnd();
const POLE = [0, Math.cos(37.57 * d2r), Math.sin(37.57 * d2r)]; // [E,N,U]에서 북극 방향

// 경통이 t를 볼 때 폰의 실제 자세 → 센서 오차 → W3C Euler (alpha, beta, gamma)
function sensor(t, o) {
  let L;
  if (o.mount === 'eq') L = unit(cross(POLE, t)); else { const h = unit([t[0], t[1], 0]); L = [-h[1], h[0], 0]; }
  const top = unit(cross(t, L));
  const R = v => rodr(top, o.side, rodr(L, o.up, v));            // 경통에 고정된 장착 오차
  let y = R(t), x = R([-L[0], -L[1], -L[2]]), z = R(top);         // 폰 y = 시선(위쪽 모서리), x×y = z
  x = rodr(y, o.roll, x); z = rodr(y, o.roll, z);                 // 폰을 거치대에 돌려 붙인 각도
  const col = [x, y, z].map(v => RzStd(o.err, v));                // 센서 방위 기준 오차 (하늘 고정)
  const m = (i, j) => col[j][i];                                  // M = [x y z] 열
  let b = Math.asin(Math.max(-1, Math.min(1, m(2, 1)))), g = Math.atan2(-m(2, 0), m(2, 2)), a = Math.atan2(-m(0, 1), m(1, 1));
  if (o.altEuler) { b = Math.PI - b; g = g + Math.PI; a = a + Math.PI; }       // 같은 자세의 다른 Euler 표현
  const w = v => Math.atan2(Math.sin(v), Math.cos(v)) * r2d;
  return { alpha: (w(a) + 360) % 360, beta: w(b), gamma: w(g) };
}
// 앱 상태에 센서 값 넣기
function feed(t, o) {
  const e = sensor(t, o), gd = A.gd;
  gd.beta = e.beta; gd.gamma = e.gamma;
  if (o.yaw === 'compass') { gd.alpha = e.alpha; gd.alpha_gyro = (e.alpha + o.gyroOff) % 360; }
  else if (o.yaw === 'gyro') { gd.alpha_gyro = (e.alpha + o.gyroOff) % 360; }
  // 'none': alpha 없음 (gyro alpha가 안 오는 기기) → alpha_gyro 그대로
}
function setMode(o) {
  A.set('global_use_gyro', false); A.set('global_align_pose', null); A.set('global_align_matrix', [1, 0, 0, 0, 1, 0, 0, 0, 1]);
  A.set('global_use_compass', o.yaw === 'compass'); A.set('global_gyro_yaw_ok', o.yaw !== 'none');
  A.set('global_align_obs', []); A.set('global_align_undone', false);
  Object.assign(A.gd, { alpha_user_offset: o.yaw === 'none' ? o.gyroOff : 0, alt_user_offset: o.altOff || 0, alpha_diff: 0, alpha: 0, alpha_gyro: 0 });
}
// RA/DE ↔ 방향: 별 목록을 원하는 방향으로 만들기 위해 rayFromPos를 수치로 역산
function starAt(az, alt) {
  const tgt = [Math.cos(alt * d2r) * Math.sin(az * d2r), Math.cos(alt * d2r) * Math.cos(az * d2r), Math.sin(alt * d2r)]; // [E,N,U], az: 북→동
  let best = null, bd = 1e9;
  for (let ra = 0; ra < 360; ra += 2) for (let de = -40; de <= 89; de += 2) { const d = sep(A.rayFromPos(ra, de), tgt); if (d < bd) { bd = d; best = [ra, de]; } }
  for (let step = 1; step > 1e-5; step /= 2) {
    let moved = true;
    while (moved) {
      moved = false;
      for (const [dr, dd] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
        const c = [best[0] + dr, Math.min(89.999, best[1] + dd)], d = sep(A.rayFromPos(c[0], c[1]), tgt);
        if (d < bd) { bd = d; best = c; moved = true; }
      }
    }
  }
  A.stars.push({ RA: best[0], DE: best[1], name: 'S' + A.stars.length });
  return A.stars.length - 1;
}
const dirOf = i => A.rayFromPos(A.stars[i].RA, A.stars[i].DE);
function around(c, deg, n) { // 중심 c에서 deg 떨어진 점들 (고도 10° 이상)
  const a = Math.abs(c[2]) < 0.99 ? unit(cross(c, [0, 0, 1])) : [1, 0, 0], b = cross(c, a), out = [];
  for (let i = 0; i < n; i++) { const t = 2 * Math.PI * i / n; const v = [0, 1, 2].map(k => Math.cos(deg * d2r) * c[k] + Math.sin(deg * d2r) * (Math.cos(t) * a[k] + Math.sin(t) * b[k])); if (v[2] > Math.sin(10 * d2r) && v[2] < Math.sin(85 * d2r)) out.push(v); }
  return out;
}

// 한 번 정렬하고 주변 오차 측정. legacy=true면 원본 방식 강제(비교용)
function trial(o, legacy) {
  setMode(o);
  const si = o.si, s = dirOf(si);
  feed(s, o);
  if (legacy) A.set('KR_ALIGN_MIN_FWD', 2);
  A.selectAlign(si);
  if (legacy) A.set('KR_ALIGN_MIN_FWD', Math.cos(20 * d2r));
  const res = {};
  for (const d of [5, 10, 15, 30]) {
    let w = 0;
    for (const t of around(s, d, 24)) { feed(t, o); const q = A.rays()[2]; if (!q.every(Number.isFinite)) return { nan: true }; w = Math.max(w, sep(q, t)); }
    res[d] = w;
  }
  return res;
}

const MOUNT_ROLLS = [0, 90, 180, -90];
const cases = [];
const alignStars = [];
for (let k = 0; k < 6; k++) alignStars.push(starAt(U(0, 360), U(20, 60)));
for (const yaw of ['compass', 'gyro']) for (const mount of ['altaz', 'eq']) for (let k = 0; k < 40; k++) {
  cases.push({
    yaw, mount, si: alignStars[k % alignStars.length],
    up: U(-4, 4) * d2r, side: U(-4, 4) * d2r, roll: (k < 16 ? MOUNT_ROLLS[k % 4] : U(-180, 180)) * d2r,
    err: (yaw === 'compass' ? U(-12, 12) : 0) * d2r, gyroOff: U(0, 360), altEuler: k % 2 === 1,
  });
}
let bad = 0;
const agg = {};
for (const o of cases) {
  for (const legacy of [false, true]) {
    const r = trial(o, legacy), key = `${o.yaw}/${o.mount}/${legacy ? '이전(v36 방식+atan2)' : '새방식'}`;
    if (r.nan) { bad++; console.log('NaN', key, o); continue; }
    agg[key] = agg[key] || { 5: 0, 10: 0, 15: 0, 30: 0 };
    for (const d in r) agg[key][d] = Math.max(agg[key][d], r[d]);
  }
}
console.log('무작위 160가지 (장착 위·옆 ±4°, 폰 회전 0/90/180/270°·임의, 나침반 오차 ±12°, 자이로 시작 방위 임의, Euler 표현 2종)');
console.log('정렬 별에서 거리별 최대 오차(°)          5°    10°    15°    30°');
for (const k of Object.keys(agg).sort()) console.log(k.padEnd(32) + [5, 10, 15, 30].map(d => agg[k][d].toFixed(2).padStart(7)).join(''));
// 기준: 새 방식이 이전 방식보다 모든 거리에서 작거나 같고, 15° 안 최악(장착 ±4°·나침반 ±12°)이 2.5° 이하
for (const k of Object.keys(agg)) if (k.endsWith('새방식')) {
  const old = agg[k.replace('새방식', '이전(v36 방식+atan2)')];
  if (agg[k][15] > 2.5) { bad++; console.log('✗ 15° 안 오차가 큼:', k); }
  for (const d of [5, 10, 15, 30]) if (agg[k][d] > old[d] + 0.05) { bad++; console.log(`✗ ${k} ${d}°에서 이전보다 나쁨`); }
}

// 장착 오차가 없으면 정확히 0
{
  const o = { yaw: 'compass', mount: 'altaz', si: alignStars[0], up: 0, side: 0, roll: 0, err: 0, gyroOff: 33 };
  const r = trial(o, false); console.log('장착·센서 오차 없음: 30° 안 최대', r[30].toFixed(4) + '°'); if (r[30] > 0.01) bad++;
}
// 손바닥 모드: 정렬 전에 하늘을 위아래로 드래그해 둔 경우 (드래그 값은 정렬에 영향 없어야 함)
{
  const o = { yaw: 'gyro', mount: 'altaz', si: alignStars[1], up: 2 * d2r, side: 1 * d2r, roll: 0, err: 0, gyroOff: 200, altOff: 25 };
  const r = trial(o, false); console.log('정렬 전 위아래 드래그 25°: 15° 안 최대', r[15].toFixed(2) + '°'); if (r[15] > 1.3) bad++;
}
// 자이로 방위가 없는 기기(alpha null): 고도는 따라가야 하고 NaN이 없어야 함
{
  const o = { yaw: 'none', mount: 'altaz', si: alignStars[2], up: 2 * d2r, side: 0, roll: 0, err: 0, gyroOff: 140 };
  setMode(o); const s = dirOf(o.si); feed(s, o); A.selectAlign(o.si);
  const at = A.rays()[2]; const okAlign = sep(at, s) < 0.05;
  // 같은 방위에서 고도만 올림
  const up = unit([s[0], s[1], s[2] + 0.3]); feed(up, o); const q = A.rays()[2];
  const altErr = Math.abs(Math.asin(q[2]) - Math.asin(up[2])) * r2d;
  console.log(`방위 없는 기기: 정렬 직후 ${okAlign ? '일치' : '불일치'}, 고도만 바꿨을 때 고도 오차 ${altErr.toFixed(2)}°`);
  if (!okAlign || altErr > 0.5 || !q.every(Number.isFinite)) bad++;
}
// 천정 근처 목표 / 천정 근처 정렬 별: NaN 없음
{
  const zi = starAt(123, 88.5);
  const o = { yaw: 'compass', mount: 'altaz', si: zi, up: 3 * d2r, side: 2 * d2r, roll: 0, err: 5 * d2r, gyroOff: 10 };
  setMode(o); feed(dirOf(zi), o); A.selectAlign(zi);
  let fin = true; for (const t of around(dirOf(zi), 3, 12).concat([[0, 0.02, 0.9998]])) { feed(unit(t), o); fin = fin && A.rays().every(v => v.every(Number.isFinite)); }
  console.log('천정 근처(고도 88.5°) 정렬·목표: ' + (fin ? 'NaN 없음' : 'NaN 발생')); if (!fin) bad++;
}
// 다시 정렬 버튼을 눌렀을 때 화면이 튀는 정도 (같은 자세에서)
for (const yaw of ['gyro', 'compass']) {
  const o = { yaw, mount: 'altaz', si: alignStars[3], up: 3 * d2r, side: 2 * d2r, roll: 0, err: (yaw === 'compass' ? 8 : 0) * d2r, gyroOff: 77 };
  setMode(o); const s = dirOf(o.si); feed(s, o); A.selectAlign(o.si);
  A.set('global_expecting_select', function () { });
  const t = around(s, 10, 8)[3]; feed(t, o);
  const before = A.rays()[2]; A.align(); const after = A.rays()[2];
  const j = sep(before, after);
  console.log(`다시 정렬 누를 때 화면 이동 (${yaw}): ${j.toFixed(2)}°`);
  if (j > (yaw === 'gyro' ? 1 : 10)) { bad++; console.log('  ✗ 화면이 크게 튐 — 재정렬할 별을 찾기 어려움'); }
  // 이어서 근처 새 별로 다시 정렬 → 그 주변 오차
  const az2 = Math.atan2(t[0], t[1]) * r2d, al2 = Math.asin(t[2]) * r2d, ni = starAt(az2, al2);
  feed(dirOf(ni), o); A.set('global_expecting_select', function () { }); A.selectAlign(ni);
  let w = 0; for (const t2 of around(dirOf(ni), 10, 16)) { feed(t2, o); w = Math.max(w, sep(A.rays()[2], t2)); }
  console.log(`  → 새 별로 재정렬 후 10° 안 최대 오차 ${w.toFixed(2)}°`); if (w > 1.5) bad++;
}
// ===== v41 정렬 쌓기 =====
// 실제 앱 흐름 그대로: 정렬 버튼(align) → 별 터치(selectAlign) 반복. 'single'은 v40처럼 매번 기록을 비워 비교.
const SKYPTS = []; { let s2 = 777; const R = () => (s2 = (s2 * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 400; i++) { const az = R() * 2 * Math.PI, al = Math.asin(Math.sin(15 * d2r) + R() * (Math.sin(85 * d2r) - Math.sin(15 * d2r))); SKYPTS.push([Math.cos(al) * Math.sin(az), Math.cos(al) * Math.cos(az), Math.sin(al)]); } }
function errAt(pts, o) { let w = 0; for (const t of pts) { feed(t, o); w = Math.max(w, sep(A.rays()[2], t)); } return w; }
function alignSeq(o, idxs, single, driftPer) {
  setMode(o); const g0 = o.gyroOff;
  idxs.forEach((si, k) => {
    o.gyroOff = g0 + (driftPer || 0) * k;                    // 정렬할 때마다 자이로 기준이 조금씩 밀림
    if (k > 0) { A.set('global_expecting_select', function () { }); A.align(); }
    if (single) A.set('global_align_obs', []);
    feed(dirOf(si), o); A.selectAlign(si);
  });
}
const near = (c, deg) => SKYPTS.filter(t => sep(t, c) < deg);
// (a) 높은 별(75~85°)로 정렬 → 다른 별(25~60° 떨어짐)로 한 번 더
{
  const W = {};
  for (const mount of ['altaz', 'eq']) for (const yaw of ['compass', 'gyro']) for (let k = 0; k < 8; k++) {
    const hi = starAt(U(0, 360), U(75, 85)), h = dirOf(hi);
    let lo; do { lo = starAt(U(0, 360), U(15, 65)); } while (Math.abs(sep(dirOf(lo), h) - (k % 2 ? 60 : 25)) > 6 && (A.stars.pop(), true));
    const o = { yaw, mount, up: 3 * d2r, side: 3 * d2r, roll: U(-180, 180) * d2r, err: (yaw === 'compass' ? 10 : 0) * d2r, gyroOff: U(0, 360) };
    for (const single of [true, false]) {
      alignSeq(o, [hi, lo], single); o.gyroOff -= 0;
      const key = `${mount}/${yaw}/${single ? '1개(v40)' : '쌓기'}`;
      const r = [errAt(near(dirOf(lo), 15), o), errAt(SKYPTS, o)];
      W[key] = W[key] || [0, 0]; W[key] = [Math.max(W[key][0], r[0]), Math.max(W[key][1], r[1])];
    }
  }
  console.log('\n(a) 높은 별(75~85°) 정렬 → 다른 별로 재정렬. 장착 위3°·옆3°  [재정렬 별 15° 안 / 하늘 전체] 최대 오차(°)');
  for (const k of Object.keys(W).sort()) console.log('  ' + k.padEnd(26) + W[k].map(x => x.toFixed(2).padStart(7)).join(''));
  for (const mount of ['altaz', 'eq']) for (const yaw of ['compass', 'gyro']) {
    const s = W[`${mount}/${yaw}/쌓기`], v = W[`${mount}/${yaw}/1개(v40)`];
    if (s[0] > Math.max(1.0, v[0] + 0.1)) { bad++; console.log(`  ✗ ${mount}/${yaw}: 쌓기가 재정렬 별 근처에서 나쁨`); }
    if (s[1] > 2.0) { bad++; console.log(`  ✗ ${mount}/${yaw}: 쌓기 하늘 전체 오차 큼`); }
  }
}
// (b) 낮은 별(15~50°)만 차례로 6개, 자이로 밀림 0.8°/회. 매 단계 '방금 정렬한 별 15° 안'과 '높은 곳(70°↑)'
{
  const W = {};
  for (const mount of ['altaz', 'eq']) for (const yaw of ['compass', 'gyro']) for (let k = 0; k < 6; k++) {
    const seq = []; for (let i = 0; i < 6; i++) seq.push(starAt(U(0, 360), U(15, 50)));
    const o0 = { yaw, mount, up: 3 * d2r, side: 3 * d2r, roll: U(-180, 180) * d2r, err: (yaw === 'compass' ? 10 : 0) * d2r, gyroOff: U(0, 360) };
    for (const single of [true, false]) for (let n = 1; n <= 6; n++) {
      const o = Object.assign({}, o0); alignSeq(o, seq.slice(0, n), single, 0.8);
      const key = `${mount}/${yaw}/${single ? '1개(v40)' : '쌓기'}`;
      W[key] = W[key] || Array.from({ length: 6 }, () => [0, 0]);
      const r = [errAt(near(dirOf(seq[n - 1]), 15), o), errAt(SKYPTS.filter(t => t[2] > Math.sin(70 * d2r)), o)];
      W[key][n - 1] = [Math.max(W[key][n - 1][0], r[0]), Math.max(W[key][n - 1][1], r[1])];
    }
  }
  console.log('\n(b) 낮은 별만 차례로 정렬(자이로 밀림 0.8°/회)  각 단계 [방금 별 15° 안 / 높은 곳 70°↑] 최대 오차(°)');
  console.log('  ' + ''.padEnd(26) + [1, 2, 3, 4, 5, 6].map(n => (`별${n}개`).padStart(13)).join(''));
  for (const k of Object.keys(W).sort()) console.log('  ' + k.padEnd(26) + W[k].map(x => (x[0].toFixed(2) + '/' + x[1].toFixed(2)).padStart(13)).join(''));
  for (const mount of ['altaz', 'eq']) for (const yaw of ['compass', 'gyro']) {
    const s = W[`${mount}/${yaw}/쌓기`], v = W[`${mount}/${yaw}/1개(v40)`];
    for (let n = 0; n < 6; n++) if (s[n][0] > v[n][0] + 0.3) { bad++; console.log(`  ✗ ${mount}/${yaw} 별${n + 1}개: 쌓기가 방금 별 근처에서 v40보다 나쁨 ${s[n][0].toFixed(2)} > ${v[n][0].toFixed(2)}`); }
  }
}
// (c) 정렬 취소: A로 정렬 → 엉뚱한 별 B를 터치(실제로는 A 근처를 보고 있음) → ↶ → A만 정렬했을 때와 같은지
for (const yaw of ['compass', 'gyro']) {
  const o = { yaw, mount: 'altaz', up: 3 * d2r, side: 2 * d2r, roll: 0.4, err: (yaw === 'compass' ? 8 : 0) * d2r, gyroOff: 210 };
  const a = starAt(140, 40), wrong = starAt(150, 45), a2 = starAt(120, 35);
  // 기준: a2 → a 두 개로 정렬한 상태
  alignSeq(o, [a2, a], false); const pts = near(dirOf(a), 20); const ref = pts.map(t => { feed(t, o); return A.rays()[2]; });
  // a2 → a → (경통은 a 근처를 보는데) wrong 터치 → 취소
  alignSeq(o, [a2, a], false); A.set('global_expecting_select', function () { }); A.align();
  feed(dirOf(a), o); A.selectAlign(wrong);
  const vis1 = A.get("document.getElementById('align_undo_row')") !== null; // DOM 스텁이라 표시 여부는 플래그로 확인
  const undoable = A.get('global_use_gyro && global_align_pose && global_align_obs.length > 0 && !global_align_undone');
  A.undo();
  const after = pts.map(t => { feed(t, o); return A.rays()[2]; });
  const d = Math.max(...after.map((v, i) => sep(v, ref[i])));
  const again = A.get('global_use_gyro && global_align_pose && global_align_obs.length > 0 && !global_align_undone');
  console.log(`\n(c) 잘못 터치 → ↶ (${yaw}): 취소 ${undoable ? '가능' : '불가'}, 취소 후 이전 정렬과 차이 ${d.toFixed(3)}°, 연속 취소 ${again ? '가능(✗)' : '안 됨'}`);
  if (!undoable || d > 0.01 || again) bad++;
  A.undo(); // 두 번째 누름은 무시돼야 함 (한 단계만)
  const after2 = pts.map(t => { feed(t, o); return A.rays()[2]; });
  const d2 = Math.max(...after2.map((v, i) => sep(v, after[i]))); if (d2 > 1e-4) { bad++; console.log('  ✗ 두 번째 취소가 동작함', d2, A.get('global_align_obs.length'), A.get('global_align_undone')); }
}
// (d) 기록이 하나뿐일 때 취소 → 정렬 전 상태, 화면 튐 없음 (자이로 모드)
{
  const o = { yaw: 'gyro', mount: 'altaz', up: 3 * d2r, side: 2 * d2r, roll: 0, err: 0, gyroOff: 77 };
  const a = starAt(200, 30); alignSeq(o, [a], false);
  const t = near(dirOf(a), 10)[0]; feed(t, o); const before = A.rays()[2];
  A.undo(); const after = A.rays()[2];
  const st = A.get('global_use_gyro');
  console.log(`(d) 하나뿐인 정렬 취소: 정렬 ${st ? '유지(✗)' : '해제'}, 화면 이동 ${sep(before, after).toFixed(2)}°`);
  if (st || sep(before, after) > 1) bad++;
}
// (e) 기록 비우기(전체 초기화) 후에는 새로 1개부터
{
  const o = { yaw: 'gyro', mount: 'eq', up: 3 * d2r, side: 2 * d2r, roll: 0, err: 0, gyroOff: 10 };
  alignSeq(o, [starAt(100, 30), starAt(130, 40)], false); A.clear();
  const n0 = A.get('global_align_obs.length'); alignSeq(o, [starAt(160, 35)], false);
  const n1 = A.get('global_align_obs.length');
  console.log(`(e) 기록 비우기 후 ${n0}개 → 새 정렬 후 ${n1}개`); if (n0 !== 0 || n1 !== 1) bad++;
}
// (f) v42 정렬 확인 단계: 정렬 → 별 탭(선택만) → 다른 별 탭(바뀜) → 정렬 버튼(확인)으로 입력
{
  const o = { yaw: 'gyro', mount: 'altaz', up: 0, side: 0, roll: 0, err: 0, gyroOff: 0 };
  const a = starAt(100, 30), b = starAt(110, 35);
  setMode(o); A.set('global_expecting_select', function () { }); feed(dirOf(b), o);
  A.align(); A.align();                               // 별을 고르기 전 다시 눌러도 입력 없음
  const s0 = A.waiting() && !A.get('global_use_gyro');
  A.pick(-1); const s1 = A.get('global_align_index') === -1;
  A.pick(a); A.pick(b);                               // 탭만으로는 입력되지 않음
  const s2 = A.waiting() && A.get('global_align_index') === b && A.get('global_align_obs.length') === 0;
  A.align();                                          // 정렬 확인
  const s3 = !A.waiting() && A.get('global_use_gyro') && A.get('global_align_obs.length') === 1 && A.get('global_align_obs[0].index') === b;
  console.log(`(f) 정렬 확인 단계: ${s0 && s1 && s2 && s3 ? '정상' : '✗ ' + [s0, s1, s2, s3]}`);
  if (!(s0 && s1 && s2 && s3)) bad++;
}
// (g) v42 ↶ 3초 전체 리셋: 기록 3개 → 짧게 취소 1번 → 리셋. 정렬 해제, 기록 비움, 대상 유지, 화면 안 튐
{
  const o = { yaw: 'gyro', mount: 'eq', up: 3 * d2r, side: 2 * d2r, roll: 0.4, err: 0, gyroOff: 140 };
  alignSeq(o, [starAt(120, 35), starAt(150, 45), starAt(210, 40)], false); A.set('global_target_index', 1);
  const t = near(dirOf(1), 10)[0]; feed(t, o); A.undo();
  const n = A.get('global_align_obs.length'), before = A.rays()[2]; A.reset(); const mv = sep(before, A.rays()[2]);
  const ok = n === 2 && !A.get('global_use_gyro') && A.get('global_align_pose') === null && A.get('global_align_obs.length') === 0 && A.get('global_target_index') === 1 && mv < 1;
  console.log(`(g) 전체 리셋: ${ok ? '정상' : '✗'}, 화면 이동 ${mv.toFixed(2)}°`); if (!ok) bad++;
}
// 속도
{
  const t0 = process.hrtime.bigint(); for (let i = 0; i < 50; i++) A.solve(dirOf(alignStars[0]), [[0, 1, 0], [1, 0, 0], [0, 0, 1]], true);
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 50;
  const t1 = process.hrtime.bigint(); for (let i = 0; i < 20000; i++) A.rays();
  const us = Number(process.hrtime.bigint() - t1) / 1e3 / 20000;
  console.log(`속도: 정렬 계산 ${ms.toFixed(2)}ms(1회), 화면 방향 계산 ${us.toFixed(1)}µs/프레임 (PC 기준, 폰은 약 5~10배)`);
}
console.log(bad ? `실패 ${bad}건` : '통과');
process.exit(bad ? 1 : 0);
