#!/usr/bin/env node
// index.html의 실제 1성 정렬 JS(solveAlignPose/alignedTube)를 꺼내서
// tools/onestar_final.py '균형추정'과 같은 시나리오로 오차를 계산한다.
// 사용법: node tools/align_js_check.js   (종료 코드 0 = 기준 통과)
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function grab(name) {
  const i = html.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('not found: ' + name);
  let d = 0, j = html.indexOf('{', i);
  for (let k = j; k < html.length; k++) {
    if (html[k] === '{') d++;
    else if (html[k] === '}' && --d === 0) return html.slice(i, k + 1);
  }
}
const src = ['rotZ', 'phoneAxes', 'solveAlignStack', 'obsC', 'wrapPi', 'solveAlignPose', 'alignedTube', 'mvec', 'sprod', 'normV', 'crossProd'].map(grab).join('\n');
const consts = html.match(/var KR_ALIGN_SIG_SIDE[\s\S]*?var KR_ALIGN_SIG_DRIFT[^\n]*\n/)[0];
const env = new Function(consts + 'var global_last_fwd_hor=[0,1,0]; var global_align_pose=null;\n' + src +
  '\nreturn {solve:solveAlignPose, tube:function(M,p){global_align_pose=p;return alignedTube(M);}, rotZ:rotZ};')();

// ---- 시뮬레이터와 같은 모델 (tools/pose_sim.py) ----
const r = d => d * Math.PI / 180, LAT = r(37.7);
const ray = (az, alt) => [Math.cos(alt) * Math.cos(az), Math.cos(alt) * Math.sin(az), Math.sin(alt)];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
function rodr(u, a, v) { // v를 u축 둘레로 a 회전
  const c = Math.cos(a), s = Math.sin(a), k = cross(u, v), d = dot(u, v);
  return [0, 1, 2].map(i => v[i] * c + k[i] * s + u[i] * d * (1 - c));
}
const P = ray(0, LAT);
let ROLL = 0; // 폰이 거치대에 붙은 회전(세로/가로 등) — 앱은 이걸 모르므로 결과가 같아야 함
function phone(f, mount, up, side, heading) {
  let L;
  if (mount === 'altaz') { const h = unit([f[0], f[1], 0]); L = [-h[1], h[0], 0]; }
  else L = unit(cross(P, f));
  const top = unit(cross(f, L));
  const R = v => rodr(top, side, rodr(L, up, v));
  const B = v => env.rotZ(v, -heading);
  const pf = B(R(f)), pt0 = B(R(top)), pl0 = B(R(L));
  const pt = rodr(pf, ROLL, pt0), pl = rodr(pf, ROLL, pl0);
  // M의 열 = 폰 x, y(시선), z → phoneAxes(M) = [pf, pt, pl]
  return [pt[0], pf[0], pl[0], pt[1], pf[1], pl[1], pt[2], pf[2], pl[2]];
}
function ring(s, deg, n = 72) {
  const a = Math.abs(s[2]) < 0.99 ? unit(cross(s, [0, 0, 1])) : [1, 0, 0], b = cross(s, a), out = [];
  for (let i = 0; i < n; i++) {
    const t = 2 * Math.PI * i / n;
    const v = [0, 1, 2].map(k => Math.cos(r(deg)) * s[k] + Math.sin(r(deg)) * (Math.cos(t) * a[k] + Math.sin(t) * b[k]));
    if (Math.asin(v[2]) > r(10)) out.push(v);
  }
  return out;
}
const STARS = [[180, 40], [90, 25], [250, 50]], RAD = [5, 10, 15, 20, 30, 45, 60];
function table(mount, up, side, heading, gyro) {
  return RAD.map(d => {
    let w = 0;
    for (const [az, al] of STARS) {
      const s = ray(r(az), r(al));
      const p = env.solve(s, (M => [[M[1], M[4], M[7]], [M[0], M[3], M[6]], [M[2], M[5], M[8]]])(phone(s, mount, r(up), r(side), r(heading))), !gyro);
      if (!p) return NaN;
      for (const t of ring(s, d)) {
        const q = env.tube(phone(t, mount, r(up), r(side), r(heading)), p);
        w = Math.max(w, Math.acos(Math.min(1, Math.max(-1, dot(q, t)))) * 180 / Math.PI);
      }
    }
    return w;
  });
}
// onestar_final.py '균형추정' 결과 (2026-12-03 실행)
const EXPECT = {
  'altaz,8': [0.25, 0.51, 0.78, 1.07, 1.66, 2.14, 2.28], 'eq,8': [0.32, 0.66, 1.02, 1.40, 2.20, 3.47, 4.81],
  'altaz,15': [0.20, 0.42, 0.65, 0.88, 1.37, 1.84, 2.02], 'eq,15': [0.21, 0.44, 0.68, 0.93, 1.47, 2.32, 3.24],
  'altaz,120': [0.11, 0.22, 0.34, 0.47, 0.73, 0.89, 0.90], 'eq,120': [0.19, 0.38, 0.59, 0.82, 1.28, 2.03, 2.81],
};
let bad = 0;
console.log('정렬 별에서의 거리별 최대 오차 (°)   ' + RAD.map(d => (d + '°').padStart(6)).join(''));
for (const [up, side, h, gyro] of [[3, 3, 8, false], [3, 3, 15, false], [3, 1, 120, true]]) {
  for (const mount of ['altaz', 'eq']) {
    const got = table(mount, up, side, h, gyro), exp = EXPECT[mount + ',' + h];
    // 기준: 정렬 별 15° 안에서는 시뮬레이터 이하 (앱은 폰 회전을 모르니 '수평 좌우축'으로 옆 장착각을 잼 — 4-2절)
    const ok = got.every((g, i) => RAD[i] > 15 || g <= exp[i] + 0.03);
    if (!ok) bad++;
    console.log(`위${up} 옆${side} 방위오차${h}° ${mount.padEnd(5)} JS ` + got.map(x => x.toFixed(2).padStart(6)).join('') + (ok ? '  (15° 안 ≤ 시뮬레이터)' : '  ✗ 시뮬레이터 ' + exp.join(' ')));
    for (const roll of [90, 37, -120]) {   // 폰을 거치대에 돌려 붙여도 결과가 같아야 함
      ROLL = r(roll); const g2 = table(mount, up, side, h, gyro); ROLL = 0;
      if (!g2.every((g, i) => Math.abs(g - got[i]) < 1e-6)) { bad++; console.log(`  ✗ 폰 회전 ${roll}°에서 결과가 달라짐`, g2.map(x => x.toFixed(2)).join(' ')); }
    }
  }
}
console.log('폰을 거치대에 90°/37°/−120° 돌려 붙여도 결과 동일 여부 확인함');
// 장착 오차가 전혀 없고 나침반이 정확하면 어디서나 0이어야 함
{
  const s = ray(r(200), r(35)), p = env.solve(s, (M => [[M[1], M[4], M[7]], [M[0], M[3], M[6]], [M[2], M[5], M[8]]])(phone(s, 'altaz', 0, 0, 0)), true);
  let w = 0;
  for (const t of ring(s, 40)) { const q = env.tube(phone(t, 'altaz', 0, 0, 0), p); w = Math.max(w, Math.acos(Math.min(1, dot(q, t))) * 180 / Math.PI); }
  console.log('오차 없는 경우 최대 오차', w.toFixed(4) + '°'); if (w > 0.01) bad++;
}
console.log(bad ? `실패 ${bad}건` : '통과');
process.exit(bad ? 1 : 0);
