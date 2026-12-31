/**
 * PhotoSky — 전천 사진을 바라보는 방향과 시야만 받아 그리는 독립 부품 (WebGL2)
 * 원본: BIH-Lab/photo-atlas js/photosky.js (리뉴얼판에서는 lost만 추가)
 * 다른 앱에 붙일 때는 이 파일과 tiles/ 폴더만 있으면 된다.
 *
 *   const sky = PhotoSky(canvas, { url: 'tiles/', onchange: 다시그리기 });   // WebGL2가 없으면 null
 *   sky.draw({ right, up, fwd, limX, limY, proj, gain, night });
 *
 * right·up·fwd: 화면 오른쪽·위·앞 방향의 적도좌표(J2000) 단위벡터
 * 화면 좌표(-1~1) = p / lim,  p는 투영값
 *   proj 'stereo'(기본) p = 2x/(1+z)   'ortho' p = x   'persp' p = x/z      (x, z: 화면축 성분)
 */
function PhotoSky(canvas, opt) {
	'use strict';
	const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
	if (!gl) return null;
	const url = opt.url, changed = opt.onchange || (() => {}), KEEP = opt.keep || 32, LOADS = 6;
	// 적도좌표 → 은하좌표 (사진은 은하좌표 정거원통 배치, 가운데 = 은하 중심, 경도는 왼쪽으로 증가)
	const G = [[-0.0548755604, -0.8734370902, -0.4838350155], [0.4941094279, -0.4448296300, 0.7469822445], [-0.8676661490, -0.1980763734, 0.4559837762]];
	const PROJ = { stereo: 0, ortho: 1, persp: 2 }, D = Math.PI / 180;
	const COLOR = `uniform float gain; uniform bool night; out vec4 o;
		void put(vec3 c) { c *= gain; if (night) c = vec3(dot(c, vec3(.35, .5, .15)), 0., 0.) * vec3(.85, 0., 0.); o = vec4(c, 1.); }\n`;
	const HEAD = '#version 300 es\nprecision highp float; precision highp int;\n';
	function program(vs, fs) {
		const p = gl.createProgram();
		for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
			const h = gl.createShader(t); gl.shaderSource(h, HEAD + s); gl.compileShader(h);
			if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h));
			gl.attachShader(p, h);
		}
		gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p);
		const u = {}; for (const n of ['cam', 'lim', 'proj', 'lod', 'cell', 'gain', 'night']) u[n] = gl.getUniformLocation(p, n);
		return { p, u };
	}
	let far, near, quad, grid, nIdx, base = null, baseBmp = null;
	function setup() {
		// 바탕 사진: 화면 점마다 방향을 거꾸로 계산한다
		far = program(`in vec2 a; uniform vec2 lim; out vec2 q; void main() { q = a * lim; gl_Position = vec4(a, 0., 1.); }`,
			`in vec2 q; uniform mat3 cam; uniform int proj; uniform float lod; uniform sampler2D t; ${COLOR}
			void main() {
				float r = dot(q, q); vec3 c;
				if (proj == 1) { if (r >= 1.) { o = vec4(0., 0., 0., 1.); return; } c = vec3(q, sqrt(1. - r)); }
				else if (proj == 2) c = normalize(vec3(q, 1.));
				else c = vec3(q, 1. - r * .25) / (1. + r * .25);
				vec3 g = cam * c;
				put(textureLod(t, vec2(.5 - atan(g.y, g.x) / 6.283185307, .5 - asin(clamp(g.z, -1., 1.)) / 3.141592654), lod).rgb);
			}`);
		// 조각: 하늘의 네모를 16x16으로 나눠 놓는다. cell = (열, 행, 가로 칸 수, 세로 칸 수)
		near = program(`in vec2 a; uniform vec4 cell; uniform mat3 cam; uniform vec2 lim; uniform int proj; out vec2 q;
			void main() {
				float l = (.5 - (cell.x + a.x) / cell.z) * 6.283185307, b = (.5 - (cell.y + a.y) / cell.w) * 3.141592654;
				vec3 c = vec3(cos(b) * cos(l), cos(b) * sin(l), sin(b)) * cam;
				vec2 p = proj == 1 ? c.xy : proj == 2 ? c.xy / max(c.z, .01) : 2. * c.xy / max(1. + c.z, .01);
				q = (a * 1000. + 12.) / 1024.; gl_Position = vec4(p / lim, 0., 1.);
			}`, `in vec2 q; uniform sampler2D t; ${COLOR} void main() { put(texture(t, q).rgb); }`);
		quad = gl.createVertexArray(); gl.bindVertexArray(quad);
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
		gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
		const N = 16, v = [], ix = [];
		for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) v.push(i / N, j / N);
		for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * (N + 1) + i; ix.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); }
		nIdx = ix.length;
		grid = gl.createVertexArray(); gl.bindVertexArray(grid);
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
		gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
	}
	function texture(bmp, whole) {
		const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, bmp);
		if (whole) gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, whole ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, whole ? gl.REPEAT : gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		return t;
	}
	const get = f => fetch(url + f).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => createImageBitmap(b));

	// ── 조각 목록: 중심 방향과 반지름을 미리 구해 화면에 드는 것만 고른다 ──
	const dir = (l, b) => [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)];
	const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
	const LEVEL = [5, 10, 20].map((n, z) => {
		const out = [];
		for (let y = 0; y < n; y++) for (let x = 0; x < 2 * n; x++) {
			const at = (i, j) => dir((.5 - (x + i) / (2 * n)) * 2 * Math.PI, (.5 - (y + j) / n) * Math.PI), c = at(.5, .5);
			let r = 0; for (const i of [0, .5, 1]) for (const j of [0, .5, 1]) r = Math.max(r, ang(c, at(i, j)));
			out.push({ z, x, y, n, c, r, key: z + '/' + x + '_' + y, tex: null, bmp: null, busy: false, bad: 0, used: 0 });
		}
		return out;
	});
	const have = new Set(); let want = [], loading = 0, frame = 0, state = 'loading';
	function pump() {
		for (const t of want) {
			if (loading >= LOADS) return;
			if (t.tex || t.bmp || t.busy || t.bad > Date.now()) continue;
			t.busy = true; loading++;
			get(t.key + '.webp').then(b => { t.bmp = b; }, () => { t.bad = Date.now() + 5000; setTimeout(changed, 5100); })
				.finally(() => { t.busy = false; loading--; changed(); pump(); });
		}
	}
	function loadBase() { get('base.webp').then(b => { baseBmp = b; state = 'ready'; changed(); }, () => { state = 'error'; changed(); setTimeout(loadBase, 5000); }); }

	canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); base = null; have.forEach(t => { t.tex = null; }); have.clear(); });
	canvas.addEventListener('webglcontextrestored', () => { setup(); loadBase(); changed(); });
	setup(); loadBase();

	function draw(v) {
		if (gl.isContextLost()) return;
		frame++;
		const W = canvas.width, H = canvas.height, proj = PROJ[v.proj || 'stereo'];
		gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
		if (baseBmp) { base = texture(baseBmp, true); baseBmp.close(); baseBmp = null; }
		if (!base) return;
		const ax = [v.right, v.up, v.fwd].map(a => G.map(r => dot(r, a))), cam = new Float32Array(ax.flat()); // 열 = 화면축의 은하좌표
		const ppd = W / 2 / v.limX * D;                                                                       // 화면 가운데 1°의 픽셀 수
		const use = (g, vao) => {
			gl.useProgram(g.p); gl.bindVertexArray(vao); gl.uniformMatrix3fv(g.u.cam, false, cam); gl.uniform2f(g.u.lim, v.limX, v.limY);
			gl.uniform1i(g.u.proj, proj); gl.uniform1f(g.u.gain, v.gain === undefined ? 1 : v.gain); gl.uniform1i(g.u.night, v.night ? 1 : 0);
		};
		use(far, quad); gl.uniform1f(far.u.lod, Math.max(0, Math.log2(4096 / 360 / ppd)));
		gl.bindTexture(gl.TEXTURE_2D, base); gl.drawArrays(gl.TRIANGLES, 0, 3);

		// 필요한 단계 (1°당 픽셀: 바탕 11.4, 0단계 27.8, 1단계 55.6, 2단계 111)
		let z = ppd < 14 ? -1 : ppd < 37 ? 0 : ppd < 74 ? 1 : 2;
		const q = Math.hypot(v.limX, v.limY), rad = proj === 1 ? Math.asin(Math.min(1, q)) : proj === 2 ? Math.atan(q) : 2 * Math.atan(q / 2);
		const seen = l => LEVEL[l].filter(t => (t.d = ang(t.c, ax[2])) < rad + t.r);
		want = [];
		while (z >= 0 && (want = seen(z)).length > KEEP - 6) z--;                                             // 은하 극 근처처럼 너무 많으면 한 단계 낮춘다
		if (z < 0) want = [];
		want.sort((a, b) => a.d - b.d);
		use(near, grid);
		let up = 0, pending = false;
		for (let l = 0; l <= z; l++) for (const t of l === z ? want : seen(l)) {
			if (t.bmp) { if (up < 2) { t.tex = texture(t.bmp, false); t.bmp.close(); t.bmp = null; have.add(t); up++; } else pending = true; }
			if (!t.tex) continue;
			t.used = frame; gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform4f(near.u.cell, t.x, t.y, 2 * t.n, t.n);
			gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
		}
		if (have.size > KEEP) for (const t of [...have].sort((a, b) => a.used - b.used).slice(0, have.size - KEEP)) if (t.used < frame) { gl.deleteTexture(t.tex); t.tex = null; have.delete(t); }
		if (pending) changed();
		pump();
	}
	return { draw, get lost() { return gl.isContextLost() || !base && !baseBmp; }, get state() { return state; }, get busy() { return want.some(t => !t.tex); }, get info() { return { tiles: have.size, want: want.length, level: want.length ? want[0].z : -1 }; } };
}
