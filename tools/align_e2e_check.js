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
const FN = ['getCameraRays', 'selectAlign', 'align', 'setUseGyro', 'currentYaw', 'yawBase', 'solveAlignPose', 'alignedTube',
  'phoneAxes', 'rotZ', 'mvec', 'sprod', 'normV', 'crossProd', 'matMul', 'matAdd', 'matEye', 'getRotationMatrix',
  'smoothForward', 'applyAltOffset', 'rayFromPos', 'doNothing'];
const consts = html.match(/var KR_ALIGN_SIG_SIDE[\s\S]*?var KR_ALIGN_MIN_FWD[^\n]*\n/)[0];
const prelude = `
var window = { performance: performance };
var document = { getElementById: function(){ return { innerHTML:'', style:{} }; } };
function _tr(x){ return x; } function selectTarget(){} function selectAlignWithTimer(){}
var degtorad = Math.PI/180;
var gdata = { lat:37.57, lon:126.98, compass_alpha:0, alpha:0, alpha_user_offset:0, alt_user_offset:0, alpha_gyro:0, alpha_diff:0, beta:0, gamma:0, time:Date.UTC(2026,11,3,12,0,0) };
var global_align_matrix = [1,0,0,0,1,0,0,0,1], global_use_gyro = false, global_use_compass = false, global_gyro_yaw_ok = false;
var global_align_index = -1, global_target_index = -1, global_expecting_select = selectTarget;
var global_smooth_fwd = null, global_smooth_ts = 0, global_smooth_tau_ms = 70, global_last_fwd_hor = [0,1,0];
var global_align_pose = null;
var allstars = [];
${consts}
${FN.map(grab).join('\n')}
return {
  gd: gdata, stars: allstars,
  set: function(k,v){ eval(k+'=v'); }, get: function(k){ return eval(k); },
  rays: function(){ global_smooth_fwd = null; return getCameraRays(); },
  selectAlign: selectAlign, align: align, rayFromPos: rayFromPos,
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
  A.set('global_use_compass', o.yaw === 'compass'); A.set('global_gyro_yaw_ok', o.yaw === 'gyro');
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
